'use strict';
/* light.js - the light that welcomes the driver, and the one that says goodbye.
 *
 * Three styles, as in the prototype:
 *   light  a spark, the horizon, a line that rises and parts into the panel edges
 *   red    the rev counter fires first, then a red light runs through the cluster and cools
 *   road   roadside lights race towards you; leaving shows the drive, then two tail lights go
 *
 * Where everything is at a moment is a sum over time and nothing else. The theme sends the uniforms every 25 ms while
 * the light moves, then keeps the entrance's final values for the still welcome page. (0.2.1: the cluster's own layer animations
 * are unreliable on iDrive 7, and a light sent as one could be missed or only step.) The keys remain for the bench and
 * the shader LIGHT (shaders.js) draws it.
 *
 *   u_mode   0 one light, 1 red line, 2 night road coming in, 3 night road leaving
 *   u_line   the middle of the right line above and below, from the middle of the cluster; how high it begins; how black it is outside the lines
 *   u_beam   the line's light, how white it is, how wide; the spark's light
 *   u_ray    the light along the floor: length and light away from the line, length and light towards the middle
 *   u_glow   the spark's size, the word's light, the glow around it, how much of its own color the floor's light has
 *   u_road   red: the running light's place, how far it has come, how cool it is, the rev fire. road: depth, dawn or going, dock or red, progress */
const { clamp } = require('./motion');

const FLOOR = 624, WING = 404, EDGE = 13, TOP = 411.5, LOW = TOP + 220 * Math.tan(20 * Math.PI / 180);

const mix = (a, b, k) => a + (b - a) * k, at = (t, a, b) => clamp((t - a) / (b - a), 0, 1), soft = (k) => k * k * (3 - 2 * k);
const glide = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(2 - 2 * k, 3) / 2), out = (k) => 1 - Math.pow(1 - k, 3), far = (k) => (k >= 1 ? 1 : 1 - Math.pow(2, -10 * k));
const pulse = (t, a, d) => (t < a ? 0 : Math.exp(-(t - a) / d));

function getIn(t) {
  const rise = out(at(t, 0.55, 1.25)), part = glide(at(t, 1.45, 2.4)), lamp = soft(at(t, 0, 0.35)), dock = 0.8 * pulse(t, 2.36, 0.28) * (1 - at(t, 3.4, 3.9));
  const beam = at(t, 0.55, 0.7) * (1 - at(t, 2.42, 2.62)), white = 1 - 0.75 * soft(at(t, 1.6, 2.4)), all = beam + dock;      // the halves flash as they arrive
  return {
    u_mode: [0],
    u_line: [TOP * part, LOW * part, mix(mix(FLOOR - 2, 168, rise), WING, part), 0],
    u_beam: [all, all > 0 ? (beam * white + dock * 0.6) / all : 1, mix(5 + 3 * pulse(t, 1.25, 0.12), EDGE, part), lamp * (1 - soft(at(t, 1.4, 1.75)))],
    u_ray: [860 * far(at(t, 0.22, 1.2)) * mix(1, 0.52, part), 0.95 * lamp * (1 - soft(at(t, 2.2, 2.7))), 340 * part, part > 0 ? 0.7 * (1 - part) : 0],
    // The logo dissolves completely before the personalized lettering appears at the same baseline.
    // Only the pool of copper light is continuous through both titles.
    u_glow: [1 + 0.5 * rise, 0.95 * soft(at(t, 1.46, 1.6)) * (1 - soft(at(t, 3.36, 4))), soft(at(t, 1.5, 2)) * mix(0.2, 0.12, soft(at(t, 3.1, 4))), 0.35 + 0.65 * part],
    u_road: [0, 0, 0, 0]
  };
}

function leave(t) {
  const shut = glide(at(t, 0.75, 1.75)), p = 1 - shut, fall = Math.pow(at(t, 1.92, 2.34), 2.2), join = pulse(t, 1.74, 0.16), hit = pulse(t, 2.34, 0.3), last = at(t, 2.2, 2.34) * (1 - soft(at(t, 2.55, 3.3)));
  return {
    u_mode: [0],
    u_line: [TOP * p, LOW * p, mix(mix(WING, 214, shut), FLOOR - 1, fall), soft(at(t, 0.35, 0.85))],
    u_beam: [at(t, 0.48, 0.68) * (1 - at(t, 2.3, 2.36)), mix(0.2 + 0.5 * shut, 0.6 + 0.4 * join, at(t, 1.7, 1.75)), mix(5, EDGE, p) + 6 * join, last * (0.7 + 0.5 * hit)],
    u_ray: t < 2 ? [mix(440, 120, shut), 0.8 * at(t, 0.4, 0.8) * (1 - at(t, 1.5, 1.8)), Math.max(1, Math.min(LOW * p, 200)), 0.5 * at(t, 0.8, 1.2) * p]
      : [(90 + 420 * out(at(t, 2.3, 2.6))) * (1 - 0.8 * soft(at(t, 2.6, 3.2))), 0.9 * last, 1, 0],
    u_glow: [0.8 + 0.7 * hit - 0.3 * at(t, 2.6, 3.3), 0, 0, 1],
    u_road: [0, 0, 0, 0]
  };
}

