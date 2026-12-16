// (1.23) Story templates and the plan on the recording panel: a project that starts with its parts; the panel shows
// the one you're on and (versus) who won it; MARKs make each part a named section; the panel's picks fill the rounds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadPlaywright, openEditor, testDoc } from './ui/harness.mjs';
import { STORIES, planFor } from '../app/renderer/lib/plans.js';

const chromium = await loadPlaywright();
const skip = chromium ? false : 'Playwright isn’t installed';
const here = path.dirname(fileURLToPath(import.meta.url));

test('a plan: its parts cleaned, the story’s own when none are typed, a versus one with its sides', () => {
  const vs = STORIES.find(s => s.id === 'versus');
  assert.deepEqual(planFor(vs, ' Speed \n\nPrice', ['Reel', '']), { kind: 'versus', title: 'Round', versus: true, parts: ['Speed', 'Price'], sides: ['Reel', 'Right'] });
  const tu = STORIES.find(s => s.id === 'tutorial');
  assert.deepEqual(planFor(tu, '').parts, tu.parts);
  assert.equal(planFor(tu, 'a').sides, undefined);
});

test('a story template: name the parts, a project ready to record them; the panel’s plan; MARKs become named sections', { skip }, async () => {
  const blank = { ...testDoc(), clips: [], labels: [], markers: [] };
  const F = await openEditor(chromium, { doc: testDoc(), layout: null, answers: { create: { token: 't2', name: 'Tutorial', doc: blank }, templateList: [] } });
  const P = F.page;
  try {
    await P.evaluate(() => window.app.cmd('templates'));
    await P.locator('.story-card[data-story="tutorial"]').click();
    await P.fill('.story-parts', 'Open the app\nPick a model\nMake a picture');
    await P.click('#story-ok');
    await P.waitForFunction(() => window.app.doc?.plan?.parts?.length === 3);
    assert.deepEqual(await P.evaluate(() => window.app.doc.plan), { kind: 'tutorial', title: 'Step', versus: false, parts: ['Open the app', 'Pick a model', 'Make a picture'] });
    // nothing selected: the first next step is recording step 1
    await P.evaluate(() => { window.app.selection = { clips: [], action: null }; window.app.renderAll(); });
    await P.waitForSelector('.calm-check');
    assert.match(await P.locator('.calm-check').first().textContent(), /Record step 1: Open the app/);
    // the panel's plan for a take: the steps; a versus take's: its rounds and the two sides
    const plans = await P.evaluate(async () => { const r = await import('./recorder.js');
      return [r.recPlanOf(window.app, {}), r.recPlanOf(window.app, { source: { name: 'Protoart Studio 09:28 PM' }, source2: { name: 'DiffusionBee 09:28 PM' }, vs: true, vsRounds: 'Speed\nPrice' })]; });
    assert.deepEqual(plans, [{ title: 'Step', parts: ['Open the app', 'Pick a model', 'Make a picture'], versus: false },
      { title: 'Round', parts: ['Speed', 'Price'], versus: true, sides: ['Protoart Studio', 'DiffusionBee'] }]);
    // a take with two MARKs: three sections on the ruler, named for the steps (its Recording label makes way)
    await P.evaluate(() => window.app.commit(d => { d.labels = [{ id: 'lbrec', t0: 0, t1: 30, text: 'Recording 1', recording: 'r1' }]; }));
    await P.evaluate(async () => { const r = await import('./recorder.js'); r.__partsFromMarks?.(window.app, 'r1', [10000, 20000]); });
    const secs = await P.evaluate(() => window.app.doc.labels.map(l => [l.text, Math.round(l.t0), Math.round(l.t1), !!l.plan]));
    assert.deepEqual(secs, [['Open the app', 0, 10, true], ['Pick a model', 10, 20, true], ['Make a picture', 20, 30, true]]);
    // all three done: the next step offers no more recording
    await P.evaluate(() => { window.app.selection = { clips: [], action: null }; window.app.renderAll(); });
    assert.doesNotMatch(await P.locator('.calm-check').first().textContent(), /Record step/);
    assert.deepEqual(F.errors, []);
  } finally { await F.close(); }
});

