// Kitten voices in Speech from text: natural voices (KittenTTS 2, on this Mac), emotion and delivery, vocal beats
// (<laugh>, <sigh>…), emphasis, and voices cloned from a part of a clip (your own voice, to fix a line).
import { el, toast, promptText, ask } from './ui.js';
import { mediaById } from './model.js';
import { openAudio } from './lib/sources.js';
import { voiceRecorder } from './kittenrec.js';

export const EMOTIONS = ['angry', 'contemplative', 'excited', 'joyful', 'mundane', 'nervous', 'sad', 'stern', 'surprised', 'tender'];
export const EVENTS = ['laugh', 'giggle', 'sigh', 'pause', 'um', 'gasp', 'gulp', 'scoff', 'sob', 'growl'];
const LANGUAGES = ['Arabic', 'Chinese', 'French', 'German', 'Hindi', 'Italian', 'Portuguese', 'Russian', 'Spanish', 'Japanese', 'Korean', 'Turkish', 'Dutch', 'Swedish', 'Danish', 'Finnish', 'Swahili', 'Greek', 'Hebrew'];
const CLASSIC = ['Bella', 'Jasper', 'Luna', 'Bruno', 'Rosie', 'Hugo', 'Kiki', 'Leo'];
// KittenML's own descriptions of its character voices
export const CHARACTERS = {
  Matthew: 'exhausted mechanic', Elliot: 'grieving, young', Willow: 'hushed, young', Dolores: 'southern, elderly', Victor: 'controlled fury, older',
  Dante: 'playful, smooth', Alfred: 'tender, older', Saoirse: 'joyful Irish', Claire: 'playful professional', Raven: 'controlled fury, young',
  Marcus: 'smooth radio DJ', Herbert: 'wise elderly professor', Diana: 'stern military officer', Laurence: 'dramatic stage actor',
  Maeve: 'cozy storyteller', Walter: 'warm grandfather', Edith: 'soft grandmother', Miles: 'gentle librarian', Grace: 'soothing nurse',
  Reginald: 'elderly diplomat', Iris: 'hushed museum guide', Frank: 'gravelly war veteran', Serena: 'gentle yoga instructor',
  Julian: 'dreamy poet', Eleanor: 'somber historian', Otis: 'rumbling blues musician', Vincent: 'hushed museum guide',
  Martha: 'weathered radio journalist', Sable: 'hushed conspirator', Victoria: 'regal narrator',
};

/** The voice list, grouped: saved voices first, then the classics, characters, the rest, and (greyed out unless
 *  `langs`) the voices that speak other languages. English is the default. */
export function voiceGroups(builtin, mine, langs = false) {
  const has = new Set(builtin);
  const take = names => names.filter(n => has.has(n));
  const used = new Set([...CLASSIC, ...Object.keys(CHARACTERS), ...LANGUAGES]);
  return [
    ['My voices', mine.map(v => ({ value: 'mine:' + v.id, text: `${v.name} (cloned)` }))],
    ['Voices', take(CLASSIC).map(n => ({ value: n, text: n }))],
    ['Characters', take(Object.keys(CHARACTERS)).map(n => ({ value: n, text: `${n} · ${CHARACTERS[n]}` }))],
    ['More voices', builtin.filter(n => !used.has(n)).sort().map(n => ({ value: n, text: n }))],
    [langs ? 'Other languages' : 'Other languages (tick “Other languages” to use)', take(LANGUAGES).map(n => ({ value: n, text: `${n} (speaks ${n})`, disabled: !langs }))],
  ].filter(([, list]) => list.length);
}

/** The text as the model reads it: an emotion tag at the start of every paragraph that hasn't got one. */
export function withEmotion(text, emotion) {
  if (!emotion || !EMOTIONS.includes(emotion)) return text.trim();
  return text.trim().split(/\n\s*\n/).map(p => (/^\s*\[[a-z]+\]/i.test(p) ? p : `[${emotion}] ${p.trim()}`)).join('\n\n');
}

