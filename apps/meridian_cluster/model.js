'use strict';
/* model.js - from what the car and the phone say to what the theme shows. Decisions only: nothing is drawn here.
 *
 *   model.why(on, lit, trouble)   '' while the theme may show, or the reason why BMW's own gauges are there. on: it is there now
 *   model.speed()   { n, fast }, asked with every new speed
 *   model.revs()    { rpm, over }, asked with every new rev value
 *   model.view()    everything else, about ten times a second */
const { turnOf } = require('./turns');
const { mono, clamp } = require('./motion');
const { VEHICLE } = require('./vehicle');
const { tr } = require('./words');
const { nameOf } = require('./welcome-name');

const MILE = 1.609344;
const UNITS = ['unit_speed', 'unit_distance', 'unit_temp', 'unit_fuel'];      // the settings, each 'us' or 'metric'
const BLOCK = 500, FREE = VEHICLE.redline / BLOCK;           // red part starts at the G22 420i redline: 6,000 = block 12
const TANK = VEHICLE.tankL;                                  // litres in the G22 420i, unless the setting says another size. The car sends only how many are left
const OIL = VEHICLE.oil, WATER = VEHICLE.water;
const ICE = [143, 208, 255], SILVER = [212, 218, 226], COPPER = [214, 152, 106], AMBER = [255, 172, 38], RED = [255, 70, 56];
const SPORT_RED = [255, 56, 56], ECO_BLUE = [0, 168, 255];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ZDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'], JDAYS = ['日', '月', '火', '水', '木', '金', '土'];

const k01 = (v) => clamp(v, 0, 1);
const mix = (a, b, k) => a + (b - a) * k;
const blend = (a, b, k) => a.map((v, i) => mix(v, b[i], k01(k)));
const two = (n) => (n < 10 ? '0' : '') + n;
/* fuel use as text, from liters per 100 km. Just after a reset it can be absurd: then it stops at what the panel has room for */
const burn = (l, us) => (us ? Math.min(235.215 / l, 199.9).toFixed(1) : l < 19.95 ? l.toFixed(1) : String(Math.round(Math.min(l, 99))));
const PSI = 14.5038;                                         // in one bar
const LOW = { sign: 0.2, gone: 0.1, bad: 0.8, wait: 4000 };  // bar a tire has to miss before it is low, and still misses when it is well again; red from this part of what it should have; for how long before it counts
const SHOW = { tire: 7000, door: 6000, volume: 2600, sum: [600, 20000, 10000] };  // ms; sum: appears 600 ms after off, latest, how long once fully visible
const HOT = VEHICLE.hot;                                     // °C the oil would end at: on the way there it warms ever slower
const mmss = (s) => { s = Math.max(0, Math.floor(s)); return s >= 3600 ? Math.floor(s / 3600) + ':' + two(Math.floor(s / 60) % 60) + ':' + two(s % 60) : Math.floor(s / 60) + ':' + two(s % 60); };

/* BMW's own displays, the head-up display too, show a little more than the true speed the car reports */
const asBmw = (kmh) => (kmh < 0.5 ? 0 : kmh * 1.025 + Math.min(1.5, kmh * 0.3));

/* how many blocks of 500 revs the oil allows: from 3,000 when it is cold to the redline at 80 °C (G22 420i: 6,000) */
const allowed = (oil) => {
    const c = VEHICLE.cold;
    const raw = oil < 20 ? c.at20 - (20 - oil) / 30 * (c.at20 - c.floor)
        : c.at20 + (oil - 20) / (c.atFull - 20) * (c.full - c.at20);
    return clamp(Math.floor(raw / BLOCK + 1e-6), c.floor / BLOCK, FREE);
};

