'use strict';
/* test-han.js - quick local checks for han.js / han.pack / kit ja+cjk (not the bench).
 *
 *   node tools/test-han.js
 *
 * No files are written.  The drawing client is a stub that records atlas tile
 * updates; the atlas itself is the real apps/meridian_cluster/art/atlas.json.
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const A = require(path.join(__dirname, '..', 'apps', 'meridian_cluster', 'art', 'atlas.json'));
const { Letters } = require(path.join(__dirname, '..', 'apps', 'meridian_cluster', 'letters.js'));
const { Han, SIZES } = require(path.join(__dirname, '..', 'apps', 'meridian_cluster', 'han.js'));
const { Theme } = require(path.join(__dirname, '..', 'apps', 'meridian_cluster', 'theme.js'));
const { SOFT_W, SOFT_H } = require('../apps/meridian_cluster/wordmark');
const originalHeight = A.h, originalT3 = A.fonts.T3.glyphs;
const L = new Letters(A);

const writes = [];
const cr = { pixels(ref, rects, px) { writes.push({ ref: ref, r: rects[0], n: px.length }); return true; } };
const h = new Han(A);
assert(h.ready, 'Han should be ready: ' + h.error);
h.bind(cr, 7);
assert.strictEqual(h.atlas.w, 2048);
assert(h.atlas.h <= 2048, 'atlas height ' + h.atlas.h);
console.log('atlas', h.atlas.w + 'x' + h.atlas.h, 'slots/set', h.slotsPerSet, 'base', h.base.toString(16));
for (const n of Object.keys(h.atlas.fonts)) {
  const count = h.atlas.fonts[n].glyphs.split(' ').filter((p) => p.indexOf(':') > 0).length;
  assert(count <= 1024, n + ' has ' + count + ' glyphs');
  console.log(' font', n, count);
}
for (const s of ['t29', 'a24', 't35', 'a27', 't48', 'a32', 't27', 't22', 't24', 'n37', 'n33', 'n38', 's26', 'n60', 'b25', 'exit']) {
  assert(h.slots[s] && h.slots[s].length === h.slotsPerSet, 'set ' + s);
}
assert.strictEqual(Object.keys(h.slots).length, Object.keys(SIZES).length);

/* pack header and coverage */
const pack = fs.readFileSync(path.join(__dirname, '..', 'apps', 'meridian_cluster', 'han.pack'));
assert.strictEqual(pack.toString('ascii', 0, 4), 'TCH1');
assert(pack.length > 10241680 && pack.length < 10300000, 'pack size ' + pack.length);
let glyphs = 0, kana = 0, cjk = 0;
for (let cp = 0; cp < 65536; cp++) {
  if (pack.readUInt32LE(4 + cp * 4) !== pack.readUInt32LE(8 + cp * 4)) {
    glyphs++;
    if (cp >= 0x3040 && cp <= 0x30ff) kana++;
    if (cp >= 0x4e00 && cp <= 0x9fff) cjk++;
  }
}
console.log('pack', glyphs, 'glyphs', kana, 'kana', cjk, 'CJK');
assert(glyphs > 21000 && kana >= 180 && cjk > 20000);
assert(pack.readUInt32LE(4 + 0x3042 * 4) !== pack.readUInt32LE(8 + 0x3042 * 4), 'hiragana a');
assert(pack.readUInt32LE(4 + 0x30a2 * 4) !== pack.readUInt32LE(8 + 0x30a2 * 4), 'katakana a');

