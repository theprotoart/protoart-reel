// (1.21) The versus video: who won each round (asked when a two-window take stops), then everything laid down over the
// take: the A vs B intro, a title for each round, a scoreboard, a spotlight on the window you were working in, the
// results and the winner (your character only if you add it), and the sounds to go with them. Every piece is an
// ordinary clip (tagged versus) on three tracks of its own (only versus pieces go on them, and they stay there);
// changing a winner or a name builds them again, and Repair puts back any that went missing.
import { el, toast, modal, promptText } from './ui.js';
import { spotlightMenu, lightRound, roundSpotSide } from './spotlight.js';
import { uid, newElementClip, addTrack } from './model.js';
import { sfxMedia, placeSfx } from './fxlibrary.js';
import { hypeRow } from './hype.js';
import { hypeOf, hypeLevel } from './lib/hype.js';
import { openGap } from './model.js';
import { KITS } from './lib/stylekit.js';
import { versusPose } from './characters.js';
import { VS, roundSpans, tally, scoreSteps, scoreStepsN, playersOf, PALETTE, KEYS, tableRows, pointerSides, spotSides, clipRect, versusLayout, sidesOf, refitRounds, winnersFromTable, lineUpRounds, highlightList, spreadPicture } from './lib/versus.js';

const TRACKS = { titles: 'Versus · titles', fx: 'Versus · effects', score: 'Versus · score', spot: 'Versus · spotlight' }; // (1.23: effects: the shatters, the K.O., the hits)
// (1.22) heavy: bass-led hits and slams, a soft low swoosh (quiet), a little sparkle on the winner
const SOUNDS = ['punch', 'slam', 'swooshlow', 'sparkle', 'crowd'];
export const SFX_VOL = 0.45; // (1.23) the versus sounds' level to start with (about −7 dB from what it was)
const SFX_ROLES = [['slam', 'Slam', 'VS, each round won, the results and the K.O.'], ['punch', 'Punch', 'each ROUND title, the hits and the energy bar'],
  ['swooshlow', 'Swoosh', 'into round 1 and into the results'], ['crowd', 'Crowd', 'with 📣 CROWD on'], ['sparkle', 'Sparkle', 'on the winner']]; // (1.23: crowd only when the crowd's on)

/** The recording's clips and its span on the timeline. */
function takeOf(doc, recId) {
  const med = new Map(doc.media.filter(m => m.recording === recId).map(m => [m.id, m]));
  const clips = doc.clips.filter(c => med.has(c.media));
  if (!clips.length) return null;
  const role = r => clips.find(c => med.get(c.media).role === r);
  const a = role('screen'), b = role('screen2');
  return { clips, a, b, ma: a && med.get(a.media), mb: b && med.get(b.media), t0: Math.min(...clips.map(c => c.start)), t1: Math.max(...clips.map(c => c.start + c.duration)) };
}

/** (1.23) The two-window recordings a versus video's spotlight goes over: its own, or (rounds of their own) every one. */
function spotRecs(doc, take) {
  if (take.sides) return [];
  if (!take.free) return take.ma?.recording ? [take.ma.recording] : [];
  return [...new Set(doc.media.filter(m => m.role === 'screen2' && m.recording && doc.media.some(x => x.recording === m.recording && x.role === 'screen')).map(m => m.recording))];
}
/**
 * (1.23) Each stretch where a recording's two windows are both on screen: a piece of the first window over a piece of
 * the second ({ rid, a, b, ma, mb, t0, t1 }), in time order. Clips set to halves by hand: the one pair, lit by hand.
 */
function spotPairs(doc, take) {
  if (take.sides) return take.a && take.b && take.ma && take.mb ? [{ rid: '', a: take.a, b: take.b, ma: take.ma, mb: take.mb, t0: take.t0, t1: take.t1, byHand: true }] : [];
  const out = [];
  for (const rid of spotRecs(doc, take)) {
    const ma = doc.media.find(m => m.recording === rid && m.role === 'screen'), mb = doc.media.find(m => m.recording === rid && m.role === 'screen2');
    if (!ma || !mb) continue;
    const A = doc.clips.filter(c => c.media === ma.id && !c.versus), B = doc.clips.filter(c => c.media === mb.id && !c.versus);
    for (const a of A) for (const b of B) {
      const t0 = Math.max(a.start, b.start), t1 = Math.min(a.start + a.duration, b.start + b.duration);
      if (t1 - t0 > 0.3) out.push({ rid, a, b, ma, mb, t0, t1 });
    }
  }
  return out.sort((x, y) => x.t0 - y.t0);
}

/**
 * (1.22) A versus made from separate recordings: video clips you've set to the left or right half (clip.vsSide 'L' /
 * 'R'). The ones that run together (gaps under a second) make one section; the one at (or nearest) time t. Its first
 * left clip stands for side a, its first right clip for side b. null when it hasn't both.
 */
export function sidesSection(doc, t = 0) {
  const vid = c => c.type === 'media' && !c.audioOnly && doc.media.find(m => m.id === c.media)?.kind === 'video';
  const cs = doc.clips.filter(c => (c.vsSide === 'L' || c.vsSide === 'R') && vid(c)).sort((x, y) => x.start - y.start);
  const groups = [];
  for (const c of cs) { const g = groups[groups.length - 1]; if (g && c.start <= g.t1 + 1) { g.clips.push(c); g.t1 = Math.max(g.t1, c.start + c.duration); } else groups.push({ clips: [c], t0: c.start, t1: c.start + c.duration }); }
  const dist = g => (t < g.t0 ? g.t0 - t : t > g.t1 ? t - g.t1 : 0);
  const g = groups.filter(x => x.clips.some(c => c.vsSide === 'L') && x.clips.some(c => c.vsSide === 'R')).sort((x, y) => dist(x) - dist(y))[0];
  if (!g) return null;
  const a = g.clips.find(c => c.vsSide === 'L'), b = g.clips.find(c => c.vsSide === 'R'), med = c => doc.media.find(m => m.id === c.media);
  return { clips: g.clips, a, b, ma: med(a), mb: med(b), t0: g.t0, t1: g.t1, sides: true };
}
/** The take (or the section of left and right clips) a versus video is built over. */
/**
 * (1.22) A versus video whose rounds are just stretches of the timeline (added one at a time with Round here, from
 * any recordings): it runs from its first round to its last. Nothing is laid out; the clips stay as you put them.
 */
const freeSection = cfg => { const rs = cfg.rounds || []; return rs.length ? { t0: Math.min(...rs.map(r => r.t0)), t1: Math.max(...rs.map(r => r.t1)), free: true, b: true, clips: [] } : null; };
const secOf = (doc, cfg) => (cfg?.sections ? freeSection({ rounds: roundsFromLabels(doc, cfg).length ? roundsFromLabels(doc, cfg) : cfg.rounds || [] }) : cfg?.free ? freeSection(cfg) : cfg?.sides ? sidesSection(doc, cfg.at ?? 0) : takeOf(doc, cfg?.recId));

// ---------------------------------------------------------------- (1.22) rounds are sections on the ruler
/** A versus video's rounds, read off its ⚔ sections on the ruler (in time order): name, span and who won. */
export function roundsFromLabels(doc, cfg) {
  return (doc.labels || []).filter(l => l.vs === cfg.id).sort((a, b) => a.t0 - b.t0)
    .map(l => ({ name: l.text, t0: l.t0, t1: l.t1, winner: l.winner ?? null, label: l.id }));
}
const ROUND_COLOR = '#7a3cff';
/** A round's settings written onto its ⚔ section (a new section for a round that hasn't one). */
function writeLabels(d, cfg) {
  const keep = new Set();
  for (const r of cfg.rounds) {
    let l = r.label && (d.labels || []).find(x => x.id === r.label);
    if (!l) { l = { id: uid('lb'), color: ROUND_COLOR }; (d.labels ||= []).push(l); r.label = l.id; }
    Object.assign(l, { t0: r.t0, t1: r.t1, text: r.name, vs: cfg.id, winner: r.winner ?? null });
    keep.add(l.id);
  }
  d.labels = (d.labels || []).filter(l => l.vs !== cfg.id || keep.has(l.id)).sort((a, b) => a.t0 - b.t0);
}
/** What a versus video's sections say, in a word: when it changes, its graphics are built again. */
const sigOf = rounds => JSON.stringify(rounds.map(r => [Math.round(r.t0 * 100), Math.round(r.t1 * 100), r.name, r.winner ?? null]));

/**
 * (1.22) The graphics follow the sections: called after every change to the edit. A ⚔ section dragged, resized,
 * renamed, deleted or given a winner, and its versus video is built again from the sections, on its own.
 */
export function syncSections(app) {
  const doc = app.doc; if (!doc || app._vsBuilding) return;
  for (const v of builds(doc)) {
    if (!v.sections) continue;
    const rounds = roundsFromLabels(doc, v);
    if (sigOf(rounds) === v.sig) continue;
    if (!rounds.length) { clearVersus(app, { ask: false, only: v.id }); continue; }
    buildVersus(app, structuredClone(v), { quiet: true, fromLabels: true, fold: true }).catch(e => toast(`Couldn’t update the versus video: ${e.message}`, 6000));
  }
}

/**
 * (1.23) ◐ SPOTLIGHT (the tool bar, and right-click on the spotlight): which window is lit, set by hand. "Here" is
 * the stretch the playhead is in, from where the light last moved to where it moves next. Swap the two everywhere,
 * or turn the spotlight off. Kept with the versus video, so a rebuild keeps your choices.
 */

/** (1.23) Every versus video built again from its ⚔ sections: graphics and their sounds put back in line with them. */
export async function relineVersus(app, { quiet = false } = {}) {
  const doc = app.doc; if (!doc) return 0;
  let n = 0;
  for (const v of builds(doc)) {
    if (!v.sections || !roundsFromLabels(doc, v).length) continue;
    try { await buildVersus(app, structuredClone(v), { quiet: true, fromLabels: true }); n++; } catch (e) { toast(`Couldn’t line up the versus video: ${e.message}`, 6000); }
  }
  if (!quiet) toast(n ? 'Versus graphics and their sounds lined up with your ⚔ rounds again (and locked together).' : 'No ⚔ rounds to line up to.', 5000);
  return n;
}

/**
 * (1.22) An older project brought up to date, once: every versus video in it joined into one, whose rounds become ⚔
 * sections on the ruler (the graphics are built from them from then on). A section of yours on the same stretch
 * becomes that round's section. Asks first.
 */
export function upgradeProject(app) {
  const doc = app.doc; if (!doc) return;
  const all = versusTags(doc);
  if (!all.length || (all.length === 1 && all[0].sections)) return;
  if (doc.upgradeAsked === 'no') return;
  modal('Update this project?', el('div', {},
    el('p', { class: 'note', text: `This project’s versus video${all.length > 1 ? 's were' : ' was'} made by an earlier Reel. Updating makes it one versus video whose rounds are ⚔ sections on the ruler: drag a section and its graphics go with it, drag its ends to change the round, double-click to rename it, right-click to pick who won. Nothing gets left behind again.` }),
    el('p', { class: 'note', text: 'Your recordings and edits stay as they are. ⌘Z undoes it.' })), [
    { label: 'Not now', onClick: x => { x(); app.commit(d => { d.upgradeAsked = 'no'; }, { quiet: true }); } },
    { label: 'Update it', cls: 'hw amber', id: 'vs-upgrade-ok', onClick: async x => { x(); await toSections(app); } },
  ]);
}
/** The versus video(s) made into one whose rounds are sections. */
export async function toSections(app) {
  let all = versusTags(app.doc);
  if (all.length > 1) { await joinVersus(app); all = versusTags(app.doc); }
  const v = all[0]; if (!v) return;
  const cfg = structuredClone(v);
  cfg.rounds = cfg.free ? lineUpRounds(cfg.rounds, app.doc.clips) : backInTake(app.doc, cfg);
  cfg.sections = true; cfg.free = true; cfg.shifted = true;
  app.commit(d => {
    // a section of yours on (nearly) the same stretch as a round: that becomes the round's section
    for (const r of cfg.rounds) {
      const own = (d.labels || []).find(l => !l.vs && Math.abs(l.t0 - r.t0) < 1 && Math.abs(l.t1 - r.t1) < 1.5);
      if (own) { r.label = own.id; own.color = ROUND_COLOR; }
    }
    d.upgradeAsked = 'done';
  });
  await buildVersus(app, cfg, { quiet: true, fresh: true });
  toast(`Updated: ${cfg.rounds.length} rounds, each a ⚔ section on the ruler. Drag, resize, rename or right-click a section; the graphics follow.`, 8000);
}

/** The newest take with two windows in it. */
function lastTwoWindowTake(doc) {
  const ids = [...new Set(doc.media.filter(m => m.role === 'screen2').map(m => m.recording))];
  return ids.reverse().find(id => takeOf(doc, id)?.b) || null;
}
/** The two-window take playing at time t, if any. */
function takeAt(doc, t) {
  const ids = [...new Set(doc.media.filter(m => m.role === 'screen2').map(m => m.recording))];
  return ids.find(id => { const k = takeOf(doc, id); return k?.b && t >= k.t0 - VS.intro - 0.01 && t <= k.t1 + VS.table + VS.winner; }) || null;
}

/** Every versus video's settings in the project (one per two-window take that has one). */
const builds = doc => [...(doc.versusList || []), ...(doc.versus && !(doc.versusList || []).some(v => v.id === doc.versus.id) ? [doc.versus] : [])];

/**
 * (1.21) A versus video built before its settings were kept (or whose settings were lost): worked out again from its
 * pieces: the names and colours from the intro or scoreboard, the rounds from their titles, the winners from the
 * results. null when there isn't enough left to go on.
 */
export function recoverVersus(doc, tag) {
  const mine = doc.clips.filter(c => c.versus === tag && c.type === 'element' && c.element);
  const of = k => mine.filter(c => c.element.kind === k).sort((x, y) => x.start - y.start);
  const titles = of('vsRound'), [intro] = of('cmpVs'), [score] = of('vsScore'), [table] = of('cmpTable');
  if (!titles.length) return null;
  const recId = takeAt(doc, titles[0].start + 0.05);
  const take = recId && takeOf(doc, recId);
  if (!take) return null;
  const end = table ? table.start : score ? score.start + score.duration : take.t1;
  const won = table ? winnersFromTable(table.element.text) : [];
  const rounds = titles.map((c, i) => ({ name: String(c.element.text || `Round ${i + 1}`), t0: i ? c.start : take.t0, t1: titles[i + 1]?.start ?? end, winner: won[i] ?? null }));
  const ie = intro?.element || {}, se = score?.element || {};
  return { id: tag, recId, shifted: true, tagline: ie.text || '', swap: false, winner: 'auto', span: [take.t0, take.t1],
    a: { name: ie.cap1 || se.text || 'A', color: se.colA || ie.colA || '#2a7cff' },
    b: { name: ie.cap2 || se.sub || 'B', color: se.colB || ie.colB || ie.accent || '#ff8a1f' }, rounds };
}