/** Wraps the selection in (((emphasis))), or puts a <beat> at the caret. */
export function insertAt(area, before, after = '') {
  const a = area.selectionStart ?? area.value.length, b = area.selectionEnd ?? a;
  const sel = area.value.slice(a, b);
  const pad = s => (a > 0 && !/\s$/.test(area.value.slice(0, a)) && !after ? ' ' : '') + s;
  const ins = after ? `${before}${sel || 'word'}${after}` : pad(before) + (/^\s/.test(area.value.slice(b)) ? '' : ' ');
  area.setRangeText(ins, a, b, 'end');
  area.focus();
}

/** Mono samples of `seconds` of a clip's sound, from the playhead if it's inside the clip (else the clip's start). */
export async function clipSpeech(app, c, seconds = 15) {
  const m = mediaById(app.doc, c.media);
  if (!m || !(m.kind === 'audio' || m.hasAudio)) throw new Error('Pick a clip with someone speaking in it.');
  const sp = c.speed || 1, t = app.player.time;
  const inClip = t >= c.start && t < c.start + c.duration - 1;
  const from = (c.in || 0) + (inClip ? (t - c.start) * sp : 0), end = (c.in || 0) + c.duration * sp;
  const len = Math.min(seconds, end - from);
  if (len < 5) throw new Error('A voice needs at least 5 seconds of one person speaking. Pick a longer clip, or put the playhead earlier in it.');
  const audio = await openAudio(`app://reel/m/${app.token}/${encodeURIComponent(m.file)}`, m.file);
  if (!audio) throw new Error('That clip has no sound.');
  try {
    const rate = audio.rate, n = Math.round(len * rate);
    const chs = await audio.read(Math.round(from * rate), n);
    const mono = new Float32Array(n);
    for (const ch of chs) for (let i = 0; i < n; i++) mono[i] += ch[i] / chs.length;
    let peak = 0; for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(mono[i]));
    if (peak < 0.003) throw new Error('That part is silent. Put the playhead where the person is talking.');
    return { media: m, from, to: from + len, rate, samples: mono };
  } finally { audio.close?.(); }
}

/** Reads [from, to) seconds of a media file's sound, as mono samples at its own rate. */
async function readSpeech(app, m, from, to) {
  const audio = await openAudio(`app://reel/m/${app.token}/${encodeURIComponent(m.file)}`, m.file);
  if (!audio) throw new Error(`“${m.name}” has no sound.`);
  try {
    const rate = audio.rate, n = Math.max(0, Math.round((to - from) * rate));
    const chs = await audio.read(Math.round(from * rate), n);
    const mono = new Float32Array(n);
    for (const ch of chs) for (let i = 0; i < n; i++) mono[i] += ch[i] / chs.length;
    return { rate, samples: mono };
  } finally { audio.close?.(); }
}
/** Straight-line resampling (pieces from files at different rates joined into one). */
function resample(x, from, to) {
  if (from === to) return x;
  const n = Math.round(x.length * to / from), out = new Float32Array(n), k = from / to;
  for (let i = 0; i < n; i++) { const p = i * k, j = Math.floor(p), f = p - j; out[i] = (x[j] || 0) * (1 - f) + (x[j + 1] ?? x[j] ?? 0) * f; }
  return out;
}

/**
 * Saves a voice from the selection: what's said, heard by the Mac's speech recognition, and the sound.
 *  · several clips selected (one person's lines in a podcast or interview, spliced out): all of them, joined, up
 *    to 25 seconds; the best way when people talk over each other or take turns
 *  · one clip, with In and Out marked inside it: exactly that part
 *  · one clip: 15 seconds from the playhead (or from its start)
 */
