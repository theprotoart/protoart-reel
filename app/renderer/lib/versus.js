// (1.21) A versus video, worked out: the rounds, the scores, the results table, and which window the pointer was over.
// No drawing and no project changes here (versus.js does those), so all of it can be checked on its own.

import { pointerWindow } from '../cursor.js';

export const VS = { intro: 3, round: 1.6, table: 5, winner: 4.2, settle: 0.4, roundWin: 1.8, weigh: 6.5 };

/**
 * The rounds of a recording that runs from t0 to t1 (timeline seconds): split where you pressed MARK or clapped
 * (cuts), named from your list (names; missing ones are "Round n"). No cuts but several names: split evenly.
 */
export function roundSpans(t0, t1, cuts = [], names = []) {
  const inside = [...new Set(cuts.map(Number).filter(t => Number.isFinite(t) && t > t0 + 0.5 && t < t1 - 0.5))].sort((a, b) => a - b);
  let edges = [t0, ...inside, t1];
  if (!inside.length && names.length > 1) {
    const n = Math.min(names.length, Math.max(1, Math.floor((t1 - t0) / 2)));
    edges = Array.from({ length: n + 1 }, (_, i) => t0 + ((t1 - t0) * i) / n);
  }
  return edges.slice(0, -1).map((a, i) => ({ name: String(names[i] || '').trim() || `Round ${i + 1}`, t0: a, t1: edges[i + 1], winner: null }));
}

/** (1.24) Up to eight contestants: 'a' and 'b' (the first two), then 'c' to 'h'. */
export const KEYS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
export const PALETTE = ['#2a7cff', '#ff8a1f', '#34c759', '#bf5af2', '#ff375f', '#ffd60a', '#64d2ff', '#ac8e68'];
/** (1.24) Who is in a versus video, in order: always 'a' and 'b', then each one added after them. */
export const playersOf = cfg => KEYS.filter((k, i) => i < 2 || cfg?.[k]?.name);

/**
 * Points so far: a tie scores nothing. override: a contestant ('a', 'b', 'c'…) or 'tie' picks the overall winner
 * whatever the points. Returns { a, b, (c…), winner, byPoints }: the most points wins; level at the top is a tie.
 */
export function tally(rounds, override = 'auto') {
  const pts = { a: 0, b: 0 };
  for (const r of rounds) if (r.winner && r.winner !== 'tie' && KEYS.includes(r.winner)) pts[r.winner] = (pts[r.winner] || 0) + 1;
  const top = Math.max(...Object.values(pts)), lead = Object.keys(pts).filter(k => pts[k] === top);
  const byPoints = lead.length === 1 ? lead[0] : 'tie';
  return { ...pts, winner: override === 'tie' || KEYS.includes(override) ? override : byPoints, byPoints };
}

/** (1.24) The points through the video for any number: [{ t, pts: { a, b, c… } }], t in seconds from `from`. */
export function scoreStepsN(rounds, from, keys) {
  const pts = Object.fromEntries(keys.map(k => [k, 0])), steps = [{ t: 0, pts: { ...pts } }];
  for (const r of rounds) {
    if (!keys.includes(r.winner)) continue;
    pts[r.winner]++;
    steps.push({ t: Math.max(0, r.t1 - VS.settle - from), pts: { ...pts } });
  }
  return steps;
}

/** (1.21) Which side shows on the left and which on the right: [L, R] ('a' is the first window recorded). */
export const sidesOf = cfg => (cfg?.swap ? ['b', 'a'] : ['a', 'b']);

/**
 * (1.21) The rounds moved to follow the take when it got longer or shorter (trimmed, ums cut out…): each edge keeps
 * its place as a share of the take. Nothing changes when the take is where it was.
 */
export function refitRounds(rounds, from, to) {
  if (!from || !to || (Math.abs(from[0] - to[0]) < 1e-3 && Math.abs(from[1] - to[1]) < 1e-3)) return rounds;
  const k = (to[1] - to[0]) / Math.max(1e-6, from[1] - from[0]), at = t => to[0] + (t - from[0]) * k;
  const out = rounds.map(r => ({ ...r, t0: at(r.t0), t1: at(r.t1) }));
  if (out.length) { out[0].t0 = to[0]; out[out.length - 1].t1 = to[1]; }
  return out;
}

