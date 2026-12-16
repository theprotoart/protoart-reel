// (1.20) FIND SHORTS: the best moments of a long video, several at once, ranked, each with a title, to check (▶ plays
// it), mark on the timeline, and export as vertical shorts in one batch. Nothing on the timeline is cut: each short
// is exported from its own stretch (made vertical on the way out), so the long edit stays as it is.
import { el, modal, toast } from './ui.js';
import { timelineWords, LANGS, speechPrefs } from './transcript.js';
import { pickHighlights } from './lib/highlight.js';
import { duration as docDuration, fmtTime, uid } from './model.js';
import { playRange } from './fillers.js';
import { writerReady } from './writer.js';
import { LABEL_COLORS } from './timeline.js';
import { plainTitle, parseTitles } from './lib/shorts.js';

const KEY = 'reel.shorts';
const load = () => { try { return { count: 5, length: 45, ...(JSON.parse(localStorage.getItem(KEY) || '{}') || {}) }; } catch { return { count: 5, length: 45 }; } };
const save = p => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* fine */ } };

/** A short's words, as text (for its title and the card). */
const textOf = (words, t0, t1) => words.filter(w => w.t >= t0 - 0.05 && w.end <= t1 + 0.05).map(w => w.text).join(' ').replace(/\s+([,.!?])/g, '$1');