export async function cloneFromSelection(app, onStatus) {
  const sel = app.doc.clips.filter(x => app.selection.clips.includes(x.id) && x.type === 'media' && (() => { const m = mediaById(app.doc, x.media); return m && (m.kind === 'audio' || m.hasAudio); })())
    .sort((p, q) => p.start - q.start);
  if (!sel.length) throw new Error('Select a clip of the person speaking first (5 to 30 seconds of just them, no music). In a podcast: splice out a few of one person’s lines, select those pieces (⇧-click), and clone from them.');
  // which parts of which files
  let parts;
  const R = app.doc.range && app.doc.range.out > app.doc.range.in ? app.doc.range : null;
  if (sel.length > 1) {
    parts = [];
    let total = 0;
    for (const c of sel) {
      if (total >= 25) break;
      const sp = c.speed || 1, from = c.in || 0, len = Math.min(c.duration * sp, 25 - total);
      if (len < 0.4) continue;
      parts.push({ media: mediaById(app.doc, c.media), from, to: from + len }); total += len;
    }
    if (total < 5) throw new Error(`Those clips have ${total.toFixed(1)} seconds between them; a voice needs at least 5. Select more of the person’s lines.`);
  } else {
    const c = sel[0], sp = c.speed || 1, m = mediaById(app.doc, c.media);
    if (R && R.in >= c.start - 0.01 && R.out <= c.start + c.duration + 0.01) {
      const from = (c.in || 0) + (R.in - c.start) * sp, to = (c.in || 0) + (R.out - c.start) * sp;
      if (to - from < 5) throw new Error('The part between In and Out is under 5 seconds; a voice needs at least 5.');
      parts = [{ media: m, from, to: Math.min(to, from + 25) }];
    } else {
      const s0 = await clipSpeech(app, c);
      parts = [{ media: s0.media, from: s0.from, to: s0.to, got: s0 }];
    }
  }
  onStatus(parts.length > 1 ? `Reading ${parts.length} clips…` : 'Reading the clip…');
  let rate = 0; const chunks = [];
  for (const p of parts) {
    const r = p.got ? { rate: p.got.rate, samples: p.got.samples } : await readSpeech(app, p.media, p.from, p.to);
    if (!rate) rate = r.rate;
    chunks.push(resample(r.samples, r.rate, rate));
  }
  const gap = Math.round(rate * 0.15), len = chunks.reduce((n, c) => n + c.length, 0) + gap * (chunks.length - 1);
  const samples = new Float32Array(len);
  let at = 0; for (const c of chunks) { samples.set(c, at); at += c.length + gap; }
  let peak = 0; for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(samples[i]));
  if (peak < 0.003) throw new Error('That part is silent. Pick where the person is talking.');
  onStatus('Listening to what’s said…');
  let locale = 'en-US'; try { locale = JSON.parse(localStorage.getItem('reel.speech') || '{}').locale || locale; } catch { /* default */ }
  const said = [];
  for (const p of parts) {
    const r = await app.api.speechTranscribe(app.token, p.media.file, p.from, p.to, locale, 'kitten-clone');
    said.push((r?.words || []).map(w => w.w || w.text || '').join(' '));
  }
  const text = said.join(' ').replace(/\s+/g, ' ').trim();
  if (text.split(' ').length < 4) throw new Error('No speech was heard in that. Pick where the person is talking.');
  onStatus('');
  const m0 = parts[0].media;
  const name = await promptText('Save this voice', `${parts.length > 1 ? `${parts.length} clips, ${(len / rate).toFixed(0)} seconds. ` : ''}Heard: “${text.slice(0, 220)}${text.length > 220 ? '…' : ''}”\n\nName the voice (the person’s name):`, m0.name?.replace(/\.[^.]+$/, '').slice(0, 30) || 'My voice', 'Save voice');
  if (!name) return null;
  return app.api.kittenSaveVoice(name, samples, rate, text);
}

/**
 * (1.12) Saves a voice from a sound file you pick (a voice memo, a recording of someone talking, a video): it's
 * brought into the project's media, the first speech in it is found (silence at the start skipped), and about
 * 15 seconds from there are used, with what's said heard by the Mac's speech recognition.
 */
