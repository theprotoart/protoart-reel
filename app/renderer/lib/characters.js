// (1.12) Characters for talking-head videos: placing a pose in its corner, swapping it for another in the same place,
// and turning pointing poses to face the middle (where the screen is). Pure functions over the document; the panel
// is characters.js.
import { uid, split, DEFAULT_PROPS } from '../model.js';

/** The categories, in the order the panel shows them. */
export const CHAR_CATS = [
  ['pointing', 'Pointing'], ['happy', 'Happy'], ['thumbs-up', 'Thumbs up'], ['thinking', 'Thinking'], ['explaining', 'Explaining'],
  ['confused', 'Confused'], ['surprised', 'Surprised'], ['frustrated', 'Frustrated'], ['cool', 'Cool'], ['stop', 'Stop'], ['shh', 'Shh'],
  ['come-here', 'Come here'], ['working', 'Working'], ['bye', 'Hi & bye'], ['talking', 'Talking'], ['counting', 'Counting'],
  ['holding', 'Holding up'], ['subscribe', 'Like & subscribe'], ['peeking', 'Peeking'], ['sad', 'Sad'], ['love', 'Love'], ['bored', 'Bored'],
];
/** Which way a pointing pose points (as drawn), and the panel's direction filters. Left and right are one filter:
 * a pose pointing the wrong way is flipped to point at the middle. */
export const CHAR_POINT = [['left', '←'], ['up-left', '↖'], ['up', '↑'], ['up-right', '↗'], ['right', '→'], ['down-left', '↙'], ['down', '↓'], ['down-right', '↘'], ['at-you', 'At you'], ['behind', 'Behind']];
export const POINT_FILTERS = [
  ['side', '← → At the screen', ['left', 'right']], ['up-side', '↖ ↗ Up & across', ['up-left', 'up-right']], ['up', '↑ Up', ['up']],
  ['down-side', '↙ ↘ Down & across', ['down-left', 'down-right']], ['down', '↓ Down', ['down']], ['at-you', '◉ At you', ['at-you']], ['behind', 'Behind', ['behind']],
];

/** How much bigger a whole-body pose (sitting, crouching) is drawn, so the head stays about the same size. */
// (size: how big this one's drawn, when its picture is cropped tighter or looser than most; whole-body ones without
// a size are 1.3)
export const poseSize = pose => (pose && Number(pose.size) > 0 ? Math.min(3, Math.max(0.3, Number(pose.size))) : pose && pose.full ? 1.3 : 1);
/** Height of a half-body pose, as a part of the frame's height (and at most half the frame's width). */
export const CHAR_HEIGHT = 0.46;
const MARGIN = 0.015;

/** The size and place of a pose standing in a bottom corner: { x, y, scale } (props). */
/** Where along the bottom the character stands. */
export const CHAR_SIDES = { left: ['◧ Left'], center: ['▣ Centre'], right: ['◨ Right'] };

export function placeProps(canvas, media, pose, side = 'right') {
  // (1.12) a pose peeking in from one side (edge: 'left' | 'right') stands flush against that side, whatever was asked
  const edge = pose && (pose.edge === 'left' || pose.edge === 'right') ? pose.edge : null;
  if (edge) side = edge;
  const W = canvas.width, H = canvas.height, w = media.width || 1000, h = media.height || 1000;
  const fit = Math.min(W / w, H / h);
  const targetH = Math.min(H * CHAR_HEIGHT, (W * 0.5) * (h / w)) * poseSize(pose);
  const scale = targetH / (h * fit), pw = w * fit * scale;
  const mg = edge ? 0 : MARGIN;
  const cx = side === 'left' ? W * mg + pw / 2 : side === 'center' ? W / 2 : W * (1 - mg) - pw / 2;
  return { x: cx / W, y: (H - targetH / 2) / H, scale };
}