/* a temperature on its scale: p along the line, the part it is in (0 cold, 1 right, 2 high), and a color if it means something */
function heat(c, K) {
  const cold = c < K.warm, high = c >= K.high;
  return { p: cold ? mix(0, 0.34, k01((c - K.min) / (K.warm - K.min))) : !high ? mix(0.34, 0.8, (c - K.warm) / (K.high - K.warm)) : mix(0.8, 1, k01((c - K.high) / (K.end - K.high))), part: cold ? 0 : high ? 2 : 1, color: c >= K.max ? 'red' : high ? 'amber' : cold ? 'ice' : '' };
}

/* the light of the right panel */
function light(oil, water, accent) {
  if (oil === null && water === null) return SILVER;
  const o = oil === null ? 80 : oil, w = water === null ? 80 : water, k = k01((o - 20) / 60), c = k < 0.6 ? blend(ICE, SILVER, k / 0.6) : blend(SILVER, accent || COPPER, (k - 0.6) / 0.4);
  return blend(blend(c, AMBER, Math.max((o - 118) / 5, (w - 109) / 4)), RED, Math.max((o - 127) / 4, (w - 115) / 4));
}

class Model {
  /* o: { feed, media, nav, set(key), offset(): minutes east of UTC or null, map(): phonemap.js's now() } */
  constructor(o) {
    this.o = o; this.num = null; this.calm = {}; this.blocks = null; this.count = null; this.openTill = 0;
    this.began = mono(); this.phone = null; this.phoneAt = 0; this.turn = null; this.goalAt = null; this.goalOf = null;
    this.low = null; this.told = {}; this.notice = { what: '', till: 0 }; this.offOf = null; this.sumAt = 0; this.sumKm = 0; this.sumVisibleAt = 0; this.sumDone = false; this.warm = { from: null, tau: null, min: null, at: 0 };
    this.page = 'auto';                                         // persisted preference; V.body is the page actually on screen
  }

  /* the driver's unit for speed, distance, temp or fuel: true mph, miles, °F, mpg; false km/h, km, °C, l/100 km */
  us(what) { return this.o.set('unit_' + what) !== 'metric'; }
  metric() { return UNITS.every((k) => this.o.set(k) === 'metric'); }

  /* Switched off, the theme stays until the driver has left, and it comes when somebody has got in and shut the door: once each
   * time, and only onto a cluster that has settled. For the cluster may go dark at any moment, and the drawing service takes layers that came less
   * than ten seconds before that for the reason. Twice in ten minutes, and it locks the app out until the car has slept. So
   * after one such loss (trouble) the theme does not come onto a switched off car, and waits a little when it is started.
   * lit: for how many ms the cluster has been lit, -1 while it is dark */
  why(on, lit, trouble) {
    const F = this.o.feed, c = F.car, m = this.o.set('modes'), calm = Math.min(lit, mono() - F.turned), shut = mono() - F.door.at;
    if (F.isOff()) {
      if (!F.resting()) return tr('the car is off', '车辆已关闭', '車両はオフです'); if (on) return ''; if (!F.came) return tr('the car is off', '车辆已关闭', '車両はオフです');
      if (trouble) return tr('the car is off, and the cluster went dark a moment ago', '车辆已关闭，仪表盘刚刚熄灭', '車両はオフで、メーターが先ほど消灯しました'); if (F.ajar()) return tr('a door is open', '有车门打开', 'ドアが開いています'); if (calm < 2000 || shut < 1000) return tr('you have just got in', '你刚进入车辆', '搭乗したばかりです');
    } else if (!on && trouble && calm < 5000) return tr('the cluster went dark a moment ago', '仪表盘刚刚熄灭', 'メーターが先ほど消灯しました');
    if (F.speed() === null) return tr('no speed from the car', '车辆未提供车速', '車両から車速を受信していません');
    if (m === 'sport' && c.sport !== true) return tr('only in Sport', '仅在 Sport 模式下显示', 'Sport モードのみ表示'); if (m === 'calm' && c.sport === true) return tr('not in Sport', 'Sport 模式下不显示', 'Sport モードでは表示しません');
    return '';
  }