export async function cloneFromFile(app, onStatus) {
  const before = new Set(app.doc.media.map(m => m.id));
  onStatus('Pick a sound file of one person talking (5 to 30 seconds is plenty, no music)…');
  await app.importMedia();
  const m = app.doc.media.find(x => !before.has(x.id) && (x.kind === 'audio' || x.hasAudio));
  if (!m) {
    onStatus('');
    if (app.doc.media.some(x => !before.has(x.id))) throw new Error('That file has no sound in it. Pick a recording of someone talking.');
    return null; // nothing picked (or it was in the project already: select its clip and use “Clone from the selected clip”)
  }
  onStatus('Finding the speech in it…');
  const audio = await openAudio(`app://reel/m/${app.token}/${encodeURIComponent(m.file)}`, m.file);
  if (!audio) throw new Error('Reel couldn’t read the sound in that file.');
  let from = 0, samples, rate;
  try {
    rate = audio.rate;
    const look = Math.min(Math.floor((m.duration || 60) * rate), Math.round(75 * rate));
    const chs = await audio.read(0, look);
    const mono = new Float32Array(look);
    for (const ch of chs) for (let i = 0; i < look; i++) mono[i] += ch[i] / chs.length;
    let peak = 0; for (let i = 0; i < look; i++) peak = Math.max(peak, Math.abs(mono[i]));
    if (peak < 0.003) throw new Error('That file is silent (at least for its first minute).');
    // the first 20 ms that's clearly sound, less a quarter second of air
    const win = Math.round(rate * 0.02), gate = Math.max(0.004, peak * 0.05);
    let a = 0;
    for (; a + win < look; a += win) { let p = 0; for (let k = a; k < a + win; k++) p = Math.max(p, Math.abs(mono[k])); if (p >= gate) break; }
    a = Math.max(0, a - Math.round(rate * 0.25));
    const n = Math.min(look - a, Math.round(15 * rate));
    if (n < 5 * rate) throw new Error('A voice needs at least 5 seconds of one person speaking; that file has less.');
    samples = mono.slice(a, a + n); from = a / rate;
  } finally { audio.close?.(); }
  onStatus('Listening to what’s said…');
  let locale = 'en-US'; try { locale = JSON.parse(localStorage.getItem('reel.speech') || '{}').locale || locale; } catch { /* default */ }
  const r = await app.api.speechTranscribe(app.token, m.file, from, from + samples.length / rate, locale, 'kitten-clone');
  const text = (r?.words || []).map(w => w.w || w.text || '').join(' ').replace(/\s+/g, ' ').trim();
  if (text.split(' ').length < 4) throw new Error('No speech was heard at the start of that file. Pick a recording of one person talking.');
  onStatus('');
  const name = await promptText('Save this voice', `Heard: “${text.slice(0, 220)}${text.length > 220 ? '…' : ''}”\n\nName the voice:`, m.name?.replace(/\.[^.]+$/, '').slice(0, 30) || 'My voice', 'Save voice');
  if (!name) return null;
  return app.api.kittenSaveVoice(name, samples, rate, text);
}

const clean = e => String(e?.message || e).replace(/^Error invoking remote method '[^']+':\s*(Error:\s*)?/, '');

