#!/usr/bin/env node
'use strict';
/* test-i18n.js - language choice, translated settings, Start's re-worded wait reasons and the paged CJK/Japanese
 * glyph path. No car, no GPU and no network. */
const assert = require('assert'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), APP = path.join(ROOT, 'apps', 'meridian_cluster');
const words = require(path.join(APP, 'words.js'));
const { localizeSettings, kindWord, waitWord } = require(path.join(APP, 'page-words.js'));
const spec = JSON.parse(fs.readFileSync(path.join(APP, 'app.json'), 'utf8'));
let checks = 0;
const ok = (v, what) => { assert(v, what); checks++; };

ok(words.getLanguage() === 'en' && words.tr('On', '开启', 'オン') === 'On', 'source tree starts in English');
words.setLanguage('zh-CN'); ok(words.getLanguage() === 'zh-CN' && words.tr('On', '开启', 'オン') === '开启', 'zh-CN');
words.setLanguage('ja-JP'); ok(words.getLanguage() === 'ja-JP' && words.tr('On', '开启', 'オン') === 'オン', 'ja-JP');
words.setLanguage('en'); ok(words.getLanguage() === 'en', 'back to English');

/* The built zh-CN package carries Chinese in settings.schema; the runtime still has to set every key/value itself. */
function schemaIn(lang) {
  const schema = JSON.parse(JSON.stringify(spec.settings));
  const zh = {
    language: ['仪表盘语言', { auto: '自动（跟随应用）', 'zh-CN': '简体中文', 'ja-JP': '日本語', en: 'English' }],
    autostart: ['随车辆启动', { on: '开启', off: '关闭：需手动启动主题' }],
    modes: ['主题显示模式', { all: '所有驾驶模式', sport: '仅 Sport', calm: '除 Sport 外的所有模式' }],
    map: ['手机地图', { on: '开启：手机连接后立即显示', nav: '导航时显示：导航开始前显示曲目', off: '关闭' }],
  };
  schema.forEach((s) => { if (zh[s.key]) { s.label = zh[s.key][0]; (s.options || []).forEach((o) => { if (zh[s.key][1][o[0]]) o[1] = zh[s.key][1][o[0]]; }); } });
  if (lang === 'zh-CN') return schema;
  words.setLanguage(lang); localizeSettings(schema);
  return schema;
}
let sc = schemaIn('en');
ok(sc.find((s) => s.key === 'language').label === 'Cluster language' && sc.find((s) => s.key === 'language').options[0][1] === 'Auto (follow the app)', 'English over a Chinese-built schema');
ok(sc.find((s) => s.key === 'autostart').label === 'Start with the car' && sc.find((s) => s.key === 'autostart').options[1][1] === 'Off: press Start theme', 'English options');
sc = schemaIn('ja-JP');
ok(sc.find((s) => s.key === 'language').label === 'メーターの言語' && sc.find((s) => s.key === 'language').options[1][1] === '简体中文', 'Japanese labels, native language names');
ok(sc.find((s) => s.key === 'map').label === 'スマートフォンの地図' && sc.find((s) => s.key === 'map').options[1][1].indexOf('ルート開始') >= 0, 'Japanese option texts');
ok(sc.find((s) => s.key === 'language').options[2][1] === '日本語' && sc.find((s) => s.key === 'language').options[3][1] === 'English', 'native names stay');
sc = schemaIn('zh-CN');
ok(sc.find((s) => s.key === 'language').label === '仪表盘语言' && sc.find((s) => s.key === 'autostart').options[0][1] === '开启', 'Chinese schema kept');

/* Start's wait reasons are kept canonically and re-worded with the language chosen now. */
words.setLanguage('en'); ok(waitWord('the car is off') === 'the car is off' && kindWord('tires') === 'tires', 'English wait/kind words');
words.setLanguage('zh-CN'); ok(waitWord('the car is off') === '车辆已关闭' && waitWord('车辆已关闭') === '车辆已关闭' && kindWord('tires') === '胎压', 'Chinese wait/kind words, idempotent');
words.setLanguage('ja-JP'); ok(waitWord('the car is off') === '車両はオフです' && waitWord('車両はオフです') === '車両はオフです' && kindWord('tires') === 'タイヤ空気圧', 'Japanese wait/kind words, idempotent');
ok(waitWord('com.example.other is on the cluster') === 'com.example.other がメーターを使用中', 'rival theme re-worded');
words.setLanguage('en');

/* Paged glyph path: Japanese dynamic titles and fixed labels do not depend on the chosen UI language. */
const atlas = require(path.join(APP, 'art', 'atlas.json'));
const { Theme } = require(path.join(APP, 'theme.js'));
const log = { info() {}, warn() {}, error() {} };
const theme = new Theme({ app: 'test-i18n', socket: '/none', atlas, log });
ok(theme.han.ready && theme.han.has('t29', '夜') && theme.han.has('t29', 'に') && theme.han.has('t29', '駆'), 'Han carries CJK and kana');
ok(theme.all.length === 64, 'still 64 layers');
ok(theme.covers('t29', '夜に駆ける') && theme.covers('t29', '你好世界') && !theme.covers('t29', '🔥🔥🔥'), 'covered titles pass; emoji-only still falls back');
const jp = theme.fit('t35', '夜に駆ける', 321, false);
ok(jp.w > 0 && [...jp.s].every((c) => c.codePointAt(0) >= 0xe500 && c.codePointAt(0) < 0xf000), 'Japanese title is paged glyph codes');
ok(!theme.needs('a24', 'Hello') && theme.needs('a24', 'こんにちは'), 'Latin stays with the baked Saira font; kana uses Han');
const unit = theme.part('n33', '12分钟'); ok(unit.length >= 4 && [...unit].some((c) => c.codePointAt(0) >= 0xe600), 'inline localized unit composes digits and Han');
words.setLanguage('ja-JP');
ok(theme.part('n37', 'オフ').length === 2 && theme.part('t22', '12月27日(日)').length > 0, 'Japanese fixed labels via Han');
words.setLanguage('zh-CN');
ok(Array.from(theme.part('exit', '出口3')).length === 3 && theme.part('n38', '低').length === 1, 'Chinese exit and low labels');
ok(theme.han.has('t29', '夜') && theme.han.has('t29', 'に') && theme.han.has('t29', '駆'), 'kana and kanji together');
words.setLanguage('en');
ok(theme.needs('n37', 'OFF') === false && theme.part('n37', 'OFF') === theme.L.put('n37', 'OFF'), 'English path unchanged');
console.log('i18n: ' + checks + ' checks passed (languages, settings, Start words, Han titles/labels)');
