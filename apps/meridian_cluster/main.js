'use strict';
/* main.js - Meridian, a map-first theme for the gauge cluster of an iDrive 7 car. This file is the app around it: it
 * reads the car (feed.js), the phone's song, calls and turns (media.js, nav.js), decides what to show (model.js) and
 * hands that to the theme (theme.js), ten times a second; speed and revs go straight through.
 *
 * It never writes to the car. It comes when somebody has got in and the doors are shut, or with the ignition where the car says nothing about that.
 * Switched off, it stays until the driver has left the car or the cluster goes dark. It leaves, and BMW's own gauges are back, when the car says that nobody is in it, when the speed stops coming, when the
 * drawing service is gone, on "Stop theme" and on the Store's "Stop all". It also leaves the screen to another theme:
 * two at once would cover each other. */
const fs = require('fs');
const os = require('os');
const path = require('path');
const mgu = require('./kit/mgu');
const clock = require('./kit/carclock');
const pack = require('./kit/pack');
const nav = require('./nav');
const { Feed } = require('./feed');
const { Media } = require('./media');
const { PhoneMap } = require('./phonemap');
const { Model, UNITS } = require('./model');
const { Start } = require('./start');
const { Theme } = require('./theme');
const { mono } = require('./motion');
const { tr, setLanguage } = require('./words');
const { localizeSettings, kindWord, waitWord, contentWord } = require('./page-words');
const { registerNameEditor } = require('./welcome-name');
const Input = require('./input');
const kitSheet = require('./kit/sheet');

const APP = 'meridian_cluster';
const SOCKET = process.env.HUD_CLUSTER_SOCKET || '/dev/shm/cluster-render/render.sock';
const COVERS = process.env.MERIDIAN_COVERS || '/var/cache/mediaramdisk/covers';
const TICK = 100, CONTENT_TOAST_MS = 2000;
const BORN = mono() - process.uptime() * 1000, UNIT = Math.max(0, os.uptime() - process.uptime());      // when the app itself began, and for how long the head unit had been up by then

/* The page's value column: x 380 to a 20 px right margin. English sets a line by its character count; CJK glyphs are
 * wider than that count suggests, so a Chinese/Japanese line is measured and shrunk (and, if need be, broken at a
 * space or punctuation mark), so that nothing runs off the screen. English keeps its old count-based rule. */
const VALUE_X = 380, VALUE_ROOM = 1600 - VALUE_X - 20, CJK = /[\u3000-\u30ff\u3400-\u9fff\uff00-\uffef]/, BREAK_AFTER = '。、，：；！？）」』】';
function cjkLines(cv, s) {
  for (let size = 32; size >= 22; size -= 2) if (cv.textWidth(s, size) <= VALUE_ROOM) return { lines: [s], size };
  for (let size = 26; size >= 18; size -= 2) {
    let best = null;
    for (let i = 1; i < s.length - 1; i++) {
      const ch = s.charAt(i), after = BREAK_AFTER.indexOf(ch) >= 0;
      if (ch !== ' ' && !after) continue;
      const a = s.slice(0, after ? i + 1 : i).replace(/\s+$/, ''), b = s.slice(after ? i + 1 : i).replace(/^\s+/, '');
      if (!a || !b) continue;
      const w = Math.max(cv.textWidth(a, size), cv.textWidth(b, size));
      if (w <= VALUE_ROOM && (best === null || w < best.w)) best = { lines: [a, b], size, w };
    }
    if (best) return { lines: best.lines, size: best.size };
  }
  return { lines: [s], size: 18 };             // (nothing fits even then: the smallest size, as before)
}

