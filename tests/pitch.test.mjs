// (1.12) Pitch on its own: semitones up or down, the length kept (export: lib/stretch.js pitchShift).
import test from 'node:test';
import assert from 'node:assert/strict';
import { pitchShift } from '../app/renderer/lib/stretch.js';
import { exportMixJob } from '../app/renderer/lib/mixplan.js';

const RATE = 48000;
const tone = (hz, secs) => { const n = Math.round(secs * RATE), x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = 0.5 * Math.sin(2 * Math.PI * hz * i / RATE); return x; };
// the frequency from upward zero crossings in the middle (the edges fade in and out)
const freq = x => { const a = Math.floor(x.length * 0.25), b = Math.floor(x.length * 0.75); let n = 0, first = -1, last = -1; for (let i = a + 1; i < b; i++) if (x[i - 1] < 0 && x[i] >= 0) { if (first < 0) first = i; last = i; n++; } return (n - 1) * RATE / (last - first); };

for (const [st, want] of [[12, 880], [-12, 220], [7, 440 * 2 ** (7 / 12)], [-5, 440 * 2 ** (-5 / 12)]]) {
  test(`${st > 0 ? '+' : ''}${st} semitones: 440 Hz becomes ${want.toFixed(0)} Hz, the same length`, () => {
    const [y] = pitchShift([tone(440, 1)], st, RATE);
    assert.equal(y.length, RATE);
    const f = freq(y);
    assert.ok(Math.abs(f - want) / want < 0.02, `${f.toFixed(1)} Hz`);
  });
}

test('0 semitones: the sound as it was; stereo kept', () => {
  const x = tone(440, 0.5), [y] = pitchShift([x], 0, RATE);
  assert.deepEqual(Array.from(y.slice(0, 50)), Array.from(x.slice(0, 50)));
  const out = pitchShift([tone(440, 0.5), tone(660, 0.5)], 3, RATE);
  assert.equal(out.length, 2);
});

test('a pitched clip goes to the core (1.18): stretched, with its pitch section after empty effects and time maps', () => {
  const doc = { canvas: { width: 320, height: 180 }, media: [{ id: 'a', kind: 'audio', file: 'a.wav', duration: 10 }], tracks: [{ id: 't1' }],
    clips: [{ id: 'c1', type: 'media', media: 'a', track: 't1', start: 0, duration: 5, in: 0, speed: 1, audio: { volume: 1, pitch: 3 }, props: {} }] };
  const p = exportMixJob(doc, 0, 5, { codec: 'aac', bitrate: 192000 });
  assert.ok(p.job, p.why);
  assert.equal(p.job.stretch.clips.length, 1);
  assert.deepEqual(p.job.pitch, [{ semis: 3, tape: false, dur: 5 }]);
  assert.ok(p.job.fx && p.job.maps && p.job.maps[0] === null);
});
