// (1.23) The Hype slider's control: three big keys, Calm · Lively · Hype, for the whole video at once.
import { el, toast } from './ui.js';
import { HYPE, hypeLevel, setHypeDoc } from './lib/hype.js';

/** Sets the project's level: the versus look, every sound effect, every zoom. One step (⌘Z puts it back). */
export async function setHype(app, level) {
  if (!app.doc || !HYPE[level]) return;
  const { restyleDoc, versusLookOf } = await import('./versus.js'); // (loaded when it's first used)
  let got = { sounds: 0, zooms: 0 }, looks = 0;
  const L = HYPE[level];
  app.commit(d => {
    got = setHypeDoc(d, level);
    if (versusLookOf(d).n) looks = restyleDoc(d, L.look);
  });
  const bits = [looks ? `${looks} versus graphic${looks === 1 ? '' : 's'} ${L.look === 'arcade' ? 'Arcade' : 'Clean'}` : '',
    got.sounds ? `${got.sounds} sound${got.sounds === 1 ? '' : 's'} ${level === 0 ? 'softer' : level === 2 ? 'harder' : 'as made'}` : '',
    got.zooms ? `${got.zooms} zoom${got.zooms === 1 ? '' : 's'} ${level === 0 ? 'gentler' : level === 2 ? 'bigger' : 'as made'}` : ''].filter(Boolean);
  toast(`${L.label}${bits.length ? ': ' + bits.join(', ') : ''}. New sounds and graphics follow it too. ⌘Z puts it back.`, 5000);
}

/** The control: a row of three keys with what the lit one does under it. */
export function hypeRow(app) {
  const cur = hypeLevel(app.doc);
  return el('div', { class: 'hype-row', title: 'How loud the whole video feels: the graphics’ look, how hard the sound effects hit, how far the zooms push in' },
    el('div', { class: 'hype-head' }, el('span', { class: 'engr', text: 'HYPE' }), el('small', { text: HYPE[cur].sub })),
    el('div', { class: 'hype-keys' }, ...HYPE.map((h, i) => el('button', {
      type: 'button', class: 'hype-key' + (i === cur ? ' on' : ''), 'data-hype': h.id, text: h.label, title: h.sub,
      onclick: () => { if (i !== cur) setHype(app, i); } }))));
}
