// (1.23) STORY PARTS: steps of a tutorial, chapters of a documentary, parts of a review, moments of a reaction. Each
// is a section on the ruler (like a versus round), and its graphics are built from the sections: a title as it starts
// (STEP 2, CHAPTER TWO…), a tutorial's step badge in the corner for the whole step (with a picture of what it makes),
// and a tutorial's "what you'll need" list. ＋ STEP (＋ CHAPTER, ＋ PART, ＋ MOMENT) puts one in at the playhead: on the
// clips already there, or a recording put in there (or recorded now) with everything after it moved over.
import { el, toast, modal } from './ui.js';
import { uid, newElementClip, addTrack } from './model.js';
import { KITS } from './lib/stylekit.js';

export const KINDS = {
  tutorial: { one: 'Step', title: 'stepTitle', badge: 'stepBadge', color: '#3ff2a0', num: n => `STEP ${n}` },
  documentary: { one: 'Chapter', title: 'chapterCard', color: '#ffb347', num: n => `CHAPTER ${WORDS[n] || n}` },
  review: { one: 'Part', title: 'partTitle', color: '#ff4d4d', num: n => `PART ${n}` },
  reaction: { one: 'Moment', title: 'partTitle', color: '#b36bff', num: n => `MOMENT ${n}` },
};
const WORDS = ['ZERO', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'TEN', 'ELEVEN', 'TWELVE'];
const TRACKS = { titles: 'Story · titles', badge: 'Story · step', items: 'Story · items', bar: 'Story · progress' };
const TITLE_LEN = { stepTitle: 2.6, chapterCard: 4, partTitle: 2.4 };

/** The project's kind of parts: its style's (or its plan's), else steps. */
export const kindOf = doc => (KINDS[doc?.style] ? doc.style : KINDS[doc?.plan?.kind] ? doc.plan.kind : 'tutorial');
/** The parts: the sections that are steps/chapters/parts (made here, or from a story template's recording). */
export const partsOf = doc => (doc?.labels || []).filter(l => l.part || l.plan).sort((a, b) => a.t0 - b.t0);
const sigOf = doc => JSON.stringify([kindOf(doc), doc.storyItems || null, doc.storyProgress ?? null, doc.storyHype ?? null, ...partsOf(doc).map(l => [Math.round(l.t0 * 100), Math.round(l.t1 * 100), l.text, l.pic || ''])]);

/** The graphics, built again from the sections (after any change to them: moved, resized, renamed, taken out). */
export function buildParts(app) {
  const doc = app.doc; if (!doc) return;
  const kind = kindOf(doc), K = KINDS[kind], kit = KITS[kind] || {};
  app.commit(d => {
    d.clips = d.clips.filter(c => !c.story);
    const parts = partsOf(d);
    const tr = {};
    // (1.23) a tutorial's progress bar (two steps or more), a reaction's hype meter (each moment pushes it up): on unless turned off
    const bar = (kind === 'tutorial' && parts.length >= 2 && d.storyProgress !== false) || (kind === 'reaction' && parts.length >= 1 && d.storyHype !== false);
    const want = parts.length ? ['bar', 'items', 'badge', 'titles'].filter(k => k !== 'badge' || K.badge).filter(k => k !== 'items' || (kind === 'tutorial' && d.storyItems)).filter(k => k !== 'bar' || bar) : [];
    for (const key of ['bar', 'items', 'badge', 'titles']) {
      let t = d.tracks.find(x => x.story === key);
      if (!want.includes(key)) { if (t && !d.clips.some(c => c.track === t.id)) d.tracks = d.tracks.filter(x => x !== t); continue; }
      if (!t) { t = addTrack(d, 0); t.name = TRACKS[key]; t.story = key; }
      tr[key] = t.id;
    }
    const put = (key, start, dur, kind2, element, at, name) => {
      const c = newElementClip(tr[key], start, kind2, at || { x: 0.5, y: 0.5, scale: 1 }, dur);
      c.element = { kind: kind2, ...element }; c.story = true; c.name = name; d.clips.push(c); return c;
    };
    const col = { accent: kit.accent || K.color, color: kit.color || '#ffffff' };
    parts.forEach((l, i) => {
      const len = l.t1 - l.t0; if (len < 0.8) return;
      const sub = K.num(i + 1), tl = Math.min(TITLE_LEN[K.title] || 2.5, Math.max(0.8, len - 0.2));
      const at = K.title === 'chapterCard' ? { x: 0.5, y: 0.5, scale: 1 } : K.title === 'stepTitle' ? { x: 0.5, y: 0.78, scale: 0.8 } : { x: 0.42, y: 0.8, scale: 0.8 };
      put('titles', l.t0, tl, K.title, { sub, text: l.text || sub, ...col }, at, `${K.one} ${i + 1} · title`);
      if (K.badge && len > tl + 1) put('badge', l.t0 + tl - 0.2, len - tl + 0.2, K.badge, { sub, text: l.text || sub, ...col, ...(l.pic ? { img1: l.pic } : {}) }, { x: 0.83, y: l.pic ? 0.3 : 0.11, scale: 0.6 }, `${K.one} ${i + 1} · badge`);
    });
    if (bar) {
      const a = parts[0].t0, b = parts[parts.length - 1].t1;
      if (kind === 'tutorial') put('bar', a, b - a, 'stepProgress', { steps: parts.map((l, i) => [l.t0 - a, l.text || `Step ${i + 1}`]), accent: col.accent }, { x: 0.5, y: 0.035, scale: 0.85 }, 'Steps progress');
      else put('bar', a, b - a, 'hypeMeter', { marks: parts.map(l => l.t0 - a + 0.3), accent: col.accent }, { x: 0.955, y: 0.5, scale: 0.75 }, 'Hype meter');
    }
    // what you'll need: at the start of the first step, a few seconds
    if (kind === 'tutorial' && d.storyItems && parts.length) {
      const n = String(d.storyItems).split('\n').filter(Boolean).length;
      put('items', parts[0].t0 + Math.min(TITLE_LEN.stepTitle, parts[0].t1 - parts[0].t0), Math.max(4, 1.6 + n * 0.6), 'itemsList', { head: 'What you’ll need', text: d.storyItems, ...col }, { x: 0.2, y: 0.5, scale: 0.7 }, 'What you’ll need');
    }
    d.storySig = sigOf(d);
  });
}
/** After a change: rebuilt when the sections (or the list) changed since the last build. */
export function syncParts(app) {
  const doc = app.doc; if (!doc || app._partsBuilding) return;
  const has = partsOf(doc).length || doc.clips.some(c => c.story);
  if (!has || sigOf(doc) === doc.storySig) return;
  app._partsBuilding = true;
  try { buildParts(app); } finally { app._partsBuilding = false; }
}

