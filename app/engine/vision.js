// (1.23) Screen reading: VisionPsy2-850M (Tether's QVAC, Apache-2.0), a small vision model that reads what's on a
// screen, run on this Mac by llama.cpp's server (MIT). Set up once by GET SCREEN READING: the model (Q4_K_M, ~580 MB
// with its vision part) from Hugging Face and llama.cpp's own build for Macs from GitHub, each checked against the
// checksum its host publishes before it's used. Then offline: the server listens only on this Mac (127.0.0.1, a
// random port and a key of its own), is started when a check needs it and stopped when it's been idle a while.
// Used by the Privacy check (private details on screen, to blur) and by naming rounds and chapters from the screen.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const net = require('net');
const { spawn, execFile } = require('child_process');

const MODEL_REPO = 'qvac/VisionPsy2-850M-GGUF';
const LM_FILE = /VisionPsy2-850M-q4_k_m-imat\.gguf$/i; // the card's "sweet spot": 464 MB, 68.62 against 68.98 unquantized
const MMPROJ_FILE = /^(?:.*\/)?mmproj-VisionPsy2-850M-q8\.gguf$/i;
const LLAMA_REPO = 'ggml-org/llama.cpp';
const IDLE_MS = 3 * 60 * 1000;
const UA = { 'User-Agent': 'ProtoArt-Reel' };

let root = null;
function setUserData(dir) { root = path.join(dir, 'Screen Reading'); }
const marker = () => path.join(root, 'installed.json');
function info() { try { const i = JSON.parse(fs.readFileSync(marker(), 'utf8')); return [i.server, i.model, i.mmproj].every(f => f && fs.existsSync(f)) ? i : null; } catch { return null; } }

let setupJob = null;
function status() {
  const i = info();
  return { ready: !!i, installing: !!setupJob, appleSilicon: process.arch === 'arm64', llama: i?.llama || null, model: i ? path.basename(i.model) : null, downloadMb: 700 };
}

/** fetch with a timeout and the host's own redirects (Hugging Face and GitHub hand files to their CDNs). */
async function get(url, signal, accept = 'application/json') {
  const r = await fetch(url, { headers: { ...UA, Accept: accept }, redirect: 'follow', signal });
  if (!r.ok) throw new Error(`${new URL(url).host} answered ${r.status}`);
  return r;
}

/** Downloads url to file, checking its SHA-256 as it comes; progress(bytes). */
async function download(url, file, sha256, size, signal, progress) {
  const r = await get(url, signal, 'application/octet-stream');
  const tmp = file + '.part';
  const out = fs.createWriteStream(tmp);
  const hash = crypto.createHash('sha256');
  let n = 0;
  try {
    for await (const chunk of r.body) {
      if (signal?.aborted) throw new Error('Cancelled');
      hash.update(chunk); n += chunk.length;
      if (!out.write(chunk)) await new Promise(res => out.once('drain', res));
      progress(n);
    }
    await new Promise((res, rej) => out.end(e => (e ? rej(e) : res())));
  } catch (e) { out.destroy(); await fs.promises.rm(tmp, { force: true }); throw e; }
  const got = hash.digest('hex');
  if (size && n !== size) { await fs.promises.rm(tmp, { force: true }); throw new Error(`${path.basename(file)}: the download was cut short`); }
  if (got !== sha256) { await fs.promises.rm(tmp, { force: true }); throw new Error(`${path.basename(file)} didn't match its published checksum: not used`); }
  await fs.promises.rename(tmp, file);
}

function findFile(dir, name, depth = 4) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isFile() && e.name === name) return p;
    if (e.isDirectory() && depth > 0) { const f = findFile(p, name, depth - 1); if (f) return f; }
  }
  return null;
}

