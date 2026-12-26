// ProtoArt Reel editor: project state, commands, keyboard, and wiring between the parts.
import { kitOf, kitText, KITS } from './lib/stylekit.js';
import { STORIES, planFor } from './lib/plans.js';
import { bump as bumpNests, nestClips, unnest } from './lib/nest.js';
import { FrameGuide } from './frameguide.js';
import { initJump } from './jump.js';
import { assembleSpans, assembleParts, showOriginals } from './lib/assemble.js';
import { followFillers } from './model.js';
import { resync, recordingOffsets } from './lib/sync.js';
import { openRepair } from './repair.js';
import { openSpelling } from './spelling.js';
import { openTalkingText } from './talktext.js';
import { openBleep } from './bleep.js';
import { soundRoleOf, trackForRole } from './lib/soundrole.js';
import { ROLES as SOUND_ROLES } from './lib/automix.js';
import { Explain } from './explain.js';
import { Deck, makeReel } from './deck.js';
import { el, $, toast, modal, ask, promptText, popMenu, hint } from './ui.js';
import { installFaceplate, lamp, sevenSegment, screwCorners, screwBackground } from './gear.js';
import {
  History, timeFormat, withGroups, normalize, uid, duration, split, remove, newMediaClip, newTextClip, newCalloutClip, newShapeClip,
  freeTrack, layerTrack, addTrack, clearTrackTransitions, clearTrackEffects, autoNameTracks, emptyTracks, deleteEmptyTracks, clipEnd, propsAt, ANIMATABLE, mediaById, fmtTime, parseTimecode, isFree, openTrack,
  setSpeed, SPEED_STEPS, SPEED_MIN, SPEED_MAX, putKey,
  mergeOverlapTracks, removeRange, applyTrackLocks, homeVersusPieces, findGaps, closeGaps, smoothCuts, raisePip, openGap,
} from './model.js';
import { Player } from './player.js';
import { Timeline, LABEL_COLORS } from './timeline.js';
import { Inspector, addCalloutAt } from './inspector.js';
import { Library } from './library.js';
import { Overlay } from './overlay.js';
import { Markup } from './markup.js';
import { openRecorder } from './recorder.js';
import { openMusicFit, tryAnother } from './musicfit.js';
import { openGhost } from './ghost.js';
import { openExport } from './exporter.js';
import { openThumbnailStudio } from './thumbs.js';
import { openMatchColour } from './colormatch.js';
import { bgRemoved, setBgRemoved } from './filters.js';
import { openImageGenerator } from './imagegen.js';
import * as ops from './clipops.js';
import * as textops from './textops.js';
import { openTitles } from './titles.js';
import { autoZoom, cursorAt } from './cursor.js';
import { FORMATS as VFORMATS, reframeable, reframeDoc } from './lib/reframe.js';
import { STYLES as ZOOM_STYLES, analyse as zoomAnalyse, plan as zoomPlan, frameFraction, findPointer } from './autozoom.js';
import { LAPSE_PRESETS, plan as lapsePlan, apply as lapseApply, activityOf } from './timelapse.js';
import { showAbout } from './about.js';
import { speakerFocus } from './lib/faces.js';
import { openShorts } from './shorts.js';
import { installCommandSearch } from './cmdpalette.js';
import { openMixer } from './mixer.js';
import { bounceClips, bounceTrack, revertClips } from './bounce.js';
import { openWriter } from './writer.js';
import { runStabilize } from './filters.js';
import { openAutoMix, roleMenuItems, labelNudge, removeAutoMix, watchMixKey } from './automix.js';
import { initKeyPanel } from './keypanel.js';
import { describeChange, menuCase } from './lib/changes.js';
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
/** The REC key's face: the lamp, the word, and a small plate under it (shown when it's the big key in the panel). */
const recKey = (word, sub) => `<span class="dot"></span><span class="rk-word">${word}</span><span class="rk-sub">${sub}</span>`;
import { openMaster } from './master-ui.js';
import { openSettings } from './settings.js';
import { makeResizable } from './layout.js';
import { loadMachine } from './capability.js';
import { applyTheme, toggleTheme } from './theme.js';
import { pref, setPref } from './prefs.js';
import { autoCaptions, textEditor } from './transcript.js';
import { openPresetBrowser, autoTransitions, PACKS, speedJump, doFilmCut } from './fxlibrary.js';
import { openVoiceOver } from './voiceover.js';
import { openSpectral } from './spectral.js';
import { convertInEditor, conversionDialog } from './conform.js';
import { convertScreenflow, placeScreenflow } from './screenflow-import.js';
import { pluginEdited, shareDuplicateRenders } from './fx.js';
import { openNewDocument, applyStarter, STARTERS, starterThumb } from './presets.js';
import { ProxyQueue, proxyPrefs, setProxyPrefs, setProxyRam, previewFile } from './proxies.js';
import { fitHeader } from './headerfit.js';
import { openAutoEdit, openClipAutoEdit } from './autoedit.js';
import { openClapFinder, clapsOnTimeline, addClapMarkers } from './clapscan.js';
import { initToolbarGroups, initToolbarCustomize } from './toolbar.js';
import { calloutsMenu, openCalloutPlanner } from './callouts.js';
import { openTakes, initTakesButton, closeTakes } from './takes.js';
import { cleanCopy, videoToFix } from './picturefix.js';
import { openUms, closeUms, umCount, refreshUms, scanFillers, fillerCount, countFillersIn } from './umspanel.js';
import { applyDynZoom, hasDynZoom, zoomMoves } from './lib/dynzoom.js';

/**
 * Which part of the clip a new dynamic zoom covers (clip-local): the In–Out range where it overlaps the clip, or two
 * seconds from the playhead (the whole clip when it's shorter than three seconds).
 */
export function dzSection(app, c) {
  const r = app.doc.range, d = c.duration;
  if (r?.in != null && r?.out != null && r.out > c.start && r.in < c.start + d) return [Math.max(0, r.in - c.start), Math.min(d, r.out - c.start)];
  if (d < 3) return [0, d];
  let t0 = app.player.time - c.start;
  if (t0 < 0 || t0 > d - 0.5) t0 = 0;
  return [t0, Math.min(d, t0 + 2)];
}
import { loadShortcuts, handleShortcutKey } from './shortcuts.js';
import { syncTrackPlugins, watchLive } from './trackplugins.js';
import { openTransitions } from './transpicker.js';
import { initSimple, applyMode } from './simple.js';
import { initCalm, calmOn, setCalm } from './calm.js';

const api = window.reel;

/** (1.21) Two recorded windows side by side: each fitted into its half of the picture, with a little room round it. */
function sideBySide(doc, pairs) {
  const W = doc.canvas.width, H = doc.canvas.height;
  pairs.forEach(([c, m], i) => {
    if (!c || !m) return;
    const w = m.width || W, h = m.height || H;
    const fit = Math.min(W / w, H / h), half = Math.min((W * 0.48) / w, (H * 0.9) / h);
    Object.assign(c.props, { x: i ? 0.75 : 0.25, y: 0.5, scale: Number((half / fit).toFixed(4)), radius: 14, shadow: 30 });
  });
}

class App {
  constructor() {
    this.api = api;
    applyTheme();
    this.applyPrefs();
    screwBackground($('.brand-plate'), 7, 3); // (1.12: drawn in, so the plate drags the window like the rest of the bar)
    // home: a pair of reels on the hero plate, turning slowly (CSS animation; pauses when the editor opens)
    { const pair = el('div', { class: 'hero-reels' }); const a1 = makeReel(118), a2 = makeReel(118); a1.setFill(0.75); a2.setFill(0.3);
      // the tape leaves each pack at its outer edge, runs down round two guide rollers and past the
      // head block between them; it's drawn behind the reels so the flanges cover where it winds on
      const r1 = 59 * (0.3 + 0.62 * 0.75), r2 = 59 * (0.3 + 0.62 * 0.3), xL = 59 - r1, xR = 136 + 59 + r2, y = 150;
      const tape = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      tape.setAttribute('class', 'hero-tape'); tape.setAttribute('width', 254); tape.setAttribute('height', 166); tape.setAttribute('viewBox', '0 0 254 166');
      tape.innerHTML = `<path d="M${xL} 59 L${xL} ${y - 6} Q${xL} ${y} ${xL + 6} ${y} L${xR - 6} ${y} Q${xR} ${y} ${xR} ${y - 6} L${xR} 59" fill="none" stroke="#3a2618" stroke-width="2.4"/>
        <circle cx="${xL + 4}" cy="${y - 4}" r="5" class="hero-roller"/><circle cx="${xR - 4}" cy="${y - 4}" r="5" class="hero-roller"/>
        <rect x="111" y="${y - 9}" width="32" height="9" rx="2" class="hero-head"/>`;
      pair.append(tape, a1.svg, a2.svg); $('.hero-plate').append(pair); }
    this.lamps = {};
    for (const [k, c, label, on] of [['power', 'green', 'POWER', true], ['rec', 'red', 'REC', false], ['ernie', 'amber', 'ERNIE', false], ['saved', 'blue', 'SAVED', false]]) {
      const r = lamp(c, on, label);
      this.lamps[k] = r.lamp;
      $('#header-lamps').append(r);
    }
    this.lamps.rec.classList.add('blink');
    const segInto = (host, height, dim) => { let last = null; return t => { if (t === last) return; last = t; host.replaceChildren(sevenSegment(t, height, dim ? 'rgba(255,176,42,0.75)' : '#ffb02a')); }; };
    this.showTime = segInto($('#timecode'), 20);
    // click the playhead time to type one and jump there (1.11): as it shows (02:48:21 is 2 min 48 s, frame 21),
    // or 2:48, or seconds; +5 / −5 moves from where it is. Return goes, Esc leaves it
    {
      const tc = $('#timecode');
      tc.title = 'Click to type a time and jump the playhead there (02:48:21, 2:48, 168, +5)';
      tc.style.cursor = 'text';
      tc.addEventListener('click', () => {
        if (!this.doc || tc.querySelector('input')) return;
        const fps = this.doc.canvas.fps || 30;
        const box = el('input', { class: 'tc-entry', type: 'text', value: fmtTime(this.player.time, fps, true), spellcheck: 'false', autocomplete: 'off', 'aria-label': 'Go to time' });
        tc.append(box);
        box.focus(); box.select();
        let done = false;
        const close = () => { if (!done) { done = true; box.remove(); } };
        box.addEventListener('keydown', e => {
          e.stopPropagation(); // typing here isn't the editor's shortcuts
          if (e.key === 'Escape') { e.preventDefault(); close(); return; }
          if (e.key !== 'Enter') return;
          e.preventDefault();
          const t = parseTimecode(box.value, fps, this.player.time);
          if (t == null) { box.classList.add('bad'); toast('Type a time like 02:48:21 (minutes, seconds, frames), 2:48, or 168 seconds.', 3500); return; }
          close();
          this.seek(Math.min(t, duration(this.doc)));
        });
        box.addEventListener('input', () => box.classList.remove('bad'));
        box.addEventListener('blur', close);
      });
    }
    this.showDuration = segInto($('#duration'), 14, true);
    this.doc = null; this.token = null;
    this.history = new History();
    this.selection = { clips: [], action: null };
    this.dirty = false;
    this.previewZoom = 'fit';
    this.aiListeners = new Set();
    this.fxListeners = new Set();
    this.fxEditing = new Map(); // plug-in window slot -> { clip, item }
    this.player = new Player($('#preview'), this);
    this.proxies = new ProxyQueue(this);
    this.proxies.onChange(st => this._proxyLabel(st));
    this.timeline = new Timeline(this);
    this.applyPrefs(); // (the track height needs the timeline)
    this.inspector = new Inspector(this);
    this.library = new Library(this);
    this.deck = new Deck(this, $('#transport'));
    this.$playKey = $('#t-play');
    this.overlay = new Overlay(this);
    this.markup = new Markup(this); // ✎ Preview's Markup bar over the picture
    initJump(this); // (1.16) ◀ PART ▶ in the top bar
    this.frameGuide = new FrameGuide(this); // (1.16) the vertical / 4:5 / square frame guide over the picture
    this.afterDraw = () => this.overlay.update();
    this.player.onTime(t => {
      if (!this.doc) return;
      this.showTime(fmtTime(t, this.doc?.canvas.fps || 30, true));
      $('#t-play .kl').textContent = this.player.playing ? '❚❚' : '▶';
      this.timeline.updatePlayhead(t);
      if (!this.player.playing) { this.overlay.update(); this.inspector.onTime(); this._keepPlace(t); }
    });
    api.onMenu(cmd => this.cmd(cmd));
    if (api.onOpenProject) api.onOpenProject(p => this.open(Promise.resolve(p)));
    api.onAi(ev => { for (const l of this.aiListeners) l(ev); });
    if (api.onFxProgress) api.onFxProgress(p => { for (const l of this.fxListeners) l(p); });
    if (api.onFxEdited) api.onFxEdited(m => pluginEdited(this, m));
    this._wire();
    new ResizeObserver(() => this.player.resize()).observe($('#stage'));
    makeResizable(() => this.player.resize());
    // 🎵 REMIX (next to SNAP): a music clip's end re-fits the song seamlessly, or trims as normal when off
    // the cassette: another variation of the remixed song, in one click
    document.getElementById('remix-tape')?.addEventListener('click', async e => {
      const b = e.currentTarget, c = this.remixTarget();
      if (!c || b.classList.contains('spinning')) return;
      b.classList.add('spinning');
      try { await tryAnother(this, c); } finally { b.classList.remove('spinning'); this.updateTape(); }
    });
    // 🎙 the shotgun mic: scan for fillers (the selected clips, or the whole project), counted on the deck's counter
    document.getElementById('filler-scan')?.addEventListener('click', () => scanFillers(this));
    document.getElementById('remix')?.addEventListener('change', e => {
      setPref('remix', e.target.checked);
      this.timeline?.render();
      toast(e.target.checked ? '🎵 REMIX on: drag the ♪ end of a music clip to make the song longer or shorter, seamlessly.' : 'REMIX off: the end of a music clip trims it as normal.', 3500);
    });
    document.getElementById('auto-gaps')?.addEventListener('change', e => {
      setPref('autoCloseGaps', e.target.checked);
      toast(e.target.checked ? 'Auto close gaps on: deleting a clip also closes the space it leaves (like RIPPLE). CLOSE GAPS (⌥⌫) clears the gaps already there.' : 'Auto close gaps off: Delete leaves the space (⇧⌫ still ripples).', 5000);
    });
    initKeyPanel(this); watchMixKey(this); // before the top bar fits: the studio keys move into the side panel while editing
    fitHeader();
    initSimple(this);
    initCalm(this); // (1.21) the new layout, when it's switched on
    watchLive(this); // track plug-ins heard live while their window is open
    loadMachine(api).then(m => setProxyRam(m?.ram)).catch(() => {});
    this.showHome().then(async () => {
      // Settings › General › At launch: straight back into the last project
      if (pref('reopenLast') === true) { const r = (await api.recent().catch(() => []))[0]; if (r && !this.doc) this.open(api.openRecent(r.key)); }
    });
    // Settings › General › Save automatically
    this._lastSave = Date.now();
    setInterval(() => { const n = Number(pref('autosave')) || 0; if (n && this.doc && this.dirty && Date.now() - this._lastSave > n * 60000 && !this.player.playing) { this._lastSave = Date.now(); this.save(); } }, 15000);
  }