/** The versus video a clip is part of (its settings, kept or worked out again), or null. */
export function versusOf(doc, clip) {
  if (!clip?.versus) return null;
  return structuredClone(builds(doc).find(v => v.id === clip.versus) || recoverVersus(doc, clip.versus));
}

/**
 * Asks who won each round (and lets you fix the names), then builds. opts: { recId, names: [A, B], rounds: [names],
 * colA, colB } after a recording; nothing when opened again (⌘F › Versus video…): the selected piece's versus video,
 * else the one at the playhead, else the newest.
 */
export async function openVersus(app, opts = {}) {
  if (!app.doc) return;
  await app._clapsDone?.catch?.(() => {}); // (the clap marks are rounds too: wait for them)
  const doc = app.doc;
  const sel = doc.clips.find(c => c.id === app.selection?.clips?.[0]);
  const all = builds(doc).filter(v => secOf(doc, v));
  let had = opts.cfg || (opts.recId ? all.find(v => v.recId === opts.recId) : null) || versusOf(doc, sel);
  const now = app.player?.time ?? 0;
  // (1.22) a clip set to a side selected, or none of the rest: the section of left and right clips
  const sideSel = !had && !opts.recId && (sel?.vsSide || opts.sides);
  if (!had && !opts.recId && !sideSel) { const at = takeAt(doc, now); had = all.find(v => !v.sides && v.recId === at) || null; }
  if (!had && !opts.recId && !sideSel) had = all[all.length - 1] || null;
  let take, recId = null, sides = false;
  if (had?.free) { take = secOf(doc, had); recId = had.recId ?? null; } // (1.22: rounds of their own)
  else if (had?.sides || sideSel || (!had && !opts.recId && !lastTwoWindowTake(doc))) {
    take = had?.sides ? secOf(doc, had) : sidesSection(doc, sel?.vsSide ? sel.start : now);
    sides = true;
    if (!had && take) had = all.find(v => v.sides && secOf(doc, v)?.a === take.a) || null;
  } else { recId = opts.recId || had?.recId || lastTwoWindowTake(doc); take = recId && takeOf(doc, recId); }
  if (!take?.b) { toast('A versus video needs two sides: record two windows side by side (New recording › “Two windows, side by side”), or click a recording on the timeline and set its Versus side to Left, and another’s to Right.', 9000); return; }
  let cfg;
  if (had && (had.free || (sides ? had.sides : had.recId === recId))) cfg = structuredClone(had);
  else {
    const marks = (doc.markers || []).filter(m => (m.mark || m.claps) && m.t > take.t0 && m.t < take.t1).map(m => m.t);
    const short = n => String(n || '').replace(/\s+\d{1,2}:\d{2}(\s*[AP]M)?$/i, '').trim();
    cfg = { id: uid('vs'), recId, sides, at: sides ? take.t0 : undefined, shifted: false, tagline: '', swap: false, winner: 'auto',
      a: { name: opts.names?.[0] || short(take.a.name || take.ma?.name) || 'A', color: opts.colA || '#2a7cff' },
      b: { name: opts.names?.[1] || short(take.b.name || take.mb?.name) || 'B', color: opts.colB || '#ff8a1f' },
      rounds: roundSpans(take.t0, take.t1, marks, opts.rounds || []) };
  }
  cfg.rounds = cfg.free ? lineUpRounds(cfg.rounds, doc.clips) : refitRounds(cfg.rounds, cfg.span, cfg.shifted ? [take.t0, take.t1] : null); // (1.22: rounds of their own where their clips are now)
  // (1.23) who won each round, as you picked it on the recording panel
  (opts.winners || []).forEach((w, i) => { if (cfg.rounds[i] && (w === 'a' || w === 'b' || w === 'tie')) cfg.rounds[i].winner = w; });

  // the two sides, in the order they show (⇄ swaps them: the windows, the names, the scoreboard and the results)
  const sidesBox = el('div', { class: 'vs-sides' });
  const paintSides = () => {
    const [L, R] = sidesOf(cfg);
    const nameIn = side => el('input', { type: 'text', class: 'vs-name', value: cfg[side].name, maxlength: 40, oninput: e => { cfg[side].name = e.target.value; paint(); } });
    const colIn = side => el('input', { type: 'color', value: cfg[side].color, oninput: e => { cfg[side].color = e.target.value; paint(); } });
    sidesBox.replaceChildren(
      el('div', { class: 'row' }, el('label', { text: '① Left' }), nameIn(L), colIn(L)),
      el('button', { type: 'button', class: 'mini vs-swap', text: '⇄ Swap sides', title: 'Puts the left window and its name on the right, and the right one on the left', onclick: () => { cfg.swap = !cfg.swap; paintSides(); paint(); } }),
      el('div', { class: 'row' }, el('label', { text: '② Right' }), nameIn(R), colIn(R)));
  };
  const rows = el('div', { class: 'vs-rows' });
  // the rounds' times, shown from the start of the take (m:ss); a round's start can be typed, which moves the end of
  // the one before it
  const base = take.t0, rs = cfg.rounds;
  const mmss = v => `${Math.floor(v / 60)}:${String(Math.floor(v % 60)).padStart(2, '0')}${v % 1 >= 0.05 ? (v % 1).toFixed(1).slice(1) : ''}`;
  const parse = str => { const m = /^\s*(?:(\d+):)?(\d+(?:\.\d+)?)\s*$/.exec(String(str)); return m ? Number(m[1] || 0) * 60 + Number(m[2]) : NaN; };
  const moveStart = (i, str) => {
    const v = parse(str), lo = rs[i - 1].t0 + 0.5, hi = rs[i].t1 - 0.5;
    if (!Number.isFinite(v) || hi <= lo) { toast('Type a time like 1:05, between the rounds either side.', 4000); paint(); return; }
    const t = Math.min(hi, Math.max(lo, base + v));
    rs[i].t0 = t; rs[i - 1].t1 = t; paint();
  };
  const remove = i => {
    if (rs.length < 2) return;
    const [r] = rs.splice(i, 1);
    if (i > 0) rs[i - 1].t1 = r.t1; else rs[0].t0 = r.t0; // (its time goes to the round before it; the first's to the next)
    paint();
  };
  // (1.22) a new round goes at the end: after the last one, to the end of the edit (else the last one's second half)
  const addRound = () => {
    const last = rs[rs.length - 1];
    const end = Math.max(0, ...doc.clips.filter(c => !c.versus && c.type === 'media').map(c => c.start + c.duration));
    if (end - last.t1 >= 2) rs.push({ name: `Round ${rs.length + 1}`, t0: last.t1, t1: end, winner: null });
    else {
      if (last.t1 - last.t0 < 2) { toast('The last round is too short to split. Type a start time to move them first.', 5000); return; }
      const mid = Math.round(((last.t0 + last.t1) / 2) * 10) / 10;
      rs.push({ name: `Round ${rs.length + 1}`, t0: mid, t1: last.t1, winner: null }); last.t1 = mid;
    }
    paint();
    rows.querySelectorAll('.vs-round-name')[rs.length - 1]?.select();
  };
  const overall = el('div', { class: 'row vs-overall' });
  const paintOverall = () => {
    const s = tally(rs), [L, R] = sidesOf(cfg), w = cfg.winner || 'auto';
    const auto = `${s[L]}–${s[R]}`;
    overall.replaceChildren(el('label', { text: 'Overall winner' }), el('div', { class: 'seg vs-win' }, ...[['auto', `By the score (${auto})`], [L, cfg[L].name || 'Left'], [R, cfg[R].name || 'Right'], ['tie', 'Tie']].map(([v, label]) =>
      el('button', { type: 'button', class: w === v ? 'on' : '', 'data-v': v, text: label, onclick: () => { cfg.winner = v; paintOverall(); } }))));
  };
  const paint = () => {
    const [L, R] = sidesOf(cfg);
    rows.replaceChildren(...rs.map((r, i) => el('div', { class: 'vs-row' },
      el('span', { class: 'vs-n', text: String(i + 1) }),
      el('input', { type: 'text', class: 'vs-round-name', value: r.name, maxlength: 40, oninput: e => { r.name = e.target.value; } }),
      el('input', { type: 'text', class: 'vs-start', value: mmss(r.t0 - base), disabled: i === 0, title: i ? 'Where this round starts in the take (m:ss). Type to move it.' : 'The first round starts with the take',
        onchange: e => moveStart(i, e.target.value), onkeydown: e => { if (e.key === 'Enter') e.target.blur(); } }),
      el('span', { class: 'vs-len', text: `${Math.round(r.t1 - r.t0)} s` }),
      el('div', { class: 'seg vs-pick' }, ...[[L, cfg[L].name || 'Left'], [R, cfg[R].name || 'Right'], ['tie', 'Tie'], [null, '—']].map(([v, label]) => el('button', {
        type: 'button', class: (r.winner ?? null) === v ? 'on' : '', 'data-v': v ?? 'none', text: label, title: v === null ? 'Not decided yet' : '', style: v && r.winner === v && v !== 'tie' ? { background: cfg[v].color, color: '#fff' } : {},
        onclick: () => { r.winner = v; paint(); } }))),
      el('button', { type: 'button', class: 'mini vs-del', text: '×', title: 'Take this round out (its time goes to the round before it)', disabled: rs.length < 2, onclick: () => remove(i) }))),
      el('button', { type: 'button', class: 'mini vs-add', text: '＋ Add a round', title: 'Splits the longest round in two; then type where it starts', onclick: addRound }));
    paintOverall();
  };
  paintSides(); paint();
  // (1.22) the look of the graphics
  const lookRow = el('div', { class: 'row vs-look' }, el('label', { text: 'Look' }));
  const paintLook = () => lookRow.replaceChildren(lookRow.firstChild, el('div', { class: 'seg' }, ...[['arcade', 'Arcade', 'Fighting-game title screens: slams, flashes, FIGHT!'], ['clean', 'Clean', 'Calm cards and banners']].map(([v, label, title]) =>
    el('button', { type: 'button', class: (cfg.look || hypeOf(app.doc).look) === v ? 'on' : '', 'data-look': v, text: label, title, onclick: () => { cfg.look = v; paintLook(); } }))));
  paintLook();
  const body = el('div', { class: 'vs-dialog' },
    el('p', { class: 'note', text: (cfg.rounds.length > 1 || had ? 'Who won each round? ' : 'Reel didn’t find a MARK or clap in the take, so your rounds are spread evenly through it. ') + 'Add a round, type where one starts, or take one out with ×.' }),
    sidesBox, rows, overall,
    lookRow,
    el('div', { class: 'row' }, el('label', { text: 'Tagline (optional)' }), el('input', { type: 'text', value: cfg.tagline || '', maxlength: 60, placeholder: 'e.g. Which one should you use?', oninput: e => { cfg.tagline = e.target.value; } })),
    had ? el('p', { class: 'note', text: 'Updating also puts back any piece that was deleted or moved off its track.' }) : null);
  modal('Versus video', body, [
    { label: 'Not now', onClick: c => c() },
    { label: had ? 'Update the versus video' : 'Build the versus video', cls: 'hw amber', id: 'vs-build', onClick: async (c, btn) => {
      btn.disabled = true;
      c();
      if (!cfg.free && rs.some(r => r.t1 > take.t1 + 1)) cfg.free = true; // (a round past the recording: rounds of their own from now on)
      try { await buildVersus(app, cfg, { fresh: true }); } catch (e) { toast(`Couldn’t build the versus video: ${e.message}`, 8000); }
    } },
  ], { wide: true });
}

/**
 * (1.24) Who's in it: each one's picture, name and colour, and ＋ to add another (up to eight: then everyone competes
 * each round, with points on one row). × takes one out (their rounds go back to not decided). A picture goes into
 * every versus graphic that shows them.
 */
function contestantsBox(app, cfg, redo) {
  const PL = playersOf(cfg);
  const setPic = (k, id) => {
    app.commit(d => {
      const src = { element: { kind: 'vsIntroN', players: [{ name: cfg[k].name }], img1: id } };
      spreadPicture(d, src, 'img1');
      const v = (d.versusList || []).find(x => x.id === cfg.id); if (v?.[k]) v[k].pic = { img: id, fit: '', zoom: 1 };
    });
    cfg[k].pic = { img: id, fit: '', zoom: 1 };
    redo(() => {}, `${cfg[k].name}’s picture is in every versus graphic.`);
  };
  const choose = async (k, ev) => {
    const r = ev.currentTarget.getBoundingClientRect();
    const { popMenu } = await import('./ui.js');
    const pics = app.doc.media.filter(x => x.kind === 'image' && !x.hidden).reverse();
    popMenu(r.left, r.bottom + 4, [
      ...pics.slice(0, 30).map(x => [x.name, () => setPic(k, x.id)]),
      pics.length ? null : ['(no pictures in this project yet)', null], null,
      ['Add a picture from this Mac…', async () => {
        const had = new Set(app.doc.media.map(x => x.id)); await app.cmd('import');
        const nw = app.doc.media.find(x => !had.has(x.id) && x.kind === 'image');
        if (nw) setPic(k, nw.id); else toast('Pick a picture (PNG, JPEG…) for them.', 4000);
      }],
      cfg[k].pic?.img ? ['No picture (their initial)', () => setPic(k, '')] : null,
    ]);
  };
  const thumbOf = k => { const m = cfg[k].pic?.img && app.doc.media.find(x => x.id === cfg[k].pic.img); return m?.file ? `app://reel/m/${app.token}/${encodeURIComponent(m.file)}` : ''; };
  return el('div', { class: 'vs-players' },
    el('div', { class: 'vs-players-head' }, el('b', { text: 'Contestants' }), el('span', { class: 'note', text: PL.length > 2 ? `${PL.length}: everyone competes each round` : 'Two: head to head. ＋ for three or more' })),
    ...PL.map((k, i) => el('div', { class: 'vs-player', 'data-k': k },
      el('button', { type: 'button', class: 'vs-pic', title: `${cfg[k].name}’s picture (in the intro, scoreboard and winner screens)`, style: { borderColor: cfg[k].color || PALETTE[i], backgroundImage: thumbOf(k) ? `url("${thumbOf(k)}")` : '' }, text: thumbOf(k) ? '' : String(cfg[k].name || '?').charAt(0).toUpperCase(), onclick: ev => choose(k, ev) }),
      el('input', { type: 'text', value: cfg[k].name || '', maxLength: 40, title: 'Their name', onchange: ev => { const v = ev.target.value.trim(); if (v && v !== cfg[k].name) redo(c => { c[k].name = v; }); } }),
      el('input', { type: 'color', value: cfg[k].color || PALETTE[i], title: 'Their colour', onchange: ev => redo(c => { c[k].color = ev.target.value; }) }),
      i >= 2 ? el('button', { type: 'button', class: 'mini vs-del', text: '×', title: `Take ${cfg[k].name} out (their rounds go back to not decided; ⌘Z puts them back)`,
        onclick: () => redo(c => { delete c[k]; for (const r of c.rounds) if (r.winner === k) r.winner = null; if (c.winner === k) c.winner = 'auto'; }, `${cfg[k].name} taken out.`) }) : null)),
    PL.length < KEYS.length ? el('button', { type: 'button', class: 'tool vs-add-player', text: '＋ ADD A CONTESTANT', onclick: async () => {
      const name = await promptText('Add a contestant', 'Their name (an app, a model, a tool…). Everyone competes each round.', '', 'Add');
      if (!name) return;
      const k = KEYS.find((x, i) => i >= 2 && !cfg[x]?.name); if (!k) return;
      const used = new Set(PL.map(x => cfg[x].color));
      redo(c => { c[k] = { name, color: PALETTE.find(p => !used.has(p)) || PALETTE[KEYS.indexOf(k)] }; }, `${name} added: pick who won each round below.`);
    } }) : null);
}