/** Where a character clip stands now: its side, its outer edge and its bottom (in pixels), and its height. */
export function standing(canvas, media, props) {
  const W = canvas.width, H = canvas.height, w = media.width || 1000, h = media.height || 1000;
  const fit = Math.min(W / w, H / h), pw = w * fit * props.scale, ph = h * fit * props.scale;
  const cx = props.x * W, cy = props.y * H;
  // in the middle (within 6% of it), or else the frame edge it's nearer
  const side = Math.abs(cx - W / 2) < W * 0.06 ? 'center' : W - (cx + pw / 2) <= cx - pw / 2 ? 'right' : 'left';
  return { side, edge: side === 'right' ? cx + pw / 2 : side === 'center' ? cx : cx - pw / 2, bottom: cy + ph / 2, height: ph };
}

/** A new pose in the same place as the one it replaces: the same side, outer edge and bottom; the head the same size. */
export function swapProps(canvas, oldMedia, oldPose, props, media, pose) {
  const W = canvas.width, H = canvas.height, w = media.width || 1000, h = media.height || 1000;
  const s = standing(canvas, oldMedia, props);
  const fit = Math.min(W / w, H / h), ph = s.height * poseSize(pose) / poseSize(oldPose);
  const scale = ph / (h * fit), pw = w * fit * scale;
  let cx = s.side === 'right' ? s.edge - pw / 2 : s.side === 'center' ? s.edge : s.edge + pw / 2;
  // (1.12) a pose peeking in from one side goes flush against it
  if (pose && pose.edge === 'left') cx = pw / 2; else if (pose && pose.edge === 'right') cx = W - pw / 2;
  return { x: cx / W, y: (s.bottom - ph / 2) / H, scale };
}

/** Whether a pose should be flipped to point at the middle, from where it stands. Null for poses that don't point
 * sideways (they're left as they are). */
export function facesMiddle(pose, side) {
  const p = pose && pose.point;
  if (!p || !/left|right/.test(p) || side === 'center') return null; // in the middle: as drawn
  return side === 'right' ? /right/.test(p) : /left/.test(p);
}

/** The pose a media item is (its character and pose, kept on it when it came from a character). */
export const poseOfMedia = m => (m && m.charPose ? { id: m.charPose, full: !!m.charFull, size: m.charSize || undefined, point: m.charPoint || undefined, edge: m.charEdge || undefined } : null);
const isChar = (doc, c) => c && c.type === 'media' && !!doc.media.find(m => m.id === c.media)?.charPose;

/**
 * Puts a pose (its media already in doc) into the video at time t:
 * - a character clip selected: that clip becomes the new pose (swap);
 * - a character showing at t: from t on it's the new pose (cut there; at its very start the whole clip changes);
 * - otherwise a new clip on the Character track (made at the top), standing at the bottom (on side: left, center or
 *   right), until the
 *   next character clip (or 4 s).
 * Returns { mode: 'swap' | 'from-here' | 'new', clip }.
 */