/** ＋ STEP: a part put in at the playhead. */
export async function insertPart(app, opts = {}) {
  const doc = app.doc; if (!doc || document.querySelector('#part-ok')) return;
  const kind = kindOf(doc), K = KINDS[kind];
  const t = opts.at ?? app.player?.time ?? 0;
  const parts = partsOf(doc), into = parts.find(l => t > l.t0 + 0.5 && t < l.t1 - 0.5), next = parts.find(l => l.t0 > t + 0.5);
  const editEnd = Math.max(0, ...doc.clips.filter(c => !c.story && !c.versus && c.type === 'media').map(c => c.start + c.duration));
  const stop = from => { // the next cut, section or marker 3 s to 2 min on, else 30 s on
    const cuts = [];
    for (const x of doc.clips) if (!x.story && !x.versus && x.type === 'media') cuts.push(x.start, x.start + x.duration);
    for (const l of doc.labels || []) cuts.push(l.t0, l.t1);
    for (const m of doc.markers || []) cuts.push(m.t);
    const n = cuts.filter(v => v >= from + 3 && v <= from + 120).sort((a, b) => a - b)[0];
    return Math.min(Math.max(editEnd, from + 1), n ?? from + 30);
  };
  const recs = insertables(doc);
  const st = { name: opts.name || `${K.one} ${parts.filter(l => l.t0 < t).length + 1}`, mode: 'here', key: recs[0]?.key || '', pic: '' };
  const mmss = v => `${Math.floor(v / 60)}:${String(Math.floor(v % 60)).padStart(2, '0')}`;
  const go = async () => {
    let span;
    if (st.mode === 'record') { app._insertAt = { t, part: { name: st.name, pic: st.pic } }; (await import('./recorder.js')).openRecorder(app); return; }
    if (st.mode === 'insert' && st.key) {
      const { insertRecordingAt } = await import('./app.js');
      let got = { gap: 0 };
      app.commit(d => { got = insertRecordingAt(d, st.key, t); });
      if (!got.gap) { toast('That recording has nothing to put in.', 5000); return; }
      span = [t, t + got.gap];
    } else span = [t, into ? into.t1 : next ? next.t0 : stop(t)];
    addPartAt(app, span, st.name, st.pic);
  };
  if (opts.auto) { if (opts.span) { addPartAt(app, opts.span, st.name, opts.pic || ''); } return; }
  const seg = el('div', { class: 'seg vs-ins' });
  const recSel = recs.length ? el('select', { class: 'part-rec', onchange: e => { st.key = e.target.value; } }, ...recs.map(r => el('option', { value: r.key, text: `${r.name} · ${mmss(r.dur)}` }))) : null;
  const pics = doc.media.filter(m => m.kind === 'image');
  const picSel = kind === 'tutorial' && pics.length ? el('select', { class: 'part-pic', onchange: e => { st.pic = e.target.value; } }, el('option', { value: '', text: 'None' }), ...pics.map(m => el('option', { value: m.file ? m.id : m.id, text: m.name || 'Picture' }))) : null;
  const note = el('p', { class: 'note' });
  const paint = () => {
    seg.replaceChildren(...[['here', 'The clips already here'], ...(recs.length ? [['insert', 'Put a recording in here']] : []), ['record', 'Record it now']].map(([v, label]) =>
      el('button', { type: 'button', class: st.mode === v ? 'on' : '', 'data-v': v, text: label, onclick: () => { st.mode = v; paint(); } })));
    recSel?.closest('.row')?.toggleAttribute('hidden', st.mode !== 'insert');
    note.textContent = st.mode === 'here' ? `A new ${K.one.toLowerCase()} starts at ${mmss(t)}${into ? ` (it splits “${into.text}”)` : ''}. Drag its edges on the ruler to change where it ends.`
      : st.mode === 'insert' ? 'The recording goes in at the playhead; everything after it moves over to make room (nothing is cut out).'
      : 'Reel opens the recorder; when you stop, the recording goes in at the playhead and everything after it moves over.';
  };
  const body = el('div', { class: 'vs-dialog part-dialog' }, note,
    el('div', { class: 'row' }, el('label', { text: 'In it' }), seg),
    recSel ? el('div', { class: 'row', hidden: true }, el('label', { text: 'Which' }), recSel) : null,
    el('div', { class: 'row' }, el('label', { text: K.one }), el('input', { type: 'text', class: 'part-name', value: st.name, maxlength: 60, oninput: e => { st.name = e.target.value; } })),
    picSel ? el('div', { class: 'row' }, el('label', { text: 'Its picture' }), picSel) : null);
  paint();
  modal(`＋ ${K.one} here`, body, [
    { label: 'Cancel', onClick: x => x() },
    { label: `Add the ${K.one.toLowerCase()}`, cls: 'hw amber', id: 'part-ok', onClick: async x => { st.name = body.querySelector('.part-name').value.trim() || st.name; x(); await go(); } },
  ]);
  setTimeout(() => body.querySelector('.part-name')?.select(), 50);
}
/** A part on [t0, t1]: one it's inside of ends where it starts; then the graphics. */
export function addPartAt(app, span, name, pic) {
  const kind = kindOf(app.doc), K = KINDS[kind];
  app.commit(d => {
    const labs = d.labels || (d.labels = []);
    for (const l of labs.filter(l => (l.part || l.plan))) {
      if (l.t0 < span[0] - 0.01 && l.t1 > span[0] + 0.01) l.t1 = span[0];
      if (l.t0 >= span[0] - 0.01 && l.t1 <= span[1] + 0.01) { labs.splice(labs.indexOf(l), 1); continue; }
      if (l.t0 < span[1] - 0.01 && l.t1 > span[1] + 0.01 && l.t0 >= span[0] - 0.01) l.t0 = span[1];
    }
    labs.push({ id: uid('lb'), t0: span[0], t1: span[1], text: String(name || K.one).slice(0, 60), color: K.color, part: kind, ...(pic ? { pic } : {}) });
    labs.sort((a, b) => a.t0 - b.t0);
  });
  buildParts(app);
  toast(`${K.one} added: ${name}. Its section is on the ruler: drag it, drag its edges, double-click to rename, right-click to take it out.`, 6000);
}
/** A tutorial's "what you'll need" list (one a line; empty: none). */
export function itemsDialog(app) {
  const ta = el('textarea', { rows: 6, class: 'items-text', value: app.doc.storyItems || '', placeholder: 'Pencil\nPaper\nPen\nEraser' });
  modal('What you’ll need', el('div', { class: 'vs-dialog' }, el('p', { class: 'note', text: 'One a line. It shows at the start of step 1, each item ticked as it comes in.' }), ta), [
    { label: 'Cancel', onClick: x => x() },
    { label: 'Done', cls: 'hw amber', id: 'items-ok', onClick: x => { const v = ta.value.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 10).join('\n'); x(); app.commit(d => { d.storyItems = v || undefined; }); buildParts(app); } },
  ]);
}
/** What can be put in at the playhead: each recording (its files together), each video you imported. */
function insertables(doc) {
  const out = [], seen = new Set();
  for (const m of doc.media || []) {
    if (m.kind !== 'video' && m.kind !== 'audio') continue;
    if (m.recording) {
      if (seen.has(m.recording)) continue; seen.add(m.recording);
      const all = doc.media.filter(x => x.recording === m.recording && x.role !== 'app');
      const lab = (doc.labels || []).find(l => l.recording === m.recording);
      out.push({ key: m.recording, name: lab?.text || (all[0].name || 'Recording').replace(/^(Screen|Microphone) /, 'Recording '), dur: Math.max(...all.map(x => x.duration || 0)) });
    } else if (m.kind === 'video' && !m.sfx) out.push({ key: m.id, name: m.name || 'Video', dur: m.duration || 0 });
  }
  return out.reverse();
}
