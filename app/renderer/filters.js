// Inspector: the picture filter stack (colour, looks, LUTs, sharpen, blur, vignette, black & white,
// green screen) and background removal for a video or image clip.
import { el, toast, modal, slider } from './ui.js';
import { uid, mediaById, propsAt, animated, clamp } from './model.js';
import { mediaRect } from './compositor.js';
import { LOOKS } from './lib/glfx.js';
import { gate } from './capability.js';
import { openMatchColour, matchControls, colourWheel } from './colormatch.js';

const KINDS = [
  ['color', 'Colour'], ['grade', 'Colour wheels (lift · gamma · gain)'], ['match', 'Match colour to another clip…'], ['look', 'Look'], ['lut', 'LUT (.cube)…'], ['sharpen', 'Sharpen'], ['blur', 'Blur'],
  ['vignette', 'Vignette'], ['bw', 'Black & white'],
  ['grain', 'Film grain (cinematic)'], ['letterbox', 'Letterbox bars (cinematic)'], ['halation', 'Halation glow (cinematic)'], ['aberration', 'Chromatic aberration (cinematic)'],
];
const LOOK_NAMES = { warm: 'Warm', cool: 'Cool', tealOrange: 'Teal & orange', faded: 'Faded', punchy: 'Punchy', moody: 'Moody', vintage: 'Vintage', crisp: 'Crisp' };
const pct = v => Math.round(v * 100) + '%';
const signed = v => (v > 0 ? '+' : '') + Math.round(v * 100);

