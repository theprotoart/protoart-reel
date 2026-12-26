// (1.21) THE NEW LAYOUT, for someone opening Reel for the first time (and the analog deck stays: reels, LED clock, keys).
//   · the left panel is one list, Add: Text, Animations, Graphics, Zoom & highlight, Your character, Music & sounds,
//     Your videos & pictures. Click one and it fills the panel; ‹ Add goes back. More tools has everything else.
//   · five quick tools over the picture: Zoom, Highlight, Arrow, Text, Draw. Each lands at the playhead
//   · with nothing selected, the right panel has three next steps (and the rest one click away)
//   · the top bar: the name, Undo and Redo, Save, search, Export; the tool bar keeps only the everyday controls
// Nothing about the project changes: the same commands, laid out differently. Classic layout: ⌘F › Classic layout.
import { el } from './ui.js';
import { hypeRow } from './hype.js';
import { spotRow } from './spotlight.js';
import { musicBed, videoEnd, fitSource } from './musicfit.js';

const KEY = 'reel.layout';
// (new to Reel, nothing chosen yet: the new layout)
export const calmOn = () => { try { return localStorage.getItem(KEY) !== 'classic'; } catch { return true; } };

// More tools, in groups: [label, hint, command]
export const STAGES = [
  { id: 'record', label: 'Record', tools: [
    ['Record screen', 'Screen, camera and mic together', 'record'],
    ['Record the voice again', 'Punch in over a part, at the same level as the take', 'punch-in'],
    ['Voice-over', 'Your voice from the playhead, on its own track', 'voice-over'],
    ['Takes', 'Split a recording into takes, keep or drop each', 'takes'],
    ['Add media', 'Videos, pictures and sound from your Mac', 'import'],
    ['Clone my voice', 'Read a short passage, then fix a line by typing it', 'clone-voice'],
  ] },
  { id: 'edit', label: 'Edit', tools: [
    ['Remove ums and pauses', 'Lists every filler to keep or cut', 'ums'],
    ['Close the gaps', 'Takes out the empty space in the edit', 'close-gaps'],
    ['Split at the playhead', 'S', 'split'],
    ['Pick parts', 'Drag over the parts of a long video to keep', 'keep-part'],
    ['Auto edit', 'Reel edits it for YouTube, Shorts or a podcast', 'auto-edit'],
    ['Film cuts', 'L-cut, J-cut, smash cut, jump cut at the playhead', 'film-cuts'],
    ['Find shorts', 'The best moments, ready to export', 'find-shorts'],
  ] },
  { id: 'explain', label: 'Explain', tools: [
    ['Smart zoom', 'Zooms where you click, all the way through', 'auto-zoom'],
    ['Zoom between two frames', 'Pan and zoom from a start box to an end box', 'dynamic-zoom'],
    ['Titles', 'Step titles and lower thirds', 'titles'],
    ['Graphics', 'Arrows, bursts, lower thirds, charts', 'callouts-browser'],
    ['Character poses', 'Your character, pointing the right way', 'characters'],
    ['Make a picture', 'An AI picture for the edit, on this Mac', 'aiimage'],
  ] },
  { id: 'polish', label: 'Polish', tools: [
    ['Captions', 'Word by word, made on this Mac', 'auto-captions'],
    ['Talking text', 'Your words on screen as you say them', 'talking-text'],
    ['Auto mix', 'Music ducks under your voice', 'auto-mix'],
    ['Mixer', 'Every track’s level', 'sound'],
    ['Clean up the sound', 'Noise, clicks, hum and esses out', 'spectral'],
    ['Voices', 'Natural speech from text, in your own voice too', 'voices'],
    ['Style packs', 'A whole look in one click', 'styles'],
    ['Match colour', 'Make the camera match the screen', 'match-colour'],
    ['Transitions', 'Fades and cuts between clips', 'transitions'],
  ] },
  { id: 'share', label: 'Share', tools: [
    ['Export', 'Save the finished video', 'export'],
    ['Vertical version', 'Follows you or the pointer', 'make-vertical'],
    ['Thumbnail', 'From a frame, with your character', 'thumbnail'],
    ['Title, description and chapters', 'Written from what you say', 'writer'],
  ] },
];

