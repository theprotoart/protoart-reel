// Project model for ProtoArt Reel: clips on tracks, timing math, editing operations and undo.
// Pure functions over a plain JSON document, shared by the editor and the export worker.

import { pref } from './prefs.js';
import { mapAt, cutRetime, meanSpeed, scaleRetime, validRetime } from './lib/retime.js';
import { duckWeight } from './lib/automix.js';
export const EPS = 1e-6;
export const uid = (p = 'c') => p + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export const DEFAULT_PROPS = Object.freeze({ x: 0.5, y: 0.5, scale: 1, rotation: 0, opacity: 1, crop: [0, 0, 0, 0], radius: 0, shadow: 0, border: 0, borderColor: '#ffffff' });
export const ANIMATABLE = ['x', 'y', 'scale', 'rotation', 'opacity', 'crop', 'radius', 'shadow'];

export const TEXT_DEFAULTS = Object.freeze({
  content: 'Your title', font: 'Avenir Next', weight: 800, size: 96, color: '#ffffff', align: 'center',
  bg: '#000000', bgOpacity: 0, padding: 24, stroke: 0, strokeColor: '#000000', shadow: 12, lineHeight: 1.15,
  anim: 'fade', animDur: 0.4, italic: false, width: 0.8,
});

export const CALLOUT_DEFAULTS = Object.freeze({ shape: 'rect', x: 0.5, y: 0.5, w: 0.3, h: 0.2, dim: 0.6, blur: 0, zoom: 1, feather: 0.02, radius: 0.02, outline: 0, outlineColor: '#ffb02a' });
// shape: line, arrow, rect, roundrect, ellipse, star, polygon, speech, thought (Preview's Markup shapes). color: the
// outline; fillColor: the inside ('' none; the older fill: true fills it with the outline colour, see through);
// dash: solid, dash or dot; sides: a polygon's; points: a star's
export const SHAPE_DEFAULTS = Object.freeze({ shape: 'arrow', x1: 0.35, y1: 0.35, x2: 0.6, y2: 0.55, color: '#ff3b30', width: 12, fill: false, fillColor: '', fillOpacity: null, dash: 'solid', sides: 5, points: 5 });
export const CURSOR_DEFAULTS = Object.freeze({ show: true, scale: 1.5, highlight: false, highlightColor: '#ffd60a', highlightSize: 60, clickRings: true, smooth: 0.2, hideIdle: false });

export const EASES = {
  linear: t => t,
  ease: t => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2),
  in: t => t * t,
  out: t => 1 - (1 - t) * (1 - t),
};

// ------------------------------------------------------------------ queries

export function mediaById(doc, id) { return doc.media.find(m => m.id === id) || null; }
export function trackIndex(doc, trackId) { return doc.tracks.findIndex(t => t.id === trackId); }
export const clipEnd = c => c.start + c.duration;
/**
 * Crossfades on one track: where two clips meet, each can play on past the cut for half the crossfade
 * (from its own source, its "handle"), so the incoming picture and sound blend over the outgoing ones without
 * a second layer. xfadeIn / xfadeOut are the crossfade's full length, centred on the cut.
 */
export const spanStart = c => c.start - (c.xfadeIn || 0) / 2;
export const spanEnd = c => c.start + c.duration + (c.xfadeOut || 0) / 2;
export function duration(doc) { let d = 0; for (const c of doc.clips) d = Math.max(d, clipEnd(c)); return d; }
export function clipsOnTrack(doc, trackId) { return doc.clips.filter(c => c.track === trackId).sort((a, b) => a.start - b.start); }

/** Clips showing at time t, bottom track first (draw order). */
export function activeClips(doc, t) {
  const out = [];
  for (let i = doc.tracks.length - 1; i >= 0; i--) {
    const tr = doc.tracks[i];
    if (tr.hidden) continue;
    // detached audio clips are heard, not drawn
    const here = [];
    for (const c of doc.clips) if (c.track === tr.id && !c.audioOnly && !c.disabled && t >= spanStart(c) - EPS && t < spanEnd(c) - EPS) here.push(c);
    // in a crossfade the incoming clip is drawn over the outgoing one
    if (here.length > 1) here.sort((a, b) => a.start - b.start);
    out.push(...here);
  }
  return out;
}

/** Source time (seconds into the media) shown at timeline time t. */
export const sourceTime = (c, t) => (c.in || 0) + (c.retime ? mapAt(c.retime, t - c.start) : (t - c.start) * (c.speed || 1));
/** Source seconds covered by the first d seconds of the clip (d may be negative: before its start). */
export const sourceSpan = (c, d) => (c.retime ? mapAt(c.retime, d) : d * (c.speed || 1));
/** The clip now starts d seconds later (trim, roll, split): its In moves on, and its time map is cut to match. */
export function advanceStart(c, d) {
  if (c.type === 'media' || c.type === 'nest') c.in = (c.in || 0) + sourceSpan(c, d);
  if (c.retime) { c.retime = cutRetime(c.retime, d, c.duration).pts; c.speed = meanSpeed(c.retime); }
}
/** The clip now lasts dur seconds from its start (trim the end): its time map is cut or extended to match. */
export function setEnd(c, dur) {
  if (c.retime) { c.retime = cutRetime(c.retime, 0, dur).pts; c.speed = meanSpeed(c.retime); }
  c.duration = dur;
}

function lerp(a, b, k) {
  if (Array.isArray(a)) return a.map((v, i) => v + ((b?.[i] ?? v) - v) * k);
  return a + (b - a) * k;
}

/** Visual properties of a clip at local time (seconds from its start), with actions applied. */
export function propsAt(c, local) {
  let p = { ...DEFAULT_PROPS, ...(c.props || {}) };
  if (c.actions && c.actions.length) {
    for (const a of [...c.actions].sort((x, y) => x.t - y.t)) {
      if (local < a.t) break;
      const target = { ...p, ...a.props };
      const k = a.dur > 0 ? clamp((local - a.t) / a.dur, 0, 1) : 1;
      const e = (EASES[a.ease] || EASES.ease)(k);
      const next = { ...p };
      for (const key of ANIMATABLE) if (a.props && key in a.props) next[key] = lerp(p[key], target[key], e);
      p = next;
    }
  }
  // transitions in/out shape opacity / position / scale
  const d = c.duration;
  const tin = c.transIn && c.transIn.type !== 'none' ? c.transIn : null;
  const tout = c.transOut && c.transOut.type !== 'none' ? c.transOut : null;
  p.dip = null; p.mask = null; p.glitch = 0; p.leak = 0; p.burn = 0; p.textMask = null; p.blocks = 0; p.holes = 0; p.vertigo = null; p.streak = null;
  const xi = c.xfadeIn || 0, xo = c.xfadeOut || 0;
  // transitions that play while both shots are on screen (match cuts, fast wipe, slide + shake) ride on the crossfade
  const ovIn = !!(tin && OVERLAP_CUTS.has(tin.type) && tin.type !== 'text-reveal' && xi > 0);
  const ovOut = !!(tout && OVERLAP_CUTS.has(tout.type) && tout.type !== 'text-reveal' && xo > 0);
  if (tin && !ovIn && local < tin.dur) applyTransition(p, tin, EASES.ease(clamp(local / tin.dur, 0, 1)), 'in');
  if (tout && !ovOut && local > d - tout.dur) applyTransition(p, tout, EASES.ease(clamp((d - local) / tout.dur, 0, 1)), 'out');
  if (ovOut && local > d - xo / 2) overlapCut(p, tout.type, clamp((local - (d - xo / 2)) / xo, 0, 1), 'out');
  if (ovIn && tin.type === 'slide-shake' && local >= xi / 2) shakeAfter(p, local - xi / 2);
  // crossfade in: the incoming picture fades up over the outgoing one (which stays solid underneath)
  if (ovIn) { if (local < xi / 2) overlapCut(p, tin.type, clamp((local + xi / 2) / xi, 0, 1), 'in'); } else if (tin?.type === 'text-reveal') {
    // the picture shows through the words, from the start of the crossfade to its end (no fade)
    const k = xi > 0 ? (local + xi / 2) / xi : local / Math.max(0.1, tin.dur * 2);
    if (k < 1) p.textMask = { k: clamp(k, 0, 1), text: tin.text || 'NEXT', font: tin.font || '' };
  } else if (xi > 0 && local < xi / 2) p.opacity *= clamp((local + xi / 2) / xi, 0, 1);
  return p;
}

/** Cut transitions that need both shots on screen at once: they ride on a crossfade of their full length. */
export const OVERLAP_CUTS = new Set(['text-reveal', 'fast-wipe', 'slide-shake', 'match-move', 'match-graphic']);
const smooth = u => u * u * (3 - 2 * u);
const expoInOut = u => (u <= 0 ? 0 : u >= 1 ? 1 : u < 0.5 ? 2 ** (20 * u - 10) / 2 : (2 - 2 ** (-20 * u + 10)) / 2);

/**
 * The both-shots-at-once transitions. u runs 0 → 1 across the whole crossfade on both clips (the same moment has
 * the same u on each side); the incoming clip is drawn over the outgoing one.
 */
function overlapCut(p, type, u, dir) {
  const inn = dir === 'in', bell = Math.sin(Math.PI * u);
  switch (type) {
    case 'fast-wipe': { // a hard, fast sweep left to right with a bright edge and a little motion blur
      const e = expoInOut(u);
      p.blur = bell * 10;
      if (inn) { p.mask = { type: 'fast-wipe', k: e, dir }; p.x += 0.04 * (1 - e); p.streak = { x: e, amt: bell }; } else p.x -= 0.04 * e;
      break;
    }
    case 'slide-shake': { // CapCut's slide: the new shot pushes the old one off, then lands with a quick shake
      const e = u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2;
      if (inn) p.x += 1 - e; else p.x -= e;
      p.blur = bell * 18;
      break;
    }
    case 'match-move': { // a movement match cut: both shots carry on in one direction, handing over mid-move
      const sh = 0.2, dx = inn ? sh * (1 - u) ** 2 : sh * u * u;
      p.x += inn ? dx : -dx; p.scale *= 1 + 2.1 * dx; p.blur = bell * 18;
      if (inn) p.opacity *= smooth(clamp((u - 0.35) / 0.3, 0, 1));
      break;
    }
    case 'match-graphic': { // a graphic match cut: centres and shapes line up, the old shot melts into the new
      const e = smooth(u);
      p.scale *= inn ? 1.22 - 0.22 * e : 1 + 0.22 * e;
      p.rotation = (p.rotation || 0) + (inn ? -5 * (1 - e) : 5 * e);
      p.bright = (p.bright || 1) * (1 + bell * 0.12);
      if (inn) p.opacity *= smooth(clamp((u - 0.3) / 0.4, 0, 1));
      break;
    }
    default: break;
  }
}
/** The quick landing shake after Slide + shake (a third of a second, dying away). */
function shakeAfter(p, t) {
  const D = 0.35; if (t >= D) return;
  const s = t / D, a = (1 - s) ** 2 * 0.022;
  p.x += Math.sin(s * 42) * a; p.y += Math.cos(s * 35) * a; p.scale *= 1 + a * 2.4;
  p.rotation = (p.rotation || 0) + Math.sin(s * 31) * 1.4 * (1 - s);
}