/** (1.21) A results table's rows back into each round's winner ('✓*' in the left column: L; in the right: R). */
export function winnersFromTable(text, swap = false) {
  const [L, R] = swap ? ['b', 'a'] : ['a', 'b'];
  return String(text || '').split('\n').filter(Boolean).map(row => {
    const [, x = '', y = ''] = row.split('|').map(v => v.trim());
    return x.includes('✓') ? L : y.includes('✓') ? R : x === '=' ? 'tie' : null;
  });
}

/** The scoreboard's steps, in seconds from its own start: 0–0, then a point as each round ends. */
export function scoreSteps(rounds, from) {
  const steps = [{ t: 0, a: 0, b: 0 }];
  let a = 0, b = 0;
  for (const r of rounds) {
    if (r.winner !== 'a' && r.winner !== 'b') continue;
    if (r.winner === 'a') a++; else b++;
    steps.push({ t: Math.max(0, r.t1 - VS.settle - from), a, b });
  }
  return steps;
}

/** The results table's rows ("Speed | ✓* | –"): the starred cell is the round's winner. */
export function tableRows(rounds, swap = false) {
  const [L, R] = swap ? ['b', 'a'] : ['a', 'b'];
  // (1.23) every round, numbered as its ROUND title is ("R2 Installation"); one not decided yet has both cells blank
  const cell = (r, side) => (r.winner === side ? '✓*' : r.winner === 'tie' ? '=' : r.winner === 'a' || r.winner === 'b' ? '–' : '');
  return rounds.map((r, i) => `R${i + 1} ${r.name.replace(/[|\n]/g, ' ')} | ${cell(r, L)} | ${cell(r, R)}`).join('\n');
}

/**
 * Which window the pointer was over, as the spotlight's sides: [[t, 'a' | 'b'], …], seconds from `from` (a timeline
 * time), for the timeline span [from, to]. data: the recording's pointer file (points [ms, x, y]; window.frames and
 * window2.frames [ms, x, y, w, h]: where each window was on screen). clip: the first window's clip (start, in, speed)
 * and offset: its media's cursorOffset, which put the pointer's milliseconds on the timeline. A side has to hold for
 * `hold` seconds before the spotlight moves, so passing across doesn't flicker.
 */
export function pointerSides(data, clip, offset, from, to, hold = 0.45) {
  const fa = data?.window?.frames || [], fb = data?.window2?.frames || [], pts = data?.points || [];
  if (!pts.length || !fa.length || !fb.length) return [];
  const inn = clip.in || 0, sp = clip.speed || 1;
  const tl = ms => clip.start + (ms / 1000 - offset - inn) / sp;
  const out = [];
  let shown = '', cand = '', candAt = 0, lastT = -1;
  for (const [ms, x, y] of pts) {
    const t = tl(ms);
    if (t < from - 1 || t - lastT < 0.08) continue; // (about ten looks a second is plenty)
    if (t > to) break;
    lastT = t;
    // the window it's over; where they overlap, the one in front (as the pointer itself is drawn: cursor.js)
    const w = pointerWindow(data, ms, x, y), side = w === 'window' ? 'a' : w === 'window2' ? 'b' : '';
    if (!side || side === shown) { cand = ''; continue; }
    if (side !== cand) { cand = side; candAt = t; }
    if (t - candAt >= hold || !shown) {
      const when = Math.max(0, (shown ? candAt : t) - from);
      if (out.length && Math.abs(out[out.length - 1][0] - when) < 1e-6) out[out.length - 1][1] = side; else out.push([when, side]);
      shown = side; cand = '';
    }
  }
  return out;
}

/** A clip's place on the picture as fractions of it ([x, y, w, h]), from its own size and its props. */
export function clipRect(W, H, srcW, srcH, p) {
  const fit = Math.min(W / Math.max(1, srcW), H / Math.max(1, srcH)), w = srcW * fit * p.scale, h = srcH * fit * p.scale;
  return [(p.x * W - w / 2) / W, (p.y * H - h / 2) / H, w / W, h / H].map(v => Number(v.toFixed(4)));
}

