'use strict';
/* start.js - how long it took from switching the car on until the theme was on the cluster, and what it waited for. Most of
 * that is up to the car, and only the car can show it: so every start leaves one line, in the log and on the app's page.
 *
 *   const s = new Start({ log, now, app, unit });   now: a clock in ms, app: when the app itself began on it,
 *                                                   unit: for how many s the head unit had been up by then
 *   s.tick(now, on, why, there)      on: is the car switched on, null while nobody knows, why: what model.js says ('' while the theme may show),
 *                                    there: whether the cluster shows it
 *   s.said                           the line of the last start, '' before the first */
const { tx } = require('./words');
const COLD = 180, GIVE_UP = 600000;                          // s after its own start in which the head unit counts as just started
const PART = { 'the head unit': '车机', "the app's own start": '应用自身启动', 'the cluster': '仪表盘' };

class Start {
  constructor(o) { this.o = o; this.said = ''; this.fresh = true; this.on = false; this.from = null; this.last = 0; this.parts = []; }
  add(what, ms) { const p = this.parts, l = p[p.length - 1]; if (l && l[0] === what) l[1] += ms; else p.push([what, ms]); }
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
    const s = (ms) => (ms / 1000).toFixed(ms < 9950 ? 1 : 0) + tx(' s', ' 秒'), all = now - this.from, long = this.parts.filter((p) => p[1] >= 300); this.from = null;
    const part = (p) => tx(p[0], PART[p[0]] || p[0]) + ' ' + s(p[1]);
    this.said = all < 300 ? tx('already there when the car was switched on', '车辆启动时已就绪') : s(all) + (long.length ? tx(': ', '：') + long.map(part).join(tx(', ', '，')) : ''); o.log.info('start: ' + this.said);
  }
}

module.exports = { Start };
