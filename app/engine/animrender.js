// (1.21) Animations made as web pages, drawn by Reel a frame at a time. A HyperFrames scene (HTML with data-start /
// data-duration clips and a paused animation timeline on window.__timelines), or any page whose animation can be
// paused and moved to a time (CSS animations, Web Animations). Reel is Chromium, so it draws the page itself, in a
// hidden see-through window that draws off screen: no Node, Chrome or FFmpeg to install. The frames are PNGs that keep
// the page's see-through parts, so the animation sits over the video like any graphic.
//
// The scene's folder is copied in beside its frames (scene/), so a project has what each animation was made from.
'use strict';
const fs = require('fs');
const path = require('path');

/** The scene's folder, copied: skipping node_modules, .git, hidden files and render output; refused when it's huge. */
async function copyScene(from, to) {
  let n = 0, bytes = 0;
  const walk = async (a, b) => {
    await fs.promises.mkdir(b, { recursive: true });
    for (const d of await fs.promises.readdir(a, { withFileTypes: true })) {
      if (d.name.startsWith('.') || d.name === 'node_modules' || d.name === 'renders' || d.name === 'out') continue;
      const x = path.join(a, d.name), y = path.join(b, d.name);
      if (d.isDirectory()) await walk(x, y);
      else if (d.isFile()) {
        const st = await fs.promises.stat(x);
        n++; bytes += st.size;
        if (n > 2000 || bytes > 400 * 1024 ** 2) throw new Error('That folder is too big to be one animation. Put the animation’s file in a folder of its own, then try again.');
        await fs.promises.copyFile(x, y, fs.constants.COPYFILE_FICLONE);
      }
    }
  };
  await walk(from, to);
}

// What the page says about itself: its size, and how long its animation is (the longest of its timelines, its CSS and
// Web animations, and its clips' data-start + data-duration).
const PROBE = `(() => {
  const root = document.querySelector('[data-composition-id]') || document.getElementById('stage') || document.body;
  const num = (v, d) => { const n = parseFloat(v); return Number.isFinite(n) && n > 0 ? n : d; };
  const box = root.getBoundingClientRect();
  const w = num(root.dataset.width, 0) || Math.round(box.width) || 1920;
  const h = num(root.dataset.height, 0) || Math.round(box.height) || 1080;
  let dur = num(root.dataset.duration, 0);
  for (const el of document.querySelectorAll('[data-start][data-duration]')) dur = Math.max(dur, (parseFloat(el.dataset.start) || 0) + num(el.dataset.duration, 0));
  const tls = window.__timelines ? Object.values(window.__timelines) : [];
  for (const tl of tls) { try { dur = Math.max(dur, typeof tl.duration === 'function' ? tl.duration() : 0); } catch { /* not a timeline */ } }
  for (const a of document.getAnimations()) { try { const t = a.effect.getComputedTiming(); if (Number.isFinite(t.endTime)) dur = Math.max(dur, t.endTime / 1000); } catch { /* endless */ } }
  return { w: Math.round(w), h: Math.round(h), duration: dur, timelines: tls.length, animations: document.getAnimations().length,
    title: String(root.dataset.compositionId || document.title || '').slice(0, 80) };
})()`;
// A ready-made animation's words and colours (1.21): its fields are listed in <script type="application/json"
// id="reel-fields"> ({ key: { label, value, type } }); each value goes into the elements marked data-field="key" (as
// their words) and into the CSS variable --key (colours, sizes), then the page's own window.__reelApply(fields) runs
// (splitting a headline into words, say). Returns the fields as they are, with their labels, for the inspector.
const applyFields = values => `(() => {
  let defs = {};
  try { defs = JSON.parse(document.getElementById('reel-fields')?.textContent || '{}') || {}; } catch { defs = {}; }
  const given = ${JSON.stringify(values || {})}, out = {};
  for (const [k, d] of Object.entries(defs)) {
    if (!/^[a-z][a-z0-9]{0,23}$/i.test(k) || typeof d !== 'object' || !d) continue;
    const v = String(typeof given[k] === 'string' ? given[k] : d.value ?? '').slice(0, 300);
    out[k] = { label: String(d.label || k).slice(0, 40), type: d.type === 'color' ? 'color' : d.type === 'lines' ? 'lines' : 'text', value: v };
    for (const el of document.querySelectorAll('[data-field="' + k + '"]')) el.textContent = v;
    document.documentElement.style.setProperty('--' + k, v);
  }
  try { if (typeof window.__reelApply === 'function') window.__reelApply(Object.fromEntries(Object.entries(out).map(([k, f]) => [k, f.value]))); } catch { /* its own */ }
  return out;
})()`;
// Moves everything to time t, then waits for the picture of it to be drawn.
const SEEK = `window.__reelSeek = t => {
  for (const tl of Object.values(window.__timelines || {})) {
    try { tl.pause(); if (typeof tl.seek === 'function') tl.seek(t, false); else if (typeof tl.time === 'function') tl.time(t); } catch { /* not a timeline */ }
  }
  for (const a of document.getAnimations()) { try { a.pause(); a.currentTime = t * 1000; } catch { /* */ } }
  for (const el of document.querySelectorAll('.clip[data-start]')) {
    const s = parseFloat(el.dataset.start) || 0, d = parseFloat(el.dataset.duration);
    el.style.visibility = t >= s && (!(d > 0) || t < s + d) ? '' : 'hidden';
  }
  return new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true))));
}; true`;

