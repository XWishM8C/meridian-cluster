'use strict';
/* media.js - the song or station, its cover, and calls.
 *
 * The head unit says what plays (HmiMediaState, two or three lines); the phone's own player (CarPlay) adds what the head
 * unit leaves out: the title, on some cars, and whether it is paused. Covers are files the head unit writes itself.
 * Titles, names and numbers are only drawn. They never go to the log. */
const fs = require('fs');
const path = require('path');
const { mono } = require('./motion');
const { Track } = require('./track');
const jpeg = require('./jpeg');

const HMI = 'de.bmw.infotainment.hmi.hmimediastate.HmiMediaState', PLAYER = 'de.bmw.infotainment.entertainment.mediaplayer.MediaPlayer';
const CALLS = 'de.bmw.infotainment.connectivity.telephony.ConnectivityAggregator', VOICE = 'de.bmw.infotainment.connectivity.telephony.VoiceCall';

const num = (v) => { const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v; return typeof n === 'number' && isFinite(n) ? n : null; };
const get = (o, k) => (o !== null && typeof o === 'object' ? o[k] : undefined);
const clean = (s) => (s === undefined || s === null || typeof s === 'object' ? '' : String(s).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\ufeff]/g, '').replace(/[\s\u00a0\u2000-\u200a\u202f\u3000]+/g, ' ')
  .replace(/\s*[•·|]\s*(Hi-?Res )?(Lossless|Dolby Atmos|Dolby Audio)\s*$/i, '').trim());
const same = (a, b) => a !== '' && a.toLowerCase() === b.toLowerCase();
/* CarPlay media services use "Unknown"/"Unknown Artist"/localized equivalents after an audio source is forced
 * off. Those are not a playable item: treat them as no audio stream instead of drawing an unknown track. */
