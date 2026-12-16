// How each clip plays into the export's sound, worked out once for the whole export: where it starts and ends
// (in output samples, crossfade handles included), where its source starts, its speed, and its gain and pan as
// an envelope sampled every 256 output samples (volume, fades, keyframes, track automation, mute and solo, all
// from model.js). The export worker mixes from it, and so does the Rust core (native/reel-core/src/mix.rs), so
// the two give the same sound. Pure functions.
import { sourceTime, gainAt, panAt, panGains, spanStart, spanEnd, mediaById, duration as docDuration } from '../model.js';
import { FX_TYPES, FxChain } from './trackfx.js';
import { clickSample, clickTimes } from './click.js';
import { MasterChain } from './master.js';

export const SEG = 256;

/**
 * The plan for clip c in an export from `start` seconds lasting `total` output samples at `rate`.
 * null if it isn't heard in that range. For clips played at a plain speed (no time map, no kept pitch).
 */
export function clipPlan(doc, c, start, total, rate) {
  const first = Math.max(0, Math.ceil((spanStart(c) - start) * rate));
  const last = Math.min(total, Math.floor((spanEnd(c) - start) * rate));
  if (!(last > first)) return null;
  const segs = Math.ceil((last - first) / SEG);
  const env = new Float32Array((segs + 2) * 2); // [L gain, R gain] per point (one spare so u = 1 reads a point)
  for (let m = 0; m <= segs + 1; m++) {
    const lt = start + Math.min(last, first + m * SEG) / rate - c.start;
    const g = gainAt(doc, c, lt), [pl, pr] = panGains(panAt(doc, c, lt));
    env[m * 2] = g * pl; env[m * 2 + 1] = g * pr;
  }
  return { first, last, s0: sourceTime(c, start + first / rate), speed: c.speed || 1, env };
}

/**
 * One effect of a chain as the numbers reel-core takes (src/fx.rs Unit::new): its type number, then what its update()
 * worked out (coefficients, smoothing constants, sizes), read from the very object the JavaScript export runs.
 */
const FX_KIND = { eq: 0, comp: 1, deess: 2, gate: 3, reverb: 4, delay: 5, limiter: 6, level: 7, gain: 8, declick: 9 };
const bqNumbers = b => [b.flat ? 1 : 0, b.b[0], b.b[1], b.b[2], b.a[0], b.a[1]];
export function fxUnitNumbers(u) {
  const f = u.fx, p = f.p || {};
  switch (u.type) {
    case 'eq': return [FX_KIND.eq, [f.hpOn ? 1 : 0, ...f.f.flatMap(bqNumbers)]];
    case 'comp': return [FX_KIND.comp, [p.threshold, p.ratio, f.at, f.rel, f.mk]];
    case 'deess': return [FX_KIND.deess, [...bqNumbers(f.bp), f.at, f.rel, p.threshold, p.amount]];
    case 'gate': return [FX_KIND.gate, [f.at, f.rel, f.floor, f.lvc, f.thr]];
    case 'reverb': return [FX_KIND.reverb, [...f.c[0].map(c => c.buf.length), ...f.c[1].map(c => c.buf.length), ...f.a[0].map(a => a.buf.length), ...f.a[1].map(a => a.buf.length), f.fb, f.damp, p.mix, p.width ?? 1]];
    case 'delay': return [FX_KIND.delay, [f.buf[0].length, f.n, p.feedback, p.mix]];
    case 'limiter': return [FX_KIND.limiter, [f.ceil, f.rel]];
    case 'level': return [FX_KIND.level, [f.ms, f.target, f.boost, f.cut, f.gate, f.k]];
    case 'gain': return [FX_KIND.gain, [f.g, f.mono ? 1 : 0]];
    case 'declick': return [FX_KIND.declick, [f.thr, f.len]];
    default: throw new Error(`no core version of ${u.type}`);
  }
}

/**
 * The built-in master as the numbers reel-core takes (src/master.rs Master::new), worked out by the very MasterChain
 * the JavaScript export runs: input gains, tape EQ, tone bands, filters, compressor constants and make-up, spread, fader.
 */