export function putPose(doc, media, pose, t, selectedIds = [], { side = 'right' } = {}) {
  const sel = selectedIds.length === 1 ? doc.clips.find(c => c.id === selectedIds[0]) : null;
  let target = isChar(doc, sel) && !sel.locked ? sel : null, mode = 'swap';
  if (!target) {
    const now = doc.clips.filter(c => isChar(doc, c) && !c.locked && c.start <= t + 1e-6 && t < c.start + c.duration - 1e-6);
    const top = now.sort((a, b) => doc.tracks.findIndex(k => k.id === a.track) - doc.tracks.findIndex(k => k.id === b.track))[0];
    if (top) {
      if (t > top.start + 0.05) { const [id] = split(doc, t, [top.id]); target = doc.clips.find(c => c.id === id) || top; mode = 'from-here'; }
      else target = top;
    }
  }
  if (target) {
    const old = doc.media.find(m => m.id === target.media);
    const side = standing(doc.canvas, old, target.props).side; // the side it stood on (a wide pose can reach past the middle)
    const pr = swapProps(doc.canvas, old, poseOfMedia(old), target.props, media, pose);
    target.media = media.id;
    target.name = media.name;
    Object.assign(target.props, pr, { crop: [0, 0, 0, 0] });
    const f = facesMiddle(pose, side);
    if (f != null) { if (f) target.flipX = true; else delete target.flipX; target.charFlip = true; }
    else if (target.charFlip) { delete target.flipX; delete target.charFlip; } // the last pose was turned only to point
    return { mode, clip: target };
  }
  // a new one, on a Character track: the first one free there (one made at the top if there's none: it shows over
  // everything). (1.12) It lasts as long as the picture under it: to the end of the clip showing at the playhead on
  // the tracks below (else 4 s), and never into the next pose on its track.
  const under = doc.clips.filter(c => !doc.tracks.find(k => k.id === c.track)?.character && !doc.tracks.find(k => k.id === c.track)?.hidden
    && !c.disabled && !c.audioOnly && c.type !== 'draw' && c.start <= t + 1e-6 && t < c.start + c.duration - 0.05
    && (c.type !== 'media' || ['video', 'image'].includes(doc.media.find(m => m.id === c.media)?.kind)))
    .sort((a, b) => doc.tracks.findIndex(k => k.id === a.track) - doc.tracks.findIndex(k => k.id === b.track))[0];
  let end = under ? under.start + under.duration : t + 4;
  const freeOn = tr => { const nx = doc.clips.filter(c => c.track === tr.id && c.start > t + 0.05).sort((a, b) => a.start - b.start)[0]; const e = Math.min(end, nx ? nx.start : Infinity); return doc.clips.some(c => c.track === tr.id && c.start < e && c.start + c.duration > t + 1e-6) ? null : e; };
  let track = null;
  for (const tr of doc.tracks) if (tr.character && !tr.locked) { const e = freeOn(tr); if (e != null) { track = tr; end = e; break; } }
  if (!track) { track = { id: uid('t'), name: 'Character', character: true }; doc.tracks.unshift(track); }
  const c = {
    id: uid('c'), type: 'media', media: media.id, track: track.id, start: Math.max(0, t), in: 0, duration: Math.max(0.5, end - t), speed: 1,
    props: { ...DEFAULT_PROPS, crop: [0, 0, 0, 0], ...placeProps(doc.canvas, media, pose, side) }, actions: [],
    audio: { volume: 1, pan: 0, fadeIn: 0, fadeOut: 0, mute: false, voice: false, duck: 0 },
    transIn: { type: 'none', dur: 0.5 }, transOut: { type: 'none', dur: 0.5 }, name: media.name,
  };
  const f = facesMiddle(pose, pose && (pose.edge === 'left' || pose.edge === 'right') ? pose.edge : side);
  if (f) { c.flipX = true; c.charFlip = true; } else if (f === false) c.charFlip = true;
  doc.clips.push(c);
  return { mode: 'new', clip: c };
}

// ------------------------------------------------------------------ Auto Edit: poses that follow what's said
/** How often Auto Edit changes the pose: off, calm (about every 6 s) or lively (about every 3 s). */
export const CHAR_LEVELS = { off: ['Off'], calm: ['Calm'], lively: ['Lively'] };
const PACE = { calm: [4, 9], lively: [2.2, 5] }; // shortest and longest a pose stays, in seconds

