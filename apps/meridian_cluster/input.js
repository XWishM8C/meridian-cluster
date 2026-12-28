'use strict';
/**
 * input.js - the physical inputs for switching the cluster's content: the BC
 * button on the turn-signal stalk and the steering wheel's menu button/roller.
 *
 * Input plumbing only: no view or content behaviour lives here.  The Lead wires
 * the callbacks below into the content mode logic.
 *
 *   const input = new Input({ signals: c.signals, wheel: ctx.wheel, log });
 *   input.onBC((kind) => ...);       // 'click' (<= 1.2 s) or 'long' (>= 1.5 s, once per press)
 *   input.onWheel((ev) => ...);      // { menu, steps, press }; steps is per message, signed
 *   input.start();                   // explicit; idempotent
 *   input.hold(true);                // hold the car's own wheel list while our menu is up
 *   input.available();               // wheel gate: true / false / null (unknown), false without a gate
 *   input.stop();                    // releases the hold and its watches
 *
 * BC button (de.bmw.body.Light: IndicatorSteeringColumn and
 * IndicatorSteeringColumnComplete, bit 0x40 of operationColumnStalks):
 * the first value of each field is only a baseline; a press starts when a
 * field's bit rises and ends when neither field has it, so duplicate fields
 * coalesce into one press.  A press released within CLICK_MAX_MS is 'click'.
 * LONG_MS after it started, while still held, 'long' is told once.  A press
 * held between the two does nothing.  A high-beam-assistant press
 * (statusPushButtonMainBeamAssistant) cancels the press.
 *
 * Steering wheel: with a ctx.wheel (kit/runtime/wheel.js) passed at start,
 * its onInput is used (the gate's parser).  Without it, input.js reads
 * SteeringWheelPushButton itself via signals, so it works in the background
 * engine too.  hold() delegates to ctx.wheel; with no gate it is a safe no-op
 * (the desired state is remembered and applied if a gate is attached later).
 *
 * BC state machine ported from robertnisipeanu/idrive7-apps PR #365
 * bc_widget.js (GPL-3.0-or-later); wheel enum parsing ported from
 * robertnisipeanu/idrive7-apps kit/runtime/wheel.js (GPL-3.0-or-later).
 * Our own input plumbing; no BC pages or content here.
 *
 * Required app.json signals (the Lead adds these):
 *   "de.bmw.body.Light": {
 *     "IndicatorSteeringColumn": "s",
 *     "IndicatorSteeringColumnComplete": "s"
 *   }
 *   "de.bmw.infotainment.controlelements.SteeringWheelPushButton": {
 *     "statusSpecialFunctionButton": "rs",
 *     "statusRotarySteps": "rs",
 *     "statusRotaryPress": "rs"
 *   }
 * The assistant cancel reads statusPushButtonMainBeamAssistant from the
 * Indicator value (the same place the reference BC widget reads it).
 */

const LIGHT = 'de.bmw.body.Light';
const WHEEL_IFACE = 'de.bmw.infotainment.controlelements.SteeringWheelPushButton';
const BC_FIELDS = ['IndicatorSteeringColumn', 'IndicatorSteeringColumnComplete'];
const BC_BIT = 0x40;
const CLICK_MAX_MS = 1200;
const LONG_MS = 1500;
const PRESSED = { TASTER_GEDRUECKT: 1, RAENDELRAD_GEDRUECKT: 1 };
const INVALID = { SIGNAL_UNGUELTIG: 1 };
const REST = 127, STEPS_INVALID = 255;

function first(v) {
    if (v && typeof v === 'object') {
        const k = Object.keys(v)[0];
        return k === undefined ? undefined : v[k];
    }
    return v;
}

/** an enum as the SDK gives it (its name, or the number): pressed true / false, null when invalid */
function pressed(v) {
    v = first(v);
    if (typeof v === 'string') return INVALID[v] ? null : !!PRESSED[v];
    if (typeof v === 'number') return v === 3 ? null : v === 1;
    return null;
}

/** the roller's raw value (127 = rest) as signed steps, or null when invalid */
function steps(v) {
    v = first(v);
    const n = Number(v);
    return isFinite(n) && n !== STEPS_INVALID ? n - REST : null;
}

/** the high-beam assistant's button from an Indicator value */
function assistant(v) {
    let a = v && typeof v === 'object' ? v.statusPushButtonMainBeamAssistant : null;
    if (a && typeof a === 'object') a = first(a);
    return a === 1 || a === 'TASTER_GEDRUECKT';
}