function applyTransition(p, tr, k, dir) {
  switch (tr.type) {
    case 'fade': p.opacity *= k; break;
    case 'dip-black': case 'dip-white': p.opacity *= k; p.dip = { color: tr.type === 'dip-black' ? '#000' : '#fff', amount: 1 - k }; break;
    case 'slide-left': p.x += (dir === 'in' ? 1 : -1) * (1 - k); break;
    case 'slide-right': p.x -= (dir === 'in' ? 1 : -1) * (1 - k); break;
    case 'slide-up': p.y += (dir === 'in' ? 1 : -1) * (1 - k); break;
    case 'zoom': p.scale *= 0.6 + 0.4 * k; p.opacity *= k; break;
    case 'pop': p.scale *= k < 1 ? 0.5 + 0.6 * k - 0.1 * k * k : 1; p.opacity *= Math.min(1, k * 2); break;
    case 'blur': p.blur = (1 - k) * 30; p.opacity *= k; break;
    // the transition pack: moves
    case 'slide-down': p.y -= (dir === 'in' ? 1 : -1) * (1 - k); break;
    case 'push-left': p.x += (dir === 'in' ? 1 : -1) * (1 - k); p.scale *= 0.92 + 0.08 * k; break;
    case 'push-right': p.x -= (dir === 'in' ? 1 : -1) * (1 - k); p.scale *= 0.92 + 0.08 * k; break;
    case 'whip-left': { const e = k * k; p.x += (dir === 'in' ? 1 : -1) * (1 - e) * 1.2; p.blur = (1 - k) * 60; break; }
    case 'whip-right': { const e = k * k; p.x -= (dir === 'in' ? 1 : -1) * (1 - e) * 1.2; p.blur = (1 - k) * 60; break; }
    case 'rise': p.y += (1 - k) * 0.08 * (dir === 'in' ? 1 : -1); p.opacity *= k; break;
    case 'drop': { const b = 1 - k; p.y -= b * b * 1.1 * (dir === 'in' ? 1 : -1); p.opacity *= Math.min(1, k * 3); break; }
    case 'spin': p.rotation = (p.rotation || 0) + (dir === 'in' ? -1 : 1) * 180 * (1 - k); p.scale *= 0.3 + 0.7 * k; p.opacity *= Math.min(1, k * 2); break;
    case 'zoom-out': p.scale *= 1 + 0.6 * (1 - k); p.opacity *= k; break;
    case 'elastic': { const e = k <= 0 ? 0 : k >= 1 ? 1 : 2 ** (-9 * k) * Math.sin((k * 9 - 0.75) * (2 * Math.PI) / 3) + 1; p.scale *= Math.max(0.01, e); p.opacity *= Math.min(1, k * 4); break; }
    case 'glitch': {
      const j = Math.sin(k * 97.13) * 43758.5453, r = j - Math.floor(j);
      p.x += (1 - k) * (r - 0.5) * 0.12; p.opacity *= k < 0.85 ? (r > 0.35 ? 1 : 0.2) : 1; p.glitch = 1 - k; break;
    }
    case 'flash': p.opacity *= Math.min(1, k * 1.5); p.dip = { color: '#fff', amount: Math.max(0, 1 - k * 1.6) }; break;
    // cut transitions: the same type on both sides of a cut, so the outgoing shot hands over to the incoming one
    case 'zoom-through': { const e = 1 - k; p.scale *= dir === 'out' ? 1 + e * e * 2.2 : 1 + e * e * 1.4; p.blur = e * e * 40; break; }
    case 'spin-through': { const e = 1 - k; p.rotation = (p.rotation || 0) + (dir === 'out' ? 1 : -1) * e * e * 90; p.scale *= 1 + e * 0.5; p.blur = e * e * 30; break; }
    case 'whip-through': { const e = 1 - k; p.x += (dir === 'out' ? -1 : 1) * e * e * 0.9; p.blur = e * 70; break; }
    case 'blur-through': p.blur = (1 - k) * 45; p.scale *= 1 + (1 - k) * 0.08; break;
    case 'light-leak': p.leak = Math.max(p.leak || 0, (1 - k) ** 1.5); break;
    case 'film-burn': p.leak = Math.max(p.leak || 0, (1 - k) ** 1.2); p.burn = 1; break;
    case 'flash-cut': p.dip = { color: '#fff', amount: (1 - k) ** 2 }; break;
    case 'glitch-cut': { const j = Math.sin(k * 151.7) * 43758.5453, r = j - Math.floor(j); p.x += (1 - k) * (r - 0.5) * 0.08; p.glitch = Math.max(p.glitch || 0, (1 - k)); break; }
    case 'shake-cut': { const e = 1 - k; p.x += Math.sin(k * 60) * 0.02 * e; p.y += Math.cos(k * 47) * 0.02 * e; p.scale *= 1 + e * 0.06; break; }
    // cinematic: lens and light (1.5.7)
    case 'lens-defocus': { const e = 1 - k; p.blur = e ** 1.5 * 55; p.bright = 1 + e * 0.25; p.scale *= 1 + e * 0.04; break; }
    case 'exposure-burn': { const e = 1 - k; p.bright = 1 + e * e * 3; p.sat = 1 - e * 0.5; if (e > 0.6) p.dip = { color: '#fff', amount: (e - 0.6) * 1.5 }; break; }
    case 'dreamy': p.opacity *= k; p.blur = (1 - k) * 14; p.bright = 1 + (1 - k) * 0.45; p.sat = 1 - (1 - k) * 0.3; break;
    case 'dip-film': p.opacity *= k; p.dip = { color: '#1a0f08', amount: 1 - k }; p.grain = Math.max(p.grain || 0, 1 - k); p.sat = 0.4 + 0.6 * k; break;
    case 'cine-fade': { const s2 = k * k * (3 - 2 * k); p.opacity *= s2 ** 1.6; p.sat = 0.55 + 0.45 * s2; p.bright = 0.85 + 0.15 * s2; break; }
    case 'letterbox': p.bars = Math.max(p.bars || 0, 1 - k); break;
    case 'flare-sweep': p.flare = { k: dir === 'out' ? (1 - k) * 0.5 : 0.5 + k * 0.5, amt: 1 - k, dir }; break; // the streak crosses the cut left to right
    case 'punch-zoom': { const e = 1 - k; p.scale *= dir === 'out' ? 1 + e * e * 0.35 : 1 + e ** 3 * 0.25; p.blur = e * e * 20; break; }
    case 'shutter': p.shutter = k; break;
    // 1.6.3: more cut transitions
    case 'glitch-blocks': { const e = 1 - k, j = Math.sin(k * 211.3) * 43758.5453, r = j - Math.floor(j); p.blocks = e; p.x += e * (r - 0.5) * 0.03; if (e > 0.75 && r > 0.6) p.split = e; break; }
    case 'warp-zoom': { // rushes into one point of the frame, then the next shot zooms back out from it
      const e = (1 - k) ** 2, s = 1 + e * 2.6, px = tr.at?.[0] ?? 0.2, py = tr.at?.[1] ?? -0.14;
      p.scale *= s; p.x += px * (1 - s); p.y += py * (1 - s);
      p.rotation = (p.rotation || 0) + (dir === 'out' ? 1 : -1) * e * 8; p.blur = e * 34; p.split = e * 0.7; break;
    }
    case 'film-burn-vintage': { // old film catching fire in the gate: burning holes, warm flicker, grain, faded colour
      const e = 1 - k, j = Math.sin(k * 173.9) * 43758.5453, r = j - Math.floor(j);
      p.holes = e; p.leak = Math.max(p.leak || 0, e ** 1.3 * 0.8); p.burn = 1; p.grain = Math.max(p.grain || 0, 0.3 + e * 0.6);
      p.sat = 1 - e * 0.55; p.bright = 1 + e * (0.15 + r * 0.25); p.y += Math.sin(k * 80) * 0.004 * e; break;
    }
    case 'vertigo': { // a dolly zoom that ramps: the middle holds still while everything around it rushes in
      const e = (1 - k) ** 2.2; p.vertigo = { s: 1 + e * 0.8, amt: 1 - k }; p.scale *= 1 + e * 0.8; break;
    }
    // the both-at-once ones, on a clip without a crossfade (e.g. as a clip's own In / Out)
    case 'fast-wipe': p.mask = { type: dir === 'in' ? 'wipe-right' : 'wipe-left', k, dir }; p.blur = (1 - k) * 8; break;
    case 'slide-shake': { const e = 1 - k; p.x += (dir === 'in' ? 1 : -1) * e * e; p.blur = e * 30; break; }
    case 'match-move': { const e = 1 - k; p.x += (dir === 'in' ? 1 : -1) * e * e * 0.2; p.scale *= 1 + e * 0.4; p.blur = e * 26; p.opacity *= k; break; }
    case 'match-graphic': p.scale *= dir === 'in' ? 1 + (1 - k) * 0.22 : 1 + (1 - k) * 0.22; p.opacity *= k; break; // radial shutter: the iris closes over the clip going out and opens on the next
    case 'chroma-split': { const e = 1 - k; p.split = e; p.x += Math.sin(k * 40) * 0.006 * e; break; }
    // the transition pack: masks (the picture is revealed through a moving shape)
    case 'wipe-left': case 'wipe-right': case 'wipe-up': case 'wipe-down': case 'iris': case 'clock': case 'barn': case 'blinds': case 'diagonal':
      p.mask = { type: tr.type, k, dir }; break;
    default: break;
  }
}

/**
 * A fade's shape, as in Audition: x is how far through the fade (0 silent … 1 full), k the curve from −1 to 1.
 * 0 is a straight line; above 0 rises fast then levels off (logarithmic, sounds smooth on music); below 0 starts
 * slowly and rises late (exponential, a gentle start).
 */
export function fadeShape(x, k = 0) {
  x = clamp(x, 0, 1);
  if (!k) return x;
  const p = k > 0 ? 1 / (1 + 3 * clamp(k, 0, 1)) : 1 + 3 * clamp(-k, 0, 1);
  return Math.pow(x, p);
}

/** Audio gain of a clip at local time (volume, fades, mute). */
export function gainAt(doc, c, local) {
  const a = (c.keys ? animated(c, local) : c).audio || {};
  const tr = doc.tracks.find(t => t.id === c.track);
  if (c.disabled || a.mute || (tr && tr.muted)) return 0;
  if (tr && !tr.solo && doc.tracks.some(t => t.solo)) return 0;
  let g = (a.volume ?? 1) * (tr ? trackGainAt(tr, c.start + local) : 1);
  const lc = clamp(local, 0, c.duration); // fades work on the clip itself, not its crossfade handles
  // every cut gets a tiny fade (6 ms, too short to hear as a fade) so the sound never jumps mid-wave: no click
  // where a clip starts or stops, even with no fade on it (where it crossfades, the crossfade does this)
  const EDGE = 0.006;
  if (!(c.xfadeIn > 0) && lc < EDGE) g *= lc / EDGE;
  if (!(c.xfadeOut > 0) && lc > c.duration - EDGE) g *= Math.max(0, c.duration - lc) / EDGE;
  if (a.fadeIn > 0 && lc < a.fadeIn) g *= fadeShape(lc / a.fadeIn, a.fadeInCurve || 0);
  if (a.fadeOut > 0 && lc > c.duration - a.fadeOut) g *= fadeShape((c.duration - lc) / a.fadeOut, a.fadeOutCurve || 0);
  // crossfades: equal-power, so the sound doesn't dip in the middle
  const xi = c.xfadeIn || 0, xo = c.xfadeOut || 0;
  if (xi > 0 && local < xi / 2) g *= Math.sin(clamp((local + xi / 2) / xi, 0, 1) * Math.PI / 2);
  if (xo > 0 && local > c.duration - xo / 2) g *= Math.cos(clamp((local - (c.duration - xo / 2)) / xo, 0, 1) * Math.PI / 2);
  // ducking: lower this clip while dialogue plays (a clip marked as voice, or anything on a Dialogue track), with
  // smooth fades in and out. The amount is the clip's own, else its track's (AUTO MIX sets it on music tracks).
  const duck = a.duck > 0 ? a.duck : tr?.role === 'music' ? tr.duck || 0 : 0;
  if (duck > 0) { const w = duckWeight(doc, c, c.start + local); if (w > 0) g *= 1 - duck * w; }
  return g;
}

/** Pan of a clip at local time, -1 (left) … +1 (right): the clip's own pan plus its track's. */
export function panAt(doc, c, local) {
  const a = (c.keys ? animated(c, local) : c).audio || {};
  const tr = doc.tracks.find(t => t.id === c.track);
  return clamp((a.pan || 0) + (tr ? trackPanAt(tr, c.start + local) : 0), -1, 1);
}
/** Balance law: centre is unity on both sides; panning turns the other side down. */
export function panGains(p) { return [p > 0 ? 1 - p : 1, p < 0 ? 1 + p : 1]; }

