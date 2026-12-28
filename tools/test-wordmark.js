'use strict';
/* node tools/test-wordmark.js — in-memory native layout and R8 halo checks. */
const assert = require('assert'), zlib = require('zlib');
const A = require('../apps/meridian_cluster/art/atlas.json');
const { Letters } = require('../apps/meridian_cluster/letters');
const { Han } = require('../apps/meridian_cluster/han');
const { SOFT_W, SOFT_H, Wordmark } = require('../apps/meridian_cluster/wordmark');
const Scene = require('../bench/scene');

const han = new Han(A);
try {
  assert(han.ready, han.error);
  const atlas = han.atlas, sheet = Buffer.alloc(atlas.w * atlas.h);
  zlib.inflateRawSync(Buffer.from(A.z, 'base64')).copy(sheet);
  let uploads = 0;
  han.bind({ pixels(ref, rects, bytes) {
    const r = rects[0]; uploads++;
    for (let y = 0; y < r.h; y++) bytes.copy(sheet, (r.y + y) * atlas.w + r.x, y * r.w, (y + 1) * r.w);
    return true;
  } }, 1);
  const L = new Letters(atlas), mark = new Wordmark(atlas, L, han);
  const code = (ch) => atlas.sets.mark ? String.fromCodePoint(atlas.sets.mark.shift + ch.codePointAt(0)) : ch;
  const latin = (s) => Array.from(s).map(code).join('');
  const scene = new Scene(), font = Object.assign({ asset: 1 }, atlas.fonts.T1);
  scene.items.set(1, atlas);
  assert.strictEqual(scene.tables(font), null);
  function native(layout) {
    const quads = Scene.layout({ text: layout.line, w: 720, h: font.line, max: 64, align: 'center', spacing: layout.spacing }, font);
    assert.strictEqual(quads.width, layout.width);
    assert.strictEqual(quads.lost, 0, 'native layer must not cut off glyph ink');
    assert(layout.width <= 720 && layout.spacing >= 4 && layout.spacing <= 16);
    return quads;
  }
  // Compare to an independent 2D Gaussian sampled over Scene's glyph quads.
  // This checks the actual per-letter shapes, bearings, baseline and center.
  function checkSoft(layout) {
    const soft = mark.soft(layout, sheet);
    assert(Buffer.isBuffer(soft) && soft.length === 208 * 36 && SOFT_W === 208 && SOFT_H === 36);
    const ink = new Float64Array(soft.length);
    for (const q of native(layout)) {
      for (let y = 0; y < q[3]; y++) for (let x = 0; x < q[2]; x++) {
        const px = 600 + q[0] + x, py = 322 - font.base + q[1] + y;
        const u = Math.floor((px - 960) / 4 + SOFT_W / 2), v = Math.floor((py - 304) / 4 + SOFT_H / 2);
        assert(u >= 0 && u < SOFT_W && v >= 0 && v < SOFT_H, 'halo window fits the ink');
        ink[v * SOFT_W + u] += sheet[(q[5] + y) * atlas.w + q[4] + x] / 16;
      }
    }
    const mass = (a) => a.reduce((s, v) => s + v, 0);
    assert(mass(ink) > 0 && Math.abs(mass(soft) / mass(ink) - 1) < 0.02, 'preserve coverage');
    assert(soft.some((v, i) => ink[i] === 0 && v > 4), 'halo reaches beyond the native face');
    const sigma = 11 / 4, norm = 2 * Math.PI * sigma * sigma;
    for (let y = 0; y < SOFT_H; y++) for (let x = 0; x < SOFT_W; x++) {
      const actual = soft[y * SOFT_W + x];
      if (!x || !y || x === SOFT_W - 1 || y === SOFT_H - 1) assert.strictEqual(actual, 0, 'clear sampler border');
      if (x % 3 || y % 2) continue;
      let expected = 0;
      for (let b = Math.max(0, y - 11); b <= Math.min(SOFT_H - 1, y + 11); b++)
        for (let a = Math.max(0, x - 11); a <= Math.min(SOFT_W - 1, x + 11); a++)
          expected += ink[b * SOFT_W + a] * Math.exp(-((a - x) * (a - x) + (b - y) * (b - y)) / (2 * sigma * sigma)) / norm;
      assert(Math.abs(actual - expected) < 1.5, 'blurred native glyph mismatch at ' + [x, y]);
    }
    return soft;
  }

  const short = mark.layout('Welcome! AlIzEro');
  assert.strictEqual(short.line, latin('Welcome! AlIzEro'));
  assert.strictEqual(short.spacing, 16);
  checkSoft(short);
  const pair = mark.layout('AV'), kerning = font.K.get(code('A').codePointAt(0) + ',' + code('V').codePointAt(0));
  assert(kerning < 0, 'test an actual kerned pair'); native(pair);

  const empty = mark.layout('😀');
  assert.strictEqual(empty.line, ''); assert.strictEqual(empty.width, 0);
  assert(!mark.soft(empty, sheet).some((v) => v));
  const old = Object.assign({}, atlas, { sets: Object.assign({}, atlas.sets) });
  delete old.sets.mark;
  const fallback = new Wordmark(old, new Letters(old), han).layout('Welcome! AvÉ');
  assert.strictEqual(fallback.line, L.put('t48', 'Welcome! AvÉ')); native(fallback);

  let compressed = false, clipped = false;
  for (let n = 1; n <= 24; n++) {
    const text = 'Welcome! ' + 'W'.repeat(n), r = mark.layout(text);
    native(r);
    if (r.line === latin(text)) {
      if (r.spacing < 16) compressed = true;
      assert(!clipped);
    } else {
      assert(r.line.endsWith(code('…')) && r.spacing === 4);
      const prefix = r.line.slice(0, -code('…').length);
      assert(latin(text).startsWith(prefix));
      assert(Array.from(r.line).every((c) => font.G.has(c.codePointAt(0))), 'no UTF-16 halves');
      if (!clipped) checkSoft(r);
      clipped = true;
    }
  }
  assert(compressed && clipped, 'compress tracking before dropping characters');
  // Slash and accented i have ink beyond the nominal advance.
  for (let n = 1; n <= 24; n++) for (const edge of ['/', 'ĩ', 'ď']) {
    native(mark.layout('Welcome! ' + 'A'.repeat(n) + edge));
    native(mark.layout(edge + 'V'.repeat(n)));
  }
  const mixed = mark.layout('Welcome! éД😀春');
  const slot = han.slots.t48.filter((s) => s.cp === '春'.codePointAt(0))[0];
  assert.strictEqual(mixed.line, latin('Welcome! ') + L.put('t48', 'éД') + String.fromCodePoint(slot.code));
  const before = checkSoft(mixed);
  // Evict the tile with other uses of T1, then re-apply the identical name.
  const others = [];
  for (let cp = 0x4e00; others.length <= han.slotsPerSet + 1; cp++)
    if (han.has('t48', cp)) others.push(String.fromCodePoint(cp));
  for (const ch of others) han.glyph('t48', ch);
  assert(!han.slots.t48.some((s) => s.cp === '春'.codePointAt(0)));
  const writes = uploads, again = mark.layout('Welcome! éД😀春');
  assert.strictEqual(uploads, writes + 1, 'same name repins evicted Han');
  assert.notStrictEqual(again.line, mixed.line, 'fixture forced a different slot');
  assert(before.equals(checkSoft(again)), 'halo follows current atlas slot');
  const longHan = mark.layout(others.concat(others).join(''));
  assert(longHan.line.endsWith(code('…'))); checkSoft(longHan);
  console.log('OK: mixed-case wordmark, T1 fallback, tracking, ellipsis, Han repinning, native alignment and R8 halo');
} finally { han.close(); }