/**
 * (1.21) In the inspector, for any piece of a versus video: who won each round, the overall winner and which side is
 * which, changed right there (the scoreboard, results and winner follow at once), and Repair.
 */
export function versusPanel(app, clip) {
  const cfg = versusOf(app.doc, clip);
  if (!cfg || !secOf(app.doc, cfg)) return null;
  const [L, R] = sidesOf(cfg);
  const redo = async (change, msg) => {
    change(cfg);
    try { await buildVersus(app, cfg, { quiet: true, keep: clip.name }); if (msg) toast(msg, 3000); } catch (e) { toast(`Couldn’t update the versus video: ${e.message}`, 8000); }
  };
  const seg = (cur, opts, pick) => el('div', { class: 'seg' }, ...opts.map(([v, label]) => el('button', { type: 'button', class: (cur ?? null) === v ? 'on' : '', 'data-v': v ?? 'none', text: label, title: v === null ? 'Not decided yet: no point, no splash, not in the results' : '',
    style: cur === v && cfg[v] ? { background: cfg[v].color, color: '#fff' } : {}, onclick: () => (cur ?? null) !== v && pick(v) })));
  const short = s => (String(s || '').length > 14 ? String(s).slice(0, 13) + '…' : String(s || ''));
  // (1.24) everyone in it: the first two (in their sides' order), then the others
  const PL = playersOf(cfg), many = PL.length > 2;
  const sides = many ? PL.map(k => [k, short(cfg[k].name) || k.toUpperCase()]) : [[L, short(cfg[L].name) || 'Left'], [R, short(cfg[R].name) || 'Right']];
  const s = tally(cfg.rounds, cfg.winner);
  const nBuilds = versusTags(app.doc).length;
  return el('div', { class: 'vs-panel' },
    nBuilds > 1 ? el('div', { class: 'vs-join' }, el('p', { class: 'note', text: `This project has ${nBuilds} separate versus videos, each with its own intro, energy bars and results. Join them so it’s one fight, start to finish.` }),
      el('button', { class: 'tool', type: 'button', text: `JOIN ALL ${nBuilds} INTO ONE`, onclick: () => joinVersus(app) })) : null,
    el('div', { class: 'vs-panel-head' }, el('b', { text: 'Versus video' }),
      el('span', { class: 'vs-score-now', text: many ? PL.map(k => `${cfg[k].name} ${s[k] || 0}`).join(' · ') : `${cfg[L].name} ${s[L]} – ${s[R]} ${cfg[R].name}` })),
    contestantsBox(app, cfg, redo),
    // (1.22) the two fixes first, where they're seen: everything back in place, or all of it gone
    el('div', { class: 'btn-row vs-fix' },
      cfg.sections ? el('span', { class: 'note vs-sec-note', text: 'Each round is a ⚔ section on the ruler: drag it, drag its ends, double-click to rename, right-click for who won. The graphics follow.' }) : el('button', { class: 'tool hw amber', type: 'button', text: '⟲ LINE UP EVERYTHING', title: 'Everything back in place: each round where its clips are now (or where you dragged its ROUND splash), the splashes, energy bars and results with it, any missing piece put back', onclick: () => lineUp(app) }),
      // (1.23) up top with the other fix: everything back in line with the rounds
      cfg.sections ? el('button', { class: 'tool hw amber vs-resync', type: 'button', text: '⟲ RESYNC GRAPHICS & SOUNDS', title: 'Every graphic and its sounds put back in line with your ⚔ rounds (if anything drifted)', onclick: () => relineVersus(app) }) : null,
      el('button', { class: 'tool vs-spot-btn', type: 'button', text: `◐ SPOTLIGHT${cfg.spotOff ? ': OFF' : cfg.spotSwap ? ': SWAPPED' : ''}…`, title: 'Which window is lit: the other one here, swapped everywhere, or off', onclick: ev => { const r = ev.currentTarget.getBoundingClientRect(); spotlightMenu(app, r.left, r.bottom + 4); } }), // (1.23)
      el('button', { class: 'tool', type: 'button', text: 'CLEAR ALL ROUNDS…', title: 'Take every round and versus graphic out of the project (⌘Z puts it back)', onclick: () => clearVersus(app) })),
    el('p', { class: 'note', text: 'Who won each round (— : not decided yet). The energy bars, results and winner change with it. × takes a round out.' }),
    ...cfg.rounds.map((r, i) => el('div', { class: 'row vs-prow' },
      el('div', { class: 'vs-prow-head' }, el('label', { text: `${i + 1}. ${r.name}`, title: r.name }),
        el('button', { type: 'button', class: 'mini vs-del', text: '×', title: `Take round “${r.name}” out (its splashes go; ⌘Z puts it back)`, onclick: () => removeRound(app, cfg, i) })),
      seg(r.winner, [...sides, ['tie', 'Tie'], [null, '—']], v => redo(c => { c.rounds[i].winner = v; })), // (— : not decided yet)
      // (1.24) and which window the spotlight lights all through it: one press, like the winner
      r.t1 > r.t0 ? el('div', { class: 'vs-spotpick' }, el('span', { class: 'vs-spotlbl', text: '◐ Spotlight' }),
        (() => { const now = roundSpotSide(app.doc, cfg.id, r.t0, r.t1);
          return el('div', { class: 'seg' }, ...[...sides, ['', 'None']].map(([v, t]) => el('button', { type: 'button', 'data-spot': v || 'off', text: t,
            class: now === v ? 'on' : '', style: now === v && v ? { background: cfg[v].color, color: '#fff' } : {},
            title: v ? `The spotlight on ${cfg[v].name}'s window all through “${r.name}”` : `No spotlight in “${r.name}”`,
            onclick: () => { lightRound(app, cfg.id, r.t0, r.t1, v, v ? cfg[v].name : ''); } }))); })()) : null)),
    el('div', { class: 'row vs-prow' }, el('label', { text: 'Overall winner' }),
      seg(cfg.winner || 'auto', [['auto', 'Score'], ...sides, ['tie', 'Tie']], v => redo(c => { c.winner = v; }))),
    hypeRow(app), // (1.23) Calm: the clean look, softer sounds; Lively and Hype: arcade, harder hits
    // (1.23) the sound effects: how many, how loud, and your own in place of any of them
    el('div', { class: 'row vs-fxrow vs-sfx-row' }, el('label', { text: 'Sound effects' }),
      el('div', { class: 'seg vs-sfx-level' }, ...[['off', 'Off'], ['light', 'Just the slam'], ['full', 'All of them']].map(([v, t]) => el('button', { type: 'button', class: (cfg.sfxLevel || 'light') === v ? 'on' : '', 'data-v': v, text: t,
        title: v === 'off' ? 'No sound effects (your own ones too)' : v === 'light' ? 'Only the slam (VS, each round won, the results), plus any of your own and the crowd when it’s on' : 'Slam, punches on the titles and hits, swooshes, the sparkle on the winner',
        onclick: () => (cfg.sfxLevel || 'light') !== v && redo(c => { c.sfxLevel = v; }, v === 'off' ? 'Sound effects off.' : v === 'light' ? 'Just the slam now.' : 'All the sound effects on.') })))),
    el('div', { class: 'row vs-fxrow' }, el('label', { text: 'Effects volume' }), (() => {
      const pct = Math.round((Number.isFinite(cfg.sfxVol) ? cfg.sfxVol : SFX_VOL) * 100);
      const out = el('span', { class: 'note', text: pct + '%' });
      const r = el('input', { type: 'range', min: 0, max: 150, step: 5, value: pct, 'data-def': Math.round(SFX_VOL * 100), title: 'How loud the versus sound effects are (all of them, your own too)' });
      r.addEventListener('input', () => { out.textContent = r.value + '%'; });
      r.addEventListener('change', () => redo(c => { c.sfxVol = Number(r.value) / 100; }, `Sound effects at ${r.value}%.`));
      return el('span', { class: 'vs-sfx-vol' }, r, out);
    })(),
      el('button', { class: 'tool vs-sfx-own', type: 'button', text: Object.keys(cfg.sfxOwn || {}).length ? '🔊 MY SOUNDS…' : '🔊 USE MY OWN SOUNDS…', title: 'Swap any of the sound effects for one of yours (or turn one off)', onclick: () => ownSoundsDialog(app, cfg, redo) })),
    el('div', { class: 'btn-row' },
      el('button', { class: 'tool', type: 'button', text: '⇄ SWAP SIDES', title: 'The left window and its name go right, the right ones left', onclick: () => redo(c => { c.swap = !c.swap; }, 'Sides swapped.') }),
      el('button', { class: 'tool', type: 'button', text: 'NAMES, ROUNDS…', onclick: () => openVersus(app, { cfg }) }),
      el('button', { class: 'tool', type: 'button', text: '＋ ROUND HERE', title: 'The part at the playhead (or the clips you select) becomes another round', onclick: () => { app.selection = { clips: [], action: null }; addRound(app); } }),
      // (1.23) the bigger hits: the split-screen duel (shatter) and the K.O.; comic words; the weigh-in before round 1
      el('button', { class: 'tool' + (cfg.duel !== false ? ' on' : ''), type: 'button', text: cfg.duel !== false ? '💥 BIG HITS: ON' : '💥 BIG HITS: OFF', title: 'Near the end a round won shatters the loser’s side like glass and zooms the winner’s (the other rounds get a hit); the last round is a K.O. (Arcade look, Lively or Hype)', onclick: () => redo(c => { const on = c.duel === false; c.duel = on; c.ko = on; }, cfg.duel !== false ? 'Big hits off: a ROUND WON splash for each round.' : 'Big hits on: shatters, a K.O. at the end.') }),
      el('button', { class: 'tool vs-shatter-where', type: 'button', text: cfg.shatterAll === true ? '🪟 GLASS SHATTER: EVERY ROUND' : '🪟 GLASS SHATTER: NEAR THE END', title: 'Where the loser’s side shatters like glass: just once near the end (before the K.O.), or at every round won', onclick: () => redo(c => { c.shatterAll = c.shatterAll !== true; }, cfg.shatterAll === true ? 'Glass shatter just once, near the end. The other rounds get a hit.' : 'Glass shatter at every round won.') }),
      el('button', { class: 'tool' + (cfg.comic ?? hypeLevel(app.doc) === 2 ? ' on' : ''), type: 'button', text: (cfg.comic ?? hypeLevel(app.doc) === 2) ? 'POW WORDS: ON' : 'POW WORDS: OFF', title: 'POW! BOOM! WHOA! on clicks and hits', onclick: () => redo(c => { c.comic = !(c.comic ?? hypeLevel(app.doc) === 2); }) }),
      el('button', { class: 'tool' + (cfg.weighIn ? ' on' : ''), type: 'button', text: cfg.weighIn ? '🥊 WEIGH-IN: ON…' : '🥊 WEIGH-IN…', title: 'Before round 1: each side’s fight-night card (nickname, stats), then the face-off', onclick: () => weighInDialog(app, cfg, clip) }),
      el('button', { class: 'tool' + (cfg.crowd ? ' on' : ''), type: 'button', text: cfg.crowd ? '📣 CROWD: ON' : '📣 CROWD: OFF', title: 'An arena cheering as each round is won and at the winner', onclick: () => redo(c => { c.crowd = !c.crowd; }, cfg.crowd ? 'Crowd off.' : 'Crowd on: it cheers each round won and the winner.') }),
      el('button', { class: 'tool', type: 'button', text: '▮ HIGHLIGHT SHORTS…', title: 'Each round’s finish and the winner, as vertical shorts for YouTube Shorts, Reels and TikTok', onclick: () => highlightShorts(app, cfg) }),
      cfg.character
        ? el('button', { class: 'tool', type: 'button', text: 'TAKE CHARACTER OUT', title: 'Takes your character off the winner card', onclick: () => redo(c => { c.character = false; }, 'Character taken out.') })
        : el('button', { class: 'tool', type: 'button', text: '＋ CHARACTER', title: 'Your character pointing at the winner, and turning to each round’s winner as it’s won, on its own Character track', onclick: () => redo(c => { c.character = true; }) })));
}

/** (1.23) Your own sounds in place of the built-in ones: for each, Built-in, Off, or any sound in the project (or one
 * brought in from a file). Saved with the versus video, so a rebuild keeps them. */
function ownSoundsDialog(app, cfg, redo) {
  const own = { ...(cfg.sfxOwn || {}) };
  const rows = el('div', { class: 'vs-own-rows' });
  const audioMedia = () => (app.doc.media || []).filter(m => m.kind === 'audio' && m.role !== 'mic' && m.role !== 'screen' && m.role !== 'screen2' && !m.hidden && !/^SFX · /.test(m.name || ''));
  const draw = () => {
    rows.replaceChildren(...SFX_ROLES.map(([id, name, when]) => {
      const sel = el('select', { 'data-role': id },
        el('option', { value: '', text: 'Built-in', selected: !own[id] }),
        el('option', { value: 'off', text: 'Off', selected: own[id] === 'off' }),
        ...audioMedia().map(m => el('option', { value: m.id, text: m.name, selected: own[id] === m.id })),
        el('option', { value: '+', text: 'Bring in a sound file…' }));
      sel.addEventListener('change', async () => {
        if (sel.value === '+') {
          const had = new Set(app.doc.media.map(m => m.id));
          await app.importMedia();
          const got = app.doc.media.find(m => !had.has(m.id) && m.kind === 'audio');
          if (got) own[id] = got.id;
          draw(); return;
        }
        if (sel.value) own[id] = sel.value; else delete own[id];
      });
      return el('div', { class: 'row' }, el('label', { text: name }), sel, el('small', { class: 'note', text: ` ${when}` }));
    }));
  };
  draw();
  modal('🔊 The versus sound effects', el('div', {},
    el('p', { class: 'note', text: 'Pick one of your sounds for any of them (it plays at the same moments), or turn one off. Your own sounds play even with “Just the slam”. The Effects volume sets them all.' }), rows), [
    { label: 'Cancel', onClick: x => x() },
    { label: 'Use these', cls: 'hw amber', id: 'vs-own-ok', onClick: x => { x(); redo(c => { if (Object.keys(own).length) c.sfxOwn = own; else delete c.sfxOwn; }, Object.keys(own).length ? 'Your sounds are in.' : 'Back to the built-in sounds.'); } },
  ]);
}