/* has / encode / width */
for (const [set, text] of [['t29', '你好世界'], ['t29', '夜に駆ける'], ['t33', ''], ['t24', '曲'], ['a32', '日本語'], ['n33', '12分钟'], ['n38', '低 35'], ['exit', '出口'], ['b25', '分钟']]) {
  if (!h.slots[set]) continue;
  const enc = h.encode(set, text), w = h.width(set, text);
  assert(enc.length > 0, 'encode ' + set + ' ' + text);
  assert(w > 0, 'width ' + set + ' ' + text);
  if (set === 't29' && text === '夜に駆ける') {
    assert.strictEqual(Array.from(enc).length, 5, '5 glyphs for 夜に駆ける');
    assert.strictEqual(w, 5 * 26);
  }
  if (set === 'n33' && text === '12分钟') {
    assert.strictEqual(Array.from(enc).length, 4, '4 glyphs for 12分钟');
  }
  console.log(' encode', set, JSON.stringify(text), '->', Array.from(enc).map((c) => c.codePointAt(0).toString(16)).join(' '), 'w', w);
}
assert(h.has('t29', '夜') && h.has('t29', 'に') && h.has('t29', '駆') && h.has('t29', 'け') && h.has('t29', 'る'));
assert(!h.has('t29', 'A') && !h.has('t29', '1'), 'Latin stays Saira');
assert(h.has('t35', 'ア') && h.has('t48', 'ー') && h.has('a24', '，'));
assert(h.has('t29', '\u3000'), 'ideographic space is a blank full-width glyph');
assert.strictEqual(h.width('t29', '\u3000'), 26);

/* tile writes are per distinct glyph, not per call */
const before = writes.length;
h.encode('a24', '春夏秋冬');
const n1 = writes.length - before;
const before2 = writes.length;
h.encode('a24', '春夏秋冬');
assert.strictEqual(writes.length - before2, 0, 'repeated glyphs should not rewrite');
assert(n1 >= 1 && n1 <= 4, 'first encode writes new tiles (' + n1 + ')');
for (const w0 of writes) assert(w0.ref === 7 && w0.n === w0.r.w * w0.r.h && w0.n <= 43 * 43);

/* line: ellipsis without scroll, moving window with scroll, fallback with no pack */
const long = '这是一个用于验证长文本滚动显示的测试标题，包含中文和 English';
const fit = h.line(L, 't29', long, 459, false, 1000);
assert(fit.s.slice(-1) === '…', 'no-scroll line ends in ellipsis');
assert(fit.w <= 459 + 0.001);
const s1 = h.line(L, 't29', long, 459, true, 1000).s, s2 = h.line(L, 't29', long, 459, true, 5000).s;
assert.notStrictEqual(s1, s2, 'scroll should move');
assert(s1.length <= 61 && s2.length <= 61);
const bad = new Han(A, { pack: path.join(__dirname, 'no-such-han.pack') });
assert(!bad.ready && bad.error);
const fb = bad.line(L, 't29', 'Hello', 459, false, 0);
assert.strictEqual(fb.s, 'Hello');

/* memory, in bench/scene.js's accounting (uncompressed assets count twice;
 * the map reserve is 6,423,552 bytes; usable 10,353,664 of 16 MB). */
const counted = 2 * (2048 * h.atlas.h + 336 * 228 * 4 + 2 * 204 * 82 * 4 + SOFT_W * SOFT_H);
console.log('counted atlas/art/backs/wordmark halo', counted, 'of 10,353,664 usable');
assert(counted < 10353664, 'bench pixel-memory budget');

/* the source atlas itself was not modified */
assert.strictEqual(A.h, originalHeight);
assert.strictEqual(A.fonts.T3.glyphs, originalT3);
h.close(); bad.close();

/* Start/stop in the same process, as with the centre page's toggle. Check the OS descriptor, not just han.fd. */
for (let i = 0; i < 5; i++) {
  const theme = new Theme({ app: 'test-han', socket: '/none', atlas: A, log: { info() {}, warn() {}, error() {} } });
  const fd = theme.han.fd;
  assert.strictEqual(Array.from(theme.han.encode('t29', '你好')).length, 2, 'new theme loads its own glyphs');
  theme.show(true, false);
  theme.show(false);
  assert(fs.fstatSync(fd).isFile(), 'hiding the theme keeps its pack');
  theme.close(); theme.close();
  assert.throws(() => fs.fstatSync(fd), (e) => e.code === 'EBADF', 'stopping the theme closes its pack');
}
console.log('OK: han.js, han.pack, capacity, memory and theme lifecycle checks passed');