// ------------------------------------------------------------------ keyframes & automation
// Clip keyframes live in c.keys = { 'group.param': [{ t (seconds from the clip start), v, ease }] },
// e.g. 'callout.x', 'props.scale', 'audio.volume'. Track automation lives in tr.auto = { volume, pan }
// with times on the timeline. Ease belongs to the segment leaving a key: linear | ease | hold.

export const KEY_EASES = [['linear', 'Linear'], ['ease', 'Smooth (ease in & out)'], ['in', 'Ease in'], ['out', 'Ease out'], ['hold', 'Hold']];

/** Value of a sorted key list at time t (flat before the first key and after the last). */
export function keyAt(list, t, fallback) {
  if (!list || !list.length) return fallback;
  if (t <= list[0].t) return list[0].v;
  const last = list[list.length - 1];
  if (t >= last.t) return last.v;
  let lo = 0, hi = list.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (list[mid].t <= t) lo = mid; else hi = mid; }
  const a = list[lo], b = list[hi];
  if (a.ease === 'hold') return a.v;
  const k = (t - a.t) / Math.max(1e-9, b.t - a.t);
  return a.v + (b.v - a.v) * (EASES[a.ease] || EASES.linear)(k);
}
const splitPath = path => { const i = path.indexOf('.'); return [path.slice(0, i), path.slice(i + 1)]; };
export const keysOf = (c, path) => (c.keys && c.keys[path]) || null;
export const hasKeys = (c, path) => !!(c.keys && c.keys[path] && c.keys[path].length);
export const anyKeys = c => !!c.keys && Object.values(c.keys).some(l => l && l.length);

/** A copy of the clip with every keyframed parameter set to its value at local time. */
export function animated(c, local) {
  if (!c.keys) return c;
  let out = null;
  for (const path in c.keys) {
    const list = c.keys[path];
    if (!list || !list.length) continue;
    const [g, k] = splitPath(path);
    out ||= { ...c };
    if (out[g] === c[g]) out[g] = { ...(c[g] || {}) };
    out[g][k] = keyAt(list, local, out[g][k]);
  }
  return out || c;
}

/** Adds or moves a key at time t (an existing key within `tol` is updated instead). */
export function putKey(owner, path, t, v, tol = 1 / 60, ease) {
  owner.keys ||= {};
  const list = (owner.keys[path] ||= []);
  const ex = list.find(x => Math.abs(x.t - t) <= tol);
  if (ex) { ex.v = v; if (ease) ex.ease = ease; return ex; }
  const prev = [...list].reverse().find(x => x.t < t);
  const k = { t: Math.max(0, t), v, ease: ease || prev?.ease || 'linear' };
  list.push(k); list.sort((a, b) => a.t - b.t);
  return k;
}
export function removeKey(owner, path, t, tol = 1 / 60) {
  const list = owner.keys && owner.keys[path];
  if (!list) return;
  owner.keys[path] = list.filter(x => Math.abs(x.t - t) > tol);
  if (!owner.keys[path].length) delete owner.keys[path];
  if (!Object.keys(owner.keys).length) delete owner.keys;
}
/** Sets a keyable value at clip-local time: a keyframe once the parameter is animated, else the base value. */
export function setParam(c, path, local, v, tol) {
  if (hasKeys(c, path)) { putKey(c, path, local, v, tol); return; }
  const [g, k] = splitPath(path);
  c[g] ||= {};
  c[g][k] = v;
}
/** Value shown for a parameter at clip-local time. */
export function paramAt(c, path, local) {
  const [g, k] = splitPath(path);
  return hasKeys(c, path) ? keyAt(c.keys[path], local, c[g]?.[k]) : c[g]?.[k];
}
/** Shifts a clip's keys when its start moves by d seconds (trim, split); keys before 0 collapse onto 0. */
function shiftKeys(c, d, end) {
  if (!c.keys) return;
  for (const path of Object.keys(c.keys)) {
    const list = c.keys[path];
    const v0 = keyAt(list, d, null), v1 = end != null ? keyAt(list, d + end, null) : null;
    let moved = list.map(k => ({ ...k, t: k.t - d })).filter(k => k.t >= -1e-9 && (end == null || k.t <= end + 1e-9));
    // keep the value at the new edges so the motion doesn't jump
    if (v0 !== null && !moved.some(k => Math.abs(k.t) < 1e-6)) moved.unshift({ t: 0, v: v0, ease: 'linear' });
    if (v1 !== null && end != null && !moved.some(k => Math.abs(k.t - end) < 1e-6)) moved.push({ t: end, v: v1, ease: 'linear' });
    c.keys[path] = moved.sort((a, b) => a.t - b.t);
  }
}

export const TRACK_LANES = [['zoom', 'Zoom'], ['volume', 'Volume'], ['pan', 'Pan']];
/** Automation is read unless the track's mode is 'off' (then the knobs' fixed values apply). */
const autoList = (tr, lane) => (tr.autoMode !== 'off' && tr.auto && tr.auto[lane] && tr.auto[lane].length ? tr.auto[lane] : null);
export function trackGainAt(tr, t) { const l = autoList(tr, 'volume'); return l ? keyAt(l, t, 1) : (tr.volume ?? 1); }
export function trackPanAt(tr, t) { const l = autoList(tr, 'pan'); return l ? keyAt(l, t, 0) : (tr.pan ?? 0); }

/** Volume ↔ fader position (0…1): −∞ at the bottom, 0 dB at 80%, +6 dB at the top. */
export const gainToPos = g => (g <= 0.001 ? 0 : clamp((20 * Math.log10(g) + 54) / 60, 0, 1));
export const posToGain = p => (p <= 0.002 ? 0 : 10 ** ((p * 60 - 54) / 20));
export const fmtDb = g => (g <= 0.001 ? '−∞' : (g >= 1 ? '+' : '') + (20 * Math.log10(g)).toFixed(1));
export const fmtPan = p => (Math.abs(p) < 0.01 ? 'C' : (p < 0 ? 'L' : 'R') + Math.round(Math.abs(p) * 100));

// ------------------------------------------------------------------ building clips

export function newMediaClip(doc, media, trackId, start) {
  const dur = media.kind === 'image' ? Number(pref('imageDur')) || 5 : Math.max(0.1, media.duration || 5);
  return {
    id: uid('c'), type: 'media', media: media.id, track: trackId, start: Math.max(0, start), in: 0, duration: dur, speed: 1,
    props: { ...DEFAULT_PROPS, crop: [0, 0, 0, 0] }, actions: [],
    audio: { volume: 1, pan: 0, fadeIn: 0, fadeOut: 0, mute: false, voice: media.role === 'mic', duck: 0 },
    transIn: { type: 'none', dur: 0.5 }, transOut: { type: 'none', dur: 0.5 },
    name: media.name,
  };
}

export function newTextClip(trackId, start, content) {
  return {
    id: uid('c'), type: 'text', track: trackId, start, duration: Number(pref('textDur')) || 4, props: { ...DEFAULT_PROPS, crop: [0, 0, 0, 0], y: 0.82 }, actions: [],
    text: { ...TEXT_DEFAULTS, content: content || TEXT_DEFAULTS.content }, transIn: { type: 'none', dur: 0.4 }, transOut: { type: 'none', dur: 0.4 }, name: 'Text',
  };
}

export function newCalloutClip(trackId, start) {
  return { id: uid('c'), type: 'callout', track: trackId, start, duration: 4, props: { ...DEFAULT_PROPS, crop: [0, 0, 0, 0] }, actions: [],
    callout: { ...CALLOUT_DEFAULTS }, transIn: { type: 'fade', dur: 0.3 }, transOut: { type: 'fade', dur: 0.3 }, name: 'Callout' };
}

export function newShapeClip(trackId, start) {
  return { id: uid('c'), type: 'shape', track: trackId, start, duration: 3, props: { ...DEFAULT_PROPS, crop: [0, 0, 0, 0] }, actions: [],
    shape: { ...SHAPE_DEFAULTS }, transIn: { type: 'fade', dur: 0.2 }, transOut: { type: 'fade', dur: 0.2 }, name: 'Arrow' };
}

/** Annotation: pen strokes drawn on the preview that draw themselves on (ScreenFlow's annotations). */
/** An animated graphic element (lower third, burst, subscribe button…; see lib/elements.js). */
export function newElementClip(trackId, start, kind, at = { x: 0.5, y: 0.5 }, duration = 4) {
  return { id: uid('c'), type: 'element', track: trackId, start, duration, props: { ...DEFAULT_PROPS, crop: [0, 0, 0, 0], ...at }, actions: [],
    element: { kind }, transIn: { type: 'none', dur: 0.3 }, transOut: { type: 'none', dur: 0.3 }, name: 'Element' };
}
export function newDrawClip(trackId, start) {
  return { id: uid('c'), type: 'draw', track: trackId, start, duration: 5, props: { ...DEFAULT_PROPS, crop: [0, 0, 0, 0] }, actions: [],
    draw: { strokes: [], color: '#ff3b30', width: 8, drawOn: 0.8, glow: 0 }, transIn: { type: 'none', dur: 0.2 }, transOut: { type: 'fade', dur: 0.3 }, name: 'Annotation' };
}

// ------------------------------------------------------------------ editing

/** Is [start, start+dur) free on a track (ignoring the given clip ids)? */
/** A locked track takes nothing new, and nothing on it is affected (see applyTrackLocks). */
export const trackLocked = (doc, trackId) => !!doc.tracks?.find(t => t.id === trackId)?.locked;
/**
 * Track lock: every clip on a locked track is locked (marked lockedByTrack, so unlocking the track gives back
 * exactly the clips it locked). Called after every edit.
 */
/**
 * (1.24) A versus video's pieces live on their own tracks, as a character's poses do: the spotlight on Versus ·
 * spotlight, the scoreboard on Versus · score, and so on. Whatever the edit (a paste, a duplicate, a drag in an
 * older version), a piece that ended up on another track goes home, at the same time. Returns how many moved.
 */
const VS_HOME = { vsSpot: 'spot', vsScore: 'score' };
export function homeVersusPieces(doc) {
  if (!doc?.clips?.some(c => c.versus)) return 0;
  const vsTracks = doc.tracks.filter(t => t.versus);
  if (!vsTracks.length) return 0;
  const homeOf = new Map(); // a kind's home: where the rest of its kind are (or its usual track)
  for (const c of doc.clips) { const t = c.versus && c.element ? vsTracks.find(k => k.id === c.track) : null; if (t && !homeOf.has(c.element.kind)) homeOf.set(c.element.kind, t.id); }
  let n = 0;
  for (const c of doc.clips) {
    if (!c.versus || c.type !== 'element' || !c.element) continue;
    const t = doc.tracks.find(k => k.id === c.track);
    if (t?.versus) continue;
    const home = homeOf.get(c.element.kind) || vsTracks.find(k => k.versus === VS_HOME[c.element.kind])?.id;
    if (home) { c.track = home; n++; }
  }
  return n;
}

export function applyTrackLocks(doc) {
  if (!doc?.tracks) return;
  const locked = new Set(doc.tracks.filter(t => t.locked).map(t => t.id));
  for (const c of doc.clips) {
    if (locked.has(c.track)) { if (!c.locked) { c.locked = true; c.lockedByTrack = true; } }
    else if (c.lockedByTrack) { delete c.locked; delete c.lockedByTrack; }
  }
}

export function isFree(doc, trackId, start, dur, ignore = []) {
  if (start < -EPS) return false;
  if (trackLocked(doc, trackId)) return false;
  for (const c of doc.clips) {
    if (c.track !== trackId || ignore.includes(c.id)) continue;
    if (start < clipEnd(c) - EPS && start + dur > c.start + EPS) return false;
  }
  return true;
}

