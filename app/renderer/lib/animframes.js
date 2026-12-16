// (1.21) Animations made as web pages (a HyperFrames scene: HTML, CSS, a paused animation timeline), rendered by Reel
// once into a picture a frame (see main.js, anim:import), kept in the project's Animations folder. On the timeline
// each is a graphic (element kind 'htmlAnim') that shows the frame for its moment; the picture keeps the scene's
// see-through parts, so it sits over the video like any other graphic.
//
// Frames are loaded as they're needed, a few ahead, and only a handful are kept (a 4K frame is 33 MB once decoded).

/** The frame an animation shows at t seconds into its clip: the last one held after its end (or round again). */
export function animFrame(e, t) {
  const n = Math.max(0, e?.count | 0);
  if (!n) return 0;
  let i = Math.floor(Math.max(0, t) * (e.fps || 30) + 1e-6);
  if (e.loop) i %= n;
  return Math.min(n - 1, i);
}
/** A frame's name in its folder, and the key graphics ask for it by. */
export const animFile = i => String(i + 1).padStart(5, '0') + '.png';
export const animKey = (id, i) => `anim:${id}:${i}`;
export const animUrl = (token, id, i) => `app://reel/a/${token}/${id}/${animFile(i)}`;
/** id and frame number from a key, or null. */
export function parseAnimKey(key) {
  const m = /^anim:(anim-[a-z0-9]{6,24}):(\d{1,6})$/.exec(String(key || ''));
  return m ? { id: m[1], i: +m[2] } : null;
}
/** The animation clips playing at time t, each with the frame it shows. */
export function animsAt(doc, t) {
  const out = [];
  for (const c of doc?.clips || []) {
    const e = c.type === 'element' && !c.disabled ? c.element : null;
    if (!e || e.kind !== 'htmlAnim' || !e.animId || t < c.start || t >= c.start + c.duration) continue;
    out.push({ clip: c, id: e.animId, i: animFrame(e, t - c.start) });
  }
  return out;
}

/**
 * Loaded frames. load(id, i) → a picture (or a promise of one). get(key) answers at once: the frame if it's here,
 * else the nearest earlier one of the same animation that is (so playback shows the last frame, not a blank, while
 * the next loads). want() loads in the background; ensure() waits (export: every frame exactly).
 */
export class FrameCache {
  constructor(load, { keep = 48, ahead = 10, close = null } = {}) {
    this.load = load; this.keep = keep; this.ahead = ahead; this.close = close;
    this.ready = new Map(); this.busy = new Map(); this.onLoad = null;
  }
  _put(key, pic) {
    this.ready.delete(key); this.ready.set(key, pic);
    while (this.ready.size > this.keep) { const [k, v] = this.ready.entries().next().value; this.ready.delete(k); this.close?.(v); }
  }
  _fetch(id, i) {
    const key = animKey(id, i);
    if (this.ready.has(key)) return Promise.resolve(this.ready.get(key));
    if (this.busy.has(key)) return this.busy.get(key);
    const p = Promise.resolve().then(() => this.load(id, i)).then(pic => { this.busy.delete(key); if (pic) { this._put(key, pic); this.onLoad?.(key); } return pic || null; },
      () => { this.busy.delete(key); return null; });
    this.busy.set(key, p);
    return p;
  }
  /** Start loading frame i and the few after it (up to count). */
  want(id, i, count = Infinity) { for (let k = i; k < Math.min(count, i + this.ahead); k++) this._fetch(id, k); }
  /** The frame now, or the nearest earlier one here. */
  get(key, count = Infinity) {
    const a = parseAnimKey(key); if (!a) return null;
    const hit = this.ready.get(key);
    this.want(a.id, a.i, count);
    if (hit) { this.ready.delete(key); this.ready.set(key, hit); return hit; } // (kept as the newest)
    for (let k = a.i - 1; k >= Math.max(0, a.i - 30); k--) { const p = this.ready.get(animKey(a.id, k)); if (p) return p; }
    return null;
  }
  /** Wait for these frames (export). */
  ensure(list) { return Promise.all(list.map(({ id, i }) => this._fetch(id, i))); }
  clear() { for (const v of this.ready.values()) this.close?.(v); this.ready.clear(); this.busy.clear(); }
}
