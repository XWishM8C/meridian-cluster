'use strict';
/* track.js - keep a track's identity separate from its changing display lines.
 *
 * Ported from the CN-beta track_tc.js implementation: the player may send a new track id, title, artist and
 * time a few ticks apart, and a lyric line changes many times inside one track. A lyric or a late title/artist
 * metadata update must never look like a new song (which would reopen the music card and reset its cover).
 * No network or lyric lookup: only what the player sends. */
function idOf(x) { x = Number(x); return x > 0 && x < 4294967295 && isFinite(x) ? x : null; }
function single(x) {
  if (typeof x !== 'string' || x.length > 220 || /[\r\n\u2028\u2029]/.test(x)) return '';
  var s = x.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b-\u200f\u2028-\u202e\ufeff]/g, '')
    .replace(/[\s\u00a0\u2000-\u200a\u202f\u3000]+/g, ' ').trim();
  return s.replace(/^\[\d{1,2}:\d{2}([.:]\d+)?\]\s*/, '').trim();
}
class Track {
  constructor() { this.seq = 0; this.last = null; this.kind = ''; this.lines = 0; }
  read(s, player, phone, progress, now) {
    if (!s) {
      if (this.last && now - this.last.seen > 3500) { this.last = null; this.kind = ''; }
      return null;
    }
    if (s.radio) { this.last = null; this.kind = ''; return s; }
    var H = player || {}, P = phone || {}, p = progress || (s.phone ? P.time : null);
    var id = idOf(H.trackId) || idOf(p && p.id), at = p && p.at, len = p && p.len;
    var t = this.last;
    var newId = t && id && t.id && id !== t.id;
    var reset = t && at != null && t.at != null && at < 3 && t.at > at + 4;
    var duration = t && len && t.len && Math.abs(t.len - len) > 1.5;
    var updated = t && (s.title !== t.rawTitle || s.artist !== t.rawArtist);
    var changedBoth = t && s.title !== t.rawTitle && s.artist && t.rawArtist && s.artist !== t.rawArtist;
    var album = t && s.album && t.album && t.album !== s.album;
    var continuous = t && p && t.at != null && at >= t.at && at - t.at < 3 && at >= 3 && !duration;
    // Some players put the current lyric in the title field and the composer in the artist field. With the same
    // track id (or a continuous clock) that is dynamic text, not a new song: keep the real title, artist and cover.
    var sameId = !!(t && id && t.id && id === t.id);
    var lyricish = !!(t && updated && changedBoth && !newId && !duration && (sameId || continuous));
    // Media services may send the new id, title and time a few ticks apart.
    if (reset || duration) {
      this.bound = now;
      if (t && now - t.lineAt < 1300 && t.kind === 'title' && t.rawTitle === s.title && now - t.start > 1400) {
        t = null;
      }
    }
    var boundary = now - this.bound < 1300;
    var idChanged = !!newId;
    var changed = !t || idChanged || (updated && !lyricish && (boundary || changedBoth || (album && !continuous) ||
      (!id && !p && !s.phone && s.title !== t.rawTitle)));
    if (changed && (!t || now - t.start > 1400 || idChanged)) {
      t = this.last = { key: 'tc|' + (++this.seq), id: id, title: s.title, artist: s.artist, album: s.album,
        rawTitle: s.title, rawArtist: s.artist, start: now, lyric: '', kind: '', phone: s.phone };
      this.bound = -1e9;
    } else if (now - t.start < 1400 && (updated || newId) && !continuous && !lyricish) {
      t.title = s.title; t.artist = s.artist; t.lyric = ''; t.kind = '';
    }
    if (id) t.id = id;
    if (p) { t.at = at; t.len = len; }
    if (s.album) t.album = s.album;
    if (s.title && !t.title) t.title = s.title;
    t.seen = now; t.phone = t.phone || s.phone;
    var explicit = single(H.currentLyric || H.lyricLine || H.lyrics || H.lyric || (t.phone && P.line));
    var third = single(H.threeRowText || H.thirdLineText);
    var line = explicit, kind = explicit ? 'field' : '';
    if (!line && third && third !== s.title && third !== s.artist && third !== s.album) {
      if (t.third && t.third !== third) t.movingThird = true;
      if (t.movingThird) { line = third; kind = 'row3'; }
    }
    t.third = third;
    if (!line && updated && !changed && (lyricish || now - t.start >= 1400)) {
      if (s.title !== t.rawTitle && s.title !== t.title) { line = single(s.title); kind = 'title'; }
      else if (s.artist && s.artist !== t.rawArtist && s.artist !== t.artist) {
        if (!t.artist) t.artist = s.artist;
        else { line = single(s.artist); kind = 'artist'; }
      }
    }
    if (!line && t.phone && P.title && P.title !== s.title && P.title !== t.title && t.prevPhone && t.prevPhone !== P.title && !changed) {
      line = single(P.title); kind = 'phone';
    }
    t.prevPhone = P.title;
    if (line && line !== t.lyric) { this.lines++; t.lyric = line; t.kind = kind; t.lineAt = now; }
    if ((now - t.lineAt > 18000) || (t.kind === 'field' && !explicit) ||
      (t.kind === 'title' && s.title === t.title) || (t.kind === 'artist' && s.artist === t.artist) ||
      (t.kind === 'row3' && !third)) { t.lyric = ''; t.kind = ''; }
    this.kind = t.kind; t.rawTitle = s.title; t.rawArtist = s.artist;
    return Object.assign({}, s, { key: t.key, title: t.title, artist: t.artist, phone: t.phone, lyric: t.lyric });
  }
}
module.exports = { Track };
