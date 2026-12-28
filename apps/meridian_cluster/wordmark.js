'use strict';
/* The native T1 text layer draws the face. Its companion R8 image contains
 * only the light around that face, at one texel per 4x4 panel pixels. */
const SOFT_W = 208, SOFT_H = 36;
const SCALE = 4, MAX_WIDTH = 720, WIDE = 16, TIGHT = 4;
const SIGMA = 11 / SCALE, RADIUS = Math.ceil(3 * SIGMA);
const kernel = [];
for (let d = -RADIUS; d <= RADIUS; d++) kernel.push(Math.exp(-d * d / (2 * SIGMA * SIGMA)));
const sum = kernel.reduce((a, b) => a + b, 0);
for (let i = 0; i < kernel.length; i++) kernel[i] /= sum;

class Wordmark {
  constructor(atlas, letters, han) {
    this.letters = letters; this.han = han; this.stride = atlas.w;
    this.base = atlas.fonts.T1.base; this.kerning = letters.font('t48').kerning;
    this.mark = atlas.sets.mark; this.glyphs = new Map();
    for (const entry of atlas.fonts.T1.glyphs.split(' ')) {
      const i = entry.indexOf(':'); if (i < 0) continue;
      const [x, y, w, h, left, top, adv] = entry.slice(i + 1).split(',').map(Number);
      this.glyphs.set(Number(entry.slice(0, i)), { x, y, w, h, left, top, adv });
    }
  }

  markCode(ch) {
    const code = this.mark && this.mark.shift + ch.codePointAt(0);
    return this.glyphs.has(code) ? code : 0;
  }

  kern(a, b) { return a && b ? this.kerning.get(a + ',' + b) || 0 : 0; }

  // The pen can fit yet ink can overhang (e.g. t48 '/' or an accented i).
  // Center alignment rounds an odd leftover pixel to the left margin.
  room(first, last) {
    const a = this.glyphs.get(first), b = this.glyphs.get(last);
    return MAX_WIDTH - Math.max(0, a ? -2 * a.left - 1 : 0, b ? 2 * (b.left + b.w - b.adv) : 0);
  }

  /* text is the complete, case-preserving title (e.g. "Welcome! Alizero").
   * Plan by advance first: a long/hidden suffix must not evict visible Han.
   * Only the returned line is paged in, on EVERY call, even for the same name. */
  layout(text) {
    const run = [], distinct = new Set(), han = this.han;
    const append = (code, advance, source) => {
      const prev = run[run.length - 1];
      const end = advance + (prev ? prev.end + this.kern(prev.code, code) : 0);
      if (end + run.length * TIGHT > this.room(prev ? run[0].code : code, code)) return false;
      run.push({ code, source, end }); return true;
    };
    let clipped = false;
    for (const ch of String(text == null ? '' : text)) {
      const cp = ch.codePointAt(0), mark = this.markCode(ch);
      // Input is Unicode text, not the renderer's private font/slot codes.
      if ((cp >= 0xe000 && cp <= 0xf8ff) || cp >= 0xf0000) continue;
      if (!mark && han && han.has('t48', ch)) {
        if ((!distinct.has(ch) && han.slotsPerSet && distinct.size >= han.slotsPerSet) ||
            !append(0, han.width('t48', ch), ch)) { clipped = true; break; }
        distinct.add(ch);
      } else {
        const encoded = mark ? String.fromCodePoint(mark) : this.letters.put('t48', ch);
        for (const c of encoded) {
          const code = c.codePointAt(0);
          if (!append(code, this.glyphs.get(code).adv, ch)) { clipped = true; break; }
        }
        if (clipped) break;
      }
    }
    if (clipped) {
      const dots = this.markCode('…') || this.letters.put('t48', '…').codePointAt(0);
      if (dots) {
        const advance = this.glyphs.get(dots).adv;
        for (;;) {
          while (run.length && !run[run.length - 1].source.trim()) run.pop();
          if (append(dots, advance, '…') || !run.length) break;
          run.pop();
        }
      }
    }
    // Measure what actually got pinned (glyph() may omit a failed upload).
    let line = '', bare = 0, first = 0, prev = 0, count = 0;
    for (const g of run) {
      const ch = g.code ? String.fromCodePoint(g.code) : han.glyph('t48', g.source);
      if (!ch) continue;
      const code = ch.codePointAt(0);
      bare += this.kern(prev, code) + this.glyphs.get(code).adv;
      if (!count) first = code;
      prev = code; line += ch; count++;
    }
    const gaps = Math.max(0, count - 1);
    const spacing = clipped ? TIGHT : gaps ? Math.min(WIDE, Math.floor((this.room(first, prev) - bare) / gaps)) : WIDE;
    return { line, width: bare + gaps * spacing, spacing };
  }

  /* Call on title/layout changes with the LIVE complete atlas after layout()
   * has written its Han tiles. LIGHT samples the middle of this texture at
   * panel (960,304); the centered native T1 layer's baseline is (960,322). */
  soft(layout, atlasPixels) {
    const n = SOFT_W * SOFT_H, ink = new Float32Array(n), tmp = new Float32Array(n), out = Buffer.alloc(n);
    const dx = Math.round((SOFT_W * SCALE - layout.width) / 2);
    const dy = SOFT_H * SCALE / 2 + (322 - 304) - this.base;
    let pen = 0, prev = 0;
    for (const ch of layout.line) {
      const c = ch.codePointAt(0), g = this.glyphs.get(c);
      if (prev) pen += this.kern(prev, c) + layout.spacing;
      // Scene.layout rounds each glyph origin before adding center alignment.
      const left = dx + Math.round(pen + g.left), top = dy + g.top;
      for (let y = Math.max(0, -top); y < Math.min(g.h, SOFT_H * SCALE - top); y++) {
        const src = (g.y + y) * this.stride + g.x, dst = Math.floor((top + y) / SCALE) * SOFT_W;
        for (let x = Math.max(0, -left); x < Math.min(g.w, SOFT_W * SCALE - left); x++)
          ink[dst + Math.floor((left + x) / SCALE)] += atlasPixels[src + x] / (SCALE * SCALE);
      }
      pen += g.adv; prev = c;
    }
    // A normalized, separable Gaussian. Leave the outer texel transparent
    // on every side so a bilinear sample cannot bleed into the rest of LIGHT.
    for (let y = 0; y < SOFT_H; y++) for (let x = 1; x < SOFT_W - 1; x++) {
      let a = 0;
      for (let d = Math.max(-RADIUS, -x); d <= Math.min(RADIUS, SOFT_W - 1 - x); d++)
        a += ink[y * SOFT_W + x + d] * kernel[d + RADIUS];
      tmp[y * SOFT_W + x] = a;
    }
    for (let y = 1; y < SOFT_H - 1; y++) for (let x = 1; x < SOFT_W - 1; x++) {
      let a = 0;
      for (let d = Math.max(-RADIUS, -y); d <= Math.min(RADIUS, SOFT_H - 1 - y); d++)
        a += tmp[(y + d) * SOFT_W + x] * kernel[d + RADIUS];
      out[y * SOFT_W + x] = Math.min(255, Math.round(a));
    }
    return out;
  }
}

module.exports = { Wordmark, MAX_WIDTH, SOFT_W, SOFT_H };
