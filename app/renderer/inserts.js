// (1.23) ＋ INSERT: each style's own things to put in at the playhead (and a few for any style). Most are a graphic
// you fill in (a tip, a rating, a quote…); some change the edit itself: an instant replay (the last few seconds again,
// slowed down, everything after moving over), your face cam popping up big, pause & point (a freeze with an arrow and a
// circle), a blooper sent to a blooper reel at the end, and the chapter list for YouTube copied for your description.
import { el, toast, modal, popMenu } from './ui.js';
import { uid, newElementClip, newShapeClip, addTrack, isFree, openGap, mediaById } from './model.js';
import { ELEMENTS } from './lib/elements.js';
import { KITS } from './lib/stylekit.js';
import { kindOf as partKind, partsOf, buildParts } from './parts.js';

const ANY = null;
/** id, label, styles it's for (null: any), and what it does: a graphic (kind, how long, where) or run(app, t). */
export const INSERTS = [
  // tutorial
  { id: 'tip', label: 'Tip', styles: ['tutorial'], kind: 'tipNote', dur: 4, at: { x: 0.74, y: 0.2, scale: 0.7 }, el: { tone: 'tip', head: 'PRO TIP' } },
  { id: 'warn', label: 'Warning', styles: ['tutorial'], kind: 'tipNote', dur: 4, at: { x: 0.5, y: 0.18, scale: 0.75 }, el: { tone: 'warn', head: 'CAREFUL!', text: 'Save your work first' } },
  { id: 'before-after', label: 'Before / after', styles: ['tutorial', 'review'], kind: 'beforeAfter', dur: 6, at: { x: 0.5, y: 0.5, scale: 0.95 } },
  { id: 'zoom', label: 'Zoom on this', styles: ['tutorial', 'review', 'reaction'], run: app => app.cmd('punch-zoom') },
  { id: 'keys', label: 'Keyboard shortcut', styles: ['tutorial'], kind: 'keycaps', dur: 3.5, at: { x: 0.5, y: 0.8, scale: 0.7 } },
  { id: 'checkpoint', label: 'Checkpoint', styles: ['tutorial'], kind: 'checkpoint', dur: 4, at: { x: 0.75, y: 0.5, scale: 0.7 } },
  { id: 'progress', label: 'Steps progress bar', styles: ['tutorial'], run: app => toggleDoc(app, 'storyProgress', 'Progress bar', 'a bar at the top fills as the steps go by') },
  { id: 'done', label: 'You did it! card', styles: ['tutorial'], kind: 'doneCard', dur: 5, at: { x: 0.5, y: 0.5, scale: 1 } },
  // review
  { id: 'rating', label: 'Rating', styles: ['review'], kind: 'ratingMeter', dur: 4, at: { x: 0.5, y: 0.82, scale: 0.75 } },
  { id: 'verdict', label: 'Verdict stamp', styles: ['review'], run: verdict },
  { id: 'pro', label: 'Pro', styles: ['review'], run: (app, t) => proCon(app, t, true) },
  { id: 'con', label: 'Con', styles: ['review'], run: (app, t) => proCon(app, t, false) },
  { id: 'spec', label: 'Spec card', styles: ['review'], kind: 'specCount', dur: 3.5, at: { x: 0.76, y: 0.3, scale: 0.7 } },
  { id: 'unbox', label: 'Unboxing moment', styles: ['review'], kind: 'unboxing', dur: 3.5, at: { x: 0.5, y: 0.5, scale: 0.9 } },
  { id: 'price', label: 'Price tag', styles: ['review'], kind: 'priceTag', dur: 4, at: { x: 0.82, y: 0.42, scale: 0.7 } },
  // documentary
  { id: 'date', label: 'Date and place', styles: ['documentary'], kind: 'dateType', dur: 4.5, at: { x: 0.5, y: 0.86, scale: 0.8 } },
  { id: 'archive', label: 'Archive photo', styles: ['documentary'], kind: 'archivePhoto', dur: 6, at: { x: 0.5, y: 0.5, scale: 0.95 } },
  { id: 'quote', label: 'Quote', styles: ['documentary', 'review'], kind: 'quoteCard', dur: 6, at: { x: 0.5, y: 0.5, scale: 0.9 } },
  { id: 'year', label: 'Timeline year', styles: ['documentary'], kind: 'yearLine', dur: 5, at: { x: 0.5, y: 0.8, scale: 0.8 } },
  { id: 'interview', label: 'Interview name', styles: ['documentary', 'reaction', 'review'], kind: 'interviewName', dur: 5, at: { x: 0.36, y: 0.84, scale: 0.75 } },
  { id: 'map', label: 'Map travel', styles: ['documentary'], kind: 'mapTravel', dur: 5, at: { x: 0.5, y: 0.5, scale: 0.95 } },
  // reaction
  { id: 'replay', label: 'Instant replay (the last 3 s, slowed)', styles: ['reaction', 'versus'], run: replay },
  { id: 'facecam', label: 'Face cam pop', styles: ['reaction', 'review', 'tutorial'], run: faceCam },
  { id: 'shock', label: 'Reaction: shocked', styles: ['reaction'], kind: 'reactStamp', dur: 2.2, at: { x: 0.8, y: 0.3, scale: 0.6 }, el: { face: 'shocked', text: 'WHAT?!' }, quick: true },
  { id: 'laugh', label: 'Reaction: laughing', styles: ['reaction'], kind: 'reactStamp', dur: 2.2, at: { x: 0.8, y: 0.3, scale: 0.6 }, el: { face: 'laugh', text: 'LOL' }, quick: true },
  { id: 'mind', label: 'Reaction: mind blown', styles: ['reaction'], kind: 'reactStamp', dur: 2.4, at: { x: 0.8, y: 0.3, scale: 0.6 }, el: { face: 'mind', text: 'MIND BLOWN' }, quick: true },
  { id: 'hot', label: 'Hot take', styles: ['reaction', 'review'], kind: 'hotTake', dur: 4, at: { x: 0.5, y: 0.2, scale: 0.8 } },
  { id: 'pause', label: 'Pause & point', styles: ['reaction', 'tutorial'], run: pausePoint },
  { id: 'hype', label: 'Hype meter', styles: ['reaction'], run: app => toggleDoc(app, 'storyHype', 'Hype meter', 'a meter on the side climbs with every moment you mark') },
  // (1.24) versus: telling it honestly
  { id: 'vx-stopwatch', label: 'Stopwatch (cold open, big)', styles: ['versus'], kind: 'vxStopwatch', dur: 6, at: { x: 0.5, y: 0.5, scale: 1.2 }, vs: true },
  { id: 'vx-stopwatch-corner', label: 'Stopwatch in the corner (timed round)', styles: ['versus'], kind: 'vxStopwatch', dur: 30, at: { x: 0.92, y: 0.86, scale: 0.36 }, vs: true, quick: true },
  { id: 'vx-age', label: 'Age bar (how long each has been around)', styles: ['versus'], kind: 'vxAge', dur: 6, at: { x: 0.5, y: 0.5, scale: 1.15 }, vs: true, flip: true },
  { id: 'vx-stamp', label: 'Stamp (NO SPIN…)', styles: ['versus'], kind: 'vxStamp', dur: 2.5, at: { x: 0.5, y: 0.5, scale: 0.9 }, vs: true },
  { id: 'vx-madeby', label: '"Made by me" tag', styles: ['versus'], kind: 'vxMadeBy', dur: 5, at: { x: 0.3, y: 0.86, scale: 1 }, vs: true, remember: true },
  { id: 'vx-rules', label: 'The rules (checklist)', styles: ['versus'], kind: 'vxRules', dur: 6, at: { x: 0.5, y: 0.5, scale: 1 }, vs: true },
  { id: 'vx-seed', label: 'Same-seed badge', styles: ['versus'], kind: 'vxSeed', dur: 5, at: { x: 0.5, y: 0.9, scale: 0.85 }, vs: true, remember: true },
  { id: 'vx-category', label: 'Category card (FIRST PICTURE…)', styles: ['versus'], kind: 'vxCategory', dur: 3.5, at: { x: 0.5, y: 0.5, scale: 1 }, vs: true },
  { id: 'vx-category-2', label: 'Category card (AFTER THE FIRST PICTURE)', styles: ['versus'], kind: 'vxCategory', dur: 3.5, at: { x: 0.5, y: 0.5, scale: 1 }, vs: true, el: { sub: 'PART 2', text: 'AFTER THE FIRST PICTURE', list: 'Edit with words · Chain · Paint · Wrap onto shape · Relight · Remove · 11 upscalers · Adjust' } },
  { id: 'vx-race', label: 'Speed race', styles: ['versus'], kind: 'vxRace', dur: 6, at: { x: 0.5, y: 0.5, scale: 1 }, vs: true },
  { id: 'vx-fan', label: 'Fan-out (11 upscalers…)', styles: ['versus'], kind: 'vxFan', dur: 5, at: { x: 0.5, y: 0.5, scale: 1 }, vs: true },
  { id: 'vx-memory', label: 'Memory meter (does the model fit?)', styles: ['versus'], kind: 'vxMemory', dur: 5, at: { x: 0.5, y: 0.5, scale: 1 }, vs: true },
  { id: 'vx-wipe', label: 'Before / after wipe', styles: ['versus'], kind: 'beforeAfter', dur: 6, at: { x: 0.5, y: 0.5, scale: 0.95 } },
  { id: 'vx-loss', label: 'Round lost card', styles: ['versus'], kind: 'vxLoss', dur: 2.2, at: { x: 0.5, y: 0.5, scale: 1 }, vs: true, loser: true },
  { id: 'vx-rough', label: 'Rough edges (✗ list)', styles: ['versus'], kind: 'vxRough', dur: 7, at: { x: 0.5, y: 0.5, scale: 1 }, vs: true },
  { id: 'vx-privacy', label: 'Privacy row', styles: ['versus'], kind: 'vxPrivacy', dur: 5, at: { x: 0.5, y: 0.5, scale: 1 }, vs: true },
  { id: 'vx-weighted', label: 'Weighted scorecard (the lead flips)', styles: ['versus'], kind: 'vxWeighted', dur: 9, at: { x: 0.5, y: 0.5, scale: 1 }, vs: true, rounds: true },
  { id: 'vx-trophies', label: 'Two trophies', styles: ['versus'], kind: 'vxTrophies', dur: 6, at: { x: 0.5, y: 0.5, scale: 1 }, vs: true },
  { id: 'vx-pick', label: 'Who should pick which', styles: ['versus'], kind: 'vxPick', dur: 8, at: { x: 0.5, y: 0.5, scale: 1 }, vs: true },
  { id: 'vx-folder', label: 'Shared models folder', styles: ['versus'], kind: 'vxFolder', dur: 5, at: { x: 0.5, y: 0.5, scale: 1 }, vs: true },
  { id: 'vx-ask', label: 'Ask the viewers (comments)', styles: ['versus'], kind: 'vxAsk', dur: 6, at: { x: 0.5, y: 0.5, scale: 1 }, vs: true },
  // any style
  { id: 'voiceover', label: '🎙 Record a voice-over here (⇧⌘R)', styles: ANY, run: app => app.cmd('voice-over') },
  { id: 'sponsor', label: 'Sponsor spot', styles: ANY, kind: 'sponsorCard', dur: 6, at: { x: 0.5, y: 0.8, scale: 0.75 }, remember: true },
  { id: 'subscribe', label: 'Subscribe nudge', styles: ANY, kind: 'subscribeNudge', dur: 3.5, at: { x: 0.5, y: 0.82, scale: 0.7 }, quick: true },
  { id: 'countdown', label: 'Countdown 3… 2… 1…', styles: ANY, kind: 'countdown', dur: 3.6, at: { x: 0.5, y: 0.5, scale: 1 }, quick: true },
  { id: 'blooper', label: 'Blooper (to the reel at the end)', styles: ANY, run: blooper },
  { id: 'chapters', label: 'Copy YouTube chapters', styles: ANY, run: chapterList },
];
const STYLE_NAMES = { versus: 'Versus', tutorial: 'Tutorial', review: 'Review', documentary: 'Documentary', reaction: 'Reaction' };