/** (1.12) Takes the transitions off a whole track: crossfades, transitions in and out, and the automatic ones (which
 * don't come back: its cuts are marked as straight cuts). Returns how many clips changed. */
export function clearTrackTransitions(doc, trackId) {
  let n = 0;
  for (const c of doc.clips) {
    if (c.track !== trackId) continue;
    const had = c.xfadeIn || c.xfadeOut || (c.transIn && c.transIn.type !== 'none') || (c.transOut && c.transOut.type !== 'none');
    if (c.xfadeIn) c.hardCut = true;
    delete c.xfadeIn; delete c.xfadeOut; delete c.xfAuto;
    if (c.transIn) c.transIn = { ...c.transIn, type: 'none' };
    if (c.transOut) c.transOut = { ...c.transOut, type: 'none' };
    if (had) n++;
  }
  return n;
}

/** (1.12) Takes the picture effects off every clip on a track: looks and filters, colour levels, zooms and pans
 * (actions), device frames, pointer effects, and rounded corners / shadows / borders (with their keyframes). Size,
 * place, crop, flip, cut-outs and stabilizing stay (they're not effects). Returns how many clips changed. */
export function clearTrackEffects(doc, trackId) {
  let n = 0;
  const media = new Map((doc.media || []).map(m => [m.id, m]));
  for (const c of doc.clips) {
    if (c.track !== trackId) continue;
    let had = false;
    if (c.filters && (Array.isArray(c.filters) ? c.filters.length : Object.keys(c.filters).length)) had = true;
    if (c.levels || c.frame || (c.actions && c.actions.length)) had = true;
    delete c.filters; delete c.levels; delete c.frame;
    if (c.actions) c.actions = [];
    if (c.cursor) { const m = media.get(c.media); had = true; c.cursor = m?.pointerSeparate ? { show: true, pointer: 'arrow', scale: 1, clickStyle: 'none' } : null; }
    if (c.props) for (const k of ['radius', 'shadow', 'border']) if (c.props[k]) { c.props[k] = 0; had = true; }
    if (c.keys) for (const k of ['props.radius', 'props.shadow']) if (c.keys[k]) { delete c.keys[k]; had = true; }
    if (had) n++;
  }
  return n;
}

/** (1.12) A track something new can go on there: free then, and not the Character track (its poses have a track of
 * their own; a recording's sound or a moved clip mustn't land between them). */
export function openTrack(doc, trackId, start, dur, ignore = []) {
  const t = doc.tracks.find(x => x.id === trackId);
  return !t?.character && !t?.versus && isFree(doc, trackId, start, dur, ignore); // (1.21) nor a versus video's tracks
}

/** First track (from the top) where the span is free; adds a track when none is. */
export function freeTrack(doc, start, dur, preferId) {
  if (preferId && isFree(doc, preferId, start, dur) && !doc.tracks.find(t => t.id === preferId)?.versus) return preferId;
  for (const t of doc.tracks) if (openTrack(doc, t.id, start, dur)) return t.id;
  return addTrack(doc).id;
}

/**
 * A track for a picture laid over others: the one asked for if it's free then, else the nearest free track above it
 * (higher tracks show on top), else a new track inserted just above it. Nothing goes underneath by accident.
 */
export function layerTrack(doc, start, dur, preferId) {
  if (preferId && isFree(doc, preferId, start, dur) && !doc.tracks.find(t => t.id === preferId)?.versus) return preferId;
  let i = preferId ? doc.tracks.findIndex(t => t.id === preferId) : -1;
  if (i < 0) { // no track asked for: on top of whatever plays then
    const busy = doc.tracks.map((t, k) => (isFree(doc, t.id, start, dur) ? -1 : k)).filter(k => k >= 0);
    if (!busy.length) return freeTrack(doc, start, dur, null);
    i = Math.min(...busy);
  }
  for (let k = i - 1; k >= 0; k--) if (openTrack(doc, doc.tracks[k].id, start, dur)) return doc.tracks[k].id;
  return addTrack(doc, i).id;
}

/** True for a clip with a picture (video, image, title, element…), false for sound only. */
export function hasPicture(doc, c) {
  if (c.type !== 'media') return true;
  if (c.audioOnly) return false;
  const m = doc.media.find(x => x.id === c.media);
  return !!m && m.kind !== 'audio';
}

/**
 * Names tracks by what's on them, numbered top to bottom: Video 1, Video 2… for tracks with pictures, Audio 1,
 * Audio 2… for sound only. Only tracks still carrying a name Reel gave them ("Track 3", "Video 2", "Audio 1");
 * a track you renamed keeps your name. An empty track keeps its kind (or stays "Track n" if it never had one).
 */
export function autoNameTracks(doc) {
  const kindOf = t => {
    const on = doc.clips.filter(c => c.track === t.id);
    if (!on.length) return /^Video \d+$/.test(t.name) ? 'Video' : /^Audio \d+$/.test(t.name) ? 'Audio' : null;
    return on.some(c => hasPicture(doc, c)) ? 'Video' : 'Audio';
  };
  const auto = t => !t.named && (!t.name || /^(Track|Video|Audio) \d+$/.test(t.name));
  const n = { Video: 0, Audio: 0 };
  let changed = false;
  for (const t of doc.tracks) {
    const k = kindOf(t);
    if (!k) continue;
    n[k]++;
    if (auto(t) && t.name !== `${k} ${n[k]}`) { t.name = `${k} ${n[k]}`; changed = true; }
  }
  // empty tracks that never had a kind: numbered after the others so names don't clash
  let m = doc.tracks.length;
  for (const t of doc.tracks) if (auto(t) && !kindOf(t) && doc.tracks.some(o => o !== t && o.name === t.name)) { while (doc.tracks.some(o => o.name === `Track ${m}`)) m++; t.name = `Track ${m}`; changed = true; }
  return changed;
}

/** Tracks with nothing on them (no clips). */
export const emptyTracks = doc => doc.tracks.filter(t => !doc.clips.some(c => c.track === t.id));

/** Deletes the empty tracks (always leaving at least one). Returns how many went. */
export function deleteEmptyTracks(doc) {
  let gone = emptyTracks(doc).map(t => t.id);
  if (gone.length === doc.tracks.length) gone = gone.slice(1);
  doc.tracks = doc.tracks.filter(t => !gone.includes(t.id));
  return gone.length;
}

export function addTrack(doc, at = doc.tracks.length) {
  let n = doc.tracks.length + 1;
  while (doc.tracks.some(t => t.name === `Track ${n}`)) n++;
  const t = { id: uid('t'), name: `Track ${n}` };
  doc.tracks.splice(at, 0, t);
  return t;
}

/**
 * Picture in picture shows only over what's on the tracks below it. If a full-frame picture on a track above
 * plays at the same time, the clip moves to a new "Picture in picture" track just above that. Returns true if it moved.
 */
export function raisePip(doc, c) {
  const ti = trackIndex(doc, c.track), end = c.start + c.duration;
  const fills = x => {
    if (x.id === c.id || x.type !== 'media' || x.disabled || !(x.start < end - EPS && x.start + x.duration > c.start + EPS)) return false;
    const m = mediaById(doc, x.media);
    return !!m && m.kind !== 'audio' && (x.props?.scale ?? 1) >= 0.9;
  };
  const above = doc.clips.filter(x => fills(x) && trackIndex(doc, x.track) < ti);
  if (!above.length) return false;
  const t = addTrack(doc, Math.min(...above.map(x => trackIndex(doc, x.track))));
  t.name = 'Picture in picture';
  c.track = t.id;
  return true;
}

/** Splits clips (selected ones, or all under the playhead) at time t. Returns new clip ids. */
export function split(doc, t, ids) {
  const out = [];
  const regroup = new Map(); // the right halves of a group form a group of their own, so each piece moves on its own
  const newGroup = g => { if (!regroup.has(g)) regroup.set(g, uid('g')); return regroup.get(g); };
  for (const c of [...doc.clips]) {
    if (ids && ids.length && !ids.includes(c.id)) continue;
    if (c.locked) continue;
    if (t <= c.start + 0.02 || t >= clipEnd(c) - 0.02) continue;
    const local = t - c.start;
    const right = structuredClone(c);
    right.id = uid('c');
    if (c.group) right.group = newGroup(c.group);
    right.start = t;
    right.duration = c.duration - local;
    if (c.type === 'media' || c.type === 'nest') right.in = (c.in || 0) + sourceSpan(c, local);
    if (c.retime) { right.retime = cutRetime(c.retime, local, c.duration).pts; right.speed = meanSpeed(right.retime); c.retime = cutRetime(c.retime, 0, local).pts; c.speed = meanSpeed(c.retime); }
    // actions after the cut move to the right half; the right half starts from the state at the cut
    const state = propsAt({ ...c, transIn: null, transOut: null }, local);
    right.props = { ...c.props };
    for (const k of ANIMATABLE) right.props[k] = state[k];
    right.actions = (c.actions || []).filter(a => a.t >= local).map(a => ({ ...a, t: a.t - local }));
    if (c.keys) { shiftKeys(right, local, null); shiftKeys(c, 0, local); }
    if (c.marks) { right.marks = c.marks.filter(m => m >= local).map(m => m - local); c.marks = c.marks.filter(m => m < local); }
    // (1.23) a versus spotlight cut in two: the right half carries on where the light was, not from its start again
    if (c.type === 'element' && c.element?.kind === 'vsSpot' && Array.isArray(c.element.sides)) {
      const s = c.element.sides; let was = ''; for (const [st, sd] of s) if (st <= local + 1e-6) was = sd;
      right.element.sides = [[0, was], ...s.filter(([st]) => st > local + 1e-6).map(([st, sd]) => [Number((st - local).toFixed(3)), sd])];
    }
    c.actions = (c.actions || []).filter(a => a.t < local);
    c.duration = local;
    c.transOut = { type: 'none', dur: c.transOut?.dur || 0.5 };
    right.transIn = { type: 'none', dur: right.transIn?.dur || 0.5 };
    delete c.xfadeOut; delete right.xfadeIn; // the crossfades stay at the outer edges
    doc.clips.push(right);
    out.push(right.id);
  }
  return out;
}

/**
 * (1.12) A cut that can be undone by joining: b starts where a ends, on the same track, and carries on the same
 * recording from exactly where a stopped (same speed, not reversed or retimed). Pieces with something deleted
 * between them don't count: that's what ⌘Z is for.
 */
export function canJoin(a, b) {
  if (!a || !b || a === b || a.locked || b.locked || a.track !== b.track || a.type !== b.type) return false;
  if (a.type !== 'media' && a.type !== 'nest') return false;
  if ((a.media || a.nest) !== (b.media || b.nest) || !!a.disabled !== !!b.disabled) return false;
  if (a.retime || b.retime || a.reversed || b.reversed || (a.speed || 1) !== (b.speed || 1)) return false;
  return Math.abs(b.start - clipEnd(a)) < 0.02 && Math.abs((b.in || 0) - ((a.in || 0) + sourceSpan(a, a.duration))) < 0.05;
}

/** The cuts in reach of clip c: [left, right] pairs at its start and at its end that can be joined. */
export function joinsOf(doc, c) {
  const out = [];
  for (const o of doc.clips) {
    if (canJoin(o, c)) out.push([o, c]);
    if (canJoin(c, o)) out.push([c, o]);
  }
  return out;
}

/**
 * (1.12) Joins the cut between a and b back into one clip, and the same cut on the rest of their recording (the
 * picture and its sound were spliced together, and come back together). The left clip keeps its settings and
 * carries on with the right one's moves, keyframes, marks and ending. Returns how many cuts were joined.
 */
