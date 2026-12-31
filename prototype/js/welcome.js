/* Welcome and goodbye: what the cluster does when the driver gets in, and when he or she leaves.
 *
 * One visit to the car is one line of time: get in, start, drive (in a few seconds), switch off, leave. Every picture is made
 * from its place on that line and nothing else, so it can be played, slowed down and pulled back and forth.
 * Three styles share the line. Each one draws its own "get in" and "leave", the rest is the theme as it is. */
(function () {
  'use strict';
  const { W, H, WING, REV, LEAN, C, COPPER, RED, MAPFONT, glass, slab, text, value, wide, blend, rgba } = window.CLUSTER;
  const $ = (id) => document.getElementById(id), stage = $('stage'), stick = $('stick'), mapEl = $('map'), ui = $('ui'), main = ui.getContext('2d');
  const HOT = [255, 243, 228], EMBER = [224, 34, 22], FLOOR = WING.y + WING.h, RUN = WING.h * LEAN;
  const TOPX = WING.R + WING.edge / 2 - 960, LOWX = TOPX + RUN;                       // the middle of an edge, counted from the middle of the screen: above and below

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), k01 = (v) => clamp(v, 0, 1), mix = (a, b, k) => a + (b - a) * k;
  const at = (t, a, b) => k01((t - a) / (b - a)), soft = (k) => k * k * (3 - 2 * k), glide = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(2 - 2 * k, 3) / 2), out = (k) => 1 - Math.pow(1 - k, 3), far = (k) => (k >= 1 ? 1 : 1 - Math.pow(2, -10 * k));
  const pulse = (t, a, d) => (t < a ? 0 : Math.exp(-(t - a) / d));

  /* ---------- the line of time ---------- */
  const STYLES = {
    light: { get: 4.2, leave: 3.5 },
    red: { get: 3.8, leave: 3.7 },
    road: { get: 4.0, leave: 4.7 },
    power: { get: 3.7, leave: 3.3 },
    route: { get: 3.8, leave: 3.4 },
    fold: { get: 3.8, leave: 3.4 },
    stroke: { get: 3.8, leave: 3.4 },
    twin: { get: 3.8, leave: 3.4 },
    flap: { get: 3.8, leave: 3.4 },
    compass: { get: 3.8, leave: 3.4 }
  };
  const set = { style: window.PROTOTYPE_STYLE || 'light', phone: 'later', pace: '1' };
  let segs = [], total = 0;
  function lay() {
    const s = STYLES[set.style]; let t = 0;
    segs = [['get', s.get + 1], ['start', 2.9], ['drive', 4.2], ['off', 2.2], ['leave', s.leave + 0.5]].map((x) => { const o = { name: x[0], from: t, len: x[1] }; t += x[1]; return o; }); total = t;
  }
  const seg = (name) => segs.find((s) => s.name === name), where = (T) => segs.filter((s) => T >= s.from).pop() || segs[0];

  /* ---------- the car at that moment ---------- */
  let map, theme, sim;
  const START = 1210;                                                                  // meters along the loop where it is parked
  function carAt(T) {
    const g = where(T), t = T - g.from, i = segs.indexOf(g), c = { oil: 14, water: 13, rpm: 0, v: 0, s: START, off: 1, day: 0, map: set.phone === 'now' ? 1 : 0 };
    if (g.name === 'start') {
      c.off = 1 - at(t, 0.2, 0.5); c.rpm = t < 0.2 ? 0 : mix(1480, 960, soft(at(t, 0.75, 1.7))) * out(at(t, 0.2, 0.75)); if (set.phone !== 'now') c.map = soft(at(t, 1.4, 2.6));
    }
    if (i > 1) { c.map = 1; c.off = 0; c.oil = 101; c.water = 95; c.day = 1; c.s = START + 40; c.rpm = 680; }
    if (g.name === 'drive') {
      const u = k01(t / 3.9), hill = Math.pow(Math.sin(Math.PI * u), 2); c.v = 19 * hill; c.s = START + 40 * (u - Math.sin(2 * Math.PI * u) / (2 * Math.PI)); c.day = soft(u);
      c.oil = mix(14, 101, soft(at(t, 0.3, 3.3))); c.water = mix(13, 95, soft(at(t, 0.2, 2.6))); c.rpm = mix(960, 680, u) + hill * (1250 + 620 * Math.sin(u * 19));
    }
    if (g.name === 'off') { c.rpm = 680 * (1 - out(at(t, 0.15, 0.7))); c.off = at(t, 0.45, 0.85); }
    if (g.name === 'leave') { c.rpm = 0; c.off = 1; }
    return c;
  }
  const hm = (min) => (Math.floor(min / 60) % 12 || 12) + ':' + String(Math.floor(min) % 60).padStart(2, '0');
  function model(c) {
    const song = window.SONGS[0];
    return { us: true, dt: 0.016, snap: true, boot: 99, hasMap: c.map > 0, speed: c.v * 2.237, limit: 0, cruise: 0, fuel: 0.71, range: 312 - 12 * c.day, mileage: 24318 + Math.floor(12.4 * c.day), rpm: c.rpm, red: 6500, top: 7000,
      coldLimit: window.coldLimit(c.oil), oilC: c.oil, waterC: c.water, outC: 6, clock: hm(492 + 31 * c.day), date: 'Wed, Dec 23', eco: '24.8', trip: (12.4 * c.day).toFixed(1), tripTime: String(Math.round(31 * c.day)), word: 'OFF',
      song: { title: song.title, artist: song.artist, len: song.len, art: song.art, at: 71 + 40 * c.day }, playing: true, call: null, message: null, mode: 'COMFORT', letter: c.v > 0.3 ? 'D' : 'P', turn: null };
  }

  /* ---------- light ---------- */
  let px = 1, tmp = null;
  const grow = (ctx, n) => { ctx.shadowBlur = n * px; };
  /* a standing line of light. x, y: its middle above, X, Y: below */
  function beam(ctx, x, y, X, Y, w, c, a, hot) {
    if (a <= 0.003 || Y - y < 0.5) return;
    const h = w / 2, quad = (n) => { ctx.beginPath(); ctx.moveTo(x - n, y); ctx.lineTo(x + n, y); ctx.lineTo(X + n, Y); ctx.lineTo(X - n, Y); ctx.closePath(); };
    ctx.save(); ctx.globalAlpha *= k01(a); ctx.globalCompositeOperation = 'lighter';
    if (w > 4) { ctx.shadowColor = rgba(c, 0.95); grow(ctx, 46); ctx.fillStyle = rgba(c, 0.55); quad(h); ctx.fill(); }      // far ones are too small for a wide glow
    if (w > 2) { ctx.shadowColor = rgba(c, 0.8); grow(ctx, Math.min(15, 5 + w * 2)); } ctx.fillStyle = rgba(blend(c, HOT, hot), 1); quad(h); ctx.fill();
    ctx.shadowBlur = 0; if (hot > 0.02) { ctx.fillStyle = rgba([255, 255, 255], 0.75 * hot); quad(h * 0.5); ctx.fill(); }
    if (Math.abs(Y - FLOOR) < 6) {                                                      // it stands on glossy black
      const d = 30, f = ctx.createLinearGradient(0, Y, 0, Y + d), sx = (X - x) / Math.max(1, Y - y) * d; f.addColorStop(0, rgba(c, 0.42)); f.addColorStop(1, rgba(c, 0)); ctx.fillStyle = f;
      ctx.beginPath(); ctx.moveTo(X - h, Y + 2); ctx.lineTo(X + h, Y + 2); ctx.lineTo(X + h - sx, Y + d); ctx.lineTo(X - h - sx, Y + d); ctx.fill();
    }
    ctx.restore();
  }
  function halo(ctx, x, y, rx, ry, c, a) {
    if (a <= 0.003) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(x, y); ctx.scale(rx, ry); const f = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    f.addColorStop(0, rgba(c, a)); f.addColorStop(0.25, rgba(c, a * 0.42)); f.addColorStop(0.6, rgba(c, a * 0.1)); f.addColorStop(1, rgba(c, 0)); ctx.fillStyle = f; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
  }
  /* a line along the floor, from x0 (bright) to x1 (gone) */
  function ray(ctx, x0, x1, c, a, th) {
    if (a <= 0.003 || Math.abs(x1 - x0) < 1) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; const f = ctx.createLinearGradient(x0, 0, x1, 0); f.addColorStop(0, rgba(c, a)); f.addColorStop(0.45, rgba(c, a * 0.5)); f.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = f; ctx.shadowColor = rgba(c, a * 0.8); grow(ctx, 12); ctx.fillRect(Math.min(x0, x1), FLOOR - 2.2, Math.abs(x1 - x0), th || 2.4); ctx.restore();
  }
  /* the power bus: a horizontal meridian at the panel top, turned on from the centre out */
  function bus(ctx, half, c, a, th) {
    if (a <= 0.003 || half <= 1) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; const f = ctx.createLinearGradient(960 - half, 0, 960 + half, 0);
    f.addColorStop(0, rgba(c, 0)); f.addColorStop(0.18, rgba(c, a * 0.35)); f.addColorStop(0.5, rgba(c, a)); f.addColorStop(0.82, rgba(c, a * 0.35)); f.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = f; ctx.shadowColor = rgba(c, a * 0.85); grow(ctx, 18); ctx.fillRect(960 - half, WING.y - (th || 2.6) / 2, half * 2, th || 2.6); ctx.restore();
  }
  const spark = (ctx, x, y, c, a, r) => { halo(ctx, x, y, 150 * r, 62 * r, c, 0.75 * a); halo(ctx, x, y, 26 * r, 15 * r, HOT, a); };
  function word(ctx, a, y, size, tint) {
    if (a <= 0.003) return;
    const s = 'MERIDIAN', gap = size * 0.46; let w = -gap; const n = s.split('').map((ch) => { const q = wide(ctx, ch, size, 500, true); w += q + gap; return q; });
    ctx.save(); ctx.globalAlpha *= a; let x = 960 - w / 2; ctx.shadowColor = rgba(tint || COPPER, 0.5); grow(ctx, 22); s.split('').forEach((ch, i) => { text(ctx, ch, x, y, size, 500, C.ink, 'left', true); x += n[i] + gap; }); ctx.restore();
  }

  /* what draw() paints comes out of the dark along x, from "a" to "b". k: how far. both: from the middle to both sides */
  function wipe(ctx, k, a, b, draw, both) {
    if (k <= 0.001) return; if (k >= 0.999) { draw(ctx); return; }
    const g = tmp.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, tmp.width, tmp.height); g.setTransform(px, 0, 0, px, 0, 0); g.textBaseline = 'alphabetic';
    draw(g); g.globalCompositeOperation = 'destination-in';
    const band = 0.38, p = k * (1 + band), one = (x0, x1, r) => { const f = g.createLinearGradient(x0, 0, x1, 0); f.addColorStop(0, 'rgba(0,0,0,' + k01(p / band) + ')'); f.addColorStop(k01(p - band), 'rgba(0,0,0,' + k01(p / band) + ')'); f.addColorStop(k01(p), 'rgba(0,0,0,' + (p > 1 ? k01((p - 1) / band) : 0) + ')'); if (p < 1) f.addColorStop(1, 'rgba(0,0,0,0)'); return f; };
    if (!both) { g.fillStyle = one(a, b); g.fillRect(0, 0, W, H); }
    else {                                                                               // two halves would cut each other out: one mirrored gradient
      const f = g.createLinearGradient(2 * a - b, 0, b, 0), q = (x) => { const u = Math.abs(x); return k01((p - u) / band); }; for (let i = -10; i <= 10; i++) f.addColorStop((i + 10) / 20, 'rgba(0,0,0,' + q(i / 10) + ')'); g.fillStyle = f; g.fillRect(0, 0, W, H);
    }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(tmp, 0, 0); ctx.restore();
  }

  /* ---------- the cluster, in parts ----------
   * P.map how bright the map is, P.shut(ctx) paints black over what is not open yet, P.body the glass, P.edge its bright edges,
   * P.left, P.right how far the values have come out of their edge, P.foot the foot line, P.road / P.engine colors of the edges */
  const FULL = { map: 1, body: 1, edge: 1, left: 1, right: 1, foot: 1 };
  function cluster(ctx, c, P, extra) {
    const m = model(c), k = theme.k; if (P.rpm !== undefined) m.rpm = P.rpm;
    const engine = P.engine || theme.engineLight(m), road = P.road || COPPER, bright = c.map * P.map;
    Object.assign(k, { map: 1, card: 0, msg: 0, call: 0, turn: 0, over: 0, cruise: 0, fast: 0, three: 0, off: P.off === undefined ? c.off : P.off, cold: P.cold === undefined ? at(6000 - m.coldLimit, 0, 500) : P.cold });
    for (let i = 0; i < 14; i++) theme.frost[i] = i * 500 < 6000 ? k01((i * 500 - m.coldLimit) / 500 + 1) * (m.coldLimit < 6000 ? 1 : 0) : 0;
    theme.mapAlpha = bright; theme.noMap = 0; mapEl.style.opacity = bright;
    if (bright > 0.01) { map.avoid = [[WING.out, WING.y, WING.L - WING.out, WING.h], [WING.R, WING.y, W - WING.R, WING.h]]; map.paint(ctx, MAPFONT, bright, 1); }
    theme.shade(ctx); if (P.shut) P.shut(ctx);
    if (extra && extra.under) extra.under(ctx);
    const w = WING.L - WING.out;
    if (P.body > 0) { [[WING.L, -1, road], [WING.R, 1, engine]].forEach((g) => { if (P.edge < 1) glass(ctx, { x: g[0], y: WING.y, w, h: WING.h, side: g[1], run: 1, light: g[2], edge: WING.edge, grow: P.body, bare: true }); }); }
    if (P.edge > 0) {
      ctx.save(); ctx.globalAlpha = P.edge * (P.fade === undefined ? 1 : P.fade); if (P.body > 0) theme.floor(ctx, road, engine, P.body);
      glass(ctx, { x: WING.L, y: WING.y, w, h: WING.h, side: -1, run: 1, light: road, edge: WING.edge, grow: P.body }); glass(ctx, { x: WING.R, y: WING.y, w, h: WING.h, side: 1, run: 1, light: engine, edge: WING.edge, grow: P.body }); ctx.restore();
    }
    wipe(ctx, P.left, WING.L, WING.out - 30, (g) => theme.road(g, m, 1));
    wipe(ctx, P.right, WING.R, W - WING.out + 30, (g) => theme.engine(g, m, P.temps === undefined ? 1 : P.temps, 1));
    if (P.foot > 0) { wipe(ctx, P.foot, 960, W - 60, (g) => theme.foot(g, m, 1), true); ctx.save(); ctx.globalAlpha = P.foot; theme.bmw(ctx, m); ctx.restore(); }
    if (extra && extra.over) extra.over(ctx);
    theme.hood(ctx);
  }
  /* black over everything that is not between the two lines of light, which are carried on to the top of the screen */
  function between(ctx, top, low, y, a) {
    if (a <= 0.003) return; const up = low + (top - low) * (FLOOR / Math.max(1, FLOOR - y)), dn = low + (top - low) * ((FLOOR - H) / Math.max(1, FLOOR - y));
    ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.moveTo(960 - up, 0); ctx.lineTo(960 + up, 0); ctx.lineTo(960 + dn, H); ctx.lineTo(960 - dn, H); ctx.closePath(); ctx.fill('evenodd'); ctx.restore();
  }
  function inside(ctx, top, low, y, draw) {
    const up = low + (top - low) * (FLOOR / Math.max(1, FLOOR - y)); ctx.save(); ctx.beginPath(); ctx.moveTo(960 - up, 0); ctx.lineTo(960 + up, 0); ctx.lineTo(960 + low, FLOOR); ctx.lineTo(960 - low, FLOOR); ctx.closePath(); ctx.clip(); draw(ctx); ctx.restore();
  }

  /* ---------- one light ----------
   * A spark, the horizon, a line that rises from it: the meridian. It parts, and its halves become the edges of the panels. */
  STYLES.light.getIn = (ctx, t, c) => {
    const m = model(c), engine = theme.engineLight(m), rise = out(at(t, 0.55, 1.25)), part = glide(at(t, 1.45, 2.4)), dock = pulse(t, 2.36, 0.28), phone = c.map > 0;
    const y = mix(mix(FLOOR - 2, 168, rise), WING.y, part), top = TOPX * part, low = LOWX * part, body = soft(at(t, 2.15, 2.6)), up = at(t, 2.45, 3.05), down = at(t, 3.05, 3.65);
    cluster(ctx, c, { map: 1, shut: (g) => between(g, top, low, y, 1 - soft(at(t, 2.35, 3))), body, edge: at(t, 2.38, 2.5), left: at(t, 2.35, 3.05), right: at(t, 2.35, 2.95), foot: at(t, 2.7, 3.4), rpm: 7000 * (t < 3.05 ? soft(up) : 1 - soft(down)), off: at(t, 3.55, 3.9), temps: at(t, 2.7, 3.2) }, {
      under: (g) => {
        if (!phone) inside(g, Math.max(0, top - 8), Math.max(0, low - 8), y, (q) => { halo(q, 960, FLOOR, 620, 330, COPPER, 0.2 * soft(at(t, 1.5, 2)) * (1 - soft(at(t, 3.1, 4)))); word(q, 0.95 * (1 - soft(at(t, 3.3, 4))), 322, 54); });
      },
      over: (g) => {
        const line = far(at(t, 0.22, 1.2)), keep = 1 - soft(at(t, 2.2, 2.7)), lamp = soft(at(t, 0, 0.35));
        [-1, 1].forEach((s) => { const c1 = blend(HOT, s < 0 ? COPPER : engine, 0.35 + 0.65 * part), x = 960 + s * low; ray(g, x, x + s * 860 * line * mix(1, 0.52, part), c1, 0.95 * keep * lamp); if (part > 0) ray(g, x, x - s * 340 * part, c1, 0.7 * (1 - part)); });
        spark(g, 960, FLOOR - 1, COPPER, lamp * (1 - soft(at(t, 1.4, 1.75))), 1 + 0.5 * rise);
        const a = at(t, 0.55, 0.7) * (1 - at(t, 2.42, 2.62)), warm = 1 - 0.75 * soft(at(t, 1.6, 2.4));
        if (part <= 0) beam(g, 960, y, 960, FLOOR - 1, 5 + 3 * pulse(t, 1.25, 0.12), COPPER, a, 1); else [-1, 1].forEach((s) => beam(g, 960 + s * top, y, 960 + s * low, FLOOR - 1, mix(5, WING.edge, part), s < 0 ? COPPER : engine, a, warm));
        [-1, 1].forEach((s) => beam(g, 960 + s * TOPX, WING.y, 960 + s * LOWX, FLOOR - 1, WING.edge, s < 0 ? COPPER : engine, dock * 0.8, 0.6));
      }
    });
  };
  STYLES.light.bye = (ctx, t, c) => {
    const shut = glide(at(t, 0.75, 1.75)), p = 1 - shut, fall = Math.pow(at(t, 1.92, 2.34), 2.2), y = mix(mix(WING.y, 214, shut), FLOOR - 1, fall), top = TOPX * p, low = LOWX * p, join = pulse(t, 1.74, 0.16), hit = pulse(t, 2.34, 0.3);
    cluster(ctx, c, { map: 1, shut: (g) => between(g, top, low, y, soft(at(t, 0.35, 0.85))), body: 1, edge: 1, fade: 1 - soft(at(t, 0.5, 0.82)), left: 1 - at(t, 0.05, 0.6), right: 1 - at(t, 0.05, 0.6), foot: 1 - at(t, 0, 0.5) }, {
      over: (g) => {
        const a = at(t, 0.48, 0.68) * (1 - at(t, 2.3, 2.36));
        [-1, 1].forEach((s) => { const x = 960 + s * low; ray(g, x, x + s * mix(440, 120, shut), COPPER, 0.8 * at(t, 0.4, 0.8) * (1 - at(t, 1.5, 1.8))); if (shut > 0) ray(g, x, x - s * Math.min(low, 200), COPPER, 0.5 * at(t, 0.8, 1.2) * p); });
        if (shut >= 1) beam(g, 960, y, 960, FLOOR - 1, 5 + 6 * join, COPPER, a, 0.6 + 0.4 * join); else [-1, 1].forEach((s) => beam(g, 960 + s * top, y, 960 + s * low, FLOOR - 1, mix(5, WING.edge, p), COPPER, a, 0.2 + 0.5 * shut));
        const last = at(t, 2.2, 2.34) * (1 - soft(at(t, 2.55, 3.3)));
        [-1, 1].forEach((s) => ray(g, 960, 960 + s * (90 + 420 * out(at(t, 2.3, 2.6))) * (1 - 0.8 * soft(at(t, 2.6, 3.2))), COPPER, 0.9 * last)); spark(g, 960, FLOOR - 1, COPPER, last * (0.7 + 0.5 * hit), 0.8 + 0.7 * hit - 0.3 * at(t, 2.6, 3.3));
      }
    });
  };

  /* ---------- red line ----------
   * The rev counter wakes first and alone, block by block up to its end. From there the light runs through the car. */
  const N = 14, BX = (i) => REV.x + i * REV.step * REV.u + 2, BW = REV.step * REV.u - 4;
  function blocks(ctx, lit, flash) {
    for (let i = 0; i < N; i++) {
      const a = lit(i), f = k01(flash(i)); if (a <= 0.003) continue; const c = blend(blend(EMBER, RED, i / N * 0.6), HOT, f * 0.85);
      ctx.save(); ctx.globalAlpha = k01(a); ctx.shadowColor = rgba(RED, 0.9); grow(ctx, 10 + 26 * f); const g = ctx.createLinearGradient(0, REV.y, 0, REV.y + REV.h); g.addColorStop(0, rgba(c, 1)); g.addColorStop(1, rgba(blend(c, [70, 4, 4], 0.5), 1)); ctx.fillStyle = g; slab(ctx, BX(i), REV.y, BW, REV.h); ctx.fill(); ctx.restore();
    }
    for (let v = 1; v < 8; v++) { const a = lit(v * 2 - 1); if (a > 0.003) { ctx.save(); ctx.globalAlpha = k01(a); text(ctx, String(v), REV.x + v * REV.u - 7, 441, 27, 500, '#ff8a7c', 'center', true); ctx.restore(); } }
  }
  STYLES.red.getIn = (ctx, t, c) => {
    const m = model(c), engine = theme.engineLight(m), fire = (i) => 0.2 + 1.15 * (1 - Math.pow(1 - i / N, 1.65)), full = pulse(t, 1.44, 0.3), run = glide(at(t, 1.6, 2.35)), X = mix(1480, 40, run), cool = soft(at(t, 2.15, 3.1)), phone = c.map > 0;
    const count = k01(at(t, 0.2, 1.4)), n = N * (1 - soft(at(t, 1.75, 2.75))), wakes = soft(at(t, 1.6, 2.0)), left = at(X, 575, 90) , redR = blend(RED, engine, cool), redL = blend(RED, COPPER, cool);
    cluster(ctx, c, { map: phone ? 1 : 0, shut: (g) => { const k = X, f = g.createLinearGradient(k - 40, 0, k + 170, 0); f.addColorStop(0, '#000'); f.addColorStop(1, 'rgba(0,0,0,' + (1 - at(run, 0, 0.1)) + ')'); g.fillStyle = f; if (run < 1) g.fillRect(0, 0, W, H); const r = 1 - at(t, 1.6, 2.1); if (r > 0) { g.fillStyle = 'rgba(0,0,0,' + r + ')'; g.fillRect(0, 0, W, H); } },
      body: 0, edge: 0, left: 0, right: wakes, foot: at(t, 2.4, 3.1), rpm: 0, off: at(t, 2.75, 3.1), temps: at(t, 2.2, 2.7), engine: redR, road: redL }, {
      under: (g) => {
        const w = WING.L - WING.out; halo(g, 1610, 520, 620, 330, EMBER, (0.3 * soft(count) + 0.3 * full) * (1 - soft(at(t, 1.9, 2.7))));
        glass(g, { x: WING.R, y: WING.y, w, h: WING.h, side: 1, run: 1, light: redR, edge: WING.edge, grow: soft(at(t, 0.15, 1.4)) });
        const l = at(X, 640, 440); if (l > 0) { halo(g, 420, 520, 560, 300, EMBER, 0.34 * l * (1 - cool)); glass(g, { x: WING.L, y: WING.y, w, h: WING.h, side: -1, run: 1, light: redL, edge: WING.edge, grow: soft(l) }); }
        g.save(); g.globalAlpha = at(run, 0.5, 1); theme.floor(g, redL, redR, 1); g.restore();
        wipe(g, left, WING.L, WING.out - 30, (q) => theme.road(q, m, 1));
        if (!phone) { g.save(); g.beginPath(); g.rect(X + 30, 0, W, H); g.clip(); word(g, 0.95 * (1 - soft(at(t, 3, 3.7))), 322, 54, blend(RED, COPPER, cool)); g.restore(); }
      },
      over: (g) => {
        blocks(g, (i) => at(t, fire(i), fire(i) + 0.05) * k01(n - i), (i) => pulse(t, fire(i), 0.13) + full * 0.8);
        if (run > 0 && run < 1) { const a = Math.sin(Math.PI * k01(run * 1.04)); halo(g, X, 420, 210, 520, RED, 0.5 * a); beam(g, X + 95, 60, X - 70, FLOOR - 1, 4, RED, a, 0.7); }
      }
    });
  };
  STYLES.red.bye = (ctx, t, c) => {
    const m = model(c), hot = soft(at(t, 0, 0.45)), last = (i) => 0.85 + 1.75 * Math.pow((N - 1 - i) / (N - 1), 1.35), live = (i) => at(t, 0.1 + i * 0.028, 0.18 + i * 0.028) * (i ? 1 - at(t, last(i), last(i) + 0.07) : 1 - soft(at(t, 2.95, 3.6)));
    let sum = 0; for (let i = 1; i < N; i++) sum += 1 - at(t, last(i) - 0.03, last(i) + 0.16); const dim = Math.pow(sum / (N - 1), 1.25), red = blend(COPPER, RED, hot), ember = 1 - soft(at(t, 2.95, 3.6)), beat = 0.75 + 0.25 * Math.cos((t - 2.6) * 7);
    cluster(ctx, c, { map: dim * mix(1, 0.75, hot), body: 0, edge: 0, left: 1 - at(t, 0.1, 0.65), right: 0, foot: 1 - at(t, 0.05, 0.55), road: red, engine: red }, {
      under: (g) => {
        const w = WING.L - WING.out; g.save(); g.globalAlpha = dim; theme.floor(g, red, red, 1); [[WING.L, -1], [WING.R, 1]].forEach((q) => glass(g, { x: q[0], y: WING.y, w, h: WING.h, side: q[1], run: 1, light: red, edge: WING.edge, grow: 1 })); g.restore();
        halo(g, 1610, 520, 560, 300, EMBER, 0.26 * hot * dim); wipe(g, 1 - at(t, 0.05, 0.6), WING.R, W - WING.out + 30, (q) => theme.engine(q, m, 1, 1));
      },
      over: (g) => { blocks(g, (i) => live(i) * (i ? 0.92 : mix(0.92, beat, at(t, 2.5, 2.7))), (i) => 0.5 * pulse(t, last(i) - 0.09, 0.08) * (i ? 1 : 0)); halo(g, BX(0) + 22, REV.y + 30, 190, 110, EMBER, 0.42 * ember * beat * at(t, 2, 2.7)); }
    });
  };

  /* ---------- night road ----------
   * The edges of the panels are the lights along a road at night. They come towards you, and the last two stop. */
  const EYE = 262, near = (z) => 1 / z;
  function post(ctx, z, s, c, a, hot) { if (z < 0.3 || a <= 0) return; const q = near(z); beam(ctx, 960 + s * TOPX * q, EYE + (WING.y - EYE) * q, 960 + s * LOWX * q, EYE + (FLOOR - 1 - EYE) * q, Math.max(1.6, WING.edge * q), c, a, hot); }
  STYLES.road.getIn = (ctx, t, c) => {
    const m = model(c), engine = theme.engineLight(m), u = at(t, 0.1, 2.45), p = 1 - Math.pow(1 - u, 2.7), left = 30 * (1 - p), dock = pulse(t, 2.42, 0.3), phone = c.map > 0, body = soft(at(t, 2.15, 2.75)), dawn = soft(at(t, 0, 0.5));
    cluster(ctx, c, { map: phone ? soft(at(t, 1.7, 2.7)) : 0, body, edge: at(t, 2.38, 2.48), left: at(t, 2.3, 2.95), right: at(t, 2.3, 2.95), foot: at(t, 2.6, 3.3), rpm: 0, off: 1, temps: 1 }, {
      under: (g) => {
        halo(g, 960, EYE, 560, 74, COPPER, 0.34 * dawn * (1 - soft(at(t, 2.0, 3.0)))); halo(g, 960, EYE, 120, 20, HOT, 0.5 * dawn * (1 - soft(at(t, 1.2, 2.2))));
        const lane = dawn * (1 - soft(at(t, 1.7, 2.4))); if (lane > 0) for (let i = -2; i < 26; i++) { const z = i * 1.7 + (left % 1.7), a = near(Math.max(0.5, z)), b = near(Math.max(0.5, z + 0.75)); if (z + 0.75 < 0.55 || z > 26) continue; const y0 = EYE + 360 * b, y1 = EYE + 360 * a; g.save(); g.globalAlpha = lane * 0.5 * Math.min(1, 7 / Math.max(1, z)); g.fillStyle = '#e9edf2'; g.beginPath(); g.moveTo(960 - 7 * b, y0); g.lineTo(960 + 7 * b, y0); g.lineTo(960 + 7 * a, y1); g.lineTo(960 - 7 * a, y1); g.fill(); g.restore(); }
        if (!phone) { const z = 1 + 13 * Math.pow(1 - at(t, 0.7, 2.6), 2.4), q = near(z); g.save(); g.translate(960, EYE); g.scale(q, q); g.translate(-960, -EYE); word(g, 0.95 * soft(at(t, 0.8, 1.7)) * (1 - soft(at(t, 3.2, 3.9))), EYE + 60, 54); g.restore(); }
      },
      over: (g) => {
        for (let i = 9; i >= 0; i--) { const z = 1 - i * 3.3 + left, a = i || t < 2.46 ? dawn * Math.min(1, 5.5 / Math.max(1, z)) * (z < 1 && i ? at(z, 0.3, 0.75) : 1) * (1 - (i ? 0 : at(t, 2.42, 2.58))) : 0; [-1, 1].forEach((s) => post(g, z, s, s < 0 ? COPPER : engine, a, 0.55 * (1 - p) + 0.12)); }
        [-1, 1].forEach((s) => post(g, 1, s, s < 0 ? COPPER : engine, dock * 0.8, 0.6));
      }
    });
  };
  STYLES.road.bye = (ctx, t, c) => {
    const m = model(c), go = at(t, 2.35, 4.05), z = 1 + 25 * Math.pow(go, 2.6), red = soft(at(t, 2.0, 2.6)), col = blend(COPPER, RED, red), sum = soft(at(t, 0.4, 0.8)) * (1 - soft(at(t, 2.3, 2.75))), end = 1 - soft(at(t, 3.95, 4.45));
    cluster(ctx, c, { map: (1 - 0.8 * soft(at(t, 0, 0.6))) * (1 - soft(at(t, 2.1, 2.7))), body: 1, edge: 1, fade: 1 - soft(at(t, 2.08, 2.36)), left: 1 - at(t, 0.05, 0.6), right: 1 - at(t, 0.05, 0.6), foot: 1 - at(t, 0, 0.5), road: col, engine: col }, {
      under: (g) => {
        if (sum > 0) { g.save(); g.globalAlpha = sum; halo(g, 960, 300, 560, 150, [0, 0, 0], 0); [[m.trip, 'mi'], [m.tripTime, 'min'], [m.eco, 'mpg']].forEach((v, i) => { const x = 960 + (i - 1) * 270; value(g, v[0], v[1], x, 312, 56, C.ink, 'center'); g.fillStyle = rgba(COPPER, 0.9); g.fillRect(x - 100, 336, 200 * out(at(t, 0.5 + i * 0.12, 1.1 + i * 0.12)), 2.4); }); g.restore(); }
        halo(g, 960, EYE, 420, 46, EMBER, 0.24 * at(t, 2.5, 3.2) * end);
      },
      over: (g) => { const a = at(t, 2.04, 2.26) * end * mix(1, 0.75, go); [-1, 1].forEach((s) => post(g, z, s, col, a, 0.25)); if (go > 0.5) spark(g, 960, EYE + 14 / z * 4, RED, at(go, 0.8, 1) * end * 0.8, 0.45); }
    });
  };

  /* ---------- power bus ----------
   * The horizontal meridian is the bus. It turns on from the centre, the two glass panels rise into it,
   * and the rev counter runs its self-test before the map and values come. Leaving drains the values,
   * folds the panels into the bus and lets the line retract to a last spark. */
  STYLES.power.getIn = (ctx, t, c) => {
    const m = model(c), engine = theme.engineLight(m), phone = c.map > 0, lineColor = blend(COPPER, engine, 0.35);
    const spread = glide(at(t, 0.15, 0.85)), line = at(t, 0.1, 0.45) * (1 - soft(at(t, 1.25, 1.75))), body = soft(at(t, 0.5, 1.5)), edge = at(t, 0.65, 1.15);
    const values = at(t, 1.9, 2.65), foot = at(t, 2.1, 2.8), maps = soft(at(t, 1.7, 2.6)), up = soft(at(t, 0.55, 1.4)), down = soft(at(t, 2.55, 3.15));
    const off = at(t, 3.3, 3.65), wordA = phone ? 0 : soft(at(t, 0.95, 1.45)) * (1 - soft(at(t, 2.7, 3.5)));
    cluster(ctx, c, { map: 1, shut: (g) => { const k = 1 - maps; if (k > 0) { g.fillStyle = 'rgba(0,0,0,' + k + ')'; g.fillRect(0, 0, W, H); } }, body, edge, left: values, right: values, foot, rpm: 7000 * (t < 2.5 ? up : 1 - down), off, temps: at(t, 2.0, 2.7) }, {
      under: (g) => {
        const l = at(t, 0.08, 0.35) * (1 - soft(at(t, 1.3, 1.8)));
        bus(g, 860 * spread, lineColor, l, 2.8);
        spark(g, 960, WING.y, COPPER, l * (1 - soft(at(t, 1.2, 1.8))), 0.9 + 0.4 * spread);
        if (line > 0) halo(g, 960, WING.y, 380, 90, lineColor, 0.22 * line);
        if (!phone) word(g, wordA, 322, 54, lineColor);
      },
      over: (g) => { const l = at(t, 1.2, 1.5) * (1 - soft(at(t, 2.2, 2.8))); if (l > 0) bus(g, 860 * (1 - 0.35 * at(t, 1.4, 2.6)), lineColor, l * 0.5, 1.5); }
    });
  };
  STYLES.power.bye = (ctx, t, c) => {
    const m = model(c), engine = theme.engineLight(m), lineColor = blend(COPPER, engine, 0.35);
    const left = 1 - at(t, 0, 0.6), right = 1 - at(t, 0, 0.6), foot = 1 - at(t, 0, 0.5), shut = soft(at(t, 1.05, 2.15)), body = 1 - soft(at(t, 1.2, 2.35)), edge = 1 - soft(at(t, 1.05, 2.05));
    const rpm = 680 * (1 - soft(at(t, 0.2, 0.9))), lineOn = soft(at(t, 1.15, 1.7)) * (1 - soft(at(t, 2.75, 3.05))), half = 860 * (1 - soft(at(t, 1.75, 2.65)));
    cluster(ctx, c, { map: 1, shut: (g) => { if (shut > 0) { g.fillStyle = 'rgba(0,0,0,' + shut + ')'; g.fillRect(0, 0, W, H); } }, body, edge, left, right, foot, rpm, off: at(t, 0.25, 0.6), temps: 1 }, {
      under: (g) => {
        if (lineOn > 0) { bus(g, half, lineColor, lineOn, 2.8); spark(g, 960, WING.y, COPPER, lineOn, 0.8 + 0.4 * (1 - half / 860)); }
      }
    });
  };

  /* ---------- switch studies: route, fold, four stroke, twin L, split flap, compass ---------- */
  const ROUTE = [[960, 620], [960, 500], [720, 430], [720, 330], [1150, 330], [1360, 410], [1460, 456]];
  function routeLine(ctx, k, c, a, w) {
    if (a <= 0.003 || k <= 0) return;
    const lens = []; let total = 0; for (let i = 1; i < ROUTE.length; i++) { const d = Math.hypot(ROUTE[i][0] - ROUTE[i - 1][0], ROUTE[i][1] - ROUTE[i - 1][1]); lens.push(d); total += d; }
    let left = total * k01(k); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = w || 4.4; ctx.strokeStyle = rgba(c, a); ctx.shadowColor = rgba(c, a * 0.85); grow(ctx, 18);
    ctx.beginPath(); ctx.moveTo(ROUTE[0][0], ROUTE[0][1]);
    for (let i = 1; i < ROUTE.length && left > 0; i++) { const u = Math.min(1, left / lens[i - 1]); ctx.lineTo(mix(ROUTE[i - 1][0], ROUTE[i][0], u), mix(ROUTE[i - 1][1], ROUTE[i][1], u)); left -= lens[i - 1]; }
    ctx.stroke(); ctx.restore();
  }
  function arrow(ctx, x, y, c, a) { if (a <= 0.003) return; ctx.save(); ctx.translate(x, y); ctx.fillStyle = rgba(c, a); ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(9, 10); ctx.lineTo(0, 6); ctx.lineTo(-9, 10); ctx.closePath(); ctx.fill(); ctx.restore(); }
  function foldedMap(ctx, cx, cy, w, h, a) {
    if (a <= 0.003) return; const x = cx - w / 2, y = cy - h / 2;
    ctx.save(); ctx.globalAlpha *= a; ctx.fillStyle = 'rgba(12,18,27,.96)'; ctx.fillRect(x, y, w, h); ctx.strokeStyle = rgba(COPPER, 0.8); ctx.lineWidth = 1.5; ctx.strokeRect(x, y, w, h);
    ctx.strokeStyle = rgba(COPPER, 0.32); ctx.lineWidth = 1; for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x + w * i / 4, y); ctx.lineTo(x + w * i / 4, y + h); ctx.stroke(); } for (let j = 1; j < 3; j++) { ctx.beginPath(); ctx.moveTo(x, y + h * j / 3); ctx.lineTo(x + w, y + h * j / 3); ctx.stroke(); }
    ctx.strokeStyle = rgba(COPPER, 0.9); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + w * .16, y + h * .78); ctx.lineTo(x + w * .42, y + h * .42); ctx.lineTo(x + w * .62, y + h * .56); ctx.lineTo(x + w * .84, y + h * .2); ctx.stroke();
    ctx.fillStyle = rgba(COPPER, 0.85); ctx.beginPath(); ctx.arc(x + w * .16, y + h * .78, 4, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  function twinL(ctx, side, k, c, a) {
    if (a <= 0.003 || k <= 0) return; const x0 = side < 0 ? 300 : 1620, x1 = side < 0 ? 540 : 1380, y0 = 335, y1 = 570, q = k01(k);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = rgba(c, a); ctx.shadowColor = rgba(c, a * 0.9); grow(ctx, 22); ctx.beginPath();
    if (q < 0.5) { ctx.moveTo(x0, y1); ctx.lineTo(x0, mix(y1, y0, q * 2)); } else { ctx.moveTo(x0, y1); ctx.lineTo(x0, y0); ctx.lineTo(mix(x0, x1, (q - 0.5) * 2), y0); }
    ctx.stroke(); ctx.restore();
  }
  function compassRose(ctx, a, ang, c) {
    const x = 960, y = 360, r = 126; if (a <= 0.003) return; ctx.save(); ctx.globalAlpha *= a; ctx.translate(x, y); ctx.strokeStyle = rgba(c, 0.55); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 12; i++) { const q = i * Math.PI / 6, l = i % 3 ? 12 : 24; ctx.beginPath(); ctx.moveTo(Math.cos(q) * r, Math.sin(q) * r); ctx.lineTo(Math.cos(q) * (r - l), Math.sin(q) * (r - l)); ctx.stroke(); }
    ctx.save(); ctx.rotate(ang); ctx.fillStyle = rgba(COPPER, 0.95); ctx.shadowColor = rgba(COPPER, 0.8); grow(ctx, 18); ctx.beginPath(); ctx.moveTo(0, -r * 0.82); ctx.lineTo(11, 0); ctx.lineTo(0, r * 0.28); ctx.lineTo(-11, 0); ctx.closePath(); ctx.fill(); ctx.fillStyle = rgba(C.ink, 0.9); ctx.beginPath(); ctx.moveTo(0, r * 0.85); ctx.lineTo(8, 0); ctx.lineTo(0, -r * 0.2); ctx.lineTo(-8, 0); ctx.closePath(); ctx.fill(); ctx.restore(); ctx.restore();
  }
  function flapTiles(ctx, t, closing) {
    const cols = 8, rows = 4, tw = W / cols, th = H / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const dist = Math.hypot((c + 0.5) / cols - 0.5, (r + 0.5) / rows - 0.5), start = (closing ? 1.1 : 0.18) + dist * 0.6, p = at(t, start, start + 0.42);
      const sy = closing ? (p < 0.5 ? 0 : (p - 0.5) * 2) : (p < 0.5 ? 1 - p * 2 : 0); if (sy <= 0.01) continue;
      ctx.save(); ctx.translate((c + 0.5) * tw, (r + 0.5) * th); ctx.scale(1, sy); ctx.fillStyle = '#070a10'; ctx.fillRect(-tw / 2 + 1, -th / 2 + 1, tw - 2, th - 2); ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fillRect(-tw / 2 + 1, -1, tw - 2, 2); ctx.restore();
    }
  }
  STYLES.route.getIn = (ctx, t, c) => {
    const m = model(c), engine = theme.engineLight(m), col = blend(COPPER, engine, 0.4), phone = c.map > 0, k = glide(at(t, 0.12, 1.7)), vals = at(t, 1.9, 2.7);
    const rpm = 7000 * (t < 2.45 ? soft(at(t, 0.8, 1.6)) : 1 - soft(at(t, 2.45, 3.05))), wordA = phone ? 0 : soft(at(t, 1.0, 1.6)) * (1 - soft(at(t, 2.8, 3.5)));
    cluster(ctx, c, { map: 1, shut: (g) => { const a = 1 - soft(at(t, 1.4, 2.2)); if (a > 0) { g.fillStyle = 'rgba(0,0,0,' + a + ')'; g.fillRect(0, 0, W, H); } }, body: soft(at(t, 0.7, 1.7)), edge: at(t, 0.9, 1.5), left: vals, right: vals, foot: at(t, 2.15, 2.85), rpm, off: at(t, 3.4, 3.72), temps: at(t, 2.0, 2.7) }, {
      under: (g) => { if (!phone) word(g, wordA, 322, 54, col); },
      over: (g) => { if (k > 0) { routeLine(g, k, col, 0.95, 4.4); arrow(g, ROUTE[0][0], ROUTE[0][1] + 8, col, 0.9 * (1 - soft(at(t, 2.9, 3.4)))); } if (k > 0.94) { const x = ROUTE[ROUTE.length - 1][0], y = ROUTE[ROUTE.length - 1][1]; halo(g, x, y, 120, 90, col, 0.6 * at(t, 1.5, 1.9) * (1 - soft(at(t, 3.0, 3.5)))); } }
    });
  };
  STYLES.route.bye = (ctx, t, c) => {
    const m = model(c), engine = theme.engineLight(m), col = blend(COPPER, engine, 0.4), k = 1 - soft(at(t, 0.3, 1.3)), body = 1 - soft(at(t, 1.0, 2.2)), edge = 1 - soft(at(t, 0.9, 2.0));
    cluster(ctx, c, { map: 1, shut: (g) => { const a = soft(at(t, 1.1, 2.2)); if (a > 0) { g.fillStyle = 'rgba(0,0,0,' + a + ')'; g.fillRect(0, 0, W, H); } }, body, edge, left: 1 - at(t, 0.05, 0.65), right: 1 - at(t, 0.05, 0.65), foot: 1 - at(t, 0, 0.55), rpm: 680 * (1 - soft(at(t, 0.2, 0.9))), temps: 1 }, {
      over: (g) => { routeLine(g, k, col, 0.95, 4.4); if (k > 0.02) { arrow(g, ROUTE[0][0], ROUTE[0][1] + 8, col, 0.9 * (1 - at(t, 2.8, 3.2))); halo(g, ROUTE[ROUTE.length - 1][0], ROUTE[ROUTE.length - 1][1], 100, 80, col, 0.5 * k); } }
    });
  };
  STYLES.fold.getIn = (ctx, t, c) => {
    const open = soft(at(t, 0.35, 1.55)), w = 260 + 1340 * open, h = 160 + 500 * open, vals = at(t, 2.0, 2.7), phone = c.map > 0;
    const rpm = 7000 * (t < 2.5 ? soft(at(t, 0.9, 1.7)) : 1 - soft(at(t, 2.5, 3.1))), wordA = phone ? 0 : soft(at(t, 1.25, 1.8)) * (1 - soft(at(t, 2.8, 3.5)));
    cluster(ctx, c, { map: 1, shut: (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.clearRect(960 - w / 2, 360 - h / 2, w, h); }, body: soft(at(t, 0.9, 1.9)), edge: at(t, 1.05, 1.55), left: vals, right: vals, foot: at(t, 2.2, 2.9), rpm, off: at(t, 3.4, 3.72), temps: at(t, 2.1, 2.8) }, {
      under: (g) => { if (!phone) word(g, wordA, 322, 54, COPPER); },
      over: (g) => { foldedMap(g, 960, 360, w, h, 1 - soft(at(t, 0.85, 1.4))); }
    });
  };
  STYLES.fold.bye = (ctx, t, c) => {
    const open = 1 - soft(at(t, 0.3, 1.45)), w = 260 + 1340 * open, h = 160 + 500 * open, body = 1 - soft(at(t, 0.9, 2.1)), edge = 1 - soft(at(t, 0.8, 1.9));
    cluster(ctx, c, { map: 1, shut: (g) => { g.fillStyle = 'rgba(0,0,0,' + (1 - open) + ')'; g.fillRect(0, 0, W, H); g.clearRect(960 - w / 2, 360 - h / 2, w, h); }, body, edge, left: 1 - at(t, 0.05, 0.65), right: 1 - at(t, 0.05, 0.65), foot: 1 - at(t, 0, 0.55), rpm: 680 * (1 - soft(at(t, 0.2, 0.9))), temps: 1 }, {
      over: (g) => { foldedMap(g, 960, 360, w, h, 0.25 + 0.75 * soft(at(t, 0.5, 1.4))); }
    });
  };
  /* ---------- Twin L: four L signatures become the four glass cards ----------
   * Each side has an outer long L and an inner short L. They begin as the G22 headlight pair and
   * travel, leg by leg, to the outer corners of the left/right big panels and the top small cards. */
  const ICE = [143, 208, 255];
  /* G22 DRL diagram from photo 10: each C is five points / four straight segments:
   * A short left arm -> B bottom-left -> C bottom-right -> D diagonal top -> E short top arm. */
  const C_LONG = [[90, 460], [230, 585], [775, 585], [970, 320], [870, 232]];
  const C_SHORT = [[940, 460], [1065, 585], [1620, 585], [1815, 320], [1710, 232]];
  const TD = (p) => [252 + 0.31 * p[0], 340 + 0.31 * p[1]];
  const TM = (p) => [1920 - p[0], p[1]];
  const MIR = (p) => [1905 - p[0], p[1]];
  const TWIN_POSE = {
    /* 3 = short C left/outer, 4 = long C left/inner; 1 = long C right/inner, 2 = short C right/outer.
     * 34 goes to the right-hand cards (3 -> nav, 4 -> rev); 12 goes to the left-hand cards (1 -> speed, 2 -> left card). */
    lb: { from: C_LONG.map(MIR).map(TD).map(TM), to: [[4, 624], [4, 624], [466, 624], [555, 404], [555, 404]] },
    ls: { from: C_SHORT.map(MIR).map(TD).map(TM), to: [[194.4, 240], [194.4, 240], [560.4, 240], [615, 90], [615, 90]] },
    rs: { from: C_SHORT.map(MIR).map(TD), to: [[1671.4, 240], [1671.4, 240], [1305.6, 240], [1251, 90], [1251, 90]] },
    rb: { from: C_LONG.map(MIR).map(TD), to: [[1887, 624], [1887, 624], [1454, 624], [1365, 404], [1365, 404]] }
  };
  /* The C moves in the card-edge / docking-post language: a narrow bright strip with a glow,
   * not a fat neon tube. At the target the short arms collapse and the bottom + diagonal become
   * the card's existing inner vertical and bottom edge. */
  function twinC(ctx, p, k, col, a, w) {
    if (a <= 0.003) return; const q = k01(k), pts = p.from.map((v, i) => [mix(v[0], p.to[i][0], q), mix(v[1], p.to[i][1], q)]);
    const path = () => { ctx.beginPath(); pts.forEach((v, i) => { if (i) ctx.lineTo(v[0], v[1]); else ctx.moveTo(v[0], v[1]); }); };
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.shadowColor = rgba(col, a * 0.8); ctx.shadowBlur = mix(24, 14, q); ctx.strokeStyle = rgba(col, a); ctx.lineWidth = mix(5.2, 7.6, q) * (w || 1); path(); ctx.stroke();
    ctx.shadowBlur = 0; ctx.strokeStyle = rgba([255, 255, 255], a * 0.62); ctx.lineWidth = mix(1.1, 1.6, q); path(); ctx.stroke();
    ctx.restore();
  }  function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r); ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath(); }
  function twinCardHead(ctx, x, y, w, h, col, side, a) {
    ctx.save(); ctx.globalAlpha *= a; const f = ctx.createLinearGradient(x, y, x + w, y + h); f.addColorStop(0, 'rgba(18,26,39,.97)'); f.addColorStop(0.7, 'rgba(8,13,22,.97)'); f.addColorStop(1, 'rgba(6,10,17,.98)'); ctx.fillStyle = f; roundRect(ctx, x, y, w, h, 16); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.11)'; ctx.lineWidth = 1.2; ctx.stroke();
    /* the card's own inner vertical and bottom edge: this is what an arriving DRL becomes */
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(col, 0.95); ctx.shadowColor = rgba(col, 0.65); grow(ctx, 13); ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.beginPath();
    if (side < 0) { ctx.moveTo(x + w - 2, y + h); ctx.lineTo(x + w - 2, y + 14); ctx.quadraticCurveTo(x + w - 2, y + 2, x + w - 14, y + 2); ctx.moveTo(x + w - 2, y + h); ctx.lineTo(x + w * 0.3, y + h); } else { ctx.moveTo(x + 2, y + h); ctx.lineTo(x + 2, y + 14); ctx.quadraticCurveTo(x + 2, y + 2, x + 14, y + 2); ctx.moveTo(x + 2, y + h); ctx.lineTo(x + w * 0.7, y + h); }
    ctx.stroke(); ctx.restore(); ctx.restore();
  }  function twinCards(ctx, leftA, navA, engine) {
    if (leftA > 0.003) {
      ctx.save(); ctx.globalAlpha *= leftA;
      glass(ctx, { x: 615, y: 90, w: 366, h: 150, side: -1, run: 0, light: COPPER, edge: 9, grow: 1 });
      text(ctx, 'TYRES', 289, 139, 22, 600, C.soft); value(ctx, '2.4', 'bar', 289, 190, 42, C.ink); text(ctx, 'FRONT LEFT  ·  SET 2.4 bar', 289, 218, 18, 500, C.dim);
      ctx.restore();
    }
    if (navA > 0.003) {
      ctx.save(); ctx.globalAlpha *= navA;
      glass(ctx, { x: 1251, y: 90, w: 366, h: 150, side: 1, run: 0, light: engine, edge: 9, grow: 1 });
      text(ctx, 'NEXT TURN', 1286, 139, 22, 600, C.soft); value(ctx, '2.1', 'mi', 1286, 184, 40, C.ink); text(ctx, 'Market St  ·  4 min', 1286, 211, 19, 500, C.dim);
      ctx.restore();
    }
  }  const twinK = (t, small) => glide(at(t, small ? 0.92 : 0.76, small ? 1.8 : 1.68));