/** The style the inserts are for: the project's (a versus video counts), else none (only the ones for any style). */
export function styleOf(doc) { if (KITS[doc?.style]) return doc.style; if (doc?.versus || (doc?.versusList || []).length) return 'versus'; return KITS[doc?.plan?.kind] ? doc.plan.kind : null; }

/** The menu: this style's first, then the ones for any style, then "other styles" (nothing's shut out). */
export function openInsertMenu(app, x, y) {
  const st = styleOf(app.doc);
  const mine = INSERTS.filter(i => i.styles && st && i.styles.includes(st)), any = INSERTS.filter(i => !i.styles), other = INSERTS.filter(i => i.styles && !(st && i.styles.includes(st)));
  const row = i => [i.label, () => runInsert(app, i)];
  popMenu(x, y, [
    ...(st ? [[`${(STYLE_NAMES[st] || st).toUpperCase()}`, null], ...mine.map(row), null] : []),
    ['ANY VIDEO', null], ...any.map(row), null,
    ['From the other styles…', () => {
      const groups = {};
      for (const i of other) { const k = i.styles[0]; (groups[k] ||= []).push(i); }
      popMenu(x, y, Object.entries(groups).flatMap(([k, list], gi) => [...(gi ? [null] : []), [(STYLE_NAMES[k] || k).toUpperCase(), null], ...list.map(row)]));
    }],
  ]);
}