export function filtersSection(app, insp, c) {
  c.filters ||= [];
  const sec = el('div', { class: 'insp-section' }, el('span', { class: 'engr', text: 'Filters' }));
  const sl = (f, key, label, opts) => insp.sl(label, () => f[key] ?? opts.def ?? 0, v => { f[key] = v; }, opts);

  c.filters.forEach((f, i) => {
    if (f.type === 'chroma') return; // (1.19) shown in REMOVE BACKGROUND on the Video tab
    const name = f.type === 'match' ? 'Match colour' : f.type === 'look' ? `Look: ${LOOK_NAMES[f.look] || f.look}` : f.type === 'lut' ? `LUT: ${f.name || 'file'}` : (KINDS.find(k => k[0] === f.type) || [, f.type])[1];
    const box = el('div', { class: 'fx-item' + (f.off ? ' off' : '') });
    box.append(el('div', { class: 'row', style: { margin: 0 } },
      el('span', { class: 'fx-name', text: name }),
      el('button', { class: 'mini' + (f.off ? '' : ' on'), text: f.off ? 'OFF' : 'ON', title: 'Bypass', onclick: () => insp.edit(() => { f.off = !f.off; }) }),
      i > 0 ? el('button', { class: 'mini', text: '↑', title: 'Earlier in the stack', onclick: () => insp.edit(() => { c.filters.splice(i - 1, 0, c.filters.splice(i, 1)[0]); }) }) : null,
      el('button', { class: 'mini', text: '×', title: 'Remove', onclick: () => insp.edit(() => { c.filters.splice(i, 1); }) })));
    const body = el('div', { class: 'fx-voice' });
    switch (f.type) {
      case 'color':
        body.append(
          sl(f, 'exposure', 'Exposure', { min: -2, max: 2, step: 0.01, fmt: v => (v > 0 ? '+' : '') + v.toFixed(2) }),
          sl(f, 'contrast', 'Contrast', { min: -1, max: 1, step: 0.01, fmt: signed }),
          sl(f, 'highlights', 'Highlights', { min: -1, max: 1, step: 0.01, fmt: signed }),
          sl(f, 'shadows', 'Shadows', { min: -1, max: 1, step: 0.01, fmt: signed }),
          sl(f, 'saturation', 'Saturation', { min: -1, max: 1, step: 0.01, fmt: signed }),
          sl(f, 'vibrance', 'Vibrance', { min: -1, max: 1, step: 0.01, fmt: signed }),
          sl(f, 'temperature', 'Temperature', { min: -1, max: 1, step: 0.01, fmt: signed }),
          sl(f, 'tint', 'Tint', { min: -1, max: 1, step: 0.01, fmt: signed }));
        break;
      case 'grade': {
        // three wheels, like a colourist's panel: the dot pushes that range toward a colour, the slider below it darker or brighter
        const wheel = (key, title) => colourWheel(title, f[key], (v, done) => {
          if (!done) { if (!f._live) { f._live = true; app.beginChange(); } f[key] = v; app.changed({ light: true, keepInspector: true }); return; }
          f[key] = v; if (f._live) { delete f._live; app.endChange({ keepInspector: true }); } else insp.edit(() => {});
        });
        body.append(el('div', { class: 'cw-row' }, wheel('lift', 'Shadows'), wheel('gamma', 'Midtones'), wheel('gain', 'Highlights')),
          el('div', { class: 'btn-row' }, el('button', { class: 'mini', text: 'Reset wheels', onclick: () => insp.edit(() => { delete f.lift; delete f.gamma; delete f.gain; }) })),
          el('p', { class: 'note', text: 'Drag a dot toward a colour (warm shadows, cool highlights…); the slider under a wheel makes that range darker or brighter. Double-click a wheel to reset it.' }));
        break;
      }
      case 'match': body.append(...matchControls(app, insp, c, f, sl)); break;
      case 'look': {
        const s = el('select', {}, ...Object.entries(LOOK_NAMES).map(([k, t]) => el('option', { value: k, text: t, selected: f.look === k })));
        s.addEventListener('change', () => insp.edit(() => { f.look = s.value; }));
        body.append(el('div', { class: 'row' }, el('label', { text: 'Look' }), s), sl(f, 'amount', 'Amount', { def: 1, min: 0, max: 1.5, step: 0.01, fmt: pct }));
        break;
      }
      case 'lut': body.append(sl(f, 'amount', 'Amount', { def: 1, min: 0, max: 1, step: 0.01, fmt: pct })); break;
      case 'sharpen': body.append(sl(f, 'amount', 'Amount', { def: 0.5, min: 0, max: 2, step: 0.01, fmt: pct })); break;
      case 'blur': body.append(sl(f, 'amount', 'Radius', { def: 8, min: 0, max: 60, step: 0.5, fmt: v => v.toFixed(1) })); break;
      case 'vignette': body.append(sl(f, 'amount', 'Amount', { def: 0.4, min: 0, max: 1, step: 0.01, fmt: pct })); break;
      case 'bw': body.append(sl(f, 'amount', 'Amount', { def: 1, min: 0, max: 1, step: 0.01, fmt: pct })); break;
      case 'grain': body.append(sl(f, 'amount', 'Grain', { def: 0.35, min: 0, max: 1, step: 0.01, fmt: pct })); break;
      case 'halation': body.append(sl(f, 'amount', 'Glow', { def: 0.4, min: 0, max: 1, step: 0.01, fmt: pct })); break;
      case 'aberration': body.append(sl(f, 'amount', 'Fringing', { def: 0.35, min: 0, max: 1, step: 0.01, fmt: pct })); break;
      case 'letterbox': {
        const r = el('select', {}, ...[[2.39, '2.39 : 1 (scope)'], [2, '2 : 1'], [1.85, '1.85 : 1'], [2.76, '2.76 : 1 (ultra)']].map(([v, t]) => el('option', { value: v, text: t, selected: Math.abs((f.ratio || 2.39) - v) < 0.01 })));
        r.addEventListener('change', () => insp.edit(() => { f.ratio = Number(r.value); }));
        body.append(el('div', { class: 'row' }, el('label', { text: 'Shape' }), r));
        break;
      }
      case 'chroma': {
        const col = el('input', { type: 'color', value: f.color || '#00d000' });
        col.addEventListener('change', () => insp.edit(() => { f.color = col.value; }));
        const pick = typeof window.EyeDropper === 'function'
          ? el('button', { class: 'mini', text: 'Pick', title: 'Pick the background colour from the screen', onclick: async () => { try { const r = await new window.EyeDropper().open(); insp.edit(() => { f.color = r.sRGBHex; }); } catch { /* cancelled */ } } })
          : null;
        body.append(el('div', { class: 'row' }, el('label', { text: 'Key colour' }), col, pick),
          sl(f, 'tolerance', 'Tolerance', { def: 0.12, min: 0.01, max: 0.5, step: 0.005, fmt: v => v.toFixed(3) }),
          sl(f, 'softness', 'Edge softness', { def: 0.08, min: 0, max: 0.4, step: 0.005, fmt: v => v.toFixed(3) }),
          sl(f, 'spill', 'Spill removal', { def: 0.6, min: 0, max: 1, step: 0.01, fmt: pct }));
        break;
      }
      default: break;
    }
    box.append(body);
    sec.append(box);
  });

  const add = el('select', {}, el('option', { value: '', text: '+ Add a filter…' }), ...KINDS.map(([v, t]) => el('option', { value: v, text: t })));
  add.addEventListener('change', async () => {
    const type = add.value; add.value = '';
    if (!type) return;
    if (type === 'lut') {
      try {
        const r = await app.api.lutImport(app.token);
        if (!r) return;
        insp.edit(() => { c.filters.push({ id: uid('f'), type: 'lut', file: r.file, name: r.name, amount: 1 }); });
      } catch (e) { toast(e.message); }
      return;
    }
    if (type === 'match') { openMatchColour(app, c); return; }
    const base = { id: uid('f'), type };
    if (type === 'look') base.look = 'warm';
    if (type === 'chroma') Object.assign(base, { color: '#00d000', tolerance: 0.12, softness: 0.08, spill: 0.6 });
    if (type === 'grain') base.amount = 0.35;
    if (type === 'letterbox') base.ratio = 2.39;
    if (type === 'halation') base.amount = 0.4;
    if (type === 'aberration') base.amount = 0.35;
    insp.edit(() => { c.filters.push(base); });
  });
  sec.append(el('div', { class: 'row' }, el('label', { text: 'Add' }), add));
  if (!c.filters.length) sec.append(el('p', { class: 'note', text: 'Filters run on the graphics chip, in the preview and the export. Stack as many as you like; their order matters for LUTs.' }));
  return sec;
}

