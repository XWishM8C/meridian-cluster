'use strict';
/* check-kit-fonts.js - coverage of the kit's centre-page fonts for the app and kit UI strings.
 *
 *   node tools/check-kit-fonts.js
 *
 * Scans apps/meridian_cluster/*.js + app.json and kit/runtime/*.js + locales/*.json.
 * Kana-containing text uses ja.json; kanji-only text (and every non-kana CJK char)
 * uses cjk.json.  Required coverage:
 *   - every kana/CJK/punctuation/fullwidth character in the repo UI strings is in ja.json
 *   - every non-kana one is in cjk.json
 *   - cjk.json <= 2048 atlas rows, ja.json <= 2048 rows
 * It does not modify anything.  Re-run tools/bake_kit_cjk.py first after changing UI strings.
 */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const CJK = require(path.join(ROOT, 'kit', 'runtime', 'fonts', 'cjk.json')).sizes[0];
const JA = require(path.join(ROOT, 'kit', 'runtime', 'fonts', 'ja.json')).sizes[0];
const fonts = require(path.join(ROOT, 'kit', 'runtime', 'fonts.js'));

const dirs = ['apps/meridian_cluster', 'kit/runtime', 'kit/runtime/locales'];
const files = [];
for (const d of dirs) {
  const p = path.join(ROOT, d);
  if (!fs.existsSync(p)) continue;
  for (const f of fs.readdirSync(p)) if (/\.(js|json)$/.test(f)) files.push(path.join(p, f));
}
const all = new Set();
for (const f of files) {
  const s = fs.readFileSync(f, 'utf8');
  for (const ch of s) {
    const cp = ch.codePointAt(0);
    if ((cp >= 0x2000 && cp <= 0x30ff) || (cp >= 0x4e00 && cp <= 0x9fff) || (cp >= 0xff00 && cp <= 0xffef)) all.add(ch);
  }
}
const isKana = (ch) => {
  const cp = ch.codePointAt(0);
  return (cp >= 0x3040 && cp <= 0x30ff) || (cp >= 0xff66 && cp <= 0xff9f);
};
const chars = Array.from(all);
const kana = chars.filter(isKana);
const nonKana = chars.filter((ch) => !isKana(ch));
const missJa = chars.filter((ch) => !JA.glyphs[String(ch.codePointAt(0))]);
const missCjk = nonKana.filter((ch) => !CJK.glyphs[String(ch.codePointAt(0))]);
console.log('UI files:', files.length, 'distinct chars:', chars.length, '(kana', kana.length + ', non-kana', nonKana.length + ')');
console.log('cjk:', CJK.atlasW + 'x' + CJK.atlasH, Object.keys(CJK.glyphs).length, 'glyphs; rows', CJK.atlasH <= 2048 ? 'OK' : 'TOO TALL');
console.log('ja :', JA.atlasW + 'x' + JA.atlasH, Object.keys(JA.glyphs).length, 'glyphs; rows', JA.atlasH <= 2048 ? 'OK' : 'TOO TALL');
if (missCjk.length) console.log('MISSING in cjk (non-kana):', missCjk.join(''));
if (missJa.length) console.log('MISSING in ja:', missJa.join(''));
const r = (t) => fonts.get('label', 24, t).family;
console.log('route かな ->', r('かな'), '| 設定 ->', r('設定'), '| 歌詞 ->', r('歌詞'));
const ok = !missCjk.length && !missJa.length && CJK.atlasH <= 2048 && JA.atlasH <= 2048 && r('かな') === 'ja' && r('設定') === 'cjk';
console.log(ok ? 'OK: kit ja/cjk coverage complete' : 'FAIL: see above');
process.exit(ok ? 0 : 1);