export async function runInsert(app, ins) {
  const t = app.player?.time ?? 0;
  if (ins.run) return ins.run(app, t);
  const def = ELEMENTS[ins.kind]; if (!def) return;
  const kit = KITS[app.doc?.style] || null;
  const base = { ...def.defaults, ...(kit && !ins.vs ? { accent: kit.accent } : {}), ...(ins.vs ? fromVersus(app.doc, ins, t) : {}), ...(ins.el || {}), ...(ins.remember ? app.doc.lastInsert?.[ins.id] || {} : {}) };
  if (ins.quick) { place(app, ins, t, base); return; }
  // its words (and picture) asked first
  const fields = (def.fields || []);
  const pics = app.doc.media.filter(m => m.kind === 'image');
  const inputs = fields.map(f => { const multi = (def.multiline || []).includes(f.key); const i = el(multi ? 'textarea' : 'input', { 'data-k': f.key, value: base[f.key] ?? '', rows: multi ? 4 : undefined, type: multi ? undefined : 'text' }); return [f, i]; });
  const slots = (def.slots || []).map(s => [s, el('select', { 'data-slot': s.key }, el('option', { value: '', text: pics.length ? 'None' : 'None (drop pictures into your media first)' }), ...pics.map(m => el('option', { value: m.id, text: m.name || 'Picture' })))]);
  const body = el('div', { class: 'vs-dialog ins-dialog' },
    ...inputs.map(([f, i]) => el('div', { class: 'row' }, el('label', { text: f.label }), i)),
    ...slots.map(([s, i]) => el('div', { class: 'row' }, el('label', { text: s.label }), i)),
    el('p', { class: 'note', text: 'It goes in at the playhead on a track of its own. Click it later to change any of this, or drag it.' }));
  modal(`＋ ${ins.label}`, body, [
    { label: 'Cancel', onClick: x => x() },
    { label: 'Put it in', cls: 'hw amber', id: 'ins-ok', onClick: x => {
      const e = { ...base };
      for (const [f, i] of inputs) e[f.key] = /^\d+(\.\d+)?$/.test(i.value.trim()) && (f.key === 'score' || f.key === 'max' || f.key === 'from') ? Number(i.value) : i.value;
      for (const [s, i] of slots) if (i.value) e[s.key] = i.value;
      x(); place(app, ins, t, e);
    } },
  ]);
  setTimeout(() => body.querySelector('input,textarea')?.select?.(), 50);
}

