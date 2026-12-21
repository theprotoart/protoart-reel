// (1.23) Reading the screen with VisionPsy2 (a small vision model run on this Mac): the plain parts, kept here so
// they can be tested without the model. Parsing what it answers, telling real private details from guesses, joining
// what it saw frame by frame into spans to blur, and the YouTube description from the rounds or chapters.

export const KINDS = { email: 'Email address', phone: 'Phone number', password: 'Password', key: 'API key or token', account: 'Account or card number', address: 'Home address', name: 'Personal name', notification: 'Pop-up notification' };

export const PRIVACY_PROMPT = 'You are checking a screen recording for private information before it is published. '
  + 'List every piece of private information visible in this image: email addresses, phone numbers, passwords (also dots in a filled password box), '
  + 'API keys or access tokens, account or card numbers, home addresses, and pop-up notifications or message previews. '
  + 'Answer with one JSON object per line, nothing else: {"kind":"email|phone|password|key|account|address|notification","text":"exactly what is shown","box":[x1,y1,x2,y2]} '
  + 'where box is where it is in the image in 0-1000 coordinates (0,0 top left). If there is none, answer NONE.';

export const NAME_PROMPT = 'This is a frame of a screen recording of someone using an app. Read the app window\'s title and the main heading or page name '
  + 'that is showing, and say in 1 to 4 words what is being done here (like "Model importing" or "Inpainting"). '
  + 'Answer with one JSON object and nothing else: {"title":"…","heading":"…","name":"…"}';