/** the BC bit from an Indicator value, or null when the value is invalid/not a stalk */
function stalkBit(v) {
    let raw = v && typeof v === 'object' ? v.operationColumnStalks : v;
    if (raw && typeof raw === 'object') raw = first(raw);
    if (raw === null || raw === undefined || raw === '') return null;
    const n = typeof raw === 'number' ? raw : Number(raw);
    if (!isFinite(n) || n < 0 || n >= 255) return null;
    return (n & BC_BIT) !== 0;
}

class Input {
    constructor(o) {
        o = o || {};
        this.signals = o.signals || null;
        this.wheel = o.wheel || null;
        this.log = o.log || { info() {}, warn() {}, error() {} };
        this.now = typeof o.now === 'function' ? o.now : Date.now;
        this.setTimeout = typeof o.setTimeout === 'function' ? o.setTimeout : (fn, ms) => setTimeout(fn, ms);
        this.clearTimeout = typeof o.clearTimeout === 'function' ? o.clearTimeout : (t) => clearTimeout(t);
        this.wheelEvents = o.wheelEvents || 'auto';   // auto | signals | gate
        this.started = false;
        this.run = 0;                                 // invalidates watch promises across stop/start
        this.subs = [];
        this.bcHandler = null;
        this.wheelHandler = null;
        this.held = false;
        this.wheelGateUsed = false;
        this._resetPress();
        this.wheelState = { menu: false, steps: 0, press: false };
    }

    /** callbacks; pass null to remove.  Both return this. */
    onBC(fn) { this.bcHandler = typeof fn === 'function' ? fn : null; return this; }
    onWheel(fn) { this.wheelHandler = typeof fn === 'function' ? fn : null; return this; }

    /**
     * Attach the kit's ctx.wheel later (e.g. in attach(ctx)).  If start() has
     * already chosen the direct signals source for wheel events, that source
     * stays; this only enables hold()/available() (and applies a remembered
     * hold).  Pass wheel at construction instead to use its onInput from the
     * start.
     */
    attachWheel(wheel) {
        this.wheel = wheel || null;
        if (this.held && this.wheel) this._safeHold(true);
        return this;
    }

    /** the wheel gate's state: true / false / null (unknown), false when no gate is attached */
    available() {
        if (!this.wheel || typeof this.wheel.available !== 'function') return false;
        try { return this.wheel.available(); } catch (e) { return false; }
    }

    /**
     * Hold the car's own menu button/roller while our menu is up.  Safe when
     * there is no gate or the gate is unavailable: the state is remembered,
     * never thrown.  Returns available().
     */
    hold(on) {
        this.held = !!on;
        if (this.wheel) this._safeHold(this.held);
        return this.available();
    }

    _safeHold(on) {
        if (!this.wheel || typeof this.wheel.hold !== 'function') return false;
        try { this.wheel.hold(on); return true; } catch (e) {
            this.log.warn('input: wheel hold: ' + (e && e.message));
            return false;
        }
    }

    start() {
        if (this.started) return this;
        this.started = true;
        this.run++;
        this._resetPress();
        this.wheelState = { menu: false, steps: 0, press: false };
        this._watchBC();
        this._watchWheel();
        return this;
    }

    stop() {
        this.started = false;
        this.run++;
        this._clearLong();
        this._resetPress();
        const subs = this.subs;
        this.subs = [];
        subs.forEach((sub) => { if (sub.res && typeof sub.res.shutdown === 'function') try { sub.res.shutdown(); } catch (e) { /* gone */ } });
        if (this.wheelGateUsed) {
            this.wheelGateUsed = false;
            if (this.wheel && typeof this.wheel.onInput === 'function') try { this.wheel.onInput(null); } catch (e) { /* gone */ }
        }
        if (this.held) {
            this.held = false;
            if (this.wheel) this._safeHold(false);
        }
        return this;
    }

    _resetPress() {
        this.bc = Object.create(null);               // per-field { down } once its baseline came
        this.pressAt = -1;
        this.longTold = false;
        this.longTimer = null;
    }

    _clearLong() {
        if (this.longTimer) {
            try { this.clearTimeout(this.longTimer); } catch (e) { /* gone */ }
            this.longTimer = null;
        }
    }

    _emitBC(kind) {
        if (!this.bcHandler) return;
        try { this.bcHandler(kind); } catch (e) { this.log.warn('input: onBC: ' + (e && e.message)); }
    }

    _emitWheel(ev) {
        if (!this.wheelHandler) return;
        const out = { menu: !!(ev && ev.menu), steps: Number(ev && ev.steps) || 0, press: !!(ev && ev.press) };
        try { this.wheelHandler(out); } catch (e) { this.log.warn('input: onWheel: ' + (e && e.message)); }
    }

