import test from 'node:test';
import assert from 'node:assert/strict';
import { HYPE, hypeLevel, hypeVol, setHypeDoc } from '../app/renderer/lib/hype.js';

const doc = () => ({ media: [{ id: 'm1', sfx: 'punch' }, { id: 'm2' }], clips: [
  { type: 'media', media: 'm1', audio: { volume: 0.8 } },
  { type: 'media', media: 'm2', audio: { volume: 0.5 }, actions: [{ props: { scale: 1.5 } }, { props: { scale: 1 } }] },
] });

test('Hype: a project that never set one is Lively, and nothing it made changes', () => {
  assert.equal(hypeLevel({}), 1);
  assert.equal(hypeVol({}, 0.6), 0.6);
});

test('Hype: Calm then Hype then Lively scales the sound effects and zooms, and comes back exactly', () => {
  const d = doc();
  setHypeDoc(d, 0);
  assert.equal(d.clips[0].audio.volume, 0.36);
  assert.equal(d.clips[1].audio.volume, 0.5, 'not a sound effect: left alone');
  assert.equal(d.clips[1].actions[0].props.scale, 1.3);
  assert.equal(d.clips[1].actions[1].props.scale, 1, 'no zoom: left alone');
  setHypeDoc(d, 2);
  assert.equal(d.clips[0].audio.volume, 1.12);
  assert.equal(d.clips[1].actions[0].props.scale, 1.7);
  setHypeDoc(d, 1);
  assert.equal(d.clips[0].audio.volume, 0.8);
  assert.equal(d.clips[1].actions[0].props.scale, 1.5);
  assert.equal(hypeVol(d, 0.5), 0.5);
  setHypeDoc(d, 2);
  assert.equal(hypeVol(d, 0.5), 0.5 * HYPE[2].sound);
});