/** GET SCREEN READING: downloads and checks everything; onEvent({ type: 'progress', text, f }) as it goes. */
async function setup(onEvent = () => {}) {
  if (setupJob) throw new Error('Already setting up');
  if (process.platform !== 'darwin') throw new Error('Screen reading runs on a Mac');
  const ctl = new AbortController();
  setupJob = ctl;
  const say = (text, f) => onEvent({ type: 'progress', what: 'vision', text, f });
  try {
    fs.mkdirSync(root, { recursive: true });
    // the model: the repo's current files, each with the SHA-256 Hugging Face keeps for it
    say('Looking up the model…', 0);
    const meta = await (await get(`https://huggingface.co/api/models/${MODEL_REPO}?blobs=true`, ctl.signal)).json();
    const sib = re => (meta.siblings || []).find(s => re.test(s.rfilename) && s.lfs?.sha256);
    const lm = sib(LM_FILE), mm = sib(MMPROJ_FILE);
    if (!lm || !mm || !/^[0-9a-f]{40}$/.test(meta.sha || '')) throw new Error('The model’s files weren’t where they should be on Hugging Face');
    // llama.cpp's own build for this Mac: the newest release, with the digest GitHub publishes for it
    say('Looking up llama.cpp…', 0);
    const rel = await (await get(`https://api.github.com/repos/${LLAMA_REPO}/releases/latest`, ctl.signal, 'application/vnd.github+json')).json();
    const arch = process.arch === 'arm64' ? 'arm64' : 'x64';
    const asset = (rel.assets || []).find(a => new RegExp(`-bin-macos-${arch}\\.(zip|tar\\.gz)$`).test(a.name) && /^sha256:[0-9a-f]{64}$/.test(a.digest || ''));
    if (!asset || !/^[\w.-]{1,40}$/.test(rel.tag_name || '')) throw new Error('llama.cpp’s Mac build (with its checksum) wasn’t found on GitHub');
    const total = lm.lfs.size + mm.lfs.size + asset.size;
    let before = 0;
    const prog = label => n => say(`Downloading ${label}… ${Math.round((before + n) / 1e6)} of ${Math.round(total / 1e6)} MB`, (before + n) / total);
    const models = path.join(root, 'models', meta.sha);
    fs.mkdirSync(models, { recursive: true });
    const lmFile = path.join(models, path.basename(lm.rfilename)), mmFile = path.join(models, path.basename(mm.rfilename));
    const fileUrl = f => `https://huggingface.co/${MODEL_REPO}/resolve/${meta.sha}/${f.split('/').map(encodeURIComponent).join('/')}`;
    if (!fs.existsSync(lmFile)) await download(fileUrl(lm.rfilename), lmFile, lm.lfs.sha256, lm.lfs.size, ctl.signal, prog('the model'));
    before += lm.lfs.size;
    if (!fs.existsSync(mmFile)) await download(fileUrl(mm.rfilename), mmFile, mm.lfs.sha256, mm.lfs.size, ctl.signal, prog('its vision part'));
    before += mm.lfs.size;
    const llamaDir = path.join(root, `llama-${rel.tag_name}`);
    let server = fs.existsSync(llamaDir) ? findFile(llamaDir, 'llama-server') : null;
    if (!server) {
      const arc = path.join(root, asset.name);
      await download(asset.browser_download_url, arc, asset.digest.slice(7), asset.size, ctl.signal, prog('llama.cpp'));
      say('Unpacking llama.cpp…', 0.99);
      fs.mkdirSync(llamaDir, { recursive: true });
      await new Promise((res, rej) => execFile('/usr/bin/tar', ['-xf', arc, '-C', llamaDir], e => (e ? rej(new Error('llama.cpp couldn’t be unpacked')) : res())));
      await fs.promises.rm(arc, { force: true });
      server = findFile(llamaDir, 'llama-server');
      if (!server) throw new Error('llama.cpp’s build had no server in it');
      fs.chmodSync(server, 0o755);
    }
    // older ones go
    for (const e of fs.readdirSync(root)) if (/^llama-/.test(e) && path.join(root, e) !== llamaDir) fs.rmSync(path.join(root, e), { recursive: true, force: true });
    fs.writeFileSync(marker(), JSON.stringify({ server, model: lmFile, mmproj: mmFile, llama: rel.tag_name, modelRevision: meta.sha, at: new Date().toISOString() }, null, 1));
    say('Screen reading is ready.', 1);
    return status();
  } catch (e) {
    if (ctl.signal.aborted) throw new Error('Cancelled');
    throw e;
  } finally { setupJob = null; }
}
function cancelSetup() { setupJob?.abort(); }

