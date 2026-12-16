// (1.23) STYLE KITS: the style you picked in the arcade (Versus, Tutorial, Review, Documentary, Reaction) is the
// project's look: titles, lower thirds and new text come in its fonts and colours, and the versus graphics in its
// look. Nothing is shut out: every title still comes in any style (MY STYLE off in Titles shows them as made), and
// the project's style can be changed any time (Project › Style), or set to none.
export const KITS = {
  versus: { name: 'Versus', font: 'Impact', head: 'Impact', color: '#ffffff', accent: '#ff2bd6', accent2: '#18e6ff', ink: '#14041a', stroke: '#14041a', look: 'arcade' },
  tutorial: { name: 'Tutorial', font: 'Avenir Next', head: 'Avenir Next Condensed', color: '#ffffff', accent: '#3ff2a0', accent2: '#ffd23f', ink: '#04261b', stroke: '#04261b', look: 'clean' },
  review: { name: 'Review', font: 'Avenir Next Condensed', head: 'Avenir Next Condensed', color: '#ffffff', accent: '#ff4d4d', accent2: '#ffcc33', ink: '#2a0606', stroke: '#2a0606', look: 'clean' },
  documentary: { name: 'Documentary', font: 'Georgia', head: 'Georgia', color: '#f5e6c8', accent: '#ffb347', accent2: '#f5e6c8', ink: '#231a10', stroke: '#000000', look: 'clean' },
  reaction: { name: 'Reaction', font: 'Avenir Next Condensed', head: 'Impact', color: '#ffffff', accent: '#b36bff', accent2: '#ff6bd5', ink: '#1c0f2e', stroke: '#1c0f2e', look: 'arcade' },
};
export const kitOf = doc => KITS[doc?.style] || null;

const WARM = new Set(['#ffb02a', '#e8261c', '#ff5ca8', '#ffd9a0', '#7dff9a']);
const dark = hex => { const n = parseInt(String(hex).replace('#', '').slice(0, 6), 16); if (Number.isNaN(n)) return false; return ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 < 90; };
/** A text look in the kit: its fonts (a code font stays), its colours for the template's accent, light and dark text. */
export function kitText(text, kit) {
  if (!kit) return text;
  const out = { ...text };
  if (!/menlo|mono|courier/i.test(out.font || '')) out.font = (out.size || 0) >= 120 ? kit.head : kit.font;
  const col = String(out.color || '#ffffff').toLowerCase();
  out.color = WARM.has(col) ? kit.accent : dark(col) ? kit.ink : kit.color;
  if (out.strokeColor) out.strokeColor = kit.stroke;
  return out;
}
/** A box or shape in the kit's accent. */
export function kitShape(shape, kit) {
  if (!kit) return shape;
  const col = String(shape.color || '').toLowerCase();
  return { ...shape, color: col === '#ffffff' ? col : kit.accent };
}
