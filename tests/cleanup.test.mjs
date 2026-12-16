// (1.12) CLEAN UP after a recording: the ums marked CUT and the long pauses, in that recording's clips only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanupPlan } from '../app/renderer/lib/cleanup.js';

const W = (t, end, text) => ({ t, end, text });
const words = [W(0, 0.4, 'so'), W(0.5, 0.8, 'um'), W(0.9, 1.3, 'this'), W(3.0, 3.4, 'is'), W(3.5, 3.9, 'it'),
  W(10.2, 10.5, 'next'), W(12.0, 12.3, 'part')];
const ums = [{ id: 'a', t: 0.5, end: 0.85, cut: true }, { id: 'b', t: 3.45, end: 3.5, cut: false }, { id: 'c', t: 20, end: 20.3, cut: true }];

test('cuts the ums marked CUT and shortens long pauses, inside the recording only', () => {
  const p = cleanupPlan(ums, words, [[0, 5], [10, 13]]);
  assert.deepEqual(p.cuts.map(u => u.id), ['a'], 'the um at 20 s is another recording’s');
  assert.deepEqual(p.kept.map(u => u.id), ['b']);
  // 1.3 → 3.0 (1.7 s, longer than 0.9) keeps 0.35; 10.5 → 12.0 too; the gap 3.9 → 10.2 is between clips: not a pause
  assert.equal(p.pauses.length, 2);
  assert.ok(p.pauses.every(r => r.end <= 5 || r.t >= 10));
  assert.ok(Math.abs(p.pauses[0].t - 1.475) < 1e-9 && Math.abs(p.pauses[0].end - 2.825) < 1e-9);
  assert.ok(Math.abs(p.seconds - (0.35 + 1.35 + 1.15)) < 1e-6, String(p.seconds));
});

test('tight pauses cut more; off cuts only the ums', () => {
  const n = cleanupPlan(ums, words, [[0, 5], [10, 13]]), t = cleanupPlan(ums, words, [[0, 5], [10, 13]], [], { pauses: 'tight' });
  assert.ok(t.seconds > n.seconds);
  const o = cleanupPlan(ums, words, [[0, 5], [10, 13]], [], { pauses: 'off' });
  assert.equal(o.pauses.length, 0);
  assert.ok(Math.abs(o.seconds - 0.35) < 1e-6);
});

test('sped-up clips stay whole', () => {
  const p = cleanupPlan(ums, words, [[0, 5], [10, 13]], [[10, 13]]);
  assert.ok(p.ranges.every(r => r.end <= 10 || r.t >= 13));
  assert.equal(p.pauses.length, 1);
});

test('nothing found: nothing to cut', () => {
  const p = cleanupPlan([], [W(0, 0.4, 'hi'), W(0.6, 1, 'there')], [[0, 2]]);
  assert.equal(p.ranges.length, 0);
  assert.equal(p.seconds, 0);
});
