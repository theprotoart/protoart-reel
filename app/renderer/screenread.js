// (1.23) Screen reading, with VisionPsy2 (a small vision model, run on this Mac by llama.cpp; nothing leaves the Mac):
//  · 🔒 Privacy check: looks through the screen recordings (each time the screen changes) for email addresses, phone
//    numbers, passwords, API keys, account numbers, addresses and pop-up notifications, lists what it found, and
//    puts a pixelated blur over the ticked ones (a Privacy blur on a track just above the recording: move it,
//    resize it or delete it like any call-out).
//  · Names from the screen: reads the window title and heading in each ⚔ round (or part, or chapter) and suggests a
//    short name for it; and the YouTube description, with the chapters and their times.
import { el, modal, toast } from './ui.js';
import { mediaById, sourceTime, propsAt, animated, newCalloutClip, addTrack } from './model.js';
import { PRIVACY_PROMPT, NAME_PROMPT, KINDS, parseFindings, masked, joinSpans, changedFrames, parseName, youtubeDescription } from './lib/screenread.js';

const fmt = t => { t = Math.max(0, t); const m = Math.floor(t / 60), s = Math.floor(t % 60); return `${m}:${String(s).padStart(2, '0')}`; };

/** Ready to read the screen? If not set up yet, offers GET SCREEN READING (a one-time download) and waits for it. */
export async function ensureVision(app) {
  if (!app.api.visionStatus) { toast('This build can’t read the screen yet.', 4000); return false; }
  const st = await app.api.visionStatus();
  if (st.ready) return true;
  return new Promise(resolve => {
    const bar = el('div', { class: 'progress' }, el('i', { style: { width: '0%' } })), note = el('p', { class: 'note', text: '' });
    let running = false, done = false;
    const listener = ev => { if (ev?.what !== 'vision') return; note.textContent = ev.text || ''; if (Number.isFinite(ev.f)) bar.firstChild.style.width = `${Math.round(ev.f * 100)}%`; };
    const dlg = modal('🔍 Screen reading', el('div', { class: 'newdoc' },
      el('p', { text: 'Reel can read what’s on your screen recordings, to find private details to blur and to name your rounds and chapters. It uses VisionPsy2, a small vision model, run on this Mac: nothing you record is sent anywhere.' }),
      el('p', { class: 'note', text: `One-time download, about ${st.downloadMb} MB: VisionPsy2-850M (Tether’s QVAC, Apache-2.0) from Hugging Face, and llama.cpp (MIT), which runs it, from GitHub. Each file is checked against the checksum its site publishes.${st.appleSilicon ? '' : ' On an Intel Mac it works, but slowly.'}` }),
      bar, note), [
      { label: 'Not now', onClick: c => c() },
      { label: 'GET SCREEN READING', cls: 'hw amber', onClick: async (c, btn) => {
        if (running) return;
        running = true; btn.disabled = true;
        app.aiListeners.add(listener);
        try { await app.api.visionSetup(); done = true; toast('Screen reading is ready.', 3000); c(); }
        catch (e) { note.textContent = /Cancelled/.test(e.message) ? 'Stopped.' : `Couldn’t set it up: ${e.message}`; btn.disabled = false; running = false; }
        finally { app.aiListeners.delete(listener); }
      } },
    ], { onClose: () => { if (running && !done) app.api.visionSetupCancel(); resolve(done); } });
    void dlg;
  });
}

/** The screen recordings showing between from and to: video clips (not the versus graphics). */
function screenClips(doc, from, to) {
  return doc.clips.filter(c => {
    if (c.type !== 'media' || c.versus || c.audioOnly) return false;
    const m = mediaById(doc, c.media);
    return m && m.kind === 'video' && c.start < to && c.start + c.duration > from && !(doc.tracks.find(t => t.id === c.track)?.hidden);
  });
}

/** Frames of a clip at timeline times: { greys } (tiny, to see changes) or { jpegs } (for the model), by a worker. */
function framesOf(app, c, times, { greyOnly = false, maxW = 1280, onFrame } = {}) {
  const m = mediaById(app.doc, c.media);
  return new Promise((resolve, reject) => {
    const w = new Worker('screenframes-worker.js', { type: 'module' });
    const out = new Array(times.length).fill(null);
    w.onmessage = e => {
      const d = e.data;
      if (d.type === 'frame') { out[d.i] = greyOnly ? d.grey : d.jpeg; onFrame?.(d.i); }
      else if (d.type === 'done') { w.terminate(); resolve(out); }
      else if (d.type === 'error') { w.terminate(); reject(new Error(d.message)); }
    };
    w.onerror = e => { w.terminate(); reject(new Error(e.message || 'Couldn’t read the recording')); };
    w.postMessage({ type: 'start', url: app.player.urlFor(m), times: times.map(t => sourceTime(c, t)), greyOnly, maxW });
    app._screenWorker = w;
  });
}

