'use strict';
/* eyes.js - what a driver would read on the cluster right now, taken from the layers the app has made in the drawing
 * service: every line of text with its color, which pictures are there, where the dials stand. Only what can be seen.
 *
 *   const see = eyes(sceneJson, now);   see.speed === '30', see.color.speed === 'ink', see.on['big.cover'], see.dial.lim
 *   see.wide.mileage                    where a line of text ends, in pixels of the cluster
 *   see.tank                            the line under the range, 0 to 100
 *   see.on.back, see.behind, see.backs  the cover behind the music, the asset it is in, a number that grows with every one sent
 *   see.light(x, y)                     what the map's soft sides leave of it at a point: 0 is black, 1 all of it
 *   see.nativeRect, see.nativeWindow    native uniform and the resulting aperture in panel pixels
 *   see.reveal                         actual value linked to the replacement veil
 *   see.overNative                      visible overlays drawn after that veil which intersect its opening */
const path = require('path');
const Scene = require('./scene');
const A = path.join(__dirname, '..', 'apps', 'meridian_cluster');
const { Theme, NATIVE } = require(path.join(A, 'theme.js'));
const atlas = require(path.join(A, 'art', 'atlas.json'));

/* the app makes its layers in a fixed order: the same theme, made here without a connection, gives the names */
const T = new Theme({ app: 'eyes', socket: '/none', atlas, log: { info() {}, warn() {}, error() {} } });
const LINES = { speed: T.number, unit: T.unit, cruise: T.cruise, average: T.fuel, oil: T.oil.num, water: T.water.num, flake: T.flake, ready: T.G.ready.layers[0], outside: T.outside, mileage: T.mileage, date: T.date, time: T.time, hint: T.hint,
  'big.title': T.quiet.title, 'big.sub': T.quiet.sub, 'foot.title': T.foot.title, 'foot.sub': T.foot.sub, 'card.title': T.card.title, 'card.sub': T.card.sub, exit: T.next.exit, road: T.next.road, left: T.next.left, sign: T.note.num };
/* layers that hold several things: a name for each of them, from the pieces between two moves of the pen */
const SEVERAL = [
  [T.limit, (p) => ({ limit: p[0], next: p[1] })], [T.range, (p) => ({ range: p[0] })], [T.trip, (p) => ({ trip: p[1], driving: p[3] })], [T.next.arrow, (p) => ({ arrow: p[0], dist: p[1] })], [T.next.at, (p) => ({ flag: p[0], arrive: p[1] })],
  [T.quiet.times, (p) => (p.length > 1 ? { 'big.at': p[0], 'big.left': p[1] } : { 'big.volume': p[0] })], [T.notice.hot, (p) => ({ low: p[0], gap: p[1] })], [T.notice.calm, (p) => ({ calm: p.join(' ') })], [T.sum, (p) => ({ sum: p.filter((x) => x[0] !== '<').join(', ') })],
  [T.lanes.ways, (p) => { const i = p.indexOf('then'), L = i < 0 ? p : p.slice(0, i); return { lanes: L.length ? L.join(' ').replace(/ ?<lanes> ?/g, ' | ').replace(/<lane(\w+?)(dim)?>/g, (x, w, d) => (d ? w : w.toUpperCase())) : undefined, then: i < 0 ? undefined : p[i + 1].replace(/^<then(\w+)>$/, '$1') }; }]
];
const THINGS = { light: T.lamp, ground: T.ground, veil: T.G.veil.layers[0], sign: T.sign, back: T.scene, 'big.cover': T.quiet.cover, 'big.phone': T.quiet.phone, 'big.bar': T.quiet.bar, 'foot.cover': T.foot.cover, 'foot.phone': T.foot.phone, 'foot.bar': T.foot.bar, card: T.card.glass, 'card.cover': T.card.cover, 'card.phone': T.card.phone, 'card.bar': T.card.bar, plate: T.next.plate, note: T.note.car, notice: T.notice.car, lanes: T.lanes.glass, sum: T.dusk };
const TONES = { ink: '#f4f7fa', soft: '#c6cfd9', dim: '#93a0b0', ice: '#9ad4ff', amber: '#ffb020', red: '#ff5648', green: '#3ddc84', white: '#ffffff', print: '#15191e', frost: '#eaf6ff' };
const NAMES = {}; Object.keys(atlas.units).forEach((k) => { NAMES[atlas.units[k]] = k; }); Object.keys(atlas.icons).forEach((k) => { NAMES[atlas.icons[k]] = '<' + k + '>'; });

