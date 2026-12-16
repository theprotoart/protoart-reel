// (1.21) Animations made as web pages (engine/animrender.js, lib/animframes.js): what Reel reads from a scene (its
// size and length), moving it to an exact moment (a HyperFrames-style paused timeline, CSS animations), the scene's
// folder copied, frames looked up and kept, the graphic drawing the frame for its moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { loadPlaywright } from './ui/harness.mjs';
import { animFrame, animKey, parseAnimKey, animsAt, animFile, FrameCache } from '../app/renderer/lib/animframes.js';
import { ELEMENTS, drawElement, elementBox } from '../app/renderer/lib/elements.js';

const require = createRequire(import.meta.url);
const { PROBE, SEEK, copyScene, applyFields } = require('../app/engine/animrender.js');
const here = path.dirname(fileURLToPath(import.meta.url));

test('the frame for a moment: held at the end, or round again when it loops', () => {
  const e = { count: 60, fps: 30 };
  assert.equal(animFrame(e, 0), 0);
  assert.equal(animFrame(e, 1), 30);
  assert.equal(animFrame(e, 1.99), 59);
  assert.equal(animFrame(e, 5), 59, 'held');
  assert.equal(animFrame({ ...e, loop: true }, 2.5), 15, 'round again');
  assert.equal(animFrame({ count: 0 }, 3), 0);
  assert.equal(animFile(0), '00001.png');
  assert.deepEqual(parseAnimKey(animKey('anim-abc123', 7)), { id: 'anim-abc123', i: 7 });
  assert.equal(parseAnimKey('anim:../x:1'), null, 'nothing but an animation id');
  const doc = { clips: [{ id: 'a', type: 'element', start: 2, duration: 2, element: { kind: 'htmlAnim', animId: 'anim-abc123', count: 60, fps: 30 } }, { id: 'b', type: 'element', start: 0, duration: 9, element: { kind: 'burst' } }] };
  assert.deepEqual(animsAt(doc, 3).map(x => [x.id, x.i]), [['anim-abc123', 30]]);
  assert.equal(animsAt(doc, 1).length, 0);
});

test('frames: waited for when exporting, the last one shown while the next loads, only a few kept', async () => {
  const loads = [], closed = [];
  const cache = new FrameCache((id, i) => { loads.push(i); return { id, i }; }, { keep: 3, ahead: 0, close: v => closed.push(v.i) });
  assert.equal(cache.get(animKey('anim-abc123', 5)), null, 'not loaded yet');
  await cache.ensure([{ id: 'anim-abc123', i: 5 }]);
  assert.equal(cache.get(animKey('anim-abc123', 5)).i, 5);
  assert.equal(cache.get(animKey('anim-abc123', 8)).i, 5, 'the nearest earlier one while 8 loads');
  await cache.ensure([6, 7, 8].map(i => ({ id: 'anim-abc123', i })));
  assert.ok(cache.ready.size <= 3 && closed.length >= 1, 'old frames let go');
});