// the quick tools over the picture: [short, what it does, command, colour]
export const RAIL = [
  ['Zoom', 'Zoom in: drag a box round what to push in on; it holds, then eases back out', 'punch-zoom', '#5b8def'],
  ['Highlight', 'Highlight: drag a box round what to show; the rest dims', 'callout-area', '#ffb02a'],
  ['Arrow', 'Arrow at the playhead: drag it to what it points at', 'insert-shape', '#f0705f'],
  ['Text', 'Text at the playhead', 'insert-text', '#4fc2c6'],
  ['Draw', 'Draw on the picture, like a marker on glass', 'annotate', '#e7e3da'],
];

// the Add list: [id, name, what's in it, icon, colour, what it opens: a preset page ('page:…'), the media, or a list of tools]
const ZOOM_TOOLS = [
  ['Zoom in', 'Push in on a box; it holds, then eases out', 'punch-zoom'],
  ['Smart zoom', 'Zooms where you click, all the way through', 'auto-zoom'],
  ['Zoom between two frames', 'Pan and zoom from a start box to an end box', 'dynamic-zoom'],
  ['Highlight', 'A box stays bright; the rest dims', 'callout-area'],
  ['Circle it', 'Draw round it; the rest dims', 'callout-freehand'],
  ['Magnify', 'A loupe over what to show bigger', 'callout-magnify'],
];
export const ADD = [
  ['text', 'Text', 'Titles and lower thirds', 'text', '#4fc2c6', 'page:title'],
  ['anim', 'Animations', 'Type your own words', 'anim', '#ffb02a', 'page:anim'],
  ['graphics', 'Graphics', 'Arrows, shapes, side-by-sides', 'arrow', '#f0705f', 'page:element'],
  ['zoom', 'Zoom & highlight', 'Push in, spotlight, magnify', 'zoom', '#5b8def', 'tools'],
  ['char', 'Your character', 'Poses that point and react', 'me', '#c58cf0', 'page:char'],
  ['sound', 'Music & sounds', 'Whooshes, pops, risers', 'music', '#62c554', 'page:sound'],
  ['media', 'Your videos & pictures', 'Recordings, files, AI pictures', 'media', '#e7e3da', 'media'],
];
// Fix & finish, under Add: the sound and the repair tools, each a list of its own
const SOUND_TOOLS = [
  ['Voice-over', 'Your voice from the playhead, on its own track (⇧⌘R)', 'voice-over'],
  ['Auto mix', 'Your voice up, music dips under it, levels even', 'auto-mix'],
  ['Mixer', 'Every track’s level, mute and solo', 'sound'],
  ['Clean up the sound', 'Noise, clicks, hum and esses out', 'spectral'],
  ['Fit the music to the video', 'Longer or shorter, ending on the beat', 'music-fit'],
  ['Record the voice again', 'Punch in over a part, at the same level as the take', 'punch-in'],
  ['Voices', 'Natural speech from text, in your own voice too', 'voices'],
  ['Bleep a word', 'Mark it with In and Out (I, O), then bleep it: on a Censor track under the voice (⌃⌘B)', 'censor-bleep'],
  ['Bleep swearing', 'Finds the words and bleeps them', 'bleep'],
  ['Master and plug-ins', 'The whole mix’s EQ, loudness and Audio Units', 'master'],
];
const REPAIR_TOOLS = [
  ['Check & repair', 'Missing or damaged files, a clean copy, the preview', 'repair'],
  ['Put the sound back in sync', 'When the voice drifts from the picture', 'resync'],
  ['Steady a shaky video', 'Smooths a hand-held shot', 'stabilize'],
  ['Versus video', 'Pieces missing or in the wrong place: put them back', 'versus'],
  ['Privacy check', 'Emails, passwords, keys and pop-ups on your screen recordings, found to blur (on this Mac)', 'privacy-check'],
  ['Troubleshooting', 'What to try when something’s wrong', 'troubleshoot'],
];
export const FIX = [
  ['mix', 'Sound', 'Mix & clean', 'mix', '#62c554', SOUND_TOOLS],
  ['repair', 'Repair', 'Files, sync', 'fix', '#f0705f', REPAIR_TOOLS],
];
// More tools: the stages' tools (less what Add has), and the picture's other tools
const MORE_EXTRA = { id: 'picture', label: 'On the picture', tools: [
  ['Versus video', 'A vs B from a two-window take: rounds, scoreboard, winner', 'versus'],
  ['Note', 'A short label with a line to it', 'insert-callout'],
  ['Markup', 'Sketch a shape and it comes out clean', 'markup'],
  ['Frame guide', 'What a vertical, 4:5 or square version keeps', 'frame-guide'],
  ['Transitions', 'Fades and cuts between clips', 'page:trans'],
  ['Motion', 'Moves for a clip: slide, pop, drift', 'page:motion'],
  ['Style packs', 'A whole look in one click', 'page:style'],
  ['Classic layout', 'Every tool, the way Reel used to look', 'toggle-layout'],
] };
const COVERED = new Set(['export', 'titles', 'callouts-browser', 'characters', 'auto-zoom', 'dynamic-zoom', 'styles', 'transitions', 'film-cuts', ...[...SOUND_TOOLS, ...REPAIR_TOOLS].map(t => t[2])]);
const GROUP = { record: 'Record', edit: 'Cut and tidy', explain: 'Explain', polish: 'Polish', share: 'Share' };
const moreGroups = () => [...STAGES.map(st => ({ label: GROUP[st.id], tools: st.tools.filter(t => !COVERED.has(t[2])) })).filter(g => g.tools.length), MORE_EXTRA];