// ------------------------------------------------------------------ remove background (1.19)
// ScreenFlow's way: one switch on the Video tab of the clip, REMOVE BACKGROUND, and under it how (choosing one turns it on): Automatic (the
// picture's subject, or the person in a video, found on this Mac) or Colour (a green screen or any plain colour, with
// its colour, tolerance and softness right there). Off puts the background back; on again doesn't redo the work.
const busy = new Set();
const keyOf = c => (c.filters || []).find(f => f.type === 'chroma');
const methodOf = c => c.bgMethod || (keyOf(c) ? 'colour' : 'auto');
/** Whether the clip's background is removed now (either way). */
export function bgRemoved(c, m) {
  if (methodOf(c) === 'colour') { const k = keyOf(c); return !!(k && !k.off); }
  return m.kind === 'image' ? !!c.cutoutFrom : !!(c.matte && c.matte.file && !c.matte.off);
}
/** Turn it on or off, the chosen way (the other way is switched off). */
export async function setBgRemoved(app, c, m, on, method = methodOf(c)) {
  if (busy.has(c.id)) return;
  const colour = method === 'colour';
  app.commit(() => {
    c.bgMethod = method;
    // the other way off
    const k = keyOf(c);
    if (k && (!colour || !on)) k.off = true;
    if (colour || !on) {
      if (c.cutoutFrom) { c.cutoutAlt = c.media; c.media = c.cutoutFrom; delete c.cutoutFrom; }
      if (c.matte) c.matte.off = true;
    }
    if (!on) return;
    if (colour) {
      if (k) k.off = false;
      else { c.filters ||= []; c.filters.push({ id: uid('f'), type: 'chroma', color: '#00d000', tolerance: 0.12, softness: 0.08, spill: 0.6 }); }
    } else if (m.kind === 'image' && c.cutoutAlt && app.doc.media.some(x => x.id === c.cutoutAlt)) {
      c.cutoutFrom = c.media; c.media = c.cutoutAlt; delete c.cutoutAlt; // made before: back on at once
    } else if (m.kind === 'video' && c.matte && c.matte.file) c.matte.off = false;
  });
  if (!on || colour) {
    if (on) toast('Click PICK, then click the background in the preview. Raise Tolerance until it’s all gone.', 6000);
    return;
  }
  if (m.kind === 'image' && !c.cutoutFrom) await cutOutSubject(app, c, m);
  else if (m.kind === 'video' && !(c.matte && c.matte.file)) await runMatte(app, c, m, 'balanced');
}

