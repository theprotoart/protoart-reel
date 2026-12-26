// Draws one frame of a project onto a 2D canvas. Used for the live preview (sources are <video>
// and <img> elements) and for export (sources are WebCodecs VideoFrames and ImageBitmaps), so
// what you see is what you export.
import { unzoomed } from './lib/dynzoom.js';
import { revealLayer, finishReveal, revealMask, revealShadow } from './lib/textreveal.js';
import { activeClips, propsAt, sourceTime, mediaById, clamp, TEXT_DEFAULTS, animated, captionAt, CAPTION_STYLE } from './model.js';
import { keysAt } from './cursor.js';
import { filterParams, needsGl } from './lib/glfx.js';
import { stabilizeAt } from './lib/stabilize.js';
import { drawElement, isBackgroundElement } from './lib/elements.js';
import { polyPoints } from './lib/sketch.js';
import { hash2, shutterGeom, SHUTTER_N, effectShapes } from './lib/fxshapes.js';

/**
 * ctx: CanvasRenderingContext2D or OffscreenCanvasRenderingContext2D sized to the output.
 * sources.frame(clip, sourceTime) -> { img, w, h, rot, scaled? } | null  (scaled: img is that fraction of the original's size)
 * sources.cursor(clip, sourceTime) -> { x, y } (0..1 of the media frame) | null
 */
let framePointer = null; // where the recorded pointer is on the canvas this frame (0..1), if any

export function drawFrame(ctx, doc, t, sources, opts = {}) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  framePointer = null;
  const sx = W / doc.canvas.width; // everything is authored at canvas size; scale for previews
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.filter = 'none';
  // overlayOnly (1.12, an export the Rust core draws): just what goes over the pictures, on a clear canvas; the core
  // lays it over the frames it draws. A magnifying call-out's lens is the core's too: opts.lens(...) says where
  lensHook = opts.overlayOnly ? opts.lens || null : null;
  if (opts.overlayOnly) ctx.clearRect(0, 0, W, H);
  else { ctx.fillStyle = doc.canvas.background || '#000'; ctx.fillRect(0, 0, W, H); }
  // pictures first (bottom track to top), then everything drawn on top of them: titles, call-outs, elements, shapes
  // and drawings stay visible even on a track below a full-frame video (they used to vanish under it)
  const overlay = k => k.type !== 'media' && !(k.type === 'element' && isBackgroundElement(k.element));
  const here = activeClips(doc, t);
  // (1.23) a hit: the whole picture shakes (Screen shake graphics: how hard, dying away over its length)
  if (!opts.overlayOnly) {
    let dx = 0, dy = 0;
    for (const k of here) {
      if (k.type !== 'element' || !(k.element?.kind === 'fxShake' || Number(k.element?.shake) > 0)) continue;
      // (a hit's own shake, e.shake: over its first 0.6 s)
      const lt = t - k.start, own = k.element.kind !== 'fxShake', len = own ? 0.6 : Math.max(0.05, k.duration);
      const a = (Number(own ? k.element.shake : k.element.amp) || 26) * sx * Math.max(0, 1 - lt / len);
      dx += Math.sin(lt * 97) * a; dy += Math.cos(lt * 83) * a * 0.6;
    }
    if (dx || dy) { ctx.translate(W / 2 + dx, H / 2 + dy); ctx.scale(1.03, 1.03); ctx.translate(-W / 2, -H / 2); }
  }
  if (opts.overlayOnly) {
    framePointer = pointerOnCanvas(doc, t, here.filter(k => !overlay(k)), sources, W, H);
    // the keys pressed in a recording: words over the picture, so the editor's to draw
    for (const k of here.filter(k => !overlay(k) && k.type === 'media' && k.keystrokes?.show && sources.input)) {
      const m = mediaById(doc, k.media), c = animated(k, t - k.start);
      if (m) drawKeystrokes(ctx, c, m, sources.input(c), sourceTime(c, t), W, H, W / doc.canvas.width);
    }
  }
  // overlayOnly with opts.slot (1.13): the background graphics too, each said first with opts.slot(its id), then
  // opts.slot(null) before what goes over everything: each goes into its own place in the core's stack
  const bgs = opts.overlayOnly && opts.slot ? here.filter(k => !overlay(k) && k.type === 'element') : [];
  let inSlot = false;
  // and the device frames round pictures (each into its slot, under its picture): opts.slot('frame:' + clip id)
  if (opts.overlayOnly && opts.slot) {
    for (const k of here.filter(k => k.type === 'media' && k.frame && k.frame.type && k.frame.type !== 'none')) {
      opts.slot('frame:' + k.id); inSlot = true;
      try { drawFrameOnly(ctx, doc, k, t, W, H, sx); } catch (e) { if (opts.onError) opts.onError(k, e); }
    }
    // a text reveal on a picture (1.15): its words' shadow (into the slot under the clip) and the words themselves
    // in white (into the slot the core cuts the clip by), as lib/frameplan.js numbers them
    for (const k of here.filter(k => k.type === 'media')) {
      const p = propsAt(animated(k, t - k.start), t - k.start);
      if (!p.textMask || p.opacity <= 0.001) continue;
      try {
        opts.slot('reveal-shadow:' + k.id); inSlot = true; revealShadow(ctx, p.textMask, W, H);
        // (seen through a wipe too: the words cut to it, as the editor's layer is clipped to it before the words cut it)
        opts.slot('reveal-mask:' + k.id); ctx.save();
        if (p.mask && p.mask.k < 1) { maskPath(ctx, p.mask, W, H); ctx.clip(); }
        // (1.16) through a radial shutter's opening too; and the words alone, for the blades the core draws through them
        const shut = p.shutter != null && p.shutter < 1;
        if (shut) { ctx.beginPath(); shutterPoly(ctx, p.shutter, W, H); ctx.clip(); }
        revealMask(ctx, p.textMask, W, H); ctx.restore();
        if (shut) { opts.slot('reveal-words:' + k.id); ctx.save(); revealMask(ctx, p.textMask, W, H); ctx.restore(); }
      } catch (e) { if (opts.onError) opts.onError(k, e); }
    }
  }
  // titles and graphics with transition effects (1.15): the core paints those effects (lib/frameplan.js), so the
  // titles up to each such one go into a slot under them, and the editor leaves the effects out
  const coreFx = !!(opts.overlayOnly && opts.slot);
  const ovs = coreFx ? here.filter(overlay) : [];
  const fxOf = k => { const c = animated(k, t - k.start); return effectShapes(c, propsAt(c, t - k.start), t, W, H).shapes.length > 0; };
  const hasFx = ovs.map(fxOf);
  const groupOf = k => { for (let i = ovs.indexOf(k); i >= 0 && i < ovs.length; i++) if (hasFx[i]) return 'over:' + ovs[i].id; return null; };
  frameFocus = here.filter(k => k.type === 'callout' && !k.callout?.privacy).map(k => {
    const lt = t - k.start, c = animated(k, lt), p = propsAt(c, lt), co = focusOf(k, p);
    const bi = k.callout?.buildIn ?? 0.3, bo = k.callout?.buildOut ?? 0.3, kk0 = clamp(Math.min(bi > 0 ? lt / bi : 1, bo > 0 ? (k.duration - lt) / bo : 1, 1), 0, 1), kk = kk0 * kk0 * (3 - 2 * kk0);
    return { id: k.id, co, dims: (k.callout?.dim || 0) > 0, dim: (k.callout?.dim || 0) * kk };
  });
  let curKey = null;
  for (const k of opts.overlayOnly ? [...bgs, ...here.filter(overlay)] : [...here.filter(k => !overlay(k)), ...here.filter(overlay)]) {
    if (opts.overlayOnly && opts.slot) {
      // a background graphic into its slot; a title or graphic into the slot of the first one from it on whose
      // transition effects the core paints after it (1.15: 'over:' + its id), else over everything
      const want = bgs.includes(k) ? k.id : groupOf(k);
      if (want != null) { if (want !== curKey) opts.slot(want); curKey = want; inSlot = true; }
      else if (inSlot) { opts.slot(null); inSlot = false; curKey = null; }
    }
    const local = t - k.start;
    const c = animated(opts.unzoom === k.id ? unzoomed(k) : k, local); // keyframed values at this moment (the whole picture while its dynamic zoom is being framed)
    const p = propsAt(c, local);
    if (p.opacity <= 0.001 && !p.dip) continue;
    const masked = p.mask && p.mask.k < 1;
    const shut = p.shutter != null && p.shutter < 1; // radial shutter: the picture inside the iris, blades around it
    // text reveal: the clip is drawn on a layer of its own, then cut to the shape of the words
    const dc = p.textMask ? revealLayer(W, H) : ctx;
    if (masked) { dc.save(); maskPath(dc, p.mask, W, H); dc.clip(); }
    if (shut) { dc.save(); dc.beginPath(); shutterPoly(dc, p.shutter, W, H); dc.clip(); }
    try {
      if (c.type === 'media') drawMedia(dc, doc, c, p, local, sources, W, H, sx);
      else if (c.type === 'text') drawText(dc, c, p, local, W, H, sx);
      else if (c.type === 'callout') drawCallout(dc, c, p, W, H, local);
      else if (c.type === 'shape') drawShape(dc, c, p, local, W, H, sx);
      else if (c.type === 'draw') drawAnnotation(dc, c, p, local, W, H, sx);
      else if (c.type === 'element') drawElement(dc, c.element.kind === 'vsSpot' ? liveSpot(doc, c.element, t, W, H) : c.element, p, local, c.duration, W, H, sources.image ? id => (id ? sources.image(id) : null) : null);
    } catch (e) { if (opts.onError) opts.onError(c, e); }
    if (masked) dc.restore();
    if (shut) { dc.restore(); if (!coreFx) shutterBlades(dc, p.shutter, W, H); }
    if (p.textMask) { try { finishReveal(ctx, dc, p.textMask, W, H); } catch (e) { if (opts.onError) opts.onError(c, e); } }
    if (!coreFx) { // (in an export the core draws these, lib/fxshapes.js)
    if (p.vertigo && p.vertigo.amt > 0.01) vertigoHold(ctx, p.vertigo, W, H);
    if (p.blocks > 0.03) glitchBlocks(ctx, p.blocks, W, H, t);
    if (p.streak && p.streak.amt > 0.02) wipeStreak(ctx, p.streak, W, H);
    if (p.holes > 0.02) filmHoles(ctx, p.holes, W, H, t);
    if (p.glitch > 0.05) glitchBars(ctx, p.glitch, W, H, t);
    if (p.leak > 0.01) lightLeak(ctx, p.leak, W, H, t, p.burn);
    // cinematic overlays: film grain, a lens flare streak, letterbox bars (from transitions or the clip's filters)
    {
      const fl = (c.filters || []).filter(f => !f.off);
      const grain = Math.max(p.grain || 0, ...fl.filter(f => f.type === 'grain').map(f => f.amount ?? 0.35));
      if (grain > 0.02 && c.type === 'media') filmGrain(ctx, grain, W, H, t);
      if (p.flare && p.flare.amt > 0.02) lensFlare(ctx, p.flare, W, H);
      const lb = fl.find(f => f.type === 'letterbox');
      if ((p.bars || 0) > 0.001 || lb) letterbox(ctx, W, H, lb?.ratio || 2.39, lb ? 1 : 0, p.bars || 0);
    }
    }
    if (p.dip && p.dip.amount > 0 && !(coreFx && c.type !== 'media' && fxOf(k))) { // (with effects the core lays the dip after them)
      ctx.save(); ctx.globalAlpha = clamp(p.dip.amount, 0, 1); ctx.fillStyle = p.dip.color; ctx.fillRect(0, 0, W, H); ctx.restore();
    }
  }
  if (inSlot) opts.slot(null);
  // captions: burned into the export when asked; shown in the preview when the caption view is on
  const cs = { ...CAPTION_STYLE, ...(doc.captionStyle || {}) };
  if (cs.burn || opts.showCaptions) { const cap = captionAt(doc, t); if (cap) drawCaption(ctx, cap, cs, W, H, sx); }
  ctx.restore();
  lensHook = null;
}

let lensHook = null;
/**
 * Where the recorded pointer is on the canvas (fractions), as drawMedia works it out while drawing the pictures:
 * for drawing the call-outs that follow it without the pictures themselves (the last picture with a pointer wins).
 */
function pointerOnCanvas(doc, t, media, sources, W, H) {
  let fp = null;
  if (!sources.cursor) return null;
  for (const k of media) {
    const m = mediaById(doc, k.media);
    if (!m || !m.cursor || m.kind === 'audio') continue;
    const local = t - k.start, c = animated(k, local), p = propsAt(c, local);
    if (p.opacity <= 0.001) continue;
    const cur = sources.cursor(c, sourceTime(c, t));
    if (!cur) continue;
    const rot = (((m.rotation || 0) % 360) + 360) % 360, swap = rot === 90 || rot === 270;
    const r = mediaRect(doc, m, p, W, H, swap ? m.height || 1080 : m.width || 1920, swap ? m.width || 1920 : m.height || 1080);
    const fx = (cur.x - p.crop[0]) / Math.max(1e-6, 1 - p.crop[0] - p.crop[2]), fy = (cur.y - p.crop[1]) / Math.max(1e-6, 1 - p.crop[1] - p.crop[3]);
    fp = { x: (r.cx + ((c.flipX ? 1 - fx : fx) - 0.5) * r.w) / W, y: (r.cy + (fy - 0.5) * r.h) / H };
  }
  return fp;
}