test('the recording panel: the round you’re on, who won it picked there, MARK moves on', { skip }, async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 740, height: 92 } });
    const html = fs.readFileSync(path.join(here, '../app/renderer/hud.html'), 'utf8').replace(/<meta http-equiv[^>]+>/, '')
      .replace('<link rel="stylesheet" href="hud.css">', `<style>${fs.readFileSync(path.join(here, '../app/renderer/hud.css'), 'utf8')}</style>`)
      .replace('<script src="hud.js"></script>', '');
    await page.setContent(html);
    await page.evaluate(() => {
      const h = {}; window.__sent = [];
      window.hud = { stop() {}, pause() {}, discard() {}, mark() { h.marked(++window.__n); }, won: (i, w) => window.__sent.push([i, w]),
        onRetake() {}, onLevel() {}, onPaused() {}, onMarked: cb => { const prev = h.marked; h.marked = prev ? n => { prev(n); cb(n); } : cb; }, onPlan: cb => { h.plan = cb; } };
      window.__n = 0; window.__h = h;
    });
    await page.addScriptTag({ content: fs.readFileSync(path.join(here, '../app/renderer/hud.js'), 'utf8') });
    await page.evaluate(() => window.__h.plan({ title: 'Round', parts: ['Speed', 'Price'], versus: true, sides: ['Reel', 'DiffusionBee'] }));
    assert.equal(await page.textContent('#part'), 'ROUND 1 · SPEED');
    assert.match(await page.textContent('#next'), /Price/);
    await page.locator('#picks button', { hasText: 'DiffusionBee' }).click();
    assert.equal(await page.locator('#picks button.on').textContent(), 'DiffusionBee');
    await page.click('#mark');
    assert.equal(await page.textContent('#part'), 'ROUND 2 · PRICE');
    assert.equal(await page.locator('#picks button.on').count(), 0, 'a new round: nobody picked yet');
    await page.locator('#picks button', { hasText: 'Reel' }).click();
    assert.deepEqual(await page.evaluate(() => window.__sent), [[0, 'b'], [1, 'a']]);
    if (process.env.HUD_SHOT) await page.screenshot({ path: process.env.HUD_SHOT });
  } finally { await browser.close(); }
});