/** A picture's subject cut out: a new see-through PNG beside the original, the clip switched to it. (1.20) `refine`:
 *  { box, grow, keep, remove } (an object boxed, the edge pinched or spread, lasso shapes), worked from the original
 *  again; the cut-out picture is replaced (⌘Z goes back to the last one). */
export async function cutOutSubject(app, c, m, refine) {
  if (busy.has(c.id)) return;
  const orig = (c.cutoutFrom && mediaById(app.doc, c.cutoutFrom)) || m;
  const opts = refine || c.cutout || {};
  busy.add(c.id); app.inspector?.render?.();
  try {
    const r = await app.api.cutoutMake(app.token, orig.file, opts);
    if (!r || !r.file || r.kind !== 'image') throw new Error('The cut-out didn’t come back as a picture.');
    const again = !!c.cutoutFrom;
    app.commit(doc => {
      const clip = doc.clips.find(x => x.id === c.id);
      if (!clip) return;
      const had = clip.cutoutFrom && doc.media.find(x => x.id === clip.media);
      if (had) Object.assign(had, { file: r.file, name: r.name, width: r.width, height: r.height });
      else {
        const cm = { id: uid('m'), ...r, role: 'cutout', cutoutOf: orig.id };
        doc.media.push(cm);
        clip.cutoutFrom = clip.media; clip.media = cm.id;
      }
      clip.bgMethod = 'auto';
      if (opts.box || opts.grow || opts.keep?.length || opts.remove?.length) clip.cutout = opts; else delete clip.cutout;
    });
    if (!again) toast('Background removed. Put a new background on the track below.', 5000);
  } catch (e) { toast(e.message, 8000); }
  finally { busy.delete(c.id); app.inspector?.render?.(); }
}

/** (1.20) A point on the preview (fractions of the canvas) → the same point on clip c's own picture (fractions from
 *  its top left), where the clip is now. */
function onPicture(app, c, m, fx, fy) {
  const doc = app.doc, W = doc.canvas.width, H = doc.canvas.height;
  const t = clamp((app.player?.time ?? c.start) - c.start, 0, c.duration);
  const p = propsAt({ ...animated(c, t), transIn: null, transOut: null }, t);
  const r = mediaRect(doc, m, p, W, H, m.width || 1920, m.height || 1080);
  let u = (fx * W - r.cx) / r.w + 0.5, v = (fy * H - r.cy) / r.h + 0.5;
  if (c.flipX) u = 1 - u;
  const cr = p.crop || [0, 0, 0, 0];
  return [cr[0] + u * (1 - cr[0] - cr[2]), cr[1] + v * (1 - cr[1] - cr[3])].map(x => Math.round(x * 10000) / 10000);
}

/** (1.20) Refining a picture's cut-out, Photoshop's way: an object boxed, lasso shapes kept or taken out. */
function refineTool(app, c, m, kind) {
  const base = c.cutout || {};
  const go = refine => cutOutSubject(app, c, m, { ...base, ...refine });
  const ov = app.overlay;
  if (!ov) return;
  if (kind === 'object') {
    ov.pickArea({ title: '▭ PICK THE OBJECT', hint: 'Drag a box round the object to keep', done: r => {
      const [u0, v0] = onPicture(app, c, m, r.cx - r.w / 2, r.cy - r.h / 2), [u1, v1] = onPicture(app, c, m, r.cx + r.w / 2, r.cy + r.h / 2);
      go({ box: [Math.min(u0, u1), Math.min(v0, v1), Math.max(u0, u1), Math.max(v0, v1)] });
    } });
  } else {
    const keep = kind === 'keep';
    ov.pickLasso({ title: keep ? '✎ LASSO: KEEP' : '✎ LASSO: TAKE OUT', hint: keep ? 'Draw round a part to keep' : 'Draw round a part to take out', done: pts => {
      const poly = pts.map(([x, y]) => onPicture(app, c, m, x, y));
      go(keep ? { keep: [...(base.keep || []), poly].slice(-32) } : { remove: [...(base.remove || []), poly].slice(-32) });
    } });
  }
}

