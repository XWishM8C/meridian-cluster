'use strict';
/* words.js - the app's own words. The kit build decides the language of this package: the English source build and the
 * bench use 'en', the Chinese Store build uses 'zh-CN'. The App Store page and the settings are translated by
 * kit/runtime/locales/zh-CN.json; the strings the app draws or writes itself use tx(). English stays the default, so the
 * bench and upstream tests keep checking the English UI. */
let zh = false;
try {
  zh = require('./kit/i18n').getLanguage() === 'zh-CN';          // the built app has the kit and its locale.json
} catch (e) {
  zh = process.env.MERIDIAN_LANGUAGE === 'zh-CN';               // source tests (eyes/model/start imported straight from apps/)
}
const tx = (en, cn) => (zh ? cn : en);

module.exports = { zh, tx };
