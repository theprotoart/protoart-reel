// (1.19) Click-through tests of the editor itself: the real page, in a plain browser, with a stand-in for the Mac side.
// They catch what the maths tests can't: a control that vanished, a menu that does nothing, a panel that won't open.
// Skipped where Playwright isn't installed (it's on the build machine, not needed to run Reel).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { loadPlaywright, openEditor, testDoc } from './ui/harness.mjs';

const chromium = await loadPlaywright();
const skip = chromium ? false : 'Playwright isn’t installed';
let E, why = skip;
before(async () => { if (chromium) E = await openEditor(chromium, { doc: testDoc(), answers: {
  // two minutes of speech: a sentence every 6 s, some with a hook
  speechTranscribe: () => ({ onDevice: true, words: Array.from({ length: 20 }, (_, k) => (k % 4 === 1 ? 'Here is the biggest mistake people make with light.' : 'And then we just carry on with the rest of it.').split(' ').map((w, j) => [k * 6 + j * 0.35, 0.3, w, 1])).flat() }), // [start, length, word, confidence], as the helper sends them
  writeJson: () => 'words.json',
  aiWriterStatus: { python: false, models: {} },
  shortcutsGet: { menu: [{ cmd: 'export', label: 'Export…', menu: 'File', def: 'Command+E' }, { cmd: 'settings', label: 'Settings…', menu: 'ProtoArt Reel', def: 'Command+,' }], own: {} },
  ...(() => { const tags = {}; const poses = Array.from({ length: 4 }, (_, i) => ({ id: 'p00' + (i + 1), file: 'x.webp', thumb: 'x.webp', w: 100, h: 120, cats: ['happy'] }));
    const all = () => poses.map(q => ({ ...q, ...(tags[q.id] || {}) }));
    return { charList: () => [{ id: 'protoart', name: 'The ProtoArt', builtIn: true, poses: all().filter(q => !q.hidden), hidden: all().filter(q => q.hidden) }],
      charTag: (id, pose, t) => { tags[pose] = t; return true; },
      charAddPoses: () => { poses.push({ id: 'u001', file: 'x.webp', thumb: 'x.webp', w: 100, h: 120, cats: [] }); return ['u001']; },
      charDeletePose: (id, pose) => { poses.splice(poses.findIndex(q => q.id === pose), 1); return true; } }; })(),
  permissions: { screen: 'granted', microphone: 'granted', camera: 'granted' }, sources: [], askAccess: true,
  animTemplates: [{ id: 'step-title', name: 'Step title', order: 1, loop: false, hint: 'A step number and its title slide in.' }, { id: 'pulse-ring', name: 'Look here (pulsing)', order: 4, loop: true, hint: 'Rings pulse out.' }],
  animMake: (() => { let n = 0; return (token, job, o) => { n++; const title = o.fields?.title ?? 'Pick the sampler';
    return { id: 'anim-' + String(n).padStart(12, '0'), name: 'index', title: 'Step title', w: 1920, h: 1080, fps: 30, count: 44, duration: 44 / 30, from: 'index.html', template: o.template,
      fields: { step: { label: 'Step', value: o.fields?.step ?? 'STEP 3' }, title: { label: 'Title', value: title }, color: { label: 'Colour', type: 'color', value: o.fields?.color ?? '#ffb02a' } } }; }; })(),
  animImport: { id: 'anim-abc123def456', name: 'index', title: 'step-3', w: 640, h: 360, fps: 30, count: 42, duration: 1.4, from: 'index.html' },
  cutoutMake: (() => { let n = 0; return () => { n++; const f = n === 1 ? 'apple cut out' : `apple cut out ${n}`; return { file: `${f}.png`, name: f, kind: 'image', width: 1024, height: 1024, duration: 5 }; }; })(),
} }).catch(e => { why = `the browser for these tests couldn’t start (${String(e.message).split('\n')[0]})`; return null; }); }, { timeout: 90000 });
after(async () => { if (E) await E.close(); });
const select = id => E.page.evaluate(id => window.app.select([id], null), id);

test('the editor opens a project with no errors', { skip }, async t => {
  if (!E) return t.skip(why);
  assert.deepEqual(E.errors, []);
  assert.equal(await E.page.locator('.clip').count(), 2);
  assert.equal((await E.page.textContent('#doc-name')).trim(), 'UI test');
});

test('a name pasted from a web page or a chat stays plain amber words, on one line (1.24)', { skip }, async t => {
  if (!E) return t.skip(why);
  const P = E.page, n = P.locator('#doc-name'), was = await P.evaluate(() => window.app.doc.name);
  await n.click(); await P.keyboard.press('ControlOrMeta+a');
  await P.evaluate(() => { const dt = new DataTransfer(); dt.setData('text/html', '<span style="color:#111">Pasted name</span>'); dt.setData('text/plain', 'Pasted\nname');
    document.querySelector('#doc-name').dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); });
  assert.equal(await n.evaluate(e => e.children.length), 0);
  await P.keyboard.press('Enter');
  assert.equal(await P.evaluate(() => window.app.doc.name), 'Pasted name');
  await P.evaluate(w => { window.app.commit(d => { d.name = w; }); document.querySelector('#doc-name').textContent = w; }, was);
});

test('⌥-drag a clip: a copy stays where it was, and the clip goes where you drop it; ⌘Z takes the copy back (1.24)', { skip }, async t => {
  if (!E) return t.skip(why);
  const P = E.page;
  const c0 = await P.evaluate(() => { const c = window.app.doc.clips[0]; return { id: c.id, start: c.start, n: window.app.doc.clips.length }; });
  const box = await P.locator(`.clip[data-id="${c0.id}"]`).boundingBox();
  await P.keyboard.down('Alt');
  await P.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await P.mouse.down();
  await P.mouse.move(box.x + box.width / 2 + 160, box.y + box.height / 2, { steps: 8 }); await P.mouse.up();
  await P.keyboard.up('Alt');
  const after = await P.evaluate(id => { const d = window.app.doc; return { n: d.clips.length, moved: d.clips.find(c => c.id === id).start, left: d.clips.filter(c => c.id !== id).map(c => c.start) }; }, c0.id);
  assert.equal(after.n, c0.n + 1);
  assert.ok(after.moved > c0.start + 0.5, 'the clip went where it was dropped');
  assert.ok(after.left.some(st => Math.abs(st - c0.start) < 1e-6), 'a copy stayed where it was');
  await P.evaluate(() => window.app.undo());
  assert.equal(await P.evaluate(() => window.app.doc.clips.length), c0.n);
});

test('the search box finds commands by other apps’ words, and Return runs the first', { skip }, async t => {
  if (!E) return t.skip(why);
  await select('cimg');
  const q = E.page.locator('#help-q');
  await q.click(); await q.fill('green screen');
  await E.page.waitForSelector('.cmd-pop:not([hidden]) .cmd-row');
  const first = await E.page.locator('.cmd-row').first().textContent();
  assert.match(first, /Remove background/);
  assert.match(await E.page.locator('.cmd-row').last().textContent(), /Search the help for “green screen”/);
  await q.press('Enter');
  await E.page.waitForFunction(() => window.app.doc.clips.find(c => c.id === 'cimg').cutoutFrom === 'mimg');
  assert.ok((await E.calls()).includes('cutoutMake'));
  assert.equal(await E.page.locator('.cmd-pop').isHidden(), true);
});

test('menu commands are found by name, with their shortcut shown', { skip }, async t => {
  if (!E) return t.skip(why);
  const q = E.page.locator('#help-q');
  await q.click(); await q.fill('prefer');
  await E.page.waitForSelector('.cmd-pop:not([hidden]) .cmd-row');
  const row = E.page.locator('.cmd-row').first();
  assert.match(await row.textContent(), /Settings/);
  assert.equal(await row.locator('kbd').textContent(), '⌘,');
  await q.press('Escape');
  assert.equal(await q.inputValue(), '');
});

test('Remove background is right under a picture’s name on its Video tab, and turns off again', { skip }, async t => {
  if (!E) return t.skip(why);
  await select('cimg');
  await E.page.waitForSelector('.bg-remove .bg-switch');
  // right under the clip's name
  const titles = await E.page.locator('#inspector > .insp-section:not(.tab-hidden) > .engr').allTextContents();
  assert.match(titles[1], /Remove background/i, `sections: ${titles.join(' | ')}`);
  const sw = E.page.locator('.bg-switch');
  assert.equal(await sw.getAttribute('aria-checked'), 'true'); // turned on by the search test
  await sw.click();
  await E.page.waitForFunction(() => window.app.doc.clips.find(c => c.id === 'cimg').media === 'mimg');
  assert.equal(await E.page.locator('.bg-switch').getAttribute('aria-checked'), 'false');
  // Colour key: its controls right there
  await E.page.locator('.bg-way').nth(1).click();
  await E.page.waitForSelector('.bg-remove input[type=color]');
  assert.equal(await E.page.locator('.bg-switch').getAttribute('aria-checked'), 'true');
});