  speed() {
    const kmh = this.o.feed.speed(), us = this.us('speed'); if (kmh === null) return { n: null, fast: false };
    const x = (this.o.set('speed') === 'true' ? kmh : asBmw(kmh)) / (us ? MILE : 1);
    if (this.num === null || Math.abs(x - this.num) > 0.6) this.num = Math.round(x);              // no flicker between two numbers
    const L = this.o.feed.car.limit, max = L ? L.value * (L.us === us ? 1 : us ? 1 / MILE : MILE) + (us ? 5 : 8) : Infinity;
    return { n: this.num, fast: this.num > max };
  }

  revs() {
    const rpm = this.o.feed.rpm(), b = this.free();
    return { rpm: rpm === null || rpm < 60 ? 0 : Math.min(rpm, VEHICLE.top), over: rpm !== null && b < FREE && rpm > b * BLOCK + 40 };
  }

  free() {
    const oil = this.quiet('oil', this.o.feed.car.oil, 2);
    if (oil === null || this.o.set('cold') === 'off') { this.blocks = null; return FREE; }
    this.blocks = allowed(oil); return this.blocks;
  }

  /* a value that only turns round when it has moved by "turn": 79, 78, 79 stays 79 */
  quiet(key, v, turn) {
    const q = this.calm[key]; if (v === null) { delete this.calm[key]; return null; }
    if (!q) { this.calm[key] = { v, up: 0 }; return v; }
    const d = v - q.v; if (d !== 0 && (Math.sign(d) === q.up || q.up === 0 || Math.abs(d) >= turn)) { q.up = Math.sign(d); q.v = v; }
    return q.v;
  }

  clock(ms) {                                                // the time of day as the car shows it
    const off = this.o.offset(), d = new Date(ms + (off === null ? 0 : off * 60000)), g = (u, l) => (off === null ? l.call(d) : u.call(d)), D = Date.prototype;
    const h = g(D.getUTCHours, D.getHours), m = g(D.getUTCMinutes, D.getMinutes), day = DAYS[g(D.getUTCDay, D.getDay)], n = g(D.getUTCDate, D.getDate), mon = MONTHS[g(D.getUTCMonth, D.getMonth)], wd = g(D.getUTCDay, D.getDay), mo = g(D.getUTCMonth, D.getMonth);
    const en = this.metric() ? day + ' ' + n + ' ' + mon : day + ', ' + mon + ' ' + n;
    return { time: (this.o.set('clock') === '24h' ? two(h) : h % 12 || 12) + ':' + two(m), date: tr(en, (mo + 1) + '月' + n + '日 ' + ZDAYS[wd], (mo + 1) + '月' + n + '日(' + JDAYS[wd] + ')') };
  }