/**
 * Draws the scene at `page` into dir/frames (00001.png…), the scene copied to dir/scene. electron: { BrowserWindow,
 * session }. opts: fps (≤ 60), job ({ cancelled }), progress(v). → { name, title, w, h, fps, count, duration, from }.
 */
async function renderScene(electron, page, dir, { fps = 30, job = {}, progress = () => {}, maxSeconds = 120, fields = null } = {}) {
  const { BrowserWindow, session } = electron;
  const src = path.join(dir, 'scene'), out = path.join(dir, 'frames');
  await copyScene(path.dirname(page), src);
  await fs.promises.mkdir(out, { recursive: true });
  // a hidden, see-through window that draws off screen; no Node, nothing it may ask for, nowhere to go
  const ses = session.fromPartition('reel-anim');
  ses.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
  const w = new BrowserWindow({ show: false, width: 1920, height: 1080, frame: false, transparent: true, backgroundColor: '#00000000', useContentSize: true, paintWhenInitiallyHidden: true,
    webPreferences: { offscreen: true, sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, session: ses, spellcheck: false } });
  try {
    const wc = w.webContents;
    wc.setWindowOpenHandler(() => ({ action: 'deny' }));
    wc.on('will-navigate', e => e.preventDefault());
    let last = null, seq = 0;
    wc.on('paint', (_e, _dirty, image) => { last = image; seq++; });
    wc.setFrameRate(60);
    progress({ stage: 'opening the page' });
    await w.loadFile(path.join(src, path.basename(page)));
    // (a hidden window may not have started drawing: ask it to, explicitly)
    try { if (typeof wc.isPainting === 'function' && !wc.isPainting()) wc.startPainting(); } catch { /* fine */ }
    const used = await wc.executeJavaScript(applyFields(fields));
    await wc.executeJavaScript('document.fonts ? document.fonts.ready.then(() => true) : true');
    const info = await wc.executeJavaScript(PROBE);
    if (!(info.duration > 0)) throw new Error('That file doesn’t move: there’s no animation in it for Reel to draw.');
    // its size, at most 4K (made smaller to fit, the page zoomed to match)
    const scale = Math.min(1, 3840 / info.w, 2160 / info.h);
    const W = Math.max(2, Math.round(info.w * scale)), H = Math.max(2, Math.round(info.h * scale));
    w.setContentSize(W, H); wc.setZoomFactor(scale);
    const rate = Math.max(1, Math.min(60, Number(fps) || 30)), duration = Math.min(maxSeconds, info.duration);
    const count = Math.max(1, Math.round(duration * rate));
    await wc.executeJavaScript(SEEK);
    // its first picture can take a while (a slower Mac, the graphics waking up): up to 3 s, nudging it to draw
    for (let k = 0; k < 300 && !last; k++) { if (k % 20 === 0) wc.invalidate(); await new Promise(res => setTimeout(res, 10)); }
    let snaps = 0;
    for (let i = 0; i < count; i++) {
      if (job.cancelled) throw new Error('Cancelled');
      const before = seq;
      await wc.executeJavaScript(`window.__reelSeek(${(i / rate).toFixed(6)})`);
      wc.invalidate();
      // the next picture it draws (or, when nothing changed, the one it has)
      for (let k = 0; k < 50 && seq === before; k++) await new Promise(res => setTimeout(res, 10));
      let img = last;
      // no picture sent: take one of the page as it is now (slower, the same picture)
      if (!img || img.isEmpty()) { try { img = await wc.capturePage(); snaps++; } catch { img = null; } }
      if (!img || img.isEmpty()) {
        const why = `pictures sent: ${seq}, drawing: ${typeof wc.isPainting === 'function' ? wc.isPainting() : '?'}, size ${W}×${H}, Electron ${process.versions.electron}`;
        throw new Error(`The animation window didn’t draw anything (${why}). Please send this message to the developer.`);
      }
      const sz = img.getSize();
      if (sz.width !== W || sz.height !== H) img = img.resize({ width: W, height: H, quality: 'best' });
      await fs.promises.writeFile(path.join(out, String(i + 1).padStart(5, '0') + '.png'), img.toPNG());
      if (i % 5 === 0 || i === count - 1) progress({ stage: 'drawing', done: i + 1, total: count });
    }
    return { name: path.basename(page, path.extname(page)), title: info.title, w: W, h: H, fps: rate, count, duration: count / rate, from: path.basename(page), fields: used, made: Date.now() };
  } finally {
    if (!w.isDestroyed()) w.destroy();
  }
}

module.exports = { renderScene, copyScene, applyFields, PROBE, SEEK };