/** The two windows in their halves, a little lower than plain side by side so the scoreboard sits above them. */
export function versusLayout(W, H, srcW, srcH, side) {
  const fit = Math.min(W / Math.max(1, srcW), H / Math.max(1, srcH)), half = Math.min((W * 0.48) / srcW, (H * 0.8) / srcH);
  return { x: side ? 0.75 : 0.25, y: 0.555, scale: Number((half / fit).toFixed(4)) };
}

/** (1.22) The versus graphics, and which picture slot is whose: the name each slot goes with. */
const SIDE_NAMES = { cmpVs: { img1: 'cap1', img2: 'cap2' }, vsScore: { img1: 'text', img2: 'sub' }, cmpTable: { img1: 'a', img2: 'b' }, cmpWinner: { img1: 'sub' } };
const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');

/**
 * (1.22) A picture put in one versus graphic goes into every other one in the project that shows the same side: the
 * intros, scoreboards and winner screens of every versus video, matched by name (else, for a two-sided graphic, the
 * same side); and into each versus video's settings, so it's there after a rebuild too. src: the clip it was put in,
 * key its slot ('img1' | 'img2'). Its fit and size go with it. Changes doc; returns how many graphics took it.
 */
export function spreadPicture(doc, src, key) {
  // (1.24) a graphic's picture slots and whose each is: the 1v1 ones by their name fields; three or more by players
  const slotsOf = e => (Array.isArray(e?.players) && /^vs(IntroN|ScoreN)$/.test(e.kind)
    ? Object.fromEntries(e.players.map((p, i) => ['img' + (i + 1), p.name]))
    : SIDE_NAMES[e?.kind] ? Object.fromEntries(Object.entries(SIDE_NAMES[e.kind]).map(([k, f]) => [k, e[f]])) : null);
  const e = src?.element, names = slotsOf(e);
  if (!names || !(key in names)) return 0;
  const who = norm(names[key]), pic = { img: e[key] || '', fit: e[key + 'Fit'] || '', zoom: e[key + 'Zoom'] || 0 };
  const put = (c, k) => { c.element = { ...c.element, [k]: pic.img, [k + 'Fit']: pic.fit, [k + 'Zoom']: pic.zoom || 1 }; };
  let n = 0;
  for (const c of doc.clips) {
    if (c === src || c.type !== 'element') continue;
    const sn = slotsOf(c.element); if (!sn) continue;
    if (c.element.kind === 'cmpWinner' && /tie|draw/i.test(String(c.element.text || ''))) continue;
    let k = Object.keys(sn).find(x => who && norm(sn[x]) === who);
    if (!k && Object.keys(sn).length === 2 && !Array.isArray(c.element.players) && !c.element[key]) k = key; // no name matches: the same side, where it's still empty
    if (k) { put(c, k); n++; }
  }
  for (const v of [...(doc.versusList || []), ...(doc.versus ? [doc.versus] : [])]) {
    const side = KEYS.find(s => who && norm(v[s]?.name) === who);
    if (side) v[side] = { ...v[side], pic };
  }
  return n;
}

// ---------------------------------------------------------------- (1.22) rounds that stay with their clips
/** The picture clips a round can hold on to (not the versus pieces themselves, not a character pose). */
const anchorable = c => c && c.type === 'media' && !c.audioOnly && !c.versus;
/**
 * Where time t sits on the clips: the clip that starts there (within a quarter second), else the one playing at t,
 * as { id, off } (t = that clip's start + off). null where nothing plays.
 */
export function anchorAt(clips, t) {
  const cs = clips.filter(anchorable);
  const at = cs.filter(c => Math.abs(c.start - t) < 0.25).sort((x, y) => Math.abs(x.start - t) - Math.abs(y.start - t))[0]
    || cs.filter(c => Math.abs(c.start + c.duration - t) < 0.25)[0]
    || cs.filter(c => t > c.start && t < c.start + c.duration).sort((x, y) => y.start - x.start)[0];
  return at ? { id: at.id, off: Math.round((t - at.start) * 1000) / 1000 } : null;
}
/** The time an anchor points at now (its clip moved, rippled, trimmed at the end: it follows), or null when the clip's gone. */
export function anchorTime(clips, a) {
  const c = a && clips.find(x => x.id === a.id);
  return c ? c.start + Math.min(Math.max(0, a.off), c.duration) : null;
}
/**
 * Lines the rounds up again: each round's start and end where their clips are now; a ROUND title (or a round's
 * winner splash) you dragged moves that round's start (or end) to where you put it. Then in time order, no two at
 * once. titles: [{ i, start, end, kind: 'round' | 'won' }] of the pieces as they are, with their built times.
 */