  /* since: while the light welcomes the driver, only messages that have come after it began count */
  view(since) {
    const now = mono(), wall = Date.now(), F = this.o.feed, c = F.car, on = (k) => this.o.set(k) !== 'off', V = {};
    V.scroll = on('scroll');
    const us = V.us = { speed: this.us('speed'), distance: this.us('distance'), temp: this.us('temp'), fuel: this.us('fuel') };
    const deg = (t) => String(Math.round(us.temp ? t * 1.8 + 32 : t)), far = (km) => { const x = us.distance ? km / MILE : km; return x < 99.95 ? x.toFixed(1) : String(Math.round(x)); };
    V.limit = c.limit ? { n: c.limit.value, us: c.limit.us } : null;
    V.signStyle = this.o.set('signStyle') || 'auto';

    // left panel
    const part = c.liters === null ? null : k01(c.liters / (Number(this.o.set('tank_l')) || TANK)), low = part !== null && part < 0.13;
    V.range = c.rangeKm === null ? null : { num: String(Math.round(us.distance ? c.rangeKm / MILE : c.rangeKm)), fill: part, low };
    V.fuel = c.average === null ? null : burn(c.average, us.fuel);
    const setUs = F.cruiseIn(us.speed);
    V.cruise = c.cruise ? { num: String(Math.round(setUs === us.speed ? c.cruise.set : us.speed ? c.cruise.set / MILE : c.cruise.set * MILE)), on: c.cruise.on } : null;

    // right panel
    const oil = this.quiet('oil', c.oil, 2), water = this.quiet('water', c.water, 2);
    V.oil = oil === null ? null : Object.assign({ num: deg(oil) }, heat(oil, OIL)); V.water = water === null ? null : Object.assign({ num: deg(water) }, heat(water, WATER));
    V.free = this.free();
    const palette = this.o.set('palette') || 'copper', driveMode = c.driveMode || (c.sport ? 'sport' : 'calm');
    const accent = palette === 'mode' ? (driveMode === 'eco' ? ECO_BLUE : driveMode === 'sport' ? SPORT_RED : COPPER)
      : palette === 'sport' ? SPORT_RED : palette === 'eco' ? ECO_BLUE : COPPER;
    V.accent = accent; V.light = light(oil, water, accent);
    // The welcome/goodbye lamp keeps the original temperature light; only the driving accents follow the palette.
    V.lamp = light(oil, water);
    // Copper is the original look: the right-hand glass keeps following the oil/water temperature. The other
    // choices are a deliberate tint, so the navigation cards and the left card use the same accent.
    V.navColor = palette === 'copper' ? V.light : accent;
    // Sport keeps BMW's two sides apart: the left card/left panel are blue, the right panel and navigation cards red.
    // Fixed copper/eco palettes keep their own color; only the mode palette and fixed Sport red get the split.
    const sportLeft = driveMode === 'sport' && (palette === 'mode' || palette === 'sport');
    V.leftAccent = sportLeft ? ECO_BLUE : accent;
    V.leftGlass = sportLeft ? ECO_BLUE : V.navColor;
    V.leftPanel = sportLeft ? ECO_BLUE : accent;
    const rpm = F.rpm(), rest = F.resting(); V.off = rpm === null || rpm < 400; V.word = rest ? 'OFF' : V.off && rpm !== null && c.condition === 10 ? 'READY' : '';
    V.rest = rest; V.switchedOff = rest && !!(F.off && F.off.fromDrive);

    // how long the cold goes on, a tire that has lost air, something that stands open, the drive in three numbers
    const left = this.minutes(rest || V.free >= FREE ? null : now); V.minutes = V.off ? null : left;
    const tire = this.tire(now, rest), D = rest ? [] : c.doors, go = D.length > 0 && ((c.stage !== null && c.stage !== 'P') || !F.still());
    if (go) { const k = D.filter((d) => !this.told[d]); if (k.length) this.tell('door', now); D.forEach((d) => { this.told[d] = 1; }); } ['FL', 'FR', 'RL', 'RR', 'trunk', 'hood'].forEach((d) => { if (!go || D.indexOf(d) < 0) delete this.told[d]; });
    V.sign = tire || D.length ? { tire, doors: D, go } : null; V.sum = this.sum(now, us, far);

    // foot line. Of the miles only full ones, as an odometer counts. The distance can be shown as the odometer,
    // since the last refueling (the car's trip counter), or for this drive (counted since the engine started).
    V.mileage = c.mileage === null ? null : String(Math.floor(us.distance ? c.mileage / MILE : c.mileage)).replace(/\B(?=(\d{3})+$)/g, ',');
    const selection = this.o.set('distanceMode'), distanceMode = selection === 'tank' ? 'bc' : (selection || 'odo'); V.distanceMode = distanceMode;
    if (distanceMode === 'drive') V.mileage = far(F.trip.km);
    if (distanceMode === 'bc') V.mileage = c.way == null ? '--' : String(Math.round(us.distance ? c.way / MILE : c.way));
    const out = this.quiet('out', c.outside, 1), t = this.clock(wall);
    V.outside = out === null ? null : { num: deg(out), icy: out <= 3 }; V.time = t.time; V.date = t.date;
    V.trip = [far(F.trip.km), String(Math.floor(F.trip.ms / 60000))];
    V.message = on('messages') && F.messages.on(since); V.stands = F.standing();
    // the small left card: power, torque, boost; G, steering, slope; tyre pressures (bar)
    V.cards = {
      power: c.torque != null && rpm != null ? Math.max(0, c.torque * rpm / 9549) : null, torque: c.torque != null ? c.torque : null, boost: c.boost != null ? c.boost : null,
      gLat: c.gLat != null ? c.gLat : null, gLong: c.gLong != null ? c.gLong : null, steer: c.steer != null ? c.steer : null, slope: c.slope != null ? c.slope : null,
      tires: c.tires ? c.tires.map((p, i) => ({ p: p, want: c.wanted ? c.wanted[i] : null })) : null
    };

    // the phone's map. `map` is an on/off switch; a saved old "nav" is treated as on.
    const page = this.page || 'auto', map = this.o.map(), mapOn = this.o.set('map') !== 'off', routing = !!(this.o.nav.routing && this.o.nav.routing());
    V.map = mapOn && map.showing; V.size = V.map ? map.size : null; V.window = false;
    if (this.phone !== this.o.nav.phone()) { this.phone = this.o.nav.phone(); this.phoneAt = now; }

    // song and call
    const M = this.o.media, song = M.song, call = M.call(), p = song ? M.time() : null;
    V.song = song ? { lyric: this.o.set('lyrics') === 'on' ? song.lyric || '' : '', key: song.key, title: song.title, artist: song.artist, radio: song.radio, playing: M.playing(), at: p ? p.at : 0, len: p ? p.len : 0 } : null;
    if (this.count === null) this.count = M.count; else if (M.count !== this.count) { this.count = M.count; this.openTill = now + 6000; }
    V.call = call ? { title: call.name || tr('Phone call', '电话', '通話'), sub: call.state === 'ringing' ? tr('Incoming call', '来电', '着信') : call.state === 'dialing' ? tr('Calling', '呼叫中', '発信中') : call.state === 'held' ? tr('On hold', '保持', '保留') : mmss(call.s), ring: call.state === 'ringing' } : null;
    const rings = !!(call && /ing$/.test(call.state)), N = this.notice;
    if (rest || (N.what === 'door' && !go) || (N.what === 'tire' && !tire)) N.till = 0; V.notice = !V.message && !rings && now < N.till ? N.what : '';      // BMW's own words go first, then who calls
    V.card = V.map && !V.message && !V.notice && (now < this.openTill || rings);
    V.volume = F.volume.n !== null && now - F.volume.at < SHOW.volume ? F.volume.n : null;

    V.next = V.limit && c.next ? c.next.value : null;
    V.turn = on('turns') && !V.sum ? this.next(this.o.nav.next(), now, wall, far) : null;
    V.hint = '';

    /* Calls and any song or radio count as audio, paused or not; audio does not depend on a phone.
     * Auto: a live route above audio, then audio, then a phone map without a route, then welcome.
     * Navigation: the map whether or not a route runs; with no map, welcome.
     * Audio: audio only; with none, welcome. map=off wins everywhere. Trip is an automatic summary. */
    const audio = !!(V.song || V.call);
    if (V.sum) {
      V.body = 'trip';
    } else if (page === 'nav') {
      V.body = V.map ? 'nav' : 'welcome';
    } else if (page === 'audio') {
      V.body = audio ? 'audio' : 'welcome';
    } else if (routing && V.map) {
      V.body = 'nav';
    } else if (audio) {
      V.body = 'audio';
    } else if (V.map) {
      V.body = 'nav';
    } else {
      V.body = 'welcome';
    }
    if (V.body === 'audio') {
      // A manual Audio page lets the map window go. In Auto a live route still has priority:
      // keep asking for the map while audio plays, so a map that is only on its way can appear.
      V.window = mapOn && page === 'auto' && routing; V.map = false; V.size = null; V.card = false;
    } else if (V.body === 'welcome') {
      V.map = false; V.size = null; V.card = false;
      V.window = mapOn && (page === 'auto' || page === 'nav');      // keep asking for the map while Auto/Navigation wait
      if (page === 'nav') V.hint = !mapOn ? tr('Phone map is off in the settings', '手机地图已在设置中关闭', 'スマートフォン地図は設定でオフです') : this.phone !== true ? tr('Waiting for your phone', '等待手机连接', 'スマートフォンの接続を待機中') : '';
      else if (page === 'audio') V.hint = tr('Play music on the car or your phone', '请在车机或手机上播放音乐', '車載機またはスマートフォンで音楽を再生してください');
    } else if (V.body === 'nav') {
      V.window = mapOn;
    } else if (V.body === 'trip') {
      V.window = mapOn;                                       // the summary is not a selectable page; leave the map host as it was
    }
    // The opening animation needs the signature even when the map or music is already ready.
    const rawName = this.o.set('welcome_name');
    if (!this.welcomeName || rawName !== this.rawName) { this.rawName = rawName; this.welcomeName = nameOf(rawName); }
    V.welcomeName = this.welcomeName;
    return V;
  }