/**
 * (1.24) A versus extra takes the versus video's two names, colours and pictures (from its scoreboard), so it matches.
 * The age bar puts the older one on top (the right side, as most versus videos set the newcomer left). A loss card
 * names whoever won the round under the playhead; the weighted scorecard starts from your rounds and who won them.
 */
function fromVersus(doc, ins, t) {
  const v = (doc?.versusList || []).find(b => b.sections) || doc?.versusList?.[0] || doc?.versus; if (!v) return {};
  const sb = doc.clips.find(c => c.versus === v.id && c.element?.kind === 'vsScore')?.element || {};
  const A = { name: v.a?.name, col: v.a?.color, pic: sb.img1 }, B = { name: v.b?.name, col: v.b?.color, pic: sb.img2 };
  const [L, R] = ins.flip ? [B, A] : [A, B];
  const o = { a: L.name, b: R.name, colA: L.col, colB: R.col, ...(L.pic ? { img1: L.pic } : {}), ...(R.pic ? { img2: R.pic } : {}) };
  for (const k of Object.keys(o)) if (o[k] == null) delete o[k];
  if (ins.loser) { const r = (v.rounds || []).find(x => x.t0 != null && x.t0 <= t && t < x.t1) || null; const w = r?.winner === 'b' ? B : r?.winner === 'a' ? A : null; if (w) Object.assign(o, { text: w.name, accent: w.col }); }
  if (ins.rounds && (v.rounds || []).some(r => r.winner)) o.text = v.rounds.filter(r => r.winner).map(r => `${r.name} | ${r.winner} | 1`).join('\n');
  return o;
}