test('a cut-out picture can be refined: pinch or expand the edge, lasso a part out, box the object', { skip }, async t => {
  if (!E) return t.skip(why);
  await select('cimg');
  // back to Automatic (the earlier test left Colour key on)
  await E.page.locator('.bg-way').nth(0).click();
  await E.page.waitForFunction(() => !!window.app.doc.clips.find(c => c.id === 'cimg').cutoutFrom);
  await E.page.waitForSelector('.bg-remove .grow-range:not([disabled])');
  const last = () => E.page.evaluate(() => window.__calls.filter(c => c[0] === 'cutoutMake').pop()[1]);
  // the edge spread out 6 px: worked from the original again
  await E.page.locator('.grow-range').evaluate(r => { r.value = '6'; r.dispatchEvent(new Event('input')); r.dispatchEvent(new Event('change')); });
  await E.page.waitForFunction(() => window.app.doc.clips.find(c => c.id === 'cimg').cutout?.grow === 6);
  let [, file, opts] = await last();
  assert.equal(file, 'apple.png', 'always from the original picture');
  assert.equal(opts.grow, 6);
  // the preview shows the new file at once (it used to keep showing the first cut-out: same picture id)
  const shown = await E.page.evaluate(() => { const c = window.app.doc.clips.find(x => x.id === 'cimg'); const m = window.app.doc.media.find(x => x.id === c.media); return window.app.player._image(m).src; });
  assert.match(decodeURIComponent(shown), /cut out 2\.png/);
  // and double-clicking the slider puts it back to 0
  await E.page.locator('.grow-range').dblclick();
  await E.page.waitForFunction(() => !window.app.doc.clips.find(c => c.id === 'cimg').cutout?.grow);
  // a lasso round part of it, taken out
  await E.page.waitForSelector('.refine-row .tool:not([disabled])');
  await E.page.locator('.refine-row .tool', { hasText: 'Lasso: take out' }).click();
  await E.page.waitForSelector('.lasso-pad');
  const b = await E.page.locator('.lasso-pad').boundingBox();
  const at = (fx, fy) => [b.x + b.width * fx, b.y + b.height * fy];
  await E.page.mouse.move(...at(0.45, 0.4)); await E.page.mouse.down();
  for (const [x, y] of [[0.55, 0.4], [0.55, 0.6], [0.45, 0.6], [0.44, 0.42]]) await E.page.mouse.move(...at(x, y), { steps: 8 });
  await E.page.mouse.up();
  await E.page.waitForFunction(() => window.app.doc.clips.find(c => c.id === 'cimg').cutout?.remove?.length === 1);
  [, file, opts] = await last();
  assert.ok(!opts.grow, 'the edge back at 0 (double-clicked)');
  assert.ok(opts.remove[0].length >= 4 && opts.remove[0].every(([u, v]) => u >= 0 && u <= 1 && v >= 0 && v <= 1), 'the shape, on the picture');
  // and Start over clears the refinements
  await E.page.locator('.bg-remove .tool', { hasText: 'Start over' }).click();
  await E.page.waitForFunction(() => !window.app.doc.clips.find(c => c.id === 'cimg').cutout);
  // the cut-out is still one picture in the project, not one per change
  assert.equal(await E.page.evaluate(() => window.app.doc.media.filter(x => x.role === 'cutout').length), 1);
});

test('the colour key takes out more colours (⌖+) and keeps some (⌖−)', { skip }, async t => {
  if (!E) return t.skip(why);
  await select('cimg');
  await E.page.locator('.bg-way').nth(1).click();
  await E.page.waitForSelector('.bg-remove input[type=color]');
  await E.page.evaluate(() => { const k = window.app.doc.clips.find(c => c.id === 'cimg').filters.find(f => f.type === 'chroma'); k.more = ['#d4c8e2']; k.keep = ['#fafafa']; window.app.inspector.render(); });
  assert.equal(await E.page.locator('.key-chip.out').count(), 1);
  assert.equal(await E.page.locator('.key-chip.in').count(), 1);
  await E.page.locator('.key-chip.out').click(); // × drops it
  assert.equal(await E.page.evaluate(() => window.app.doc.clips.find(c => c.id === 'cimg').filters.find(f => f.type === 'chroma').more.length), 0);
});

test('a project name cleared and left keeps its name', { skip }, async t => {
  if (!E) return t.skip(why);
  const n = E.page.locator('#doc-name');
  await n.click();
  await E.page.evaluate(() => { const d = document.querySelector('#doc-name'); d.textContent = ''; });
  await E.page.locator('#stage').click({ position: { x: 5, y: 5 } });
  assert.equal((await n.textContent()).trim(), 'UI test');
  assert.equal(await E.page.evaluate(() => window.app.doc.name), 'UI test');
});

test('a marker can be dragged to a new time', { skip }, async t => {
  if (!E) return t.skip(why);
  const flag = E.page.locator('.marker-flag').first();
  const b = await flag.boundingBox();
  await E.page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await E.page.mouse.down();
  await E.page.mouse.move(b.x + b.width / 2 + 60, b.y + b.height / 2, { steps: 6 });
  await E.page.mouse.move(b.x + b.width / 2 + 120, b.y + b.height / 2, { steps: 6 });
  await E.page.mouse.up();
  const at = await E.page.evaluate(() => window.app.doc.markers[0].t);
  assert.ok(at > 8.2, `marker should have moved later, is at ${at}`);
});

test('every tool-bar button runs a command the editor knows', { skip }, async t => {
  if (!E) return t.skip(why);
  const cmds = await E.page.evaluate(() => [...new Set([...document.querySelectorAll('[data-cmd]')].map(b => b.dataset.cmd))]);
  const src = (await import('node:fs')).readFileSync(new URL('../app/renderer/app.js', import.meta.url), 'utf8');
  const unknown = cmds.filter(c => !src.includes(`case '${c}'`) && !/^label-|^remove-section:/.test(c));
  assert.deepEqual(unknown, [], 'buttons whose command nothing handles');
  assert.ok(cmds.includes('remove-background'));
});

test('Find Shorts lists the best moments, titled, and sends the ticked ones to the export batch as vertical shorts', { skip }, async t => {
  if (!E) return t.skip(why);
  await E.page.evaluate(() => { const d = window.app.doc; d.media.find(m => m.id === 'mvid').duration = 130; d.clips.find(c => c.id === 'cvid').duration = 120; window.app.renderAll?.(); });
  await E.page.evaluate(() => window.app.cmd('find-shorts'));
  await E.page.locator('.modal button', { hasText: 'Find shorts' }).click();
  await E.page.waitForFunction(() => document.querySelector('.short-card') || /enough|stood out|isn’t|can’t|no clip/i.test(document.querySelector('.shorts-dlg .note:last-of-type')?.textContent || ''), null, { timeout: 15000 }).catch(() => {});
  const st = await E.page.evaluate(() => [...document.querySelectorAll('.shorts-dlg p.note')].map(p => p.textContent).join(' | '));
  await E.page.waitForSelector('.short-card', { timeout: 2000 }).catch(() => { throw new Error('no cards: ' + st); });
  const n = await E.page.locator('.short-card').count();
  assert.ok(n >= 1 && n <= 5, `${n} shorts`);
  // the hook line opens the best one, and its title comes from it
  assert.match(await E.page.locator('.short-title').first().inputValue(), /biggest mistake/i);
  await E.page.locator('.modal button', { hasText: 'Export as vertical shorts' }).click();
  await E.page.waitForSelector('.batch-item');
  const items = await E.page.locator('.batch-item .bname').allTextContents();
  assert.equal(items.length, n);
  assert.match(items[0], /Short 1 · 1080×1920/);
  await E.page.keyboard.press('Escape');
});

