// (1.23) Clip colours: tint a clip, or a whole track, so parts of a busy timeline are easy to tell apart (like
// ScreenFlow's and Final Cut's clip colours). A clip's own colour wins over its track's; Default takes it off.
import { popMenu, toast } from './ui.js';

export const CLIP_COLORS = [
  ['Red', '#b8403f', '🟥'], ['Orange', '#c46a24', '🟧'], ['Yellow', '#b39a1f', '🟨'], ['Green', '#3e8a46', '🟩'],
  ['Teal', '#22808a', '🟦'], ['Blue', '#3a5fb8', '🔵'], ['Purple', '#7a48b0', '🟪'], ['Pink', '#b44a8a', '🩷'], ['Grey', '#5c5f66', '⬜'],
];

/** The colour a clip shows: its own, else its track's, else null (the usual colour for its kind). */
const HEX = /^#[0-9a-f]{6}$/i; // only a plain colour from a project file (it goes into a style)
export function clipTint(doc, c) { const v = c.color || doc.tracks.find(t => t.id === c.track)?.color; return HEX.test(v || '') ? v : null; }

/** A menu of colours for the selected clips (or the given ids), or for a track when `track` is given. */
export function colorMenu(app, x, y, { track = null, ids = null } = {}) {
  const pick = hex => {
    if (track) {
      app.commit(d => { const t = d.tracks.find(k => k.id === track.id); if (t) { if (hex) t.color = hex; else delete t.color; } });
      toast(hex ? `${track.name || 'Track'}: its clips are tinted now (a clip’s own colour still wins).` : 'Track colour taken off.', 3000);
      return;
    }
    const sel = ids || app.selection.clips;
    if (!sel.length) { toast('Select a clip first.', 2500); return; }
    app.commit(d => { for (const c of d.clips) if (sel.includes(c.id)) { if (hex) c.color = hex; else delete c.color; } });
    toast(hex ? `Colour set on ${sel.length} clip${sel.length === 1 ? '' : 's'}.` : 'Clip colour taken off.', 2500);
  };
  popMenu(x, y, [
    ...CLIP_COLORS.map(([name, hex, sw]) => [`${sw}  ${name}`, () => pick(hex)]),
    null,
    [track ? 'Default (no track colour)' : 'Default (the usual colour)', () => pick(null)],
  ]);
}