test('(1.23) a round put in at the playhead: a recording goes in there, everything after moves over, the bars count it and run to the end', { skip }, async () => {
  const F = await openEditor(chromium, { doc: testDoc(), layout: null, answers: { readJson: null, charList: [], renderBegin: { id: 7 }, renderFinish: { file: 'sfx.wav', duration: 1, kind: 'audio', hasAudio: true } } });
  const P = F.page;
  try {
    const ids = await P.evaluate(() => {
      const app = window.app; app.commit(d => { d.clips = []; d.markers = []; d.labels = []; });
      const rec = (f, dur) => app.addRecording({ media: [{ role: 'screen', file: f + '.mp4', kind: 'video', width: 1920, height: 1080, duration: dur, hasAudio: false }, { role: 'mic', file: f + '.wav', kind: 'audio', duration: dur, hasAudio: true }], offsets: {} }, { cursorOffset: 0 });
      return [rec('install', 20), rec('launch', 16), rec('extra', 10)];
    });
    // the extra take taken back out of the edit (it's in your media, to be put in later)
    await P.evaluate(r => window.app.commit(d => { const m = new Set(d.media.filter(x => x.recording === r).map(x => x.id)); d.clips = d.clips.filter(c => !m.has(c.media)); d.labels = d.labels.filter(l => l.recording !== r); }), ids[2]);
    const span = r => P.evaluate(r => { const d = window.app.doc, cs = d.clips.filter(c => d.media.find(m => m.id === c.media)?.recording === r); return [Math.min(...cs.map(c => c.start)), Math.max(...cs.map(c => c.start + c.duration))]; }, r);
    const [a, b] = [await span(ids[0]), await span(ids[1])];
    await P.evaluate(async ([a, b]) => { const v = await import('./versus.js');
      await v.addRound(window.app, { span: a, name: 'Installation', winner: 'a', auto: true });
      await new Promise(r => setTimeout(r, 300));
      await v.addRound(window.app, { span: b, name: 'Launch', winner: 'b', auto: true }); }, [a, b]);
    await P.waitForFunction(() => (window.app.doc.versus?.rounds || []).length === 2);
    await P.waitForTimeout(400);
    const before = await P.evaluate(() => window.app.doc.versus.rounds.map(r => [r.t0, r.t1]));
    // the playhead where Launch starts, ⚔ VS ROUND, "Put a recording in here", the extra take
    await P.evaluate(t => { window.app.select([], null); window.app.seek(t); window.app.cmd('versus-round'); }, before[1][0]);
    await P.waitForSelector('#vs-round-ok');
    await P.locator('.vs-ins button[data-v="insert"]').click();
    await P.selectOption('.vs-ins-rec', ids[2]);
    await P.locator('.vs-dialog .vs-round-name').fill('Speed');
    if (process.env.INS_SHOT) await P.locator('.modal').first().screenshot({ path: process.env.INS_SHOT });
    await P.locator('.vs-dialog .vs-pick button[data-v="a"]').click();
    await P.click('#vs-round-ok');
    await P.waitForFunction(() => (window.app.doc.versus?.rounds || []).length === 3);
    await P.waitForTimeout(500);
    const got = await P.evaluate(() => { const d = window.app.doc, sc = d.clips.find(c => c.element?.kind === 'vsScore');
      const end = Math.max(...d.clips.filter(c => !c.versus && c.type === 'media').map(c => c.start + c.duration));
      return { rounds: d.versus.rounds.map(r => [r.name, Math.round(r.t0 * 10) / 10, Math.round(r.t1 * 10) / 10, r.winner]), total: sc.element.total, scoreEnd: Math.round((sc.start + sc.duration) * 10) / 10, end: Math.round(end * 10) / 10,
        sections: d.labels.filter(l => l.vs).map(l => l.text) }; });
    const r10 = v => Math.round(v * 10) / 10;
    const [[i0, i1], [l0, l1]] = before;
    assert.deepEqual(got.rounds, [['Installation', r10(i0), r10(i1), 'a'], ['Speed', r10(l0), r10(l0 + 10), 'a'], ['Launch', r10(l0 + 10), r10(l1 + 10), 'b']]);
    assert.deepEqual(got.sections, ['Installation', 'Speed', 'Launch']);
    assert.equal(got.total, 3, 'the bars count all three');
    assert.ok(got.scoreEnd >= got.end - 0.01, `the bars run to the end of the video: ${got.scoreEnd} of ${got.end}`);
    assert.deepEqual(F.errors, []);
  } finally { await F.close(); }
});