export function joinCut(doc, a, b) {
  if (!canJoin(a, b)) return 0;
  const t = b.start;
  // the same splice on the rest of the recording: its group, its linked sound, or pieces of the same recording
  const recOf = c => (c.type === 'media' ? doc.media?.find(m => m.id === c.media)?.recording : null) || null;
  const kin = (c, x) => x === c || (c.group && x.group === c.group) || x.linkedTo === c.id || c.linkedTo === x.id || (recOf(c) && recOf(x) === recOf(c));
  const leftSide = x => kin(a, x), rightSide = y => kin(b, y);
  const pairs = [[a, b]];
  for (const x of doc.clips) {
    if (x === a || !leftSide(x) || Math.abs(clipEnd(x) - t) > 0.02) continue;
    const y = doc.clips.find(o => o !== b && rightSide(o) && canJoin(x, o));
    if (y) pairs.push([x, y]);
  }
  for (const [x, y] of pairs) {
    const d = x.duration;
    x.actions = [...(x.actions || []), ...(y.actions || []).map(q => ({ ...q, t: q.t + d }))];
    if (x.keys || y.keys) {
      const keys = { ...(x.keys || {}) };
      for (const path of new Set([...Object.keys(x.keys || {}), ...Object.keys(y.keys || {})])) {
        const [g, k] = path.split('.');
        const left = x.keys?.[path]?.length ? x.keys[path] : [{ t: 0, v: x[g]?.[k], ease: 'linear' }, { t: d, v: x[g]?.[k], ease: 'linear' }];
        const right = y.keys?.[path]?.length ? y.keys[path] : [{ t: 0, v: y[g]?.[k], ease: 'linear' }];
        keys[path] = [...left, ...right.map(q => ({ ...q, t: q.t + d }))];
      }
      x.keys = keys;
    }
    if (x.marks || y.marks) x.marks = [...(x.marks || []), ...(y.marks || []).map(m => m + d)];
    x.duration = d + y.duration;
    x.transOut = y.transOut || { type: 'none', dur: 0.5 };
    if (y.audio || x.audio) x.audio = { ...(x.audio || {}), fadeOut: y.audio?.fadeOut || 0 };
    delete x.xfadeOut; delete x.xfAuto;
    if (y.xfadeOut) { x.xfadeOut = y.xfadeOut; if (y.xfAuto) x.xfAuto = true; }
    doc.clips = doc.clips.filter(c => c !== y);
  }
  return pairs.length;
}

export function remove(doc, ids, ripple = false) {
  ids = ids.filter(id => !doc.clips.find(c => c.id === id)?.locked); // locked clips stay
  const gone = doc.clips.filter(c => ids.includes(c.id));
  doc.clips = doc.clips.filter(c => !ids.includes(c.id));
  if (!ripple || !gone.length) return { closed: 0, kept: 0 };
  // Close the gap on EVERY track by the same amount, so picture and sound stay in sync. The deleted clips' times are
  // merged into spans (a picture and its slightly longer sound make one span). Latest first, each span closes by as
  // much as every track has room for: up to the next clip on any track, so nothing ever overlaps and a recording's
  // picture and sound move together. A clip that belongs with what was deleted (same recording, same group) and still
  // plays in the span holds it open; anything else playing there (music, a title, a sound effect) keeps its track put.
  const spans = [];
  for (const g of [...gone].sort((a, b) => a.start - b.start)) {
    const last = spans[spans.length - 1];
    if (last && g.start <= last[1] + EPS) last[1] = Math.max(last[1], clipEnd(g)); else spans.push([g.start, clipEnd(g)]);
  }
  const recOf = c => (c.type === 'media' ? doc.media.find(m => m.id === c.media)?.recording : null);
  const goneGroups = new Set(gone.map(c => c.group).filter(Boolean));
  let closed = 0, kept = 0;
  for (const [a, b] of spans.reverse()) {
    const live = doc.clips.filter(c => !trackLocked(doc, c.track));
    const related = c => recOf(c) || (c.group && goneGroups.has(c.group));
    const across = live.filter(c => c.start < a - EPS && clipEnd(c) > a + EPS); // already playing when the gap starts
    if (across.some(related)) { kept++; continue; }
    // music, titles, sound effects playing in the gap stay where they are (their track doesn't move)
    const stay = new Set(live.filter(c => !related(c) && c.start < b - EPS && clipEnd(c) > a + EPS).map(c => c.track));
    let d = b - a;
    for (const c of live) if (!stay.has(c.track) && c.start >= a - EPS) d = Math.min(d, c.start - a);
    if (d <= EPS) { kept++; continue; }
    for (const c of live) if (!stay.has(c.track) && c.start >= a - EPS) c.start -= d;
    shiftAfter(doc, a + d, -d);
    closed++;
    if (d < b - a - 0.05) kept++; // only part of it could close
  }
  return { closed, kept };
}

/**
 * Opens a gap of d seconds at time t on every track: clips after t move right, clips across t are
 * split and their second half moves too (used by freeze frames, so sound stays in sync). Locked clips
 * are moved like any other here, since nothing about them changes but their place.
 */
export function insertTime(doc, t, d) {
  for (const c of [...doc.clips]) {
    if (trackLocked(doc, c.track)) continue; // a locked track isn't moved or cut by ripple edits
    if (c.start < t - EPS && clipEnd(c) > t + 0.02) {
      const locked = c.locked; c.locked = false;
      split(doc, t, [c.id]);
      c.locked = locked;
    }
  }
  for (const c of doc.clips) if (c.start >= t - EPS && !trackLocked(doc, c.track)) c.start += d;
  shiftAfter(doc, t, d);
}

/** Moves markers and captions at or after t by d seconds (captions spanning t stretch). */
function shiftAfter(doc, t, d) {
  for (const m of doc.markers || []) if (m.t >= t - EPS) m.t += d;
  for (const u of doc.ums || []) if (u.t >= t - EPS) { u.t += d; u.end += d; }
  for (const f of doc.fillers || []) if (f.t0 >= t - EPS) { f.t0 += d; f.t1 += d; }
  for (const cp of doc.captions || []) { if (cp.t >= t - EPS) { cp.t += d; cp.end += d; } else if (cp.end > t) cp.end = Math.max(cp.t + 0.1, cp.end + d); }
}

/**
 * The empty stretch around time t: on one track (trackId) or on every track at once (null).
 * Returns { a, b } or null when something is playing at t.
 */
export function gapAt(doc, t, trackId = null) {
  const cs = doc.clips.filter(c => !trackId || c.track === trackId);
  if (cs.some(c => c.start < t - EPS && clipEnd(c) > t + EPS)) return null;
  let a = 0, b = Infinity;
  for (const c of cs) { if (clipEnd(c) <= t + EPS) a = Math.max(a, clipEnd(c)); if (c.start >= t - EPS) b = Math.min(b, c.start); }
  return b === Infinity || b - a < 1e-3 ? null : { a, b };
}

/** Closes the gap at t: everything after it slides left. Locked clips move with the rest. */
export function closeGap(doc, t, trackId = null) {
  const g = gapAt(doc, t, trackId);
  if (!g) return 0;
  const d = g.b - g.a;
  for (const c of doc.clips) if ((!trackId || c.track === trackId) && c.start >= g.b - EPS && !trackLocked(doc, c.track)) c.start -= d;
  if (!trackId) shiftAfter(doc, g.b, -d);
  return d;
}

/** Closes every gap on one track (or between all clips when trackId is null), from the left. */
export function closeAllGaps(doc, trackId = null) {
  let total = 0;
  for (let guard = 0; guard < 10000; guard++) {
    const cs = doc.clips.filter(c => !trackId || c.track === trackId).sort((x, y) => x.start - y.start);
    let end = 0, found = null;
    for (const c of cs) { if (c.start > end + 1e-3) { found = (end + c.start) / 2; break; } end = Math.max(end, clipEnd(c)); }
    if (found === null) break;
    const d = closeGap(doc, found, trackId);
    if (!d) break;
    total += d;
  }
  return total;
}

/** Removes the stretch t0..t1 from every track and closes it up (in/out, between markers). */
export function removeRange(doc, t0, t1) {
  if (!(t1 > t0 + 1e-3)) return 0;
  const keep = c => trackLocked(doc, c.track); // a locked track is left exactly as it is
  for (const t of [t0, t1]) for (const c of [...doc.clips]) {
    if (keep(c)) continue;
    if (c.start < t - EPS && clipEnd(c) > t + 0.02) { const l = c.locked; c.locked = false; split(doc, t, [c.id]); c.locked = l; }
  }
  doc.clips = doc.clips.filter(c => keep(c) || !(c.start >= t0 - EPS && clipEnd(c) <= t1 + EPS));
  const d = t1 - t0;
  for (const c of doc.clips) if (c.start >= t1 - EPS && !keep(c)) c.start -= d;
  doc.markers = (doc.markers || []).filter(m => m.t < t0 - EPS || m.t >= t1 - EPS);
  doc.captions = (doc.captions || []).filter(cp => !(cp.t >= t0 - EPS && cp.end <= t1 + EPS));
  for (const cp of doc.captions) { if (cp.t >= t1 - EPS) { cp.t -= d; cp.end -= d; } else if (cp.end > t0) cp.end = Math.max(cp.t + 0.1, cp.end - Math.min(d, cp.end - t0)); }
  for (const m of doc.markers) if (m.t >= t1 - EPS) m.t -= d;
  // found ums follow the edit too: gone if cut out, moved if after
  if (doc.ums) { doc.ums = doc.ums.filter(u => u.end <= t0 + EPS || u.t >= t1 - EPS); for (const u of doc.ums) if (u.t >= t1 - EPS) { u.t -= d; u.end -= d; } }
  // fillers marked for teaching: gone if cut out, shortened if cut into, moved if after
  if (doc.fillers?.length) {
    const sh = t => (t >= t1 ? t - d : t > t0 ? t0 : t);
    doc.fillers = doc.fillers.map(f => ({ ...f, t0: sh(f.t0), t1: sh(f.t1) })).filter(f => f.t1 - f.t0 > 0.05);
  }
  // Auto Edit sections follow the edit like markers do: gone if cut out, shortened if cut into, moved if after
  if (doc.sections?.length) {
    const sh = t => (t >= t1 ? t - d : t > t0 ? t0 : t);
    doc.sections = doc.sections.map(s => ({ ...s, t0: sh(s.t0), t1: sh(s.t1) })).filter(s => s.t1 - s.t0 > 0.5);
  }
  return d;
}

/**
 * Moves the stretch a..b of the whole edit (every track's clips in it, cut where it starts and ends, with their own
 * cuts, fades and transitions) so it starts at `to` instead, as if it were cut out and pasted back in there: what
 * was after it closes up, what's after `to` makes room. `to` is a time on the edit as it is now, outside a..b.
 * Locked tracks (music laid under everything, say) stay as they are. Markers, labels, captions, found fillers and
 * parts in the stretch go with it. Returns where it now starts, or null when it can't move there.
 */
export function moveRange(doc, a, b, to) {
  const L = b - a;
  if (!(L > 0.05) || !(to >= 0) || (to > a + EPS && to < b - EPS) || Math.abs(to - a) < EPS || Math.abs(to - b) < EPS) return null;
  const keep = c => trackLocked(doc, c.track);
  const cut = t => { for (const c of [...doc.clips]) { if (keep(c)) continue; if (c.start < t - EPS && clipEnd(c) > t + 0.02) { const l = c.locked; c.locked = false; split(doc, t, [c.id]); c.locked = l; } } };
  cut(a); cut(b); cut(to);
  // where any time on the edit goes: inside the stretch to its new place, the rest closes up and makes room
  const dest = to > b ? to - L : to; // where the stretch starts once it's moved
  const map = t => {
    if (t >= a - EPS && t < b - EPS) return dest + (t - a);
    let u = t >= b - EPS ? t - L : t;
    if (u >= dest - EPS) u += L;
    return u;
  };
  for (const c of doc.clips) if (!keep(c)) c.start = map(c.start);
  const mapSpan = (x, k0, k1) => { const s0 = x[k0], len = x[k1] - x[k0]; x[k0] = map(s0); x[k1] = x[k0] + len; };
  for (const m of doc.markers || []) m.t = map(m.t);
  (doc.markers || []).sort((p, q) => p.t - q.t);
  for (const l of doc.labels || []) mapSpan(l, 't0', 't1');
  for (const cp of doc.captions || []) mapSpan(cp, 't', 'end');
  (doc.captions || []).sort((p, q) => p.t - q.t);
  for (const u of doc.ums || []) mapSpan(u, 't', 'end');
  for (const f of doc.fillers || []) mapSpan(f, 't0', 't1');
  for (const s of doc.sections || []) mapSpan(s, 't0', 't1');
  return dest;
}

