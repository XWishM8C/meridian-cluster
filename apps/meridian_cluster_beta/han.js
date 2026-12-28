'use strict';
/* han.js - paged CJK / Japanese glyphs in the existing cluster-render fonts.
 *
 * The drawing service has five fonts over one r8 atlas (N and T1-T4).  A font
 * holds at most 1024 glyphs, so a lyric or a Chinese/Japanese road name cannot
 * be added to the baked glyph tables.  Instead a small number of private-use
 * slots is reserved in the existing fonts (48 per set, so a visible line can
 * use plenty of different characters) and one 40x40 Noto Sans SC tile is
 * copied into a slot when that character is first needed.  Text layers keep
 * their native layout and movement; only the string they hold, and a small
 * rectangle of the atlas, change.  The tiles come from han.pack (TCH1, made by
 * tools/bake_han.py).
 *
 *   const han = new Han(atlas);      // atlas = art/atlas.json; a copy, not the original
 *   han.bind(cr, atlasAssetRef);     // after cr.asset()/cr.pixels() in Theme.make()
 *   han.has(set, ch)                 // does han.pack have ch for this set?
 *   han.line(L, set, text, room, scroll, now) -> { s, w }
 *   han.encode(set, text)            // final glyph-code string, slots pinned, no truncation
 *   han.width(set, text)             // measured width in atlas pixels (no kerning across Han)
 *
 * Sets carried: t29, a24, t35, a27, t48, a32, t27, t22, t24 (text fonts) and
 * n37, n33, n38, s26, n60, b25, exit (N, the wide Saira numerals / labels).
 * The tile size of a set is its Saira size in atlas pixels.  N sets that draw
 * their base glyphs raised (n38, s26, b25) use the same raise for Han glyphs.
 *
 * Latin, digits and Cyrillic are never in han.pack: they keep using the baked
 * Saira fonts (L.put / L.width).  encode() and width() therefore understand
 * both sources, so "12\u5206" or a localized unit can be composed inline with
 * L.line() without going through line()'s room/ellipsis logic.
 *
 * Failure handling: if han.pack is missing/unreadable or capacity (1024 glyphs
 * per font, 2048 atlas rows) cannot be met, the original atlas is returned
 * unchanged, has() is false, and line() falls back to L.fit().  `han.error`
 * says why; pass a log as the second argument to receive a warning.  The
 * theme still starts.  Nothing here writes log titles or text.
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const TILE = 40, TILE_BYTES = TILE * TILE;
const SLOTS = 48;                         // per set (same number as CN-beta's 48)
const MAX_GLYPHS = 1024, MAX_HEIGHT = 2048;

/* 48 slots per set = more than a visible line can show at these sizes.  t24 is
 * the small 500-weight line of the turn card (N.left), t22 the date.  N sets
 * are the wide numerals; their raise is the same `up` used by bench/bake.js. */
const SIZES = {
  t29: 26, a24: 22, t35: 31, a27: 24, t48: 43, a32: 29, t27: 24, t22: 22, t24: 24,
  n37: 37, n33: 33, n38: 38, s26: 26, n60: 60, b25: 25, exit: 22
};
const UPS = { n38: 53, s26: 19, b25: 4 };

function asCode(ch) {
  return typeof ch === 'number' ? ch : String(ch).codePointAt(0);
}

class Han {
  /* o may be a log object (with warn()) or { log, pack }.  pack is only for
   * tests; the app reads han.pack beside this file. */
  constructor(original, o) {
    original = original || {};
    const opt = typeof o === 'string' ? { pack: o } : (o || {});
    this.log = opt.log || (opt.warn ? opt : null);
    this.error = ''; this.ready = false; this.fd = null; this.index = null;
    this.slots = {}; this.motion = {}; this.cache = new Map();
    this.cr = null; this.ref = 0; this.atlas = original;
    this.sizes = SIZES; this.ups = UPS; this.slotsPerSet = 0;

    /* the baked fonts, for the Saira part of encode()/width() (before slots) */
    this.origSets = {}; this.origFonts = {};
    try {
      Object.keys(original.sets || {}).forEach((s) => {
        const x = original.sets[s];
        this.origSets[s] = { font: x.font, shift: x.shift };
      });
      Object.keys(original.fonts || {}).forEach((n) => {
        const f = original.fonts[n], advance = new Map(), kerning = new Map();
        String(f.glyphs || '').split(' ').forEach((p) => {
          const i = p.indexOf(':'); if (i <= 0) return;
          const v = p.slice(i + 1).split(','); advance.set(Number(p.slice(0, i)), Number(v[v.length - 1]));
        });
        String(f.kerning || '').split(' ').forEach((p) => {
          const i = p.indexOf(':'); if (i > 0) kerning.set(p.slice(0, i), Number(p.slice(i + 1)));
        });
        this.origFonts[n] = { line: f.line, base: f.base, advance: advance, kerning: kerning };
      });
    } catch (e) {
      this.error = 'han atlas: ' + (e && e.message || e); this.origSets = {}; this.origFonts = {};
    }

    let built = false;
    try { built = this._open(opt.pack) && this._build(); }
    catch (e) { this.error = 'han: ' + (e && e.message || e); built = false; }
    if (!built) {
      this._warn(this.error || 'han: not available');
      this.atlas = original; this.slots = {}; this.close();
    }
  }