/**
 * Lays the versus video down (again): takes away the last build's clips, then puts in a fresh set (which is also how
 * missing pieces come back). opts.quiet: no playhead jump or zoom, and the piece named opts.keep is selected again.
 */
export async function buildVersus(app, cfg, opts = {}) {
  app._vsBuilding = (app._vsBuilding || 0) + 1; // (1.22: a round added meanwhile waits for this to land)
  try { return await buildVersusNow(app, cfg, opts); } finally { app._vsBuilding--; }
}
async function buildVersusNow(app, cfg, opts = {}) {
  const token = app.token;
  // the sounds first (each is made once per project)
  // (1.23) the sounds: how many (Off · Just the slam · All), your own in place of any built-in one, and a level
  cfg.sfxLevel ||= 'light'; // (saved, so a project built before this is built again only once)
  const level = cfg.sfxLevel, own = cfg.sfxOwn || {};
  const sounds = new Map();
  for (const id of SOUNDS) {
    if (own[id] === 'off' || level === 'off') continue;
    const mine = own[id] && (app.doc.media || []).find(m => m.id === own[id]);
    if (mine) { sounds.set(id, mine); continue; }
    if (level === 'light' && id !== 'slam' && !(id === 'crowd' && cfg.crowd)) continue;
    try { sounds.set(id, await sfxMedia(app, id)); } catch { /* fine without that one */ }
  }
  // the pointer, for the spotlight
  let take = secOf(app.doc, cfg);
  if (!take?.b) throw new Error(cfg.sides ? 'it needs a clip set to the left half and one set to the right' : 'its recording of two windows isn’t in the edit any more');
  let ptr = null;
  // (1.22) rounds of their own over a two-window recording: its spotlight still follows the pointer there
  const recT = take.free && cfg.recId ? takeOf(app.doc, cfg.recId) : null;
  const pt = recT?.b ? recT : take;
  if (!pt.sides && pt.ma?.cursor) ptr = await app.api.readJson(token, pt.ma.cursor).catch(() => null);
  // (1.23) the spotlight over every two-window recording in it (rounds recorded one by one each have their own)
  const ptrs = new Map();
  if (!take.sides) for (const rid of spotRecs(app.doc, take)) {
    const m = app.doc.media.find(x => x.recording === rid && x.role === 'screen');
    if (m?.cursor) ptrs.set(rid, rid === pt.ma?.recording && ptr ? ptr : await app.api.readJson(token, m.cursor).catch(() => null));
  }
  if (app.token !== token) return;
  const [L, R] = sidesOf(cfg);
  const win = tally(cfg.rounds, cfg.winner).winner;
  // (1.24) three or more: everyone competes each round, points on one row (no energy bars, K.O. or shatter)
  const PL = playersOf(cfg), many = PL.length > 2;
  let endsAt = 0, keepId = null;
  const reacts = []; // (1.23) [side, time]: your character reacting to each round won
  app.commit(d => {
    // what you changed on the last build's pieces stays: the pictures in the intro, and where you put each piece
    const prev = builds(d).find(v => v.id === cfg.id), pSides = sidesOf(prev || cfg);
    // (1.22) rounds that are sections: written onto the sections (an edit from the Versus box or a dialog), or read off them
    if (cfg.sections) {
      if (!opts.fromLabels) writeLabels(d, cfg);
      cfg.rounds = roundsFromLabels(d, cfg); cfg.free = true;
    }
    // (1.22) rounds of their own stay with their clips, and a dragged ROUND splash moves its round: lined up first
    else if (cfg.free) {
      const titles = d.clips.filter(c => c.versus === cfg.id && c.element && (c.element.kind === 'vsRound' || c.element.round)).map(c => {
        const m = /Round (\d+)/.exec(c.name || ''), i = m ? Number(m[1]) - 1 : -1, r = prev?.rounds?.[i];
        return { i, start: c.start, end: c.start + c.duration, kind: c.element.kind === 'vsRound' ? 'round' : 'won', was: r ? r.t0 : c.start, wasEnd: r ? r.t1 : c.start + c.duration };
      }).filter(x => x.i >= 0 && !opts.fresh);
      if (opts.fresh) for (const r of cfg.rounds) { delete r.a0; delete r.a1; } // (times you just set: as they are)
      cfg.rounds = lineUpRounds(cfg.rounds, d.clips, titles);
    }
    const old = d.clips.filter(c => c.versus === cfg.id);
    const props = new Map(old.filter(c => c.element && !/spotlight|character/.test(c.name || '')).map(c => [c.name, c.props]));
    const oldIntro = old.find(c => c.element?.kind === 'cmpVs' || c.element?.kind === 'vsIntroN')?.element;
    const picOrder = oldIntro?.kind === 'vsIntroN' ? playersOf(prev || cfg) : pSides;
    if (oldIntro) picOrder.forEach((side, i) => { const k = 'img' + (i + 1); if (oldIntro[k] !== undefined && (oldIntro[k] || !cfg[side].pic?.img || !opts.fresh)) cfg[side].pic = { img: oldIntro[k] || '', fit: oldIntro[k + 'Fit'] || '', zoom: oldIntro[k + 'Zoom'] || 0 }; });
    // (1.24) the spotlight as it was, in case it can't be made again here (its recordings aren't two windows the
    // way a rebuild finds them): it is kept as it was rather than lost
    const oldSpots = d.clips.filter(c => c.versus === cfg.id && !c.kept && c.element?.kind === 'vsSpot');
    d.clips = d.clips.filter(c => c.versus !== cfg.id || c.kept); // (1.24) copies you made (⌥-drag) stay
    // room for the intro before the take, once: everything from the take on moves along
    if (!cfg.shifted) {
      const from = take.t0 - 1e-6, by = VS.intro;
      for (const c of d.clips) if (c.start >= from) c.start += by;
      for (const m of d.markers || []) if (m.t >= from) m.t += by;
      for (const l of d.labels || []) if (l.t0 >= from) { l.t0 += by; l.t1 += by; }
      for (const r of cfg.rounds) { r.t0 += by; r.t1 += by; }
      cfg.shifted = true; cfg.shiftedNow = true;
    }
    take = secOf(d, { ...cfg, at: cfg.sides ? take.t0 + (cfg.shiftedNow ? VS.intro : 0) : cfg.at });
    // the take got shorter or longer since (ums cut, trimmed): the rounds follow it (rounds of their own stay put)
    if (!take.free) { cfg.rounds = refitRounds(cfg.rounds, cfg.span, [take.t0, take.t1]); cfg.span = [take.t0, take.t1]; }
    cfg.rounds.sort((x, y) => x.t0 - y.t0);
    const W = d.canvas.width, H = d.canvas.height;
    // the two windows in their halves, under the scoreboard (⇄: the first window on the right)
    if (take.free) { /* the clips stay as you placed them */ } else if (take.sides) for (const c of take.clips) { // (1.22) each clip in the half it's set to (⇄ swaps them)
      const m = d.media.find(x => x.id === c.media), left = (c.vsSide === 'L') !== !!cfg.swap;
      c.props = { ...c.props, ...versusLayout(W, H, m?.width || W, m?.height || H, left ? 0 : 1) };
    } else {
      for (const c of take.clips.filter(x => x.media === take.ma.id)) c.props = { ...c.props, ...versusLayout(W, H, take.ma.width || W, take.ma.height || H, L === 'a' ? 0 : 1) };
      for (const c of take.clips.filter(x => x.media === take.mb.id)) c.props = { ...c.props, ...versusLayout(W, H, take.mb.width || W, take.mb.height || H, L === 'b' ? 0 : 1) };
    }
    if (take.sides) cfg.at = take.t0;
    delete cfg.shiftedNow;
    // three tracks of its own, on top: titles over the scoreboard over the spotlight. Only versus pieces go on them.
    const tr = {};
    for (const key of ['spot', 'score', 'fx', 'titles']) {
      let t = d.tracks.find(x => x.versus === key) || d.tracks.find(x => x.name === TRACKS[key]);
      if (!t) t = addTrack(d, 0); else { d.tracks.splice(d.tracks.indexOf(t), 1); d.tracks.unshift(t); }
      t.name = TRACKS[key]; t.versus = key; delete t.locked; tr[key] = t.id;
      // anything else that ended up on it (a later recording, a clip dragged there before) moves off to a free track
      for (const c of d.clips) if (c.track === t.id && !c.versus) {
        const free = d.tracks.find(x => !x.versus && !x.character && !d.clips.some(o => o !== c && o.track === x.id && o.start < c.start + c.duration - 1e-6 && c.start < o.start + o.duration - 1e-6));
        c.track = (free || addTrack(d)).id;
      }
    }
    // (1.22) the look: Arcade (fighting-game title screens: the default) or Clean
    const arcade = (cfg.look || (d.style && KITS[d.style]?.look) || hypeOf(d).look) === 'arcade', look = arcade ? { look: 'arcade' } : {};
    const col = { colA: cfg[L].color, colB: cfg[R].color, ...look };
    const put = (key, start, dur, kind, element, at = { x: 0.5, y: 0.5, scale: 1 }, name = '') => {
      // (1.23) a piece you trimmed keeps its length (its animation plays out in it); the intro's is in where round 1 starts
      const len = !/^(cmpVs|vsWeighIn|vsScore|vsSpot)$/.test(kind) && cfg.lens?.[name || `Versus · ${kind}`];
      if (len?.d > 0.2) { if (len.end) start += dur - len.d; dur = len.d; }
      const c = newElementClip(tr[key], start, kind, at, dur);
      c.element = { kind, ...element }; c.versus = cfg.id; c.name = name || `Versus · ${kind}`;
      const p = props.get(c.name); if (p) c.props = { ...c.props, x: p.x, y: p.y, scale: p.scale, rotation: p.rotation, opacity: p.opacity };
      d.clips.push(c); if (opts.keep && c.name === opts.keep) keepId = c.id;
      return c;
    };
    const fxVol = Number.isFinite(cfg.sfxVol) ? cfg.sfxVol : SFX_VOL; // (1.23: quieter than before; the Versus box sets it)
    const sfx = list => placeSfx(d, list.filter(x => sounds.has(x.id)).map(x => ({ ...x, vol: (x.vol ?? 0.6) * fxVol })), sounds, `versus:${cfg.id}`);
    const before = d.clips.length;
    const t0 = take.t0, t1 = take.t1;
    // the intro: left vs right (with the pictures you put in it)
    const pic = (side, i) => { const p = cfg[side].pic; return p ? { ['img' + i]: p.img, ['img' + i + 'Fit']: p.fit, ['img' + i + 'Zoom']: p.zoom || 1 } : {}; };
    // (1.22) nothing before it on the timeline: the intro starts the video (no black before it)
    const introLen = cfg.lens?.['Versus · intro']?.d > 0.5 ? cfg.lens['Versus · intro'].d : VS.intro;
    const iFrom = Math.max(0, t0 - introLen), bare = iFrom > 0 && !d.clips.some(c => !c.versus && c.type === 'media' && !c.audioOnly && c.start < iFrom - 0.01);
    // (1.23) THE WEIGH-IN instead (when it's on and there's room before round 1: its face-off ends on the VS)
    const wFrom = Math.max(0, t0 - VS.weigh), wRoom = t0 - (d.clips.some(c => !c.versus && c.type === 'media' && !c.audioOnly && c.start < t0 - 0.01 && c.start + c.duration > wFrom + 0.01) ? t0 : wFrom);
    const weigh = cfg.weighIn === true && t0 - wFrom >= 4 && wRoom >= 4;
    const players = PL.map((k, i) => ({ key: k, name: cfg[k].name, color: cfg[k].color || PALETTE[i], img: cfg[k].pic?.img || '' }));
    const picsN = Object.fromEntries(PL.map((k, i) => ['img' + (i + 1), cfg[k].pic?.img || '']));
    const intro = many ? put('titles', bare ? 0 : iFrom, bare ? t0 : Math.min(introLen, Math.max(1, t0)), 'vsIntroN', { players, text: cfg.tagline || '', ...picsN }, undefined, 'Versus · intro')
      : weigh
      ? put('titles', wFrom, t0 - wFrom, 'vsWeighIn', { a: cfg[L].name, b: cfg[R].name, nickA: cfg[L].nick || (L === 'a' ? 'The Local Heavyweight' : 'The Challenger'), nickB: cfg[R].nick || (R === 'a' ? 'The Local Heavyweight' : 'The Challenger'), statsA: cfg[L].stats || '', statsB: cfg[R].stats || '', ...col, ...pic(L, 1), ...pic(R, 2) }, undefined, 'Versus · weigh-in')
      : put('titles', bare ? 0 : iFrom, bare ? t0 : Math.min(introLen, Math.max(1, t0)), 'cmpVs', { cap1: cfg[L].name, cap2: cfg[R].name, text: cfg.tagline || '', ...col, accent: cfg[R].color, ...pic(L, 1), ...pic(R, 2) }, undefined, 'Versus · intro');
    if (!arcade && !weigh) intro.transOut = { type: 'whip-left', dur: 0.35 };
    sfx([{ id: 'slam', at: intro.start + 0.48, vol: 0.9 }, { id: 'swooshlow', at: t0, vol: 0.25 }]); // (VS lands: a slam)
    // each round's title, with a whoosh; (1.22) and as it ends, who won it (a splash, when the round is long enough)
    // (1.23) a streak: the same side winning round after round (2 IN A ROW, 3 IN A ROW…: on its ROUND WON splash)
    let streak = 0, prevW = null;
    const combos = cfg.rounds.map(r => { if (PL.includes(r.winner)) { streak = r.winner === prevW ? streak + 1 : 1; prevW = r.winner; return streak; } if (r.winner === 'tie') { streak = 0; prevW = null; } return 0; });
    const crowd = cfg.crowd === true;
    // (1.23) the bigger hits, at Lively and Hype in the Arcade look (Calm: none): a round won shatters the loser's side
    // (the split-screen duel) or hits with a flash; the last one is a K.O.; the picture shakes, harder at Hype
    const hl = hypeLevel(d), big = arcade && hl > 0, amp = hl === 2 ? 42 : 22;
    const spR = take.free ? (cfg.recId ? takeOf(d, cfg.recId) : null) : take;
    const rects = spR?.ma && spR?.mb && spR?.a && spR?.b
      ? { a: clipRect(W, H, spR.ma.width || W, spR.ma.height || H, spR.a.props), b: clipRect(W, H, spR.mb.width || W, spR.mb.height || H, spR.b.props) }
      : { [L]: [0.02, 0.12, 0.46, 0.76], [R]: [0.52, 0.12, 0.46, 0.76] };
    const comic = cfg.comic ?? hl === 2, WORDS = ['POW!', 'BOOM!', 'BAM!', 'WHOA!', 'ZAP!', 'KAPOW!'];
    const loser = many ? null : win === 'a' ? 'b' : win === 'b' ? 'a' : null, busy = [];
    let koAt = null;
    // (1.23) the glass shatter: only near the end (the last round won before the K.O.), unless "every round" is picked;
    // the other rounds won get a hit instead
    const shatterOk = (r, i) => big && !many && (r.winner === 'a' || r.winner === 'b') && cfg.duel !== false && cfg.roundSplash !== false && r.t1 - r.t0 >= VS.round + VS.roundWin + 1.9
      && !(loser && i === cfg.rounds.length - 1 && cfg.ko !== false);
    let lastShatter = -1; cfg.rounds.forEach((r, i) => { if (shatterOk(r, i)) lastShatter = i; });
    cfg.rounds.forEach((r, i) => {
      // (1.23) the last of several rounds: FINAL ROUND
      const final = i === cfg.rounds.length - 1 && cfg.rounds.length > 2 && cfg.finalSplash !== false;
      put('titles', r.t0, Math.min(VS.round, Math.max(0.8, r.t1 - r.t0)), 'vsRound', { sub: final ? 'FINAL ROUND' : `ROUND ${i + 1}`, text: r.name, ...col }, undefined, `Versus · Round ${i + 1}`);
      sfx([{ id: 'punch', at: r.t0 + 0.2, vol: 0.8 }]); // (ROUND n lands)
      if ((PL.includes(r.winner) || r.winner === 'tie') && cfg.roundSplash !== false && r.t1 - r.t0 >= VS.round + VS.roundWin + 0.4) {
        const w = r.winner, at = r.t1 - VS.roundWin;
        // (1.23) the last round of a fight someone won: K.O. on the loser instead of its ROUND WON
        if (big && loser && i === cfg.rounds.length - 1 && cfg.ko !== false) {
          koAt = at; // (1.23: the last point and the loser's empty bar land with it)
          put('fx', at, VS.roundWin, 'vsKO', { lose: rects[loser], accent: cfg[win].color, shake: amp * 1.2 }, undefined, 'Versus · K.O.');
          sfx([{ id: 'slam', at: at + 0.05, vol: 1 }, { id: 'punch', at: at + 0.35, vol: 0.9 }, ...(crowd ? [{ id: 'crowd', at: at + 0.4, vol: 0.6 }] : [])]);
          busy.push([at - 0.5, r.t1]);
          if (cfg.character) reacts.push([win, at + 0.2]);
          return;
        }
        if (big && !many && w !== 'tie' && cfg.duel !== false && r.t1 - r.t0 >= VS.round + VS.roundWin + 1.9 && (cfg.shatterAll === true || i === lastShatter)) {
          put('fx', at - 1.6, 1.6, 'vsShatter', { lose: rects[w === 'a' ? 'b' : 'a'], win: rects[w], accent: cfg[w].color, shake: amp }, undefined, `Versus · Round ${i + 1} shatter`);
          sfx([{ id: 'punch', at: at - 1.6 + 0.02, vol: 0.9 }]);
          busy.push([at - 2, r.t1]);
        } else if (big && w !== 'tie') { put('fx', at, 0.5, 'vsImpact', { word: comic ? WORDS[i % WORDS.length] : '', shake: amp }, undefined, `Versus · Round ${i + 1} hit`); busy.push([at - 0.5, r.t1]); }
        sfx([{ id: 'slam', at: at + 0.28, vol: 0.6 }, ...(crowd ? [{ id: 'crowd', at: at + 0.3, vol: 0.45 }] : [])]); // (ROUND WON lands; the crowd goes up)
        put('titles', at, VS.roundWin, 'cmpWinner', { text: w === 'tie' ? 'DRAW' : 'ROUND WON', sub: w === 'tie' ? `ROUND ${i + 1}` : cfg[w].name, accent: w === 'tie' ? '#ffd60a' : cfg[w].color, round: true, ...(combos[i] >= 2 ? { combo: combos[i] } : {}), ...look, ...(w !== 'tie' ? pic(w, 1) : {}) }, undefined, `Versus · Round ${i + 1} won`);
        if (cfg.character && w !== 'tie') reacts.push([w, at + 0.2]); // (1.23) your character reacts to it
      }
    });
    // the scoreboard through the take (rounds of their own: one through each round); a ding as each point lands
    const board = (from, to, name) => {
      if (many) { // (1.24) one row: everyone's points
        put('score', from, to - from, 'vsScoreN', { players, steps: scoreStepsN(cfg.rounds, from, PL), ...picsN }, { x: 0.5, y: 0.085, scale: arcade ? 0.9 : 0.8 }, name);
        return;
      }
      let a0 = 0, b0 = 0; for (const r of cfg.rounds) if (r.t1 - VS.settle <= from + 1e-6) { if (r.winner === L) a0++; else if (r.winner === R) b0++; }
      const steps = [{ t: 0, a: a0, b: b0 }, ...scoreSteps(cfg.rounds, from).slice(1).filter(x => x.t > 1e-6 && x.t < to - from).map(x => ({ t: x.t, a: x[L], b: x[R] }))];
      // (1.23) the fight decided: as its last point lands, the loser's energy bar empties all the way (K.O.), however
      // many rounds were close, drawn or not decided
      { let fa = 0, fb = 0; for (const r of cfg.rounds) { if (r.winner === L) fa++; else if (r.winner === R) fb++; }
        const last = steps.at(-1);
        if (fa !== fb && cfg.rounds.every(r => r.winner) && steps.length > 1 && last.a === fa && last.b === fb) {
          last.ko = fa > fb ? 'a' : 'b';
          // with the K.O. on screen, not just before the results: the bar is seen empty for over a second
          if (koAt != null && koAt + 0.3 - from > 0 && koAt + 0.3 - from < last.t) last.t = Math.max(steps.at(-2).t + 0.1, koAt + 0.3 - from);
        } }
      put('score', from, to - from, 'vsScore', { text: cfg[L].name, sub: cfg[R].name, steps, total: cfg.rounds.length, // (1.23: every round, decided or not: each win takes one round's worth off the other bar)
         ...col, ...pic(L, 1), ...pic(R, 2) }, { x: 0.5, y: arcade ? 0.075 : 0.072, scale: arcade ? 0.86 : 0.72 }, name);
    };
    // (one, all the way from the first round to the last: the energy bars stay up the whole fight)
    // (1.23) …and across the whole video between In and Out (or its start and end): from the intro's end to the Out
    // point, so they're there before round 1 and through the results
    {
      const rg = d.range || {}, editEnd = Math.max(t1, ...d.clips.filter(c => !c.versus && c.type === 'media').map(c => c.start + c.duration));
      const outT = rg.out > (rg.in || 0) ? rg.out : editEnd;
      const introEnd = intro ? intro.start + intro.duration : t0;
      const sFrom = Math.max(rg.in || 0, Math.min(introEnd, t0 + Math.min(1, (t1 - t0) / 4)));
      board(sFrom, Math.max(t1, outT), 'Versus · scoreboard');
    }
    sfx(cfg.rounds.filter(r => PL.includes(r.winner)).map(r => ({ id: 'punch', at: r.t1 - VS.settle, vol: 0.85 }))); // (the energy bar takes the hit)
    // the spotlight: the window the pointer was over (its sides are the windows, whichever side each shows on)
    const sp = take.free ? (cfg.recId ? takeOf(d, cfg.recId) : null) : take;
    // (1.23) one spotlight for each stretch where both windows are on screen: each piece of each two-window recording
    // (cut or not) follows the pointer through its own piece; then the spotlight as you set it (SPOTLIGHT on the tool
    // bar): swapped, lit by hand here and there, or off
    const parts = [];
    if (!cfg.spotOff) for (const pr of spotPairs(d, take)) {
      const pp = ptrs.get(pr.rid);
      const s0 = pp && !pr.byHand ? pointerSides(pp, pr.a, pr.ma.cursorOffset || 0, pr.t0, pr.t1) : [];
      const sd = spotSides(s0.length ? s0 : [[0, '']], { swap: !!cfg.spotSwap, fixes: cfg.spotFixes || [], from: pr.t0, to: pr.t1 });
      parts.push({ ...pr, sides: sd });
    }
    const sides = []; for (const pr of parts) for (const [st, sd] of pr.sides) sides.push([pr.t0 - (sp?.t0 ?? 0) + st, sd]);
    // (1.23) comic words on clicks (Hype, or COMIC WORDS on): one every few seconds at most, over the window clicked in
    if (big && comic && ptr?.clicks?.length && sp?.a && sp.ma) {
      const off = sp.ma.cursorOffset || 0, inn = sp.a.in || 0, spd = sp.a.speed || 1, tl = ms => sp.a.start + (ms / 1000 - off - inn) / spd;
      let last = -1e9, n = 0;
      for (const c of ptr.clicks) {
        if (c[1] === 'u' || n >= 24) continue;
        const t = tl(c[0]); if (t < sp.t0 + 1 || t > sp.t1 - 1 || t - last < 4 || busy.some(([a, b]) => t > a && t < b)) continue;
        let side = ''; for (const [st, sd] of sides) if (sp.t0 + st <= t) side = sd; // (sides count from the take's start)
        const onL = side ? side === L : true;
        put('fx', t, 0.75, 'comicWord', { text: WORDS[n % WORDS.length], accent: cfg[side || L].color === '#ffffff' ? '#ffd23f' : '#ffd23f' }, { x: onL ? 0.25 : 0.75, y: 0.3, scale: 0.42 }, `Versus · ${WORDS[n % WORDS.length]}`);
        last = t; n++;
      }
    }
    for (const pr of parts) put('spot', pr.t0, pr.t1 - pr.t0, 'vsSpot', { sides: pr.sides, ra: clipRect(W, H, pr.ma.width || W, pr.ma.height || H, pr.a.props), rb: clipRect(W, H, pr.mb.width || W, pr.mb.height || H, pr.b.props), mida: pr.ma.id, midb: pr.mb.id, colA: cfg.a.color, colB: cfg.b.color }, undefined, 'Versus · spotlight');
    if (!parts.length && !cfg.spotOff && oldSpots.length) d.clips.push(...oldSpots); // (1.24) none made: the old ones stay
    // the results, then the winner
    const wcol = win === 'tie' ? '#ffd60a' : cfg[win].color;
    const st = tally(cfg.rounds), perfect = win !== 'tie' && st[win] === cfg.rounds.length && cfg.rounds.length > 1;
    const decided = cfg.rounds.some(r => PL.includes(r.winner) || r.winner === 'tie');
    const res = many
      ? put('titles', t1, VS.table, 'vsResultsN', { head: 'THE RESULTS', players, rows: cfg.rounds.map((r, i) => ({ name: `R${i + 1} ${r.name}`, winner: r.winner || '' })), accent: wcol }, undefined, 'Versus · results')
      : put('titles', t1, VS.table, 'cmpTable', { head: 'THE RESULTS', a: cfg[L].name, b: cfg[R].name, text: tableRows(cfg.rounds, !!cfg.swap), accent: wcol, ...col }, undefined, 'Versus · results');
    const tied = () => { const s0 = tally(cfg.rounds), top = Math.max(...PL.map(k => s0[k] || 0)); return PL.filter(k => (s0[k] || 0) === top).map(k => cfg[k].name).join(' = '); };
    const wc = put('titles', t1 + VS.table, VS.winner, 'cmpWinner', { text: win === 'tie' ? 'IT’S A TIE' : 'WINNER', sub: win === 'tie' ? (many ? tied() : `${cfg[L].name} = ${cfg[R].name}`) : cfg[win].name, accent: wcol, perfect, ...look, ...(win !== 'tie' ? pic(win, 1) : {}) }, undefined, 'Versus · winner');
    if (!arcade) { res.transIn = { type: 'slide-up', dur: 0.35 }; wc.transIn = { type: 'pop', dur: 0.3 }; }
    if (!decided) d.clips = d.clips.filter(c => c !== res && c !== wc); // (no round decided yet: no results)
    if (decided) sfx([{ id: 'swooshlow', at: t1 + 0.1, vol: 0.25 }, { id: 'slam', at: t1 + VS.table + 0.28, vol: 0.9 }, { id: 'sparkle', at: t1 + VS.table + 0.5, vol: 0.25 }, ...(crowd ? [{ id: 'crowd', at: t1 + VS.table + 0.35, vol: 0.7 }] : [])]);
    // the sounds are tagged for this build too
    for (const c of d.clips.slice(before)) if (c.style === `versus:${cfg.id}`) { c.versus = cfg.id; c.name = `Versus · ${c.name || 'sound'}`; }
    // (1.23) each sound locked to its graphic (grouped): move a ROUND splash, a K.O., a shatter… and its hits go with it
    {
      const made = d.clips.slice(before), long = new Set(['vsScore', 'vsSpot', 'comicWord']);
      const pieces = made.filter(c => c.type === 'element' && c.versus === cfg.id && !long.has(c.element?.kind));
      for (const snd of made.filter(c => c.style === `versus:${cfg.id}` && c.type === 'media')) {
        // a lead-in (a swoosh just before a title) goes with what it leads into; else with what it's in
        let best = pieces.filter(g => g.start >= snd.start - 0.05 && g.start <= snd.start + 0.6).sort((a, b) => a.start - b.start)[0] || null;
        if (!best) for (const g of pieces) if (g.start <= snd.start + 0.05 && g.start + g.duration >= snd.start - 0.05 && (!best || g.start > best.start)) best = g;
        if (!best) continue;
        best.group ||= uid('g');
        snd.group = best.group;
      }
    }
    endsAt = t1 + VS.table;
    if (cfg.sections) cfg.sig = sigOf(cfg.rounds);
    const saved = structuredClone(cfg);
    d.versusList = [...(d.versusList || []).filter(v => v.id !== cfg.id), saved];
    d.versus = saved;
    // the piece to show: the one you had selected; after a fresh build, the scoreboard (its winners show on the right)
    const show = keepId || (!opts.quiet && d.clips.find(c => c.versus === cfg.id && c.element?.kind === 'vsScore')?.id);
    app.selection = { clips: show ? [show] : [], action: null };
  }, { fold: !!opts.fold }); // (1.23) built again because of an edit you just made: one ⌘Z undoes both
  // (1.21) your character, pointing at the winner (from the other side; a tie: looking at you): only when you added it
  // (the versus panel's “＋ Character” key), on the Character track, never on its own
  if (cfg.character && !many) {
    let put = null;
    try { put = await versusPose(app, win === L ? 'left' : win === R ? 'right' : 'at-you', endsAt + 0.3, VS.winner - 0.3, cfg.id); } catch { /* none */ }
    // (1.23) and as each round is won, a quick turn to the winner (from the other side of the picture)
    if (put) for (const [w, at] of reacts) { try { await versusPose(app, w === L ? 'left' : 'right', at, VS.roundWin - 0.2, cfg.id); } catch { /* fine */ } }
    if (!put && opts.quiet) toast('No character pose to add: pick a character first (Add › Your character).', 6000);
  }
  if (opts.quiet) return;
  app.seek?.(Math.max(0, (secOf(app.doc, cfg)?.t0 ?? VS.intro) - VS.intro));
  requestAnimationFrame(() => app.timeline?.fit?.());
  const s = tally(cfg.rounds, cfg.winner);
  toast(`Versus video built: ${cfg.rounds.length} round${cfg.rounds.length === 1 ? '' : 's'}, ${s.winner === 'tie' ? 'a tie' : many ? `${cfg[s.winner].name} wins with ${s[s.winner]} point${s[s.winner] === 1 ? '' : 's'}` : `${cfg[s.winner].name} wins ${s[s.winner]}–${s[s.winner === 'a' ? 'b' : 'a']}`}. Change a winner, swap sides or repair it on the right (click any versus piece to get back there).`, 9000);
}