test('(1.23) ＋ STEP in a tutorial: a step at the playhead, its title and corner badge; what you’ll need; the graphics follow the section', { skip }, async () => {
  const F = await openEditor(chromium, { doc: testDoc(), layout: null });
  const P = F.page;
  try {
    await P.evaluate(() => {
      const app = window.app; app.commit(d => { d.clips = []; d.markers = []; d.labels = []; d.style = 'tutorial'; });
      app.addRecording({ media: [{ role: 'screen', file: 'a.mp4', kind: 'video', width: 1920, height: 1080, duration: 40, hasAudio: false }, { role: 'mic', file: 'a.wav', kind: 'audio', duration: 40, hasAudio: true }], offsets: {} }, { cursorOffset: 0 });
      app.select([], null); app.seek(0);
    });
    await P.waitForFunction(() => document.body.classList.contains('has-parts'));
    assert.equal(await P.locator('#toolstrip .part-key').textContent(), '＋ STEP');
    for (const [at, name] of [[0, 'Sketch the face'], [14, 'Ink it']]) {
      await P.evaluate(t => { window.app.seek(t); window.app.cmd('part-here'); }, at);
      await P.waitForSelector('#part-ok');
      await P.locator('.part-dialog .part-name').fill(name);
      await P.click('#part-ok');
      await P.waitForFunction(n => window.app.doc.labels.some(l => l.part && l.text === n), name);
    }
    await P.evaluate(() => window.app.cmd('story-items'));
    await P.waitForSelector('#items-ok');
    await P.fill('.items-text', 'Pencil\nPaper\nPen\nEraser');
    await P.click('#items-ok');
    await P.waitForFunction(() => window.app.doc.clips.some(c => c.story && c.element.kind === 'itemsList'));
    const g = () => P.evaluate(() => window.app.doc.clips.filter(c => c.story).sort((a, b) => a.start - b.start || a.element.kind.localeCompare(b.element.kind)).map(c => [c.element.kind, c.element.sub || '', (c.element.text || '').split('\n')[0], Math.round(c.start * 10) / 10]));
    const first = await g();
    assert.deepEqual(first.map(x => x.slice(0, 3)), [['stepProgress', '', ''], ['stepTitle', 'STEP 1', 'Sketch the face'], ['stepBadge', 'STEP 1', 'Sketch the face'], ['itemsList', '', 'Pencil'], ['stepTitle', 'STEP 2', 'Ink it'], ['stepBadge', 'STEP 2', 'Ink it']]);
    // the step's section dragged on the ruler: its graphics follow
    await P.evaluate(() => window.app.commit(d => { const l = d.labels.find(x => x.text === 'Ink it'); l.t0 = 20; d.labels.find(x => x.text === 'Sketch the face').t1 = 20; }));
    await P.waitForFunction(() => window.app.doc.clips.some(c => c.story && c.element.kind === 'stepTitle' && Math.abs(c.start - 20) < 0.01));
    if (process.env.STEP_SHOT) { await P.evaluate(() => window.app.seek(4)); await P.waitForTimeout(400); await P.locator('#stage-wrap').screenshot({ path: process.env.STEP_SHOT }); }
    assert.deepEqual(F.errors, []);
  } finally { await F.close(); }
});

