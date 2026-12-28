'use strict';

const { tr } = require('./words');
const DEFAULT = 'Alizero', LIMIT = 24, KEY = 'welcome_name';
const title = () => tr('Welcome name', '启动页文字', 'ようこそのテキスト');
const actions = { Space: ['空白', 'スペース'], Erase: ['退一字', '一字戻る'], Clear: ['全部消除', 'クリア'], Reset: ['恢复默认', 'リセット'], Cancel: ['取消', 'キャンセル'], Save: ['保存', '保存'] };

// Count Unicode code points, not UTF-16 halves. Keep names on one line even when supplied via settings.json.
function nameOf(value) {
  if (typeof value !== 'string') return DEFAULT;
  const line = value.replace(/[\ud800-\udfff]/gu, '').replace(/[\x00-\x1f\x7f-\x9f\u2028\u2029]+/g, ' ').trim();
  return Array.from(line).slice(0, LIMIT).join('').trim() || DEFAULT;
}

const keys = [];
['QWERTYUIOP', 'ASDFGHJKL', "ZXCVBNM-'", '1234567890', ['Case', 'Space', 'Erase', 'Clear', 'Reset', 'Cancel', 'Save']].forEach((row, i) => {
  const step = 1520 / (i === 4 ? row.length : 10), left = (1600 - row.length * step) / 2;
  Array.from(row).forEach((key, j) => keys.push({ key, x: left + j * step + 4, y: 121 + i * 78, w: step - 8, h: 64 }));
});

function editor(initial, save, pill) {
  let draft = Array.from(initial), upper = true, focus = 0;
  const label = (k) => k === 'Case' ? (upper ? 'abc' : 'ABC') : actions[k] ? tr(k, actions[k][0], actions[k][1]) : upper ? k : k.toLowerCase();
  function choose(i) {
    focus = i;
    const key = keys[i].key;
    if (key === 'Save') { save(nameOf(draft.join(''))); return 'close'; }
    if (key === 'Cancel') return 'close';
    if (key === 'Reset') draft = Array.from(DEFAULT);
    else if (key === 'Clear') draft = [];
    else if (key === 'Erase') draft.pop();
    else if (key === 'Case') upper = !upper;
    else if (draft.length < LIMIT) draft.push(key === 'Space' ? ' ' : label(key));
  }
  return {
    get title() { return title(); },
    draw(r, t) {
      r.clear(t.bg);
      r.text(title(), 44, 99, 32, t.dim);
      r.text(draft.length ? draft.join('') + '|' : DEFAULT + tr(' (default)', '（默认）', '（デフォルト）'), 360, 99, 38, draft.length ? t.text : t.dim, { literal: true });
      r.text(draft.length + '/' + LIMIT, 1556, 99, 24, t.dim, { align: 'right' });
      return keys.map(({ key, x, y, w, h }, i) => {
        pill(r, t, x, y, w, h, label(key), focus === i);
        return { x, y, w, h, act: () => choose(i) };
      });
    },
    move(d) { focus = Math.max(0, Math.min(keys.length - 1, focus + d)); },
    press() { return choose(focus); },
    back() { return 'close'; },
    top() { return focus === 0; },
  };
}

function registerNameEditor(ctx, pill) {
  const value = () => nameOf(ctx.settings.get(KEY));
  ctx.settingsRow({ get label() { return title(); }, value, open: () => editor(value(), (s) => ctx.settings.set(KEY, s, 'user'), pill) });
}

module.exports = { nameOf, registerNameEditor };