/* a line in words: pictures as <name>, lines not at all. Moves of the pen cut it in pieces */
const cut = {}; function pieces(set, s) {
  const f = atlas.sets[set].font, sets = cut[f] || (cut[f] = Object.keys(atlas.sets).filter((n) => atlas.sets[n].font === f).map((n) => atlas.sets[n].shift).sort((a, b) => b - a)), out = ['']; let moved = false;
  for (const c of s) {
    const k = c.codePointAt(0), n = NAMES[k]; if (n === '<back>' || /^<skip/.test(n)) { moved = true; continue; } if (/^<(rule|set)/.test(n)) continue;
    if (moved && out[out.length - 1]) out.push(''); moved = false; let t = n && n[0] !== '<' ? (/°/.test(n) ? '' : ' ') + n.slice(3) : n || String.fromCodePoint(k - sets.filter((x) => x <= k)[0]);
    if (/^<fill/.test(t)) { const w = 1 << Number(t.slice(5, -1)); t = ''; out.tank = (out.tank || 0) + w; } if (/^<(pump|outside|icy)>/.test(t)) t = ''; if (t === '<then>') t = 'then'; if (t === '<should>') t = 'Should be '; if (/^<open/.test(t)) t = { door: 'Door open', trunk: 'Tailgate open', hood: 'Hood open' }[t.slice(5, -1)]; if (/^<speaker/.test(t)) t = '<speaker' + t.slice(-2);
    out[out.length - 1] += t;
  }
  return out;
}
const plain = (set, s) => pieces(set, s).join('');
function tone(c) {
  let best = '?', d = 0.02;
  Object.keys(TONES).forEach((n) => { const v = [1, 3, 5].map((i) => parseInt(TONES[n].slice(i, i + 2), 16) / 255), e = Math.max(...v.map((x, i) => Math.abs(x - c[i]))); if (e < d) { d = e; best = n; } });
  return best;
}

