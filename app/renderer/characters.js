// (1.12) CHARACTER: poses of a character for talking-head videos, in the Media panel. Click a pose to put it in at
// the playhead (standing in the bottom-right corner); with a character showing, the click changes it from there.
// Categories and pointing directions filter the poses; right-click a pose to change its categories. Reel comes
// with its own character; "+ ADD YOUR CHARACTER" brings in a folder of pictures as another.
import { el, toast, modal, promptText, popMenu, ask } from './ui.js';
import { uid } from './model.js';
import { CHAR_CATS, CHAR_POINT, POINT_FILTERS, CHAR_SIDES, putPose, planPoses, placePoses, removeAutoPoses } from './lib/characters.js';

const api = window.reel;
const st = { pack: null, cat: 'all', dir: null, packs: null, side: 'right' };
try { const s = JSON.parse(localStorage.getItem('reel.charPanel') || '{}'); Object.assign(st, { pack: s.pack || null, cat: s.cat || 'all', dir: s.dir || null, side: CHAR_SIDES[s.side] ? s.side : 'right' }); } catch { /* defaults */ }
const remember = () => { try { localStorage.setItem('reel.charPanel', JSON.stringify({ pack: st.pack, cat: st.cat, dir: st.dir, side: st.side })); } catch { /* fine */ } };
const src = (pack, file) => `app://reel/c/${pack.id}/${encodeURIComponent(file)}`;
const catName = k => (CHAR_CATS.find(c => c[0] === k) || [k, k])[1];

/** Draws the CHARACTER page into host. */
export async function openCharacters(app, host) {
  host.replaceChildren(el('div', { class: 'note', text: 'Loading characters…' }));
  try { st.packs = await api.charList(); } catch (e) { host.replaceChildren(el('div', { class: 'note', text: `Characters couldn’t be read: ${e.message}` })); return; }
  draw(app, host);
}

