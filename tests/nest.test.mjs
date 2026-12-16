// Nested clips (1.16): folded clips play exactly as they did; a nest moves, trims and splits like a clip; break apart.
import test from 'node:test';
import assert from 'node:assert/strict';
import { nestClips, unnest, flatten, allClips } from '../app/renderer/lib/nest.js';
import { split, clipEnd, activeClips, advanceStart } from '../app/renderer/model.js';

const clip = (id, track, start, duration, inn = 0, extra = {}) => ({ id, type: 'media', media: id === 'mic' ? 'a' : 'v', track, start, duration, in: inn, speed: 1, props: { x: 0.5, y: 0.5, scale: 1, opacity: 1, rotation: 0 }, actions: [], transIn: { type: 'none', dur: 0.5 }, transOut: { type: 'none', dur: 0.5 }, ...extra });
const docOf = () => ({ canvas: { width: 1920, height: 1080 }, media: [{ id: 'v', kind: 'video', width: 1920, height: 1080, duration: 100 }, { id: 'a', kind: 'audio', duration: 100 }],
  tracks: [{ id: 't1', name: 'Video 1' }, { id: 't2', name: 'Audio 1', volume: 0.5 }, { id: 't3', name: 'Music' }],
  clips: [clip('s1', 't1', 2, 3, 10), clip('s2', 't1', 5, 4, 20), clip('mic', 't2', 2, 7, 10), clip('song', 't3', 0, 30, 0, { media: 'a' })], markers: [], captions: [] });
const sig = d => flatten(d).clips.map(c => [c.media, +c.start.toFixed(6), +clipEnd(c).toFixed(6), +c.in.toFixed(6)]).sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]));
const order = (d, t) => activeClips(flatten(d), t).map(c => c.media);

test('nested clips play exactly as before, and in the same stacking order', () => {
  const d = docOf(), before = sig(d), stack = order(d, 3);
  const n = nestClips(d, ['s1', 's2', 'mic']);
  assert.equal(n.track, 't1'); assert.equal(n.start, 2); assert.equal(n.duration, 7);
  assert.equal(d.clips.length, 2, 'the nest and the song');
  assert.deepEqual(sig(d), before);
  assert.deepEqual(order(d, 3), stack);
  // the nest's inner tracks keep their settings (the sound track's volume)
  assert.equal(flatten(d).tracks.find(t => t.id === `${n.id}/t2`).volume, 0.5);
  assert.equal(allClips(d).length, 5);
});

test('moved, trimmed and split, the nest plays what its window shows', () => {
  const d = docOf();
  const n = nestClips(d, ['s1', 's2', 'mic']);
  n.start += 10; // moved
  assert.deepEqual(sig(d).filter(x => x[0] === 'v'), [['v', 12, 15, 10], ['v', 15, 19, 20]]);
  advanceStart(n, 2); n.start += 2; n.duration -= 2; // the first 2 s trimmed off
  assert.deepEqual(sig(d).filter(x => x[0] === 'v'), [['v', 14, 15, 12], ['v', 15, 19, 20]]);
  split(d, 16, [n.id]);
  const nests = d.clips.filter(c => c.type === 'nest').sort((a, b) => a.start - b.start);
  assert.equal(nests.length, 2); assert.equal(nests[1].in, 4);
  assert.deepEqual(sig(d).filter(x => x[0] === 'v'), [['v', 14, 15, 12], ['v', 15, 16, 20], ['v', 16, 19, 21]]);
});

test('break apart: the clips back where they were, as they play', () => {
  const d = docOf(), before = sig(d);
  const n = nestClips(d, ['s1', 's2', 'mic']);
  const ids = unnest(d, n.id);
  assert.equal(ids.length, 3);
  assert.deepEqual(sig(d), before);
  assert.ok(d.clips.filter(c => ids.includes(c.id)).every(c => ['t1', 't2'].includes(c.track)), 'back on their own tracks');
  assert.equal(d.tracks.length, 3);
});

test('a nest in a nest, and a nest that is switched off', () => {
  const d = docOf(), before = sig(d);
  const a = nestClips(d, ['s1', 'mic']);
  const b = nestClips(d, [a.id, 's2']);
  assert.deepEqual(sig(d), before);
  b.disabled = true;
  assert.ok(flatten(d).clips.filter(c => c.media === 'v').every(c => c.disabled));
});
