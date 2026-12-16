// Direct manipulation in the preview: drag the selected clip to move it, drag its corner to
// scale it; callout boxes and arrow end points can be dragged too.
import { elementBox } from './lib/elements.js';
import { el, popMenu, dragBy, toast } from './ui.js';
import { addPush, pushPrefs } from './lib/push.js';
import { propsAt, mediaById, ANIMATABLE, clipEnd, TEXT_DEFAULTS, animated, paramAt, setParam, clamp, uid, fmtTime } from './model.js';
import { mediaRect, textFont, bendMiddle } from './compositor.js';
import { getDynZoom, setDynZoomFrame, swapDynZoom, setDynZoomEase, DZ_EASES, MIN_S, MAX_S, zoomMoves, shotOf, propsOfShot } from './lib/dynzoom.js';

export class Overlay {
  constructor(app) {
    this.app = app;
    this.root = document.getElementById('overlay');
    this.canvas = document.getElementById('preview');
    this.measure = document.createElement('canvas').getContext('2d');
    this.watchCropKey();
  }
  get doc() { return this.app.doc; }

  /** Clip-local props that edits should change: the selected action's target, or the base props. */
  target(c) {
    const a = this.app.selection.action ? (c.actions || []).find(x => x.id === this.app.selection.action) : null;
    const local = () => clamp(this.app.player.time - c.start, 0, c.duration), tol = 0.5 / (this.doc.canvas.fps || 30);
    return {
      get: k => (a ? (a.props && k in a.props ? a.props[k] : propsAt({ ...c, transIn: null, transOut: null, actions: c.actions.filter(x => x.t <= a.t) }, a.t + a.dur)[k]) : paramAt(c, 'props.' + k, local())),
      // keyframed parameters get a keyframe at the playhead; others change the clip itself
      set: (k, v) => { if (a && ANIMATABLE.includes(k)) a.props = { ...a.props, [k]: v }; else setParam(c, 'props.' + k, local(), v, tol); },
      action: a,
      media: c.type === 'media' ? mediaById(this.doc, c.media) : null,
    };
  }

  update() {
    this.app.markup?.draw(); // the markup bar shows the selected shape's line and colours
    this.app.updateTape?.(); // the cassette lights when there's a remixed song to try again
    if (this.dragging) return; // the box being dragged follows the pointer itself
    const app = this.app, doc = this.doc;
    this.root.replaceChildren();
    // framing a dynamic zoom ends when its clip is no longer selected
    if (app.dzEdit && (!doc || !app.selection.clips.includes(app.dzEdit))) { app.dzEdit = null; app.player.queueDraw(); app.inspector?.render?.(); }
    if (app.zmEdit && (!doc || !app.selection.clips.includes(app.zmEdit))) { app.zmEdit = null; app.player.queueDraw(); app.inspector?.render?.(); }
    if (!doc || !app.selection.clips.length || app.player.playing) return;
    // one picture in the selection gets the handles: a clip selected with its own sound (a recording's screen and
    // microphone, a PIP and its audio) still shows them, so it can be moved and scaled straight away
    const t = app.player.time;
    const sel = app.selection.clips.map(id => doc.clips.find(x => x.id === id)).filter(Boolean);
    const seen = sel.filter(x => !(x.type === 'media' && (x.audioOnly || mediaById(doc, x.media)?.kind === 'audio')));
    const onNow = seen.filter(x => t >= x.start && t < clipEnd(x));
    if (seen.length !== 1 && onNow.length !== 1) return;
    const c = onNow.length === 1 ? onNow[0] : seen[0];
    if (!c) return;
    if (t < c.start || t >= clipEnd(c)) return;
    const cr = this.canvas.getBoundingClientRect(), sr = this.root.parentElement.getBoundingClientRect();
    Object.assign(this.root.style, { left: cr.left - sr.left + 'px', top: cr.top - sr.top + 'px', width: cr.width + 'px', height: cr.height + 'px' });
    const W = cr.width, H = cr.height;
    const ca = animated(c, t - c.start);
    const p = propsAt({ ...ca, transIn: null, transOut: null }, t - c.start);
    if (app.dzEdit === c.id) { this.dzBoxes(c, W, H); return; }
    if (app.zmEdit === c.id) { this.zmBoxes(c, W, H); return; }
    if (c.type === 'media') {
      const m = mediaById(doc, c.media);
      if (!m || m.kind === 'audio') return;
      const r = mediaRect(doc, m, p, W, H, m.width || 1920, m.height || 1080);
      this.box(c, { x: r.cx - r.w / 2, y: r.cy - r.h / 2, w: r.w, h: r.h }, W, H, 'media');
      // the clip's zoom moves (Auto Edit's push-ins), one click away
      const n = zoomMoves(c).length;
      if (n && !app.dzEdit) {
        const pill = el('button', { class: 'zm-pill', type: 'button', text: `🎯 ${n} ZOOM MOVE${n === 1 ? '' : 'S'} · EDIT`, title: 'See where each zoom goes, on the whole picture, and move or resize it' });
        pill.addEventListener('pointerdown', e => e.stopPropagation());
        pill.addEventListener('click', e => { e.stopPropagation(); app.cmd('zoom-moves'); });
        this.root.append(pill);
      }
    } else if (c.type === 'text') {
      const tx = { ...TEXT_DEFAULTS, ...ca.text };
      const sx = W / doc.canvas.width;
      this.measure.font = textFont(tx, sx);
      const lines = String(tx.content).split('\n');
      const w = Math.min(tx.width * W, Math.max(...lines.map(l => this.measure.measureText(l).width), 20)) * p.scale;
      const h = (tx.size * sx * tx.lineHeight * Math.max(1, lines.length)) * p.scale;
      this.box(c, { x: p.x * W - w / 2, y: p.y * H - h / 2, w, h }, W, H, 'text');
    } else if (c.type === 'callout') {
      const co = ca.callout;
      const x = (co.x + p.x - 0.5) * W, y = (co.y + p.y - 0.5) * H, w = co.w * p.scale * W, h = co.h * p.scale * H;
      // a rectangle or ellipse: just its box, a handle on every corner and side to size it. Only a freehand shape
      // shows its points to move one by one
      this.box(c, { x: x - w / 2, y: y - h / 2, w, h }, W, H, co.shape === 'freehand' ? 'callout-free' : 'callout');
      if (co.shape === 'freehand') this.calloutPoints(c, co, p, W, H);
    } else if (c.type === 'element') {
      const b = elementBox(ca.element, p, W, H);
      this.box(c, { x: p.x * W - b.w / 2, y: p.y * H - b.h / 2, w: b.w, h: b.h }, W, H, 'text');
    } else if (c.type === 'shape') {
      this.shapeHandles(c, p, W, H);
    }
  }