function draw(app, host) {
  const packs = st.packs || [];
  const pack = packs.find(p => p.id === st.pack) || packs[0];
  if (!pack) { host.replaceChildren(el('div', { class: 'char-page' }, addButton(app, host), el('p', { class: 'note', text: 'No characters yet.' }))); return; }
  st.pack = pack.id;
  const count = k => pack.poses.filter(q => q.cats.includes(k)).length;
  const cats = CHAR_CATS.filter(([k]) => count(k));
  if (st.cat !== 'all' && st.cat !== 'none' && !count(st.cat)) st.cat = 'all';
  const untagged = pack.poses.filter(q => !q.cats.length).length;
  if (st.cat === 'none' && !untagged) st.cat = 'all'; // (the last one without a category got one, or went)
  let shown = pack.poses.filter(q => st.cat === 'all' || (st.cat === 'none' ? !q.cats.length : q.cats.includes(st.cat)));
  const dirF = st.cat === 'pointing' && POINT_FILTERS.find(f => f[0] === st.dir);
  if (dirF) shown = shown.filter(q => dirF[2].includes(q.point));
  const chip = (k, label, n, on, onclick, title) => el('button', { class: 'chip' + (on ? ' on' : ''), text: n != null ? `${label} ${n}` : label, title: title || '', onclick });
  const page = el('div', { class: 'char-page' },
    el('div', { class: 'char-head' },
      packs.length > 1
        ? el('select', { class: 'char-pick', title: 'Which character', onchange: e => { st.pack = e.target.value; st.cat = 'all'; st.dir = null; remember(); draw(app, host); } },
          ...packs.map(p => el('option', { value: p.id, text: `${p.name} (${p.poses.length})`, selected: p.id === pack.id })))
        : el('b', { class: 'char-name', text: `${pack.name} · ${pack.poses.length} poses` }),
      el('span', { class: 'spacer' }),
      // (1.21) new poses for this character (yours or Reel's own)
      el('button', { class: 'tool char-add-poses', text: '+ ADD POSES', title: `Add pictures as new poses of ${pack.name} (PNG or WebP with a see-through background works best)`, onclick: async () => {
        let added = null;
        try { added = await api.charAddPoses(pack.id); } catch (e) { toast(e.message, 5000); return; }
        if (!added?.length) return;
        st.cat = 'none'; remember(); await openCharacters(app, host);
        toast(`${added.length} new pose${added.length === 1 ? '' : 's'} added (shown under No category). Right-click each to say what it is and which way it points.`, 6000);
      } }),
      addButton(app, host),
      el('button', { class: 'mini char-more', text: '⋯', title: 'More: removed poses, remove this character, show in Finder', onclick: e => popMenu(e.clientX, e.clientY, [
        ['Remove or delete a pose: right-click it', null],
        ['Add poses: + ADD POSES', null],
        (pack.hidden || []).length ? [`Removed poses (${pack.hidden.length})…`, () => removedPoses(app, host, pack)] : null,
        null,
        ['Show my characters in Finder', () => api.charReveal()],
        pack.builtIn ? ['Reel’s own character can’t be removed (its poses can)', null] : null,
        pack.builtIn ? null : [`Remove “${pack.name}”…`, async () => {
          if (!(await ask('Remove this character?', `“${pack.name}” and its ${pack.poses.length} poses go to the Trash. Videos that already use its poses keep them.`, 'Move to Trash', 'Keep it'))) return;
          try { await api.charRemove(pack.id); st.pack = null; await openCharacters(app, host); toast(`“${pack.name}” moved to the Trash.`, 3000); } catch (e) { toast(e.message, 4000); }
        }],
      ]) })),
    el('p', { class: 'note char-how', text: 'Click a pose to put it in at the playhead, at the bottom (where “New poses stand” says). Stop on the character and click another pose to change it from there (or select its clip to change the whole clip). Pointing poses turn to point at the middle. Right-click a pose to change its categories.' }),
    el('div', { class: 'lib-chips char-side' }, el('span', { class: 'char-side-label', text: 'New poses stand' }),
      ...Object.entries(CHAR_SIDES).map(([k, [label]]) => el('button', { class: 'chip' + (st.side === k ? ' on' : ''), text: label, title: `A new character goes in at the bottom ${k === 'center' ? 'in the middle' : k}. (One already in keeps its place when you change its pose; drag it in the viewer to move it.)`, onclick: () => { st.side = k; remember(); draw(app, host); } }))),
    el('div', { class: 'lib-chips char-cats' },
      chip('all', 'All', pack.poses.length, st.cat === 'all', () => { st.cat = 'all'; st.dir = null; remember(); draw(app, host); }),
      ...cats.map(([k, label]) => chip(k, label, count(k), st.cat === k, () => { st.cat = k; st.dir = null; remember(); draw(app, host); })),
      untagged ? chip('none', 'No category', untagged, st.cat === 'none', () => { st.cat = 'none'; remember(); draw(app, host); }, 'Poses with no category yet: right-click one to give it some') : null),
    st.cat === 'pointing' ? el('div', { class: 'lib-chips char-dirs' },
      chip('any', 'Any way', null, !dirF, () => { st.dir = null; remember(); draw(app, host); }),
      ...POINT_FILTERS.filter(f => pack.poses.some(q => q.cats.includes('pointing') && f[2].includes(q.point)))
        .map(([k, label, ways]) => chip(k, label, pack.poses.filter(q => q.cats.includes('pointing') && ways.includes(q.point)).length, st.dir === k, () => { st.dir = k; remember(); draw(app, host); }))) : null,
    !pack.builtIn && untagged === pack.poses.length ? el('p', { class: 'note', text: 'These poses have no categories yet. Right-click a pose to say what it is (happy, pointing…), and the buttons above fill in.' }) : null,
    el('div', { class: 'char-grid' }, ...shown.map(q => el('button', {
      class: 'char-tile' + (q.full ? ' full' : ''), type: 'button',
      title: `${q.name ? q.name.replace(/-/g, ' ') + ' · ' : ''}${q.cats.map(catName).join(', ') || 'No category'}${q.point ? ` · points ${q.point.replace('-', ' ')}` : ''}\nClick: put in at the playhead · right-click: categories`,
      onclick: () => usePose(app, pack, q),
      oncontextmenu: e => { e.preventDefault(); editPose(app, host, pack, q); },
    }, el('img', { src: src(pack, q.thumb), alt: q.cats.map(catName).join(', ') || q.id, loading: 'lazy', draggable: false }),
      q.point ? el('i', { class: 'char-dir', text: (CHAR_POINT.find(p => p[0] === q.point) || [, ''])[1].replace('At you', '◉') }) : null))),
    shown.length ? null : el('p', { class: 'note', text: 'No poses here.' }));
  host.replaceChildren(page);
}

function addButton(app, host) {
  return el('button', { class: 'tool char-add', text: '+ ADD YOUR CHARACTER', title: 'Bring in your own character: a folder of poses (PNG or WebP with see-through backgrounds works best)', onclick: async () => {
    const name = await promptText('Add your character', 'A name for it. Then pick the folder of poses (or the pictures themselves).', '', 'Pick the poses…');
    if (name == null) return;
    try {
      const id = await api.charAdd(name);
      if (!id) return;
      st.pack = id; st.cat = 'all'; st.dir = null; remember();
      await openCharacters(app, host);
      const p = st.packs.find(k => k.id === id);
      toast(`“${p?.name || name}” added with ${p?.poses.length || 0} poses. Right-click each to give it categories (happy, pointing…).`, 6000);
    } catch (e) { toast(e.message, 5000); }
  } });
}