module.exports = function eyes(json, now) {
  const s = Scene.from(json), see = { color: {}, on: {}, dial: {}, alpha: {}, wide: {} };
  const last = (l, f) => { const k = Object.keys(l.anims).filter((n) => f(l.anims[n])); return k.length ? l.anims[k[k.length - 1]] : null; };
  const value = (ref) => { const v = s.items.get(ref); if (!v) return [0]; const a = last(v, () => true); return a ? Scene.play(a, now) : v.v; };
  // The host window and global cutouts are independent of this layer. Read even the hidden
  // veil: stopping the theme must reset its kept blend and dial, not just make it invisible.
  const veil = s.items.get(THINGS.veil.ref), rect = veil && veil.uniforms.u_native && veil.uniforms.u_native.v;
  if (veil) {
    see.veilBlend = veil.blend; see.veilZ = veil.z;
    if (rect && rect.length === 4 && /\buniform\s+vec4\s+u_native\b/.test(veil.fs)) see.nativeRect = rect.join();
    const ref = veil.links.u_reveal;
    if (T.D.native && ref === T.D.native.ref && s.items.has(ref) && /\buniform\s+float\s+u_reveal\b/.test(veil.fs)) see.reveal = value(ref)[0];
    if (veil.visible && veil.links.u_a) see.veilAlpha = value(veil.links.u_a)[0];
  }
  see.hosted = !!s.hosts.map;
  see.layers = 0; s.items.forEach((i) => { if (i.type === 'layer' && i.visible) see.layers++; });
  if (!see.layers) return Object.assign(see, { theme: false, map: false, holes: Object.keys(json.cutouts).length ? 'some' : '' });
  /* the card's title, to see the 25 ms motion in the bench: its place and scale, and whether the display still animates it */
  const ct = json.items.filter((i) => i.ref === T.card.title.ref)[0];
  see.cardTitle = ct ? { x: ct.x, y: ct.y, sx: ct.sx, sy: ct.sy, visible: !!ct.visible, anims: Object.keys(ct.anims).length } : null;
  const read = (layer, names) => {
    const l = s.items.get(layer.ref); if (!l || !l.visible || !l.text) return;
    const a = last(l, (x) => x.property === 'uniform' && x.name === 'u_color'), c = a ? Scene.play(a, now) : l.color, k = a ? Math.max(1e-4, c[3]) : 1; if (c[3] < 0.3) return;
    const p = pieces(layer.set, l.text), is = names(p), f = s.items.get(l.font), q = Scene.layout(l, f), color = tone([c[0] / k, c[1] / k, c[2] / k]);
    Object.keys(is).forEach((n) => { if (!is[n]) return; see[n] = is[n]; see.color[n] = color; see.alpha[n] = c[3]; see.wide[n] = l.x + q.width; });
    if (layer === T.hint) see.hintBaseline = l.y + layer.base;
    if (layer === T.quiet.title || layer === T.quiet.sub) {
      const key = layer === T.quiet.title ? 'titleStyle' : 'subStyle';
      see[key] = { spacing: l.spacing, align: l.align, baseline: l.y + layer.base, center: l.x + (l.align === 'center' ? l.w : q.width) / 2, lost: q.lost };
    }
    if (layer === T.range) see.tank = Math.round((p.tank || 0) / 1.66);
    if (q.width > l.w + 0.5 || q.lost > 1 || Array.from(l.text).length > l.max) see.cut = (see.cut || []).concat(Object.keys(is).join() + ' "' + p.join(' ') + '" ' + q.width + ' in ' + l.w + ', lost ' + q.lost + ', ' + Array.from(l.text).length + ' of ' + l.max);
  };
  Object.keys(LINES).forEach((n) => read(LINES[n], (p) => ({ [n]: p.join('') }))); SEVERAL.forEach((x) => read(x[0], x[1]));
  // the service draws a layer only when all its pictures have come
  Object.keys(THINGS).forEach((n) => { const l = s.items.get(THINGS[n].ref); if (l && l.visible && l.links.u_a && value(l.links.u_a)[0] > 0.3 && Object.keys(l.binds).every((k) => (s.items.get(l.binds[k]) || {}).version > 0)) see.on[n] = true; });
  const lamp = s.items.get(T.lamp.ref);
  if (see.on.light && lamp.z === 4 && !lamp.others_fps) { see.on.brand = true; delete see.on.light; } // same effect, static behind the welcome text
  Object.keys(T.D).forEach((n) => { const v = value(T.D[n].ref); see.dial[n] = v.length === 1 ? Math.round(v[0] * 1000) / 1000 : v; });
  if (see.dial.next < 0.5) delete see.next;                   // its plate has gone, or has not come
  const h = s.hosting('map'); see.theme = true; see.map = !!(h && h.state === 'live') && !see.on.veil; const H = json.hosts.map; if (see.map) see.window = [H.x, H.y, H.w, H.h].join(); see.holes = Object.keys(json.cutouts).map((k) => json.cutouts[k]).map((c) => [c.x, c.y, c.w, c.h].join()).sort().join(' + ');
  if (rect && veil.visible && veil.blend === 'none') {
    const stack = s.stack('panel'), i = stack.indexOf(veil);
    const intersects = (x, y, w, h) => x < rect[0] + rect[2] && rect[0] < x + w && y < rect[1] + rect[3] && rect[1] < y + h;
    see.overNative = [];
    if (i >= 0) {
      // u_r maps the veil's UVs back to panel coordinates. A stale u_r or resized/truncated
      // quad can leave an incorrectly placed hole even though u_native itself is correct.
      const r = veil.uniforms.u_r && veil.uniforms.u_r.v, unit = (n) => Math.min(1, Math.max(0, n));
      if (r && r[2] > 0 && r[3] > 0) {
        const x = (n) => veil.x + veil.w * unit((n - r[0]) / r[2]), y = (n) => veil.y + veil.h * unit((n - r[1]) / r[3]);
        const left = x(rect[0]), top = y(rect[1]);
        see.nativeWindow = [left, top, x(rect[0] + rect[2]) - left, y(rect[1] + rect[3]) - top].join();
      }
      const revs = stack.find((l) => l.links.u_rpm && l.links.u_over);
      for (const [name, l] of [['revs', revs], ['sign', s.items.get(T.sign.ref)], ['limit', s.items.get(T.limit.ref)], ['hint', s.items.get(T.hint.ref)], ['arrow', s.items.get(T.next.arrow.ref)]]) {
        if (!l || stack.indexOf(l) <= i) continue;
        const touches = l.kind === 'text' ? see[name] && Scene.layout(l, s.items.get(l.font)).some((q) => intersects(l.x + q[0], l.y + q[1], q[2], q[3]))
          : l.links.u_a && value(l.links.u_a)[0] > 0.3 && Object.values(l.binds).every((ref) => (s.items.get(ref) || {}).version > 0) && intersects(l.x, l.y, l.w, l.h);
        if (touches) see.overNative.push(name);
      }
    }
  }
  const soft = T.shade.map((l) => s.items.get(l.ref)).filter((l) => l && l.visible);
  see.light = (x, y) => soft.reduce((k, l) => {                            // the same sum as the shader's
    const p = (x - l.x) / l.w, q = (y - l.y) / l.h, a = l.uniforms.u_ax.v, e = Math.abs(p * 2 - 1); if (p < 0 || p > 1 || q < 0 || q > 1) return k;
    const t = Math.min(1, Math.max(0, p * a[0] + q * a[1] + a[2] - a[3] * e * e * e)); return k * t * t * (3 - 2 * t);
  }, 1);
  see.backs = T.backs.reduce((n, ref) => n + (s.items.get(ref) || { version: 0 }).version, 0); see.behind = T.backs[Math.round(see.dial.mix)];
  see.moves = 0; s.items.forEach((i) => { if (i.anims) see.moves += Object.keys(i.anims).length; });
  return see;
};
/* what the cluster has of the light: old renderer animations { uniform: { at, end, keys, interp } }, and the current
 * uniform values that the app now sends every 25 ms (values) */