/**
 * (1.24) Three to eight windows in a grid under the scoreboard (3 across; 2×2; 3×2; 4×2), each fitted to its cell,
 * all starting with the first, each on a video track of its own (its own sound moving with it).
 */
export function gridLayout(d, ids) {
  const W = d.canvas.width, H = d.canvas.height, n = ids.length;
  const cols = n <= 3 ? n : n === 4 ? 2 : Math.ceil(n / 2), rows = Math.ceil(n / cols);
  const top = 0.17, gap = 0.012, cw = (1 - gap * (cols + 1)) / cols, ch = (1 - top - gap * (rows + 1)) / rows;
  const clips = ids.map(id => d.clips.find(c => c.id === id)).filter(Boolean);
  const t0 = Math.min(...clips.map(c => c.start));
  const used = new Set();
  clips.forEach((c, i) => {
    const m = d.media.find(x => x.id === c.media), sw = m?.width || W, sh = m?.height || H;
    const r = Math.floor(i / cols), col = i % cols, inRow = Math.min(cols, n - r * cols), pad = (cols - inRow) * (cw + gap) / 2;
    const fit = Math.min(W / sw, H / sh), s = Math.min((cw * W) / sw, (ch * H) / sh);
    const by = t0 - c.start, rec = m?.recording;
    const kin = rec ? d.clips.filter(k => k !== c && d.media.find(x => x.id === k.media)?.recording === rec && Math.abs(k.start - c.start) < 0.05) : [];
    c.start = t0; for (const k of kin) k.start += by;
    c.props = { ...c.props, x: Number((gap + pad + col * (cw + gap) + cw / 2).toFixed(4)), y: Number((top + gap + r * (ch + gap) + ch / 2).toFixed(4)), scale: Number((s / fit).toFixed(4)) };
    c.vsSide = 'G' + (i + 1);
    // a video track of its own, where nothing else plays then
    const free = t => !used.has(t.id) && !t.versus && !t.character && !d.clips.some(o => o !== c && !kin.includes(o) && o.track === t.id && o.start < c.start + c.duration - 1e-6 && c.start < o.start + o.duration - 1e-6);
    let tr = d.tracks.find(t => t.id === c.track && free(t)) || d.tracks.find(free);
    if (!tr) tr = addTrack(d, 0);
    c.track = tr.id; used.add(tr.id);
  });
}