test('the new layout: one Add list on the left, five quick tools over the picture, three next steps, and it switches back', { skip }, async t => {
  if (!E) return t.skip(why);
  const P = E.page;
  await P.click('#btn-layout');
  assert.equal(await P.evaluate(() => document.body.classList.contains('calm')), true);
  assert.equal(await P.locator('#calm-stages').count(), 0, 'no five steps across the top');
  assert.equal(await P.locator('#btn-close-project').isVisible(), false);
  for (const k of ['.calm-undo', '.calm-redo', '#calm-export', '#calm-record', '#calm-home']) assert.equal(await P.locator(k).isVisible(), true, k);
  assert.equal(await P.locator('#calm-home').textContent(), '‹ PROJECTS');
  assert.equal(await P.locator('#stage-wrap > .mk-toggle').first().isVisible(), false, 'the picture-edge buttons are in the quick tools and Add');
  assert.equal(await P.locator('#keypanel').isVisible(), false);
  // the quick tools: exactly five
  assert.deepEqual(await P.locator('#calm-quick .calm-rail-btn span').allTextContents(), ['Zoom', 'Highlight', 'Arrow', 'Text', 'Draw']);
  // Add: the seven kinds, and nothing else of the panel showing yet
  assert.deepEqual(await P.locator('#calm-add .add-cat:not(.add-half) .add-txt b').allTextContents(), ['Text', 'Animations', 'Graphics', 'Zoom & highlight', 'Your character', 'Music & sounds', 'Your videos & pictures']);
  assert.equal(await P.locator('#library .lib-list').isVisible(), false);
  // every tool the stages had is still one click away (Add or More tools)
  const all = await P.evaluate(async () => (await import('./calm.js')).STAGES.flatMap(x => x.tools.map(t => t[2])));
  await P.click('#calm-add [data-add="more"]');
  const more = await P.locator('#calm-add .calm-tool').evaluateAll(bs => bs.map(b => b.dataset.cmd));
  const fix = await P.evaluate(async () => (await import('./calm.js')).FIX.flatMap(f => f[5].map(t => t[2])));
  const viaAdd = ['export', 'titles', 'callouts-browser', 'characters', 'auto-zoom', 'dynamic-zoom', 'styles', 'transitions', 'film-cuts', ...fix];
  for (const c of ['auto-mix', 'sound', 'spectral', 'repair']) assert.ok(fix.includes(c), `${c} under Fix & finish`);
  for (const c of all) assert.ok(more.includes(c) || viaAdd.includes(c), `${c} is reachable`);
  for (const c of ['insert-callout', 'markup', 'frame-guide', 'toggle-layout']) assert.ok(more.includes(c), `${c} in More tools`);
  await P.click('#calm-add .add-back');
  // Sound: Auto mix and the Mixer, one click from Add; Repair: Check & repair
  await P.click('#calm-add [data-add="mix"]');
  assert.match(await P.locator('#calm-add').textContent(), /Auto mix.*Mixer.*Clean up the sound/s);
  await P.click('#calm-add .add-back');
  await P.click('#calm-add [data-add="repair"]');
  assert.match(await P.locator('#calm-add .add-title').textContent(), /Repair/);
  assert.match(await P.locator('#calm-add').textContent(), /Check & repair/);
  await P.click('#calm-add .add-back');
  // Zoom & highlight: its tools in the panel
  await P.click('#calm-add [data-add="zoom"]');
  assert.match(await P.locator('#calm-add').textContent(), /Smart zoom.*Magnify/s);
  await P.click('#calm-add .add-back');
  // videos & pictures: the media list, under ‹ ADD
  await P.click('#calm-add [data-add="media"]');
  assert.equal(await P.locator('#library .lib-list').isVisible(), true);
  await P.click('#calm-add .add-back');
  // nothing selected: three next steps, the rest behind a link
  await P.evaluate(() => window.app.select([], null));
  await P.waitForSelector('.calm-finish .calm-check');
  assert.equal(await P.locator('.calm-finish .calm-check').count(), 3);
  assert.equal(await P.locator('#inspector .insp-head').isVisible().catch(() => false), false, 'no tab header with nothing selected');
  await P.click('.calm-more-steps');
  await P.waitForFunction(() => document.querySelectorAll('.calm-finish .calm-check').length === 10); // (1.23: Record a voice-over, the Privacy check and Names from the screen too)
  await P.click('.calm-more-steps');
  // Arrow from the quick tools: a shape at the playhead
  const before = await P.evaluate(() => window.app.doc.clips.filter(c => c.type === 'shape').length);
  await P.click('#calm-quick [data-rail="arrow"]');
  await P.waitForFunction(n => window.app.doc.clips.filter(c => c.type === 'shape').length === n + 1, before);
  await P.evaluate(() => window.app.undo());
  // Your character: the poses fill the panel under ‹ ADD
  await P.click('#calm-add [data-add="char"]');
  await P.waitForSelector('.char-tile');
  assert.equal(await P.locator('#library .lib-tabs').isVisible(), false, 'no tab rows in the new layout');
  assert.match(await P.locator('#calm-add .add-title').textContent(), /Your character/);
  // a pose can be removed (right-click › Remove this pose) and brought back (⋯ › Removed poses)
  assert.equal(await P.locator('#library .lib-tabs').isVisible(), false, 'no tab rows in the new layout');
  const tiles = () => P.locator('#library .char-tile').count();
  assert.equal(await tiles(), 4);
  await P.locator('#library .char-tile').first().click({ button: 'right' });
  await P.locator('.modal button', { hasText: 'Remove this pose' }).click();
  await P.waitForFunction(() => document.querySelectorAll('#library .char-tile').length === 3);
  await P.click('#library .char-more');
  await P.locator('.pop-menu button', { hasText: 'Removed poses (1)' }).click();
  await P.locator('.modal button', { hasText: 'Bring them all back' }).click();
  await P.waitForFunction(() => document.querySelectorAll('#library .char-tile').length === 4);
  // + ADD POSES: the new one shows (under No category)
  await P.click('#library .char-add-poses');
  await P.waitForFunction(() => document.querySelectorAll('#library .char-tile').length === 1); // No category: just the new one
  // Delete for good (asks first)
  await P.locator('#library .char-tile').first().click({ button: 'right' });
  await P.locator('.modal button', { hasText: 'Delete for good' }).click();
  await P.locator('.modal button', { hasText: /^Delete$/ }).click();
  await P.waitForFunction(() => /All 4/.test(document.querySelector('#library .char-cats')?.textContent || ''));
  await P.click('#calm-add .add-back');
  // and back, from More tools
  await P.click('#calm-add [data-add="more"]');
  await P.click('#calm-add [data-cmd="toggle-layout"]');
  assert.equal(await P.evaluate(() => document.body.classList.contains('calm')), false);
  assert.equal(await P.locator('#calm-quick').isVisible(), false);
  assert.equal(await P.locator('#stage-wrap > .mk-toggle').first().isVisible(), true);
});

test('drawing: marks come off with Undo mark (or ⌘Z) and Clear all, and an emptied drawing isn’t kept', { skip }, async t => {
  if (!E) return t.skip(why);
  const P = E.page;
  await P.evaluate(() => window.app.cmd('annotate'));
  await P.waitForSelector('.draw-pad .draw-bar');
  const id = await P.evaluate(() => window.app.selection.clips[0]);
  const strokes = () => P.evaluate(id => window.app.doc.clips.find(c => c.id === id)?.draw.strokes.length ?? -1, id);
  const b = await P.locator('.draw-pad').boundingBox();
  for (const y of [0.3, 0.6]) {
    await P.mouse.move(b.x + b.width * 0.3, b.y + b.height * y); await P.mouse.down();
    await P.mouse.move(b.x + b.width * 0.5, b.y + b.height * y, { steps: 5 }); await P.mouse.up();
  }
  assert.equal(await strokes(), 2);
  await P.keyboard.press('Meta+z');
  assert.equal(await strokes(), 1);
  assert.equal(await P.locator('.draw-pad svg polyline').count(), 1);
  await P.locator('.draw-clear').dispatchEvent('click'); // (the test media's broken-file notice sits over the preview's foot)
  assert.equal(await strokes(), 0);
  assert.equal(await P.locator('.draw-undo').isDisabled(), true);
  await P.locator('.draw-done').dispatchEvent('click');
  assert.equal(await strokes(), -1, 'the empty drawing is gone');
});

test('New recording opens in a window of its own (moves anywhere, outside Reel’s window too)', { skip }, async t => {
  if (!E) return t.skip(why);
  const P = E.page;
  if (!(await P.evaluate(() => MediaRecorder.isTypeSupported('video/mp4')))) return t.skip('this browser can’t record MP4');
  const [win] = await Promise.all([P.waitForEvent('popup'), P.evaluate(() => window.app.cmd('record'))]);
  await win.waitForSelector('.rec-label');
  assert.equal(await win.title(), 'ProtoArt Reel · New recording', 'named so it is never offered as a window to record');
  assert.equal(await P.locator('#modal-root .modal').count(), 0, 'not a box inside Reel’s window');
  assert.equal(await win.locator('#rec-start').count(), 1);
  const closed = win.waitForEvent('close');
  await win.keyboard.press('Escape').catch(() => {}); // (Esc closes it, so the key press can end with the window gone)
  await closed;
});

test('on macOS 12, New recording greys out the Mac’s own sound and says why (the microphone still records)', { skip }, async t => {
  if (!E) return t.skip(why);
  const F = await openEditor(chromium, { doc: testDoc(), answers: { machineInfo: { macos: '12.7.4', arch: 'x64' }, permissions: { screen: 'granted', microphone: 'granted', camera: 'granted' }, sources: [], askAccess: true, audioAvailable: false } });
  try {
    const P = F.page;
    if (!(await P.evaluate(() => MediaRecorder.isTypeSupported('video/mp4')))) return t.skip('this browser can’t record MP4');
    const [win] = await Promise.all([P.waitForEvent('popup'), P.evaluate(() => window.app.cmd('record'))]);
    await win.waitForSelector('.rec-label');
    const all = win.locator('.seg button[data-v="all"]');
    assert.equal(await all.isDisabled(), true);
    assert.equal(await win.locator('.seg button[data-v="apps"]').count(), 0, 'no per-app choice before macOS 14.2');
    assert.match(await win.locator('body').textContent(), /needs macOS 13 \(Ventura\) or newer/);
    const closed = win.waitForEvent('close');
    await win.keyboard.press('Escape').catch(() => {});
    await closed;
    assert.deepEqual(F.errors, []);
  } finally { await F.close(); }
});