module.exports.lamp = (json) => {
  const l = json.items.filter((i) => i.ref === T.lamp.ref)[0], see = { values: {} };
  if (l) {
    Object.keys(l.anims).forEach((n) => { const a = l.anims[n]; if (a.property === 'uniform') see[a.name] = { at: a.at, end: a.keys[a.keys.length - 1][0], keys: a.keys.length, interp: a.interp }; });
    Object.keys(l.uniforms || {}).forEach((n) => { see.values[n] = l.uniforms[n].v; });
  }
  return see;
};

// Optional WebGL readback of the submitted background, independent of the scene reader's
// geometry arithmetic. Use the same Panel renderer as the interactive bench, with neither
// higher overlays nor global cutouts: only the local veil may reveal the native rectangle.
module.exports.checkNativePixels = (browser, json, now) => {
  const fs = require('fs'), { pathToFileURL } = require('url'), { execFileSync } = require('child_process');
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'meridian-native-'));
  const frame = { items: json.items.filter((l) => l.type === 'value' || l.ref === T.ground.ref || l.ref === THINGS.veil.ref), hosts: {}, cutouts: {} };
  const script = (name) => pathToFileURL(path.join(__dirname, name + '.js')).href;
  // The only other opening in these two layers is the existing BMW gear window.
  function check(frame, now, box) {
    const cv = document.createElement('canvas'); cv.width = 1920; cv.height = 720;
    const panel = new Panel(cv, cv.width, cv.height), gl = panel.gl;
    panel.draw(Scene.from(frame), now, false);
    if (panel.errors.length) throw Error(panel.errors.join('; '));
    const data = new Uint8Array(1920 * 720 * 4); gl.readPixels(0, 0, 1920, 720, gl.RGBA, gl.UNSIGNED_BYTE, data);
    for (let y = 0; y < 720; y++) for (let x = 0; x < 1920; x++) {
      const native = x >= box[0] && x < box[0] + box[2] && y >= box[1] && y < box[1] + box[3], gear = x >= 1190 && x < 1450 && y >= 660;
      const i = ((719 - y) * 1920 + x) * 4, a = native || gear ? 0 : 255;
      if (data[i] || data[i + 1] || data[i + 2] || data[i + 3] !== a) throw Error('RGBA at ' + [x, y] + ': ' + data.slice(i, i + 4) + ', expected 0,0,0,' + a);
    }
  }
  try {
    const page = path.join(dir, 'check.html'), args = JSON.stringify(frame).replace(/</g, '\\u003c') + ',' + Number(now) + ',' + JSON.stringify(NATIVE);
    fs.writeFileSync(page, '<body><script src="' + script('scene') + '"></script><script src="' + script('panel') + '"></script><script>' +
      'try { (' + check + ')(' + args + '); document.body.textContent="OK"; } catch(e) { document.body.textContent=e.message; }</script>');
    const out = execFileSync(browser, ['--headless', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
      '--user-data-dir=' + path.join(dir, 'profile'), '--dump-dom', pathToFileURL(page).href], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 30000 });
    if (!out.includes('<body>OK</body>')) throw Error('native framebuffer check: ' + out.slice(-600));
  } finally { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 }); }
};