// ------------------------------------------------------------------ the server
let srv = null; // { proc, port, key, ready: Promise, idle }
const freePort = () => new Promise((res, rej) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); s.on('error', rej); });

async function start() {
  const i = info();
  if (!i) throw new Error('Set up screen reading first (GET SCREEN READING)');
  if (srv && !srv.dead) return srv.ready;
  const tries = [['--jinja', '--chat-template-kwargs', '{"enable_thinking":false}'], ['--jinja'], []]; // (an older or newer server may not know a flag)
  const s = { dead: false };
  srv = s;
  s.ready = (async () => {
    for (const extra of tries) {
      const port = await freePort(), key = crypto.randomBytes(24).toString('hex');
      const args = ['-m', i.model, '--mmproj', i.mmproj, '--host', '127.0.0.1', '--port', String(port), '--api-key', key, '-ngl', '99', '-c', '8192', '-np', '1', ...extra];
      const proc = spawn(i.server, args, { cwd: path.dirname(i.server), stdio: ['ignore', 'ignore', 'pipe'], env: { ...process.env, HOME: os.homedir() } });
      let tail = '', exited = false;
      proc.stderr.on('data', d => { tail = (tail + d).slice(-2000); });
      proc.on('exit', () => { exited = true; if (s.proc === proc) s.dead = true; });
      s.proc = proc; s.port = port; s.key = key;
      for (let k = 0; k < 600 && !exited; k++) { // up to a minute to load
        await new Promise(r => setTimeout(r, 100));
        try { const r = await fetch(`http://127.0.0.1:${port}/health`, { headers: { Authorization: `Bearer ${key}` } }); if (r.ok) { s.dead = false; touch(); return s; } } catch { /* not up yet */ }
      }
      try { proc.kill(); } catch { /* gone */ }
      if (!exited) throw new Error('Screen reading took too long to start');
      if (!/unknown|invalid|unrecognized/i.test(tail)) throw new Error(`Screen reading couldn’t start: ${tail.split('\n').filter(Boolean).slice(-2).join(' ').slice(0, 300)}`);
    }
    throw new Error('Screen reading couldn’t start');
  })();
  s.ready.catch(() => { s.dead = true; if (srv === s) srv = null; });
  return s.ready;
}
function touch() { if (!srv) return; clearTimeout(srv.idle); srv.idle = setTimeout(stop, IDLE_MS); }
function stop() { if (!srv) return; clearTimeout(srv.idle); try { srv.proc?.kill(); } catch { /* gone */ } srv = null; }

let queue = Promise.resolve();
/** What the model says about one picture (a JPEG or PNG), to prompt; at most maxTokens. One at a time. */
function ask(image, prompt, maxTokens = 300) {
  const job = queue.then(async () => {
    const s = await start();
    const b64 = Buffer.from(image).toString('base64');
    const mime = image[0] === 0x89 ? 'image/png' : 'image/jpeg';
    const r = await fetch(`http://127.0.0.1:${s.port}/v1/chat/completions`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.key}` },
      body: JSON.stringify({ messages: [{ role: 'user', content: [{ type: 'image_url', image_url: { url: `data:${mime};base64,${b64}` } }, { type: 'text', text: prompt }] }],
        temperature: 0, max_tokens: maxTokens, stream: false }),
    });
    touch();
    if (!r.ok) throw new Error(`Screen reading answered ${r.status}`);
    const j = await r.json();
    return String(j.choices?.[0]?.message?.content || '');
  });
  queue = job.catch(() => {});
  return job;
}

module.exports = { setUserData, status, setup, cancelSetup, ask, stop };