/**
 * Empty stretches of the edit: times where nothing plays on any track (clips, their crossfade handles, captions).
 * Includes empty time before the first clip. Gaps shorter than `min` seconds are ignored. Returns [[t0, t1], …].
 */
export function findGaps(doc, min = 0.05) {
  const spans = doc.clips.filter(c => !c.disabled).map(c => [spanStart(c), spanEnd(c)])
    .concat((doc.captions || []).map(c => [c.t, c.end])).sort((a, b) => a[0] - b[0]);
  const gaps = [];
  let at = 0;
  for (const [s, e] of spans) {
    if (s > at + min) gaps.push([at, s]);
    at = Math.max(at, e);
  }
  return gaps;
}
/**
 * Closes the empty stretches: everything after each gap slides up, so all tracks stay in sync. A gap with
 * anything on a locked track after it is left (locked tracks never move). Returns { closed, seconds, skipped }.
 */
export function closeGaps(doc, min = 0.05) {
  const gaps = findGaps(doc, min);
  let closed = 0, seconds = 0, skipped = 0;
  for (const [t0, t1] of gaps.reverse()) { // last first, so earlier times don't move under us
    if (doc.clips.some(c => trackLocked(doc, c.track) && c.start >= t1 - EPS)) { skipped++; continue; }
    seconds += removeRange(doc, t0, t1); closed++;
  }
  return { closed, seconds, skipped };
}

/**
 * Smooth cuts: every place where two clips on a track meet with a jump between them (a cut joined up by a delete,
 * ripple, Close Gaps or Auto Edit) gets a short crossfade, so the sound doesn't click and the picture doesn't jar;
 * a clip edge next to empty space gets a short sound fade. A plain split (continuous footage) needs nothing.
 * Uses the footage past each cut as the blend; where there isn't enough, the sound gets tiny fades instead.
 * Cuts you set to a straight Cut (NONE) are left alone (b.hardCut). xf: crossfade length in seconds.
 * Returns how many cuts it smoothed. Auto ones are marked (xfAuto) so they can be told from yours.
 */
export function smoothCuts(doc, xf = 0.1) {
  if (!(xf > 0)) return 0;
  const FADE = Math.min(0.05, xf / 2);
  let n = 0;
  const media = new Map((doc.media || []).map(m => [m.id, m]));
  const sound = c => { const m = c.type === 'media' && media.get(c.media); return !!m && (m.kind === 'audio' || m.hasAudio); };
  const srcEnd = c => (c.in || 0) + c.duration * (c.speed || 1);
  // auto fades are Reel's own (fadeAutoIn / fadeAutoOut): they're taken back where they're no longer needed
  const setFade = (c, side, on) => {
    const flag = side === 'in' ? 'fadeAutoIn' : 'fadeAutoOut', key = side === 'in' ? 'fadeIn' : 'fadeOut';
    if (on) { if (!(c.audio?.[key] > 0)) { c.audio = { ...(c.audio || {}), [key]: FADE }; c[flag] = true; } }
    else if (c[flag]) { c.audio = { ...(c.audio || {}), [key]: 0 }; delete c[flag]; }
  };
  for (const tr of doc.tracks) {
    if (tr.locked) continue; // a locked track is never changed
    // (1.12) a Character track: its poses swap straight, never with a crossfade (and ones put there before go)
    if (tr.character) { for (const c of doc.clips) if (c.track === tr.id && c.xfAuto) { delete c.xfadeIn; delete c.xfadeOut; delete c.xfAuto; } continue; }
    const list = doc.clips.filter(c => c.track === tr.id && c.type === 'media' && !c.disabled).sort((x, y) => x.start - y.start);
    const wantIn = new Set(), wantOut = new Set(); // decided first, then applied once per clip
    for (let i = 0; i < list.length; i++) {
      const a = list[i], b = list[i + 1], prev = list[i - 1];
      if (prev && clipEnd(prev) < a.start - 1e-3) wantIn.add(a); // after empty space, the sound fades in
      if (!b) continue;
      const touching = Math.abs(clipEnd(a) - b.start) < 1e-3;
      if (!touching) { if (clipEnd(a) < b.start - 1e-3) wantOut.add(a); continue; }
      if (b.hardCut || a.xfadeOut || b.xfadeIn) continue;
      if ((a.transOut && a.transOut.type !== 'none') || (b.transIn && b.transIn.type !== 'none')) continue;
      const continuous = a.media === b.media && (a.speed || 1) === (b.speed || 1) && !a.reversed && !b.reversed && Math.abs(b.in - srcEnd(a)) < 0.02;
      if (continuous) continue;
      const ma = media.get(a.media), mb = media.get(b.media), half = xf / 2;
      const roomA = ma?.kind === 'image' || ((ma?.duration ?? 0) - srcEnd(a)) / (a.speed || 1) >= half - 1e-3;
      const roomB = mb?.kind === 'image' || (b.in || 0) / (b.speed || 1) >= half - 1e-3;
      if (roomA && roomB && Math.min(a.duration, b.duration) > xf * 2) {
        a.xfadeOut = xf; b.xfadeIn = xf; a.xfAuto = true; b.xfAuto = true; n++;
      } else if (sound(a) || sound(b)) {
        wantOut.add(a); wantIn.add(b); n++; // no footage to blend with: tiny fades on the sound so it doesn't click
      }
    }
    for (const c of list) if (sound(c)) { setFade(c, 'in', wantIn.has(c)); setFade(c, 'out', wantOut.has(c)); }
  }
  return n;
}

/** The clip that ends exactly where c starts (side 'start') or starts where c ends ('end'). */
export function neighbour(doc, c, side) {
  return doc.clips.find(o => o !== c && o.track === c.track && (side === 'start' ? Math.abs(clipEnd(o) - c.start) < 1e-3 : Math.abs(o.start - clipEnd(c)) < 1e-3)) || null;
}

/**
 * Rolling edit: moves the cut between `left` and `right` (touching, same track) to time t. The left
 * clip gets longer as the right one gets shorter, so nothing else on the timeline moves.
 */
export function roll(doc, left, right, t) {
  const lm = left.type === 'media' ? mediaById(doc, left.media) : null;
  const rs = right.speed || 1, ls = left.speed || 1;
  let lo = left.start + 0.05, hi = clipEnd(right) - 0.05;
  if (lm && lm.kind !== 'image' && lm.duration) hi = Math.min(hi, left.start + (lm.duration - (left.in || 0)) / ls);
  if (right.type === 'media' && mediaById(doc, right.media)?.kind !== 'image') lo = Math.max(lo, right.start - (right.in || 0) / rs);
  t = clamp(t, lo, hi);
  const d = t - right.start;
  left.duration = t - left.start;
  if (left.retime) setEnd(left, left.duration);
  advanceStart(right, d);
  right.actions = (right.actions || []).map(a => ({ ...a, t: a.t - d })).filter(a => a.t + a.dur > 0);
  if (Math.abs(d) > 1e-9) shiftKeys(right, d, null);
  right.start = t; right.duration -= d;
  return t;
}

/** Colour labels for clips (as in the Clip › Label menu). */
export const LABELS = [['', 'None'], ['red', 'Red'], ['orange', 'Orange'], ['yellow', 'Yellow'], ['green', 'Green'], ['blue', 'Blue'], ['purple', 'Purple'], ['gray', 'Gray']];

// ------------------------------------------------------------------ captions
// doc.captions = [{ id, t, end, text }] on the timeline; doc.captionStyle decides how they look and
// whether they're burned into the picture.
export const CAPTION_STYLE = Object.freeze({ burn: false, font: 'Avenir Next', size: 46, weight: 700, color: '#ffffff', bg: '#000000', bgOpacity: 0.72, pos: 'bottom' });
export function captionAt(doc, t) {
  for (const c of doc.captions || []) if (t >= c.t && t < c.end) return c;
  return null;
}
const pad2 = (n, w = 2) => String(n).padStart(w, '0');
function stamp(t, sep) {
  t = Math.max(0, t);
  const ms = Math.round(t * 1000);
  return `${pad2(Math.floor(ms / 3600000))}:${pad2(Math.floor(ms / 60000) % 60)}:${pad2(Math.floor(ms / 1000) % 60)}${sep}${pad2(ms % 1000, 3)}`;
}
export function toSRT(caps) {
  return [...caps].sort((a, b) => a.t - b.t).map((c, i) => `${i + 1}\n${stamp(c.t, ',')} --> ${stamp(c.end, ',')}\n${String(c.text).trim()}\n`).join('\n');
}
export function toVTT(caps) {
  return 'WEBVTT\n\n' + [...caps].sort((a, b) => a.t - b.t).map(c => `${stamp(c.t, '.')} --> ${stamp(c.end, '.')}\n${String(c.text).trim()}\n`).join('\n');
}
/** Reads SRT or WebVTT text into captions (tags like <i> are dropped). */
export function parseCaptions(text) {
  const out = [];
  const time = s => { const m = /(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})/.exec(s); return m ? (+(m[1] || 0)) * 3600 + +m[2] * 60 + +m[3] + +m[4].padEnd(3, '0') / 1000 : null; };
  for (const block of String(text).replace(/\r/g, '').split(/\n\s*\n/)) {
    const lines = block.split('\n').filter(l => l.trim() !== '');
    const i = lines.findIndex(l => l.includes('-->'));
    if (i < 0) continue;
    const [a, b] = lines[i].split('-->');
    const t = time(a), end = time(b);
    const body = lines.slice(i + 1).join('\n').replace(/<[^>]+>/g, '').trim();
    if (t == null || end == null || !(end > t) || !body) continue;
    out.push({ id: uid('cap'), t, end, text: body.slice(0, 500) });
    if (out.length >= 20000) break;
  }
  return out.sort((x, y) => x.t - y.t);
}

/** Clip ids in the same group as any of `ids` (groups move and select together). */
export function withGroups(doc, ids) {
  const groups = new Set(doc.clips.filter(c => ids.includes(c.id) && c.group).map(c => c.group));
  if (!groups.size) return ids;
  return [...new Set([...ids, ...doc.clips.filter(c => groups.has(c.group)).map(c => c.id)])];
}

/** Trims a clip edge. edge 'start' moves the in point; 'end' changes the duration. */
export function trim(doc, c, edge, t, media, { push = false } = {}) {
  const speed = c.speed || 1;
  if (edge === 'start') {
    const minStart = media && media.kind !== 'image' ? c.start - (c.in || 0) / speed : -Infinity;
    let s = Math.max(t, minStart, 0);
    s = Math.min(s, clipEnd(c) - 0.05);
    // don't overlap the neighbour on the left (push: it may, the caller moves this clip along to make room)
    if (!push) for (const o of doc.clips) if (o !== c && o.track === c.track && clipEnd(o) <= c.start + EPS) s = Math.max(s, clipEnd(o));
    const d = s - c.start;
    advanceStart(c, d);
    c.actions = (c.actions || []).map(a => ({ ...a, t: a.t - d })).filter(a => a.t + a.dur > 0);
    if (Math.abs(d) > 1e-9) shiftKeys(c, d, null);
    if (c.marks) c.marks = c.marks.map(m => m - d).filter(m => m >= 0);
    c.start = s; c.duration -= d;
  } else {
    let e = Math.max(t, c.start + 0.05);
    if (media && media.kind !== 'image' && media.duration) e = Math.min(e, c.start + (media.duration - (c.in || 0)) / speed);
    if (!push) for (const o of doc.clips) if (o !== c && o.track === c.track && o.start >= clipEnd(c) - EPS) e = Math.min(e, o.start);
    setEnd(c, e - c.start);
  }
}

