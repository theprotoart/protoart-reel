// (1.16) Put the parts together for a voice-over: the parts kept (the green PART boxes, or the selected clips) are
// copied, end to end from the start, under everything else, as one nested clip (1.16; a group before); every
// other track is hidden and muted, and an empty Voice-over track waits under them. The originals aren't changed (only
// hidden and muted), so ⌘Z, or SHOW THE ORIGINALS, brings everything back. Pure, so it can be tested.
import { uid, clipEnd, removeRange, duration } from '../model.js';
import { nestClips } from './nest.js';

/** The stretches to put together: the parts kept, else the selected clips' spans (joined where they overlap). */
export function assembleSpans(doc, selection = []) {
  const parts = (doc.sections || []).filter(p => p.t1 > p.t0 + 0.05).map(p => [p.t0, p.t1]);
  const spans = parts.length ? parts : selection.map(id => doc.clips.find(c => c.id === id)).filter(Boolean).map(c => [c.start, clipEnd(c)]);
  spans.sort((a, b) => a[0] - b[0]);
  const out = [];
  for (const [a, b] of spans) { const l = out.at(-1); if (l && a <= l[1] + 1e-3) l[1] = Math.max(l[1], b); else out.push([a, b]); }
  return out;
}

/**
 * Does it to doc. Returns { count, length, trackIds, voiceTrack } or null when there's nothing to put together.
 * Only what plays now is copied: clips that are switched off, or on hidden and muted tracks, stay behind.
 */
export function assembleParts(doc, spans) {
  if (!spans.length) return null;
  const originals = doc.tracks.map(t => t.id);
  const plays = c => !c.disabled && !(doc.tracks.find(t => t.id === c.track)?.hidden && doc.tracks.find(t => t.id === c.track)?.muted);
  // a copy of the edit with everything outside the spans cut away (cut where they start and end, keyframes, fades
  // and groups kept as an ordinary cut keeps them) and what's left closed up from 0
  const copy = structuredClone({ ...doc, clips: doc.clips.filter(plays) });
  for (const t of copy.tracks) t.locked = false;
  const end = Math.max(duration(copy), spans.at(-1)[1]);
  const cuts = []; let at = 0;
  for (const [a, b] of spans) { if (a > at + 1e-3) cuts.push([at, a]); at = Math.max(at, b); }
  if (end > at + 1e-3) cuts.push([at, end]);
  for (const [a, b] of cuts.reverse()) removeRange(copy, a, b);
  const length = spans.reduce((n, [a, b]) => n + (b - a), 0);
  const kept = copy.clips.filter(c => c.start < length - 1e-3 && clipEnd(c) > 1e-3);
  if (!kept.length) return null;
  // each original track that has something in the parts gets a track of its own under everything, in the same order
  const map = new Map(), trackIds = [];
  for (const id of originals) {
    if (!kept.some(c => c.track === id)) continue;
    const src = doc.tracks.find(t => t.id === id);
    const t = { id: uid('t'), name: `${src.name || 'Track'} · parts` };
    doc.tracks.push(t); map.set(id, t.id); trackIds.push(t.id);
  }
  // one group: click one and they all come (a compound clip in all but name)
  const group = uid('g'), ids = new Map();
  for (const c of kept) ids.set(c.id, uid('c'));
  for (const c of kept) {
    const n = { ...c, id: ids.get(c.id), track: map.get(c.track), group };
    delete n.locked;
    if (n.linkedTo && ids.has(n.linkedTo)) n.linkedTo = ids.get(n.linkedTo);
    doc.clips.push(n);
  }
  // (1.16) then folded into one nested clip on the first of them (the other new tracks go: the nest keeps them inside)
  const nest = nestClips(doc, [...ids.values()], `Parts · ${spans.length}`);
  if (nest) {
    doc.tracks = doc.tracks.filter(t => !trackIds.includes(t.id) || t.id === nest.track);
    trackIds.splice(0, trackIds.length, nest.track);
    doc.tracks.find(t => t.id === nest.track).name = 'Parts';
  }
  // the originals: hidden and muted (not deleted)
  for (const t of doc.tracks) if (originals.includes(t.id)) { t.hidden = true; t.muted = true; }
  // the parts' green boxes were for the old times: kept aside (⌘Z or SHOW THE ORIGINALS puts them back)
  doc.assembled = { originals, trackIds, sections: doc.sections || null };
  delete doc.sections;
  // an empty Voice-over track under them, for the voice-over to land on
  let n = '';
  for (let i = 1; doc.tracks.some(t => t.name === `Voice-over${n}`); i++) n = ` ${i + 1}`;
  const voice = { id: uid('t'), name: `Voice-over${n}` };
  doc.tracks.push(voice);
  return { count: spans.length, length, trackIds, voiceTrack: voice.id, nest: nest?.id };
}

/** Back to how it was before: the originals shown and heard again, the parts' tracks hidden and muted (not deleted). */
export function showOriginals(doc) {
  const a = doc.assembled;
  if (!a) return false;
  for (const t of doc.tracks) {
    if (a.originals.includes(t.id)) { delete t.hidden; delete t.muted; }
    else if (a.trackIds.includes(t.id)) { t.hidden = true; t.muted = true; }
  }
  if (a.sections) doc.sections = a.sections;
  delete doc.assembled;
  return true;
}
