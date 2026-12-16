// The older-Macs edition (Intel, macOS 12 Monterey and 13 Ventura): what's switched off there, and the scripts that build it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const audio = require('../app/engine/audio.js');

test('which macOS this is: 14.2 has one app’s sound; 13 and 12 don’t; unknown counts as new', () => {
  const was = process.getSystemVersion;
  try {
    for (const [v, ok142, ok13] of [['15.1', true, true], ['14.2.1', true, true], ['14.1', false, true], ['13.6.7', false, true], ['12.7.4', false, false]]) {
      process.getSystemVersion = () => v;
      assert.equal(audio.macosAtLeast(14, 2), ok142, v);
      assert.equal(audio.macosAtLeast(13), ok13, v);
    }
    process.getSystemVersion = undefined;
    assert.equal(audio.macosAtLeast(14, 2), true);
  } finally { process.getSystemVersion = was; }
});

// every call that only newer macOS has sits behind its #available check, in the same function, so the helpers
// build for macOS 12 (the compiler would refuse otherwise; this catches it before a build on the Mac)
const NEWER = {
  'reel-audio.swift': [['kAudioHardwarePropertyProcessObjectList', 14.2], ['CATapDescription', 14.2], ['AudioHardwareCreateProcessTap', 14.2], ['AudioHardwareDestroyProcessTap', 14.2], ['VNGenerateForegroundInstanceMaskRequest', 14]],
  'reel-capture.swift': [['filter.contentRect', 14], ['pointPixelScale', 14], ['capturesAudio', 13], ['excludesCurrentProcessAudio', 13], ['type == .audio', 13], ['type: .audio', 13]],
  'reel-speech.swift': [['addsPunctuation', 13]],
};
for (const [file, apis] of Object.entries(NEWER)) {
  test(`${file}: its newer-macOS calls are behind #available`, () => {
    const src = fs.readFileSync(path.join(root, 'native', file), 'utf8');
    for (const [api, ver] of apis) {
      let at = src.indexOf(api);
      assert.ok(at >= 0, `${api} is still used (else take it off this list)`);
      for (; at >= 0; at = src.indexOf(api, at + 1)) {
        const fnStart = Math.max(src.lastIndexOf('func ', at), src.lastIndexOf('\nTask {', at));
        const before = src.slice(fnStart, at);
        const checks = [...before.matchAll(/#available\(macOS (\d+(?:\.\d+)?)/g)].map(m => Number(m[1]));
        assert.ok(checks.some(v => v >= ver), `${api} at ${src.slice(0, at).split('\n').length}: no #available(macOS ${ver}) before it in its function`);
      }
    }
  });
}

test('the build scripts: valid, and the older-Macs edition pinned to Electron 43 for Intel with its checksum', () => {
  for (const f of ['Build ProtoArt Reel.command', 'Make DMG for friends.command', 'Make DMG for older Macs.command']) execFileSync('bash', ['-n', path.join(root, f)]);
  const b = fs.readFileSync(path.join(root, 'Build ProtoArt Reel.command'), 'utf8');
  assert.match(b, /ELECTRON_VERSION="43\.\d+\.\d+"/);
  assert.match(b, /ELECTRON_SHA256="[0-9a-f]{64}"/);
  assert.match(b, /shasum -a 256 -c/);
  assert.match(b, /ARCH=x86_64; MINOS=12\.0; CAP_MINOS=12\.3/);
  assert.ok(!/-target arm64-apple-macos14\.2/.test(b), 'no helper left fixed to Apple silicon');
  assert.match(b, /dist\/older-macs/);
  assert.ok(fs.statSync(path.join(root, 'Make DMG for older Macs.command')).mode & 0o100, 'double-clickable');
  assert.match(fs.readFileSync(path.join(root, '.gitignore'), 'utf8'), /^\.electron-cache\/$/m);
});
