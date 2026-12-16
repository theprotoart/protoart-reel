// (1.23) THE HYPE SLIDER: one control for how loud the whole video feels. Calm · Lively · Hype.
// Each level sets the versus graphics' look, how hard the sound effects hit and how far the zooms push in.
// The levels are factors on what you made (your own levels are kept underneath, so going back is exact).
export const HYPE = [
  { id: 'calm', label: 'Calm', sub: 'Clean cards, soft sounds, gentle zooms', look: 'clean', sound: 0.45, zoom: 0.6 },
  { id: 'lively', label: 'Lively', sub: 'Arcade graphics, sounds and zooms as made', look: 'arcade', sound: 1, zoom: 1 },
  { id: 'hype', label: 'Hype', sub: 'Arcade, heavy hits, big punchy zooms', look: 'arcade', sound: 1.4, zoom: 1.4 },
];
/** The project's level (an index into HYPE; a project that never set one is Lively: nothing changed). */
export const hypeLevel = doc => (Number.isInteger(doc?.hype) && HYPE[doc.hype] ? doc.hype : 1);
export const hypeOf = doc => HYPE[hypeLevel(doc)];
/** How loud a sound effect placed now should be, for the level asked (vol: its own level). */
export const hypeVol = (doc, vol) => Math.min(2, vol * hypeOf(doc).sound);

const isZoom = a => a && a.props && typeof a.props.scale === 'number';
/**
 * Sets the level on a project, inside a commit: every sound effect's volume and every zoom's push-in from the
 * level's factors (each one's own level kept as .base). Returns { sounds, zooms } counted. (The look is the
 * versus module's: the caller does that.)
 */
export function setHypeDoc(d, level) {
  const from = hypeOf(d), to = HYPE[level];
  let sounds = 0, zooms = 0;
  const sfxMedia = new Set((d.media || []).filter(m => m.sfx).map(m => m.id));
  for (const c of d.clips || []) {
    if (c.type === 'media' && sfxMedia.has(c.media)) {
      const a = c.audio || (c.audio = {});
      const vol = a.volume ?? 1;
      if (typeof a.base !== 'number') a.base = vol / from.sound;
      a.volume = Math.min(2, Math.round(a.base * to.sound * 1000) / 1000);
      sounds++;
    }
    for (const a of c.actions || []) {
      if (!isZoom(a) || a.props.scale <= 1.001) continue;
      if (typeof a.base !== 'number') a.base = 1 + (a.props.scale - 1) / from.zoom;
      a.props = { ...a.props, scale: Math.round((1 + (a.base - 1) * to.zoom) * 1000) / 1000 };
      zooms++;
    }
  }
  d.hype = level;
  return { sounds, zooms };
}
