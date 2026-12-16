// (1.20) Make Vertical follows whoever is speaking, and never pans across a cut.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shotCuts, faceTracks, speakerFocus } from '../app/renderer/lib/faces.js';
import { reframeKeys } from '../app/renderer/lib/reframe.js';

// two people side by side; A talks for the first 6 s, B after (their mouths open and close), 5 samples a second
const two = (n = 60, swap = 30) => Array.from({ length: n }, (_, i) => {
  const t = i / 5, wob = i % 2 ? 0.06 : 0.01;
  return { t, d: 0.01, f: [[0.15, 0.3, 0.16, 0.28, i < swap ? wob : 0.02], [0.65, 0.3, 0.16, 0.28, i >= swap ? wob : 0.02]] };
});

test('a cut is a one-moment jump; a fast pan (high for a while) is not', () => {
  const s = Array.from({ length: 40 }, (_, i) => ({ t: i / 5, d: i === 10 ? 0.4 : i >= 25 && i <= 30 ? 0.3 : 0.02, f: [] }));
  assert.deepEqual(shotCuts(s), [2]);
});

test('the same face is one track through a shot, and a new one after a cut', () => {
  const s = two(20).map((x, i) => (i >= 10 ? { ...x, f: [x.f[0]] } : x));
  assert.equal(faceTracks(s).length, 2);
  assert.equal(faceTracks(s, [1]).length, 4, 'the cut starts both tracks again');
});

test('the frame is on whoever talks, and moves to the other when they take over', () => {
  const { focus, faces } = speakerFocus(two());
  assert.equal(faces, 60);
  const at = t => focus.find(p => Math.abs(p.t - t) < 0.01).x;
  assert.ok(at(3) < 0.3, 'on A while A talks');
  assert.ok(at(10) > 0.6, 'on B once B has talked a while');
  // not on the first sound from B: held for a moment
  assert.ok(at(6.2) < 0.3, 'held through the first moment of B');
});

test('a laugh or a nod from the other side doesn’t move the frame', () => {
  const s = two(60, 60).map((x, i) => (i === 20 ? { ...x, f: [x.f[0], [0.65, 0.3, 0.16, 0.28, 0.2]] } : x));
  const { focus } = speakerFocus(s);
  assert.ok(focus.every(p => p.x < 0.3));
});

test('at a cut the frame jumps (held, then the new place), never pans across it', () => {
  const focus = [...Array.from({ length: 20 }, (_, i) => ({ t: i * 0.25, x: 0.2, y: 0.5, w: 1 })), ...Array.from({ length: 20 }, (_, i) => ({ t: 5 + i * 0.25, x: 0.8, y: 0.5, w: 1 }))];
  const o = { srcW: 1920, srcH: 1080, W: 1080, H: 1920, scale: 3.16, duration: 10 };
  const ks = reframeKeys(focus, { ...o, cuts: [5] });
  const before = ks.filter(k => k.t < 5), after = ks.filter(k => k.t >= 5);
  assert.ok(before.length && after.length);
  assert.equal(before.at(-1).hold, true, 'the last key before the cut holds');
  assert.ok(5 - before.at(-1).t <= 0.03, 'held right up to the cut');
  assert.ok(Math.abs(after[0].t - 5) < 1e-9 && after[0].x < before.at(-1).x, 'the new shot’s frame from the cut');
  // without the cut it glides across
  const glide = reframeKeys(focus, o);
  assert.ok(!glide.some(k => k.hold));
});

import { cutEdges } from '../app/renderer/lib/highlight.js';
test('a highlight is cut inside the pauses either side, not a fixed pad into the next word', () => {
  const w = (t, end) => ({ t, end, text: 'x' });
  // a long pause before and after: a breath's lead in, a held tail
  assert.deepEqual(cutEdges(w(10, 10.4), w(20, 20.5), w(9, 9.5), w(21.5, 22), 60), { t0: 10 - 0.12, t1: 20.5 + 0.28 });
  // fast talk: 0.1 s pauses, cut in their middle (never into the neighbouring words)
  const e = cutEdges(w(10, 10.4), w(20, 20.5), w(9.5, 9.9), w(20.6, 21), 60);
  assert.ok(Math.abs(e.t0 - 9.95) < 1e-9 && Math.abs(e.t1 - 20.55) < 1e-9);
  // the very start and end of the recording
  assert.deepEqual(cutEdges(w(0.1, 0.4), w(5, 5.5), null, null, 5.6), { t0: 0, t1: 5.6 });
});

import { plainTitle, parseTitles } from '../app/renderer/lib/shorts.js';
test('a short gets a title: the writer’s, or its opening words tidied', () => {
  assert.equal(plainTitle('So the biggest mistake people make with lighting is too much light. Then…'), 'The biggest mistake people make with lighting is…');
  assert.equal(plainTitle('Never do this.'), 'Never do this.');
  assert.deepEqual(parseTitles('1. Stop Over-Lighting Your Face\n2) "The One Rule"\n\n4. nope', 3), ['Stop Over-Lighting Your Face', 'The One Rule', null]);
});
