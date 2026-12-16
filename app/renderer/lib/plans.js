// (1.23) STORY TEMPLATES: a project that starts with its plan. Pick one, name the parts, record: the floating panel
// shows which part you're on (MARK moves to the next), and each part lands on the ruler as a named section.
// A Versus plan records two windows side by side, and you pick who won each round on the panel as you go.
export const STORIES = [
  { id: 'versus', name: 'Versus', sub: 'A vs B, round by round, with a winner', title: 'Round', versus: true, icon: '⚔',
    parts: ['Installation', 'Speed', 'Quality', 'Ease of use', 'Price'] },
  { id: 'tutorial', name: 'Tutorial', sub: 'Show how to do something, step by step', title: 'Step', icon: '①',
    parts: ['What you’ll make', 'Step 1', 'Step 2', 'Step 3', 'Wrap-up'] },
  { id: 'review', name: 'Product review', sub: 'Hook, the good, the bad, the verdict', title: 'Part', icon: '★',
    parts: ['The hook', 'What it is', 'The good', 'The bad', 'The verdict'] },
  { id: 'documentary', name: 'Documentary', sub: 'Chapters that tell a story', title: 'Chapter', icon: '◉',
    parts: ['Cold open', 'The question', 'How it started', 'The turn', 'What it means'] },
  { id: 'reaction', name: 'Reaction', sub: 'Set it up, react, sum it up', title: 'Part', icon: '!',
    parts: ['The setup', 'First look', 'Reaction', 'Takeaway'] },
];
/** The plan kept on the project: which story, its parts' names, and (versus) the two sides' names. */
export function planFor(story, parts, sides) {
  const clean = String(parts || '').split('\n').map(x => x.trim().slice(0, 60)).filter(Boolean).slice(0, 40);
  return { kind: story.id, title: story.title, versus: !!story.versus, parts: clean.length ? clean : story.parts.slice(),
    ...(story.versus ? { sides: [String(sides?.[0] || 'Left').slice(0, 30), String(sides?.[1] || 'Right').slice(0, 30)] } : {}) };
}
