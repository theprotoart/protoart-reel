// (1.19) The editor in a plain browser, for click-through tests: the renderer's own files served over http, and
// window.reel (what the preload gives it) replaced by a stand-in that answers every call. Nothing of the Mac's is
// touched. Needs Playwright; tests that use this are skipped when it isn't installed.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../app/renderer');
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json' };

export async function loadPlaywright() {
  try { return (await import('playwright')).chromium; } catch { /* not installed here */ }
  try { const { createRequire } = await import('node:module'); return createRequire(import.meta.url)('playwright').chromium; } catch { return null; }
}

/** A stand-in for window.reel: every function answers (null, or what `answers` says), and records its calls. */
function standIn(answers) {
  /* runs in the page */
  const calls = [];
  const fixed = Object.assign({
    recent: [], shortcutsGet: { menu: [], own: {} }, prefsGet: {}, sandboxed: true,
  }, answers);
  window.__calls = calls;
  window.__answers = fixed;
  window.reel = new Proxy({}, {
    get(_t, name) {
      if (name === 'sandboxed') return true;
      if (typeof name !== 'string') return undefined;
      if (/^on[A-Z]/.test(name)) return () => () => {};
      return (...args) => {
        calls.push([name, args]);
        if (window.__fnAnswers && window.__fnAnswers.includes(name)) return window.__answerFn(name, args); // answered by the test
        const a = window.__answers[name];
        return Promise.resolve(a ?? null);
      };
    },
  });
}

export async function openEditor(chromium, { answers = {}, doc = null, size = { width: 1600, height: 1000 }, layout = 'classic', ownWindows = false } = {}) {
  const srv = http.createServer((q, r) => {
    const u = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    const f = path.join(ROOT, u === '/' ? 'index.html' : u);
    if (!f.startsWith(ROOT)) { r.writeHead(403); r.end(); return; }
    fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(d); });
  });
  await new Promise(res => srv.listen(0, '127.0.0.1', res));
  let browser;
  try { browser = await chromium.launch({ timeout: 30000 }); } catch (e) { srv.close(); throw e; }
  const page = await browser.newPage({ viewport: size });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  // answers that are functions run in the test (a page can't be handed a function)
  const fns = Object.fromEntries(Object.entries(answers).filter(([, v]) => typeof v === 'function'));
  const plain = Object.fromEntries(Object.entries(answers).filter(([, v]) => typeof v !== 'function'));
  await page.exposeFunction('__answerFn', (name, args) => fns[name](...args));
  await page.addInitScript(names => { window.__fnAnswers = names; }, Object.keys(fns));
  await page.addInitScript(standIn, plain);
  // (the dialogs that open in a window of their own, Export: in the page here, where the tests can reach them;
  // a test that wants the window sets ownWindows: true)
  if (!ownWindows) await page.addInitScript(() => { window.__inlineWindows = true; });
  // (most tests drive the classic layout; a new user gets the new one: layout: null for that)
  if (layout) await page.addInitScript(l => { if (!sessionStorage.getItem('__laid')) { localStorage.setItem('reel.layout', l); sessionStorage.setItem('__laid', '1'); } }, layout);
  page.setDefaultTimeout(20000);
  await page.goto(`http://127.0.0.1:${srv.address().port}/`);
  await page.waitForFunction(() => window.app && document.readyState === 'complete');
  if (doc) {
    await page.evaluate(d => window.app.open(Promise.resolve({ token: 'test-token', name: d.name, doc: d })), doc);
    await page.waitForFunction(() => !!window.app.doc);
    await page.waitForTimeout(300);
  }
  const close = async () => { await browser.close(); await new Promise(res => srv.close(res)); };
  return { page, errors, close, calls: () => page.evaluate(() => window.__calls.map(c => c[0])) };
}

/** A small project: an image clip and a video clip on two tracks. */
export function testDoc() {
  return {
    app: 'ProtoArt Reel', version: 1, name: 'UI test',
    canvas: { width: 1920, height: 1080, fps: 30, background: '#000000' },
    media: [
      { id: 'mimg', file: 'apple.png', name: 'apple', kind: 'image', width: 1024, height: 1024, duration: 5 },
      { id: 'mvid', file: 'screen.mp4', name: 'Screen', kind: 'video', width: 1920, height: 1080, duration: 30, hasAudio: true },
    ],
    tracks: [{ id: 't1', name: 'Track 1' }, { id: 't2', name: 'Track 2' }, { id: 't3', name: 'Track 3' }],
    clips: [
      { id: 'cimg', type: 'media', media: 'mimg', track: 't1', start: 2, duration: 4, in: 0 },
      { id: 'cvid', type: 'media', media: 'mvid', track: 't2', start: 0, duration: 20, in: 0 },
    ],
    markers: [{ id: 'mk1', t: 8, name: 'Marker 1' }], thumbnail: null, created: 0,
  };
}