export async function openShorts(app) {
  if (!app.doc) return;
  const total = docDuration(app.doc);
  if (total < 30) { toast('Find Shorts needs a longer video (half a minute or more).', 5000); return; }
  const p = load(), sp = speechPrefs();
  const seg = (key, levels, fmt) => {
    const box = el('div', { class: 'seg ae-seg' });
    const draw = () => box.replaceChildren(...levels.map(v => el('button', { class: p[key] === v ? 'on' : '', type: 'button', text: fmt(v), onclick: () => { p[key] = v; draw(); } })));
    draw(); return box;
  };
  const lang = el('select', {}, ...LANGS.map(([v, t]) => el('option', { value: v, text: t, selected: v === sp.locale })));
  const status = el('p', { class: 'note', text: '' }), bar = el('div', { class: 'progress hidden' }, el('i'));
  const list = el('div', { class: 'shorts-list' });
  const row = (label, ...kids) => el('div', { class: 'row' }, el('label', { text: label }), ...kids);
  let found = [], words = [], busy = false;

  const draw = () => {
    list.replaceChildren(...found.map((s, i) => {
      const title = el('input', { type: 'text', class: 'short-title', value: s.title, title: 'Its title (used for the file name and the label)' });
      title.addEventListener('input', () => { s.title = title.value; });
      const pick = el('input', { type: 'checkbox', checked: s.on });
      pick.addEventListener('change', () => { s.on = pick.checked; });
      return el('div', { class: 'short-card' + (s.on ? '' : ' off') },
        el('div', { class: 'short-rank', text: String(i + 1) }),
        el('div', { class: 'short-body' },
          el('div', { class: 'short-top' }, pick, title),
          el('div', { class: 'short-meta' },
            el('span', { class: 'short-score' }, el('i', { style: { width: Math.round(s.rel * 100) + '%' } })),
            el('span', { text: `${fmtTime(s.t0).replace(/\.\d$/, '')} – ${fmtTime(s.t1).replace(/\.\d$/, '')} · ${Math.round(s.t1 - s.t0)} s` })),
          el('p', { class: 'short-text', text: `“${s.text.slice(0, 180)}${s.text.length > 180 ? '…' : ''}”` })),
        el('button', { class: 'tool short-play', text: '▶', title: 'Play this short', onclick: () => playRange(app, s.t0, s.t1) }));
    }));
  };

  const find = async btn => {
    if (busy) return; busy = true; btn.disabled = true; bar.classList.remove('hidden'); save(p);
    const prog = (msg, v) => { status.textContent = msg; bar.firstChild.style.width = Math.round((v || 0) * 100) + '%'; };
    try {
      words = await timelineWords(app, { locale: lang.value }, (msg, v) => prog(msg, (v || 0) * 0.8));
      if (words.length < 20) throw new Error('There isn’t enough speech to find shorts in.');
      prog('Picking the best moments…', 0.85);
      const L = p.length, length = { min: Math.max(10, L * 0.6), ideal: L, max: Math.max(L * 1.3, L + 5) };
      const hs = pickHighlights({ words, duration: total, length, count: p.count });
      if (!hs.length) throw new Error('No moments stood out. Try another length.');
      const top = Math.max(...hs.map(h => h.score)), low = Math.min(...hs.map(h => h.score));
      found = hs.map(h => {
        const text = textOf(words, h.t0, h.t1);
        return { t0: h.t0, t1: h.t1, score: h.score, rel: top > low ? 0.35 + 0.65 * (h.score - low) / (top - low) : 1, text, title: plainTitle(text), on: true };
      });
      // titles from the writer (on this Mac), when it's set up
      if (await writerReady(app).catch(() => false)) {
        prog('Writing titles…', 0.92);
        const prompt = `Write a short, punchy title (at most 8 words, no hashtags, no quotes) for each of these ${found.length} video clips, from what is said in it. Answer with one line per clip: the number, a full stop, then the title.\n\n${found.map((s, i) => `${i + 1}. ${s.text.slice(0, 700)}`).join('\n\n')}`;
        try {
          const r = await app.api.aiWrite({ system: 'You title short social videos. Answer in the language of the clips.', prompt, maxTokens: 40 * found.length + 40, temperature: 0.5 });
          parseTitles(r?.text || r, found.length).forEach((t, i) => { if (t) found[i].title = t; });
        } catch { /* the plain titles stay */ }
      }
      prog(`${found.length} short${found.length === 1 ? '' : 's'}, best first. ▶ plays one; untick the ones you don’t want.`, 1);
      draw();
    } catch (e) { status.textContent = e.message; }
    busy = false; btn.disabled = false;
  };

  const chosen = () => found.filter(s => s.on);
  const mark = () => {
    const ss = chosen(); if (!ss.length) return toast('Tick at least one short.');
    app.commit(d => {
      d.labels = (d.labels || []).filter(l => !l.short);
      ss.forEach((s, i) => d.labels.push({ id: uid('lb'), t0: s.t0, t1: s.t1, text: `Short ${i + 1} · ${s.title}`.slice(0, 60), color: LABEL_COLORS[(i + 4) % LABEL_COLORS.length][1], short: true }));
      d.labels.sort((a, b) => a.t0 - b.t0);
    });
    toast(`${ss.length} short${ss.length === 1 ? '' : 's'} marked on the timeline (labels). ⌘Z takes them off.`, 4000);
  };

  const dlg = modal('✂ Find Shorts', el('div', { class: 'newdoc shorts-dlg' },
    el('p', { class: 'note', text: 'Reel listens to the whole video and picks the moments that work on their own: a strong opening line, a finished thought, little dead air. Each starts and ends in a pause, never mid-word. Nothing on your timeline is cut.' }),
    row('How many', seg('count', [3, 5, 8], v => String(v))),
    row('Length', seg('length', [15, 30, 45, 60], v => `${v} s`)),
    row('Language', lang),
    bar, status, list), [
    { label: 'Close', onClick: c => { if (!busy) c(); } },
    { label: 'Mark them on the timeline', onClick: () => mark() },
    { label: 'Export as vertical shorts…', onClick: c => { const ss = chosen(); if (!ss.length) return toast('Find some shorts first, and tick the ones to export.'); c(); app.exportShorts(ss.map(s => ({ from: s.t0, to: s.t1, title: s.title }))); } },
    { label: 'Find shorts', cls: 'hw amber', onClick: (c, btn) => find(btn) },
  ]);
  return dlg;
}