/** A graphic at t, on the topmost track free there (a new one on top if none). */
function place(app, ins, t, e, opts = {}) {
  let id;
  app.commit(d => {
    const dur = opts.dur || ins.dur || 4;
    const tr = d.tracks.find(x => !x.versus && !x.story && !x.character && !x.locked && isFree(d, x.id, t, dur)) || addTrack(d, 0);
    const c = newElementClip(tr.id, t, ins.kind, ins.at || { x: 0.5, y: 0.5, scale: 1 }, dur);
    c.element = { kind: ins.kind, ...e }; c.name = ins.label; c.extra = ins.id;
    d.clips.push(c); id = c.id;
    if (ins.remember) (d.lastInsert ||= {})[ins.id] = Object.fromEntries(Object.entries(e).filter(([k]) => k !== 'kind'));
  });
  app.select([id], id);
  toast(`${ins.label} in at the playhead. Click it to change it; drag it to move it.`, 4000);
  return id;
}
const toggleDoc = (app, key, name, what) => {
  const on = app.doc[key] === false;
  app.commit(d => { d[key] = on ? undefined : false; });
  buildParts(app);
  toast(on ? `${name} on: ${what}.` : `${name} off.`, 4000);
};

// ---------------------------------------------------------------- review: pros and cons, the verdict
/** A pro (or a con): a chip that flies into one running list in the corner, there to the end of the video. */
function proCon(app, t, pro) {
  const input = el('input', { type: 'text', value: '', placeholder: pro ? 'Runs on your own Mac' : 'Big download first' });
  modal(pro ? '＋ Pro' : '＋ Con', el('div', { class: 'vs-dialog' }, el('div', { class: 'row' }, el('label', { text: pro ? 'Pro' : 'Con' }), input),
    el('p', { class: 'note', text: 'It flies into a pros-and-cons list in the corner, which stays to the end, collecting each one you add.' })), [
    { label: 'Cancel', onClick: x => x() },
    { label: 'Put it in', cls: 'hw amber', id: 'ins-ok', onClick: x => {
      const text = input.value.trim(); x(); if (!text) return;
      app.commit(d => {
        const end = Math.max(t + 4, ...d.clips.filter(c => !c.versus && !c.story && c.type === 'media').map(c => c.start + c.duration));
        let list = d.clips.find(c => c.extra === 'pros');
        if (!list) {
          const tr = d.tracks.find(x => !x.versus && !x.story && !x.character && !x.locked && isFree(d, x.id, t, end - t)) || addTrack(d, 0);
          list = newElementClip(tr.id, t, 'prosList', { x: 0.84, y: 0.5, scale: 0.6 }, end - t);
          list.element = { kind: 'prosList', items: [] }; list.extra = 'pros'; list.name = 'Pros and cons'; d.clips.push(list);
        }
        // the list starts at the first one and runs to the end; each item at its own moment in it
        const all = [...list.element.items.map(i => ({ ...i, at: list.start + i.t })), { pro, text, at: t }].sort((a, b) => a.at - b.at);
        const s0 = Math.min(list.start, t);
        list.start = s0; list.duration = Math.max(end, list.start + list.duration) - s0;
        list.element = { ...list.element, items: all.map(i => ({ pro: i.pro, text: i.text, t: i.at - s0 })) };
      });
      toast(`${pro ? 'Pro' : 'Con'} added to the list.`, 3000);
    } },
  ]);
  setTimeout(() => input.focus(), 50);
}
/** The verdict: from the ratings you put in (their average out of 10): BUY IT, WAIT FOR A SALE or SKIP IT, yours to change. */
function verdict(app, t) {
  const rs = app.doc.clips.filter(c => c.element?.kind === 'ratingMeter').map(c => (Number(c.element.score) || 0) / Math.max(1, Number(c.element.max) || 10) * 10);
  const avg = rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : null;
  const pick = avg == null ? 'BUY IT' : avg >= 7.5 ? 'BUY IT' : avg >= 5 ? 'WAIT FOR A SALE' : 'SKIP IT';
  const col = { 'BUY IT': '#3ff2a0', 'WAIT FOR A SALE': '#ffcc33', 'SKIP IT': '#ff4d4d' };
  const input = el('input', { type: 'text', value: pick });
  const seg = el('div', { class: 'seg' }, ...Object.keys(col).map(v => el('button', { type: 'button', text: v, onclick: () => { input.value = v; } })));
  modal('＋ Verdict stamp', el('div', { class: 'vs-dialog' }, el('p', { class: 'note', text: avg == null ? 'No ratings in yet (＋ INSERT › Rating): pick one.' : `Your ${rs.length} rating${rs.length === 1 ? '' : 's'} average ${avg.toFixed(1)}/10.` }), seg, el('div', { class: 'row' }, el('label', { text: 'Verdict' }), input)), [
    { label: 'Cancel', onClick: x => x() },
    { label: 'Stamp it', cls: 'hw amber', id: 'ins-ok', onClick: x => { x(); const v = input.value.trim().toUpperCase() || pick; place(app, { id: 'verdict', label: 'Verdict', kind: 'verdictStamp', dur: 3.5, at: { x: 0.5, y: 0.5, scale: 0.9 } }, t, { text: v, sub: avg == null ? '' : `Score ${avg.toFixed(1)}/10`, accent: col[v] || '#ffcc33' }); } },
  ]);
}

