// (1.16) Jump: ◀ ▶ in the top bar (and ⌘← / ⌘→) put the playhead on the previous or next of the things you're working
// through, and scroll the timeline there: the parts kept for Auto Edit (the green PART boxes) when there are any,
// otherwise the clips you've selected, otherwise the markers, otherwise every cut. The label says which one you're on.
import { clipEnd } from './model.js';
import { toast } from './ui.js';

const EPS = 0.02;

/** What ◀ ▶ step through right now: { kind, list: [{ t0, t1, id? }] } in time order. */
export function jumpTargets(doc, selection = []) {
  const parts = (doc?.sections || []).filter(p => p.t1 > p.t0).slice().sort((a, b) => a.t0 - b.t0);
  if (parts.length) return { kind: 'PART', list: parts.map(p => ({ t0: p.t0, t1: p.t1, id: p.id })) };
  const sel = selection.map(id => doc.clips.find(c => c.id === id)).filter(Boolean);
  if (sel.length > 1) {
    // a clip and its own sound start together: one stop
    const seen = new Map();
    for (const c of sel.sort((a, b) => a.start - b.start)) { const k = c.start.toFixed(3); if (!seen.has(k)) seen.set(k, { t0: c.start, t1: clipEnd(c), id: c.id }); }
    return { kind: 'CLIP', list: [...seen.values()] };
  }
  const marks = (doc?.markers || []).slice().sort((a, b) => a.t - b.t);
  if (marks.length) return { kind: 'MARKER', list: marks.map(m => ({ t0: m.t, t1: m.t, id: m.id })) };
  const cuts = [...new Set((doc?.clips || []).flatMap(c => [c.start, clipEnd(c)]).map(t => +t.toFixed(3)))].sort((a, b) => a - b);
  return { kind: 'CUT', list: cuts.map(t => ({ t0: t, t1: t })) };
}

/** The stop dir (−1 / +1) from time t, or null at the end; and which one t is in (−1 when before the first). */
export function jumpFrom(list, t, dir) {
  if (!list.length) return null;
  if (dir > 0) return list.findIndex(p => p.t0 > t + EPS);
  for (let i = list.length - 1; i >= 0; i--) if (list[i].t0 < t - EPS) return i;
  return -1;
}
export function currentIndex(list, t) {
  let at = -1;
  for (let i = 0; i < list.length; i++) if (list[i].t0 <= t + EPS) at = i;
  return at;
}

export function initJump(app) {
  const prev = document.getElementById('btn-jump-prev'), next = document.getElementById('btn-jump-next'), label = document.getElementById('jump-label');
  if (!prev || !next) return;
  const go = dir => {
    if (!app.doc) return;
    const { list } = jumpTargets(app.doc, app.selection.clips);
    const i = jumpFrom(list, app.player.time, dir);
    if (i == null || i < 0) { toast(dir > 0 ? 'That was the last one.' : 'That was the first one.', 1500); return; }
    const p = list[i];
    app.seek(p.t0);
    // the timeline scrolled so it starts near the left, with a little before it showing
    const tl = app.timeline;
    if (tl?.scroll) tl.scroll.scrollLeft = Math.max(0, tl.x(p.t0) - 80);
    update();
  };
  const update = () => {
    if (!app.doc) return;
    const { kind, list } = jumpTargets(app.doc, app.selection.clips);
    const i = currentIndex(list, app.player.time);
    const word = kind === 'CUT' ? 'CUT' : kind;
    label.textContent = list.length ? `${word} ${i < 0 ? '–' : i + 1}/${list.length}` : 'NOTHING';
    const what = { PART: 'part kept for Auto Edit (green)', CLIP: 'selected clip', MARKER: 'marker', CUT: 'cut' }[kind];
    prev.title = `Previous ${what}: the playhead jumps there and the timeline scrolls to it (⌘←)`;
    next.title = `Next ${what} (⌘→)`;
    prev.disabled = jumpFrom(list, app.player.time, -1) < 0;
    next.disabled = !(jumpFrom(list, app.player.time, 1) >= 0);
  };
  prev.addEventListener('click', () => go(-1));
  next.addEventListener('click', () => go(1));
  app.jump = go;
  // kept up to date as the playhead moves and the selection changes (cheap: a few hundred stops at most)
  let last = '';
  const tick = () => {
    const sig = app.doc ? `${app.player.time.toFixed(2)}|${app.selection.clips.join()}|${(app.doc.sections || []).length}|${(app.doc.markers || []).length}|${app.doc.clips.length}` : '';
    if (sig !== last) { last = sig; update(); }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