// what's said → the kind of pose (first match wins); `name` picks a pose by its name when the pack has one
const RULES = [
  { re: /\b(subscribe|like (this|the) video|hit (the )?like|smash (that|the) like|leave a like|thumbs up)\b/i, cats: ['subscribe'] },
  { re: /\b(thanks? (you )?for watching|see you (next|soon|in the next)|bye|that'?s (it|all) for (today|now))\b/i, cats: ['bye', 'subscribe'], end: true },
  { re: /\b(hey|hi|hello|welcome|what'?s up)\b/i, name: /walk-in|wave/, cats: ['bye'], start: true },
  { re: /\b(step|number|tip)\s+(one|1)\b|\bfirst(ly)?,?\b/i, name: /count-1\b/, cats: ['counting'] },
  { re: /\b(step|number|tip)\s+(two|2)\b|\bsecond(ly)?,?\b/i, name: /count-2\b/, cats: ['counting'] },
  { re: /\b(step|number|tip)\s+(three|3)\b|\bthird(ly)?,?\b/i, name: /count-3\b/, cats: ['counting'] },
  { re: /\b(step|number|tip)\s+(four|4)\b|\bfourth(ly)?,?\b/i, name: /count-4\b/, cats: ['counting'] },
  { re: /\b(secret|shh+|between you and me|don'?t tell)\b/i, cats: ['shh'] },
  { re: /\b(stop|wait|hold on|careful|warning|don'?t do)\b/i, cats: ['stop'] },
  { re: /\b(idea|genius|here'?s the trick|pro tip|lightbulb)\b/i, name: /idea/, cats: ['surprised', 'thinking'] },
  { re: /\b(wow|whoa|amazing|incredible|insane|crazy|no way|unbelievable|mind.?blown)\b/i, cats: ['surprised'] },
  { re: /\b(problem|error|bug|broken|broke|annoying|frustrat\w*|ugh|hate|wrong|fail(ed|s)?|crash(ed)?)\b/i, cats: ['frustrated'] },
  { re: /\b(unfortunately|sadly|sorry|disappoint\w*|miss(ed)?)\b/i, cats: ['sad', 'confused'] },
  { re: /\b(boring|bored|sleepy|tired|takes? (forever|a while))\b/i, cats: ['bored'] },
  { re: /\b(love|thank(s| you)|appreciate|grateful)\b/i, cats: ['love'] },
  { re: /\b(look( at| here)?|see (this|here|that)|right here|over here|click|tap|press|this (button|one|bit|part)|notice|check (this|it) out|watch)\b/i, cats: ['pointing'], point: true },
  { re: /\b(laptop|computer|coding|code|typing|type)\b/i, cats: ['working'] },
  { re: /\?\s*$|\b(why|how come|what if|wonder|think about|guess)\b/i, cats: ['thinking', 'confused'] },
  { re: /\b(awesome|great|nice|perfect|easy|cool|love it|done|works?|yes)\b/i, cats: ['happy', 'thumbs-up'] },
];
const SCREEN = ['left', 'right', 'up-left', 'up-right', 'down-left', 'down-right']; // turned to the middle, at the screen

/**
 * Which pose goes where, from the words (timeline times: { text, t, end }): one stretch per sentence (long ones
 * split, short ones joined), from the first word to the last, each a pose that fits what's said in it (pointing when
 * "look here", counting at "step two", surprised at "wow"…) or else a talking one, never the same pose twice in a row.
 * Returns [{ t0, t1, pose }].
 */
export function planPoses(words, poses, { pace = 'calm', total = Infinity, side = 'right' } = {}) {
  const [minD, maxD] = PACE[pace] || PACE.calm;
  const list = (poses || []).filter(q => q && q.id && !q.edge); // (peeking poses need their edge: left out)
  if (!words?.length || !list.length) return [];
  // sentences: break at a sentence's end or a pause, or when one runs on past maxD
  const sents = [];
  let cur = null;
  for (const w of words) {
    if (cur && (w.t - cur.t >= maxD || w.t - cur.end > 0.6 || /[.?!]["”’)]*$/.test(cur.last))) { sents.push(cur); cur = null; }
    if (!cur) cur = { t: w.t, end: w.end, text: '', last: '' };
    cur.text += (cur.text ? ' ' : '') + w.text; cur.end = Math.max(cur.end, w.end); cur.last = w.text;
  }
  if (cur) sents.push(cur);
  // what each one is about (a hello only near the start, a goodbye only near the end)
  const n = sents.length;
  for (const [i, s] of sents.entries()) s.rule = RULES.find(r => r.re.test(s.text) && !(r.start && i > 1) && !(r.end && i < n - 2)) || null;
  const spans = [];
  for (const s of sents) {
    const last = spans[spans.length - 1];
    // a plain one joins the stretch before it (while that's short); one that says something particular starts its own,
    // on time (joined, its pose would start a sentence early)
    // (and onto a particular one only when it's a few words: "Wow. Okay."), so that pose doesn't linger
    if (last && last.end - last.t < minD && !s.rule && (!last.rule || s.end - s.t < 1.2)) { last.text += ' ' + s.text; last.end = s.end; }
    else spans.push({ ...s });
  }
  if (spans.length > 1) { const z = spans[spans.length - 1]; if (z.end - z.t < minD * 0.5 && !z.rule) { const y = spans[spans.length - 2]; y.text += ' ' + z.text; y.end = z.end; spans.pop(); } }
  const byCat = c => list.filter(q => q.cats?.includes(c));
  const talking = [...byCat('talking'), ...byCat('explaining')].filter((q, i, a) => a.indexOf(q) === i && !q.full);
  const fallback = talking.length ? talking : list.filter(q => !q.full).length ? list.filter(q => !q.full) : list;
  const out = [];
  let prev = null, turn = 0;
  spans.forEach((s, i) => {
    let pick = null;
    const r = s.rule;
    if (r) {
      let c = r.name ? list.filter(q => r.name.test(q.name || '')) : [];
      if (!c.length) c = r.cats.flatMap(byCat);
      if (r.point) { const at = side === 'center' ? ['up', 'up-left', 'up-right'] : SCREEN, s2 = c.filter(q => at.includes(q.point)); if (s2.length) c = s2; } // at the screen: across from a corner, up from the middle
      if (!r.start && !r.end) c = c.filter(q => !/walk-/.test(q.name || '')); // walking in or out only for hello and goodbye
      if (r.end) c = c.filter(q => !/walk-in/.test(q.name || '')); // and not walking in to say goodbye
      c = c.filter(q => q !== prev);
      if (c.length) pick = c[(i * 7 + turn++) % c.length];
    }
    if (!pick) { const c = fallback.filter(q => q !== prev); pick = c.length ? c[(i * 5 + turn++) % c.length] : fallback[0]; }
    out.push({ t0: s.t, t1: s.end, pose: pick });
    prev = pick;
  });
  // no gaps: each one stays until the next; the last a moment after the last word
  for (let i = 0; i < out.length; i++) out[i].t1 = i + 1 < out.length ? out[i + 1].t0 : Math.min(total, out[i].t1 + 0.8);
  out[0].t0 = Math.max(0, out[0].t0 - 0.3);
  return out.filter(x => x.t1 > x.t0 + 0.05);
}

/**
 * Puts a plan's poses on a Character track (new, at the top), each standing in the bottom-right corner (pointing
 * ones turned to the middle). mediaOf(pose) gives the pose's media, already in doc. Clips are marked autoChar, so
 * running Auto Edit again replaces them. Returns how many.
 */
export function placePoses(doc, plan, mediaOf, { side = 'right' } = {}) {
  removeAutoPoses(doc);
  if (!plan.length) return 0;
  // a Character track you set up, when nothing else of yours is on it there; else one of its own at the top
  const a = plan[0].t0, b = plan[plan.length - 1].t1;
  let track = doc.tracks.find(t => t.character && !t.locked && !doc.clips.some(c => c.track === t.id && c.start < b && c.start + c.duration > a));
  if (!track) { track = { id: uid('t'), name: 'Character', character: true, autoTrack: true }; doc.tracks.unshift(track); }
  for (const x of plan) {
    const m = mediaOf(x.pose); if (!m) continue;
    const c = {
      id: uid('c'), type: 'media', media: m.id, track: track.id, start: x.t0, in: 0, duration: x.t1 - x.t0, speed: 1,
      props: { ...DEFAULT_PROPS, crop: [0, 0, 0, 0], ...placeProps(doc.canvas, m, x.pose, side) }, actions: [],
      audio: { volume: 1, pan: 0, fadeIn: 0, fadeOut: 0, mute: false, voice: false, duck: 0 },
      transIn: { type: 'none', dur: 0.5 }, transOut: { type: 'none', dur: 0.5 }, name: m.name, autoChar: true,
    };
    const f = facesMiddle(x.pose, side);
    if (f != null) { c.charFlip = true; if (f) c.flipX = true; }
    doc.clips.push(c);
  }
  return plan.length;
}
/** Takes away what Auto Edit put in (its pose clips, and their track when that's left empty). */
export function removeAutoPoses(doc) {
  const gone = new Set(doc.clips.filter(c => c.autoChar).map(c => c.track));
  doc.clips = doc.clips.filter(c => !c.autoChar);
  // a track Auto Edit made goes when it's left empty (one you set up stays)
  doc.tracks = doc.tracks.filter(t => !(t.character && t.autoTrack && gone.has(t.id) && !doc.clips.some(c => c.track === t.id)));
}