export function masterNumbers(settings, rate) {
  const mc = new MasterChain(settings, rate), s = mc.s, c = s.comp, g = db => Math.pow(10, db / 20);
  const bq = b => [b.b0, b.b1, b.b2, b.a1, b.a2], list = arr => [arr.length, ...arr.flatMap(bq)];
  const ig = g(s.input.gain), bal = s.input.balance;
  const tape = s.input.tape !== 'flat';
  const ORDER = { tone: 0, comp: 1, filter: 2 }, order = (s.order || ['tone', 'comp', 'filter']).map(m => ORDER[m]).filter(x => x != null);
  return [
    ig * g(-bal / 2) * (s.input.polarityL ? -1 : 1), ig * g(bal / 2) * (s.input.polarityR ? -1 : 1), s.input.swap ? 1 : 0,
    tape ? 1 : 0, ...(tape ? [...bq(mc.tapeLo), ...bq(mc.tapeHi)] : []),
    order.length, ...order,
    s.tone.on ? 1 : 0, ...list(mc.toneF.filter(b => b.on).map(b => b.f)),
    s.filter.on ? 1 : 0, ...list(mc.hp || []), ...list(mc.pres ? [mc.pres] : []), ...list(mc.lp || []),
    s.comp.on ? 1 : 0, ...list(mc.scHp || []),
    mc.atk, mc.rel, c.type === 'limit' ? 2 : c.type === 'original' ? 1 : 0, Math.max(1, Math.min(100, c.ratio)) / 100,
    g(mc.curve(-14) * 0.6 + (c.makeup || 0)), Math.max(0, Math.min(1, c.mix ?? 1)), c.type === 'original' ? 1.25 : c.type === 'limit' ? 1.4 : 1,
    g(s.output.spread), g(s.output.gain),
    // the de-click (1.15): on, then its threshold and longest click (as fxUnitNumbers sends a track's)
    ...(mc.dc ? [1, mc.dc.thr, mc.dc.len] : [0]),
  ];
}

/** lib/stretch.js's window (the same numbers, so the core uses exactly them). */
export function stretchWindow(rate) {
  const N = Math.max(64, 2 * Math.round((0.04 * rate) / 2)), win = new Float32Array(N);
  for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N);
  return win;
}
/**
 * A clip that keeps its pitch, as export-worker.js plays it: its sound from `in` for duration × speed seconds,
 * stretched, then added block by block (`block` frames), its gain and pan read at the block's first sample and every
 * 256 after: those reads, as (output frame, gain, left, right). Null when it isn't heard in the export.
 */
export function stretchPlan(doc, c, start, total, rate, block) {
  const cs = spanStart(c), ce = spanEnd(c);
  if (!(ce > start) || !((cs - start) * rate < total)) return null;
  const gains = [];
  for (let pos = Math.max(0, Math.floor(((cs - start) * rate) / block) * block - block); pos < total; pos += block) {
    const t0 = start + pos / rate;
    if (cs >= t0 + block / rate + 1) continue;
    if (ce <= t0) break;
    const firstOut = Math.max(0, Math.ceil((cs - t0) * rate)), lastOut = Math.min(block, Math.floor((ce - t0) * rate));
    for (let i = firstOut; i < lastOut; i += 256) {
      const lt = t0 + i / rate - c.start, g = gainAt(doc, c, lt), [pl, pr] = panGains(panAt(doc, c, lt));
      gains.push([pos + i, g, pl, pr]);
    }
  }
  if (!gains.length) return null;
  // a time map (Elastic Wave, a retime curve): the source is read along it, pitch kept or like tape (export-worker.js)
  if (c.retime) return { in: c.in || 0, srcLen: c.retime[c.retime.length - 1].s, speed: c.speed || 1, cs, ce, start: c.start, gains,
    map: { tape: c.audio?.keepPitch === false, dur: c.duration, pts: c.retime.map(p => [p.t, p.s]) } };
  return { in: c.in || 0, srcLen: c.duration * (c.speed || 1), speed: c.speed || 1, cs, ce, start: c.start, gains };
}

/** The source position (in source samples, fractional) heard at output sample j. */
export const sourcePos = (p, j, rate, srcRate) => (p.s0 + (j - p.first) * (p.speed / rate)) * srcRate;

/** The source samples output samples j0 … j0 + n − 1 need: [from, to). */
export function sourceRange(p, j0, n, rate, srcRate) {
  const a = Math.max(j0, p.first), b = Math.min(j0 + n, p.last);
  if (b <= a) return null;
  return [Math.floor(sourcePos(p, a, rate, srcRate)) - 1, Math.floor(sourcePos(p, b - 1, rate, srcRate)) + 3];
}

/**
 * Adds the clip's sound for output samples j0 … j0 + n − 1 into L and R (Float32Arrays of n). `pcm` holds source
 * channels from source sample `from` on (one or two used: mono plays on both sides); outside it counts as silence.
 * Catmull-Rom interpolation between source samples; the gain envelope interpolated between its points.
 */
