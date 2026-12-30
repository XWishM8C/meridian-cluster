#!/usr/bin/env node
'use strict';
/* test-english.js - 0.3.6 temporary workaround: the language setting is hidden, the app and kit run in English,
 * and every row of the English settings sheet is present (in particular Settings history, above QR log), with
 * rows that follow runtime language changes instead of keeping the startup language. */
const assert = require('assert');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const app = require(path.join(ROOT, 'apps', 'meridian_cluster', 'app.json'));
const sheet = require(path.join(ROOT, 'kit', 'runtime', 'sheet.js'));
const { localizeSettings } = require(path.join(ROOT, 'apps', 'meridian_cluster', 'page-words.js'));
const { kitRows } = require(path.join(ROOT, 'kit', 'runtime', 'kitpages.js'));
let checks = 0;
const ok = (v, what) => { assert(v, what); checks++; };
const cjk = /[\u3000-\u9fff\u3040-\u30ff\uff00-\uffef]/;

const lang = app.settings.find((s) => s.key === 'language');
ok(lang && lang.hidden === true, 'the language setting is hidden');
ok(lang.default === 'en' && lang.reset, 'the default is English and old saved languages are reset once');
const visible = app.settings.filter((s) => !s.hidden);
ok(visible.length === 21, '21 visible settings (no language or left_cards row)');
ok(!visible.some((s) => s.key === 'language'), 'language is not offered');
ok(!app.settings.some((s) => s.key === 'left_cards'), 'the left_cards setting is gone');
ok(app.settings.find((s) => s.key === 'cold').default === 'off' && app.settings.find((s) => s.key === 'cold').reset, 'cold-engine rev limit defaults off and resets once');
ok(app.settings.find((s) => s.key === 'clock').default === '24h' && app.settings.find((s) => s.key === 'clock').reset, '24-hour clock is the default and resets once');

const schema = JSON.parse(JSON.stringify(visible));
sheet.setLanguage('en');
localizeSettings(schema);
const settings = {
  schema,
  shown: (s) => !!s && !s.hidden,
  get: (k) => { const s = schema.find((x) => x.key === k); return s ? s.default : undefined; },
  display: (k) => {
    const s = schema.find((x) => x.key === k), v = s.default;
    if (s.type === 'choice') { const o = (s.options || []).find((x) => x[0] === v); return o ? o[1] : String(v); }
    return String(v);
  },
  numberText: (s, v) => String(v) + (s.unit ? ' ' + s.unit : ''),
};
const panic = { on: false, by: '', set() {} };
const saved = () => ({ history: () => [] });
const kr = kitRows({ panic, saved });
const extra = [
  { label: 'Welcome name', value: 'Alizero', kind: 'more' },
  ...kr.rows(),
  { label: sheet.word('QR log', '二维码日志', 'QR ログ'), value: sheet.word('The app\'s log as codes to photograph', '把应用日志做成可拍照的二维码', 'アプリのログを撮影できる QR コードにします'), kind: 'more' },
];
const sh = sheet.listSheet(settings, null, { version: app.version, first: kr.first, extra: () => extra });
const rows = sh.rows();
ok(rows.length === 25, '25 rows: Stop all, 21 settings, Welcome name, Settings history, QR log');
ok(rows[0].label === 'Stop all' && rows[rows.length - 1].label === 'QR log', 'first and last rows');
ok(rows[rows.length - 2].label === 'Settings history', 'Settings history is directly above QR log');
ok(rows.some((r) => r.label === 'Settings history'), 'Settings history is shown in English');
ok(rows.every((r) => !cjk.test(String(r.label)) && !cjk.test(String(r.value == null ? '' : r.value))), 'no CJK label or value in English mode');

// The rows were cached at startup before; they must follow a runtime language change and come back in English.
sheet.setLanguage('zh-CN');
ok(kr.first()[0].label === '全部停止' && kr.rows()[0].label === '设置历史', 'Stop all and Settings history follow Chinese');
sheet.setLanguage('en');
ok(kr.first()[0].label === 'Stop all' && kr.rows()[0].label === 'Settings history', 'and they return to English');
ok(sh.rows()[sh.rows().length - 2].label === 'Settings history', 'the settings sheet row follows too');

console.log('english: ' + checks + ' checks passed (hidden language, English default, 25 English rows, live kit labels)');