// ---------------------------------------------------------------- reaction: replay, face cam, pause & point
/** Instant replay: the last 3 seconds again, at half speed and a little closer, everything after moving over. */
function replay(app, t) {
  const back = 3, slow = 0.5, len = back / slow;
  const vid = c => c.type === 'media' && !c.versus && !c.story && !c.audioOnly && mediaById(app.doc, c.media)?.kind === 'video';
  const src = app.doc.clips.filter(c => vid(c) && c.start < t - 0.2 && c.start + c.duration > t - back);
  if (!src.length) { toast('Put the playhead just after the moment to replay (a video under it, the 3 seconds before).', 6000); return; }
  app.commit(d => {
    const pieces = src.map(c => d.clips.find(x => x.id === c.id)).map(c => { const from = Math.max(c.start, t - back); return { c, from, span: t - from }; });
    openGap(d, t, len);
    for (const { c, from, span } of pieces) {
      const r = structuredClone(c);
      r.id = uid('c'); r.start = t; r.speed = (c.speed || 1) * slow; r.in = (c.in || 0) + (from - c.start) * (c.speed || 1); r.duration = span / slow;
      r.actions = []; r.retime = undefined; r.group = undefined; r.transIn = { type: 'none', dur: 0.3 }; r.transOut = { type: 'none', dur: 0.3 };
      r.props = { ...r.props, scale: (r.props.scale ?? 1) * 1.08 }; r.audio = { ...(r.audio || {}), mute: true }; r.name = 'Replay';
      d.clips.push(r);
    }
    const tr = d.tracks.find(x => !x.versus && !x.story && !x.character && !x.locked && isFree(d, x.id, t, len)) || addTrack(d, 0);
    const tag = newElementClip(tr.id, t, 'replayTag', { x: 0.5, y: 0.5, scale: 1 }, len); tag.element = { kind: 'replayTag' }; tag.extra = 'replay'; tag.name = 'Instant replay'; d.clips.push(tag);
  });
  toast('Instant replay in: the last 3 seconds again, slowed down. Everything after moved over to make room.', 6000);
}
/** Your face cam pops up big for a moment, then goes back. */
function faceCam(app, t) {
  const cam = app.doc.clips.find(c => c.type === 'media' && mediaById(app.doc, c.media)?.role === 'camera' && t >= c.start && t < c.start + c.duration - 0.5);
  if (!cam) { toast('No face cam under the playhead (record with your camera on, or drop a camera clip there).', 6000); return; }
  app.commit(d => {
    const c = d.clips.find(x => x.id === cam.id), local = t - c.start, p = c.props, hold = Math.min(2.5, c.duration - local - 0.6);
    c.actions = (c.actions || []).filter(a => a.t < local - 0.01 || a.t > local + hold + 0.5);
    c.actions.push({ id: uid('a'), t: local, dur: 0.3, ease: 'ease', props: { x: 0.68, y: 0.55, scale: Math.min(0.8, (p.scale || 0.25) * 2.4) } });
    c.actions.push({ id: uid('a'), t: local + hold, dur: 0.35, ease: 'ease', props: { x: p.x, y: p.y, scale: p.scale } });
    c.actions.sort((a, b) => a.t - b.t);
  });
  toast('Face cam pop in: it grows for a couple of seconds, then goes back.', 4000);
}
/** Pause & point: the picture freezes, an arrow and a circle draw on, then it carries on. */
async function pausePoint(app, t) {
  const { freezeFrame } = await import('./clipops.js');
  const n = app.doc.clips.length;
  await freezeFrame(app);
  if (app.doc.clips.length === n) return;
  app.commit(d => {
    const tr = d.tracks.find(x => !x.versus && !x.story && !x.character && !x.locked && isFree(d, x.id, t, 2)) || addTrack(d, 0);
    const ring = newShapeClip(tr.id, t); ring.duration = 2; ring.shape = { ...ring.shape, shape: 'ellipse', x1: 0.55, y1: 0.4, x2: 0.7, y2: 0.6, color: '#ff3b30', width: 12, fill: false };
    ring.transIn = { type: 'clock', dur: 0.4 }; ring.name = 'Pause & point · circle'; ring.extra = 'pause'; d.clips.push(ring);
    const tr2 = d.tracks.find(x => !x.versus && !x.story && !x.character && !x.locked && isFree(d, x.id, t, 2)) || addTrack(d, 0);
    const ar = newShapeClip(tr2.id, t + 0.25); ar.duration = 1.75; ar.shape = { ...ar.shape, shape: 'arrow', x1: 0.35, y1: 0.75, x2: 0.54, y2: 0.58, color: '#ff3b30', width: 14 };
    ar.transIn = { type: 'wipe-right', dur: 0.35 }; ar.name = 'Pause & point · arrow'; ar.extra = 'pause'; d.clips.push(ar);
  });
  toast('Pause & point in: drag the circle and arrow onto what you’re pointing at.', 6000);
}

