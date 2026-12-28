'use strict';
/* start.js - how long it took from switching the car on until the theme was on the cluster, and what it waited for. Most of
 * that is up to the car, and only the car can show it: so every start leaves one line, in the log and on the app's page.
 *
 *   const s = new Start({ log, now, app, unit });   now: a clock in ms, app: when the app itself began on it,
 *                                                   unit: for how many s the head unit had been up by then
 *   s.tick(now, on, why, there)      on: is the car switched on, null while nobody knows, why: what model.js says ('' while the theme may show),
 *                                    there: whether the cluster shows it
 *   s.said                           the line of the last start, '' before the first. It is drawn in the language chosen
 *                                    in the settings NOW (a language change re-words it), from the wait words kept below */
const { tr } = require('./words');
const { waitCanon, waitWord } = require('./page-words');
const COLD = 180, GIVE_UP = 600000;                          // s after its own start in which the head unit counts as just started

class Start {
  constructor(o) { this.o = o; this.fresh = true; this.on = false; this.from = null; this.last = 0; this.parts = []; this.result = null; }
  /* what the car/the app waited for, made the canonical English word so the same wait is one part and can be re-worded */
  add(what, ms) { const p = this.parts, l = p[p.length - 1], key = waitCanon(what); if (l && l[0] === key) l[1] += ms; else p.push([key, ms]); }
  /** the line of the last start in the language chosen now */
  get said() {
    const r = this.result; if (!r) return '';
    const s = (ms) => (ms / 1000).toFixed(ms < 9950 ? 1 : 0) + tr(' s', ' 秒', ' 秒'), long = r.parts.filter((p) => p[1] >= 300);
    return r.all < 300 ? tr('already there when the car was switched on', '车辆启动时已就绪', '車両の起動時には表示済みでした')
      : s(r.all) + (long.length ? tr(': ', '：', '：') + long.map((p) => waitWord(p[0]) + ' ' + s(p[1])).join(tr(', ', '，', '、')) : '');
  }
  tick(now, on, why, there) {
    const o = this.o, dt = now - this.last; this.last = now;
    if (on === null) { if (this.from !== null) this.add(this.why, dt); return; }
    if (!on) { this.fresh = false; this.on = false; this.from = null; return; }
    if (!this.on) {                                          // switched on. If the car already was when the app began, the time before counts too
      this.on = true; this.from = now; this.parts = [];
      if (this.fresh) { if (o.unit < COLD) { this.from -= o.unit * 1000; this.add('the head unit', o.unit * 1000); } this.from -= now - o.app; this.add('the app\'s own start', now - o.app); }
      this.fresh = false;
    } else if (this.from !== null) this.add(this.why, dt);
    if (this.from === null) return;
    this.why = why || 'the cluster';
    if (now - this.from > GIVE_UP) { this.from = null; return; }
    if (why || !there) return;
    this.result = { all: now - this.from, parts: this.parts.slice() }; this.from = null;
    o.log.info('start: ' + this.said);
  }
}

module.exports = { Start };
