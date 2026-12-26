// (1.23) The versus spotlight, set by hand: ◐ SPOTLIGHT on the tool bar (a menu) and the three keys in Next steps and
// the Versus box (LEFT, NEITHER, RIGHT). Kept apart from versus.js so the panels can show it without loading all of it.
import { el, toast, popMenu } from './ui.js';
import { playersOf, PALETTE } from './lib/versus.js';

/**
 * (1.23) SPOTLIGHT in Next steps (and the Versus box): three keys, like HYPE. LEFT, NEITHER or RIGHT lights that window
 * from where the light last moved to where it next moves (the stretch the playhead is in); the one lit now is on.
 * ⇄ swaps it everywhere. It follows the playhead.
 */
export function spotRow(app) {
  if (!(app.doc?.versusList || []).some(b => b.sections) && !app.doc?.clips?.some(c => c.element?.kind === 'vsSpot')) return null;
  const sub = el('small'), keys = el('div', { class: 'spot-keys' });
  const swap = el('button', { type: 'button', class: 'spot-swap', text: '⇄ The other window, all the way through', title: 'Swap which window is lit, everywhere', onclick: () => spotState(app)?.swapAll() });
  const row = el('div', { class: 'hype-row spot-row', title: 'Which window the spotlight is on, here' },
    el('div', { class: 'hype-head' }, el('span', { class: 'engr', text: 'SPOTLIGHT' }), sub), keys, swap);
  let last = '';
  row._paint = () => {
    const S = spotState(app), seg = S?.seg;
    const key = seg ? `${seg.t0}|${seg.t1}|${seg.now}|${S.leftIs}|${S.v ? playersOf(S.v).join('') : ''}` : 'none';
    if (key === last) return; last = key;
    const PL = S?.v ? playersOf(S.v) : [], many = PL.length > 2;
    const nm = k => S?.v?.[k]?.name || k;
    sub.textContent = seg ? `Here, ${S.fmt(seg.t0)}–${S.fmt(seg.t1)}: ${seg.now ? (many ? `${nm(seg.now)} is lit` : seg.now === S.leftIs ? 'the left window is lit' : 'the right window is lit') : many ? 'none is lit' : 'neither is lit'}` : 'Put the playhead on the windows to change it there';
    // (1.24) three or more: a key for each one, by name
    const list = many ? [...PL.map(k => [k, nm(k), k]), ['off', 'None', '']] : [['left', 'Left', S?.leftIs], ['off', 'Neither', ''], ['right', 'Right', S?.rightIs]];
    keys.style.gridTemplateColumns = `repeat(${Math.min(4, list.length)}, 1fr)`;
    keys.replaceChildren(...list.map(([id, label, side]) => el('button', {
      type: 'button', class: 'spot-key' + (seg && seg.now === side ? ' on' : ''), 'data-spot': id, text: label, disabled: !seg,
      title: seg ? `${side ? (many ? `${label}’s window lit` : `The ${label.toLowerCase()} window lit`) : 'No window lit'} from ${S.fmt(seg.t0)} to ${S.fmt(seg.t1)}` : '',
      onclick: () => { const s2 = spotState(app); if (s2?.seg && s2.seg.now !== side) s2.light(side, side ? (many ? `${label}’s window lit` : `The ${label.toLowerCase()} window lit`) : 'No window lit'); } })));
  };
  row._paint();
  if (!app._spotHook && app.player?.onTime) { app._spotHook = true; app.player.onTime(() => document.querySelectorAll('.spot-row').forEach(r => r._paint?.())); }
  return row;
}

