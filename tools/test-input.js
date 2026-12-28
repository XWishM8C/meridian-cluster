'use strict';
/*
 * test-input.js - unit checks for apps/meridian_cluster/input.js and the wheel
 * gate plumbing in kit/runtime/wheel.js + renderd.js.
 *
 *   node tools/test-input.js
 *
 * The BC/wheel signal source, wheel gate, and clock are fakes.  Nothing is
 * written.  The renderd checks use real timers for the 500 ms repeat, like the
 * upstream kit/tools/test_wheel.js (GPL-3.0-or-later) this section is adapted
 * from.
 */
const path = require('path');
const ROOT = path.join(__dirname, '..');
const I = require(path.join(ROOT, 'apps', 'meridian_cluster', 'input.js'));
const W = require(path.join(ROOT, 'kit', 'runtime', 'wheel.js'));
const { Display } = require(path.join(ROOT, 'kit', 'runtime', 'display.js'));
const { RenderClient } = require(path.join(ROOT, 'kit', 'runtime', 'renderd.js'));
const log = { info() {}, warn() {}, error() {} };
const { Input, LIGHT, WHEEL_IFACE, BC_BIT, CLICK_MAX_MS, LONG_MS } = I;

let n = 0, fails = 0;
function ok(cond, what) {
    n++;
    if (!cond) { fails++; console.log('FAIL ' + what); }
}
function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }
function flush() { return Promise.resolve().then(() => Promise.resolve()); }

/* fake monotonic clock and timer queue */
class Clock {
    constructor() { this.t = 0; this.timers = new Map(); this.seq = 1; }
    set(fn, ms) { const id = this.seq++; this.timers.set(id, { due: this.t + ms, fn: fn }); return id; }
    clear(id) { this.timers.delete(id); }
    advance(ms) {
        const target = this.t + ms;
        for (;;) {
            let best = null;
            for (const [id, timer] of this.timers) if (timer.due <= target && (!best || timer.due < best.timer.due)) best = { id: id, timer: timer };
            if (!best) break;
            this.timers.delete(best.id);
            this.t = best.timer.due;
            best.timer.fn();
        }
        this.t = target;
    }
}

/* fake signals.watch; handlers are stored synchronously and can be fed */
class Signals {
    constructor() { this.entries = []; }
    watch(iface, inst, handlers, logger) {
        const e = { iface: iface, inst: inst, handlers: handlers, log: logger, closed: false };
        this.entries.push(e);
        return Promise.resolve({ iface: iface, available: true, shutdown: () => { e.closed = true; } });
    }
    emit(iface, field, value) {
        for (const e of this.entries) if (!e.closed && e.iface === iface && e.handlers && e.handlers[field]) e.handlers[field](value);
    }
    count(iface) { return this.entries.filter((e) => !e.closed && e.iface === iface).length; }
}

class FakeWheel {
    constructor(avail) { this.avail = avail === undefined ? true : avail; this.holds = []; this.inputs = []; this.handler = null; }
    hold(on) { this.holds.push(!!on); }
    available() { return this.avail; }
    onInput(fn) { this.inputs.push(fn); this.handler = fn; }
    emit(ev) { if (this.handler) this.handler(ev); }
}

function setup(extra) {
    const clock = new Clock();
    const signals = new Signals();
    const bc = [], wheel = [];
    const input = new Input(Object.assign({
        signals: signals, log: log,
        now: () => clock.t,
        setTimeout: (fn, ms) => clock.set(fn, ms),
        clearTimeout: (id) => clock.clear(id),
    }, extra || {}));
    input.onBC((kind) => bc.push(kind));
    input.onWheel((ev) => wheel.push(ev));
    return { clock: clock, signals: signals, input: input, bc: bc, wheel: wheel };
}

function bc(s, field, bits, assistant) {
    const v = { operationColumnStalks: bits };
    if (assistant !== undefined) v.statusPushButtonMainBeamAssistant = assistant;
    s.signals.emit(LIGHT, field, v);
}
const A = 'IndicatorSteeringColumn';
const B = 'IndicatorSteeringColumnComplete';
function baseline(s) { bc(s, A, 0); bc(s, B, 0); }

