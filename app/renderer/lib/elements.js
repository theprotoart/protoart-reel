import { EXTRA_ELEMENTS } from './extras.js';
import { VS_EXTRAS } from './vsextras.js';
// Animated graphic elements (Reel's own designs): lower thirds, call-out labels, bursts, rings, hand-drawn
// circles and arrows, underlines, check / cross marks, sparkles, confetti, a subscribe button, counters, a
// progress bar, speech bubbles and emoji pops. Each animates itself in and out; colours and text are
// editable. Drawn around the clip's position, sized by its scale (1 = designed for a 1080-high frame).

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const easeOut = k => 1 - (1 - k) ** 3;
const easeInOut = k => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
const back = k => { const c = 1.7; return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2; };
const elastic = k => (k <= 0 ? 0 : k >= 1 ? 1 : 2 ** (-10 * k) * Math.sin((k * 10 - 0.75) * (2 * Math.PI) / 3) + 1);
/** #rrggbb with an alpha, as rgba(). */
const hexAlpha = (h, a) => { const n = parseInt(String(h || '#000').replace('#', '').slice(0, 6), 16) || 0; return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };
/** A visualizer's loudness (0..1) at element time t, from its sound envelope (25 per second), smoothed. */
const VIZ_RATE = 25;
function vizLevel(e, t) {
  const env = e.env || [];
  if (!env.length) return 0.35 + 0.25 * Math.sin(t * 6) * Math.sin(t * 2.3); // no sound measured yet: a gentle idle
  const f = Math.max(0, t) * VIZ_RATE, i = Math.floor(f), u = f - i;
  const a = env[Math.min(env.length - 1, i)] || 0, b = env[Math.min(env.length - 1, i + 1)] || 0;
  return Math.min(1, a + (b - a) * u);
}
export { VIZ_RATE };
/** Motion backgrounds draw with the pictures (under the video), not on top like the other elements. */
export const isBackgroundElement = el => ELEMENTS[el?.kind]?.group === 'Backgrounds';
const rnd = (i, s) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
/** in-progress (0..1 over `len` s from the start) and out-progress (1..0 over the last `out` s). */
const io = (t, d, len = 0.6, out = 0.4) => [clamp(t / len, 0, 1), clamp((d - t) / out, 0, 1)];
const font = (w, size, fam = 'Avenir Next, Helvetica Neue, sans-serif') => `${w} ${size}px ${fam}`;

function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }

/** The arrow pointer that comes in and clicks (tip at px, py). */
function pointer(ctx, px, py, down = false) {
  ctx.save(); ctx.translate(px, py); if (down) ctx.scale(0.9, 0.9);
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 60); ctx.lineTo(16, 46); ctx.lineTo(28, 72); ctx.lineTo(38, 66); ctx.lineTo(26, 42); ctx.lineTo(46, 42); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}
const EMOJI = size => `${size}px Apple Color Emoji, Segoe UI Emoji, sans-serif`;
/** A rounded pill with a label (optionally an emoji in front), centred at x, y. */
function pill(ctx, x, y, w, h, fill, ink, text, emoji = '', size = 44) {
  ctx.fillStyle = fill; roundRect(ctx, x - w / 2, y - h / 2, w, h, h / 2); ctx.fill();
  ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
  if (emoji) {
    ctx.font = font(800, size); const tw = ctx.measureText(text).width, ew = size * 1.15, gap = text ? 12 : 0;
    const x0 = x - (tw + ew + gap) / 2;
    ctx.font = EMOJI(size); ctx.textAlign = 'left'; ctx.fillText(emoji, x0, y + 2);
    ctx.fillStyle = ink; ctx.font = font(800, size); ctx.fillText(text, x0 + ew + gap, y + 2);
  } else { ctx.fillStyle = ink; ctx.font = font(800, size); ctx.fillText(text, x, y + 2); }
}

/**
 * The number counter's figure at progress k (0…1), read the way people type numbers: 2.84K, 1.2M, 3B, $1,500, 98%,
 * +312, 4.5 stars. It counts the real amount up (0 … 999, then 1.00K … 2.84K) and lands on exactly what was typed.
 */
export function counterText(text, k) {
  const typed = String(text ?? '').trim();
  const m = /^(\D*?)(-?(?:\d[\d,]*(?:\.\d+)?|\.\d+))(\s*)([kmb](?![a-z]))?(.*)$/i.exec(typed);
  if (!m || k >= 1) return typed;
  const [, pre, num, gap, unit = '', post] = m;
  const dec = (num.split('.')[1] || '').length, upper = unit === unit.toUpperCase();
  const mul = { k: 1e3, m: 1e6, b: 1e9 }[unit.toLowerCase()] || 1;
  const v = parseFloat(num.replace(/,/g, '')) * mul * k, a = Math.abs(v);
  const tail = unit ? post : gap + post;
  if (mul > 1) {
    // on the way up it says it the short way, in the biggest unit it has reached: 852 → 1.42K, 360K → 1.1M
    for (const [u, um] of [['b', 1e9], ['m', 1e6], ['k', 1e3]]) {
      if (um > mul || a < um) continue;
      const s = um === mul ? (v / um).toFixed(dec) : String(Math.round(v / um));
      return `${pre}${s}${gap}${upper ? u.toUpperCase() : u}${post}`;
    }
    return `${pre}${Math.round(v)}${tail}`;
  }
  const shown = /,/.test(num) ? v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) : v.toFixed(dec);
  return `${pre}${shown}${tail}`;
}