/** The REMOVE BACKGROUND section: the switch, how, and the colour key's controls when that's the way. */
export function matteSection(app, insp, c, m) {
  // a cut-out clip shows the original's kind (a picture either way)
  const sec = el('div', { class: 'insp-section bg-remove' }, el('span', { class: 'engr', text: 'Remove background' }));
  const on = bgRemoved(c, m), method = methodOf(c), working = busy.has(c.id);
  const sw = el('button', { class: 'bg-switch' + (on ? ' on' : ''), type: 'button', role: 'switch', 'aria-checked': String(on), disabled: working,
    title: on ? 'Put the background back' : 'Make the background see-through', onclick: () => setBgRemoved(app, c, m, !on) },
    el('i'), el('span', { text: working ? 'WORKING…' : on ? 'ON' : 'OFF' }));
  sec.append(el('div', { class: 'row bg-row' }, el('label', { text: working ? 'Removing the background…' : on ? 'Background removed' : 'Background showing' }), sw));
  const choice = (val, title, text) => el('label', { class: 'bg-way' + (method === val ? ' lit' : '') },
    el('input', { type: 'radio', name: 'bg-way-' + c.id, checked: method === val, disabled: working, onchange: () => setBgRemoved(app, c, m, true, val) }),
    el('span', {}, el('b', { text: title }), el('small', { text })));
  sec.append(el('div', { class: 'bg-ways' },
    choice('auto', 'Automatic', m.kind === 'image' ? 'Finds the subject (a person, a product, a pet…) and removes the rest.' : 'Finds the person in every frame and removes the rest. No green screen needed.'),
    choice('colour', 'Colour key', 'For a green or blue screen, or a plain background: removes one colour.')));
  const k = keyOf(c);
  if (method === 'colour' && k && !k.off) {
    const sl = (key, label, opts) => insp.sl(label, () => k[key] ?? opts.def ?? 0, v => { k[key] = v; }, opts);
    const col = el('input', { type: 'color', value: k.color || '#00d000' });
    col.addEventListener('change', () => insp.edit(() => { k.color = col.value; }));
    const pick = typeof window.EyeDropper === 'function'
      ? el('button', { class: 'tool on-amber', text: '⌖ PICK', title: 'Then click the background in the preview', onclick: async () => { try { const r = await new window.EyeDropper().open(); insp.edit(() => { k.color = r.sRGBHex; }); } catch { /* cancelled */ } } })
      : null;
    // (1.20) like Photoshop's Color Range: + more colours to take out, − colours to keep; each one × to drop
    const dropper = async () => { try { return (await new window.EyeDropper().open()).sRGBHex; } catch { return null; } };
    const add = (list, label, tip) => (typeof window.EyeDropper === 'function'
      ? el('button', { class: 'tool key-pm', text: label, title: tip, onclick: async () => { const h = await dropper(); if (h) insp.edit(() => { k[list] = [...(k[list] || []), h].slice(0, 16); }); } })
      : null);
    const chips = (list, cls) => (k[list] || []).map((h, i) => el('button', { class: 'key-chip ' + cls, style: `--chip:${h}`, title: `${h}: click to drop it`,
      onclick: () => insp.edit(() => { k[list] = k[list].filter((_, j) => j !== i); }) }));
    sec.append(el('div', { class: 'row' }, el('label', { text: 'Colour' }), col, pick),
      el('div', { class: 'row key-row' }, el('label', { text: 'Take out' }), el('span', { class: 'key-chips' }, el('i', { class: 'key-chip main', style: `--chip:${k.color || '#00d000'}`, title: 'The first colour (PICK above)' }), ...chips('more', 'out')),
        add('more', '⌖+', 'Add a colour to take out: then click it in the preview (like Photoshop’s Add to Sample)')),
      el('div', { class: 'row key-row' }, el('label', { text: 'Keep' }), el('span', { class: 'key-chips' }, ...chips('keep', 'in')),
        add('keep', '⌖−', 'Pick a colour that must stay (a part of the subject that was going): then click it in the preview (like Subtract from Sample)')),
      insp.sl('Match brightness', () => k.luma ?? 0, v => { k.luma = v; }, { def: 0, min: 0, max: 1, step: 0.01, fmt: pct }),
      sl('tolerance', 'Tolerance', { def: 0.12, min: 0.01, max: 0.5, step: 0.005, fmt: v => v.toFixed(3) }),
      sl('softness', 'Edge softness', { def: 0.08, min: 0, max: 0.4, step: 0.005, fmt: v => v.toFixed(3) }),
      sl('spill', 'Spill removal', { def: 0.6, min: 0, max: 1, step: 0.01, fmt: pct }));
  } else if (method === 'auto' && on && m.kind === 'image' && c.cutoutFrom) {
    // (1.20) refining the cut-out: the edge pinched in or spread out, an object boxed, lasso shapes kept or taken out
    const o = c.cutout || {};
    const grow = el('input', { type: 'range', min: -30, max: 30, step: 1, value: o.grow || 0, disabled: working, class: 'grow-range', 'data-def': 0, title: 'Drag left to pull the edge in, right to push it out. Double-click: back to 0' });
    const gv = el('span', { class: 'val', text: fmtGrow(o.grow || 0) });
    grow.addEventListener('input', () => { gv.textContent = fmtGrow(Number(grow.value)); });
    grow.addEventListener('change', () => cutOutSubject(app, c, m, { ...o, grow: Number(grow.value) || 0 }));
    const n = (o.keep?.length || 0) + (o.remove?.length || 0) + (o.box ? 1 : 0);
    sec.append(el('div', { class: 'slider grow-row' }, el('div', { class: 'row' }, el('label', { text: 'Pinch ◂ Edge ▸ Expand' }), gv), grow),
      el('div', { class: 'btn-row refine-row' },
        el('button', { class: 'tool', text: '▭ Pick the object', disabled: working, title: 'Drag a box round the one object to keep (the rest goes)', onclick: () => refineTool(app, c, m, 'object') }),
        el('button', { class: 'tool', text: '✎ Lasso: keep', disabled: working, title: 'Draw round a part that should stay', onclick: () => refineTool(app, c, m, 'keep') }),
        el('button', { class: 'tool', text: '✎ Lasso: take out', disabled: working, title: 'Draw round a part that should go', onclick: () => refineTool(app, c, m, 'remove') })),
      n || o.grow ? el('div', { class: 'btn-row' }, el('button', { class: 'tool', text: `↺ Start over${n ? ` (${n} change${n === 1 ? '' : 's'})` : ''}`, disabled: working, onclick: () => cutOutSubject(app, c, m, {}) })) : null);
    if (working) sec.append(el('p', { class: 'note', text: 'Working on the cut-out…' }));
  } else if (method === 'auto' && on && m.kind === 'video' && c.matte) {
    sec.append(insp.sl('Edge', () => c.matte.feather ?? 0.08, v => { c.matte.feather = v; }, { def: 0.08, min: 0.01, max: 0.4, step: 0.005, fmt: v => v.toFixed(3) }),
      el('div', { class: 'btn-row' }, gate(el('button', { class: 'tool', text: 'Redo (more accurate, slower)', onclick: () => runMatte(app, c, m, 'accurate') }), 'matteAccurate')));
  } else if (working) {
    sec.append(el('p', { class: 'note', text: 'Finding the subject… done on this Mac, nothing is uploaded.' }));
  }
  if (on) sec.append(el('p', { class: 'note', text: 'Put the new background on the track below this clip.' }));
  return sec;
}