function redIn(t) {
  const count = at(t, 0.2, 1.4), full = pulse(t, 1.44, 0.3), run = glide(at(t, 1.6, 2.35)), x = mix(1480, 40, run), cool = soft(at(t, 2.15, 3.1));
  const beam = run > 0 && run < 1 ? Math.sin(Math.PI * clamp(run * 1.04, 0, 1)) : 0, black = Math.max(1 - at(run, 0, 0.1), 1 - at(t, 1.6, 2.1));
  return {
    u_mode: [1],
    u_line: [x, x, 60, black],
    u_beam: [beam, 0.7, 4, 0],
    u_ray: [0, 0, 0, 0],
    u_glow: [1, 0.95 * (1 - soft(at(t, 3.0, 3.7))), (0.3 * soft(count) + 0.3 * full) * (1 - soft(at(t, 1.9, 2.7))), cool],
    u_road: [x, run, cool, soft(count)]
  };
}

function redOut(t) {
  const hot = soft(at(t, 0, 0.45)), ember = 1 - soft(at(t, 2.95, 3.6)), beat = 0.75 + 0.25 * Math.cos((t - 2.6) * 7);
  return {
    u_mode: [1],
    u_line: [1480, 1480, 60, 0],
    u_beam: [0, 0, 4, 0],
    u_ray: [0, 0, 0, 0],
    u_glow: [1, 0, 0.26 * hot, ember * beat * at(t, 2, 2.7)],
    u_road: [1480, 0, 1 - hot, ember]
  };
}

function roadIn(t) {
  const u = at(t, 0.1, 2.45), p = 1 - Math.pow(1 - u, 2.7), left = 30 * (1 - p), dock = pulse(t, 2.42, 0.3), dawn = soft(at(t, 0, 0.5));
  const wz = 1 + 13 * Math.pow(1 - at(t, 0.7, 2.6), 2.4);
  return {
    u_mode: [2],
    u_line: [TOP, LOW, WING, 1 - soft(at(t, 2.15, 2.75))],
    u_beam: [0, 0.55 * (1 - p) + 0.12, EDGE, 0],
    u_ray: [0, 0, 0, 0],
    u_glow: [1 / Math.max(wz, 0.2), 0.95 * soft(at(t, 0.8, 1.7)) * (1 - soft(at(t, 3.2, 3.9))), 0.34 * dawn * (1 - soft(at(t, 2.0, 3.0))), 0.5 * dawn * (1 - soft(at(t, 1.2, 2.2)))],
    u_road: [left, dawn, dock, p]
  };
}

function roadOut(t) {
  const go = at(t, 2.35, 4.05), z = 1 + 25 * Math.pow(go, 2.6), red = soft(at(t, 2.0, 2.6)), end = 1 - soft(at(t, 3.95, 4.45));
  return {
    u_mode: [3],
    u_line: [TOP, LOW, WING, 0],
    u_beam: [at(t, 2.04, 2.26) * end * mix(1, 0.75, go), 0.25, EDGE, at(go, 0.8, 1) * end * 0.8],
    u_ray: [0, 0, 0, 0],
    u_glow: [0.45, 0, 0.24 * at(t, 2.5, 3.2) * end, red],
    u_road: [z, go, red, end]
  };
}

/* how far a value may be off between two keys */
const NEAR = { u_line: [0.3, 0.3, 0.3, 0.006], u_beam: [0.008, 0.012, 0.06, 0.006], u_ray: [1.5, 0.006, 1.5, 0.006], u_glow: [0.012, 0.004, 0.0015, 0.01], u_road: [0.4, 0.008, 0.008, 0.008] };
const STEP = 10;

/* { u_line: [[ms, a, b, c, d], ...], ... } of a movement that lasts "ms" */
function keys(f, ms) {
  const all = [], K = {}; for (let t = 0; t <= ms; t += STEP) all.push(f(t / 1000));
  Object.keys(all[0]).forEach((n) => {
    if (!NEAR[n]) return;
    const v = all.map((s) => s[n]), near = NEAR[n], keep = [0], todo = [[0, v.length - 1]];
    while (todo.length) {                                    // where a straight line is off by most comes another key
      const r = todo.pop(), a = r[0], b = r[1]; let worst = 1, k = -1;
      for (let i = a + 1; i < b; i++) for (let j = 0; j < 4; j++) { const e = Math.abs(v[a][j] + (v[b][j] - v[a][j]) * (i - a) / (b - a) - v[i][j]) / near[j]; if (e > worst) { worst = e; k = i; } }
      if (k < 0) keep.push(b); else todo.push([k, b], [a, k]);
    }
    K[n] = keep.map((i) => [i * STEP].concat(v[i].map((x) => Math.round(x * 1e4) / 1e4)));
  });
  return K;
}

const pack = (f, ms, box) => { const m = { f, ms, box }; m.keys = keys(f, ms); return m; };
const BOX_IN = [100, 130, 1720, 590], BOX_OUT = [100, 0, 1720, 720], BOX_ALL = [0, 0, 1920, 720];

const STYLES = {
  light: { IN: pack(getIn, 4000, BOX_IN), OUT: pack(leave, 3400, BOX_OUT) },
  red: { IN: pack(redIn, 3800, BOX_ALL), OUT: pack(redOut, 3700, BOX_ALL) },
  road: { IN: pack(roadIn, 4000, BOX_ALL), OUT: pack(roadOut, 4700, BOX_ALL) }
};
const of = (name) => STYLES[name] || STYLES.light;
const IN = STYLES.light.IN, OUT = STYLES.light.OUT;

module.exports = { IN, OUT, STYLES, of };
