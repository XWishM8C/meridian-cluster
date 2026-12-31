#!/usr/bin/env node
'use strict';
/* test-track.js - a track keeps its identity through lyrics, late title/artist metadata and transient gaps;
 * an "Unknown" CarPlay shell is not a song. No car, no GPU and no network. */
const assert = require('assert');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const { Track } = require(path.join(ROOT, 'apps', 'meridian_cluster', 'track.js'));
const { songOf } = require(path.join(ROOT, 'apps', 'meridian_cluster', 'media.js'));
let checks = 0;
const ok = (v, what) => { assert(v, what); checks++; };
const base = (more) => Object.assign({ key: 'Paper Lanterns|Mira Holt', title: 'Paper Lanterns', artist: 'Mira Holt', album: 'An album', radio: false, phone: false }, more || {});
const play = (more) => Object.assign({ trackId: 7 }, more || {});
const prog = (more) => Object.assign({ at: 10, len: 200, id: 7 }, more || {});

let t = new Track();
let s = t.read(base(), play({ currentLyric: '[00:01.00] First line' }), {}, prog(), 1000);
const k1 = s.key;
ok(s.lyric === 'First line', 'a leading [mm:ss] stamp is stripped');
s = t.read(base(), play({ currentLyric: 'Second line' }), {}, prog({ at: 11 }), 2000);
ok(s.key === k1 && s.lyric === 'Second line', 'a lyric update keeps the track and its key');
s = t.read(base({ title: 'Paper Lanterns (Live)' }), play({ currentLyric: 'Third line' }), {}, prog({ at: 12 }), 3000);
ok(s.key === k1 && s.lyric === 'Third line', 'late title metadata keeps the track when the id is continuous');
s = t.read(base({ title: 'We drove through the night', artist: 'Mira Holt / J. Composer' }), play(), {}, prog({ at: 13 }), 3500);
ok(s.key === k1 && s.title === 'Paper Lanterns' && s.artist === 'Mira Holt' && s.lyric === 'We drove through the night', 'a lyric title plus composer payload on the same track is dynamic text, not a new song');
s = t.read(base({ title: 'Another Song', artist: 'Another Artist' }), play({ trackId: 8 }), {}, prog({ id: 8, at: 1 }), 4000);
ok(s.key !== k1 && s.lyric === '', 'a new track id starts a new track');
const k2 = s.key;
s = t.read(base({ title: 'Another Song', artist: 'Another Artist' }), play({ trackId: 8, currentLyric: '' }), {}, prog({ id: 8, at: 2 }), 5000);
ok(s.key === k2 && s.lyric === '', 'an explicit field that disappears clears immediately, not after 18 s');
s = t.read(base({ title: 'Another Song', artist: 'Another Artist' }), play({ trackId: 8, currentLyric: 'One\nTwo' }), {}, prog({ id: 8, at: 3 }), 6000);
ok(s.key === k2 && s.lyric === '', 'multi-line lyric blobs are rejected rather than concatenated');
s = t.read(base({ title: 'Another Song', artist: 'Another Artist' }), play({ trackId: 8, currentLyric: 'x'.repeat(221) }), {}, prog({ id: 8, at: 4 }), 7000);
ok(s.key === k2 && s.lyric === '', 'an absurdly long lyric line is rejected');
s = t.read(base({ title: 'Another Song', artist: 'Another Artist' }), play({ trackId: 8, currentLyric: 'Short' }), {}, prog({ id: 8, at: 5 }), 8000);
ok(s.key === k2 && s.lyric === 'Short', 'a normal lyric line is accepted');
s = t.read(null, null, null, null, 9000);
ok(s === null && t.last && t.last.key === k2, 'a transient missing item is remembered for its short gap');
s = t.read(base({ title: 'Another Song', artist: 'Another Artist' }), play({ trackId: 8, currentLyric: 'Short' }), {}, prog({ id: 8, at: 6 }), 10000);
ok(s.key === k2 && s.lyric === 'Short', 'the same track resumes without changing its key');

/* Even before the late-text grace period, a same-id title+composer payload must not replace the title. */
let e = new Track();
let se = e.read(base(), play(), {}, null, 100);
const ke = se.key;
se = e.read(base({ title: 'Lyric opening', artist: 'Composer Name' }), play(), {}, null, 600);
ok(se.key === ke && se.title === 'Paper Lanterns' && se.artist === 'Mira Holt' && se.lyric === 'Lyric opening', 'an early same-id lyric title + composer payload keeps the song title and artist');

/* phone-only metadata uses the CarPlay numeric field ids; the phone's live line is used when the HMI has no track. */
const song = songOf({ firstLineText: '', secondLineText: '', thirdLineText: '' }, { uiType: 'UNDEFINED', trackId: 0 }, { title: 'Phone Song', artist: 'Phone Artist', album: 'Phone Album', playing: true }, true);
ok(song && song.phone === true && song.title === 'Phone Song' && song.artist === 'Phone Artist', 'phone metadata can name the song');
ok(!songOf({ firstLineText: '', secondLineText: '', thirdLineText: '' }, { uiType: 'UNDEFINED', trackId: 0 }, { title: 'Unknown', artist: 'Unknown Artist', album: '', playing: false }, true), 'Unknown/Unknown Artist is no audio stream');
ok(!songOf({ firstLineText: 'Unknown', secondLineText: '', thirdLineText: '' }, { uiType: 'TWO_LINES', trackId: 7 }, { title: 'Unknown', artist: '', playing: false }, true), 'Unknown from the HMI is not a playable song');
ok(!songOf({ firstLineText: 'Unknown', secondLineText: 'Unknown Artist', thirdLineText: '' }, { uiType: 'THREE_ROWS_TEXT', trackId: 7 }, {}, true), 'an Unknown three-row shell is not a radio station');
ok(songOf({ firstLineText: 'Harbor Radio', secondLineText: '98.1 FM', thirdLineText: '' }, { uiType: 'THREE_ROWS_TEXT', trackId: 9 }, {}, true).radio === true, 'a real radio station is still a station');

console.log('track: ' + checks + ' checks passed (identity, lyric timing, phone fallback, unknown shells)');