/** (1.23) Where the spotlight is at the playhead, and how to change it: shared by the menu and the three keys. */
function spotState(app) {
  const d = app.doc; if (!d) return null;
  const t = app.player?.time ?? 0;
  const spot = d.clips.find(c => c.versus && c.element?.kind === 'vsSpot' && c.start <= t && t < c.start + c.duration)
    || d.clips.find(c => c.versus && c.element?.kind === 'vsSpot');
  const v = (d.versusList || []).find(b => b.id === spot?.versus) || (d.versusList || []).find(b => b.sections) || null;
  if (!v) return null;
  const e = spot?.element || {};
  const leftIs = Array.isArray(e.ra) && Array.isArray(e.rb) ? (e.ra[0] <= e.rb[0] ? 'a' : 'b') : 'a';
  const rightIs = leftIs === 'a' ? 'b' : 'a';
  // the stretch the playhead is in
  let seg = null;
  if (spot && spot.start <= t && t < spot.start + spot.duration) {
    const sides = Array.isArray(e.sides) ? e.sides : [], lt = t - spot.start;
    let i = -1; for (let k = 0; k < sides.length; k++) if (sides[k][0] <= lt + 1e-6) i = k;
    const a = i >= 0 ? sides[i][0] : 0, b = i + 1 < sides.length ? sides[i + 1][0] : spot.duration;
    seg = { t0: spot.start + a, t1: spot.start + b, now: i >= 0 ? sides[i][1] : '' };
  }
  const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const redo = (change, msg) => { const cfg = structuredClone(v); change(cfg); return import('./versus.js').then(V => V.buildVersus(app, cfg, { quiet: true, fromLabels: !!cfg.sections })).then(() => { toast(msg, 3500); document.querySelectorAll('.spot-row').forEach(r => r._paint?.()); }).catch(err => toast(`Couldn’t change the spotlight: ${err.message}`, 5000)); };
  // (1.24) lighting a window changes the spotlight right there, in one step (no rebuild of the whole versus video,
  // which in some projects couldn't make the spotlight again and lost it); the change is kept with the versus video
  // too, so a later RESYNC lights it the same way. A copy you made (⌥-drag) changes only itself.
  const paint = () => document.querySelectorAll('.spot-row').forEach(r => r._paint?.());
  const light = (side, label) => {
    if (!seg || !spot) return;
    app.commit(dd => {
      const k = dd.clips.find(x => x.id === spot.id); if (!k) return;
      const sides = k.element.sides || [], a = seg.t0 - spot.start, b = seg.t1 - spot.start;
      let after = ''; for (const [st, sd] of sides) if (st <= b + 1e-6) after = sd;
      k.element.sides = [...sides.filter(([st]) => st < a - 1e-6), [a, side], ...(b < spot.duration - 1e-6 ? [[b, after]] : []), ...sides.filter(([st]) => st > b + 1e-6)]
        .filter((p, i, arr) => !i || p[1] !== arr[i - 1][1]);
      const vv = (dd.versusList || []).find(x => x.id === v.id);
      if (vv && !spot.kept) { vv.spotOff = false; (vv.spotFixes ||= []).push({ t0: seg.t0, t1: seg.t1, side }); }
    });
    toast(`${label} from ${fmt(seg.t0)} to ${fmt(seg.t1)}.`, 3500); paint();
  };
  // swapped everywhere: every piece of this versus video's spotlight, at once
  const swapAll = () => {
    const flip = x => (x === 'a' ? 'b' : x === 'b' ? 'a' : x);
    app.commit(dd => {
      for (const k of dd.clips) if (k.versus === v.id && k.element?.kind === 'vsSpot') k.element.sides = (k.element.sides || []).map(([st, sd]) => [st, flip(sd)]);
      const vv = (dd.versusList || []).find(x => x.id === v.id); if (vv) { vv.spotSwap = !vv.spotSwap; for (const f of vv.spotFixes || []) f.side = flip(f.side); }
    });
    toast(v.spotSwap ? 'Spotlight back the way the pointer went.' : 'Spotlight swapped: the other window is lit everywhere.', 3500); paint();
  };
  return { d, t, spot, v, leftIs, rightIs, seg, fmt, redo, light, swapAll };
}

export function spotlightMenu(app, x, y) {
  const S = spotState(app);
  if (!S) { toast('No versus video here yet: ⚔ VS ROUND starts one.', 4000); return; }
  const { t, spot, v, leftIs, rightIs, seg, fmt, redo, light, swapAll } = S;
  const here = (side, label) => seg ? [`${seg.now === side ? '✓ ' : ''}${label} here (${fmt(seg.t0)}–${fmt(seg.t1)})`, () => light(side, label)] : null;
  popMenu(x, y, [
    here(leftIs, 'Light the LEFT window'),
    here(rightIs, 'Light the RIGHT window'),
    here('', 'Light neither'),
    seg ? null : ['(Put the playhead in the video to change the light there)', () => {}],
    null,
    [`${v.spotSwap ? '✓ ' : ''}⇄ Swap the lit window everywhere`, swapAll],
    v.spotFixes?.length ? [`Undo my spotlight changes (${v.spotFixes.length})`, () => redo(c => { delete c.spotFixes; }, 'Spotlight back to following the pointer.')] : null,
    [v.spotOff ? 'Turn the spotlight on' : 'Turn the spotlight off', () => redo(c => { c.spotOff = !c.spotOff; }, v.spotOff ? 'Spotlight on.' : 'Spotlight off.')],
    spot ? ['Show the spotlight’s settings', () => { app.select([spot.id], null); app.player?.seek?.(Math.max(spot.start, Math.min(t, spot.start + spot.duration - 0.05))); }] : null,
  ]);
}

/**
 * (1.24) A round's spotlight in one press, like picking its winner: side 'a' or 'b' lights that one's window all
 * through the round, '' lights neither. Every piece of the spotlight in the round changes, and where the round has
 * no spotlight yet (a gap, or none at all) one is put in, round the windows on screen. Kept with the versus video, so
 * a RESYNC lights it the same way. ⌘Z undoes it.
 */
