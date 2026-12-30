#!/usr/bin/env node
'use strict';
/* test-renderer.js - the kit app prefers the Store's Renderer (mgu-render) over an older community
 * renderer still installed for idrive7-apps, and the kit's own settings rows follow a runtime language change.
 * No GPU, no car, no network. */
const assert = require('assert');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const { SOCKETS } = require(path.join(ROOT, 'kit', 'runtime', 'renderd.js'));
const sheet = require(path.join(ROOT, 'kit', 'runtime', 'sheet.js'));
const { kitRows } = require(path.join(ROOT, 'kit', 'runtime', 'kitpages.js'));
let checks = 0;
const ok = (v, what) => { assert(v, what); checks++; };

ok(SOCKETS[0] === '/run/mgu-render/render.sock', 'the Store Renderer socket is tried first');
ok(SOCKETS[1] === '/run/mgu-renderd/renderd.sock', 'the older community socket stays as a fallback');

const panic = { on: false, by: '', set() {} };
const saved = { history: () => [] };
const rows = kitRows({ panic, saved });
const stop = rows.first()[0], history = rows.rows()[0];
sheet.setLanguage('en');
ok(stop.label === 'Stop all' && history.label === 'Settings history', 'English kit rows');
sheet.setLanguage('zh-CN');
ok(stop.label === '全部停止' && history.label === '设置历史', 'Chinese labels follow a runtime change');
sheet.setLanguage('ja-JP');
ok(stop.label === 'すべて停止' && history.label === '設定履歴', 'Japanese labels follow a runtime change');
sheet.setLanguage('en');
ok(stop.label === 'Stop all', 'back to English on the same row objects');

console.log('renderer: ' + checks + ' checks passed (socket priority, live kit labels)');