  /**
   * Dynamic zoom, the way Resolve shows it: the whole picture, a green START frame (what fills the screen when the
   * clip begins) and a red END frame (what fills it at the end), with an arrow for the move between them. One frame
   * is active at a time (pick it in the bar, or click its label or edge), so they never get in each other's way.
   * Drag inside the active frame to move it, a corner to resize it from the opposite corner (⇧ from the centre). A
   * frame can go past the edges and grow bigger than the picture to zoom out.
   */
  dzBoxes(c, W, H) {
    const app = this.app;
    const active = this.dzWhich === 'end' ? 'end' : 'start';
    const rectOf = f => ({ x: (f.fx - f.s / 2) * W, y: (f.fy - f.s / 2) * H, w: f.s * W, h: f.s * H });
    const pct = f => Math.round(100 / f.s) + '%';
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'dz-path'); svg.setAttribute('width', W); svg.setAttribute('height', H);
    svg.innerHTML = '<defs><marker id="dz-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="#fff"/></marker></defs>';
    const line = document.createElementNS(NS, 'line');
    line.setAttribute('marker-end', 'url(#dz-arrow)');
    svg.append(line);
    this.root.append(svg);
    const tags = {}, boxes = {};
    const sync = () => {
      const a = getDynZoom(c);
      line.setAttribute('x1', a.start.fx * W); line.setAttribute('y1', a.start.fy * H); line.setAttribute('x2', a.end.fx * W); line.setAttribute('y2', a.end.fy * H);
      for (const w of ['start', 'end']) {
        const r = rectOf(a[w]);
        Object.assign(boxes[w].style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
        tags[w].textContent = `${w === 'start' ? 'START' : 'END'} · ${pct(a[w])}`;
      }
    };
    const pick = w => { this.dzWhich = w; this.update(); };
    for (const which of ['start', 'end']) {
      const on = which === active;
      tags[which] = el('span', { class: 'dz-tag', title: on ? '' : `Click to adjust the ${which === 'start' ? 'START' : 'END'} frame` });
      const b = el('div', { class: `dz-box ${which}${on ? ' active' : ''}`,
        title: on ? `${which === 'start' ? 'START' : 'END'} frame: what fills the screen at the ${which} of the zoom. Drag inside to move it · drag a corner to resize (⇧ from the centre)` : '' },
        tags[which], ...(on ? [el('i', { class: 'dz-centre' }), ...['tl', 'tr', 'bl', 'br'].map(h => el('div', { class: 'h ' + h, 'data-h': h }))] : ['t', 'r', 'b', 'l'].map(side => el('i', { class: 'dz-edge ' + side, title: `Click to adjust the ${which === 'start' ? 'START' : 'END'} frame` }))));
      boxes[which] = b;
      // the other frame: only its label and edge answer, to switch to it
      if (!on) { b.addEventListener('pointerdown', e => { if (e.button === 0) { e.preventDefault(); e.stopPropagation(); pick(which); } }); }
      this.root.append(b);
      if (!on) continue;
      b.addEventListener('pointerdown', e => {
        if (e.button !== 0) return;
        e.preventDefault(); e.stopPropagation();
        const h = e.target.dataset?.h || null, f0 = getDynZoom(c)[which];
        const x0 = e.clientX, y0 = e.clientY;
        let moved = false;
        b.setPointerCapture(e.pointerId);
        const move = ev => {
          const dx = (ev.clientX - x0) / W, dy = (ev.clientY - y0) / H;
          if (!moved && Math.abs(ev.clientX - x0) + Math.abs(ev.clientY - y0) < 3) return;
          if (!moved) { moved = true; this.dragging = true; app.beginChange(); }
          let f;
          if (!h) f = { ...f0, fx: f0.fx + dx, fy: f0.fy + dy };
          else {
            const sx = h.includes('l') ? -1 : 1, sy = h.includes('t') ? -1 : 1;
            // width and height are both fractions s of the picture: a corner moved by dx, dy grows it by their
            // average (twice that from the centre, where both sides move)
            const s = clamp(f0.s + (sx * dx + sy * dy) / 2 * (ev.shiftKey ? 2 : 1), MIN_S, MAX_S);
            f = ev.shiftKey ? { ...f0, s } : { s, fx: f0.fx - sx * f0.s / 2 + sx * s / 2, fy: f0.fy - sy * f0.s / 2 + sy * s / 2 }; // the opposite corner stays put
          }
          setDynZoomFrame(c, which, f);
          sync();
          app.changed({ light: true, keepInspector: true });
        };
        const up = () => {
          b.removeEventListener('pointermove', move); b.removeEventListener('pointerup', up);
          this.dragging = false;
          if (moved) app.endChange({ keepInspector: true }); else this.update();
        };
        b.addEventListener('pointermove', move); b.addEventListener('pointerup', up);
      });
      b.addEventListener('contextmenu', e => {
        e.preventDefault();
        popMenu(e.clientX, e.clientY, [
          ['Whole picture', () => app.commit(() => setDynZoomFrame(c, which, { fx: 0.5, fy: 0.5, s: 1 }))],
          ['Centre it', () => app.commit(() => setDynZoomFrame(c, which, { ...getDynZoom(c)[which], fx: 0.5, fy: 0.5 }))],
          ['Swap START and END', () => app.commit(() => swapDynZoom(c))],
          null,
          ['Done', () => app.cmd('dynamic-zoom-done')],
        ]);
      });
    }
    // the frame being adjusted on top
    this.root.append(boxes[active]);
    sync();
    // the bar: which frame you're adjusting, what it means, the ease, swap, done
    const seg = w => el('button', { class: `dz-seg ${w}${w === active ? ' on' : ''}`, text: w === 'start' ? '● START' : '● END', title: w === 'start' ? 'Adjust the START frame: what fills the screen when the clip begins' : 'Adjust the END frame: what fills the screen when the clip ends', onclick: () => pick(w) });
    const ease = el('select', { title: 'How it moves from START to END' }, ...DZ_EASES.map(([v, t]) => el('option', { value: v, text: t, selected: getDynZoom(c).ease === v })));
    ease.addEventListener('change', () => app.commit(() => setDynZoomEase(c, ease.value)));
    const bar = el('div', { class: 'dz-bar' },
      el('b', { class: 'dz-title', text: '🔍 DYNAMIC ZOOM', title: 'Drag to move this bar' }), seg('start'), seg('end'),
      el('span', { class: 'dz-hint', text: active === 'start' ? 'the beginning' : 'the end', title: `${active === 'start' ? 'START' : 'END'}: what fills the screen at ${active === 'start' ? 'the beginning' : 'the end'} of the clip. Drag inside the frame to move it, a corner to resize it (⇧ from the centre). Click the other frame’s label or edge to adjust it.` }),
      ease,
      el('button', { class: 'dz-mini', text: '⇄', title: 'Swap START and END (zoom out instead of in)', onclick: () => app.commit(() => swapDynZoom(c)) }),
      el('button', { class: 'dz-done', text: 'DONE', title: 'Finish (Esc)', onclick: () => app.cmd('dynamic-zoom-done') }));
    for (const ev of ['pointerdown', 'click']) bar.addEventListener(ev, e => e.stopPropagation());
    this.root.append(bar);
    // the bar moves out of the way by its title, and stays where you put it
    if (this.dzBarAt) bar.style.translate = this.dzBarAt;
    dragBy(bar, bar.querySelector('.dz-title'));
    bar.querySelector('.dz-title').addEventListener('pointerup', () => { this.dzBarAt = bar.style.translate; });
  }

