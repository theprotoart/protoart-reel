// (1.16) Nested clips: several clips folded into one that moves, trims, splits and deletes as a single clip on the
// timeline. A nest clip carries its own little timeline ({ tracks, clips, length }, times from its own 0); `in` is
// where in that timeline it starts playing, as a video clip's In is in its file. Everything that plays or exports
// sees the doc through playable(), which lays each nest's clips out on the main timeline (cut to the nest clip's
// window, on tracks of their own where the nest's track is); the editing tools see the nest clip itself.
// Break apart puts the clips back as ordinary clips, as they play.
import { uid, clipEnd, removeRange } from '../model.js';

const isNest = c => c?.type === 'nest' && c.nest && Array.isArray(c.nest.clips);

/** Every clip, the ones inside nests too (for "which files does this project use"). */
export function allClips(doc) {
  const out = [];
  const walk = clips => { for (const c of clips || []) { out.push(c); if (isNest(c)) walk(c.nest.clips); } };
  walk(doc?.clips);
  return out;
}

/** The clips of one nest clip as they play on the main timeline: { tracks, clips } (new ids "nest/inner"). */
export function laidOut(doc, n) {
  const inner = flatten({ ...doc, tracks: structuredClone(n.nest.tracks || []), clips: structuredClone(n.nest.clips), markers: [], captions: [], sections: [], ums: null, fillers: [] });
  for (const t of inner.tracks) t.locked = false;
  for (const c of inner.clips) c.locked = false;
  const a = n.in || 0, b = a + n.duration;
  const end = Math.max(b, ...inner.clips.map(clipEnd), 0) + 1;
  removeRange(inner, b, end);
  if (a > 1e-3) removeRange(inner, 0, a);
  const tr = doc.tracks.find(t => t.id === n.track);
  const tracks = inner.tracks.map(t => ({ ...t, id: `${n.id}/${t.id}`, hidden: !!(t.hidden || tr?.hidden), muted: !!(t.muted || tr?.muted) }));
  const clips = [];
  for (const c of inner.clips) {
    if (c.disabled || clipEnd(c) <= 1e-3 || c.start >= n.duration - 1e-3) continue;
    clips.push({ ...c, id: `${n.id}/${c.id}`, track: `${n.id}/${c.track}`, start: c.start + n.start, group: c.group ? `${n.id}/${c.group}` : undefined, locked: false, ...(n.disabled ? { disabled: true } : {}) });
  }
  return { tracks, clips };
}

/** The doc as it plays: each nest clip replaced by its clips, on its own tracks just above the nest's track. */
export function flatten(doc) {
  if (!doc?.clips?.some(isNest)) return doc;
  const out = { ...doc, tracks: [], clips: doc.clips.filter(c => !isNest(c)) };
  const nests = doc.clips.filter(isNest);
  for (const t of doc.tracks) {
    for (const n of nests.filter(n => n.track === t.id).sort((x, y) => x.start - y.start)) {
      const l = laidOut(doc, n);
      out.tracks.push(...l.tracks);
      out.clips.push(...l.clips);
    }
    out.tracks.push(t);
  }
  return out;
}

// the playing doc, made again only when the doc has changed (bump() on every edit)
let cache = { doc: null, ver: -1, flat: null }, ver = 0;
export function bump() { ver++; }
export function playable(doc) {
  if (!doc) return doc;
  if (cache.doc !== doc || cache.ver !== ver) cache = { doc, ver, flat: flatten(doc) };
  return cache.flat;
}

/**
 * Folds the clips `ids` into one nest clip, on the topmost of their tracks, from the first one's start to the last
 * one's end. The clips keep their tracks (inside the nest, in the same order), cuts, fades and settings. Returns the
 * nest clip, or null (nothing to fold, or a locked clip in it).
 */
export function nestClips(doc, ids, name = 'Nested clip') {
  const sel = doc.clips.filter(c => ids.includes(c.id));
  if (!sel.length || sel.some(c => c.locked)) return null;
  const t0 = Math.min(...sel.map(c => c.start)), t1 = Math.max(...sel.map(clipEnd));
  const used = new Set(sel.map(c => c.track));
  const tracks = doc.tracks.filter(t => used.has(t.id)).map(t => structuredClone(t));
  for (const t of tracks) { delete t.locked; }
  const clips = sel.map(c => ({ ...structuredClone(c), start: c.start - t0 }));
  const top = tracks[0].id;
  const n = { id: uid('c'), type: 'nest', name, track: top, start: t0, duration: t1 - t0, in: 0, speed: 1,
    props: { x: 0.5, y: 0.5, scale: 1, opacity: 1, rotation: 0 }, actions: [], transIn: { type: 'none', dur: 0.5 }, transOut: { type: 'none', dur: 0.5 },
    nest: { tracks, clips, length: t1 - t0 } };
  doc.clips = doc.clips.filter(c => !ids.includes(c.id));
  doc.clips.push(n);
  return n;
}

/**
 * Breaks a nest clip apart: its clips, as they play (cut to its window), back as ordinary clips on the tracks they
 * came from when those are there and free, else on new tracks just above the nest's. Returns the new clips' ids.
 */
export function unnest(doc, id) {
  const n = doc.clips.find(c => c.id === id);
  if (!isNest(n) || n.locked) return null;
  const l = laidOut({ ...doc, clips: doc.clips }, n);
  doc.clips = doc.clips.filter(c => c !== n);
  const free = (track, a, b) => !doc.clips.some(c => c.track === track && c.start < b - 1e-3 && clipEnd(c) > a + 1e-3);
  const made = new Map(), ids = [], groups = new Map();
  const at = doc.tracks.findIndex(t => t.id === n.track);
  let insert = Math.max(0, at);
  for (const t of l.tracks) {
    const orig = t.id.slice(n.id.length + 1);
    const mine = l.clips.filter(c => c.track === t.id);
    const back = doc.tracks.find(x => x.id === orig) && mine.every(c => free(orig, c.start, clipEnd(c)));
    if (back) { made.set(t.id, orig); continue; }
    const nt = { ...structuredClone(t), id: uid('t'), hidden: undefined, muted: undefined };
    if (!nt.hidden) delete nt.hidden; if (!nt.muted) delete nt.muted;
    doc.tracks.splice(insert++, 0, nt);
    made.set(t.id, nt.id);
  }
  for (const c of l.clips) {
    const k = { ...c, id: uid('c'), track: made.get(c.track) };
    if (c.group) { if (!groups.has(c.group)) groups.set(c.group, uid('g')); k.group = groups.get(c.group); } else delete k.group;
    if (!n.disabled) delete k.disabled;
    doc.clips.push(k); ids.push(k.id);
  }
  return ids;
}