STYLES.stroke.getIn = (ctx, t, c) => {
    const strokes = [0.28, 0.62, 0.96, 1.30], cols = [ICE, HOT, EMBER, COPPER], hit = (i) => soft(at(t, strokes[i], strokes[i] + 0.28)), prog = (hit(0) + hit(1) + hit(2) + hit(3)) / 4, phone = c.map > 0;
    cluster(ctx, c, { map: 1, shut: (g) => { const a = 1 - soft(at(t, 1.55, 2.2)); if (a > 0) { g.fillStyle = 'rgba(0,0,0,' + a + ')'; g.fillRect(0, 0, W, H); } }, body: prog, edge: at(t, 0.25, 0.7), left: at(t, 1.35, 2.0), right: at(t, 0.45, 0.7), foot: at(t, 2.1, 2.8), rpm: 7000 * prog * (1 - soft(at(t, 2.45, 3.15))), off: at(t, 3.4, 3.72), temps: at(t, 1.45, 2.0) }, {
      under: (g) => { if (!phone) word(g, soft(at(t, 1.7, 2.3)) * (1 - soft(at(t, 2.9, 3.5))), 322, 54, COPPER); },
      over: (g) => { const anchor = [360, 640, 1280, 1560]; strokes.forEach((s, i) => { const a = hit(i), q = at(t, s, s + 0.45); if (a > 0.02) { halo(g, anchor[i], 600, 150 + 180 * q, 50 + 30 * q, cols[i], 0.32 * a); spark(g, anchor[i], 600, cols[i], a * 0.7, 0.5 + 0.2 * q); ray(g, 960 + (anchor[i] - 960) * q, anchor[i], cols[i], 0.35 * a, 2); } }); if (hit(3) > 0.02) halo(g, 960, 600, 520, 90, COPPER, 0.25 * hit(3)); }
    });
  };
  STYLES.stroke.bye = (ctx, t, c) => {
    const tops = [0.45, 0.9, 1.35, 1.8], hit = (i) => soft(at(t, tops[i], tops[i] + 0.34)), prog = 1 - (hit(0) + hit(1) + hit(2) + hit(3)) / 4;
    cluster(ctx, c, { map: 1, shut: (g) => { const a = soft(at(t, 1.35, 2.3)); if (a > 0) { g.fillStyle = 'rgba(0,0,0,' + a + ')'; g.fillRect(0, 0, W, H); } }, body: 1 - soft(at(t, 0.7, 2.15)), edge: 1 - soft(at(t, 0.9, 2.15)), left: 1 - at(t, 0.05, 0.65), right: 1 - at(t, 0.05, 0.65), foot: 1 - at(t, 0, 0.55), rpm: 680 * prog, temps: 1 }, {
      over: (g) => { const anchor = [360, 640, 1280, 1560]; tops.forEach((s, i) => { const a = hit(i); if (a > 0.02) { halo(g, anchor[i], 600, 150 + 160 * at(t, s, s + 0.5), 50, COPPER, 0.26 * a); spark(g, anchor[i], 600, COPPER, a * 0.55, 0.45 + 0.2 * at(t, s, s + 0.5)); } }); if (prog > 0.02) halo(g, 960, 600, 260 + 200 * prog, 70, COPPER, 0.16 * prog); }
    });
  };
  STYLES.twin.getIn = (ctx, t, c) => {
    const m = model(c), engine = theme.engineLight(m), phone = c.map > 0, leftOn = phone, navOn = phone, kb = glide(at(t, 0.76, 1.68)), ks = glide(at(t, 0.92, 1.8));
    const cardA = soft(at(t, 1.68, 1.98)), lAL = at(t, 0.03, 0.28) * (1 - soft(at(t, 1.68, 1.92))), lAS = at(t, 0.03, 0.28) * (1 - soft(at(t, 1.8, 2.02))), close = at(t, 1.68, 1.95), cL = blend(HOT, COPPER, soft(at(t, 0.3, 1.6))), cR = blend(HOT, engine, soft(at(t, 0.3, 1.6)));
    const kL = leftOn ? ks : 0, kR = navOn ? ks : 0, fadeS = at(t, 0.03, 0.28) * (1 - soft(at(t, 0.55, 1.1))), shortAL = leftOn ? lAS : fadeS, shortAR = navOn ? lAS : fadeS;
    cluster(ctx, c, { map: 1, shut: (g) => { const a = 1 - soft(at(t, 0.95, 1.65)); if (a > 0) { g.fillStyle = 'rgba(0,0,0,' + a + ')'; g.fillRect(0, 0, W, H); } }, body: soft(at(t, 1.35, 1.85)), edge: at(t, 1.68, 1.95), left: at(t, 2.0, 2.7), right: at(t, 2.0, 2.7), foot: at(t, 2.1, 2.8), rpm: 7000 * soft(at(t, 1.3, 1.9)) * (t < 2.55 ? 1 : 1 - soft(at(t, 2.55, 3.2))), off: at(t, 3.4, 3.72), temps: at(t, 2.0, 2.7) }, {
      under: (g) => { if (!phone) word(g, soft(at(t, 1.45, 2.05)) * (1 - soft(at(t, 2.9, 3.5))), 322, 54, COPPER); },
      over: (g) => { twinCards(g, leftOn ? cardA : 0, navOn ? cardA : 0, engine); twinC(g, TWIN_POSE.lb, kb, cL, lAL, 1, close); twinC(g, TWIN_POSE.rb, kb, cR, lAL, 1, close); twinC(g, TWIN_POSE.ls, kL, cL, shortAL, 1, close); twinC(g, TWIN_POSE.rs, kR, cR, shortAR, 1, close); }
    });
  };
  STYLES.twin.bye = (ctx, t, c) => {
    const m = model(c), engine = theme.engineLight(m), kb = 1 - soft(at(t, 0.85, 1.95)), ks = 1 - soft(at(t, 0.95, 2.05));
    const cardA = 1 - soft(at(t, 0.35, 0.95)), lA = 1 - soft(at(t, 2.4, 2.95)), close = 1, cL = blend(COPPER, HOT, soft(at(t, 1.2, 2.4))), cR = blend(engine, HOT, soft(at(t, 1.2, 2.4))), phone = c.map > 0, leftOn = phone, navOn = phone, kL = ks, kR = ks, shortA = lA, shortClose = 1;
    cluster(ctx, c, { map: 1, shut: (g) => { const a = soft(at(t, 1.35, 2.35)); if (a > 0) { g.fillStyle = 'rgba(0,0,0,' + a + ')'; g.fillRect(0, 0, W, H); } }, body: 1 - soft(at(t, 1.05, 2.2)), edge: 1 - soft(at(t, 0.9, 2.1)), left: 1 - at(t, 0.05, 0.65), right: 1 - at(t, 0.05, 0.65), foot: 1 - at(t, 0, 0.55), rpm: 680 * (1 - soft(at(t, 0.15, 0.8))), off: at(t, 0.35, 0.75), temps: 1 }, {
      over: (g) => { twinCards(g, leftOn ? cardA : 0, navOn ? cardA : 0, engine); twinC(g, TWIN_POSE.lb, kb, cL, lAL, 1, close); twinC(g, TWIN_POSE.rb, kb, cR, lAL, 1, close); twinC(g, TWIN_POSE.ls, kL, cL, shortAL, 1, close); twinC(g, TWIN_POSE.rs, kR, cR, shortAR, 1, close); }
    });
  };
  STYLES.flap.getIn = (ctx, t, c) => {
    const phone = c.map > 0; cluster(ctx, c, { map: 1, body: 1, edge: 1, left: 1, right: 1, foot: 1, rpm: 0, off: at(t, 2.9, 3.25), temps: 1 }, { under: (g) => { if (!phone) word(g, soft(at(t, 0.9, 1.7)) * (1 - soft(at(t, 2.9, 3.4))), 322, 54, COPPER); }, over: (g) => flapTiles(g, t, false) });
  };
  STYLES.flap.bye = (ctx, t, c) => {
    const phone = c.map > 0; cluster(ctx, c, { map: 1, body: 1, edge: 1, left: 1 - at(t, 0.05, 0.7), right: 1 - at(t, 0.05, 0.7), foot: 1 - at(t, 0, 0.6), rpm: 680 * (1 - soft(at(t, 0.2, 0.9))), temps: 1 }, { under: (g) => { if (!phone) word(g, 0.9 * (1 - soft(at(t, 1.0, 1.7))), 322, 54, COPPER); }, over: (g) => flapTiles(g, t, true) });
  };
  STYLES.compass.getIn = (ctx, t, c) => {
    const ang = mix(-0.7, -Math.PI / 2, glide(at(t, 0.15, 0.95))) + 0.08 * Math.sin(t * 15) * (1 - at(t, 0.7, 0.95)), ca = at(t, 0.1, 0.35) * (1 - soft(at(t, 0.9, 1.5))), vals = at(t, 1.8, 2.6), phone = c.map > 0;
    cluster(ctx, c, { map: 1, shut: (g) => { const a = 1 - soft(at(t, 0.9, 1.7)); if (a > 0) { g.fillStyle = 'rgba(0,0,0,' + a + ')'; g.fillRect(0, 0, W, H); } }, body: soft(at(t, 0.9, 1.8)), edge: at(t, 1.05, 1.55), left: vals, right: vals, foot: at(t, 2.1, 2.8), rpm: 7000 * soft(at(t, 0.9, 1.8)) * (t < 2.45 ? 1 : 1 - soft(at(t, 2.45, 3.05))), off: at(t, 3.4, 3.72), temps: at(t, 2.0, 2.7) }, {
      under: (g) => { if (!phone) word(g, soft(at(t, 1.3, 1.9)) * (1 - soft(at(t, 2.8, 3.5))), 322, 54, COPPER); }, over: (g) => compassRose(g, ca, ang, COPPER)
    });
  };
  STYLES.compass.bye = (ctx, t, c) => {
    const ca = at(t, 0.65, 1.15) * (1 - soft(at(t, 2.75, 3.1))), ang = mix(-Math.PI / 2, -0.7, at(t, 0.8, 2.2)) + 0.05 * Math.sin(t * 9) * (1 - at(t, 1.9, 2.3));
    cluster(ctx, c, { map: 1, shut: (g) => { const a = soft(at(t, 1.0, 1.9)); if (a > 0) { g.fillStyle = 'rgba(0,0,0,' + a + ')'; g.fillRect(0, 0, W, H); } }, body: 1 - soft(at(t, 1.0, 2.2)), edge: 1 - soft(at(t, 0.9, 2.05)), left: 1 - at(t, 0.05, 0.65), right: 1 - at(t, 0.05, 0.65), foot: 1 - at(t, 0, 0.55), rpm: 680 * (1 - soft(at(t, 0.2, 0.9))), temps: 1 }, { over: (g) => compassRose(g, ca, ang, COPPER) });
  };

  /* ---------- one picture ---------- */
  let T = 0, wasS = null;
  function draw() {
    const g = where(T), t = T - g.from, c = carAt(T), st = STYLES[set.style];
    if (c.map > 0) { map.follow(c.s, c.v, 1e9, false, 0.016, wasS === null || Math.abs(c.s - wasS) > 3); wasS = c.s; map.render(Math.round(1632 * px), Math.round(656 * px)); }
    main.setTransform(px, 0, 0, px, 0, 0); main.globalAlpha = 1; main.clearRect(0, 0, W, H); main.textBaseline = 'alphabetic';
    if (g.name === 'get' && t < st.get) st.getIn(main, t, c); else if (g.name === 'leave') st.bye(main, t, c); else cluster(main, c, FULL);
    if (set.style === 'twin' && !(g.name === 'get' && t < st.get) && g.name !== 'leave') {
      const mt = model(carAt(T)), eng = theme.engineLight(mt);
      const hasShort = c.map > 0;
      twinCards(main, hasShort ? 1 : 0, hasShort ? 1 : 0, eng);
    }
  }

  /* ---------- the page around it ---------- */
  const SAY = {
    get: { light: 'You get in. One light becomes a line, parts, and its halves turn into the edges of the panels. The right one is ice blue: the engine is cold.', red: 'You get in. The rev counter fires up alone, block by block. From the last block the light runs through the whole cluster.', road: 'You get in. Lights of a night road come towards you. The last two stop and become the edges of the panels.', power: 'You get in. A horizontal meridian turns on from the centre. The glass panels rise into it, the rev counter runs its self-test, and then the map and values arrive.',
      route: 'You get in. A route draws out of the bottom of the map and runs into the rev strip. The panels rise around it and the map opens around the road.',
      fold: 'You get in. A folded paper map opens from the centre of the dash, crease by crease. The panels and rev counter unfold with it.',
      stroke: 'You get in. Four engine strokes pulse through the cluster. Each pulse lifts the panels and lights the rev counter.',
      twin: 'You get in. Four G22 DRL C-lines light up like the front of the car: the left pair is 3 and 4, the right pair 1 and 2. The 3 C slides to the navigation card, 4 to the rev card; 1 to the speed card, 2 to the left card. Each C changes from warm DRL white to the destination card colour as it translates, then docks on the card’s existing inner and bottom edges. No separate border is drawn; if a card is not on screen, its short C fades out. The music card is untouched.',
      flap: 'You get in. The dashboard is a departure board. Split-flap tiles flip away from the centre and reveal the live cluster.',
      compass: 'You get in. A compass needle swings and finds north. The meridian opens from it and the map and panels follow.' },
    start: { any: 'You start the engine. OFF goes, the revs settle{later:, and the map comes as soon as the phone is connected}.' },
    drive: { any: 'The drive, half an hour in four seconds. The engine warms up, and its edge turns from ice blue to copper.' },
    off: { any: 'You switch off. The revs run down, everything else stays while you sit in the car.' },
    leave: { light: 'You leave. The two edges close like a curtain, become one line, and it sinks into a last spark.', red: 'You leave. The revs light up once more and count down. The last block glows on for a moment.', road: 'You leave. First the drive in three numbers, then two red lights that drive off into the dark.', power: 'You leave. The values drain, the panels fold into the horizontal meridian, and the line retracts to a last spark.',
      route: 'You leave. The revs and values withdraw along the route; the panels fold back and the road retracts to the starting arrow.',
      fold: 'You leave. The map folds back along its creases, taking the panels and values with it.',
      stroke: 'You leave. The four strokes slow down, the revs drain and the panels settle back into the dark.',
      twin: 'You leave. The values and the map go first. The four C-lines lift off the existing card edges, return to their headlights across the centre, and go out.',
      flap: 'You leave. Split-flap tiles fall back across the cluster and close it like a departure board at the end of the day.',
      compass: 'You leave. The compass needle drifts off north, the meridian closes and the map folds into the point of the needle.' }
  };
  let playing = false, stop = 0, last = 0, dirty = true, said = '';
  function say() { const n = where(T).name, s = (SAY[n][set.style] || SAY[n].any).replace(/\{later:(.*?)\}/, set.phone === 'now' ? '' : '$1'); if (s !== said) $('now').textContent = said = s; document.querySelectorAll('#moments button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.go === n))); }
  function play(from, to) { if (from !== undefined) T = from; stop = to === undefined ? total : to; playing = true; $('play').textContent = 'Pause'; say(); }
  function pause() { playing = false; $('play').textContent = 'Play'; }
  function moment(name) { const s = seg(name); play(s.from, name === 'start' ? s.from + s.len : s.from + s.len - 0.01); }
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    if (playing) { T += dt * Number(set.pace); if (T >= stop) { T = Math.min(stop, total - 0.001); pause(); } dirty = true; }
    if (dirty) { dirty = false; draw(); say(); const r = $('time'); r.value = T; r.style.setProperty('--p', T / total * 100 + '%'); $('clock').textContent = T.toFixed(1) + ' s'; r.setAttribute('aria-valuetext', T.toFixed(1) + ' seconds'); }
    requestAnimationFrame(frame);
  }
  function layout() {
    if (stick.classList.contains('on')) { const w = innerWidth, h = innerHeight, side = h > w * 1.15, a = side ? h : w, b = side ? w : h, fw = Math.min(a, b * 8 / 3); stick.style.setProperty('--fw', fw + 'px'); stick.style.setProperty('--fh', fw * 3 / 8 + 'px'); stick.style.setProperty('--ft', side ? '90deg' : '0deg'); }
    px = stage.clientWidth * Math.min(2, devicePixelRatio || 1) / W; ui.width = Math.round(W * px); ui.height = Math.round(H * px); tmp = tmp || document.createElement('canvas'); tmp.width = ui.width; tmp.height = ui.height; dirty = true;
  }
  function choose(style) { set.style = style; lay(); $('time').max = total; document.querySelectorAll('.fn').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.style === style))); dirty = true; }
  function full(on) { stick.classList.toggle('on', on); layout(); if (on && stick.requestFullscreen) stick.requestFullscreen().catch(() => {}); if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => {}); (on ? $('shut') : $('full')).focus(); }

  function start(saved) {
    map = new window.PhoneMap(mapEl); map.app = 'apple'; map.look = 'dark'; map.free = true; theme = new window.Theme(); sim = null;
    if (saved && saved.set) Object.assign(set, saved.set);
    const q = new URLSearchParams(location.search); if (q.get('style') && STYLES[q.get('style')]) set.style = q.get('style'); if (q.get('phone')) set.phone = q.get('phone');
    ['phone', 'pace'].forEach((k) => { const r = document.querySelector('input[name=' + k + '][value="' + set[k] + '"]'); if (r) r.checked = true; });
    choose(STYLES[set.style] ? set.style : 'light'); layout();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { T = seg('get').from + STYLES[set.style].get; pause(); } else play(0);
    const dbg = q.get('t');
    if (dbg !== null) { pause(); const g = q.get('phase') === 'leave' ? 'leave' : 'get'; T = seg(g).from + Number(dbg); draw(); say(); dirty = true; }
    requestAnimationFrame(frame);
  }
  $('styles').addEventListener('click', (e) => { const b = e.target.closest('.fn'); if (b) { choose(b.dataset.style); play(0); } });
  $('moments').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) moment(b.dataset.go); });
  $('play').addEventListener('click', () => { if (playing) pause(); else play(T >= total - 0.05 ? 0 : T); });
  $('time').addEventListener('input', (e) => { pause(); T = Math.min(Number(e.target.value), total - 0.001); dirty = true; });
  document.querySelectorAll('.seg input').forEach((i) => i.addEventListener('change', () => { set[i.name] = i.value; dirty = true; if (i.name === 'phone') moment('get'); }));
  $('full').addEventListener('click', () => full(true)); $('shut').addEventListener('click', () => full(false));
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && stick.classList.contains('on')) full(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && stick.classList.contains('on')) full(false); });
  new ResizeObserver(layout).observe(stage); addEventListener('resize', layout); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { dirty = true; });

  window.VISIT = { set, choose, moment, pause, play, draw, get segs() { return segs; }, get total() { return total; }, at(name, t) { pause(); T = seg(name).from + t; draw(); say(); dirty = true; }, get canvas() { return [mapEl, ui]; } };
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => ({ set }));
  if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
})();