  close() {
    const fd = this.fd;
    this.fd = null; this.ready = false; this.index = null;
    this.cr = null; this.ref = 0; this.cache.clear();
    if (fd !== null) try { fs.closeSync(fd); } catch (e) { this._warn('han.pack close: ' + e.message); }
  }

  _warn(s) {
    if (this.log && typeof this.log.warn === 'function') { try { this.log.warn(s); } catch (e) { /* no logger */ } }
  }

  /* the pack's index; a missing file or a bad magic is not fatal */
  _open(file) {
    const pack = file || path.join(__dirname, 'han.pack');
    try {
      this.fd = fs.openSync(pack, 'r');     // close() owns it even if reading or building the index fails
      const b = Buffer.alloc(4 + 65537 * 4);
      if (fs.readSync(this.fd, b, 0, b.length, 0) !== b.length || b.toString('ascii', 0, 4) !== 'TCH1') {
        this.error = 'han.pack: not a TCH1 index'; return false;
      }
      this.index = b; return true;
    } catch (e) {
      this.error = 'han.pack: ' + (e && e.message || e); return false;
    }
  }

  /* Try the full 48 slots, then smaller counts.  Returns null if the atlas
   * cannot hold them under the renderer's limits. */
  _plan(count) {
    const A = this.atlas, sets = Object.keys(SIZES), added = {};
    let h = A.h;
    for (let i = 0; i < sets.length; i++) {
      const set = sets[i], info = A.sets[set];
      if (!info || !A.fonts[info.font]) continue;
      const n = SIZES[set], cols = Math.floor(A.w / (n + 2)), rows = Math.ceil(count / cols);
      h += rows * (n + 2);
      added[info.font] = (added[info.font] || 0) + count;
    }
    if (h > MAX_HEIGHT) return null;
    for (const f in added) {
      const have = String(A.fonts[f].glyphs || '').split(' ').filter((p) => p.indexOf(':') > 0).length;
      if (have + added[f] > MAX_GLYPHS) return null;
    }
    return { h: h, added: added };
  }

  _freeBase() {
    const used = {};
    Object.keys(this.atlas.fonts).forEach((n) => {
      String(this.atlas.fonts[n].glyphs || '').split(' ').forEach((p) => {
        const i = p.indexOf(':'); if (i > 0) used[Number(p.slice(0, i))] = 1;
      });
    });
    const span = Object.keys(SIZES).length * SLOTS;
    for (let base = 0xe500; base + span <= 0xf900; base += 0x100) {
      let ok = true;
      for (let c = base; c < base + span; c++) if (used[c]) { ok = false; break; }
      if (ok) return base;
    }
    return 0;
  }

  _build() {
    if (!this.index) return false;
    const A0 = this.atlas, sets = Object.keys(SIZES), base = this._freeBase();
    if (!base) { this.error = 'han: no free PUA range in the atlas'; return false; }
    let plan = null, count = 0;
    const tries = [SLOTS, 40, 32, 24, 16, 8, 4];
    for (let i = 0; i < tries.length; i++) {
      plan = this._plan(tries[i]);
      if (plan) { count = tries[i]; break; }
    }
    if (!plan) { this.error = 'han: atlas capacity (1024 glyphs/font, 2048 rows) exceeded'; return false; }
    const A = Object.assign({}, A0, { fonts: {} });
    Object.keys(A0.fonts).forEach((k) => { A.fonts[k] = Object.assign({}, A0.fonts[k]); });
    A.h = A0.h;
    for (let idx = 0; idx < sets.length; idx++) {
      const set = sets[idx], info = A.sets[set];
      if (!info || !A.fonts[info.font]) continue;
      const n = SIZES[set], f = A.fonts[info.font], cols = Math.floor(A.w / (n + 2));
      const rows = Math.ceil(count / cols), list = [];
      this.slots[set] = list;
      const top = f.base - Math.round(n * 0.84) - (UPS[set] || 0);
      for (let i = 0; i < count; i++) {
        const x = (i % cols) * (n + 2) + 1, y = A.h + Math.floor(i / cols) * (n + 2) + 1;
        const code = base + idx * SLOTS + i;
        f.glyphs += ' ' + code + ':' + [x, y, n, n, 0, top, n].join(',');
        list.push({ x: x, y: y, w: n, h: n, code: code, cp: -1, sent: false });
      }
      A.h += rows * (n + 2);
    }
    this.atlas = A; this.base = base; this.slotsPerSet = count; this.ready = true;
    return true;
  }

