// (1.16) The frame guide: a faint green box on the viewer showing what a vertical (9:16), 4:5 or square version keeps
// of a wide project, with the rest dimmed, so clips can be moved and scaled to fit it while editing. Only on the
// screen: it's never in an export. Export › "What's inside the viewer's 9:16 guide" keeps exactly that box.
import { el, popMenu } from './ui.js';
import { FORMATS, guideCrop } from './lib/reframe.js';

const KEY = 'reel.frameGuide';
const NAMES = { vertical: '9:16', portrait: '4:5', square: '1:1' };
const get = () => { try { const v = localStorage.getItem(KEY); return v in NAMES ? v : null; } catch { return null; } };
const put = v => { try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch { /* fine */ } };

export class FrameGuide {
  constructor(app) {
    this.app = app;
    this.stage = document.getElementById('stage');
    this.canvas = document.getElementById('preview');
    this.kind = get();
    this.btn = el('button', { class: 'mk-toggle mk-guide', type: 'button', title: 'Frame guide: a faint green box on the picture showing what a vertical (9:16), 4:5 or square version keeps, to frame your clips for TikTok, Reels and Shorts. Only on screen, never exported. (⌥⌘G)',
      onclick: e => this.menu(e.currentTarget) }, el('span', { text: '▯' }));
    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.svg.setAttribute('class', 'frame-guide');
    this.stage.parentElement.append(this.btn);
    // the labelled button in the top bar, beside CLOSE: the same menu
    this.top = document.getElementById('btn-frame-guide');
    this.top?.addEventListener('click', e => this.menu(e.currentTarget));
    // under the selection handles (#overlay), over the picture
    this.stage.insertBefore(this.svg, document.getElementById('overlay'));
    this.last = '';
    this.loop = () => { this.draw(); this.raf = this.kind ? requestAnimationFrame(this.loop) : 0; };
    window.addEventListener('keydown', e => {
      if (e.metaKey && e.altKey && !e.shiftKey && e.code === 'KeyG') { e.preventDefault(); this.set(this.kind ? null : 'vertical'); }
    });
    this.set(this.kind);
  }

  menu(at) {
    const r = at.getBoundingClientRect();
    const item = (k, label) => [`${this.kind === k ? '✓ ' : '   '}${label}`, () => this.set(k)];
    popMenu(r.left > 260 ? r.left - 230 : r.left, r.bottom + 4, [
      item('vertical', '9:16 vertical: TikTok, Reels, Shorts'),
      item('portrait', '4:5 portrait: Instagram feed'),
      item('square', '1:1 square'),
      null,
      item(null, 'No guide'),
    ]);
  }

  set(k) {
    this.kind = k;
    put(k);
    this.btn.classList.toggle('lit', !!k);
    this.btn.querySelector('span').textContent = k ? NAMES[k] : '▯';
    if (this.top) { this.top.classList.toggle('amber', !!k); this.top.querySelector('.fg-word').textContent = k ? `${NAMES[k]} GUIDE ON` : 'FRAME GUIDE'; }
    this.last = '';
    cancelAnimationFrame(this.raf);
    if (k) this.loop(); else this.svg.replaceChildren();
  }

  /** The box over the picture where it is now (the viewer zooms and pans, so it's checked each frame while on). */
  draw() {
    const doc = this.app.doc;
    if (!this.kind || !doc) { if (this.last) { this.svg.replaceChildren(); this.last = ''; } return; }
    const cr = this.canvas.getBoundingClientRect(), sr = this.stage.getBoundingClientRect();
    const g = guideCrop(doc.canvas, FORMATS[this.kind]);
    const sig = [cr.left - sr.left, cr.top - sr.top, cr.width, cr.height, sr.width, sr.height, g.x, g.y, g.w, g.h, this.kind].map(v => typeof v === 'number' ? v.toFixed(1) : v).join();
    if (sig === this.last) return;
    this.last = sig;
    const { width: SW, height: SH } = sr;
    this.svg.setAttribute('viewBox', `0 0 ${SW} ${SH}`);
    const x = cr.left - sr.left + g.x * cr.width, y = cr.top - sr.top + g.y * cr.height, w = g.w * cr.width, h = g.h * cr.height;
    const px = cr.left - sr.left, py = cr.top - sr.top;
    const ns = 'http://www.w3.org/2000/svg', mk = (tag, a) => { const n = document.createElementNS(ns, tag); for (const [k, v] of Object.entries(a)) n.setAttribute(k, v); return n; };
    // the picture outside the box dimmed a little, the box's edge a faint green line, its name in the corner
    const dim = mk('path', { class: 'fg-dim', 'fill-rule': 'evenodd', d: `M${px} ${py}h${cr.width}v${cr.height}h${-cr.width}z M${x} ${y}v${h}h${w}v${-h}z` });
    const box = mk('rect', { class: 'fg-box', x: x + 0.5, y: y + 0.5, width: Math.max(0, w - 1), height: Math.max(0, h - 1) });
    const label = mk('text', { class: 'fg-label', x: x + 8, y: y + 18 });
    label.textContent = `${NAMES[this.kind]} · ${FORMATS[this.kind].label.split(' — ')[1] || FORMATS[this.kind].label}`;
    this.svg.replaceChildren(dim, box, label);
  }
}
