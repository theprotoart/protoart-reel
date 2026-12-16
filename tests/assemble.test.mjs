// Put parts together for a voice-over (1.16): the parts end to end from 0 on new tracks, one group, the rest hidden
// and muted, an empty Voice-over track; Show the originals undoes it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { assembleSpans, assembleParts, showOriginals } from '../app/renderer/lib/assemble.js';
import { clipEnd } from '../app/renderer/model.js';
import { flatten } from '../app/renderer/lib/nest.js';

const clip = (id, track, start, duration, extra = {}) => ({ id, type: 'media', media: 'm', track, start, duration, in: 0, speed: 1, props: { x: 0.5, y: 0.5, scale: 1, opacity: 1, rotation: 0 }, transIn: { type: 'none', dur: 0.5 }, transOut: { type: 'none', dur: 0.5 }, ...extra });
const docOf = () => ({ canvas: { width: 1920, height: 1080 }, media: [{ id: 'm', kind: 'video', width: 1920, height: 1080, duration: 100, hasAudio: true }],
  tracks: [{ id: 'v', name: 'Video 1' }, { id: 'a', name: 'Audio 1' }, { id: 'vo', name: 'Voice-over', locked: true }],
  clips: [clip('c1', 'v', 0, 60), clip('s1', 'a', 0, 60), clip('x', 'vo', 30, 5, { disabled: true })],
  sections: [{ id: 'p2', t0: 40, t1: 45 }, { id: 'p1', t0: 10, t1: 13 }] });

test('the parts end to end from 0, as one nested clip on a new track; the source untouched', () => {
  const d = docOf();
  const r = assembleParts(d, assembleSpans(d));
  assert.equal(r.count, 2); assert.ok(Math.abs(r.length - 8) < 1e-9);
  // one nested clip (1.16) on one new track; inside, video and sound: each part a clip of its own, at 0–3 and 3–8,
  // reading the right part of the recording
  const nest = d.clips.find(c => c.id === r.nest);
  assert.equal(nest.type, 'nest'); assert.deepEqual([nest.start, nest.duration], [0, 8]);
  assert.equal(r.trackIds.length, 1); assert.equal(nest.track, r.trackIds[0]);
  const made = flatten(d).clips.filter(c => c.id.startsWith(nest.id + '/'));
  const vid = made.filter(c => c.track === `${nest.id}/${nest.nest.tracks[0].id}`).sort((a, b) => a.start - b.start);
  assert.deepEqual(vid.map(c => [c.start, +clipEnd(c).toFixed(6), c.in]), [[0, 3, 10], [3, 8, 40]]);
  assert.equal(made.length, 4, 'the switched-off clip stays behind');
  assert.deepEqual(d.clips.filter(c => ['c1', 's1'].includes(c.id)).map(c => [c.start, c.duration]), [[0, 60], [0, 60]], 'originals not cut');
  // the originals hidden and muted, a Voice-over track (a second one: there's one already) at the bottom
  assert.ok(['v', 'a', 'vo'].every(id => { const t = d.tracks.find(x => x.id === id); return t.hidden && t.muted; }));
  assert.equal(d.tracks.at(-1).name, 'Voice-over 2');
  assert.equal(d.sections, undefined);
  assert.equal(d.tracks.find(t => t.id === 'vo').locked, true, 'its lock left as it was');
  // and back
  assert.ok(showOriginals(d));
  assert.ok(['v', 'a', 'vo'].every(id => !d.tracks.find(x => x.id === id).hidden));
  assert.ok(r.trackIds.every(id => d.tracks.find(x => x.id === id).muted));
  assert.equal(d.tracks.length, 5, 'three originals, Parts, Voice-over 2');
  assert.equal(d.sections.length, 2);
});
test('no parts: the selected clips; nothing selected: nothing to do', () => {
  const d = docOf(); delete d.sections;
  assert.deepEqual(assembleSpans(d, ['c1', 's1']), [[0, 60]]);
  assert.deepEqual(assembleSpans(d, []), []);
  assert.equal(assembleParts(d, []), null);
});