  bind(cr, ref) { this.cr = cr; this.ref = ref; }

  _sample(cp) {
    if (!this.index) return null;
    try {
      const p = cp * 4 + 4, start = this.index.readUInt32LE(p), n = this.index.readUInt32LE(p + 4) - start;
      if (n <= 0 || n > 2048) return null;
      const b = Buffer.alloc(n);
      if (fs.readSync(this.fd, b, 0, n, start) !== n) return null;
      const raw = zlib.inflateSync(b);
      return raw.length === TILE_BYTES ? raw : null;
    } catch (e) { return null; }
  }

  _scale(a, n) {
    const out = Buffer.alloc(n * n);
    for (let y = 0; y < n; y++) {
      const v = (y + 0.5) * TILE / n - 0.5, j = Math.max(0, Math.floor(v)), k = Math.min(TILE - 1, j + 1), dy = Math.max(0, v - j);
      for (let x = 0; x < n; x++) {
        const u = (x + 0.5) * TILE / n - 0.5, i = Math.max(0, Math.floor(u)), h = Math.min(TILE - 1, i + 1), dx = Math.max(0, u - i);
        out[y * n + x] = Math.round((a[j * TILE + i] * (1 - dx) + a[j * TILE + h] * dx) * (1 - dy) + (a[k * TILE + i] * (1 - dx) + a[k * TILE + h] * dx) * dy);
      }
    }
    return out;
  }

  /* the code point the tile at set/ch would need; true only if the pack has it */
  has(set, ch) {
    if (!this.ready || !this.slots[set] || !this.index) return false;
    const cp = asCode(ch);
    if (!(cp >= 0x2000 && cp <= 0xffff)) return false;
    try { return this.index.readUInt32LE(4 + cp * 4) !== this.index.readUInt32LE(8 + cp * 4); } catch (e) { return false; }
  }

  /* the glyph-code character for ch in set, pinning a slot and writing its
   * tile if it is new (or was not written yet).  '' if the pack lacks it. */
  glyph(set, ch) {
    if (!this.ready) return '';
    const list = this.slots[set]; if (!list) return '';
    const cp = asCode(ch);
    let slot = null;
    for (let i = 0; i < list.length; i++) if (list[i].cp === cp) { slot = list[i]; break; }
    if (!slot) {
      slot = list[0];
      slot.cp = cp; slot.sent = false;
    }
    if (!slot.sent) {
      let p = this.cache.get(cp);
      if (!p) {
        p = this._sample(cp);
        if (!p) { slot.cp = -1; return ''; }
        if (this.cache.size >= 96) this.cache.delete(this.cache.keys().next().value);
        this.cache.set(cp, p);
      }
      const r = { x: slot.x, y: slot.y, w: slot.w, h: slot.h };
      let wrote = false;
      if (this.cr && this.ref) {
        try { wrote = !!this.cr.pixels(this.ref, [r], this._scale(p, slot.w)); } catch (e) { wrote = false; }
      }
      /* A theme may call encode() before bind(); return the code then, and
       * retry the tile on the next call once the atlas ref exists. */
      if (this.cr && this.ref && !wrote) return '';
      slot.sent = wrote;
    }
    /* least-recently-used: move the used slot to the end */
    const at = list.indexOf(slot); if (at >= 0 && at !== list.length - 1) { list.splice(at, 1); list.push(slot); }
    return String.fromCodePoint(slot.code);
  }

  /* The baked-font fallback for characters han.pack does not carry (Latin,
   * digits, Cyrillic, ...), including Letters.put's one-step NFKD fallback. */
  _fallback(set, ch) {
    const s = this.origSets[set], f = s && this.origFonts[s.font];
    if (!s || !f) return '';
    const cp = ch.codePointAt(0), k = cp + s.shift;
    if (f.advance.has(k)) return String.fromCodePoint(k);
    let out = '';
    if (typeof ch.normalize === 'function') {
      const n = ch.normalize('NFKD');
      for (let i = 0; i < n.length; i++) {
        const kk = n.codePointAt(i) + s.shift;
        if (f.advance.has(kk)) { out += String.fromCodePoint(kk); if (n.codePointAt(i) > 0xffff) i++; }
      }
    }
    return out;
  }