test('(1.23) ＋ INSERT: the style’s own first; every graphic goes in; replay, pros and cons, the verdict, a blooper, YouTube chapters', { skip }, async () => {
  const F = await openEditor(chromium, { doc: testDoc(), layout: null });
  const P = F.page;
  try {
    await P.evaluate(() => {
      const app = window.app; app.commit(d => { d.clips = []; d.markers = []; d.labels = []; d.style = 'review'; });
      app.addRecording({ media: [{ role: 'screen', file: 'a.mp4', kind: 'video', width: 1920, height: 1080, duration: 60, hasAudio: false }, { role: 'mic', file: 'a.wav', kind: 'audio', duration: 60, hasAudio: true }], offsets: {} }, { cursorOffset: 0 });
      app.select([], null);
    });
    // the menu: Review's first
    await P.evaluate(() => window.app.cmd('insert-story'));
    await P.waitForSelector('.pop-menu');
    const items = await P.locator('.pop-menu button span').allTextContents();
    assert.equal(items[0], 'REVIEW'); assert.ok(items.includes('Rating') && items.includes('Verdict stamp') && items.includes('Countdown 3… 2… 1…'));
    await P.keyboard.press('Escape');
    // every graphic insert, through its dialog
    const kinds = await P.evaluate(async () => {
      const { INSERTS, runInsert } = await import('./inserts.js'), out = [];
      let t = 1;
      for (const i of INSERTS.filter(x => x.kind)) {
        window.app.seek(t); t += 0.5;
        await runInsert(window.app, i);
        const ok = document.querySelector('#ins-ok'); if (ok) ok.click();
        out.push(window.app.doc.clips.some(c => c.extra === i.id && c.element?.kind === i.kind) ? i.kind : `missing ${i.id}`);
      }
      return out;
    });
    assert.ok(!kinds.some(k => k.startsWith('missing')), kinds.join(', '));
    // ratings 8/10 and 9/10 → the verdict: BUY IT, 8.5
    await P.evaluate(() => window.app.commit(d => { const rs = d.clips.filter(c => c.element?.kind === 'ratingMeter'); rs[0].element.score = 8; d.clips.push({ ...structuredClone(rs[0]), id: 'r2', element: { ...rs[0].element, score: 9 } }); }));
    await P.evaluate(async () => { window.app.seek(30); (await import('./inserts.js')).runInsert(window.app, (await import('./inserts.js')).INSERTS.find(i => i.id === 'verdict')); });
    await P.waitForSelector('#ins-ok'); await P.click('#ins-ok');
    assert.deepEqual(await P.evaluate(() => { const v = window.app.doc.clips.find(c => c.element?.kind === 'verdictStamp'); return [v.element.text, v.element.sub]; }), ['BUY IT', 'Score 8.5/10']);
    // a pro and a con: one running list, both in it
    for (const [id, text] of [['pro', 'Runs offline'], ['con', 'Big download']]) {
      await P.evaluate(async id => { window.app.seek(id === 'pro' ? 10 : 20); const m = await import('./inserts.js'); m.runInsert(window.app, m.INSERTS.find(i => i.id === id)); }, id);
      await P.waitForSelector('#ins-ok'); await P.fill('.vs-dialog input', text); await P.click('#ins-ok');
    }
    assert.deepEqual(await P.evaluate(() => { const l = window.app.doc.clips.filter(c => c.extra === 'pros'); return [l.length, l[0].element.items.map(i => [i.pro, i.text, Math.round(i.t)])]; }), [1, [[true, 'Runs offline', 0], [false, 'Big download', 10]]]);
    // instant replay at 12 s: 6 s of slowed replay in, everything after 12 s moved 6 s on
    const rp = await P.evaluate(async () => { const d0 = window.app.doc, mic = d0.clips.find(c => d0.media.find(m => m.id === c.media)?.kind === 'audio'); const before = mic.start + mic.duration;
      const m = await import('./inserts.js'); window.app.seek(12); await m.runInsert(window.app, m.INSERTS.find(i => i.id === 'replay'));
      const d = window.app.doc, r = d.clips.find(c => c.name === 'Replay'), end = Math.max(...d.clips.filter(c => d.media.find(x => x.id === c.media)?.kind === 'audio').map(c => c.start + c.duration));
      return { replay: [r.start, r.duration, r.speed, r.in], moved: Math.round((end - before) * 10) / 10, tag: d.clips.some(c => c.element?.kind === 'replayTag') }; });
    assert.deepEqual(rp, { replay: [12, 6, 0.5, 9], moved: 6, tag: true });
    // YouTube chapters: from the sections
    await P.evaluate(() => window.app.commit(d => { d.labels = [{ id: 'l1', t0: 0, t1: 20, text: 'Unboxing' }, { id: 'l2', t0: 20, t1: 40, text: 'The good' }, { id: 'l3', t0: 40, t1: 66, text: 'Verdict' }]; }));
    await P.evaluate(async () => { const m = await import('./inserts.js'); await m.runInsert(window.app, m.INSERTS.find(i => i.id === 'chapters')); });
    await P.waitForSelector('.yt-chapters');
    assert.equal(await P.inputValue('.yt-chapters'), '0:00 Unboxing\n0:20 The good\n0:40 Verdict');
    await P.keyboard.press('Escape');
    assert.deepEqual(F.errors, []);
  } finally { await F.close(); }
});