  tell(what, now) { this.notice = { what, till: now + SHOW[what] }; }

  /* The tire that misses the most air, or null: { i, num, all, gap, want, unit, bad }. A fifth of a bar is no accident, the cold alone takes nearly as much; less is not worth a word */
  tire(now, rest) {
    const c = this.o.feed.car, a = c.tires, w = c.wanted, was = this.low; let t = null; if (rest) { delete this.told.tire; delete this.told.bad; }
    if (a && w) a.forEach((v, i) => { const gap = w[i] - v; if (v !== null && w[i] !== null && gap > (was && was.i === i ? LOW.gone : LOW.sign) - 1e-3 && (!t || v / w[i] < t.part)) t = { i, gap, part: v / w[i] }; });
    if (!t) { this.low = null; delete this.told.tire; delete this.told.bad; return null; }
    if (!was) this.low = { i: t.i, at: now, sure: false }; else was.i = t.i; const L = this.low; if (!L.sure && now - L.at < LOW.wait) return null; L.sure = true;
    const bad = t.part <= LOW.bad + 1e-3, us = this.us('distance'), n = (bar) => (us ? Math.round(bar * PSI) : Math.round(bar * 10) / 10), say = (x) => (us ? String(x) : x.toFixed(1));
    if (!rest && !this.told[bad ? 'bad' : 'tire']) { this.told.tire = 1; if (bad) this.told.bad = 1; this.tell('tire', now); }
    return { i: t.i, num: say(n(a[t.i])), all: a.map((v) => (v === null ? '' : say(n(v)))), gap: say(Math.max(us ? 1 : 0.1, n(w[t.i]) - n(a[t.i]))), want: say(n(w[t.i])), unit: us ? 'psi' : 'bar', bad };
  }