const fmtGrow = v => (v === 0 ? '0' : v > 0 ? `+${v} px` : `${v} px`);

async function runMatte(app, c, m, quality) {
  const bar = el('div', { class: 'progress' }, el('i'));
  const note = el('p', { class: 'note', text: `Finding the person in every frame of “${m.name}”… This runs on the Neural Engine and can take a while for long clips.` });
  const dlg = modal('Remove background', el('div', {}, note, bar), [{ label: 'Hide', onClick: x => x() }]);
  const off = app.api.onMatteProgress ? (app._matteListener ||= (app.api.onMatteProgress(v => { const b = document.querySelector('#modal-root .progress i'); if (b) b.style.width = Math.round(v * 100) + '%'; }), true)) : null;
  void off;
  try {
    const r = await app.api.matteMake(app.token, m.file, quality);
    app.commit(() => { c.matte = { file: r.file, feather: 0.08 }; c.bgMethod = 'auto'; });
    dlg.close();
    toast('Background removed. Put a screen recording or a picture on the track below.');
  } catch (e) { dlg.close(); toast(e.message, 7000); }
  void slider;
}

// ------------------------------------------------------------------ stabilize
/** Stabilize: measure the camera shake once (on small frames, on this Mac), then smooth it out as it plays. */
export function stabilizeSection(app, insp, c, m) {
  const sec = el('div', { class: 'insp-section' }, el('span', { class: 'engr', text: 'Stabilize' }));
  if (!c.stab) {
    sec.append(el('p', { class: 'note', text: 'Smooths out a shaky camera: Reel follows the shake, keeps slow intended moves, and zooms in a little so the edges stay hidden. Measured once on this Mac; the original isn’t changed.' }),
      el('div', { class: 'btn-row' }, el('button', { class: 'tool on-amber', text: '🎥 Stabilize', onclick: () => runStabilize(app, c, m) })));
    return sec;
  }
  const st = c.stab;
  const on = el('input', { type: 'checkbox', checked: !st.off });
  on.addEventListener('change', () => insp.edit(() => { st.off = !on.checked; }));
  sec.append(el('div', { class: 'row' }, el('label', { text: 'Stabilized' }), on),
    insp.sl('Smoothness', () => st.smooth ?? 1.5, v => { st.smooth = v; }, { min: 0.3, max: 5, step: 0.1, fmt: v => v.toFixed(1) + ' s' }),
    insp.sl('Strength', () => st.strength ?? 1, v => { st.strength = v; }, { min: 0, max: 1, step: 0.01, fmt: v => Math.round(v * 100) + '%' }),
    insp.sl('Zoom', () => st.zoom || 0, v => { st.zoom = v < 1.005 ? 0 : v; }, { min: 1, max: 1.4, step: 0.005, fmt: v => (v < 1.005 ? 'Automatic' : Math.round(v * 100) + '%') }),
    el('p', { class: 'note', text: 'Smoothness: how long a move must last to be kept (higher is steadier, like a tripod). Zoom hides the moving edges; set it by hand if you’d rather crop less and allow a little edge.' }),
    el('div', { class: 'btn-row' },
      el('button', { class: 'tool', text: 'Measure again', onclick: () => runStabilize(app, c, m) }),
      el('button', { class: 'tool', text: 'Remove', onclick: () => insp.edit(() => { delete c.stab; }) })));
  return sec;
}