  /**
   * 🎯 Zoom moves: the whole picture, and each zoom move (Auto Edit's push-ins, or ones added by hand) as a numbered
   * frame, what fills the screen when that move is done, with arrows from one to the next so the direction shows.
   * One move is worked on at a time: drag inside its frame to move where it goes, a corner to make it closer or
   * wider. The bar steps through them, adds and removes, and sets how long and how smoothly each one moves.
   */
  zmBoxes(c, W, H) {
    const app = this.app, doc = this.doc, m = mediaById(doc, c.media);
    if (!m) return;
    const moves = zoomMoves(c);
    const r0 = mediaRect(doc, m, { x: 0.5, y: 0.5, scale: 1, crop: c.props?.crop || [0, 0, 0, 0] }, W, H, m.width || 1920, m.height || 1080);
    const fw = r0.w / W, fh = r0.h / H, left = r0.cx - r0.w / 2, top = r0.cy - r0.h / 2;
    const center = p => { const f = shotOf(p, fw, fh); return { x: left + f.fx * r0.w, y: top + f.fy * r0.h, w: f.s * W, h: f.s * H, f }; };
    // which move: the one picked, else the last one started at the playhead
    const local = app.player.time - c.start;
    if (!(this.zmIndex >= 0 && this.zmIndex < moves.length && this.zmClip === c.id)) {
      let i = 0; moves.forEach((mv, k) => { if (mv.a.t <= local + 1e-6) i = k; }); this.zmIndex = i; this.zmClip = c.id;
    }
    const act = moves.length ? this.zmIndex : -1;
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'zm-path'); svg.setAttribute('width', W); svg.setAttribute('height', H);
    svg.innerHTML = '<defs><marker id="zm-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="#ffd27a"/></marker></defs>';
    this.root.append(svg);
    const pct = p => `${Math.round((p.scale ?? 1) * 100)}%`;
    const isOut = p => Math.abs((p.scale ?? 1) - 1) < 0.02 && Math.abs((p.x ?? 0.5) - 0.5) < 0.01 && Math.abs((p.y ?? 0.5) - 0.5) < 0.01;
    const boxes = [];
    const draw = () => {
      svg.querySelectorAll('line, circle').forEach(n => n.remove());
      zoomMoves(c).forEach((mv, i) => {
        const a = center(mv.from), b = center(mv.to);
        if (Math.hypot(b.x - a.x, b.y - a.y) > 4) {
          const ln = document.createElementNS(NS, 'line');
          ln.setAttribute('x1', a.x); ln.setAttribute('y1', a.y); ln.setAttribute('x2', b.x); ln.setAttribute('y2', b.y);
          ln.setAttribute('marker-end', 'url(#zm-arrow)'); ln.setAttribute('class', i === act ? 'on' : '');
          svg.append(ln);
        }
        const dot = document.createElementNS(NS, 'circle'); dot.setAttribute('cx', b.x); dot.setAttribute('cy', b.y); dot.setAttribute('r', i === act ? 5 : 3.5); dot.setAttribute('class', i === act ? 'on' : '');
        svg.append(dot);
        const bx = boxes[i];
        if (bx) { Object.assign(bx.el.style, { left: b.x - b.w / 2 + 'px', top: b.y - b.h / 2 + 'px', width: b.w + 'px', height: b.h + 'px' }); bx.tag.textContent = `${i + 1} · ${isOut(mv.to) ? 'BACK OUT' : 'ZOOM ' + pct(mv.to)} · ${fmtTime(c.start + mv.a.t).replace(/(\.\d)\d*$/, '$1')}`; }
      });
    };
    const pick = i => { this.zmIndex = i; const mv = zoomMoves(c)[i]; if (mv) app.seek(c.start + Math.min(c.duration - 0.01, mv.a.t + mv.a.dur)); this.update(); };
    moves.forEach((mv, i) => {
      const on = i === act;
      const tag = el('span', { class: 'zm-tag' });
      const b = el('div', { class: 'zm-box' + (on ? ' active' : '') + (isOut(mv.to) ? ' out' : ''), title: on ? 'This zoom move: what fills the screen when it’s done. Drag inside to move where it goes · drag a corner to come closer or go wider (⇧ from the centre)' : 'Click to work on this move' },
        tag, ...(on ? [el('i', { class: 'dz-centre' }), ...['tl', 'tr', 'bl', 'br'].map(h => el('div', { class: 'h ' + h, 'data-h': h }))] : []));
      boxes[i] = { el: b, tag };
      if (!on) { tag.addEventListener('pointerdown', e => { if (e.button === 0) { e.preventDefault(); e.stopPropagation(); pick(i); } }); this.root.append(b); return; }
      b.addEventListener('pointerdown', e => {
        if (e.button !== 0) return;
        e.preventDefault(); e.stopPropagation();
        const h = e.target.dataset?.h || null, f0 = shotOf(zoomMoves(c)[i].to, fw, fh);
        const x0 = e.clientX, y0 = e.clientY;
        let moved = false;
        b.setPointerCapture(e.pointerId);
        const move = ev => {
          if (!moved && Math.abs(ev.clientX - x0) + Math.abs(ev.clientY - y0) < 3) return;
          if (!moved) { moved = true; this.dragging = true; app.beginChange(); }
          const dx = (ev.clientX - x0) / r0.w, dy = (ev.clientY - y0) / r0.h; // in the picture's own fractions
          let f;
          if (!h) f = { ...f0, fx: f0.fx + dx, fy: f0.fy + dy };
          else {
            const sx = h.includes('l') ? -1 : 1, sy = h.includes('t') ? -1 : 1;
            // the frame keeps the screen's shape: a corner moved grows it by the average of how far it went
            const ds = ((sx * (ev.clientX - x0)) / W + (sy * (ev.clientY - y0)) / H) / 2 * (ev.shiftKey ? 2 : 1);
            const s = clamp(f0.s + ds, MIN_S, MAX_S);
            f = ev.shiftKey ? { ...f0, s } : { s, fx: f0.fx + sx * ((s - f0.s) * W / 2) / r0.w, fy: f0.fy + sy * ((s - f0.s) * H / 2) / r0.h }; // the opposite corner stays put
          }
          const live = (doc.clips.find(x => x.id === c.id) || c).actions.find(x => x.id === mv.a.id) || mv.a;
          const p = propsOfShot(f, fw, fh);
          live.props = { ...live.props, x: p.x, y: p.y, scale: p.scale };
          draw();
          app.changed({ light: true, keepInspector: true });
        };
        const up = () => { b.removeEventListener('pointermove', move); b.removeEventListener('pointerup', up); this.dragging = false; if (moved) app.endChange({ keepInspector: true }); else this.update(); };
        b.addEventListener('pointermove', move); b.addEventListener('pointerup', up);
      });
      b.addEventListener('contextmenu', e => {
        e.preventDefault();
        popMenu(e.clientX, e.clientY, [
          ['Back out to the whole picture', () => app.commit(() => { mv.a.props = { ...mv.a.props, x: 0.5, y: 0.5, scale: 1 }; })],
          ['Centre it', () => app.commit(() => { const f = shotOf(mv.to, fw, fh), p = propsOfShot({ ...f, fx: 0.5, fy: 0.5 }, fw, fh); mv.a.props = { ...mv.a.props, ...p }; })],
          ['Remove this move', () => { app.commit(() => { c.actions = c.actions.filter(x => x !== mv.a); }); this.zmIndex = Math.max(0, i - 1); }],
          null, ['Done', () => app.cmd('zoom-moves-done')],
        ]);
      });
      this.root.append(b);
    });
    // the one being worked on on top
    if (act >= 0) this.root.append(boxes[act].el);
    draw();
    // the bar
    const mv = moves[act];
    const ease = el('select', { title: 'How it moves: smooth, steady, or easing in or out' }, ...DZ_EASES.map(([v, t]) => el('option', { value: v, text: t, selected: (mv?.a.ease || 'ease') === v })));
    ease.disabled = !mv;
    ease.addEventListener('change', () => app.commit(() => { if (mv) mv.a.ease = ease.value; }));
    const speed = el('select', { title: 'How long the move takes' }, ...[0.3, 0.6, 1, 1.5, 2, 3].map(v => el('option', { value: v, text: `${v} s`, selected: mv && Math.abs(mv.a.dur - v) < 0.05 })));
    if (mv && ![0.3, 0.6, 1, 1.5, 2, 3].some(v => Math.abs(mv.a.dur - v) < 0.05)) speed.prepend(el('option', { value: mv.a.dur, text: `${mv.a.dur.toFixed(1)} s`, selected: true }));
    speed.disabled = !mv;
    speed.addEventListener('change', () => app.commit(() => { if (mv) mv.a.dur = Math.max(0.05, Math.min(+speed.value, c.duration - mv.a.t)); }));
    const add = () => {
      // a new move at the playhead: closer in on what's in the middle of the screen now
      const t = clamp(app.player.time - c.start, 0, Math.max(0, c.duration - 0.3));
      const now = propsAt({ ...c, transIn: null, transOut: null }, t), f = shotOf(now, fw, fh);
      const a = { id: uid('a'), t, dur: 0.6, ease: 'ease', props: propsOfShot({ ...f, s: clamp(f.s / 1.6, MIN_S, MAX_S) }, fw, fh) };
      app.commit(() => { c.actions = [...(c.actions || []), a]; });
      this.zmIndex = zoomMoves(c).findIndex(x => x.a.id === a.id);
      this.update();
    };
    const bar = el('div', { class: 'dz-bar zm-bar' },
      el('b', { class: 'dz-title', text: '🎯 ZOOM MOVES', title: 'Drag to move this bar' }),
      el('button', { class: 'dz-mini', text: '◀', title: 'The move before', disabled: act <= 0, onclick: () => pick(act - 1) }),
      el('span', { class: 'zm-count', text: moves.length ? `${act + 1} of ${moves.length}` : 'none yet' }),
      el('button', { class: 'dz-mini', text: '▶', title: 'The next move', disabled: act < 0 || act >= moves.length - 1, onclick: () => pick(act + 1) }),
      speed, ease,
      el('button', { class: 'dz-mini', text: '＋ ADD', title: 'A new zoom move at the playhead', onclick: add }),
      el('button', { class: 'dz-mini', text: '🗑', title: 'Remove this move', disabled: !mv, onclick: () => { app.commit(() => { c.actions = c.actions.filter(x => x !== mv.a); }); this.zmIndex = Math.max(0, act - 1); this.update(); } }),
      el('button', { class: 'dz-done', text: 'DONE', title: 'Finish (Esc)', onclick: () => app.cmd('zoom-moves-done') }));
    for (const ev of ['pointerdown', 'click']) bar.addEventListener(ev, e => e.stopPropagation());
    this.root.append(bar);
    if (this.zmBarAt) bar.style.translate = this.zmBarAt;
    dragBy(bar, bar.querySelector('.dz-title'));
    bar.querySelector('.dz-title').addEventListener('pointerup', () => { this.zmBarAt = bar.style.translate; });
  }

  box(c, r, W, H, kind) {
    const free = kind === 'callout-free';
    if (free) kind = 'callout';
    const tgt = this.target(c);
    const media = kind === 'media' ? mediaById(this.doc, c.media) : null;
    const canCrop = !!media;
    const HANDLES = free ? ['br'] : ['tl', 't', 'tr', 'r', 'br', 'b', 'bl', 'l'];
    const b = el('div', {
      class: 'sel-box' + (tgt.action ? ' action' : '') + (canCrop ? ' croppable' : ''),
      style: { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' },
      title: tgt.action ? 'Editing the selected action' : canCrop ? 'Drag to move · handles to resize from the opposite corner (⇧ from the centre) · hold ⌥ Option and drag a handle to crop · right-click for Full frame' : 'Drag to move · handles to resize (⇧ from the centre)',
    }, ...HANDLES.map(h => el('div', { class: 'h ' + h, 'data-h': h })));
    // like a colourist's / editor's transform box (DaVinci): it turns with the picture, has a rotation handle on a
    // stem above it and a dot at its centre
    const rot0 = kind === 'callout' ? 0 : Number(tgt.get('rotation')) || 0;
    if (rot0) b.style.transform = `rotate(${rot0}deg)`;
    if (r.y < 50 && !rot0) b.classList.add('rot-in'); // no room above (a full-frame picture): the rotation handle hangs inside
    if (kind !== 'callout') b.append(el('div', { class: 'rot-stem' }), el('div', { class: 'h rot', 'data-h': 'rot', title: 'Drag to rotate (hold ⇧ for steps of 15°) · double-click to straighten' }),
      el('div', { class: 'anchor', 'data-h': 'anchor', title: 'Drag to move · double-click to centre it in the frame' }));
    this.root.append(b);
    b.addEventListener('contextmenu', e => {
      e.preventDefault();
      const app = this.app;
      // (1.12) with several pictures selected, each of these goes to all of them
      const all = kind === 'media' || kind === 'text' || kind === 'element' || kind === 'shape' ? [tgt, ...app.groupOthers(c).map(o => this.target(o))] : [tgt];
      const set = (fn) => { app.beginChange(); for (const t of all) fn(t); app.endChange({ keepInspector: true }); };
      const fill = (t = tgt) => { // cover the frame
        const mm = t === tgt ? media : t.media, sw = mm?.width || 1920, sh = mm?.height || 1080, cr = t.get('crop') || [0, 0, 0, 0];
        const cw = sw * (1 - cr[0] - cr[2]), ch = sh * (1 - cr[1] - cr[3]);
        return Math.max(W / cw, H / ch) / Math.min(W / cw, H / ch);
      };
      const pip = kind === 'media' && ((Number(tgt.get('scale')) || 1) < 0.999 || Number(tgt.get('radius')) || Number(tgt.get('shadow')));
      popMenu(e.clientX, e.clientY, [
        pip ? ['↩ Full frame (undo picture in picture)', () => app.pictureInPicture('off')] : null,
        pip ? null : undefined,
        ['Centre', () => set(t => { t.set('x', 0.5); t.set('y', 0.5); })],
        ['Fit the frame', () => set(t => { t.set('x', 0.5); t.set('y', 0.5); t.set('scale', 1); })],
        media ? ['Fill the frame', () => set(t => { if (t !== tgt && !t.media) return; t.set('x', 0.5); t.set('y', 0.5); t.set('scale', fill(t)); })] : null,
        null,
        media ? ['Crop… (hold ⌥ Option and drag a handle)', null] : null,
        media ? ['Remove crop', () => set(t => { if (t === tgt || t.media) t.set('crop', [0, 0, 0, 0]); })] : null,
        ['Reset rotation', () => set(t => { t.set('rotation', 0); })],
        ['Reset opacity', () => set(t => { t.set('opacity', 1); })],
        null,
        ['🖼 Use this frame for the thumbnail…', () => app.cmd('thumb-from-frame')],
        null,
        c.keys && Object.keys(c.keys).length ? ['Remove all keyframes', () => app.commit(() => { delete c.keys; })] : null,
        (c.actions || []).length ? ['Remove all actions', () => app.commit(() => { c.actions = []; app.selection.action = null; })] : null,
        ['Delete clip', () => app.cmd('delete'), '⌫'],
      ]);
    });
    const guides = el('div', { class: 'snap-guides' });
    this.root.append(guides);
    const showGuides = (vx, hy) => {
      guides.replaceChildren(...vx.map(x => el('i', { class: 'gv', style: { left: x + 'px' } })), ...hy.map(y => el('i', { class: 'gh', style: { top: y + 'px' } })));
    };
    b.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      e.preventDefault();
      let handle = e.target.dataset?.h || null;
      // double-click the rotation handle: straight; double-click the centre dot: centred in the frame
      const now = performance.now(), dbl = this._lastDown && this._lastDown.h === handle && now - this._lastDown.t < 350;
      this._lastDown = { h: handle, t: now };
      if (dbl && (handle === 'rot' || handle === 'anchor')) {
        this.app.beginChange();
        for (const t of [tgt, ...(kind === 'callout' ? [] : this.app.groupOthers(c).map(o => this.target(o)))]) { if (handle === 'rot') t.set('rotation', 0); else { t.set('x', 0.5); t.set('y', 0.5); } }
        this.app.endChange({ keepInspector: true }); this._lastDown = null; return;
      }
      if (handle === 'anchor') handle = null; // the centre dot moves the picture
      const cropping = canCrop && handle && handle !== 'rot' && (e.altKey || this.root.classList.contains('crop-mode'));
      const sx0 = e.clientX, sy0 = e.clientY;
      const app = this.app;
      const lt = clamp(app.player.time - c.start, 0, c.duration), tol = 0.5 / (this.doc.canvas.fps || 30);
      const cv = k => paramAt(c, 'callout.' + k, lt), setC = (k, v) => setParam(c, 'callout.' + k, lt, v, tol);
      const start = kind === 'callout' ? { x: cv('x'), y: cv('y'), w: cv('w'), h: cv('h') }
        : { x: tgt.get('x'), y: tgt.get('y'), scale: tgt.get('scale'), crop: [...(tgt.get('crop') || [0, 0, 0, 0])], rot: Number(tgt.get('rotation')) || 0 };
      // (1.12) the other selected pictures go along: the same move, the same growth, the same turn (and, cropping
      // pictures, the same crop), each from where it was
      const group = kind === 'callout' ? [] : app.groupOthers(c).map(o => { const t = this.target(o); return { t, x: t.get('x'), y: t.get('y'), scale: t.get('scale') ?? 1, rot: Number(t.get('rotation')) || 0 }; });
      const follow = () => {
        if (!group.length) return;
        const k = (Number(tgt.get('scale')) || start.scale) / (start.scale || 1), dx = tgt.get('x') - start.x, dy = tgt.get('y') - start.y, dr = (Number(tgt.get('rotation')) || 0) - start.rot;
        for (const g of group) {
          if (handle === 'rot') { g.t.set('rotation', ((g.rot + dr + 540) % 360) - 180); continue; }
          g.t.set('scale', Math.max(0.03, g.scale * k)); g.t.set('x', g.x + dx); g.t.set('y', g.y + dy);
          if (cropping && g.t.media) g.t.set('crop', [...tgt.get('crop')]);
        }
      };
      const bc = b.getBoundingClientRect(), ccx = bc.left + bc.width / 2, ccy = bc.top + bc.height / 2, a0 = Math.atan2(sy0 - ccy, sx0 - ccx);
      // snapping targets in screen pixels: the frame's edges and centre
      const SNAP = 7;
      const snapTo = (v, list) => { for (const s of list) if (Math.abs(v - s) <= SNAP) return s; return null; };
      let moved = false;
      b.setPointerCapture(e.pointerId);
      const move = ev => {
        let dxp = ev.clientX - sx0, dyp = ev.clientY - sy0;
        if (!moved && Math.abs(dxp) + Math.abs(dyp) < 3) return;
        if (!moved) { moved = true; this.dragging = true; app.beginChange(); b.classList.toggle('cropping', !!cropping); }
        const vx = [], hy = [];
        // resizing and cropping a turned picture: the drag measured along its own sides
        if (handle && handle !== 'rot' && start.rot) {
          const th = -start.rot * Math.PI / 180, lx = dxp * Math.cos(th) - dyp * Math.sin(th), ly = dxp * Math.sin(th) + dyp * Math.cos(th);
          dxp = lx; dyp = ly;
        }
        if (handle === 'rot') {
          let deg = start.rot + (Math.atan2(ev.clientY - ccy, ev.clientX - ccx) - a0) * 180 / Math.PI;
          deg = ((deg + 540) % 360) - 180;
          if (ev.shiftKey) deg = Math.round(deg / 15) * 15;
          else { const q = Math.round(deg / 90) * 90; if (Math.abs(deg - q) < 2.5) deg = q; } // straight and square are sticky
          tgt.set('rotation', +deg.toFixed(2));
          b.style.transform = deg ? `rotate(${deg}deg)` : '';
          b.dataset.deg = `${Math.round(deg)}°`;
        } else if (kind === 'callout') {
          const dx = dxp / W, dy = dyp / H;
          if (handle) {
            // the dragged corner or side follows the pointer; the opposite one stays put (⇧: sized about the centre)
            const sgnX = handle.includes('l') ? -1 : handle.includes('r') ? 1 : 0, sgnY = handle.includes('t') ? -1 : handle.includes('b') ? 1 : 0;
            const k = r.w / Math.max(1e-6, start.w * W) || 1; // the clip's own scale: box pixels per callout unit
            const both = ev.shiftKey ? 2 : 1;
            const nw = Math.max(8, r.w + sgnX * dxp * both), nh = Math.max(8, r.h + sgnY * dyp * both);
            const ox = ev.shiftKey ? 0 : sgnX * (nw - r.w) / 2, oy = ev.shiftKey ? 0 : sgnY * (nh - r.h) / 2;
            if (sgnX) { setC('w', Math.max(0.02, nw / (k * W))); setC('x', start.x + ox / W); }
            if (sgnY) { setC('h', Math.max(0.02, nh / (k * H))); setC('y', start.y + oy / H); }
            Object.assign(b.style, { left: r.x + r.w / 2 + ox - nw / 2 + 'px', top: r.y + r.h / 2 + oy - nh / 2 + 'px', width: nw + 'px', height: nh + 'px' });
          } else {
            setC('x', start.x + dx); setC('y', start.y + dy);
            b.style.left = r.x + dxp + 'px'; b.style.top = r.y + dyp + 'px';
          }
        } else if (cropping) {
          // crop from the dragged side; what's left of the picture stays exactly where it was
          const sw = media.width || 1920, sh = media.height || 1080;
          const cw0 = sw * (1 - start.crop[0] - start.crop[2]), ch0 = sh * (1 - start.crop[1] - start.crop[3]);
          const k = r.w / Math.max(1, cw0); // screen px per source px
          const cr = [...start.crop];
          const fx = dxp / (sw * k), fy = dyp / (sh * k);
          if (handle.includes('l')) cr[0] = clamp(start.crop[0] + fx, 0, 0.95 - start.crop[2]);
          if (handle.includes('r')) cr[2] = clamp(start.crop[2] - fx, 0, 0.95 - start.crop[0]);
          if (handle.includes('t')) cr[1] = clamp(start.crop[1] + fy, 0, 0.95 - start.crop[3]);
          if (handle.includes('b')) cr[3] = clamp(start.crop[3] - fy, 0, 0.95 - start.crop[1]);
          const cw = sw * (1 - cr[0] - cr[2]), ch = sh * (1 - cr[1] - cr[3]);
          const fit0 = Math.min(W / Math.max(1, cw0), H / Math.max(1, ch0)), fit = Math.min(W / Math.max(1, cw), H / Math.max(1, ch));
          const scale = start.scale * fit0 / fit;
          // centre moves by half of what each side gave up
          const ox = ((cr[0] - start.crop[0]) - (cr[2] - start.crop[2])) * sw * k / 2, oy = ((cr[1] - start.crop[1]) - (cr[3] - start.crop[3])) * sh * k / 2;
          tgt.set('crop', cr); tgt.set('scale', scale); tgt.set('x', start.x + ox / W); tgt.set('y', start.y + oy / H);
          const nw = cw * k, nh = ch * k;
          Object.assign(b.style, { left: r.x + r.w / 2 + ox - nw / 2 + 'px', top: r.y + r.h / 2 + oy - nh / 2 + 'px', width: nw + 'px', height: nh + 'px' });
        } else if (handle && !ev.shiftKey) {
          // resize from the opposite corner or side, which stays put (⇧ resizes from the centre instead);
          // the moving edge snaps to the frame's edges
          const sgnX = handle.includes('l') ? -1 : handle.includes('r') ? 1 : 0, sgnY = handle.includes('t') ? -1 : handle.includes('b') ? 1 : 0;
          let grow = (sgnX && sgnY) ? 1 + (sgnX * dxp + sgnY * dyp) / (r.w + r.h) : sgnX ? 1 + sgnX * dxp / r.w : 1 + sgnY * dyp / r.h;
          grow = Math.max(0.03 / start.scale, grow);
          if (!start.rot) {
            const ax = r.x + r.w / 2 - sgnX * r.w / 2, ay = r.y + r.h / 2 - sgnY * r.h / 2; // the corner that stays
            const gx = sgnX ? [0, W].map(T => (T - ax) / (sgnX * r.w)).find(g => g > 0 && Math.abs(ax + sgnX * r.w * grow - (ax + sgnX * r.w * g)) <= SNAP) : undefined;
            const gy = sgnY ? [0, H].map(T => (T - ay) / (sgnY * r.h)).find(g => g > 0 && Math.abs(ay + sgnY * r.h * grow - (ay + sgnY * r.h * g)) <= SNAP) : undefined;
            if (gx !== undefined) { grow = gx; vx.push(ax + sgnX * r.w * grow); } else if (gy !== undefined) { grow = gy; hy.push(ay + sgnY * r.h * grow); }
          }
          // the centre moves away from the corner that stays, by half the growth (turned with the picture)
          const lx = sgnX * r.w / 2 * (grow - 1), ly = sgnY * r.h / 2 * (grow - 1), th = start.rot * Math.PI / 180;
          const ox = lx * Math.cos(th) - ly * Math.sin(th), oy = lx * Math.sin(th) + ly * Math.cos(th);
          const nw = r.w * grow, nh = r.h * grow, cx = r.x + r.w / 2 + ox, cy = r.y + r.h / 2 + oy;
          tgt.set('scale', Math.max(0.03, start.scale * grow)); tgt.set('x', start.x + ox / W); tgt.set('y', start.y + oy / H);
          Object.assign(b.style, { left: cx - nw / 2 + 'px', top: cy - nh / 2 + 'px', width: nw + 'px', height: nh + 'px' });
        } else if (handle) {
          // ⇧: resize about the centre; snaps when the picture's edges meet the frame's edges
          const sgnX = handle.includes('l') ? -1 : handle.includes('r') ? 1 : 0, sgnY = handle.includes('t') ? -1 : handle.includes('b') ? 1 : 0;
          let grow = (sgnX && sgnY) ? 1 + (sgnX * dxp * 2 + sgnY * dyp * 2) / (r.w + r.h)
            : sgnX ? 1 + sgnX * dxp * 2 / r.w : 1 + sgnY * dyp * 2 / r.h;
          grow = Math.max(0.03 / start.scale, grow);
          let nw = r.w * grow, nh = r.h * grow;
          const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
          // snap: left/right edges to 0 / W, or top/bottom to 0 / H
          const sxEdge = snapTo(cx - nw / 2, [0]) !== null || snapTo(cx + nw / 2, [W]) !== null;
          const syEdge = snapTo(cy - nh / 2, [0]) !== null || snapTo(cy + nh / 2, [H]) !== null;
          if (sxEdge) { const target = Math.abs(cx - nw / 2) < Math.abs(cx + nw / 2 - W) ? cx * 2 : (W - cx) * 2; grow = target / r.w; nw = r.w * grow; nh = r.h * grow; vx.push(cx - nw / 2, cx + nw / 2); }
          else if (syEdge) { const target = Math.abs(cy - nh / 2) < Math.abs(cy + nh / 2 - H) ? cy * 2 : (H - cy) * 2; grow = target / r.h; nw = r.w * grow; nh = r.h * grow; hy.push(cy - nh / 2, cy + nh / 2); }
          tgt.set('scale', Math.max(0.03, start.scale * grow));
          Object.assign(b.style, { left: cx - nw / 2 + 'px', top: cy - nh / 2 + 'px', width: nw + 'px', height: nh + 'px' });
        } else {
          // move: the centre snaps to the frame's centre, the edges to the frame's edges
          let L = r.x + dxp, T = r.y + dyp;
          const sCx = snapTo(L + r.w / 2, [W / 2]), sL = snapTo(L, [0]), sR = snapTo(L + r.w, [W]);
          if (sCx !== null) { L = W / 2 - r.w / 2; vx.push(W / 2); } else if (sL !== null) { L = 0; vx.push(0); } else if (sR !== null) { L = W - r.w; vx.push(W); }
          const sCy = snapTo(T + r.h / 2, [H / 2]), sT = snapTo(T, [0]), sB = snapTo(T + r.h, [H]);
          if (sCy !== null) { T = H / 2 - r.h / 2; hy.push(H / 2); } else if (sT !== null) { T = 0; hy.push(0); } else if (sB !== null) { T = H - r.h; hy.push(H); }
          tgt.set('x', start.x + (L - r.x) / W); tgt.set('y', start.y + (T - r.y) / H);
          b.style.left = L + 'px'; b.style.top = T + 'px';
        }
        follow();
        showGuides(vx, hy);
        app.changed({ light: true, keepInspector: true });
      };
      const up = () => {
        b.removeEventListener('pointermove', move); b.removeEventListener('pointerup', up);
        this.dragging = false; guides.replaceChildren(); b.classList.remove('cropping'); delete b.dataset.deg;
        if (moved) app.endChange(); else this.update();
      };
      b.addEventListener('pointermove', move); b.addEventListener('pointerup', up);
    });
  }

  /** ⌥ Option held: the selection's handles become crop handles (as in ScreenFlow). */
  watchCropKey() {
    const set = on => this.root.classList.toggle('crop-mode', on);
    window.addEventListener('keydown', e => { if (e.key === 'Alt') set(true); });
    window.addEventListener('keyup', e => { if (e.key === 'Alt') set(false); });
    window.addEventListener('blur', () => set(false));
  }

  /** Annotation drawing: each drag adds a stroke in the clip's colour; Esc or Done finishes. */
  drawAnnotation(c) {
    const app = this.app;
    if (app.player.time < c.start || app.player.time >= c.start + c.duration) app.seek(c.start + Math.min(c.duration - 0.01, (c.draw.drawOn || 0) + 0.05));
    requestAnimationFrame(() => {
      this.update();
      const cr = this.canvas.getBoundingClientRect(), sr = this.root.parentElement.getBoundingClientRect();
      Object.assign(this.root.style, { left: cr.left - sr.left + 'px', top: cr.top - sr.top + 'px', width: cr.width + 'px', height: cr.height + 'px' });
      const pad = el('div', { class: 'draw-pad annot', title: 'Draw · Esc or Done to finish' });
      const svgNS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(svgNS, 'svg');
      const doneBtn = el('button', { class: 'hw amber draw-done', text: 'Done' });
      // (1.21) take marks off right here: the last one (⌘Z), or all of them
      const undoBtn = el('button', { class: 'hw draw-undo', text: '↶ Undo mark', title: 'Take the last mark off (⌘Z)' });
      const clearBtn = el('button', { class: 'hw draw-clear', text: 'Clear all', title: 'Take every mark in this drawing off' });
      const bar = el('div', { class: 'draw-bar' }, undoBtn, clearBtn, doneBtn);
      pad.append(svg, el('div', { class: 'draw-hint', text: 'Draw on the picture · ↶ Undo mark (⌘Z) or Clear all takes marks off · Esc or Done to finish' }), bar);
      this.root.append(pad);
      this.dragging = true;
      const sync = () => { // the marks on the pad are only this session's; the picture shows the clip's own
        const n = c.draw.strokes.length;
        while (svg.childNodes.length > n) svg.lastChild.remove();
        undoBtn.disabled = clearBtn.disabled = !n;
        app.player.queueDraw(); app.inspector?.render();
      };
      const undo = () => { if (!c.draw.strokes.length) return; app.commit(() => { c.draw.strokes.pop(); }, { quiet: true }); sync(); };
      const clear = () => { if (!c.draw.strokes.length) return; app.commit(() => { c.draw.strokes = []; }, { quiet: true }); sync(); };
      const finish = () => {
        pad.remove(); this.dragging = false; window.removeEventListener('keydown', esc, true);
        // a drawing left with no marks isn't kept as an empty clip
        if (!c.draw.strokes.length && app.doc.clips.includes(c)) { app.commit(d => { d.clips = d.clips.filter(x => x !== c); }, { quiet: true }); app.select([], null); }
        app.renderAll(); this.update();
      };
      const esc = e => {
        if (e.key === 'Escape') { e.stopPropagation(); finish(); }
        else if (e.metaKey && !e.shiftKey && e.key.toLowerCase() === 'z') { e.preventDefault(); e.stopPropagation(); undo(); }
      };
      window.addEventListener('keydown', esc, true);
      bar.addEventListener('pointerdown', e => e.stopPropagation());
      doneBtn.addEventListener('click', finish);
      undoBtn.addEventListener('click', undo);
      clearBtn.addEventListener('click', clear);
      sync();
      pad.addEventListener('pointerdown', e => {
        if (bar.contains(e.target)) return;
        e.preventDefault(); pad.setPointerCapture(e.pointerId);
        const r = pad.getBoundingClientRect();
        const at = ev => [+((ev.clientX - r.left) / r.width).toFixed(4), +((ev.clientY - r.top) / r.height).toFixed(4)];
        const pts = [at(e)];
        const line = document.createElementNS(svgNS, 'polyline');
        line.setAttribute('style', `fill:none;stroke:${c.draw.color};stroke-width:${Math.max(2, c.draw.width * r.width / app.doc.canvas.width)}px;stroke-linecap:round;stroke-linejoin:round`);
        svg.append(line);
        const move = ev => { const q = at(ev), l = pts[pts.length - 1]; if (Math.hypot((q[0] - l[0]) * r.width, (q[1] - l[1]) * r.height) < 2) return; pts.push(q); line.setAttribute('points', pts.map(([x, y]) => `${x * r.width},${y * r.height}`).join(' ')); };
        const up = () => {
          pad.removeEventListener('pointermove', move); pad.removeEventListener('pointerup', up);
          if (pts.length > 1) app.commit(() => { c.draw.strokes.push({ color: c.draw.color, width: c.draw.width, pts }); }, { quiet: true });
          else line.remove();
          sync();
        };
        pad.addEventListener('pointermove', move); pad.addEventListener('pointerup', up);
      });
    });
  }

  /**
   * A callout's real shape on the picture (not just its box), with a handle on every point to drag it anywhere.
   * Double-click a handle to take that point out, double-click the outline to put one in. A rectangle or ellipse shows
   * its points too (8 and 12): dragging one turns it into a shape of points (a rectangle keeps sharp corners).
   */
  calloutPoints(c, co, p, W, H) {
    const app = this.app;
    co = { x: co.x, y: co.y, w: co.w, h: co.h, shape: co.shape, path: co.path, sharp: co.sharp }; // as it is now: every change is measured from this
    const cx = (co.x + p.x - 0.5) * W, cy = (co.y + p.y - 0.5) * H, bw = co.w * p.scale * W, bh = co.h * p.scale * H;
    // the points (fractions of the box, -0.5..0.5): the shape's own, or the rectangle's or ellipse's
    const own = co.shape === 'freehand' && co.path?.length > 2;
    const pts = own ? co.path.map(q => [...q])
      : co.shape === 'ellipse' ? Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return [+(Math.cos(a) * 0.5).toFixed(4), +(Math.sin(a) * 0.5).toFixed(4)]; })
      : [[-0.5, -0.5], [0, -0.5], [0.5, -0.5], [0.5, 0], [0.5, 0.5], [0, 0.5], [-0.5, 0.5], [-0.5, 0]];
    const sharp = own ? !!co.sharp : co.shape !== 'ellipse';
    const toScr = q => [cx + q[0] * bw, cy + q[1] * bh];
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'co-shape'); svg.setAttribute('width', W); svg.setAttribute('height', H);
    const path = document.createElementNS(NS, 'path');
    const d = list => {
      const P = list.map(toScr);
      if (sharp || list.length < 3) return 'M' + P.map(q => q.join(',')).join(' L') + ' Z';
      // the same smoothing the picture uses (quadratic through the middles)
      const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], n = P.length;
      let s = `M${mid(P[0], P[1]).join(',')}`;
      for (let i = 1; i <= n; i++) { const a = P[i % n], b = P[(i + 1) % n]; s += ` Q${a.join(',')} ${mid(a, b).join(',')}`; }
      return s + ' Z';
    };
    path.setAttribute('d', d(pts));
    svg.append(path);
    this.root.append(svg);
    // writes the points back: the box fits them again, the points stay where they are on the picture
    const save = (list, extra = {}) => {
      const abs = list.map(q => [co.x + q[0] * co.w, co.y + q[1] * co.h]);
      const xs = abs.map(q => q[0]), ys = abs.map(q => q[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const w = Math.max(0.005, x1 - x0), h = Math.max(0.005, y1 - y0);
      const live = c.callout;
      Object.assign(live, { shape: 'freehand', sharp, ...extra, x: x0 + w / 2, y: y0 + h / 2, w, h, path: abs.map(([x, y]) => [+((x - x0) / w - 0.5).toFixed(4), +((y - y0) / h - 0.5).toFixed(4)]) });
      if (c.keys) for (const k of ['x', 'y', 'w', 'h']) delete c.keys['callout.' + k]; // the shape is set by its points now
    };
    path.addEventListener('dblclick', e => {
      // a new point on the outline, between the two nearest
      e.preventDefault(); e.stopPropagation();
      const r = this.root.getBoundingClientRect(), q = [(e.clientX - r.left - cx) / bw, (e.clientY - r.top - cy) / bh];
      let best = 0, bd = Infinity;
      for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], dd = Math.hypot(m[0] - q[0], m[1] - q[1]); if (dd < bd) { bd = dd; best = i; } }
      const list = [...pts]; list.splice(best + 1, 0, q);
      app.commit(() => save(list));
    });
    pts.forEach((q, i) => {
      const [hx, hy] = toScr(q);
      const hd = el('div', { class: 'co-pt', style: { left: hx + 'px', top: hy + 'px' }, title: 'Drag this point · double-click to take it out · double-click the outline to add one' });
      hd.addEventListener('dblclick', e => { e.preventDefault(); e.stopPropagation(); if (pts.length <= 3) return; const list = pts.filter((_, j) => j !== i); app.commit(() => save(list)); });
      hd.addEventListener('pointerdown', e => {
        if (e.button !== 0) return;
        e.preventDefault(); e.stopPropagation();
        const x0 = e.clientX, y0 = e.clientY;
        let moved = false;
        hd.setPointerCapture(e.pointerId);
        const move = ev => {
          if (!moved && Math.abs(ev.clientX - x0) + Math.abs(ev.clientY - y0) < 2) return;
          if (!moved) { moved = true; this.dragging = true; app.beginChange(); }
          const list = pts.map(v => [...v]);
          list[i] = [q[0] + (ev.clientX - x0) / bw, q[1] + (ev.clientY - y0) / bh];
          hd.style.left = hx + ev.clientX - x0 + 'px'; hd.style.top = hy + ev.clientY - y0 + 'px';
          path.setAttribute('d', d(list));
          save(list);
          app.changed({ light: true, keepInspector: true });
        };
        const up = () => { hd.removeEventListener('pointermove', move); hd.removeEventListener('pointerup', up); this.dragging = false; if (moved) app.endChange({ keepInspector: true }); this.update(); };
        hd.addEventListener('pointermove', move); hd.addEventListener('pointerup', up);
      });
      this.root.append(hd);
    });
  }

  /**
   * Drag a box on the preview: a bar on top says what for (title, hint, any extra controls), Esc or CANCEL stops.
   * done({ cx, cy, w, h }) in fractions of the canvas, or nothing when cancelled or too small.
   */
  pickArea({ title, hint, extra = [], done: finish }) {
    requestAnimationFrame(() => {
      this.update();
      const cr = this.canvas.getBoundingClientRect(), sr = this.root.parentElement.getBoundingClientRect();
      Object.assign(this.root.style, { left: cr.left - sr.left + 'px', top: cr.top - sr.top + 'px', width: cr.width + 'px', height: cr.height + 'px' });
      const W = cr.width, H = cr.height;
      const box = el('div', { class: 'punch-box' });
      const bar = el('div', { class: 'dz-bar punch-bar' },
        el('b', { class: 'dz-title', text: title }),
        el('span', { class: 'zm-count', text: hint }), ...extra,
        el('button', { class: 'dz-done', text: 'CANCEL', title: 'Esc', onclick: () => done(null) }));
      const pad = el('div', { class: 'draw-pad punch-pad', title: `${hint} · Esc to cancel` }, box);
      for (const ev of ['pointerdown', 'click']) bar.addEventListener(ev, e => e.stopPropagation());
      this._pickOff?.(); // one at a time: a box still waiting from before is cancelled
      this.root.replaceChildren(pad, bar); // just the box being drawn: no handles in the way
      this.dragging = true;
      // once only: a missed pointerup (let go outside the window, or a second press) used to leave a finished drag
      // waiting, which added the same callout again on the next click on the preview
      let over = false;
      const done = r => {
        if (over) return;
        over = true; this._pickOff = null;
        pad.remove(); bar.remove(); this.dragging = false;
        window.removeEventListener('keydown', esc, true);
        if (!r || r.w * W < 12 || r.h * H < 12) { this.update(); return; }
        finish(r);
      };
      this._pickOff = () => done(null);
      const esc = e => { if (e.key === 'Escape') { e.stopPropagation(); done(null); } };
      window.addEventListener('keydown', esc, true);
      pad.addEventListener('pointerdown', e => {
        if (e.button !== 0) return;
        e.preventDefault(); pad.setPointerCapture(e.pointerId);
        const at = ev => { const q = pad.getBoundingClientRect(); return [clamp((ev.clientX - q.left) / q.width, 0, 1), clamp((ev.clientY - q.top) / q.height, 0, 1)]; };
        const a = at(e);
        let r = null;
        const move = ev => {
          const b = at(ev);
          r = { x0: Math.min(a[0], b[0]), y0: Math.min(a[1], b[1]), w: Math.abs(b[0] - a[0]), h: Math.abs(b[1] - a[1]) };
          Object.assign(box.style, { display: 'block', left: r.x0 * W + 'px', top: r.y0 * H + 'px', width: r.w * W + 'px', height: r.h * H + 'px' });
        };
        const up = () => {
          pad.removeEventListener('pointermove', move); pad.removeEventListener('pointerup', up); pad.removeEventListener('pointercancel', up); pad.removeEventListener('lostpointercapture', up);
          done(r && { cx: r.x0 + r.w / 2, cy: r.y0 + r.h / 2, w: r.w, h: r.h });
        };
        pad.addEventListener('pointermove', move); pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up); pad.addEventListener('lostpointercapture', up);
      });
    });
  }

  /**
   * (1.20) Lasso: draw round something on the preview (like Photoshop's lasso). done(points) in fractions of the
   * canvas, or nothing when cancelled or too small.
   */
  pickLasso({ title, hint, extra = [], done: finish }) {
    requestAnimationFrame(() => {
      this.update();
      const cr = this.canvas.getBoundingClientRect(), sr = this.root.parentElement.getBoundingClientRect();
      Object.assign(this.root.style, { left: cr.left - sr.left + 'px', top: cr.top - sr.top + 'px', width: cr.width + 'px', height: cr.height + 'px' });
      const W = cr.width, H = cr.height;
      const NS = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(NS, 'svg'), line = document.createElementNS(NS, 'polyline');
      svg.append(line);
      const bar = el('div', { class: 'dz-bar punch-bar' },
        el('b', { class: 'dz-title', text: title }),
        el('span', { class: 'zm-count', text: hint }), ...extra,
        el('button', { class: 'dz-done', text: 'CANCEL', title: 'Esc', onclick: () => done(null) }));
      const pad = el('div', { class: 'draw-pad punch-pad lasso-pad', title: `${hint} · Esc to cancel` }, svg);
      for (const ev of ['pointerdown', 'click']) bar.addEventListener(ev, e => e.stopPropagation());
      this._pickOff?.();
      this.root.replaceChildren(pad, bar);
      this.dragging = true;
      let over = false;
      const done = pts => {
        if (over) return;
        over = true; this._pickOff = null;
        pad.remove(); bar.remove(); this.dragging = false;
        window.removeEventListener('keydown', esc, true);
        // too small to mean anything (a click, a slip)
        const area = pts && pts.length >= 3 ? Math.abs(pts.reduce((a, p, i) => { const q = pts[(i + 1) % pts.length]; return a + (p[0] * W) * (q[1] * H) - (q[0] * W) * (p[1] * H); }, 0)) / 2 : 0;
        if (area < 150) { this.update(); return; }
        finish(pts);
      };
      this._pickOff = () => done(null);
      const esc = e => { if (e.key === 'Escape') { e.stopPropagation(); done(null); } };
      window.addEventListener('keydown', esc, true);
      pad.addEventListener('pointerdown', e => {
        if (e.button !== 0) return;
        e.preventDefault(); pad.setPointerCapture(e.pointerId);
        const at = ev => { const q = pad.getBoundingClientRect(); return [clamp((ev.clientX - q.left) / q.width, 0, 1), clamp((ev.clientY - q.top) / q.height, 0, 1)]; };
        const pts = [at(e)];
        const draw = () => line.setAttribute('points', pts.map(p => `${p[0] * W},${p[1] * H}`).join(' '));
        const move = ev => {
          const b = at(ev), a = pts[pts.length - 1];
          if (Math.hypot((b[0] - a[0]) * W, (b[1] - a[1]) * H) < 3) return; // a point every few pixels
          pts.push(b); draw();
        };
        const up = () => {
          pad.removeEventListener('pointermove', move); pad.removeEventListener('pointerup', up); pad.removeEventListener('pointercancel', up); pad.removeEventListener('lostpointercapture', up);
          done(pts);
        };
        pad.addEventListener('pointermove', move); pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up); pad.addEventListener('lostpointercapture', up);
      });
    });
  }

  /**
   * 🎯 Punch in on an area: drag a box around a spot on the preview; a Quick push at the playhead aims at its middle
   * and comes in close enough to fill the screen with it, holds and comes back out (speed and hold: the last ones used).
   */
  punchDraw(c) {
    const app = this.app, doc = this.doc, m = mediaById(doc, c.media);
    if (!m) return;
    const t = clamp(app.player.time - c.start, 0, c.duration);
    let stay = false;
    const kind = el('button', { class: 'dz-mini', text: 'IN & BACK OUT', title: 'Click to switch: push in and come back out, or push in and stay', onclick: () => { stay = !stay; kind.textContent = stay ? 'IN AND STAY' : 'IN & BACK OUT'; } });
    this.pickArea({ title: '🎯 PUNCH IN', hint: 'Drag a box around what to show', extra: [kind], done: r => {
      const cr = this.canvas.getBoundingClientRect(), W = cr.width, H = cr.height;
      const r0 = mediaRect(doc, m, { x: 0.5, y: 0.5, scale: 1, crop: c.props?.crop || [0, 0, 0, 0] }, W, H, m.width || 1920, m.height || 1080);
      const fw = r0.w / W, fh = r0.h / H;
      // the box as part of the whole picture: what the screen shows now, and where in it the box is
      const f = shotOf(propsAt({ ...c, transIn: null, transOut: null }, t), fw, fh);
      const aim = { fx: f.fx + (r.cx - 0.5) * f.s / fw, fy: f.fy + (r.cy - 0.5) * f.s / fh };
      const zoom = clamp(1 / (Math.max(r.w, r.h) * 1.15), 1.1, 5); // a little room around it
      let id = null;
      app.commit(() => { id = addPush(c, t, { ...pushPrefs(), kind: stay ? 'in' : 'inout', aim, zoom, fw, fh }); });
      if (!id) { toast('Not enough of the clip left after the playhead for a punch in.'); this.update(); return; }
      const first = c.actions.find(a => a.push === id && a.pushPart === 'in');
      app.select([c.id], first.id);
      app.seek(c.start + Math.min(c.duration - 0.01, first.t + first.dur));
      toast('Punched in. Its speed, hold and zoom are under 🎯 Punch in & out on the right; ⌘Z undoes it.', 4500);
    } });
  }

  /** Freehand callout: drag around the area on the preview; the outline becomes the callout's shape. */
  drawFreehand(c) {
    const app = this.app;
    // past its build-in, so what's drawn shows at once
    const settled = c.start + Math.min((c.callout?.buildIn ?? 0.3) + 0.05, c.duration / 2);
    if (app.player.time < settled || app.player.time >= c.start + c.duration) app.seek(settled);
    requestAnimationFrame(() => {
      this.update();
      const cr = this.canvas.getBoundingClientRect(), sr = this.root.parentElement.getBoundingClientRect();
      Object.assign(this.root.style, { left: cr.left - sr.left + 'px', top: cr.top - sr.top + 'px', width: cr.width + 'px', height: cr.height + 'px' });
      const pad = el('div', { class: 'draw-pad', title: 'Drag around the area to highlight · Esc to cancel' });
      const svgNS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(svgNS, 'svg');
      const line = document.createElementNS(svgNS, 'polyline');
      svg.append(line); pad.append(svg, el('div', { class: 'draw-hint', text: 'Drag around what you want to highlight' }));
      this.root.append(pad);
      this.dragging = true;
      const pts = [];
      const done = commit => {
        pad.remove(); this.dragging = false;
        window.removeEventListener('keydown', esc, true);
        if (commit && pts.length > 5) {
          const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]);
          const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
          const w = Math.max(0.01, x1 - x0), h = Math.max(0.01, y1 - y0);
          // the outline kept to the points that shape it (its corners and bends), a few dozen at most, so each can be
          // dragged
          const path = simplify(pts, Math.max(w, h) * 0.012).slice(0, 48).map(([x, y]) => [+((x - x0) / w - 0.5).toFixed(4), +((y - y0) / h - 0.5).toFixed(4)]);
          app.commit(() => { Object.assign(c.callout, { shape: 'freehand', sharp: true, path, x: x0 + w / 2, y: y0 + h / 2, w, h }); if (c.keys) for (const k of ['x', 'y', 'w', 'h']) delete c.keys['callout.' + k]; });
        } else this.update();
      };
      const esc = e => { if (e.key === 'Escape') { e.stopPropagation(); done(false); } };
      window.addEventListener('keydown', esc, true);
      pad.addEventListener('pointerdown', e => {
        e.preventDefault(); pad.setPointerCapture(e.pointerId);
        const at = ev => { const r = pad.getBoundingClientRect(); return [(ev.clientX - r.left) / r.width, (ev.clientY - r.top) / r.height]; };
        pts.length = 0; pts.push(at(e));
        const move = ev => { pts.push(at(ev)); const r = pad.getBoundingClientRect(); line.setAttribute('points', pts.map(([x, y]) => `${x * r.width},${y * r.height}`).join(' ')); };
        const up = () => { pad.removeEventListener('pointermove', move); pad.removeEventListener('pointerup', up); done(true); };
        pad.addEventListener('pointermove', move); pad.addEventListener('pointerup', up);
      });
    });
  }

  shapeHandles(c, p, W, H) {
    const s = c.shape, ox = (p.x - 0.5) * W, oy = (p.y - 0.5) * H;
    {
      // the shape itself: drag it to move it (both ends, or the whole box)
      // round both ends, and the middle of the curve when it's bent
      const [mx, my] = s.bend ? bendMiddle(s.x1 * W, s.y1 * H, s.x2 * W, s.y2 * H, s.bend) : [s.x1 * W, s.y1 * H];
      const pad = 10, bx = Math.min(s.x1 * W, s.x2 * W, mx) + ox - pad, by = Math.min(s.y1 * H, s.y2 * H, my) + oy - pad;
      const bw = Math.max(s.x1 * W, s.x2 * W, mx) + ox + pad - bx, bh = Math.max(s.y1 * H, s.y2 * H, my) + oy + pad - by;
      const body = el('div', { class: 'sel-box shape-body', title: 'Drag to move it · drag a round handle to reshape it', style: { left: bx + 'px', top: by + 'px', width: bw + 'px', height: bh + 'px' } });
      this.root.append(body);
      body.addEventListener('pointerdown', e => {
        if (e.button !== 0) return;
        e.preventDefault(); e.stopPropagation();
        const app = this.app, sx0 = e.clientX, sy0 = e.clientY, a = { x1: s.x1, y1: s.y1, x2: s.x2, y2: s.y2 };
        let moved = false;
        body.setPointerCapture(e.pointerId);
        const move = ev => {
          const dx = (ev.clientX - sx0) / W, dy = (ev.clientY - sy0) / H;
          if (!moved && Math.hypot(ev.clientX - sx0, ev.clientY - sy0) < 3) return;
          if (!moved) { moved = true; this.dragging = true; app.beginChange(); }
          s.x1 = a.x1 + dx; s.x2 = a.x2 + dx; s.y1 = a.y1 + dy; s.y2 = a.y2 + dy;
          body.style.left = bx + dx * W + 'px'; body.style.top = by + dy * H + 'px';
          app.changed({ light: true, keepInspector: true });
        };
        const up = () => { body.removeEventListener('pointermove', move); body.removeEventListener('pointerup', up); this.dragging = false; if (moved) { app.endChange(); this.update(); } };
        body.addEventListener('pointermove', move); body.addEventListener('pointerup', up);
      });
    }
    if (s.shape === 'arrow' || s.shape === 'line') {
      // the handle in the middle (green, like Preview's): drag it to bend the arrow into a curve; double-click: straight again
      const ends = () => [s.x1 * W + ox, s.y1 * H + oy, s.x2 * W + ox, s.y2 * H + oy];
      const place = () => { const [mx, my] = bendMiddle(...ends(), s.bend || 0); bh.style.left = mx - 7 + 'px'; bh.style.top = my - 7 + 'px'; };
      const bh = el('div', { class: 'sel-box bend-h', title: 'Drag to bend it into a curve · double-click to make it straight again', style: { width: '14px', height: '14px', borderRadius: '50%' } });
      this.root.append(bh); place();
      bh.addEventListener('dblclick', e => { e.preventDefault(); e.stopPropagation(); if (!s.bend) return; this.app.commit(() => { delete s.bend; }); this.update(); });
      bh.addEventListener('pointerdown', e => {
        if (e.button !== 0) return;
        e.preventDefault(); e.stopPropagation();
        const app = this.app, root = this.root.getBoundingClientRect();
        let moved = false;
        bh.setPointerCapture(e.pointerId);
        const move = ev => {
          if (!moved) { moved = true; this.dragging = true; app.beginChange(); }
          const [x1, y1, x2, y2] = ends(), dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy || 1;
          const px = ev.clientX - root.left - (x1 + x2) / 2, py = ev.clientY - root.top - (y1 + y2) / 2;
          // how far off the line, across it, as a share of its length (a nearly straight one snaps straight)
          let b = (px * dy - py * dx) / L2;
          if (Math.abs(b) < 0.02) b = 0;
          s.bend = +Math.max(-1.5, Math.min(1.5, b)).toFixed(4);
          if (!s.bend) delete s.bend;
          place();
          app.changed({ light: true, keepInspector: true });
        };
        const up = () => { bh.removeEventListener('pointermove', move); bh.removeEventListener('pointerup', up); this.dragging = false; if (moved) { app.endChange(); this.update(); } };
        bh.addEventListener('pointermove', move); bh.addEventListener('pointerup', up);
      });
    }
    for (const [kx, ky] of [['x1', 'y1'], ['x2', 'y2']]) {
      const h = el('div', { class: 'sel-box', style: { left: s[kx] * W + ox - 8 + 'px', top: s[ky] * H + oy - 8 + 'px', width: '16px', height: '16px', borderRadius: '50%' } });
      this.root.append(h);
      h.addEventListener('pointerdown', e => {
        e.preventDefault();
        const app = this.app, sx0 = e.clientX, sy0 = e.clientY, x0 = s[kx], y0 = s[ky];
        let moved = false;
        h.setPointerCapture(e.pointerId);
        const move = ev => {
          if (!moved) { moved = true; this.dragging = true; app.beginChange(); }
          h.style.left = x0 * W + ox - 8 + (ev.clientX - sx0) + 'px'; h.style.top = y0 * H + oy - 8 + (ev.clientY - sy0) + 'px';
          s[kx] = x0 + (ev.clientX - sx0) / W; s[ky] = y0 + (ev.clientY - sy0) / H;
          app.changed({ light: true, keepInspector: true });
        };
        const up = () => { h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); this.dragging = false; if (moved) { app.endChange(); this.update(); } };
        h.addEventListener('pointermove', move); h.addEventListener('pointerup', up);
      });
    }
  }
}

/** A drawn outline's points cut down to the ones that shape it (Ramer–Douglas–Peucker, within tol), as a loop. */
export function simplify(pts, tol) {
  if (pts.length < 4) return pts;
  const dist = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy; if (!l) return Math.hypot(p[0] - a[0], p[1] - a[1]); const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
  const rdp = (list) => {
    if (list.length < 3) return list;
    let k = 0, d = 0;
    for (let i = 1; i < list.length - 1; i++) { const e = dist(list[i], list[0], list[list.length - 1]); if (e > d) { d = e; k = i; } }
    if (d <= tol) return [list[0], list[list.length - 1]];
    return [...rdp(list.slice(0, k + 1)).slice(0, -1), ...rdp(list.slice(k))];
  };
  // a loop: split at the point furthest from the start, so both halves have real ends
  let far = 0, fd = 0;
  for (let i = 1; i < pts.length; i++) { const e = Math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]); if (e > fd) { fd = e; far = i; } }
  const a = rdp(pts.slice(0, far + 1)), b = rdp([...pts.slice(far), pts[0]]);
  const out = [...a.slice(0, -1), ...b.slice(0, -1)];
  return out.length >= 3 ? out : pts;
}