  // ---------------------------------------------------------------- views & projects
  async showHome() {
    this.proxies.cancel();
    document.querySelectorAll('.fx-editor').forEach(n => n.remove()); // floating panels belong to the project
    if (this.doc && this.dirty) await this.save();
    this.player.dispose();
    // closing renames the folder to the project's name (if it was renamed), so wait before listing the projects
    if (this.token) await api.projectClose?.(this.token).catch(() => {});
    this.doc = null; this.token = null;
    this.setLamp('saved', false);
    $('#editor').classList.add('hidden'); $('#home').classList.remove('hidden');
    $('#doc-name').textContent = '';
    $('#doc-name').contentEditable = 'false';
    for (const b of ['#btn-import', '#btn-thumb', '#btn-aiimage', '#btn-export', '#btn-autoedit', '#btn-voices']) $(b).disabled = true;
    $('#btn-close-project').classList.add('hidden');
    $('#btn-frame-guide').classList.add('hidden');
    $('#jump-box').classList.add('hidden');
    $('#btn-save-project').classList.add('hidden');
    const grid = $('#recent');
    grid.replaceChildren();
    const recent = await api.recent().catch(() => []);
    if (!recent.length) {
      const note = el('div', { class: 'empty-note', text: 'Your projects will show up here.' });
      grid.append(note);
      // say where they're really saved (it can be another folder or a drive), with a way to change it
      api.storageGet?.().then(st => {
        if (!st?.root) return;
        note.replaceChildren(`Your projects will show up here. They’re saved in ${st.isDefault ? 'Movies › ProtoArt Reel' : st.root}. `,
          el('button', { class: 'mini', text: 'Change…', onclick: async () => { try { const r = await api.storageChoose(); if (r) { toast(`New projects now go in ${r}.`, 4000); this.showHome?.(); } } catch (e) { toast(String(e?.message || e).replace(/^Error invoking remote method '[^']+':\s*(Error:\s*)?/, ''), 5000); } } }));
      }).catch(() => {});
    }
    // several at once: ⌘-click toggles one, ⇧-click picks a run; plain click opens
    const picked = this._picked = new Set();
    let lastIdx = -1;
    const cards = [];
    let pickMode = false;
    const syncPicks = () => {
      grid.classList.toggle('pick-mode', pickMode || picked.size > 0);
      $('#proj-pickmode').classList.toggle('on', pickMode);
      $('#proj-pickmode').textContent = pickMode ? 'DONE' : 'SELECT…';
      cards.forEach(({ card, r }) => { card.classList.toggle('picked', picked.has(r.key)); card.querySelector('.pick').checked = picked.has(r.key); });
      $('#proj-selbar').classList.toggle('hidden', !picked.size);
      $('#proj-selcount').textContent = `${picked.size} selected`;
    };
    $('#proj-sel-all').onclick = () => { recent.forEach(r => picked.add(r.key)); syncPicks(); };
    $('#proj-sel-none').onclick = () => { picked.clear(); pickMode = false; syncPicks(); };
    $('#proj-pickmode').onclick = () => { pickMode = !pickMode; if (!pickMode) picked.clear(); syncPicks(); };
    $('#proj-sel-trash').onclick = () => this.trashProjects(recent.filter(r => picked.has(r.key)));
    recent.forEach((r, idx) => {
      const menu = (x, y) => popMenu(x, y, picked.size > 1 && picked.has(r.key) ? [
        [`Move ${picked.size} projects to Trash…`, () => this.trashProjects(recent.filter(q => picked.has(q.key)))],
        ['Clear selection', () => { picked.clear(); syncPicks(); }],
      ] : [
        ['Open', () => this.open(api.openRecent(r.key))],
        ['Rename…', async () => {
          const v = await promptText('Rename project', 'The project’s folder is renamed too. Its media stays inside it.', r.name, 'Rename');
          if (!v || v === r.name) return;
          try { await api.projectRename(r.key, v); this.showHome(); } catch (e) { toast(e.message, 5000); }
        }],
        ['Duplicate', async () => {
          toast(`Copying “${r.name}” and its media…`, 2500);
          try { await api.projectDuplicate(r.key); toast(`Made “${r.name} copy”.`); this.showHome(); } catch (e) { toast(e.message, 5000); }
        }],
        ['Show in Finder', () => api.projectReveal(r.key).catch(e => toast(e.message))],
        r.recent && !r.inLibrary ? ['Remove from this list', async () => { await api.projectForget(r.key).catch(e => toast(e.message)); this.showHome(); }] : null,
        null,
        ['Move to Trash…', () => this.trashProject(r)],
      ]);
      const more = el('button', { class: 'rmore', text: '⋯', title: 'More: show in Finder, move to Trash…' });
      const card = el('div', { class: 'recent', onclick: e => {
        if (performance.now() - (this._marqueeEnd || -1e9) < 250) return;
        if (e.metaKey || e.ctrlKey || pickMode || e.target.classList.contains('pick')) { picked.has(r.key) ? picked.delete(r.key) : picked.add(r.key); lastIdx = idx; syncPicks(); return; }
        if (e.shiftKey) { const a0 = lastIdx < 0 ? idx : lastIdx; for (let i = Math.min(a0, idx); i <= Math.max(a0, idx); i++) picked.add(recent[i].key); lastIdx = idx; syncPicks(); return; }
        if (picked.size) { picked.clear(); syncPicks(); }
        this.open(api.openRecent(r.key));
      } },
        el('div', { class: 'poster', style: r.thumb ? { backgroundImage: `url(${r.thumb})` } : {} }), more,
        el('input', { type: 'checkbox', class: 'pick', title: 'Pick this project (to move several to the Trash at once)' }),
        el('div', { class: 'meta' }, el('b', { text: r.name }), el('span', { text: new Date(r.modified).toLocaleString() })));
      more.addEventListener('click', e => { e.stopPropagation(); const b = more.getBoundingClientRect(); menu(b.left, b.bottom + 4); });
      card.addEventListener('contextmenu', e => { e.preventDefault(); menu(e.clientX, e.clientY); });
      grid.append(card);
      cards.push({ card, r });
    });
    // drag a box across the projects (from a card or the empty space round them) to pick every one it touches;
    // with ⇧ or ⌘ held, the box adds to what's already picked. A click on empty space clears the picks.
    $('#home').onmousedown = e => {
      if (e.button !== 0 || !recent.length || e.target.closest('.home-hero, .projects-head, .arcade, .home-main, .home-more, button, input, a, .pop-menu')) return;
      e.preventDefault(); // no text selection while dragging
      const x0 = e.clientX, y0 = e.clientY, add = e.shiftKey || e.metaKey || e.ctrlKey, before = new Set(picked);
      let box = null;
      const move = ev => {
        if (!box) { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return; box = el('div', { class: 'marquee' }); document.body.append(box); }
        const l = Math.min(x0, ev.clientX), t = Math.min(y0, ev.clientY), w = Math.abs(ev.clientX - x0), h = Math.abs(ev.clientY - y0);
        Object.assign(box.style, { left: `${l}px`, top: `${t}px`, width: `${w}px`, height: `${h}px` });
        picked.clear(); if (add) before.forEach(k => picked.add(k));
        cards.forEach(({ card, r }) => { const b = card.getBoundingClientRect(); if (b.left < l + w && b.right > l && b.top < t + h && b.bottom > t) picked.add(r.key); });
        syncPicks();
      };
      const up = () => {
        removeEventListener('mousemove', move); removeEventListener('mouseup', up);
        if (box) { box.remove(); this._marqueeEnd = performance.now(); } // the click that ends a drag doesn't open a project
        else if (!e.target.closest('.recent') && !add && picked.size) { picked.clear(); pickMode = false; syncPicks(); }
      };
      addEventListener('mousemove', move); addEventListener('mouseup', up);
    };
    // on the home screen: ⌫ moves the picked projects to the Trash (it asks first), ⌘A picks all, Esc clears
    this._homeKey = e => {
      if (e.key === 'Backspace' || e.key === 'Delete') { if (picked.size) { e.preventDefault(); this.trashProjects(recent.filter(r => picked.has(r.key))); } }
      else if ((e.key === 'a' || e.key === 'A') && (e.metaKey || e.ctrlKey)) { e.preventDefault(); recent.forEach(r => picked.add(r.key)); syncPicks(); }
      else if (e.key === 'Escape' && (picked.size || pickMode)) { picked.clear(); pickMode = false; syncPicks(); }
    };
    syncPicks();
  }

  async trashProjects(list) {
    if (!list.length) return;
    if (list.length === 1) return this.trashProject(list[0]);
    if (!(await ask(`Move ${list.length} projects to Trash?`, `${list.map(r => `“${r.name}”`).join(', ')} and all their recordings and media go to the Trash. You can put them back from the Trash until you empty it.`, 'Move to Trash'))) return;
    let n = 0;
    for (const r of list) { try { await api.projectTrash(r.key); n++; } catch (e) { toast(`${r.name}: ${e.message}`, 6000); } }
    toast(`${n} project${n === 1 ? '' : 's'} moved to the Trash.`);
    this.showHome();
  }

  /** Delete a project from the home screen: the whole folder, media included, goes to the Trash. */
  async trashProject(r) {
    if (!(await ask('Move to Trash?', `“${r.name}” and all its recordings and media go to the Trash. You can put it back from the Trash until you empty it.`, 'Move to Trash'))) return;
    try { await api.projectTrash(r.key); toast(`“${r.name}” moved to the Trash.`); } catch (e) { toast(e.message, 6000); }
    this.showHome();
  }

  async open(promise) {
    try {
      const p = await promise;
      if (!p) return;
      this.proxies.cancel();
      this.token = p.token;
      this.fillerScope = null; // the fillers counter counts the whole project until a scan of some clips
      this.doc = normalize(p.doc);
      this.doc.name = p.name;
      this.history = new History(Number(pref('undoLevels')) || 200);
      this.selection = { clips: [], action: null };
      this.setDirty(false);
      $('#home').classList.add('hidden'); $('#editor').classList.remove('hidden');
      for (const b of ['#btn-import', '#btn-thumb', '#btn-aiimage', '#btn-export', '#btn-autoedit', '#btn-voices']) $(b).disabled = false;
      $('#btn-close-project').classList.remove('hidden');
      $('#btn-frame-guide').classList.remove('hidden');
      $('#jump-box').classList.remove('hidden');
      $('#btn-save-project').classList.remove('hidden');
      if (homeVersusPieces(this.doc)) this.setDirty(true); // (1.24) versus pieces that had strayed onto other tracks go home
      const name = $('#doc-name');
      name.textContent = this.doc.name;
      name.title = `${this.doc.name} — click to rename`;
      name.contentEditable = 'true';
      this.player.time = 0;
      // older ScreenFlow imports put cross-fades on extra "(overlap)" layers: fold them back as crossfades
      const merged = mergeOverlapTracks(this.doc);
      if (merged) { this.setDirty(true); setTimeout(() => toast(`Moved ${merged} ScreenFlow transition${merged === 1 ? '' : 's'} off the extra overlap layers. They are now crossfades on their own track.`, 7000), 600); }
      this.applyPrefs();
      $('#snap').checked = pref('snap') !== false;
      { const r = $('#remix'); if (r) r.checked = pref('remix') !== false; }
      { const g = $('#auto-gaps'); if (g) g.checked = !!pref('autoCloseGaps'); }
      this.player.resize();
      this.renderAll();
      requestAnimationFrame(() => this.timeline.fit());
      this.player.seek(0);
      // back where you left off: the playhead as it was when you last stopped (kept on this Mac as you go, and in
      // the project when it's saved)
      {
        let at = null;
        try { at = Number(localStorage.getItem('reel.playhead:' + this.doc.name)); } catch { /* none */ }
        if (!(at > 0)) at = Number(this.doc.playhead) || 0;
        const end = duration(this.doc);
        if (at > 0.5 && at < end - 0.05) {
          this.player.seek(at);
          setTimeout(() => toast(`Back where you left off: ${fmtTime(at).replace(/\.\d+$/, '')}. Home goes to the start.`, 4000), 700);
        }
      }
      this._fixOldScreenflowColour(); // before proxies: it may replace them
      // (1.22) a project from an earlier Reel: brought up to date once (asked first)
      if (this.doc.clips.some(c => c.versus)) setTimeout(() => import('./versus.js').then(v => {
        // (1.23) built before sounds were locked to their graphics: built again from its ⚔ rounds (the sounds back in
        // line, and locked); without rounds on the ruler, its sounds just grouped with the graphics as they are
        const loose = this.doc?.clips.some(c => c.versus && c.type === 'media' && !c.group && String(c.style || '').startsWith('versus:'));
        const sections = (this.doc?.versusList || []).some(b => b.sections) && this.doc.labels?.some(l => l.vs);
        // (1.23) built when every round won shattered: built again so the glass shatter is only near the end
        const shatters = this.doc?.clips.filter(c => c.versus && c.element?.kind === 'vsShatter').length || 0;
        const manyShatters = shatters > 1 && !(this.doc?.versusList || []).some(b => b.shatterAll === true);
        // (1.23) built before the K.O. emptied the loser's energy bar: built again so it does
        const noKO = (this.doc?.clips || []).some(c => c.versus && c.element?.kind === 'vsScore' && Array.isArray(c.element.steps) && c.element.steps.length > 1 && !c.element.steps.some(x => x.ko) && c.element.steps.at(-1).a !== c.element.steps.at(-1).b && (this.doc.versusList || []).find(v => v.id === c.versus)?.rounds?.every(r => r.winner));
        // (1.23) the K.O.'s empty bar landing just before the results (so it was never seen empty): built again
        const lateKO = (this.doc?.clips || []).some(b => { const k = b.versus && b.element?.kind === 'vsScore' && b.element.steps?.find(x => x.ko); if (!k) return false;
          const ko = this.doc.clips.find(c => c.versus === b.versus && c.element?.kind === 'vsKO'); return ko && b.start + k.t > ko.start + 1; });
        // (1.23) built before the sound effects had a level (all of them, loud): built again with just the slam, quieter
        const oldSfx = (this.doc?.versusList || []).some(v => v.sections && !v.sfxLevel);
        // (1.23) a versus piece that ended up off its own track (dragged over another, before that was stopped)
        const stray = (this.doc?.clips || []).some(c => { if (!c.versus || c.type !== 'element') return false; const t = this.doc.tracks.find(k => k.id === c.track); return t && !t.versus && !t.character; });
        // (1.23) a spotlight made before it followed the windows (and each piece of the recordings) on its own
        const oldSpot = (this.doc?.clips || []).some(c => c.versus && c.element?.kind === 'vsSpot' && !c.element.mida);
        if ((loose || manyShatters || noKO || lateKO || oldSfx || stray || oldSpot) && sections) v.relineVersus(this, { quiet: true }).then(n => { if (n) toast(oldSfx && !loose ? 'Versus video built again: the sound effects are just the slam now, and quieter (the Versus box sets how many, how loud, or your own).' : manyShatters && !loose ? 'Versus graphics built again: the glass shatter is now only near the end (the Versus box can put it back on every round).' : 'Versus graphics and sounds lined up with your ⚔ rounds again, and locked together so they stay in sync.', 6000); });
        else if (loose) this.commit(d => { v.groupVersusSounds(d); });
        v.upgradeProject(this);
      }), 900);
      setTimeout(() => this.proxies.kick(), 1500); // after the first frames are up
      setTimeout(() => { if (this.doc) labelNudge(this); }, 5000); // ask once to colour-label the sound tracks
      shareDuplicateRenders(this).then(r => { if (r.files) toast(`Freed disk space: ${r.files} duplicate plug-in render${r.files === 1 ? '' : 's'} moved to the Trash (empty the Trash to get the space back).`, 8000); }).catch(() => {});
      return true;
    } catch (e) { toast(String(e?.message || e).replace(/^Error invoking remote method '[^']+':\s*(Error:\s*)?/, ''), 5000); return false; }
  }

  /**
   * ScreenFlow conversions made before 1.4 were labelled with the wrong colour range (too dark). The label is
   * corrected in the file itself, exactly and instantly, and their proxies are made again. If a file can't
   * be corrected, the viewer and export keep compensating for it as before.
   */
  async _fixOldScreenflowColour() {
    const token = this.token, list = (this.doc?.media || []).filter(m => m.convertedFrom === 'screenflow' && m.kind === 'video' && !m.rangeOk);
    let fixed = 0;
    for (const m of list) {
      try {
        const r = await api.fixRange(token, m.file);
        if (this.token !== token) return;
        m.rangeOk = true; m.proxy = null; fixed++;
        this.player.reloadMedia?.(m.id);
        void r;
      } catch (e) { console.warn('colour fix', m.file, e.message); }
    }
    if (fixed) { this.setDirty(true); this.save(); this.player.queueDraw(); toast(`Corrected the colours of ${fixed} video${fixed === 1 ? '' : 's'} imported from ScreenFlow (they looked too dark). Their proxies are being made again.`, 8000); this.proxies.kick(); }
  }

  async newProject(record = false) {
    // a recording sizes its own canvas; a blank project asks for size and frame rate first (or a starter)
    const spec = record ? null : await openNewDocument(this);
    if (!record && !spec) return;
    if (this.doc && this.dirty) await this.save();
    const name = spec?.starter ? `${spec.starter.name} ${new Date().toLocaleDateString()}` : 'Untitled ' + new Date().toLocaleDateString();
    const ok = await this.open(this._create(name));
    if (!ok) return;
    if (record) { openRecorder(this); return; }
    this.shapeNewDoc(spec);
  }
  /** Speed of the selected clips: up / down a step, back to normal, or a typed percentage. */
  async changeSpeed(how) {
    const clips = this.doc ? this.doc.clips.filter(c => this.selection.clips.includes(c.id) && c.type === 'media' && !c.locked && mediaById(this.doc, c.media)?.kind !== 'image') : [];
    if (!clips.length) { toast('Select a video or sound clip first.'); return; }
    let typed = null;
    if (how === 'custom') {
      const v = await promptText('Speed', 'Speed in % (100 = normal, 200 = twice as fast, 50 = half speed):', String(Math.round((clips[0].speed || 1) * 100)), 'Set');
      if (v == null) return;
      typed = parseFloat(v) / 100;
      if (!(typed > 0)) { toast('Type a percentage, like 150.'); return; }
    }
    this.commit(doc => {
      for (const c of clips) {
        const cur = c.speed || 1;
        const sp = how === 'normal' ? 1 : how === 'custom' ? typed
          : how === 'up' ? SPEED_STEPS.find(x => x > cur + 1e-3) ?? SPEED_MAX : [...SPEED_STEPS].reverse().find(x => x < cur - 1e-3) ?? SPEED_MIN;
        setSpeed(doc, doc.clips.find(k => k.id === c.id), sp);
      }
    });
    const c = this.doc.clips.find(k => k.id === clips[0].id);
    toast(`Speed ${Math.round((c.speed || 1) * 100)}% · ${c.duration.toFixed(2)} s`, 1600);
  }
  /** Files dropped on the start screen: a new project with them in (named after a ScreenFlow project). */
  keepPart(a, b) { ops.addPart(this, a, b); }
  /** Auto Level on a track: an even volume (quiet parts up, loud parts down). */
  autoLevelOn(tr) { return !!(tr?.fx || []).some(f => f.type === 'level' && !f.off); }
  toggleAutoLevel(tr, on = !this.autoLevelOn(tr)) {
    if (!tr) return;
    this.commit(d => {
      const t = d.tracks.find(x => x.id === tr.id); if (!t) return;
      const lv = (t.fx || []).find(f => f.type === 'level');
      if (!on) { if (lv) t.fx = t.fx.filter(f => f !== lv); }
      else if (lv) lv.off = false;
      else t.fx = [{ id: uid('fx'), type: 'level', params: {} }, ...(t.fx || [])];
    }, { keepInspector: true });
    toast(on ? `Auto Level on for “${tr.name || 'the track'}”: its volume is evened out (quiet parts up, loud parts down).` : `Auto Level off for “${tr.name || 'the track'}”.`, 4000);
  }
  /** The home screen's EDIT A VIDEO: a new project, the file picker, and the video straight onto the timeline. */
  async editAVideo() {
    if (this.doc && this.dirty) await this.save();
    const ok = await this.open(this._create('Untitled ' + new Date().toLocaleDateString()));
    if (!ok) return;
    await this.importMedia();
    // the edit takes the video's shape (a phone video stays vertical)
    const v = this.doc?.media.find(m => m.kind === 'video' && m.width && m.height);
    if (v && this.doc.clips.length && (v.width !== this.doc.canvas.width || v.height !== this.doc.canvas.height)) {
      this.commit(d => { d.canvas.width = Math.round(v.width / 2) * 2; d.canvas.height = Math.round(v.height / 2) * 2; });
      this.player.resize();
    }
    this.renderAll(); requestAnimationFrame(() => this.timeline.fit());
  }
  async newFromDrop(files) {
    const list = Array.isArray(files) ? files : api.pathsOf(files); // locations on disk, read during the drop
    const base = f => String(f).split('/').pop();
    const sf = list.find(f => /\.screenflow\/?$/i.test(f));
    const name = sf ? base(sf.replace(/\/$/, '')).replace(/\.screenflow$/i, '') : 'Untitled ' + new Date().toLocaleDateString();
    const ok = await this.open(this._create(name));
    if (!ok) return;
    await this.importDropped(list, null);
    this.player.resize(); this.renderAll();
    requestAnimationFrame(() => this.timeline.fit());
    this.setDirty(true); await this.save();
  }
  /** Gives a just-made, empty project its size and frame rate, or a starter's tracks and titles. */
  async shapeNewDoc(spec) {
    if (spec.starter) applyStarter(this.doc, spec.starter);
    else Object.assign(this.doc.canvas, { width: spec.width, height: spec.height, fps: spec.fps });
    this.player.resize();
    this.renderAll();
    requestAnimationFrame(() => this.timeline.fit());
    this.player.seek(0);
    this.setDirty(true);
    await this.save();
    if (spec.starter) toast('Template ready: drop your video on “Main video”, replace the titles, add voice, music and sound effects.', 6000);
  }

  async save() {
    if (!this.doc) return;
    this._lastSave = Date.now();
    try {
      let poster = null;
      if (duration(this.doc) > 0) {
        try {
          const c = await this.player.still(Math.min(1, duration(this.doc) / 2), 320, Math.round(320 * this.doc.canvas.height / this.doc.canvas.width));
          poster = new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/jpeg', 0.8))).arrayBuffer());
        } catch { /* poster is optional */ }
      }
      this.doc.playhead = +this.player.time.toFixed(3); // where you were, for next time (doesn't count as a change)
      await api.save(this.token, this.doc, poster);
      this.setDirty(false);
    } catch (e) { toast(`Couldn’t save: ${e.message}`, 6000); }
  }

  /** Notes where the playhead stopped (for the next time this project is opened), a moment after it settles. */
  _keepPlace(t) {
    clearTimeout(this._placeT);
    const name = this.doc?.name;
    if (!name) return;
    this._placeT = setTimeout(() => { try { localStorage.setItem('reel.playhead:' + name, String(+t.toFixed(3))); } catch { /* fine */ } }, 600);
  }

  setDirty(d) { this.dirty = d; api.setDirty(d); this.setLamp('saved', !d && !!this.doc); }
  setLamp(name, on) { this.lamps[name]?.classList.toggle('on', !!on); }

  // ---------------------------------------------------------------- changes & history
  /** Run an edit as one undo step. */
  commit(fn, { quiet = false, fold = false } = {}) {
    if (!fold || !this.history.undoStack.length) this.history.push(this.doc); // fold: part of the step just made
    fn(this.doc);
    this._smooth();
    applyTrackLocks(this.doc); // clips on a locked track stay locked, whatever the edit
    homeVersusPieces(this.doc); // (1.24) and a versus video's pieces stay on their own tracks
    this.changed({ quiet });
  }
  /** (1.12) The other selected pictures, titles and graphics that a change to clip c (moving, resizing, turning it
   * in the viewer, or the Position & size sliders) goes to as well: not sound, not locked, not nested clips. */
  groupOthers(c) {
    if (!this.doc || !c || (c.actions || []).some(a => a.id === this.selection.action)) return [];
    return this.selection.clips.filter(id => id !== c.id).map(id => this.doc.clips.find(x => x.id === id))
      .filter(o => o && o.props && !o.locked && o.type !== 'nest' && o.type !== 'draw' && !(o.type === 'media' && (o.audioOnly || mediaById(this.doc, o.media)?.kind === 'audio')));
  }
  beginChange() { this.history.push(this.doc); this._inChange = true; }
  endChange(opts = {}) { this._inChange = false; this._smooth(); applyTrackLocks(this.doc); homeVersusPieces(this.doc); this.changed(opts); }
  /** Every cut gets its short crossfade or fade (Settings › Timeline › Smooth every cut). */
  _smooth() { const xf = Number(pref('smoothCuts') ?? 0.1); if (xf > 0 && this.doc) { try { smoothCuts(this.doc, xf); } catch (e) { console.warn('smooth cuts', e); } } }
  changed({ light = false, keepInspector = false, quiet = false, noTimeline = false } = {}) {
    bumpNests(); // nested clips are laid out again for playing
    if (this.doc && !light) autoNameTracks(this.doc); // Video 1, Audio 1… by what's on them
    if (this.doc) followFillers(this.doc); // fillers move with the clip they were marked on
    if (!light) { syncTrackPlugins(this); this._menuLabels(); } // track plug-ins follow the edit (rendered in the background)
    // (1.22) a versus video's graphics follow its ⚔ sections on the ruler
    if (!light && this.doc?.labels?.some(l => l.vs)) { clearTimeout(this._vsSyncT); this._vsSyncT = setTimeout(() => import('./versus.js').then(v => v.syncSections(this)), 250); }
    // (1.23) a story's steps/chapters/parts: their graphics follow their sections too
    if (!light && (this.doc?.labels?.some(l => l.part || l.plan) || this.doc?.clips?.some(c => c.story))) { clearTimeout(this._partSyncT); this._partSyncT = setTimeout(() => import('./parts.js').then(v => v.syncParts(this)), 250); }
    this.setDirty(true);
    clearTimeout(this._proxyKick); this._proxyKick = setTimeout(() => this.proxies.kick(), 1200); // new media → proxy
    if (quiet) return;
    if (!noTimeline) this.timeline.render();
    if (!light || !keepInspector) { if (!keepInspector) this.inspector.render(); }
    if (!light) this.library.render();
    document.querySelector('.tp-panel')?._redraw?.();
    document.querySelector('.umt-drawer')?._redraw?.(); // the um trainer, folded open: shows fillers as you mark them
    this.player.prune();
    if (this.player.playing) return;
    this.player.syncPaused();
    this.player.queueDraw();
    this.showDuration(fmtTime(duration(this.doc), this.doc.canvas.fps, true));
  }
  renderAll() {
    timeFormat.fps = this.doc.canvas.fps || 30;
    this.timeline.render(); this.inspector.render(); this.library.render();
    this.showDuration(fmtTime(duration(this.doc), this.doc.canvas.fps, true));
    this.player.queueDraw();
  }
  undo() {
    const now = this.doc, d = this.history.undo(now);
    if (!d) { toast('Nothing to undo.'); return; }
    this.doc = d; this._afterHistory();
    toast(`↶ Undo: ${cap(describeChange(d, now))}`, 2500); // what the undone step had done
  }
  redo() {
    const now = this.doc, d = this.history.redo(now);
    if (!d) { toast('Nothing to redo.'); return; }
    this.doc = d; this._afterHistory();
    toast(`↷ Redo: ${cap(describeChange(now, d))}`, 2500);
  }
  /** The Edit menu says what Undo and Redo will do ("Undo Move 2 Clips"); worked out shortly after each edit. */
  _menuLabels() {
    // Off: the menu bar can't be relabelled without rebuilding it, and a rebuild could swallow a menu click.
    // (It also parsed the undo history after every edit.) Undo / Redo say what they did in a toast instead.
    return;
    // eslint-disable-next-line no-unreachable
    clearTimeout(this._labelT);
    this._labelT = setTimeout(() => {
      const h = this.history; if (!h || !this.doc || !api.setUndoLabels) return;
      const top = s => (s.length ? JSON.parse(s[s.length - 1]) : null);
      try {
        const u = top(h.undoStack), r = top(h.redoStack);
        api.setUndoLabels(u ? `Undo ${menuCase(describeChange(u, this.doc))}` : 'Undo', r ? `Redo ${menuCase(describeChange(this.doc, r))}` : 'Redo');
      } catch { /* the plain labels stay */ }
    }, 400);
  }
  _afterHistory() {
    this._menuLabels();
    this.selection.clips = this.selection.clips.filter(id => this.doc.clips.some(c => c.id === id));
    this.selection.action = null;
    this.setDirty(true);
    this.renderAll();
    this.player.prune(); this.player.syncPaused();
  }

  selectCaption(id, { noTimeline = false } = {}) {
    this.selection = { clips: [], action: null, caption: id || null };
    if (!noTimeline) this.timeline.render();
    this.inspector.render();
    this.overlay.update();
  }
  /**
   * Dynamic zoom on the selected picture: turns it on for a section (START the whole picture, END a gentle zoom to the
   * middle) and shows the START and END frames in the preview to drag. Pressed again while framing, it's done.
   */
  /** 🎯 Zoom moves: the selected clip's zoom moves shown and edited on the whole picture (see overlay.js zmBoxes). */
  zoomMovesEdit(clipId = null, moveId = null) {
    const doc = this.doc;
    if (!doc) return;
    if (this.zmEdit && !clipId) { this.cmd('zoom-moves-done'); return; }
    const pics = (clipId ? [clipId] : this.selection.clips).map(id => doc.clips.find(c => c.id === id)).filter(c => c && c.type === 'media' && !c.audioOnly && mediaById(doc, c.media)?.kind !== 'audio');
    const c = pics.find(x => this.player.time >= x.start && this.player.time < clipEnd(x)) || pics[0];
    if (!c) { toast('Select a video or picture clip first, then 🎯 Zoom moves.', 4000); return; }
    this.dzEdit = null;
    this.select([c.id]);
    this.zmEdit = c.id;
    this.overlay.zmClip = c.id;
    const moves = zoomMoves(c);
    const i = moveId ? moves.findIndex(m => m.a.id === moveId) : -1;
    this.overlay.zmIndex = i >= 0 ? i : -1;
    if (i >= 0) this.seek(c.start + Math.min(c.duration - 0.01, moves[i].a.t + moves[i].a.dur));
    else if (this.player.time < c.start || this.player.time >= clipEnd(c)) this.seek(c.start);
    if (!moves.length) toast('No zoom moves on this clip yet: ＋ ADD puts one at the playhead.', 4000);
    this.player.queueDraw(); this.overlay.update(); this.inspector.render();
  }

  /**
   * 🎯 Punch in on an area: drag a box around a spot on the preview and the picture pushes in on it at the playhead,
   * holds, and comes back out (a Quick push, aimed and sized by the box, so its speed and hold are set in the same
   * place afterwards).
   */
  punchZoom() {
    const doc = this.doc;
    if (!doc) return;
    const t = this.player.time;
    const isPic = c => c && c.type === 'media' && !c.audioOnly && mediaById(doc, c.media)?.kind !== 'audio';
    const on = c => t >= c.start && t < clipEnd(c);
    let c = this.selection.clips.map(id => doc.clips.find(x => x.id === id)).find(x => isPic(x) && on(x));
    // nothing picked: the picture on top under the playhead
    if (!c) { const order = doc.tracks.map(tr => tr.id); c = doc.clips.filter(x => isPic(x) && on(x)).sort((a, b) => order.indexOf(a.track) - order.indexOf(b.track))[0]; }
    if (!c) { toast('Move the playhead over a video or picture first, then 🎯 Punch in.', 4000); return; }
    if (clipEnd(c) - t < 0.4) { toast('Too close to the end of the clip to punch in: move the playhead back a little.', 4000); return; }
    this.player.pause?.();
    this.dzEdit = null; this.zmEdit = null;
    this.select([c.id]);
    this.overlay.punchDraw(c);
  }

  /**
   * A callout from the preview's own buttons: Area and Magnify are dragged out right on the picture, Freehand drawn
   * round what matters; at the playhead, 4 s long.
   */
  calloutHere(kind) {
    if (!this.doc) return;
    this.player.pause?.();
    this.dzEdit = null; this.zmEdit = null;
    const t = this.player.time;
    if (kind === 'freehand') { addCalloutAt(this, 'freehand', t); return; }
    const name = kind === 'magnify' ? '🔍 MAGNIFY' : '▭ AREA';
    this.overlay.pickArea({ title: name, hint: kind === 'magnify' ? 'Drag a box around what to magnify' : 'Drag a box around what to show (the rest dims)', done: r => {
      // the box on the canvas, in the callout's terms (its middle and size, fractions of the canvas)
      addCalloutAt(this, kind, t, { x: +r.cx.toFixed(4), y: +r.cy.toFixed(4), w: +r.w.toFixed(4), h: +r.h.toFixed(4) });
    } });
  }

  dynamicZoom() {
    const doc = this.doc;
    if (!doc) return;
    if (this.dzEdit) { this.cmd('dynamic-zoom-done'); return; }
    const pics = this.selection.clips.map(id => doc.clips.find(c => c.id === id)).filter(c => c && !(c.type === 'media' && (c.audioOnly || mediaById(doc, c.media)?.kind === 'audio')));
    const c = pics.find(x => this.player.time >= x.start && this.player.time < clipEnd(x)) || pics[0];
    if (!c) { toast('Select a video or picture clip first, then 🔍 Dynamic zoom.', 4000); return; }
    if (!hasDynZoom(c)) {
      const [t0, t1] = dzSection(this, c);
      this.commit(d => { applyDynZoom(c, { t0, t1 }); const tr = d.tracks.find(t => t.id === c.track); if (tr) { tr.lane = 'zoom'; tr.lastLane = 'zoom'; } });
      const whole = t0 < 0.01 && t1 > c.duration - 0.01;
      toast(whole ? 'Dynamic zoom over the whole clip.' : `Dynamic zoom from ${fmtTime(c.start + t0)} to ${fmtTime(c.start + t1)}. Set In and Out (I, O) first to pick another part, or move it in the inspector or on the Zoom lane under the track.`, 6000);
    }
    this.select([c.id]);
    this.dzEdit = c.id;
    this.overlay.dzWhich = 'start';
    if (this.player.time < c.start || this.player.time >= clipEnd(c)) this.seek(c.start);
    this.player.queueDraw(); this.overlay.update(); this.inspector.render();
  }

  select(ids, action, { noTimeline = false } = {}) {
    this.selection = { clips: ids, action: action || null };
    if (ids.length && this.timeline) this.timeline.selPoint = null;
    if (!noTimeline) this.timeline.render();
    this.inspector.render();
    this.overlay.update();
  }
  seek(t) { this.player.seek(t); }

  /** (1.16) ▣ NEST: the selected clips folded into one nested clip; with one nested clip selected, breaks it apart. */
  nestCmd() {
    if (!this.doc) return;
    const sel = this.selection.clips.map(id => this.doc.clips.find(c => c.id === id)).filter(Boolean);
    if (sel.length === 1 && sel[0].type === 'nest') return this.unnestCmd();
    if (!sel.length) { toast('Select the clips to nest first (drag a box round them, or ⌘-click), then ▣ NEST.', 5000); return; }
    if (sel.some(c => c.locked)) { toast('A locked clip can’t go into a nest. Unlock it first.', 4000); return; }
    let n = null;
    this.commit(d => { n = nestClips(d, sel.map(c => c.id), `Nested · ${sel.length} clips`); });
    if (!n) return;
    this.select([n.id], n.id);
    toast(`${sel.length} clips nested into one. Move, trim, split or delete it like any clip; ▣ BREAK APART (or ⌥⌘N) puts them back.`, 6000);
  }
  /** (1.12) ↔ FLIP: the selected pictures and videos mirrored side to side (again: back). With some flipped and some
   * not, all become flipped. */
  flipCmd() {
    if (!this.doc) return;
    const sel = this.selection.clips.map(id => this.doc.clips.find(c => c.id === id)).filter(Boolean);
    const can = sel.filter(c => { const m = c.type === 'media' && mediaById(this.doc, c.media); return m && ['video', 'image'].includes(m.kind) && !c.audioOnly; });
    if (!can.length) { toast(sel.length ? 'Flip works on pictures and videos. Select one, then ↔ FLIP.' : 'Select the picture or video to flip first, then ↔ FLIP (⌥⌘F).', 5000); return; }
    if (can.some(c => c.locked)) { toast('A locked clip can’t be flipped. Unlock it first.', 4000); return; }
    const on = can.some(c => !c.flipX);
    this.commit(d => { for (const k of can) { const c = d.clips.find(x => x.id === k.id); if (!c) continue; if (on) c.flipX = true; else delete c.flipX; } });
    toast(on ? `Flipped${can.length > 1 ? ` ${can.length} clips` : ''}: mirrored side to side. ↔ FLIP again puts it back.` : `Back the way ${can.length > 1 ? 'they were' : 'it was'}.`, 3500);
  }
  unnestCmd() {
    const n = this.doc?.clips.find(c => c.id === this.selection.clips[0] && c.type === 'nest');
    if (!n) { toast('Select a nested clip to break apart.', 3000); return; }
    let ids = null;
    this.commit(d => { ids = unnest(d, n.id); });
    if (ids) { this.select(ids, ids[0]); toast(`Broken apart into ${ids.length} clips.`, 3000); }
  }

  /** (1.16) PUT PARTS TOGETHER (a compound clip): the parts kept (or the selected clips) end to end in one nested
   * clip on a new track, the rest hidden and muted. (1.12: its own command; 🎙 VOICE-OVER only records.) */
  async assemblePartsCmd() {
    if (!this.doc) return;
    const spans = assembleSpans(this.doc, this.selection.clips);
    if (!spans.length) { toast('Keep some parts first (✚ CLIPS, then drag across the timeline), or select the clips to put together.', 6000); return; }
    let r = null;
    this.commit(d => { r = assembleParts(d, spans); });
    if (!r) { toast('Nothing plays in those parts to put together.', 4000); return; }
    this.select([], null);
    this.seek(0);
    if (this.timeline?.scroll) this.timeline.scroll.scrollLeft = 0;
    const m = Math.floor(r.length / 60), sec = Math.round(r.length % 60);
    toast(`${r.count} part${r.count === 1 ? '' : 's'} (${m}:${String(sec).padStart(2, '0')}) put together as one compound clip (▣) at the start, on a new track; the other tracks are hidden and muted. ⌘Z, or right-click the ruler › Show the original tracks, brings them back.`, 9000);
  }
  focusInspector() { const t = this.inspector.textArea; if (t && document.body.contains(t)) t.focus(); }
  /** Double-click a clip: its settings on the right, the cursor in the first thing you can type (a title's
   *  text, a call-out's words), and that section lit up for a moment so you can see where to look. */
  editClip(c) {
    requestAnimationFrame(() => {
      const root = this.inspector.root;
      if (!root) return;
      // the tab with what you came to change: a title's TEXT, an element's or call-out's CALLOUT settings
      const k = c.type === 'text' ? 'text' : ['element', 'callout', 'draw', 'arrow', 'shape'].includes(c.type) ? 'callout' : null;
      if (k) root.querySelector(`.insp-tab[data-k="${k}"]`)?.click();
      const visible = sel => [...root.querySelectorAll(sel)].find(x => !x.closest('.tab-hidden') && x.offsetParent);
      const t = this.inspector.textArea && document.body.contains(this.inspector.textArea) && !this.inspector.textArea.closest('.tab-hidden') ? this.inspector.textArea
        : (k && visible(`.insp-section[data-cat="${k}"] textarea, .insp-section[data-cat="${k}"] input[type=text]:not([readonly])`)) || visible('textarea, input[type=text]:not([readonly])');
      const sec = (t && t.closest('.insp-section')) || (k && root.querySelector(`.insp-section[data-cat="${k}"]`)) || root.querySelector('.insp-section');
      if (sec) { sec.scrollIntoView({ block: 'start', behavior: 'smooth' }); sec.classList.add('insp-flash'); setTimeout(() => sec.classList.remove('insp-flash'), 1600); }
      if (t) { t.focus(); t.select?.(); }
      else if (c.type !== 'media') toast('Its settings are on the right.', 2500);
    });
  }

  /**
   * Makes a new project. If the folder for projects isn't there (an external drive that's not connected), asks where
   * to put it instead, right here: another folder, or Movies › ProtoArt Reel. Then tries again.
   */
  async _create(name) {
    try { return await api.create(name); }
    catch (e) {
      const m = /STORAGE_MISSING\|(.+)$/.exec(String(e?.message || e));
      if (!m) throw e;
      const where = m[1].trim();
      const drive = /^\/Volumes\/([^/]+)/.exec(where)?.[1];
      const choice = await new Promise(resolve => {
        modal('Where should this project go?', el('div', {},
          el('p', { text: drive ? `New projects are set to go on the drive “${drive}”, but it isn’t connected.` : `New projects are set to go in a folder that isn’t there any more.` }),
          el('p', { class: 'note', text: where }),
          el('p', { class: 'note', text: drive ? 'Connect the drive and try again, or choose somewhere else (the setting changes for the next projects too; you can change it back in Settings › Media & Storage).' : 'Choose somewhere else (the setting changes for the next projects too).' })), [
          { label: 'Cancel', onClick: c => { resolve(null); c(); } },
          { label: 'Use Movies › ProtoArt Reel', onClick: c => { resolve('default'); c(); } },
          { label: 'Choose another folder…', cls: 'hw amber', onClick: c => { resolve('choose'); c(); } },
        ], { onClose: () => resolve(null) });
      });
      if (!choice) throw new Error('No project made.');
      const root = choice === 'default' ? await api.storageReset() : await api.storageChoose();
      if (!root) throw new Error('No project made.');
      toast(`New projects now go in ${root}.`, 4000);
      return api.create(name);
    }
  }

  /** Opens the clip's settings on one section (by its title) and lights it up. */
  revealSection(title) {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const root = this.inspector.root; if (!root) return;
      const sec = [...root.querySelectorAll('.insp-section')].find(x => x.querySelector('.engr')?.textContent.trim().toLowerCase() === title.toLowerCase());
      // (1.19) on its own tab, unfolded
      if (sec?.dataset.cat) root.querySelector(`.insp-tab[data-k="${sec.dataset.cat}"]`)?.click();
      if (sec?.classList.contains('folded')) sec.querySelector('.sec-title')?.click();
      if (sec) { sec.scrollIntoView({ block: 'start', behavior: 'smooth' }); sec.classList.add('insp-flash'); setTimeout(() => sec.classList.remove('insp-flash'), 1600); }
    }));
  }
  /** The selected clip with a picture (video or image), or a hint to select one. */
  _visualClip(what) {
    const c = this.doc.clips.find(x => this.selection.clips.includes(x.id) && x.type === 'media' && !x.audioOnly && ['video', 'image'].includes(mediaById(this.doc, x.media)?.kind));
    if (!c) toast(`Select a video or picture clip first, then ${what}.`, 4000);
    return c;
  }
  /** (1.20) FIND SHORTS: the best moments, ranked, to check and export as vertical shorts in one batch. */
  /** (1.21) A ready-made animation (assets/animations) at the playhead, drawn with its own words for now. */
  async addReadyAnimation(tpl) {
    if (!this.doc) return;
    const jobId = 'anim' + Date.now();
    toast(`Adding “${tpl.name}”…`, 600000);
    try {
      const meta = await this.api.animMake(this.token, jobId, { template: tpl.id, fps: Math.min(60, Math.round(this.doc.fps || 30)) });
      const { addAnimation } = await import('./fxlibrary.js');
      addAnimation(this, { ...meta, title: tpl.name, loop: tpl.loop });
      toast(`“${tpl.name}” added. Change its words on the right; move it by dragging it on the picture.`, 6000);
    } catch (e) { toast(`Couldn’t add “${tpl.name}”: ${e.message}`, 9000); }
  }
  /** (1.21) An animation drawn again with the words and colours now in its clip (the latest change wins). */
  async redrawAnimation(clipId) {
    const c = this.doc?.clips.find(x => x.id === clipId); if (!c?.element?.animId) return;
    const e = c.element, ask = (this._animAsk = (this._animAsk || 0) + 1);
    const values = Object.fromEntries(Object.entries(e.fields || {}).map(([k, f]) => [k, f.value]));
    this._animBusy = clipId; this.inspector?.render?.();
    try {
      const meta = await this.api.animMake(this.token, 'anim' + Date.now(), { ...(e.template ? { template: e.template } : { from: e.animId }), fields: values, fps: e.fps });
      if (ask !== this._animAsk) return; // a newer change is on its way
      this.commit(d => {
        const x = d.clips.find(y => y.id === clipId); if (!x) return;
        x.element = { ...x.element, animId: meta.id, count: meta.count, fps: meta.fps, w: meta.w, h: meta.h, fields: meta.fields };
        if (Math.abs(x.duration - (e.count / (e.fps || 30))) < 0.05) x.duration = meta.count / meta.fps; // (still its own length: the new one's)
      });
    } catch (err) { toast(`Couldn’t redraw the animation: ${err.message}`, 8000); }
    finally { if (ask === this._animAsk) { this._animBusy = null; this.inspector?.render?.(); } }
  }
  /** (1.21) A web-page animation (a HyperFrames scene) drawn by Reel into the project, put at the playhead. */
  async importAnimation() {
    if (!this.doc) return;
    const jobId = 'anim' + Date.now(), fps = Math.min(60, Math.round(this.doc.fps || 30));
    const off = this.api.onAnimProgress((id, v) => {
      if (id === jobId) toast(v.stage === 'drawing' ? `Drawing the animation: frame ${v.done} of ${v.total}…` : `Animation: ${v.stage}…`, 600000);
    });
    try {
      const meta = await this.api.animImport(this.token, jobId, fps);
      if (!meta) return;
      const { addAnimation } = await import('./fxlibrary.js');
      addAnimation(this, meta);
      toast(`The animation is in, at the playhead. Move and size it like any graphic; ⌘Z takes it off.`, 6000);
    } catch (e) {
      toast(/Cancelled/.test(e.message) ? 'Import stopped.' : `Couldn’t import the animation: ${e.message}`, 9000);
    } finally { off(); }
  }
  findShorts() { return openShorts(this); }
  exportShorts(list) { return openExport(this, { shorts: list }); }
  /** (1.20) Right-click a clip with sound: captions, or talking-text titles, for just that part. */
  captionsFor(ids) { return autoCaptions(this, { clipIds: ids }); }
  talkingTextFor(ids) { return openTalkingText(this, { clipIds: ids }); }
  /** Green screen (1.19: REMOVE BACKGROUND by colour key, on the clip's Video tab). */
  greenScreen() {
    const c = this._visualClip('choose Green screen'); if (!c) return;
    const m = mediaById(this.doc, c.media);
    if (!(bgRemoved(c, m) && c.bgMethod === 'colour')) setBgRemoved(this, c, m, true, 'colour');
    this.revealSection('Remove background');
  }
  /** ✂ Remove background (1.19): the switch on the clip's Video tab, turned on (automatic, unless it keys a colour). */
  removeBackground() {
    const c = this._visualClip('choose Remove background'); if (!c) return;
    const m = mediaById(this.doc, c.media);
    if (!bgRemoved(c, m)) setBgRemoved(this, c, m, true);
    this.revealSection('Remove background');
  }
  /** Picture in picture: the selected clip small in a corner, rounded with a shadow; again moves it round the corners. */
  pictureInPicture(corner) {
    const c = this._visualClip('choose Picture in picture'); if (!c) return;
    const CORNERS = { br: [0.85, 0.8], bl: [0.15, 0.8], tr: [0.85, 0.2], tl: [0.15, 0.2] };
    const order = ['br', 'bl', 'tl', 'tr'];
    const now = order.find(k => Math.abs((c.props?.x ?? 0.5) - CORNERS[k][0]) < 0.02 && Math.abs((c.props?.y ?? 0.5) - CORNERS[k][1]) < 0.02);
    if (corner === 'off') {
      this.commit(() => { c.props ||= {}; Object.assign(c.props, { x: 0.5, y: 0.5, scale: 1, radius: 0, shadow: 0 }); });
      toast('Back to full frame.'); return;
    }
    const next = corner || (now ? order[(order.indexOf(now) + 1) % 4] : 'br');
    let raised = false;
    this.commit(d => {
      c.props ||= {};
      Object.assign(c.props, { x: CORNERS[next][0], y: CORNERS[next][1], scale: c.props.scale && c.props.scale < 0.5 ? c.props.scale : 0.26 });
      c.props.radius = Math.max(c.props.radius || 0, 24); c.props.shadow = Math.max(c.props.shadow || 0, 30);
      raised = raisePip(d, c);
    });
    toast(`Picture in picture: ${{ br: 'bottom right', bl: 'bottom left', tl: 'top left', tr: 'top right' }[next]}.${raised ? ' Moved it to a track of its own above the main video, so it shows on top.' : ''} Press ▣ PiP again for the next corner, or drag it in the preview.`, 6000);
  }

  // ---------------------------------------------------------------- media & clips
  /**
   * Where the files of a drop are on disk, read during the drop event (its file list is emptied afterwards).
   * Each File is handed over on its own (a whole FileList doesn't always survive the trip to the preload);
   * if that still gives nothing, the file:// links Finder puts in the drop are used.
   */
  dropPaths(e) {
    const dt = e.dataTransfer, out = [];
    for (const f of Array.from(dt?.files || [])) { const p = api.pathOf ? api.pathOf(f) : ''; if (p) out.push(p); }
    if (!out.length && api.pathsOf) out.push(...api.pathsOf(Array.from(dt?.files || [])));
    if (!out.length) {
      const uris = (dt?.getData('text/uri-list') || '').split(/\r?\n/).filter(u => /^file:\/\//i.test(u.trim()));
      for (const u of uris) { try { const p = decodeURIComponent(new URL(u.trim()).pathname); if (p) out.push(p.replace(/\/$/, '')); } catch { /* skip */ } }
    }
    return [...new Set(out)];
  }
  async importDropped(files, where) {
    if (!this.doc) return;
    if (Array.isArray(files) && !files.length) { toast('macOS didn’t say where the dropped files are. Try dropping them again, or use ADD MEDIA.', 6000); return; }
    const res = await this._withConversion(() => api.importDropped(this.token, files));
    this._addImported(res, where);
  }
  async importMedia() {
    const res = await this._withConversion(() => api.importMedia(this.token));
    this._addImported(res, null);
  }
  /**
   * Files that look like ones already in the project (the same name and the same size, or the same name, kind and
   * length), or brought in twice in one go: asks first. Skipping them takes out only the copies Reel just made.
   */
  async _skipDuplicates(res) {
    const doc = this.doc;
    if (!doc) return res;
    const key = n => String(n || '').trim().toLowerCase();
    const same = (a, b) => key(a.name) === key(b.name) && a.kind === b.kind
      && (a.srcSize && b.srcSize ? a.srcSize === b.srcSize : Math.abs((a.duration || 0) - (b.duration || 0)) < 0.05 && (a.width || 0) === (b.width || 0));
    const seen = [], dups = [];
    for (const r of res) {
      if (!r.file || r.error) continue;
      const was = doc.media.find(m => !m.hidden && same(m, r)) || seen.find(x => same(x, r));
      if (was) dups.push({ r, was }); else seen.push(r);
    }
    if (!dups.length) return res;
    const list = dups.map(({ r, was }) => `• ${r.name}${doc.media.includes(was) ? ` (already in the media bin${doc.clips.some(c => c.media === was.id) ? ', on the timeline' : ''})` : ' (twice in what you brought in)'}`).join('\n');
    const add = await ask(dups.length === 1 ? 'Already in the project?' : `${dups.length} files already in the project?`,
      `${dups.length === 1 ? 'This looks like a file' : 'These look like files'} you’ve already brought in:\n${list}\n\nAdd ${dups.length === 1 ? 'it' : 'them'} again anyway?`, 'Add anyway', dups.length === 1 ? 'Skip it' : 'Skip them');
    if (add) return res;
    for (const { r } of dups) await api.discardMedia?.(this.token, r.file).catch(() => {});
    const keep = res.filter(r => !dups.some(d => d.r === r));
    toast(`Skipped ${dups.length} file${dups.length === 1 ? '' : 's'} already in the project.`, 3500);
    return keep.length ? keep : [];
  }

  /** Runs an import, showing progress while formats are converted (by macOS, then any the editor converts). */
  async _withConversion(run) {
    const dlg = conversionDialog();
    const onProg = p => dlg.set(p.name, p.value, p.index, p.count);
    this._importProg = onProg;
    if (!this._importHooked) { this._importHooked = true; api.onImportProgress?.(p => this._importProg?.(p)); }
    try {
      const res = await run();
      // ScreenFlow projects: recordings converted here, then the timeline rebuilt in _addImported
      const sfs = (res || []).filter(r => r.screenflow);
      for (const r of sfs) {
        try {
          const built = await convertScreenflow(this, r.screenflow, (name, v) => dlg.set(name, v, 0, 1));
          Object.keys(r).forEach(k => delete r[k]); r.screenflowBuilt = built;
        } catch (e) { Object.keys(r).forEach(k => delete r[k]); r.error = `ScreenFlow project: ${e.message}`; }
      }
      const todo = (res || []).filter(r => r.browserConvert);
      for (const [i, r] of todo.entries()) {
        const out = await convertInEditor(this, r.browserConvert, v => dlg.set(r.browserConvert.name, v, i, todo.length));
        Object.keys(r).forEach(k => delete r[k]); Object.assign(r, out);
      }
      const conv = (res || []).filter(r => r.convertedFrom).length;
      if (conv) toast(`${conv} file${conv > 1 ? 's were' : ' was'} converted so Reel can edit ${conv > 1 ? 'them' : 'it'} (your originals are untouched).`, 4000);
      return res || [];
    } finally { this._importProg = null; dlg.close(); }
  }
  async _addImported(res, where) {
    const binOnly = !!where?.bin; if (binOnly) where = null; // (1.21) into the media bin only, quietly (a picture for a box)
    if (!res || !res.length) { toast('Nothing in that could be imported. Reel takes videos, pictures, sound and ScreenFlow projects.', 5000); return; }
    res = await this._skipDuplicates(res);
    for (const r of res.filter(x => x.screenflowBuilt)) {
      const b = r.screenflowBuilt;
      let sum = null;
      this.commit(doc => { sum = placeScreenflow(doc, b, where); });
      const parts = [`“${b.name}” imported from ScreenFlow: ${sum.placed} clip${sum.placed === 1 ? '' : 's'}`];
      if (sum.callouts) parts.push(`${sum.callouts} callout${sum.callouts === 1 ? '' : 's'}`);
      if (sum.canvasSet) parts.push(`canvas set to ${this.doc.canvas.width}×${this.doc.canvas.height}`);
      toast(parts.join(', ') + '.' + (b.notes.length ? '\n' + b.notes.join('\n') : ''), b.notes.length ? 9000 : 5000);
    }
    res = res.filter(x => !x.screenflowBuilt);
    if (!res.length) return;
    const errors = res.filter(r => r.error).map(r => r.error);
    if (errors.length) toast(errors.join('\n'), 6000);
    const ok = res.filter(r => !r.error);
    if (!ok.length) return;
    const dropped = [], placedIds = [];
    let placed = 0;
    this.commit(doc => {
      let at = where ? where.at : duration(doc);
      for (const r of ok) {
        const m = { id: uid('m'), ...r };
        doc.media.push(m);
        if (where || doc.clips.length === 0) {
          const c = newMediaClip(doc, m, null, at);
          // the track it was dropped on, when there's room there; sound otherwise goes to a sound track
          c.track = where?.track && isFree(doc, where.track, c.start, c.duration) ? where.track
            : m.kind === 'audio' ? this._audioTrack(doc, c.start, c.duration) : layerTrack(doc, c.start, c.duration, where && where.track);
          doc.clips.push(c);
          at = clipEnd(c); placed++; placedIds.push(c.id);
          if (m.kind === 'video') dropped.push(c.id);
        }
      }
    });
    this._autoZoomDropped(dropped);
    // show where they landed: selected, and scrolled into view (a sound file can go to a track below the fold)
    if (placedIds.length) { this.select(placedIds, null); requestAnimationFrame(() => this.timeline.reveal(placedIds)); }
    if (!binOnly) toast(placed ? `Added ${ok.length} file${ok.length > 1 ? 's' : ''} to the timeline.` : `Added ${ok.length} file${ok.length > 1 ? 's' : ''} to the Media list: drag ${ok.length > 1 ? 'them' : 'it'} onto the timeline (or drop files straight onto the timeline or the preview next time).`, 5000);
  }
  /** New project from a saved template (layout, titles, intro/outro, music: everything in it). */
  async openTemplates() {
    const rows = el('div', { class: 'global-list' });
    let dlg = null;
    const draw = async () => {
      const list = await api.templateList().catch(() => []);
      rows.replaceChildren(...(list.length ? list.map(t => el('div', { class: 'row' },
        el('span', { class: 'gname', text: t.name }),
        el('button', { class: 'tool on-amber', text: 'New project', onclick: async () => { dlg.close(); if (this.doc) await this.save(); this.open(api.templateUse(t.id)); } }),
        el('button', { class: 'mini', text: '×', title: 'Delete this template', onclick: async () => { if (await ask('Delete template?', `“${t.name}” goes to the Trash.`, 'Delete')) { await api.templateRemove(t.id); draw(); } } })))
        : [el('p', { class: 'note', text: 'None of your own yet. Open a project with the intro, lower thirds, music bed and layout you reuse, then File › Save as Template.' })]));
      const use = async st => {
        dlg.close(); if (this.doc && this.dirty) await this.save();
        if (await this.open(this._create(`${st.name} ${new Date().toLocaleDateString()}`))) this.shapeNewDoc({ starter: st });
      };
      rows.prepend(el('div', { class: 'engr', text: 'Built in' }), el('div', { class: 'tpl-grid' }, ...STARTERS.map(st => el('button', { class: 'tpl-card', type: 'button', title: `New ${st.name} project: Titles, B-roll, Main video, Voice, Music and Sound FX tracks, a title card and an end card that fades out`, onclick: () => use(st) },
        el('span', { class: 'tpl-pic' }, starterThumb(st, 130)), el('b', { text: st.name }), el('small', { text: st.sub })))), el('div', { class: 'engr', text: 'Yours' }));
      // (1.23) story templates: a project that starts with its plan (the parts you'll record, shown on the panel)
      rows.prepend(el('div', { class: 'engr', text: 'Story: plan it, then record it' }), el('div', { class: 'tpl-grid story-grid' }, ...STORIES.map(sto => el('button', { class: 'tpl-card story-card', type: 'button', 'data-story': sto.id, title: sto.sub, onclick: () => { dlg.close(); this.newStory(sto); } },
        el('span', { class: 'story-ico', text: sto.icon }), el('b', { text: sto.name }), el('small', { text: sto.sub })))));
    };
    await draw();
    dlg = modal('New from template', rows, [{ label: 'Close', onClick: c => c() }]);
  }
  /** (1.23) A story template: name its parts (and the two sides of a versus), then a new project that's ready to record them. */
  async newStory(sto) {
    const partsIn = el('textarea', { class: 'big story-parts', rows: 6, value: sto.parts.join('\n') });
    const sideIn = (v, ph) => el('input', { type: 'text', value: v, placeholder: ph, maxlength: 30 });
    const a = sideIn('', 'e.g. ProtoArt Studio'), b = sideIn('', 'e.g. DiffusionBee');
    const body = el('div', { class: 'story-dialog' },
      el('p', { class: 'note', text: sto.versus ? 'Your rounds, one a line. You’ll record the two apps side by side; press MARK on the recording panel as each round starts, and pick who won it right there.' : `Your ${sto.title.toLowerCase()}s, one a line. While you record, the panel shows which one you’re on; press MARK as the next one starts. Each lands on the ruler as a section with its name.` }),
      sto.versus ? el('div', { class: 'row' }, el('label', { text: 'Left' }), a) : null,
      sto.versus ? el('div', { class: 'row' }, el('label', { text: 'Right' }), b) : null,
      el('div', { class: 'row' }, el('label', { text: sto.versus ? 'Rounds' : `${sto.title}s` }), partsIn));
    modal(`New ${sto.name} video`, body, [
      { label: 'Cancel', onClick: c => c() },
      { label: 'Make it and record', cls: 'hw amber', id: 'story-ok', onClick: async c => {
        c();
        const plan = planFor(sto, partsIn.value, [a.value.trim(), b.value.trim()]);
        if (this.doc && this.dirty) await this.save();
        const yt = STARTERS.find(x => x.id === 'youtube');
        if (!(await this.open(this._create(`${sto.name} ${new Date().toLocaleDateString()}`)))) return;
        this.shapeNewDoc({ starter: yt });
        this.commit(d => { d.plan = plan; d.style = sto.id; }); // (1.23: its style: titles, text and graphics in its look)
        toast(`Ready: ${plan.parts.length} ${plan.title.toLowerCase()}s planned. Press RECORD; the panel shows each one as you go.`, 7000);
      } },
    ]);
  }
  async saveTemplate() {
    const name = await promptText('Save as template', 'New projects made from it start with everything in this one (clips, titles, music, layout, canvas size).', this.doc.name, 'Save');
    if (!name) return;
    try { await this.save(); const r = await api.templateSave(this.token, name); toast(`Template “${r.name}” saved. File › New from Template uses it.`); } catch (e) { toast(e.message); }
  }
  async archive() {
    const only = await ask('Archive project', 'Saves a copy of this project with only the media it uses, ready to move to another Mac or a backup drive. Unused media is left out.', 'Choose where…');
    if (!only) return;
    try { await this.save(); const r = await api.archiveProject(this.token, true); if (r) toast(`Archived as “${r.name}” with ${r.files} media file${r.files === 1 ? '' : 's'}.`); } catch (e) { toast(e.message); }
  }
  /** Media kept for every project (intros, music, logos). Pick one to copy it into this project. */
  async openGlobalLibrary() {
    const rows = el('div', { class: 'global-list' });
    const draw = async () => {
      const list = await api.globalList().catch(() => []);
      rows.replaceChildren(...(list.length ? list.map(g => el('div', { class: 'row' },
        el('span', { class: 'gname', text: g.name }),
        el('button', { class: 'tool', text: 'Add to project', onclick: async () => { try { const r = await api.globalImport(this.token, g.file); this._addImported([r], null); } catch (e) { toast(e.message); } } }),
        el('button', { class: 'mini', text: '×', title: 'Remove from the Global Library', onclick: async () => { if (await ask('Remove from the Global Library?', `“${g.name}” goes to the Trash. Projects that already use it keep their copy.`, 'Remove')) { await api.globalRemove(g.file); draw(); } } })))
        : [el('p', { class: 'note', text: 'Empty. Right-click any media in a project and choose “Add to Global Library” to keep it here for every project: intros, outros, music beds, logos, lower-third backgrounds.' })]));
    };
    await draw();
    modal('Global Library', rows, [{ label: 'Show folder', onClick: () => api.globalReveal() }, { label: 'Done', cls: 'hw amber', onClick: c => c() }]);
  }
  _audioTrack(doc, start, dur) {
    // audio goes on the lowest free track
    for (let i = doc.tracks.length - 1; i >= 0; i--) if (openTrack(doc, doc.tracks[i].id, start, dur)) return doc.tracks[i].id;
    return addTrack(doc).id;
  }
  /** Save a generated picture into the project's media; optionally place it at the playhead. */
  async addAiImage(png, label, place) {
    const r = await api.aiSaveImage(this.token, png, label);
    let m;
    this.commit(doc => {
      m = { id: uid('m'), ...r };
      doc.media.push(m);
      if (place) {
        const c = newMediaClip(doc, m, null, this.player.time);
        c.track = freeTrack(doc, c.start, c.duration, null);
        doc.clips.push(c);
        this.selection = { clips: [c.id], action: null };
      }
    });
    return m;
  }
  addMediaClip(mediaId, trackId, at) {
    const m = mediaById(this.doc, mediaId);
    if (!m) return;
    // a sound marked dialogue, music or sound effects goes on a track of its kind (never one marked for another)
    const role = soundRoleOf(m);
    let moved = null;
    this.commit(doc => {
      const c = newMediaClip(doc, m, null, at);
      if (role) { const r = trackForRole(doc, role, c.start, c.duration, trackId); c.track = r.track; if (r.moved) moved = doc.tracks.find(t => t.id === r.track)?.name; }
      else c.track = trackId && isFree(doc, trackId, c.start, c.duration) ? trackId
        : m.kind === 'audio' ? freeTrack(doc, c.start, c.duration, trackId) : layerTrack(doc, c.start, c.duration, trackId); // a picture dropped on one goes on top of it
      doc.clips.push(c);
      this.selection = { clips: [c.id], action: null };
      if (m.kind === 'video') this._autoZoomDropped([c.id]);
    });
    if (moved) toast(`“${m.name}” is ${SOUND_ROLES[role].label.toLowerCase()}, so it went on the “${moved}” track.`, 4000);
  }
  /**
   * Every file of one recording (screen, camera, mic, computer sound) laid down at `at`, lined up exactly as they were
   * recorded (each file's own start offset) and grouped so they move together, like when it was first recorded.
   */
  addRecordingClips(recId, at = this.player.time) {
    const list = this.doc.media.filter(m => m.recording === recId && !m.hidden && !m.sfx);
    if (!list.length) return;
    const offs = recordingOffsets(this.doc, recId);
    const off = m => offs.get(m.id) ?? m.syncOff ?? 0, base = Math.min(...list.map(off));
    const ORDER = { camera: 0, screen2: 1, screen: 1, app: 2, mic: 3, system: 4 };
    const ids = [];
    this.commit(doc => {
      const g = list.length > 1 ? uid('g') : null;
      for (const m of [...list].sort((a, b) => (ORDER[a.role] ?? 9) - (ORDER[b.role] ?? 9))) {
        const c = newMediaClip(doc, m, null, Math.max(0, at + off(m) - base));
        c.track = m.kind === 'audio' ? freeTrack(doc, c.start, c.duration, null) : layerTrack(doc, c.start, c.duration, null);
        c.name = m.name; if (g) c.group = g;
        if (m.role === 'camera') Object.assign(c.props, { x: 0.86, y: 0.8, scale: 0.24, radius: 28, shadow: 36 });
        doc.clips.push(c); ids.push(c.id);
      }
      const one = list.find(m => m.role === 'screen'), two = list.find(m => m.role === 'screen2');
      if (one && two) { const by = m => doc.clips.find(c => ids.includes(c.id) && c.media === m.id); sideBySide(doc, [[by(one), one], [by(two), two]]); }
      this.selection = { clips: ids.slice(), action: null };
    });
    toast(`${list.length} files of the recording laid down in sync. They move together (UNGROUP to split them).`, 4500);
  }
  /**
   * Takes a file out of the project's media list, nothing more: no question, nothing thrown away. The file you brought
   * in stays where it was (on the desktop, an external drive…; Reel worked from its own copy), and ⌘Z puts it back.
   */
  removeMedia(m) {
    this.commit(doc => { doc.media = doc.media.filter(x => x.id !== m.id); });
    toast(`Removed “${m.name}” from the project. The file you brought in is where it was; ⌘Z puts it back.`, 4500);
  }

  /** Takes media off the timeline and out of the library (undoable). Its file stays in the project folder. */
  async removeUsedMedia(m) {
    const n = this.doc.clips.filter(c => c.media === m.id).length;
    if (!(await ask(`Remove “${m.name}”?`, `Its ${n} clip${n === 1 ? '' : 's'} come off the timeline and it leaves the media list. ⌘Z brings it all back; the file itself stays in the project folder.`, 'Remove'))) return;
    this.commit(doc => { doc.clips = doc.clips.filter(c => c.media !== m.id); doc.media = doc.media.filter(x => x.id !== m.id); });
  }

  /** Lays out a finished recording: camera on top as picture-in-picture, screen below, sound under. */
  addRecording(res, { cursorOffset, cursorOffset2 = null, appLead = 0, pointerSeparate = false, keys = false, marks = [], label = '', names: winNames = null }) {
    if (res.inputError) toast(res.inputError, 8000);
    const failed = res.media.filter(r => r.error);
    if (failed.length) toast(failed.map(f => `${f.role}: ${f.error}`).join('\n'), 8000);
    const ok = res.media.filter(r => !r.error);
    if (!ok.length) return;
    const stamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const recId = uid('r');
    this.commit(doc => {
      const at = duration(doc) ? duration(doc) + 0.5 : 0;
      const names = { screen: winNames?.[0] || 'Screen', screen2: winNames?.[1] || 'Screen 2', camera: 'Camera', mic: 'Microphone', system: 'Computer audio' };
      const ms = {}, appMedia = [];
      for (const r of ok) {
        const m = { id: uid('m'), recording: recId, name: r.role === 'app' ? `${r.appName} ${stamp}` : `${names[r.role]} ${stamp}`, ...r };
        // when this file started in the recording, so picture and sound can always be put back in sync
        m.syncOff = r.role === 'app' ? -appLead : Number((res.offsets || {})[r.role]) || 0;
        if (r.role === 'screen2' && res.cursor) { m.cursor = res.cursor; m.cursorWin = 'window2'; m.cursorOffset = Math.max(0, cursorOffset2 ?? cursorOffset ?? 0); if (pointerSeparate) m.pointerSeparate = true; if (res.cursorClicks) m.cursorClicks = res.cursorClicks; }
        if (r.role === 'screen' && res.cursor) { m.cursor = res.cursor; m.cursorOffset = Math.max(0, cursorOffset || 0); if (pointerSeparate) m.pointerSeparate = true; if (res.cursorClicks) m.cursorClicks = res.cursorClicks; if (res.cursorKeys) m.cursorKeys = res.cursorKeys; }
        doc.media.push(m);
        if (r.role === 'app') appMedia.push(m); else ms[r.role] = m;
      }
      // the screen sets the canvas size of a fresh project
      if (!doc.clips.length && ms.screen2) { doc.canvas.width = 1920; doc.canvas.height = 1080; } // (two windows: a 16:9 picture with both in it)
      else if (!doc.clips.length && ms.screen && ms.screen.width) {
        const w = ms.screen.width, h = ms.screen.height, k = Math.min(1, 3840 / w, 2160 / h);
        doc.canvas.width = Math.round((w * k) / 2) * 2; doc.canvas.height = Math.round((h * k) / 2) * 2;
      }
      const ordered = ['camera', 'screen2', 'screen', 'mic', 'system'].filter(r => ms[r]).map(r => ms[r]).concat(appMedia);
      while (doc.tracks.length < ordered.length) addTrack(doc);
      const off = res.offsets || {};
      let ti = 0;
      const placed = [];
      for (const m of ordered) {
        const role = m.role;
        const c = newMediaClip(doc, m, null, at + (role === 'app' ? 0 : off[role] || 0));
        // app sound starts as the files open, a moment before the recorders: trim that lead-in
        if (role === 'app' && appLead > 0 && appLead < c.duration) { c.in = appLead; c.duration -= appLead; }
        let track = null;
        for (let i = ti; i < doc.tracks.length; i++) if (openTrack(doc, doc.tracks[i].id, c.start, c.duration)) { track = doc.tracks[i].id; ti = i + 1; break; }
        c.track = track || addTrack(doc).id;
        if (role === 'camera') Object.assign(c.props, { x: 0.86, y: 0.8, scale: 0.24, radius: 28, shadow: 36 });
        if (role === 'screen2') c.cursor = m.pointerSeparate ? { show: true, pointer: 'arrow', scale: 1, clickStyle: 'none' } : null;
        if (role === 'screen') {
          c.cursor = m.pointerSeparate ? { show: true, pointer: 'arrow', scale: 1, clickStyle: 'none' } : null;
          if (keys) c.keystrokes = { show: true, hold: 1.5 }; // you asked for keystrokes, so show them
        }
        if (role === 'system' || role === 'app') c.audio.duck = 0.4;
        c.name = m.name;
        doc.clips.push(c);
        placed.push(c.id);
      }
      // (1.21) two windows: ① on the left, ② on the right
      if (ms.screen2) { const by = r => doc.clips.find(c => placed.includes(c.id) && c.media === ms[r].id); sideBySide(doc, [[by('screen'), ms.screen], [by('screen2'), ms.screen2]]); }
      squareUpRecording(doc.clips.filter(c => placed.includes(c.id)), at);
      // markers you dropped while recording (⌥⇧⌘M), at the moment you pressed it
      const recStart = Math.min(...doc.clips.filter(c => placed.includes(c.id)).map(c => c.start));
      for (const ms of marks) doc.markers.push({ id: uid('k'), t: recStart + ms / 1000, label: '◆ Mark', mark: true });
      if (marks.length) doc.markers.sort((a, b) => a.t - b.t);
      // one recording's screen, camera and sound move together, like ScreenFlow (UNGROUP to split them)
      if (placed.length > 1) { const g = uid('g'); for (const c of doc.clips) if (placed.includes(c.id)) c.group = g; }
      // (1.12) a label over it on the ruler, named as in the media list: drag the label to move the whole take
      if (pref('recLabel') !== false) {
        const mine = doc.clips.filter(c => placed.includes(c.id));
        const t1 = Math.max(...mine.map(c => c.start + c.duration));
        const recs = [...new Set(doc.media.map(m => m.recording).filter(Boolean))];
        const n = recs.indexOf(recId) + 1;
        (doc.labels ||= []).push({ id: uid('lb'), t0: recStart, t1, text: String(label || '').trim().slice(0, 60) || `Recording ${n} · ${stamp}`, color: LABEL_COLORS[(n - 1) % LABEL_COLORS.length][1], recording: recId });
        doc.labels.sort((a, b) => a.t0 - b.t0);
      }
      this.selection = { clips: placed.slice(), action: null };
      // (1.23) recorded for a round put in at the playhead: it goes there (the rest moves over), not at the end
      if (this._insertAt) {
        doc.clips = doc.clips.filter(c => !placed.includes(c.id));
        doc.labels = (doc.labels || []).filter(l => l.recording !== recId);
        doc.markers = doc.markers.filter(k => !(k.mark && k.t >= recStart - 0.01));
        const got = insertRecordingAt(doc, recId, this._insertAt.t);
        this._insertAt.gap = got.gap;
        this.selection = { clips: got.ids.slice(), action: null };
      }
    });
    if (this._insertAt) {
      const ins = this._insertAt; this._insertAt = null;
      this.save();
      if (ins.gap && ins.part) import('./parts.js').then(v => v.addPartAt(this, [ins.t, ins.t + ins.gap], ins.part.name, ins.part.pic)); // (1.23: a step recorded for its place)
      else if (ins.gap) import('./versus.js').then(v => v.addRound(this, { span: [ins.t, ins.t + ins.gap], name: ins.name, winner: ins.winner, auto: true }));
      return recId;
    }
    this.save();
    requestAnimationFrame(() => this.timeline.fit());
    toast(marks.length ? `Recording added to the timeline, with ${marks.length} marker${marks.length === 1 ? '' : 's'}.` : 'Recording added to the timeline.');
    this._clapsDone = this.markClaps(recId).then(n => { if (this.doc && (n || marks.length) && !this._versusNext) openTakes(this); }); // takes from this recording: show them
    return recId;
  }
  /** After a recording: listen to its microphone for "clap clap clap" and mark (or cut) each one. */
  async markClaps(recId) {
    const mode = pref('recClaps');
    if (mode === 'off') return 0;
    const token = this.token;
    const mics = this.doc.clips.filter(c => { const m = c.type === 'media' && this.doc.media.find(x => x.id === c.media); return m && m.recording === recId && m.role === 'mic'; });
    if (!mics.length) return 0;
    let sigs;
    try { sigs = await clapsOnTimeline(this, mics); } catch { return 0; }
    if (!sigs.length || this.token !== token || !this.doc) return 0;
    const n = sigs.length, s = n === 1 ? '' : 's';
    if (mode === 'cut') {
      this.commit(d => {
        for (const x of [...sigs].reverse()) removeRange(d, x.t0, x.t1);
        let shift = 0;
        for (const x of sigs) { d.markers.push({ id: uid('k'), t: x.t0 - shift, label: '✂ Clap', claps: true }); shift += x.t1 - x.t0; }
        d.markers.sort((a, b) => a.t - b.t);
      });
      toast(`Heard ${n} clap signal${s}: ${n + 1} takes. The claps are cut out; keep or drop the takes in ✂ TAKES.`, 6000);
    } else {
      this.commit(d => { addClapMarkers(d, sigs); });
      toast(`Heard ${n} clap signal${s}: ${n + 1} takes. Keep or drop them in ✂ TAKES.`, 6000);
    }
    return n;
  }

  // ---------------------------------------------------------------- tracks
  addTrack() { this.commit(doc => { addTrack(doc); }); }
  async removeTrack(tr) {
    if (this.doc.tracks.length <= 1) { toast('A project keeps at least one track.'); return; }
    const n = this.doc.clips.filter(c => c.track === tr.id).length;
    if (n && !(await ask(`Delete “${tr.name || 'track'}”?`, `It has ${n} clip${n === 1 ? '' : 's'} on it. They’re deleted with the track (⌘Z brings them back).`, 'Delete track and clips'))) return;
    this.commit(doc => { doc.tracks = doc.tracks.filter(t => t !== tr); doc.clips = doc.clips.filter(c => c.track !== tr.id); });
  }
  /** Everything for one track: the same menu from its timeline header and its mixer strip. */
  /** Deletes every track with nothing on it (one stays). */
  deleteEmptyTracks() {
    let n = 0;
    this.commit(d => { n = deleteEmptyTracks(d); });
    toast(n ? `Deleted ${n} empty track${n === 1 ? '' : 's'}. ⌘Z brings them back.` : 'No empty tracks.');
  }

  /** The track list's own menu (right-click the empty space under the tracks). */
  tracksMenu(x, y) {
    const n = emptyTracks(this.doc).length;
    popMenu(x, y, [
      n && this.doc.tracks.length > 1 ? [`Delete empty tracks (${n})`, () => this.deleteEmptyTracks()] : null,
      n && this.doc.tracks.length > 1 ? null : undefined,
      ['+ New track', () => this.commit(d => { addTrack(d); })],
    ]);
  }

  trackMenu(tr, x, y) {
    const doc = this.doc, i = doc.tracks.indexOf(tr), fx = tr.fx || [], n = doc.clips.filter(c => c.track === tr.id).length;
    const move = d => this.commit(dd => { const k = dd.tracks.indexOf(tr); dd.tracks.splice(k + d, 0, dd.tracks.splice(k, 1)[0]); });
    popMenu(x, y, [
      ['Rename…', () => this.renameTrack(tr)],
      [`🎨 Track colour…${tr.color ? ' (set)' : ''}`, () => import('./clipcolors.js').then(k => k.colorMenu(this, x, y, { track: tr }))],
      [tr.locked ? '🔓 Unlock track' : '🔒 Lock track (nothing on it can be changed)', () => this.toggleTrackLock(tr)],
      // (1.23) the head's smaller keys, here in words (the new layout shows only mute, hide, lock and volume)
      [tr.solo ? 'Solo off' : 'Solo (hear only this track)', () => this.commit(() => { tr.solo = !tr.solo; })],
      [tr.fxOpen ? 'Close the effects rack' : `Effects (EQ, compressor, reverb…)${fx.length ? ` · ${fx.length}` : ''}`, () => this.commit(() => { tr.fxOpen = !tr.fxOpen; })],
      [tr.lane ? 'Hide keyframes and automation' : 'Keyframes and automation (zoom, volume, pan)', () => this.commit(() => { tr.lane = tr.lane ? undefined : (tr.lastLane || (doc.clips.some(c => c.track === tr.id && (c.type !== 'media' || /video|image/.test(mediaById(doc, c.media)?.kind || ''))) ? 'zoom' : 'volume')); })],
      [tr.noSpeed ? 'Show the speed controls on its clips' : 'Hide the speed controls on its clips', () => this.commit(() => { tr.noSpeed = !tr.noSpeed || undefined; })],
      i > 0 ? ['Move up', () => move(-1)] : null,
      i < doc.tracks.length - 1 ? ['Move down', () => move(1)] : null,
      null,
      ['New track above', () => this.commit(d => { addTrack(d, d.tracks.indexOf(tr)); })],
      ['New track below', () => this.commit(d => { addTrack(d, d.tracks.indexOf(tr) + 1); })],
      ['Duplicate track (with its clips)', () => this.commit(d => {
        const copy = addTrack(d, d.tracks.indexOf(tr) + 1);
        Object.assign(copy, structuredClone({ ...tr, id: copy.id }), { name: `${tr.name || 'Track'} copy` });
        for (const f of copy.fx || []) f.id = uid('fx');
        for (const c of d.clips.filter(c => c.track === tr.id)) d.clips.push({ ...structuredClone(c), id: uid('c'), track: copy.id, group: undefined });
      })],
      null,
      // (1.12) a Character track: new poses (☺ CHARACTER, Auto Edit) go on it, and its poses never get crossfades
      [tr.character ? '✓ ☺ Character track (new poses go here): turn off' : '☺ Use for characters (new poses go on this track)', () => this.commit(d => { const t = d.tracks.find(k => k.id === tr.id); if (t.character) { delete t.character; delete t.autoTrack; } else { t.character = true; delete t.autoTrack; clearTrackTransitions(d, t.id); } })],
      (doc.clips.filter(c => c.track === tr.id && (c.xfadeIn || c.xfadeOut || (c.transIn && c.transIn.type !== 'none') || (c.transOut && c.transOut.type !== 'none'))).length) ? [`Remove transitions & crossfades on this track (${doc.clips.filter(c => c.track === tr.id && (c.xfadeIn || c.xfadeOut || (c.transIn && c.transIn.type !== 'none') || (c.transOut && c.transOut.type !== 'none'))).length})`, () => { let k = 0; this.commit(d => { k = clearTrackTransitions(d, tr.id); }); toast(`Transitions and crossfades taken off ${k} clip${k === 1 ? '' : 's'} on “${tr.name || 'this track'}”.`, 3500); }] : null,
      (() => {
        // (1.12) the picture effects on its clips (looks, blur, levels, zooms, frames, pointer effects, corners and shadows)
        const k = doc.clips.filter(c => c.track === tr.id && ((c.filters && (Array.isArray(c.filters) ? c.filters.length : Object.keys(c.filters).length)) || c.levels || c.frame || c.actions?.length || c.cursor || c.props?.radius || c.props?.shadow || c.props?.border)).length;
        return k ? [`Remove picture effects on this track (${k} clip${k === 1 ? '' : 's'})`, () => { let m = 0; this.commit(d => { m = clearTrackEffects(d, tr.id); }); toast(`Looks, filters, zooms, frames, pointer effects, corners and shadows taken off ${m} clip${m === 1 ? '' : 's'} on “${tr.name || 'this track'}”. ⌘Z brings them back.`, 4500); }] : null;
      })(),
      fx.length ? [fx.every(f => f.off) ? 'Turn all effects on' : 'Bypass all effects', () => this.commit(() => { const off = !fx.every(f => f.off); for (const f of fx) f.off = off; })] : null,
      [this.autoLevelOn(tr) ? '✓ Auto Level (on): even out the volume' : 'Auto Level: even out the volume', () => this.toggleAutoLevel(tr)],
      ...roleMenuItems(this, tr),
      ['⚖ Auto Mix…', () => openAutoMix(this)],
      n ? ['⤓ Bounce track to a new track (render all its effects)', () => bounceTrack(this, tr)] : null,
      tr.bounceOf || doc.clips.some(c => c.track === tr.id && c.bounced) ? ['↩ Back to the original sound (remove this track’s rendered copies)', () => revertClips(this, doc.clips.filter(c => c.track === tr.id).map(c => c.id))] : null,
      doc.autoMix ? ['Remove Auto Mix (back to your own levels)', () => removeAutoMix(this)] : null,
      fx.length ? [`Remove all effects (${fx.length})`, () => this.commit(() => { tr.fx = []; tr.fxOpen = false; })] : null,
      tr.auto && Object.keys(tr.auto).length ? ['Remove volume and pan automation', () => this.commit(() => { delete tr.auto; })] : null,
      (tr.volume ?? 1) !== 1 || (tr.pan || 0) !== 0 ? ['Reset volume and pan', () => this.commit(() => { tr.volume = 1; tr.pan = 0; })] : null,
      n ? [`Select its ${n} clip${n === 1 ? '' : 's'}`, () => { this.selection.clips = doc.clips.filter(c => c.track === tr.id).map(c => c.id); this.renderAll(); }] : null,
      null,
      doc.tracks.length > 1 ? [n ? `Delete track and its ${n} clip${n === 1 ? '' : 's'}…` : 'Delete track', () => this.removeTrack(tr)] : null,
      emptyTracks(doc).length && doc.tracks.length > 1 ? [`Delete empty tracks (${emptyTracks(doc).length})`, () => this.deleteEmptyTracks()] : null,
    ]);
  }
  /**
   * (1.12) Markers made into splices: every clip under each one (on every track, so picture and sound stay in step)
   * is spliced there, as SPLICE AT PLAYHEAD does. which: 'marks' (the ◆ Mark and ✂ Clap ones from recording),
   * 'all', or one marker. The markers stay; locked clips aren't cut. One step: ⌘Z takes the splices back.
   */
  spliceAtMarkers(which = 'marks') {
    const doc = this.doc; if (!doc) return;
    const list = (typeof which === 'object' ? [which] : (doc.markers || []).filter(m => which === 'all' || m.mark || m.claps)).map(m => m.t).sort((a, b) => a - b);
    if (!list.length) { toast(which === 'all' ? 'There are no markers.' : 'There are no ◆ Mark markers. Press ⌥⇧⌘M while recording to drop one.', 4500); return; }
    let cuts = 0;
    const at = new Set();
    this.commit(d => { for (const t of list) { const made = split(d, t); if (made.length) { cuts++; at.add(t); } } });
    if (!cuts) { toast(list.length === 1 ? 'Nothing to splice there: no clip under that marker (or it’s already a splice).' : 'Nothing to splice: no clips under those markers (or they’re already splices).', 4500); return; }
    for (const t of at) this.timeline.spliceMark?.(t);
    toast(`Spliced at ${cuts} marker${cuts === 1 ? '' : 's'}${cuts < list.length ? ` (${list.length - cuts} had nothing under them to cut)` : ''}. Each piece can now be moved, deleted or kept on its own; ⌘Z takes the splices back.`, 6000);
  }
  /** Delete all markers ('all') or just the clap / mark ones ('takes'). Asks first; ⌘Z brings them back. */
  async deleteMarkers(which = 'all') {
    const doc = this.doc; if (!doc) return;
    const hit = m => which === 'all' || m.claps || m.mark;
    const n = (doc.markers || []).filter(hit).length;
    if (!n) { toast(which === 'all' ? 'There are no markers.' : 'There are no clap or mark markers.'); return; }
    if (!(await ask(which === 'all' ? `Delete all ${n} markers?` : `Delete ${n} clap / mark markers?`, which === 'all' ? 'Every marker on the timeline goes (chapters, claps, marks). ⌘Z brings them back.' : 'The ✂ Clap and ◆ Mark markers go, and with them the takes in ✂ TAKES. Your other markers stay. ⌘Z brings them back.', 'Delete'))) return;
    this.commit(d => { d.markers = (d.markers || []).filter(m => !hit(m)); });
    toast(`Deleted ${n} marker${n === 1 ? '' : 's'}. ⌘Z brings them back.`);
  }
  /** Lock / unlock a whole track: its clips can't be moved, trimmed, cut or deleted, ripple edits leave it alone,
   *  and nothing new lands on it. */
  toggleTrackLock(tr) {
    const on = !tr.locked;
    this.commit(d => { const t = d.tracks.find(x => x.id === tr.id); if (t) t.locked = on || undefined; });
    if (on) this.select(this.selection.clips.filter(id => this.doc.clips.find(c => c.id === id)?.track !== tr.id), null);
    toast(on ? `“${tr.name || 'Track'}” is locked: nothing on it can be moved, trimmed, cut or deleted, and edits elsewhere leave it alone.` : `“${tr.name || 'Track'}” is unlocked.`, 4000);
  }
  renameTrack(tr) {
    const input = el('input', { type: 'text', value: tr.name, style: { width: '100%' } });
    modal('Rename track', input, [{ label: 'Rename', cls: 'hw amber', onClick: c => { this.commit(() => { tr.name = input.value.slice(0, 40) || tr.name; tr.named = true; }); c(); } }]);
    setTimeout(() => input.select(), 50);
  }

  setRecordingPaused(p) {
    document.body.classList.toggle('rec-paused', !!p);
    $('#btn-record').innerHTML = recKey(p ? 'STOP' : 'STOP', p ? 'PAUSED · PRESS TO SAVE' : 'RECORDING · PRESS TO STOP');
  }
  setRecording(on) {
    document.body.classList.toggle('recording', on);
    if (!on) document.body.classList.remove('rec-paused');
    this.setLamp('rec', on);
    $('#btn-record').innerHTML = on ? recKey('STOP', 'RECORDING · PRESS TO STOP') : recKey('REC', 'SCREEN · CAMERA · MIC');
  }
  showWindowAfterFailure() { /* the main process shows the window when recording ends */ }

  // ---------------------------------------------------------------- commands
  /** The remixed song the cassette works on: the selected one, else the project's only one. */
  remixTarget() {
    const d = this.doc;
    if (!d) return null;
    const sel = d.clips.find(c => c.musicFit && this.selection.clips.includes(c.id));
    if (sel) return sel;
    const groups = new Set(d.clips.filter(c => c.musicFit).map(c => c.group));
    return groups.size === 1 ? d.clips.find(c => c.musicFit) : null;
  }
  /** The fillers counter counts these clips (ids), or the whole project (null); [] resets it to nothing. */
  countFillersIn(ids) { countFillersIn(this, ids); }
  /** Lights the cassette when there's a remixed song to try again. */
  updateTape() {
    // the fillers counter follows the project's list of fillers
    if (this.doc) this.deck?.fillers(fillerCount(this));
    const b = document.getElementById('remix-tape');
    if (!b) return;
    const c = this.remixTarget();
    b.disabled = !c;
    b.title = c ? `Try another remix of “${(c.name || 'the song').replace(/ \(\d+\)$/, '')}”: the same length, joined at other places (⌘Z goes back)` : 'Try another remix: select a remixed song (fit one with the ♪ end or 🎵 Fit the music first). Lights up when there’s one to try.';
  }

  cmd(name, arg) {
    const doc = this.doc, t = this.player.time, sel = this.selection.clips;
    const needDoc = !['find-command', 'help-search', 'new', 'open', 'templates', 'home', 'about', 'settings', 'stop-recording', 'pause-recording', 'discard-recording', 'record', 'sound', 'toggle-smpte', 'explain', 'track-small', 'track-regular', 'track-large', 'toggle-scrub'].includes(name);
    if (needDoc && !doc) return;
    if (name.startsWith('label-')) return ops.setLabel(this, name.slice(6) === 'none' ? '' : name.slice(6));
    if (name.startsWith('remove-section:')) return ops.removeSection(this, name.slice(15));
    switch (name) {
      case 'new': return this.newProject(false);
      case 'open': return this.open(api.openDialog());
      case 'templates': return this.openTemplates();
      case 'save-template': return this.saveTemplate();
      case 'archive': return this.archive();
      case 'home': return this.showHome();
      case 'save': return this.save().then(() => { if (!this.dirty) toast('Saved.'); });
      case 'save-and-close': return this.save().then(() => api.closeNow());
      case 'reveal': return api.reveal(this.token);
      case 'import': return this.importMedia();
      case 'record': if (this.onStopRecording) return this.onStopRecording(); return doc ? openRecorder(this) : this.newProject(true);
      case 'stop-recording': if (this.onStopRecording) this.onStopRecording(); return;
      case 'pause-recording': if (this.onPauseRecording) this.onPauseRecording(); return;
      case 'discard-recording': if (this.onDiscardRecording) this.onDiscardRecording(); return;
      case 'thumbnail': return openThumbnailStudio(this);
      case 'thumb-from-frame': return openThumbnailStudio(this, { frameT: this.player.time });
      case 'aiimage': return openImageGenerator(this);
      case 'export': return openExport(this);
      case 'about': return showAbout();
      case 'help-search': return showAbout('');
      case 'find-shorts': return this.findShorts();
      case 'versus': import('./versus.js').then(v => v.openVersus(this)); break;
      case 'versus-clear': import('./versus.js').then(v => v.clearVersus(this)); break;
      case 'versus-lineup': import('./versus.js').then(v => v.lineUp(this)); break;
      case 'versus-join': import('./versus.js').then(v => v.joinVersus(this)); break;
      case 'versus-round': import('./versus.js').then(v => v.addRound(this)); break;
      case 'versus-reline': import('./versus.js').then(v => v.relineVersus(this)); break; // (1.23)
      case 'part-here': import('./parts.js').then(v => v.insertPart(this)); break; // (1.23) ＋ STEP / CHAPTER / PART / MOMENT
      case 'insert-story': { const b = document.querySelector('#btn-ins-story')?.getBoundingClientRect(); import('./inserts.js').then(v => v.openInsertMenu(this, b ? b.left : innerWidth / 2 - 120, b ? b.bottom + 4 : 120)); break; } // (1.23) ＋ INSERT
      case 'story-items': import('./parts.js').then(v => v.itemsDialog(this)); break;
      case 'hype-calm': case 'hype-lively': case 'hype-hype': import('./hype.js').then(h => h.setHype(this, ['hype-calm', 'hype-lively', 'hype-hype'].indexOf(name))); break; // (1.23)
      case 'versus-arcade': case 'versus-clean': import('./versus.js').then(v => v.restyleVersus(this, name === 'versus-arcade' ? 'arcade' : 'clean')); break;
      case 'import-animation': return this.importAnimation();
      case 'characters': { this.library.showPresets('char'); const lib = $('#library'); if (lib) lib.scrollTop = 0; return; }
      case 'toggle-layout': return setCalm(this, !calmOn());
      case 'find-command': { const q = $('#help-q'); if (q) { q.focus(); q.select(); } return; }
      case 'troubleshoot': return showAbout('', 'fix');
      case 'explain': return this.explain.toggle();
      case 'sound': { const r = openMixer(this); setTimeout(() => labelNudge(this), 600); return r; }
      case 'auto-mix': return openAutoMix(this);
      case 'auto-mix-remove': return removeAutoMix(this);
      case 'undo': return this.undo();
      case 'redo': return this.redo();
      case 'play': return this.player.toggle();
      case 'zoom-in': return this.timeline.zoom(1.4);
      case 'zoom-out': return this.timeline.zoom(1 / 1.4);
      case 'zoom-fit': return this.timeline.fit();
      case 'tracks-taller': return this.timeline.setTrackHeight(this.timeline.trackH() * 1.25);
      case 'tracks-shorter': return this.timeline.setTrackHeight(this.timeline.trackH() / 1.25);
      case 'tracks-fit': return this.timeline.fitTracks();
      case 'zoom-max': return this.timeline.zoomMax();
      case 'settings': return openSettings(this);
      case 'settings-storage': return openSettings(this, 'storage');
      case 'voice-over': return openVoiceOver(this);
      case 'bounce': return bounceClips(this);
      case 'bounce-revert': return revertClips(this);
      case 'punch-in': return openVoiceOver(this, { punch: true });
      case 'spectral': return openSpectral(this);
      case 'toggle-scrub': { const s = $('#scrub'); s.checked = !s.checked; s.dispatchEvent(new Event('change')); toast(s.checked ? 'Scrub audio on.' : 'Scrub audio off.'); return; }
      case 'select-all': {
        const a = document.activeElement, tag = (a?.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea' || a?.isContentEditable) { if (a.select) a.select(); else document.execCommand('selectAll'); return; }
        this.select(doc.clips.map(c => c.id), null);
        toast(`${doc.clips.length} clips selected. Drag any of them, or ⌥← ⌥→, to move them all.`);
        return;
      }
      case 'select-after': {
        const ids = doc.clips.filter(c => c.start >= t - 1e-6).map(c => c.id);
        this.select(ids, null);
        toast(ids.length ? `${ids.length} clips from the playhead on are selected. Drag one, or ⌥← ⌥→, to shift them.` : 'Nothing starts after the playhead.');
        return;
      }
      case 'add-caption': return textops.addCaption(this);
      case 'captions-import': return textops.importCaptions(this);
      case 'captions-clear': return textops.deleteAllCaptions(this);
      case 'captions-export': return textops.exportCaptions(this, 'srt');
      case 'captions-export-vtt': return textops.exportCaptions(this, 'vtt');
      case 'toggle-caption-lane': this.showCaptionLane = !this.showCaptionLane; this.timeline.render(); return;
      case 'titles': return openTitles(this);
      case 'annotate': return textops.addAnnotation(this);
      case 'tts': return textops.openSpeech(this);
      case 'voices': return textops.openSpeech(this, { engine: 'kitten' });
      // CLONE MY VOICE: from the selected clip if there is one, otherwise read a passage into the microphone
      case 'clone-voice': {
        const sel = doc && doc.clips.find(c => this.selection.clips.includes(c.id) && c.type === 'media');
        return textops.openSpeech(this, sel ? { engine: 'kitten', clone: true } : { engine: 'kitten', record: true });
      }
      case 'freeze': return ops.freezeFrame(this);
      case 'reverse': return ops.toggleReverse(this);
      case 'adr-align': return ops.alignToGuide(this);
      case 'auto-captions': return autoCaptions(this);
      case 'talking-text': return openTalkingText(this);
      case 'bleep': return openBleep(this);
      // (1.23) bleep or mute a word by hand (In–Out, or at the playhead), on a Censor track under the voice
      case 'censor-bleep': return import('./bleep.js').then(b => b.censorHere(this, 'bleep'));
      case 'censor-mute': return import('./bleep.js').then(b => b.censorHere(this, 'mute'));
      // (1.23) screen reading (VisionPsy2, on this Mac): private details to blur; names from the screen; the description
      // (1.23) ◐ SPOTLIGHT: which window is lit, by hand
      case 'spotlight': { const b = document.querySelector('#toolstrip .vs-spot-key'), r = b?.getBoundingClientRect(); return import('./spotlight.js').then(v => v.spotlightMenu(this, r ? r.left : 200, r ? r.bottom + 4 : 200)); }
      case 'privacy-check': return import('./screenread.js').then(r => r.privacyCheck(this));
      case 'names-from-screen': return import('./screenread.js').then(r => r.namesFromScreen(this));
      case 'youtube-description': return import('./screenread.js').then(r => r.youtubeDescriptionDialog(this));
      case 'make-vertical': return this.makeVertical();
      case 'auto-edit': return openAutoEdit(this);
      case 'transitions': return openTransitions(this);
      case 'presets': return openPresetBrowser(this);
      case 'styles': return openPresetBrowser(this, 'style');
      case 'film-cuts': return openPresetBrowser(this, 'film');
      case 'l-cut': case 'j-cut': case 'smash-cut': case 'jump-cut': case 'cut-on-action': case 'cutaway': case 'cross-cut':
        return doFilmCut(this, { 'smash-cut': 'smash', 'jump-cut': 'jump', 'cut-on-action': 'action', 'cross-cut': 'cross' }[name] || name);
      case 'callouts': return calloutsMenu(this);
      case 'callouts-plan': return openCalloutPlanner(this);
      case 'callouts-browser': return openPresetBrowser(this, 'element');
      case 'toggle-theme': return toggleTheme();
      case 'text-edit': return textEditor(this);
      case 'speed-up': case 'speed-down': case 'speed-normal': return this.changeSpeed(name.slice(6));
      case 'speed-custom': return this.changeSpeed('custom');
      case 'detach-audio': return ops.detachAudio(this);
      case 'lock': return ops.toggleLock(this);
      case 'disable': {
        const list = this.selection.clips.map(id => this.doc.clips.find(c => c.id === id)).filter(Boolean);
        if (!list.length) { toast('Select a clip to disable or enable it (V).'); return; }
        const off = !list.every(c => c.disabled);
        this.commit(() => { for (const c of list) { if (off) c.disabled = true; else delete c.disabled; } });
        toast(off ? `${list.length > 1 ? `${list.length} clips` : 'Clip'} disabled: kept on the timeline, not seen or heard. V again to enable.` : 'Enabled.');
        return;
      }
      case 'group': return ops.group(this);
      case 'ungroup': return ops.ungroup(this);
      case 'trim-front': return ops.trimToPlayhead(this, 'start');
      case 'trim-end': return ops.trimToPlayhead(this, 'end');
      case 'mark-in': return ops.markIn(this);
      case 'mark-out': return ops.markOut(this);
      case 'clear-inout': return ops.clearInOut(this);
      case 'add-section': return ops.addSection(this);
      case 'keep-part': {
        const on = !this.timeline.marking;
        this.timeline.setMarking(on);
        if (on) hint('clips', 'Drag across the timeline over each part you want to keep. Grey parts are left out. Press ✚ CLIPS again (or Esc) when you’re done.', 7000);
        return;
      }
      case 'clear-sections': return ops.clearSections(this);
      case 'assemble-parts': return this.assemblePartsCmd();
      case 'nest': return this.nestCmd();
      case 'unnest': return this.unnestCmd();
      case 'flip': return this.flipCmd();
      case 'show-originals': { let ok = false; this.commit(d => { ok = showOriginals(d); }); toast(ok ? 'The original tracks are back; the parts’ tracks are hidden and muted (⌘Z to undo).' : 'Nothing to bring back.', 4000); return; }
      case 'copy-style': return ops.copyStyle(this);
      case 'writer': return openWriter(this);
      case 'stabilize': {
        const c = this._visualClip('choose Stabilize'); if (!c) return;
        const m = mediaById(this.doc, c.media);
        if (m?.kind !== 'video') { toast('Stabilize works on video clips.'); return; }
        this.revealSection('Stabilize');
        if (!c.stab) runStabilize(this, c, m);
        return;
      }
      case 'green-screen': return this.greenScreen();
      case 'remove-background': return this.removeBackground();
      case 'pip': return this.pictureInPicture();
      case 'dynamic-zoom': return this.dynamicZoom();
      case 'punch-zoom': return this.punchZoom();
      case 'callout-area': case 'callout-magnify': case 'callout-freehand': return this.calloutHere(name.slice(8));
      case 'dynamic-zoom-done': this.dzEdit = null; this.player.queueDraw(); this.overlay.update(); this.inspector.render(); return;
      case 'zoom-moves': return this.zoomMovesEdit();
      case 'zoom-moves-done': this.zmEdit = null; this.player.queueDraw(); this.overlay.update(); this.inspector.render(); return;
      case 'match-colour': return openMatchColour(this);
      case 'ghost': return openGhost(this);
      case 'music-fit': return openMusicFit(this);
      case 'colour-wheels': { const c = this._visualClip('choose Colour wheels'); if (!c) return; if (!(c.filters || []).some(f => f.type === 'grade')) this.commit(() => { c.filters ||= []; c.filters.push({ id: uid('f'), type: 'grade' }); }); this.revealSection('Filters'); return; }
      case 'copy-effects': return ops.copyEffects(this);
      case 'paste-effects': return ops.pasteEffects(this);
      case 'paste-style': return ops.pasteStyle(this, false);
      case 'paste-properties': return ops.pasteStyle(this, true);
      case 'save-frame': return ops.saveFrame(this);
      case 'delete-unused': return ops.deleteUnusedMedia(this);
      case 'global-library': return this.openGlobalLibrary();
      case 'close-gap': return ops.closeGapAt(this, false);
      case 'close-gap-all': return ops.closeGapAt(this, true);
      case 'close-all-gaps': return ops.closeAllGapsOn(this);
      case 'insert-gap': return ops.insertGap(this, 1);
      case 'delete-inout': return ops.deleteRange(this, 'inout');
      case 'delete-markers': return ops.deleteRange(this, 'markers');
      case 'delete-all-markers': return this.deleteMarkers('all');
      case 'clip-marker': return ops.addClipMarker(this);
      case 'rename-clip': return ops.renameClip(this);
      case 'toggle-smpte': this.setPref('smpte', !timeFormat.smpte); return;
      case 'track-small': case 'track-regular': case 'track-large': this.setPref('trackH', name.slice(6)); return;
      case 'nudge-left': case 'nudge-right': return this.nudge(name === 'nudge-left' ? -1 : 1, false);
      case 'split': {
        const ids = sel.length ? sel : null;
        let made = [];
        this.commit(d => { made = split(d, t, ids); });
        if (!made.length) toast('Put the playhead inside a clip to splice it.');
        else this.timeline.spliceMark?.(t);
        return;
      }
      case 'delete': case 'ripple-delete':
        if (name === 'delete' && this.timeline.deleteSelectedPoint?.()) return;
        if (this.selection.caption) {
          const id = this.selection.caption;
          this.commit(d => { d.captions = (d.captions || []).filter(c => c.id !== id); });
          this.selectCaption(null); return;
        }
        if (this.selection.action && sel.length === 1) {
          const c = doc.clips.find(x => x.id === sel[0]);
          this.commit(() => { c.actions = c.actions.filter(a => a.id !== this.selection.action); });
          this.selection.action = null; this.inspector.render(); return;
        }
        if (!sel.length) return;
        // (1.22) a versus ROUND splash deleted takes that round out (and its point off the energy bars); a ROUND WON
        // splash deleted leaves that round undecided. Read before they go.
        const vsGone = sel.map(id => doc.clips.find(x => x.id === id)).filter(c => c?.versus && c.element && (c.element.kind === 'vsRound' || c.element.round))
          .map(c => ({ tag: c.versus, kind: c.element.kind === 'vsRound' ? 'round' : 'won', i: Number((/Round (\d+)/.exec(c.name || '') || [])[1]) - 1 }));
        let res = null;
        this.commit(d => { res = remove(d, sel, name === 'ripple-delete' || !!pref('autoCloseGaps')); });
        if (vsGone.length) import('./versus.js').then(v => v.piecesDeleted(this, vsGone));
        this.select([], null);
        if (res?.kept) toast(`Left ${res.kept === 1 ? 'the gap' : `${res.kept} gaps`} open so picture and sound stay in sync: part of the same recording (its ${'mic or screen'}) still plays there. Select both and delete them together to close it.`, 7000);
        return;
      case 'close-gaps': {
        let r = { closed: 0 };
        const gaps = findGaps(doc).length;
        if (!gaps) { toast('No gaps: there’s no empty space in the edit.'); return; }
        this.commit(d => { r = closeGaps(d); });
        toast(r.closed ? `Closed ${r.closed} gap${r.closed === 1 ? '' : 's'}: ${r.seconds.toFixed(1)} s of empty space removed, every track kept in sync.${r.skipped ? ` ${r.skipped} left because a locked track has clips after ${r.skipped === 1 ? 'it' : 'them'}.` : ''}` : 'Those gaps are before clips on a locked track, so they were left (unlock the track to close them).', 5000);
        return;
      }
      case 'duplicate': {
        if (!sel.length) return;
        const ids = [], regroup = new Map(); // copies of a group are grouped together, apart from the originals
        this.commit(d => {
          for (const id of sel) {
            const c = d.clips.find(x => x.id === id);
            const copy = structuredClone(c); copy.id = uid('c');
            if (c.group) { if (!regroup.has(c.group)) regroup.set(c.group, uid('g')); copy.group = regroup.get(c.group); }
            copy.start = clipEnd(c);
            copy.track = freeTrack(d, copy.start, copy.duration, c.track);
            if (c.versus) { copy.track = c.track; copy.kept = true; } // (1.24) a versus piece's copy: yours, on its own track
            for (const a of copy.actions) a.id = uid('a');
            d.clips.push(copy); ids.push(copy.id);
          }
        });
        this.select(ids, null);
        return;
      }
      case 'find-claps': return openClapFinder(this);
      case 'takes': closeUms(); return openTakes(this);
      case 'ums': closeTakes(); return openUms(this);
      case 'move-section': {
        const rg = this.doc?.range;
        if (!rg || rg.in == null || rg.out == null || !(rg.out - rg.in > 0.05)) return toast('Set In and Out around the section first (I and O, or PARTS ▾), or put a 🏷 label over it and drag the label.', 6000);
        return this.timeline.moveSection(rg.in, rg.out);
      }
      case 'ums-clear': {
        const n = (this.doc?.ums || []).filter(u => u.kind !== 'find').length;
        if (!n) return;
        this.commit(d => { d.ums = (d.ums || []).filter(u => u.kind === 'find'); });
        this.fillerScope = null; this.deck?.scopeLabel?.('FILLERS', false);
        refreshUms(); this.deck?.fillers(0, true);
        return toast(`Cleared the list of ${n} filler${n === 1 ? '' : 's'} (nothing in the edit changed). ⌘Z brings the list back.`, 4500);
      }
      case 'repair': return openRepair(this);
      case 'spelling': return openSpelling(this);
      case 'resync': { // ⇆ sound back in sync with its picture (arg: clip ids, or every clip)
        let r = { moved: 0, blocked: 0 };
        this.commit(d => { r = resync(d, Array.isArray(arg) ? arg : null, isFree); });
        toast(r.moved ? `Put ${r.moved} clip${r.moved === 1 ? '' : 's'} back in sync with ${r.moved === 1 ? 'its picture' : 'their pictures'}.${r.blocked ? ` ${r.blocked} couldn’t move: another clip is in the way.` : ''} (⌘Z undoes it.)` : r.blocked ? 'Another clip is in the way: move it, then try again.' : 'Everything is in sync.', 5000);
        return;
      }
      case 'master': return openMaster(this);
      case 'autoedit-clip': if (sel.length) return openClipAutoEdit(this, sel[0]); toast('Select a clip first (or right-click it).'); return;
      case 'marker': this.commit(d => { d.markers.push({ id: uid('k'), t, label: `Chapter ${d.markers.length + 1}` }); d.markers.sort((a, b) => a.t - b.t); }); return;
      case 'insert-text': { const c = newTextClip(null, t, doc.name); const k = kitOf(doc); if (k) c.text = kitText(c.text, k); return this._insert(c); } // (1.23: in the project's style)
      case 'insert-callout': return this._insert(newCalloutClip(null, t));
      case 'insert-shape': return this._insert(newShapeClip(null, t));
      case 'markup': return this.markup.toggle();
      case 'insert-action': return this.insertAction();
      case 'snapback': return this.insertSnapback();
      case 'auto-zoom': return this.autoZoom();
      case 'timelapse': return this.timeLapse();
      default: return;
    }
  }

  // ---------------------------------------------------------------- preview zoom
  /** zoom: 'fit' or a size where 1 = 100% (one picture pixel per screen pixel). Keeps the point at `at` still. */
  setPreviewZoom(zoom, at) {
    const pl = this.player, stage = $('#stage');
    const before = pl.displayScale || 1;
    this.previewPan ||= { x: 0, y: 0 };
    if (zoom === 'fit') this.previewPan = { x: 0, y: 0 };
    this.previewZoom = zoom === 'fit' ? 'fit' : String(zoom);
    pl.resize();
    if (zoom !== 'fit' && at) {
      // the picture point under the pointer stays under the pointer
      const r = stage.getBoundingClientRect(), k = pl.displayScale / before;
      const px = at.clientX - (r.left + r.width / 2), py = at.clientY - (r.top + r.height / 2);
      this.previewPan.x = px - (px - this.previewPan.x) * k;
      this.previewPan.y = py - (py - this.previewPan.y) * k;
      pl.resize();
    }
    this._zoomLabel();
  }
  _zoomLabel() {
    const sel = $('#preview-zoom');
    if (this.previewZoom === 'fit') { sel.value = 'fit'; return; }
    const pct = Math.round(Number(this.previewZoom) * 100);
    let opt = sel.querySelector('option[data-custom]');
    const fixed = [...sel.options].find(o => !o.dataset.custom && o.value !== 'fit' && Math.round(Number(o.value) * 100) === pct);
    if (fixed) { opt?.remove(); sel.value = fixed.value; return; }
    if (!opt) { opt = el('option', { 'data-custom': '1' }); sel.append(opt); }
    opt.value = this.previewZoom; opt.textContent = pct + '%';
    sel.value = opt.value;
  }
  /** Mouse wheel or trackpad pinch over the preview zooms it around the pointer; sideways scroll,
   *  ⇧-wheel, middle-drag or dragging the empty stage pans when zoomed in; double-click the stage to fit. */
  _wirePreviewZoom() {
    const stage = $('#stage'), dpr = () => devicePixelRatio || 1;
    stage.addEventListener('wheel', e => {
      if (!this.doc) return;
      e.preventDefault();
      const pl = this.player, pan = this.previewPan ||= { x: 0, y: 0 };
      const zoomed = this.previewZoom !== 'fit' && pl.displayScale > pl.fitScale * 1.001;
      const sideways = Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.5;
      if (!e.ctrlKey && (sideways || e.shiftKey)) { // pan
        if (!zoomed) return;
        if (sideways) { pan.x -= e.deltaX; pan.y -= e.deltaY; } else pan.x -= e.deltaY; // ⇧-wheel pans sideways
        pl.resize(); return;
      }
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      const step = Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.0022)); // pinch reports small deltas
      const cur = pl.displayScale * dpr();               // current size, 1 = 100%
      const fit = pl.fitScale * dpr();
      let next = Math.max(fit * 0.25, Math.min(8, cur * step));
      if (Math.abs(next / fit - 1) < 0.04) { this.setPreviewZoom('fit'); return; } // snaps to Fit on the way through
      if (Math.abs(next - 1) < 0.03) next = 1;                                   // and to 100%
      this.setPreviewZoom(next, e);
    }, { passive: false });
    let drag = null;
    stage.addEventListener('pointerdown', e => {
      const onPicture = e.target === this.player.canvas || e.target.closest('#overlay .sel-box, #overlay .draw-pad');
      if (!(e.button === 1 || (e.button === 0 && !onPicture && (e.target === stage || e.target.id === 'overlay')))) return;
      if (this.previewZoom === 'fit' && e.button === 1) { // the hand at Fit: zoom in a step so there's somewhere to move to
        e.preventDefault(); this.setPreviewZoom(Math.min(8, this.player.displayScale * (devicePixelRatio || 1) * 1.5), e);
      } else if (this.previewZoom === 'fit') return;
      e.preventDefault();
      const pan = this.previewPan ||= { x: 0, y: 0 };
      drag = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y, id: e.pointerId };
      stage.setPointerCapture(e.pointerId); stage.classList.add('panning');
    });
    stage.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      this.previewPan.x = drag.px + e.clientX - drag.x; this.previewPan.y = drag.py + e.clientY - drag.y;
      this.player.resize();
    });
    const end = e => { if (drag && e.pointerId === drag.id) { drag = null; stage.classList.remove('panning'); } };
    stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
    stage.addEventListener('dblclick', e => { if (e.target === stage || e.target.id === 'overlay') this.setPreviewZoom('fit'); });
  }

  // ---------------------------------------------------------------- proxies
  proxyMenu(btn) {
    const p = proxyPrefs(), r = btn.getBoundingClientRect(), st = this.proxies.status();
    const set = next => {
      const before = proxyPrefs();
      setProxyPrefs(next);
      const after = proxyPrefs();
      if (after.size !== before.size) this.proxies.cancel();
      if (this.doc) { for (const m of this.doc.media) delete m.proxyFailed; for (const m of this.doc.media) this.player.reloadMedia(m.id); }
      if (after.mode === 'off') this.proxies.cancel(); else this.proxies.kick();
      this._proxyLabel(this.proxies.status());
    };
    const tick = on => (on ? '✓ ' : '\u2003 ');
    popMenu(r.left, r.bottom + 4, [
      [tick(p.mode === 'auto') + 'Automatic: 4K, HEVC and ProRes', () => set({ mode: 'auto' })],
      [tick(p.mode === 'always') + 'Every video', () => set({ mode: 'always' })],
      [tick(p.mode === 'off') + 'Off: play the originals', () => set({ mode: 'off' })],
      null,
      [tick(p.size === 'auto') + 'Size: choose automatically', () => set({ size: 'auto' })],
      [tick(p.size === 'half') + 'Half size', () => set({ size: 'half' })],
      [tick(p.size === 'quarter') + 'Quarter size (slower Macs)', () => set({ size: 'quarter' })],
      null,
      st.busy ? ['Stop making proxies', () => this.proxies.cancel()] : ['Make proxies now', this.doc && p.mode !== 'off' ? () => { this.proxies.kick(true); if (!this.proxies.status().busy) toast('Every video here already has its proxy (or doesn’t need one).'); } : null],
      ['Media & cache settings…', () => this.cmd('settings-storage')],
      null,
      ['🩹 Picture black or frozen? Make a clean preview copy of this video', this.doc ? () => cleanCopy(this, videoToFix(this)) : null],
      ['Export and thumbnails always use the originals', null],
    ]);
  }
  _proxyLabel(st) {
    const b = $('#btn-proxy');
    if (!b) return;
    const mode = proxyPrefs().mode;
    // the PROXY switch on the transport, under the preview
    const chip = $('#t-proxy');
    if (chip) {
      chip.classList.toggle('lit', mode !== 'off'); chip.classList.toggle('working', st.busy);
      chip.querySelector('.kn').textContent = st.busy ? `PROXY ${Math.round(st.progress * 100)}%` : mode === 'off' ? 'PROXY OFF' : mode === 'always' ? 'PROXY ALL' : 'PROXY';
      chip.title = (st.busy ? `Making a preview copy of “${st.name}”. ` : '') + 'Proxies: the preview plays smaller copies of big videos so it stays smooth (export uses the originals). Click for settings, and the fix for a picture that shows black.';
    }
    b.classList.toggle('lit', mode !== 'off');
    b.classList.toggle('working', st.busy);
    b.querySelector('span').textContent = st.busy ? `PROXY ${Math.min(st.total, st.done + 1)}/${st.total} ${Math.round(st.progress * 100)}%` : mode === 'off' ? 'PROXY OFF' : mode === 'always' ? 'PROXY ALL' : 'PROXY AUTO';
    b.title = st.busy ? `Making an editing proxy of “${st.name}” in the background. You can keep working.` : 'Proxy editing: the preview plays smaller copies of big videos so it stays smooth. Export always uses the full-quality originals.';
  }

  /** View preferences kept per Mac (SMPTE timecode, track height). */
  setPref(k, v) {
    try { localStorage.setItem('reel.' + k, JSON.stringify(v)); } catch { /* fine */ }
    this.applyPrefs();
    if (this.doc) this.renderAll();
  }
  applyPrefs() {
    applyMode();
    let p = {};
    try { p = { smpte: JSON.parse(localStorage.getItem('reel.smpte') || 'false'), trackH: JSON.parse(localStorage.getItem('reel.trackH') || '"regular"') }; } catch { /* defaults */ }
    timeFormat.smpte = !!p.smpte;
    timeFormat.fps = this.doc?.canvas.fps || 30;
    // a height set with ↕ TRACKS (any size) wins over the Settings choice (Compact / Regular / Tall)
    let px = null; try { px = JSON.parse(localStorage.getItem('reel.trackPx') || 'null'); } catch { /* none */ }
    const h = Number.isFinite(px) ? px : (({ small: 44, regular: 58, large: 84 })[p.trackH] || 58);
    if (this.timeline) this.timeline.applyTrackHeight(h, false); else document.documentElement.style.setProperty('--track-h', h + 'px');
  }

  /** Moves the selected clips by one frame (or one second with ⇧), all together, if there's room. */
  nudge(dir, big) {
    const doc = this.doc, ids = this.selection.clips;
    if (!ids.length) return;
    const step = big ? 1 : 1 / (doc.canvas.fps || 30);
    const clips = doc.clips.filter(c => ids.includes(c.id) && !c.locked);
    if (!clips.length) return;
    const d = Math.max(dir * step, -Math.min(...clips.map(c => c.start)));
    if (Math.abs(d) < 1e-9) return;
    if (!clips.every(c => isFree(doc, c.track, c.start + d, c.duration, ids))) { toast('Something is in the way.'); return; }
    this.commit(() => { for (const c of clips) c.start += d; });
  }

  _insert(c) {
    this.commit(doc => {
      // overlays go on the top track (adding one above if it's busy)
      c.track = isFree(doc, doc.tracks[0].id, c.start, c.duration) ? doc.tracks[0].id : addTrack(doc, 0).id;
      doc.clips.push(c);
    });
    this.select([c.id], null);
  }

  insertAction() {
    const t = this.player.time;
    let c = this.selection.clips.length === 1 ? this.doc.clips.find(x => x.id === this.selection.clips[0]) : null;
    if (!c || t < c.start || t >= clipEnd(c)) {
      // the top visible clip under the playhead
      c = this.doc.tracks.map(tr => this.doc.clips.find(x => x.track === tr.id && t >= x.start && t < clipEnd(x) && x.type !== 'callout')).find(Boolean);
    }
    if (!c) { toast('Put the playhead over a clip first.'); return; }
    const local = t - c.start;
    const id = uid('a');
    this.commit(() => {
      const now = propsAt({ ...c, transIn: null, transOut: null }, local);
      const props = {};
      for (const k of ['x', 'y', 'scale']) props[k] = now[k];
      // a first action on a full-frame clip zooms in a little so the change is visible
      if (!(c.actions || []).length && Math.abs(now.scale - 1) < 0.01) props.scale = 1.5;
      c.actions.push({ id, t: Math.max(0, Math.min(local, c.duration - 0.2)), dur: Math.min(1, Math.max(0.1, c.duration - local)), ease: 'ease', props });
    });
    this.select([c.id], id);
    this.seek(c.start + local + 1);
    toast('Action added. Drag or resize the clip in the preview to set where it moves.');
  }

  /** Snapback: an action at the playhead that returns to how things were before the previous action. */
  insertSnapback() {
    const t = this.player.time;
    const c = this.selection.clips.length === 1 ? this.doc.clips.find(x => x.id === this.selection.clips[0]) : null;
    if (!c || t < c.start || t >= clipEnd(c)) { toast('Select a clip and put the playhead inside it.'); return; }
    const local = t - c.start;
    const prior = [...(c.actions || [])].sort((a, b) => b.t - a.t).find(a => a.t + a.dur <= local + 1e-3);
    if (!prior) { toast('A snapback needs an earlier action on this clip to return from.'); return; }
    const before = propsAt({ ...c, actions: c.actions.filter(a => a.t < prior.t), transIn: null, transOut: null }, prior.t);
    const props = {};
    for (const k of Object.keys(prior.props || {})) if (k in before) props[k] = Array.isArray(before[k]) ? [...before[k]] : before[k];
    const id = uid('a');
    this.commit(() => { c.actions.push({ id, t: Math.min(local, c.duration - 0.1), dur: Math.min(prior.dur || 0.6, Math.max(0.1, c.duration - local)), ease: prior.ease || 'ease', props, snapback: true }); });
    this.select([c.id], id);
    toast('Snapback added: it returns to how the clip looked before the last action.');
  }

  /** SELECT's hold menu: the Select tool, select all, or all clips of one kind, then move them together. */
  /** Hold SELECT: pick the select tool. → one item at a time, or ⇉ everything to the right on every track. */
  selectToolPop(btn) {
    document.querySelector('.seltool-pop')?.remove();
    const pick = (tool, icon, name, hint) => {
      const k = el('button', { type: 'button', class: 'seltool' + (this.timeline.tool === tool ? ' on' : ''), title: hint },
        el('span', { class: 'seltool-icon', text: icon }), el('b', { text: name }), el('small', { text: hint }));
      k.addEventListener('click', () => {
        this.timeline.setTool(tool); pop.remove();
        if (tool === 'forward') toast('Select forward: click on the timeline and everything to the right is selected, on every track (video, audio, text). Drag to move it all. Press A for the normal select tool.', 6000);
      });
      return k;
    };
    const pop = el('div', { class: 'seltool-pop' },
      pick('select', '→', 'SELECT', 'One item at a time (⌘-click adds more)'),
      pick('forward', '⇉', 'SELECT FORWARD', 'Everything to the right of where you click, on every track'),
      el('button', { type: 'button', class: 'seltool-more', text: 'MORE SELECTIONS ▸', title: 'Select all, all video, all audio, everything on one track…', onclick: () => { pop.remove(); this.selectMenu(btn); } }));
    document.body.append(pop);
    const r = btn.getBoundingClientRect(), pr = pop.getBoundingClientRect();
    pop.style.left = Math.max(8, Math.min(innerWidth - pr.width - 8, r.left)) + 'px';
    pop.style.top = (r.bottom + 6 + pr.height < innerHeight ? r.bottom + 6 : r.top - pr.height - 6) + 'px';
    const away = e => { if (!pop.contains(e.target) && e.target !== btn) { pop.remove(); document.removeEventListener('pointerdown', away, true); } };
    setTimeout(() => document.addEventListener('pointerdown', away, true), 0);
  }
  selectMenu(btn) {
    const doc = this.doc;
    if (!doc) return;
    const kind = c => {
      if (c.type !== 'media') return { text: 'text', callout: 'graphic', shape: 'graphic', draw: 'graphic' }[c.type] || 'other';
      const k = mediaById(doc, c.media)?.kind;
      return c.audioOnly || k === 'audio' ? 'audio' : k === 'image' ? 'image' : 'video';
    };
    const t = this.player.time;
    const pick = (label, test) => {
      const ids = doc.clips.filter(test).map(c => c.id);
      return [`${label}  (${ids.length})`, ids.length ? () => {
        this.select(ids, null);
        toast(`${ids.length} clip${ids.length === 1 ? '' : 's'} selected. Drag any one of them, or ⌥← ⌥→, to move them all together. ⌘-click to add or drop one.`, 4500);
      } : null];
    };
    const selTrack = doc.clips.find(c => c.id === this.selection.clips[0])?.track;
    const trName = selTrack && doc.tracks.find(x => x.id === selTrack)?.name;
    const r = btn.getBoundingClientRect();
    popMenu(r.left, r.top - 4, [
      ['▲ Select tool: click clips one at a time (⌘-click adds)', () => { this.timeline.setTool('select'); }, 'A'],
      null,
      pick('Select all', () => true),
      pick('All video', c => kind(c) === 'video'),
      pick('All audio', c => kind(c) === 'audio'),
      pick('All text and titles', c => kind(c) === 'text'),
      pick('All pictures', c => kind(c) === 'image'),
      pick('All callouts, arrows and drawings', c => kind(c) === 'graphic'),
      null,
      selTrack ? pick(`Everything on ${trName || 'this track'}`, c => c.track === selTrack) : ['Everything on a track (select a clip on it first)', null],
      pick('Everything from the playhead on', c => c.start >= t - 1e-6),
      pick('Everything before the playhead', c => c.start + c.duration <= t + 1e-6),
      null,
      ['Select none', this.selection.clips.length ? () => this.select([], null) : null, 'Esc'],
    ]);
    const menu = document.querySelector('.pop-menu');
    if (menu) { const mr = menu.getBoundingClientRect(); menu.style.top = Math.max(8, r.top - mr.height - 6) + 'px'; } // open upward, above the tool strip
  }

  /** Smart Zoom: zoom/pan actions for any video, from its motion and cuts (or a Reel recording's pointer). */
  async autoZoom() {
    const doc = this.doc;
    if (!doc) return;
    const isVid = c => c.type === 'media' && !c.audioOnly && ['video', 'image'].includes(mediaById(doc, c.media)?.kind);
    const sel = doc.clips.filter(c => this.selection.clips.includes(c.id) && isVid(c));
    const all = doc.clips.filter(isVid);
    if (!all.length) { toast('Add a video to the timeline first, then Smart Zoom it.'); return; }
    const prefs = smartZoomPrefs();
    const hasPointer = (sel.length ? sel : all).some(c => mediaById(doc, c.media)?.cursor);
    let style = prefs.style, strength = prefs.strength, usePointer = prefs.usePointer !== false;
    const styleRows = el('div', { class: 'sz-styles' }, ...Object.entries(ZOOM_STYLES).map(([k, st]) => {
      const b = el('button', { class: 'starter' + (k === style ? ' lit' : ''), type: 'button' }, el('b', { text: st.label }), el('small', { text: st.hint }));
      b.addEventListener('click', () => { style = k; for (const x of styleRows.children) x.classList.toggle('lit', x === b); });
      return b;
    }));
    const amt = el('input', { type: 'range', min: 0.4, max: 1.6, step: 0.05, value: strength });
    const amtOut = el('span', { class: 'engr small', text: Math.round(strength * 100) + '%' });
    const INTENSITY = [['Subtle', 0.55, 'Gentle push-ins, barely noticed'], ['Medium', 1, 'Clear zooms on the action'], ['Heavy', 1.5, 'Big, punchy zooms']];
    const intens = el('div', { class: 'seg sz-int' }, ...INTENSITY.map(([t, v, h]) => el('button', { type: 'button', text: t, title: h, onclick: () => { strength = v; amt.value = v; amtOut.textContent = Math.round(v * 100) + '%'; lightInt(); } })));
    const lightInt = () => { for (const [i, b] of [...intens.children].entries()) b.classList.toggle('on', Math.abs(INTENSITY[i][1] - strength) < 0.08); };
    amt.addEventListener('input', () => { strength = Number(amt.value); amtOut.textContent = Math.round(strength * 100) + '%'; lightInt(); });
    lightInt();
    const scope = el('select', {}, el('option', { value: 'sel', text: `The selected clip${sel.length === 1 ? '' : 's'} (${sel.length})`, disabled: !sel.length }), el('option', { value: 'all', text: `Every video clip (${all.length})` }));
    scope.value = sel.length ? 'sel' : 'all';
    const ptr = el('input', { type: 'checkbox', checked: usePointer });
    ptr.addEventListener('change', () => { usePointer = ptr.checked; });
    const onDrop = el('input', { type: 'checkbox', checked: prefs.onDrop });
    const packSel = el('select', { title: 'Transitions at every cut it finds (shot changes inside clips, and where clips meet)' }, el('option', { value: '', text: 'None' }), ...Object.entries(PACKS).map(([k, p]) => el('option', { value: k, text: `${p.name} — ${p.hint}`, selected: prefs.pack === k })));
    const sfxCb = el('input', { type: 'checkbox', checked: prefs.packSounds !== false });
    const body = el('div', { class: 'newdoc' },
      el('p', { class: 'note', text: 'Reel watches the picture, finds where things move, where the shots cut and where the detail is, and adds zoom and pan actions. Each one shows on the clip and can be moved, changed or deleted. Existing zoom/pan actions on these clips are replaced.' }),
      el('div', { class: 'engr', text: 'Style' }), styleRows,
      el('div', { class: 'row' }, el('label', { text: 'Intensity' }), intens),
      el('div', { class: 'row' }, el('label', { text: 'Fine tune' }), amt, amtOut),
      el('div', { class: 'row' }, el('label', { text: 'Apply to' }), scope),
      el('label', { class: 'row' }, ptr, el('span', { text: hasPointer ? 'Follow the pointer (recorded with Reel, or found before)' : 'Follow the pointer: Reel finds the Mac’s pointer in the picture (it plays each video through once, quickly)' })),
      el('label', { class: 'row' }, onDrop, el('span', { text: 'Do this by itself for every video I drop on the timeline' })),
      el('div', { class: 'engr', text: 'Transitions' }),
      el('div', { class: 'row' }, el('label', { text: 'At the cuts it finds' }), packSel),
      el('label', { class: 'row' }, sfxCb, el('span', { text: 'With matching sound effects (whooshes, hits…)' })));
    modal('Smart Zoom', body, [
      { label: 'Cancel', onClick: c => c() },
      { label: 'Zoom it', cls: 'hw amber', onClick: c => {
        c();
        setSmartZoomPrefs({ style, strength, usePointer, onDrop: onDrop.checked, pack: packSel.value, packSounds: sfxCb.checked });
        this.smartZoom((scope.value === 'sel' ? sel : all).map(x => x.id), { style, strength, usePointer, pack: packSel.value, packSounds: sfxCb.checked });
      } },
    ]);
  }

  /**
   * Time-lapse: pick a preset (YouTube 60 s, Shorts 30 s, speed art, skip the waiting, a length), and the
   * selected video is sped up to it, faster where little happens and slower on the action, with eased changes
   * of speed; Smart Zoom can run on the result too.
   */
  async timeLapse() {
    const doc = this.doc;
    if (!doc) return;
    const isVid = c => c.type === 'media' && !c.audioOnly && mediaById(doc, c.media)?.kind === 'video';
    const clips = doc.clips.filter(c => this.selection.clips.includes(c.id) && isVid(c)).sort((a, b) => b.start - a.start);
    if (!clips.length) { toast('Select the video clip to time-lapse first.'); return; }
    let prefs = {}; try { prefs = JSON.parse(localStorage.getItem('reel.timelapse') || '{}'); } catch { /* defaults */ }
    let preset = LAPSE_PRESETS.find(p => p.id === prefs.preset) || LAPSE_PRESETS[0];
    const srcTotal = clips.reduce((m, c) => m + c.duration * (c.speed || 1), 0);
    const lenIn = el('input', { type: 'text', value: prefs.length || '1:00', style: { width: '80px' }, title: 'Seconds, or minutes:seconds' });
    const lenRow = el('div', { class: 'row' }, el('label', { text: 'Length' }), lenIn, el('span', { class: 'note', text: `(the clip${clips.length > 1 ? 's' : ''} now: ${fmtTime(clips.reduce((m, c) => m + c.duration, 0))})` }));
    const cards = el('div', { class: 'sz-styles' }, ...LAPSE_PRESETS.map(p => {
      const b = el('button', { class: 'starter' + (p === preset ? ' lit' : ''), type: 'button' }, el('b', { text: p.label }), el('small', { text: p.hint }));
      b.addEventListener('click', () => { preset = p; for (const x of cards.children) x.classList.toggle('lit', x === b); lenRow.style.display = p.ask ? '' : 'none'; sound.value = p.sound; });
      return b;
    }));
    lenRow.style.display = preset.ask ? '' : 'none';
    const sound = el('select', {}, el('option', { value: 'mute', text: 'Mute it (add music instead)' }), el('option', { value: 'keep', text: 'Keep it, at the same pitch' }));
    sound.value = prefs.sound || preset.sound;
    const zoom = el('input', { type: 'checkbox', checked: prefs.zoom !== false });
    const tPack = el('select', { title: 'Transitions where the time-lapse jumps between scenes' }, el('option', { value: '', text: 'No transitions' }), ...Object.entries(PACKS).map(([k, p]) => el('option', { value: k, text: `${p.name} transitions`, selected: prefs.pack === k })));
    const zInt = el('select', { title: 'How strong the zooms are' }, ...[[0.55, 'Subtle'], [1, 'Medium'], [1.5, 'Heavy']].map(([v, t]) => el('option', { value: v, text: t, selected: Number(prefs.zoomStrength || 1) === v })));
    const body = el('div', { class: 'newdoc' },
      el('p', { class: 'note', text: `Reel watches the video${clips.some(c => mediaById(doc, c.media)?.cursor) ? ' (and your clicks and typing)' : ''}, then speeds through the quiet stretches and keeps the action watchable, easing between speeds. The clip becomes a row of pieces at different speeds; ⌘Z undoes it all.` }),
      el('div', { class: 'engr', text: 'Preset' }), cards, lenRow,
      el('div', { class: 'row' }, el('label', { text: 'Sound' }), sound),
      el('label', { class: 'row' }, zoom, el('span', { text: 'Smart Zoom it too (zooms in on the action)' }), zInt),
      el('div', { class: 'row' }, el('label', { text: 'Transitions' }), tPack));
    modal('Time-lapse', body, [
      { label: 'Cancel', onClick: c => c() },
      { label: 'Make time-lapse', cls: 'hw amber', onClick: c => {
        const parts = String(lenIn.value).trim().split(':').map(Number);
        const length = parts.length === 2 ? parts[0] * 60 + parts[1] : parts[0];
        if (preset.ask && !(length > 0.5)) { toast('Type a length, like 45 or 1:30.'); return; }
        c();
        try { localStorage.setItem('reel.timelapse', JSON.stringify({ preset: preset.id, length: lenIn.value, sound: sound.value, zoom: zoom.checked, zoomStrength: Number(zInt.value), pack: tPack.value })); } catch { /* fine */ }
        this._runTimeLapse(clips, preset, preset.ask ? length : null, sound.value, zoom.checked ? Number(zInt.value) : 0, srcTotal, tPack.value);
      } },
    ]);
  }
  async _runTimeLapse(clips, preset, length, sound, zoom, srcTotal, pack = '') {
    const token = this.token, ctl = new AbortController();
    const bar = el('div', { class: 'progress' }, el('i')), what = el('p', { class: 'note', text: 'Watching the video…' });
    const dlg = modal('Time-lapse', el('div', {}, what, bar), [{ label: 'Stop', onClick: c => c() }], { onClose: () => ctl.abort() });
    const made = [];
    try {
      for (const [k, c0] of clips.entries()) {
        const c = this.doc.clips.find(x => x.id === c0.id), m = c && mediaById(this.doc, c.media);
        if (!m) continue;
        what.textContent = `Watching “${c.name || m.name}”${clips.length > 1 ? ` (${k + 1} of ${clips.length})` : ''}…`;
        const res = await zoomAnalyse(this, c, m, { signal: ctl.signal, onProgress: v => { bar.firstChild.style.width = Math.round(((k + v) / clips.length) * 100) + '%'; } });
        if (this.token !== token) return;
        const cursor = m.cursor ? await api.readJson(token, m.cursor).catch(() => null) : null;
        const srcLen = c.duration * (c.speed || 1);
        // the target shared out by each clip's share of the source
        const target = length ? length * (srcLen / srcTotal) : preset.target ? preset.target * (srcLen / srcTotal) : null;
        const segs = lapsePlan(activityOf(res.samples, c.speed || 1, cursor, m.cursorOffset || 0, c.in || 0), srcLen,
          { mode: preset.mode, target, factor: preset.factor, maxSpeed: preset.mode === 'skip' ? 8 : 64 });
        let r = null;
        this.commit(doc => { r = lapseApply(doc, doc.clips.find(x => x.id === c.id), segs, { sound }); });
        made.push(...r.pieces.filter(id => this.doc.clips.find(x => x.id === id && !x.audioOnly && mediaById(this.doc, x.media)?.kind === 'video')));
        what.textContent = `${fmtTime(r.before)} → ${fmtTime(r.after)} in ${r.pieces.length} pieces.`;
      }
    } catch (e) { if (!ctl.signal.aborted) toast(e.message, 5000); return; } finally { dlg.close(); }
    toast(`Time-lapse done${made.length ? `: ${made.length} pieces` : ''}. ⌘Z undoes it.`, 4000);
    if (zoom && made.length) this.smartZoom(made, { style: 'follow', strength: zoom === true ? 1 : zoom, usePointer: true, pack, packFilter: speedJump });
    else if (pack && made.length) { const n = await autoTransitions(this, pack, { clipIds: made, shots: null, filter: speedJump }); if (n) toast(`${PACKS[pack].name} transitions on ${n} cuts.`); }
  }

  /** Smart Zoom on drop, when switched on in the Smart Zoom window. */
  _autoZoomDropped(ids) {
    const p = smartZoomPrefs();
    if (!p.onDrop || !ids.length) return;
    setTimeout(() => this.smartZoom(ids, { style: p.style, strength: p.strength, usePointer: true, quiet: true }), 400);
  }

  /**
   * Make Vertical: a wide edit re-framed for 9:16 (or 4:5, 1:1). Full-frame pictures fill the new frame and
   * follow the action (the recorded pointer, otherwise where things move), or sit over a blurred copy of
   * themselves; titles shrink with the frame. One undo step.
   */
  makeVertical() {
    const doc = this.doc; if (!doc) return;
    const W0 = doc.canvas.width, H0 = doc.canvas.height;
    let fmt = H0 > W0 ? 'portrait' : 'vertical', mode = 'follow';
    // a picture of the result: the current frame, reframed the way each choice would do it
    const frame = this.player.canvas;
    const shot = document.createElement('canvas'); shot.width = 480; shot.height = Math.round(480 * H0 / W0);
    try { shot.getContext('2d').drawImage(frame, 0, 0, shot.width, shot.height); } catch { /* blank */ }
    const PH = 200;
    const draw = (cv, f, how) => {
      const w = Math.round(PH * f.w / f.h); cv.width = w * 2; cv.height = PH * 2; cv.style.width = w + 'px'; cv.style.height = PH + 'px';
      const g = cv.getContext('2d'), CW = cv.width, CH = cv.height, sw = shot.width, sh = shot.height;
      g.fillStyle = '#000'; g.fillRect(0, 0, CW, CH);
      const cover = Math.max(CW / sw, CH / sh), fit = Math.min(CW / sw, CH / sh);
      if (how === 'blur' || how === 'zoom' || how === 'bars') {
        if (how !== 'bars') {
          g.filter = how === 'blur' ? 'blur(10px) brightness(0.7)' : 'brightness(0.9)';
          g.drawImage(shot, (CW - sw * cover) / 2, (CH - sh * cover) / 2, sw * cover, sh * cover); g.filter = 'none';
        }
        g.drawImage(shot, (CW - sw * fit) / 2, (CH - sh * fit) / 2, sw * fit, sh * fit);
        if (how === 'zoom') { g.fillStyle = 'rgba(255,255,255,0.85)'; const y0 = (CH - sh * fit) / 2; g.fillRect(0, y0 - 2, CW, 2); g.fillRect(0, y0 + sh * fit, CW, 2); }
      } else {
        // follow: the window slides toward the action (shown a little off-centre with arrows)
        const off = how === 'follow' ? (sw * cover - CW) * 0.18 : 0;
        g.drawImage(shot, (CW - sw * cover) / 2 - off, (CH - sh * cover) / 2, sw * cover, sh * cover);
        if (how === 'follow') {
          g.fillStyle = 'rgba(255,190,70,0.95)'; g.font = `bold ${Math.round(CW * 0.16)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText('◀ ▶', CW / 2, CH - CW * 0.16);
        }
      }
      g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, CW - 3, CH - 3);
    };
    // the source frame with the part that stays outlined
    const src = document.createElement('canvas');
    const drawSrc = () => {
      const f = VFORMATS[fmt], h = 120, w = Math.round(h * W0 / H0);
      src.width = w * 2; src.height = h * 2; src.style.width = w + 'px'; src.style.height = h + 'px';
      const g = src.getContext('2d'); g.drawImage(shot, 0, 0, src.width, src.height);
      if (mode === 'blur' || mode === 'zoom' || mode === 'bars') return;
      const cw = Math.min(src.width, src.height * f.w / f.h), off = mode === 'follow' ? (src.width - cw) * 0.32 : 0, x = (src.width - cw) / 2 - off;
      g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(0, 0, x, src.height); g.fillRect(x + cw, 0, src.width - x - cw, src.height);
      g.strokeStyle = '#ffb02a'; g.lineWidth = 4; g.strokeRect(x + 2, 2, cw - 4, src.height - 4);
    };
    const big = document.createElement('canvas');
    const summary = el('p', { class: 'vt-summary' });
    const HOW = {
      follow: ['Follow the action', 'The frame fills the phone screen and slides to keep the pointer or whatever is moving in view, like a camera operator. Reel watches each video first (a few seconds per minute).'],
      center: ['Centre crop', 'The frame fills the phone screen and always shows the middle of the picture. Quick; good when the action is centred.'],
      blur: ['Whole picture on a blurred copy', 'Nothing is cut off: the full picture sits in the middle, over a blurred, darkened copy that fills the rest of the screen.'],
      zoom: ['Whole picture on a zoomed copy', 'Nothing is cut off: the full picture sits in the middle, and a zoomed-in copy of it fills the top and bottom, so the picture seems to carry on.'],
      bars: ['Whole picture, black bars', 'Nothing is cut off: the full picture in the middle, with black above and below.'],
    };
    const update = () => {
      draw(big, VFORMATS[fmt], mode); drawSrc();
      const f = VFORMATS[fmt];
      summary.textContent = `Your ${W0} × ${H0} edit becomes ${f.w} × ${f.h} (${f.label.split(' — ')[0]}). ${HOW[mode][1]} Titles and picture-in-picture keep their places. ⌘Z undoes it all.`;
      for (const b of cards.children) b.classList.toggle('lit', b.dataset.k === fmt);
      for (const b of modes.children) b.classList.toggle('lit', b.dataset.k === mode);
    };
    const cards = el('div', { class: 'vt-choices' }), modes = el('div', { class: 'vt-choices' });
    for (const [k, f] of Object.entries(VFORMATS)) {
      const [ratio, use] = f.label.split(' — ');
      const shape = el('i', { class: 'vt-shape', style: { width: Math.round(30 * f.w / f.h) + 'px', height: '30px' } });
      const b = el('button', { class: 'vt-card', type: 'button', 'data-k': k }, shape, el('span', {}, el('b', { text: ratio }), el('small', { text: use || `${f.w} × ${f.h}` })));
      b.addEventListener('click', () => { fmt = k; update(); });
      cards.append(b);
    }
    for (const [k, [t]] of Object.entries(HOW)) {
      const b = el('button', { class: 'vt-card', type: 'button', 'data-k': k }, el('span', {}, el('b', { text: t })));
      b.addEventListener('click', () => { mode = k; update(); });
      modes.append(b);
    }
    const body = el('div', { class: 'vt' },
      el('div', { class: 'vt-left' },
        el('div', { class: 'engr', text: '1 · Shape' }), cards,
        el('div', { class: 'engr', text: '2 · How the picture fits' }), modes,
        summary),
      el('div', { class: 'vt-right' },
        el('div', { class: 'engr', text: 'Now' }), src,
        el('div', { class: 'engr', text: 'After' }), el('div', { class: 'vt-phone' }, big)));
    update();
    modal('Make Vertical', body,
      [{ label: 'Cancel', onClick: c => c() }, { label: 'Make it vertical', cls: 'hw amber', onClick: c => { c(); this._reframe(VFORMATS[fmt], mode); } }]);
  }
  /**
   * Where the action is in each clip a reframe moves (Make Vertical's "follow"): the pointer from its recording, else
   * what moves in the picture. range: { in, out } to watch only the clips there (the part being exported); the rest
   * are reframed on their middle. Returns { clips, watched, plans: Map(clip id → focus) }; throws when stopped.
   */
  async reframeFocus(doc, { range = null, signal = null, onStatus = null, onProgress = null } = {}) {
    const token = this.token;
    const clips = doc.clips.filter(c => reframeable(doc, c));
    const plans = new Map();
    const R = range && range.out > range.in ? range : null;
    const watch = R ? clips.filter(c => c.start < R.out && c.start + c.duration > R.in) : clips;
    for (const [k, c] of watch.entries()) {
      if (signal?.aborted) throw new Error('Cancelled');
      const m = mediaById(doc, c.media);
      onStatus?.(`Watching “${c.name || m.name}” (${k + 1} of ${watch.length}${R ? ', between In and Out' : ''})…`);
      let focus = [];
      if (m.cursor) {
        const data = await api.readJson(token, m.cursor).catch(() => null);
        for (let t = 0; t <= c.duration; t += 0.2) { const p = data && cursorAt(data, m.cursorOffset || 0, (c.in || 0) + t * (c.speed || 1), 0.3, m.cursorWin); if (p && p.x >= -0.02 && p.x <= 1.02 && p.y >= -0.02 && p.y <= 1.02) focus.push({ t, x: p.x, y: p.y, w: p.click != null ? 3 : 1 }); }
      }
      if (!focus.length && m.kind === 'video' && api.facesFind) {
        // (1.20) a camera shot: follow whoever is speaking (faces and mouths, on this Mac), shot by shot
        try {
          const from = c.in || 0, sp = c.speed || 1, to = from + c.duration * sp;
          const off = api.onFacesProgress?.(v => onProgress?.((k + v) / watch.length));
          let raw;
          try { raw = await api.facesFind(token, m.file, from, to); } finally { off?.(); }
          if (signal?.aborted) throw new Error('Cancelled');
          // the file's seconds → the clip's
          const sm = (raw || []).map(x => ({ ...x, t: (x.t - from) / sp })).filter(x => x.t >= -0.01 && x.t <= c.duration + 0.01);
          const sf = speakerFocus(sm);
          // faces in most of it: framed on them (otherwise on what moves, below)
          if (sf.faces >= Math.max(3, sf.samples * 0.4)) { focus = sf.focus; plans.set(c.id + ':cuts', sf.cuts); }
          else if (sf.cuts.length) plans.set(c.id + ':cuts', sf.cuts);
        } catch (e) { if (e.message === 'Cancelled') throw e; /* the helper isn't there: follow movement instead */ }
      }
      if (!focus.length && m.kind === 'video') {
        // a time limit (as Auto Edit has): a clip that won't play smoothly stops there and is framed from what was
        // seen, so one stubborn recording can't hold up the rest
        const res = await zoomAnalyse(this, c, m, { budget: Math.max(25, c.duration * 0.4), signal, onProgress: v => onProgress?.((k + v) / watch.length) });
        focus = res.samples.map(s => s.motion > 0.01 ? { t: s.t, x: s.cx, y: s.cy, w: 0.3 + s.motion * 4 } : { t: s.t, x: s.detail?.x ?? 0.5, y: s.detail?.y ?? 0.5, w: 0.15 });
      }
      if (this.token !== token) throw new Error('Cancelled');
      plans.set(c.id, focus);
      onProgress?.((k + 1) / watch.length);
    }
    return { clips, watched: watch.length, plans };
  }

  async _reframe(F, mode) {
    const doc = this.doc, token = this.token;
    // In and Out set: only the clips in that part are watched (the part being exported)
    const R = doc.range && doc.range.out > doc.range.in ? doc.range : null;
    let clips = doc.clips.filter(c => reframeable(doc, c)), plans = new Map(), watched = clips.length;
    if (mode === 'follow' && clips.length) {
      const ctl = new AbortController(), bar = el('div', { class: 'progress' }, el('i')), what = el('p', { class: 'note', text: 'Finding the action…' });
      const dlg = modal('Make Vertical', el('div', {}, what, bar), [{ label: 'Stop', onClick: x => x() }], { onClose: () => ctl.abort() });
      try {
        ({ clips, plans, watched } = await this.reframeFocus(doc, { range: R, signal: ctl.signal, onStatus: t => { what.textContent = t; }, onProgress: v => { bar.firstChild.style.width = Math.round(v * 100) + '%'; } }));
      } catch (e) { if (!ctl.signal.aborted && this.token === token && e.message !== 'Cancelled') toast(e.message, 5000); return; } finally { dlg.close(); }
    }
    this.commit(d => { reframeDoc(d, F, mode, clips.map(c => c.id), plans); });
    this.renderAll?.(); this.player.resize();
    toast(`Now ${F.w} × ${F.h}. ${clips.length} clip${clips.length === 1 ? '' : 's'} reframed${mode === 'follow' ? (R && watched < clips.length ? `, the ${watched} between In and Out to follow the action` : ' to follow the action') : ''}. ⌘Z undoes it.`, 6000);
  }

  /**
   * A pointer file that can't place the pointer on the picture: none, or a window recorded before Reel noted where
   * the window was (data: that file's contents).
   */
  pointerBlind(m, data) { return m?.kind === 'video' && (!m.cursor || (data && !data.display && !data.window?.frames?.length)); }
  /**
   * Finds the pointer in a video's picture and keeps it with the video (the recorded clicks and keys carried over),
   * so pointer effects, Smart Zoom and Auto Edit can follow it. Resolves to the new pointer data, or null.
   */
  async findPointerFor(m, { signal, onProgress } = {}) {
    const token = this.token;
    const old = m.cursor ? await api.readJson(token, m.cursor).catch(() => null) : null;
    const found = await findPointer(this, m, { signal, onProgress });
    if (!found || this.token !== token) return null;
    if (old) {
      const off = (m.cursorOffset || 0) * 1000; // the old file's times are the recorder's: the found ones are the video's
      found.clicks = (old.clicks || []).map(([t, ...r]) => [t - off, ...r]);
      found.keys = (old.keys || []).map(([t, ...r]) => [t - off, ...r]);
    }
    const file = await api.writeJson(token, `${String(m.file || m.name || 'video').replace(/\.[^.]+$/, '')}-pointer`, found).catch(() => null);
    if (!file || this.token !== token) return null;
    this.commit(d => { const x = mediaById(d, m.id); if (x && x.cursor === m.cursor) Object.assign(x, { cursor: file, cursorOffset: 0, cursorFound: 'video' }); }, { quiet: true });
    this.player.cursors?.set(m.id, found); // drawn with the new one straight away
    this.player.queueDraw();
    return found;
  }

  /** Runs Smart Zoom on clips (ids). quiet: no progress window (used for videos as they're dropped). */
  /** Returns how many zoom and pan moves it made. fallback: a clip with nothing to follow gets gentle push-ins. */
  async smartZoom(ids, { style = 'follow', strength = 1, usePointer = true, seekPointer = true, quiet = false, pack = '', packSounds = true, packFilter = null, fallback = false, onProgress = null, onStatus = null, signal = null } = {}) {
    if (this._zooming) { if (!quiet) toast('Smart Zoom is already working.'); return 0; }
    this._zooming = true;
    const token = this.token, ctl = new AbortController();
    const bar = el('div', { class: 'progress' }, el('i')), what = el('p', { class: 'note', text: 'Watching the video…' });
    const dlg = quiet ? null : modal('Smart Zoom', el('div', {}, what, bar), [{ label: 'Stop', onClick: c => c() }], { onClose: () => ctl.abort() });
    let made = 0, clipsDone = 0, slow = 0, unread = 0;
    const shots = {}, pointers = new Map(); // each recording's pointer file read once, not once per clip
    const sought = new Set(); let pointerFound = 0;
    // the part of each recording the clips use (source seconds): watched once for all of them
    const spans = new Map(), watched = new Map();
    for (const id of ids) {
      const c = this.doc?.clips.find(x => x.id === id), m = c && mediaById(this.doc, c.media);
      if (!m || m.kind !== 'video') continue;
      const a = c.in || 0, b = a + c.duration * (c.speed || 1), sp = spans.get(m.id);
      spans.set(m.id, sp ? [Math.min(sp[0], a), Math.max(sp[1], b)] : [a, b]);
    }
    if (signal) { if (signal.aborted) ctl.abort(); else signal.addEventListener('abort', () => ctl.abort(), { once: true }); }
    try {
      for (const [k, id] of ids.entries()) {
        if (ctl.signal.aborted) throw new Error('Cancelled');
        const c = this.doc?.clips.find(x => x.id === id);
        const m = c && mediaById(this.doc, c.media);
        if (!m) continue;
        what.textContent = `Watching “${c.name || m.name}” (${k + 1} of ${ids.length})…`;
        onStatus?.(`Adding zooms: clip ${k + 1} of ${ids.length} (${c.name || m.name})`);
        onProgress?.(k / ids.length);
        let actions = [];
        // no pointer file (an older video): find the pointer in the picture, once per video, and keep it with the
        // video for next time (and for pointer effects)
        // a pointer file that can't place the pointer on the picture (a window recorded before Reel noted where the
        // window was) counts as none: the pointer is found in the picture, and the recorded clicks and keys kept
        let old = null;
        if (usePointer && m.cursor) { if (!pointers.has(m.cursor)) pointers.set(m.cursor, await api.readJson(token, m.cursor).catch(() => null)); old = pointers.get(m.cursor); }
        const blind = this.pointerBlind(m, old);
        if (usePointer && seekPointer && blind && m.kind === 'video' && !sought.has(m.id)) {
          sought.add(m.id);
          what.textContent = `Looking for the pointer in “${m.name}”…`;
          onStatus?.(`Looking for the pointer in “${m.name}”`);
          const found = await this.findPointerFor(m, { signal: ctl.signal, onProgress: v => { const f = (k + v) / ids.length; bar.firstChild.style.width = Math.round(f * 100) + '%'; onProgress?.(f); } }).catch(e => { if (/Cancelled/.test(e.message) || ctl.signal.aborted) throw e; return null; });
          if (this.token !== token) return;
          if (found) { pointers.set(mediaById(this.doc, m.id)?.cursor, found); pointerFound++; }
        }
        const mm = mediaById(this.doc, c.media) || m;
        if (usePointer && mm.cursor) {
          if (!pointers.has(mm.cursor)) pointers.set(mm.cursor, await api.readJson(token, mm.cursor).catch(() => null));
          actions = autoZoom(pointers.get(mm.cursor), mm.cursorOffset || 0, c, frameFraction(this.doc.canvas, mm, c.props.crop || [0, 0, 0, 0]));
        }
        if (!actions.length) {
          const p = { ...c.props, crop: c.props.crop || [0, 0, 0, 0] };
          const base = { x: p.x, y: p.y, scale: p.scale, crop: p.crop, ...frameFraction(this.doc.canvas, m, p.crop) };
          if (m.kind === 'image') {
            actions = zoomPlan([{ t: 0, diff: 0, motion: 0, cx: 0.5, cy: 0.5, box: 1, detail: { x: 0.5, y: 0.45 } }], c.duration, { style: 'cinematic', strength, base });
          } else {
            // each recording is watched once for all its clips (Auto Edit's cuts leave dozens of them), from its first
            // used moment to its last, and remembered, so redoing the zooms doesn't watch it again
            const [a0, b0] = spans.get(m.id) || [c.in || 0, (c.in || 0) + c.duration * (c.speed || 1)];
            let seen = this._zoomSeen?.token === token ? this._zoomSeen.map.get(m.id) : null;
            if (!seen || seen.file !== previewFile(m) || seen.a > a0 + 0.05 || seen.b < b0 - 0.05) {
              // about twice what playing it at 16× takes, plus time to open it; then it's left as seen
              const budget = 25 + (b0 - a0) / 8;
              // the clips of this recording still to come: the bar moves across all of them while it's watched
              const share = ids.slice(k).filter(x => this.doc.clips.find(y => y.id === x)?.media === m.id).length || 1;
              what.textContent = `Watching “${m.name}”…`;
              onStatus?.(`Watching “${m.name}” for zooms`);
              try {
                const res = await zoomAnalyse(this, { id: c.id, in: a0, duration: b0 - a0, speed: 1 }, m, { signal: ctl.signal, budget, onProgress: v => { const f = (k + v * share) / ids.length; bar.firstChild.style.width = Math.round(f * 100) + '%'; onProgress?.(f); } });
                seen = { ...res, a: a0, b: b0, file: previewFile(m) };
                if (res.slow) slow++;
                else { if (this._zoomSeen?.token !== token) this._zoomSeen = { token, map: new Map() }; this._zoomSeen.map.set(m.id, seen); }
              } catch (e) {
                if (/Cancelled/.test(e.message) || ctl.signal.aborted) throw e;
                seen = { failed: true, a: a0, b: b0, file: previewFile(m) };
              }
              watched.set(m.id, seen);
            }
            seen = watched.get(m.id) || seen;
            if (seen.failed) { unread++; continue; } // this one can't be read: the others still get their zooms
            const res = seenFor(seen, c);
            if (this.token !== token) return;
            actions = zoomPlan(res.samples, c.duration, { style, strength, base, cuts: res.cuts });
            if (!actions.length && fallback && style !== 'cinematic') actions = zoomPlan(res.samples, c.duration, { style: 'cinematic', strength, base, cuts: res.cuts });
            if (res.cuts?.length) shots[id] = res.cuts;
          }
        }
        if (this.token !== token) return;
        const live = this.doc.clips.find(x => x.id === id);
        if (!live) continue;
        // replace only the zoom/pan actions; keep ones that change opacity, rotation, crop…
        const keep = (live.actions || []).filter(a => Object.keys(a.props || {}).some(key => !['x', 'y', 'scale'].includes(key)));
        this.commit(() => { live.actions = [...keep, ...actions.map(a => ({ ...a, id: uid('a') }))].sort((a, b) => a.t - b.t); }, { quiet: quiet && this.player.playing });
        made += actions.length; clipsDone++;
      }
      dlg?.close();
      if (slow || unread) toast(`Smart Zoom: ${[slow && `${slow} clip${slow === 1 ? ' was' : 's were'} slow to play, so ${slow === 1 ? 'it was' : 'they were'} zoomed from what was seen in time`, unread && `${unread} clip${unread === 1 ? '' : 's'} couldn’t be read and ${unread === 1 ? 'was' : 'were'} left without zooms`].filter(Boolean).join('; ')}.`, 7000);
      let trans = 0;
      if (pack) trans = await autoTransitions(this, pack, { sounds: packSounds, clipIds: ids, shots: packFilter ? null : shots, filter: packFilter });
      if (trans) toast(`${PACKS[pack].name} transitions on ${trans} cut${trans === 1 ? '' : 's'}${packSounds ? ', with sounds' : ''}.`, 5000);
      if (clipsDone === 1 && ids.length === 1 && !quiet) this.select([ids[0]], null);
      if (!quiet) toast(made ? `Smart Zoom: ${made} zoom and pan move${made === 1 ? '' : 's'} on ${clipsDone} clip${clipsDone === 1 ? '' : 's'}${pointerFound ? `, following the pointer it found in ${pointerFound === 1 ? 'the video' : pointerFound + ' videos'}` : ''}. Each is an action you can adjust (right-click to remove).`
        : 'Smart Zoom found nothing to zoom on: the picture barely moves. Try the Cinematic style.', 6000);
      return made;
    } catch (e) {
      dlg?.close();
      if (!/Cancelled/.test(e.message)) toast(`Smart Zoom: ${e.message}`, 6000);
    } finally { this._zooming = false; }
  }

  // ---------------------------------------------------------------- wiring
  _wire() {
    $('#btn-record').addEventListener('click', () => this.cmd('record'));
    $('#home-record').addEventListener('click', () => this.newProject(true));
    $('#home-new').addEventListener('click', () => this.newProject(false));
    $('#home-open').addEventListener('click', () => this.cmd('open'));
    $('#home-template').addEventListener('click', () => this.cmd('templates'));
    $('#btn-ins-story')?.addEventListener('click', () => this.cmd('insert-story'));
    // (1.23) the arcade of video styles: slide to one, START, and it's set up to record
    import('./arcade.js').then(a => a.mountArcade($('#home-arcade'), sto => this.newStory(sto))).catch(() => {});
    $('#btn-import').addEventListener('click', () => this.cmd('import'));
    $('#btn-sound').addEventListener('click', () => this.cmd('sound'));
    $('#btn-spectral').addEventListener('click', () => {
      if (!this.doc) return;
      // the selected clip with sound, or the one under the playhead
      const hasSound = c => { const m = c.type === 'media' && this.doc.media.find(x => x.id === c.media); return m && (m.kind === 'audio' || m.hasAudio); };
      let c = this.selection.clips.map(id => this.doc.clips.find(x => x.id === id)).find(x => x && hasSound(x));
      if (!c) c = this.doc.clips.find(x => hasSound(x) && this.player.time >= x.start && this.player.time < x.start + x.duration);
      if (!c) { toast('Select a clip with sound (or put the playhead over one), then press SPECTRAL.'); return; }
      this.select([c.id], null);
      this.cmd('spectral');
    });
    $('#btn-thumb').addEventListener('click', () => this.cmd('thumbnail'));
    // right-click the picture (not a selected clip's box, which has its own menu): this frame as the thumbnail
    $('#stage').addEventListener('contextmenu', e => {
      if (!this.doc || e.target.closest('.sel-box')) return;
      e.preventDefault();
      popMenu(e.clientX, e.clientY, [
        ['🖼 Use this frame for the thumbnail…', () => this.cmd('thumb-from-frame')],
        ['▣ Picture in picture (selected clip)', () => this.cmd('pip')],
        ['↔ Flip side to side (selected clip)', () => this.cmd('flip')],
      ]);
    });
    $('#btn-aiimage').addEventListener('click', () => this.cmd('aiimage'));
    $('#btn-voices').addEventListener('click', () => this.cmd('voices'));
    $('#btn-export').addEventListener('click', () => this.cmd('export'));
    $('#btn-help').addEventListener('click', () => this.cmd('about'));
    // (1.19) the search box next to HELP finds things to do (every command, button and key) and the help
    const hq = $('#help-q');
    if (hq) this.cmdSearch = installCommandSearch(this, hq, q => showAbout(q));
    $('#btn-close-project').addEventListener('click', () => this.cmd('home'));
    $('#btn-save-project').addEventListener('click', () => this.cmd('save'));
    this.explain = new Explain(this);
    const scrub = $('#scrub');
    try { scrub.checked = localStorage.getItem('reel.scrubAudio') === '1'; } catch { /* default off */ }
    scrub.addEventListener('change', () => { try { localStorage.setItem('reel.scrubAudio', scrub.checked ? '1' : '0'); } catch { /* fine */ } });
    $('#t-play').addEventListener('click', () => { if (this.shuttle) { this.stopShuttle(); if (!this.player.playing) this.player.play(); } else this.player.toggle(); });
    // the deck's buttons don't keep the keyboard: clicked, they'd stay lit with a focus ring (REW looking held down
    // while it plays) and Space would press them again instead of play / stop
    $('#transport').addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); });
    $('#transport').addEventListener('click', e => { const b = e.target.closest('button'); if (b && document.activeElement === b) b.blur(); });
    // REW and F.FWD wind back or on 5 s a press (playing carries on from there); double-click (or ⌥-click) for the very
    // start or end. They used to go straight to the start, which lost your place when you only wanted a little back
    $('#t-start').addEventListener('click', e => { this.stopShuttle(); this.seek(e.detail >= 2 || e.altKey ? 0 : Math.max(0, this.player.time - 5)); });
    $('#t-end').addEventListener('click', e => { this.stopShuttle(); const end = duration(this.doc); this.seek(e.detail >= 2 || e.altKey ? end : Math.min(end, this.player.time + 5)); });
    const frame = () => 1 / (this.doc?.canvas.fps || 30);
    // stopped: step a frame. Playing (or shuttling): shuttle like a tape deck, ▶ 2×/4×/8× fast forward,
    // ◀ 2×/4×/8× rewind; PLAY returns to normal speed.
    $('#t-back').addEventListener('click', () => { if (this.player.playing || this.shuttle) this.shuttleStep(-1); else this.seek(this.player.time - frame()); });
    $('#t-fwd').addEventListener('click', () => { if (this.player.playing || this.shuttle) this.shuttleStep(1); else this.seek(this.player.time + frame()); });
    $('#preview-zoom').addEventListener('change', e => { this.setPreviewZoom(e.target.value); });
    this._wirePreviewZoom();
    for (const b of document.querySelectorAll('#toolstrip [data-cmd]')) b.addEventListener('click', () => this.cmd(b.dataset.cmd));
    initToolbarGroups(this);
    initToolbarCustomize();
    initTakesButton(this);
    { // 💬 UMS key: how many ums are marked CUT
      const b = document.getElementById('btn-ums'), badge = b?.querySelector('.n');
      if (b) setInterval(() => { const n = this.doc ? umCount(this.doc) : 0; if (badge) badge.textContent = n ? String(n) : ''; b.classList.toggle('has', n > 0); }, 1000);
    }
    loadShortcuts(this);
    for (const b of document.querySelectorAll('#toolstrip [data-tool]')) b.addEventListener('click', () => { if (b._held) { b._held = false; return; } this.timeline.setTool(b.dataset.tool); });
    { // press and hold SELECT (or right-click it): select all, or everything of one kind
      const b = $('#toolstrip [data-tool=select]');
      let timer = null;
      const open = () => { b._held = true; this.selectToolPop(b); };
      b.addEventListener('pointerdown', e => { if (e.button !== 0) return; clearTimeout(timer); timer = setTimeout(open, 380); });
      for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => clearTimeout(timer));
      b.addEventListener('contextmenu', e => { e.preventDefault(); clearTimeout(timer); this.timeline.setTool('select'); this.selectMenu(b); });
    }
    $('#btn-proxy').addEventListener('click', e => this.proxyMenu(e.currentTarget));
    $('#t-proxy')?.addEventListener('click', e => this.proxyMenu(e.currentTarget));
    this._proxyLabel(this.proxies.status());
    // + INSERT: one menu instead of a crowded strip (fits a 13-inch screen)
    const INSERT = [['insert-text', 'Text', '⇧⌘T'], ['titles', 'Title…', '⌥⌘T'], ['insert-callout', 'Callout', '⇧⌘C'], ['insert-shape', 'Arrow / box', ''],
      ['annotate', 'Drawing', '⌥⌘D'], ['add-caption', 'Caption', '⌃⌘C'], ['tts', 'Speech from text…', ''], ['import-animation', 'Animation (HTML / HyperFrames)…', ''], ['versus', 'Versus video…', ''], null,
      ['insert-action', 'Zoom & pan action', '⌘K'], ['snapback', 'Snapback action', '⇧⌘K'], ['freeze', 'Freeze frame', '⌥F'], ['marker', 'Marker', 'M']];
    $('#btn-insert').addEventListener('click', e => {
      e.stopPropagation();
      document.querySelector('.pop-menu')?.remove();
      const r = e.currentTarget.getBoundingClientRect();
      const menu = el('div', { class: 'pop-menu', style: { left: r.left + 'px', top: r.bottom + 6 + 'px' } },
        ...INSERT.map(it => (it ? el('button', { onclick: () => { menu.remove(); this.cmd(it[0]); } }, el('span', { text: it[1] }), el('kbd', { text: it[2] })) : el('hr'))));
      document.body.append(menu);
      const off = ev => { if (!menu.contains(ev.target)) { menu.remove(); window.removeEventListener('pointerdown', off, true); } };
      setTimeout(() => window.addEventListener('pointerdown', off, true));
    });
    const name = $('#doc-name');
    name.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); name.blur(); }
      if (e.key === 'Escape') { e.preventDefault(); name.textContent = this.doc?.name || ''; name.blur(); }
    });
    // (1.24) plain words only: a name pasted from a web page or a chat brought its own colour (dark on the dark
    // display, unreadable until the project was opened again) and sometimes a line break
    name.addEventListener('paste', e => {
      e.preventDefault();
      const text = (e.clipboardData?.getData('text/plain') || '').replace(/\s+/g, ' ').trim();
      if (text) document.execCommand('insertText', false, text);
    });
    name.addEventListener('drop', e => e.preventDefault());
    name.addEventListener('input', () => { // anything styled that got in anyway (autocorrect, a drag): back to plain text
      if (!name.querySelector('*')) return;
      const text = name.textContent; name.textContent = text;
      const r = document.createRange(); r.selectNodeContents(name); r.collapse(false);
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
    });
    name.addEventListener('blur', () => {
      const v = name.textContent.replace(/\s+/g, ' ').trim().slice(0, 80);
      name.textContent = name.textContent; // drop any markup the edit left
      if (this.doc && v && v !== this.doc.name) this.commit(d => { d.name = v; });
      // left empty: the name it had comes back (a project always has one)
      if (this.doc && !v) name.textContent = this.doc.name;
      name.scrollLeft = 0; name.title = `${this.doc?.name || ''} — click to rename`;
    });
    window.addEventListener('keydown', e => this._key(e));
    // files dropped anywhere on the editor
    const home = $('#home');
    window.addEventListener('dragover', e => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); if (!this.doc) home.classList.add('dropping'); } });
    window.addEventListener('dragleave', e => { if (!e.relatedTarget) home.classList.remove('dropping'); });
    window.addEventListener('drop', e => {
      home.classList.remove('dropping');
      const handled = e.defaultPrevented; // the timeline handles drops on itself first
      e.preventDefault();
      if (handled) return;
      if (!e.dataTransfer.files.length) { if (e.dataTransfer.types.includes('Files')) toast('Reel couldn’t read that drop. Use File › Import… to pick it instead.', 5000); return; }
      const paths = this.dropPaths(e); // read now: the drop's file list is emptied once this returns
      // dropped on the preview or anywhere but the Media panel: onto the timeline at the playhead
      if (this.doc) this.importDropped(paths, { at: this.player.time });
      else this.newFromDrop(paths);
    });
    setInterval(() => { if (this.doc && this.dirty && !this.player.playing && !this._inChange) this.save(); }, 60000);
  }

  // ---------------------------------------------------------------- shuttle (FRAME ◀ ▶ while playing, J / L)
  /** dir +1 speeds forward through 2×, 4×, 8×; −1 rewinds at 2×, 4×, 8×. Pressing the other way slows down first. */
  shuttleStep(dir) {
    const cur = this.shuttle || (this.player.playing ? 1 : 0);
    const STEPS = [-8, -4, -2, 1, 2, 4, 8];
    let i = STEPS.indexOf(cur);
    if (i < 0) i = STEPS.indexOf(1);
    i = Math.max(0, Math.min(STEPS.length - 1, i + dir));
    this.setShuttle(STEPS[i]);
  }
  setShuttle(v) {
    clearInterval(this._rewindT); this._rewindT = null;
    const base = this.deck?.rate || 1;
    if (v === 1 || !v) { this.shuttle = 0; this.player.setRate(base); this._shuttleLabel(''); return; }
    this.shuttle = v;
    if (v > 0) {
      this.player.setRate(base * v);
      if (!this.player.playing) this.player.play();
      this._shuttleLabel(`▶▶ ${v}×`);
    } else {
      // rewind: the browser can't play video backwards, so wind back in small hops (sound off)
      if (this.player.playing) this.player.pause();
      this.player.setRate(base);
      const speed = -v, step = 0.04;
      this._rewindT = setInterval(() => {
        const t = this.player.time - step * speed * base;
        if (t <= 0) { this.seek(0); this.stopShuttle(); return; }
        this.seek(t);
      }, step * 1000);
      this._shuttleLabel(`◀◀ ${speed}×`);
    }
  }
  stopShuttle() { if (this.shuttle) this.setShuttle(0); }
  _shuttleLabel(t) {
    const kn = $('#t-play .kn');
    if (kn) kn.textContent = t || 'PLAY';
    $('#t-play')?.classList.toggle('shuttling', !!t);
  }

  _key(e) {
    const tag = (e.target.tagName || '').toLowerCase();
    const NOT_TEXT = ['range', 'checkbox', 'radio', 'button', 'color', 'submit'];
    if ((tag === 'input' && !NOT_TEXT.includes(e.target.type)) || tag === 'textarea' || tag === 'select' || e.target.isContentEditable) return;
    if (document.querySelector('#modal-root .backdrop')) return;
    if (!this.doc) { if (!$('#home').classList.contains('hidden')) this._homeKey?.(e); return; }
    if (handleShortcutKey(this, e)) return; // your own shortcuts (Settings › Keyboard Shortcuts) come first
    const fps = this.doc.canvas.fps || 30;
    switch (e.key) {
      case ' ': e.preventDefault(); if (e.repeat) break; if (this.shuttle) { this.stopShuttle(); this.player.pause(); } else this.player.toggle(); break;
      case 'ArrowLeft': e.preventDefault(); if (e.metaKey && !e.altKey && !e.shiftKey) this.jump?.(-1); else if (e.altKey) this.nudge(-1, e.shiftKey); else this.seek(this.player.time - (e.shiftKey ? 1 : 1 / fps)); break;
      case 'ArrowRight': e.preventDefault(); if (e.metaKey && !e.altKey && !e.shiftKey) this.jump?.(1); else if (e.altKey) this.nudge(1, e.shiftKey); else this.seek(this.player.time + (e.shiftKey ? 1 : 1 / fps)); break;
      case 'a': case 'A': if (e.metaKey) { e.preventDefault(); this.cmd(e.shiftKey ? 'select-after' : 'select-all'); } else if (!e.ctrlKey && !e.altKey) this.timeline.setTool(e.shiftKey ? 'forward' : 'select'); break;
      case 't': case 'T': if (!e.metaKey && !e.ctrlKey && !e.altKey) this.timeline.setTool(this.timeline.tool === 'blade' ? 'select' : 'blade'); break;
      case 'Home': this.seek(0); break;
      case 'End': this.seek(duration(this.doc)); break;
      case 's': case 'S': if (!e.metaKey) this.cmd('split'); break;
      case 'm': case 'M': if (!e.metaKey) this.cmd(e.shiftKey ? 'clip-marker' : 'marker'); break;
      case 'Backspace': case 'Delete': this.cmd(e.altKey ? 'close-gaps' : e.shiftKey ? 'ripple-delete' : 'delete'); break;
      case 'Escape': if (this.dzEdit) { this.cmd('dynamic-zoom-done'); break; } if (this.zmEdit) { this.cmd('zoom-moves-done'); break; } if (this.timeline.marking) { this.timeline.setMarking(false); break; } this.select([], null); break;
      case 'i': case 'I': if (!e.metaKey) this.cmd('mark-in'); break;
      case 'o': case 'O': if (!e.metaKey) this.cmd('mark-out'); break;
      case 'x': case 'X': if (!e.metaKey && !e.altKey && !e.ctrlKey) this.cmd('add-section'); break;
      default:
        // ⌥ changes the character on a Mac keyboard (⌥X types ≈), so match the physical key
        if (e.altKey && !e.metaKey && e.code === 'KeyX') { e.preventDefault(); this.cmd('clear-inout'); }
        else if (e.altKey && !e.metaKey && e.code === 'KeyF') { e.preventDefault(); this.cmd('freeze'); }
        else if (e.altKey && e.metaKey && !e.shiftKey && e.code === 'KeyN') { e.preventDefault(); this.cmd('nest'); } // (1.16) ▣ nest / break apart
        else if (e.altKey && e.metaKey && !e.shiftKey && e.code === 'KeyF') { e.preventDefault(); this.cmd('flip'); } // (1.12) ↔ flip side to side
        break;
      case '[': this.cmd('trim-front'); break;
      case ']': this.cmd('trim-end'); break;
      case 'j': if (this.player.playing || this.shuttle) this.shuttleStep(-1); else this.seek(this.player.time - 5); break;
      case 'l': if (this.player.playing || this.shuttle) this.shuttleStep(1); else this.seek(this.player.time + 5); break;
      case 'k': this.stopShuttle(); this.player.pause(); break;
      case 'v': case 'V': if (!e.metaKey && !e.ctrlKey && !e.altKey) this.cmd('disable'); break;
    }
  }
}

// module scripts run once the page is parsed
window.app = new App();
void ANIMATABLE;


const SZ_KEY = 'reel.smartZoom';
/**
 * One clip's part of what was seen of its recording (samples and cuts in source seconds from seen.a): in the clip's
 * own time, as analyse() gives it for a single clip.
 */
function seenFor(seen, c) {
  const sp = c.speed || 1, a = c.in || 0, b = a + c.duration * sp, local = s => (s - a) / sp;
  const samples = seen.samples.filter(x => seen.a + x.t >= a - 1e-6 && seen.a + x.t <= b + 1e-6).map(x => ({ ...x, t: local(seen.a + x.t) }));
  const cuts = (seen.cuts || []).map(t => local(seen.a + t)).filter(t => t > 0.05 && t < c.duration - 0.05);
  return { ...seen, samples, cuts };
}
function smartZoomPrefs() {
  let p = {};
  try { p = JSON.parse(localStorage.getItem(SZ_KEY) || '{}') || {}; } catch { /* defaults */ }
  return { style: ZOOM_STYLES[p.style] ? p.style : 'follow', strength: Number.isFinite(p.strength) ? Math.min(1.6, Math.max(0.4, p.strength)) : 1, onDrop: !!p.onDrop, usePointer: p.usePointer !== false, pack: typeof p.pack === 'string' ? p.pack : '', packSounds: p.packSounds !== false };
}
function setSmartZoomPrefs(p) { try { localStorage.setItem(SZ_KEY, JSON.stringify(p)); } catch { /* fine */ } }

/**
 * The recorders (screen, camera, mic, computer sound) start and stop a split second apart, so their clips are
 * placed a little apart to stay in sync, which leaves ragged edges. This trims the slivers where not everything
 * was recording, so the takes start and end together, still in sync, and moves them to start at `at`.
 * Only small differences (under 1.5 s) are trimmed; a clip that started much later is left as it is.
 */
/**
 * (1.23) A recording put in at `t`, whole (its screen, second window, camera and sound, in sync, grouped), with
 * everything after it moved over to make room. Inside a commit. Returns { gap, ids } (its length, its clips).
 */
export function insertRecordingAt(doc, recId, t) {
  // a recording (all its files together), or one video or sound from your media
  const media = doc.media.filter(m => (m.recording === recId || m.id === recId) && m.kind !== 'image');
  if (!media.length) return { gap: 0, ids: [] };
  const off0 = Math.min(...media.map(m => (m.role === 'app' ? 0 : m.syncOff || 0)));
  const end = Math.max(...media.map(m => (m.role === 'app' ? 0 : (m.syncOff || 0) - off0) + (m.duration || 0)));
  let gap = Math.max(0.5, Math.round(end * 1000) / 1000);
  const moved = new Set(openGap(doc, t, gap));
  const labs0 = (doc.labels || []).filter(l => l.t0 >= t + gap - 0.03), marks0 = (doc.markers || []).filter(m => m.t >= t + gap - 0.03);
  const order = ['camera', 'screen2', 'screen', 'mic', 'system', 'app'];
  const placed = [];
  for (const m of media.slice().sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role))) {
    const c = newMediaClip(doc, m, null, t + (m.role === 'app' ? 0 : (m.syncOff || 0) - off0));
    // the track this recording's kind of clip is on elsewhere (its screen where the screens are), else a free one
    const same = doc.clips.filter(x => x.type === 'media' && !x.versus && mediaById(doc, x.media)?.role === m.role).map(x => x.track);
    const tried = [...new Set(same), ...doc.tracks.map(tr => tr.id)];
    c.track = tried.find(id => !doc.tracks.find(tr => tr.id === id)?.locked && openTrack(doc, id, c.start, c.duration) && !placed.some(p => p.track === id)) || addTrack(doc).id;
    if (m.role === 'camera') Object.assign(c.props, { x: 0.86, y: 0.8, scale: 0.24, radius: 28, shadow: 36 });
    if ((m.role === 'screen' || m.role === 'screen2') && m.pointerSeparate) c.cursor = { show: true, pointer: 'arrow', scale: 1, clickStyle: 'none' };
    if (m.role === 'system' || m.role === 'app') c.audio.duck = 0.4;
    c.name = m.name;
    doc.clips.push(c);
    placed.push(c);
  }
  const ms = Object.fromEntries(media.map(m => [m.role, m]));
  if (ms.screen && ms.screen2) sideBySide(doc, [[placed.find(c => c.media === ms.screen.id), ms.screen], [placed.find(c => c.media === ms.screen2.id), ms.screen2]]);
  squareUpRecording(placed, t);
  if (placed.length > 1) { const g = uid('g'); for (const c of placed) c.group = g; }
  // squared up a little shorter (its files' ends trimmed to match): the rest comes back to meet it, no gap
  const real = Math.max(...placed.map(c => c.start + c.duration)) - t, back = gap - real;
  if (back > 0.03) {
    for (const c of doc.clips) if (moved.has(c.id)) c.start -= back;
    for (const l of labs0) { l.t0 -= back; l.t1 -= back; }
    for (const m of marks0) m.t -= back;
    if (doc.range && doc.range.out > t + real) doc.range.out -= back;
    gap = real;
  }
  return { gap, ids: placed.map(c => c.id) };
}
export function squareUpRecording(clips, at) {
  if (clips.length < 2) return;
  const MAX = 1.5;
  const end = c => c.start + c.duration;
  const s0 = Math.min(...clips.map(c => c.start)), e0 = Math.max(...clips.map(end));
  const near = clips.filter(c => c.start - s0 <= MAX && e0 - end(c) <= MAX);
  if (near.length < 2) return;
  const s = Math.max(...near.map(c => c.start)), e = Math.min(...near.map(end));
  if (e - s < 1) return;
  for (const c of near) {
    const front = s - c.start;
    if (front > 0) { c.in = (c.in || 0) + front * (c.speed || 1); c.start = s; c.duration -= front; }
    c.duration = Math.min(c.duration, e - c.start);
  }
  const shift = s - at;
  if (shift > 0) for (const c of clips) c.start = Math.max(0, c.start - shift);
}