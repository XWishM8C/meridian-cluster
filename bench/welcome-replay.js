'use strict';
/* Drive the real app through its cold entrance, using only existing bench controls.
 * The parked state is in place before the new app reads its first signals. Restarting
 * the simulated app also makes a second replay independent of its quick-resume timer. */
async function replayWelcome(post, settings) {
  const parked = {
    kmh: 0, v: 0, rpm: 0, gear: 'P', condition: 5,
    mode: settings.modes === 'sport' ? 'SPORT_DYNAMIC' : 'COMFORT',
    phone: false, guided: false, map: false, turn: null, playing: false,
    song: { title: '', artist: '', len: 0, at: 0 } // empty metadata also works with already-running older bench servers
  };
  const send = async (path, body) => {
    const r = await post(path, body);
    if (!r.ok) throw new Error(path + ' (' + r.status + ')');
  };
  await send('/car', { still: parked });
  const start = { restart: true };
  if (settings.autostart === 'off') { start.noScreens = false; start.click = 'BTN_TOGGLE'; }
  await send('/app', start);
}
if (typeof module !== 'undefined' && module.exports) module.exports = replayWelcome;
else window.replayWelcome = replayWelcome;