  /* Minutes until the oil allows all revs, or null as long as nobody can say. How fast this engine warms up on this day shows
   * only while it does: after two minutes and four degrees. From there the number goes down, and up only if it was clearly wrong */
  minutes(now) {
    const W = this.warm, oil = this.o.feed.car.oil; if (now === null || oil === null) { this.warm = { from: null, tau: null, min: null, at: 0 }; return null; }
    if (!W.from || oil < W.from.oil) W.from = { oil, at: now, seen: oil, turned: now }; const f = W.from;
    if (oil !== f.seen) { f.seen = oil; f.turned = now; if (oil - f.oil >= 4 && now - f.at >= 120000) { const tau = (now - f.at) / Math.log((HOT - f.oil) / (HOT - oil)); W.tau = W.tau === null ? tau : mix(W.tau, tau, 0.4); } }      // measured when it steps to a new degree
    if (W.tau === null) return null; const left = W.tau * Math.log((HOT - oil) / (HOT - 80)) - (now - f.turned), min = Math.max(1, Math.round(left / 60000));
    if (W.min === null || (min !== W.min && now - W.at > 15000 && (min < W.min || min > W.min + 1))) { W.min = min; W.at = now; } return W.min > 99 ? null : W.min;
  }

  /* just switched off after a drive: how far, how long and what it took, for ten seconds, at once. No departure light comes before it. Not again before the car has moved */
  sum(now, us, far) {
    const F = this.o.feed, t = F.trip; if (t.km < this.sumKm) this.sumKm = 0;
    if (F.off !== this.offOf) {
      const ago = F.off ? now - F.off.at : 0; this.offOf = F.off; this.sumVisibleAt = 0; this.sumDone = false;
      // Sitting down in an already parked car is another "off" event, not the end of yesterday's drive.
      this.sumAt = F.off && F.off.fromDrive && t.km - this.sumKm > 0.2 && ago < 6000 ? (ago < 1000 ? now : now - SHOW.sum[0]) : 0;
      if (F.off) this.sumKm = t.km;
    }
    if (!this.sumAt || this.sumDone || now - this.sumAt < SHOW.sum[0] || now - this.sumAt > SHOW.sum[1] || !F.resting()) return null;
    if (this.sumVisibleAt && now - this.sumVisibleAt >= SHOW.sum[2]) { this.sumDone = true; return null; }
    const m = Math.max(1, Math.floor(t.ms / 60000)), use = F.used(), mpg = use && us.fuel ? Math.min(235.215 / use.l, 199) : 0;
    return { far: far(t.km), time: m < 60 ? String(m) : Math.floor(m / 60) + ':' + two(m % 60), hours: m >= 60, use: !use ? '' : us.fuel ? (use.sure ? mpg.toFixed(1) : String(Math.round(mpg))) : burn(use.l, false) };
  }