/** The findings in the model's answer: [{ kind, text, box: [x1, y1, x2, y2] in 0..1 or null }]. */
export function parseFindings(answer) {
  const s = String(answer || '').trim();
  if (!s || /^none\b/i.test(s)) return [];
  const out = [];
  const take = o => {
    if (!o || typeof o !== 'object') return;
    const kind = String(o.kind || '').toLowerCase().trim();
    const text = String(o.text ?? '').trim().slice(0, 200);
    if (!KINDS[kind]) return;
    let box = null;
    if (Array.isArray(o.box) && o.box.length === 4 && o.box.every(v => Number.isFinite(+v))) {
      let [x1, y1, x2, y2] = o.box.map(Number);
      const scale = Math.max(x1, y1, x2, y2) <= 1.0001 ? 1 : 1000; // (some answer 0..1)
      [x1, y1, x2, y2] = [x1, y1, x2, y2].map(v => Math.min(1, Math.max(0, v / scale)));
      if (x2 < x1) [x1, x2] = [x2, x1];
      if (y2 < y1) [y1, y2] = [y2, y1];
      if (x2 - x1 > 0.004 && y2 - y1 > 0.004 && (x2 - x1) * (y2 - y1) < 0.6) box = [x1, y1, x2, y2];
    }
    out.push({ kind, text, box });
  };
  // a JSON array, or one object a line (in a ```json block or not)
  const body = s.replace(/```(?:json)?/gi, '');
  try { const v = JSON.parse(body); (Array.isArray(v) ? v : [v]).forEach(take); return out.filter(plausible); } catch { /* lines */ }
  for (const m of body.matchAll(/\{[^{}]*\}/g)) { try { take(JSON.parse(m[0])); } catch { /* not JSON */ } }
  return out.filter(plausible);
}

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
/** A finding that looks real (a small model sometimes names what isn't there: "example text", "N/A"…). */
export function plausible(f) {
  const t = f.text.replace(/\s+/g, ' ');
  if (/^(n\/?a|none|null|unknown|not visible|hidden|redacted)$/i.test(t)) return false;
  switch (f.kind) {
    case 'email': return EMAIL.test(t);
    case 'phone': return (t.match(/\d/g) || []).length >= 7;
    case 'account': return (t.match(/\d/g) || []).length >= 6;
    case 'key': return t.replace(/\s/g, '').length >= 16 && /[A-Za-z]/.test(t) && /\d/.test(t);
    case 'password': return t.length >= 3;
    case 'address': return t.length >= 8 && /\d/.test(t);
    case 'name': return t.length >= 3;
    case 'notification': return true;
    default: return false;
  }
}

/** Shown in the list without giving it away: "ab•••••@gm•••.com", "sk-a•••••••9f". */
export function masked(f) {
  const t = f.text;
  if (!t) return KINDS[f.kind];
  if (f.kind === 'email') { const [u, d = ''] = t.split('@'); return `${u.slice(0, 2)}•••@${d.slice(0, 2)}•••${d.includes('.') ? d.slice(d.lastIndexOf('.')) : ''}`; }
  if (f.kind === 'notification' || f.kind === 'address' || f.kind === 'name') return t.length > 28 ? t.slice(0, 26) + '…' : t;
  return t.length <= 4 ? '••••' : `${t.slice(0, 3)}${'•'.repeat(Math.min(10, t.length - 5))}${t.slice(-2)}`;
}

const keyOf = f => `${f.kind}|${f.text.toLowerCase().replace(/\s+/g, '')}|${f.clip || ''}`;
/**
 * Frame-by-frame findings joined into spans to blur. Each hit: { t0, t1, kind, text, box, clip }: t0–t1 the stretch
 * of the timeline its frame stands for (from the last look before it, when the screen may have changed, to the next
 * time it changed). The same thing in stretches that touch is one span; its box is round everywhere it was seen.
 */
export function joinSpans(hits) {
  const spans = [], open = new Map();
  for (const h of [...hits].sort((a, b) => a.t0 - b.t0)) {
    const k = keyOf(h), s = open.get(k);
    if (s && h.t0 <= s.t1 + 0.05) {
      s.t1 = Math.max(s.t1, h.t1); s.n++;
      if (h.box) s.box = s.box ? [Math.min(s.box[0], h.box[0]), Math.min(s.box[1], h.box[1]), Math.max(s.box[2], h.box[2]), Math.max(s.box[3], h.box[3])] : [...h.box];
      continue;
    }
    const n = { kind: h.kind, text: h.text, t0: h.t0, t1: h.t1, box: h.box ? [...h.box] : null, clip: h.clip || null, n: 1 };
    spans.push(n); open.set(k, n);
  }
  return spans;
}

/** The moments to look at: of grey thumbnails taken every `step` s, the first, each where the screen changed by more
 * than `change` (mean difference, 0–255), and one at least every `every` s. [{ i, t0, t1 }] (t1: the next one's t). */
export function changedFrames(greys, times, { change = 5, every = 20 } = {}) {
  const out = [];
  let last = null, lastT = -Infinity;
  for (let i = 0; i < greys.length; i++) {
    const g = greys[i]; if (!g) continue;
    let d = Infinity;
    if (last && last.length === g.length) { d = 0; for (let k = 0; k < g.length; k++) d += Math.abs(g[k] - last[k]); d /= g.length; }
    if (d > change || times[i] - lastT >= every) { out.push({ i, t0: i > 0 ? times[i - 1] : times[i] }); last = g; lastT = times[i]; }
  }
  for (let k = 0; k < out.length; k++) out[k].t1 = k + 1 < out.length ? times[out[k + 1].i] : times[times.length - 1] + (times.length > 1 ? times[1] - times[0] : 1);
  return out;
}

/** The model's answer to NAME_PROMPT: { title, heading, name } (name tidied: a few words, capitalised), or null. */
export function parseName(answer) {
  const m = String(answer || '').replace(/```(?:json)?/gi, '').match(/\{[^{}]*\}/);
  if (!m) return null;
  let o; try { o = JSON.parse(m[0]); } catch { return null; }
  const clean = v => String(v ?? '').replace(/\s+/g, ' ').replace(/^["'“]+|["'”.]+$/g, '').trim().slice(0, 80);
  let name = clean(o.name).split(' ').slice(0, 5).join(' ');
  if (!name || /^(n\/?a|none|unknown)$/i.test(name)) return null;
  name = name.charAt(0).toUpperCase() + name.slice(1);
  return { title: clean(o.title), heading: clean(o.heading), name };
}

const stamp = t => { t = Math.max(0, Math.floor(t)); const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`; };
/**
 * A YouTube description: a line about the video, then its chapters with their times (the first at 0:00, each at
 * least 10 s long, as YouTube wants), and for a versus video who won each round and the final score.
 * chapters: [{ t, name, winner? ('a' | 'b' | 'tie') }], from: the export's start, to: its end.
 */
export function youtubeDescription({ title = '', chapters = [], a = null, b = null, from = 0, to = Infinity, summary = '' } = {}) {
  const rows = chapters.filter(c => c.t >= from - 0.01 && c.t < to - 10).map(c => ({ ...c, t: Math.max(0, c.t - from) })).sort((x, y) => x.t - y.t);
  const kept = [];
  for (const c of rows) { if (kept.length && c.t - kept[kept.length - 1].t < 10) continue; kept.push(c); }
  if (kept.length && kept[0].t >= 10) kept.unshift({ t: 0, name: 'Intro' }); else if (kept.length) kept[0] = { ...kept[0], t: 0 }; // (an intro under 10 s joins the first)
  const lines = [];
  if (summary) lines.push(summary, '');
  else if (a && b) lines.push(`${a} vs ${b}: ${chapters.length} rounds, head to head.`, '');
  else if (title) lines.push(title, '');
  if (a && b) {
    const won = chapters.filter(c => c.winner === 'a').length, lost = chapters.filter(c => c.winner === 'b').length, tie = chapters.filter(c => c.winner === 'tie').length;
    if (won + lost + tie) lines.push(`Final score: ${a} ${won} – ${b} ${lost}${tie ? ` (${tie} draw${tie === 1 ? '' : 's'})` : ''}.`, '');
  }
  if (kept.length >= 3) {
    lines.push('Chapters');
    for (const c of kept) lines.push(`${stamp(c.t)} ${c.name}${a && b && c.winner ? ` (${c.winner === 'a' ? a : c.winner === 'b' ? b : 'draw'})` : ''}`);
  }
  return lines.join('\n').trim();
}