function engine(c) {
  const log = c.log, set = (k) => c.settings.get(k), atlas = pack.open(path.join(__dirname, 'art')).json('atlas.json');
  /* up to 0.1.2 there was one setting for all units: a saved choice keeps its own US/metric value; a fresh install takes the new defaults */
  const saved = c.settings.values || {}; if (saved.units !== undefined) { const metric = saved.units === 'metric'; delete saved.units; UNITS.forEach((k) => c.settings.set(k, metric ? 'metric' : 'us')); }
  /* the language chosen in the settings: the app's own words, the kit's built-in chrome and the settings' labels and
   * option texts all follow it. Applied before anything is drawn or said, and again whenever the setting changes. */
  function picked() {
    /* Temporary workaround: the car's GPU CJK font path is unreliable, so stay on English
     * regardless of the old saved language; the language setting is hidden. */
    const code = setLanguage('en');
    try { kitSheet.setLanguage(code); } catch (e) { /* a kit without the runtime language helper */ }
    localizeSettings(c.settings.schema);                       // labels/options by key and value, for the sheet and the HMI
    return code;
  }
  picked();
  let theme = null, timer = null, why = 'stopped', turns = null, phone = null, fails = 0, last = { rpm: null, over: false };

  /* The content page: the BC button on the stalk, and the steering wheel's menu button/roller when the kit's wheel gate
   * is there. The page is a setting, so the background and the centre page agree and it is
   * kept across starts. A page whose content is absent falls back to the welcome page in model.js. */
  let input = null, attachedWheel = null, toastUntil = 0, availLast;
  const PAGES = ['auto', 'nav', 'audio'];
  /* the small left card: which states the right roller cycles through. Chassis is gone; old saved choices
   * are moved to the nearest remaining batch (chassis -> off, Performance+Chassis -> Performance, all -> Performance+Tyres). */
  const CARD_BATCHES = {
    off: [], performance: ['performance'], tyres: ['tyres'],
    daily: ['performance', 'tyres'], all_off: ['performance', 'tyres', 'off'],
  };
  const CARD_ALIASES = { chassis: 'off', sport: 'performance', all: 'daily' };
  let cardAt = 0;
  const oldCards = set('left_cards'); if (CARD_ALIASES[oldCards]) c.settings.set('left_cards', CARD_ALIASES[oldCards]);
  const cards = () => CARD_BATCHES[CARD_ALIASES[set('left_cards')] || set('left_cards')] || CARD_BATCHES.all_off;
  const cardState = () => { const l = cards(); if (!l.length) return 'off'; if (cardAt >= l.length) cardAt = 0; return l[cardAt]; };
  function stepCard(d) { const l = cards(); if (!l.length) return; cardAt = (cardAt + d + l.length) % l.length; }
  const pageNow = () => { const p = set('content'); return PAGES.indexOf(p) >= 0 ? p : 'auto'; };
  const pageVisible = () => !!(theme && theme.shown && theme.there > 0);
  let lastPage = pageNow();
  function announce() { lastPage = pageNow(); toastUntil = mono() + CONTENT_TOAST_MS; }
  function setPage(p) {
    if (PAGES.indexOf(p) < 0) p = 'auto';
    if (pageNow() !== p) c.settings.set('content', p);  // onChange announces the new page
    else announce();                                   // an explicit reset to Auto is feedback too
  }
  function stepPage(direction) {
    const i = PAGES.indexOf(pageNow());
    setPage(PAGES[(i + direction + PAGES.length) % PAGES.length]);
  }
  function onBC(kind) { if (kind === 'click' && pageVisible()) stepPage(1); }
  let menuWas = false, pressWas = false;
  function onWheel(ev) {
    const menuDown = ev.menu && !menuWas, pressDown = ev.press && !pressWas;
    menuWas = !!ev.menu;
    pressWas = !!ev.press;
    if (!input || !pageVisible() || set('wheel') !== 'content') return;
    if (ev.steps && cards().some((c) => c !== 'off')) { stepCard(ev.steps < 0 ? -1 : 1); return; }
    if (!input.held || input.available() !== true) return;
    if (menuDown) setPage('auto');
    if (pressDown) stepPage(1);
    if (ev.steps) stepPage(ev.steps < 0 ? -1 : 1);
  }

  /* ---------- the car and the phone ---------- */
  const safe = (name, f) => { try { f(); } catch (e) { fails++; if (fails < 20) log.error(name + ': ' + (e && e.stack || e)); } };
  const cruise = { known: () => (set('_cruise') === undefined ? null : set('_cruise') === 'us'), learned: (us) => { if (cruise.known() !== us) c.settings.set('_cruise', us ? 'us' : 'metric'); } };
  const feed = new Feed({ signals: c.signals, log, cruise, metric: () => model.metric(),
    onSpeed: () => { if (theme && theme.shown) safe('speed', () => theme.speed(model.speed())); },
    onRpm: () => { if (theme && theme.shown) safe('revs', () => { last = model.revs(); theme.revs(last); }); } });
  const media = new Media({ signals: c.signals, log, dir: COVERS, onCover: (picture, song) => { if (theme) safe('cover', () => theme.cover(picture, song.radio)); } });
  const map = new PhoneMap({ log, live: () => theme !== null && theme.live, drawn: () => (theme ? theme.mapper : { at: 0, there: true }) });
  const model = new Model({ feed, media, set, offset: () => clock.offset(), map: () => map.now(),
    nav: { phone: () => phone, next: () => (turns ? turns.view('route').show : null), routing: () => !!(turns && turns.routing()) } });
  const began = new Start({ log, app: BORN, unit: UNIT });
  safe('signals', () => feed.start());                       // first in the queue: speed and revs
  setImmediate(() => safe('signals', () => {
    turns = nav.start(c, log, { wanted: () => theme !== null && set('turns') !== 'off', onField: (src, name, v) => {
      if (src !== 'carplay') return;
      if (name === 'available' && !v) phone = null;
      if (name === 'entryButtonSetup') { const on = Number(v) > 0; if (on !== phone) log.info('phone: ' + (on ? 'connected' : 'not connected') + ' (' + v + ')'); phone = on; }
    } });
    media.start();
  }));

  /* ---------- the theme ---------- */
  function tick() {
    const now = mono(), was = fails;
    safe('tick', () => {
      feed.tick(); media.tick(phone); map.read(now); theme.ask(now, map.quiet(now), feed.came || theme.play !== null);      // the map is there when the light opens
      /* the reason in the language chosen now (model.why() and waitWord() translate lazily): it is said again when the
       * language changes, so the page's reason and what a start waits for follow the setting */
      const no = theme.quarantine ? waitWord('the cluster renderer has paused it') : !theme.ready ? waitWord('no cluster renderer') : theme.missing ? waitWord('the cluster renderer is too old') : theme.rival ? waitWord(theme.rival + ' is on the cluster')
        : theme.rival === null && now - theme.readyAt < 1500 ? waitWord('asking who else is on the cluster') : model.why(theme.shown && !theme.dark, theme.lit(now), theme.shown ? '' : theme.trouble);
      if (no !== why) { why = no; log.info(no ? 'theme: hidden, ' + no : 'theme: shown'); }
      began.tick(now, feed.isOn(), no, theme.shown && theme.there > 0);
      /* The welcome light comes when the doors are shut, and again if a door has cut it short. Switching off does not
       * play a departure light in front of the summary: the drive summary appears at once. The goodbye light remains
       * for the Stop theme button. */
      if (!stopping && feed.bye && feed.resting()) feed.bye = false;
      if (stopping) {                                        // Stop theme: play the selected goodbye light, then close; no summary page
        if (!theme) { finishStop(); return; }
        if (theme.leaving) { theme.tick(now); if (theme.leaving) return; finishStop(); return; }
        finishStop(); return;
      }
      if (theme.leaving) theme.stay();                       // only Stop theme reaches here; the summary needs no goodbye
      if (theme.shown && feed.fresh && feed.isOff() && (theme.cut || feed.ajar())) { theme.again(); feed.came = true; return; }
      const first = !no && !theme.shown; theme.show(!no, feed.fresh && feed.standing() && !feed.ajar());
      if (no) { if (theme.trouble) feed.fresh = false; return; }
      feed.came = false;                                     // one try each time somebody gets in
      theme.speed(model.speed());
      const r = model.revs(); if (first || r.rpm !== last.rpm || r.over !== last.over) { last = r; theme.revs(r); }       // the revs stopped coming, or the oil got warmer
      model.page = pageNow(); model.sumVisibleAt = theme.sumVisibleAt || 0;
      const V = model.view(theme.greets ? theme.play.at || Infinity : undefined);
      if (now < toastUntil) V.toast = tr('Content: ', '内容：', '表示内容：') + contentWord(model.page);
      V.left = cardState();
      theme.apply(V);                                        // what BMW said before the light began can wait until it is over
      if (!theme.play && feed.door.used) feed.fresh = false;      // and one light. It does not count when no door has been open yet: nobody was there to see it
    });
    // Also release the wheel on the ticks that returned early for the welcome/goodbye or a slot lock.
    if (input) {
      const av = input.available();
      if (av !== availLast) { availLast = av; log.info('wheel: gate ' + (av === true ? 'available' : av === false ? 'not available (needs mgu-renderd 2.1.20 and mgu-inputgate 1.3.0)' : 'not known yet')); }
      input.hold(!why && pageVisible() && set('wheel') === 'content' && fails === was);
    }
    if (fails === was) fails = 0; else if (fails > 30) { log.error('theme: stopped after too many errors'); stop(); }
  }
  let wanted = false, held = false, stopping = false;      // held: "Stop all" is on, in this app or any other of the kit; stopping: the goodbye light of Stop theme is playing
  function start(forceGreet) { wanted = true; stopping = false; if (!held) begin(forceGreet); label(); }
  function stop() { wanted = false; stopping = false; end(); label(); }
  function begin(forceGreet) {
    if (theme) return;
    fails = 0; why = '-'; stopping = false; theme = new Theme({ app: APP, socket: SOCKET, atlas, log, style: set('opening') }); theme.forceGreet = !!forceGreet; media.again(); theme.connect();
    if (input) { input.start(); if (attachedWheel) input.attachWheel(attachedWheel); }
    timer = setInterval(tick, TICK); log.info('theme: started');
  }
  /* Stop theme: keep the theme alive for its selected goodbye light, then close it. Stop all, errors and process exit still use end() at once. */
  function stopTheme() {
    if (!wanted || stopping) return;
    if (!theme || !theme.shown || !theme.there) { stop(); return; }
    stopping = true; feed.bye = false; theme.leave(mono(), true);
    if (!theme.leaving) { stopping = false; stop(); }
  }
  function finishStop() { stopping = false; wanted = false; feed.bye = false; end(); label(); }
  function end() {
    if (!theme) { stopping = false; return; }
    stopping = false; clearInterval(timer); timer = null; const t = theme; theme = null; why = 'stopped';
    if (input) input.stop();
    menuWas = pressWas = false; toastUntil = 0;
    try { t.show(false); } catch (e) { /* the connection is gone */ }
    try { t.close(); } catch (e) { /* closed already */ }
    log.info('theme: stopped');
  }
  process.on('exit', end);

  /* ---------- the app's page on the central display ---------- */
  let screen = null;
  const named = (id) => id.split('_').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  function label() {
    if (!screen) return;
    screen.ui.text('BTN_TOGGLE', wanted ? tr('Stop theme', '停止主题', 'テーマを停止') : tr('Start theme', '启动主题', 'テーマを開始'));
    /* the HMI's own bar (the renderer's slim bar takes its labels over from here): the Settings button follows the
     * language too. BTN_TOGGLE likewise when the kit runs the screen; its draw replaces the old text. */
    if (screen.ui.comp && screen.ui.comp('BTN_SETTINGS')) screen.ui.text('BTN_SETTINGS', tr('Settings', '设置', '設定'));
    draw().catch(() => {});
  }
  /* the language setting changed (in the sheet, the HMI screen, Settings history or Stop all's rollback): words, kit
   * chrome and settings labels follow; the button text, the page and the cluster theme's next tick read it anew. A content
   * change from the settings sheet or physical input also shows the toast, but a write of the same setting does not. */
  c.settings.onChange((k) => { if (k === 'language') { picked(); label(); } else if (k === 'content' && pageNow() !== lastPage) announce(); else if (k === 'left_cards') cardAt = 0; else if (k === 'opening' && wanted && !held && !stopping) { end(); begin(true); label(); } });
  if (c.onPanic) c.onPanic((on) => { held = !!on; if (on) { stopping = false; end(); } else if (wanted) begin(); label(); });
  function rows() {
    const m = map.now(), us = model.us('speed'), v = feed.speed(), k = us ? 1.609344 : 1, unit = us ? ' mph' : ' km/h', r = feed.report(), rpm = feed.rpm(), next = turns ? turns.view('route').show : null, mapOn = set('map') !== 'off';
    const missing = tr('missing: install Maps on cluster from the Store', '缺失：请在商店安装「Maps on cluster」', '未検出：ストアから「Maps on cluster」をインストールしてください');
    const renderer = !theme ? (fs.existsSync(SOCKET) ? [tr('found', '已找到', '検出'), 1] : [missing, 2]) : theme.quarantine ? [tr('paused until the car is started again: ', '已暂停，需重新启动车辆：', '一時停止中（車両を再起動するまで）：') + theme.quarantine, 2] : theme.missing ? [tr('too old: update it in the Store', '版本过旧：请在商店更新', '古いバージョンです：ストアで更新してください'), 2] : theme.ready ? [tr('connected', '已连接', '接続済み'), 0] : fs.existsSync(SOCKET) ? [tr('connecting', '连接中', '接続中'), 1] : [missing, 2];
    const V = pageVisible() && theme.V, manual = V && !V.window && V.body === pageNow();
    const picture = manual ? [tr('Content: ', '内容：', '表示内容：') + contentWord(V.body), 0]
      : !mapOn ? [tr('off in the settings', '已在设置中关闭', '設定でオフ'), 1]
      : !m.there ? [tr('Maps on cluster is not running', '「Maps on cluster」未运行', '「Maps on cluster」が起動していません'), 2]
      : m.showing ? map.words() : m.blocked ? [tr('set Instrument cluster > Central display area to Map view', '请在 车辆设置 > 组合仪表 > 中央显示区域 选择“地图视图”', '車両設定 > メーター > 中央表示エリア を「地図ビュー」に設定してください'), 2]
      : m.bmw ? [tr('BMW\'s own navigation is guiding', 'BMW 原生导航正在引导', 'BMW 純正ナビが案内中'), 1] : why ? [tr('comes with the theme', '随主题显示', 'テーマとともに表示'), 1]
      : phone === false ? [tr('waiting for your phone', '等待手机连接', 'スマートフォンの接続を待機中'), 1] : phone === null ? [tr('no word from CarPlay yet', '尚未收到 CarPlay 信息', 'CarPlay からまだ応答がありません'), 1] : [tr('phone connected, no map yet', '手机已连接，尚无地图', 'スマートフォン接続済み、地図はまだありません'), 1];
    /* the turn kinds, call states and missing value kinds are internal keys: shown in words, never stored translated */
    const kinds = { turn: ['转向', 'ターン'], branch: ['分支', '分岐'], roundabout: ['环岛', 'ラウンドアバウト'], keep: ['保持主路', '本線維持'], lanechange: ['变道', '車線変更'], destination: ['目的地', '目的地'], transport: ['交通换乘', '公共交通'], follow: ['跟随', 'ルートに従う'] };
    const calls = { ringing: ['来电中', '着信中'], active: ['通话中', '通話中'], dialing: ['拨号中', '発信中'], held: ['保持中', '保留中'] };
    const song = media.song ? tr('song', '曲目', '曲') + (media.found ? tr(' with cover', '（含封面）', '（ジャケットあり）') : '') : tr('no song', '无曲目', '曲なし');
    const kk = next && kinds[next.kind], turn = next ? tr('turn', '转向', 'ターン') + (next.kind === 'turn' ? '' : ' (' + (kk ? tr(next.kind, kk[0], kk[1]) : next.kind) + ')') : tr('no turn', '无转向', 'ターンなし');
    const cc = media.callState && calls[media.callState], call = media.callState ? tr('call: ', '通话：', '通話：') + (cc ? tr(media.callState, cc[0], cc[1]) : media.callState) : tr('no call', '无通话', '通話なし');
    const speed = v === null ? '-' : (v / k).toFixed(1) + unit + tr(' true, ', ' 实际，', ' 実速度、') + model.speed().n + tr(' shown', ' 显示', ' 表示');
    return [[tr('Theme', '主题', 'テーマ'), held ? [tr('stopped by "Stop all"', '已被“全部停止”停止', '「すべて停止」により停止'), 1] : !theme ? [tr('stopped', '已停止', '停止中'), 1] : theme.rival ? [tr(named(theme.rival) + ' is on the cluster: stop it in its own app', named(theme.rival) + ' 正在占用仪表盘：请在其应用中停止', named(theme.rival) + ' がメーターを使用中です：そのアプリで停止してください'), 2] : why ? [tr('BMW\'s gauges are showing: ', '当前显示 BMW 原生仪表：', 'BMW 純正メーターを表示中：') + why, 1] : [feed.resting() ? tr('on the cluster until you leave the car', '显示在仪表盘，直到你离开车辆', '降車するまでメーターに表示') : tr('on the cluster', '已显示在仪表盘', 'メーターに表示中'), 0]], [tr('Cluster renderer', '仪表盘渲染器', 'メーター描画'), renderer], [tr('Phone map', '手机地图', 'スマートフォン地図'), picture],
      [tr('Speed, revs', '车速、转速', '車速、回転数'), [speed + '     ' + (rpm === null ? '-' : Math.round(rpm) + ' rpm'), v === null ? 2 : 0]],
      [tr('From the car', '来自车辆', '車両から'), [tr(r.got.length + ' of ' + (r.got.length + r.not.length) + ' kinds of values', '已收到 ' + r.got.length + ' / ' + (r.got.length + r.not.length) + ' 类数据', r.got.length + ' / ' + (r.got.length + r.not.length) + ' 種類の値を受信'), r.got.length ? 0 : 2]],
      [tr('Not seen yet', '尚未收到', '未受信'), [r.not.map(kindWord).join(tr(', ', '，', '、')) || tr('nothing is missing', '无缺失', '欠けているものはありません'), r.not.length ? 1 : 0]],
      [tr('Last start', '上次启动', '前回の起動'), [began.said || tr('not seen yet', '尚未记录', 'まだ記録はありません'), 0]],
      [tr('Song, turn, call', '曲目、导航、通话', '曲、ターン、通話'), [[song, turn, call].join(tr(', ', '，', '、')), 0]]];
  }
  async function draw() {
    if (!screen) return;
    if (!theme) await new Promise((ok) => map.read(mono(), ok));                                  // the theme's tick asks while it runs
    const t = screen.theme(), cv = screen.canvas(1600, 560).clear(t.bg), ink = t.text || '#ffffff', dim = t.dim || '#8a96a8', tone = [ink, '#e5b83a', '#ff7a66'];
    cv.text('Meridian ' + (c.spec && c.spec.version || ''), 60, 72, 44, ink, { literal: true, font: 'bold' });
    rows().forEach((r, i) => {
      const s = r[1][0], y = 136 + i * 54;
      cv.text(r[0], 60, y, 30, dim, { literal: true });
      if (CJK.test(s)) {                                     // Chinese/Japanese: fit by measured width, then break if need be
        const fit = cjkLines(cv, s);
        fit.lines.forEach((l, k) => cv.text(l, VALUE_X, fit.lines.length > 1 ? y - 16 + k * 30 : y, fit.size, tone[r[1][1]], { literal: true }));
        return;
      }
      const cut = s.length > 118 ? s.lastIndexOf(' ', 118) : -1, two = cut > 0;      // a long line is set smaller, a very long one in two
      (two ? [s.slice(0, cut), s.slice(cut + 1, cut + 119)] : [s.slice(0, 118)]).forEach((l, k) => cv.text(l, 380, two ? y - 16 + k * 30 : y, s.length < 66 ? 32 : 24, tone[r[1][1]], { literal: true }));
    });
    await screen.ui.image('MAIN_GFX', cv);
  }
  function attach(ctx) {
    if (screen) return;
    screen = ctx;
    registerNameEditor(ctx, kitSheet.pill);
    attachedWheel = ctx.wheel || null;
    if (input && attachedWheel) input.attachWheel(attachedWheel);
    ctx.ui.onClick('BTN_TOGGLE', () => { if (wanted) stopTheme(); else start(true); });
    ctx.ui.onVisible((name, on) => { if (name === 'MAIN' && on) draw().catch(() => {}); });
    ctx.loop('MAIN', 1, draw); label();
  }
  /* BC and steering-wheel input: in the background the wheel gate cannot be held (it needs the centre page's renderer
   * connection); the BC button still works. attach(ctx) attaches ctx.wheel when the page is open. */
  input = new Input({ signals: c.signals, log });
  input.onBC(onBC).onWheel(onWheel);
  return { start, stop, attach };
}

mgu.run({
  background(bg) { const e = engine(bg); if (bg.settings.get('autostart') !== 'off') e.start(); return e; },
  start(ctx) { (ctx.background || engine(ctx)).attach(ctx); }
});