/** Puts the pose in at the playhead (or swaps the selected or showing character for it). */
async function usePose(app, pack, pose) {
  if (!app.doc) { toast('Open a project first.', 3000); return; }
  const key = `${pack.id}/${pose.id}`, token = app.token;
  let r = null;
  if (!app.doc.media.some(m => m.charPose === key)) {
    try { r = await api.charImport(token, pack.id, pose.id); } catch (e) { toast(e.message, 4000); return; }
    if (app.token !== token) return;
  }
  let res = null;
  app.commit(d => {
    let m = d.media.find(x => x.charPose === key);
    if (!m) { m = { id: uid('m'), ...r, charPose: key }; d.media.push(m); }
    m.charFull = !!pose.full; if (pose.size) m.charSize = pose.size; else delete m.charSize; if (pose.point) m.charPoint = pose.point; else delete m.charPoint; if (pose.edge) m.charEdge = pose.edge; else delete m.charEdge;
    res = putPose(d, m, pose, app.player.time, app.selection.clips, { side: st.side });
  });
  if (!res) return;
  app.select([res.clip.id]);
  requestAnimationFrame(() => app.timeline?.reveal?.([res.clip.id]));
  toast(res.mode === 'new' ? 'Character in, bottom right, until the next pose (or 4 s). Drag its ends on the timeline to change how long.'
    : res.mode === 'from-here' ? 'Changed from here on.' : 'Pose changed.', 2500);
}

/** Right-click: what this pose is (its categories, which way it points, whole body or not). */
/** The poses taken out of a character: click one to bring it back. */
function removedPoses(app, host, pack) {
  const list = [...(pack.hidden || [])];
  const back = async qs => {
    try { for (const q of qs) await api.charTag(pack.id, q.id, { cats: q.cats, point: q.point, full: !!q.full }); } catch (e) { toast(e.message, 4000); return false; }
    return true;
  };
  const grid = el('div', { class: 'char-grid char-removed' });
  const drawGrid = () => grid.replaceChildren(...list.map(q => el('button', { class: 'char-tile', type: 'button', title: 'Bring this pose back', onclick: async () => {
    if (!(await back([q]))) return;
    list.splice(list.indexOf(q), 1); drawGrid(); openCharacters(app, host);
  } }, el('img', { src: src(pack, q.thumb), alt: q.id, loading: 'lazy', draggable: false }))));
  drawGrid();
  modal(`Removed poses · ${pack.name}`, el('div', {}, el('p', { class: 'note', text: 'Click a pose to bring it back.' }), grid), [
    { label: 'Bring them all back', onClick: async c => { if (await back(list)) { c(); openCharacters(app, host); } } },
    { label: 'Done', cls: 'hw amber', onClick: c => c() },
  ]);
}

function editPose(app, host, pack, q) {
  const box = el('div', { class: 'char-edit' });
  const cats = new Set(q.cats);
  let point = q.point || '', full = !!q.full;
  const render = () => box.replaceChildren(
    el('img', { class: 'char-edit-pic', src: src(pack, q.thumb), alt: '' }),
    el('div', {},
      el('p', { class: 'note', text: 'What is this pose? Pick every category that fits.' }),
      el('div', { class: 'lib-chips' }, ...CHAR_CATS.map(([k, label]) => el('button', { class: 'chip' + (cats.has(k) ? ' on' : ''), text: label, onclick: () => { if (cats.has(k)) cats.delete(k); else cats.add(k); render(); } }))),
      el('p', { class: 'note', text: 'Pointing: which way (as the picture is drawn)?' }),
      el('div', { class: 'lib-chips' }, el('button', { class: 'chip' + (!point ? ' on' : ''), text: 'Not pointing', onclick: () => { point = ''; render(); } }),
        ...CHAR_POINT.map(([k, label]) => el('button', { class: 'chip' + (point === k ? ' on' : ''), text: label, title: k.replace('-', ' '), onclick: () => { point = k; if (k) cats.add('pointing'); render(); } }))),
      el('label', { class: 'char-full' }, el('input', { type: 'checkbox', checked: full, onchange: e => { full = e.target.checked; } }), ' Whole body (sitting, crouching): drawn bigger so the head matches the others')));
  render();
  modal('Pose categories', box, [
    // (1.21) take a pose out of the list (kept aside: ⋯ › Removed poses brings it back; videos using it keep it)
    { label: 'Remove this pose', cls: 'hw red', onClick: async c => {
      try { await api.charTag(pack.id, q.id, { cats: q.cats, point: q.point, full: !!q.full, hidden: true }); } catch (e) { toast(e.message, 4000); return; }
      c(); await openCharacters(app, host);
      toast('Pose removed. ⋯ › Removed poses brings it back; videos already using it keep it.', 4500);
    } },
    { label: 'Delete for good…', cls: 'hw red', onClick: async c => {
      const mine = /^u\d+$/.test(q.id) || !pack.builtIn;
      if (!(await ask('Delete this pose for good?', mine ? 'Its picture goes to the Trash and it can’t be brought back from Removed poses. Videos already using it keep it.' : 'It’s one of the poses Reel comes with: it comes off the list for good (Remove this pose can be undone instead). Videos already using it keep it.', 'Delete', 'Keep it'))) return;
      try { await api.charDeletePose(pack.id, q.id); } catch (e) { toast(e.message, 4000); return; }
      c(); await openCharacters(app, host);
      toast('Pose deleted.', 3000);
    } },
    { label: 'Cancel', onClick: c => c() },
    { label: 'Save', cls: 'hw amber', onClick: async c => {
      const t = { cats: [...cats], point: point || undefined, full };
      try { await api.charTag(pack.id, q.id, t); } catch (e) { toast(e.message, 4000); return; }
      Object.assign(q, t); if (!point) delete q.point;
      c(); draw(app, host);
    } },
  ]);
}