/**
 * (1.22) A recording's place in a versus video made from separate recordings: Full, the Left half or the Right half,
 * set on the clip. With one clip: its side, and Swap in a new recording (one you re-recorded goes into its place, in
 * the same half, for the same length). With two: put them side by side (the second starts with the first, on a track
 * of its own). Shown at the top of the inspector for video clips.
 */
export function sidePanel(app, clips) {
  const doc = app.doc;
  const vid = c => c && c.type === 'media' && !c.audioOnly && doc.media.find(m => m.id === c.media)?.kind === 'video' && !doc.media.find(m => m.id === c.media)?.charPose;
  const cs = clips.filter(vid);
  if (!cs.length || cs.length > 8 || cs.length !== clips.filter(c => !(c.type === 'media' && doc.media.find(m => m.id === c.media)?.kind === 'audio')).length) return null;
  const W = doc.canvas.width, H = doc.canvas.height;
  // (1.24) three to eight recordings: in a grid under the scoreboard, all starting with the first, each on a track of its own
  if (cs.length > 2) {
    const order = [...cs].sort((p, q) => p.start - q.start || doc.tracks.findIndex(t => t.id === p.track) - doc.tracks.findIndex(t => t.id === q.track));
    return el('div', { class: 'vs-panel vs-side' },
      el('div', { class: 'vs-panel-head' }, el('b', { text: `${cs.length} recordings` })),
      el('p', { class: 'note', text: `${cs.length} separate recordings, as the contestants of a versus video: in a grid, all at once (the order you picked them in, left to right, top to bottom).` }),
      el('div', { class: 'btn-row' }, el('button', { class: 'tool', type: 'button', text: `PUT ${cs.length} IN A GRID`, onclick: () => { app.commit(d => gridLayout(d, order.map(c => c.id))); toast(`${cs.length} in a grid. Next: Make the versus video, and ＋ ADD A CONTESTANT for each.`, 7000); } }),
        el('button', { class: 'tool', type: 'button', text: '＋ MAKE THIS A ROUND', onclick: () => addRound(app) })));
  }
  const place = (d, c, side) => {
    const m = d.media.find(x => x.id === c.media);
    if (side) { c.vsSide = side; c.props = { ...c.props, ...versusLayout(W, H, m?.width || W, m?.height || H, side === 'L' ? 0 : 1) }; }
    else { delete c.vsSide; c.props = { ...c.props, x: 0.5, y: 0.5, scale: 1 }; }
  };
  const head = el('div', { class: 'vs-panel-head' }, el('b', { text: 'Versus side', title: 'Two separate recordings, side by side as the two sides of a versus video' }));
  if (cs.length === 2) {
    const [x, y] = [...cs].sort((p, q) => p.start - q.start || doc.tracks.findIndex(t => t.id === p.track) - doc.tracks.findIndex(t => t.id === q.track));
    return el('div', { class: 'vs-panel vs-side' }, head,
      el('p', { class: 'note', text: 'Two separate recordings, as the two sides of a versus video.' }),
      el('div', { class: 'btn-row' }, el('button', { class: 'tool', type: 'button', text: 'PUT SIDE BY SIDE', title: 'The first on the left, the second on the right, starting together', onclick: () => {
        app.commit(d => {
          const a = d.clips.find(c => c.id === x.id), b = d.clips.find(c => c.id === y.id);
          // the second starts with the first, its own sound with it, on a track where it's free
          const by = a.start - b.start, kin = d.clips.filter(c => c !== b && c.media && d.media.find(m => m.id === c.media)?.recording && d.media.find(m => m.id === c.media)?.recording === d.media.find(m => m.id === b.media)?.recording && Math.abs(c.start - b.start) < 0.05);
          const free = tr => !d.clips.some(o => o !== b && !kin.includes(o) && o.track === tr.id && o.start < a.start + b.duration - 1e-6 && a.start < o.start + o.duration - 1e-6);
          const vidTracks = d.tracks.filter(t => !t.versus && !t.character);
          let tr = b.track !== a.track && free(d.tracks.find(t => t.id === b.track)) ? d.tracks.find(t => t.id === b.track) : vidTracks.find(t => t.id !== a.track && free(t));
          if (!tr) { tr = addTrack(d, Math.max(0, d.tracks.findIndex(t => t.id === a.track))); }
          b.track = tr.id; b.start += by;
          const clear = (k, tid) => !d.clips.some(o => o !== k && o.track === tid && o.start < k.start + k.duration - 1e-6 && k.start < o.start + o.duration - 1e-6);
          for (const k of kin) { k.start += by; if (!clear(k, k.track)) k.track = (d.tracks.find(t => !t.versus && !t.character && clear(k, t.id)) || addTrack(d)).id; }
          place(d, a, 'L'); place(d, b, 'R');
        });
        toast('Side by side. Next: Make the versus video (or click either one to swap it for a new recording).', 7000);
      } }),
      el('button', { class: 'tool', type: 'button', text: 'MAKE THE VERSUS VIDEO', onclick: () => openVersus(app, { sides: true }) }),
      el('button', { class: 'tool', type: 'button', text: '＋ MAKE THIS A ROUND', onclick: () => addRound(app) })));
  }
  const c = cs[0], cur = c.vsSide || '';
  const set = side => app.commit(d => { place(d, d.clips.find(k => k.id === c.id), side); }, { keepInspector: true });
  const swapIn = ev => {
    const r = ev.currentTarget.getBoundingClientRect();
    const others = doc.media.filter(m => m.kind === 'video' && !m.hidden && m.id !== c.media && !m.charPose).reverse(); // (the newest first: the take you just made)
    if (!others.length) { toast('Record or bring in the new take first: it shows here then.', 5000); return; }
    import('./ui.js').then(({ popMenu }) => popMenu(r.left, r.bottom + 4, others.slice(0, 20).map(m => [m.name || 'Video', () => app.commit(d => {
      const k = d.clips.find(x => x.id === c.id), mm = d.media.find(x => x.id === m.id);
      // the new take into the old one's place: same start and half, from its own beginning, as long as it lasts
      k.media = mm.id; k.in = 0; k.name = mm.name;
      if (mm.duration) k.duration = Math.min(k.duration, mm.duration / (k.speed || 1));
      if (k.vsSide) place(d, k, k.vsSide);
      toast('Swapped in. If you’ve a versus video here, press Repair on any of its pieces to fit it to the new take.', 7000);
    })])));
  };
  const sec = cur && sidesSection(doc, c.start);
  return el('div', { class: 'vs-panel vs-side' }, head,
    cur ? el('p', { class: 'note', text: 'Set another recording to the other half, then make the versus video.' }) : null,
    el('div', { class: 'seg vs-side-seg' }, ...[['', 'Full screen'], ['L', 'Left'], ['R', 'Right']].map(([v, label]) => el('button', { type: 'button', class: cur === v ? 'on' : '', 'data-side': v, text: label, onclick: () => cur !== v && set(v) }))),
    el('div', { class: 'btn-row' },
      el('button', { class: 'tool', type: 'button', text: '＋ MAKE THIS A ROUND', title: 'This part becomes a round of the versus video: ROUND splash, who won, scoreboard, results', onclick: () => addRound(app) }),
      cur ? el('button', { class: 'tool', type: 'button', text: 'SWAP IN A NEW RECORDING…', title: 'Re-recorded this side? Put the new take in this one’s place', onclick: swapIn }) : null,
      cur && sec ? el('button', { class: 'tool', type: 'button', text: 'MAKE THE VERSUS VIDEO', onclick: () => openVersus(app, { sides: true }) }) : null));
}

/** The graphics a versus video is made of (and that the look changes). */
const LOOK_KINDS = new Set(['cmpVs', 'vsRound', 'vsScore', 'cmpTable', 'cmpWinner']);
/** (1.22) How many versus graphics a project has, and the look most of them have ('arcade' | 'clean' | ''). */
export function versusLookOf(doc) {
  const cs = (doc?.clips || []).filter(c => c.type === 'element' && LOOK_KINDS.has(c.element?.kind));
  const arc = cs.filter(c => c.element.look === 'arcade').length;
  return { n: cs.length, look: !cs.length ? '' : arc * 2 >= cs.length ? 'arcade' : 'clean' };
}

/**
 * (1.22) Every versus graphic in the project in one look, at once: Arcade or Clean. Old projects too (pieces built
 * before their settings were kept, and versus graphics added by hand). Nothing is built again: names, winners, times,
 * pictures and where you put things stay; the scoreboard's size and the entrances that suit each look go with it.
 */
export function restyleVersus(app, look) {
  let n = 0;
  app.commit(d => { n = restyleDoc(d, look); });
  toast(n ? `${n} versus graphic${n === 1 ? '' : 's'} now in the ${look === 'arcade' ? 'Arcade' : 'Clean'} look.` : 'This project has no versus graphics yet.', 5000);
}
/** (1.23) The look change itself, inside a commit (the Hype slider does it with its other changes, one undo). */
export function restyleDoc(d, look) {
  const arcade = look === 'arcade';
  let n = 0;
  {
    const cols = new Map(); // each versus video's two colours, from its scoreboard or intro (older pieces lack them)
    for (const c of d.clips) if (c.versus && c.element && (c.element.kind === 'vsScore' || c.element.kind === 'cmpVs') && c.element.colA) cols.set(c.versus, cols.get(c.versus) || { colA: c.element.colA, colB: c.element.colB || c.element.accent });
    const cfgs = new Map([...(d.versusList || []), ...(d.versus ? [d.versus] : [])].map(v => [v.id, v]));
    for (const c of d.clips) {
      const e = c.element; if (c.type !== 'element' || !LOOK_KINDS.has(e?.kind)) continue;
      n++;
      const next = { ...e, look: arcade ? 'arcade' : '' };
      if (c.versus && cols.has(c.versus)) for (const k of ['colA', 'colB']) if (!next[k]) next[k] = cols.get(c.versus)[k];
      const cfg = c.versus && cfgs.get(c.versus);
      if (e.kind === 'vsScore' && cfg && !next.total) next.total = (cfg.rounds || []).length;
      if (e.kind === 'cmpWinner' && cfg && next.perfect === undefined) { const s = tally(cfg.rounds || [], cfg.winner), w = s.winner; next.perfect = w !== 'tie' && s[w] === (cfg.rounds || []).length && cfg.rounds.length > 1; }
      c.element = next;
      if (!c.versus) continue;
      // the scoreboard's size for the look (unless you'd moved it), and the entrances the clean look uses
      const p = c.props || {};
      if (e.kind === 'vsScore') {
        if (arcade && Math.abs((p.scale ?? 1) - 0.72) < 1e-3 && Math.abs((p.y ?? 0.5) - 0.072) < 1e-3) c.props = { ...p, y: 0.075, scale: 0.86 };
        if (!arcade && Math.abs((p.scale ?? 1) - 0.86) < 1e-3 && Math.abs((p.y ?? 0.5) - 0.075) < 1e-3) c.props = { ...p, y: 0.072, scale: 0.72 };
      }
      const tr = (key, type, dur) => { const none = !c[key] || c[key].type === 'none';
        if (arcade && !none && c[key].type === type) c[key] = { type: 'none', dur: 0.3 }; else if (!arcade && none) c[key] = { type, dur }; };
      if (e.kind === 'cmpVs') tr('transOut', 'whip-left', 0.35);
      if (e.kind === 'cmpTable') tr('transIn', 'slide-up', 0.35);
      if (e.kind === 'cmpWinner') tr('transIn', 'pop', 0.3);
    }
    // later rebuilds keep it
    for (const v of [...(d.versusList || []), ...(d.versus ? [d.versus] : [])]) v.look = arcade ? 'arcade' : 'clean';
  }
  return n;
}