/** The next steps for the right panel (nothing selected, new layout): three, the rest one click away. */
export function finishList(app) {
  const d = app.doc;
  const caps = (d?.captions || []).length, marks = (d?.markers || []).length;
  const items = [
    ['Tidy the talking', 'Ums and long pauses, shown first', 'ums', false],
    ['Add captions', caps ? `${caps} caption${caps === 1 ? '' : 's'}` : 'Word by word, on this Mac', 'auto-captions', caps > 0],
    ['Music under your voice', 'It dips while you talk', 'auto-mix', false],
    ['Close the gaps', 'The dead air between clips', 'close-gaps', false],
    ['A vertical version', 'Follows the pointer or the speaker', 'make-vertical', false],
    ['Chapters for YouTube', marks >= 2 ? `${marks} markers ready to name` : 'Add markers (M), then write them', 'writer', marks >= 2],
    // (1.23) screen reading: private details before it goes out; names for the parts from what's on screen
    ['Privacy check', d?.privacyChecked ? 'Checked: run it again after changes' : 'Emails, passwords, keys on screen, found to blur', 'privacy-check', !!d?.privacyChecked],
    ['Names from the screen', 'Your rounds, parts or chapters named from what’s on screen; the YouTube description', 'names-from-screen', false],
    ['Thumbnail', 'From a frame, with your character', 'thumbnail', false],
  ];
  // (1.23) a voice-over, always to hand (it was only in the Sound list)
  items.splice(Math.min(1, items.length), 0, ['Record a voice-over', 'Your voice from the playhead, on its own track (⇧⌘R)', 'voice-over', false]);
  // (1.23) a story's parts: ＋ STEP here, and a tutorial's "what you'll need"
  { const pk = ['tutorial', 'documentary', 'review', 'reaction'].find(k => k === d?.style || k === d?.plan?.kind);
    if (pk) { const one = { tutorial: 'step', documentary: 'chapter', review: 'part', reaction: 'moment' }[pk];
      items.unshift([`A new ${one} here`, `At the playhead: its title; put a recording in and the rest moves over`, 'part-here', false]);
      if (pk === 'tutorial') items.splice(1, 0, ['What you’ll need', d.storyItems ? `${d.storyItems.split('\n').length} items, ticked off at step 1` : 'A list of items, ticked off at the start', 'story-items', !!d.storyItems]); } }
  // (1.23) a story template's plan: record the next part first
  if (d?.plan?.parts?.length) {
    const done = (d.labels || []).filter(l => l.plan || l.part).length + (d.versusList || []).reduce((n, v) => n + (v.rounds || []).length, 0);
    const next = d.plan.parts[done];
    if (next) items.unshift([`Record ${d.plan.title.toLowerCase()} ${done + 1}: ${next}`, done ? `${done} of ${d.plan.parts.length} done · MARK on the panel moves to the next` : `${d.plan.parts.length} planned · the panel shows each one as you go`, 'record', false]);
  }
  // (1.21) a recording of two windows: the versus video first (build it, or change its winners, swap, repair)
  if (d?.media?.some(m => m.role === 'screen2') || d?.clips?.some(c => c.vsSide) || (d?.versusList || []).length) {
    const built = (d.versusList || []).length || d.versus;
    items.unshift(['Versus video', built ? 'Change winners, swap sides, repair' : 'Rounds, scoreboard and a winner', 'versus', false]);
    if (built && (d.versusList || []).some(v => v.sections)) items.splice(1, 0, ['Resync graphics & sounds', 'Versus graphics and their sounds back in line with your ⚔ rounds', 'versus-reline', false]); // (1.23)
    const secs = d.versus?.sections && (d.versusList || []).every(v => v.sections);
    if (built) items.splice(1, 0, ['A new round starts here', 'At the playhead: a new ⚔ section on the ruler', 'versus-round', false], ...(secs ? [] : [['Line up the versus video', 'Splashes, energy bars and results back in place', 'versus-lineup', false]])); // (1.22)
    const tags = new Set((d.clips || []).filter(c => c.versus && c.type === 'element').map(c => c.versus));
    if (tags.size > 1 && !secs) items.splice(1, 0, ['Join the versus videos', `${tags.size} separate ones: make them one fight`, 'versus-join', false]);
  }
  // (1.23) the music bed stops before the video does (or runs past it): fit it to the whole video, first in the list
  if (d?.clips?.length) {
    const bed = musicBed(d);
    if (bed) {
      const from = bed.musicFit ? fitSource(d, bed).first.start : bed.start, ends = bed.start + bed.duration, vEnd = videoEnd(d);
      const mm = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
      if (Math.abs(ends - vEnd) > 3 && vEnd - from > 5) items.unshift(['Fit the music to the whole video', `${ends < vEnd ? 'It stops' : 'It runs on'} at ${mm(ends)}; the video ends at ${mm(vEnd)}. One click: longer or shorter, on the beat`, 'music-fit', false]);
    }
  }
  const all = !!app._calmAllSteps, shown = all ? items : items.slice(0, 3);
  return el('div', { class: 'calm-finish' },
    el('h3', { text: 'Next steps' }),
    el('p', { class: 'note', text: 'Click anything on the timeline to change it here.' }),
    hypeRow(app), // (1.23) the whole video's energy, one control
    spotRow(app), // (1.23) the spotlight: left, neither or right, here
    ...shown.map(([label, sub, cmd, done]) => el('button', { class: 'calm-check' + (done ? ' done' : ''), type: 'button', 'data-cmd': cmd, onclick: () => app.cmd(cmd) },
      el('span', { class: 'cc-box', text: done ? '✓' : '' }),
      el('span', { class: 'cc-text' }, el('b', { text: label }), el('small', { text: sub })))),
    el('button', { class: 'calm-more-steps', type: 'button', text: all ? 'Show fewer' : `Show ${items.length - 3} more`, onclick: () => { app._calmAllSteps = !all; app.inspector?.render(); } }));
}

