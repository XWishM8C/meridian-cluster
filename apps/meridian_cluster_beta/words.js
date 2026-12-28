'use strict';
/* words.js - the app's own words, in the language chosen in its settings.
 *
 * The setting is 'auto' (follow the language of the installed package), 'zh-CN', 'ja-JP' or 'en'. The source tree and
 * the bench have no kit language of their own and start in English; a package built with --language zh-CN starts in
 * Chinese. The language can change while the app runs: tr() reads the current language every time it is called. */
const LANGS = ['auto', 'zh-CN', 'ja-JP', 'en'];
let chosen = 'auto';
let current = 'en';

function installed() {                       // the language the package was built with, when there is a kit
  try {
    const l = require('./kit/i18n').getLanguage();
    if (l === 'zh-CN' || l === 'ja-JP' || l === 'en') return l;
  } catch (e) { /* source tree / tests: no kit beside the app */ }
  const env = process.env.MERIDIAN_LANGUAGE;
  return env === 'zh-CN' || env === 'ja-JP' || env === 'en' ? env : 'en';
}
function resolve(value) {
  if (value === 'zh-CN' || value === 'ja-JP' || value === 'en') return value;
  if (value === 'zh') return 'zh-CN';
  if (value === 'ja') return 'ja-JP';
  return installed();
}
function setLanguage(value) { chosen = LANGS.indexOf(value) >= 0 ? value : 'auto'; current = resolve(chosen); return current; }
function getLanguage() { return current; }
/* English for source/bench, so upstream tests keep checking the language they were written in. */
setLanguage('auto');

/* one string in the three languages: tr('Phone call', '电话', '通話') */
function tr(en, zh, ja) { return current === 'zh-CN' ? zh : current === 'ja-JP' ? ja : en; }

module.exports = { tr, setLanguage, getLanguage, resolve, LANGS };