/** A call-out's outline as points (canvas px): what the core cuts a lens to. Curves are made of short straight bits. */
function calloutPoly(co, W, H) {
  const x = (co.x - co.w / 2) * W, y = (co.y - co.h / 2) * H, w = co.w * W, h = co.h * H, out = [];
  if (co.shape === 'freehand' && (co.path || []).length >= 3) {
    const P = i => { const q = co.path[(i + co.path.length) % co.path.length]; return [(co.x + q[0] * co.w) * W, (co.y + q[1] * co.h) * H]; };
    if (co.sharp) { for (let i = 0; i < co.path.length; i++) out.push(P(i)); return out; }
    const n = co.path.length;
    for (let i = 1; i <= n; i++) {
      const a = P(i - 1), b = P(i), c2 = P(i + 1), s = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], e = [(b[0] + c2[0]) / 2, (b[1] + c2[1]) / 2];
      for (let j = 0; j < 8; j++) { const u = j / 8; out.push([(1 - u) * (1 - u) * s[0] + 2 * (1 - u) * u * b[0] + u * u * e[0], (1 - u) * (1 - u) * s[1] + 2 * (1 - u) * u * b[1] + u * u * e[1]]); }
    }
    return out;
  }
  if (co.shape === 'ellipse') { for (let i = 0; i < 96; i++) { const a = (i / 96) * Math.PI * 2; out.push([x + w / 2 + Math.cos(a) * w / 2, y + h / 2 + Math.sin(a) * h / 2]); } return out; }
  const r = Math.min((co.radius || 0) * Math.min(W, H), w / 2, h / 2);
  if (r < 0.5) return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  for (const [cx, cy, a0] of [[x + w - r, y + r, -90], [x + w - r, y + h - r, 0], [x + r, y + h - r, 90], [x + r, y + r, 180]])
    for (let j = 0; j <= 8; j++) { const a = ((a0 + (j / 8) * 90) * Math.PI) / 180; out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  return out;
}

function drawCaption(ctx, cap, cs, W, H, sx) {
  const size = cs.size * sx;
  ctx.save();
  ctx.font = `${cs.weight || 700} ${size}px "${cs.font}", "Helvetica Neue", Arial, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const lines = wrap(ctx, String(cap.text), W * 0.84);
  const lh = size * 1.25, pad = size * 0.45;
  const widths = lines.map(l => ctx.measureText(l).width), bw = Math.max(...widths) + pad * 2, bh = lh * lines.length + pad * 0.8;
  const y = cs.pos === 'top' ? H * 0.06 : H * 0.94 - bh;
  if (cs.bgOpacity > 0) {
    ctx.fillStyle = hexA(cs.bg || '#000000', cs.bgOpacity);
    roundRectPath(ctx, W / 2 - bw / 2, y, bw, bh, size * 0.25);
    ctx.fill();
  } else { ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = size * 0.25; }
  ctx.fillStyle = cs.color || '#fff';
  lines.forEach((l, i) => ctx.fillText(l, W / 2, y + pad * 0.4 + lh * (i + 0.5)));
  ctx.restore();
}

/**
 * (1.23) The versus spotlight round the two windows where they are now: moved, resized, cropped or zoomed since the
 * spotlight was made, cut or moved along, it still frames them. (A spotlight made before this keeps its own boxes.)
 */
function liveSpot(doc, e, t, W, H) {
  if (!Array.isArray(e.ra) && !Array.isArray(e.rb) && !e.mida && !e.midb && !e.rects) return e;
  // (1.24) every picture on screen now (not sound, not a versus graphic, not on a hidden track), where it lands
  const hidden = new Set(doc.tracks.filter(k => k.hidden).map(k => k.id));
  const shown = [];
  for (const k of doc.clips) {
    if (k.type !== 'media' || k.versus || hidden.has(k.track) || k.audioOnly || !(k.start <= t + 1e-6 && t < k.start + k.duration)) continue;
    const m = mediaById(doc, k.media); if (!m || m.kind === 'audio' || !(m.width > 0)) continue;
    const local = t - k.start, p = propsAt(animated(k, local), local);
    if ((p.opacity ?? 1) < 0.05) continue;
    const rot = (((m.rotation || 0) % 360) + 360) % 360, swap = rot === 90 || rot === 270;
    const r = mediaRect(doc, m, p, W, H, swap ? m.height || 1080 : m.width || 1920, swap ? m.width || 1920 : m.height || 1080);
    const box = [(r.cx - r.w / 2) / W, (r.cy - r.h / 2) / H, r.w / W, r.h / H];
    if (box[2] > 0.97 && box[3] > 0.97) continue; // a full-frame background isn't one of the two windows
    shown.push({ media: k.media, box });
  }
  // each window: its own clip if it says which (a spotlight made by 1.23 on), else the picture nearest where it was
  // (windows recorded on their own, or a spotlight made before): the frame goes round the window as it is now
  const used = new Set();
  const pick = (mid, was) => {
    let best = mid ? shown.find(x => x.media === mid && !used.has(x)) : null;
    if (!best && Array.isArray(was)) {
      const cx = was[0] + was[2] / 2, cy = was[1] + was[3] / 2; let d0 = Infinity;
      for (const x of shown) { if (used.has(x)) continue; const d = Math.hypot(x.box[0] + x.box[2] / 2 - cx, x.box[1] + x.box[3] / 2 - cy); if (d < d0) { d0 = d; best = x; } }
      if (best && d0 > 0.35) best = null; // nothing near where that window was: keep the frame where it was
    }
    if (!best) return was;
    used.add(best); return best.box;
  };
  if (e.rects && typeof e.rects === 'object') { // (1.24) three or more windows
    const out = {}; for (const [k, r] of Object.entries(e.rects)) out[k] = pick(e.mids?.[k] || (k === 'a' ? e.mida : k === 'b' ? e.midb : null), r);
    return { ...e, rects: out };
  }
  const ra = pick(e.mida, e.ra), rb = pick(e.midb, e.rb);
  return { ...e, ra, rb };
}

/** Where a media clip lands on the canvas: { cx, cy, w, h, rot } in output pixels. */
export function mediaRect(doc, m, p, W, H, srcW, srcH) {
  const cw = srcW * (1 - p.crop[0] - p.crop[2]), ch = srcH * (1 - p.crop[1] - p.crop[3]);
  const fit = Math.min(W / Math.max(1, cw), H / Math.max(1, ch));
  return { cx: p.x * W, cy: p.y * H, w: cw * fit * p.scale, h: ch * fit * p.scale };
}

/**
 * Radial shutter (a camera's iris): seven blades turning around the middle. k is how open it is (0 shut, 1 gone).
 * shutterPoly traces the opening; shutterBlades draws the metal blades everywhere outside it.
 */
// (shutterGeom and SHUTTER_N: lib/fxshapes.js, shared with the Rust core's plan)
export function shutterPoly(ctx, k, W, H) {
  const { v } = shutterGeom(k, W, H);
  v.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
}
export function shutterBlades(ctx, k, W, H) {
  const { v, r, cx, cy, far, rot } = shutterGeom(k, W, H), n = SHUTTER_N;
  // each blade's straight edge runs along one side of the opening and on past its corner, out of the frame
  const edge = i => { const a = v[i], b = v[(i + 1) % n]; let dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
    if (l < 1e-3) { const ang = rot + (i + 0.5) * 2 * Math.PI / n + Math.PI / 2; dx = Math.cos(ang); dy = Math.sin(ang); l = 1; } // shut: the edges fan out like a pinwheel
    return [b, [b[0] + dx / l * far, b[1] + dy / l * far]]; };
  ctx.save();
  // only outside the opening
  ctx.beginPath(); ctx.rect(0, 0, W, H); shutterPoly(ctx, k, W, H); ctx.clip('evenodd');
  const g = ctx.createRadialGradient(cx, cy, r * 0.9, cx, cy, Math.hypot(W, H) / 2);
  g.addColorStop(0, '#3a3a3e'); g.addColorStop(0.45, '#1f1f22'); g.addColorStop(1, '#0b0b0d');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // every blade a slightly different shade of brushed metal, so they read as overlapping leaves
  for (let i = 0; i < n; i++) {
    const [p0, f0] = edge(i), [, f1] = edge((i + 1) % n), p1 = v[(i + 2) % n];
    ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(f0[0], f0[1]); ctx.lineTo(f1[0], f1[1]); ctx.lineTo(p1[0], p1[1]); ctx.closePath();
    const t = (i % 2 ? 0.06 : 0) + (i % 3) * 0.025;
    const lg = ctx.createLinearGradient(p0[0], p0[1], f0[0], f0[1]);
    lg.addColorStop(0, `rgba(255,255,255,${0.1 + t})`); lg.addColorStop(1, 'rgba(255,255,255,0.01)');
    ctx.fillStyle = lg; ctx.fill();
  }
  // the blade edges: a dark seam with a fine highlight beside it
  const lw = Math.max(1, Math.min(W, H) / 360);
  for (let i = 0; i < n; i++) {
    const [a, b] = edge(i);
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
    ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.lineWidth = lw * 2.2; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = lw * 0.8; ctx.stroke();
  }
  ctx.restore();
  // a soft shadow just inside the rim of the opening, as the blades sit above the picture
  if (r > 2) {
    ctx.save(); ctx.beginPath(); shutterPoly(ctx, k, W, H); ctx.clip();
    ctx.beginPath(); shutterPoly(ctx, k, W, H);
    ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = lw * 10; ctx.filter = `blur(${lw * 4}px)`; ctx.stroke();
    ctx.restore();
  }
}

/** The shape a mask transition reveals the picture through, at progress k (0 hidden … 1 whole). */
function maskPath(ctx, m, W, H) {
  const k = Math.max(0, Math.min(1, m.k)), e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
  ctx.beginPath();
  switch (m.type) {
    case 'wipe-left': ctx.rect(W * (1 - e), 0, W * e, H); break;
    case 'wipe-right': ctx.rect(0, 0, W * e, H); break;
    case 'wipe-up': ctx.rect(0, H * (1 - e), W, H * e); break;
    case 'wipe-down': ctx.rect(0, 0, W, H * e); break;
    case 'iris': ctx.arc(W / 2, H / 2, Math.hypot(W, H) / 2 * e, 0, Math.PI * 2); break;
    case 'clock': ctx.moveTo(W / 2, H / 2); ctx.arc(W / 2, H / 2, Math.hypot(W, H), -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * e); ctx.closePath(); break;
    case 'fast-wipe': { const sl = W * 0.08, x = (W + sl) * k; ctx.moveTo(0, 0); ctx.lineTo(x, 0); ctx.lineTo(x - sl, H); ctx.lineTo(0, H); ctx.closePath(); break; }
    case 'barn': ctx.rect(W / 2 * (1 - e), 0, W * e, H); break;
    case 'blinds': { const n = 8, h = H / n; for (let i = 0; i < n; i++) ctx.rect(0, i * h, W, h * e); break; }
    case 'diagonal': { // the frame cut by a moving diagonal line: keep where x/W + y/H ≤ 2e
      const f = (x, y) => x / W + y / H - 2 * e, rect = [[0, 0], [W, 0], [W, H], [0, H]], out = [];
      for (let i = 0; i < 4; i++) {
        const a = rect[i], b = rect[(i + 1) % 4], fa = f(...a), fb = f(...b);
        if (fa <= 0) out.push(a);
        if ((fa <= 0) !== (fb <= 0)) { const u = fa / (fa - fb); out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); }
      }
      out.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); if (out.length) ctx.closePath();
      break;
    }
    default: ctx.rect(0, 0, W, H);
  }
}
let scratch = null;
function scratchCanvas(W, H) {
  if (!scratch) scratch = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(W, H) : document.createElement('canvas');
  if (scratch.width !== W || scratch.height !== H) { scratch.width = W; scratch.height = H; }
  return scratch;
}
/** Glitch blocks: rectangles of the picture jump sideways, some tinted, a few frames a second (Glitch blocks). */
function glitchBlocks(ctx, amt, W, H, t) {
  const f = Math.floor(t * 18), n = 4 + Math.floor(amt * 14);
  ctx.save();
  for (let i = 0; i < n; i++) {
    const w = W * (0.08 + hash2(f, i) * 0.35 * amt), h = H * (0.03 + hash2(i, f + 1) * 0.14);
    const x = hash2(f + 2, i) * (W - w), y = hash2(i + 3, f) * (H - h), dx = (hash2(f, i + 7) - 0.5) * W * 0.22 * amt;
    try { ctx.drawImage(ctx.canvas, x, y, w, h, x + dx, y, w, h); } catch { /* a canvas that can't be read back */ }
    const c = hash2(i, f + 9);
    if (c > 0.55) { ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = 0.35 * amt; ctx.fillStyle = c > 0.8 ? '#ff2a6d' : '#05d9e8'; ctx.fillRect(x + dx, y, w, h); }
    else if (c < 0.12 && amt > 0.5) { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.85; ctx.fillStyle = c < 0.06 ? '#000' : '#fff'; ctx.fillRect(x + dx, y, w, h * 0.3); }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }
  ctx.restore();
}
/** The bright, soft edge that leads a Fast wipe. */
function wipeStreak(ctx, s, W, H) {
  const sl = W * 0.08, x = (W + sl) * s.x - sl / 2, bw = W * 0.06;
  ctx.save(); ctx.globalCompositeOperation = 'screen';
  const g = ctx.createLinearGradient(x - bw, 0, x + bw, 0);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, `rgba(255,255,255,${0.7 * s.amt})`); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - bw + sl / 2, 0); ctx.lineTo(x + bw + sl / 2, 0); ctx.lineTo(x + bw - sl / 2, H); ctx.lineTo(x - bw - sl / 2, H); ctx.closePath(); ctx.fill();
  ctx.restore();
}
/** Old film burning in the projector gate: holes with white-hot middles and orange, charred edges (Vintage film burn). */
function filmHoles(ctx, amt, W, H, t) {
  const R = Math.max(W, H);
  ctx.save();
  for (let i = 0; i < 3; i++) {
    const grow = Math.max(0, amt * 1.25 - i * 0.18); if (grow <= 0) continue;
    const x = (0.2 + 0.6 * hash2(i, 4.1)) * W, y = (0.15 + 0.7 * hash2(5.3, i)) * H, r = R * grow * (0.35 + 0.25 * hash2(i, 9)) * (1 + Math.sin(t * 23 + i) * 0.04);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,250,235,1)'); g.addColorStop(0.45, 'rgba(255,214,140,0.98)'); g.addColorStop(0.7, 'rgba(255,120,30,0.85)');
    g.addColorStop(0.86, 'rgba(110,30,5,0.6)'); g.addColorStop(1, 'rgba(40,10,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  if (hash2(Math.floor(t * 24), 1) > 0.7) { ctx.globalAlpha = 0.12 * amt; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); } // projector flicker
  ctx.restore();
}
/** Vertigo ramp: the frame has been drawn zoomed in by v.s; the middle is put back at its own size, so it holds
 *  still while everything around it rushes towards you (a dolly zoom). */
function vertigoHold(ctx, v, W, H) {
  const R = Math.min(W, H) * 0.36, s = v.s; if (s <= 1.001) return;
  const big = R * s, cx = W / 2, cy = H / 2;
  const sc = scratchCanvas(W, H), x = sc.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, W, H);
  try { x.drawImage(ctx.canvas, cx - big, cy - big, big * 2, big * 2, cx - R, cy - R, R * 2, R * 2); } catch { return; }
  x.globalCompositeOperation = 'destination-in';
  const g = x.createRadialGradient(cx, cy, R * 0.55, cx, cy, R);
  g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  ctx.save(); ctx.globalAlpha = Math.min(1, v.amt * 3); ctx.drawImage(sc, 0, 0); ctx.restore();
}
/** Warm light washing over the frame (Light leak, Film burn). */
function lightLeak(ctx, amt, W, H, t, burn) {
  ctx.save();
  ctx.globalCompositeOperation = burn ? 'screen' : 'lighter';
  const blobs = burn ? [['255,120,20', 0.2, 0.6], ['255,40,0', 0.75, 0.3], ['255,220,120', 0.5, 0.5]] : [['255,170,60', 0.15, 0.3], ['255,90,40', 0.85, 0.7], ['255,230,170', 0.55, 0.2]];
  blobs.forEach(([rgb, bx, by], i) => {
    const x = (bx + Math.sin(t * 1.7 + i * 2) * 0.12) * W, y = (by + Math.cos(t * 1.3 + i) * 0.1) * H, r = Math.max(W, H) * (0.45 + 0.35 * amt);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${0.95 * amt})`); g.addColorStop(0.5, `rgba(${rgb},${0.35 * amt})`); g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  });
  if (burn && amt > 0.6) { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = (amt - 0.6) * 2; ctx.fillStyle = '#fff4e0'; ctx.fillRect(0, 0, W, H); }
  ctx.restore();
}
/**
 * A device or window around a picture of w × h (centred on the origin): a browser, a Mac window, a phone or a
 * laptop. Drawn before the picture, so the picture sits in its screen. Our own simple drawings, not product art.
 */
