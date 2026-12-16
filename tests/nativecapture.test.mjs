// (1.12) macOS's own screen recorder: the track Reel asks main for is checked like every other.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const validate = require('../app/validate.js');

test('a native screen track: its frame rate, format and size, nothing else', () => {
  const [t] = validate.recTracks([{ role: 'screen', format: 'native', fps: 60, codec: 'hevc', max: [3840, 2160], cursor: false }]);
  assert.deepEqual(t, { role: 'screen', format: 'native', fps: 60, codec: 'hevc', max: [3840, 2160], cursor: false });
  const [d] = validate.recTracks([{ role: 'screen', format: 'native', fps: 30, codec: 'h264', max: [1920, 1080] }]);
  assert.equal(d.cursor, true, 'the pointer in the picture unless asked otherwise');
});

test('refused: native for another role, odd rates, codecs and sizes', () => {
  const bad = [
    { role: 'mic', format: 'native', fps: 30, codec: 'h264', max: [1920, 1080] },
    { role: 'screen', format: 'native', fps: 0, codec: 'h264', max: [1920, 1080] },
    { role: 'screen', format: 'native', fps: 30.5, codec: 'h264', max: [1920, 1080] },
    { role: 'screen', format: 'native', fps: 30, codec: 'prores; rm -rf', max: [1920, 1080] },
    { role: 'screen', format: 'native', fps: 30, codec: 'h264', max: [1920] },
    { role: 'screen', format: 'native', fps: 30, codec: 'h264', max: ['1920', 1080] },
    { role: 'screen', format: 'native', fps: 30, codec: 'h264', max: [100000, 1080] },
  ];
  for (const t of bad) assert.throws(() => validate.recTracks([t]), JSON.stringify(t));
});

test('with a native screen, the Mac’s sound is a plain WAV track as before', () => {
  const r = validate.recTracks([{ role: 'screen', format: 'native', fps: 30, codec: 'h264', max: [1920, 1080] }, { role: 'system', format: 'wav', sampleRate: 48000, channels: 2 }]);
  assert.equal(r[1].format, 'wav');
});
