// Plays a short stretch (a filler the scan found) and stops at its end. (1.16: the 〰 FILLER marking tool and
// teaching Reel your ums by ear are gone: fillers are found from what was said, by the word-for-word speech model.)
let stopTimer = null;

export function playRange(app, t0, t1) {
  const p = app.player;
  clearInterval(stopTimer);
  if (p.playing) p.toggle();
  app.seek(Math.max(0, t0 - 0.05));
  p.toggle();
  stopTimer = setInterval(() => {
    if (!p.playing) { clearInterval(stopTimer); return; }
    if (p.time >= t1 + 0.05) { p.toggle(); clearInterval(stopTimer); app.seek(t0); }
  }, 20);
}
