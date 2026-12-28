#!/usr/bin/env node
'use strict';
/* test-i18n.js - language choice, translated settings (including the content / steering-wheel settings), Start's
 * re-worded wait reasons and the paged CJK/Japanese glyph path. No car, no GPU and no network. */
const assert = require('assert'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), APP = path.join(ROOT, 'apps', 'meridian_cluster');
const words = require(path.join(APP, 'words.js'));
const { localizeSettings, contentWord, kindWord, waitWord } = require(path.join(APP, 'page-words.js'));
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
    opening: ['开场动画', { light: '一线光', red: '红线', road: '夜路' }],
    autostart: ['随车辆启动', { on: '开启', off: '关闭：需手动启动主题' }],
    modes: ['主题显示模式', { all: '所有驾驶模式', sport: '仅 Sport', calm: '除 Sport 外的所有模式' }],
    map: ['手机地图', { on: '开启：手机连接后立即显示', nav: '导航时显示：导航开始前显示曲目', off: '关闭' }],
    content: ['仪表盘内容', { auto: '自动', nav: '导航', audio: '音频' }],
    wheel: ['方向盘滚轮', { content: '切换内容', native: '原车列表' }],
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

/* The content-switching settings (content, wheel): page-words.js holds their labels and options by setting key and
 * option value, so a schema built in one language is set correctly in another. */
const NEW_SETTINGS_ZH = [
  { key: 'opening', label: '开场动画', options: [['light', '一线光'], ['red', '红线'], ['road', '夜路']] },
  { key: 'content', label: '仪表盘内容', options: [['auto', '自动'], ['nav', '导航'], ['audio', '音频']] },
  { key: 'wheel', label: '方向盘滚轮', options: [['content', '切换内容'], ['native', '原车列表']] },
];
const NEW_SETTINGS_EN = [
  { key: 'opening', label: 'Opening animation', options: [['light', 'One light'], ['red', 'Red line'], ['road', 'Night road']] },
  { key: 'content', label: 'Cluster content', options: [['auto', 'Auto'], ['nav', 'Navigation'], ['audio', 'Audio']] },
  { key: 'wheel', label: 'Steering-wheel roller', options: [['content', 'Switch content'], ['native', "BMW's own lists"]] },
];
const optionText = (schema, key) => schema.find((s) => s.key === key).options.map((o) => o[1]).join('|');
function newSettingsIn(lang, built) {
  const schema = built.map((s) => ({ key: s.key, type: 'choice', default: s.options[0][0], label: s.label, options: s.options.map((o) => [o[0], o[1]]) }));
  words.setLanguage(lang); localizeSettings(schema);
  return schema;
}
let ns = newSettingsIn('en', NEW_SETTINGS_ZH);
ok(ns.map((s) => s.label).join('|') === 'Opening animation|Cluster content|Steering-wheel roller' && optionText(ns, 'opening') === 'One light|Red line|Night road' && optionText(ns, 'content') === 'Auto|Navigation|Audio' && optionText(ns, 'wheel') === "Switch content|BMW's own lists", 'English opening/content/wheel labels and options over a Chinese-built schema');
ns = newSettingsIn('ja-JP', NEW_SETTINGS_ZH);
ok(ns.map((s) => s.label).join('|') === '開始アニメーション|メーターの表示内容|ハンドルのローラー' && optionText(ns, 'opening') === 'ひとすじの光|赤い線|夜の道' && optionText(ns, 'content') === '自動|ナビ|オーディオ' && optionText(ns, 'wheel') === '内容を切り替え|車両のリスト', 'Japanese opening/content/wheel labels and options over a Chinese-built schema');
ns = newSettingsIn('zh-CN', NEW_SETTINGS_ZH);
ok(ns.map((s) => s.label).join('|') === '开场动画|仪表盘内容|方向盘滚轮' && optionText(ns, 'opening') === '一线光|红线|夜路' && optionText(ns, 'content') === '自动|导航|音频' && optionText(ns, 'wheel') === '切换内容|原车列表', 'Chinese opening/content/wheel schema is kept');
ns = newSettingsIn('zh-CN', NEW_SETTINGS_EN);
ok(ns.map((s) => s.label).join('|') === '开场动画|仪表盘内容|方向盘滚轮' && optionText(ns, 'opening') === '一线光|红线|夜路' && optionText(ns, 'content') === '自动|导航|音频' && optionText(ns, 'wheel') === '切换内容|原车列表', 'Chinese opening/content/wheel labels and options over an English-built schema');
/* and the real app.json schema, once it carries the two settings (schemaIn's zh map makes it a Chinese-built one) */
for (const [lang, want] of [['en', ['Opening animation', 'One light|Red line|Night road', 'Cluster content', 'Auto|Navigation|Audio', 'Steering-wheel roller', "Switch content|BMW's own lists"]], ['ja-JP', ['開始アニメーション', 'ひとすじの光|赤い線|夜の道', 'メーターの表示内容', '自動|ナビ|オーディオ', 'ハンドルのローラー', '内容を切り替え|車両のリスト']]]) {
  const real = schemaIn(lang), o = real.filter((s) => s.key === 'opening')[0], c = real.filter((s) => s.key === 'content')[0], w = real.filter((s) => s.key === 'wheel')[0];
  if (o) ok(o.label === want[0] && optionText(real, 'opening') === want[1], 'app.json opening setting, Chinese-built -> ' + lang);
  if (c) ok(c.label === want[2] && optionText(real, 'content') === want[3], 'app.json content setting, Chinese-built -> ' + lang);
  if (w) ok(w.label === want[4] && optionText(real, 'wheel') === want[5], 'app.json wheel setting, Chinese-built -> ' + lang);
}
/* the build-time zh-CN catalog carries the new English app.json keys, so the HMI's static settings are Chinese */
const zhCatalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'kit', 'runtime', 'locales', 'zh-CN.json'), 'utf8'));
const NEW_CATALOG = { 'Opening animation': '开场动画', 'One light': '一线光', 'Red line': '红线', 'Night road': '夜路', 'Cluster content': '仪表盘内容', Auto: '自动', Navigation: '导航', Audio: '音频', 'Steering-wheel roller': '方向盘滚轮', 'Switch content': '切换内容', "BMW's own lists": '原车列表' };
Object.keys(NEW_CATALOG).forEach((k) => ok(zhCatalog[k] === NEW_CATALOG[k], 'zh-CN build catalog: ' + k));

/* contentWord(): a mode's name for the cluster toast (Lead adds tr('Content: ', '内容：', '表示内容：') in front). */
const MODES = spec.settings.find((s) => s.key === 'content').options.map((o) => o[0]), PREFIX = (lang) => { words.setLanguage(lang); return words.tr('Content: ', '内容：', '表示内容：'); };
words.setLanguage('en'); ok(MODES.map((m) => contentWord(m)).join('|') === 'Auto|Navigation|Audio' && contentWord('nope') === 'nope', 'contentWord English, unknown value kept');
ok(PREFIX('en') + contentWord('nav') === 'Content: Navigation', 'content toast English');
words.setLanguage('zh-CN'); ok(MODES.map((m) => contentWord(m)).join('|') === '自动|导航|音频', 'contentWord Chinese');
ok(PREFIX('zh-CN') + contentWord('nav') === '内容：导航', 'content toast Chinese');
words.setLanguage('ja-JP'); ok(MODES.map((m) => contentWord(m)).join('|') === '自動|ナビ|オーディオ', 'contentWord Japanese');
ok(PREFIX('ja-JP') + contentWord('nav') === '表示内容：ナビ', 'content toast Japanese');
words.setLanguage('en');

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