async function main() {
    ok(BC_BIT === 0x40 && CLICK_MAX_MS === 1200 && LONG_MS === 1500, 'constants: BC bit and thresholds');

    /* ---- BC: baseline, click, and coalescing the two fields ---- */
    {
        const s = setup();
        s.input.start(); await flush();
        ok(s.signals.count(LIGHT) === 1 && s.signals.count(WHEEL_IFACE) === 1, 'start watches Light and SteeringWheelPushButton');
        bc(s, A, BC_BIT); bc(s, B, 0);                 // a bit already held at the baseline
        s.clock.advance(3000);
        ok(s.bc.length === 0, 'a bit held at the baseline is not a press');
        bc(s, A, 0); s.clock.advance(100);
        bc(s, A, BC_BIT); s.clock.advance(100); bc(s, A, 0);
        ok(s.bc.join() === 'click', 'a rising bit after the baseline clicks');
        s.input.stop();
    }
    {
        const s = setup();
        s.input.start(); await flush(); baseline(s);
        bc(s, A, BC_BIT); s.clock.advance(300);
        bc(s, B, BC_BIT); s.clock.advance(300);
        bc(s, B, 0); s.clock.advance(200);
        bc(s, A, 0);
        ok(s.bc.join() === 'click', 'both fields coalesce into one click (' + s.bc.join() + ')');
    }

    /* ---- thresholds: <= 1.2 s click, 1.2..1.5 none, >= 1.5 s long once ---- */
    for (const ms of [0, 600, 1200]) {
        const s = setup();
        s.input.start(); await flush(); baseline(s);
        bc(s, A, BC_BIT); s.clock.advance(ms); bc(s, A, 0);
        ok(s.bc.join() === 'click', 'release at ' + ms + ' ms clicks (' + s.bc.join() + ')');
    }
    for (const ms of [1201, 1300, 1499]) {
        const s = setup();
        s.input.start(); await flush(); baseline(s);
        bc(s, A, BC_BIT); s.clock.advance(ms); bc(s, A, 0);
        s.clock.advance(3000);
        ok(s.bc.length === 0, 'press held ' + ms + ' ms does nothing (' + s.bc.join() + ')');
    }
    {
        const s = setup();
        s.input.start(); await flush(); baseline(s);
        bc(s, A, BC_BIT);
        s.clock.advance(1499);
        ok(s.bc.length === 0, 'no long before 1.5 s');
        s.clock.advance(1);
        ok(s.bc.join() === 'long', 'long is told at 1.5 s while held');
        s.clock.advance(5000);
        ok(s.bc.join() === 'long', 'long is told once');
        bc(s, A, 0);
        ok(s.bc.join() === 'long', 'release after long does not click');
    }
    {
        const s = setup();
        s.input.start(); await flush(); baseline(s);
        bc(s, A, BC_BIT); s.clock.advance(500);
        bc(s, A, BC_BIT, 'TASTER_GEDRUECKT');       // assistant cancels while held
        bc(s, A, 0);
        s.clock.advance(3000);
        ok(s.bc.length === 0, 'high-beam assistant cancels the press (' + s.bc.join() + ')');
    }
    {
        const s = setup();
        s.input.start(); await flush(); baseline(s);
        bc(s, A, BC_BIT); s.clock.advance(100);
        bc(s, A, BC_BIT, 1);                        // assistant as a number while held
        bc(s, A, 0);
        s.clock.advance(3000);
        ok(s.bc.length === 0, 'assistant as a number also cancels');
    }
    {
        const s = setup();
        s.input.start(); await flush(); baseline(s);
        bc(s, A, 255); bc(s, A, 0);                 // invalid values are ignored
        s.clock.advance(3000);
        ok(s.bc.length === 0, 'invalid stalk value 255 is ignored');
        bc(s, A, BC_BIT); s.clock.advance(100); bc(s, A, 0);
        ok(s.bc.join() === 'click', 'a valid press after an invalid value still clicks');
    }
    {
        const s = setup();
        s.input.start(); await flush(); baseline(s);
        bc(s, A, BC_BIT); bc(s, B, BC_BIT);         // both report down, both report up
        bc(s, A, 0); bc(s, B, 0);
        ok(s.bc.join() === 'click', 'both fields rising/falling still give one click (' + s.bc.join() + ')');
    }

    /* ---- wheel via the kit gate (onInput) ---- */
    {
        const fw = new FakeWheel(true);
        const s = setup({ wheel: fw });
        s.input.start(); await flush();
        ok(s.signals.count(WHEEL_IFACE) === 0, 'gate mode does not also watch SteeringWheelPushButton');
        ok(fw.inputs.length === 1 && typeof fw.inputs[0] === 'function', 'gate onInput is used');
        fw.emit({ menu: true, steps: 0, press: false });
        fw.emit({ menu: true, steps: 2, press: false });
        ok(s.wheel.length === 2 && s.wheel[0].menu === true && s.wheel[1].steps === 2, 'gate events reach onWheel');
        ok(s.input.available() === true, 'available true from the gate');
        fw.avail = false;
        ok(s.input.available() === false, 'available false when the gate says so');
        ok(s.input.hold(true) === false, 'hold(true) when unavailable is safe and reports false');
        ok(fw.holds[fw.holds.length - 1] === true, 'hold(true) is still delegated to the gate');
        fw.avail = null;
        ok(s.input.available() === null, 'available null before the renderer answered');
        s.input.hold(false);
        s.input.hold(true);
        s.input.stop(); await flush();
        ok(fw.holds[fw.holds.length - 1] === false, 'stop releases the hold');
        ok(fw.inputs[fw.inputs.length - 1] === null, 'stop detaches the gate onInput');
        ok(s.signals.count(LIGHT) === 0, 'stop shuts the BC watch down');
    }

    /* ---- wheel directly via signals (no gate passed; e.g. background engine) ---- */
    {
        const s = setup();
        s.input.start(); await flush();
        s.signals.emit(WHEEL_IFACE, 'statusSpecialFunctionButton', { operationPushButtonSpecialFunction: 'TASTER_GEDRUECKT' });
        s.signals.emit(WHEEL_IFACE, 'statusSpecialFunctionButton', { operationPushButtonSpecialFunction: 'SIGNAL_UNGUELTIG' });
        s.signals.emit(WHEEL_IFACE, 'statusRotarySteps', { operationStepsKnurlSteeringWheel: 130 });
        s.signals.emit(WHEEL_IFACE, 'statusRotarySteps', { operationStepsKnurlSteeringWheel: 127 });
        s.signals.emit(WHEEL_IFACE, 'statusRotarySteps', { operationStepsKnurlSteeringWheel: 255 });
        s.signals.emit(WHEEL_IFACE, 'statusRotaryPress', { operationPushButtonKnurlSteeringWheel: 'RAENDELRAD_GEDRUECKT' });
        s.signals.emit(WHEEL_IFACE, 'statusRotaryPress', { operationPushButtonKnurlSteeringWheel: 'KEINE_AKTION' });
        s.signals.emit(WHEEL_IFACE, 'statusRotarySteps', { operationStepsKnurlSteeringWheel: 127 });
        ok(s.wheel.length === 6, 'one event per valid wheel message (' + s.wheel.length + ')');
        ok(s.wheel[0].menu === true && s.wheel[0].steps === 0, 'menu press');
        ok(s.wheel[1].steps === 3 && s.wheel[2].steps === 0, 'roller steps signed and reset');
        ok(s.wheel[3].press === true && s.wheel[3].steps === 0, 'roller press true');
        ok(s.wheel[4].press === false, 'roller press false');
        ok(s.wheel[5].menu === true && s.wheel[5].steps === 0 && s.wheel[5].press === false, 'menu state is kept');
    }

    /* ---- no gate: hold is safe, and a late attach applies a remembered hold ---- */
    {
        const s = setup();
        ok(s.input.available() === false, 'available false with no gate');
        ok(s.input.hold(true) === false, 'hold(true) with no gate is safe');
        const fw = new FakeWheel(true);
        s.input.attachWheel(fw);
        ok(fw.holds[0] === true, 'attachWheel applies a remembered hold');
        ok(s.input.available() === true, 'available after attachWheel');
        s.input.stop();
        ok(fw.holds[fw.holds.length - 1] === false, 'stop releases the attached gate');
    }
    {
        const s = setup();
        s.input.start(); await flush();
        const fw = new FakeWheel(true);
        s.input.attachWheel(fw);
        ok(fw.inputs.length === 0, 'late attach does not switch the running wheel event source');
        ok(s.input.hold(true) === true && fw.holds[0] === true, 'late attach still enables hold');
        s.signals.emit(WHEEL_IFACE, 'statusRotarySteps', { operationStepsKnurlSteeringWheel: 129 });
        ok(s.wheel.length === 1 && s.wheel[0].steps === 2, 'direct wheel events continue after late attach');
    }

    /* ---- stop cancels the long timer and restarts need a fresh baseline ---- */
    {
        const s = setup();
        s.input.start(); await flush(); baseline(s);
        bc(s, A, BC_BIT); s.clock.advance(500);
        s.input.stop(); await flush();
        s.clock.advance(3000);
        ok(s.bc.length === 0, 'stop cancels a pending long press');
        ok(s.signals.count(LIGHT) === 0 && s.signals.count(WHEEL_IFACE) === 0, 'stop shuts all watches down');
        s.input.start(); await flush();
        bc(s, A, 0); bc(s, B, 0);                      // new baselines
        bc(s, A, BC_BIT); s.clock.advance(100); bc(s, A, 0);
        ok(s.bc.join() === 'click', 'restart ignores the new baseline and clicks');
    }
    {
        let warned = 0;
        const s = setup({ log: { info() {}, warn() { warned++; }, error() {} } });
        s.input.onBC(() => { throw new Error('callback failure'); });
        s.input.start(); await flush(); baseline(s);
        bc(s, A, BC_BIT); s.clock.advance(100); bc(s, A, 0);
        ok(warned >= 1, 'a throwing callback is caught and logged');
    }

    /* ---- kit/runtime/wheel.js: enum parsing, events, hold ---- */
    {
        ok(W.pressed('TASTER_GEDRUECKT') === true && W.pressed('KEINE_AKTION') === false && W.pressed('SIGNAL_UNGUELTIG') === null, 'wheel menu button by name');
        ok(W.pressed('RAENDELRAD_GEDRUECKT') === true && W.pressed(1) === true && W.pressed(0) === false && W.pressed(3) === null, 'wheel presses by name/number');
        ok(W.steps(127) === 0 && W.steps(129) === 2 && W.steps(125) === -2 && W.steps(255) === null, 'wheel steps from 127, 255 invalid');
        let fields = null, iface = null;
        const signals = { watch: (i, inst, f) => { iface = i; fields = f; return Promise.resolve({}); } };
        const display = { wheeling: false, wheel(on) { this.wheeling = on; }, wheelAvailable: () => true };
        const w = W.create(display, signals, log);
        const got = [];
        w.onInput((e) => got.push(e));
        ok(iface === W.IFACE && fields, 'wheel.onInput watches SteeringWheelPushButton');
        fields.statusRotarySteps({ operationStepsKnurlSteeringWheel: 128 });
        fields.statusRotarySteps({ operationStepsKnurlSteeringWheel: 127 });
        fields.statusRotaryPress({ operationPushButtonKnurlSteeringWheel: 'RAENDELRAD_GEDRUECKT' });
        fields.statusSpecialFunctionButton({ operationPushButtonSpecialFunction: 'TASTER_GEDRUECKT' });
        fields.statusSpecialFunctionButton({ operationPushButtonSpecialFunction: 'SIGNAL_UNGUELTIG' });
        ok(got.length === 4 && got[0].steps === 1 && got[1].steps === 0 && got[2].press === true && got[2].steps === 0 && got[3].menu === true, 'wheel events: steps, press, menu');
        w.hold(true);
        ok(display.wheeling === true && w.available() === true, 'wheel hold(true) goes to the display');
        w.hold(false);
        ok(display.wheeling === false, 'wheel hold(false)');
    }

    /* ---- display: wheel calls the renderer and reports its capability ---- */
    {
        const d = Object.create(Display.prototype);
        let got = null;
        d.gpu = { native: true, info: { wheel: true }, wheel(on) { got = on; } };
        d.wheel(true);
        ok(d.wheeling === true && got === true, 'Display.wheel(true) goes to the renderer');
        d.wheel(false);
        ok(d.wheeling === false && got === false, 'Display.wheel(false) goes to the renderer');
        ok(d.wheelAvailable() === true, 'Display.wheelAvailable true');
        d.gpu.info = { wheel: false };
        ok(d.wheelAvailable() === false, 'Display.wheelAvailable false');
        d.gpu.info = null;
        ok(d.wheelAvailable() === null, 'Display.wheelAvailable null before READY');
    }

    /* ---- renderd: X_WHEEL on/repeat/off and READY caps bit 64 ---- */
    {
        const sent = [];
        const rc = new RenderClient('t', log, { native: true });
        rc.native = true; rc.connected = true;
        rc._write = (b) => { sent.push([b.readUInt32LE(0), b.readUInt32LE(8)]); return true; };
        rc.wheel(true);
        ok(sent.length === 1 && sent[0][0] === 0x4d520006 && sent[0][1] === 1, 'X_WHEEL 1 is sent');
        await sleep(650);
        ok(sent.length >= 2 && sent[sent.length - 1][1] === 1, 'X_WHEEL repeats while held');
        rc.wheel(false);
        ok(sent[sent.length - 1][0] === 0x4d520006 && sent[sent.length - 1][1] === 0, 'X_WHEEL 0 is sent at once');
        const k = sent.length;
        await sleep(600);
        ok(sent.length === k, 'nothing is sent after letting go');
        const ready = Buffer.alloc(8 + 12);
        ready.writeUInt32LE(0x4d520101, 0); ready.writeUInt32LE(12, 4); ready.writeUInt32LE(64, 16);
        rc._data(ready);
        ok(rc.info && rc.info.wheel === true && rc.info.controller === false, 'READY caps bit 64 sets info.wheel');
        rc.close();
    }

    console.log('input: ' + n + ' checks, ' + fails + ' failed');
    process.exit(fails ? 1 : 0);
}

main().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