// ---------------------------------------------------------------- the comparison pack's pieces (1.21)
/** A picture's width ÷ height (1.6 with none yet). */
const aspectOf = pic => { const w = pic?.width || pic?.naturalWidth, h = pic?.height || pic?.naturalHeight; return w && h ? w / h : 1.6; };
/** A picture filling a rounded box (cropped to fit), or, with none yet, a soft panel with a letter. */
// (1.21) how each picture sits in its box: the element being drawn and which of its slots each picture came from, so
// a slot's own fit ('auto' | 'fit' | 'fill', key + 'Fit') and size (key + 'Zoom', 1 = as fitted) apply
let picEl = null, picKeys = new Map();
const seeThrough = new WeakMap();
/** True when a picture's corners are see-through (a logo or an app icon): it's shown whole, not cropped. */
function cornersClear(pic) {
  if (seeThrough.has(pic)) return seeThrough.get(pic);
  let v = false;
  try {
    const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(8, 8) : Object.assign(document.createElement('canvas'), { width: 8, height: 8 });
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(pic, 0, 0, 8, 8);
    const px = g.getImageData(0, 0, 8, 8).data, a = i => px[i * 4 + 3];
    v = [0, 7, 56, 63].filter(i => a(i) < 40).length >= 3;
  } catch { /* can't look: treat as a photo */ }
  seeThrough.set(pic, v); return v;
}
/** How a picture fills a w×h box: 'fill' crops to cover it, 'fit' shows it whole; 'auto' picks (exported for tests). */
export function picFit(mode, iw, ih, w, h, clear = false) {
  if (mode === 'fit' || mode === 'fill') return mode;
  if (clear) return 'fit';
  const ra = iw / ih, rb = w / h;
  return Math.max(ra / rb, rb / ra) > 1.3 ? 'fit' : 'fill';
}
function picBox(ctx, pic, x, y, w, h, r, letter, accent) {
  ctx.save(); roundRect(ctx, x, y, w, h, r); ctx.clip();
  const back = () => { const g = ctx.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, '#2a2d35'); g.addColorStop(1, '#14161b'); ctx.fillStyle = g; ctx.fillRect(x, y, w, h); };
  if (pic) {
    const key = picKeys.get(pic), mode = key && picEl ? picEl[key + 'Fit'] : '', zoom = clamp(Number(key && picEl ? picEl[key + 'Zoom'] : 1) || 1, 0.2, 4);
    const iw = pic.width || pic.naturalWidth, ih = pic.height || pic.naturalHeight;
    const clear = mode !== 'fill' && mode !== 'fit' ? cornersClear(pic) : false;
    const how = picFit(mode || 'auto', iw, ih, w, h, clear);
    const sc = (how === 'fill' ? Math.max(w / iw, h / ih) : Math.min(w / iw, h / ih) * (clear ? 0.86 : 1)) * zoom;
    if (how === 'fit' || zoom < 1) back();
    ctx.drawImage(pic, x + (w - iw * sc) / 2, y + (h - ih * sc) / 2, iw * sc, ih * sc);
  } else {
    back();
    ctx.fillStyle = hexAlpha(accent, 0.55); ctx.font = font(900, Math.min(w, h) * 0.32); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(letter, x + w / 2, y + h / 2);
  }
  ctx.restore();
}
/** A label in a pill, centred at x, y; its width follows the words. */
function tag(ctx, text, x, y, fill, ink, size = 38) {
  if (!text) return;
  ctx.font = font(800, size); const w = ctx.measureText(text).width + size * 1.2, h = size * 1.6;
  ctx.fillStyle = fill; roundRect(ctx, x - w / 2, y - h / 2, w, h, h / 2); ctx.fill();
  ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y + 2);
}
/** A heading over a comparison, coming down into place. */
function heading(ctx, text, y, k, color) {
  if (!text) return;
  ctx.save(); ctx.globalAlpha *= k; ctx.fillStyle = color; ctx.font = font(900, 64); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 18; ctx.fillText(text, 0, y - (1 - k) * 30, 1700); ctx.restore();
}
/** Which box is the winner: a number from 1, or a caption ending in * (taken off when shown). */
const winnerOf = (e, n) => { const w = parseInt(e.win, 10); if (w >= 1 && w <= n) return w - 1; for (let i = 0; i < n; i++) if (/\*\s*$/.test(e['cap' + (i + 1)] || '')) return i; return -1; };
const unstar = s => String(s || '').replace(/\s*\*\s*$/, '');
/** Two to four pictures side by side (or two over two), each with its label, a heading over them, the winner lit. */
function compareN(ctx, e, t, d, img, n, rows = 1) {
  const [ki, ko] = io(t, d, 0.7, 0.45), o = easeInOut(ko);
  const pics = Array.from({ length: n }, (_, i) => img && img(e['img' + (i + 1)]));
  const cols = Math.ceil(n / rows), gap = 44, top = e.text ? 80 : 0, capH = 96;
  const asp = clamp(aspectOf(pics.find(Boolean)), 0.5, 2.4);
  let w = (1760 - gap * (cols - 1)) / cols, h = w / asp;
  const maxH = ((rows > 1 ? 1060 : 900) - top - rows * capH - gap * (rows - 1)) / rows;
  if (h > maxH) { h = maxH; w = h * asp; }
  const totalH = top + rows * (h + capH) + gap * (rows - 1), y0 = -totalH / 2;
  heading(ctx, e.text, y0 + 30, easeOut(clamp(t / 0.5, 0, 1)) * o, e.color);
  const win = winnerOf(e, n);
  for (let i = 0; i < n; i++) {
    const c = i % cols, r = Math.floor(i / cols);
    const x = -((cols * w + gap * (cols - 1)) / 2) + c * (w + gap), y = y0 + top + r * (h + capH + gap);
    const k = back(clamp((t - 0.15 - i * 0.16) / 0.55, 0, 1)) * o;
    ctx.save(); ctx.globalAlpha *= clamp(k, 0, 1);
    ctx.translate(x + w / 2, y + h / 2 + (1 - k) * 60); ctx.scale(0.85 + 0.15 * k, 0.85 + 0.15 * k);
    ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 12;
    ctx.fillStyle = '#000'; roundRect(ctx, -w / 2, -h / 2, w, h, 22); ctx.fill(); ctx.shadowColor = 'transparent';
    picBox(ctx, pics[i], -w / 2, -h / 2, w, h, 22, 'ABCD'[i], e.accent);
    // the winner: a ring of the accent colour that draws itself round, after the others are in
    const lit = i === win ? easeOut(clamp((t - 0.9 - n * 0.16) / 0.5, 0, 1)) : 0;
    if (lit > 0) { ctx.strokeStyle = e.accent; ctx.lineWidth = 10; ctx.setLineDash([2 * (w + h) * lit, 99999]); roundRect(ctx, -w / 2 - 8, -h / 2 - 8, w + 16, h + 16, 28); ctx.stroke(); ctx.setLineDash([]); }
    const cap = unstar(e['cap' + (i + 1)]);
    const kc = easeOut(clamp((t - 0.45 - i * 0.16) / 0.4, 0, 1));
    ctx.globalAlpha *= kc;
    tag(ctx, cap, 0, h / 2 + capH / 2 + 4 + (1 - kc) * 20, i === win && lit > 0.5 ? e.accent : 'rgba(18,18,20,.9)', i === win && lit > 0.5 ? '#111' : e.color, rows > 1 ? 40 : 46);
    if (i === win && lit > 0) { ctx.globalAlpha = lit * o; ctx.font = EMOJI(64); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('👑', w / 2 - 34, -h / 2 - 6 - (1 - lit) * 30); }
    ctx.restore();
  }
}
/** A crown, centred at 0,0, w wide. */
function crown(ctx, w, fill) {
  const h = w * 0.62;
  ctx.fillStyle = fill; ctx.beginPath();
  ctx.moveTo(-w / 2, h / 2); ctx.lineTo(-w / 2, -h / 6); ctx.lineTo(-w / 4, h / 10); ctx.lineTo(0, -h / 2); ctx.lineTo(w / 4, h / 10); ctx.lineTo(w / 2, -h / 6); ctx.lineTo(w / 2, h / 2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  for (const [x, y] of [[-w / 2, -h / 6], [0, -h / 2], [w / 2, -h / 6]]) { ctx.beginPath(); ctx.arc(x, y, w * 0.07, 0, Math.PI * 2); ctx.fill(); }
}
/** Lines of a list box: one item a line, blank lines left out. */
const listOf = (s, max = 8) => String(s || '').split('\n').map(x => x.trim()).filter(Boolean).slice(0, max);

// ---------------------------------------------------------------- (1.22) the versus video's arcade look
// Fighting-game title screen energy, drawn from scratch: lettering with a hot gradient, a thick outline and a deep
// extrusion, slanted; sunbursts, speed lines, white flashes, crackling bolts and sparks. Used when an element's
// look is 'arcade' (the versus video sets it; Clean is the plain look).
const ARC_FONT = 'Impact, "Arial Black", "Avenir Next Condensed", sans-serif';
const FIRE = ['#fffbe6', '#ffe14a', '#ff9a1a', '#e8361a'];
const ICE = ['#ffffff', '#bfe9ff', '#5fb4ff', '#2a56d8'];
/** Big slanted lettering: an extruded shadow, a thick dark outline, a gradient face and a thin bright rim. */
function arcadeText(ctx, str, x, y, size, o = {}) {
  const s = String(str ?? ''), cols = o.fill || FIRE, depth = o.depth ?? size * 0.09, skew = o.skew ?? -0.2, maxW = o.maxW || 1e9;
  ctx.save(); ctx.translate(x, y); ctx.transform(1, 0, skew, 1, 0, 0);
  let fs = size; ctx.font = font(900, fs, ARC_FONT);
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${Math.round(fs * (o.spacing ?? 0.02))}px`;
  while (fs > 12 && ctx.measureText(s).width > maxW) { fs -= 2; ctx.font = font(900, fs, ARC_FONT); }
  const k = fs / size;
  ctx.textAlign = o.align || 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  const dark = o.dark || '#1b0703';
  for (let i = Math.round(depth * k); i > 0; i -= 2) { ctx.fillStyle = i > depth * k * 0.5 ? dark : hexAlpha(dark, 0.9); ctx.fillText(s, i * 0.7, i); } // the extrusion
  ctx.strokeStyle = dark; ctx.lineWidth = Math.max(4, fs * 0.16); ctx.strokeText(s, 0, 0);
  const g = ctx.createLinearGradient(0, -fs * 0.45, 0, fs * 0.45);
  cols.forEach((c, i) => g.addColorStop(i / (cols.length - 1), c));
  ctx.fillStyle = g; ctx.fillText(s, 0, 0);
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = Math.max(1.5, fs * 0.025); ctx.strokeText(s, 0, -fs * 0.02);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  ctx.restore();
}
/** Rays turning round the middle, in two colours. */
function sunburst(ctx, r, n, rot, a, b) {
  ctx.save(); ctx.rotate(rot);
  for (let i = 0; i < n; i++) { ctx.fillStyle = i % 2 ? a : b; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r, i / n * Math.PI * 2, (i + 1) / n * Math.PI * 2); ctx.closePath(); ctx.fill(); }
  ctx.restore();
}
/** Horizontal streaks rushing past (dir 1: to the right). */
function speedLines(ctx, t, W, H, col, seed = 1, dir = 1, n = 26) {
  ctx.save(); ctx.strokeStyle = col; ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const y = (rnd(i, seed) - 0.5) * H, len = 160 + rnd(i, seed + 2) * 520, sp = 2600 + rnd(i, seed + 3) * 2600;
    const x = (((rnd(i, seed + 1) * (W + len) + t * sp) % (W + len)) - W / 2 - len / 2) * dir;
    ctx.globalAlpha = 0.25 + rnd(i, seed + 4) * 0.55; ctx.lineWidth = 2 + rnd(i, seed + 5) * 6;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - len * dir, y); ctx.stroke();
  }
  ctx.restore();
}
/** A jagged bolt from (x0, y0) to (x1, y1) that re-forks every few frames. */
function bolt(ctx, x0, y0, x1, y1, t, seed, col, w = 6) {
  const f = Math.floor(t * 18), n = 9;
  ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.shadowColor = col; ctx.shadowBlur = 24;
  ctx.beginPath(); ctx.moveTo(x0, y0);
  for (let i = 1; i < n; i++) { const k = i / n, j = (rnd(i + f * 13, seed) - 0.5) * 90; ctx.lineTo(x0 + (x1 - x0) * k + j * 0.6, y0 + (y1 - y0) * k + j); }
  ctx.lineTo(x1, y1); ctx.stroke();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = w * 0.35; ctx.shadowBlur = 0; ctx.stroke();
  ctx.restore();
}
/** Sparks flying out from the middle, k 0..1. */
function sparks(ctx, k, n, r, cols, seed = 3) {
  if (k <= 0 || k >= 1) return;
  ctx.save();
  for (let i = 0; i < n; i++) {
    const a = rnd(i, seed) * Math.PI * 2, d = r * (0.3 + rnd(i, seed + 1) * 0.9) * easeOut(k), l = 20 + rnd(i, seed + 2) * 50;
    ctx.strokeStyle = cols[i % cols.length]; ctx.globalAlpha = 1 - k; ctx.lineWidth = 3 + rnd(i, seed + 3) * 5;
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * d, Math.sin(a) * d); ctx.lineTo(Math.cos(a) * (d + l), Math.sin(a) * (d + l)); ctx.stroke();
  }
  ctx.restore();
}
/** A white flash over everything, fading over len seconds from t0. */
function flash(ctx, t, t0, len = 0.25, W = 1920, H = 1080) {
  const k = (t - t0) / len; if (k < 0 || k >= 1) return;
  ctx.save(); ctx.fillStyle = `rgba(255,255,255,${(1 - k) ** 2 * 0.7})`; ctx.fillRect(-W, -H, W * 2, H * 2); ctx.restore();
}
/** A slanted plate (parallelogram) w×h centred at x, y. */
function plate(ctx, x, y, w, h, fill, slant = 0.25) {
  const s = h * slant;
  ctx.beginPath(); ctx.moveTo(x - w / 2 + s, y - h / 2); ctx.lineTo(x + w / 2 + s, y - h / 2); ctx.lineTo(x + w / 2 - s, y + h / 2); ctx.lineTo(x - w / 2 - s, y + h / 2); ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
}
/** A shake offset that dies away over len seconds from t0. */
const shakeAt = (t, t0, amp = 22, len = 0.35) => { const k = (t - t0) / len; return k < 0 || k > 1 ? [0, 0] : [Math.sin(t * 97) * amp * (1 - k), Math.cos(t * 83) * amp * 0.6 * (1 - k)]; };
/** Old screen lines over the frame. */
function scanlines(ctx, W, H, a = 0.12) { ctx.save(); ctx.fillStyle = `rgba(0,0,0,${a})`; for (let y = -H / 2; y < H / 2; y += 6) ctx.fillRect(-W / 2, y, W, 2); ctx.restore(); }

/** A small slanted portrait frame (a side's picture) w×h centred at 0, 0, in its colour. */
function portrait(ctx, pic, w, h, col, letter) {
  const sl = w * 0.12, path = () => { ctx.beginPath(); ctx.moveTo(-w / 2 + sl, -h / 2); ctx.lineTo(w / 2 + sl, -h / 2); ctx.lineTo(w / 2 - sl, h / 2); ctx.lineTo(-w / 2 - sl, h / 2); ctx.closePath(); };
  path(); ctx.fillStyle = '#000'; ctx.fill();
  ctx.save(); path(); ctx.clip(); picBox(ctx, pic, -w / 2 - sl, -h / 2, w + sl * 2, h, 0, letter, '#ffffff'); ctx.restore();
  path(); ctx.lineJoin = 'round'; ctx.strokeStyle = '#000'; ctx.lineWidth = Math.max(8, w * 0.07); ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = Math.max(4, w * 0.035); ctx.stroke();
}

/** The intro: the two sides slam in on a split sunburst, a flash, VS crashes down with bolts and sparks. */
function arcadeVs(ctx, e, t, d, img, W = 1920, H = 1080) {
  const colA = e.colA || '#2a7cff', colB = e.colB || e.accent || '#ff3b30';
  const out = clamp((d - t) / 0.35, 0, 1), o = easeInOut(out);
  const [sx, sy] = shakeAt(t, 0.42, 26, 0.4);
  ctx.save(); ctx.globalAlpha *= o; ctx.translate(sx, sy);
  // the split background: each side's colour, a turning sunburst, speed lines towards the middle
  ctx.save(); ctx.beginPath(); ctx.rect(-W / 2 - 40, -H / 2 - 40, W + 80, H + 80); ctx.clip();
  ctx.fillStyle = '#07060c'; ctx.fillRect(-W / 2 - 40, -H / 2 - 40, W + 80, H + 80);
  const half = (sgn, col) => {
    ctx.save(); ctx.beginPath();
    if (sgn < 0) { ctx.moveTo(-W, -H); ctx.lineTo(120, -H); ctx.lineTo(-120, H); ctx.lineTo(-W, H); } else { ctx.moveTo(120, -H); ctx.lineTo(W, -H); ctx.lineTo(W, H); ctx.lineTo(-120, H); }
    ctx.closePath(); ctx.clip();
    const g = ctx.createRadialGradient(sgn * 480, 0, 40, sgn * 480, 0, 1100); g.addColorStop(0, hexAlpha(col, 0.95)); g.addColorStop(1, '#05040a'); ctx.fillStyle = g; ctx.fillRect(-W, -H, W * 2, H * 2);
    ctx.globalAlpha *= 0.22; ctx.translate(sgn * 480, 0); sunburst(ctx, 1600, 28, t * 0.35 * sgn, '#ffffff', 'rgba(255,255,255,0)'); ctx.restore();
  };
  half(-1, colA); half(1, colB);
  speedLines(ctx, t, W, H, 'rgba(255,255,255,.7)', 7, 1, 14); speedLines(ctx, t + 3, W, H, 'rgba(255,255,255,.7)', 9, -1, 14);
  // the diagonal seam, lit
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 10; ctx.shadowColor = '#fff'; ctx.shadowBlur = 30; ctx.beginPath(); ctx.moveTo(120, -H); ctx.lineTo(-120, H); ctx.stroke(); ctx.shadowBlur = 0;
  ctx.restore();
  // the fighters: framed portraits slamming in from each side, slanted
  const pics = [img && img(e.img1), img && img(e.img2)];
  const side = (i, sgn, col) => {
    const k = easeOut(clamp((t - i * 0.06) / 0.38, 0, 1)), PW = 640, PH = 500, x = sgn * (470 + (1 - k) * 1500), y = -40;
    ctx.save(); ctx.translate(x, y); ctx.rotate(sgn * -0.05);
    const path = () => { ctx.beginPath(); ctx.moveTo(-PW / 2 + 40, -PH / 2); ctx.lineTo(PW / 2 + 40, -PH / 2); ctx.lineTo(PW / 2 - 40, PH / 2); ctx.lineTo(-PW / 2 - 40, PH / 2); ctx.closePath(); };
    ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18; path(); ctx.fillStyle = '#000'; ctx.fill(); ctx.shadowColor = 'transparent';
    ctx.save(); path(); ctx.clip(); picBox(ctx, pics[i], -PW / 2 - 40, -PH / 2, PW + 80, PH, 0, i ? 'B' : 'A', '#ffffff');
    const gl = ctx.createLinearGradient(0, -PH / 2, 0, PH / 2); gl.addColorStop(0, 'rgba(255,255,255,.18)'); gl.addColorStop(0.5, 'rgba(255,255,255,0)'); gl.addColorStop(1, hexAlpha(col, 0.35)); ctx.fillStyle = gl; ctx.fillRect(-PW, -PH, PW * 2, PH * 2);
    ctx.restore();
    path(); ctx.lineJoin = 'round'; ctx.strokeStyle = '#000'; ctx.lineWidth = 22; ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = 12; ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
    // the name on a plate, sliding in under it
    const n = easeOut(clamp((t - 0.6 - i * 0.1) / 0.3, 0, 1));
    if (n > 0) { ctx.save(); ctx.globalAlpha *= n; ctx.translate(x + sgn * (1 - n) * 200, 290);
      plate(ctx, 0, 0, 600, 96, '#000', 0.3); plate(ctx, 0, 0, 580, 80, col, 0.3);
      arcadeText(ctx, String(e['cap' + (i + 1)] || '').toUpperCase(), 0, 2, 62, { maxW: 540, depth: 5 }); ctx.restore(); }
  };
  side(0, -1, colA); side(1, 1, colB);
  // VS: crashes down huge, lands with a flash, bolts and sparks; then breathes
  if (t > 0.3) {
    const v = clamp((t - 0.3) / 0.22, 0, 1), sc = (1 + (1 - easeOut(v)) * 3.2) * (1 + 0.04 * Math.sin(t * 9) * (t > 0.7 ? 1 : 0));
    ctx.save(); ctx.translate(0, -10); ctx.scale(sc, sc); ctx.globalAlpha *= v;
    if (t > 0.5) { ctx.save(); ctx.globalAlpha *= 0.85; for (let b = 0; b < 3; b++) bolt(ctx, -170 + b * 40, -150, 150 - b * 50, 150, t, b + 1, b % 2 ? '#ffe14a' : '#9fd8ff', 7); ctx.restore(); }
    arcadeText(ctx, 'VS', 0, 0, 330, { depth: 30, skew: -0.16, spacing: -0.04 });
    ctx.restore();
    sparks(ctx, clamp((t - 0.48) / 0.6, 0, 1), 40, 520, ['#fff', '#ffe14a', '#ff9a1a']);
  }
  flash(ctx, t, 0.48, 0.3, W, H);
  // the tagline, blinking like an attract screen
  if (e.text && t > 1.0 && Math.floor(t * 2.6) % 2 === 0) arcadeText(ctx, String(e.text).toUpperCase(), 0, 455, 54, { fill: ['#ffffff', '#ffe9a8'], depth: 4, maxW: 1500, skew: 0 });
  scanlines(ctx, W, H, 0.1);
  ctx.restore();
}

/** ROUND n slams in, the round's name slides under it, then a FIGHT! burst. */

// ------------------------------------------------------------------ (1.23) bigger hits: the picture itself, grabbed
// Some effects work on what's already drawn under them (the recordings): a side cracking and shattering, the loser's
// window knocked back and spinning, a zoom blur. They copy that part of the frame and draw it again, changed. (In an
// export drawn by the Rust core the pictures aren't under them, so there they show only their own parts.)
let grabCv = null;
/** A copy of part of the frame drawn so far (r: [x, y, w, h] as fractions of it), or null. */
function grab(ctx, r) {
  const cv = ctx.canvas; if (!cv || !cv.width) return null;
  const x = Math.max(0, Math.round(r[0] * cv.width)), y = Math.max(0, Math.round(r[1] * cv.height));
  const w = Math.min(cv.width - x, Math.round(r[2] * cv.width)), h = Math.min(cv.height - y, Math.round(r[3] * cv.height));
  if (w < 2 || h < 2) return null;
  const g = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
  try { g.getContext('2d').drawImage(cv, x, y, w, h, 0, 0, w, h); } catch { return null; }
  return g;
}
/** A fraction-of-the-frame rect in element units (the frame is W×H around the middle). */
const fracBox = (r, W, H) => [r[0] * W - W / 2, r[1] * H - H / 2, r[2] * W, r[3] * H];
const lcg = seed => { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
/** Confetti falling through the frame, k: 0 → 1. */
function confetti(ctx, k, W, H, cols, seed = 7, n = 140) {
  const r = lcg(seed);
  for (let i = 0; i < n; i++) {
    const x0 = (r() - 0.5) * W, v = 0.6 + r() * 0.8, sp = (r() - 0.5) * 14, c = cols[i % cols.length], w = 10 + r() * 14, h = 6 + r() * 8;
    const y = -H / 2 - 60 + (k * v * 1.3) * (H + 200) - r() * 300, x = x0 + Math.sin(k * 9 + i) * 40;
    if (y < -H / 2 - 40 || y > H / 2 + 40) continue;
    ctx.save(); ctx.translate(x, y); ctx.rotate(k * sp); ctx.scale(1, Math.cos(k * 20 + i)); ctx.fillStyle = c; ctx.fillRect(-w / 2, -h / 2, w, h); ctx.restore();
  }
}
/** A crown (its own drawing): gold points with jewels. */
function goldCrown(ctx, w, gold = '#ffd23f') {
  const h = w * 0.62;
  ctx.save(); ctx.beginPath(); ctx.moveTo(-w / 2, h / 2); ctx.lineTo(-w / 2, -h * 0.1); ctx.lineTo(-w * 0.28, h * 0.12); ctx.lineTo(0, -h / 2); ctx.lineTo(w * 0.28, h * 0.12); ctx.lineTo(w / 2, -h * 0.1); ctx.lineTo(w / 2, h / 2); ctx.closePath();
  const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2); g.addColorStop(0, '#fff6c2'); g.addColorStop(0.4, gold); g.addColorStop(1, '#b8860b');
  ctx.fillStyle = g; ctx.shadowColor = 'rgba(255,200,60,.8)'; ctx.shadowBlur = 24; ctx.fill(); ctx.shadowBlur = 0;
  ctx.lineWidth = 5; ctx.strokeStyle = '#7a5300'; ctx.stroke();
  for (const [x, c] of [[-w * 0.3, '#e8361a'], [0, '#2a7cff'], [w * 0.3, '#3ff2a0']]) { ctx.beginPath(); ctx.arc(x, h * 0.3, w * 0.06, 0, 7); ctx.fillStyle = c; ctx.fill(); }
  ctx.restore();
}
/** A spotlight from above onto (0, y). */
function spotlight(ctx, k, W, H, y = 0, col = 'rgba(255,248,220,') {
  ctx.save(); ctx.globalAlpha *= k;
  const g = ctx.createLinearGradient(0, -H / 2, 0, y + 300); g.addColorStop(0, col + '0.55)'); g.addColorStop(1, col + '0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-90, -H / 2); ctx.lineTo(90, -H / 2); ctx.lineTo(520, y + 320); ctx.lineTo(-520, y + 320); ctx.closePath(); ctx.fill();
  ctx.restore();
}
/** Impact lines: thick wedges bursting from the middle (a fighting game's hit). */
function impactLines(ctx, k, W, H, col = '#ffffff', seed = 11) {
  const r = lcg(seed), n = 30, R = Math.hypot(W, H) / 2;
  ctx.save(); ctx.fillStyle = col; ctx.globalAlpha *= (1 - k);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r() * 0.15, w = 0.02 + r() * 0.035, r0 = R * (0.35 + r() * 0.25) * (1 - k * 0.3);
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); ctx.lineTo(Math.cos(a - w) * R, Math.sin(a - w) * R); ctx.lineTo(Math.cos(a + w) * R, Math.sin(a + w) * R); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
/** A zoom blur on what's under it: the frame drawn again, bigger and fainter, a few times (into a round title). */
function zoomBlur(ctx, k, W, H) {
  if (k <= 0) return;
  const g = grab(ctx, [0, 0, 1, 1]); if (!g) return;
  ctx.save();
  for (let i = 1; i <= 4; i++) { const s = 1 + 0.06 * i * k; ctx.globalAlpha = 0.22 * k; ctx.drawImage(g, -W * s / 2, -H * s / 2, W * s, H * s); }
  ctx.restore();
}
/** A comic-book word, slammed on: POW, BOOM, WHOA… */
function comicWord(ctx, word, t, col = '#ffd23f', ink = '#14041a', size = 190) {
  const k = clamp(t / 0.16, 0, 1), s = 0.4 + easeOut(k) * 0.6 + (k >= 1 ? Math.sin(Math.min(1, (t - 0.16) / 0.2) * Math.PI) * 0.08 : 0);
  ctx.save(); ctx.rotate(-0.12); ctx.scale(s, s);
  // a jagged burst behind it
  const r = lcg(word.length * 31), n = 18;
  ctx.beginPath(); for (let i = 0; i <= n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2, rr = (i % 2 ? 0.62 : 1) * size * (1.5 + r() * 0.25); ctx.lineTo(Math.cos(a) * rr * 1.5, Math.sin(a) * rr); }
  ctx.closePath(); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.lineWidth = 12; ctx.strokeStyle = ink; ctx.stroke();
  ctx.font = `900 ${size}px ${ARC_FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.lineWidth = 26; ctx.strokeStyle = ink; ctx.strokeText(word, 0, 8);
  ctx.fillStyle = col; ctx.fillText(word, 0, 0);
  ctx.restore();
}


/** (1.23) Text on one line, shrunk to fit maxW (the font as set, its size stepped down). */
function fitText(ctx, str, x, y, maxW) {
  const m = /(\d+(?:\.\d+)?)px/.exec(ctx.font); let size = m ? Number(m[1]) : 40;
  while (size > 12 && ctx.measureText(str).width > maxW) { size -= 2; ctx.font = ctx.font.replace(/\d+(?:\.\d+)?px/, size + 'px'); }
  ctx.fillText(str, x, y);
}
/** (1.23) A picture filling a box (cropped to it). */
function drawCover(ctx, pic, x, y, w, h) {
  const iw = pic.naturalWidth || pic.videoWidth || pic.width, ih = pic.naturalHeight || pic.videoHeight || pic.height; if (!iw || !ih) return;
  const sc = Math.max(w / iw, h / ih); ctx.drawImage(pic, x + (w - iw * sc) / 2, y + (h - ih * sc) / 2, iw * sc, ih * sc);
}
function arcadeRound(ctx, e, t, d, W = 1920) {
  const out = clamp((d - t) / 0.25, 0, 1);
  // (1.23) in with a zoom blur on the picture under it
  if (t < 0.35) { ctx.save(); zoomBlur(ctx, 1 - t / 0.35, W, 1080); ctx.restore(); }
  const [sx, sy] = shakeAt(t, 0.12, 18, 0.3);
  ctx.save(); ctx.globalAlpha *= easeInOut(out); ctx.translate(sx, sy);
  // a dark band with both sides' colours streaking along it
  const bk = easeOut(clamp(t / 0.16, 0, 1));
  ctx.save(); ctx.scale(1, bk); ctx.fillStyle = 'rgba(5,4,10,.82)'; ctx.fillRect(-W, -190, W * 2, 380);
  ctx.fillStyle = e.colA || '#2a7cff'; ctx.fillRect(-W, -200, W * 2, 12); ctx.fillStyle = e.colB || '#ff8a1f'; ctx.fillRect(-W, 188, W * 2, 12);
  speedLines(ctx, t, W + 400, 340, 'rgba(255,255,255,.35)', 4, 1, 18); ctx.restore();
  const fight = d > 1.1 ? clamp((t - (d - 0.62)) / 0.18, 0, 1) : 0;
  // ROUND n
  const r = clamp((t - 0.04) / 0.2, 0, 1), sc = 1 + (1 - easeOut(r)) * 2.4;
  ctx.save(); ctx.globalAlpha *= r * (1 - fight); ctx.translate(0, -48); ctx.scale(sc, sc);
  arcadeText(ctx, String(e.sub || 'ROUND').toUpperCase(), 0, 0, 150, { depth: 14, maxW: 1500 }); ctx.restore();
  flash(ctx, t, 0.22, 0.2, W, 1080);
  // the round's name on a plate
  const n = easeOut(clamp((t - 0.28) / 0.25, 0, 1));
  if (n > 0) { ctx.save(); ctx.globalAlpha *= n * (1 - fight); ctx.translate((1 - n) * -400, 110);
    plate(ctx, 0, 0, 1000, 92, '#000', 0.3); plate(ctx, 0, 0, 980, 76, '#f4f1ea', 0.3);
    arcadeText(ctx, String(e.text || '').toUpperCase(), 0, 2, 60, { fill: ['#2a2a2a', '#000000'], dark: 'rgba(0,0,0,.25)', depth: 0, maxW: 900 }); ctx.restore(); }
  // FIGHT!
  if (fight > 0) {
    ctx.save(); const f = easeOut(fight), s2 = 1 + (1 - f) * 1.8; ctx.scale(s2, s2);
    ctx.globalAlpha *= f; ctx.save(); ctx.globalAlpha *= 0.5; sunburst(ctx, 700, 22, t * 1.5, hexAlpha(e.accent || '#ffd60a', 0.6), 'rgba(0,0,0,0)'); ctx.restore();
    arcadeText(ctx, 'FIGHT!', 0, 0, 220, { depth: 20 }); ctx.restore();
    flash(ctx, t, d - 0.62 + 0.14, 0.2, W, 1080);
  }
  ctx.restore();
}

/**
 * The scoreboard as a fighting game's top bar: one segment per round decided (at least 3), so the bars follow the
 * winners as you pick them; each side's energy bar starts full and drops a segment every time the
 * other side wins a round (a white hit flash, then the lost part burns away in red). Points won show as the big number;
 * a bar down to its last segment glows red.
 */
function arcadeScore(ctx, e, t, d, img) {
  const [ki, ko] = io(t, d, 0.4, 0.35), k = easeOut(ki) * easeInOut(ko);
  const steps = Array.isArray(e.steps) && e.steps.length ? e.steps : [{ t: 0, a: Number(e.sa) || 0, b: Number(e.sb) || 0 }];
  let i = 0; for (let j = 0; j < steps.length; j++) if (steps[j].t <= t + 1e-6) i = j;
  const cur = steps[i], prev = steps[i - 1] || cur, since = t - cur.t;
  const total = Math.max(1, Number(e.total) || 0, cur.a + cur.b, 3);
  const pop = side => (i > 0 && cur[side] !== prev[side] && since < 0.7) ? 1 - since / 0.7 : 0;
  ctx.save(); ctx.globalAlpha *= k; ctx.translate(0, (1 - easeOut(ki)) * -180);
  const BW = 520, BH = 46, gap = 92;
  // sgn: -1 left, 1 right; score: its points; p: it just scored; lost / was: the other side's points now and before
  const bar = (sgn, col, name, score, p, lost, was, hurt) => {
    const x0 = sgn * gap, seg = BW / total, health = Math.max(0, total - lost), before = Math.max(0, total - was);
    // the hit: a shake, the bar flashing; the part it lost burns down to nothing in red over 0.6 s
    const hk = hurt > 0 ? 1 - hurt : 1, shake = hurt > 0.5 ? Math.sin(t * 120) * 10 * (hurt - 0.5) * 2 : 0;
    const lag = hurt > 0 && before > health ? health + (before - health) * (1 - easeInOut(clamp(hk / 0.85, 0, 1))) : health;
    // the fill runs from the outer end in: the left bar's outer end is its left
    const outer = sgn < 0 ? x0 - BW : x0 + BW, span = n => n * seg, fillRect = (n, m) => { // segments n..m from the outer end
      const a = span(n), b = span(m); if (sgn < 0) ctx.fillRect(outer + a, -BH / 2 + 3, b - a, BH - 6); else ctx.fillRect(outer - b, -BH / 2 + 3, b - a, BH - 6); };
    ctx.save(); ctx.translate(shake, 0);
    ctx.save(); ctx.transform(1, 0, -0.35 * sgn, 1, 0, 0);
    ctx.fillStyle = '#000'; ctx.fillRect(sgn < 0 ? x0 - BW - 8 : x0 - 8, -BH / 2 - 8, BW + 16, BH + 16);
    ctx.fillStyle = '#1d0606'; ctx.fillRect(sgn < 0 ? x0 - BW : x0, -BH / 2, BW, BH);
    if (lag > health) { ctx.fillStyle = '#ff2a1a'; fillRect(health, lag); }
    const low = health <= 1 && total > 1;
    const g = ctx.createLinearGradient(0, -BH / 2, 0, BH / 2);
    if (low) { const pl = 0.5 + 0.5 * Math.sin(t * 10); g.addColorStop(0, '#ffd0c0'); g.addColorStop(0.45, `rgb(255,${Math.round(70 + 60 * pl)},40)`); g.addColorStop(1, '#a01000'); }
    else { g.addColorStop(0, '#fff6b0'); g.addColorStop(0.45, '#ffd21a'); g.addColorStop(1, '#e07a00'); }
    ctx.fillStyle = g; fillRect(0, health);
    if (hurt > 0.6) { ctx.fillStyle = `rgba(255,255,255,${(hurt - 0.6) / 0.4})`; fillRect(0, Math.max(health, lag)); }
    // the segment marks
    ctx.fillStyle = '#000'; for (let s2 = 1; s2 < total; s2++) { const xm = sgn < 0 ? outer + s2 * seg : outer - s2 * seg; ctx.fillRect(xm - 2, -BH / 2, 4, BH); }
    ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.strokeRect(sgn < 0 ? x0 - BW : x0, -BH / 2, BW, BH);
    ctx.restore();
    if (hurt > 0) { ctx.save(); ctx.translate(sgn < 0 ? outer + health * seg : outer - health * seg, 0); sparks(ctx, 1 - hurt, 22, 160, ['#fff', '#ff5a3a', '#ffe14a'], 17 + lost); ctx.restore(); } // (where the bar broke)
    ctx.restore();
    // the name under it; the points won at the outer end, popping when one lands
    arcadeText(ctx, String(name || '').toUpperCase(), sgn * (gap + BW / 2), 58, 40, { fill: ['#ffffff', hexAlpha(col, 1)], depth: 4, maxW: BW - 40, dark: '#000' });
    const sc = 1 + 0.6 * p, pic = img && img(sgn < 0 ? e.img1 : e.img2);
    ctx.save(); ctx.translate(sgn * (gap + BW + 70), 0); ctx.scale(sc, sc); arcadeText(ctx, String(score), 0, 0, 84, { depth: 8 }); ctx.restore();
    // (1.22) the side's picture at the outer end, when it has one (it shakes when hit)
    if (pic) { ctx.save(); ctx.translate(sgn * (gap + BW + 200) + shake * 1.5, 6); ctx.scale(1 + 0.15 * p, 1 + 0.15 * p); portrait(ctx, pic, 130, 120, col, ''); ctx.restore(); }
  };
  // (1.23) the K.O.: from the last point of a decided fight on, the loser's bar is empty (it burns down from where it was)
  const lostBy = (s, side) => (s.ko && s.ko !== side ? total : side === 'a' ? s.b : s.a);
  bar(-1, e.colA || '#2a7cff', e.text, cur.a, pop('a'), lostBy(cur, 'a'), lostBy(prev, 'a'), pop('b'));
  bar(1, e.colB || '#ff8a1f', e.sub, cur.b, pop('b'), lostBy(cur, 'b'), lostBy(prev, 'b'), pop('a'));
  // the badge in the middle
  ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(0, 0, 62, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = e.accent || '#ffd60a'; ctx.lineWidth = 6; ctx.stroke();
  arcadeText(ctx, 'VS', 0, 2, 64, { depth: 5 });
  ctx.restore();
}

/** The results: rows slam in from alternate sides, the round's winner stamped WIN. */
function arcadeTable(ctx, e, t, d) {
  const [ki, ko] = io(t, d, 0.35, 0.35), k = easeOut(ki) * easeInOut(ko);
  const rows = listOf(e.text, 8).map(r => { const p = r.split('|').map(x => x.trim()); return [p[0] || '', p[1] || '', p[2] || '']; });
  const W = 1500, lh = 96, H = 170 + Math.max(1, rows.length) * lh + 30;
  ctx.save(); ctx.globalAlpha *= k;
  ctx.fillStyle = 'rgba(4,3,10,.9)'; ctx.fillRect(-1100, -700, 2200, 1400);
  ctx.save(); ctx.globalAlpha *= 0.12; sunburst(ctx, 1500, 30, t * 0.3, '#ffffff', 'rgba(0,0,0,0)'); ctx.restore();
  let y = -H / 2 + 50;
  arcadeText(ctx, String(e.head || 'RESULTS').toUpperCase(), 0, y, 96, { depth: 10, maxW: 1300 });
  y += 100;
  const cA = e.colA || '#2a7cff', cB = e.colB || '#ff8a1f';
  arcadeText(ctx, String(e.a || '').toUpperCase(), 120, y, 38, { fill: ['#fff', cA], depth: 3, maxW: 340, dark: '#000' });
  arcadeText(ctx, String(e.b || '').toUpperCase(), 520, y, 38, { fill: ['#fff', cB], depth: 3, maxW: 340, dark: '#000' });
  y += 40;
  rows.forEach(([what, a, b], i) => {
    const r = clamp((t - 0.35 - i * 0.28) / 0.22, 0, 1); if (r <= 0) return;
    const yy = y + i * lh + lh / 2, sgn = i % 2 ? 1 : -1;
    ctx.save(); ctx.translate(sgn * (1 - easeOut(r)) * 1400, yy);
    plate(ctx, 0, 0, W, lh - 14, i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(255,255,255,.12)', 0.2);
    ctx.fillStyle = '#fff'; ctx.font = font(800, 40); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(what.toUpperCase(), -W / 2 + 60, 2, 520);
    const cell = (v, x, col) => {
      const best = /\*\s*$/.test(v), raw = v.replace(/\s*\*\s*$/, '');
      if (best) {
        const st = clamp((t - 0.5 - i * 0.28) / 0.18, 0, 1), s = 1 + (1 - st) * 1.5;
        ctx.save(); ctx.translate(x, 0); ctx.scale(s, s); ctx.globalAlpha *= st; ctx.rotate(-0.08);
        plate(ctx, 0, 0, 200, 64, '#000', 0.3); plate(ctx, 0, 0, 186, 52, col, 0.3); arcadeText(ctx, 'WIN', 0, 2, 46, { depth: 4 }); ctx.restore();
      } else { ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.font = font(800, 40); ctx.textAlign = 'center'; ctx.fillText(raw === '=' ? 'DRAW' : '—', x, 2); }
    };
    // (1.23) a round not decided yet: both cells empty, one dim line across them
    if (!a && !b) { ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.font = font(700, 30); ctx.textAlign = 'center'; ctx.fillText('NOT DECIDED YET', 320, 2); }
    else { cell(a, 120, cA); cell(b, 520, cB); }
    ctx.restore();
  });
  scanlines(ctx, 2200, 1400, 0.08);
  ctx.restore();
}

/** The winner: a flash, a sunburst in their colour, WINNER (or DRAW GAME) crashing in, the name, PERFECT! when every round was theirs. */
function arcadeWinner(ctx, e, t, d, img) {
  const out = clamp((d - t) / 0.4, 0, 1), gold = !!e.perfect && !e.round, col = gold ? '#ffd23f' : e.accent || '#ffd60a'; // (1.23: a clean sweep: all gold)
  const [sx, sy] = shakeAt(t, 0.25, 24, 0.4);
  ctx.save(); ctx.globalAlpha *= easeInOut(out); ctx.translate(sx, sy);
  // (a round's winner, e.round: lighter over the recording, the rays lower)
  ctx.fillStyle = e.round ? 'rgba(4,3,10,.55)' : 'rgba(4,3,10,.85)'; ctx.fillRect(-1100, -700, 2200, 1400);
  ctx.save(); ctx.globalAlpha *= (e.round ? 0.35 : 0.55) * easeOut(clamp(t / 0.4, 0, 1)); sunburst(ctx, 1500, 26, t * 0.6, hexAlpha(col, 0.75), 'rgba(0,0,0,0)'); ctx.restore();
  speedLines(ctx, t, 2000, 1000, hexAlpha('#ffffff', 0.4), 21, 1, 16);
  const tie = /tie|draw/i.test(String(e.text || ''));
  // (1.22) the winner's picture slamming down over it
  const wp = !tie && img && img(e.img1);
  // (1.23) the winner: a spotlight on them, then a crown dropping onto their picture
  if (!e.round && !tie) spotlight(ctx, easeOut(clamp((t - 0.2) / 0.4, 0, 1)), 1920, 1080, -340, gold ? 'rgba(255,220,120,' : 'rgba(255,248,220,');
  if (wp) { const k = clamp((t - 0.35) / 0.25, 0, 1); if (k > 0) { ctx.save(); ctx.globalAlpha *= k; ctx.translate(0, -340 - (1 - easeOut(k)) * 400); ctx.rotate(-0.04); portrait(ctx, wp, 300, 230, col, ''); ctx.restore(); } }
  if (!e.round && !tie) { const k = clamp((t - 0.9) / 0.35, 0, 1); if (k > 0) { const b = k >= 1 ? Math.sin(Math.min(1, (t - 1.25) / 0.25) * Math.PI) * 10 : 0; ctx.save(); ctx.translate(0, (wp ? -490 : -420) - (1 - easeOut(k)) * 500 - b); ctx.rotate(-0.06); goldCrown(ctx, 200); ctx.restore(); } }
  const w = clamp((t - 0.1) / 0.2, 0, 1), s = 1 + (1 - easeOut(w)) * 3;
  ctx.save(); ctx.globalAlpha *= w; ctx.translate(0, -90); ctx.scale(s, s);
  arcadeText(ctx, tie ? (e.round ? 'DRAW!' : 'DRAW GAME') : String(e.text || 'WINNER').toUpperCase() + (tie ? '' : '!'), 0, 0, 230, { depth: 22, maxW: 1700 }); ctx.restore();
  flash(ctx, t, 0.28, 0.3);
  sparks(ctx, clamp((t - 0.28) / 0.8, 0, 1), 60, 900, ['#fff', '#ffe14a', col]);
  const n = easeOut(clamp((t - 0.55) / 0.3, 0, 1));
  if (n > 0) { ctx.save(); ctx.globalAlpha *= n; ctx.translate((1 - n) * 500, 130);
    plate(ctx, 0, 0, 1100, 120, '#000', 0.3); plate(ctx, 0, 0, 1076, 100, col, 0.3);
    arcadeText(ctx, String(e.sub || '').toUpperCase(), 0, 2, 78, { fill: ['#ffffff', '#f2f2f2'], depth: 6, maxW: 1000 }); ctx.restore(); }
  // (1.23) a streak: 2 IN A ROW, 3 IN A ROW… stamped on, flickering like an arcade combo counter
  if (e.combo >= 2 && t > 0.75) { const p = clamp((t - 0.75) / 0.18, 0, 1), ps = 1 + (1 - easeOut(p)) * 2.4;
    ctx.save(); ctx.translate(560, -250); ctx.rotate(0.09); ctx.scale(ps, ps); ctx.globalAlpha *= p * (Math.floor(t * 8) % 2 ? 1 : 0.8);
    arcadeText(ctx, `${e.combo} IN A ROW!`, 0, 0, 84, { depth: 8, maxW: 700 }); ctx.restore(); }
  if (e.perfect && !gold && t > 1.1) { const p = clamp((t - 1.1) / 0.2, 0, 1), ps = 1 + (1 - easeOut(p)) * 2;
    ctx.save(); ctx.translate(0, 300); ctx.rotate(-0.06); ctx.scale(ps, ps); ctx.globalAlpha *= p * (Math.floor(t * 6) % 2 ? 1 : 0.75);
    arcadeText(ctx, 'PERFECT!', 0, 0, 120, { fill: ICE, depth: 10 }); ctx.restore(); }
  // (1.23) the winner: confetti (all gold for a clean sweep: FLAWLESS!)
  if (!e.round && !tie && t > 0.3) confetti(ctx, clamp((t - 0.3) / Math.max(1.5, d - 0.3), 0, 1), 1920, 1080, gold ? ['#ffd23f', '#fff6c2', '#e0a100', '#ffffff'] : ['#ff2bd6', '#18e6ff', '#ffd23f', '#3ff2a0', '#ffffff', col], 7, 160);
  if (gold && t > 1.4) { const p = clamp((t - 1.4) / 0.2, 0, 1); ctx.save(); ctx.translate(0, 420); ctx.scale(1 + (1 - easeOut(p)) * 1.5, 1 + (1 - easeOut(p)) * 1.5); ctx.globalAlpha *= p; arcadeText(ctx, 'FLAWLESS VICTORY', 0, 0, 90, { fill: FIRE, depth: 8, maxW: 1500 }); ctx.restore(); }
  scanlines(ctx, 2200, 1400, 0.08);
  ctx.restore();
}


// ---------------------------------------------------------------- the tutorial pack's pieces (1.21)
/** A scratch canvas (an offscreen one where there is, so it works while exporting too). */
const scratch = (w, h) => (typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : typeof document !== 'undefined' ? Object.assign(document.createElement('canvas'), { width: w, height: h }) : null);
let NOISE = null;
/** A tile of coloured noise (made once), for pictures coming out of it. */
function noiseTile() {
  if (NOISE !== null) return NOISE;
  const c = scratch(256, 256); if (!c) return (NOISE = false);
  const g = c.getContext('2d'), im = g.createImageData(256, 256);
  for (let i = 0; i < im.data.length; i += 4) { const v = rnd(i, 3) * 255; im.data[i] = v * (0.7 + 0.3 * rnd(i, 5)); im.data[i + 1] = v * (0.7 + 0.3 * rnd(i, 7)); im.data[i + 2] = v * (0.7 + 0.3 * rnd(i, 9)); im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0); return (NOISE = c);
}
/**
 * A picture coming out of noise, as a diffusion model makes it: k from 0 (noise) to 1 (the picture). Each step
 * sharper (drawn from a smaller copy, larger each step) and the noise fainter.
 */
function diffuse(ctx, pic, x, y, w, h, r, k, steps, accent) {
  ctx.save(); roundRect(ctx, x, y, w, h, r); ctx.clip();
  const step = Math.min(steps, Math.floor(k * steps + 1e-6)), q = steps ? step / steps : k;
  ctx.fillStyle = '#101216'; ctx.fillRect(x, y, w, h);
  if (pic && q > 0) {
    const small = q >= 1 ? null : scratch(Math.max(2, Math.round(w * (0.012 + 0.25 * q * q))), Math.max(2, Math.round(h * (0.012 + 0.25 * q * q))));
    const iw = pic.width || pic.naturalWidth, ih = pic.height || pic.naturalHeight, sc = Math.max(w / iw, h / ih);
    if (small) {
      const g = small.getContext('2d'), s2 = Math.max(small.width / iw, small.height / ih);
      g.drawImage(pic, (small.width - iw * s2) / 2, (small.height - ih * s2) / 2, iw * s2, ih * s2);
      ctx.globalAlpha *= 0.35 + 0.65 * q; ctx.imageSmoothingEnabled = true; ctx.drawImage(small, x, y, w, h); ctx.globalAlpha /= 0.35 + 0.65 * q;
    } else ctx.drawImage(pic, x + (w - iw * sc) / 2, y + (h - ih * sc) / 2, iw * sc, ih * sc);
  } else if (!pic && q > 0) {
    const g = ctx.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, hexAlpha(accent, q)); g.addColorStop(1, `rgba(40,30,90,${q})`); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  }
  const n = noiseTile();
  if (n && q < 1) {
    ctx.globalAlpha *= (1 - q) * 0.95; ctx.globalCompositeOperation = q > 0 ? 'overlay' : 'source-over';
    const off = (step * 97) % 256;
    for (let yy = y - off; yy < y + h; yy += 256) for (let xx = x - off; xx < x + w; xx += 256) ctx.drawImage(n, xx, yy);
  }
  ctx.restore();
}
/** Words wrapped to a width, at most `max` lines. */
function wrapLines(ctx, text, maxW, max = 6) {
  const out = []; let cur = '';
  for (const w of String(text || '').split(/\s+/).filter(Boolean)) { const t = cur ? `${cur} ${w}` : w; if (cur && ctx.measureText(t).width > maxW) { out.push(cur); cur = w; if (out.length >= max) return out; } else cur = t; }
  if (cur && out.length < max) out.push(cur); return out;
}
/** Chips in a row (each its own pill), centred at x, y; each comes in at its turn. */
function chipRow(ctx, items, x, y, t0, t, fill, ink, size = 32) {
  ctx.font = font(750, size); const ws = items.map(s => ctx.measureText(s).width + size * 1.1), gap = 14, total = ws.reduce((a, b) => a + b, 0) + gap * (items.length - 1);
  let cx = x - total / 2;
  items.forEach((s, i) => {
    const k = back(clamp((t - t0 - i * 0.12) / 0.35, 0, 1));
    if (k > 0) { ctx.save(); ctx.globalAlpha *= clamp(k, 0, 1); ctx.translate(cx + ws[i] / 2, y); ctx.scale(k, k); tag(ctx, s, 0, 0, fill, ink, size); ctx.restore(); }
    cx += ws[i] + gap;
  });
}
const parts = s => String(s || '').split(/\s*[|·]\s*/).map(x => x.trim()).filter(Boolean);

import { animFrame, animKey } from './animframes.js';

export const ELEMENTS = {
  // ---------------------------------------------------------------- lower thirds
  ltBar: { name: 'Lower third — bar', group: 'Lower thirds', box: [760, 150], defaults: { text: 'Your Name', sub: 'Title or role', color: '#ffb02a', accent: '#111111' },
    draw(ctx, e, t, d) {
      const [ki, ko] = io(t, d, 0.8), k = Math.min(easeOut(ki), easeInOut(ko));
      ctx.font = font(800, 58); const tw = Math.max(380, ctx.measureText(e.text).width + 80);
      ctx.fillStyle = e.color; ctx.fillRect(-380, -60, 14, 120 * k);
      ctx.save(); ctx.beginPath(); ctx.rect(-366, -75, (tw + 40) * k, 150); ctx.clip();
      ctx.fillStyle = e.accent; ctx.globalAlpha *= 0.85; ctx.fillRect(-366, -60, tw, 74); ctx.globalAlpha /= 0.85;
      ctx.fillStyle = '#ffffff'; ctx.textBaseline = 'middle'; ctx.fillText(e.text, -336, -22);
      ctx.fillStyle = e.color; ctx.fillRect(-366, 14, tw * 0.7, 46);
      ctx.fillStyle = e.accent; ctx.font = font(700, 30); ctx.fillText(e.sub, -336, 38);
      ctx.restore();
    } },
  ltLine: { name: 'Lower third — line', group: 'Lower thirds', box: [760, 150], defaults: { text: 'Your Name', sub: 'Title or role', color: '#ffffff', accent: '#ffb02a' },
    draw(ctx, e, t, d) {
      const [ki, ko] = io(t, d, 1), out = easeInOut(ko);
      const line = easeInOut(clamp(ki * 1.6, 0, 1)) * out, txt = clamp((ki - 0.35) / 0.65, 0, 1) * out;
      ctx.strokeStyle = e.accent; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-370, 0); ctx.lineTo(-370 + 740 * line, 0); ctx.stroke();
      ctx.textBaseline = 'alphabetic'; ctx.globalAlpha *= txt;
      ctx.fillStyle = e.color; ctx.font = font(700, 56); ctx.fillText(e.text, -370, -18 + (1 - txt) * 30);
      ctx.fillStyle = e.accent; ctx.font = font(500, 30); ctx.textBaseline = 'top'; ctx.fillText(e.sub, -370, 18 - (1 - txt) * 20);
    } },
  ltPill: { name: 'Lower third — pill', group: 'Lower thirds', box: [700, 130], defaults: { text: 'Your Name', sub: '@handle', color: '#ffffff', accent: '#ff3b30' },
    draw(ctx, e, t, d) {
      const [ki, ko] = io(t, d, 0.7), k = Math.min(back(ki), easeInOut(ko));
      ctx.font = font(800, 46); const w = Math.max(360, ctx.measureText(e.text).width + 230);
      ctx.save(); ctx.translate(-w / 2, 0); ctx.scale(Math.max(0.01, k), 1);
      ctx.fillStyle = e.color; roundRect(ctx, 0, -50, w, 100, 50); ctx.fill();
      ctx.fillStyle = e.accent; ctx.beginPath(); ctx.arc(50, 0, 36, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.globalAlpha *= clamp((ki - 0.4) / 0.6, 0, 1) * easeInOut(ko);
      ctx.fillStyle = '#111'; ctx.textBaseline = 'middle'; ctx.fillText(e.text, -w / 2 + 108, -12);
      ctx.font = font(600, 26); ctx.fillStyle = e.accent; ctx.fillText(e.sub, -w / 2 + 108, 26);
    } },
  ltStack: { name: 'Lower third — stacked boxes', group: 'Lower thirds', box: [700, 160], defaults: { text: 'YOUR NAME', sub: 'Title or role', color: '#ffffff', accent: '#2a7cff' },
    draw(ctx, e, t, d) {
      const [ki, ko] = io(t, d, 0.9), o = easeInOut(ko);
      const a = easeOut(clamp(ki * 1.5, 0, 1)) * o, b = easeOut(clamp(ki * 1.5 - 0.35, 0, 1)) * o;
      ctx.font = font(900, 54); const w1 = ctx.measureText(e.text).width + 50;
      ctx.font = font(600, 30); const w2 = ctx.measureText(e.sub).width + 40;
      ctx.textBaseline = 'middle';
      ctx.save(); ctx.beginPath(); ctx.rect(-350, -70, w1 * a, 76); ctx.clip(); ctx.fillStyle = e.color; ctx.fillRect(-350, -70, w1, 76); ctx.fillStyle = '#111'; ctx.font = font(900, 54); ctx.fillText(e.text, -325, -32); ctx.restore();
      ctx.save(); ctx.beginPath(); ctx.rect(-350, 12, w2 * b, 52); ctx.clip(); ctx.fillStyle = e.accent; ctx.fillRect(-350, 12, w2, 52); ctx.fillStyle = '#fff'; ctx.font = font(600, 30); ctx.fillText(e.sub, -330, 38); ctx.restore();
    } },
  // ---------------------------------------------------------------- call-outs
  calloutLabel: { name: 'Call-out label', group: 'Call-outs', box: [620, 260], defaults: { text: 'Look here', sub: '', color: '#ffffff', accent: '#ffb02a' },
    draw(ctx, e, t, d) {
      const [ki, ko] = io(t, d, 0.9), o = easeInOut(ko);
      const dot = back(clamp(ki * 3, 0, 1)) * o, line = easeInOut(clamp(ki * 2 - 0.3, 0, 1)) * o, lab = easeOut(clamp(ki * 2 - 1, 0, 1)) * o;
      ctx.fillStyle = e.accent; ctx.beginPath(); ctx.arc(-260, 100, 16 * dot, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = e.accent; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(-260, 100, 30 * dot, 0, Math.PI * 2); ctx.globalAlpha *= 0.5; ctx.stroke(); ctx.globalAlpha /= 0.5;
      ctx.beginPath(); ctx.moveTo(-260, 100);
      const p1 = [-120, -40], p2 = [260, -40];
      const seg = line * 2;
      if (seg <= 1) ctx.lineTo(-260 + (p1[0] + 260) * seg, 100 + (p1[1] - 100) * seg); else { ctx.lineTo(...p1); ctx.lineTo(p1[0] + (p2[0] - p1[0]) * (seg - 1), p1[1]); }
      ctx.stroke();
      ctx.globalAlpha *= lab; ctx.fillStyle = e.color; ctx.font = font(800, 46); ctx.textBaseline = 'bottom'; ctx.fillText(e.text, -110, -52 + (1 - lab) * 20);
    } },
  speechBubble: { name: 'Speech bubble', group: 'Call-outs', box: [560, 300], defaults: { text: 'Hello!', sub: '', color: '#ffffff', accent: '#111111' },
    draw(ctx, e, t, d) {
      const [ki, ko] = io(t, d, 0.5), k = Math.min(elastic(ki), easeInOut(ko));
      ctx.scale(Math.max(0.01, k), Math.max(0.01, k));
      ctx.fillStyle = e.color; ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 6;
      roundRect(ctx, -260, -130, 520, 220, 60); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-120, 80); ctx.lineTo(-170, 150); ctx.lineTo(-40, 88); ctx.fill();
      ctx.shadowColor = 'transparent'; ctx.fillStyle = e.accent; ctx.font = font(800, 64); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(e.text, 0, -20);
    } },
  // A card with a title and a list (ingredients, steps, a tip), one item at a time. One item per line of text.
  noteCard: { name: 'Note card (list)', group: 'Call-outs', box: [760, 460], multiline: true,
    defaults: { text: 'Two eggs\nOne cup of flour\nA pinch of salt', sub: 'INGREDIENTS', color: '#ffffff', accent: '#ffb02a' },
    draw(ctx, e, t, d) {
      const [ki, ko] = io(t, d, 0.5, 0.45), k = easeOut(ki), o = easeInOut(ko);
      const W = 760, pad = 40, lh = 58, maxW = W - pad * 2 - 44;
      ctx.font = font(650, 42);
      const lines = []; // { txt, item (its number), first (first line of that item) }
      String(e.text || '').split('\n').map(s => s.trim()).filter(Boolean).slice(0, 10).forEach((itemText, n) => {
        let cur = '', first = true;
        for (const w of itemText.split(/\s+/)) {
          const tryLine = cur ? `${cur} ${w}` : w;
          if (cur && ctx.measureText(tryLine).width > maxW) { lines.push({ txt: cur, item: n, first }); first = false; cur = w; } else cur = tryLine;
        }
        if (cur) lines.push({ txt: cur, item: n, first });
      });
      const head = e.sub ? 62 : 0, H = pad * 2 + head + Math.max(1, lines.length) * lh - 10;
      ctx.globalAlpha *= k * o;
      ctx.translate((1 - k) * 70, 0);
      ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10;
      ctx.fillStyle = 'rgba(18,18,20,.86)'; roundRect(ctx, -W / 2, -H / 2, W, H, 22); ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = e.accent; roundRect(ctx, -W / 2, -H / 2, 10, H, [22, 0, 0, 22]); ctx.fill();
      let y = -H / 2 + pad;
      ctx.textBaseline = 'top'; ctx.textAlign = 'left';
      if (e.sub) {
        ctx.fillStyle = e.accent; ctx.font = font(800, 30);
        if ('letterSpacing' in ctx) ctx.letterSpacing = '4px';
        ctx.fillText(String(e.sub).toUpperCase(), -W / 2 + pad + 8, y);
        if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
        y += head;
      }
      // items come in one after another
      for (const { txt, item, first } of lines) {
        const a = easeOut(clamp((t - 0.35 - item * 0.22) / 0.35, 0, 1));
        ctx.save(); ctx.globalAlpha *= a; ctx.translate((1 - a) * 24, 0);
        if (first) { ctx.fillStyle = e.accent; ctx.beginPath(); ctx.arc(-W / 2 + pad + 18, y + 22, 8, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = e.color; ctx.font = font(650, 42); ctx.fillText(txt, -W / 2 + pad + 44, y);
        ctx.restore();
        y += lh;
      }
    } },
  // ---------------------------------------------------------------- shapes
  burst: { name: 'Burst', group: 'Shapes', box: [500, 500], defaults: { text: '', sub: '', color: '#ffd60a', accent: '#ffffff' },
    draw(ctx, e, t) {
      const k = clamp(t / 0.7, 0, 1), n = 14;
      ctx.strokeStyle = e.color; ctx.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, r0 = 60 + 180 * easeOut(k), r1 = 60 + 230 * easeOut(clamp(k * 1.4, 0, 1));
        ctx.lineWidth = 14 * (1 - k) + 1; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.stroke();
      }
      ctx.globalAlpha *= 1 - k; ctx.fillStyle = e.accent; ctx.beginPath(); ctx.arc(0, 0, 70 * back(clamp(k * 3, 0, 1)), 0, Math.PI * 2); ctx.fill();
    } },
  // the spiky comic burst that pops behind a big word ("ARE YOU KIDDING ME", a giant ?): jagged, wobbling
  starburst: { name: 'Starburst', group: 'Shapes', box: [620, 620], defaults: { text: '', sub: '', color: '#ff2d3c', accent: '#ffffff' },
    draw(ctx, e, t, d) {
      const [ki, ko] = io(t, d, 0.45, 0.3), k = Math.min(back(ki), easeInOut(ko));
      if (k <= 0.001) return;
      const n = 18, R = 300 * k;
      ctx.rotate(-0.35 * (1 - ki) + Math.sin(t * 2.2) * 0.03);
      ctx.beginPath();
      for (let i = 0; i < n * 2; i++) {
        const a = (i / (n * 2)) * Math.PI * 2, out = i % 2 === 0, j = rnd(i, 7);
        const r = out ? R * (0.82 + j * 0.3) : R * (0.5 + j * 0.12);
        const w = 1 + Math.sin(t * 9 + i) * 0.015; // a slight shiver
        if (i) ctx.lineTo(Math.cos(a) * r * w, Math.sin(a) * r * w); else ctx.moveTo(Math.cos(a) * r * w, Math.sin(a) * r * w);
      }
      ctx.closePath(); ctx.fillStyle = e.color; ctx.fill();
      if (e.text) {
        ctx.fillStyle = e.accent; ctx.font = font(900, Math.min(360, 520 / Math.max(1, String(e.text).length * 0.6))); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(e.text, 0, 8);
      }
    } },
  // a glowing laser line that sweeps across the frame, bright head and a fading tail
  lightStreak: { name: 'Light streak', group: 'Shapes', box: [1920, 220], defaults: { text: '', sub: '', color: '#ff3b2f', accent: '#ffffff' },
    draw(ctx, e, t, d, _img, FW = 1920) {
      const L = FW / 2, sweep = Math.min(1.1, d * 0.6), k = easeInOut(clamp(t / sweep, 0, 1)), fade = clamp((d - t) / 0.5, 0, 1);
      const head = -L + k * FW * 1.1, tail = Math.max(-L, head - FW * 0.55);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= fade;
      for (const [y, w, a] of [[0, 18, 1], [26, 5, 0.6]]) {
        const g = ctx.createLinearGradient(tail, 0, head, 0); g.addColorStop(0, hexAlpha(e.color, 0)); g.addColorStop(0.85, hexAlpha(e.color, a)); g.addColorStop(1, e.accent);
        ctx.shadowColor = e.color; ctx.shadowBlur = 40; ctx.fillStyle = g; roundRect(ctx, tail, y - w / 2, Math.max(1, head - tail), w, w / 2); ctx.fill();
      }
      if (k < 1) { const r = ctx.createRadialGradient(head, 0, 0, head, 0, 70); r.addColorStop(0, hexAlpha(e.accent, 0.95)); r.addColorStop(0.3, hexAlpha(e.color, 0.7)); r.addColorStop(1, hexAlpha(e.color, 0)); ctx.fillStyle = r; ctx.fillRect(head - 70, -70, 140, 140); }
      ctx.restore();
    } },
  // a ring of glowing dots that gathers out of nowhere, turns in 3D and bursts outward as it leaves
  particleRing: { name: 'Particle ring', group: 'Particles', box: [800, 800], defaults: { text: '', sub: '', color: '#ffffff', accent: '#ff6a3d' },
    draw(ctx, e, t, d) {
      const gather = easeOut(clamp(t / 1, 0, 1)), burst = 1 - clamp((d - t) / 0.7, 0, 1), N = 240, spin = t * 0.8;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < N; i++) {
        const ring = i % 3, a = (i / N) * Math.PI * 2 * 3 + spin * (ring % 2 ? -1 : 1), r = 230 + ring * 60;
        const z = Math.sin(a + ring) * 0.35;
        let x = Math.cos(a) * r, y = Math.sin(a) * r * (0.55 + 0.1 * ring) + z * 90;
        const sx = (rnd(i, 1) - 0.5) * 2200, sy = (rnd(i, 2) - 0.5) * 1400;
        x = sx + (x - sx) * gather; y = sy + (y - sy) * gather;
        const out = 1 + burst * (1.5 + rnd(i, 3) * 2.5); x *= out; y *= out;
        const sz = (2.5 + 2 * (z + 0.35)) * (1 + burst);
        ctx.fillStyle = hexAlpha(i % 7 ? e.color : e.accent, clamp((0.4 + z) * gather * (1 - burst), 0, 1));
        ctx.beginPath(); ctx.arc(x, y, sz, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    } },
  ringPop: { name: 'Ring pop', group: 'Shapes', box: [460, 460], defaults: { text: '', sub: '', color: '#ffb02a', accent: '#ffffff' },
    draw(ctx, e, t, d) {
      const k = clamp(t / 0.8, 0, 1), [, ko] = io(t, d);
      ctx.globalAlpha *= easeInOut(ko);
      ctx.strokeStyle = e.color; ctx.lineWidth = 22 * (1 - k * 0.8); ctx.beginPath(); ctx.arc(0, 0, 40 + 170 * easeOut(k), 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = e.accent; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, 30 + 120 * easeOut(clamp(k * 1.3 - 0.2, 0, 1)), 0, Math.PI * 2); ctx.stroke();
    } },
  circleDraw: { name: 'Hand-drawn circle', group: 'Shapes', box: [560, 340], defaults: { text: '', sub: '', color: '#ff3b30', accent: '#ffffff' },
    draw(ctx, e, t, d) {
      const [ki, ko] = io(t, d, 0.7); ctx.globalAlpha *= easeInOut(ko);
      ctx.strokeStyle = e.color; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.beginPath();
      const end = Math.PI * 2.15 * easeInOut(ki);
      for (let a = 0; a <= end; a += 0.04) { const r = 1 + 0.05 * Math.sin(a * 3 + 1); const x = Math.cos(a - 2) * 260 * r, y = Math.sin(a - 2) * 150 * r * (1 + a * 0.01); a ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke();
    } },
  arrowDraw: { name: 'Hand-drawn arrow', group: 'Shapes', box: [500, 300], defaults: { text: '', sub: '', color: '#ff3b30', accent: '#ffffff' },
    draw(ctx, e, t, d) {
      const [ki, ko] = io(t, d, 0.6); ctx.globalAlpha *= easeInOut(ko);
      const k = easeInOut(ki);
      ctx.strokeStyle = e.color; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); const pts = [];
      for (let i = 0; i <= 40; i++) { const u = i / 40; pts.push([-220 + 400 * u, 90 - 160 * u + Math.sin(u * Math.PI) * -60]); }
      const n = Math.max(1, Math.floor(pts.length * k));
      pts.slice(0, n).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
      if (k > 0.95) { const [x, y] = pts[pts.length - 1]; ctx.beginPath(); ctx.moveTo(x - 60, y - 6); ctx.lineTo(x, y); ctx.lineTo(x - 26, y + 52); ctx.stroke(); }
    } },
  underline: { name: 'Underline swipe', group: 'Shapes', box: [700, 80], defaults: { text: '', sub: '', color: '#ffd60a', accent: '#ffffff' },
    draw(ctx, e, t, d) {
      const [ki, ko] = io(t, d, 0.5, 0.4), a = easeInOut(ki), b = 1 - easeInOut(ko);
      ctx.fillStyle = e.color; roundRect(ctx, -340 + 680 * b, -14, 680 * (a - b), 28, 14); ctx.fill();
    } },
  highlightBox: { name: 'Highlight box', group: 'Shapes', box: [620, 360], defaults: { text: '', sub: '', color: '#ffb02a', accent: '#ffffff' },
    draw(ctx, e, t, d) {
      const [ki, ko] = io(t, d, 0.6); const k = easeInOut(ki); ctx.globalAlpha *= easeInOut(ko);
      ctx.strokeStyle = e.color; ctx.lineWidth = 10; ctx.lineJoin = 'round';
      const per = 2 * (600 + 340), L = per * k; ctx.beginPath(); ctx.moveTo(-300, -170);
      const seg = [[600, 0], [0, 340], [-600, 0], [0, -340]]; let x = -300, y = -170, left = L;
      for (const [dx, dy] of seg) { const len = Math.abs(dx + dy); const f = Math.min(1, left / len); x += dx * f; y += dy * f; ctx.lineTo(x, y); left -= len; if (left <= 0) break; }
      ctx.stroke();
    } },
  check: { name: 'Check mark', group: 'Shapes', box: [300, 300], defaults: { text: '', sub: '', color: '#34c759', accent: '#ffffff' },
    draw(ctx, e, t, d) {
      const [ki, ko] = io(t, d, 0.6); ctx.globalAlpha *= easeInOut(ko);
      const c = back(clamp(ki * 2, 0, 1)), k = easeInOut(clamp(ki * 2 - 0.6, 0, 1));
      ctx.fillStyle = e.color; ctx.beginPath(); ctx.arc(0, 0, 130 * c, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = e.accent; ctx.lineWidth = 24; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(-60, 0);
      if (k < 0.4) ctx.lineTo(-60 + 45 * (k / 0.4), 45 * (k / 0.4)); else { ctx.lineTo(-15, 45); ctx.lineTo(-15 + 85 * ((k - 0.4) / 0.6), 45 - 100 * ((k - 0.4) / 0.6)); }
      if (k > 0) ctx.stroke();
    } },
  cross: { name: 'Cross mark', group: 'Shapes', box: [300, 300], defaults: { text: '', sub: '', color: '#ff3b30', accent: '#ffffff' },
    draw(ctx, e, t, d) {
      const [ki, ko] = io(t, d, 0.6); ctx.globalAlpha *= easeInOut(ko);
      const c = back(clamp(ki * 2, 0, 1)), k = easeInOut(clamp(ki * 2 - 0.6, 0, 1));
      ctx.fillStyle = e.color; ctx.beginPath(); ctx.arc(0, 0, 130 * c, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = e.accent; ctx.lineWidth = 24; ctx.lineCap = 'round';
      const a = clamp(k * 2, 0, 1), b = clamp(k * 2 - 1, 0, 1);
      ctx.beginPath(); ctx.moveTo(-50, -50); ctx.lineTo(-50 + 100 * a, -50 + 100 * a); if (a) ctx.stroke();
      ctx.beginPath(); ctx.moveTo(50, -50); ctx.lineTo(50 - 100 * b, -50 + 100 * b); if (b) ctx.stroke();
    } },
  sparkle: { name: 'Sparkles', group: 'Particles', box: [500, 500], defaults: { text: '', sub: '', color: '#fff3a0', accent: '#ffffff' },
    draw(ctx, e, t) {
      ctx.fillStyle = e.color;
      for (let i = 0; i < 9; i++) {
        const ph = (t * 1.3 + rnd(i, 1)) % 1, s = Math.sin(ph * Math.PI) * (30 + rnd(i, 2) * 40);
        const x = (rnd(i, 3) - 0.5) * 440, y = (rnd(i, 4) - 0.5) * 440;
        ctx.beginPath(); for (let k = 0; k < 8; k++) { const r = k % 2 ? s * 0.22 : s, a = (k / 8) * Math.PI * 2; ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.fill();
      }
    } },
  confetti: { name: 'Confetti', group: 'Particles', box: [900, 700], defaults: { text: '', sub: '', color: '#ff3b30', accent: '#2a7cff' },
    draw(ctx, e, t) {
      const cols = [e.color, e.accent, '#ffd60a', '#34c759', '#ffffff'];
      for (let i = 0; i < 70; i++) {
        const vx = (rnd(i, 1) - 0.5) * 900, vy = -500 - rnd(i, 2) * 700, g = 1300;
        const x = vx * t, y = vy * t + 0.5 * g * t * t;
        if (y > 700) continue;
        ctx.save(); ctx.translate(x, y + 200); ctx.rotate(t * (4 + rnd(i, 3) * 8));
        ctx.fillStyle = cols[i % cols.length]; ctx.fillRect(-8, -4, 16, 8 + rnd(i, 4) * 10); ctx.restore();
      }
    } },
  // ---------------------------------------------------------------- motion backgrounds (full frame, looping)
  // a dark sky over the glowing edge of a planet (for "and right now you're thinking…" moments); rises in slowly
  bgHorizon: { name: 'Glowing horizon', group: 'Backgrounds', box: [1920, 1080], defaults: { text: '', sub: '', color: '#3d6bff', accent: '#05060c' },
    draw(ctx, e, t) {
      ctx.fillStyle = e.accent; ctx.fillRect(-960, -540, 1920, 1080);
      const rise = easeOut(clamp(t / 2.5, 0, 1)), R = 2200, cy = 540 + R - 260 * rise;
      // the atmosphere: a wide soft glow above the rim
      const g = ctx.createRadialGradient(0, cy, R * 0.94, 0, cy, R * 1.18);
      g.addColorStop(0, hexAlpha(e.color, 0)); g.addColorStop(0.24, hexAlpha(e.color, 0.55 + 0.08 * Math.sin(t * 1.3))); g.addColorStop(1, hexAlpha(e.color, 0));
      ctx.fillStyle = g; ctx.fillRect(-960, -540, 1920, 1080);
      ctx.fillStyle = '#020308'; ctx.beginPath(); ctx.arc(0, cy, R, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.shadowColor = e.color; ctx.shadowBlur = 60; ctx.strokeStyle = hexAlpha('#ffffff', 0.85); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, cy, R, Math.PI * 1.25, Math.PI * 1.75); ctx.stroke(); ctx.restore();
      for (let i = 0; i < 70; i++) { const x = (rnd(i, 1) - 0.5) * 1920, y = -540 + rnd(i, 2) * 700; ctx.fillStyle = hexAlpha('#ffffff', 0.2 + 0.5 * rnd(i, 3) * (0.6 + 0.4 * Math.sin(t * 2 + i))); ctx.fillRect(x, y, 2, 2); }
    } },
  // a rippling surface of tiles in perspective, the colours running from the main colour to the accent
  bgWaveGrid: { name: '3D wave grid', group: 'Backgrounds', box: [1920, 1080], defaults: { text: '', sub: '', color: '#2d2a7a', accent: '#ff7a3d' },
    draw(ctx, e, t) {
      ctx.fillStyle = '#07070d'; ctx.fillRect(-960, -540, 1920, 1080);
      const N = 26, S = 70, cam = 900, tilt = 0.95;
      const pt = (gx, gz) => {
        const x = (gx - N / 2) * S, z = (gz - N / 2) * S, d = Math.hypot(x, z) / S;
        const h = Math.sin(d * 0.55 - t * 2.4) * 60 * Math.exp(-d * 0.05);
        const yy = h * Math.cos(tilt) - z * Math.sin(tilt), zz = h * Math.sin(tilt) + z * Math.cos(tilt) + 1400;
        return [x * cam / zz, (yy + 120) * cam / zz + 80, h];
      };
      const n0 = parseInt(e.color.slice(1), 16), n1 = parseInt(e.accent.slice(1), 16);
      const mix = k => `rgb(${Math.round(((n0 >> 16) & 255) * (1 - k) + ((n1 >> 16) & 255) * k)},${Math.round(((n0 >> 8) & 255) * (1 - k) + ((n1 >> 8) & 255) * k)},${Math.round((n0 & 255) * (1 - k) + (n1 & 255) * k)})`;
      for (let gz = N - 1; gz >= 0; gz--) for (let gx = 0; gx < N; gx++) {
        const a = pt(gx, gz), b = pt(gx + 1, gz), c = pt(gx + 1, gz + 1), d = pt(gx, gz + 1);
        const k = clamp((a[2] + 60) / 120, 0, 1);
        ctx.fillStyle = mix(k); ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    } },
  bgFlow: { name: 'Gradient flow', group: 'Backgrounds', box: [1920, 1080], defaults: { text: '', sub: '', color: '#2a1a6e', accent: '#ff6a3d' },
    draw(ctx, e, t) {
      ctx.fillStyle = e.color; ctx.fillRect(-960, -540, 1920, 1080);
      const cols = [e.accent, e.color, '#ffffff'];
      for (let i = 0; i < 4; i++) {
        const x = Math.sin(t * 0.21 + i * 1.7) * 700, y = Math.cos(t * 0.17 + i * 2.3) * 380, r = 520 + 160 * Math.sin(t * 0.3 + i);
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, hexAlpha(cols[i % 3], i === 2 ? 0.18 : 0.75)); g.addColorStop(1, hexAlpha(cols[i % 3], 0));
        ctx.fillStyle = g; ctx.fillRect(-960, -540, 1920, 1080);
      }
    } },
  bgBokeh: { name: 'Bokeh lights', group: 'Backgrounds', box: [1920, 1080], defaults: { text: '', sub: '', color: '#0b1020', accent: '#ffb347' },
    draw(ctx, e, t) {
      ctx.fillStyle = e.color; ctx.fillRect(-960, -540, 1920, 1080);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 36; i++) {
        const sp = 0.02 + rnd(i, 5) * 0.05, x = ((rnd(i, 1) + t * sp) % 1) * 2200 - 1100, y = (rnd(i, 2) - 0.5) * 1080 + Math.sin(t * 0.4 + i) * 30;
        const r = 30 + rnd(i, 3) * 110, a = 0.08 + 0.18 * (0.5 + 0.5 * Math.sin(t * (0.6 + rnd(i, 4)) + i));
        const g = ctx.createRadialGradient(x, y, r * 0.6, x, y, r);
        g.addColorStop(0, hexAlpha(i % 3 ? e.accent : '#ffffff', a)); g.addColorStop(1, hexAlpha(e.accent, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    } },
  bgGrid: { name: 'Tech grid', group: 'Backgrounds', box: [1920, 1080], defaults: { text: '', sub: '', color: '#06121f', accent: '#2ad1ff' },
    draw(ctx, e, t) {
      ctx.fillStyle = e.color; ctx.fillRect(-960, -540, 1920, 1080);
      const step = 80, off = (t * 30) % step;
      ctx.strokeStyle = hexAlpha(e.accent, 0.18); ctx.lineWidth = 1.5;
      for (let x = -960 - off; x < 960; x += step) { ctx.beginPath(); ctx.moveTo(x, -540); ctx.lineTo(x, 540); ctx.stroke(); }
      for (let y = -540 + off; y < 540; y += step) { ctx.beginPath(); ctx.moveTo(-960, y); ctx.lineTo(960, y); ctx.stroke(); }
      for (let i = 0; i < 14; i++) { // pulses running along the lines
        const k = (t * 0.25 + rnd(i, 1)) % 1, row = Math.floor(rnd(i, 2) * 13) - 6;
        const x = -960 + k * 1920, y = row * step + off;
        const g = ctx.createRadialGradient(x, y, 0, x, y, 40); g.addColorStop(0, hexAlpha(e.accent, 0.9)); g.addColorStop(1, hexAlpha(e.accent, 0));
        ctx.fillStyle = g; ctx.fillRect(x - 40, y - 40, 80, 80);
      }
      const v = ctx.createRadialGradient(0, 0, 300, 0, 0, 1100); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.65)');
      ctx.fillStyle = v; ctx.fillRect(-960, -540, 1920, 1080);
    } },
  bgWaves: { name: 'Soft waves', group: 'Backgrounds', box: [1920, 1080], defaults: { text: '', sub: '', color: '#101828', accent: '#7c5cff' },
    draw(ctx, e, t) {
      ctx.fillStyle = e.color; ctx.fillRect(-960, -540, 1920, 1080);
      for (let k = 0; k < 5; k++) {
        ctx.beginPath(); ctx.moveTo(-960, 540);
        for (let x = -960; x <= 960; x += 24) ctx.lineTo(x, 120 + k * 70 + Math.sin(x * 0.004 + t * (0.5 + k * 0.12) + k) * (60 - k * 6));
        ctx.lineTo(960, 540); ctx.closePath();
        ctx.fillStyle = hexAlpha(e.accent, 0.1 + k * 0.05); ctx.fill();
      }
    } },
  // ---------------------------------------------------------------- audio visualizers (they follow the sound under them)
  vizBars: { name: 'Audio bars', group: 'Audio visualizers', box: [1200, 360], defaults: { text: '', sub: '', color: '#ffb02a', accent: '#ff3b30', env: [] },
    draw(ctx, e, t) { const lv = vizLevel(e, t); const n = 40, w = 1200 / n;
      for (let i = 0; i < n; i++) {
        const shape = 0.35 + 0.65 * Math.sin(Math.PI * (i + 0.5) / n), wob = 0.55 + 0.45 * Math.abs(Math.sin(t * (3 + rnd(i, 1) * 5) + i));
        const h = Math.max(6, lv * shape * wob * 340);
        const g = ctx.createLinearGradient(0, 180, 0, 180 - h); g.addColorStop(0, e.color); g.addColorStop(1, e.accent);
        ctx.fillStyle = g; ctx.fillRect(-600 + i * w + 3, 180 - h, w - 6, h);
      }
    } },
  vizWave: { name: 'Audio wave', group: 'Audio visualizers', box: [1200, 300], defaults: { text: '', sub: '', color: '#ffffff', accent: '#2ad1ff', env: [] },
    draw(ctx, e, t) {
      ctx.lineWidth = 6; ctx.lineCap = 'round';
      for (const [col, ph, a] of [[e.accent, 0.7, 0.5], [e.color, 0, 1]]) {
        ctx.strokeStyle = col; ctx.globalAlpha = a; ctx.beginPath();
        for (let x = -600; x <= 600; x += 8) {
          const lv = vizLevel(e, t - (x + 600) / 1200 * 0.5), env = Math.sin(Math.PI * (x + 600) / 1200);
          ctx.lineTo(x, Math.sin(x * 0.045 + t * 9 + ph) * lv * env * 130);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } },
  vizCircle: { name: 'Audio ring', group: 'Audio visualizers', box: [600, 600], defaults: { text: '', sub: '', color: '#ffb02a', accent: '#ffffff', env: [] },
    draw(ctx, e, t) { const lv = vizLevel(e, t), n = 64;
      ctx.strokeStyle = e.color; ctx.lineWidth = 8; ctx.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, wob = 0.4 + 0.6 * Math.abs(Math.sin(t * (2 + rnd(i, 1) * 4) + i * 0.7));
        const r0 = 170, r1 = r0 + 20 + lv * wob * 110;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.stroke();
      }
      ctx.fillStyle = hexAlpha(e.accent, 0.12 + lv * 0.25); ctx.beginPath(); ctx.arc(0, 0, 150 + lv * 12, 0, Math.PI * 2); ctx.fill();
    } },
  // ---------------------------------------------------------------- social & info
  subscribe: { name: 'Subscribe button', group: 'Social', box: [620, 200], defaults: { text: 'SUBSCRIBE', sub: '', color: '#ff0000', accent: '#ffffff' },
    draw(ctx, e, t, d) {
      const [ki, ko] = io(t, d, 0.5), k = Math.min(back(ki), easeInOut(ko));
      const clicked = t > 1.4, press = t > 1.2 && t < 1.45 ? 0.94 : 1;
      ctx.save(); ctx.scale(k * press, k * press);
      ctx.fillStyle = clicked ? '#606060' : e.color; roundRect(ctx, -250, -60, 500, 120, 60); ctx.fill();
      ctx.fillStyle = e.accent; ctx.font = font(800, 50); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(clicked ? 'SUBSCRIBED ✓' : e.text, 0, 2);
      ctx.restore();
      // the pointer comes in and clicks
      const pk = clamp((t - 0.6) / 0.6, 0, 1), px = 300 - 220 * easeInOut(pk), py = 160 - 140 * easeInOut(pk);
      if (t > 0.6 && ko > 0.5) {
        ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py + 60); ctx.lineTo(px + 16, py + 46); ctx.lineTo(px + 28, py + 72); ctx.lineTo(px + 38, py + 66); ctx.lineTo(px + 26, py + 42); ctx.lineTo(px + 46, py + 42); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    } },
  likeButton: { name: 'Like button', group: 'Social', box: [420, 200], defaults: { text: 'LIKE', sub: '', color: '#272727', accent: '#ffffff' },
    draw(ctx, e, t, d) {
      const [ki, ko] = io(t, d, 0.5), k = Math.min(back(ki), easeInOut(ko));
      const clicked = t > 1.3, press = t > 1.1 && t < 1.35 ? 0.92 : 1, pop = clicked ? 1 + 0.12 * Math.max(0, 1 - (t - 1.3) * 3) : 1;
      ctx.save(); ctx.scale(k * press * pop, k * press * pop);
      pill(ctx, 0, 0, 330, 110, clicked ? '#3ea6ff' : e.color, e.accent, clicked ? 'LIKED' : e.text, '👍', 46);
      ctx.restore();
      if (clicked && t < 2.4) { ctx.globalAlpha = clamp(1 - (t - 1.3) / 1.1, 0, 1) * ko; ctx.fillStyle = '#3ea6ff'; ctx.font = font(900, 40); ctx.textAlign = 'center'; ctx.fillText('+1', 120, -70 - (t - 1.3) * 60); ctx.globalAlpha = 1; }
      const pk = clamp((t - 0.5) / 0.6, 0, 1);
      if (t > 0.5 && ko > 0.5) pointer(ctx, 260 - 200 * easeInOut(pk), 150 - 140 * easeInOut(pk), t > 1.1 && t < 1.35);
    } },
  bell: { name: 'Notification bell', group: 'Social', box: [760, 200], defaults: { text: 'Turn on notifications', sub: '', color: '#272727', accent: '#ffffff' },
    draw(ctx, e, t, d) {
      const [ki, ko] = io(t, d, 0.5), k = Math.min(back(ki), easeInOut(ko));
      const on = t > 1.4, ring = on ? Math.sin((t - 1.4) * 22) * 0.35 * Math.max(0, 1 - (t - 1.4) * 1.2) : Math.sin(t * 6) * 0.08;
      ctx.save(); ctx.scale(k, k);
      ctx.fillStyle = e.color; roundRect(ctx, -340, -60, 680, 120, 60); ctx.fill();
      ctx.save(); ctx.translate(-270, 0); ctx.rotate(ring); ctx.font = EMOJI(64); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(on ? '🔔' : '🔕', 0, 4); ctx.restore();
      ctx.fillStyle = e.accent; ctx.font = font(800, 40); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(on ? 'Notifications on ✓' : e.text, -205, 3);
      ctx.restore();
      const pk = clamp((t - 0.6) / 0.6, 0, 1);
      if (t > 0.6 && ko > 0.5) pointer(ctx, -120 - 150 * easeInOut(pk), 150 - 140 * easeInOut(pk), t > 1.2 && t < 1.45);
    } },
  likeSubscribe: { name: 'Like · Subscribe · Bell', group: 'Social', box: [1240, 220], defaults: { text: 'SUBSCRIBE', sub: 'LIKE', color: '#ff0000', accent: '#ffffff' },
    draw(ctx, e, t, d) {
      const [ki, ko] = io(t, d, 0.5), k = Math.min(back(ki), easeInOut(ko));
      const liked = t > 1.1, subbed = t > 1.9, rung = t > 2.7;
      const tap = (at) => (t > at - 0.15 && t < at + 0.05 ? 0.92 : 1);
      ctx.save(); ctx.scale(k, k);
      ctx.save(); ctx.translate(-400, 0); ctx.scale(tap(1.1), tap(1.1)); pill(ctx, 0, 0, 300, 110, liked ? '#3ea6ff' : '#272727', '#fff', liked ? 'LIKED' : (e.sub || 'LIKE'), '👍', 42); ctx.restore();
      ctx.save(); ctx.translate(40, 0); ctx.scale(tap(1.9), tap(1.9)); pill(ctx, 0, 0, 480, 110, subbed ? '#606060' : e.color, e.accent, subbed ? 'SUBSCRIBED ✓' : e.text, '', 46); ctx.restore();
      ctx.save(); ctx.translate(420, 0); ctx.scale(tap(2.7), tap(2.7)); ctx.fillStyle = rung ? '#3ea6ff' : '#272727'; ctx.beginPath(); ctx.arc(0, 0, 55, 0, Math.PI * 2); ctx.fill();
      ctx.rotate(rung ? Math.sin((t - 2.7) * 22) * 0.35 * Math.max(0, 1 - (t - 2.7) * 1.2) : 0); ctx.font = EMOJI(54); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🔔', 0, 4); ctx.restore();
      ctx.restore();
      // the pointer visits each in turn
      const stops = [[-400, 20, 1.1], [40, 20, 1.9], [420, 20, 2.7]];
      if (t > 0.5 && ko > 0.5) {
        let px = -300, py = 170;
        let prev = [-300, 170, 0.5];
        for (const s of stops) {
          if (t <= s[2]) { const q = easeInOut(clamp((t - prev[2]) / (s[2] - prev[2] - 0.1), 0, 1)); px = prev[0] + (s[0] - prev[0]) * q; py = prev[1] + (s[1] - prev[1]) * q; break; }
          prev = s; px = s[0]; py = s[1];
        }
        pointer(ctx, px, py, stops.some(s => t > s[2] - 0.15 && t < s[2] + 0.05));
      }
    } },
  follow: { name: 'Follow button', group: 'Social', box: [480, 180], defaults: { text: 'FOLLOW', sub: '', color: '#fe2c55', accent: '#ffffff' },
    draw(ctx, e, t, d) {
      const [ki, ko] = io(t, d, 0.45), k = Math.min(back(ki), easeInOut(ko));
      const done = t > 1.2, press = t > 1.0 && t < 1.25 ? 0.92 : 1;
      ctx.save(); ctx.scale(k * press, k * press);
      pill(ctx, 0, 0, 400, 104, done ? '#3a3a3a' : e.color, e.accent, done ? '✓ FOLLOWING' : '+ ' + e.text, '', 44);
      ctx.restore();
      const pk = clamp((t - 0.4) / 0.55, 0, 1);
      if (t > 0.4 && ko > 0.5) pointer(ctx, 230 - 170 * easeInOut(pk), 140 - 125 * easeInOut(pk), t > 1.0 && t < 1.25);
    } },
  commentPrompt: { name: 'Comment prompt', group: 'Social', box: [900, 220], defaults: { text: 'Tell me in the comments!', sub: '', color: '#ffffff', accent: '#111111' },
    draw(ctx, e, t, d) {
      const [ki, ko] = io(t, d, 0.5), k = Math.min(back(ki), easeInOut(ko));
      ctx.save(); ctx.scale(k, k);
      ctx.fillStyle = e.color; roundRect(ctx, -420, -80, 840, 140, 40); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-300, 58); ctx.lineTo(-340, 110); ctx.lineTo(-250, 58); ctx.closePath(); ctx.fill();
      ctx.font = EMOJI(60); ctx.textBaseline = 'middle'; ctx.textAlign = 'center'; ctx.fillText('💬', -340, -8);
      ctx.fillStyle = e.accent; ctx.textAlign = 'left';
      if (t < 1.05) { for (let i = 0; i < 3; i++) { ctx.globalAlpha = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 9 - i)); ctx.beginPath(); ctx.arc(-240 + i * 40, -8, 12, 0, Math.PI * 2); ctx.fill(); } ctx.globalAlpha = 1; }
      else { const n = Math.max(1, Math.ceil(clamp((t - 1.0) / 1.0, 0, 1) * e.text.length)); ctx.font = font(800, 46); ctx.fillText(e.text.slice(0, n), -270, -6); }
      ctx.restore();
    } },
  endCard: { name: 'End screen (watch next)', group: 'Social', box: [1700, 900], defaults: { text: 'THANKS FOR WATCHING', sub: 'WATCH NEXT', color: '#ff0000', accent: '#ffffff', img1: '', img2: '', cap1: '', cap2: '' },
    // each box can show a picture of your own (a thumbnail of the video to watch next) with its own caption
    slots: [{ key: 'img1', cap: 'cap1', label: 'Left box' }, { key: 'img2', cap: 'cap2', label: 'Right box' }],
    draw(ctx, e, t, d, img) {
      const [ki, ko] = io(t, d, 0.8, 0.6), k = Math.min(easeOut(ki), easeInOut(ko));
      ctx.save(); ctx.globalAlpha *= k;
      ctx.fillStyle = e.accent; ctx.font = font(900, 70); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(e.text, 0, -360 + (1 - k) * -40);
      // two "watch next" boxes and a subscribe circle, where YouTube's end-screen elements go
      const box = (x, i) => {
        const kk = easeOut(clamp((t - 0.4 - i * 0.2) / 0.6, 0, 1));
        ctx.save(); ctx.translate(x, 20); ctx.scale(kk, kk);
        const pic = img && img(i === 0 ? e.img1 : e.img2), cap = (i === 0 ? e.cap1 : e.cap2) || '';
        ctx.fillStyle = 'rgba(0,0,0,0.55)'; roundRect(ctx, -330, -186, 660, 372, 22); ctx.fill();
        if (pic) {
          // the picture fills the box (cropped to fit), with the caption on a shade along the bottom
          ctx.save(); roundRect(ctx, -330, -186, 660, 372, 22); ctx.clip();
          const iw = pic.width || pic.naturalWidth, ih = pic.height || pic.naturalHeight, sc = Math.max(660 / iw, 372 / ih);
          ctx.drawImage(pic, -iw * sc / 2, -ih * sc / 2, iw * sc, ih * sc);
          if (cap) {
            const g = ctx.createLinearGradient(0, 70, 0, 186); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.8)');
            ctx.fillStyle = g; ctx.fillRect(-330, 70, 660, 116);
            ctx.fillStyle = '#fff'; ctx.font = font(800, 36); ctx.fillText(cap, 0, 140, 600);
          }
          ctx.restore();
        } else {
          ctx.fillStyle = e.accent; ctx.font = font(800, 40); ctx.fillText(cap || e.sub, 0, 0); ctx.font = EMOJI(54); ctx.fillText('▶️', 0, -80);
        }
        ctx.strokeStyle = e.accent; ctx.lineWidth = 6; roundRect(ctx, -330, -186, 660, 372, 22); ctx.stroke();
        ctx.restore();
      };
      box(-380, 0); box(380, 1);
      const kc = back(clamp((t - 0.9) / 0.6, 0, 1));
      ctx.save(); ctx.translate(0, 330); ctx.scale(kc, kc); pill(ctx, 0, 0, 440, 100, e.color, '#fff', 'SUBSCRIBE', '', 42); ctx.restore();
      ctx.restore();
    } },
  // tech HUD: corner brackets, small mono labels, a typed headline, a running clock and a filling bar
  hudFrame: { name: 'HUD frame', group: 'Info', box: [1500, 760], defaults: { text: 'THIS EDIT USED TO TAKE ME THREE HOURS', sub: 'REEL / MOTION LAB', color: '#e8f1ff', accent: '#4aa8ff' },
    draw(ctx, e, t, d) {
      const [ki, ko] = io(t, d, 0.7, 0.4), k = easeOut(ki), out = easeInOut(ko), W = 720, H = 360, c = 70;
      ctx.globalAlpha *= out;
      ctx.strokeStyle = e.color; ctx.lineWidth = 7; ctx.lineCap = 'square';
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const x = sx * (W + 120 * (1 - k)), y = sy * (H + 80 * (1 - k));
        ctx.beginPath(); ctx.moveTo(x, y - sy * c); ctx.lineTo(x, y); ctx.lineTo(x - sx * c, y); ctx.stroke();
      }
      const mono = size => `600 ${size}px "SF Mono", Menlo, ui-monospace, monospace`;
      ctx.fillStyle = hexAlpha(e.color, 0.7); ctx.font = mono(28); ctx.textBaseline = 'top'; ctx.textAlign = 'left';
      ctx.fillText(e.sub, -W + 30, -H + 24);
      ctx.textAlign = 'right'; const clock = Math.max(0, t) * 1000; ctx.fillText(`REC ${String(Math.floor(clock / 60000)).padStart(2, '0')}:${String(Math.floor(clock / 1000) % 60).padStart(2, '0')}.${String(Math.floor(clock / 10) % 100).padStart(2, '0')}`, W - 30, -H + 24);
      // the headline types itself, two lines at most
      const txt = String(e.text), n = Math.floor(clamp((t - 0.4) / Math.max(0.6, Math.min(d * 0.45, txt.length * 0.045)), 0, 1) * txt.length);
      ctx.font = mono(62); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = e.color;
      const words = txt.slice(0, n).split(' '), lines = ['']; for (const w of words) { const tl = (lines[lines.length - 1] + ' ' + w).trim(); if (ctx.measureText(tl).width > W * 1.75 && lines[lines.length - 1]) lines.push(w); else lines[lines.length - 1] = tl; }
      lines.slice(0, 2).forEach((l, i) => ctx.fillText(l + (i === lines.length - 1 && Math.floor(t * 2.5) % 2 ? '▍' : ''), -W + 60, -110 + i * 84));
      // a big clock counting up beside a bar that fills
      const kb = easeInOut(clamp((t - 0.6) / Math.max(0.8, d - 1.2), 0, 1)), secs = Math.floor(kb * 10630);
      ctx.font = mono(84); ctx.textAlign = 'right'; ctx.fillStyle = e.color;
      ctx.fillText(`${Math.floor(secs / 3600)}:${String(Math.floor(secs / 60) % 60).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`, W - 60, 60);
      ctx.fillStyle = hexAlpha(e.color, 0.15); ctx.fillRect(-W + 60, 130, 2 * W - 120, 26);
      ctx.fillStyle = e.accent; ctx.shadowColor = e.accent; ctx.shadowBlur = 18; ctx.fillRect(-W + 60, 130, (2 * W - 120) * kb, 26);
    } },
  // a growing bar chart with a big counting figure and a ring filling to a percentage (type them in)
  chart: { name: 'Growth chart', group: 'Info', box: [1150, 680], defaults: { text: '+312%', sub: '78%', color: '#161616', accent: '#ff3b1f' },
    draw(ctx, e, t, d) {
      const [ki, ko] = io(t, d, 0.5, 0.4), out = easeInOut(ko);
      ctx.globalAlpha *= out;
      ctx.save(); ctx.scale(0.9 + 0.1 * easeOut(ki), 0.9 + 0.1 * easeOut(ki));
      ctx.fillStyle = '#f3f1ec'; ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 40; roundRect(ctx, -560, -320, 1120, 640, 36); ctx.fill(); ctx.shadowBlur = 0;
      const grow = easeOut(clamp((t - 0.3) / Math.max(0.8, Math.min(2.2, d * 0.6)), 0, 1));
      // the big figure counts up (keeps the + and %)
      const m = String(e.text).match(/^([^0-9-]*)(-?[0-9.,]+)(.*)$/), target = m ? parseFloat(m[2].replace(/,/g, '')) : 0;
      ctx.fillStyle = e.color; ctx.font = font(900, 120); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
      ctx.fillText(m ? `${m[1]}${Math.round(target * grow).toLocaleString()}` : e.text, -500, -150);
      if (m && m[3]) { const w = ctx.measureText(`${m[1]}${Math.round(target * grow).toLocaleString()}`).width; ctx.fillStyle = e.accent; ctx.fillText(m[3], -500 + w, -150); }
      // bars, the last one in the accent colour
      const n = 12;
      for (let i = 0; i < n; i++) {
        const h = (60 + 300 * ((i + 1) / n) ** 1.6 * (0.8 + 0.2 * rnd(i, 3))) * easeOut(clamp(grow * 1.6 - i * 0.05, 0, 1));
        ctx.fillStyle = i === n - 1 ? e.accent : e.color; ctx.fillRect(40 + i * 40, 250 - h, 24, h);
      }
      // the ring
      // (1.20) any percentage: the number counts up to what was typed (700 % says 700%); past 100 the ring is full and
      // goes round again, a lap at a time, the newest lap on top
      const want = Math.max(0, parseFloat(String(e.sub || '').replace(/,/g, '')) || 0), pct = (want / 100) * grow;
      const laps = Math.floor(pct), part = pct - laps;
      ctx.lineWidth = 22; ctx.strokeStyle = hexAlpha(e.color, 0.12); ctx.beginPath(); ctx.arc(-370, 110, 110, 0, Math.PI * 2); ctx.stroke();
      ctx.lineCap = 'round';
      if (laps >= 1) { ctx.strokeStyle = laps >= 2 ? hexAlpha(e.accent, 0.75) : e.accent; ctx.beginPath(); ctx.arc(-370, 110, 110, 0, Math.PI * 2); ctx.stroke(); }
      if (part > 0.001) {
        ctx.strokeStyle = e.accent; ctx.beginPath(); ctx.arc(-370, 110, 110, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * part); ctx.stroke();
        if (laps >= 1) { ctx.fillStyle = e.color; ctx.beginPath(); ctx.arc(-370 + 110 * Math.cos(-Math.PI / 2 + Math.PI * 2 * part), 110 + 110 * Math.sin(-Math.PI / 2 + Math.PI * 2 * part), 6, 0, Math.PI * 2); ctx.fill(); } // where the new lap has got to
      }
      const label = `${Math.round(want * grow).toLocaleString()}%`;
      ctx.fillStyle = e.color; ctx.font = font(800, label.length > 6 ? 40 : label.length > 4 ? 46 : 54); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, -370, 112);
      ctx.restore();
    } },
  // a list that rolls through, one line at a time to the bright middle (Not an editor → Not a team. → Not a budget)
  wordSwitch: { name: 'Word switcher', group: 'Info', box: [1300, 520], defaults: { text: 'Not an editor | Not a team. | Not a budget.', sub: '→', color: '#ffffff', accent: '#ffb02a' },
    draw(ctx, e, t, d) {
      const items = String(e.text).split(/\s*[|\n]\s*/).filter(Boolean);
      if (!items.length) return;
      const [ki, ko] = io(t, d, 0.4, 0.4); ctx.globalAlpha *= Math.min(ki, easeInOut(ko));
      const per = Math.max(0.6, (d - 0.6) / items.length), f = clamp(t / per, 0, items.length - 1);
      const idx = Math.floor(f), frac = f - idx, move = easeInOut(clamp((frac - 0.6) / 0.4, 0, 1)), pos = idx + (idx < items.length - 1 ? move : 0);
      ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      for (let i = 0; i < items.length; i++) {
        const y = (i - pos) * 120, dist = Math.abs(i - pos);
        if (dist > 2.2) continue;
        const near = clamp(1 - dist, 0, 1);
        ctx.globalAlpha = clamp(0.95 - dist * 0.42, 0, 1) * Math.min(ki, easeInOut(ko));
        ctx.fillStyle = near > 0.5 ? e.color : hexAlpha(e.color, 0.7); ctx.font = font(near > 0.5 ? 800 : 500, 72 + 16 * near);
        ctx.fillText(items[i], -420, y);
      }
      ctx.globalAlpha = Math.min(ki, easeInOut(ko)); ctx.fillStyle = e.accent; ctx.font = font(800, 80); ctx.textAlign = 'right'; ctx.fillText(e.sub || '→', -450, 0);
    } },
  // little browser tabs and cards flying in to scatter round a headline ("14 TABS open.")
  cardScatter: { name: 'Scattered cards', group: 'Info', box: [1500, 800], defaults: { text: '14 TABS', sub: 'open.', color: '#ffffff', accent: '#ff6a3d' },
    draw(ctx, e, t, d) {
      const [ki, ko] = io(t, d, 0.9, 0.4), out = easeInOut(ko);
      ctx.globalAlpha *= out;
      const n = 14;
      for (let i = 0; i < n; i++) {
        const k = easeOut(clamp(ki * 1.6 - i * 0.04, 0, 1)), a = rnd(i, 1) * Math.PI * 2, r = 360 + rnd(i, 2) * 300;
        const x = Math.cos(a) * r * 1.4 * k + (1 - k) * (rnd(i, 3) - 0.5) * 3000, y = Math.sin(a) * r * 0.7 * k + (1 - k) * 900 + Math.sin(t * 1.5 + i) * 6;
        ctx.save(); ctx.translate(x, y); ctx.rotate((rnd(i, 4) - 0.5) * 0.5 * k + (1 - k) * 1.5); ctx.globalAlpha *= Math.min(1, k * 2) * 0.92;
        ctx.fillStyle = '#1d1f26'; ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 20; roundRect(ctx, -110, -34, 220, 68, 12); ctx.fill(); ctx.shadowBlur = 0;
        ctx.fillStyle = [e.accent, '#4aa8ff', '#5ad17a', '#ffd60a'][i % 4]; ctx.beginPath(); ctx.arc(-80, 0, 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.75)'; roundRect(ctx, -58, -10, 120 * (0.5 + rnd(i, 5) * 0.5), 9, 4); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.35)'; roundRect(ctx, -58, 6, 80, 7, 3); ctx.fill();
        ctx.restore();
      }
      const kt = back(clamp((t - 0.35) / 0.5, 0, 1));
      ctx.save(); ctx.scale(Math.max(0.01, kt), Math.max(0.01, kt)); ctx.textBaseline = 'middle';
      ctx.font = font(900, 120); const w1 = ctx.measureText(e.text + ' ').width;
      ctx.font = 'italic 500 128px Didot, "Bodoni 72", Georgia, serif'; const w2 = ctx.measureText(e.sub).width;
      let x = -(w1 + w2) / 2; ctx.textAlign = 'left';
      ctx.font = font(900, 120); ctx.fillStyle = e.color; ctx.fillText(e.text + ' ', x, 0); x += w1;
      ctx.font = 'italic 500 128px Didot, "Bodoni 72", Georgia, serif'; ctx.fillStyle = e.accent; ctx.fillText(e.sub, x, 4);
      ctx.restore();
    } },
  counter: { name: 'Number counter', group: 'Info', box: [600, 220], defaults: { text: '1000', sub: 'subscribers', color: '#ffffff', accent: '#ffb02a' },
    draw(ctx, e, t, d) {
      const [, ko] = io(t, d); ctx.globalAlpha *= easeInOut(ko);
      const k = easeOut(clamp(t / Math.max(0.3, d - Math.min(1.2, d * 0.2)), 0, 1)); // counts across the clip's length (drag it longer = slower), landing just before the end
      ctx.textAlign = 'center'; ctx.fillStyle = e.color; ctx.font = font(900, 120); ctx.textBaseline = 'middle';
      ctx.fillText(counterText(e.text, k), 0, -20, 560);
      ctx.fillStyle = e.accent; ctx.font = font(700, 40); ctx.fillText(e.sub, 0, 70, 580);
    } },
  progressBar: { name: 'Progress bar', group: 'Info', box: [900, 120], defaults: { text: 'Loading', sub: '', color: '#ffb02a', accent: '#222222' },
    draw(ctx, e, t, d) {
      const k = easeInOut(clamp(t / Math.max(0.5, d - 0.4), 0, 1));
      ctx.fillStyle = e.accent; roundRect(ctx, -420, -18, 840, 36, 18); ctx.fill();
      ctx.fillStyle = e.color; roundRect(ctx, -420, -18, Math.max(36, 840 * k), 36, 18); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = font(700, 34); ctx.textBaseline = 'bottom'; ctx.fillText(`${e.text} ${Math.round(k * 100)}%`, -420, -30);
    } },
  // ---------------------------------------------------------------- style packs (1.7.0)
  docLower: { name: 'Lower third — documentary', group: 'Lower thirds', box: [900, 170], defaults: { text: 'Serengeti, Tanzania', sub: 'THE GREAT MIGRATION', color: '#ffffff', accent: '#d4a64a' },
    draw(ctx, e, t, d) {
      const [ki, ko] = io(t, d, 1.4, 0.6), out = easeInOut(ko);
      const line = easeInOut(clamp(ki * 1.5, 0, 1)), txt = easeOut(clamp((ki - 0.3) / 0.7, 0, 1));
      ctx.globalAlpha *= out;
      ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 14;
      ctx.fillStyle = e.accent; ctx.fillRect(-430, -2, 640 * line, 3);
      ctx.save(); ctx.globalAlpha *= txt;
      ctx.fillStyle = e.color; ctx.font = `italic 400 64px Georgia, 'Times New Roman', serif`; ctx.textBaseline = 'alphabetic'; ctx.fillText(e.text, -430, -22 + (1 - txt) * 14);
      ctx.fillStyle = e.accent; ctx.font = font(600, 26); ctx.textBaseline = 'top';
      let x = -430; for (const ch of String(e.sub)) { ctx.fillText(ch, x, 20 - (1 - txt) * 10); x += ctx.measureText(ch).width + 5; } // spaced small caps
      ctx.restore();
    } },
  locStamp: { name: 'Location stamp (typed)', group: 'Info', box: [820, 150], defaults: { text: 'NAIROBI, KENYA', sub: '14 MARCH 2026', color: '#ffffff', accent: '#d4a64a' },
    draw(ctx, e, t, d) {
      const [, ko] = io(t, d, 0.5, 0.5); ctx.globalAlpha *= easeInOut(ko);
      const a = String(e.text), b = String(e.sub), n = Math.floor(t * 20), na = Math.min(a.length, n), nb = clamp(n - a.length - 4, 0, b.length);
      ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 10;
      ctx.fillStyle = e.accent; ctx.fillRect(-400, -46, 8, na ? 96 : 0);
      ctx.font = `600 46px Menlo, 'Courier New', monospace`; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = e.color;
      ctx.fillText(a.slice(0, na), -372, -4);
      ctx.font = `500 30px Menlo, 'Courier New', monospace`; ctx.fillStyle = e.accent; ctx.fillText(b.slice(0, nb), -372, 42);
      const blink = Math.floor(t * 2.5) % 2 === 0, typingA = na < a.length;
      if (blink || n < a.length + b.length + 4) {
        ctx.font = `600 ${typingA ? 46 : 30}px Menlo, monospace`;
        const x = -372 + ctx.measureText(typingA ? a.slice(0, na) : b.slice(0, nb)).width + 4;
        ctx.fillStyle = e.color; ctx.fillRect(x, typingA ? -40 : 14, typingA ? 24 : 16, typingA ? 42 : 30);
      }
    } },
  mapPin: { name: 'Map pin', group: 'Call-outs', box: [520, 420], defaults: { text: 'Base camp', sub: '', color: '#ff3b30', accent: '#ffffff' },
    draw(ctx, e, t, d) {
      const [ki, ko] = io(t, d, 0.7), k = back(clamp(ki, 0, 1)), out = easeInOut(ko);
      ctx.globalAlpha *= out;
      const ring = (t * 0.9) % 1; // pulse on the ground
      ctx.strokeStyle = hexAlpha(e.color, 0.8 * (1 - ring)); ctx.lineWidth = 5;
      ctx.beginPath(); ctx.ellipse(0, 110, 20 + ring * 90, (20 + ring * 90) * 0.35, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.save(); ctx.translate(0, -260 * (1 - k));
      ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 6;
      ctx.fillStyle = e.color; ctx.beginPath(); ctx.arc(0, -10, 52, Math.PI * 0.82, Math.PI * 2.18); ctx.lineTo(0, 108); ctx.closePath(); ctx.fill();
      ctx.shadowColor = 'transparent'; ctx.fillStyle = e.accent; ctx.beginPath(); ctx.arc(0, -10, 20, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      if (e.text) {
        const lk = clamp((ki - 0.5) / 0.5, 0, 1); ctx.globalAlpha *= lk;
        ctx.font = font(800, 40); const w = ctx.measureText(e.text).width + 44;
        ctx.fillStyle = 'rgba(15,15,18,0.82)'; roundRect(ctx, 76, -80, w, 64, 32); ctx.fill();
        ctx.fillStyle = e.accent; ctx.textBaseline = 'middle'; ctx.fillText(e.text, 98, -47);
      }
    } },
  routeMap: { name: 'Travel route map', group: 'Info', box: [1240, 720], defaults: { text: 'Lisbon', sub: 'Marrakesh', color: '#f1e5c8', accent: '#e5484d' },
    draw(ctx, e, t, d) {
      const [ki, ko] = io(t, d, 0.6, 0.5), out = easeInOut(ko), s = 0.92 + 0.08 * easeOut(ki);
      ctx.globalAlpha *= Math.min(easeOut(ki), out); ctx.scale(s, s);
      ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10;
      ctx.fillStyle = e.color; roundRect(ctx, -600, -340, 1200, 680, 28); ctx.fill(); ctx.shadowColor = 'transparent';
      ctx.save(); roundRect(ctx, -600, -340, 1200, 680, 28); ctx.clip();
      ctx.fillStyle = '#b9d7e0'; ctx.fillRect(-600, -340, 1200, 680); // sea
      ctx.fillStyle = e.color; // land: a few soft blobs, the same every time
      for (let i = 0; i < 7; i++) { const x = -560 + rnd(i, 21) * 1120, y = -300 + rnd(i, 22) * 600, r = 120 + rnd(i, 23) * 170; ctx.beginPath(); ctx.ellipse(x, y, r, r * (0.55 + rnd(i, 24) * 0.4), rnd(i, 25) * 3, 0, Math.PI * 2); ctx.fill(); }
      ctx.strokeStyle = 'rgba(80,70,50,0.12)'; ctx.lineWidth = 2;
      for (let x = -600; x <= 600; x += 100) { ctx.beginPath(); ctx.moveTo(x, -340); ctx.lineTo(x, 340); ctx.stroke(); }
      for (let y = -340; y <= 340; y += 100) { ctx.beginPath(); ctx.moveTo(-600, y); ctx.lineTo(600, y); ctx.stroke(); }
      ctx.restore();
      const A = [-380, 120], B = [390, -110], C = [0, -300], k = easeInOut(clamp((t - 0.5) / Math.max(0.6, Math.min(2.4, d - 1.2)), 0, 1));
      const at = u => [(1 - u) ** 2 * A[0] + 2 * (1 - u) * u * C[0] + u * u * B[0], (1 - u) ** 2 * A[1] + 2 * (1 - u) * u * C[1] + u * u * B[1]];
      ctx.strokeStyle = e.accent; ctx.lineWidth = 7; ctx.setLineDash([18, 14]); ctx.lineCap = 'round';
      ctx.beginPath(); for (let i = 0; i <= 60; i++) { const u = (i / 60) * k, [x, y] = at(u); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); ctx.setLineDash([]);
      const dot = (p, label, on) => {
        ctx.globalAlpha *= on; ctx.fillStyle = e.accent; ctx.beginPath(); ctx.arc(p[0], p[1], 16, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p[0], p[1], 6, 0, Math.PI * 2); ctx.fill();
        ctx.font = font(800, 38); ctx.fillStyle = '#2a2318'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText(label, p[0], p[1] + 26); ctx.textAlign = 'left';
        ctx.globalAlpha /= on || 1;
      };
      dot(A, e.text, 1); dot(B, e.sub, clamp(k * 4 - 3, 0.001, 1));
      if (k > 0 && k < 1) { const [x, y] = at(k), [x2, y2] = at(Math.min(1, k + 0.01)); ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(y2 - y, x2 - x));
        ctx.fillStyle = '#2a2318'; ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(-18, -16); ctx.lineTo(-10, 0); ctx.lineTo(-18, 16); ctx.closePath(); ctx.fill(); ctx.restore(); }
    } },
  bubbles: { name: 'Fizz bubbles', group: 'Particles', box: [1920, 1080], defaults: { text: '', sub: '', color: '#ffffff', accent: '#bfe9ff' },
    draw(ctx, e, t, d, _img, FW = 1920, FH = 1080) {
      const [ki, ko] = io(t, d, 0.3, 0.4); ctx.globalAlpha *= Math.min(ki, ko);
      for (let i = 0; i < 70; i++) {
        const r = 4 + rnd(i, 31) ** 2 * 26, sp = 140 + rnd(i, 32) * 320, y = FH / 2 + 40 - ((t * sp + rnd(i, 33) * (FH + 80)) % (FH + 80));
        const x = (rnd(i, 34) - 0.5) * FW + Math.sin(t * (2 + rnd(i, 35) * 3) + i) * 12;
        ctx.strokeStyle = hexAlpha(e.color, 0.75); ctx.lineWidth = Math.max(1.5, r * 0.12);
        ctx.fillStyle = hexAlpha(e.accent, 0.12); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = hexAlpha(e.color, 0.85); ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.22, 0, Math.PI * 2); ctx.fill();
      }
    } },
  vhs: { name: 'VHS tape look', group: 'Overlays', box: [1920, 1080], defaults: { text: 'PLAY ▶', sub: 'AM 10:24  NOV 13 1996', color: '#ffffff', accent: '#000000' },
    draw(ctx, e, t, d, _img, FW = 1920, FH = 1080) {
      const L = -FW / 2, T = -FH / 2;
      ctx.fillStyle = 'rgba(0,0,0,0.13)'; for (let y = T; y < -T; y += 4) ctx.fillRect(L, y, FW, 2); // scan lines
      const band = ((t * 0.23) % 1.3 - 0.15) * FH + T; // the tracking band rolls down
      for (let i = 0; i < 26; i++) { const y = band + rnd(i, Math.floor(t * 30)) * 70, w = FW * (0.2 + rnd(i, 41) * 0.8);
        ctx.fillStyle = `rgba(255,255,255,${0.05 + rnd(i, 42 + Math.floor(t * 30)) * 0.22})`; ctx.fillRect(L + rnd(i, 43) * (FW - w), y, w, 2); }
      ctx.font = `700 64px 'VCR OSD Mono', Menlo, monospace`; ctx.textBaseline = 'top'; ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 0; ctx.shadowOffsetX = 4; ctx.shadowOffsetY = 4;
      ctx.fillStyle = e.color;
      if (t < 3 || Math.floor(t * 1.5) % 2 === 0) ctx.fillText(e.text, L + 80, T + 64);
      ctx.font = `700 48px 'VCR OSD Mono', Menlo, monospace`; ctx.textBaseline = 'bottom'; ctx.fillText(e.sub, L + 80, -T - 64);
      const s = Math.floor(t), clock = `SP ${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
      ctx.textAlign = 'right'; ctx.fillText(clock, -L - 80, -T - 64); ctx.textAlign = 'left';
    } },
  scoreBug: { name: 'Score bug', group: 'Info', box: [820, 96], defaults: { text: 'HOME 2', sub: 'AWAY 1', color: '#0a2a66', accent: '#ffcc00' },
    draw(ctx, e, t, d) {
      const [ki, ko] = io(t, d, 0.5, 0.4), k = Math.min(easeOut(ki), easeInOut(ko));
      const team = s => { const m = /^(.*?)\s*(\d+)$/.exec(String(s).trim()); return m ? [m[1] || '—', m[2]] : [String(s), '0']; };
      const [n1, s1] = team(e.text), [n2, s2] = team(e.sub);
      ctx.save(); ctx.beginPath(); ctx.rect(-410, -48, 820 * k, 96); ctx.clip();
      ctx.fillStyle = e.color; ctx.fillRect(-410, -40, 820, 80);
      ctx.font = font(800, 38); ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff'; ctx.fillText(n1.slice(0, 10), -390, 0); ctx.fillText(n2.slice(0, 10), -60, 0);
      ctx.fillStyle = e.accent; ctx.fillRect(-150, -40, 74, 80); ctx.fillRect(180, -40, 74, 80);
      ctx.fillStyle = '#111'; ctx.textAlign = 'center'; ctx.font = font(900, 46); ctx.fillText(s1, -113, 2); ctx.fillText(s2, 217, 2);
      const s = 12 * 60 - Math.floor(t); ctx.fillStyle = '#000'; ctx.fillRect(254, -40, 156, 80);
      ctx.fillStyle = '#fff'; ctx.font = font(700, 36); ctx.fillText(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, 332, 2);
      ctx.restore();
    } },
  replayBug: { name: 'Replay badge', group: 'Overlays', box: [440, 150], defaults: { text: 'REPLAY', sub: '', color: '#ffffff', accent: '#e5484d' },
    draw(ctx, e, t, d) {
      const [ki, ko] = io(t, d, 0.35, 0.3), k = Math.min(easeOut(ki), easeInOut(ko));
      ctx.globalAlpha *= k; ctx.translate((1 - k) * 200, 0); ctx.transform(1, 0, -0.22, 1, 0, 0);
      ctx.fillStyle = e.accent; ctx.fillRect(-200, -50, 400, 100);
      ctx.save(); ctx.beginPath(); ctx.rect(-200, -50, 400, 100); ctx.clip(); ctx.fillStyle = 'rgba(255,255,255,0.18)';
      for (let i = -6; i < 8; i++) { const x = i * 60 + ((t * 160) % 60); ctx.fillRect(x, -50, 24, 100); } ctx.restore();
      ctx.fillStyle = e.color; ctx.font = font(900, 62); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(e.text, 0, 3);
      if (Math.floor(t * 2) % 2 === 0) { ctx.fillStyle = e.color; ctx.beginPath(); ctx.arc(-168, 0, 9, 0, Math.PI * 2); ctx.fill(); }
    } },
  newsTicker: { name: 'News ticker', group: 'Lower thirds', box: [1920, 190], defaults: { text: 'BREAKING NEWS', sub: 'Your headline goes here  •  More details scroll along the bottom  •  Stay with us for updates', color: '#d71920', accent: '#ffffff' },
    draw(ctx, e, t, d, _img, FW = 1920) {
      const [ki, ko] = io(t, d, 0.6, 0.4), k = Math.min(easeOut(ki), easeInOut(ko)), L = -FW / 2;
      ctx.save(); ctx.beginPath(); ctx.rect(L, -100, FW * k, 200); ctx.clip();
      ctx.font = font(900, 52); const lw = ctx.measureText(e.text).width + 70;
      ctx.fillStyle = e.color; ctx.fillRect(L + 60, -82, lw, 82);
      ctx.fillStyle = e.accent; ctx.fillRect(L + 60 + lw, -82, Math.min(FW - 120 - lw, 900), 82);
      ctx.fillStyle = e.accent; ctx.textBaseline = 'middle'; ctx.fillText(e.text, L + 95, -40);
      ctx.fillStyle = e.color; ctx.font = font(800, 38); ctx.fillText('LIVE', L + 90 + lw, -40);
      ctx.fillStyle = '#0d1424'; ctx.fillRect(L, 6, FW, 64);
      ctx.fillStyle = e.accent; ctx.font = font(600, 36);
      const msg = `${e.sub}     •     `, mw = Math.max(200, ctx.measureText(msg).width), off = (t * 170) % mw;
      for (let x = L + FW * 0.3 - off; x < -L; x += mw) ctx.fillText(msg, x, 39);
      ctx.restore();
    } },
  emojiPop: { name: 'Emoji pop', group: 'Social', box: [300, 300], defaults: { text: '🔥', sub: '', color: '#ffffff', accent: '#ffffff' },
    draw(ctx, e, t, d) {
      const [ki, ko] = io(t, d, 0.5), k = Math.min(elastic(ki), easeInOut(ko));
      ctx.rotate(Math.sin(t * 6) * 0.08); ctx.scale(Math.max(0.01, k), Math.max(0.01, k));
      ctx.font = font(400, 220, 'Apple Color Emoji, Segoe UI Emoji, sans-serif'); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(e.text, 0, 10);
    } },

  // ---------------------------------------------------------------- compare (1.21): for comparison videos
  // Pictures side by side: drop your pictures in the boxes (MEDIA → the box, or CHOOSE…), name each one. The winner
  // (its number in Winner, or a * at the end of its name) gets a ring and a crown after the others are in.
  cmpTwo: { name: 'Side by side — two pictures', group: 'Compare', box: [1800, 900],
    defaults: { text: 'Same prompt, two models', sub: '', color: '#ffffff', accent: '#ffb02a', img1: '', img2: '', cap1: 'Model A', cap2: 'Model B', win: '' },
    fields: [{ key: 'text', label: 'Heading' }, { key: 'win', label: 'Winner (1 or 2)' }],
    slots: [{ key: 'img1', cap: 'cap1', label: 'Left', capLabel: 'Its name' }, { key: 'img2', cap: 'cap2', label: 'Right', capLabel: 'Its name' }],
    draw(ctx, e, t, d, img) { compareN(ctx, e, t, d, img, 2); } },
  cmpThree: { name: 'Side by side — three pictures', group: 'Compare', box: [1800, 800],
    defaults: { text: 'Three samplers, same seed', sub: '', color: '#ffffff', accent: '#ffb02a', img1: '', img2: '', img3: '', cap1: 'Euler', cap2: 'DPM++ 2M', cap3: 'UniPC', win: '' },
    fields: [{ key: 'text', label: 'Heading' }, { key: 'win', label: 'Winner (1–3)' }],
    slots: [1, 2, 3].map(i => ({ key: 'img' + i, cap: 'cap' + i, label: ['Left', 'Middle', 'Right'][i - 1], capLabel: 'Its name' })),
    draw(ctx, e, t, d, img) { compareN(ctx, e, t, d, img, 3); } },
  cmpGrid: { name: 'Grid of four', group: 'Compare', box: [1500, 1000],
    defaults: { text: 'Four settings compared', sub: '', color: '#ffffff', accent: '#ffb02a', img1: '', img2: '', img3: '', img4: '', cap1: 'Steps 10', cap2: 'Steps 20', cap3: 'Steps 30', cap4: 'Steps 50', win: '' },
    fields: [{ key: 'text', label: 'Heading' }, { key: 'win', label: 'Winner (1–4)' }],
    slots: [1, 2, 3, 4].map(i => ({ key: 'img' + i, cap: 'cap' + i, label: ['Top left', 'Top right', 'Bottom left', 'Bottom right'][i - 1], capLabel: 'Its name' })),
    draw(ctx, e, t, d, img) { compareN(ctx, e, t, d, img, 4, 2); } },
  // Before and after: the "before" picture, wiped across to the "after", back to halfway, a handle on the line.
  cmpWipe: { name: 'Before / after wipe', group: 'Compare', box: [1600, 900],
    defaults: { text: '', sub: '', color: '#ffffff', accent: '#ffb02a', img1: '', img2: '', cap1: 'BEFORE', cap2: 'AFTER' },
    fields: [{ key: 'text', label: 'Heading (optional)' }],
    slots: [{ key: 'img1', cap: 'cap1', label: 'Before', capLabel: 'Its label' }, { key: 'img2', cap: 'cap2', label: 'After', capLabel: 'Its label' }],
    draw(ctx, e, t, d, img) {
      const [ki, ko] = io(t, d, 0.5, 0.45), k = easeOut(ki) * easeInOut(ko);
      const a = img && img(e.img1), b = img && img(e.img2);
      const asp = clamp(aspectOf(a || b), 0.5, 2.4), top = e.text ? 80 : 0;
      let w = 1600, h = w / asp; if (h > 880 - top) { h = 880 - top; w = h * asp; }
      const y0 = -(h + top) / 2 + top;
      heading(ctx, e.text, y0 - 50, k, e.color);
      // the line: from the right edge across to the left (all "after"), then back to the middle
      const s1 = easeInOut(clamp((t - 0.6) / 1.1, 0, 1)), s2 = easeInOut(clamp((t - 1.9) / 0.7, 0, 1));
      const at = 1 - s1 + 0.5 * s2; // 1 → 0 → 0.5 of the width
      ctx.save(); ctx.globalAlpha *= k; ctx.translate(0, (1 - k) * 40);
      ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 12; ctx.fillStyle = '#000'; roundRect(ctx, -w / 2, y0, w, h, 22); ctx.fill(); ctx.shadowColor = 'transparent';
      picBox(ctx, b, -w / 2, y0, w, h, 22, 'B', e.accent);
      const lx = -w / 2 + w * at;
      ctx.save(); ctx.beginPath(); ctx.rect(-w / 2, y0, w * at, h); ctx.clip(); picBox(ctx, a, -w / 2, y0, w, h, 22, 'A', e.accent); ctx.restore();
      if (at > 0.002 && at < 0.998) {
        ctx.fillStyle = '#fff'; ctx.fillRect(lx - 3, y0, 6, h);
        ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 14; ctx.beginPath(); ctx.arc(lx, y0 + h / 2, 38, 0, Math.PI * 2); ctx.fill(); ctx.shadowColor = 'transparent';
        ctx.fillStyle = '#111'; ctx.font = font(900, 30); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('◀ ▶', lx, y0 + h / 2 + 1);
      }
      // each label shows while its side has room
      ctx.save(); ctx.globalAlpha *= clamp((at * w - 60) / 160, 0, 1); ctx.textAlign = 'left';
      ctx.font = font(800, 38); const w1 = ctx.measureText(e.cap1 || '').width; tag(ctx, e.cap1, -w / 2 + 30 + (w1 + 46) / 2, y0 + 50, 'rgba(18,18,20,.85)', e.color); ctx.restore();
      ctx.save(); ctx.globalAlpha *= clamp(((1 - at) * w - 60) / 160, 0, 1);
      ctx.font = font(800, 38); const w2 = ctx.measureText(e.cap2 || '').width; tag(ctx, e.cap2, w / 2 - 30 - (w2 + 46) / 2, y0 + 50, e.accent, '#111'); ctx.restore();
      ctx.restore();
    } },
  // Versus: two sides slam in, a VS bursts in the middle (with a flash and a shake). A picture each is optional
  // (an app's screenshot or logo); the names go under them.
  cmpVs: { name: 'Versus (A vs B)', group: 'Compare', box: [1800, 860],
    defaults: { text: '', sub: '', color: '#ffffff', accent: '#ff3b30', img1: '', img2: '', cap1: 'App A', cap2: 'App B' },
    fields: [{ key: 'text', label: 'Heading (optional)' }],
    slots: [{ key: 'img1', cap: 'cap1', label: 'Left side', capLabel: 'Its name' }, { key: 'img2', cap: 'cap2', label: 'Right side', capLabel: 'Its name' }],
    draw(ctx, e, t, d, img) {
      if (e.look === 'arcade') { arcadeVs(ctx, e, t, d, img); return; }
      const [, ko] = io(t, d, 0.5, 0.45), o = easeInOut(ko);
      const pics = [img && img(e.img1), img && img(e.img2)];
      const slam = easeOut(clamp(t / 0.45, 0, 1)), hit = clamp((t - 0.45) / 0.25, 0, 1);
      const shake = t > 0.45 && t < 0.75 ? Math.sin(t * 90) * 14 * (1 - hit) : 0;
      ctx.save(); ctx.globalAlpha *= o; ctx.translate(shake, 0);
      heading(ctx, e.text, -380, easeOut(clamp((t - 0.6) / 0.4, 0, 1)), e.color);
      const side = (i, sgn) => {
        const W = 800, H = 560, x = sgn * (460 + (1 - slam) * 1400);
        ctx.save(); ctx.translate(x, 0); ctx.rotate(sgn * -0.03);
        ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 36; ctx.shadowOffsetY = 14;
        ctx.fillStyle = i ? e.accent : (e.colA || '#2a7cff'); roundRect(ctx, -W / 2 - 10, -H / 2 - 10, W + 20, H + 20, 30); ctx.fill(); ctx.shadowColor = 'transparent';
        picBox(ctx, pics[i], -W / 2, -H / 2, W, H, 22, i ? 'B' : 'A', '#ffffff');
        ctx.restore();
        ctx.save(); ctx.globalAlpha *= easeOut(clamp((t - 0.55 - i * 0.1) / 0.35, 0, 1));
        tag(ctx, e['cap' + (i + 1)], x, 360, i ? e.accent : (e.colA || '#2a7cff'), '#fff', 48); ctx.restore();
      };
      side(0, -1); side(1, 1);
      // the VS: big, then landing, with a flash ring
      if (t > 0.4) {
        const v = back(clamp((t - 0.4) / 0.35, 0, 1)), sc = 1 + (1 - v) * 1.6;
        ctx.save(); ctx.scale(sc, sc); ctx.rotate(-0.08);
        ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(0, 0, 130, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 10; ctx.stroke();
        ctx.fillStyle = '#ffd60a'; ctx.font = font(900, 120, 'Impact, Avenir Next Condensed, sans-serif'); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('VS', 0, 6);
        ctx.restore();
        const fl = clamp((t - 0.45) / 0.35, 0, 1);
        if (fl < 1) { ctx.strokeStyle = hexAlpha('#ffffff', 1 - fl); ctx.lineWidth = 14 * (1 - fl); ctx.beginPath(); ctx.arc(0, 0, 140 + fl * 260, 0, Math.PI * 2); ctx.stroke(); }
      }
      ctx.restore();
    } },
  // (1.21) The versus video's own graphics. A and B's colours come from the versus setup (colA, colB).
  // Scoreboard: A's name and score, VS, B's score and name. A point lands with a pop and a flash on that side; the scores
  // over time are in steps ([{ t, a, b }], seconds into the clip), else the two numbers in its fields.
  vsScore: { name: 'Scoreboard', group: 'Compare', box: [1300, 130],
    defaults: { text: 'DiffusionBee', sub: 'Protoart Studio', sa: '0', sb: '0', colA: '#2a7cff', colB: '#ff8a1f', color: '#ffffff', accent: '#ffd60a' },
    fields: [{ key: 'text', label: 'Left name' }, { key: 'sa', label: 'Left score' }, { key: 'sub', label: 'Right name' }, { key: 'sb', label: 'Right score' }],
    slots: [{ key: 'img1', label: 'Left picture (Arcade)' }, { key: 'img2', label: 'Right picture (Arcade)' }],
    draw(ctx, e, t, d, img) {
      if (e.look === 'arcade') { arcadeScore(ctx, e, t, d, img); return; }
      const [ki, ko] = io(t, d, 0.45, 0.35), k = easeOut(ki) * easeInOut(ko);
      const steps = Array.isArray(e.steps) && e.steps.length ? e.steps : [{ t: 0, a: Number(e.sa) || 0, b: Number(e.sb) || 0 }];
      let i = 0; for (let j = 0; j < steps.length; j++) if (steps[j].t <= t + 1e-6) i = j;
      const cur = steps[i], prev = steps[i - 1] || cur, since = t - cur.t;
      const pop = side => (i > 0 && cur[side] !== prev[side] && since < 0.6) ? Math.sin(clamp(since / 0.6, 0, 1) * Math.PI) : 0;
      ctx.save(); ctx.globalAlpha *= k; ctx.translate(0, (1 - easeOut(ki)) * -160);
      const W = 1260, H = 110, half = W / 2;
      ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 8;
      ctx.fillStyle = 'rgba(14,14,18,.92)'; roundRect(ctx, -half, -H / 2, W, H, 22); ctx.fill(); ctx.shadowColor = 'transparent';
      const panel = (sgn, col, name, score, p) => {
        ctx.save();
        ctx.fillStyle = col; roundRect(ctx, sgn < 0 ? -half : 70, -H / 2, half - 70, H, 22); ctx.fill();
        if (p > 0) { ctx.fillStyle = hexAlpha('#ffffff', 0.5 * p); roundRect(ctx, sgn < 0 ? -half : 70, -H / 2, half - 70, H, 22); ctx.fill(); }
        ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle';
        ctx.textAlign = sgn < 0 ? 'left' : 'right';
        let nm = String(name || ''), fs = 44; ctx.font = font(800, fs);
        while (fs > 28 && ctx.measureText(nm).width > half - 240) { fs -= 2; ctx.font = font(800, fs); } // (a long name: smaller first)
        while (nm.length > 3 && ctx.measureText(nm).width > half - 240) nm = nm.slice(0, -2) + '…';
        ctx.fillText(nm, sgn < 0 ? -half + 34 : half - 34, 2);
        const sx = sgn < 0 ? -130 : 130, sc = 1 + 0.45 * p;
        ctx.translate(sx, 2); ctx.scale(sc, sc);
        ctx.font = font(900, 70, 'Impact, Avenir Next Condensed, sans-serif'); ctx.textAlign = 'center'; ctx.fillText(String(score), 0, 0);
        ctx.restore();
      };
      panel(-1, e.colA, e.text, cur.a, pop('a')); panel(1, e.colB, e.sub, cur.b, pop('b'));
      ctx.fillStyle = e.accent; ctx.font = font(900, 46, 'Impact, Avenir Next Condensed, sans-serif'); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('VS', 0, 3);
      ctx.restore();
    } },
  // Round title: a band whips in across the middle with ROUND n and the round's name, holds, and whips out.
  vsRound: { name: 'Round title', group: 'Compare', box: [1920, 420],
    defaults: { text: 'Quality', sub: 'ROUND 2', color: '#ffffff', accent: '#ffd60a', colA: '#2a7cff', colB: '#ff8a1f' },
    fields: [{ key: 'sub', label: 'Round' }, { key: 'text', label: 'What it is' }],
    draw(ctx, e, t, d, _img, W = 1920) {
      if (e.look === 'arcade') { arcadeRound(ctx, e, t, d, W); return; }
      const inK = easeOut(clamp(t / 0.35, 0, 1)), outK = easeInOut(clamp((t - (d - 0.32)) / 0.32, 0, 1));
      const x = (1 - inK) * -W * 1.2 + outK * W * 1.2, w = W + 400;
      ctx.save(); ctx.translate(x, 0); ctx.rotate(-0.04);
      // the two sides' colours as stripes behind, the band in front
      ctx.fillStyle = e.colA; ctx.fillRect(-w / 2, -150, w, 26);
      ctx.fillStyle = e.colB; ctx.fillRect(-w / 2, 124, w, 26);
      ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 40; ctx.fillStyle = 'rgba(12,12,16,.94)'; ctx.fillRect(-w / 2, -124, w, 248); ctx.shadowColor = 'transparent';
      const sub = String(e.sub || ''), ttl = String(e.text || '').toUpperCase();
      ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
      ctx.font = font(800, 44); const sw = ctx.measureText(sub).width + 60;
      const kb = back(clamp((t - 0.2) / 0.35, 0, 1));
      ctx.save(); ctx.translate(0, -62); ctx.scale(kb, kb); ctx.fillStyle = e.accent; roundRect(ctx, -sw / 2, -34, sw, 68, 14); ctx.fill();
      ctx.fillStyle = '#111'; ctx.fillText(sub, 0, 3); ctx.restore();
      ctx.fillStyle = e.color; ctx.font = font(900, 118, 'Impact, Avenir Next Condensed, sans-serif');
      let size = 118; while (size > 60 && ctx.measureText(ttl).width > W - 200) { size -= 6; ctx.font = font(900, size, 'Impact, Avenir Next Condensed, sans-serif'); }
      const kt = easeOut(clamp((t - 0.28) / 0.3, 0, 1));
      ctx.globalAlpha *= kt; ctx.fillText(ttl, (1 - kt) * 120, 52);
      ctx.restore();
    } },
  // Spotlight: over the two windows, the side you're on stays bright with a frame in its colour; the other dims.
  // Which side, and when: sides ([[t, 'a' | 'b' | ''], …], seconds into the clip), from the pointer while recording.
  // ra, rb: the two windows' places on the picture (fractions of it: x, y, width, height).
  // (1.23) a hit: the whole picture shakes (how hard: e.amp, the Hype slider's), nothing drawn. The compositor shakes the frame.
  fxShake: { name: 'Screen shake', group: 'Effects', box: [1920, 1080], hidden: true, defaults: { amp: 26 }, draw() {} },
  // (1.23) a round won, like a fighting game: a white flash, impact lines bursting out, the picture punched in, a word
  vsImpact: { name: 'Impact (versus)', group: 'Compare', box: [1920, 1080], hidden: true, defaults: { word: '', color: '#ffffff', accent: '#ffd23f' },
    draw(ctx, e, t, d, _img, W = 1920, H = 1080) {
      // the picture punched in a little and back (what's under it, grabbed)
      const pk = clamp(t / 0.07, 0, 1) * (1 - clamp((t - 0.07) / 0.3, 0, 1));
      if (pk > 0) { const g = grab(ctx, [0, 0, 1, 1]); if (g) { const s = 1 + 0.07 * pk; ctx.drawImage(g, -W * s / 2, -H * s / 2, W * s, H * s); } }
      const f = 1 - clamp(t / 0.14, 0, 1);
      if (f > 0) { ctx.save(); ctx.globalAlpha *= f * 0.9; ctx.fillStyle = '#ffffff'; ctx.fillRect(-W / 2, -H / 2, W, H); ctx.restore(); }
      impactLines(ctx, clamp(t / 0.45, 0, 1), W, H, hexAlpha('#ffffff', 0.85), 11);
      if (e.word && t < d - 0.05) { const o = clamp((d - t) / 0.2, 0, 1); ctx.save(); ctx.globalAlpha *= o; ctx.translate(e.wx || 0, e.wy || -120); comicWord(ctx, String(e.word).toUpperCase(), t, e.accent || '#ffd23f'); ctx.restore(); }
    } },
  // (1.23) a comic-book word on its own (POW, BOOM, WHOA…), for a click or anywhere
  comicWord: { name: 'Comic word', group: 'Compare', box: [900, 600], defaults: { text: 'POW!', accent: '#ffd23f', color: '#14041a' }, fields: [{ key: 'text', label: 'Word' }],
    draw(ctx, e, t, d) { const o = clamp((d - t) / 0.2, 0, 1); ctx.save(); ctx.globalAlpha *= o; comicWord(ctx, String(e.text || 'POW!').toUpperCase(), t, e.accent, e.color, 150); ctx.restore(); } },
  // (1.23) SPLIT-SCREEN DUEL: the round's loser's side cracks like glass and shatters off; the winner's zooms to fill
  vsShatter: { name: 'Shatter (versus)', group: 'Compare', box: [1920, 1080], hidden: true,
    defaults: { lose: [0.02, 0.1, 0.46, 0.8], win: [0.52, 0.1, 0.46, 0.8], accent: '#ffd23f' },
    draw(ctx, e, t, d, _img, W = 1920, H = 1080) {
      if (!Array.isArray(e.lose) || !Array.isArray(e.win)) return;
      const crack = 0.32, back = Math.max(crack + 0.6, d - 0.45);
      const [lx, ly, lw, lh] = fracBox(e.lose, W, H), [wx, wy, ww, wh] = fracBox(e.win, W, H);
      const gl = grab(ctx, e.lose), gw = grab(ctx, e.win);
      const r = lcg(97), cx = lx + lw * (0.35 + r() * 0.3), cy = ly + lh * (0.35 + r() * 0.3);
      // the winner's side: zooming to fill the frame after the shatter, back into place at the end
      const zin = easeInOut(clamp((t - crack - 0.15) / 0.35, 0, 1)), zout = easeInOut(clamp((t - back) / 0.4, 0, 1)), z = zin * (1 - zout);
      const shards = 22, flyK = clamp((t - crack) / 0.7, 0, 1);
      // cracks first: lines from the point of impact, growing
      if (t < crack + 0.05 && gl) {
        const k = easeOut(clamp(t / crack, 0, 1));
        ctx.save(); ctx.beginPath(); ctx.rect(lx, ly, lw, lh); ctx.clip();
        ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 4; ctx.shadowColor = '#fff'; ctx.shadowBlur = 8;
        const rr = lcg(5);
        for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2 + rr() * 0.3, L = Math.max(lw, lh) * k * (0.5 + rr() * 0.6); ctx.beginPath(); ctx.moveTo(cx, cy);
          let x = cx, y = cy; for (let j = 1; j <= 4; j++) { x = cx + Math.cos(a + (rr() - 0.5) * 0.3) * L * j / 4; y = cy + Math.sin(a + (rr() - 0.5) * 0.3) * L * j / 4; ctx.lineTo(x, y); } ctx.stroke(); }
        ctx.restore();
      }
      if (t >= crack && t < back + 0.4) {
        // the hole the side leaves (dark), then its pieces flying off, turning, falling
        if (flyK < 1 || z > 0) { ctx.fillStyle = `rgba(5,4,10,${0.9 * (1 - zout)})`; ctx.fillRect(lx, ly, lw, lh); }
        if (gw && z > 0) {
          const s = Math.max(W / ww, H / wh), fx = -ww * s / 2, fy = -wh * s / 2;
          const x = wx + (fx - wx) * z, y = wy + (fy - wy) * z, w = ww + (ww * s - ww) * z, h = wh + (wh * s - wh) * z;
          ctx.save(); ctx.fillStyle = `rgba(0,0,0,${0.8 * z})`; ctx.fillRect(-W / 2, -H / 2, W, H); ctx.drawImage(gw, x, y, w, h);
          ctx.strokeStyle = e.accent || '#ffd23f'; ctx.lineWidth = 8 * (1 - z) + 2; ctx.strokeRect(x, y, w, h); ctx.restore();
        }
        if (gl && flyK < 1) {
          const rs = lcg(41);
          for (let i = 0; i < shards; i++) {
            const a0 = (i / shards) * Math.PI * 2, a1 = ((i + 1) / shards) * Math.PI * 2, R = Math.hypot(lw, lh);
            const mx = cx + Math.cos((a0 + a1) / 2) * R * 0.3, my = cy + Math.sin((a0 + a1) / 2) * R * 0.3;
            const vx = Math.cos((a0 + a1) / 2) * (500 + rs() * 900) * (lx < 0 ? -1 : 1) * Math.sign(Math.cos((a0 + a1) / 2) || 1), vy = -300 - rs() * 500, spin = (rs() - 0.5) * 8;
            const tt = flyK, dx = vx * tt * 0.8 * (lx < 0 ? 1 : 1), dy = vy * tt + 2600 * tt * tt;
            ctx.save(); ctx.globalAlpha *= 1 - flyK * 0.6;
            ctx.translate(mx + dx, my + dy); ctx.rotate(spin * tt); ctx.translate(-mx, -my);
            ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a0) * R, cy + Math.sin(a0) * R); ctx.lineTo(cx + Math.cos(a1) * R, cy + Math.sin(a1) * R); ctx.closePath();
            ctx.save(); ctx.clip(); ctx.beginPath(); ctx.rect(lx, ly, lw, lh); ctx.clip(); ctx.drawImage(gl, lx, ly, lw, lh); ctx.restore();
            ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
          }
        }
      }
    } },
  // (1.23) K.O.: the loser's window knocked back, grey and spinning, and a giant K.O. stamped over it all
  vsKO: { name: 'K.O. (versus)', group: 'Compare', box: [1920, 1080], hidden: true, defaults: { lose: [0.02, 0.1, 0.46, 0.8], accent: '#e8361a' },
    draw(ctx, e, t, d, _img, W = 1920, H = 1080) {
      if (!Array.isArray(e.lose)) return;
      const [lx, ly, lw, lh] = fracBox(e.lose, W, H), g = grab(ctx, e.lose);
      const k = easeOut(clamp((t - 0.1) / 0.9, 0, 1)), out = clamp((d - t) / 0.35, 0, 1);
      if (g) {
        ctx.save(); ctx.fillStyle = `rgba(5,4,10,${0.92 * out})`; ctx.fillRect(lx, ly, lw, lh);
        ctx.globalAlpha *= out; ctx.translate(lx + lw / 2, ly + lh / 2); ctx.rotate(k * (lx < 0 ? -1 : 1) * 1.1); ctx.scale(1 - k * 0.55, 1 - k * 0.55);
        try { ctx.filter = `grayscale(${Math.min(1, k * 2)}) brightness(${1 - k * 0.35})`; } catch { /* old */ }
        ctx.drawImage(g, -lw / 2, -lh / 2, lw, lh); ctx.filter = 'none';
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6; ctx.strokeRect(-lw / 2, -lh / 2, lw, lh); ctx.restore();
      }
      const f = 1 - clamp(t / 0.12, 0, 1); if (f > 0) { ctx.save(); ctx.globalAlpha *= f * 0.85; ctx.fillStyle = '#ffffff'; ctx.fillRect(-W / 2, -H / 2, W, H); ctx.restore(); }
      const s = clamp((t - 0.35) / 0.14, 0, 1);
      if (s > 0) { ctx.save(); ctx.globalAlpha *= out * s; ctx.rotate(-0.08); ctx.scale(1 + (1 - easeOut(s)) * 3, 1 + (1 - easeOut(s)) * 3);
        arcadeText(ctx, 'K.O.', 0, 0, 380, { fill: FIRE, depth: 30, maxW: 1700 }); ctx.restore(); }
    } },
  // (1.23) THE WEIGH-IN: before round 1, each side's fight-night card (name, nickname, its stats), then the face-off:
  // the two pictures shaking toward each other
  vsWeighIn: { name: 'Weigh-in (versus)', group: 'Compare', box: [1920, 1080], hidden: true, multiline: ['statsA', 'statsB'],
    defaults: { a: 'ProtoArt Studio', b: 'DiffusionBee', nickA: 'The Local Heavyweight', nickB: 'The Challenger', statsA: '', statsB: '', colA: '#2a7cff', colB: '#ff8a1f' },
    fields: [{ key: 'nickA', label: 'Left nickname' }, { key: 'statsA', label: 'Left stats' }, { key: 'nickB', label: 'Right nickname' }, { key: 'statsB', label: 'Right stats' }],
    slots: [{ key: 'img1', label: 'Left picture' }, { key: 'img2', label: 'Right picture' }],
    draw(ctx, e, t, d, img, W = 1920, H = 1080) {
      const out = clamp((d - t) / 0.35, 0, 1), face = Math.max(1.6, d - 1.4);
      ctx.save(); ctx.globalAlpha *= easeInOut(out);
      ctx.fillStyle = 'rgba(6,4,12,.92)'; ctx.fillRect(-W / 2, -H / 2, W, H);
      ctx.save(); ctx.globalAlpha *= 0.35; sunburst(ctx, 1400, 24, t * 0.3, 'rgba(255,255,255,.08)', 'rgba(0,0,0,0)'); ctx.restore();
      const fk = easeOut(clamp((t - face) / 0.3, 0, 1));
      // FIGHT NIGHT across the top
      const hk = easeOut(clamp(t / 0.3, 0, 1));
      ctx.save(); ctx.globalAlpha *= hk * (1 - fk); ctx.translate(0, -420); arcadeText(ctx, 'FIGHT NIGHT · THE WEIGH-IN', 0, 0, 74, { depth: 6, maxW: 1700 }); ctx.restore();
      for (const [side, x0, dir] of [['A', -480, -1], ['B', 480, 1]]) {
        const col = e['col' + side], pic = img && img(e['img' + (side === 'A' ? 1 : 2)]);
        const k = easeOut(clamp((t - (side === 'A' ? 0.25 : 0.55)) / 0.35, 0, 1));
        // the card slides in, then at the face-off the pictures go to the middle, shaking at each other
        const shake = fk > 0 ? Math.sin(t * 60 + (side === 'A' ? 0 : 1)) * 10 * fk : 0;
        const x = x0 + (1 - k) * dir * 900 - fk * (x0 * 0.55) + shake;
        ctx.save(); ctx.translate(x, fk * 40); ctx.globalAlpha *= k;
        if (fk < 1) { ctx.save(); ctx.globalAlpha *= 1 - fk; plate(ctx, 0, 40, 760, 640, '#0d0b14', 0.06); plate(ctx, 0, -250, 760, 16, col, 0.06); ctx.restore(); }
        ctx.save(); ctx.translate(0, -100 + fk * 60); ctx.scale(1 + fk * 0.3, 1 + fk * 0.3); if (pic) portrait(ctx, pic, 330, 250, col, ''); else { ctx.fillStyle = hexAlpha(col, 0.35); ctx.fillRect(-165, -125, 330, 250); } ctx.restore();
        if (fk < 1) {
          ctx.save(); ctx.globalAlpha *= 1 - fk;
          arcadeText(ctx, String(e[side.toLowerCase()] || '').toUpperCase(), 0, 90, 64, { depth: 6, maxW: 700 });
          ctx.font = `italic 700 34px ${ARC_FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = col; ctx.fillText(`“${e['nick' + side] || ''}”`, 0, 150);
          const st = String(e['stats' + side] || '').split('\n').filter(Boolean).slice(0, 4);
          ctx.font = '600 30px "Avenir Next", sans-serif'; ctx.fillStyle = '#e9e3d6';
          st.forEach((line, i) => { const lk = clamp((t - 0.9 - i * 0.18) / 0.2, 0, 1); ctx.globalAlpha = lk * (1 - fk); ctx.fillText(line, 0, 210 + i * 44); });
          ctx.restore();
        }
        ctx.restore();
      }
      if (fk > 0) { ctx.save(); ctx.globalAlpha *= fk; ctx.scale(1 + (1 - fk) * 2, 1 + (1 - fk) * 2); arcadeText(ctx, 'VS', 0, -60, 300, { fill: FIRE, depth: 26 }); ctx.restore(); flash(ctx, t, face + 0.15, 0.25, W, H); }
      ctx.restore();
    } },
  // (1.23) STORY PARTS: each style's own graphics for the parts on the ruler (steps, chapters, parts, moments)
  // A step's title: STEP n slides in on a chalkboard-green card with the step's name (a tutorial)
  stepTitle: { name: 'Step title', group: 'Story', box: [1200, 300], defaults: { sub: 'STEP 1', text: 'Open the app', accent: '#3ff2a0', color: '#ffffff' }, fields: [{ key: 'sub', label: 'Step' }, { key: 'text', label: 'What it is' }],
    draw(ctx, e, t, d) {
      const k = easeOut(clamp(t / 0.35, 0, 1)), out = easeInOut(clamp((d - t) / 0.3, 0, 1));
      ctx.save(); ctx.globalAlpha *= out; ctx.translate((1 - k) * -700, 0);
      ctx.fillStyle = 'rgba(20,46,38,.94)'; roundRect(ctx, -560, -110, 1120, 220, 26); ctx.fill();
      ctx.lineWidth = 6; ctx.strokeStyle = e.accent; ctx.stroke();
      ctx.beginPath(); ctx.arc(-440, 0, 72, 0, 7); ctx.fillStyle = e.accent; ctx.fill();
      ctx.font = `900 76px ${ARC_FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#04261b';
      ctx.fillText(String(e.sub || '').replace(/\D+/g, '') || '1', -440, 4);
      ctx.textAlign = 'left'; ctx.font = '800 34px "Avenir Next Condensed", "Avenir Next", sans-serif'; ctx.fillStyle = e.accent; ctx.fillText(String(e.sub || '').toUpperCase(), -340, -40);
      ctx.font = '700 62px "Avenir Next", sans-serif'; ctx.fillStyle = e.color; fitText(ctx, String(e.text || ''), -340, 26, 860);
      ctx.restore();
    } },
  // A step's badge, up in the corner for the whole step: STEP n · its name, and a picture of what it makes (optional)
  stepBadge: { name: 'Step badge', group: 'Story', box: [620, 520], defaults: { sub: 'STEP 1', text: 'Open the app', accent: '#3ff2a0', color: '#ffffff' }, fields: [{ key: 'sub', label: 'Step' }, { key: 'text', label: 'What it is' }],
    slots: [{ key: 'img1', label: 'What this step makes (a picture)' }],
    boxOf: e => [620, e.img1 ? 520 : 150],
    draw(ctx, e, t, d, img) {
      const k = easeOut(clamp((t - 0.3) / 0.35, 0, 1)), out = easeInOut(clamp((d - t) / 0.3, 0, 1)), pic = img && img(e.img1);
      const h = pic ? 520 : 150, y0 = -h / 2;
      ctx.save(); ctx.globalAlpha *= k * out; ctx.translate((1 - k) * 200, 0);
      ctx.fillStyle = 'rgba(14,20,18,.9)'; roundRect(ctx, -310, y0, 620, h, 22); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = e.accent; ctx.stroke();
      ctx.font = '800 30px "Avenir Next Condensed", "Avenir Next", sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = e.accent;
      ctx.fillText(String(e.sub || '').toUpperCase(), -280, y0 + 42);
      ctx.font = '700 40px "Avenir Next", sans-serif'; ctx.fillStyle = e.color; fitText(ctx, String(e.text || ''), -280, y0 + 98, 560);
      if (pic) { const pw = 560, ph = 340; ctx.save(); roundRect(ctx, -pw / 2, y0 + 150, pw, ph, 14); ctx.clip(); drawCover(ctx, pic, -pw / 2, y0 + 150, pw, ph); ctx.restore(); }
      ctx.restore();
    } },
  // What you'll need: a list, each item ticked as it comes in
  itemsList: { name: 'Items list', group: 'Story', box: [700, 620], multiline: ['text'], defaults: { head: 'What you’ll need', text: 'Pencil\nPaper\nPen\nEraser', accent: '#3ff2a0', color: '#ffffff' },
    fields: [{ key: 'head', label: 'Heading' }, { key: 'text', label: 'Items (one a line)' }],
    boxOf: e => [700, 140 + Math.min(10, String(e.text || '').split('\n').filter(Boolean).length) * 76],
    draw(ctx, e, t, d) {
      const items = String(e.text || '').split('\n').map(x => x.trim()).filter(Boolean).slice(0, 10), h = 140 + items.length * 76, y0 = -h / 2;
      const out = easeInOut(clamp((d - t) / 0.35, 0, 1)), k = easeOut(clamp(t / 0.3, 0, 1));
      ctx.save(); ctx.globalAlpha *= out * k;
      ctx.fillStyle = 'rgba(14,20,18,.9)'; roundRect(ctx, -350, y0, 700, h, 26); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = e.accent; ctx.stroke();
      ctx.font = '800 48px "Avenir Next Condensed", "Avenir Next", sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = e.accent; ctx.fillText(String(e.head || ''), -300, y0 + 70);
      items.forEach((it, i) => {
        const ik = easeOut(clamp((t - 0.4 - i * 0.35) / 0.3, 0, 1)), y = y0 + 150 + i * 76;
        ctx.save(); ctx.globalAlpha *= ik; ctx.translate((1 - ik) * 60, 0);
        ctx.lineWidth = 4; ctx.strokeStyle = e.accent; roundRect(ctx, -300, y - 22, 44, 44, 8); ctx.stroke();
        const tk = clamp((t - 0.6 - i * 0.35) / 0.2, 0, 1);
        if (tk > 0) { ctx.beginPath(); ctx.moveTo(-292, y); ctx.lineTo(-282 + 4 * tk, y + 12 * tk); ctx.lineTo(-282 + 24 * tk, y - 16 * tk); ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.strokeStyle = e.accent; ctx.stroke(); }
        ctx.font = '600 44px "Avenir Next", sans-serif'; ctx.fillStyle = e.color; ctx.fillText(it, -232, y + 2);
        ctx.restore();
      });
      ctx.restore();
    } },
  // A documentary's chapter: the picture letterboxed, CHAPTER n small, its name in a serif
  chapterCard: { name: 'Chapter card', group: 'Story', box: [1920, 1080], defaults: { sub: 'CHAPTER ONE', text: 'How it started', accent: '#ffb347', color: '#f5e6c8' }, fields: [{ key: 'sub', label: 'Chapter' }, { key: 'text', label: 'Its name' }],
    draw(ctx, e, t, d, _img, W = 1920, H = 1080) {
      const k = easeInOut(clamp(t / 0.6, 0, 1)), out = easeInOut(clamp((d - t) / 0.6, 0, 1)), a = k * out;
      ctx.save();
      const bar = H * 0.12 * a; ctx.fillStyle = '#000'; ctx.fillRect(-W / 2, -H / 2, W, bar); ctx.fillRect(-W / 2, H / 2 - bar, W, bar);
      ctx.globalAlpha *= a; const g = ctx.createLinearGradient(0, 0, 0, H / 2); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.7)'); ctx.fillStyle = g; ctx.fillRect(-W / 2, 0, W, H / 2);
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = e.accent; ctx.fillRect(-W / 2 + 140, H / 2 - 330, 6, 170);
      ctx.font = '700 30px "Avenir Next", sans-serif'; ctx.fillStyle = e.accent; ctx.save(); ctx.translate(-W / 2 + 175, H / 2 - 290); ctx.fillText(String(e.sub || '').toUpperCase().split('').join(' '), 0, 0); ctx.restore();
      ctx.font = 'italic 600 86px Georgia, "Times New Roman", serif'; ctx.fillStyle = e.color; ctx.globalAlpha *= clamp((t - 0.3) / 0.6, 0, 1); fitText(ctx, String(e.text || ''), -W / 2 + 175, H / 2 - 190, W - 400);
      ctx.restore();
    } },
  // A review's or a reaction's part: a slanted bar with its name
  partTitle: { name: 'Part title', group: 'Story', box: [1300, 240], defaults: { sub: 'PART 1', text: 'The good', accent: '#ff4d4d', color: '#ffffff' }, fields: [{ key: 'sub', label: 'Part' }, { key: 'text', label: 'Its name' }],
    draw(ctx, e, t, d) {
      const k = easeOut(clamp(t / 0.3, 0, 1)), out = easeInOut(clamp((d - t) / 0.3, 0, 1));
      ctx.save(); ctx.globalAlpha *= out; ctx.translate((1 - k) * -900, 0); ctx.transform(1, 0, -0.18, 1, 0, 0);
      ctx.fillStyle = e.accent; ctx.fillRect(-620, -40, 1240, 130); ctx.fillStyle = '#000'; ctx.fillRect(-620, -110, 340, 70); ctx.restore();
      ctx.save(); ctx.globalAlpha *= out * k; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.font = `900 40px ${ARC_FONT}`; ctx.fillStyle = e.accent; ctx.fillText(String(e.sub || '').toUpperCase(), -560, -74);
      ctx.font = `900 84px ${ARC_FONT}`; ctx.fillStyle = e.color; fitText(ctx, String(e.text || '').toUpperCase(), -560, 26, 1120);
      ctx.restore();
    } },
  vsSpot: { name: 'Spotlight (versus)', group: 'Compare', box: [1920, 1080], hidden: true,
    defaults: { sides: [], ra: [0.02, 0.1, 0.46, 0.8], rb: [0.52, 0.1, 0.46, 0.8], colA: '#2a7cff', colB: '#ff8a1f', dim: 0.55, color: '#ffffff', accent: '#ffd60a' },
    draw(ctx, e, t, d, _img, W = 1920, H = 1080) {
      const sides = Array.isArray(e.sides) ? e.sides : [];
      let i = -1; for (let j = 0; j < sides.length; j++) if (sides[j][0] <= t + 1e-6) i = j;
      const cur = i >= 0 ? sides[i][1] : '', prev = i > 0 ? sides[i - 1][1] : '', k = i >= 0 ? easeInOut(clamp((t - sides[i][0]) / 0.25, 0, 1)) : 1;
      const fade = easeInOut(clamp(t / 0.3, 0, 1)) * easeInOut(clamp((d - t) / 0.3, 0, 1));
      const lvl = (side, on) => { const now = on(cur, side) ? 1 : 0, was = on(prev, side) ? 1 : 0; return (was + (now - was) * k) * fade; };
      const box = r => [r[0] * W - W / 2, r[1] * H - H / 2, r[2] * W, r[3] * H];
      // (1.24) any number of windows: e.rects / e.cols ({ a: [x, y, w, h], c: … }), else the first two (ra, rb)
      const wins = e.rects && typeof e.rects === 'object' ? Object.entries(e.rects).map(([k, r]) => [k, r, e.cols?.[k] || '#ffd60a']) : [['a', e.ra, e.colA], ['b', e.rb, e.colB]];
      for (const [side, r, col] of wins) {
        if (!Array.isArray(r) || r.length !== 4) continue;
        const [x, y, w, h] = box(r);
        const dim = lvl(side, (c, s) => c && c !== s), lit = lvl(side, (c, s) => c === s);
        if (dim > 0) { ctx.fillStyle = `rgba(0,0,0,${(Number(e.dim) || 0.55) * dim})`; roundRect(ctx, x, y, w, h, 14); ctx.fill(); }
        if (lit > 0) {
          ctx.save(); ctx.globalAlpha *= lit; ctx.strokeStyle = col; ctx.lineWidth = 8; ctx.shadowColor = col; ctx.shadowBlur = 30;
          roundRect(ctx, x - 6, y - 6, w + 12, h + 12, 18); ctx.stroke(); ctx.restore();
        }
      }
    } },
  // Pros and cons: two columns, an item at a time, ticks on one side and crosses on the other.
  cmpProsCons: { name: 'Pros and cons', group: 'Compare', box: [1640, 760], multiline: ['text', 'sub'],
    defaults: { text: 'Runs on your own Mac\nFree, no limits\nYour pictures stay private', sub: 'Needs a fast graphics chip\nBig download first', color: '#ffffff', accent: '#ffb02a', head: 'ProtoArt Studio', h1: 'PROS', h2: 'CONS' },
    fields: [{ key: 'head', label: 'Heading' }, { key: 'h1', label: 'Left column' }, { key: 'text', label: 'Pros' }, { key: 'h2', label: 'Right column' }, { key: 'sub', label: 'Cons' }],
    draw(ctx, e, t, d) {
      const [ki, ko] = io(t, d, 0.5, 0.45), k = easeOut(ki) * easeInOut(ko);
      const L = [listOf(e.text, 7), listOf(e.sub, 7)], rows = Math.max(1, L[0].length, L[1].length);
      const W = 1640, lh = 74, top = e.head ? 110 : 30, H = top + 90 + rows * lh + 40;
      ctx.save(); ctx.globalAlpha *= k; ctx.translate(0, (1 - k) * 50);
      ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 34; ctx.shadowOffsetY = 12;
      ctx.fillStyle = 'rgba(18,18,20,.9)'; roundRect(ctx, -W / 2, -H / 2, W, H, 28); ctx.fill(); ctx.shadowColor = 'transparent';
      ctx.textBaseline = 'middle';
      if (e.head) { ctx.fillStyle = e.color; ctx.font = font(900, 58); ctx.textAlign = 'center'; ctx.fillText(e.head, 0, -H / 2 + 62, W - 80); }
      ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(-2, -H / 2 + top + 10, 4, H - top - 40);
      const cols = [[e.h1, '#34c759', '✓'], [e.h2, '#ff453a', '✕']];
      cols.forEach(([h, col, mark], c) => {
        const x0 = c ? 40 : -W / 2 + 50, cw = W / 2 - 90;
        ctx.fillStyle = col; ctx.font = font(900, 40); ctx.textAlign = 'left';
        if ('letterSpacing' in ctx) ctx.letterSpacing = '4px';
        ctx.fillText(String(h || '').toUpperCase(), x0, -H / 2 + top + 36);
        if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
        L[c].forEach((item, i) => {
          // the two columns take turns: pro 1, con 1, pro 2…
          const a = easeOut(clamp((t - 0.45 - (i * 2 + c) * 0.18) / 0.35, 0, 1)); if (a <= 0) return;
          const y = -H / 2 + top + 90 + i * lh + lh / 2;
          ctx.save(); ctx.globalAlpha *= a; ctx.translate((1 - a) * (c ? 30 : -30), 0);
          ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x0 + 22, y, 22, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.font = font(900, 28); ctx.textAlign = 'center'; ctx.fillText(mark, x0 + 22, y + 1);
          ctx.fillStyle = e.color; ctx.font = font(650, 40); ctx.textAlign = 'left'; ctx.fillText(item, x0 + 62, y + 1, cw - 70);
          ctx.restore();
        });
      });
      ctx.restore();
    } },
  // A table, a row at a time: "Speed | 4.2 s* | 9.8 s" — a * marks the better one (lit in the accent colour);
  // yes / no (or ✓ / ✗) become ticks and crosses.
  cmpTable: { name: 'Comparison table', group: 'Compare', box: [1600, 820], multiline: ['text'],
    lineHint: 'One row per line: what | left | right. A * after a value marks the better one; yes / no become ✓ / ✗.',
    defaults: { text: 'Speed per picture | 4.2 s* | 9.8 s\nRuns offline | yes* | no\nPrice | Free* | $20 / month\nModels | 40+ | 12', sub: '', color: '#ffffff', accent: '#ffb02a', head: '', a: 'ProtoArt', b: 'The other app' },
    fields: [{ key: 'head', label: 'Heading (optional)' }, { key: 'a', label: 'Left name' }, { key: 'b', label: 'Right name' }, { key: 'text', label: 'Rows' }],
    draw(ctx, e, t, d) {
      if (e.look === 'arcade') { arcadeTable(ctx, e, t, d); return; }
      const [ki, ko] = io(t, d, 0.5, 0.45), k = easeOut(ki) * easeInOut(ko);
      const rows = listOf(e.text, 8).map(r => { const p = r.split('|').map(x => x.trim()); return [p[0] || '', p[1] || '', p[2] || '']; });
      const W = 1600, lh = 86, head = e.head ? 100 : 0, H = head + 100 + Math.max(1, rows.length) * lh + 30, c1 = -W / 2 + 60, c2 = 120, c3 = 520;
      ctx.save(); ctx.globalAlpha *= k; ctx.translate(0, (1 - k) * 50);
      ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 34; ctx.shadowOffsetY = 12;
      ctx.fillStyle = 'rgba(18,18,20,.92)'; roundRect(ctx, -W / 2, -H / 2, W, H, 28); ctx.fill(); ctx.shadowColor = 'transparent';
      ctx.textBaseline = 'middle';
      let y = -H / 2;
      if (e.head) { ctx.fillStyle = e.color; ctx.font = font(900, 56); ctx.textAlign = 'center'; ctx.fillText(e.head, 0, y + 60, W - 80); y += head; }
      ctx.font = font(900, 40); ctx.textAlign = 'center';
      tag(ctx, e.a, c2 + 0, y + 56, '#2a7cff', '#fff', 36); tag(ctx, e.b, c3 + 0, y + 56, 'rgba(255,255,255,.16)', '#fff', 36);
      y += 100;
      const cell = (v, x, y, best) => {
        const raw = v.replace(/\s*\*\s*$/, ''), yes = /^(yes|y|✓|✔|true)$/i.test(raw), no = /^(no|n|✗|✕|×|false)$/i.test(raw);
        if (best) { ctx.fillStyle = hexAlpha(e.accent, 0.22); roundRect(ctx, x - 180, y - lh / 2 + 8, 360, lh - 16, 16); ctx.fill(); }
        if (yes || no) { ctx.fillStyle = yes ? '#34c759' : '#ff453a'; ctx.beginPath(); ctx.arc(x, y, 24, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = font(900, 30); ctx.textAlign = 'center'; ctx.fillText(yes ? '✓' : '✕', x, y + 1); return; }
        ctx.fillStyle = best ? e.accent : e.color; ctx.font = font(best ? 850 : 650, 40); ctx.textAlign = 'center'; ctx.fillText(raw, x, y + 1, 340);
      };
      rows.forEach(([what, a, b], i) => {
        const r = easeOut(clamp((t - 0.4 - i * 0.22) / 0.35, 0, 1)); if (r <= 0) return;
        const yy = y + i * lh + lh / 2;
        ctx.save(); ctx.globalAlpha *= r; ctx.translate(0, (1 - r) * 20);
        if (i % 2 === 0) { ctx.fillStyle = 'rgba(255,255,255,.04)'; ctx.fillRect(-W / 2 + 20, yy - lh / 2, W - 40, lh); }
        ctx.fillStyle = hexAlpha(e.color, 0.75); ctx.font = font(650, 38); ctx.textAlign = 'left'; ctx.fillText(what, c1, yy + 1, c2 - c1 - 200);
        cell(a, c2, yy, /\*\s*$/.test(a)); cell(b, c3, yy, /\*\s*$/.test(b));
        ctx.restore();
      });
      ctx.restore();
    } },
  // The winner: a crown drops in, a banner unrolls under it with WINNER and the name, sparkles round it.
  cmpWinner: { name: 'Winner badge', group: 'Compare', box: [900, 620],
    defaults: { text: 'WINNER', sub: 'ProtoArt Studio', color: '#ffffff', accent: '#ffb02a' },
    fields: [{ key: 'text', label: 'Banner' }, { key: 'sub', label: 'Name' }],
    slots: [{ key: 'img1', label: 'Their picture (Arcade)' }],
    draw(ctx, e, t, d, img) {
      if (e.look === 'arcade') { arcadeWinner(ctx, e, t, d, img); return; }
      const [, ko] = io(t, d, 0.5, 0.45), o = easeInOut(ko);
      ctx.save(); ctx.globalAlpha *= o;
      const cr = back(clamp(t / 0.5, 0, 1));
      ctx.save(); ctx.translate(0, -150 - (1 - cr) * 300); ctx.rotate(Math.sin(t * 3) * 0.04); crown(ctx, 260, e.accent); ctx.restore();
      const b = easeOut(clamp((t - 0.35) / 0.5, 0, 1)), BW = 760 * b, BH = 150;
      if (b > 0) {
        ctx.fillStyle = hexAlpha(e.accent, 0.75);
        for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * BW / 2, 40); ctx.lineTo(s * (BW / 2 + 90), 40); ctx.lineTo(s * (BW / 2 + 55), 95); ctx.lineTo(s * (BW / 2 + 90), 150); ctx.lineTo(s * BW / 2, 150); ctx.closePath(); ctx.fill(); }
        ctx.fillStyle = e.accent; ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
        roundRect(ctx, -BW / 2, 20 - BH / 2 + 50, BW, BH, 18); ctx.fill(); ctx.shadowColor = 'transparent';
        ctx.save(); roundRect(ctx, -BW / 2, 20 - BH / 2 + 50, BW, BH, 18); ctx.clip();
        // a shine sweeping across once it's open
        const sh = clamp((t - 0.9) / 0.6, 0, 1);
        if (sh > 0 && sh < 1) { const g = ctx.createLinearGradient(-BW / 2 + sh * (BW + 300) - 300, 0, -BW / 2 + sh * (BW + 300), 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(-BW / 2, 0, BW, 250); }
        ctx.fillStyle = '#111'; ctx.font = font(900, 84, 'Impact, Avenir Next Condensed, sans-serif'); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        if ('letterSpacing' in ctx) ctx.letterSpacing = '8px';
        ctx.globalAlpha *= clamp((t - 0.6) / 0.3, 0, 1); ctx.fillText(String(e.text || '').toUpperCase(), 0, 96, BW - 40);
        if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
        ctx.restore();
      }
      const n = easeOut(clamp((t - 0.8) / 0.4, 0, 1));
      ctx.globalAlpha *= n; ctx.fillStyle = e.color; ctx.font = font(850, 60); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 16; ctx.fillText(e.sub, 0, 250 + (1 - n) * 20, 860); ctx.shadowColor = 'transparent';
      // sparkles turning round it
      for (let i = 0; i < 10; i++) {
        const a = i / 10 * Math.PI * 2 + t * 0.8, r = 330 + 40 * Math.sin(t * 3 + i), s = 10 + 8 * (0.5 + 0.5 * Math.sin(t * 5 + i * 1.7));
        ctx.save(); ctx.translate(Math.cos(a) * r * 1.3, Math.sin(a) * r * 0.75 - 20); ctx.rotate(t * 2 + i);
        ctx.fillStyle = i % 2 ? e.accent : '#fff'; ctx.beginPath();
        for (let j = 0; j < 8; j++) { const rr = j % 2 ? s * 0.35 : s; ctx.lineTo(Math.cos(j * Math.PI / 4) * rr, Math.sin(j * Math.PI / 4) * rr); }
        ctx.closePath(); ctx.fill(); ctx.restore();
      }
      ctx.restore();
    } },

  // ---------------------------------------------------------------- tutorial (1.21): for showing an AI picture app
  // The picture coming out of noise, a step at a time (the step count ticking), the model and settings under it.
  aiReveal: { name: 'Diffusion reveal', group: 'Tutorial', box: [1100, 1000],
    defaults: { text: 'FLUX.2 Klein · 4 steps', sub: '', color: '#ffffff', accent: '#ffb02a', img1: '', steps: '4' },
    fields: [{ key: 'text', label: 'Under it' }, { key: 'steps', label: 'Steps' }],
    slots: [{ key: 'img1', cap: 'sub', label: 'The picture', capLabel: 'Over it (optional)' }],
    draw(ctx, e, t, d, img) {
      const [ki, ko] = io(t, d, 0.4, 0.45), k = easeOut(ki) * easeInOut(ko);
      const pic = img && img(e.img1), asp = clamp(aspectOf(pic) || 1, 0.5, 2), steps = clamp(parseInt(e.steps, 10) || 4, 1, 50);
      let w = 860, h = w / asp; if (h > 780) { h = 780; w = h * asp; }
      const y0 = -h / 2 - 50, go = clamp((t - 0.4) / 2.2, 0, 1);
      ctx.save(); ctx.globalAlpha *= k; ctx.translate(0, (1 - k) * 40);
      ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 12; ctx.fillStyle = '#000'; roundRect(ctx, -w / 2, y0, w, h, 24); ctx.fill(); ctx.shadowColor = 'transparent';
      diffuse(ctx, pic, -w / 2, y0, w, h, 24, go, steps, e.accent);
      if (e.sub) tag(ctx, e.sub, 0, y0 + 50, 'rgba(18,18,20,.85)', e.color, 34);
      // the step count and a bar under the picture
      const st = Math.min(steps, Math.floor(go * steps + 1e-6));
      ctx.fillStyle = 'rgba(255,255,255,.14)'; roundRect(ctx, -w / 2, y0 + h + 24, w, 12, 6); ctx.fill();
      ctx.fillStyle = e.accent; roundRect(ctx, -w / 2, y0 + h + 24, w * (st / steps), 12, 6); ctx.fill();
      ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillStyle = e.color; ctx.font = font(800, 40);
      ctx.fillText(e.text, -w / 2, y0 + h + 80, w - 220);
      ctx.textAlign = 'right'; ctx.fillStyle = st >= steps ? e.accent : e.color; ctx.font = font(900, 40, 'Menlo, monospace');
      ctx.fillText(st >= steps ? 'DONE ✓' : `STEP ${st}/${steps}`, w / 2, y0 + h + 80);
      ctx.restore();
    } },
  // A prompt typed in, Generate pressed, the picture coming out of noise beside it; the settings as chips.
  aiPrompt: { name: 'Prompt → picture', group: 'Tutorial', box: [1800, 860],
    defaults: { text: 'a cozy cabin in a snowy forest at night, warm windows, cinematic light', sub: 'FLUX.2 Klein | 4 steps | Seed 1234 | 1024 × 1024', color: '#ffffff', accent: '#ffb02a', img1: '', btn: 'Generate' },
    fields: [{ key: 'text', label: 'Prompt' }, { key: 'sub', label: 'Settings (split with |)' }, { key: 'btn', label: 'Button' }],
    slots: [{ key: 'img1', cap: 'cap1', label: 'The picture', capLabel: 'Its label (optional)' }],
    draw(ctx, e, t, d, img) {
      const [ki, ko] = io(t, d, 0.4, 0.45), k = easeOut(ki) * easeInOut(ko);
      const pic = img && img(e.img1), P = String(e.text || '');
      ctx.save(); ctx.globalAlpha *= k;
      // the prompt box, typing
      const bx = -860, bw = 820, typed = Math.floor(P.length * clamp((t - 0.3) / 1.3, 0, 1));
      ctx.font = font(600, 40); const lines = wrapLines(ctx, P.slice(0, typed), bw - 70, 7);
      const bh = 120 + clamp(wrapLines(ctx, P, bw - 70, 7).length, 3, 7) * 54;
      ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10;
      ctx.fillStyle = 'rgba(18,18,20,.92)'; roundRect(ctx, bx, -bh / 2 - 60, bw, bh, 22); ctx.fill(); ctx.shadowColor = 'transparent';
      ctx.fillStyle = hexAlpha(e.accent, 0.9); ctx.font = font(800, 28); ctx.textBaseline = 'top'; ctx.textAlign = 'left';
      if ('letterSpacing' in ctx) ctx.letterSpacing = '4px'; ctx.fillText('PROMPT', bx + 36, -bh / 2 - 30); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
      ctx.fillStyle = e.color; ctx.font = font(600, 40);
      lines.forEach((L, i) => ctx.fillText(L, bx + 36, -bh / 2 + 30 + i * 54));
      if (typed < P.length || Math.floor(t * 2) % 2) { const L = lines[lines.length - 1] || '', cy = -bh / 2 + 30 + Math.max(0, lines.length - 1) * 54; ctx.fillStyle = e.accent; ctx.fillRect(bx + 40 + ctx.measureText(L).width, cy + 2, 4, 44); }
      // Generate: comes in, the pointer presses it
      const press = clamp((t - 1.65) / 0.25, 0, 1), btnK = easeOut(clamp((t - 1.2) / 0.3, 0, 1));
      const by = bh / 2 + 10;
      ctx.save(); ctx.globalAlpha *= btnK; ctx.translate(bx + bw / 2, by); const sq = press > 0 && press < 1 ? 0.92 : 1; ctx.scale(sq, sq);
      pill(ctx, 0, 0, 420, 92, e.accent, '#111', e.btn || 'Generate', '✨', 40); ctx.restore();
      if (btnK > 0 && t < 2.4) pointer(ctx, bx + bw / 2 + 120 - (1 - btnK) * -200, by + 10 + (1 - btnK) * 160, press > 0 && press < 1);
      // the settings
      chipRow(ctx, parts(e.sub).slice(0, 5), bx + bw / 2, by + 110, 2.0, t, 'rgba(255,255,255,.12)', e.color, 28);
      // the picture: out of noise once it's pressed
      const go = clamp((t - 1.9) / 1.6, 0, 1), asp = clamp(aspectOf(pic) || 1, 0.5, 2);
      let w = 820, h = w / asp; if (h > 820) { h = 820; w = h * asp; }
      const px = 60 + (820 - w) / 2;
      ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 12; ctx.fillStyle = '#000'; roundRect(ctx, px, -h / 2, w, h, 22); ctx.fill(); ctx.shadowColor = 'transparent';
      diffuse(ctx, pic, px, -h / 2, w, h, 22, go, 8, e.accent);
      if (e.cap1 && go >= 1) tag(ctx, e.cap1, px + w / 2, h / 2 - 50, 'rgba(18,18,20,.85)', e.color, 34);
      // an arrow between them
      const ar = easeInOut(clamp((t - 1.8) / 0.4, 0, 1));
      if (ar > 0) { ctx.strokeStyle = e.accent; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(-30 + 70 * ar, 0); ctx.stroke(); if (ar > 0.9) { ctx.beginPath(); ctx.moveTo(26, -18); ctx.lineTo(44, 0); ctx.lineTo(26, 18); ctx.stroke(); } }
      ctx.restore();
    } },
  // Where to click: "Models › right-click › Keep a copy on this Mac", each step lit as the pointer clicks it.
  uiPath: { name: 'Click path', group: 'Tutorial', box: [1700, 220],
    defaults: { text: 'Models › Right-click › 💾 Keep a copy on this Mac', sub: '', color: '#ffffff', accent: '#ffb02a' },
    fields: [{ key: 'text', label: 'Steps (split with › or >)' }],
    draw(ctx, e, t, d) {
      const [ki, ko] = io(t, d, 0.35, 0.45), o = easeInOut(ko);
      const steps = String(e.text || '').split(/\s*[›>]\s*/).map(x => x.trim()).filter(Boolean).slice(0, 6);
      ctx.font = font(800, 44); const ws = steps.map(s => ctx.measureText(s).width + 70), gap = 70, total = ws.reduce((a, b) => a + b, 0) + gap * (steps.length - 1);
      const sc = Math.min(1, 1680 / total); ctx.save(); ctx.globalAlpha *= o * easeOut(ki); ctx.scale(sc, sc);
      let x = -total / 2;
      steps.forEach((s, i) => {
        const at = 0.3 + i * 0.55, k = back(clamp((t - at) / 0.35, 0, 1)), lit = t > at + 0.35, last = i === steps.length - 1;
        if (k > 0) {
          ctx.save(); ctx.globalAlpha *= clamp(k, 0, 1); ctx.translate(x + ws[i] / 2, 0); ctx.scale(k, k);
          ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 6;
          ctx.fillStyle = lit && last ? e.accent : 'rgba(22,22,26,.94)'; roundRect(ctx, -ws[i] / 2, -46, ws[i], 92, 20); ctx.fill(); ctx.shadowColor = 'transparent';
          if (lit && !last) { ctx.strokeStyle = e.accent; ctx.lineWidth = 4; roundRect(ctx, -ws[i] / 2, -46, ws[i], 92, 20); ctx.stroke(); }
          ctx.fillStyle = lit && last ? '#111' : e.color; ctx.font = font(800, 44); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(s, 0, 2);
          ctx.restore();
          // the pointer clicks it
          if (t > at + 0.15 && t < at + 0.6) pointer(ctx, x + ws[i] * 0.62, 18, t > at + 0.3 && t < at + 0.42);
        }
        if (!last && t > at + 0.35) { const a = easeOut(clamp((t - at - 0.35) / 0.25, 0, 1)); ctx.save(); ctx.globalAlpha *= a; ctx.fillStyle = e.accent; ctx.font = font(900, 54); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('›', x + ws[i] + gap / 2, 0); ctx.restore(); }
        x += ws[i] + gap;
      });
      ctx.restore();
    } },
  // An upscale shown by a loupe: the small picture, and a round lens of the sharp one sweeping across it.
  aiLoupe: { name: 'Upscale loupe', group: 'Tutorial', box: [1500, 900],
    defaults: { text: '4× UltraSharp', sub: '', color: '#ffffff', accent: '#ffb02a', img1: '', img2: '', cap1: 'BEFORE', cap2: 'UPSCALED', mag: '2.5' },
    fields: [{ key: 'text', label: 'Label' }, { key: 'mag', label: 'Lens zoom (e.g. 2.5)' }],
    slots: [{ key: 'img1', cap: 'cap1', label: 'Before', capLabel: 'Its label' }, { key: 'img2', cap: 'cap2', label: 'Upscaled', capLabel: 'Its label' }],
    draw(ctx, e, t, d, img) {
      const [ki, ko] = io(t, d, 0.4, 0.45), k = easeOut(ki) * easeInOut(ko);
      const a = img && img(e.img1), b = (img && img(e.img2)) || a, asp = clamp(aspectOf(a || b), 0.5, 2.4);
      let w = 1400, h = w / asp; if (h > 820) { h = 820; w = h * asp; }
      const y0 = -h / 2 + 20, mag = clamp(parseFloat(e.mag) || 2.5, 1.2, 8);
      ctx.save(); ctx.globalAlpha *= k;
      ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 12; ctx.fillStyle = '#000'; roundRect(ctx, -w / 2, y0, w, h, 22); ctx.fill(); ctx.shadowColor = 'transparent';
      // the "before" shown soft when it's the same picture (no separate before given)
      if (a && b === a && !(img && img(e.img2))) { ctx.save(); ctx.filter = 'blur(6px)'; picBox(ctx, a, -w / 2, y0, w, h, 22, 'A', e.accent); ctx.restore(); }
      else picBox(ctx, a, -w / 2, y0, w, h, 22, 'A', e.accent);
      tag(ctx, e.cap1, -w / 2 + 120, y0 + 52, 'rgba(18,18,20,.85)', e.color, 32);
      // the lens: in, a slow figure of eight across the picture
      const lk = back(clamp((t - 0.5) / 0.5, 0, 1)), R = Math.min(w, h) * 0.26 * lk;
      const u = clamp((t - 0.6) / 3.2, 0, 1) * Math.PI * 2;
      const cx = Math.sin(u) * w * 0.28, cy = y0 + h / 2 + Math.sin(u * 2) * h * 0.18;
      if (R > 1 && b) {
        ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
        const iw = b.width || b.naturalWidth, ih = b.height || b.naturalHeight, sc = Math.max(w / iw, h / ih) * mag;
        const fx = (cx + w / 2) / w, fy = (cy - y0) / h; // where the lens is, on the picture
        ctx.drawImage(b, cx - fx * iw * sc, cy - fy * ih * sc, iw * sc, ih * sc);
        ctx.restore();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = e.accent; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, R + 8, 0, Math.PI * 2); ctx.stroke();
        tag(ctx, e.cap2, cx, cy + R + 40, e.accent, '#111', 30);
      }
      if (e.text) tag(ctx, e.text, w / 2 - 170, y0 + 52, e.accent, '#111', 36);
      ctx.restore();
    } },
  // Edit with words: the picture, the words of the change typed in a bubble, an arrow, the changed picture wiping in.
  aiEdit: { name: 'Edit with words', group: 'Tutorial', box: [1800, 860],
    defaults: { text: 'make it night, with the moon behind the house', sub: '', color: '#ffffff', accent: '#ffb02a', img1: '', img2: '', cap1: 'Before', cap2: 'After' },
    fields: [{ key: 'text', label: 'What you asked for' }],
    slots: [{ key: 'img1', cap: 'cap1', label: 'Before', capLabel: 'Its label' }, { key: 'img2', cap: 'cap2', label: 'After', capLabel: 'Its label' }],
    draw(ctx, e, t, d, img) {
      const [ki, ko] = io(t, d, 0.4, 0.45), k = easeOut(ki) * easeInOut(ko);
      const a = img && img(e.img1), b = img && img(e.img2), asp = clamp(aspectOf(a || b), 0.5, 2.2);
      let w = 640, h = w / asp; if (h > 640) { h = 640; w = h * asp; }
      ctx.save(); ctx.globalAlpha *= k;
      const card = (pic, x, letter, cap, kk, wipe = 1) => {
        if (kk <= 0) return;
        ctx.save(); ctx.globalAlpha *= clamp(kk, 0, 1); ctx.translate(x, -40 + (1 - kk) * 50);
        ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 12; ctx.fillStyle = '#000'; roundRect(ctx, -w / 2, -h / 2, w, h, 22); ctx.fill(); ctx.shadowColor = 'transparent';
        ctx.save(); ctx.beginPath(); ctx.rect(-w / 2, -h / 2, w * wipe, h); ctx.clip(); picBox(ctx, pic, -w / 2, -h / 2, w, h, 22, letter, e.accent); ctx.restore();
        if (wipe < 1) { ctx.fillStyle = e.accent; ctx.fillRect(-w / 2 + w * wipe - 3, -h / 2, 6, h); }
        tag(ctx, cap, 0, h / 2 + 56, 'rgba(18,18,20,.88)', e.color, 36);
        ctx.restore();
      };
      card(a, -580, 'A', e.cap1, back(clamp(t / 0.5, 0, 1)));
      // the words, typed in a bubble over the middle
      const P = String(e.text || ''), typed = Math.floor(P.length * clamp((t - 0.5) / 1.1, 0, 1)), bk = back(clamp((t - 0.4) / 0.35, 0, 1));
      if (bk > 0) {
        ctx.save(); ctx.translate(0, -150); ctx.scale(bk, bk);
        ctx.font = font(700, 34); const L = wrapLines(ctx, P.slice(0, typed) || ' ', 300, 4), bw = 380, bh = 50 + Math.max(2, wrapLines(ctx, P, 300, 4).length) * 44;
        ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 20; roundRect(ctx, -bw / 2, -bh / 2, bw, bh, 26); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-20, bh / 2 - 2); ctx.lineTo(0, bh / 2 + 30); ctx.lineTo(24, bh / 2 - 2); ctx.fill(); ctx.shadowColor = 'transparent';
        ctx.fillStyle = '#111'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; L.forEach((x, i) => ctx.fillText((i === 0 ? '✨ ' : '') + x, 0, -bh / 2 + 47 + i * 44));
        ctx.restore();
      }
      const ar = easeInOut(clamp((t - 1.6) / 0.35, 0, 1));
      if (ar > 0) { ctx.strokeStyle = e.accent; ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-90, 60); ctx.lineTo(-90 + 160 * ar, 60); ctx.stroke(); if (ar > 0.9) { ctx.beginPath(); ctx.moveTo(48, 34); ctx.lineTo(74, 60); ctx.lineTo(48, 86); ctx.stroke(); } }
      card(b, 580, 'B', e.cap2, easeOut(clamp((t - 1.8) / 0.3, 0, 1)), easeInOut(clamp((t - 1.9) / 0.9, 0, 1)));
      ctx.restore();
    } },
  // A model's card: its name and what it takes (size, memory, speed), sliding in like a lower third.
  modelBadge: { name: 'Model badge', group: 'Tutorial', box: [1000, 220],
    defaults: { text: 'FLUX.2 Klein 4B', sub: '4 GB download | Runs on 8 GB Macs | ⚡ 4 steps', color: '#ffffff', accent: '#ffb02a' },
    fields: [{ key: 'text', label: 'Model' }, { key: 'sub', label: 'Facts (split with |)' }],
    draw(ctx, e, t, d) {
      const [ki, ko] = io(t, d, 0.5, 0.4), k = easeOut(ki), o = easeInOut(ko);
      ctx.save(); ctx.globalAlpha *= o; ctx.translate(-(1 - k) * 300, 0); ctx.globalAlpha *= k;
      ctx.font = font(900, 58); const nameW = ctx.measureText(e.text).width, W = Math.max(760, nameW + 230);
      ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 8;
      ctx.fillStyle = 'rgba(16,16,20,.94)'; roundRect(ctx, -W / 2, -100, W, 130, 24); ctx.fill(); ctx.shadowColor = 'transparent';
      // a chip icon
      ctx.save(); ctx.translate(-W / 2 + 76, -35); ctx.rotate((1 - k) * -1.5);
      ctx.fillStyle = e.accent; roundRect(ctx, -34, -34, 68, 68, 12); ctx.fill();
      ctx.strokeStyle = e.accent; ctx.lineWidth = 6; for (let i = -1; i <= 1; i++) for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(i * 20, s * 34); ctx.lineTo(i * 20, s * 48); ctx.stroke(); ctx.beginPath(); ctx.moveTo(s * 34, i * 20); ctx.lineTo(s * 48, i * 20); ctx.stroke(); }
      ctx.fillStyle = '#111'; ctx.font = font(900, 26); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('AI', 0, 2); ctx.restore();
      ctx.fillStyle = e.color; ctx.font = font(900, 58); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(e.text, -W / 2 + 150, -35, W - 180);
      const facts = parts(e.sub).slice(0, 4);
      ctx.font = font(750, 30); const fw = facts.map(s => ctx.measureText(s).width + 33); let fx = -W / 2 + 20 + (W - 40 - fw.reduce((a, b) => a + b, 0) - 12 * (facts.length - 1)) / 2;
      facts.forEach((s, i) => { const kk = back(clamp((t - 0.45 - i * 0.12) / 0.35, 0, 1)); if (kk > 0) { ctx.save(); ctx.globalAlpha *= clamp(kk, 0, 1); tag(ctx, s, fx + fw[i] / 2, 80, i === 0 ? e.accent : 'rgba(255,255,255,.14)', i === 0 ? '#111' : e.color, 30); ctx.restore(); } fx += fw[i] + 12; });
      ctx.restore();
    } },
  // One picture becoming many (a training set: angles, expressions, scenes): it sits in the middle, the rest fly out
  // round it into a grid. With fewer pictures given, the one picture is shown turned and cropped for the others.
  aiTrainGrid: { name: 'One picture → training set', group: 'Tutorial', box: [1800, 1000],
    defaults: { text: '1 picture → 12 for training', sub: '', color: '#ffffff', accent: '#ffb02a', img1: '', img2: '', img3: '', img4: '', img5: '', img6: '', img7: '' },
    fields: [{ key: 'text', label: 'Heading' }],
    slots: [{ key: 'img1', cap: 'sub', label: 'The one picture', capLabel: 'Its label (optional)' }, ...[2, 3, 4, 5, 6, 7].map(i => ({ key: 'img' + i, cap: 'c' + i, label: 'Made from it ' + (i - 1), capLabel: 'Label' }))],
    draw(ctx, e, t, d, img) {
      const [ki, ko] = io(t, d, 0.4, 0.45), o = easeInOut(ko);
      const src = img && img(e.img1), made = [2, 3, 4, 5, 6, 7].map(i => img && img(e['img' + i])).filter(Boolean);
      ctx.save(); ctx.globalAlpha *= o;
      heading(ctx, e.text, -470, easeOut(clamp((t - 1.4) / 0.4, 0, 1)), e.color);
      // twelve places round the middle: 4 across the top, 4 across the bottom, 2 each side
      const S = 210, spots = [];
      for (let c = 0; c < 4; c++) spots.push([(c - 1.5) * 330, -300], [(c - 1.5) * 330, 300]);
      for (const s of [-1, 1]) spots.push([s * 760, -110], [s * 760, 110]);
      spots.forEach(([x, y], i) => {
        const kk = back(clamp((t - 0.5 - i * 0.07) / 0.45, 0, 1)); if (kk <= 0) return;
        ctx.save(); ctx.globalAlpha *= clamp(kk, 0, 1); ctx.translate(x * kk, y * kk + 40); ctx.rotate((rnd(i, 2) - 0.5) * 0.12 * kk);
        const pic = made.length ? made[i % made.length] : src;
        ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6; ctx.fillStyle = '#fff'; roundRect(ctx, -S / 2 - 8, -S / 2 - 8, S + 16, S + 16, 14); ctx.fill(); ctx.shadowColor = 'transparent';
        if (!made.length && pic) {
          // the same picture, seen differently: flipped, closer, warmer, cooler…
          ctx.save(); roundRect(ctx, -S / 2, -S / 2, S, S, 10); ctx.clip();
          if (i % 2) ctx.scale(-1, 1);
          const z = 1 + (i % 3) * 0.35, iw = pic.width || pic.naturalWidth, ih = pic.height || pic.naturalHeight, sc = Math.max(S / iw, S / ih) * z;
          ctx.filter = ['none', 'hue-rotate(25deg)', 'saturate(1.4)', 'brightness(1.15)', 'hue-rotate(-20deg)', 'contrast(1.2)'][i % 6];
          ctx.drawImage(pic, -iw * sc / 2 + (rnd(i, 4) - 0.5) * S * 0.4 * (z - 1), -ih * sc / 2 - S * 0.1 * (z - 1), iw * sc, ih * sc); ctx.restore();
        } else picBox(ctx, pic, -S / 2, -S / 2, S, S, 10, String(i + 1), e.accent);
        ctx.restore();
      });
      // the one picture in the middle: first alone, big, then settling as the others come out of it
      const ck = easeOut(clamp(t / 0.4, 0, 1)), sz = 440 - 110 * easeInOut(clamp((t - 0.4) / 0.6, 0, 1));
      ctx.save(); ctx.globalAlpha *= ck; ctx.translate(0, 40);
      ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10; ctx.fillStyle = e.accent; roundRect(ctx, -sz / 2 - 10, -sz / 2 - 10, sz + 20, sz + 20, 22); ctx.fill(); ctx.shadowColor = 'transparent';
      picBox(ctx, src, -sz / 2, -sz / 2, sz, sz, 16, '1', e.accent);
      if (e.sub) tag(ctx, e.sub, 0, sz / 2 + 50, e.accent, '#111', 32);
      ctx.restore();
      ctx.restore();
    } },
  // A section's title: the part's number, the title wiping in, a line drawing under it, an emoji or symbol popping.
  titleCard: { name: 'Section title card', group: 'Tutorial', box: [1600, 520],
    defaults: { text: 'Edit with words', sub: 'PART 5', color: '#ffffff', accent: '#ffb02a', icon: '✨' },
    fields: [{ key: 'sub', label: 'Part' }, { key: 'text', label: 'Title' }, { key: 'icon', label: 'Emoji or symbol' }],
    draw(ctx, e, t, d) {
      const [, ko] = io(t, d, 0.5, 0.45), o = easeInOut(ko);
      ctx.save(); ctx.globalAlpha *= o;
      const nk = easeOut(clamp(t / 0.4, 0, 1));
      ctx.save(); ctx.globalAlpha *= nk; ctx.fillStyle = e.accent; ctx.font = font(900, 44); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      if ('letterSpacing' in ctx) ctx.letterSpacing = '10px'; ctx.fillText(String(e.sub || '').toUpperCase(), -700 + (1 - nk) * -60, -120); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; ctx.restore();
      ctx.font = font(900, 150); const tw = Math.min(1300, ctx.measureText(e.text).width), wk = easeInOut(clamp((t - 0.25) / 0.6, 0, 1));
      ctx.save(); ctx.beginPath(); ctx.rect(-710, -100, (tw + 40) * wk, 200); ctx.clip();
      ctx.fillStyle = e.color; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 24; ctx.fillText(e.text, -700, 10, 1300); ctx.restore();
      const lk = easeInOut(clamp((t - 0.7) / 0.5, 0, 1));
      ctx.fillStyle = e.accent; roundRect(ctx, -700, 110, Math.max(1, (tw * 0.6) * lk), 14, 7); ctx.fill();
      if (e.icon) { const ik = elastic(clamp((t - 0.9) / 0.7, 0, 1)); ctx.save(); ctx.translate(-700 + tw + 120, 10); ctx.scale(ik, ik); ctx.rotate(Math.sin(t * 3) * 0.08); ctx.font = EMOJI(140); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(e.icon, 0, 0); ctx.restore(); }
      ctx.restore();
    } },

  // ---------------------------------------------------------------- an imported animation (1.21)
  // A web-page animation (a HyperFrames scene) Reel has rendered to a picture a frame: the frame for its moment, the
  // scene's height filling the frame at size 100% (its see-through parts see-through). Added by Import an animation.
  htmlAnim: { name: 'Animation', group: 'Animations', box: [1920, 1080], hidden: true,
    defaults: { text: '', sub: '', color: '#ffffff', accent: '#ffb02a', animId: '', count: 0, fps: 30, w: 1920, h: 1080, loop: false, title: 'Animation' },
    boxOf: e => [((e.w || 1920) / (e.h || 1080)) * 1080, 1080],
    draw(ctx, e, t, d, img) {
      const H = 1080, W = ((e.w || 1920) / (e.h || 1080)) * H;
      const pic = img && e.animId ? img(animKey(e.animId, animFrame(e, t))) : null;
      if (pic) { ctx.drawImage(pic, -W / 2, -H / 2, W, H); return; }
      if (!img) return; // (a picker's little preview: nothing to show yet)
      ctx.strokeStyle = hexAlpha(e.accent, 0.6); ctx.lineWidth = 4; ctx.setLineDash([18, 12]); ctx.strokeRect(-W / 2 + 4, -H / 2 + 4, W - 8, H - 8); ctx.setLineDash([]);
    } },
};
Object.assign(ELEMENTS, EXTRA_ELEMENTS); // (1.23) the inserts' graphics (lib/extras.js)
Object.assign(ELEMENTS, VS_EXTRAS); // (1.24) the versus extras (lib/vsextras.js)

/** Draws an element clip into a W×H frame. p: position props (x, y, scale, rotation, opacity). */
/** img(mediaId) → a loaded picture or null: for elements with picture slots (an end screen's boxes). */
/** The length an element is made for. Dragged longer, its animation plays that much slower (typing, counting,
 *  drawing, popping in, the pointer's clicks…), so the length you give it is the time it takes. */
export const ELEMENT_LENGTH = 4;
// these run in real time whatever their length: loops, clocks and tickers, and the visualizers that follow the sound
const REAL_TIME = new Set(['sparkle', 'bubbles', 'vhs', 'scoreBug', 'replayBug', 'newsTicker', 'htmlAnim', 'vsScore', 'vsRound', 'vsSpot']);
/** How much slower than made: 1 at 4 s or less, 2 at 8 s… (lower thirds slow more gently: they mostly sit and read). */
export function elementPace(kind, d) {
  const def = ELEMENTS[kind];
  if (!def || REAL_TIME.has(kind) || def.realTime || def.group === 'Backgrounds' || def.group === 'Audio visualizers') return 1;
  const s = clamp(d / ELEMENT_LENGTH, 1, 5);
  return def.group === 'Lower thirds' ? Math.sqrt(s) : s;
}

export function drawElement(ctx, el, p, t, d, W, H, img = null) {
  const def = ELEMENTS[el.kind]; if (!def) return;
  const pace = elementPace(el.kind, d);
  if (pace !== 1) { t /= pace; d /= pace; }
  const e = { ...def.defaults, ...el };
  const u = (Math.min(W, H) / 1080) * (p.scale ?? 1);
  ctx.save();
  ctx.globalAlpha = clamp(p.opacity ?? 1, 0, 1);
  ctx.translate((p.x ?? 0.5) * W, (p.y ?? 0.5) * H);
  if (p.rotation) ctx.rotate((p.rotation * Math.PI) / 180);
  ctx.scale(u, u);
  ctx.textAlign = 'left';
  const keys = new Map(), look = img && (id => { const pic = img(id); const k = pic && Object.keys(e).find(x => /^img\d+$/.test(x) && e[x] === id); if (k) keys.set(pic, k); return pic; });
  picEl = e; picKeys = keys;
  try { def.draw(ctx, e, t, d, look, W / u, H / u); } finally { ctx.restore(); picEl = null; picKeys = new Map(); } // the last two: the frame, in element units
}
/** Size of an element's box on a W×H frame (for the selection box). */
export function elementBox(el, p, W, H) {
  const def = ELEMENTS[el.kind]; const [bw, bh] = def ? (def.boxOf ? def.boxOf({ ...def.defaults, ...el }) : def.box) : [400, 200];
  const u = (Math.min(W, H) / 1080) * (p.scale ?? 1);
  return { w: bw * u, h: bh * u };
}
/** Where an element sits by default (lower thirds low on the left; the rest in the middle). */
export function elementHome(kind) {
  const g = ELEMENTS[kind]?.group;
  const at = { vsScore: { x: 0.5, y: 0.075, scale: 0.7 }, vsRound: { x: 0.5, y: 0.5, scale: 1 }, vsSpot: { x: 0.5, y: 0.5, scale: 1 }, bubbles: { x: 0.5, y: 0.5, scale: 1 }, vhs: { x: 0.5, y: 0.5, scale: 1 }, scoreBug: { x: 0.27, y: 0.09, scale: 0.8 }, replayBug: { x: 0.84, y: 0.12, scale: 0.8 },
    newsTicker: { x: 0.5, y: 0.86, scale: 1 }, locStamp: { x: 0.28, y: 0.12, scale: 0.8 }, modelBadge: { x: 0.3, y: 0.8, scale: 0.85 }, uiPath: { x: 0.5, y: 0.12, scale: 0.8 }, routeMap: { x: 0.5, y: 0.5, scale: 0.85 }, docLower: { x: 0.31, y: 0.82 } }[kind];
  if (at) return { ...at };
  return kind === 'noteCard' ? { x: 0.76, y: 0.42, scale: 0.85 } : g === 'Lower thirds' ? { x: 0.3, y: 0.82 } : ['subscribe', 'likeButton', 'bell', 'likeSubscribe', 'follow', 'commentPrompt'].includes(kind) ? { x: 0.5, y: 0.8 } : kind === 'progressBar' ? { x: 0.5, y: 0.88 } : { x: 0.5, y: 0.5 };
}