  /* code entries for a string: Han slots (pinned when pin is true) and baked
   * Saira glyphs.  No truncation; width() uses the same walk without pinning. */
  _codes(set, text, pin) {
    const s = String(text == null ? '' : text), out = [];
    for (let i = 0; i < s.length; i++) {
      const cp = s.codePointAt(i), ch = String.fromCodePoint(cp);
      if (cp > 0xffff) i++;
      if (this.has(set, ch)) {
        if (pin) { const code = this.glyph(set, ch); if (code) out.push({ code: code.codePointAt(0), han: true }); }
        else out.push({ code: 0, han: true });
      } else {
        const fb = this._fallback(set, ch);
        for (let j = 0; j < fb.length; j++) {
          const c = fb.codePointAt(j);
          out.push({ code: c, han: false });
          if (c > 0xffff) j++;                  // a supplementary PUA code is two UTF-16 units
        }
      }
    }
    return out;
  }

  /* final glyph codes for L.line()/L.line composition; pins slots.  Use
   * alone for a label/unit, or concatenate with L.put()/another encode().
   * Unsupported characters are left out (as Letters.put does). */
  encode(set, text) {
    const entries = this._codes(set, text, true), out = [];
    for (let i = 0; i < entries.length; i++) out.push(String.fromCodePoint(entries[i].code));
    return out.join('');
  }

  /* width in atlas pixels.  Han slots advance by the set's tile size; Saira
   * glyphs use the original advances and kerning within a Latin run.  line()
   * measures per glyph (like CN-beta), so its fit can differ by a fraction of
   * a pixel from width() for real Latin kerning pairs. */
  width(set, text) {
    const s = this.origSets[set], f = s && this.origFonts[s.font];
    if (!f) return 0;
    const entries = this._codes(set, text, false);
    let w = 0, last = null;
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      if (e.han) { w += SIZES[set]; last = null; }
      else {
        if (last !== null) w += f.kerning.get(last + ',' + e.code) || 0;
        w += f.advance.get(e.code) || 0;
        last = e.code;
      }
    }
    return w;
  }

  /* Fitted / scrolling line, same contract as Letters.fit + CN-beta's line:
   * { s, w }.  Too wide text is followed by "..." unless scroll is on, when
   * the visible window travels at 45 px/s; now is a monotonic millisecond
   * clock (motion.mono()).  Without the pack (or for a set not carried) this
   * falls back to L.fit, so callers need no separate branch. */
  line(L, set, text, room, scroll, now) {
    if (!this.ready || !this.slots[set]) {
      const r = L.fit(set, text, room);
      return { s: r.s, w: r.w };
    }
    if (now === undefined || now === null) now = 0;
    const chars = Array.from(String(text)).slice(0, 180), key = chars.join('') + '|' + room + '|' + scroll;
    let m = this.motion[set];
    if (!m || m.key !== key) {
      const widths = chars.map((c) => this.has(set, c) ? SIZES[set] : L.width(set, L.put(set, c)));
      let width = 0; for (let i = 0; i < widths.length; i++) width += widths[i];
      m = this.motion[set] = { key: key, chars: chars, widths: widths, width: width, at: now };
    }
    const overflow = m.width > room, dots = overflow && !scroll ? L.put(set, '\u2026') : '';
    let start = 0, w = 0, out = '';
    if (scroll && overflow) {
      const dx = m.width - room, travel = dx / 0.045, end = travel + 950, phase = (now - m.at) % (2 * end);
      let distance = Math.min(dx, Math.max(0, (Math.min(phase, 2 * end - phase) - 950) * 0.045));
      while (start < m.widths.length - 1 && distance > 0.001) distance -= m.widths[start++];
    }
    const max = room - L.width(set, dots);
    for (let i = start; i < m.chars.length && out.length < 60; i++) {
      if (w + m.widths[i] > max && !(scroll && i === m.chars.length - 1 && w + m.widths[i] <= room + 4)) break;
      const c = m.chars[i];
      out += this.has(set, c) ? this.glyph(set, c) : L.put(set, c);
      w += m.widths[i];
    }
    return { s: out + dots, w: Math.min(m.width, room) };
  }
}

module.exports = { Han, SIZES, UPS };