const PLACEHOLDER = /^(?:(?:unknown|no|not|untitled|none|null|n\/?a|-+|—+)(?:\s+(?:title|track|song|artist|album|name))?|未知(?:曲目|歌曲|艺术家|藝術家|标题|標題|艺人|藝人|曲名|アーティスト)?|未知名|未命名|无标题|无题|無題|不明|タイトル不明|アーティスト不明|曲名不明|未知の曲)$/i;
const isPlaceholder = (s) => {
  const x = clean(s).replace(/^[\s"'“”‘’()[\]{}<>]+|[\s"'“”‘’()[\]{}<>]+$/g, '').trim();
  return !!x && PLACEHOLDER.test(x);
};
const clearPlaceholder = (s) => (isPlaceholder(s) ? '' : s);
/* a line that is only a frequency: "91.7 FM", "FM 91.7", "90.8 MHz", "1010 AM" */
const FREQUENCY = /^\W*((FM|AM)\s*)?\d{2,4}([.,]\d{1,2})?\s*(MHz|kHz|FM|AM)?(\s*HD\s?\d?)?\W*$/i;
const TUNED = /^\W*((FM|AM)\s*\d{2,4}([.,]\d{1,2})?|\d{2,4}([.,]\d{1,2})?\s*(MHz|kHz|FM|AM))(\s*HD\s?\d?)?\W*$/i;      // with its band: "1979" alone is a song

/* covers: a file written this long before a song's name can still be that song's; the phone's and a stick's files have the media engine in
 * their names; how long a new title waits for its cover, a station's not as long */
const EARLY = 700, ENGINE = /MediaEngine/i, patience = (s) => (s.radio ? 700 : 1600);

/* what plays: { title, artist, album, radio, key, phone } or null. phone: the phone's player is the source */
function songOf(menu, player, phone, phoneConnected) {
  const M = ['firstLineText', 'secondLineText', 'thirdLineText'].map((k) => clean(get(menu, k)));
  const type = (k) => { const t = get(player, k), n = num(t); return n !== null ? ['', 'ARTIST', 'ALBUM', 'TITLE'][n] || '' : String(t || '').toUpperCase(); };
  const L = [{ s: clean(get(player, 'firstLineText')), t: type('firstLineType') }, { s: clean(get(player, 'secondLineText')), t: type('secondLineType') }];
  const ui = String(get(player, 'uiType') || '').toUpperCase(), P = phone || {};
  if (/THREE_ROWS/.test(ui) || TUNED.test(M[0])) {
    const all = [M[1], M[2], L[0].s, L[1].s, clean(get(player, 'threeRowText')), M[0]].filter((s) => s);
    const station = all.filter((s) => !FREQUENCY.test(s))[0] || all[0] || '';
    if (!station || isPlaceholder(station)) return null;
    const second = all.filter((s) => !same(s, station) && !FREQUENCY.test(s))[0] || all.filter((s) => !same(s, station))[0] || '';
    return { title: station, artist: clearPlaceholder(second), album: '', radio: true, key: 'radio|' + (TUNED.test(M[0]) ? M[0] : station), phone: false };
  }
  const line = (t) => { const x = L.filter((l) => l.t === t && l.s)[0]; return x ? x.s : ''; };
  let title = line('TITLE'), artist = line('ARTIST'); const album = line('ALBUM');
  if (!title && !artist && !album && ui !== 'UNDEFINED') { title = L[0].s; artist = L[1].s; }
  if (!title && !artist) {                                   // the head unit names nothing: the phone's player may
    const pt = clearPlaceholder(clean(P.title)), pa = clearPlaceholder(clean(P.artist));
    if (phoneConnected === false || !pt || (ui === 'UNDEFINED' && P.playing !== true)) return null;
    return { title: pt, artist: pa, album: clearPlaceholder(clean(P.album)), radio: false, key: pt + '|' + pa, phone: true };
  }
  if (!title) {
    if (P.title && (!P.artist || same(P.artist, artist) || same(P.album || '', album))) title = P.title;
    else if (artist && M[0].indexOf(artist + ' - ') === 0) title = M[0].slice(artist.length + 3);
    else if (artist && same(M[1], artist) && M[0] && !same(M[0], artist)) title = M[0];
    else { title = artist; artist = ''; }                    // the artist alone, rather than an album passed off as a title
  }
  const ours = same(P.title || '', title);
  if (!artist && ours) artist = P.artist || '';
  // An "Unknown" shell with no usable artist is not a playable item; a real artist keeps the title (or the
  // artist becomes the title when only a placeholder title arrived).
  if (isPlaceholder(title)) {
    if (!artist || isPlaceholder(artist)) return null;
    title = artist; artist = '';
  }
  artist = clearPlaceholder(artist);
  const cleanAlbum = clearPlaceholder(album || (ours ? P.album || '' : ''));
  return { title, artist, album: cleanAlbum, radio: false, key: title + '|' + artist, phone: ours };
}

/* elapsed and total seconds, or null */
function progressOf(v) {
  if (get(v, 'hasProgress') === false) return null;
  let a = num(get(v, 'elapsed')), b = num(get(v, 'total'));
  if (a === null || b === null || b <= 0 || a < 0) return null;
  if (b > 21600) { a /= 1000; b /= 1000; }
  return b > 21600 ? null : { at: Math.min(a, b), len: b, id: num(get(v, 'trackId')) };
}

/* 'ringing', 'dialing', 'active', 'held' or null, from a name or a number */
function callOf(v) {
  for (let i = 0; i < 4 && v !== null && typeof v === 'object'; i++) { const k = ['aggregatedCallState', 'callState', 'state', 'status', 'value'].filter((x) => v[x] !== undefined)[0]; v = k ? v[k] : null; }
  const n = num(v); if (n !== null) return [null, 'ringing', 'active', 'dialing', 'held'][n] || null;
  const s = String(v || '').toUpperCase();
  if (!s || /DISCONNECT|NO_?CALL|IDLE|NONE|INACTIVE|ENDED|TERMINAT|RELEASED/.test(s)) return null;
  return /HELD|HOLD/.test(s) ? 'held' : /INCOMING|RING|ALERT|WAITING/.test(s) ? 'ringing' : /DIAL|OUTGOING|CALLING|CONNECTING|ESTABLISH/.test(s) ? 'dialing' : /ACTIVE|CONNECTED|TALK|ONGOING|IN_?CALL/.test(s) ? 'active' : null;
}

class Media {
  /* o: { signals, log, dir, onCover(picture, song) }: picture is what jpeg.decode gives, or null for a song without one */
  constructor(o) {
    this.o = o; this.log = o.log; this.subs = []; this.stopped = false;
    this.menu = this.player = null; this.phone = { title: '', artist: '', album: '', line: '', playing: null, time: null, timeAt: 0 };
    this.track = new Track();                                 // identity survives lyric and late metadata updates
    this.progress = null; this.progressAt = -1e9; this.movedAt = -1e9;
    this.want = null; this.wantAt = 0; this.wantWall = 0; this.file = null; this.looking = false; this.lookedAt = -1e9; this.found = undefined; this.busy = false;
    this.past = null; this.shownCover = null;                 // the song before: { wall, radio, cover }; the picture that is up
    this.song = null; this.count = 0;                         // count goes up with every new song, except for the one that was already playing
    this.callState = null; this.callAt = 0; this.since = 0; this.voices = {};
  }

  start() {
    const watch = (iface, inst, handlers, clear) => {
      const sub = { iface, inst, res: null, was: false, clear }; this.subs.push(sub);
      Promise.resolve().then(() => this.o.signals.watch(iface, inst, handlers, this.log)).then((res) => { if (this.stopped) { if (res.shutdown) res.shutdown(); } else { sub.res = res; if (res.error) this.log.info('media: no ' + iface.split('.').pop() + ' ' + inst + ' (' + String(res.error).slice(0, 120) + ')'); } }).catch((e) => this.log.warn('media: ' + e));
    };
    const P = this.phone, now = mono;
    watch(HMI, 'HMI_CID', {
      mainMenuMetadata: (v) => { this.menu = v; },
      playerMetadata: (v) => { this.player = v; this.once('player', 'uiType ' + get(v, 'uiType') + ', lines ' + get(v, 'firstLineType') + ', ' + get(v, 'secondLineType')); },
      trackProgress: (v) => { const p = progressOf(v), was = this.progress; if (p && (!was || p.at !== was.at)) this.movedAt = now(); this.progress = p; this.progressAt = now(); }
    }, () => { this.menu = this.player = this.progress = null; });
    watch(PLAYER, 'CarPlayMedia', {
      currentItemMetadata: (v) => {
        const m = Object.create(null), names = { 3: 'TITLE', 5: 'ARTIST', 7: 'ALBUM', 9: 'ALBUM_ARTIST', 32: 'PERFORMER' };
        const list = Array.isArray(v) ? v : Object.keys(v || {}).map((k) => v[k]).filter(Array.isArray)[0] || [];
        list.forEach((e) => {
          const val = get(e, 'value'), raw = get(e, 'key'), k = get(raw, 'name') || get(raw, 'value') || raw;
          const name = names[k] || String(k).toUpperCase();
          const value = typeof val === 'string' ? val : get(val, 'stringValue') || get(get(val, 'value'), 'stringValue');
          // Titles and artists are cleaned (as the HMI fields already are). A lyric payload with line breaks is a
          // multi-line blob, not a live line, so keep it out instead of joining it into one long line.
          if (typeof value === 'string' && !(/LYRIC/i.test(name) && /[\r\n]/.test(value))) m[name] = clean(value);
        });
        P.title = m.TITLE || ''; P.artist = m.ARTIST || m.ALBUM_ARTIST || m.PERFORMER || ''; P.album = m.ALBUM || '';
        P.line = m.CURRENT_LYRIC || m.LYRIC_LINE || m.LYRICS || m.LYRIC || '';
        this.once('phone', 'keys ' + Object.keys(m).join(', '));
      },
      playerState: (v) => {
        const s = typeof v === 'object' ? get(v, 'playerState') : v, n = num(s);
        P.playing = n !== null ? n === 1 : /PAUSE|STOP|IDLE/i.test(String(s)) ? false : /PLAY/i.test(String(s)) ? true : null;
      },
      currentItemTime: (v) => { const a = num(get(v, 'elapsed')), b = num(get(v, 'total')); P.time = a !== null && b > 0 && a >= 0 && b < 21600000 ? { at: Math.min(a, b) / 1000, len: b / 1000 } : null; P.timeAt = now(); }
    }, () => { P.title = P.artist = P.album = P.line = ''; P.playing = P.time = null; });
    watch(CALLS, '1', { aggregatedCallState: (v) => {
      const s = callOf(v), was = this.callState; this.once('call ' + s, 'state ' + (v !== null && typeof v === 'object' ? 'with ' + Object.keys(v).join(', ') : String(v).slice(0, 40)) + ' read as ' + s);
      if (s === was) return;
      if (s === 'active' && was !== 'held') this.since = now();
      this.callState = s; this.callAt = now();
    } }, () => { this.callState = null; });
    ['Call1', 'Call2', 'Call3'].forEach((id) => {
      const V = this.voices[id] = { name: '', number: '' };
      watch(VOICE, id, { name: (v) => { V.name = clean(typeof v === 'object' ? get(v, 'name') : v); }, number: (v) => { V.number = clean(typeof v === 'object' ? get(v, 'number') : v); } }, () => { V.name = V.number = ''; });
    });
  }
  stop() { this.stopped = true; this.subs.forEach((s) => { try { if (s.res && s.res.shutdown) s.res.shutdown(); } catch (e) { /* gone */ } }); this.subs = []; }
  once(k, s) { this.told = this.told || {}; if (this.told[k]) return; this.told[k] = true; this.log.info('media: ' + s); }

  /* about ten times a second. Only an explicit disconnect invalidates phone-only metadata:
   * the head unit can still be playing local music, and some cars don't report a phone connection. */
  tick(phoneConnected) {
    const now = mono();
    this.subs.forEach((s) => { if (!s.res) return; const on = !!s.res.available; if (on !== s.was) { s.was = on; if (!on) s.clear(); } });
    const base = songOf(this.menu, this.player, this.phone, phoneConnected);
    // Third-row text is sometimes supplied only by the top-level HMI menu.
    const row = clean(get(this.menu, 'thirdLineText'));
    const meta = row && !get(this.player, 'threeRowText') && !get(this.player, 'thirdLineText') ? Object.assign({}, this.player, { thirdLineText: row }) : this.player;
    const prev = this.track.kind;
    const s = this.track.read(base, meta, this.phone, this.progress && now - this.progressAt < 3500 ? this.progress : null, now);
    if (prev !== this.track.kind && this.track.kind) this.once('line-' + this.track.kind, 'dynamic text via ' + this.track.kind);
    if ((s && s.key) !== (this.want && this.want.key)) {
      if (this.want && now - this.wantAt > 300) this.past = { wall: this.wantWall, radio: this.want.radio, cover: this.found !== undefined };      // shorter: a name still being put together
      this.want = s; this.wantAt = now; this.wantWall = Date.now(); this.found = undefined; this.early = false; this.lookedAt = -1e9;
    } else if (s) this.want = s;
    const age = now - this.wantAt, shown = this.song && this.want && this.song.key === this.want.key;
    if (!this.want) { if (this.song && age > 700) this.song = null; return; }                    // a gap between two songs is not the end of the music
    // title, artist and cover change together: a new song waits a moment for them, but not for long.
    // A cover closer to this song than to the last one is held back by take() until age >= patience - 300;
    // look again in that window, or the 250 ms throttle can skip it and tick() emits the title without the cover.
    const waiting = this.found === undefined && age > patience(this.want) - 300 && age < patience(this.want);
    // A coverless song keeps looking at a quiet pace: a connection that comes back after a long interruption
    // can still restore the cover instead of leaving the drawn placeholder up forever.
    const retrying = this.found === undefined && shown && age >= 15000;
    const scan = this.found === undefined ? (age < 15000 || retrying) : this.early && age < 5000;
    if (scan && age > 250 && (waiting || now - this.lookedAt > (retrying ? 4000 : age < 3000 ? 250 : 1000))) this.look();
    // If the waiting look is still running at the deadline, wait for its answer instead of emitting the title bare.
    const ready = this.found !== undefined || (age > patience(this.want) && !this.looking);
    if (!shown && age > 300 && ready && !this.busy) {
      const first = this.song === null && this.count === 0 && !this.begun; this.begun = true;
      this.song = { key: this.want.key, title: this.want.title, artist: this.want.artist, lyric: this.want.lyric || '', radio: this.want.radio };
      if (!first) this.count++;
      this.shownCover = this.found || null; this.o.onCover(this.shownCover, this.song);
    } else if (shown) {
      this.song.title = this.want.title; this.song.artist = this.want.artist; this.song.lyric = this.want.lyric || '';                    // a station's second line lives
      if (this.found && this.found !== this.shownCover) { this.shownCover = this.found; this.o.onCover(this.found, this.song); }
    }
  }

  /* the newest cover, for take() to judge. All files are looked at: the folder comes in no order, and the newest can be the last of
   * hundreds */
  look() {
    if (this.looking || !this.o.dir) return;
    this.looking = true; this.lookedAt = mono(); const want = this.want, dir = this.o.dir;
    const done = (f) => { this.looking = false; if (!f || this.stopped || this.want === null || this.want.key !== want.key) return; this.take(f, want); };
    fs.readdir(dir, (e, names) => {
      names = (e ? [] : names).filter((n) => /\.(jpe?g|png)$/i.test(n)); let left = names.length, best = null;
      if (!left) return done(null);
      names.forEach((n) => fs.stat(path.join(dir, n), (e2, st) => {
        if (!e2 && st.size > 100 && st.size < 4e6) { const t = st.mtime.getTime(); if (!best || t > best.t) best = { path: path.join(dir, n), name: n, t, id: n + '|' + t + '|' + st.size }; }
        if (--left === 0) done(best);
      }));
    });
  }
  /* The file does not say whose cover it is, only when it was written. After the song's name: this song's. Before it: the last song's
   * late one or this song's early one, whichever name is nearer. In doubt the title waits as long as it can for a surer one, and one
   * written after the name still takes its place. An album keeps its cover from song to song. */
  take(f, want) {
    const F = this.file, P = this.past, old = !!F && F.id === f.id, ahead = this.wantWall - f.t, age = mono() - this.wantAt;
    const sameSong = old && !!want.title && F.title === want.title && F.artist === want.artist;
    if (this.found !== undefined && (old || ahead > 0)) return;
    if (want.radio && ENGINE.test(f.name) || old && !F.picture) return;                          // the phone's; one that could not be read
    if (ahead <= 0 && this.song && this.song.key === want.key && Date.now() - f.t < EARLY) { this.lookedAt -= Date.now() - f.t; return; }      // the title is up without it: it can be the next song's, so a moment later
    if (ahead > 0 && !(old && (F.key === want.key || sameSong || want.album && F.album === want.album))) {
      const during = !!P && f.t >= P.wall, near = during && f.t - P.wall >= ahead, open = during && !P.cover && !(P.radio && ENGINE.test(f.name));
      if (old ? !near || ahead > EARLY : want.radio ? ahead > 5000 || !!P && !near : open && !near) return;
      if ((old || open) && age < patience(want) - 300) return;
    }
    this.early = ahead > 0;
    if (old) { F.key = want.key; F.title = want.title; F.artist = want.artist; this.found = F.picture; return; }
    this.busy = true;
    fs.readFile(f.path, (e, buf) => {
      const t0 = mono();
      try {
        if (e) throw e;
        const again = F && F.picture && F.bytes.equals(buf), p = again ? F.picture : jpeg.decode(buf);      // written once more: the same picture
        this.file = { id: f.id, key: want.key, album: want.album, title: want.title, artist: want.artist, picture: p, bytes: buf };
        if (this.want && this.want.key === want.key) this.found = p;
        this.once('cover', 'cover ' + p.width + ' x ' + p.height + ', decoded in ' + Math.round(mono() - t0) + ' ms');
      } catch (err) { this.file = { id: f.id, key: want.key, album: want.album, title: want.title, artist: want.artist, picture: null }; this.once('bad cover', 'a cover could not be read: ' + (err && err.message || err)); }
      this.busy = false;
    });
  }

  /* a theme that was just started asks for the cover it missed */
  again() { if (this.song) this.o.onCover(this.found || null, this.song); }

  /* seconds into the song: counted on between two reports */
  time() {
    const now = mono(), P = this.phone, own = this.progress && (now - this.progressAt < 3000 || !(this.want && this.want.phone && P.time));
    const p = own ? this.progress : this.want && this.want.phone ? P.time : null, t = own ? this.progressAt : P.timeAt;
    if (!p) return null;
    const id = num(get(this.player, 'trackId')); if (own && p.id !== null && id !== null && p.id !== id) return { at: 0, len: p.len };      // still the last song's
    return { at: Math.min(p.len, p.at + (this.playing() ? Math.min(5000, now - t) / 1000 : 0)), len: p.len };
  }
  playing() {
    if (this.want && this.want.phone && this.phone.playing !== null) return this.phone.playing;
    return !this.progress || mono() - this.movedAt < 2600;    // a source that never says "paused": its time stands still
  }

  call() {
    if (!this.callState) return null;
    const age = mono() - this.callAt; if (/ing$/.test(this.callState) && age > 120000) return null;      // the end of it got lost
    const v = Object.keys(this.voices).map((k) => this.voices[k]), who = v.map((x) => x.name).filter((s) => s)[0] || v.map((x) => x.number).filter((s) => s)[0] || '';
    return { state: this.callState, name: who, s: this.callState === 'active' ? (mono() - this.since) / 1000 : 0 };
  }
}

module.exports = { Media, songOf, progressOf, callOf, clean };