  /* The next turn. The phone counts down in steps; between two of them the card goes on filling with the way the car has made. */
  next(m, now, wall, far) {
    const t = turnOf(m, this.us('distance')); if (!t) { this.turn = null; return null; }
    const id = [t.icon, t.road, t.exit].join('|'), was = this.turn, km = this.o.feed.trip.km;
    if (!was || was.id !== id || was.m !== t.m) this.turn = { id, m: t.m, km, near: !!was && was.id === id && was.near && !(t.m > was.m + 150) };      // farther away again: another one that looks the same
    const gone = Math.max(0, km - this.turn.km) * 1000, d = t.m === null ? null : Math.max(0, t.m - gone);
    const g = this.o.feed.car.goal; if (g !== this.goalOf) { this.goalOf = g; this.goalAt = g.s === null ? null : wall - (now - g.at) + g.s * 1000; }
    const T = this.turn; if (t.lanes || t.then) T.near = T.near || d === null || d < (t.long ? 1300 : 260);      // lanes matter only when they are there to be seen
    const left = [], way = t.dtd !== null && t.m !== null ? t.dtd + d : g.m;
    if (this.goalAt !== null) { const min = Math.max(1, Math.round((this.goalAt - wall) / 60000)); left.push(min < 60 ? min + tr(' min', ' 分钟', ' 分') : tr(Math.floor(min / 60) + ' h ' + two(min % 60), Math.floor(min / 60) + ' 小时 ' + two(min % 60) + ' 分', Math.floor(min / 60) + '時間' + two(min % 60) + '分')); }
    if (way !== null && way > 0) left.push(far(way / 1000) + (this.us('distance') ? ' mi' : ' km'));
    return { icon: t.icon, dist: t.dist, unit: t.unit, exit: t.exit, road: t.road, near: d === null ? 0 : k01(1 - d / (t.long ? 800 : 320)), at: this.goalAt === null ? '' : this.clock(this.goalAt).time, left: left.join(' · '), lanes: T.near ? t.lanes : null, then: T.near ? t.then : '' };
  }
}

module.exports = { Model, UNITS, heat, light, allowed, asBmw, burn, mmss, OIL, WATER, FREE, COLORS: { ICE, SILVER, COPPER, AMBER, RED } };