/** Where a box on the recording (0..1 of its frame) is on the canvas (0..1), at timeline time t. */
function toCanvas(doc, c, box, t) {
  const m = mediaById(doc, c.media), W = doc.canvas.width, H = doc.canvas.height;
  const p = propsAt(animated(c, t - c.start), t - c.start), crop = p.crop || [0, 0, 0, 0];
  const sw = m.width || W, sh = m.height || H;
  const cw = sw * (1 - crop[0] - crop[2]), ch = sh * (1 - crop[1] - crop[3]);
  const fit = Math.min(W / Math.max(1, cw), H / Math.max(1, ch));
  const rw = cw * fit * p.scale, rh = ch * fit * p.scale, left = p.x * W - rw / 2, top = p.y * H - rh / 2;
  const X = v => (left + (v * sw - crop[0] * sw) * rw / cw) / W, Y = v => (top + (v * sh - crop[1] * sh) * rh / ch) / H;
  return [X(box[0]), Y(box[1]), X(box[2]), Y(box[3])];
}

// ------------------------------------------------------------------ 🔒 Privacy check
export async function privacyCheck(app) {
  if (!app.doc) return;
  if (!(await ensureVision(app))) return;
  const doc = app.doc, rg = doc.range && doc.range.out > (doc.range.in || 0) ? doc.range : null;
  const end = Math.max(0, ...doc.clips.map(c => c.start + c.duration));
  const from = rg ? rg.in : 0, to = rg ? rg.out : end;
  const clips = screenClips(doc, from, to);
  if (!clips.length) { toast('No screen recordings to check here.', 4000); return; }
  const status = el('p', { class: 'note', text: '' }), bar = el('div', { class: 'progress' }, el('i', { style: { width: '0%' } }));
  const list = el('div', { class: 'privacy-list' });
  let stop = false, spans = [], running = true;
  const blurBtn = { label: 'Blur the ticked', cls: 'hw amber', onClick: (c, btn) => { if (running) return; const n = blurSpans(app, spans.filter(s => s.on)); if (n) { toast(`🔒 Blurred ${n} place${n === 1 ? '' : 's'} (Privacy blur, on a track just above the recording). Drag a blur to move or resize it; ⌘Z undoes.`, 6000); c(); } btn.blur(); } };
  modal('🔒 Privacy check', el('div', { class: 'newdoc' },
    el('p', { text: `Looking through ${clips.length === 1 ? 'the screen recording' : `the ${clips.length} screen recordings`}${rg ? ' between In and Out' : ''} for private details: email addresses, phone numbers, passwords, API keys, account numbers, addresses and pop-up notifications. It looks each time the screen changes.` }),
    bar, status, list,
    el('p', { class: 'note', text: 'A small model can miss things or see things that aren’t there: look through the video yourself too before you publish it.' })), [
    { label: 'Close', onClick: c => { stop = true; c(); } },
    blurBtn,
  ], { onClose: () => { stop = true; try { app._screenWorker?.terminate(); } catch { /* gone */ } }, wide: true });

  // 1) where the screen changes (tiny greys every 2 s), 2) the model on each of those frames
  const STEP = 2, hits = [];
  try {
    const plan = [];
    for (const c of clips) {
      const a = Math.max(c.start, from), b = Math.min(c.start + c.duration, to), times = [];
      for (let t = a + 0.25; t < b; t += STEP) times.push(t);
      if (!times.length) continue;
      status.textContent = `Finding where the screen changes in “${c.name || 'the recording'}”…`;
      const greys = await framesOf(app, c, times, { greyOnly: true, onFrame: i => { bar.firstChild.style.width = `${Math.round((i / times.length) * 15)}%`; } });
      if (stop) return;
      let looks = changedFrames(greys, times, { change: 5, every: 20 });
      if (looks.length > 400) looks = looks.filter((_, k) => k % Math.ceil(looks.length / 400) === 0);
      plan.push({ c, times, looks });
    }
    const total = plan.reduce((n, p) => n + p.looks.length, 0);
    let done = 0;
    for (const { c, times, looks } of plan) {
      const jpegs = await framesOf(app, c, looks.map(l => times[l.i]));
      for (let k = 0; k < looks.length; k++) {
        if (stop) return;
        status.textContent = `Reading the screen: ${done + 1} of ${total} (${fmt(times[looks[k].i])})…`;
        if (jpegs[k]) {
          let found = [];
          try { found = parseFindings(await app.api.visionAsk(jpegs[k], PRIVACY_PROMPT, 400)); } catch (e) { status.textContent = e.message; }
          for (const f of found) hits.push({ ...f, t0: looks[k].t0, t1: looks[k].t1, clip: c.id });
          if (found.length) { spans = joinSpans(hits).map(s => ({ ...s, on: true })); drawList(); }
        }
        done++; bar.firstChild.style.width = `${15 + Math.round((done / Math.max(1, total)) * 85)}%`;
      }
    }
    spans = joinSpans(hits).map(s => ({ ...s, on: true }));
    drawList();
    status.textContent = spans.length ? `Found ${spans.length} thing${spans.length === 1 ? '' : 's'} to look at. Untick any that are fine to show, then Blur the ticked.` : 'Nothing private found. 👍';
    app.doc.privacyChecked = new Date().toISOString(); app.setDirty?.(true);
  } catch (e) { status.textContent = `The check stopped: ${e.message}`; }
  finally { running = false; app.api.visionStop?.(); }

  function drawList() {
    list.replaceChildren(...spans.map(s => {
      const cb = el('input', { type: 'checkbox', checked: s.on, onchange: () => { s.on = cb.checked; } });
      return el('div', { class: 'privacy-row' },
        el('label', {}, cb, el('b', { text: KINDS[s.kind] || s.kind }), ' ', el('span', { class: 'mono', text: masked(s) })),
        el('span', { class: 'note', text: ` ${fmt(s.t0)}–${fmt(s.t1)}${s.box ? '' : ' · where on screen not known: the blur goes in the middle, drag it there'}` }),
        el('button', { class: 'mini', type: 'button', text: '👁', title: 'Show me', onclick: () => { app.player.seek(s.t0 + Math.min(0.5, (s.t1 - s.t0) / 2)); } }));
    }));
  }
}

