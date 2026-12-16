// (1.12) ⟷ Join the splice: two pieces of one recording, cut apart, made one clip again (picture and sound together).
import test from 'node:test';
import assert from 'node:assert/strict';
import { split, canJoin, joinCut, joinsOf, remove } from '../app/renderer/model.js';

const props = { x: 0.5, y: 0.5, scale: 1, rotation: 0, opacity: 1, crop: [0, 0, 0, 0] };
const mk = (id, media, track, o = {}) => ({ id, type: 'media', media, track, start: 0, duration: 20, in: 2, speed: 1, props: { ...props }, audio: { volume: 1, fadeIn: 0, fadeOut: 0 }, actions: [], transIn: { type: 'none', dur: 0.5 }, transOut: { type: 'none', dur: 0.5 }, group: 'g1', ...o });
const docOf = () => ({ canvas: { width: 1920, height: 1080 }, media: [{ id: 'v', kind: 'video', duration: 60 }, { id: 'a', kind: 'audio', duration: 60 }],
  tracks: [{ id: 't1' }, { id: 't2' }], clips: [mk('cv', 'v', 't1', { actions: [{ t: 12, type: 'zoom' }] }), mk('ca', 'a', 't2', { audio: { volume: 1, fadeIn: 0, fadeOut: 0.3 } })] });

test('a splice joined: one clip again, picture and sound together, as it was', () => {
  const d = docOf(), before = structuredClone(d.clips);
  split(d, 7.5, ['cv', 'ca']);
  assert.equal(d.clips.length, 4);
  const left = d.clips.find(c => c.id === 'cv'), right = d.clips.find(c => c.media === 'v' && c.id !== 'cv');
  assert.ok(canJoin(left, right));
  assert.equal(joinsOf(d, right).length, 1);
  assert.equal(joinCut(d, left, right), 2, 'the sound’s cut joined too');
  assert.equal(d.clips.length, 2);
  for (const id of ['cv', 'ca']) {
    const c = d.clips.find(x => x.id === id), b = before.find(x => x.id === id);
    assert.equal(c.start, b.start); assert.ok(Math.abs(c.duration - b.duration) < 1e-9); assert.equal(c.in, b.in);
    assert.deepEqual(c.actions, b.actions);
    assert.equal(c.audio.fadeOut, b.audio.fadeOut);
  }
});

test('not a splice: pieces with something deleted between, other media, other speeds', () => {
  const d = docOf();
  const [r1] = split(d, 5, ['cv']); const [r2] = split(d, 8, [r1]);
  remove(d, [r1], true); // 5–8 s gone: the pieces either side don't continue each other
  const a = d.clips.find(c => c.id === 'cv'), b = d.clips.find(c => c.id === r2);
  assert.equal(b.start, 5);
  assert.equal(canJoin(a, b), false);
  const d2 = docOf(); const [x] = split(d2, 5, ['cv']); const y = d2.clips.find(c => c.id === x);
  y.speed = 2; assert.equal(canJoin(d2.clips[0], y), false);
  y.speed = 1; y.locked = true; assert.equal(canJoin(d2.clips[0], y), false);
});

test('keyframes on either side carry on in the joined clip', () => {
  const d = docOf();
  const [r] = split(d, 10, ['cv']);
  const a = d.clips.find(c => c.id === 'cv'), b = d.clips.find(c => c.id === r);
  b.keys = { 'props.scale': [{ t: 0, v: 1, ease: 'linear' }, { t: 4, v: 2, ease: 'linear' }] };
  joinCut(d, a, b);
  assert.deepEqual(a.keys['props.scale'].map(k => [k.t, k.v]), [[0, 1], [10, 1], [10, 1], [14, 2]]);
});