    /* ---- BC button (de.bmw.body.Light) ---- */
    _watchBC() {
        const handlers = {};
        BC_FIELDS.forEach((field) => {
            handlers[field] = (v) => this._stalk(field, v);
        });
        this._watch(LIGHT, handlers);
    }

    _stalk(field, v) {
        const down = stalkBit(v);
        if (down === null) return;
        if (assistant(v) && this.pressAt >= 0) this._endPress(true);
        const was = this.bc[field];
        this.bc[field] = { down: down };
        if (!was) return;                           // the first value of each field is a baseline
        const any = Object.keys(this.bc).some((k) => this.bc[k].down);
        if (down && !was.down && this.pressAt < 0) {
            this.pressAt = this.now();
            this.longTold = false;
            this._clearLong();
            this.longTimer = this.setTimeout(() => {
                this.longTimer = null;
                if (this.started && this.pressAt >= 0 && !this.longTold) {
                    this.longTold = true;
                    this._emitBC('long');
                }
            }, LONG_MS);
        } else if (!any && this.pressAt >= 0) {
            this._endPress(false);
        }
    }

    _endPress(cancelled) {
        if (this.pressAt < 0) return;
        const held = this.now() - this.pressAt;
        const long = this.longTold;
        this.pressAt = -1;
        this.longTold = false;
        this._clearLong();
        if (!cancelled && !long && held >= 0 && held <= CLICK_MAX_MS) this._emitBC('click');
    }

    /* ---- steering wheel (SteeringWheelPushButton) ---- */
    _watchWheel() {
        // With ctx.wheel from the kit, use the gate's own parser: one watch,
        // same event shapes as the reference wheel.js.
        if (this.wheelEvents !== 'signals' && this.wheel && typeof this.wheel.onInput === 'function') {
            try {
                this.wheel.onInput((ev) => this._emitWheel(ev));
                this.wheelGateUsed = true;
                return;
            } catch (e) {
                this.wheelGateUsed = false;
                this.log.warn('input: wheel onInput: ' + (e && e.message));
            }
        }
        this._watch(WHEEL_IFACE, {
            statusSpecialFunctionButton: (v) => {
                const p = pressed(v && v.operationPushButtonSpecialFunction !== undefined ? v.operationPushButtonSpecialFunction : v);
                if (p === null) return;
                this.wheelState.menu = p;
                this.wheelState.steps = 0;
                this._emitWheel(this.wheelState);
            },
            statusRotarySteps: (v) => {
                const s = steps(v && v.operationStepsKnurlSteeringWheel !== undefined ? v.operationStepsKnurlSteeringWheel : v);
                if (s === null) return;
                this.wheelState.steps = s;
                this._emitWheel(this.wheelState);
                this.wheelState.steps = 0;
            },
            statusRotaryPress: (v) => {
                const p = pressed(v && v.operationPushButtonKnurlSteeringWheel !== undefined ? v.operationPushButtonKnurlSteeringWheel : v);
                if (p === null) return;
                this.wheelState.press = p;
                this.wheelState.steps = 0;
                this._emitWheel(this.wheelState);
            },
        });
    }

    _watch(iface, handlers) {
        if (!this.signals || typeof this.signals.watch !== 'function') {
            if (this.log && this.log.warn) this.log.warn('input: no signals for ' + iface);
            return;
        }
        const run = this.run;
        const sub = { res: null };
        this.subs.push(sub);
        let p;
        try { p = this.signals.watch(iface, '1', handlers, this.log); } catch (e) {
            this.log.warn('input: ' + iface + ': ' + (e && e.message));
            return;
        }
        Promise.resolve(p).then((res) => {
            if (!res) return;
            if (run !== this.run || !this.started) {
                if (typeof res.shutdown === 'function') try { res.shutdown(); } catch (e) { /* gone */ }
                return;
            }
            sub.res = res;
            if (res.error) this.log.info('input: ' + iface + ' unavailable: ' + res.error);
        }, (e) => this.log.warn('input: ' + iface + ': ' + (e && e.message)));
    }
}

function create(o) { return new Input(o); }

/* Both styles work:
 *   const Input = require('./input');           new Input({ ... });
 *   const { Input } = require('./input');
 */
module.exports = Input;
module.exports.Input = Input;
module.exports.create = create;
module.exports.pressed = pressed;
module.exports.steps = steps;
module.exports.assistant = assistant;
module.exports.stalkBit = stalkBit;
module.exports.LIGHT = LIGHT;
module.exports.WHEEL_IFACE = WHEEL_IFACE;
module.exports.BC_FIELDS = BC_FIELDS;
module.exports.BC_BIT = BC_BIT;
module.exports.CLICK_MAX_MS = CLICK_MAX_MS;
module.exports.LONG_MS = LONG_MS;