export function mixClip(L, R, j0, n, p, pcm, from, rate, srcRate) {
  const a0 = Math.max(j0, p.first), b0 = Math.min(j0 + n, p.last);
  const A = pcm[0], B = pcm.length > 1 ? pcm[1] : pcm[0], stereo = pcm.length > 1, len = A.length;
  const at = (x, k) => { const i = k - from; return i >= 0 && i < len ? x[i] : 0; };
  const env = p.env;
  for (let j = a0; j < b0; j++) {
    const pos = sourcePos(p, j, rate, srcRate), k = Math.floor(pos), f = pos - k;
    const q = (j - p.first) / SEG, m = Math.floor(q), u = q - m;
    const gl = env[m * 2] + (env[m * 2 + 2] - env[m * 2]) * u, gr = env[m * 2 + 1] + (env[m * 2 + 3] - env[m * 2 + 1]) * u;
    const p0 = at(A, k - 1), p1 = at(A, k), p2 = at(A, k + 1), p3 = at(A, k + 2);
    const l = p1 + 0.5 * f * (p2 - p0 + f * (2 * p0 - 5 * p1 + 4 * p2 - p3 + f * (3 * (p1 - p2) + p3 - p0)));
    let r = l;
    if (stereo) { const q0 = at(B, k - 1), q1 = at(B, k), q2 = at(B, k + 1), q3 = at(B, k + 2); r = q1 + 0.5 * f * (q2 - q0 + f * (2 * q0 - 5 * q1 + 4 * q2 - q3 + f * (3 * (q1 - q2) + q3 - q0))); }
    L[j - j0] += l * gl; R[j - j0] += r * gr;
  }
}

/** The export's gentle limit above 0.9 (sound-only and unmastered exports). */
export function softClip(L, R) {
  for (let i = 0; i < L.length; i++) {
    const l = L[i], r = R[i];
    L[i] = Math.abs(l) > 0.9 ? Math.sign(l) * (0.9 + 0.1 * Math.tanh((Math.abs(l) - 0.9) / 0.1)) : l;
    R[i] = Math.abs(r) > 0.9 ? Math.sign(r) * (0.9 + 0.1 * Math.tanh((Math.abs(r) - 0.9) / 0.1)) : r;
  }
}

/** A 24-bit sample, as the WAV export writes it. */
export const pcm24 = v => Math.max(-8388608, Math.min(8388607, Math.round(Math.max(-1, Math.min(1, v)) * 8388607)));

/**
 * A sound-only export for the Rust core: { job } with { rate, total, mixGain, soft, codec, bitrate, sources (media
 * file names), plans }, or { why } when the project uses something only the JavaScript export does so far (click
 * sounds not yet loaded).
 */