/**
 * Auto Edit (1.12): the character across the video, its pose following what's said (words: timeline times).
 * pace: 'calm' | 'lively'; 'off' takes away what an earlier Auto Edit put in. Uses the character last picked on
 * the CHARACTER tab (or Reel's own). Returns how many poses it put in.
 */
export async function autoCharacter(app, words, pace, side = 'right') {
  if (pace === 'off' || !words?.length) { if (app.doc.clips.some(c => c.autoChar)) app.commit(d => removeAutoPoses(d)); return 0; }
  const packs = await api.charList().catch(() => []);
  const pack = packs.find(p => p.id === st.pack) || packs.find(p => p.builtIn) || packs[0];
  if (!pack || !pack.poses.length) return 0;
  const total = app.doc.clips.reduce((a, c) => Math.max(a, c.start + c.duration), 0);
  const plan = planPoses(words, pack.poses, { pace, total, side });
  if (!plan.length) return 0;
  // the poses it uses come into the project (once each)
  const token = app.token, got = new Map();
  for (const q of new Set(plan.map(x => x.pose))) {
    const key = `${pack.id}/${q.id}`;
    if (app.doc.media.some(m => m.charPose === key)) continue;
    try { got.set(key, await api.charImport(token, pack.id, q.id)); } catch { /* left out */ }
    if (app.token !== token) return 0;
  }
  let n = 0;
  app.commit(d => {
    const mediaOf = q => {
      const key = `${pack.id}/${q.id}`;
      let m = d.media.find(x => x.charPose === key);
      if (!m && got.has(key)) { m = { id: uid('m'), ...got.get(key), charPose: key }; d.media.push(m); }
      if (m) { m.charFull = !!q.full; if (q.size) m.charSize = q.size; if (q.point) m.charPoint = q.point; }
      return m;
    };
    n = placePoses(d, plan.filter(x => mediaOf(x.pose)), mediaOf, { side });
  });
  return n;
}

/**
 * (1.21) For a versus video: your character pointing one way ('left', 'right' or 'at-you') from the other side, from
 * at for dur seconds, tagged with the versus build so the next build takes it away. Your own character first (the one
 * already in this project), else the first one there is. No character or no such pose: nothing.
 */
export async function versusPose(app, dir, at, dur, tag) {
  const packs = await api.charList().catch(() => []);
  if (!packs.length) return null;
  const used = new Set(app.doc.media.filter(m => m.charPose).map(m => m.charPose.split('/')[0]));
  const pack = packs.find(p => used.has(p.id)) || packs[0];
  const poses = pack.poses || [];
  const pose = poses.find(q => q.point === dir && !q.full) || poses.find(q => q.point === dir) || (dir === 'at-you' ? null : poses.find(q => String(q.point || '').includes(dir)));
  if (!pose) return null;
  const key = `${pack.id}/${pose.id}`, token = app.token;
  let r = null;
  if (!app.doc.media.some(m => m.charPose === key)) { r = await api.charImport(token, pack.id, pose.id); if (app.token !== token) return null; }
  let clip = null;
  app.commit(d => {
    let m = d.media.find(x => x.charPose === key);
    if (!m) { m = { id: uid('m'), ...r, charPose: key }; d.media.push(m); }
    if (pose.point) m.charPoint = pose.point;
    const res = putPose(d, m, pose, at, [], { side: dir === 'left' ? 'right' : dir === 'right' ? 'left' : 'right' });
    if (res?.clip) { res.clip.duration = dur; res.clip.versus = tag; res.clip.name = 'Versus · your character'; clip = res.clip; }
  });
  return clip;
}