/** (1.22) The project's versus look as a row of keys (for the Project panel), or null when it has no versus graphics. */
export function lookRow(app) {
  const { n, look } = versusLookOf(app.doc);
  if (!n) return null;
  return el('div', { class: 'row vs-look-row' }, el('label', { text: 'Versus look', title: `All ${n} versus graphics in this project` }),
    el('div', { class: 'seg' }, ...[['arcade', 'Arcade'], ['clean', 'Clean']].map(([v, label]) =>
      el('button', { type: 'button', class: look === v ? 'on' : '', 'data-look': v, text: label, onclick: () => look !== v && restyleVersus(app, v) }))));
}

/**
 * (1.22) Round here: the stretch you're on becomes a round of the versus video, with its ROUND n splash at the start,
 * who won it at the end, the scoreboard over it, and the results and winner after the last round, all rebuilt. The
 * stretch: the clips you've selected, else the labelled section at the playhead (Installation, Launch time…), else
 * the clips under the playhead. Works with any recordings, one after another, added as you go.
 */
export async function addRound(app, opts = {}) {
  const doc = app.doc; if (!doc || document.querySelector('#vs-round-ok')) return; // (one at a time: a double click opens one)
  if (app._vsBuilding) { setTimeout(() => addRound(app, opts), 250); return; } // (a rebuild still landing: right after it)
  const t = opts.at ?? app.player?.time ?? 0, sel = opts.at != null ? [] : (app.selection?.clips || []).map(id => doc.clips.find(c => c.id === id)).filter(c => c && !c.versus);
  const vid = c => c.type === 'media' && !c.audioOnly && doc.media.find(m => m.id === c.media)?.kind === 'video';
  const editEnd = Math.max(0, ...doc.clips.filter(c => !c.versus && c.type === 'media').map(c => c.start + c.duration));
  // the versus video it joins: one with rounds of their own first (the newest), else the nearest, else a new one
  const all = builds(doc).filter(v => secOf(doc, v));
  const free = all.filter(v => v.free);
  let span = opts.span || null, name = opts.name || '', starts = false, atStartOf = null;
  if (!span && sel.length) span = [Math.min(...sel.map(c => c.start)), Math.max(...sel.map(c => c.start + c.duration))];
  // (1.22) nothing selected and a versus video of rounds already: a new round starts right here (at the cut)
  if (!span && (opts.at != null || free.length)) starts = true;
  if (!span && !starts) {
    // the section at the playhead; right on (or just before) where one starts: that one
    const secs = (doc.labels || []).filter(l => !/^Recording \d/.test(l.text || ''));
    const lab = secs.find(l => l.t0 >= t - 0.05 && l.t0 - t < 0.75) || secs.find(l => t >= l.t0 && t < l.t1);
    if (lab) { span = [lab.t0, lab.t1]; name = lab.text; }
    if (!span) { const under = doc.clips.filter(c => vid(c) && !c.versus && t >= c.start && t < c.start + c.duration); if (under.length) span = [Math.min(...under.map(c => c.start)), Math.max(...under.map(c => c.start + c.duration))]; }
  }
  if (!starts && (!span || span[1] - span[0] < 1)) { toast('Select the clips of the part that’s a round, or put the playhead where a round starts, then ⚔ VS ROUND.', 7000); return; }
  const where = starts ? [t, t] : span;
  const near = v => { const s = secOf(doc, v); return s ? Math.max(0, where[0] - s.t1, s.t0 - where[1]) : 1e9; };
  const base = (free.length ? free : all).slice().sort((x, y) => near(x) - near(y))[0];
  const cfg = base ? structuredClone(base) : null;
  if (cfg?.sections) cfg.rounds = roundsFromLabels(doc, cfg); // (the sections as they are)
  else if (cfg?.free) cfg.rounds = lineUpRounds(cfg.rounds, doc.clips); // (where their clips are now)
  const fresh = !cfg;
  const c = cfg || { id: uid('vs'), free: true, sections: true, shifted: false, tagline: '', swap: false, winner: 'auto', a: { name: 'Left', color: '#2a7cff' }, b: { name: 'Right', color: '#ff8a1f' }, rounds: [] };
  // a round starting here: it splits the round it's in, or follows the last one to the end of the edit
  if (starts) {
    const rs = c.rounds, last = rs[rs.length - 1], into = rs.find(r => t > r.t0 + 0.5 && t < r.t1 - 0.5);
    // (1.23) a new last round doesn't run to the end of the video: it stops at the next cut, section or marker
    // (3 s to 2 min on), else 30 s on; drag its end on the ruler for more
    const stop = (from, cap) => {
      const cuts = [];
      for (const x of doc.clips) if (!x.versus && x.type === 'media') cuts.push(x.start, x.start + x.duration);
      for (const l of doc.labels || []) if (!l.vs) cuts.push(l.t0, l.t1);
      for (const m of doc.markers || []) cuts.push(m.t);
      const next = cuts.filter(v => v >= from + 3 && v <= from + 120).sort((a, b) => a - b)[0];
      return Math.min(cap, next ?? from + 30);
    };
    const gapNext = rs.find(r => r.t0 > t + 0.5), atStart = rs.find(r => Math.abs(r.t0 - t) <= 0.5);
    atStartOf = atStart;
    span = into ? [t, into.t1] : atStart ? [t, atStart.t1] // (1.23: right where a round starts: in front of it, usually a recording put in there)
      : !last || t >= last.t1 - 0.5 ? (() => { const s0 = Math.max(t, last ? last.t1 : t); return [s0, Math.max(s0 + 1, stop(s0, Math.max(editEnd, s0 + 1)))]; })()
      : gapNext ? [t, gapNext.t0] : null;
    if (!span || span[1] - span[0] < 1) { toast('There’s no room for a round there. Move the playhead to where a round should start.', 6000); return; }
  }
  const inside = !starts && c.rounds.find(r => span[0] < r.t1 - 0.5 && span[1] > r.t0 + 0.5 && Math.abs(r.t0 - span[0]) < 1);
  const [L, R] = sidesOf(c);
  const st = { name: name || (inside ? inside.name : `Round ${c.rounds.length + 1}`), winner: inside?.winner ?? null };
  const pick = el('div', { class: 'seg vs-pick' });
  const paint = () => pick.replaceChildren(...[[L, c[L].name], [R, c[R].name], ['tie', 'Tie'], [null, 'Not yet']].map(([v, label]) =>
    el('button', { type: 'button', class: st.winner === v ? 'on' : '', 'data-v': String(v), text: label, onclick: () => { st.winner = v; paint(); } })));
  paint();
  const mmss = v => `${Math.floor(v / 60)}:${String(Math.floor(v % 60)).padStart(2, '0')}`;
  const names = fresh ? el('div', { class: 'vs-sides' },
    el('div', { class: 'row' }, el('label', { text: '① Left' }), el('input', { type: 'text', value: '', 'data-side': 'a', placeholder: 'e.g. Protoart Studio', oninput: e => { c.a.name = e.target.value || 'Left'; paint(); } })),
    el('span'),
    el('div', { class: 'row' }, el('label', { text: '② Right' }), el('input', { type: 'text', value: '', 'data-side': 'b', placeholder: 'e.g. DiffusionBee', oninput: e => { c.b.name = e.target.value || 'Right'; paint(); } }))) : null;
  const what = starts ? `A new round starts at ${mmss(span[0])} (its ROUND splash goes right there) and runs to ${mmss(span[1])}.`
    : inside ? `${mmss(span[0])} – ${mmss(span[1])}: that’s round “${inside.name}” already; this changes it.`
    : `${mmss(span[0])} – ${mmss(span[1])} becomes a round${base ? ' of your versus video' : ' of a new versus video'}: ROUND splash at the start, who won at the end, the energy bars over it, the results after the last round.`;
  // (1.23) what's in the new round: the clips already here, a recording (or video) put in here with the rest moved
  // over, or one recorded now and put in here
  const recs = starts ? insertables(doc) : [];
  const ins = { mode: atStartOf && recs.length ? 'insert' : 'here', key: recs[0]?.key || '' };
  const recSel = recs.length ? el('select', { class: 'vs-ins-rec', onchange: e => { ins.key = e.target.value; } }, ...recs.map(r => el('option', { value: r.key, text: `${r.name} · ${mmss(r.dur)}` }))) : null;
  const insSeg = el('div', { class: 'seg vs-ins' });
  const paintIns = () => {
    insSeg.replaceChildren(...[['here', 'The clips already here'], ...(recs.length ? [['insert', 'Put a recording in here']] : []), ['record', 'Record it now']].map(([v, label]) =>
      el('button', { type: 'button', class: ins.mode === v ? 'on' : '', 'data-v': v, text: label, onclick: () => { ins.mode = v; paintIns(); } })));
    if (recSel) recSel.closest('.row')?.toggleAttribute('hidden', ins.mode !== 'insert');
    const w = body?.querySelector('.vs-what'); if (w) w.textContent = ins.mode === 'here' ? what : `A new round goes in at ${mmss(t)}: ${ins.mode === 'insert' ? 'the recording you pick' : 'what you record now'}, with its ROUND splash at the start.`;
    const n = body?.querySelector('.vs-ins-note'); if (n) n.textContent = ins.mode === 'here' ? '' : ins.mode === 'insert' ? 'It goes in at the playhead, and everything after it moves over to make room (nothing is cut out). The round is that recording.' : 'Reel opens the recorder. When you stop, the recording goes in at the playhead and everything after it moves over. The round is that recording.';
  };
  const body = el('div', { class: 'vs-dialog' }, el('p', { class: 'note vs-what', text: what }), names,
    starts ? el('div', { class: 'row' }, el('label', { text: 'In it' }), insSeg) : null,
    recSel ? el('div', { class: 'row', hidden: true }, el('label', { text: 'Which' }), recSel) : null,
    starts ? el('p', { class: 'note vs-ins-note' }) : null,
    el('div', { class: 'row' }, el('label', { text: 'Round' }), el('input', { type: 'text', class: 'vs-round-name', value: st.name, maxlength: 40, oninput: e => { st.name = e.target.value; } })),
    el('div', { class: 'row' }, el('label', { text: 'Who won it' }), pick));
  if (starts) paintIns();
  const go = async x => {
      // what's typed, read as it is now (not only as each key landed)
      for (const inp of body.querySelectorAll('input[data-side]')) if (inp.value.trim()) c[inp.dataset.side].name = inp.value.trim();
      const rn = body.querySelector('.vs-round-name'); if (rn) st.name = rn.value.trim() || st.name;
      x();
      if (starts && ins.mode === 'record') { app._insertAt = { t, name: st.name, winner: st.winner }; (await import('./recorder.js')).openRecorder(app); return; }
      if (starts && ins.mode === 'insert' && ins.key) {
        let got = { gap: 0 };
        const { insertRecordingAt } = await import('./app.js');
        app.commit(d => { got = insertRecordingAt(d, ins.key, t); });
        if (!got.gap) { toast('That recording has nothing to put in.', 5000); return; }
        span = [t, t + got.gap];
        if (c.sections) c.rounds = roundsFromLabels(app.doc, c); // (the rounds after it moved over with it)
      }
      if (inside) Object.assign(inside, { name: st.name || inside.name, winner: st.winner });
      else {
        if (!c.free || !c.sections) { c.free = true; c.sections = true; c.shifted = c.shifted ?? true; } // (a round of its own: the rounds are ⚔ sections on the ruler from now on)
        // the new round takes its stretch out of any it overlaps
        c.rounds = c.rounds.filter(r => !(r.t0 >= span[0] - 0.01 && r.t1 <= span[1] + 0.01));
        for (const r of c.rounds) { if (r.t0 < span[0] && r.t1 > span[0]) r.t1 = span[0]; if (r.t0 < span[1] && r.t1 > span[1]) r.t0 = span[1]; }
        c.rounds.push({ name: st.name || `Round ${c.rounds.length + 1}`, t0: span[0], t1: span[1], winner: st.winner });
        c.rounds.sort((p, q) => p.t0 - q.t0);
      }
      try { await buildVersus(app, c, { quiet: true, fresh: true }); toast(`${inside ? 'Round updated' : `Round ${c.rounds.findIndex(r => Math.abs(r.t0 - span[0]) < 0.01) + 1} added`}. Next: put the playhead where the next round starts and press ⚔ VS ROUND.`, 6000); }
      catch (e) { toast(`Couldn’t add the round: ${e.message}`, 8000); }
  };
  if (opts.auto) { if (opts.winner !== undefined) st.winner = opts.winner; await go(() => {}); return; }
  modal(inside ? 'Change this round' : starts ? 'A new round starts here' : 'Round here', body, [
    { label: 'Cancel', onClick: x => x() },
    { label: inside ? 'Update the round' : 'Add the round', cls: 'hw amber', id: 'vs-round-ok', onClick: go },
  ]);
  setTimeout(() => body.querySelector('.vs-round-name')?.select(), 50);
}

/**
 * (1.22) A recording's versus video whose rounds drifted off its recording (times typed long past it, the recording
 * moved since): the rounds put back over the recording, in the same proportions, each edge onto the nearest cut.
 */
function backInTake(doc, v) {
  const rs = (v.rounds || []).map(r => ({ ...r })), take = secOf(doc, v);
  if (!take || !rs.length) return rs;
  const a = rs[0].t0, b = rs[rs.length - 1].t1;
  if (a >= take.t0 - 1 && b <= take.t1 + 1) return rs;
  const out = refitRounds(rs, [a, b], [take.t0, take.t1]);
  const cuts = doc.clips.filter(c => c.type === 'media' && !c.versus && !c.audioOnly && c.start > take.t0 + 0.5 && c.start < take.t1 - 0.5).map(c => c.start);
  const snapTo = t => { const n = cuts.reduce((m, x) => (Math.abs(x - t) < Math.abs(m - t) ? x : m), Infinity); return Math.abs(n - t) < 3 ? n : t; };
  for (let i = 1; i < out.length; i++) { const t = snapTo(out[i].t0); if (t > out[i - 1].t0 + 0.5) { out[i].t0 = t; out[i - 1].t1 = t; } }
  return out;
}