export function exportMixJob(doc, from, to, { codec, bitrate, rate = 48000, loudness = null, ceiling = -1, cursors = null, stretchMax = 600, master = null }) {
  const start = Math.max(0, from || 0), end = Math.min(docDuration(doc), to || Infinity);
  if (!(end > start)) return { why: 'nothing to export' };
  const used = doc.clips.filter(c => c.type === 'media' && !c.disabled && spanStart(c) < end && spanEnd(c) > start);
  const heard = used.filter(c => { const m = mediaById(doc, c.media); return m && (m.hasAudio || m.kind === 'audio') && !(c.audio && c.audio.mute); });
  // track effects (EQ, compressor, reverb…): each track with any on gets its own chain, as in export-worker.js
  const fxTracks = doc.tracks.filter(t => (t.fx || []).some(f => !f.off) && heard.some(c => c.track === t.id)).map(t => t.id);
  const chainNumbers = list => new FxChain(rate).setup(list).units.filter(u => !u.off).map(fxUnitNumbers);
  // the mix bus: just limiters (every project has one) go the simple way; anything more as a full chain
  const bus = (doc.mixFx || []).filter(f => f && !f.off);
  const busChain = bus.some(f => f.type !== 'limiter') ? chainNumbers(doc.mixFx || []) : null;
  // the limiter's numbers worked out here exactly as trackfx.js does, so both sides use the very same values
  const limiters = busChain ? [] : bus.map(f => { const p = { ...FX_TYPES.limiter.defaults, ...(f.params || {}) }; return { ceil: 10 ** (p.ceiling / 20), rel: Math.exp(-1 / Math.max(1, (p.release / 1000) * rate)) }; });
  // sped-up or slowed clips that keep their pitch, and clips with a time map (as export-worker.js: only up to
  // stretchMax seconds long; longer ones play like tape at their plain speed there, so here too)
  // (1.12) and clips with their pitch moved (semitones): the same way, then shifted (reel-core 1.18's pitch section)
  const pitchOf = c => { const v = Number(c.audio?.pitch) || 0; return Math.abs(v) > 0.01 ? Math.max(-24, Math.min(24, v)) : 0; };
  const keepsPitch = c => ((c.speed || 1) !== 1 && c.audio?.keepPitch !== false || !!c.retime || !!pitchOf(c)) && c.duration <= stretchMax;
  // click sounds: the presses recorded with the screen (cursors: media id → its cursor file, loaded by the caller)
  const clickers = used.filter(c => c.cursor?.clickSound > 0 && !c.audio?.mute);
  if (clickers.some(c => !cursors?.get(c.media)?.clicks)) return { why: 'click sounds' };
  const total = Math.floor((end - start) * rate), sources = [], index = new Map(), plans = [], stretched = [], order = [], plannedClips = [], stretchedClips = [];
  const block = loudness == null && !(master && master.on) ? 1024 : 8192; // export-worker.js's block (its mix pass for mastering: 8192)
  const srcOf = file => { if (!index.has(file)) { index.set(file, sources.length); sources.push(file); } return index.get(file); };
  for (const c of heard) {
    const m = mediaById(doc, c.media), file = c.fx && c.fx.file && !c.fx.bypass ? c.fx.file : m.file;
    if (keepsPitch(c)) {
      const s = stretchPlan(doc, c, start, total, rate, block);
      if (s) { order.push(['s', stretched.length]); stretched.push({ src: srcOf(file), ...s, pitch: pitchOf(c), tapePlain: !c.retime && c.audio?.keepPitch === false && (c.speed || 1) !== 1, dur: c.duration }); stretchedClips.push(c); }
      continue;
    }
    const p = clipPlan(doc, c, start, total, rate);
    if (!p) continue;
    order.push(['p', plans.length]);
    plans.push({ src: srcOf(file), ...p }); plannedClips.push(c);
  }
  // a loudness target: the core measures the mix and turns it to the target, then the true-peak limiter (instead of
  // the soft limit), with the very numbers the JavaScript master path uses (lib/master.js, export-worker.js)
  // the built-in master (when it's on) runs on the mix before that, as the JavaScript's mix pass does; with it on and no
  // loudness target, the true-peak limiter still holds the ceiling (export-worker.js master path)
  const mastered = master && master.on ? masterNumbers(master, rate) : null;
  const loud = loudness == null && !mastered ? null : { target: loudness, ceil: Math.pow(10, (ceiling ?? -1) / 20), rel: Math.exp(-1 / (0.08 * rate)), look: Math.round(rate * 0.0015), measure: Math.round((end - start) * rate), master: mastered };
  // export-worker.js adds them block by block (1024 frames; 8192 in the mix pass that's measured for loudness)
  const clicks = clickers.length ? { start, block: loud ? 8192 : 1024, wave: clickSample(rate), clips: clickers.map(c => {
    const m = mediaById(doc, c.media), data = cursors.get(c.media);
    return { start: c.start, in: c.in || 0, speed: c.speed || 1, end: c.start + c.duration, offset: m?.cursorOffset || 0, gain: c.cursor.clickSound,
      ms: Float64Array.from(clickTimes(c, data, m?.cursorOffset || 0)) };
  }) } : null;
  // time maps (reel-core 1.1) come after the effects section: a job with maps but no effects gets an empty one
  const mapped = stretched.some(x => x.map), pitched = stretched.some(x => x.pitch);
  // the pitch section (1.18) comes after the time maps, which come after the effects: those go along (empty) with it
  const fx = fxTracks.length || busChain || mapped || pitched ? { chains: fxTracks.map(id => chainNumbers(doc.tracks.find(t => t.id === id).fx)), bus: busChain,
    chainOf: order.map(([k, i]) => fxTracks.indexOf((k === 'p' ? plannedClips : stretchedClips)[i].track)) } : null;
  const stretch = stretched.length || fx ? { win: stretchWindow(rate), tol: Math.round(0.008 * rate), clips: stretched, order: order.map(([k, i]) => (k === 'p' ? i : plans.length + i)) } : null;
  return { job: { rate, total, mixGain: doc.mixGain ? 10 ** (doc.mixGain / 20) : 1, limiters, soft: !loud, codec, bitrate, sources, plans, ...(loud ? { loud } : {}),
    ...(clicks || stretch ? { clicks: clicks || { start, block, wave: new Float32Array(0), clips: [] } } : {}), ...(stretch ? { stretch } : {}), ...(fx ? { fx } : {}),
    ...(mapped || pitched ? { maps: stretched.map(x => x.map || null) } : {}),
    ...(pitched ? { pitch: stretched.map(x => ({ semis: x.pitch, tape: x.tapePlain, dur: x.dur })) } : {}) } };
}