export function initCalm(app) {
  const bar = document.getElementById('titlebar'), lib = document.getElementById('library'), wrap = document.getElementById('stage-wrap');
  if (!bar || !lib || !wrap) return;

  // the top bar: Undo, Redo, Export (and the classic layout's way in)
  const key = (cls, label, title, cmd) => el('button', { class: `hw no-drag ${cls}`, type: 'button', 'aria-label': title, title, onclick: () => app.cmd(cmd) }, el('span', { text: label }));
  const undo = key('calm-undo', '↶', 'Undo (⌘Z)', 'undo'), redo = key('calm-redo', '↷', 'Redo (⇧⌘Z)', 'redo');
  const exportBtn = el('button', { id: 'calm-export', type: 'button', text: 'Export', title: 'Export (⌘E): save the finished video', onclick: () => app.cmd('export') });
  const tryBtn = el('button', { id: 'btn-layout', class: 'hw no-drag', type: 'button', text: 'NEW LAYOUT', 'data-cmd': 'toggle-layout', title: 'A simpler layout: one Add list on the left, five quick tools over the picture. Switch back any time (⌘F › Classic layout).', onclick: () => setCalm(app, true) });
  document.getElementById('mode-switch')?.after(tryBtn);
  const acts = document.getElementById('title-actions');
  acts?.prepend(undo, redo);
  // a new recording, red, beside Export; and the way back to Projects, beside the name
  const recBtn = el('button', { id: 'calm-record', class: 'hw no-drag', type: 'button', title: 'New recording (⌘R): your screen, a window, the camera or your voice', onclick: () => app.cmd('record') },
    el('i', { class: 'rec-dot' }), el('span', { text: 'RECORD' }));
  acts?.append(recBtn, exportBtn);
  const homeBtn = el('button', { id: 'calm-home', class: 'hw no-drag', type: 'button', title: 'Back to Projects (⌘W). It saves first.', onclick: () => app.cmd('home') }, el('span', { text: '‹ PROJECTS' }));
  document.getElementById('doc-name')?.before(homeBtn);

  // the Add list, at the top of the left panel; it's the whole panel until one is picked
  const add = el('div', { id: 'calm-add' });
  lib.prepend(add);
  let view = 'home';
  const lp = app.library, show = lp.showPresets.bind(lp);
  // (anything that opens a page itself, ⌘F or a menu, shows it with ‹ Add above it)
  lp.showPresets = page => { show(page); if (!document.body.classList.contains('calm')) return; view = page ? 'page:' + page : view === 'media' ? 'media' : 'home'; draw(); };
  const go = v => {
    const pageOf = v.startsWith('page:') ? v.slice(5) : null;
    view = v;
    if (pageOf) show(pageOf); else show(null);
    draw();
    lib.scrollTop = 0;
  };
  const ico = (name, colour) => el('i', { class: `add-ico ai-${name}`, style: { '--c': colour } }, el('b', { class: `rail-ico ri-${name}` }));
  const row = ([label, hint, cmd]) => el('button', { type: 'button', class: 'calm-tool', 'data-cmd': cmd, title: hint,
    onclick: () => (cmd.startsWith('page:') ? go(cmd) : cmd === 'frame-guide' ? app.frameGuide?.menu(document.getElementById('calm-quick')) : app.cmd(cmd)) },
    el('b', { text: label }), el('small', { text: hint }));
  const titleOf = () => { const a = ADD.find(x => x[5] === view || (view === 'tools:zoom' && x[0] === 'zoom')) || FIX.find(x => view === 'tools:' + x[0]); return a ? a[1] : view === 'more' ? 'More tools' : view.startsWith('page:') ? ({ trans: 'Transitions', motion: 'Motion', style: 'Style packs', cut: 'Cut transitions', fav: 'Favourites', film: 'Film cuts', auto: 'Auto' }[view.slice(5)] || 'Add') : 'Add'; };
  const draw = () => {
    lib.dataset.add = view === 'home' ? 'home' : view === 'media' ? 'media' : view.startsWith('page:') ? 'page' : 'list';
    if (view === 'home') {
      add.replaceChildren(el('div', { class: 'add-head' }, el('span', { class: 'engr', text: 'ADD' })),
        ...ADD.map(([id, name, sub, icon, colour, opens]) => el('button', { type: 'button', class: 'add-cat', 'data-add': id, onclick: () => go(opens === 'tools' ? 'tools:' + id : opens) },
          ico(icon, colour), el('span', { class: 'add-txt' }, el('b', { text: name }), el('small', { text: sub })), id === 'anim' ? el('em', { class: 'add-new', text: 'NEW' }) : null)),
        el('div', { class: 'add-head add-sub' }, el('span', { class: 'engr', text: 'FIX & FINISH' })),
        el('div', { class: 'add-pair' }, ...FIX.map(([id, name, sub, icon, colour]) => el('button', { type: 'button', class: 'add-cat add-half', 'data-add': id, onclick: () => go('tools:' + id) },
          ico(icon, colour), el('span', { class: 'add-txt' }, el('b', { text: name }), el('small', { text: sub }))))),
        el('div', { class: 'add-gap' }),
        el('button', { type: 'button', class: 'add-more', 'data-add': 'more', text: 'More tools (captions, film cuts, looks…) ›', onclick: () => go('more') }));
      return;
    }
    const head = el('div', { class: 'add-head' }, el('button', { type: 'button', class: 'add-back hw', 'aria-label': 'Back to Add', title: 'Back to Add', onclick: () => go('home') }, el('span', { text: '‹ ADD' })),
      el('span', { class: 'add-title', text: titleOf() }));
    if (view === 'tools:zoom') add.replaceChildren(head, ...ZOOM_TOOLS.map(row));
    else if (view.startsWith('tools:') && FIX.some(f => 'tools:' + f[0] === view)) add.replaceChildren(head, ...FIX.find(f => 'tools:' + f[0] === view)[5].map(row));
    else if (view === 'more') add.replaceChildren(head, ...moreGroups().flatMap(g => [el('div', { class: 'add-group', text: g.label }), ...g.tools.map(row)]),
      el('p', { class: 'calm-tools-more', text: 'Anything else: ⌘F, or right-click a clip.' }));
    else add.replaceChildren(head);
  };

  // the quick tools over the picture
  const rail = el('div', { id: 'calm-quick', role: 'toolbar', 'aria-label': 'Quick tools' },
    ...RAIL.map(([short, what, cmd, colour]) => el('button', { type: 'button', class: 'calm-rail-btn', 'data-cmd': cmd, 'data-rail': short.toLowerCase(), title: what, 'aria-label': what, style: { '--c': colour },
      onclick: () => app.cmd(cmd) },
      el('i', { class: `rail-ico ri-${short.toLowerCase()}` }), el('span', { text: short }))));
  wrap.prepend(rail);

  // the editor open or the Projects screen showing (the new layout is for the editor)
  const editor = document.getElementById('editor');
  const editing = () => document.body.classList.toggle('editing', !!editor && !editor.classList.contains('hidden'));
  if (editor) new MutationObserver(editing).observe(editor, { attributes: true, attributeFilter: ['class'] });
  editing();
  app._calmDraw = draw;
  app._calmGo = go;
  draw();
  apply(app);
}

function apply(app) {
  const on = calmOn();
  document.body.classList.toggle('calm', on);
  app._calmDraw?.();
  window.dispatchEvent(new Event('resize')); // the top bar and the preview refit
  if (app.doc) app.inspector?.render();
}

export function setCalm(app, on) {
  try { localStorage.setItem(KEY, on ? 'calm' : 'classic'); } catch { /* not remembered */ }
  apply(app);
}