export function lightRound(app, vid, t0, t1, side, label) {
  const d0 = app.doc; if (!d0 || !(t1 > t0)) return;
  const spotTrack = d0.tracks.find(k => k.versus === 'spot') || d0.tracks.find(k => d0.clips.some(c => c.track === k.id && c.element?.kind === 'vsSpot'));
  app.commit(d => {
    const spots = d.clips.filter(c => c.versus === vid && c.element?.kind === 'vsSpot');
    const over = spots.filter(c => c.start < t1 - 1e-6 && c.start + c.duration > t0 + 1e-6).sort((x, y) => x.start - y.start);
    for (const k of over) {
      const sides = k.element.sides || [], a = Math.max(0, t0 - k.start), b = Math.min(k.duration, t1 - k.start);
      let after = ''; for (const [st, sd] of sides) if (st <= b + 1e-6) after = sd;
      k.element.sides = [...sides.filter(([st]) => st < a - 1e-6), [a, side], ...(b < k.duration - 1e-6 ? [[b, after]] : []), ...sides.filter(([st]) => st > b + 1e-6)]
        .filter((p, i, arr) => !i || p[1] !== arr[i - 1][1]);
    }
    // the round's gaps: a spotlight there too, like its neighbours (or round the two halves, if it has none)
    const like = over[0] || spots.slice().sort((x, y) => Math.abs(x.start - t0) - Math.abs(y.start - t0))[0];
    const tr = like?.track || spotTrack?.id;
    if (tr) {
      let at = t0;
      const gaps = [];
      for (const k of spots.filter(c => c.track === tr).sort((x, y) => x.start - y.start)) {
        if (k.start + k.duration <= at + 1e-6) continue; if (k.start >= t1) break;
        if (k.start > at + 0.3) gaps.push([at, Math.min(k.start, t1)]);
        at = Math.max(at, k.start + k.duration);
      }
      if (t1 > at + 0.3) gaps.push([at, t1]);
      for (const [g0, g1] of gaps) {
        const base = like ? structuredClone(like) : { type: 'element', props: { x: 0.5, y: 0.5, scale: 1, rotation: 0, opacity: 1, crop: [0, 0, 0, 0] }, actions: [], name: 'Versus · spotlight',
          element: { kind: 'vsSpot', ra: [0.03, 0.18, 0.46, 0.62], rb: [0.51, 0.18, 0.46, 0.62], colA: (d.versusList || []).find(x => x.id === vid)?.a?.color, colB: (d.versusList || []).find(x => x.id === vid)?.b?.color } };
        Object.assign(base, { id: 'c' + Math.random().toString(36).slice(2, 11), track: tr, start: g0, duration: g1 - g0, versus: vid, kept: true });
        base.actions = (base.actions || []).map(a => ({ ...a, id: 'a' + Math.random().toString(36).slice(2, 11) }));
        delete base.group; base.element = { ...base.element, sides: [[0, side]] };
        d.clips.push(base);
      }
    }
    // (1.24) three or more: every piece in the round frames each one's window (the ones it didn't have yet, in a grid
    // the frames then find on screen)
    const cfgv = (d.versusList || []).find(x => x.id === vid), PL = cfgv ? playersOf(cfgv) : [];
    if (PL.length > 2) {
      const n = PL.length, cols = n <= 3 ? n : n <= 4 ? 2 : Math.ceil(n / 2), rows = Math.ceil(n / cols);
      const cell = i => { const r = Math.floor(i / cols), c = i % cols; return [0.02 + c * (0.96 / cols), 0.17 + r * (0.8 / rows), 0.96 / cols - 0.02, 0.8 / rows - 0.03].map(v => Number(v.toFixed(4))); };
      for (const k of d.clips) if (k.versus === vid && k.element?.kind === 'vsSpot' && k.start < t1 && k.start + k.duration > t0) {
        const el0 = k.element, rects = { ...(el0.rects || { ...(Array.isArray(el0.ra) ? { a: el0.ra } : {}), ...(Array.isArray(el0.rb) ? { b: el0.rb } : {}) }) };
        PL.forEach((p, i) => { if (!rects[p]) rects[p] = cell(i); });
        k.element = { ...el0, rects, cols: Object.fromEntries(PL.map((p, i) => [p, cfgv[p].color || PALETTE[i]])) };
      }
    }
    const vv = (d.versusList || []).find(x => x.id === vid);
    if (vv) { vv.spotOff = false; vv.spotFixes = [...(vv.spotFixes || []).filter(f => !(f.t0 >= t0 - 1e-6 && f.t1 <= t1 + 1e-6)), { t0, t1, side }]; }
  });
  toast(side ? `Spotlight on ${label} for the whole round.` : 'No spotlight in this round.', 3000);
  document.querySelectorAll('.spot-row').forEach(r => r._paint?.());
}

/** (1.24) Which window the spotlight lights all through a round: 'a', 'b', '' (neither), or null (it changes). */
export function roundSpotSide(doc, vid, t0, t1) {
  const spots = (doc?.clips || []).filter(c => c.versus === vid && c.element?.kind === 'vsSpot' && c.start < t1 && c.start + c.duration > t0);
  if (!spots.length) return null;
  let seen;
  for (let i = 0; i < 24; i++) {
    const t = t0 + (t1 - t0) * (i + 0.5) / 24, k = spots.find(c => c.start <= t && t < c.start + c.duration);
    let s = ''; if (k) for (const [st, sd] of k.element.sides || []) if (st <= t - k.start + 1e-6) s = sd;
    if (seen === undefined) seen = s; else if (seen !== s) return null;
  }
  return seen ?? null;
}