function drawDeviceFrame(ctx, f, w, h, sx) {
  const dark = f.color !== 'light';
  const body = dark ? '#1d1e21' : '#e9e9ec', edge = dark ? '#3a3b40' : '#c4c4ca';
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 40 * sx; ctx.shadowOffsetY = 14 * sx;
  if (f.type === 'browser' || f.type === 'window') {
    const bar = Math.max(18 * sx, h * 0.06), rad = Math.min(14 * sx, bar * 0.5);
    ctx.fillStyle = body; roundRectPath(ctx, -w / 2, -h / 2 - bar, w, h + bar, rad); ctx.fill();
    ctx.shadowColor = 'transparent';
    const dot = bar * 0.22, cy = -h / 2 - bar / 2;
    ['#ff5f57', '#febc2e', '#28c840'].forEach((col, i) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(-w / 2 + bar * 0.6 + i * dot * 3, cy, dot, 0, Math.PI * 2); ctx.fill(); });
    if (f.type === 'browser') {
      ctx.fillStyle = dark ? '#2c2d31' : '#ffffff';
      roundRectPath(ctx, -w * 0.28, cy - bar * 0.3, w * 0.56, bar * 0.6, bar * 0.3); ctx.fill();
      if (f.url) { ctx.fillStyle = dark ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.6)'; ctx.font = `${Math.round(bar * 0.34)}px -apple-system, "Helvetica Neue", Arial, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(f.url).slice(0, 80), 0, cy); }
    } else if (f.title) {
      ctx.fillStyle = dark ? 'rgba(255,255,255,0.75)' : 'rgba(0,0,0,0.65)'; ctx.font = `600 ${Math.round(bar * 0.36)}px -apple-system, "Helvetica Neue", Arial, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(f.title).slice(0, 80), 0, cy);
    }
  } else if (f.type === 'phone') {
    const b = Math.min(w, h) * 0.045, rad = Math.min(w, h) * 0.16;
    ctx.fillStyle = body; roundRectPath(ctx, -w / 2 - b, -h / 2 - b, w + b * 2, h + b * 2, rad + b); ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = edge; ctx.lineWidth = 2 * sx; roundRectPath(ctx, -w / 2 - b, -h / 2 - b, w + b * 2, h + b * 2, rad + b); ctx.stroke();
  } else if (f.type === 'laptop') {
    const b = Math.min(w, h) * 0.035, base = h * 0.06;
    ctx.fillStyle = body; roundRectPath(ctx, -w / 2 - b, -h / 2 - b, w + b * 2, h + b * 2.4, b * 1.2); ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = dark ? '#8f9096' : '#cfd0d4';
    ctx.beginPath(); ctx.moveTo(-w * 0.62, h / 2 + b * 1.4); ctx.lineTo(w * 0.62, h / 2 + b * 1.4); ctx.lineTo(w * 0.58, h / 2 + b * 1.4 + base); ctx.lineTo(-w * 0.58, h / 2 + b * 1.4 + base); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-w * 0.08, h / 2 + b * 1.4, w * 0.16, base * 0.25);
  }
  ctx.restore();
}
/** Just a clip's device frame, where drawMedia draws it (an export the core draws: the picture is the core's). */
function drawFrameOnly(ctx, doc, k, t, W, H, sx) {
  const local = t - k.start, c = animated(k, local), p = propsAt(c, local), m = mediaById(doc, c.media);
  if (!m || p.opacity <= 0.001) return;
  const rot = ((m.rotation || 0) % 360 + 360) % 360, swap = rot === 90 || rot === 270;
  const r = mediaRect(doc, m, p, W, H, swap ? m.height || 1 : m.width || 1, swap ? m.width || 1 : m.height || 1);
  ctx.save();
  ctx.globalAlpha = clamp(p.opacity, 0, 1);
  ctx.translate(r.cx, r.cy);
  if (p.rotation) ctx.rotate((p.rotation * Math.PI) / 180);
  drawDeviceFrame(ctx, c.frame, r.w, r.h, sx);
  ctx.restore();
}
/** Film grain: a cached noise tile, shifted every frame. */
let grainTile = null;
function filmGrain(ctx, amt, W, H, t) {
  if (!grainTile) {
    grainTile = (typeof OffscreenCanvas !== 'undefined') ? new OffscreenCanvas(256, 256) : Object.assign(document.createElement('canvas'), { width: 256, height: 256 });
    const g = grainTile.getContext('2d'), img = g.createImageData(256, 256);
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < img.data.length; i += 4) { const v = 128 + (rnd() - 0.5) * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
    g.putImageData(img, 0, 0);
  }
  ctx.save();
  ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = Math.min(0.5, 0.12 + amt * 0.3);
  const ox = Math.floor((Math.sin(t * 91.7) * 0.5 + 0.5) * 256), oy = Math.floor((Math.cos(t * 73.1) * 0.5 + 0.5) * 256);
  const pat = ctx.createPattern(grainTile, 'repeat');
  ctx.translate(-ox, -oy); ctx.fillStyle = pat; ctx.fillRect(ox, oy, W, H);
  ctx.restore();
}
/** A horizontal lens-flare streak sweeping across (the Lens flare sweep transition). */
function lensFlare(ctx, f, W, H) {
  const x = f.k * W * 1.4 - W * 0.2, y = H * 0.42, a = Math.min(1, f.amt * 1.6);
  ctx.save(); ctx.globalCompositeOperation = 'screen';
  const g = ctx.createRadialGradient(x, y, 0, x, y, H * 0.5);
  g.addColorStop(0, `rgba(255,245,225,${0.9 * a})`); g.addColorStop(0.15, `rgba(255,190,120,${0.45 * a})`); g.addColorStop(1, 'rgba(255,140,60,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const s = ctx.createLinearGradient(0, y, W, y);
  s.addColorStop(0, 'rgba(120,180,255,0)'); s.addColorStop(Math.max(0, Math.min(1, x / W)), `rgba(200,225,255,${0.7 * a})`); s.addColorStop(1, 'rgba(120,180,255,0)');
  ctx.fillStyle = s; ctx.fillRect(0, y - H * 0.012, W, H * 0.024);
  ctx.restore();
}
/** Cinematic bars: `on` = the clip's Letterbox filter (bars for `ratio`); `close` 0…1 = bars closing to black (transition). */
function letterbox(ctx, W, H, ratio, on, close) {
  const base = on ? Math.max(0, (H - W / ratio) / 2) : 0;
  const h = base + (H / 2 - base) * Math.min(1, close);
  if (h <= 0.5) return;
  ctx.save(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, h); ctx.fillRect(0, H - h, W, h); ctx.restore();
}
/** Digital-glitch bars over the frame (the Glitch transition). */
function glitchBars(ctx, amt, W, H, t) {
  ctx.save();
  const n = 3 + Math.floor(amt * 6);
  for (let i = 0; i < n; i++) {
    const r = Math.sin((t * 31.7 + i) * 12.9898) * 43758.5453, f = r - Math.floor(r);
    const y = f * H, h = (0.01 + f * 0.05) * H;
    ctx.globalAlpha = 0.25 + amt * 0.5;
    ctx.fillStyle = i % 3 === 0 ? '#ff2a6d' : i % 3 === 1 ? '#05d9e8' : '#ffffff';
    ctx.globalCompositeOperation = 'screen';
    ctx.fillRect((f - 0.5) * W * 0.1 * amt, y, W, h);
  }
  ctx.restore();
}

function roundRectPath(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

function drawMedia(ctx, doc, c, p, local, sources, W, H, sx) {
  const m = mediaById(doc, c.media);
  if (!m || m.kind === 'audio') return;
  const st = sourceTime(c, c.start + local);
  let src = sources.frame(c, st);
  if (!src || !src.img) return;
  // filters and background removal run on the GPU, at no more than the size it's shown
  let fblur = 0;
  const matteOn = !!(c.matte && c.matte.file && !c.matte.off);
  // video levels (the clip's own, plus a fix for early ScreenFlow imports whose range came out stretched)
  const legacy = m.convertedFrom === 'screenflow' && m.kind === 'video' && !m.rangeOk;
  const lv = c.levels || legacy ? { ...(legacy ? { outBlack: 16 / 255, outWhite: 235 / 255 } : {}), ...(c.levels || {}) } : null;
  if ((c.filters && c.filters.length) || matteOn || lv || p.split > 0.02) {
    const u = filterParams(c.filters, lv);
    if (p.split > 0.02) u.aberr += p.split * 1.6; // the Chromatic split transition
    fblur = u.blur;
    const gl = needsGl(u, matteOn) && sources.fx ? sources.fx() : null;
    if (gl) {
      const show = Math.min(1, (W * Math.max(0.05, p.scale)) / Math.max(1, src.w) * 1.25);
      const mask = matteOn && sources.matte ? sources.matte(c, st) : null;
      const lut = u.lut && sources.lut ? sources.lut(u.lut) : null;
      try {
        const out = gl.process(src.img, src.w * show, src.h * show, u, mask && mask.img, lut, c.matte?.feather ?? 0.08);
        src = { img: out, w: out.width, h: out.height, rot: src.rot, scaled: show * (src.scaled || 1) };
      } catch { /* draw unfiltered rather than not at all */ }
    }
  }
  let { w: srcW, h: srcH } = src;
  if (src.scaled) { srcW /= src.scaled; srcH /= src.scaled; } // layout uses the full source size
  const rot = ((src.rot || 0) % 360 + 360) % 360;
  const swap = rot === 90 || rot === 270;
  const dispW = swap ? srcH : srcW, dispH = swap ? srcW : srcH;
  const r = mediaRect(doc, m, p, W, H, dispW, dispH);
  if (m.cursor && sources.cursor) {
    const cur = sources.cursor(c, st);
    if (cur) {
      const fx = (cur.x - p.crop[0]) / Math.max(1e-6, 1 - p.crop[0] - p.crop[2]), fy = (cur.y - p.crop[1]) / Math.max(1e-6, 1 - p.crop[1] - p.crop[3]);
      framePointer = { x: (r.cx + ((c.flipX ? 1 - fx : fx) - 0.5) * r.w) / W, y: (r.cy + (fy - 0.5) * r.h) / H };
    }
  }
  ctx.save();
  ctx.globalAlpha = clamp(p.opacity, 0, 1);
  {
    // blur, plus the cinematic transitions' exposure and colour (brightness, saturation)
    const f = [];
    if (p.blur || fblur) f.push(`blur(${((p.blur || 0) + fblur) * sx}px)`);
    if (p.bright != null && Math.abs(p.bright - 1) > 0.005) f.push(`brightness(${p.bright.toFixed(3)})`);
    if (p.sat != null && Math.abs(p.sat - 1) > 0.005) f.push(`saturate(${Math.max(0, p.sat).toFixed(3)})`);
    if (f.length) ctx.filter = f.join(' ');
  }
  ctx.translate(r.cx, r.cy);
  if (p.rotation) ctx.rotate((p.rotation * Math.PI) / 180);
  const radius = (p.radius || 0) * sx;
  if (p.shadow > 0) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = p.shadow * sx; ctx.shadowOffsetY = p.shadow * sx * 0.25;
    ctx.fillStyle = '#000';
    roundRectPath(ctx, -r.w / 2, -r.h / 2, r.w, r.h, radius);
    ctx.fill();
    ctx.restore();
  }
  if (c.frame && c.frame.type && c.frame.type !== 'none') drawDeviceFrame(ctx, c.frame, r.w, r.h, sx);
  // stabilization: the picture moves against the camera's shake, zoomed in so its edges stay inside the frame
  const stab = c.stab && m.kind === 'video' ? stabilizeAt(c.stab, st) : null;
  const clipped = radius > 0 || p.border > 0 || !!stab;
  if (clipped) { roundRectPath(ctx, -r.w / 2, -r.h / 2, r.w, r.h, radius); ctx.save(); ctx.clip(); }
  if (stab) { ctx.save(); ctx.scale(stab.zoom, stab.zoom); ctx.translate(stab.x * r.w, stab.y * r.h); ctx.rotate(stab.rot); }
  // Flip (1.12): the picture mirrored side to side inside its box (the box, its shadow and border stay put)
  if (c.flipX) { ctx.save(); ctx.scale(-1, 1); }
  // crop in display orientation, then map back into the (possibly rotated) source
  const cl = p.crop[0] * dispW, ct = p.crop[1] * dispH, cw = dispW * (1 - p.crop[0] - p.crop[2]), chh = dispH * (1 - p.crop[1] - p.crop[3]);
  if (rot) {
    ctx.save();
    ctx.scale(r.w / cw, r.h / chh);
    ctx.translate(-cl - cw / 2, -ct - chh / 2);
    ctx.translate(dispW / 2, dispH / 2);
    ctx.rotate((rot * Math.PI) / 180);
    ctx.drawImage(src.img, -srcW / 2, -srcH / 2, srcW, srcH);
    ctx.restore();
  } else {
    const k = src.scaled || 1;
    ctx.drawImage(src.img, cl * k, ct * k, cw * k, chh * k, -r.w / 2, -r.h / 2, r.w, r.h);
  }
  // cinematic filters on the picture itself: halation (a warm glow round the highlights) and colour fringing
  // halation: a warm glow round the highlights (colour fringing is in the GPU filter pass)
  const glow = Math.max(0, ...(c.filters || []).filter(f => !f.off && f.type === 'halation').map(f => f.amount ?? 0.4));
  if (!rot && glow > 0.02) {
    const k = src.scaled || 1;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    // only the bright parts glow: a high-contrast, darkened, blurred copy keeps the shadows untouched
    ctx.filter = `blur(${(10 + glow * 30) * sx}px) contrast(2.2) brightness(${0.45 + glow * 0.25}) sepia(0.5) saturate(1.8)`;
    ctx.globalAlpha = 0.35 + glow * 0.4;
    ctx.drawImage(src.img, cl * k, ct * k, cw * k, chh * k, -r.w / 2, -r.h / 2, r.w, r.h);
    ctx.restore();
  }
  if (sources.cursor && ((c.cursor && c.cursor.show !== false) || m.pointerSeparate)) drawCursorFx(ctx, c, m, sources.cursor(c, st), r, cl / dispW, ct / dispH, cw / dispW, chh / dispH, sx, rot ? null : { img: src.img, k: src.scaled || 1, w: dispW, h: dispH });
  if (c.flipX) ctx.restore();
  if (stab) ctx.restore();
  if (clipped) ctx.restore();
  if (p.border > 0) {
    ctx.lineWidth = p.border * sx; ctx.strokeStyle = p.borderColor || '#fff';
    roundRectPath(ctx, -r.w / 2, -r.h / 2, r.w, r.h, radius);
    ctx.stroke();
  }
  ctx.restore();
  if (c.keystrokes && c.keystrokes.show && sources.input) drawKeystrokes(ctx, c, m, sources.input(c), st, W, H, sx);
}

/** Keystroke display: the keys pressed, in a rounded bar over the picture (ScreenFlow-style). */
function drawKeystrokes(ctx, c, m, data, st, W, H, sx) {
  const k = c.keystrokes;
  const shown = keysAt(data, m.cursorOffset || 0, st, { hold: k.hold || 1.5, modsOnly: !!k.modsOnly });
  if (!shown) return;
  const fade = 0.25, hold = k.hold || 1.5;
  const a = clamp(Math.min(shown.age / 0.08, (hold - shown.age) / fade, 1), 0, 1);
  const size = (k.size || 46) * sx;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.font = `600 ${size}px ${k.font ? `"${k.font}", ` : ''}"SF Pro Display", "Helvetica Neue", sans-serif`;
  const tw = ctx.measureText(shown.text).width, padX = size * 0.6, bh = size * 1.6, bw = tw + padX * 2;
  const x = W / 2 - bw / 2, y = k.pos === 'top' ? H * 0.06 : H * 0.94 - bh;
  ctx.fillStyle = hexA(k.bg || '#000000', k.bgOpacity ?? 0.72);
  roundRectPath(ctx, x, y, bw, bh, (k.radius ?? 0.3) * bh);
  ctx.fill();
  if (k.outline > 0) { ctx.lineWidth = k.outline * sx; ctx.strokeStyle = k.outlineColor || '#ffffff'; ctx.stroke(); }
  ctx.fillStyle = k.color || '#ffffff';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(shown.text, W / 2, y + bh / 2 + size * 0.04);
  ctx.restore();
}

/** A pointer drawn from the recorded track (for recordings made with the pointer kept separate). */
function drawPointer(ctx, x, y, style, scale, sx, pressed) {
  if (style === 'hidden') return;
  const s = scale * sx * (pressed ? 0.9 : 1);
  ctx.save();
  ctx.translate(x, y);
  if (style === 'dot') {
    ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = 2 * s;
    ctx.beginPath(); ctx.arc(0, 0, 9 * s, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else {
    // macOS-like arrow: black with a white rim and a soft shadow
    ctx.scale(s, s);
    ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(0, 17); ctx.lineTo(4.2, 13); ctx.lineTo(7.2, 19.6); ctx.lineTo(9.8, 18.4); ctx.lineTo(6.9, 12); ctx.lineTo(12.3, 12); ctx.closePath();
    ctx.fillStyle = '#fff'; ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.lineJoin = 'round'; ctx.lineWidth = 1.4; ctx.strokeStyle = '#fff'; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(1.4, 3.2); ctx.lineTo(1.4, 13.8); ctx.lineTo(4.6, 10.8); ctx.lineTo(7.7, 17.6); ctx.lineTo(8.6, 17.2); ctx.lineTo(5.6, 10.6); ctx.lineTo(9.6, 10.6); ctx.closePath();
    ctx.fillStyle = '#000'; ctx.fill();
  }
  ctx.restore();
}

/** Cursor highlight and click rings drawn over a screen recording, from the recorded cursor track. */
function drawCursorFx(ctx, c, m, cur, r, cl, ct, cw, ch, sx, pic = null) {
  if (!cur) return;
  const fx = c.cursor || {};
  const x = -r.w / 2 + ((cur.x - cl) / cw) * r.w, y = -r.h / 2 + ((cur.y - ct) / ch) * r.h;
  // spotlight: everything but a soft circle round the pointer is dimmed
  if (fx.spotlight) {
    const rad = (fx.spotSize || 220) * sx;
    ctx.save();
    const g = ctx.createRadialGradient(x, y, rad * 0.75, x, y, rad * 1.15);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${fx.spotDim ?? 0.6})`);
    ctx.fillStyle = g; ctx.fillRect(-r.w / 2, -r.h / 2, r.w, r.h);
    ctx.restore();
  }
  // magnifier: a round lens following the pointer, showing what's under it larger
  if (fx.magnify && pic) {
    const rad = (fx.lensSize || 130) * sx, z = fx.lensZoom || 2;
    const ux = cur.x * pic.w, uy = cur.y * pic.h, half = (rad / r.w) * cw * pic.w / z;
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.closePath();
    ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 18 * sx; ctx.fillStyle = '#000'; ctx.fill(); ctx.shadowColor = 'transparent';
    ctx.clip();
    ctx.drawImage(pic.img, (ux - half) * pic.k, (uy - half) * pic.k, half * 2 * pic.k, half * 2 * pic.k, x - rad, y - rad, rad * 2, rad * 2);
    ctx.restore();
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 3 * sx; ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  }
  if (fx.highlight) {
    ctx.save();
    const rad = (fx.highlightSize || 60) * sx * 0.5;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, hexA(fx.highlightColor || '#ffd60a', 0.45));
    g.addColorStop(1, hexA(fx.highlightColor || '#ffd60a', 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  const style = fx.clickStyle || (fx.clickRings === false ? 'none' : 'rings');
  if (cur.click != null && c.cursor && style !== 'none') {
    const k = clamp(cur.click / 0.45, 0, 1), col = cur.button === 1 ? (fx.rightClickColor || '#4aa8ff') : (fx.clickColor || fx.highlightColor || '#ffd60a');
    ctx.save();
    if (style === 'ripple') {
      for (const d of [0, 0.18]) { const kk = clamp((cur.click - d) / 0.45, 0, 1); if (cur.click < d) continue; ctx.strokeStyle = hexA(col, (1 - kk) * 0.9); ctx.lineWidth = 3 * sx; ctx.beginPath(); ctx.arc(x, y, (8 + 44 * kk) * sx, 0, Math.PI * 2); ctx.stroke(); }
    } else if (style === 'dot') {
      ctx.fillStyle = hexA(col, 0.55 * (1 - k)); ctx.beginPath(); ctx.arc(x, y, (16 + 6 * k) * sx, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.strokeStyle = hexA(col, 1 - k); ctx.lineWidth = 4 * sx;
      ctx.beginPath(); ctx.arc(x, y, (12 + 36 * k) * sx, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }
  // the arrow path is ~20 units tall = one macOS pointer in points; map points → output pixels
  if (m && m.pointerSeparate) drawPointer(ctx, x, y, fx.pointer || 'arrow', (fx.scale || 1) * (r.w / (cw * (cur.pt || 1440))) / sx, sx, cur.click != null && cur.click < 0.15);
}

export function hexA(hex, a) {
  const h = String(hex || '#000').replace('#', '');
  const full = h.length === 3 ? h.split('').map(x => x + x).join('') : h.padEnd(6, '0');
  const n = parseInt(full.slice(0, 6), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${clamp(a, 0, 1)})`;
}

// ------------------------------------------------------------------ text

const lineCache = new Map();
function wrap(ctx, text, maxW) {
  const key = ctx.font + '|' + maxW + '|' + text;
  if (lineCache.has(key)) return lineCache.get(key);
  const lines = [];
  for (const para of String(text).split('\n')) {
    const words = para.split(/(\s+)/);
    let line = '';
    for (const w of words) {
      const test = line + w;
      if (line && ctx.measureText(test).width > maxW && w.trim()) { lines.push(line.trimEnd()); line = w.trimStart(); }
      else line = test;
    }
    lines.push(line);
  }
  if (lineCache.size > 500) lineCache.clear();
  lineCache.set(key, lines);
  return lines;
}

export function textFont(tx, sx = 1) {
  return `${tx.italic ? 'italic ' : ''}${tx.weight || 700} ${Math.max(1, (tx.size || 72) * sx)}px "${tx.font || 'Avenir Next'}", "Helvetica Neue", Arial, sans-serif`;
}

function drawText(ctx, c, p, local, W, H, sx) {
  const tx = { ...TEXT_DEFAULTS, ...c.text };
  let content = String(tx.content || '');
  let alpha = clamp(p.opacity, 0, 1), dy = 0, scale = p.scale;
  const ad = Math.max(0.05, tx.animDur || 0.4);
  const kin = clamp(local / ad, 0, 1), kout = clamp((c.duration - local) / ad, 0, 1);
  switch (tx.anim) {
    case 'fade': alpha *= Math.min(kin, kout); break;
    case 'slide': alpha *= Math.min(kin, kout); dy = (1 - Math.min(kin, kout)) * 40 * sx; break;
    case 'pop': { const k = Math.min(kin, kout); scale *= k < 1 ? 0.6 + 0.4 * (1 - (1 - k) ** 3) + Math.sin(k * Math.PI) * 0.08 : 1; alpha *= Math.min(1, k * 2); break; }
    case 'typewriter': {
      const vis = content.replace(/\*/g, '').length, n = Math.floor(clamp(local / Math.max(0.3, Math.min(c.duration * 0.6, vis * 0.05)), 0, 1) * vis);
      let seen = 0, out = ''; for (const ch of content) { if (ch !== '*') { if (seen >= n) break; seen++; } out += ch; }
      content = (out.split('*').length % 2 === 0) ? out + '*' : out; // close an accent that's half typed
      alpha *= kout; break;
    }
    default: break;
  }
  if (alpha <= 0.001) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(p.x * W, p.y * H + dy);
  if (p.rotation) ctx.rotate((p.rotation * Math.PI) / 180);
  ctx.scale(scale, scale);
  ctx.font = textFont(tx, sx);
  ctx.textBaseline = 'middle';
  const maxW = Math.max(40, (tx.width || 0.8) * W);
  const lines = wrap(ctx, content.replace(/\*/g, ''), maxW);
  const lh = (tx.size || 72) * sx * (tx.lineHeight || 1.15);
  const widths = lines.map(l => ctx.measureText(l).width);
  const boxW = Math.max(...widths, 1), boxH = lh * lines.length;
  const align = tx.align || 'center';
  const ax = align === 'left' ? -boxW / 2 : align === 'right' ? boxW / 2 : 0;
  ctx.textAlign = align;
  if (tx.bgOpacity > 0) {
    const pad = (tx.padding ?? 24) * sx;
    ctx.save();
    ctx.globalAlpha = alpha * tx.bgOpacity;
    ctx.fillStyle = tx.bg || '#000';
    roundRectPath(ctx, -boxW / 2 - pad, -boxH / 2 - pad * 0.6, boxW + pad * 2, boxH + pad * 1.2, pad * 0.6);
    ctx.fill();
    ctx.restore();
  }
  const paint = (str, x, y) => {
    if (tx.shadow > 0) { ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = tx.shadow * sx; ctx.shadowOffsetY = tx.shadow * sx * 0.25; }
    if (tx.stroke > 0) {
      ctx.lineJoin = 'round'; ctx.lineWidth = tx.stroke * sx * 2; ctx.strokeStyle = tx.strokeColor || '#000';
      ctx.strokeText(str, x, y);
      ctx.shadowColor = 'transparent';
    }
    ctx.fillStyle = tx.color || '#fff';
    ctx.fillText(str, x, y);
    ctx.shadowColor = 'transparent';
  };
  if (RICH_ANIMS[tx.anim] || hasAccent(content)) {
    drawRich(ctx, tx, content, maxW, local, c.duration, ad, alpha, sx, paint, H * 0.82);
  } else if (CHAR_ANIMS[tx.anim]) {
    drawCharAnim(ctx, tx, lines, widths, boxW, boxH, lh, align, local, c.duration, ad, alpha, sx, paint);
  } else {
    lines.forEach((l, i) => paint(l, ax, -boxH / 2 + lh * (i + 0.5)));
  }
  ctx.restore();
}

// ------------------------------------------------------------------ per-character text animations
// Each letter (or word, for Build) animates on its own, staggered; the same motion plays backwards
// as the text leaves. Random-looking motions are seeded by the letter's position, so preview and
// export match exactly.
const easeOut = k => 1 - (1 - k) ** 3;
const easeBounce = k => { const n = 7.5625, d = 2.75; if (k < 1 / d) return n * k * k; if (k < 2 / d) return n * (k -= 1.5 / d) * k + 0.75; if (k < 2.5 / d) return n * (k -= 2.25 / d) * k + 0.9375; return n * (k -= 2.625 / d) * k + 0.984375; };
const easeElastic = k => (k <= 0 ? 0 : k >= 1 ? 1 : 2 ** (-10 * k) * Math.sin((k * 10 - 0.75) * (2 * Math.PI) / 3) + 1);
const rnd = (i, s) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
const CHAR_ANIMS = {
  build: { words: true }, buildScale: {}, breakApart: {}, flip: {}, gravity: {}, moveIntoPlace: {}, bounce: {}, fadeChars: {},
  wave: {}, blurIn: {}, scramble: {}, tracking: {}, swing: {}, rollUp: { words: true }, stampWords: { words: true },
};
export const TEXT_ANIMS = [['none', 'None'], ['fade', 'Fade'], ['slide', 'Slide up'], ['pop', 'Pop'], ['typewriter', 'Typewriter'],
  ['build', 'Build (word by word)'], ['buildScale', 'Build scale'], ['fadeChars', 'Fade letters'], ['flip', 'Character flip'],
  ['gravity', 'Gravity'], ['moveIntoPlace', 'Move into place'], ['breakApart', 'Break apart'], ['bounce', 'Bounce'],
  ['wave', 'Wave'], ['blurIn', 'Blur in (letters)'], ['scramble', 'Scramble / decode'], ['tracking', 'Tracking in'], ['swing', 'Swing'], ['rollUp', 'Roll up (words)'], ['stampWords', 'Stamp (words)'],
  ['slam', 'Slam stack'], ['smear', 'Speed smear'], ['slice', 'Slice glitch'], ['shatter', 'Shatter out'], ['neon', 'Neon flicker'],
  ['karaoke', 'Spoken words (highlight)'], ['oneWord', 'One word at a time'], ['punch', 'Punch in'], ['sticker', 'Sticker'], ['split', 'Split reveal'], ['maskUp', 'Clean slide up']];
/** Accent looks for *starred* words. */
export const TEXT_ACCENTS = [['color', 'Accent colour'], ['serif', 'Italic serif'], ['box', 'Highlight box'], ['pill', 'Pill tag'], ['marker', 'Highlighter pen'], ['underline', 'Underline swipe'], ['strike', 'Crossed out']];

/** How one letter (or word) of a per-letter animation sits at progress k (0 hidden … 1 in place). */
function unitMotion(anim, k, i, u, local, dur, size, alpha) {
  let a = alpha, dx = 0, dy = 0, sc = 1, scY = 1, rot = 0, blur = 0, str = u.str;
  switch (anim) {
      case 'build': a *= k; dy = (1 - easeOut(k)) * size * 0.5; break;
      case 'buildScale': a *= Math.min(1, k * 2); sc = easeOut(k); break;
      case 'fadeChars': a *= k; break;
      case 'flip': scY = Math.max(0.02, Math.sin(easeOut(k) * Math.PI / 2)); a *= Math.min(1, k * 3); break;
      case 'gravity': dy = -(1 - easeBounce(k)) * size * 6; a *= Math.min(1, k * 4); break;
      case 'moveIntoPlace': { const e = easeOut(k); dx = (rnd(i, 1) - 0.5) * size * 8 * (1 - e); dy = (rnd(i, 2) - 0.5) * size * 5 * (1 - e); a *= Math.min(1, k * 2); break; }
      case 'breakApart': { const e = easeOut(k); dx = (rnd(i, 3) - 0.5) * size * 10 * (1 - e); dy = (rnd(i, 4) - 0.2) * size * 7 * (1 - e); rot = (rnd(i, 5) - 0.5) * Math.PI * 2 * (1 - e); a *= k; break; }
      case 'bounce': sc = easeElastic(k); a *= Math.min(1, k * 3); break;
      case 'wave': dy = Math.sin(local * 6 - i * 0.55) * size * 0.12 * (1 - Math.min(1, local / Math.max(0.6, dur * 0.6))) - (1 - easeOut(k)) * size * 0.4; a *= Math.min(1, k * 2); break;
      case 'blurIn': a *= k; blur = (1 - k) * size * 0.25; sc = 1 + (1 - k) * 0.3; break;
      case 'scramble': a *= Math.min(1, k * 3); if (k < 1) { const pool = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*'; str = [...u.str].map((ch, j) => (/\s/.test(ch) ? ch : pool[Math.floor(rnd(i * 31 + j, Math.floor(local * 24)) * pool.length)])).join(''); } break;
      case 'tracking': dx = (u.x + u.w / 2) * (1 - easeOut(k)) * 0.8; a *= k; break;
      case 'swing': rot = (1 - easeElastic(k)) * 0.9; a *= Math.min(1, k * 3); break;
      case 'rollUp': scY = Math.max(0.02, easeOut(k)); dy = (1 - easeOut(k)) * size * 0.6; a *= k; break;
      case 'stampWords': sc = 1 + (1 - easeOut(k)) * 1.6; a *= Math.min(1, k * 2.5); break;
      default: break;
    }
  return { a, dx, dy, sc, scY, rot, blur, str };
}

function drawCharAnim(ctx, tx, lines, widths, boxW, boxH, lh, align, local, dur, ad, alpha, sx, paint) {
  const anim = tx.anim, words = CHAR_ANIMS[anim].words;
  // units: letters (or words) with their x position
  const units = [];
  lines.forEach((l, li) => {
    const lw = widths[li], x0 = align === 'left' ? -boxW / 2 : align === 'right' ? boxW / 2 - lw : -lw / 2;
    const y = -boxH / 2 + lh * (li + 0.5);
    const parts = words ? l.split(/(\s+)/) : [...l];
    let pre = '';
    for (const part of parts) {
      if (part && !/^\s+$/.test(part)) units.push({ str: part, x: x0 + ctx.measureText(pre).width, w: ctx.measureText(part).width, y });
      pre += part;
    }
  });
  const n = units.length;
  if (!n) return;
  const size = (tx.size || 72) * sx;
  // whole entrance takes ~animDur + stagger, but never more than 40% of the clip
  const stagger = Math.min(words ? 0.12 : 0.035, (dur * 0.4) / Math.max(1, n));
  ctx.textAlign = 'left';
  units.forEach((u, i) => {
    const kin = clamp((local - i * stagger) / ad, 0, 1), kout = clamp((dur - local - (n - 1 - i) * stagger) / ad, 0, 1);
    const k = Math.min(kin, kout);
    if (k <= 0) return;
    const { a, dx, dy, sc, scY, rot, blur, str } = unitMotion(anim, k, i, u, local, dur, size, alpha);
    if (a <= 0.001) return;
    ctx.save();
    ctx.globalAlpha = a;
    const cx = u.x + u.w / 2;
    ctx.translate(cx + dx, u.y + dy);
    if (rot) ctx.rotate(rot);
    ctx.scale(sc, sc * scY);
    if (blur > 0.3) ctx.filter = `blur(${blur.toFixed(1)}px)`;
    paint(str, -u.w / 2, 0);
    ctx.restore();
  });
}

// ------------------------------------------------------------------ rich titles: accent words and the bold kinetic looks
// Write a word between stars (*open.*) and it's the accent: in the accent colour, an italic serif, a highlight box or
// a pill (tx.accent: 'color' | 'serif' | 'box' | 'pill'; tx.accentColor). The kinetic looks lay the title out word by
// word: Slam stack (each line sized to fill the width, slamming in one by one), Speed smear (words shoot in with
// motion streaks and a glowing line under them) and Slice glitch (the title cut into strips that slide and snap).
const RICH_ANIMS = { slam: 1, smear: 1, slice: 1, shatter: 1, neon: 1, karaoke: 1, oneWord: 1, punch: 1, sticker: 1, split: 1, maskUp: 1 };
/** Light colours get dark ink on them (a yellow highlighter), dark ones white. */
const isLight = hex => { const h = String(hex || '#000').replace('#', '').padEnd(6, '0'), n = parseInt(h.slice(0, 6), 16); return ((n >> 16 & 255) * 0.299 + (n >> 8 & 255) * 0.587 + (n & 255) * 0.114) > 150; };
export const hasAccent = s => /\*[^*\n]+\*/.test(String(s || ''));
const expoOut = k => (k >= 1 ? 1 : 1 - 2 ** (-10 * k));

/** Lays out "words with *accents*" into lines: [{ words: [{ str, accent, w, x }], w, s }] (s: the line's scale). */
function richLayout(ctx, tx, content, maxW, sx, fit) {
  const size = (tx.size || 72) * sx, base = textFont(tx, sx);
  const accentFont = tx.accent === 'serif' ? `italic 500 ${size * 1.04}px "Didot", "Bodoni 72", "Playfair Display", Georgia, serif` : base;
  const out = [];
  for (const para of content.split('\n')) {
    // tokens: words, each marked accent when inside *…*
    const toks = []; let acc = false;
    for (const part of para.split(/(\*)/)) {
      if (part === '*') { acc = !acc; continue; }
      for (const w of part.split(/\s+/)) if (w) toks.push({ str: w, accent: acc });
    }
    ctx.font = base; const space = ctx.measureText(' ').width;
    let line = { words: [], w: 0 };
    const push = () => { if (line.words.length) out.push(line); line = { words: [], w: 0 }; };
    for (const t of toks) {
      ctx.font = t.accent ? accentFont : base;
      const boxed = (t.accent || tx.anim === 'karaoke') && (tx.accent === 'pill' || tx.accent === 'box'); // (the word being said gets the box too)
      const w = ctx.measureText(t.str).width + (boxed ? size * 0.5 : tx.anim === 'karaoke' ? size * 0.12 : 0);
      if (!fit && line.words.length && line.w + space + w > maxW) push();
      line.words.push({ ...t, w, font: t.accent ? accentFont : base, x: line.w + (line.words.length ? space : 0) });
      line.w = line.words[line.words.length - 1].x + w;
    }
    push();
  }
  // Slam stack: every line scaled to fill the width (short lines get big), never smaller than the text size
  for (const l of out) l.s = fit ? clamp(maxW / Math.max(1, l.w), 1, 3.2) : 1;
  return { lines: out, size };
}

function drawRich(ctx, tx, content, maxW, local, dur, ad, alpha, sx, paint, maxH = Infinity) {
  const anim = tx.anim, fit = anim === 'slam' && tx.fit !== false;
  const { lines, size } = richLayout(ctx, tx, content, maxW, sx, fit);
  if (!lines.length) return;
  const lhK = tx.lineHeight || 1.15, align = tx.align || 'center';
  let accentCol = tx.accentColor || '#ff2d3c';
  // a stack taller than the frame shrinks as a whole (short words would otherwise grow off the bottom)
  if (fit) { const h = lines.reduce((a, l) => a + size * lhK * l.s * 0.98, 0); if (h > maxH) for (const l of lines) l.s *= maxH / h; }
  const heights = lines.map(l => size * lhK * l.s * (fit ? 0.98 : 1)), total = heights.reduce((a, b) => a + b, 0);
  // where each line sits (its centre), and each word's centre within the title
  let y = -total / 2;
  const units = [];
  lines.forEach((l, li) => {
    const lw = l.w * l.s, x0 = align === 'left' ? -maxW / 2 : align === 'right' ? maxW / 2 - lw : -lw / 2, cy = y + heights[li] / 2;
    l.words.forEach(w => units.push({ ...w, li, s: l.s, cx: x0 + (w.x + w.w / 2) * l.s, cy }));
    y += heights[li];
  });
  const n = units.length, nl = lines.length;
  const word = (u, extra = {}) => {
    ctx.save();
    ctx.translate(u.cx + (extra.dx || 0), u.cy + (extra.dy || 0));
    if (extra.rot) ctx.rotate(extra.rot);
    ctx.scale(u.s * (extra.sc || 1) * (extra.scX || 1), u.s * (extra.sc || 1) * (extra.scY || 1));
    if (extra.blur > 0.3) ctx.filter = `blur(${extra.blur.toFixed(1)}px)`;
    ctx.globalAlpha = clamp(extra.a ?? alpha, 0, 1);
    ctx.font = u.font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const str = extra.str ?? u.str, acc = u.accent || extra.hi;
    const bar = acc && (tx.accent === 'marker' || tx.accent === 'underline' || tx.accent === 'strike')
      ? easeOut(clamp(extra.mk ?? (local - (extra.t0 ?? 0) - ad * 0.7) / 0.35, 0, 1)) : 0; // how far the pen has drawn
    if (acc && tx.accent === 'marker') {
      // a highlighter stroke behind the word, drawn left to right, a little slanted; dark ink on a light pen
      const w = u.w + size * 0.3, h = size * 0.86;
      if (bar > 0) { ctx.save(); ctx.rotate(-0.025); ctx.fillStyle = hexA(accentCol, 0.92); roundRectPath(ctx, -w / 2, -h / 2 + size * 0.04, w * bar, h, size * 0.14); ctx.fill(); ctx.restore(); }
      const keep = { c: tx.color, st: tx.stroke, sh: tx.shadow };
      if (bar > 0.3) { tx.color = isLight(accentCol) ? '#121212' : '#ffffff'; tx.stroke = 0; tx.shadow = 0; }
      paint(str, 0, 0); Object.assign(tx, { color: keep.c, stroke: keep.st, shadow: keep.sh });
    } else if (acc && (tx.accent === 'underline' || tx.accent === 'strike')) {
      const keep = tx.color; if (tx.accent === 'underline') tx.color = accentCol; paint(str, 0, 0); tx.color = keep;
      if (bar > 0) {
        ctx.save(); ctx.fillStyle = accentCol; ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = size * 0.1;
        if (tx.accent === 'underline') roundRectPath(ctx, -u.w / 2, size * 0.5, u.w * bar, size * 0.12, size * 0.06);
        else { ctx.rotate(-0.06); roundRectPath(ctx, -u.w / 2 - size * 0.1, -size * 0.06, (u.w + size * 0.2) * bar, size * 0.12, size * 0.06); }
        ctx.fill(); ctx.restore();
      }
    } else if (acc && (tx.accent === 'pill' || tx.accent === 'box')) {
      const h = size * 1.12, w = u.w;
      ctx.save();
      if (tx.accent === 'pill') { ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = Math.max(1, size * 0.04); roundRectPath(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.fill(); ctx.stroke(); }
      else { ctx.fillStyle = accentCol; ctx.shadowColor = hexA(accentCol, 0.6); ctx.shadowBlur = size * 0.4; roundRectPath(ctx, -w / 2, -h / 2, w, h, size * 0.12); ctx.fill(); }
      ctx.restore();
      ctx.fillStyle = tx.accent === 'box' ? '#fff' : tx.color || '#fff';
      ctx.fillText(str, 0, size * 0.03);
    } else if (acc) {
      const keep = tx.color; tx.color = extra.hi && !u.accent ? (tx.hiColor || accentCol) : accentCol; paint(str, 0, 0); tx.color = keep;
    } else paint(str, 0, 0);
    ctx.restore();
  };
  ctx.textAlign = 'center';

  if (anim === 'slam') {
    // one line after another; each comes down from big and lands with a little shake; leaves all together
    const stagger = Math.min(0.32, (dur * 0.45) / Math.max(1, nl)), kout = clamp((dur - local) / Math.min(0.3, ad), 0, 1);
    for (const u of units) {
      const k = clamp((local - u.li * stagger) / Math.min(0.28, ad), 0, 1);
      if (k <= 0) continue;
      const land = local - u.li * stagger - Math.min(0.28, ad), shake = land > 0 && land < 0.18 ? Math.sin(land * 90) * size * 0.05 * (1 - land / 0.18) : 0;
      word(u, { sc: 1 + (1 - expoOut(k)) * 1.6, a: alpha * Math.min(1, k * 4) * kout, dx: shake, dy: -shake * 0.5 });
    }
    return;
  }
  if (anim === 'smear') {
    // each word shoots in from the left with streaks; a glowing line runs under each line once it has landed
    const stagger = Math.min(0.14, (dur * 0.4) / Math.max(1, n)), dist = maxW * 0.9;
    units.forEach((u, i) => {
      const kin = clamp((local - i * stagger) / ad, 0, 1), kout = clamp((dur - local - (n - 1 - i) * stagger * 0.4) / ad, 0, 1);
      if (kin <= 0 || kout <= 0) return;
      const e = expoOut(kin), off = kout < 1 ? (1 - expoOut(kout)) * dist : -(1 - e) * dist, speed = 1 - Math.min(e, expoOut(kout));
      for (let g = 4; g >= 1 && speed > 0.04; g--) word(u, { dx: off - Math.sign(off || -1) * g * size * 0.35 * speed, scX: 1 + speed * 1.2, a: alpha * 0.18 * speed * (5 - g) / 4, blur: size * 0.06 * g });
      word(u, { dx: off, scX: 1 + speed * 0.8, a: alpha * Math.min(1, kin * 3), blur: speed * size * 0.12 });
    });
    lines.forEach((l, li) => {
      const lastI = units.findLastIndex(u => u.li === li), t0 = lastI * stagger + ad * 0.6, k = clamp((local - t0) / 0.5, 0, 1), kout = clamp((dur - local) / ad, 0, 1);
      if (k <= 0 || kout <= 0) return;
      const lw = l.w * l.s, x0 = align === 'left' ? -maxW / 2 : align === 'right' ? maxW / 2 - lw : -lw / 2;
      const yy = units[lastI].cy + size * lhK * l.s * 0.52;
      ctx.save(); ctx.globalAlpha = alpha * kout * (1 - 0.5 * clamp((local - t0 - 0.5) / 1.5, 0, 1));
      ctx.shadowColor = accentCol; ctx.shadowBlur = size * 0.5;
      const g = ctx.createLinearGradient(x0, 0, x0 + lw, 0); g.addColorStop(0, hexA(accentCol, 0)); g.addColorStop(0.5, accentCol); g.addColorStop(1, hexA(accentCol, 0));
      ctx.fillStyle = g; ctx.fillRect(x0 - lw * 0.1, yy - size * 0.03, (lw * 1.2) * expoOut(k), size * 0.06);
      ctx.restore();
    });
    return;
  }
  if (anim === 'slice') {
    // the whole title in horizontal strips that slide apart and snap together, with a red/cyan split while moving
    const kin = clamp(local / (ad * 1.4), 0, 1), kout = clamp((dur - local) / ad, 0, 1), k = Math.min(kin, kout);
    if (k <= 0) return;
    const glitch = 1 - expoOut(k), strips = 9, top = -total / 2, sh = total / strips, frame = Math.floor(local * 20);
    const all = (a, dx, tint) => { for (const u of units) { if (tint) { const keep = tx.color; tx.color = tint; word(u, { a, dx }); tx.color = keep; } else word(u, { a, dx }); } };
    for (let si = 0; si < strips; si++) {
      const off = (rnd(si, frame) - 0.5) * maxW * 0.5 * glitch;
      ctx.save(); ctx.beginPath(); ctx.rect(-maxW, top + si * sh, maxW * 2, sh + 0.5); ctx.clip();
      if (glitch > 0.04) {
        ctx.globalCompositeOperation = 'lighter';
        all(alpha * 0.7 * glitch, off + size * 0.08 * glitch, '#ff2040');
        all(alpha * 0.7 * glitch, off - size * 0.08 * glitch, '#20e0ff');
        ctx.globalCompositeOperation = 'source-over';
      }
      all(alpha * Math.min(1, k * 2.5), off);
      ctx.restore();
    }
    return;
  }
  if (anim === 'shatter') {
    // comes in with a hard pop; leaves by breaking: each word cut into shards that fly apart, spin and fade
    const kin = clamp(local / Math.min(0.25, ad), 0, 1), kout = clamp((dur - local) / (ad * 1.6), 0, 1);
    if (kin <= 0) return;
    const COLS = 4, ROWS = 3, brk = 1 - easeOut(kout);
    units.forEach((u, i) => {
      if (brk <= 0.001) { word(u, { sc: 1 + (1 - expoOut(kin)) * 0.5, a: alpha * Math.min(1, kin * 3) }); return; }
      const w = u.w * u.s, h = size * 1.2 * u.s;
      for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS; q++) {
        const j = i * 97 + r * COLS + q, fx = (q + 0.5) / COLS - 0.5, fy = (r + 0.5) / ROWS - 0.5;
        const dx = (fx * 2 + (rnd(j, 11) - 0.5)) * size * 4 * brk, dy = (fy * 2 + (rnd(j, 12) - 0.3)) * size * 3 * brk + brk * brk * size * 3;
        ctx.save();
        ctx.translate(u.cx + fx * w + dx, u.cy + fy * h + dy); ctx.rotate((rnd(j, 13) - 0.5) * 3 * brk); ctx.translate(-(u.cx + fx * w), -(u.cy + fy * h));
        ctx.beginPath(); ctx.rect(u.cx - w / 2 + q * w / COLS, u.cy - h / 2 + r * h / ROWS, w / COLS + 0.5, h / ROWS + 0.5); ctx.clip();
        word(u, { a: alpha * (1 - brk) });
        ctx.restore();
      }
    });
    return;
  }
  if (anim === 'neon') {
    // glowing tube letters that stutter on, then hum; the glow is the accent colour
    const glow = tx.accentColor || '#ff6a1a', frame = Math.floor(local * 30), kout = clamp((dur - local) / ad, 0, 1);
    const on = local > ad * 1.5 ? 1 : rnd(frame, 21) < clamp(local / (ad * 1.5), 0, 1) ? 1 : 0.08;
    const hum = 0.92 + 0.08 * Math.sin(local * 13) * Math.sin(local * 3.1);
    const a = alpha * kout * (on > 0.5 ? hum : on);
    if (a <= 0.001) return;
    const keep = { c: tx.color, sh: tx.shadow };
    tx.shadow = 0;
    for (const [blur, aa] of [[size * 0.9, 0.55], [size * 0.35, 0.8]]) { ctx.save(); ctx.shadowColor = glow; ctx.shadowBlur = blur; tx.color = glow; for (const u of units) word(u, { a: a * aa }); ctx.restore(); }
    tx.color = keep.c || '#fff8ee'; for (const u of units) word(u, { a });
    tx.color = keep.c; tx.shadow = keep.sh;
    return;
  }
  // when each word is said: from the speech (tx.wordTimes, seconds from the clip's start), else spread over the clip
  // (a longer clip says them slower)
  const said = () => {
    const wt = tx.wordTimes;
    if (Array.isArray(wt) && wt.length >= n) return wt.slice(0, n);
    const per = Math.max(0.08, Math.max(0.3, dur * 0.82 - ad * 0.5) / Math.max(1, n));
    return units.map((_, i) => i * per);
  };
  const saying = ts => { let cur = -1; for (let i = 0; i < n; i++) if (local >= ts[i]) cur = i; return cur; };
  if (anim === 'karaoke') {
    // the words come in as they're said; the one being said is lit up (and a touch bigger); all leave together
    const ts = said(), cur = saying(ts), kout = clamp((dur - local) / Math.min(0.25, ad), 0, 1);
    units.forEach((u, i) => {
      const k = clamp((local - ts[i]) / 0.1, 0, 1);
      if (k <= 0 || kout <= 0) return;
      const now = i === cur, pop = now ? 1.03 + 0.1 * (1 - expoOut(clamp((local - ts[i]) / 0.2, 0, 1))) : 1;
      word(u, { sc: pop * (0.7 + 0.3 * expoOut(k)), a: alpha * k * kout, hi: now, mk: 1, dy: (1 - expoOut(k)) * size * 0.25 });
    });
    return;
  }
  if (anim === 'oneWord') {
    // only the word being said, big in the middle, popping in with a small random tilt
    const ts = said(), cur = saying(ts), kout = clamp((dur - local) / Math.min(0.2, ad), 0, 1);
    if (cur < 0 || kout <= 0) return;
    const u = units[cur], k = clamp((local - ts[cur]) / 0.14, 0, 1), big = clamp((maxW * 0.8) / Math.max(1, u.w), 1, 2.4);
    word({ ...u, cx: 0, cy: 0, s: big }, { sc: 1 + 0.4 * (1 - expoOut(k)), a: alpha * Math.min(1, k * 3) * kout, rot: (rnd(cur, 5) - 0.5) * 0.1, mk: 1 });
    return;
  }
  if (anim === 'punch') {
    // the whole title punches in from big with a jolt, then keeps pushing in slowly for as long as it's on
    const inn = Math.min(0.22, ad), kin = clamp(local / inn, 0, 1), kout = clamp((dur - local) / Math.min(0.25, ad), 0, 1);
    if (kin <= 0 || kout <= 0) return;
    const land = local - inn, jolt = land > 0 && land < 0.22 ? Math.sin(land * 75) * size * 0.07 * (1 - land / 0.22) : 0;
    const sc = (1 + (1 - expoOut(kin)) * 1.1) * (1 + 0.07 * clamp(local / dur, 0, 1)) * (0.92 + 0.08 * kout);
    ctx.save(); ctx.translate(jolt, -jolt * 0.6); ctx.scale(sc, sc);
    units.forEach((u, i) => word(u, { a: alpha * Math.min(1, kin * 3) * kout, t0: inn + i * 0.05 }));
    ctx.restore();
    return;
  }
  if (anim === 'sticker') {
    // the words on a tilted label in the accent colour, slapped on with a bounce, white edge and a drop shadow
    const kin = clamp(local / Math.max(0.3, ad * 1.2), 0, 1), kout = clamp((dur - local) / Math.min(0.3, ad), 0, 1), k = Math.min(easeElastic(kin), easeOut(kout));
    if (k <= 0.001) return;
    const bw = Math.max(...lines.map(l => l.w * l.s)) + size * 0.9, bh = total + size * 0.55;
    ctx.save(); ctx.rotate(-0.06 + Math.sin(local * 1.6) * 0.012); ctx.scale(k, k);
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = size * 0.4; ctx.shadowOffsetY = size * 0.12;
    ctx.fillStyle = '#ffffff'; roundRectPath(ctx, -bw / 2 - size * 0.09, -bh / 2 - size * 0.09, bw + size * 0.18, bh + size * 0.18, size * 0.3); ctx.fill(); ctx.restore();
    ctx.fillStyle = accentCol; roundRectPath(ctx, -bw / 2, -bh / 2, bw, bh, size * 0.24); ctx.fill();
    const keep = { c: tx.color, st: tx.stroke, sh: tx.shadow }; tx.color = tx.color && tx.color !== '#ffffff' ? tx.color : isLight(accentCol) ? '#121212' : '#ffffff'; tx.stroke = 0; tx.shadow = 0;
    const ink = tx.color;
    const label = accentCol; accentCol = isLight(label) ? '#d0021b' : '#ffe600'; // accent words: red on a light label, yellow on a dark one
    for (const u of units) word(u, { a: alpha });
    accentCol = label; Object.assign(tx, { color: keep.c, stroke: keep.st, shadow: keep.sh }); void ink;
    ctx.restore();
    return;
  }
  if (anim === 'split') {
    // a line draws across, then the words open out of it: the top half rises, the bottom half drops into place
    const kin = clamp(local / (ad * 1.8), 0, 1), kout = clamp((dur - local) / (ad * 1.2), 0, 1);
    if (kin <= 0 || kout <= 0) return;
    const line = expoOut(clamp(kin * 2.2, 0, 1)), open = expoOut(clamp(Math.min((kin - 0.3) / 0.7, kout), 0, 1)), half = total / 2 + size * 0.3;
    ctx.save(); ctx.globalAlpha = alpha * (1 - open * 0.65); ctx.fillStyle = accentCol; ctx.fillRect(-maxW * 0.5 * line, -size * 0.025, maxW * line, size * 0.05); ctx.restore();
    if (open <= 0.001) return;
    for (const side of [-1, 1]) {
      ctx.save(); ctx.beginPath(); ctx.rect(-maxW, side < 0 ? -half : 0, maxW * 2, half); ctx.clip();
      ctx.translate(0, -side * (1 - open) * half);
      for (const u of units) word(u, { a: alpha * kout, t0: ad * 1.4 });
      ctx.restore();
    }
    return;
  }
  if (anim === 'maskUp') {
    // each line slides up from behind its own edge, one after another (the clean look of product videos)
    const st = Math.min(0.12, (dur * 0.3) / Math.max(1, nl));
    lines.forEach((l, li) => {
      const kin = clamp((local - li * st) / ad, 0, 1), kout = clamp((dur - local - (nl - 1 - li) * st * 0.5) / ad, 0, 1);
      if (kin <= 0 || kout <= 0) return;
      const h = heights[li], cy = units.find(u => u.li === li).cy;
      ctx.save(); ctx.beginPath(); ctx.rect(-maxW, cy - h / 2 - size * 0.08, maxW * 2, h + size * 0.16); ctx.clip();
      const dy = (1 - expoOut(kin)) * h * 1.05 - (1 - expoOut(kout)) * h * 1.05;
      for (const u of units) if (u.li === li) word(u, { dy, a: alpha, t0: li * st + ad });
      ctx.restore();
    });
    return;
  }
  // any other look, with accents: the letters' motion applied word by word
  if (CHAR_ANIMS[anim]) {
    const stagger = Math.min(0.12, (dur * 0.4) / Math.max(1, n));
    units.forEach((u, i) => {
      const kin = clamp((local - i * stagger) / ad, 0, 1), kout = clamp((dur - local - (n - 1 - i) * stagger) / ad, 0, 1), k = Math.min(kin, kout);
      if (k <= 0) return;
      const m = unitMotion(anim, k, i, { str: u.str, x: u.cx - u.w / 2, w: u.w }, local, dur, size, alpha);
      if (m.a > 0.001) word(u, { dx: m.dx, dy: m.dy, sc: m.sc, scY: m.scY, rot: m.rot, blur: m.blur, a: m.a, str: m.str, t0: i * stagger });
    });
    return;
  }
  for (const u of units) word(u);
}

// ------------------------------------------------------------------ callouts (spotlight / magnify)

/** Freehand outline: points in −0.5…0.5 of the callout box, smoothed through midpoints. */
function freehandPath(ctx, co, W, H) {
  const pts = co.path || [];
  if (pts.length < 3) { ctx.rect((co.x - co.w / 2) * W, (co.y - co.h / 2) * H, co.w * W, co.h * H); return; }
  const P = i => { const q = pts[(i + pts.length) % pts.length]; return [(co.x + q[0] * co.w) * W, (co.y + q[1] * co.h) * H]; };
  // a shape of points with corners (a rectangle's, moved): straight lines
  if (co.sharp) { ctx.moveTo(...P(0)); for (let i = 1; i < pts.length; i++) ctx.lineTo(...P(i)); ctx.closePath(); return; }
  const m0 = P(0), m1 = P(1);
  ctx.moveTo((m0[0] + m1[0]) / 2, (m0[1] + m1[1]) / 2);
  for (let i = 1; i <= pts.length; i++) { const a = P(i), b = P(i + 1); ctx.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }
  ctx.closePath();
}

function calloutPath(ctx, co, W, H, grow = 0) {
  const x = (co.x - co.w / 2) * W - grow, y = (co.y - co.h / 2) * H - grow, w = co.w * W + grow * 2, h = co.h * H + grow * 2;
  ctx.beginPath();
  if (co.shape === 'freehand') { freehandPath(ctx, co, W, H); return { x, y, w, h }; }
  if (co.shape === 'ellipse') ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
  else if (ctx.roundRect) ctx.roundRect(x, y, w, h, (co.radius || 0) * Math.min(W, H));
  else ctx.rect(x, y, w, h);
  return { x, y, w, h };
}

/** (1.23) A callout's focus area at this moment: where it is (its actions, the pointer it follows), how big. */
function focusOf(c, p) {
  const co = { ...c.callout };
  // follow the recorded pointer of the screen recording underneath
  if (co.follow && framePointer) { co.x = framePointer.x; co.y = framePointer.y; }
  // actions on a callout move its focus area
  co.x = co.x + (p.x - 0.5); co.y = co.y + (p.y - 0.5);
  co.w *= p.scale; co.h *= p.scale;
  return co;
}
// (1.23) a Privacy blur: what's under the box, pixelated in big blocks (unreadable, where a soft blur of small text
// can sometimes be read back) and softened a little
function drawPrivacy(ctx, co, p, W, H) {
  const x = Math.round((co.x - co.w / 2) * W), y = Math.round((co.y - co.h / 2) * H), w = Math.round(co.w * W), h = Math.round(co.h * H);
  const x0 = Math.max(0, x), y0 = Math.max(0, y), x1 = Math.min(W, x + w), y1 = Math.min(H, y + h);
  if (x1 - x0 < 2 || y1 - y0 < 2 || p.opacity <= 0.001) return;
  const block = Math.max(6, Math.round(Math.min(x1 - x0, y1 - y0, 26 * W / 1920) / (co.fine ? 2 : 1)));
  const sw = Math.max(1, Math.ceil((x1 - x0) / block)), sh = Math.max(1, Math.ceil((y1 - y0) / block));
  const small = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(sw, sh) : Object.assign(document.createElement('canvas'), { width: sw, height: sh });
  const sc = small.getContext('2d');
  sc.imageSmoothingEnabled = true; sc.imageSmoothingQuality = 'high';
  const kx = ctx.canvas.width / W, ky = ctx.canvas.height / H; // (the canvas may be drawn at another size than W×H)
  sc.drawImage(ctx.canvas, x0 * kx, y0 * ky, (x1 - x0) * kx, (y1 - y0) * ky, 0, 0, sw, sh);
  ctx.save();
  ctx.globalAlpha = clamp(p.opacity, 0, 1);
  ctx.imageSmoothingEnabled = false;
  ctx.filter = `blur(${Math.max(1, block / 6)}px)`;
  ctx.drawImage(small, 0, 0, sw, sh, x0, y0, x1 - x0, y1 - y0);
  ctx.restore();
}
// (1.23) every callout showing in this frame: several highlights at once each stay bright (the dim goes on once,
// round all of them, not each one dimming the others)
let frameFocus = [];
function drawCallout(ctx, c, p, W, H, local = 0) {
  const co = focusOf(c, p);
  if (co.privacy) { drawPrivacy(ctx, co, p, W, H); return; }
  // build in / out: the effect grows in and fades away
  const bi = co.buildIn ?? 0.3, bo = co.buildOut ?? 0.3;
  const k = clamp(Math.min(bi > 0 ? local / bi : 1, bo > 0 ? (c.duration - local) / bo : 1, 1), 0, 1);
  const kk = k * k * (3 - 2 * k);
  co.dim = (co.dim || 0) * kk; co.blur = (co.blur || 0) * kk; co.zoom = 1 + ((co.zoom || 1) - 1) * kk;
  const a = clamp(p.opacity, 0, 1) * (co.outline > 0 ? 1 : 1);
  const outlineA = kk;
  const zoom = co.zoom || 1;
  let copy = null;
  if ((zoom > 1.001 || co.blur > 0) && !lensHook) {
    // snapshot of everything drawn so far
    copy = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(W, H) : Object.assign(document.createElement('canvas'), { width: W, height: H });
    copy.getContext('2d').drawImage(ctx.canvas, 0, 0);
  }
  ctx.save();
  if (co.blur > 0 && lensHook) {
    // drawn by the core (1.13): everything so far blurred round the focus area, under what comes next
    lensHook({ blurOut: true, sigma: co.blur * W / 1920, alpha: a, pts: calloutPoly(co, W, H) });
  } else if (co.blur > 0 && copy) {
    ctx.save();
    ctx.globalAlpha = a;
    ctx.filter = `blur(${co.blur * W / 1920}px)`;
    ctx.drawImage(copy, 0, 0);
    ctx.restore();
    // put the focus area back sharp (and every other highlight's showing now)
    for (const f of [co, ...frameFocus.filter(f => f.id !== c.id).map(f => f.co)]) { ctx.save(); calloutPath(ctx, f, W, H); ctx.clip(); ctx.drawImage(copy, 0, 0); ctx.restore(); }
  }
  if (co.dim > 0 && lensHook?.dims) {
    // drawn by the core (1.21): a few numbers instead of a whole frame's picture of black
    lensHook({ dim: true, alpha: clamp(a * co.dim, 0, 1), pts: calloutPoly(co, W, H) });
  } else if (co.dim > 0) {
    const others = frameFocus.filter(f => f.id !== c.id);
    const first = frameFocus.find(f => f.dims);
    if (!others.length) {
      ctx.save();
      ctx.globalAlpha = a * co.dim;
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.rect(0, 0, W, H);
      calloutPathInto(ctx, co, W, H);
      ctx.fill('evenodd');
      ctx.restore();
    } else if (!first || first.id === c.id) {
      // several at once: one dim, with a hole for each (drawn once, by the first of them)
      const layer = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(W, H) : Object.assign(document.createElement('canvas'), { width: W, height: H });
      const lc = layer.getContext('2d');
      lc.fillStyle = '#000'; lc.fillRect(0, 0, W, H);
      lc.globalCompositeOperation = 'destination-out';
      for (const f of [co, ...others.map(o => o.co)]) { lc.beginPath(); calloutPathInto(lc, f, W, H); lc.fill(); }
      const dimMax = Math.max(co.dim, ...others.map(o => o.dim || 0));
      ctx.save(); ctx.globalAlpha = a * dimMax; ctx.drawImage(layer, 0, 0); ctx.restore();
    }
  }
  if (zoom > 1.001 && lensHook) {
    // drawn by the core, under what comes next (its outline, and what's over it)
    lensHook({ cx: co.x * W, cy: co.y * H, zoom, blur: 30 * W / 1920, alpha: a, pts: calloutPoly({ ...co, w: co.w * zoom, h: co.h * zoom, radius: (co.radius || 0) * zoom }, W, H) });
  } else if (zoom > 1.001 && copy) {
    const cx = co.x * W, cy = co.y * H, w = co.w * W, h = co.h * H;
    ctx.save();
    ctx.globalAlpha = a;
    const zw = w * zoom, zh = h * zoom;
    calloutPath(ctx, { ...co, w: co.w * zoom, h: co.h * zoom, radius: (co.radius || 0) * zoom }, W, H);
    ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 30 * W / 1920;
    ctx.fillStyle = '#000'; ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.clip();
    ctx.drawImage(copy, cx - w / 2, cy - h / 2, w, h, cx - zw / 2, cy - zh / 2, zw, zh);
    ctx.restore();
  }
  if (co.outline > 0) {
    ctx.save();
    ctx.globalAlpha = a * outlineA;
    ctx.lineWidth = co.outline * W / 1920; ctx.strokeStyle = co.outlineColor || '#ffb02a';
    if (zoom > 1.001) { const s = { ...co, w: co.w * zoom, h: co.h * zoom, radius: (co.radius || 0) * zoom }; calloutPath(ctx, s, W, H); }
    else calloutPath(ctx, co, W, H);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function calloutPathInto(ctx, co, W, H) {
  const x = (co.x - co.w / 2) * W, y = (co.y - co.h / 2) * H, w = co.w * W, h = co.h * H;
  if (co.shape === 'freehand') { freehandPath(ctx, co, W, H); return; }
  if (co.shape === 'ellipse') { ctx.moveTo(x + w, y + h / 2); ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); }
  else if (ctx.roundRect) ctx.roundRect(x, y, w, h, (co.radius || 0) * Math.min(W, H));
  else ctx.rect(x, y, w, h);
}

// ------------------------------------------------------------------ annotations (pen strokes)

/** Strokes reveal one after another over `drawOn` seconds, like they're being drawn. */
function drawAnnotation(ctx, c, p, local, W, H, sx) {
  const d = c.draw || {}, strokes = d.strokes || [];
  if (!strokes.length) return;
  const total = strokes.reduce((n, s) => n + s.pts.length, 0);
  const k = d.drawOn > 0 ? clamp(local / d.drawOn, 0, 1) : 1;
  let budget = Math.ceil(total * k);
  ctx.save();
  ctx.globalAlpha = clamp(p.opacity, 0, 1);
  // position / scale move the drawing around the canvas centre
  ctx.translate(p.x * W, p.y * H); ctx.scale(p.scale, p.scale); ctx.translate(-W / 2, -H / 2);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const s of strokes) {
    if (budget <= 1) break;
    const n = Math.min(s.pts.length, budget);
    budget -= s.pts.length;
    ctx.strokeStyle = s.color || d.color || '#ff3b30';
    ctx.lineWidth = (s.width || d.width || 8) * sx;
    if (d.glow > 0) { ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = d.glow * sx; } else { ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 3 * sx; ctx.shadowOffsetY = 1.5 * sx; }
    ctx.beginPath();
    ctx.moveTo(s.pts[0][0] * W, s.pts[0][1] * H);
    for (let i = 1; i < n - 1; i++) {
      const a = s.pts[i], b = s.pts[i + 1];
      ctx.quadraticCurveTo(a[0] * W, a[1] * H, (a[0] + b[0]) / 2 * W, (a[1] + b[1]) / 2 * H);
    }
    if (n > 1) ctx.lineTo(s.pts[n - 1][0] * W, s.pts[n - 1][1] * H);
    ctx.stroke();
  }
  ctx.restore();
}

// ------------------------------------------------------------------ shapes (arrows, boxes)

function drawShape(ctx, c, p, local, W, H, sx) {
  const s = c.shape;
  const ox = (p.x - 0.5) * W, oy = (p.y - 0.5) * H;
  let x1 = s.x1 * W + ox, y1 = s.y1 * H + oy, x2 = s.x2 * W + ox, y2 = s.y2 * H + oy;
  // arrows draw themselves in over the first 0.3 s
  const k = s.shape === 'arrow' || s.shape === 'line' ? clamp(local / 0.3, 0, 1) : 1;
  x2 = x1 + (x2 - x1) * k; y2 = y1 + (y2 - y1) * k;
  ctx.save();
  ctx.globalAlpha = clamp(p.opacity, 0, 1);
  const lw = (s.width || 10) * sx;
  ctx.strokeStyle = s.color; ctx.fillStyle = s.color;
  ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // dashes (Preview's line styles): long dashes, or round dots
  if (s.dash === 'dash') ctx.setLineDash([lw * 2.4, lw * 1.8]);
  else if (s.dash === 'dot') ctx.setLineDash([0.01, lw * 2]);
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 8 * sx; ctx.shadowOffsetY = 3 * sx;
  if ((s.shape === 'arrow' || s.shape === 'line') && s.bend) {
    // bent (the handle in its middle): a curve through the point the handle sits on, drawn in along the curve
    const X1 = s.x1 * W + ox, Y1 = s.y1 * H + oy, X2 = s.x2 * W + ox, Y2 = s.y2 * H + oy;
    const [cx0, cy0] = bendControl(X1, Y1, X2, Y2, s.bend);
    // the first k of the curve (de Casteljau): its own control and end
    const qx = X1 + (cx0 - X1) * k, qy = Y1 + (cy0 - Y1) * k, rx = cx0 + (X2 - cx0) * k, ry = cy0 + (Y2 - cy0) * k;
    const ex = qx + (rx - qx) * k, ey = qy + (ry - qy) * k;
    const ang = Math.atan2(ey - qy, ex - qx), head = Math.max(18, (s.width || 10) * 3) * sx;
    const len = Math.hypot(ex - X1, ey - Y1) + Math.hypot(qx - X1, qy - Y1);
    const short = s.shape === 'arrow' && len > head;
    ctx.beginPath(); ctx.moveTo(X1, Y1);
    ctx.quadraticCurveTo(qx, qy, short ? ex - Math.cos(ang) * head * 0.6 : ex, short ? ey - Math.sin(ang) * head * 0.6 : ey);
    ctx.stroke();
    if (s.shape === 'arrow' && len > 2) {
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex - Math.cos(ang - 0.45) * head, ey - Math.sin(ang - 0.45) * head);
      ctx.lineTo(ex - Math.cos(ang + 0.45) * head, ey - Math.sin(ang + 0.45) * head);
      ctx.closePath(); ctx.fill();
    }
  } else if (s.shape === 'arrow' || s.shape === 'line') {
    const ang = Math.atan2(y2 - y1, x2 - x1), head = Math.max(18, (s.width || 10) * 3) * sx;
    const len = Math.hypot(x2 - x1, y2 - y1);
    ctx.beginPath(); ctx.moveTo(x1, y1);
    ctx.lineTo(s.shape === 'arrow' && len > head ? x2 - Math.cos(ang) * head * 0.6 : x2, s.shape === 'arrow' && len > head ? y2 - Math.sin(ang) * head * 0.6 : y2);
    ctx.stroke();
    if (s.shape === 'arrow' && len > 2) {
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - Math.cos(ang - 0.45) * head, y2 - Math.sin(ang - 0.45) * head);
      ctx.lineTo(x2 - Math.cos(ang + 0.45) * head, y2 - Math.sin(ang + 0.45) * head);
      ctx.closePath(); ctx.fill();
    }
  } else {
    const x = Math.min(x1, x2), y = Math.min(y1, y2), w = Math.abs(x2 - x1), h = Math.abs(y2 - y1);
    ctx.beginPath();
    shapePath(ctx, s, x, y, w, h, sx);
    const fill = s.fillColor || (s.fill ? s.color : '');
    if (fill) {
      const fo = s.fillOpacity ?? (s.fillColor ? 1 : 0.35);
      ctx.save(); ctx.fillStyle = fill; ctx.globalAlpha *= fo; ctx.fill(); ctx.restore();
      ctx.shadowColor = 'transparent'; // one shadow, under the fill
    }
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * A bent arrow or line: bend is how far the middle of the curve sits off the straight line, as a share of its length
 * (to the left going from start to end; negative: to the right). The curve's control point, and where its middle is.
 */
export function bendControl(x1, y1, x2, y2, bend) {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, dx = x2 - x1, dy = y2 - y1;
  // the curve's middle is halfway between the line's middle and the control point
  return [mx + dy * bend * 2, my - dx * bend * 2];
}
export function bendMiddle(x1, y1, x2, y2, bend) {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, dx = x2 - x1, dy = y2 - y1;
  return [mx + dy * bend, my - dx * bend];
}

/** The outline of a box shape (rectangle, rounded, oval, star, polygon, speech or thought bubble) filling x, y, w, h. */
export function shapePath(ctx, s, x, y, w, h, sx = 1) {
  const kind = s.shape;
  if (kind === 'ellipse') { ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); return; }
  if (kind === 'star' || kind === 'polygon') {
    const pts = polyPoints(kind, kind === 'star' ? s.points || 5 : s.sides || 5);
    pts.forEach(([px, py], i) => (i ? ctx.lineTo(x + px * w, y + py * h) : ctx.moveTo(x + px * w, y + py * h)));
    ctx.closePath(); return;
  }
  if (kind === 'speech') {
    // a rounded box with a tail from its lower left
    const bh = h * 0.78, r = Math.min(w, bh) * 0.22;
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + bh - r); ctx.quadraticCurveTo(x + w, y + bh, x + w - r, y + bh);
    ctx.lineTo(x + w * 0.36, y + bh); ctx.lineTo(x + w * 0.16, y + h); ctx.lineTo(x + w * 0.22, y + bh);
    ctx.lineTo(x + r, y + bh); ctx.quadraticCurveTo(x, y + bh, x, y + bh - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath(); return;
  }
  if (kind === 'thought') {
    // a cloud of an oval, with two little bubbles trailing to the lower left
    const bh = h * 0.76;
    ctx.ellipse(x + w / 2, y + bh / 2, w / 2, bh / 2, 0, 0, Math.PI * 2);
    const r1 = Math.min(w, h) * 0.07, r2 = r1 * 0.55;
    ctx.moveTo(x + w * 0.24 + r1, y + bh + r1 * 1.1); ctx.arc(x + w * 0.24, y + bh + r1 * 1.1, r1, 0, Math.PI * 2);
    ctx.moveTo(x + w * 0.13 + r2, y + h - r2); ctx.arc(x + w * 0.13, y + h - r2, r2, 0, Math.PI * 2); return;
  }
  const rad = kind === 'roundrect' ? Math.min(w, h) * 0.18 : 12 * sx;
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, Math.min(rad, w / 2, h / 2)); else ctx.rect(x, y, w, h);
}