test('the graphic: the frame for its moment, filling the frame at 100%, sized by the scene', () => {
  const drawn = [];
  const ctx = new Proxy({}, { get: (t, k) => (k === 'drawImage' ? (...a) => drawn.push(a) : k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
  const el = { kind: 'htmlAnim', animId: 'anim-abc123', count: 60, fps: 30, w: 1920, h: 1080 };
  const asked = [];
  drawElement(ctx, el, { x: 0.5, y: 0.5, scale: 1 }, 1.5, 2, 1920, 1080, k => { asked.push(k); return { width: 1920, height: 1080 }; });
  assert.deepEqual(asked, [animKey('anim-abc123', 45)]);
  assert.deepEqual(drawn[0].slice(1), [-960, -540, 1920, 1080]);
  // a square scene: a square box
  const b = elementBox({ ...el, w: 1080, h: 1080 }, { scale: 1 }, 1920, 1080);
  assert.equal(Math.round(b.w), 1080);
  assert.ok(ELEMENTS.htmlAnim.hidden, 'not in the pickers: it comes from Import an animation');
});

test('the scene’s folder is copied, without node_modules or hidden files', async () => {
  const a = fs.mkdtempSync(path.join(os.tmpdir(), 'scene-')), b = fs.mkdtempSync(path.join(os.tmpdir(), 'copy-'));
  fs.writeFileSync(path.join(a, 'index.html'), '<html></html>');
  fs.mkdirSync(path.join(a, 'assets')); fs.writeFileSync(path.join(a, 'assets', 'logo.svg'), '<svg/>');
  fs.mkdirSync(path.join(a, 'node_modules')); fs.writeFileSync(path.join(a, 'node_modules', 'x.js'), '');
  fs.writeFileSync(path.join(a, '.env'), 'SECRET=1');
  await copyScene(a, path.join(b, 'scene'));
  assert.ok(fs.existsSync(path.join(b, 'scene', 'index.html')) && fs.existsSync(path.join(b, 'scene', 'assets', 'logo.svg')));
  assert.ok(!fs.existsSync(path.join(b, 'scene', 'node_modules')) && !fs.existsSync(path.join(b, 'scene', '.env')));
  fs.rmSync(a, { recursive: true, force: true }); fs.rmSync(b, { recursive: true, force: true });
});

// the page side, in Chromium (what Reel's hidden window runs): its size and length read, and moved to exact moments
let chromium = null, why = '';
try { chromium = await loadPlaywright(); } catch (e) { why = e.message; }
test('a scene read and moved to exact moments (a paused timeline; CSS animations), see-through where the page is', { skip: chromium ? false : why || 'no browser' }, async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage();
    // a HyperFrames-style scene: a paused timeline on window.__timelines and a clip with data-start / data-duration
    await p.goto('file://' + path.join(here, 'fixtures', 'anim-timeline', 'index.html'));
    const info = await p.evaluate(PROBE);
    assert.deepEqual([info.w, info.h, info.duration, info.timelines], [400, 200, 2, 1]);
    await p.evaluate(SEEK);
    await p.evaluate('window.__reelSeek(1)');
    assert.equal(await p.evaluate(() => document.getElementById('box').style.left), '150px', 'halfway at 1 s');
    await p.evaluate('window.__reelSeek(2.5)');
    assert.equal(await p.evaluate(() => getComputedStyle(document.getElementById('box')).visibility), 'hidden', 'its clip is over');
    // CSS animations: the tag slides in, the arrow draws itself
    await p.goto('file://' + path.join(here, 'fixtures', 'anim-css', 'index.html'));
    const css = await p.evaluate(PROBE);
    assert.deepEqual([css.w, css.h, css.title], [640, 360, 'step-3']);
    assert.ok(Math.abs(css.duration - 1.4) < 0.01, `the arrow ends at 1.4 s (${css.duration})`);
    await p.evaluate(SEEK);
    await p.setViewportSize({ width: 640, height: 360 });
    const shot = async t => { await p.evaluate(`window.__reelSeek(${t})`); return p.screenshot({ omitBackground: true }); };
    const [a, c] = [await shot(0), await shot(1.4)];
    assert.notDeepEqual(a, c, 'the start and the end differ');
    const offset = await p.evaluate(() => getComputedStyle(document.querySelector('path')).strokeDashoffset);
    assert.equal(parseFloat(offset), 0, 'the arrow fully drawn at its end');
    // see-through: a PNG with an alpha channel whose corner is clear
    const alpha = await p.evaluate(async b64 => {
      const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode();
      const cv = document.createElement('canvas'); cv.width = 640; cv.height = 360; const g = cv.getContext('2d'); g.drawImage(im, 0, 0);
      return [g.getImageData(620, 340, 1, 1).data[3], g.getImageData(100, 95, 1, 1).data[3]];
    }, c.toString('base64'));
    assert.deepEqual(alpha, [0, 255], 'clear where the page is empty, solid on the tag');
  } finally { await b.close(); }
});

test('every ready-made animation: its words go in, it has a length, it can be seen, and it has its picture', { skip: chromium ? false : why || 'no browser' }, async () => {
  const lib = path.join(here, '..', 'app', 'assets', 'animations');
  const ids = fs.readdirSync(lib).filter(d => fs.statSync(path.join(lib, d)).isDirectory());
  assert.ok(ids.length >= 6, 'six to start');
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
    for (const id of ids) {
      const html = fs.readFileSync(path.join(lib, id, 'index.html'), 'utf8');
      assert.ok(fs.existsSync(path.join(lib, id, 'poster.jpg')), `${id}: its picture`);
      assert.match(html, /<meta name="description" content="[^"]{10,}">/, `${id}: a description for its tile`);
      assert.doesNotMatch(html, /<script[^>]+src=|gsap|https?:\/\//i, `${id}: nothing fetched, no GSAP`);
      await p.goto('file://' + path.join(lib, id, 'index.html'));
      const made = await p.evaluate(applyFields(null));
      const keys = Object.keys(made).filter(k => made[k].type !== 'color');
      assert.ok(keys.length && made.color?.type === 'color', `${id}: words and a colour to change`);
      // new words, a new colour: they're on the page
      await p.goto('file://' + path.join(lib, id, 'index.html'));
      await p.evaluate(applyFields({ [keys[0]]: 'Zebra quartz', color: '#00ff00' }));
      assert.match(await p.evaluate(() => document.body.innerText), /Zebra\s*quartz/i, `${id}: the new words`);
      assert.equal(await p.evaluate(() => getComputedStyle(document.getElementById('stage')).getPropertyValue('--color').trim()), '#00ff00', `${id}: the new colour`);
      const info = await p.evaluate(PROBE);
      assert.deepEqual([info.w, info.h], [1920, 1080], id);
      assert.ok(info.duration > 0.5 && info.duration < 10, `${id}: ${info.duration} s`);
      await p.evaluate(SEEK); await p.evaluate(`window.__reelSeek(${info.duration})`);
      const shot = await p.screenshot({ omitBackground: true });
      const solid = await p.evaluate(async b64 => {
        const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode();
        const cv = document.createElement('canvas'); cv.width = 480; cv.height = 270; const g = cv.getContext('2d'); g.drawImage(im, 0, 0, 480, 270);
        const d = g.getImageData(0, 0, 480, 270).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 200) n++;
        return [n / (480 * 270), d[3]];
      }, shot.toString('base64'));
      assert.ok(solid[0] > 0.003 && solid[0] < 0.5, `${id}: something to see, and see-through round it (${solid[0]})`);
      assert.equal(solid[1], 0, `${id}: the corner is clear`);
    }
  } finally { await b.close(); }
});