/** (1.22) Line up: every versus video's rounds where their clips are now (and where you dragged a ROUND splash), and all its pieces (splashes, energy bars, results) back in place. */
export async function lineUp(app) {
  const all = versusTags(app.doc);
  if (!all.length) { toast('No versus video here yet: press ⚔ VS ROUND to start one.', 5000); return; }
  // (1.22) two or more versus videos: that's what makes the bars disagree (each has its own); one fight from here on
  if (all.length > 1) { await joinVersus(app); return; }
  for (const v of all) { const c = structuredClone(v); if (c.sections) { try { await buildVersus(app, c, { quiet: true, fromLabels: true }); } catch (e) { toast(`Couldn’t line one up: ${e.message}`, 6000); } continue; } if (!c.free) { const fixed = backInTake(app.doc, c); if (fixed.some((r, i) => Math.abs(r.t0 - c.rounds[i].t0) > 0.01)) { c.rounds = fixed; c.span = undefined; } } try { await buildVersus(app, c, { quiet: true }); } catch (e) { toast(`Couldn’t line one up: ${e.message}`, 6000); } }
  toast('Lined up: every round, splash, energy bar and result is back in place.', 4000);
}

/** (1.22) The versus videos in a project: one per tag on the timeline (with its settings, kept or worked out again). */
export function versusTags(doc) {
  const tags = [...new Set((doc?.clips || []).filter(c => c.versus && c.type === 'element').map(c => c.versus))];
  return tags.map(tag => builds(doc).find(v => v.id === tag) || recoverVersus(doc, tag)).filter(Boolean);
}

/**
 * (1.22) Every versus video in the project joined into one: all their rounds (in time order), one intro at the start,
 * the energy bars running from the first round to the last, the results and the winner after it. The names, colours,
 * pictures and look come from the newest one. The others' pieces go.
 */
export async function joinVersus(app) {
  const doc = app.doc, all = versusTags(doc);
  if (all.length < 2) { toast('There’s only one versus video here already.', 4000); return; }
  const base = structuredClone(all.find(v => v.id === doc.versus?.id) || all[all.length - 1]);
  const rounds = all.flatMap(v => (v.free ? lineUpRounds(v.rounds || [], doc.clips) : backInTake(doc, v)).map(r => ({ ...r }))).sort((x, y) => x.t0 - y.t0);
  for (let i = 0; i + 1 < rounds.length; i++) if (rounds[i].t1 > rounds[i + 1].t0) rounds[i].t1 = rounds[i + 1].t0; // (no two at once)
  base.rounds = rounds.filter(r => r.t1 - r.t0 > 0.5);
  // the pictures: from every one's intro (or kept settings), each into the same side of the joined one, by name if
  // the names match, else by where it showed (left to left)
  const key = n => String(n || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  const [BL, BR] = sidesOf(base);
  for (const v of all) {
    const intro = doc.clips.find(c => c.versus === v.id && c.element?.kind === 'cmpVs')?.element, [VL, VR] = sidesOf(v);
    const pics = [[VL, intro?.img1 ? { img: intro.img1, fit: intro.img1Fit || '', zoom: intro.img1Zoom || 1 } : v[VL]?.pic], [VR, intro?.img2 ? { img: intro.img2, fit: intro.img2Fit || '', zoom: intro.img2Zoom || 1 } : v[VR]?.pic]];
    pics.forEach(([side, pic], i) => {
      if (!pic?.img) return;
      const named = ['a', 'b'].find(s => key(base[s].name) && key(base[s].name) === key(v[side]?.name));
      const to = named || (i === 0 ? BL : BR);
      if (!base[to].pic?.img) base[to] = { ...base[to], pic };
    });
  }
  base.free = true; base.shifted = true;
  const gone = new Set(all.map(v => v.id).filter(id => id !== base.id));
  app.commit(d => {
    d.clips = d.clips.filter(c => !gone.has(c.versus));
    d.versusList = (d.versusList || []).filter(v => !gone.has(v.id));
  });
  try { await buildVersus(app, base, { quiet: true, fresh: true }); toast(`Lined up as one versus video: ${base.rounds.length} rounds, one set of energy bars all the way through, everything back in place.`, 7000); }
  catch (e) { toast(`Couldn’t join them: ${e.message}`, 8000); }
}

/** (1.22) A round taken out: its splashes go, the rest stay where they are (a recording's rounds: the one before takes its time). */
export async function removeRound(app, cfg0, i) {
  const cfg = structuredClone(cfg0), [r] = cfg.rounds.splice(i, 1);
  if (!r) return;
  if (!cfg.rounds.length) { clearVersus(app, { ask: false, only: cfg.id }); return; }
  if (!cfg.free) { if (i > 0) cfg.rounds[i - 1].t1 = r.t1; else cfg.rounds[0].t0 = r.t0; }
  const keep = app.doc.clips.find(c => c.id === app.selection?.clips?.[0])?.name;
  try { await buildVersus(app, cfg, { quiet: true, fresh: true, keep }); toast(`Round “${r.name}” taken out. ⌘Z puts it back.`, 4000); }
  catch (e) { toast(`Couldn’t take it out: ${e.message}`, 6000); }
}

/**
 * (1.22) Clear: every versus graphic out of the project (the intros, splashes, energy bars, spotlights, results, winners,
 * their sounds and the character on the winner card), with its settings and its empty tracks; your recordings stay as
 * they are. Asks first; ⌘Z puts it all back. only: just that versus video.
 */
export function clearVersus(app, opts = {}) {
  const doc = app.doc, n = doc.clips.filter(c => c.versus && (!opts.only || c.versus === opts.only)).length;
  if (!n) { toast('There are no versus graphics here.', 3500); return; }
  const go = () => {
    app.commit(d => {
      d.clips = d.clips.filter(c => !(c.versus && (!opts.only || c.versus === opts.only)));
      d.labels = (d.labels || []).filter(l => !(l.vs && (!opts.only || l.vs === opts.only))); // (its ⚔ sections too)
      d.versusList = opts.only ? (d.versusList || []).filter(v => v.id !== opts.only) : [];
      if (!opts.only || d.versus?.id === opts.only) d.versus = d.versusList[d.versusList.length - 1] || null;
      if (!d.clips.some(c => c.versus)) d.tracks = d.tracks.filter(t => !t.versus || d.clips.some(c => c.track === t.id));
      app.selection = { clips: [], action: null };
    });
    toast(`${n} versus piece${n === 1 ? '' : 's'} taken out. ⌘Z puts them back.`, 5000);
  };
  if (opts.ask === false) { go(); return; }
  modal('Clear all the rounds?', el('p', { class: 'note', text: `Takes out every round (its ⚔ section on the ruler) and all ${n} versus pieces: the intro, the ROUND and winner splashes, the energy bars, the spotlight, the results and the winner, and their sounds. Your recordings stay just as they are. ⌘Z puts it all back.` }), [
    { label: 'Keep them', onClick: x => x() },
    { label: 'Clear all rounds', cls: 'hw amber', id: 'vs-clear-ok', onClick: x => { x(); go(); } },
  ]);
}

/**
 * (1.22) Versus pieces deleted by hand: a ROUND splash gone takes that round out, a ROUND WON splash gone leaves it
 * undecided; the energy bars, results and winner follow at once. Every piece of a versus video gone: its settings go too.
 */
export async function piecesDeleted(app, gone) {
  for (const tag of [...new Set(gone.map(g => g.tag))]) {
    if (!app.doc.clips.some(c => c.versus === tag && c.type === 'element')) { app.commit(d => { d.versusList = (d.versusList || []).filter(v => v.id !== tag); if (d.versus?.id === tag) d.versus = d.versusList[d.versusList.length - 1] || null; }); continue; }
    const cfg = structuredClone(builds(app.doc).find(v => v.id === tag) || recoverVersus(app.doc, tag) || {});
    if (!cfg.rounds) continue;
    const mine = gone.filter(g => g.tag === tag && g.i >= 0 && g.i < cfg.rounds.length);
    for (const g of mine.filter(x => x.kind === 'won')) cfg.rounds[g.i].winner = null;
    const out = [...new Set(mine.filter(x => x.kind === 'round').map(x => x.i))].sort((a, b) => b - a);
    for (const i of out) { const [r] = cfg.rounds.splice(i, 1); if (!cfg.free && cfg.rounds.length) { if (i > 0) cfg.rounds[i - 1].t1 = r.t1; else cfg.rounds[0].t0 = r.t0; } }
    if (!cfg.rounds.length) { clearVersus(app, { ask: false, only: tag }); continue; }
    try { await buildVersus(app, cfg, { quiet: true, fresh: true }); } catch (e) { toast(`Couldn’t update the versus video: ${e.message}`, 6000); continue; }
    toast(`${out.length ? `${out.length} round${out.length === 1 ? '' : 's'} taken out` : 'That round is undecided now'}: the energy bars, results and winner changed with it. ⌘Z twice puts it back.`, 6000);
  }
}

/**
 * (1.23) HIGHLIGHT SHORTS: a versus video as vertical shorts, one for each round decided (its last seconds, with its
 * ROUND WON splash) and one for the finish (the last round's end, the results and the winner). Nothing is cut: each is
 * exported from its own stretch, made vertical on the way out (as Find Shorts does).
 */
export function highlightShorts(app, cfg) {
  const list = highlightList(cfg);
  if (!list.length) { toast('Pick who won at least one round first: each round decided makes a short.', 5000); return; }
  app.exportShorts(list);
}

/** (1.23) What can be put in at the playhead as a round: each recording (its files together), each video you imported. */
function insertables(doc) {
  const out = [], seen = new Set();
  for (const m of doc.media || []) {
    if (m.kind !== 'video' && m.kind !== 'audio') continue;
    if (m.recording) {
      if (seen.has(m.recording)) continue;
      seen.add(m.recording);
      const all = doc.media.filter(x => x.recording === m.recording && x.role !== 'app');
      const main = all.find(x => x.role === 'screen') || all[0];
      const lab = (doc.labels || []).find(l => l.recording === m.recording);
      out.push({ key: m.recording, name: lab?.text || (main.name || 'Recording').replace(/^(Screen|Microphone) /, 'Recording '), dur: Math.max(...all.map(x => x.duration || 0)) });
    } else if (m.kind === 'video' && !m.sfx) out.push({ key: m.id, name: m.name || 'Video', dur: m.duration || 0 });
  }
  return out.reverse(); // (the newest first)
}

/** (1.23) The weigh-in: each side's nickname and stats (one a line: size, price, speed…), on or off. On: room is made before round 1 if there isn't any. */
function weighInDialog(app, cfg, clip) {
  const [L, R] = sidesOf(cfg);
  const field = (side, key, ph, multi) => el(multi ? 'textarea' : 'input', { class: 'wi-' + key + side, rows: multi ? 4 : undefined, type: multi ? undefined : 'text', value: cfg[side][key] || '', placeholder: ph });
  const col = side => el('div', { class: 'wi-col' }, el('b', { text: cfg[side].name }),
    el('div', { class: 'row' }, el('label', { text: 'Nickname' }), field(side, 'nick', side === 'a' ? 'The Local Heavyweight' : 'The Challenger')),
    el('div', { class: 'row' }, el('label', { text: 'Stats' }), field(side, 'stats', 'Size: 2 GB\nPrice: Free\nSpeed: 4 s a picture', true)));
  const body = el('div', { class: 'vs-dialog wi-dialog' }, el('p', { class: 'note', text: 'Before round 1, a fight-night card for each side, then a face-off with their pictures. If round 1 starts right away, the rest moves along to make room (about 6 seconds).' }), col(L), col(R));
  modal('The weigh-in', body, [
    { label: 'Cancel', onClick: x => x() },
    ...(cfg.weighIn ? [{ label: 'Take it out', onClick: async x => { x(); cfg.weighIn = false; await buildVersus(app, cfg, { quiet: true, keep: clip?.name }); toast('Weigh-in out.'); } }] : []),
    { label: cfg.weighIn ? 'Update' : 'Put it in', cls: 'hw amber', id: 'vs-weigh-ok', onClick: async x => {
      for (const s of ['a', 'b']) { cfg[s].nick = body.querySelector('.wi-nick' + s).value.trim().slice(0, 40); cfg[s].stats = body.querySelector('.wi-stats' + s).value.split('\n').map(v => v.trim()).filter(Boolean).slice(0, 4).join('\n').slice(0, 200); }
      x();
      const first = (cfg.sections ? roundsFromLabels(app.doc, cfg) : cfg.rounds)[0];
      if (!cfg.weighIn && first) {
        // room before round 1: what's before it on the timeline, else make some
        const before = app.doc.clips.some(c => !c.versus && c.type === 'media' && !c.audioOnly && c.start < first.t0 - 0.01 && c.start + c.duration > first.t0 - VS.weigh + 0.01);
        const room = before ? 0 : first.t0;
        if (room < VS.weigh) { const g = VS.weigh - room; app.commit(d => { openGap(d, first.t0, g); }); for (const r of cfg.rounds) { r.t0 += g; r.t1 += g; } }
      }
      cfg.weighIn = true;
      try { await buildVersus(app, cfg, { quiet: true, fresh: true, keep: clip?.name }); toast('Weigh-in in: before round 1.', 4000); } catch (e) { toast(`Couldn’t add the weigh-in: ${e.message}`, 8000); }
    } },
  ]);
}

/** (1.23) Each versus sound grouped with its graphic (for projects built before sounds were locked to them). Returns how many. */
export function groupVersusSounds(d) {
  let n = 0;
  const long = new Set(['vsScore', 'vsSpot', 'comicWord']);
  for (const snd of d.clips.filter(c => c.type === 'media' && c.versus && !c.group && String(c.style || '').startsWith('versus:'))) {
    const pieces = d.clips.filter(g => g.type === 'element' && g.versus === snd.versus && !long.has(g.element?.kind));
    let best = pieces.filter(g => g.start >= snd.start - 0.05 && g.start <= snd.start + 0.6).sort((a, b) => a.start - b.start)[0] || null;
    if (!best) for (const g of pieces) if (g.start <= snd.start + 0.05 && g.start + g.duration >= snd.start - 0.05 && (!best || g.start > best.start)) best = g;
    if (!best) continue;
    best.group ||= uid('g'); snd.group = best.group; n++;
  }
  return n;
}