// ---------------------------------------------------------------- any style: blooper, chapters
/** A blooper: the clips you've selected (or the one under the playhead) go to a blooper reel at the end, stamped. */
function blooper(app, t) {
  const doc = app.doc;
  let sel = (app.selection?.clips || []).map(id => doc.clips.find(c => c.id === id)).filter(c => c && !c.versus && !c.story && c.type === 'media');
  if (!sel.length) { const g = doc.clips.find(c => c.type === 'media' && !c.versus && !c.story && !c.audioOnly && t >= c.start && t < c.start + c.duration); if (g) sel = doc.clips.filter(c => c === g || (g.group && c.group === g.group)); }
  if (!sel.length) { toast('Select the mistake (or put the playhead on it), then ＋ INSERT › Blooper.', 6000); return; }
  app.commit(d => {
    const ids = new Set(sel.map(c => c.id)), mine = d.clips.filter(c => ids.has(c.id));
    const a = Math.min(...mine.map(c => c.start)), b = Math.max(...mine.map(c => c.start + c.duration)), len = b - a;
    // out of where it was (the rest closes up), then on at the end of the video
    d.clips = d.clips.filter(c => !ids.has(c.id));
    for (const c of d.clips) if (!c.versus && !c.story && c.start >= b - 0.01) c.start -= len;
    for (const l of d.labels || []) { if (l.t0 >= b - 0.01) { l.t0 -= len; l.t1 -= len; } else if (l.t1 > a) l.t1 = Math.max(l.t0 + 0.1, l.t1 - len); }
    const end = Math.max(0, ...d.clips.filter(c => !c.versus && !c.story && !c.extra && c.type === 'media').map(c => c.start + c.duration), ...(d.labels || []).filter(l => l.bloopers).map(l => l.t1));
    for (const c of mine) { c.start = end + (c.start - a); d.clips.push(c); }
    const tr = d.tracks.find(x => !x.versus && !x.story && !x.character && !x.locked && isFree(d, x.id, end, len)) || addTrack(d, 0);
    const st = newElementClip(tr.id, end, 'blooperStamp', { x: 0.5, y: 0.5, scale: 1 }, len); st.element = { kind: 'blooperStamp' }; st.extra = 'blooper'; st.name = 'Blooper'; d.clips.push(st);
    let lab = (d.labels ||= []).find(l => l.bloopers);
    if (lab) lab.t1 = end + len; else d.labels.push({ id: uid('lb'), t0: end, t1: end + len, text: 'Bloopers', color: '#ff3060', bloopers: true });
  });
  toast('Sent to the blooper reel at the end (stamped BLOOPER!). The space it left closed up.', 6000);
}
/** YouTube chapters: every round, step, chapter, part and section, as "0:00 Name" lines, copied for your description. */
async function chapterList(app) {
  const doc = app.doc;
  const secs = (doc.labels || []).filter(l => !l.recording && !l.bloopers && l.t1 - l.t0 >= 3).sort((a, b) => a.t0 - b.t0);
  const fmt = v => { v = Math.max(0, Math.floor(v)); const h = Math.floor(v / 3600), m = Math.floor((v % 3600) / 60), s = v % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`; };
  const off = doc.range?.in || 0;
  const rows = secs.filter(l => l.t0 >= off - 0.5).map(l => [l.t0 - off, l.text || 'Part']);
  if (!rows.length || rows[0][0] > 0.5) rows.unshift([0, 'Intro']);
  if (rows.length < 3) { toast('YouTube needs at least 3 chapters: add more sections (⚔ rounds, ＋ steps, chapters, or labels on the ruler).', 7000); return; }
  const text = rows.map(([t, n]) => `${fmt(t)} ${n}`).join('\n');
  let copied = false; try { await navigator.clipboard.writeText(text); copied = true; } catch { /* shown instead */ }
  modal('YouTube chapters', el('div', { class: 'vs-dialog' }, el('p', { class: 'note', text: copied ? 'Copied. Paste it into your video’s description on YouTube; each line becomes a chapter.' : 'Select it and copy it into your video’s description on YouTube.' }), el('textarea', { rows: Math.min(14, rows.length + 1), readonly: true, value: text, class: 'yt-chapters' })), [{ label: 'Done', cls: 'hw amber', onClick: x => x() }]);
}
export { partKind, partsOf };