/** Puts a Privacy blur over each span: on a track just above its recording. Returns how many. */
export function blurSpans(app, spans) {
  let n = 0;
  app.commit(d => {
    for (const s of spans) {
      const c = d.clips.find(k => k.id === s.clip); if (!c) continue;
      const t0 = Math.max(c.start, s.t0), t1 = Math.min(c.start + c.duration, s.t1); if (t1 - t0 < 0.05) continue;
      const b = s.box ? toCanvas(d, c, s.box, (t0 + t1) / 2) : null;
      const pad = 0.006;
      const [x1, y1, x2, y2] = b ? [b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad] : [0.35, 0.45, 0.65, 0.55];
      // its track: just above the recording's (made if the one there is busy)
      const at = d.tracks.findIndex(t => t.id === c.track);
      let tr = at > 0 && d.tracks[at - 1].privacy ? d.tracks[at - 1] : null;
      if (tr && d.clips.some(k => k.track === tr.id && k.start < t1 && k.start + k.duration > t0)) tr = null;
      if (!tr) { tr = addTrack(d, Math.max(0, at)); tr.name = 'Privacy'; tr.privacy = true; tr.color = '#5c5f66'; }
      const k = newCalloutClip(tr.id, t0);
      k.duration = t1 - t0; k.name = `Privacy blur · ${KINDS[s.kind] || s.kind}`;
      k.callout = { ...k.callout, privacy: true, shape: 'rect', x: (x1 + x2) / 2, y: (y1 + y2) / 2, w: Math.max(0.01, x2 - x1), h: Math.max(0.01, y2 - y1), dim: 0, blur: 0, zoom: 1, outline: 0, buildIn: 0, buildOut: 0 };
      k.transIn = { type: 'none', dur: 0 }; k.transOut = { type: 'none', dur: 0 };
      d.clips.push(k); n++;
    }
  });
  return n;
}

// ------------------------------------------------------------------ names from the screen
/** The parts to name: ⚔ rounds, else a story's parts, else chapter markers. [{ kind, id, t0, t1, name }] */
function partsToName(doc) {
  const labels = (doc.labels || []).filter(l => l.vs || l.part).sort((a, b) => a.t0 - b.t0);
  if (labels.length) return labels.map(l => ({ kind: 'label', id: l.id, t0: l.t0, t1: l.t1, name: l.text || '' }));
  const mk = (doc.markers || []).filter(m => !m.ums).sort((a, b) => a.t - b.t);
  const end = Math.max(0, ...doc.clips.map(c => c.start + c.duration));
  return mk.map((m, i) => ({ kind: 'marker', id: m.id, t0: m.t, t1: mk[i + 1]?.t ?? end, name: m.label || '' }));
}