/** The Kitten half of Speech from text. Returns { root, ready(), request(text) }. */
export function kittenPanel(app, { clone = false, record = false } = {}) {
  const root = el('div', { class: 'kit' });
  const note = el('p', { class: 'note' });
  const bar = el('div', { class: 'progress hidden' }, el('i'));
  let st = null, pick = null, emo = null, delivery = 'stable', busy = false;
  const pref = (k, v) => { try { if (v === undefined) return localStorage.getItem('reel.kitten.' + k); localStorage.setItem('reel.kitten.' + k, v); } catch { /* fine */ } return null; };

  if (!app._kittenListen) {
    app._kittenListen = true;
    app.api.onAi?.(ev => {
      if (ev?.type !== 'kittenSetup') return;
      const b = document.querySelector('.kit .progress i'); if (b) b.style.width = Math.round(ev.f * 100) + '%';
      const n = document.querySelector('.kit .kit-setup-note'); if (n && ev.msg) n.textContent = ev.msg;
    });
  }

  const draw = async () => {
    st = await app.api.kittenStatus().catch(e => ({ allowed: false, reason: clean(e) }));
    root.replaceChildren();
    if (!st.allowed) { root.append(el('p', { class: 'note', text: st.reason })); return; }
    if (!st.ready) {
      const go = el('button', { class: 'hw amber', text: st.installed ? 'FINISH SETTING UP' : 'GET KITTEN VOICES' });
      const stopB = el('button', { class: 'tool hidden', text: 'Stop', onclick: () => app.api.kittenSetupCancel() });
      const sn = el('p', { class: 'note kit-setup-note', text: `One-time download, about ${st.gb} GB. It installs into Reel's own folder and then works offline.${st.tight ? ' On a Mac with 8 GB, close other big apps while it speaks.' : ''}` });
      go.onclick = async () => {
        go.disabled = true; stopB.classList.remove('hidden'); bar.classList.remove('hidden');
        try { await app.api.kittenSetup(); toast('Kitten voices are ready.'); }
        catch (e) { sn.textContent = clean(e) === 'Stopped' ? 'Stopped. Press GET again to carry on.' : `Couldn’t set up the voices: ${clean(e)}`; go.disabled = false; stopB.classList.add('hidden'); bar.classList.add('hidden'); return; }
        draw();
      };
      root.append(
        el('p', { class: 'kit-pitch', text: '115 natural voices, emotion and delivery, and your own voice cloned from a clip. Made by KittenTTS 2 on this Mac’s graphics chip: nothing is uploaded.' }),
        el('div', { class: 'btn-row' }, go, stopB), bar, sn);
      if (clone || record) sn.textContent = 'To clone your voice, first press GET KITTEN VOICES (one time). ' + sn.textContent;
      return;
    }
    // ready: voice, emotion, delivery, beats
    const langs = pref('langs') === '1';
    pick = el('select', {}, ...voiceGroups(st.voices, st.mine || [], langs).map(([label, list]) => el('optgroup', { label }, ...list.map(o => el('option', o)))));
    const saved = pref('voice');
    pick.value = saved && [...pick.options].some(o => o.value === saved && !o.disabled) ? saved : 'Bruno';
    const langBox = el('input', { type: 'checkbox', checked: langs });
    langBox.addEventListener('change', () => { pref('langs', langBox.checked ? '1' : ''); if (!langBox.checked && LANGUAGES.includes(pick.value)) pref('voice', 'Bruno'); draw(); });
    const forget = el('button', { class: 'mini', text: 'Remove', title: 'Move this saved voice’s recording to the Trash' });
    const syncForget = () => { forget.style.display = pick.value.startsWith('mine:') ? '' : 'none'; };
    forget.onclick = async () => {
      const id = pick.value.slice(5), v = (st.mine || []).find(x => x.id === id);
      if (!v || !(await ask('Remove saved voice', `Move “${v.name}” to the Trash? Speech already made with it stays.`, 'Remove'))) return;
      await app.api.kittenDeleteVoice(id); pref('voice', ''); draw();
    };
    pick.addEventListener('change', () => { pref('voice', pick.value); syncForget(); });
    syncForget();
    emo = el('select', {}, el('option', { value: '', text: 'Neutral' }), ...EMOTIONS.map(e => el('option', { value: e, text: e[0].toUpperCase() + e.slice(1) })));
    emo.value = pref('emotion') || '';
    emo.addEventListener('change', () => pref('emotion', emo.value));
    delivery = pref('delivery') === 'expressive' ? 'expressive' : 'stable';
    const seg = el('div', { class: 'seg' });
    for (const [v, t] of [['stable', 'Steady'], ['expressive', 'Expressive']]) seg.append(el('button', { 'data-v': v, text: t, class: v === delivery ? 'on' : '', onclick: () => { delivery = v; pref('delivery', v); for (const b of seg.children) b.classList.toggle('on', b.dataset.v === v); } }));
    const area = () => root.closest('.modal-body')?.querySelector('textarea');
    const beats = el('div', { class: 'kit-beats' },
      ...EVENTS.map(e => el('button', { class: 'mini', text: `<${e}>`, title: `Insert a ${e} where the cursor is`, onclick: () => area() && insertAt(area(), `<${e}>`) })),
      el('button', { class: 'mini', text: '(((stress)))', title: 'Stress the selected word', onclick: () => area() && insertAt(area(), '(((', ')))') }));
    const cloneB = el('button', { class: 'tool', text: '＋ Clone from the selected clip(s)', title: 'One clip: 15 seconds from the playhead (or between In and Out). Several clips (one person’s lines spliced out of a podcast): all of them joined', onclick: async () => {
      cloneB.disabled = true;
      try { const v = await cloneFromSelection(app, t => { note.textContent = t; }); if (v) { pref('voice', 'mine:' + v.id); toast(`Saved “${v.name}”. It’s first in the voice list.`); await draw(); } }
      catch (e) { note.textContent = clean(e); }
      cloneB.disabled = false;
    } });
    // (1.12) 📂 a sound file: picked, brought into the project, and cloned from
    const fileB = el('button', { class: 'tool', text: '📂 Clone from a sound file…', title: 'Pick a recording of one person talking (a voice memo, an interview, a video). It’s added to the project’s media and about 15 seconds of the speech are used.', onclick: async () => {
      fileB.disabled = true;
      try { const v = await cloneFromFile(app, t => { note.textContent = t; }); if (v) { pref('voice', 'mine:' + v.id); toast(`Saved “${v.name}”. It’s first in the voice list.`); await draw(); } }
      catch (e) { note.textContent = clean(e); }
      fileB.disabled = false;
    } });
    // ● Record my voice: read a passage into the microphone right here (no clip needed)
    const recHost = el('div');
    let recUI = null;
    const closeRec = () => { recUI?.stop(); recUI = null; recHost.replaceChildren(); recordB.classList.remove('lit'); };
    const recordB = el('button', { class: 'tool', text: '● Record my voice', title: 'Clone your own voice: read a short passage into the microphone', onclick: () => {
      if (recUI) { closeRec(); return; }
      recUI = voiceRecorder(app, {
        onStatus: t => { note.textContent = t; },
        onSaved: async v => { closeRec(); pref('voice', 'mine:' + v.id); toast(`Saved “${v.name}”. It’s first in the voice list.`); await draw(); },
      });
      recHost.replaceChildren(recUI.root); recordB.classList.add('lit'); note.textContent = '';
    } });
    root.append(
      el('div', { class: 'row' }, el('label', { text: 'Voice' }), pick, forget),
      el('label', { class: 'row kit-langs', title: 'Voices that speak Arabic, Chinese, French, German, Hindi, Italian, Spanish and more. They come with the model (no extra download); off, the list stays English.' }, langBox, el('span', { text: 'Other languages (voices that speak French, Spanish, German, Chinese…)' })),
      el('div', { class: 'row' }, el('label', { text: 'Emotion' }), emo),
      el('div', { class: 'row' }, el('label', { text: 'Delivery' }), seg),
      el('div', { class: 'row' }, el('label', { text: 'Add' }), beats),
      el('div', { class: 'btn-row' }, recordB, fileB, cloneB),
      recHost,
      note,
      el('p', { class: 'note', text: 'Your own voice: press ● Record my voice and read the passage aloud (about 15 seconds). From a file: 📂 pick a recording of one person talking. From a clip: select a clip of one person talking (no music) and put the playhead where they start (or mark In and Out around them); 15 seconds from there are used. A podcast with several people: splice out a few of one person’s lines, select those pieces (⇧-click) and clone: they’re joined into one voice. Only clone voices you have permission to use. Language voices speak their own language: type in it.' }));
    if (clone) { clone = false; setTimeout(() => cloneB.click(), 50); }
    else if (record) { record = false; setTimeout(() => recordB.click(), 50); }
  };
  draw();

  return {
    root,
    ready: () => !!st?.ready,
    async make(text) {
      if (busy) return null;
      busy = true;
      try {
        const v = pick.value, lang = LANGUAGES.includes(v);
        const req = { text: withEmotion(text, emo.value), preset: delivery, normalize: !lang };
        if (v.startsWith('mine:')) req.mine = v.slice(5); else req.voice = v;
        return await app.api.kittenSay(app.token, req);
      } finally { busy = false; }
    },
  };
}
