// (1.20) Following whoever is speaking, for Make Vertical. From the faces found through a clip (each with how open its
// mouth is) and how much the picture changes from one moment to the next:
//   · shots: where the picture jumps (a cut), so the frame never pans across one (each shot is framed on its own)
//   · tracks: the same face from moment to moment (nearest box, within a shot)
//   · the speaker: the face whose mouth moves most, held until someone else clearly talks more for a while (so a
//     nod or a laugh doesn't send the frame across)
// Pure, so it can be tested. samples: [{ t, d, f: [[x, y, w, h, mouth]…] }] (t seconds into the clip, boxes as
// fractions of the picture from its top left).

/** Where the shot changes: a big jump in the picture, at least `gap` seconds after the last one. */
export function shotCuts(samples, { jump = 0.16, gap = 0.6 } = {}) {
  const cuts = [];
  for (let i = 1; i < samples.length; i++) {
    const s = samples[i], d = s.d || 0;
    // a jump well above the moments either side (a fast pan is high for a while; a cut is high for one moment)
    const around = Math.max(samples[i - 1].d || 0, samples[i + 1]?.d || 0);
    if (d >= jump && d > around * 1.8 && (!cuts.length || s.t - cuts[cuts.length - 1] >= gap)) cuts.push(s.t);
  }
  return cuts;
}

/** The same face through a shot: each face joins the track whose last box is nearest (and close enough). */
export function faceTracks(samples, cuts = []) {
  const tracks = [];
  let open = [], ci = 0;
  for (const s of samples) {
    while (ci < cuts.length && cuts[ci] <= s.t + 1e-6) { open = []; ci++; } // a new shot: new tracks
    const used = new Set();
    for (const [x, y, w, h, mouth] of s.f || []) {
      if (w < 0.02 || h < 0.02) continue; // too small to frame on
      const cx = x + w / 2, cy = y + h / 2;
      let best = null, bd = Infinity;
      for (const tr of open) {
        if (used.has(tr)) continue;
        const l = tr.pts[tr.pts.length - 1];
        const dist = Math.hypot(cx - l.x, cy - l.y);
        if (dist < Math.max(w, l.w) * 0.9 && s.t - l.t < 1.5 && dist < bd) { best = tr; bd = dist; }
      }
      if (!best) { best = { id: tracks.length, pts: [] }; tracks.push(best); open.push(best); }
      used.add(best);
      best.pts.push({ t: s.t, x: cx, y: cy, w, h, mouth: mouth || 0 });
    }
  }
  return tracks;
}

/** How much a track is talking around time t: how much its mouth opens and closes (relative to the face's size). */
function talkAt(tr, t, half = 0.6) {
  let s = 0, n = 0, prev = null;
  for (const p of tr.pts) {
    if (p.t < t - half) { prev = p; continue; }
    if (p.t > t + half) break;
    if (prev && p.t - prev.t < 0.6) { s += Math.abs(p.mouth - prev.mouth) / Math.max(0.05, p.h); n++; }
    prev = p;
  }
  return n ? s / n : 0;
}

/**
 * Where to look, moment by moment: { focus: [{ t, x, y, w }], cuts, faces } (faces: how many moments had one; with
 * none, the caller falls back to following movement). The speaker changes only when another face has talked clearly
 * more for `hold` seconds.
 */
export function speakerFocus(samples, { hold = 0.7, more = 1.5 } = {}) {
  const cuts = shotCuts(samples);
  const tracks = faceTracks(samples, cuts);
  const focus = [];
  let cur = null, rival = null, since = 0, faces = 0;
  for (const s of samples) {
    const here = tracks.filter(tr => tr.pts.some(p => p.t === s.t));
    if (!here.length) continue;
    faces++;
    if (cur && !here.includes(cur)) cur = null; // they left (or the shot changed)
    const talk = new Map(here.map(tr => [tr, talkAt(tr, s.t)]));
    if (!cur) {
      // the one talking most, else the biggest face (nearest the camera)
      cur = [...here].sort((a, b) => (talk.get(b) - talk.get(a)) || (b.pts.find(p => p.t === s.t).w - a.pts.find(p => p.t === s.t).w))[0];
      rival = null;
    } else {
      const top = [...here].sort((a, b) => talk.get(b) - talk.get(a))[0];
      if (top !== cur && talk.get(top) > Math.max(0.02, talk.get(cur) * more)) {
        if (rival !== top) { rival = top; since = s.t; }
        else if (s.t - since >= hold) { cur = top; rival = null; }
      } else rival = null;
    }
    const p = cur.pts.find(q => q.t === s.t);
    // a little above the face's middle: room for the chin, eyes nearer the top third
    focus.push({ t: s.t, x: p.x, y: p.y + p.h * 0.15, w: 1 });
  }
  return { focus, cuts, faces, samples: samples.length };
}