export function lineUpRounds(rounds, clips, titles = []) {
  const rs = rounds.map(r => ({ ...r }));
  rs.forEach((r, i) => {
    const s = anchorTime(clips, r.a0), e = anchorTime(clips, r.a1);
    if (s != null) { const len = r.t1 - r.t0; r.t0 = s; if (e == null) r.t1 = s + len; }
    if (e != null) r.t1 = e;
    for (const p of titles.filter(x => x.i === i)) {
      if (p.kind === 'round' && Math.abs(p.start - p.was) > 0.05) r.t0 = p.start; // (you moved its ROUND splash)
      if (p.kind === 'won' && Math.abs(p.end - p.wasEnd) > 0.05) r.t1 = p.end;
    }
    if (r.t1 < r.t0 + 0.5) r.t1 = r.t0 + 0.5;
  });
  rs.sort((x, y) => x.t0 - y.t0);
  for (let i = 0; i + 1 < rs.length; i++) if (rs[i].t1 > rs[i + 1].t0) rs[i].t1 = Math.max(rs[i].t0 + 0.5, rs[i + 1].t0);
  // each round holds on to where it is now
  for (const r of rs) { r.a0 = anchorAt(clips, r.t0); r.a1 = anchorAt(clips, r.t1); }
  return rs;
}

/** (1.23) Highlight shorts of a versus video: each round decided (its last seconds, with its ROUND WON splash), and the finish. */
export function highlightList(cfg) {
  const out = [], rs = cfg.rounds || [];
  rs.forEach((r, i) => {
    if (r.winner !== 'a' && r.winner !== 'b' && r.winner !== 'tie') return;
    out.push({ from: Math.max(r.t0, r.t1 - 14), to: r.t1 + 0.2, title: `${cfg.a?.name || 'A'} vs ${cfg.b?.name || 'B'} · ${r.name}` });
  });
  const last = rs[rs.length - 1];
  if (out.length && last) out.push({ from: Math.max(last.t0, last.t1 - 6), to: last.t1 + VS.table + VS.winner, title: `${cfg.a?.name || 'A'} vs ${cfg.b?.name || 'B'} · the winner` });
  return out;
}

/**
 * (1.23) The spotlight as you set it: the pointer's sides ([[t from `from`, 'a' | 'b' | '']]) with the two windows
 * swapped everywhere (swap), then your own choices on top, in the order you made them: [{ t0, t1, side }] on the
 * timeline ('a', 'b', or '' for neither lit). Returns the same kind of list.
 */
export function spotSides(sides, { swap = false, fixes = [], from = 0, to = Infinity } = {}) {
  const flip = s => (s === 'a' ? 'b' : s === 'b' ? 'a' : s);
  let pts = (sides || []).map(([t, s]) => [t, swap ? flip(s) : s]);
  const at = t => { let v = ''; for (const [pt, s] of pts) if (pt <= t + 1e-9) v = s; return v; };
  for (const f of fixes || []) {
    const a = Math.max(0, f.t0 - from), b = Math.min(to - from, f.t1 - from);
    if (!(b > a)) continue;
    const after = at(b);
    pts = [...pts.filter(([t]) => t < a - 1e-9 || t > b + 1e-9), [a, f.side || ''], [b, after]].sort((x, y) => x[0] - y[0]);
  }
  const out = [], end = to - from;
  for (const [t, s] of pts) { if (t >= end - 1e-6 && out.length) continue; if (out.length && out[out.length - 1][1] === s) continue; if (out.length && Math.abs(out[out.length - 1][0] - t) < 1e-6) { out[out.length - 1][1] = s; continue; } out.push([t, s]); }
  return out;
}
