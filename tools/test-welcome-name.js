'use strict';
// node tools/test-welcome-name.js -- drive the real settings sheet, without a build or a car.
const assert = require('assert');
const { nameOf, registerNameEditor } = require('../apps/meridian_cluster/welcome-name');
const { listSheet, pill } = require('../kit/runtime/sheet');
const { setLanguage } = require('../apps/meridian_cluster/words');
const { Recorder } = require('../kit/runtime/record');

async function main() {
  const astral = '\u{1f680}', unicode = '\u674e \u3042' + astral;
  for (const empty of [null, undefined, {}, 123, '', ' \n\t ', '\ud800']) assert.strictEqual(nameOf(empty), 'Alizero');
  assert.strictEqual(nameOf('  A\r\nB\u2028C\u2029D\x00E\u0085F '), 'A B C D E F');
  assert.strictEqual(nameOf(' Ada  M '), 'Ada  M');
  assert.strictEqual(nameOf(unicode), unicode);
  assert.strictEqual(nameOf(astral.repeat(25)), astral.repeat(24));

  const writes = [], rows = [], state = {};
  const settings = { schema: [], get(k) { return state[k]; }, set(k, v, by) { writes.push([k, v, by]); state[k] = v; } };
  registerNameEditor({ settings, settingsRow(row) { rows.push(row); } }, pill);
  assert.strictEqual(rows.length, 1);
  assert.strictEqual(rows[0].value(), 'Alizero');

  const sh = listSheet(settings, null, { extra: () => rows });
  const cv = new Recorder(1600, 520), text = cv.text.bind(cv), labels = [];
  cv.text = (s, x, y, ...rest) => { labels.push({ s, x, y }); return text(s, x, y, ...rest); };
  const tap = async (label) => {
    cv.reset(); labels.length = 0;
    const targets = sh.draw(cv, { bg: '#000000', dim: '#999999', text: '#ffffff', accent: '#437789' });
    const p = labels.filter((l) => l.s === label).pop();
    assert(p, 'Missing label: ' + label);
    const hit = targets.filter((q) => p.x >= q.x && p.x < q.x + q.w && p.y >= q.y && p.y < q.y + q.h);
    assert.strictEqual(hit.length, 1, 'Expected one touch target under ' + label);
    await hit[0].act();
  };
  await tap('Welcome name');
  for (const k of ['Clear', 'A', 'abc', 'l', 'i', 'Space', '4', '9', 'Erase', '2']) await tap(k);
  assert.strictEqual(writes.length, 0, 'draft writes leaked before Save');
  await tap('Save');
  assert.deepStrictEqual(writes, [['welcome_name', 'Ali 42', 'user']]);
  assert.strictEqual(sh.child, null);
  assert.strictEqual(rows[0].value(), 'Ali 42');

  for (const exit of ['Cancel', 'back']) {
    await sh.press(); await tap('Reset');
    if (exit === 'back') await sh.back(); else await tap(exit);
    assert.strictEqual(sh.child, null);
    assert.strictEqual(writes.length, 1);
    assert.strictEqual(rows[0].value(), 'Ali 42');
  }

  // Simulate reloading an existing Unicode setting. The rocker/knob opens, edits, and saves without touch.
  state.welcome_name = unicode;
  assert.strictEqual(rows[0].value(), unicode);
  await sh.press(); await sh.press(); sh.move(1); await sh.press(); // first two keys: Q, W
  sh.move(64); await sh.press();                                   // last key: Save
  assert.strictEqual(rows[0].value(), unicode + 'QW');
  assert.strictEqual(sh.child, null);

  state.welcome_name = astral.repeat(24);
  await sh.press(); await tap('X'); await tap('Erase'); await tap('Z'); await tap('Save');
  assert.strictEqual(state.welcome_name, astral.repeat(23) + 'Z', 'limit and erase use code points');
  for (const action of ['Reset', 'Clear']) {
    state.welcome_name = 'Someone';
    await sh.press(); await tap(action); await tap('Save');
    assert.strictEqual(state.welcome_name, 'Alizero', action + ' then Save restores the default');
  }
  setLanguage('zh-CN');
  await tap('启动页文字'); await tap('全部消除'); await tap('Q'); await tap('保存'); assert.strictEqual(state.welcome_name, 'Q');
  setLanguage('ja-JP');
  await tap('ようこそのテキスト'); await tap('リセット'); await tap('キャンセル'); assert.strictEqual(state.welcome_name, 'Q');
  setLanguage('en');
  console.log('welcome name: normalization, touch/controller edits, save, cancel, reset and language changes passed');
}
main().catch((e) => { console.error(e); process.exitCode = 1; });