export async function namesFromScreen(app) {
  if (!app.doc) return;
  const parts = partsToName(app.doc);
  if (!parts.length) { toast('Nothing to name yet: add ⚔ rounds (VS ROUND) or chapter markers first.', 5000); return; }
  if (!(await ensureVision(app))) return;
  const status = el('p', { class: 'note', text: '' }), bar = el('div', { class: 'progress' }, el('i', { style: { width: '0%' } }));
  const rows = el('div', { class: 'names-list' });
  let stop = false, running = true;
  const sugg = parts.map(p => ({ ...p, suggest: '', on: false, input: null }));
  const draw = () => rows.replaceChildren(...sugg.map(s => {
    const cb = el('input', { type: 'checkbox', checked: s.on, disabled: !s.suggest, onchange: () => { s.on = cb.checked; } });
    s.input = el('input', { type: 'text', value: s.suggest, placeholder: running ? 'reading…' : '(nothing read)', oninput: () => { s.suggest = s.input.value; s.on = cb.checked = !!s.input.value.trim(); cb.disabled = !s.input.value.trim(); } });
    return el('div', { class: 'names-row' }, cb, el('span', { class: 'note mono', text: fmt(s.t0) }), el('span', { class: 'names-old', text: s.name || '(no name)' }), el('span', { text: '→' }), s.input);
  }));
  draw();
  modal('🔍 Names from the screen', el('div', { class: 'newdoc' },
    el('p', { text: 'Reel reads the window title and heading in each part and suggests a short name. Change any before you use them.' }), bar, status, rows), [
    { label: 'Close', onClick: c => { stop = true; c(); } },
    { label: 'YouTube description…', onClick: () => youtubeDescriptionDialog(app) },
    { label: 'Use the ticked names', cls: 'hw amber', onClick: c => {
      const use = sugg.filter(s => s.on && s.suggest.trim());
      if (!use.length) { toast('Tick a name first.', 2500); return; }
      app.commit(d => { for (const s of use) { if (s.kind === 'label') { const l = (d.labels || []).find(x => x.id === s.id); if (l) l.text = s.suggest.trim(); } else { const m = (d.markers || []).find(x => x.id === s.id); if (m) m.label = s.suggest.trim(); } } });
      toast(`Renamed ${use.length} part${use.length === 1 ? '' : 's'}. ⌘Z undoes it.`, 4000);
      c();
    } },
  ], { onClose: () => { stop = true; }, wide: true });
  try {
    for (let i = 0; i < sugg.length; i++) {
      if (stop) return;
      const s = sugg[i];
      status.textContent = `Reading part ${i + 1} of ${sugg.length}…`;
      const t = s.t0 + Math.min(3, Math.max(0.5, (s.t1 - s.t0) * 0.25));
      const c = screenClips(app.doc, t, t + 0.01)[0];
      if (c) {
        const [jpeg] = await framesOf(app, c, [t]);
        if (jpeg) {
          try { const r = parseName(await app.api.visionAsk(jpeg, NAME_PROMPT, 120)); if (r) { s.suggest = r.name; s.on = !s.name || /^(round|part|chapter|step)\s*\d+$/i.test(s.name); } } catch (e) { status.textContent = e.message; }
        }
      }
      bar.firstChild.style.width = `${Math.round(((i + 1) / sugg.length) * 100)}%`;
      draw();
    }
    status.textContent = 'Done. Tick the names to use (the unnamed and numbered parts are ticked for you).';
  } finally { running = false; draw(); app.api.visionStop?.(); }
}

/** The YouTube description: the chapters with their times (from the rounds, parts or markers), and who won. */
export function youtubeDescriptionDialog(app) {
  const doc = app.doc; if (!doc) return;
  const parts = partsToName(doc);
  const labels = doc.labels || [];
  const vs = (doc.versusList || []).find(v => v.sections) || null;
  const rg = doc.range && doc.range.out > (doc.range.in || 0) ? doc.range : null;
  const chapters = parts.map(p => ({ t: p.t0, name: p.name || 'Part', winner: p.kind === 'label' ? labels.find(l => l.id === p.id)?.winner || null : null }));
  const text = youtubeDescription({ title: doc.name, chapters, a: vs?.a?.name || null, b: vs?.b?.name || null, from: rg ? rg.in : 0, to: rg ? rg.out : Infinity });
  const area = el('textarea', { rows: 16, spellcheck: true, style: { width: '100%', fontFamily: 'inherit' } }); area.value = text;
  modal('YouTube description', el('div', { class: 'newdoc' },
    el('p', { class: 'note', text: 'Chapters start at 0:00 and are at least 10 seconds apart, as YouTube needs. Times are from the export’s start (In, if you set one). Add your own lines before you paste it.' }), area), [
    { label: 'Close', onClick: c => c() },
    { label: 'Copy', cls: 'hw amber', onClick: async c => { try { await navigator.clipboard.writeText(area.value); toast('Copied: paste it into YouTube’s description.', 3000); c(); } catch { area.select(); toast('Press ⌘C to copy it.', 3000); } } },
  ], { wide: true });
}