/**
 * Trimming a clip out past the clip next to it (a word cut off by mistake, brought back): the clips that follow move
 * along by as much as it now overlaps them, on its track and its group's (a recording's picture and its sound), and
 * their own groups go with them, so nothing is cut off and everything stays in sync. ids: the clips trimmed; before:
 * where they started and ended before ({ id: { start, end } }); edge 'end' or 'start' (out past the clip before: the
 * trimmed clips and everything after them move right, so the clip before keeps all of itself). Returns the shift.
 */
export function pushAlong(doc, ids, before, edge) {
  const trimmed = ids.map(id => doc.clips.find(k => k.id === id)).filter(Boolean);
  const tracks = new Set(trimmed.map(k => k.track));
  let shift = 0;
  for (const k of trimmed) {
    const b = before[k.id];
    if (edge === 'end') {
      const next = Math.min(...doc.clips.filter(o => !ids.includes(o.id) && o.track === k.track && o.start >= b.end - EPS).map(o => o.start));
      if (isFinite(next)) shift = Math.max(shift, clipEnd(k) - next);
    } else {
      const prev = Math.max(...doc.clips.filter(o => !ids.includes(o.id) && o.track === k.track && clipEnd(o) <= b.start + EPS).map(o => clipEnd(o)));
      if (isFinite(prev)) shift = Math.max(shift, prev - k.start);
    }
  }
  if (shift <= EPS) return 0;
  // from where the trimmed clips ended (or, at the start, from the trimmed clips themselves) onwards
  const from = edge === 'end' ? Math.min(...trimmed.map(k => before[k.id].end)) : Math.min(...trimmed.map(k => before[k.id].start));
  const moving = new Set(edge === 'end' ? [] : ids);
  for (const o of doc.clips) if (!ids.includes(o.id) && tracks.has(o.track) && o.start >= from - EPS) moving.add(o.id);
  for (const id of withGroups(doc, [...moving])) if (!(edge === 'end' && ids.includes(id))) moving.add(id);
  for (const o of doc.clips) if (moving.has(o.id)) o.start += shift;
  return shift;
}

/** Snap a time to nearby edges (clip edges, playhead, markers) within `tol` seconds. */
export function snap(doc, t, tol, ignoreIds = [], extra = []) {
  let best = t, bestD = tol;
  const consider = v => { const d = Math.abs(v - t); if (d < bestD) { bestD = d; best = v; } };
  consider(0);
  for (const c of doc.clips) { if (ignoreIds.includes(c.id)) continue; consider(c.start); consider(clipEnd(c)); }
  for (const m of doc.markers || []) consider(m.t);
  for (const v of extra) consider(v);
  return best;
}

// ------------------------------------------------------------------ undo

export class History {
  constructor(limit = 200) { this.undoStack = []; this.redoStack = []; this.limit = limit; }
  push(doc) {
    this.undoStack.push(JSON.stringify(doc));
    if (this.undoStack.length > this.limit) this.undoStack.shift();
    this.redoStack = [];
  }
  undo(doc) { if (!this.undoStack.length) return null; this.redoStack.push(JSON.stringify(doc)); return JSON.parse(this.undoStack.pop()); }
  redo(doc) { if (!this.redoStack.length) return null; this.undoStack.push(JSON.stringify(doc)); return JSON.parse(this.redoStack.pop()); }
}

/** Fills in anything older documents or hand edits left out. */
/** Drops crossfades whose two clips no longer meet (one was moved, trimmed or deleted). */
export function tidyCrossfades(doc) {
  const by = new Map();
  for (const c of doc.clips) if (c.xfadeIn || c.xfadeOut) by.set(c.track, true);
  if (!by.size) return;
  for (const c of doc.clips) {
    if (c.xfadeIn && !doc.clips.some(o => o !== c && o.track === c.track && Math.abs(clipEnd(o) - c.start) < 1e-3 && o.xfadeOut)) delete c.xfadeIn;
    if (c.xfadeOut && !doc.clips.some(o => o !== c && o.track === c.track && Math.abs(o.start - clipEnd(c)) < 1e-3 && o.xfadeIn)) delete c.xfadeOut;
  }
}

export function normalize(doc) {
  doc.canvas ||= { width: 1920, height: 1080, fps: 30, background: '#000000' };
  doc.media ||= []; doc.clips ||= []; doc.markers ||= []; doc.captions ||= [];
  if (!doc.tracks || !doc.tracks.length) doc.tracks = [{ id: 't1', name: 'Video 1' }];
  // (1.12) poses on a Character track swap straight: automatic crossfades put there before go
  // (1.21) a versus video's tracks (made before they were marked): known by name
  const VSN = { 'Versus · titles': 'titles', 'Versus · score': 'score', 'Versus · spotlight': 'spot' };
  for (const t of doc.tracks) if (!t.versus && VSN[t.name] && doc.versus) t.versus = VSN[t.name];
  const charT = new Set(doc.tracks.filter(t => t.character).map(t => t.id));
  for (const c of doc.clips) if (charT.has(c.track) && c.xfAuto) { delete c.xfadeIn; delete c.xfadeOut; delete c.xfAuto; }
  for (const c of doc.clips) {
    c.props = { ...DEFAULT_PROPS, ...(c.props || {}) };
    if (!Array.isArray(c.props.crop) || c.props.crop.length !== 4) c.props.crop = [0, 0, 0, 0];
    c.actions ||= [];
    c.transIn ||= { type: 'none', dur: 0.5 };
    c.transOut ||= { type: 'none', dur: 0.5 };
    // a time map that doesn't fit the clip any more (or was damaged) is dropped: the clip plays at its average speed
    if (c.retime && !validRetime(c.retime)) delete c.retime;
    else if (c.retime && Math.abs(c.retime[c.retime.length - 1].t - c.duration) > 0.01) c.retime = cutRetime(c.retime, 0, c.duration).pts;
    if (c.retime) c.speed = meanSpeed(c.retime);
    if (c.type === 'media') {
      c.audio = { volume: 1, pan: 0, fadeIn: 0, fadeOut: 0, mute: false, duck: 0, ...(c.audio || {}) };
      if (!Number.isFinite(c.audio.pan)) c.audio.pan = 0; // older projects had no pan (showed as RNaN)
    }
    if (c.type === 'text') c.text = { ...TEXT_DEFAULTS, ...(c.text || {}) };
    if (c.type === 'callout') c.callout = { ...CALLOUT_DEFAULTS, ...(c.callout || {}) };
    if (c.type === 'shape') c.shape = { ...SHAPE_DEFAULTS, ...(c.shape || {}) };
    if (c.type === 'element') c.element = { kind: 'burst', ...(c.element || {}) };
    if (c.type === 'draw') c.draw = { strokes: [], color: '#ff3b30', width: 8, drawOn: 0.8, glow: 0, ...(c.draw || {}) };
    if (c.type === 'media' && c.cursor) c.cursor = { ...CURSOR_DEFAULTS, ...c.cursor };
    if (!doc.tracks.some(t => t.id === c.track)) c.track = doc.tracks[0].id;
  }
  // the mix bus has a limiter by default, so the whole mix never clips (remove or change it in the mixer)
  if (!Array.isArray(doc.mixFx)) doc.mixFx = [{ id: uid('fx'), type: 'limiter', params: {} }];
  tidyCrossfades(doc);
  return doc;
}

/** Display preference: SMPTE timecode (HH:MM:SS:FF) everywhere instead of tenths of a second. */
export const timeFormat = { smpte: false, fps: 30 };
export function fmtTime(t, fps, frames = false) {
  t = Math.max(0, t);
  if (timeFormat.smpte && !frames) { frames = true; fps = timeFormat.fps; }
  fps ||= 30;
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = Math.floor(t % 60);
  const pad = n => String(n).padStart(2, '0');
  const tail = frames ? ':' + pad(Math.floor((t % 1) * fps)) : '.' + String(Math.floor((t % 1) * 10));
  return (h ? h + ':' : '') + pad(m) + ':' + pad(s) + tail;
}

/**
 * A time typed in by hand, read the way the playhead display shows it (1.11): "02:48:21" is 2 min 48 s and frame 21,
 * "1:02:48:21" adds the hour, "2:48" is minutes and seconds, "168" (or "168.5") is seconds, "2:48.5" takes a decimal.
 * Commas and spaces count as colons; a leading + or − moves from `from`. null when it can't be read.
 */
export function parseTimecode(str, fps = 30, from = 0) {
  let s = String(str || '').trim().replace(/[,;\s]+/g, ':').replace(/:+/g, ':').replace(/^:|:$/g, '');
  if (!s) return null;
  let sign = 0;
  if (/^[+\-−]/.test(s)) { sign = s[0] === '+' ? 1 : -1; s = s.slice(1); }
  if (!/^\d+(\.\d+)?(:\d+(\.\d+)?){0,3}$/.test(s)) return null;
  const p = s.split(':').map(Number);
  if (p.slice(0, -1).some(n => !Number.isInteger(n))) return null; // a decimal only in the last part
  let t;
  if (p.length === 1) t = p[0];
  else if (p.length === 2) t = p[0] * 60 + p[1];
  else {
    const f = p[p.length - 1];
    if (!Number.isInteger(f) || f >= Math.max(1, Math.round(fps))) return null; // frames: whole, under a second's worth
    const [h, m, sec] = p.length === 4 ? p : [0, p[0], p[1]];
    t = h * 3600 + m * 60 + sec + f / fps;
  }
  if (!Number.isFinite(t)) return null;
  return Math.max(0, sign ? from + sign * t : t);
}

// ------------------------------------------------------------------ speed
export const SPEED_STEPS = [0.1, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4, 8, 16, 32, 64];
export const SPEED_MIN = 0.05, SPEED_MAX = 100;
/**
 * Plays the same stretch of source at a new speed: the clip gets longer or shorter (anchored at its start, or
 * its end), and its keyframes and actions stretch with it. It never runs into the next clip on its track: when
 * there isn't room, the speed is raised just enough to fit. Returns the speed set.
 */
export function setSpeed(doc, c, sp, anchor = 'start') {
  const old = c.speed || 1, src = c.duration * old;
  sp = clamp(sp, SPEED_MIN, SPEED_MAX);
  let dur = src / sp;
  const others = doc.clips.filter(k => k !== c && k.track === c.track && !(c.audioOnly ^ !!k.audioOnly));
  if (anchor === 'start') {
    const next = others.filter(k => k.start >= c.start + EPS).reduce((m, k) => Math.min(m, k.start), Infinity);
    if (c.start + dur > next + EPS) dur = Math.max(0.05, next - c.start);
  } else {
    const end = c.start + c.duration;
    const prev = others.filter(k => clipEnd(k) <= end - EPS).reduce((m, k) => Math.max(m, clipEnd(k)), 0);
    if (end - dur < prev - EPS) dur = Math.max(0.05, end - prev);
  }
  sp = src / dur;
  const k = dur / c.duration;
  if (c.keys) for (const list of Object.values(c.keys)) for (const key of list) key.t *= k;
  c.actions = (c.actions || []).map(a => ({ ...a, t: a.t * k, dur: a.dur * k }));
  if (c.audio) { c.audio.fadeIn = (c.audio.fadeIn || 0) * k; c.audio.fadeOut = (c.audio.fadeOut || 0) * k; }
  if (anchor === 'end') c.start = c.start + c.duration - dur;
  if (c.retime) { c.retime = scaleRetime(c.retime, dur); c.duration = dur; c.speed = meanSpeed(c.retime); return c.speed; }
  c.duration = dur;
  c.speed = Math.abs(sp - 1) < 1e-4 ? 1 : sp;
  return c.speed;
}