export async function runStabilize(app, c, m) {
  const t0 = Math.max(0, c.in || 0), t1 = t0 + c.duration * (c.speed || 1);
  const rate = t1 - t0 > 180 ? 10 : 15; // a long clip is measured a little more sparsely
  const file = m.proxy?.file || m.file; // the proxy is smaller to decode; the motion is the same
  const bar = el('div', { class: 'progress' }, el('i'));
  const w = new Worker('stab-worker.js', { type: 'module' });
  let stopped = false;
  const dlg = modal('Stabilize', el('div', {}, el('p', { class: 'note', text: `Following the camera through “${m.name || 'the clip'}” (${Math.round(t1 - t0)} s)…` }), bar),
    [{ label: 'Stop', onClick: x => { stopped = true; w.postMessage({ type: 'cancel' }); setTimeout(() => w.terminate(), 500); x(); } }]);
  try {
    const moves = await new Promise((resolve, reject) => {
      w.onmessage = e => {
        const msg = e.data;
        if (msg.type === 'progress') bar.firstChild.style.width = Math.round(msg.f * 100) + '%';
        else if (msg.type === 'done') resolve(msg.moves);
        else if (msg.type === 'error') reject(new Error(msg.message));
      };
      w.postMessage({ type: 'start', url: `app://reel/m/${app.token}/${encodeURIComponent(file)}`, t0, t1, rate });
    });
    w.terminate();
    if (stopped) return;
    const { cumulative } = await import('./lib/stabilize.js');
    const p = cumulative(moves);
    const r5 = a => a.map(v => Math.round(v * 1e5) / 1e5);
    app.commit(() => { c.stab = { rate, t0, x: r5(p.x), y: r5(p.y), r: r5(p.r), smooth: c.stab?.smooth ?? 1.5, strength: c.stab?.strength ?? 1, zoom: c.stab?.zoom || 0 }; });
    dlg.close();
    toast('Stabilized. Adjust Smoothness and Zoom on the right; play it to see.', 5000);
  } catch (e) {
    w.terminate(); dlg.close();
    if (!stopped) toast(`Couldn’t stabilize: ${e.message}`, 6000);
  }
}