test('Two windows, side by side: pick ① and ②, and the take lands as a split screen, each on its own track', { skip }, async t => {
  if (!E) return t.skip(why);
  const wins = [['window:11:0', 'DiffusionBee'], ['window:12:0', 'Protoart Studio'], ['window:13:0', 'Notes']].map(([id, name]) => ({ id, name, kind: 'window', thumbnail: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' }));
  const F = await openEditor(chromium, { doc: testDoc(), answers: { permissions: { screen: 'granted', microphone: 'granted', camera: 'granted' }, sources: wins, askAccess: true, audioAvailable: false } });
  try {
    const P = F.page;
    if (!(await P.evaluate(() => MediaRecorder.isTypeSupported('video/mp4')))) return t.skip('this browser can’t record MP4');
    const [win] = await Promise.all([P.waitForEvent('popup'), P.evaluate(() => window.app.cmd('record'))]);
    await win.waitForSelector('.src');
    await win.locator('.rec-count button[data-v="two"]').click();
    assert.equal(await win.locator('.rec-two-note').isVisible(), true);
    // START with one window: it asks for the second
    await win.locator('.src').nth(0).click();
    await win.locator('#rec-start').click();
    assert.match(await P.locator('#toast, .toast').last().textContent().catch(() => ''), /second window/);
    await win.locator('.src').nth(1).click();
    assert.deepEqual(await win.locator('.src').evaluateAll(cs => cs.map(c => c.dataset.n || '')), ['①', '②', '']);
    // clicking ① again: ② moves up
    await win.locator('.src').nth(0).click();
    assert.deepEqual(await win.locator('.src').evaluateAll(cs => cs.map(c => c.dataset.n || '')), ['', '①', '']);
    const closed = win.waitForEvent('close');
    await win.keyboard.press('Escape').catch(() => {});
    await closed;
    // a finished take of two windows: side by side, named after them, grouped
    const out = await P.evaluate(() => {
      const app = window.app;
      app.commit(d => { d.clips = []; });
      app.addRecording({ media: [
        { role: 'screen', file: 'a.mp4', kind: 'video', width: 1600, height: 1000, duration: 5, hasAudio: false },
        { role: 'screen2', file: 'b.mp4', kind: 'video', width: 1200, height: 1200, duration: 5, hasAudio: false },
        { role: 'mic', file: 'm.wav', kind: 'audio', duration: 5, hasAudio: true },
      ], offsets: { screen: 0, screen2: 0.02, mic: 0 } }, { cursorOffset: 0, names: ['DiffusionBee', 'Protoart Studio'] });
      const d = app.doc, med = id => d.media.find(m => m.id === id);
      return d.clips.map(c => ({ role: med(c.media)?.role, name: c.name, x: c.props.x, scale: c.props.scale, track: c.track, group: c.group, canvas: [d.canvas.width, d.canvas.height] }));
    });
    const a = out.find(c => c.role === 'screen'), b = out.find(c => c.role === 'screen2');
    assert.deepEqual(a.canvas, [1920, 1080]);
    assert.equal(a.x, 0.25); assert.equal(b.x, 0.75);
    assert.match(a.name, /^DiffusionBee /); assert.match(b.name, /^Protoart Studio /);
    assert.notEqual(a.track, b.track, 'each its own track');
    assert.ok(a.group && a.group === b.group, 'they move together');
    // each fits its half: 1600×1000 in 1920×1080 → at most 0.48 of the width
    const fitA = Math.min(1920 / 1600, 1080 / 1000), wA = 1600 * fitA * a.scale;
    const fitB = Math.min(1920 / 1200, 1080 / 1200), wB = 1200 * fitB * b.scale, hB = 1200 * fitB * b.scale;
    assert.ok(wA <= 1920 * 0.48 + 1 && wB <= 1920 * 0.48 + 1 && hB <= 1080 * 0.9 + 1, `${wA} ${wB} ${hB}`);
    assert.deepEqual(F.errors, []);
  } finally { await F.close(); }
});

test('A versus video round by round: each part made a round as you go, with its splash, who won and the scoreboard (1.22)', { skip }, async t => {
  if (!E) return t.skip(why);
  const F = await openEditor(chromium, { doc: testDoc(), layout: null, answers: { readJson: null, charList: [], renderBegin: { id: 7 }, renderFinish: { file: 'sfx.wav', duration: 1, kind: 'audio', hasAudio: true } } });
  try {
    const P = F.page;
    await P.evaluate(() => {
      const app = window.app; app.commit(d => { d.clips = []; d.markers = []; d.labels = []; });
      const rec = (f, dur) => app.addRecording({ media: [{ role: 'screen', file: f + '.mp4', kind: 'video', width: 1920, height: 1080, duration: dur, hasAudio: false }, { role: 'mic', file: f + '.wav', kind: 'audio', duration: dur, hasAudio: true }], offsets: {} }, { cursorOffset: 0 });
      rec('install', 20); rec('launch', 16);
    });
    const parts = await P.evaluate(() => { const d = window.app.doc; return d.clips.filter(c => d.media.find(m => m.id === c.media)?.role === 'screen').sort((a, b) => a.start - b.start).map(c => c.id); });
    const round = async (id, name, side, names) => {
      await P.evaluate(id => window.app.select([id], id), id);
      await P.waitForSelector('.vs-side button');
      await P.locator('.vs-side button', { hasText: 'MAKE THIS A ROUND' }).click();
      await P.waitForSelector('#vs-round-ok');
      if (names) { await P.waitForSelector('.vs-dialog .vs-sides input'); const ins = P.locator('.vs-dialog .vs-sides input');
        // (fill again if the dialog's opening focus took a fill: seen only under a full test run's load)
        for (let k = 0; k < 4 && (await ins.nth(0).inputValue() !== names[0] || await ins.nth(1).inputValue() !== names[1]); k++) { await ins.nth(0).fill(names[0]); await ins.nth(1).fill(names[1]); } }
      await P.locator('.vs-dialog .vs-round-name').fill(name);
      await P.locator(`.vs-dialog .vs-pick button[data-v="${side}"]`).click();
      await P.click('#vs-round-ok');
    };
    await round(parts[0], 'Installation', 'a', ['Protoart Studio', 'DiffusionBee']);
    await P.waitForFunction(() => window.app.doc.clips.some(c => c.element?.kind === 'cmpTable'));
    await round(parts[1], 'Launch time', 'a');
    await P.waitForFunction(() => (window.app.doc.versus?.rounds || []).length === 2);
    await P.waitForFunction(() => window.app.doc.clips.filter(c => c.element?.kind === 'vsRound').length === 2);
    const r = await P.evaluate(ids => { const d = window.app.doc, c = id => d.clips.find(x => x.id === id), k = n => d.clips.filter(x => x.element?.kind === n);
      const win = k('cmpWinner'), res = k('cmpTable')[0], second = c(ids[1]);
      return { free: !!d.versus.free, names: [d.versus.a.name, d.versus.b.name], rounds: d.versus.rounds.map(x => [x.name, x.winner]),
        splashes: win.filter(x => x.element.round).map(x => x.element.sub), boards: k('vsScore').length,
        resultsAfter: res.start >= second.start + second.duration - 0.01, intro: k('cmpVs')[0].start + k('cmpVs')[0].duration <= c(ids[0]).start + 0.01 }; }, parts);
    assert.deepEqual(r, { free: true, names: ['Protoart Studio', 'DiffusionBee'], rounds: [['Installation', 'a'], ['Launch time', 'a']], splashes: ['Protoart Studio'], boards: 1, // (1.23: the last round: a K.O. on DiffusionBee instead)
      resultsAfter: true, intro: true });
    // the same part again: it changes that round
    await round(parts[1], 'Launch speed', 'b');
    await P.waitForFunction(() => window.app.doc.versus.rounds[1]?.name === 'Launch speed');
    assert.deepEqual(await P.evaluate(() => window.app.doc.versus.rounds.map(x => x.winner)), ['a', 'b']);
    // one round not decided yet: — in the panel; blank in the results (1.23: still listed, numbered), no splash
    await P.evaluate(() => window.app.select([window.app.doc.clips.find(c => c.element?.kind === 'vsScore').id], null));
    await P.waitForSelector('.vs-panel .vs-prow');
    await P.locator('.vs-panel .vs-prow').nth(1).locator('button[data-v="none"]').click();
    await P.waitForFunction(() => window.app.doc.versus.rounds[1].winner === null);
    const und = await P.evaluate(() => { const d = window.app.doc; return { rows: d.clips.find(c => c.element?.kind === 'cmpTable').element.text.split('\n').filter(r => /\|\s*\|\s*$/.test(r)).length, splashes: d.clips.filter(c => c.element?.round).length, total: d.clips.find(c => c.element?.kind === 'vsScore').element.total }; });
    assert.deepEqual(und, { rows: 1, splashes: 1, total: 2 }, 'the energy bars count every round (1.23: one not decided yet too, so a win takes the same share whatever comes next)');
    await P.waitForTimeout(400); // (the — rebuild settles)
    // (1.22) a new round at a cut: playhead mid-round, nothing selected, ⚔ VS ROUND: the round splits there
    const mid = await P.evaluate(() => { const r = window.app.doc.versus.rounds[0], m = Math.round((r.t0 + r.t1) / 2 * 10) / 10; window.app.select([], null); window.app.seek(m); return m; });
    await P.click('#toolstrip .vs-round-key');
    await P.waitForSelector('#vs-round-ok');
    await P.locator('.vs-dialog .vs-round-name').fill('Speed');
    await P.click('#vs-round-ok');
    await P.waitForFunction(() => window.app.doc.versus.rounds.length === 3);
    const sp = await P.evaluate(() => { const d = window.app.doc, t = d.clips.find(c => c.name === 'Versus · Round 2'); return { names: d.versus.rounds.map(r => r.name), at: d.versus.rounds[1].t0, title: t?.start }; });
    assert.deepEqual(sp.names, ['Installation', 'Speed', 'Launch speed']);
    assert.ok(Math.abs(sp.at - mid) < 0.05 && Math.abs(sp.title - mid) < 0.05, 'its ROUND splash right at the cut');
    // (1.22) the rounds are ⚔ sections on the ruler: change one and its graphics follow on their own
    const secs = await P.evaluate(() => window.app.doc.labels.filter(l => l.vs).map(l => l.text));
    assert.deepEqual(secs, ['Installation', 'Speed', 'Launch speed']);
    const s2 = await P.evaluate(() => { let t; window.app.commit(d => { const l = d.labels.find(x => x.vs && x.text === 'Speed'); l.t0 += 2; t = l.t0; }); return t; });
    await P.waitForFunction(t => Math.abs((window.app.doc.clips.find(c => c.name === 'Versus · Round 2')?.start ?? -9) - t) < 0.05, s2);
    await P.evaluate(() => window.app.commit(d => { d.labels.find(x => x.vs && x.text === 'Speed').winner = 'b'; }));
    await P.waitForFunction(() => window.app.doc.versus.rounds[1].winner === 'b' && window.app.doc.clips.some(c => c.name === 'Versus · Round 2 won'));
    await P.evaluate(() => window.app.commit(d => { d.labels.find(x => x.vs && x.text === 'Speed').text = 'Speed test'; }));
    await P.waitForFunction(() => window.app.doc.clips.find(c => c.name === 'Versus · Round 2')?.element.text === 'Speed test');
    await P.evaluate(() => window.app.commit(d => { d.labels.find(x => x.vs && x.text === 'Speed test').text = 'Speed'; }));
    await P.waitForFunction(() => window.app.doc.versus.rounds[1].name === 'Speed');
    // a second, separate versus video elsewhere: Join all into one; one intro, one scoreboard, three rounds
    await P.evaluate(async () => { const app = window.app, v = await import('./versus.js');
      app.addRecording({ media: [{ role: 'screen', file: 'extra.mp4', kind: 'video', width: 1920, height: 1080, duration: 12, hasAudio: false }], offsets: {} }, { cursorOffset: 0 });
      const d = app.doc, c = d.clips.find(x => d.media.find(m => m.id === x.media)?.file === 'extra.mp4');
      await v.buildVersus(app, { id: 'vsother', free: true, shifted: true, a: { name: 'Protoart Studio', color: '#2a7cff' }, b: { name: 'DiffusionBee', color: '#ff8a1f' }, rounds: [{ name: 'Extra', t0: c.start, t1: c.start + c.duration, winner: 'b' }] }, { quiet: true });
      app.select([d.clips.find(x => x.element?.kind === 'vsScore').id], null); });
    await P.waitForSelector('.vs-join button');
    await P.click('.vs-join button');
    await P.waitForFunction(() => new Set(window.app.doc.clips.filter(c => c.versus && c.type === 'element').map(c => c.versus)).size === 1);
    const j = await P.evaluate(() => { const d = window.app.doc, k = n => d.clips.filter(x => x.element?.kind === n).length; return { rounds: d.versus.rounds.map(r => r.name), intro: k('cmpVs'), boards: k('vsScore') }; });
    assert.deepEqual(j, { rounds: ['Installation', 'Speed', 'Launch speed', 'Extra'], intro: 1, boards: 1 });
    // (1.22) × takes one round out; CLEAR ALL takes every versus piece out (asked first), ⌘Z puts them back
    await P.evaluate(() => window.app.select([window.app.doc.clips.find(c => c.element?.kind === 'vsScore').id], null));
    await P.waitForSelector('.vs-panel .vs-prow-head .vs-del');
    await P.locator('.vs-panel .vs-prow').nth(3).locator('.vs-del').click();
    await P.waitForFunction(() => window.app.doc.versus.rounds.length === 3);
    assert.deepEqual(await P.evaluate(() => window.app.doc.versus.rounds.map(r => r.name)), ['Installation', 'Speed', 'Launch speed']);
    // (1.22) a ROUND splash deleted by hand: that round goes, and the energy bars with it
    await P.evaluate(() => { const c = window.app.doc.clips.find(x => x.name === 'Versus · Round 2'); window.app.select([c.id], null); window.app.cmd('delete'); });
    await P.waitForFunction(() => window.app.doc.versus.rounds.length === 2);
    assert.deepEqual(await P.evaluate(() => window.app.doc.versus.rounds.map(r => r.name)), ['Installation', 'Launch speed']);
    await P.evaluate(() => window.app.select([window.app.doc.clips.find(c => c.element?.kind === 'vsScore').id], null));
    await P.waitForSelector('.vs-panel button.amber');
    await P.locator('.vs-panel button', { hasText: 'CLEAR ALL' }).click();
    await P.click('#vs-clear-ok');
    const cleared = await P.evaluate(() => { const d = window.app.doc; return { pieces: d.clips.filter(c => c.versus).length, recordings: d.clips.filter(c => !c.versus && c.type === 'media').length > 0, tracks: d.tracks.filter(t => t.versus).length }; });
    assert.deepEqual(cleared, { pieces: 0, recordings: true, tracks: 0 });
    await P.evaluate(() => window.app.cmd('undo'));
    await P.waitForFunction(() => window.app.doc.clips.some(c => c.versus));
    assert.deepEqual(F.errors, []);
  } finally { await F.close(); }
});

test('A versus video from two separate recordings: side by side, built, and one side swapped for a new take (1.22)', { skip }, async t => {
  if (!E) return t.skip(why);
  const F = await openEditor(chromium, { doc: testDoc(), layout: null, answers: { readJson: null, charList: [], renderBegin: { id: 7 }, renderFinish: { file: 'sfx.wav', duration: 1, kind: 'audio', hasAudio: true } } });
  try {
    const P = F.page;
    // two full-screen recordings, one after the other, as they come in
    await P.evaluate(() => {
      const app = window.app; app.commit(d => { d.clips = []; d.markers = []; d.labels = []; });
      const rec = (f, dur) => app.addRecording({ media: [{ role: 'screen', file: f + '.mp4', kind: 'video', width: 1920, height: 1080, duration: dur, hasAudio: false }, { role: 'mic', file: f + '.wav', kind: 'audio', duration: dur, hasAudio: true }], offsets: {} }, { cursorOffset: 0 });
      rec('one', 20); rec('two', 18); rec('again', 19);
    });
    const ids = await P.evaluate(() => { const d = window.app.doc, scr = d.clips.filter(c => d.media.find(m => m.id === c.media)?.role === 'screen').sort((a, b) => a.start - b.start); return scr.map(c => c.id); });
    // the first two selected: put side by side
    await P.evaluate(ids => window.app.select(ids.slice(0, 2), ids[0]), ids);
    await P.waitForSelector('.vs-side');
    await P.locator('.vs-side button', { hasText: 'PUT SIDE BY SIDE' }).click();
    const sbs = await P.evaluate(ids => { const d = window.app.doc, c = id => d.clips.find(x => x.id === id), a = c(ids[0]), b = c(ids[1]);
      const mic = d.clips.find(x => d.media.find(m => m.id === x.media)?.file === 'two.wav');
      return { same: Math.abs(a.start - b.start) < 1e-6, tracks: a.track !== b.track, sides: [a.vsSide, b.vsSide], x: [a.props.x, b.props.x], mic: Math.abs(mic.start - b.start) < 1e-6 }; }, ids);
    assert.deepEqual(sbs, { same: true, tracks: true, sides: ['L', 'R'], x: [0.25, 0.75], mic: true }, 'side by side, the second with its sound');
    // one clicked: its side shows; Make the versus video
    await P.evaluate(id => window.app.select([id], id), ids[0]);
    await P.waitForSelector('.vs-side-seg button.on[data-side="L"]');
    await P.locator('.vs-side button', { hasText: 'MAKE THE VERSUS VIDEO' }).click();
    await P.waitForSelector('.vs-row');
    await P.locator('.vs-row').first().locator('button[data-v="a"]').click(); // (a round decided: results to show)
    await P.click('#vs-build');
    await P.waitForFunction(() => window.app.doc.clips.some(c => c.element?.kind === 'vsScore'));
    const built = await P.evaluate(() => { const d = window.app.doc; return { sides: !!d.versus.sides, spot: d.clips.some(c => c.element?.kind === 'vsSpot'), score: d.clips.filter(c => c.element?.kind === 'vsScore').length }; });
    assert.deepEqual(built, { sides: true, spot: true, score: 1 }); // (1.23: a spotlight that's off until you light a window by hand: SPOTLIGHT)
    // (1.22) the whole project's versus look, from Project (nothing selected): Clean, then back to Arcade
    const looks = () => P.evaluate(() => [...new Set(window.app.doc.clips.filter(c => /^(cmpVs|vsRound|vsScore|cmpTable|cmpWinner)$/.test(c.element?.kind || '')).map(c => c.element.look || 'clean'))]);
    assert.deepEqual(await looks(), ['arcade'], 'arcade to start');
    await P.evaluate(() => window.app.select([], null));
    await P.waitForSelector('.vs-look-row button[data-look="clean"]');
    await P.click('.vs-look-row button[data-look="clean"]');
    assert.deepEqual(await looks(), ['clean']);
    assert.equal(await P.evaluate(() => window.app.doc.clips.find(c => c.element?.kind === 'cmpTable').transIn?.type), 'slide-up');
    await P.evaluate(() => window.app.cmd('versus-arcade'));
    await P.waitForFunction(() => window.app.doc.clips.find(c => c.element?.kind === 'cmpTable').element.look === 'arcade');
    assert.equal(await P.evaluate(() => window.app.doc.versus.look), 'arcade', 'rebuilds keep it');
    // the left side re-recorded: swapped in, same half; Repair fits the versus to it
    await P.evaluate(id => window.app.select([id], id), ids[0]);
    await P.waitForSelector('.vs-side button');
    await P.locator('.vs-side button', { hasText: 'SWAP IN' }).click();
    await P.locator('.pop-menu button').first().click();
    const sw = await P.evaluate(id => { const d = window.app.doc, c = d.clips.find(x => x.id === id); return { file: d.media.find(m => m.id === c.media).file, side: c.vsSide, x: c.props.x }; }, ids[0]);
    assert.deepEqual(sw, { file: 'again.mp4', side: 'L', x: 0.25 });
    await P.evaluate(() => window.app.select([window.app.doc.clips.find(c => c.element?.kind === 'vsScore').id], null));
    await P.waitForSelector('.vs-panel button');
    await P.locator('.vs-panel button', { hasText: 'LINE UP' }).click();
    await P.waitForFunction(() => window.app.doc.clips.filter(c => c.element?.kind === 'vsScore').length === 1 && window.app.doc.clips.some(c => c.element?.kind === 'cmpWinner' && !c.element.round));
    assert.deepEqual(F.errors, []);
  } finally { await F.close(); }
});

test('A versus video: who won each round, then the intro, round titles, scoreboard, spotlight, results and winner, built over the take', { skip }, async t => {
  if (!E) return t.skip(why);
  // the pointer over ① for the first 6 s of the take, then over ②
  const points = []; for (let ms = 0; ms <= 18000; ms += 33) points.push([ms, ms < 6000 ? 300 : 1300, 400]);
  const cursor = { version: 2, points, clicks: [], keys: [], window: { frames: [[0, 0, 0, 900, 700]] }, window2: { frames: [[0, 1000, 0, 900, 700]] } };
  let n = 0;
  const F = await openEditor(chromium, { doc: testDoc(), layout: 'classic', answers: {
    readJson: cursor, charList: [], renderBegin: { id: 7 }, renderFinish: { file: 'sfx.wav', duration: 1, kind: 'audio', hasAudio: true } } });
  try {
    const P = F.page;
    const recId = await P.evaluate(() => {
      const app = window.app;
      app.commit(d => { d.clips = []; d.markers = []; d.labels = []; });
      app._versusNext = true;
      return app.addRecording({ media: [
        { role: 'screen', file: 'a.mp4', kind: 'video', width: 1800, height: 1400, duration: 18, hasAudio: false },
        { role: 'screen2', file: 'b.mp4', kind: 'video', width: 1800, height: 1400, duration: 18, hasAudio: false },
        { role: 'mic', file: 'm.wav', kind: 'audio', duration: 18, hasAudio: true },
      ], offsets: { screen: 0, screen2: 0, mic: 0 }, cursor: 'cursor.json' }, { cursorOffset: 0, names: ['DiffusionBee', 'Protoart Studio'], marks: [6000, 12000] });
    });
    await P.evaluate(async id => { const v = await import('./versus.js'); await v.openVersus(window.app, { recId: id, names: ['DiffusionBee', 'Protoart Studio'], rounds: ['Speed', 'Quality', 'Ease of use'], colA: '#2a7cff', colB: '#ff8a1f' }); }, recId);
    await P.waitForSelector('.vs-row');
    assert.deepEqual(await P.locator('.vs-round-name').evaluateAll(xs => xs.map(x => x.value)), ['Speed', 'Quality', 'Ease of use']);
    // rounds can be added (1.22: at the end: here the take's end, so the last one's second half), moved (type where one starts) and taken out
    await P.click('.vs-add');
    assert.equal(await P.locator('.vs-row').count(), 4);
    assert.deepEqual(await P.locator('.vs-start').evaluateAll(xs => xs.map(x => x.value)), ['0:00', '0:06', '0:12', '0:15'], 'added at the end');
    await P.locator('.vs-start').nth(3).fill('0:14'); await P.locator('.vs-start').nth(3).press('Enter');
    assert.equal(await P.locator('.vs-start').nth(3).inputValue(), '0:14');
    assert.equal(await P.locator('.vs-len').nth(2).textContent(), '2 s', 'the round before it shrank');
    await P.locator('.vs-row').nth(3).locator('.vs-del').click();
    assert.deepEqual(await P.locator('.vs-start').evaluateAll(xs => xs.map(x => x.value)), ['0:00', '0:06', '0:12']);
    assert.deepEqual(await P.locator('.vs-round-name').evaluateAll(xs => xs.map(x => x.value)), ['Speed', 'Quality', 'Ease of use']);
    // A wins Speed, B wins Quality, A wins Ease of use
    for (const [i, v] of [[0, 'a'], [1, 'b'], [2, 'a']]) await P.locator('.vs-row').nth(i).locator(`.vs-pick button[data-v="${v}"]`).click();
    await P.click('#vs-build');
    await P.waitForFunction(() => window.app.doc.versus && window.app.doc.clips.some(c => c.versus && c.element?.kind === 'cmpWinner' && !c.element.round));
    const r = await P.evaluate(() => {
      const d = window.app.doc, vs = d.clips.filter(c => c.versus);
      const el = k => vs.filter(c => c.element?.kind === k);
      const rec = d.clips.filter(c => !c.versus && d.media.find(m => m.id === c.media)?.recording);
      return { kinds: el('vsRound').map(c => [c.element.sub, c.element.text, +c.start.toFixed(2)]), intro: el('cmpVs').map(c => [c.start, c.duration, c.element.cap1, c.element.cap2]),
        score: el('vsScore')[0]?.element.steps, spot: el('vsSpot')[0]?.element.sides, table: el('cmpTable')[0]?.element.text, winner: el('cmpWinner')[0]?.element.sub,
        recStart: Math.min(...rec.map(c => c.start)), sounds: vs.filter(c => c.type === 'media').length, tracks: d.tracks.slice(0, 3).map(x => x.name),
        top: Math.min(...rec.filter(c => c.props.y).map(c => c.props.y)) };
    });
    assert.equal(r.recStart, 3, 'the take moved along to make room for the intro');
    assert.deepEqual(r.intro, [[0, 3, 'DiffusionBee', 'Protoart Studio']]);
    assert.deepEqual(r.kinds, [['ROUND 1', 'Speed', 3], ['ROUND 2', 'Quality', 9], ['FINAL ROUND', 'Ease of use', 15]]); // (1.23: the last of three or more: FINAL ROUND)
    // (1.23) the bigger hits: round 1 a hit, round 2 (near the end) shatters the loser's side (the winner's zooms in), round 3 is a K.O. on the
    // fight's loser; each shakes the picture; they're on their own Versus · effects track
    const fx = await P.evaluate(() => { const d = window.app.doc, tr = d.tracks.find(t => t.versus === 'fx');
      return { track: tr?.name, fx: d.clips.filter(c => c.versus && c.track === tr?.id).sort((a, b) => a.start - b.start).map(c => [c.element.kind, !!c.element.shake, (c.element.lose || []).length]) }; });
    assert.deepEqual(fx, { track: 'Versus · effects', fx: [['vsImpact', true, 0], ['vsShatter', true, 4], ['vsKO', true, 4]] });
    // (1.23) each sound is grouped with its graphic: they move together
    const grp = await P.evaluate(() => { const d = window.app.doc, snd = d.clips.filter(c => c.versus && c.type === 'media');
      return { sounds: snd.length, loose: snd.filter(c => !c.group || !d.clips.some(g => g.group === c.group && g.type === 'element')).map(c => c.name) }; });
    assert.ok(grp.sounds > 0); assert.deepEqual(grp.loose, []);
    assert.deepEqual(r.score.map(s => [s.a, s.b]), [[0, 0], [1, 0], [1, 1], [2, 1]]);
    assert.deepEqual(r.spot.map(s => s[1]), ['a', 'b']);
    assert.ok(Math.abs(r.spot[1][0] - 6) < 0.2, `the spotlight moves to ② at about 6 s: ${r.spot[1][0]}`);
    assert.equal(r.table, 'R1 Speed | ✓* | –\nR2 Quality | – | ✓*\nR3 Ease of use | ✓* | –');
    assert.equal(r.winner, 'DiffusionBee');
    assert.ok(r.sounds >= 4, `sounds: ${r.sounds}`);
    // (1.23) the sound effects: Just the slam to start with, quieter; All of them; Off; your own in place of one
    const sfxr = await P.evaluate(async () => { const v = await import('./versus.js'), d = window.app.doc;
      const names = dd => dd.clips.filter(c => c.versus && c.type === 'media').map(c => dd.media.find(m => m.id === c.media)?.name || '');
      const light = names(d), vol = Math.max(...d.clips.filter(c => c.versus && c.type === 'media').map(c => c.audio.base));
      const run = async change => { const cfg = structuredClone(window.app.doc.versus); change(cfg); await v.buildVersus(window.app, cfg, { quiet: true }); const n = names(window.app.doc); window.app.cmd('undo'); return n; };
      const full = await run(c => { c.sfxLevel = 'full'; }), off = await run(c => { c.sfxLevel = 'off'; });
      const mine = window.app.doc.media.find(m => /slam/i.test(m.name)); // (any sound in the project will do: here the built-in slam stands in for the punch)
      const own = await run(c => { c.sfxOwn = { punch: mine.id }; });
      return { light: [...new Set(light)], vol, full: full.length > light.length && full.some(n => /punch/i.test(n)), off: off.length, own: own.length > light.length };
    });
    assert.deepEqual(sfxr.light, ['SFX · Big slam']); assert.ok(sfxr.vol <= 0.46, `quieter: ${sfxr.vol}`);
    assert.ok(sfxr.full); assert.equal(sfxr.off, 0); assert.ok(sfxr.own, 'your own sound in place of the punch plays even with Just the slam');
    // (1.23) a streak gets IN A ROW on its splash; the crowd cheers each round won and the winner (only when it's on)
    const combo = await P.evaluate(async () => { const v = await import('./versus.js'), d = window.app.doc;
      const cfg = structuredClone(d.versus); const before = d.clips.filter(c => c.versus && /Crowd/.test(d.media.find(m => m.id === c.media)?.name || '')).length;
      cfg.rounds.forEach(r => { r.winner = 'a'; }); cfg.crowd = true;
      await v.buildVersus(window.app, cfg, { quiet: true });
      const dd = window.app.doc;
      const out = { before, combos: dd.clips.filter(c => c.element?.round).map(c => c.element.combo || 0), crowd: dd.clips.filter(c => c.versus && /Crowd/.test(dd.media.find(m => m.id === c.media)?.name || '')).length };
      window.app.cmd('undo'); return out; });
    assert.deepEqual(combo, { before: 0, combos: [0, 2], crowd: 4 }); // (1.23: the last round is a K.O., not a ROUND WON)
    assert.deepEqual(r.tracks, ['Versus · titles', 'Versus · effects', 'Versus · score']); // (1.23: the effects under the titles; the spotlight below the score)
    // a piece selected: its winners right in the inspector; a winner changed there: built again, the take not moved twice
    const sc = await P.evaluate(() => window.app.doc.clips.find(c => c.element?.kind === 'vsScore').id);
    await P.evaluate(id => window.app.select([id], id), sc);
    await P.waitForSelector('.vs-panel .vs-prow');
    assert.equal(await P.locator('.vs-panel .vs-prow').count(), 4, 'three rounds and the overall winner');
    assert.equal(await P.locator('.vs-panel .hype-row .hype-key').count(), 3, 'and the Hype keys (the look with them)');
    // (1.23) Hype: Calm makes the graphics clean and the sounds softer; Hype makes them arcade and harder; ⌘Z puts it back
    const lv = () => P.evaluate(() => { const d = window.app.doc, s = new Set(d.media.filter(m => m.sfx).map(m => m.id));
      return { look: d.clips.find(c => c.element?.kind === 'cmpVs').element.look || '', vol: d.clips.filter(c => s.has(c.media)).map(c => c.audio.volume), hype: d.hype }; });
    const v0 = await lv();
    await P.locator('.vs-panel .hype-key[data-hype="calm"]').click();
    await P.waitForFunction(() => window.app.doc.hype === 0);
    const v1 = await lv();
    assert.equal(v1.look, '', 'Calm: the clean look');
    v1.vol.forEach((v, i) => assert.ok(Math.abs(v - v0.vol[i] * 0.45) < 0.002, `softer: ${v} from ${v0.vol[i]}`));
    await P.locator('.vs-panel .hype-key[data-hype="hype"]').click();
    await P.waitForFunction(() => window.app.doc.hype === 2);
    const v2 = await lv();
    assert.equal(v2.look, 'arcade');
    v2.vol.forEach((v, i) => assert.ok(Math.abs(v - Math.min(2, v0.vol[i] * 1.4)) < 0.002, `harder: ${v} from ${v0.vol[i]}`));
    await P.evaluate(() => { window.app.cmd('undo'); window.app.cmd('undo'); });
    assert.deepEqual((await lv()).vol, v0.vol, '⌘Z twice: the sounds as made');
    await P.evaluate(id => window.app.select([id], id), sc);
    await P.waitForSelector('.vs-panel .vs-prow');
    assert.ok(!(await P.locator('#inspector').textContent()).includes('Left score'), 'no score fields that do nothing');
    await P.locator('.vs-panel .vs-prow').nth(2).locator('button[data-v="b"]').click();
    await P.waitForFunction(() => window.app.doc.clips.find(c => c.element?.kind === 'cmpWinner' && !c.element.round)?.element.sub === 'Protoart Studio');
    assert.equal(await P.evaluate(() => window.app.doc.clips.find(c => c.id === window.app.selection.clips[0])?.element?.kind), 'vsScore', 'the scoreboard is still selected');
    // the overall result picked by hand: a tie
    await P.waitForSelector('.vs-panel');
    await P.locator('.vs-panel .vs-prow').nth(3).locator('button[data-v="tie"]').click();
    await P.waitForFunction(() => /TIE/.test(window.app.doc.clips.find(c => c.element?.kind === 'cmpWinner' && !c.element.round)?.element.text || ''));
    // sides swapped: B's window and name on the left
    await P.locator('.vs-panel button', { hasText: 'SWAP' }).click();
    await P.waitForFunction(() => window.app.doc.clips.find(c => c.element?.kind === 'cmpVs')?.element.cap1 === 'Protoart Studio');
    const sw = await P.evaluate(() => { const d = window.app.doc, m = r => d.media.find(x => x.role === r).id, x = r => d.clips.find(c => c.media === m(r)).props.x;
      return { a: x('screen'), b: x('screen2'), table: d.clips.find(c => c.element?.kind === 'cmpTable').element.text.split('\n')[0], vs: d.clips.find(c => c.element?.kind === 'vsScore').element.text }; });
    assert.deepEqual(sw, { a: 0.75, b: 0.25, table: 'R1 Speed | – | ✓*', vs: 'Protoart Studio' });
    // a piece deleted, and a new recording: REPAIR puts the piece back, and nothing else lands on the versus tracks
    await P.evaluate(() => { const app = window.app; app.commit(d => { d.clips = d.clips.filter(c => c.element?.kind !== 'vsScore'); });
      app.addRecording({ media: [{ role: 'screen', file: 'c.mp4', kind: 'video', width: 1800, height: 1400, duration: 60, hasAudio: false }, { role: 'mic', file: 'n.wav', kind: 'audio', duration: 60, hasAudio: true }], offsets: {} }, { cursorOffset: 0 });
      app.select([app.doc.clips.find(c => c.element?.kind === 'cmpVs').id], null); });
    await P.waitForSelector('.vs-panel');
    await P.locator('.vs-panel button', { hasText: 'LINE UP' }).click();
    await P.waitForFunction(() => window.app.doc.clips.some(c => c.element?.kind === 'vsScore'));
    assert.equal(await P.evaluate(() => window.app.doc.clips.filter(c => c.versus && /character/i.test(c.name || '')).length), 0, 'no character unless asked');
    const tk = await P.evaluate(() => { const d = window.app.doc, vt = new Set(d.tracks.filter(t => t.versus).map(t => t.id)); return { n: vt.size, stray: d.clips.filter(c => vt.has(c.track) && !c.versus).length }; });
    assert.deepEqual(tk, { n: 4, stray: 0 }); // (1.23: four: titles, effects, score, spotlight)
    // (1.22) Update this project: its rounds become ⚔ sections; the spotlight on the two-window recording stays
    await P.evaluate(async () => { const v = await import('./versus.js'); v.upgradeProject(window.app); });
    await P.click('#vs-upgrade-ok');
    await P.waitForFunction(() => window.app.doc.versus?.sections && window.app.doc.labels.filter(l => l.vs).length === 3);
    const up = await P.evaluate(() => { const d = window.app.doc; return { secs: d.labels.filter(l => l.vs).map(l => [l.text, l.winner]), spot: d.clips.some(c => c.element?.kind === 'vsSpot'), boards: d.clips.filter(c => c.element?.kind === 'vsScore').length }; });
    assert.deepEqual(up, { secs: [['Speed', 'a'], ['Quality', 'b'], ['Ease of use', 'b']], spot: true, boards: 1 });
    const again = await P.evaluate(() => { const d = window.app.doc; return { n: d.clips.filter(c => c.element?.kind === 'vsScore').length, rec: Math.min(...d.clips.filter(c => !c.versus && d.media.find(m => m.id === c.media)?.recording && d.media.find(m => m.id === c.media)?.role !== 'mic' && c.start < 30).map(c => c.start)) }; });
    assert.deepEqual(again, { n: 1, rec: 3 });
    // (1.23) a ⚔ section's right-click menu: Clear all 3 rounds (asked first) takes every round and its graphics out
    await P.evaluate(() => { const l = window.app.doc.labels.find(q => q.vs); window.app.timeline._labelMenu(l, 300, 300); });
    await P.locator('.pop-menu button', { hasText: 'Clear all 3 rounds' }).click();
    await P.click('#vs-clear-ok');
    await P.waitForFunction(() => !window.app.doc.clips.some(c => c.versus));
    assert.equal(await P.evaluate(() => window.app.doc.labels.filter(l => l.vs).length), 0, 'its ⚔ sections too');
    assert.deepEqual(F.errors, []);
  } finally { await F.close(); }
});

test('the Compare graphics: a side-by-side added, its own words and picture boxes in the panel', { skip }, async t => {
  if (!E) return t.skip(why);
  const P = E.page;
  const id = await P.evaluate(async () => {
    const { newElementClip } = await import('./model.js');
    const c = newElementClip(window.app.doc.tracks[0].id, 0, 'cmpTwo');
    window.app.commit(x => { x.clips.push(c); });
    window.app.select([c.id], c.id);
    return c.id;
  });
  const panel = P.locator('#inspector');
  await P.waitForFunction(() => /Heading/.test(document.querySelector('#inspector')?.textContent || ''));
  const text = await panel.textContent();
  for (const w of ['Heading', 'Winner (1 or 2)', 'Left', 'Right', 'Its name', 'CHOOSE']) assert.ok(text.includes(w), `the panel shows ${w}`);
  // the pros and cons: two list boxes
  await P.evaluate(i => { window.app.commit(x => { x.clips.find(c => c.id === i).element = { kind: 'cmpProsCons' }; }); window.app.select([i], i); }, id);
  await P.waitForFunction(() => document.querySelectorAll('#inspector textarea').length === 2);
  await P.evaluate(i => { window.app.commit(x => { x.clips = x.clips.filter(c => c.id !== i); }); }, id);
});

test('Import an animation: the rendered scene goes in at the playhead as a graphic, as long as it is', { skip }, async t => {
  if (!E) return t.skip(why);
  const P = E.page;
  const before = await P.evaluate(() => window.app.doc.clips.length);
  await P.evaluate(() => { window.app.seek?.(1); return window.app.cmd('import-animation'); });
  await P.waitForFunction(n => window.app.doc.clips.length === n + 1, before);
  const c = await P.evaluate(() => window.app.doc.clips.find(x => x.element?.kind === 'htmlAnim'));
  assert.equal(c.element.animId, 'anim-abc123def456');
  assert.ok(Math.abs(c.duration - 1.4) < 1e-6, 'as long as the animation');
  await P.evaluate(id => window.app.select([id], id), c.id);
  await P.waitForFunction(() => /Loop it/.test(document.querySelector('#inspector')?.textContent || ''));
  assert.equal(await P.locator('#inspector input[type=color]').count(), 0, 'no colour rows that would do nothing');
  await P.evaluate(id => window.app.commit(d => { d.clips = d.clips.filter(x => x.id !== id); }), c.id);
});

test('Ready-made animations: a picture each on Graphics; click one, type new words, and it is drawn again with them', { skip }, async t => {
  if (!E) return t.skip(why);
  const P = E.page;
  await P.evaluate(() => { window.app.select([], null); window.app.seek?.(2); });
  await P.evaluate(() => window.app.library.showPresets('anim'));
  await P.waitForFunction(() => document.querySelectorAll('#library .anim-tile').length === 2);
  assert.match(await P.locator('#library .anim-row').textContent(), /Have an animation file\? Open it…/);
  assert.equal(await P.locator('#library .anim-tile img').first().getAttribute('src'), 'app://reel/t/step-title/poster.jpg');
  const before = await P.evaluate(() => window.app.doc.clips.length);
  await P.evaluate(() => document.querySelector('#library .anim-tile').dispatchEvent(new MouseEvent('click', { bubbles: true })));
  await P.waitForFunction(n => window.app.doc.clips.length === n + 1, before);
  const c = await P.evaluate(() => window.app.doc.clips.find(x => x.element?.template === 'step-title'));
  assert.equal(c.element.fields.title.value, 'Pick the sampler');
  assert.ok(Math.abs(c.start - 2) < 1e-6, 'at the playhead');
  await P.evaluate(id => window.app.select([id], id), c.id);
  // the panel: its words, its colour, Loop; the word boxes are what it was made with
  await P.waitForFunction(() => [...document.querySelectorAll('#inspector .row label')].some(l => l.textContent === 'Title'));
  const box = P.locator('#inspector .row', { has: P.locator('label', { hasText: /^Title$/ }) }).locator('input');
  assert.equal(await box.inputValue(), 'Pick the sampler');
  await box.fill('Add your LoRA');
  await P.waitForFunction(id => { const x = window.app.doc.clips.find(y => y.id === id); return x?.element.animId !== 'anim-000000000001' && x?.element.fields.title.value === 'Add your LoRA'; }, c.id, { timeout: 5000 });
  const calls = await P.evaluate(() => window.__calls.filter(x => x[0] === 'animMake').map(x => x[1][2]));
  assert.deepEqual(calls.at(-1).fields, { step: 'STEP 3', title: 'Add your LoRA', color: '#ffb02a' }, 'drawn again from its own template, with every field');
  assert.equal(calls.at(-1).template, 'step-title');
  // a looping one starts 4 s long
  await P.evaluate(() => document.querySelectorAll('#library .anim-tile')[1].dispatchEvent(new MouseEvent('click', { bubbles: true })));
  await P.waitForFunction(() => window.app.doc.clips.some(x => x.element?.loop));
  assert.ok(await P.evaluate(() => window.app.doc.clips.find(x => x.element?.loop).duration === 4));
  await P.evaluate(() => window.app.commit(d => { d.clips = d.clips.filter(x => x.element?.kind !== 'htmlAnim'); }));
});

test('the logo plate moves the window, in both layouts (no transform or position, which Electron leaves out of the drag area)', { skip }, async t => {
  if (!E) return t.skip(why);
  const P = E.page;
  for (const calm of [true, false]) {
    await P.evaluate(c => document.body.classList.toggle('calm', c), calm);
    const s = await P.evaluate(() => { const b = document.querySelector('.brand-plate'), cs = getComputedStyle(b); return { t: cs.transform, p: cs.position, r: cs.webkitAppRegion || cs.getPropertyValue('-webkit-app-region'), h: b.getBoundingClientRect().height }; });
    assert.equal(s.t, 'none', `no transform (${calm ? 'new' : 'classic'} layout)`);
    assert.equal(s.p, 'static', 'not positioned');
    assert.ok(s.h > 20, 'still there');
  }
  await P.evaluate(() => document.body.classList.add('calm'));
});

test('someone new to Reel (no layout chosen) opens it in the new layout', { skip }, async t => {
  if (!E) return t.skip(why);
  const F = await openEditor(chromium, { doc: testDoc(), layout: null });
  try {
    assert.equal(await F.page.evaluate(() => document.body.classList.contains('calm')), true);
    assert.equal(await F.page.locator('#calm-add .add-cat:not(.add-half)').count(), 7);
    assert.deepEqual(F.errors, []);
  } finally { await F.close(); }
});

test('nothing went wrong in the page along the way', { skip }, async t => {
  if (!E) return t.skip(why);
  assert.deepEqual(E.errors, []);
});

// (1.23) Export opens in a window of its own (it moves anywhere on the screen, and Esc in the editor can't stop it);
// any other box goes into one with ⧉ or by being dragged out past Reel's edge
test('Export in a window of its own; a box popped out with ⧉ keeps working there', async t => {
  const chromium = await loadPlaywright(); if (!chromium) { t.skip('no browser'); return; }
  const F = await openEditor(chromium, { doc: testDoc(), ownWindows: true });
  try {
    const P = F.page;
    const [win] = await Promise.all([P.waitForEvent('popup'), P.evaluate(() => window.app.cmd('export'))]);
    await win.waitForSelector('.modal.panel');
    assert.ok(await win.locator('button', { hasText: 'Export…' }).count(), 'its keys are in the window');
    assert.equal(await win.title(), 'ProtoArt Reel · Export');
    await P.keyboard.press('Escape'); await P.waitForTimeout(200);
    assert.equal(win.isClosed(), false, 'Esc in the editor leaves it open');
    await win.close();
    // a box popped out: its own key still works there
    let picked = null;
    await P.exposeFunction('__picked', v => { picked = v; });
    await P.evaluate(async () => { const { modal, el } = await import('./ui.js'); modal('A test box', el('p', { text: 'hello' }), [{ label: 'Pick', onClick: c => { window.__picked('yes'); c(); } }]); });
    const [pop] = await Promise.all([P.waitForEvent('popup'), P.locator('.modal-head button', { hasText: '⧉' }).click()]);
    await pop.waitForSelector('.modal.panel');
    assert.equal(await P.locator('.backdrop .modal').count(), 0, 'gone from Reel’s window');
    await pop.locator('button', { hasText: 'Pick' }).click();
    for (let i = 0; i < 50 && picked !== 'yes'; i++) await P.waitForTimeout(100);
    assert.equal(picked, 'yes');
  } finally { await F.close(); }
});