/** The cut transitions: one look applied to both sides of a cut. */
export const CUT_TRANSITIONS = [['zoom-through', 'Zoom through'], ['spin-through', 'Spin through'], ['whip-through', 'Whip through'], ['blur-through', 'Blur through'],
  ['light-leak', 'Light leak'], ['film-burn', 'Film burn'], ['flash-cut', 'Flash'], ['glitch-cut', 'Glitch'], ['shake-cut', 'Shake'],
  ['lens-defocus', 'Lens defocus'], ['exposure-burn', 'Exposure burn'], ['flare-sweep', 'Lens flare sweep'], ['punch-zoom', 'Punch zoom'], ['chroma-split', 'Chromatic split'], ['shutter', 'Radial shutter'],
  ['fast-wipe', 'Fast wipe'], ['glitch-blocks', 'Glitch blocks'], ['warp-zoom', 'Warp zoom'], ['slide-shake', 'Slide + shake'], ['film-burn-vintage', 'Vintage film burn'],
  ['match-move', 'Movement match cut'], ['match-graphic', 'Graphic match cut'], ['vertigo', 'Vertigo ramp'], ['text-reveal', 'Text reveal']];
/** Clips meeting at a cut on one track: [outgoing, incoming] for the cut nearest time t (within `near` s). */
export function cutAt(doc, trackId, t, near = 1.5) {
  const list = clipsOnTrack(doc, trackId).filter(c => c.type !== 'caption');
  let best = null, bd = near;
  for (let i = 0; i + 1 < list.length; i++) {
    const a = list[i], b = list[i + 1], cut = clipEnd(a);
    if (Math.abs(b.start - cut) > 0.05) continue;
    const dd = Math.abs(cut - t); if (dd < bd) { bd = dd; best = [a, b]; }
  }
  return best;
}
/** Every cut on a track (outgoing, incoming pairs). */
export function cutsOn(doc, trackId) {
  const list = clipsOnTrack(doc, trackId).filter(c => c.type !== 'caption'), out = [];
  for (let i = 0; i + 1 < list.length; i++) if (Math.abs(list[i + 1].start - clipEnd(list[i])) <= 0.05) out.push([list[i], list[i + 1]]);
  return out;
}
/** Puts a transition on both sides of a cut (half its length on each). */
export function applyCut(a, b, type, dur = 0.5) {
  // Text reveal: the incoming clip shows through big words that grow until they fill the frame. It needs the
  // outgoing clip to go on playing underneath, so it rides on a crossfade (both clips' handles) of its full length.
  if (type === 'text-reveal') {
    const full = Math.max(0.6, Math.min(Math.max(1.6, dur * 2.5), a.duration, b.duration * 0.9));
    const keep = b.transIn?.type === 'text-reveal' ? b.transIn : {};
    a.transOut = { type: 'none', dur: 0.5 };
    b.transIn = { ...keep, type, dur: full / 2, text: keep.text || 'NEXT' };
    a.xfadeOut = full; b.xfadeIn = full; delete a.xfAuto; delete b.xfAuto;
    return;
  }
  if (OVERLAP_CUTS.has(type)) { // both shots on screen at once: a crossfade of the transition's whole length
    const full = Math.max(0.2, Math.min(Math.max(0.3, dur), a.duration, b.duration * 0.9));
    a.transOut = { type, dur: full / 2 }; b.transIn = { type, dur: full / 2 };
    a.xfadeOut = full; b.xfadeIn = full; delete a.xfAuto; delete b.xfAuto;
    return;
  }
  if (OVERLAP_CUTS.has(b.transIn?.type)) { delete a.xfadeOut; delete b.xfadeIn; } // its crossfade goes with it
  const half = Math.max(0.08, Math.min(dur / 2, a.duration / 2, b.duration / 2));
  a.transOut = { type, dur: half }; b.transIn = { type, dur: half };
}

/**
 * Turns overlapping clips on one track into a crossfade at the middle of the overlap: the first ends there,
 * the second starts there (trimmed from the front), and both keep the overlap as handles. Returns how many
 * it joined. clips: one track's clips (Reel clips: start, duration, in, speed, actions, keys).
 */
export function crossfadeOverlaps(clips) {
  const list = [...clips].sort((a, b) => a.start - b.start);
  let n = 0;
  for (let i = 0; i + 1 < list.length; i++) {
    const a = list[i], b = list[i + 1], ov = clipEnd(a) - b.start;
    if (!(ov > 0.01) || b.start <= a.start + 0.05 || clipEnd(b) <= clipEnd(a) + 0.05) continue;
    const mid = b.start + ov / 2, dt = mid - b.start;
    // a moving transition (push, slide, zoom…) becomes the same transition at the cut, half on each side
    const kind = b.transIn?.type && !['none', 'fade', 'dissolve', 'crossfade'].includes(b.transIn.type) ? b.transIn.type : null;
    setEnd(a, mid - a.start);
    advanceStart(b, dt); b.start = mid; b.duration -= dt;
    b.actions = (b.actions || []).map(x => ({ ...x, t: x.t - dt })).filter(x => x.t + (x.dur || 0) > 0).map(x => (x.t < 0 ? { ...x, dur: (x.dur || 0) + x.t, t: 0 } : x));
    if (b.keys) shiftKeys(b, dt, null);
    // the outgoing clip keeps its keyframes past the cut: its handle still uses them
    if (kind) { a.transOut = { type: kind, dur: ov / 2 }; b.transIn = { type: kind, dur: ov / 2 }; n++; continue; }
    a.xfadeOut = ov; b.xfadeIn = ov;
    if (['fade', 'dissolve', 'crossfade'].includes(a.transOut?.type)) a.transOut = null;
    if (['fade', 'dissolve', 'crossfade'].includes(b.transIn?.type)) b.transIn = null;
    n++;
  }
  return n;
}

/**
 * Projects imported before crossfades existed put ScreenFlow's cross-transitions on extra "(overlap)" tracks.
 * Moves those clips back onto the track below as crossfades and removes the emptied tracks.
 */
export function mergeOverlapTracks(doc) {
  let moved = 0;
  for (let i = 0; i < doc.tracks.length; i++) {
    const t = doc.tracks[i];
    if (!/\(overlap\)\s*$/.test(t.name || '')) continue;
    const base = doc.tracks.slice(i + 1).find(x => !/\(overlap\)/.test(x.name || ''));
    if (!base) continue;
    for (const c of doc.clips.filter(x => x.track === t.id)) {
      const others = doc.clips.filter(x => x.track === base.id);
      // it may overlap at most the clip it fades from and the one it hands over to
      const hits = others.filter(o => o.start < clipEnd(c) - 0.01 && clipEnd(o) > c.start + 0.01);
      if (hits.some(o => o.start >= c.start - 0.01 && clipEnd(o) <= clipEnd(c) + 0.01)) continue; // fully covered: leave it
      c.track = base.id;
      crossfadeOverlaps(doc.clips.filter(x => x.track === base.id));
      moved++;
    }
  }
  const used = new Set(doc.clips.map(c => c.track));
  doc.tracks = doc.tracks.filter(t => !/\(overlap\)\s*$/.test(t.name || '') || used.has(t.id));
  return moved;
}

/**
 * Fillers stay with the recording they were marked on: each keeps its place in its clip's source (s0–s1), so
 * moving, trimming or re-timing the clip carries it along. If the clip was split, the part holding that source
 * time takes it; a filler whose sound is no longer on the timeline goes.
 */
export function followFillers(doc) {
  if (!doc.fillers?.length) return;
  const holds = (c, f) => c.type === 'media' && c.media === f.media && (c.in || 0) <= f.s0 + 1e-6 && f.s0 < (c.in || 0) + c.duration * (c.speed || 1) - 1e-6;
  doc.fillers = doc.fillers.filter(f => {
    if (f.clip == null || f.s0 == null) return true; // marked before fillers followed clips: left where it is
    let c = doc.clips.find(x => x.id === f.clip);
    if (!c || !holds(c, f)) c = doc.clips.find(x => x.track === f.track && holds(x, f)) || doc.clips.find(x => holds(x, f));
    if (!c) return false;
    const sp = c.speed || 1, at = s => c.start + (s - (c.in || 0)) / sp;
    f.clip = c.id; f.track = c.track; f.t0 = at(f.s0); f.t1 = Math.min(at(f.s1), c.start + c.duration);
    return f.t1 - f.t0 > 0.02;
  });
  if (!doc.fillers.length) delete doc.fillers;
}

/**
 * (1.23) A versus piece you trimmed on the timeline: its new length is kept (the next build uses it, so it doesn't
 * snap back), and the animation plays out in the new length. The intro (or weigh-in) is the start of the sequence:
 * shorter or longer, everything after it follows (no gap of black, nothing run over). `was` is its {start, end}
 * before the trim; `starts` the clips' starts before (a trim out past the next clip pushed some along: undone first).
 * Returns how far everything after moved (0 for the other pieces).
 */
export function versusTrimmed(doc, c, edge, was, starts = null) {
  if (!c?.versus || !was) return 0;
  const k = c.element?.kind, intro = k === 'cmpVs' || k === 'vsWeighIn';
  const cfg = [...(doc.versusList || []), doc.versus].find(v => v && v.id === c.versus);
  let shift = 0;
  if (intro) {
    if (starts) for (const o of doc.clips) if (o !== c && starts.has(o.id)) o.start = starts.get(o.id);
    const len = c.duration;
    c.start = was.start; // the intro keeps where it starts; its end moves
    shift = was.start + len - was.end;
    if (Math.abs(shift) > 1e-6) {
      const at = was.end;
      for (const o of doc.clips) if (o !== c && o.start >= at - 0.02 && !trackLocked(doc, o.track)) o.start = Math.max(0, o.start + shift);
      for (const l of doc.labels || []) if (l.t0 >= at - 0.02) { l.t0 += shift; l.t1 += shift; }
      if (doc.range) { if (doc.range.in >= at - 0.02) doc.range.in += shift; if (doc.range.out > at - 0.02) doc.range.out += shift; }
      shiftAfter(doc, at, shift);
    }
  }
  if (cfg && c.name) cfg.lens = { ...(cfg.lens || {}), [c.name]: { d: +c.duration.toFixed(3), end: edge === 'start' && !intro } };
  return shift;
}

/**
 * (1.23) OPEN A GAP: everything from `t` on moves `gap` seconds later, so something can go in at t (a round you
 * recorded separately, a clip). Clips across t are cut there first; sections across t end at t (their rest moves on
 * as a section of its own, the same name; a ⚔ round's rest is left out of the rounds). Markers and the Out point
 * move with the edit. Clips on locked tracks, and versus graphics (they're rebuilt from the rounds), stay put.
 * Returns the ids of the clips that moved.
 */
export function openGap(doc, t, gap) {
  if (!(gap > 0)) return [];
  const locked = new Set((doc.tracks || []).filter(tr => tr.locked).map(tr => tr.id));
  const movable = c => !c.versus && !locked.has(c.track);
  split(doc, t, doc.clips.filter(c => movable(c) && c.start < t - 0.02 && clipEnd(c) > t + 0.02).map(c => c.id));
  const moved = [];
  for (const c of doc.clips) if (movable(c) && c.start >= t - 0.02) { c.start += gap; moved.push(c.id); }
  const more = [];
  for (const l of doc.labels || []) {
    if (l.t0 >= t - 0.02) { l.t0 += gap; l.t1 += gap; continue; }
    if (l.t1 > t + 0.02) {
      if (!l.vs && l.t1 - t > 0.5) more.push({ ...l, id: uid('lb'), t0: t + gap, t1: l.t1 + gap, recording: undefined });
      l.t1 = t;
    }
  }
  if (more.length) (doc.labels ||= []).push(...more);
  if (doc.labels) doc.labels = doc.labels.filter(l => l.t1 - l.t0 > 0.05).sort((a, b) => a.t0 - b.t0);
  for (const m of doc.markers || []) if (m.t >= t - 0.02) m.t += gap;
  if (doc.range && doc.range.out > t) doc.range.out += gap;
  return moved;
}
