// (1.19) The model downloader (the writer's Qwen models, FLUX): a download that fails halfway, one started twice, one
// stopped, and that a half-downloaded model is never taken for a ready one. A fake Python stands in for
// huggingface_hub, laying files out the way a real Hugging Face cache does (snapshots/<rev>/ linking into blobs/).
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'reel-ai-'));
const HUB = path.join(HOME, '.cache', 'huggingface', 'hub');
const REPO = 'Qwen/Qwen2.5-1.5B-Instruct';
const repoDir = path.join(HUB, 'models--Qwen--Qwen2.5-1.5B-Instruct');
const mode = m => fs.writeFileSync(path.join(HOME, 'fetch-mode'), m);
let ai;
before(() => {
  for (const k of ['HF_HUB_CACHE', 'HF_HOME', 'XDG_CACHE_HOME', 'PROTOART_HOME']) delete process.env[k];
  process.env.HOME = HOME;
  fs.mkdirSync(HUB, { recursive: true });
  // Protoart Studio's Python, faked: a shell script doing what reel_fetch.py does, as the mode file says
  const py = path.join(HOME, 'ProtoartStudio', 'backend', '.venv', 'bin', 'python');
  fs.mkdirSync(path.dirname(py), { recursive: true });
  fs.writeFileSync(py, `#!/bin/bash
# args: -I reel_fetch.py <hub> <repo> <rev>
hub="$3"; d="$hub/models--Qwen--Qwen2.5-1.5B-Instruct"; s="$d/snapshots/abc123"
mkdir -p "$s" "$d/blobs" "$d/refs"; echo -n abc123 > "$d/refs/main"
echo '{}' > "$d/blobs/cfg"; ln -sf ../../blobs/cfg "$s/config.json"
echo "$$" > "$HOME/fetch-pid"
case "$(cat "$HOME/fetch-mode")" in
  fail) head -c 2000 /dev/zero > "$d/blobs/w.incomplete"; echo '{"type":"error","msg":"ConnectionError: the network went away"}'; exit 1 ;;
  hang) sleep 30; exit 1 ;;
  *) head -c 3000 /dev/zero > "$d/blobs/w"; ln -sf ../../blobs/w "$s/model.safetensors"; echo '{"type":"fetched","path":"'"$s"'"}' ;;
esac
`, { mode: 0o755 });
  process.env.REEL_TEST_TEXT_PYTHON = py;
  process.env.REEL_TEST_RAM_GB = '16'; // whatever this machine has // not Protoart Studio's real one, if this Mac has it
  ai = createRequire(import.meta.url)('../app/engine/ai.js');
});
const events = [];
const onEvent = e => events.push(e);

test('a download that fails halfway says why, leaves the model not ready, and can be tried again', async () => {
  mode('fail');
  await assert.rejects(ai.setupWriter('small', onEvent), /Download failed: ConnectionError: the network went away/);
  assert.equal(ai.writerStatus().models.small.ready, false, 'config.json alone (no weights) is not a ready model');
  // nothing left running or locked: a second try starts
  mode('ok');
  assert.deepEqual(await ai.setupWriter('small', onEvent), { ok: true });
  assert.equal(ai.writerStatus().models.small.ready, true);
});

test('once it’s there, asking again downloads nothing', async () => {
  fs.rmSync(path.join(HOME, 'fetch-pid'), { force: true });
  assert.deepEqual(await ai.setupWriter('small', onEvent), { ok: true });
  assert.equal(fs.existsSync(path.join(HOME, 'fetch-pid')), false, 'no download was started');
});

test('started twice, the second is refused (one copy downloading, never two)', async () => {
  fs.rmSync(repoDir, { recursive: true, force: true });
  mode('hang');
  const first = ai.setupWriter('small', onEvent);
  await new Promise(r => setTimeout(r, 300));
  await assert.rejects(ai.setupWriter('small', onEvent), /Already downloading/);
  ai.cancelWriterSetup(); // and stopping it works, and frees it for later
  await assert.rejects(first, /Stopped/);
  mode('ok');
  assert.deepEqual(await ai.setupWriter('small', onEvent), { ok: true });
});

test('a model split into parts is ready only with every part', async () => {
  const s = path.join(HUB, 'models--Qwen--Qwen2.5-3B-Instruct', 'snapshots', 'r1');
  fs.mkdirSync(s, { recursive: true });
  fs.writeFileSync(path.join(s, 'config.json'), '{}');
  fs.writeFileSync(path.join(s, 'model.safetensors.index.json'), JSON.stringify({ weight_map: { a: 'model-00001-of-00002.safetensors', b: 'model-00002-of-00002.safetensors' } }));
  fs.writeFileSync(path.join(s, 'model-00001-of-00002.safetensors'), 'x');
  assert.equal(ai.writerStatus().models.medium.ready, false, 'one part of two is not ready');
  fs.writeFileSync(path.join(s, 'model-00002-of-00002.safetensors'), 'x');
  assert.equal(ai.writerStatus().models.medium.ready, true);
});
