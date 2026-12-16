// The Rust export's memory guard (engine/videoexport.js, 1.16): the helpers' memory is added up from `ps`, and past the
// limit the export stops with the reason (the editor then exports the usual way) instead of the Mac freezing.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { videoExport, treeBytes } = require('../app/engine/videoexport.js');

test('a process tree’s memory: the roots and everything under them, nothing else', () => {
  const ps = ` 1 0 100\n 10 1 1000\n 11 10 2000\n 12 11 3000\n 20 1 50000\n bad line\n 13 10 4\n`;
  assert.equal(treeBytes(ps, [10]), (1000 + 2000 + 3000 + 4) * 1024);
  assert.equal(treeBytes(ps, [11, 20]), (2000 + 3000 + 50000) * 1024);
  assert.equal(treeBytes(ps, [999]), 0); // gone already
  assert.equal(treeBytes(ps, [10, 11]), (1000 + 2000 + 3000 + 4) * 1024); // counted once
});

test('past the limit the export stops, with how much it was using', { skip: process.platform === 'win32' }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'memguard-'));
  const sleeper = path.join(dir, 'sleeper');
  fs.writeFileSync(sleeper, '#!/bin/sh\nexec /bin/sleep 30\n', { mode: 0o755 });
  const t0 = Date.now();
  await assert.rejects(videoExport({ coreBin: sleeper, framesBin: sleeper, encodeBin: sleeper, sources: [{ path: 'x', from: 0, to: 1, w: 2, h: 2 }],
    body: new Uint8Array(0), out: path.join(dir, 'o.mp4'), w: 2, h: 2, fps: 30, codec: 'h264', vbr: 1, abr: 1, sound: null,
    memLimit: 1, memPoll: 50 }), /using [\d.]+ GB of memory \(the limit is 0\.0 GB\), so it was stopped/);
  assert.ok(Date.now() - t0 < 10000);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('under the limit nothing changes', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'memguard-'));
  const fail = path.join(dir, 'fail');
  fs.writeFileSync(fail, '#!/bin/sh\necho "nope" >&2\nexit 3\n', { mode: 0o755 });
  await assert.rejects(videoExport({ coreBin: fail, framesBin: fail, encodeBin: fail, sources: [],
    body: new Uint8Array(0), out: path.join(dir, 'o.mp4'), w: 2, h: 2, fps: 30, codec: 'h264', vbr: 1, abr: 1, sound: null,
    memLimit: 2 ** 50, memPoll: 20 }), err => !/memory/.test(err.message));
  fs.rmSync(dir, { recursive: true, force: true });
});

test('when the core says the encoder stopped, the encoder’s own reason comes with it', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'encwhy-'));
  const enc = path.join(dir, 'enc'), core = path.join(dir, 'core'), dec = path.join(dir, 'dec');
  fs.writeFileSync(enc, '#!/bin/sh\necho "Cannot Encode (-11834)" >&2\nexit 2\n', { mode: 0o755 });
  fs.writeFileSync(core, '#!/bin/sh\ncat >/dev/null\nsleep 0.2\necho \'{"ok":false,"error":"the encoder stopped taking frames after 12 of this part\\u2019s frames (Broken pipe)"}\' >&2\nexit 1\n', { mode: 0o755 });
  fs.writeFileSync(dec, '#!/bin/sh\nexit 0\n', { mode: 0o755 });
  const lines = [];
  await assert.rejects(videoExport({ coreBin: core, framesBin: dec, encodeBin: enc, sources: [{ path: 'x', from: 0, to: 1, w: 2, h: 2 }],
    body: new Uint8Array(0), out: path.join(dir, 'o.mp4'), w: 2, h: 2, fps: 30, codec: 'h264', vbr: 1, abr: 1, sound: null, memLimit: 0, onLog: l => lines.push(l) }),
  /encoder stopped taking frames after 12 .*\(encoder: Cannot Encode \(-11834\)\)/);
  assert.ok(lines.some(l => /^part 1 of 1/.test(l)) && lines.some(l => /^failed after/.test(l)));
  fs.rmSync(dir, { recursive: true, force: true });
});

test('an encoder macOS stopped says so', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'encsig-'));
  const enc = path.join(dir, 'enc'), core = path.join(dir, 'core'), dec = path.join(dir, 'dec');
  fs.writeFileSync(enc, '#!/bin/sh\nkill -9 $$\n', { mode: 0o755 });
  fs.writeFileSync(core, '#!/bin/sh\ncat >/dev/null\nsleep 0.2\necho \'{"ok":false,"error":"the encoder stopped taking frames after 3 of this part\\u2019s frames (Broken pipe)"}\' >&2\nexit 1\n', { mode: 0o755 });
  fs.writeFileSync(dec, '#!/bin/sh\nexit 0\n', { mode: 0o755 });
  await assert.rejects(videoExport({ coreBin: core, framesBin: dec, encodeBin: enc, sources: [{ path: 'x', from: 0, to: 1, w: 2, h: 2 }],
    body: new Uint8Array(0), out: path.join(dir, 'o.mp4'), w: 2, h: 2, fps: 30, codec: 'h264', vbr: 1, abr: 1, sound: null, memLimit: 0 }),
  /stopped by macOS \(SIGKILL\), most likely for using too much memory/);
  fs.rmSync(dir, { recursive: true, force: true });
});
