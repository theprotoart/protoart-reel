// Recording: pick a screen or window, camera, microphone and computer audio; count down;
// record each source to its own file (like ScreenFlow), then lay them out on the timeline.
import { transcribeLater } from './vbbackground.js';
import { el, $, modal, panelWindow, toast } from './ui.js';
import { audioDevices, fillSelect, permissionNote } from './devices.js';
import { can, gate } from './capability.js';

const MP4_TYPES = ['video/mp4;codecs=avc1.640033,mp4a.40.2', 'video/mp4;codecs=avc1.640033', 'video/mp4;codecs=avc1.64002a', 'video/mp4;codecs=avc1', 'video/mp4'];
/** The take that just finished can't be played: a warning that can't be missed, with RECORD AGAIN. */
function warnDamaged(app, bad) {
  try { new Notification('ProtoArt Reel: recording damaged', { body: 'The screen picture of the take you just made can’t be played. Record it again now; the sound is fine.', silent: false }); } catch { /* no notices */ }
  try {
    const ac = new AudioContext(), t = ac.currentTime + 0.02;
    [[660, 0], [440, 0.18], [660, 0.36], [440, 0.54]].forEach(([f, d]) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t + d); g.gain.linearRampToValueAtTime(0.18, t + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0008, t + d + 0.17); o.connect(g).connect(ac.destination); o.start(t + d); o.stop(t + d + 0.2); });
    setTimeout(() => ac.close().catch(() => {}), 1500);
  } catch { /* no sound */ }
  const body = el('div', { class: 'rec-damaged' },
    el('p', { text: 'The take you just made came out damaged: its screen picture can’t be played (the Mac’s own player can’t read it), so it would show as black or smeared colours. The sound is fine.' }),
    el('p', { class: 'note', text: bad.map(r => `${r.file}: ${r.damaged}`).join(' · ') }),
    el('p', { text: 'Best now, while it’s fresh: record it again (and try not to resize the window being recorded while it records). The damaged take stays on the timeline until you delete it (its sound can still be used).' }));
  modal('⚠ This recording came out damaged', body, [
    { label: 'KEEP IT ANYWAY', onClick: c => c() },
    { label: '● RECORD AGAIN', cls: 'hw amber', onClick: c => { c(); app.cmd('record'); } },
  ]);
}

const pickType = () => MP4_TYPES.find(t => MediaRecorder.isTypeSupported(t)) || '';
const MAX = { native: [7680, 4320], '4k': [3840, 2160], '1440': [2560, 1440], '1080': [1920, 1080] };

export async function openRecorder(app) {
  const api = app.api;
  if (!MediaRecorder.isTypeSupported('video/mp4')) { toast('This system can’t record MP4 video.'); return; }
  const perms = await api.permissions();
  const st = { source: null, camera: false, cameraId: '', mic: true, micId: '', system: true, sysMode: 'all', apps: [], countdown: 3, hide: true, fps: 30, max: '4k', clicks: true, keys: false, stopAfter: 0 };
  try { Object.assign(st, JSON.parse(localStorage.getItem('rec-settings') || '{}'), { source: null, source2: null }); } catch { /* defaults */ }
  // (1.23) a project from the Versus story template: two windows, its rounds and names ready
  { const p = app.doc?.plan; if (p?.versus && Array.isArray(p.parts) && p.parts.length) { st.two = true; st.vs = true; st.vsRounds = p.parts.join('\n'); } }

  let sources = [];
  const grid = el('div', { class: 'src-grid' }, el('div', { class: 'note', text: 'Looking for screens and windows…' }));
  const warn = el('div');
  if (perms.screen !== 'granted') {
    warn.append(el('div', { class: 'warn' }, 'macOS needs to allow ProtoArt Reel to record the screen. If nothing shows below, turn it on in System Settings › Privacy & Security › Screen & System Audio Recording, then reopen Reel. ',
      el('button', { class: 'mini', text: 'Open settings', onclick: () => api.openPrivacy('screen') })));
  }
  const camSel = el('select'), micSel = el('select');
  const camPrev = el('video', { muted: true, autoplay: true, playsInline: true, style: { width: '100%', borderRadius: '6px', background: '#000', aspectRatio: '16/9', display: st.camera ? 'block' : 'none', marginTop: '6px' } });
  const meter = el('div', { class: 'meter' }, el('i'));
  // (1.21) two windows at once (a comparison): ① on the left, ② on the right, each its own track
  const twoNote = el('p', { class: 'note rec-two-note', hidden: !st.two, text: 'Click two windows: ① goes on the left, ② on the right. Each is recorded to its own file and its own track, side by side in your edit.' });
  // (1.21) …and a versus video: the rounds you'll compare, and each side's colour. Press MARK (⌥⇧⌘M) or clap three
  // times as you move to the next round; when you stop, Reel asks who won each one and builds the video.
  st.vsRounds ??= 'Speed\nQuality\nEase of use\nPrice'; st.vs ??= true; st.vsColA ??= '#2a7cff'; st.vsColB ??= '#ff8a1f';
  const roundsIn = el('textarea', { class: 'vs-rounds', rows: 4, value: st.vsRounds, placeholder: 'One round per line, e.g. Speed', oninput: () => { st.vsRounds = roundsIn.value; } });
  const colIn = key => el('input', { type: 'color', value: st[key], oninput: e => { st[key] = e.target.value; } });
  const vsBox = el('div', { class: 'opt vs-setup', hidden: !st.two },
    el('div', { class: 'row' }, el('label', { text: 'Make it a versus video' }), (() => { const i = el('input', { type: 'checkbox', class: 'switch', checked: !!st.vs }); i.addEventListener('change', () => { st.vs = i.checked; vsMore.hidden = !st.vs; }); return i; })()),
    el('p', { class: 'note', text: 'Reel adds the A vs B intro, a title for each round, a scoreboard, a spotlight on the window you’re working in, the results and the winner.' }));
  const vsMore = el('div', { class: 'vs-more', hidden: !st.vs },
    el('div', { class: 'row' }, el('label', { text: 'Rounds' }), roundsIn),
    el('div', { class: 'row' }, el('label', { text: 'Colours' }), el('span', { class: 'vs-cols' }, el('small', { text: '①' }), colIn('vsColA'), el('small', { text: '②' }), colIn('vsColB'))),
    el('p', { class: 'note', text: 'Moving to the next round? Press MARK on the floating panel (⌥⇧⌘M) or clap three times. When you stop, you pick who won each round.' }));
  vsBox.append(vsMore);
  const markPicked = () => {
    for (const card of grid.querySelectorAll('.src')) {
      const n = card._src === st.source ? 1 : st.two && card._src === st.source2 ? 2 : 0;
      card.classList.toggle('on', n > 0);
      if (n && st.two) card.dataset.n = n === 1 ? '①' : '②'; else delete card.dataset.n;
    }
  };
  const pick = s => {
    if (!st.two) st.source = s;
    else if (s === st.source) { st.source = st.source2; st.source2 = null; } // (clicking ① again: ② moves up)
    else if (s === st.source2) st.source2 = null;
    else if (!st.source) st.source = s;
    else st.source2 = s;
    markPicked();
  };
  const sw = (key, label, onChange) => {
    const input = el('input', { type: 'checkbox', class: 'switch', checked: !!st[key] });
    input.addEventListener('change', () => { st[key] = input.checked; onChange && onChange(); });
    return el('div', { class: 'row' }, el('label', { text: label }), input);
  };
  let previewStreams = [];
  const stopPreviews = () => { for (const s of previewStreams) s.getTracks().forEach(t => t.stop()); previewStreams = []; };
  let meterCtx = null;
  const startPreviews = async () => {
    stopPreviews();
    if (meterCtx) { meterCtx.close(); meterCtx = null; }
    if (st.camera) {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: st.cameraId ? { deviceId: { exact: st.cameraId } } : true });
        previewStreams.push(s); camPrev.srcObject = s; camPrev.style.display = 'block';
      } catch { camPrev.style.display = 'none'; toast('The camera isn’t available.'); }
    } else camPrev.style.display = 'none';
    if (st.mic) {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: st.micId ? { deviceId: { exact: st.micId } } : true });
        previewStreams.push(s);
        meterCtx = new AudioContext();
        const an = meterCtx.createAnalyser(); an.fftSize = 1024;
        meterCtx.createMediaStreamSource(s).connect(an);
        const buf = new Float32Array(an.fftSize);
        const tick = () => {
          if (!meterCtx) return;
          an.getFloatTimeDomainData(buf);
          let p = 0; for (const v of buf) p = Math.max(p, Math.abs(v));
          meter.firstChild.style.width = Math.min(100, Math.sqrt(p) * 100) + '%';
          requestAnimationFrame(tick);
        };
        tick();
      } catch { toast('The microphone isn’t available.'); }
    }
  };
  // microphone / interface input, which input of it, sample rate, and where you hear Reel
  const chanSel = el('select', { title: 'An interface like a Scarlett Solo has input 1 (the mic socket) and input 2 (instrument). Recording one input as mono keeps your voice centred.' },
    ...[['auto', 'Input 1 (mono)'], ['2', 'Input 2 (mono)'], ['mix', 'Inputs 1 + 2 mixed (mono)'], ['stereo', 'Both, as stereo']].map(([v, t]) => el('option', { value: v, text: t, selected: (st.micInput || 'auto') === v })));
  chanSel.addEventListener('change', () => { st.micInput = chanSel.value; });
  const rateSel = el('select', {}, ...[[44100, '44.1 kHz'], [48000, '48 kHz (video standard)'], [96000, '96 kHz']].map(([v, t]) => el('option', { value: v, text: t, selected: Number(st.recRate || 48000) === v })));
  rateSel.addEventListener('change', () => { st.recRate = Number(rateSel.value); });
  const outSel = el('select', { title: 'Where you hear Reel: the Mac’s speakers, headphones, or an audio interface. The same as Settings › Audio Hardware and MONITOR OUT in the mixer.' });
  outSel.addEventListener('change', () => app.player.setMonitor({ sink: outSel.value, sinkLabel: (outSel.value ? outSel.selectedOptions[0]?.textContent : '') || '' }));
  const perm = permissionNote(() => fillDevices().then(startPreviews), { short: true });
  const fillDevices = async () => {
    const d = await audioDevices();
    perm.update(d);
    fillSelect(micSel, d.inputs, st.micId || '', d.defaultInput, 'Mac’s input');
    fillSelect(outSel, d.outputs, app.player.monitor?.sink || '', d.defaultOutput, 'Mac’s output');
    st.micId = micSel.value;
    const devs = await navigator.mediaDevices.enumerateDevices();
    camSel.replaceChildren(...devs.filter(x => x.kind === 'videoinput').map((x, i) => el('option', { value: x.deviceId, text: x.label || `Camera ${i + 1}`, selected: x.deviceId === st.cameraId })));
    if (!st.cameraId && camSel.value) st.cameraId = camSel.value;
  };
  camSel.addEventListener('change', () => { st.cameraId = camSel.value; startPreviews(); });
  micSel.addEventListener('change', () => { st.micId = micSel.value; startPreviews(); });

  // a few settings need more memory than an 8 GB Mac has: they stay visible, greyed out, with the reason
  if (!can('recFull').ok && st.max === 'native') st.max = '4k';
  const fpsSel = el('select', {}, el('option', { value: 30, text: '30 fps', selected: st.fps === 30 }), el('option', { value: 60, text: '60 fps', selected: st.fps === 60 }));
  fpsSel.addEventListener('change', () => { st.fps = Number(fpsSel.value); });
  const maxSel = el('select', {}, ...[['native', 'Full resolution'], ['4k', 'Up to 4K'], ['1440', 'Up to 1440p'], ['1080', 'Up to 1080p']].map(([v, t]) => {
    const o = el('option', { value: v, text: t, selected: st.max === v });
    return v === 'native' ? gate(o, 'recFull') : o;
  }));
  const fpsRule = () => {
    const big = st.max === 'native' || st.max === '4k', r = can('rec4k60'), o = fpsSel.options[1];
    o.disabled = big && !r.ok; o.textContent = o.disabled ? '60 fps — needs 16 GB at 4K (pick 1440p for 60)' : '60 fps'; o.title = o.disabled ? r.why : '';
    if (o.disabled && st.fps === 60) { st.fps = 30; fpsSel.value = '30'; }
  };
  maxSel.addEventListener('change', () => { st.max = maxSel.value; fpsRule(); });
  fpsRule();

  // Computer audio: everything (one track), or chosen apps (one track each, Loopback-style)
  const appList = el('div', { class: 'app-checks' });
  const sysNote = el('p', { class: 'note' });
  const perApp = await api.audioAvailable().catch(() => false);
  const modeSeg = el('div', { class: 'seg' });
  const setMode = m => {
    st.sysMode = m; st.system = m === 'all';
    for (const b of modeSeg.children) b.classList.toggle('on', b.dataset.v === m);
    appList.style.display = m === 'apps' ? '' : 'none';
    sysNote.textContent = m === 'off' ? 'No computer sound.' : m === 'all' ? 'Everything your Mac plays, on one track.' : 'Only the apps you tick, each on its own track. Notifications and other apps stay out.';
    if (m === 'apps') fillApps();
  };
  // (the sound the Mac plays: macOS 13 and on; one app's sound: 14.2 and on)
  const macos = (await api.machineInfo().catch(() => ({})))?.macos || '';
  const noSys = Number(macos.split('.')[0]) > 0 && Number(macos.split('.')[0]) < 13;
  for (const [v, t] of [['off', 'Off'], ['all', 'All sound'], ...(perApp ? [['apps', 'Chosen apps']] : [])])
    modeSeg.append(el('button', { 'data-v': v, text: t, disabled: noSys && v !== 'off', title: noSys && v !== 'off' ? 'Recording the sound your Mac plays needs macOS 13 (Ventura) or newer. Your microphone still records.' : '', onclick: () => setMode(v) }));
  const fillApps = async () => {
    appList.replaceChildren(el('p', { class: 'note', text: 'Looking for apps…' }));
    try {
      const { apps } = await api.audioList();
      appList.replaceChildren();
      if (!apps.length) appList.append(el('p', { class: 'note', text: 'No apps are using sound right now. Start playing something, then reopen this.' }));
      for (const a of apps) {
        const c = el('input', { type: 'checkbox', checked: st.apps.includes(a.key) });
        c.addEventListener('change', () => { st.apps = c.checked ? [...new Set([...st.apps, a.key])] : st.apps.filter(k => k !== a.key); st.appNames = { ...(st.appNames || {}), [a.key]: a.name }; });
        st.appNames = { ...(st.appNames || {}), [a.key]: a.name };
        appList.append(el('label', { class: 'row app-row' }, c, a.icon ? el('img', { src: a.icon, width: 18, height: 18 }) : el('span', { text: '♪' }), el('span', { text: a.name + (a.active ? '' : '  (quiet)') })));
      }
    } catch (e) { appList.replaceChildren(el('p', { class: 'note', text: e.message })); }
  };
  const sysBox = el('div', { class: 'opt' }, el('div', { class: 'row' }, el('label', { text: 'Computer audio' })), modeSeg, sysNote, appList);
  setMode(noSys ? 'off' : st.sysMode === 'apps' && !perApp ? 'all' : st.sysMode || (st.system ? 'all' : 'off'));
  if (noSys) sysNote.textContent = 'Recording the sound your Mac plays needs macOS 13 (Ventura) or newer. Your microphone still records.';

  // (1.12) a name for this recording: its label on the timeline (empty: “Recording 6 · 10:16 PM”)
  st.label = '';
  const labelIn = el('input', { type: 'text', class: 'rec-label', maxlength: 60, placeholder: 'Label for this recording (optional), e.g. “Intro” or “Step 3: export”', title: 'Shown on the timeline over the recording: drag that label to move the whole take', oninput: () => { st.label = labelIn.value.trim().slice(0, 60); } });
  labelIn.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); labelIn.ownerDocument.getElementById('rec-start')?.click(); } });
  const body = el('div', {},
    warn,
    el('div', { class: 'row rec-label-row' }, el('label', { text: 'Label' }), labelIn),
    el('div', { class: 'rec-what' }, el('div', { class: 'engr', text: 'What to record' }),
      (() => {
        // one picture, or two windows side by side: a choice of two, big enough to see at once
        const seg = el('div', { class: 'seg rec-count' });
        const set = two => {
          if (!!st.two !== two) { st.two = two; st.source2 = null; if (two) st.source = null; }
          for (const b of seg.children) b.classList.toggle('on', (b.dataset.v === 'two') === !!st.two);
          markPicked(); twoNote.hidden = !st.two; vsBox.hidden = !st.two;
        };
        seg.append(el('button', { type: 'button', 'data-v': 'one', text: 'One screen or window', onclick: () => set(false) }),
          el('button', { type: 'button', 'data-v': 'two', text: '⧉  Two windows, side by side', onclick: () => set(true) }));
        for (const b of seg.children) b.classList.toggle('on', (b.dataset.v === 'two') === !!st.two);
        return seg;
      })()),
    twoNote,
    grid,
    vsBox,
    el('div', { class: 'rec-opts' },
      el('div', { class: 'opt' }, sw('camera', 'Camera', async () => { if (st.camera) await api.askAccess('camera'); await fillDevices(); startPreviews(); }), el('div', { class: 'row' }, camSel), camPrev),
      el('div', { class: 'opt' }, sw('mic', 'Microphone', async () => { if (st.mic) await api.askAccess('microphone'); await fillDevices(); startPreviews(); }), el('div', { class: 'row' }, micSel), meter, perm,
        el('div', { class: 'row' }, el('label', { text: 'Input' }), chanSel),
        el('div', { class: 'row' }, el('label', { text: 'Sample rate' }), rateSel),
        el('div', { class: 'row' }, el('label', { text: 'Monitor' }), outSel)),
      sysBox,
      el('div', { class: 'opt' },
        el('div', { class: 'row' }, el('label', { text: 'Frame rate' }), fpsSel),
        el('div', { class: 'row' }, el('label', { text: 'Size' }), maxSel),
        sw('hide', 'Hide Reel while recording'),
        el('p', { class: 'note', text: 'Messed up a line? Clap three times (or press ⌥⇧⌘M / MARK on the floating panel) and say it again: the recording is split into takes, to keep or drop in ✂ TAKES. Pause and resume with PAUSE on the panel that floats at the bottom of the screen, ⌥⇧⌘2, or the Reel icon in the menu bar. Stop with STOP there, or ⇧⌘2.' })),
      el('div', { class: 'opt' },
        sw('clicks', 'Record clicks', null),
        el('p', { class: 'note', text: 'For click sounds and click effects. macOS asks once for Input Monitoring.' }),
        sw('pointerSeparate', 'Keep the pointer editable', null),
        el('p', { class: 'note', text: 'Records the pointer separately so you can hide, enlarge or restyle it later.' }),
        sw('keys', 'Record keystrokes', null),
        el('p', { class: 'note', text: 'Only for the on-screen keystroke display, kept inside this project. Passwords typed into password fields are never seen (macOS hides them).' }),
        (() => {
          const sel = el('select', {}, ...[[0, 'Never'], [1, '1 minute'], [5, '5 minutes'], [10, '10 minutes'], [15, '15 minutes'], [30, '30 minutes'], [60, '1 hour'], [120, '2 hours']].map(([v, t]) => el('option', { value: v, text: t, selected: Number(st.stopAfter) === v })));
          sel.addEventListener('change', () => { st.stopAfter = Number(sel.value); });
          return el('div', { class: 'row' }, el('label', { text: 'Stop after' }), sel);
        })()),
    ),
  );
  // (1.21) in a window of its own, like Settings: it moves anywhere on the screen, outside Reel's window too, and opens
  // where you left it. Named “ProtoArt Reel · …” so it's never offered as a window to record.
  const dlg = panelWindow('record', 'ProtoArt Reel · New recording', body, [
    { label: 'Cancel', onClick: c => c() },
    { label: 'Start recording', cls: 'hw amber', id: 'rec-start', onClick: async (c, btn) => {
      if (!st.source) { toast(sources.length ? 'Pick a screen or window first.' : 'Reel can’t see any screens yet: see the yellow note at the top of this window.', 6000); grid.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      if (st.two && !st.source2) { toast('Click a second window to record beside the first (or switch off “Two windows”).', 6000); return; }
      btn.disabled = true;
      if (st.sysMode === 'apps' && !st.apps.length) { toast('Tick at least one app, or choose All sound.'); btn.disabled = false; return; }
      localStorage.setItem('rec-settings', JSON.stringify({ ...st, label: undefined, source: null, source2: null, lastSource: { kind: st.source.kind, name: st.source.name, displayId: st.source.displayId || '' } }));
      stopPreviews();
      c();
      // a pause the Mac ended the screen capture in (it locked or slept): RESUME saves what was recorded and
      // carries straight on in a new part, placed right after it on the timeline
      for (let part = 1; ; part++) {
        let next;
        try { next = await record(app, st, part); } catch (e) {
          toast(`Recording failed: ${e.message}`, 6000);
          if (part > 1) await app.api.recCancel([]).catch(() => {}); // brings the editor back
          app.showWindowAfterFailure && app.showWindowAfterFailure();
          break;
        }
        if (next !== 'resume') break;
      }
    } },
  ], { width: 1120, height: 860, onClose: () => { stopPreviews(); if (meterCtx) { meterCtx.close(); meterCtx = null; } } });
  void dlg;

  // Screens first and on their own: a macOS permission prompt for the microphone or camera that nobody
  // has answered yet must not leave this window stuck on "Looking for screens…".
  const withTimeout = (p, ms, fallback) => Promise.race([p, new Promise(r => setTimeout(() => r(fallback), ms))]);
  (async () => {
    try {
      const asks = [];
      if (st.mic) asks.push(api.askAccess('microphone'));
      if (st.camera) asks.push(api.askAccess('camera'));
      const answered = await withTimeout(Promise.all(asks).then(() => true), 15000, false);
      if (!answered) toast('macOS is waiting for you to allow the microphone or camera: look for its window (it may be behind this one).', 8000);
      await fillDevices();
      startPreviews();
    } catch { /* fine */ }
  })();
  sources = await withTimeout(api.sources().catch(() => []), 10000, null);
  if (sources === null) {
    sources = [];
    grid.replaceChildren(el('div', { class: 'warn', style: { gridColumn: '1 / -1' } },
      'macOS didn’t answer when Reel asked for the list of screens. Usually that means Screen Recording permission is still waiting or belongs to an older build of Reel: open System Settings › Privacy & Security › Screen & System Audio Recording, remove ProtoArt Reel with −, quit and reopen Reel, and press Allow. ',
      el('button', { class: 'mini', text: 'Open settings', onclick: () => api.openPrivacy('screen') })));
    return;
  }
  grid.replaceChildren();
  // After every rebuild macOS treats Reel as a new app: Settings can still show it switched on while
  // the permission no longer applies, and then no screens come back. Say exactly how to fix that.
  const stale = () => el('div', { class: 'warn', style: { gridColumn: '1 / -1' } },
    'macOS isn’t letting Reel see the screen. This happens after Reel is rebuilt, even when Settings shows it switched on: open System Settings › Privacy & Security › Screen & System Audio Recording, select ProtoArt Reel, press − to remove it, then quit and reopen Reel and press Allow when macOS asks. ',
    el('button', { class: 'mini', text: 'Open settings', onclick: () => api.openPrivacy('screen') }));
  if (!sources.length) grid.append(stale());
  else if (!sources.some(x => x.thumbnail)) grid.append(stale()); // listed but blank pictures: same cause
  // what you recorded last time (the same screen, or the same app's window), else the first screen
  const last = st.lastSource;
  const wanted = last && (sources.find(x => x.kind === last.kind && x.name === last.name && (x.kind !== 'screen' || !last.displayId || x.displayId === last.displayId))
    || (last.kind === 'screen' && sources.find(x => x.kind === 'screen' && last.displayId && x.displayId === last.displayId)));
  for (const s of sources) {
    const card = el('div', { class: 'src', title: s.name },
      s.thumbnail ? el('img', { src: s.thumbnail }) : el('img'),
      el('div', {}, s.icon ? el('img', { src: s.icon }) : null, s.kind === 'screen' ? `🖥 ${s.name}` : s.name));
    card._src = s;
    card.addEventListener('click', () => pick(s));
    grid.append(card);
    if (!st.two && (wanted ? s === wanted : (!st.source && s.kind === 'screen'))) st.source = s;
  }
  // no screen in the list (only windows): pick the first thing so START works
  if (!st.two && !st.source && sources.length) st.source = sources[0];
  markPicked();
}

async function countdown(n) {
  const box = $('#countdown');
  box.classList.remove('hidden');
  for (let i = n; i > 0; i--) { box.textContent = String(i); await new Promise(r => setTimeout(r, 1000)); }
  box.classList.add('hidden');
}

/** One running recording. */
async function record(app, st, part = 1) {
  const api = app.api;
  await api.selectSource(st.source.id, st.system);
  const streams = [];
  let ids = null, going = false;
  // (1.12) the screen through macOS's own recorder (reel-capture) when that's chosen and this build has it; the
  // microphone, camera, apps and pointer are recorded as always, beside it
  // (1.23) two windows: both through macOS's recorder when this Mac has it (macOS 14 and up), each without the
  // pointer, so it isn't in both pictures: Reel draws it on the window it's over. Otherwise the usual recorder.
  const nativeOk = !!(await api.recNativeAvailable?.().catch(() => false));
  const native = st.source2 ? nativeOk && st.native2 !== false : !!st.native && nativeOk;
  let offEnded = null;
  let sizeWatch = 0, diskWatch = 0;
  const stopAll = () => { clearInterval(sizeWatch); clearInterval(diskWatch); offEnded?.(); streams.forEach(s => s.getTracks().forEach(t => t.stop())); };
  try {
    // ---- capture streams
    const [mw, mh] = MAX[st.max] || MAX['4k'];
    let screen = null, vtrack = null, pointerSeparate = !!st.pointerSeparate || (native && !!st.source2), sysTrack = null;
    if (!native) {
      // (two windows: both without the pointer, or it shows in both where they overlap; Reel draws it on the right one)
      screen = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: st.fps, max: st.fps }, cursor: st.pointerSeparate || st.source2 ? 'never' : 'always' }, audio: st.system });
      streams.push(screen);
      vtrack = screen.getVideoTracks()[0];
      if (!vtrack) throw new Error('No screen picture');
      const s0 = vtrack.getSettings();
      if (s0.width > mw || s0.height > mh) {
        const k = Math.min(mw / s0.width, mh / s0.height);
        await vtrack.applyConstraints({ width: Math.round(s0.width * k / 2) * 2, height: Math.round(s0.height * k / 2) * 2, frameRate: st.fps }).catch(() => {});
      }
      // keep the pointer out of the picture only if macOS really did (then Reel draws it, editable)
      pointerSeparate = (!!st.pointerSeparate || !!st.source2) && vtrack.getSettings().cursor === 'never';
      if ((st.pointerSeparate || st.source2) && !pointerSeparate) toast('This Mac records the pointer into the picture; pointer styles won’t be editable for this recording.', 6000);
      sysTrack = screen.getAudioTracks()[0] || null;
    }
    // (1.21) the second window: asked for the same way, then the first chosen again (the pointer track follows it)
    let screen2 = null, vtrack2 = null;
    if (st.source2 && !native) {
      await api.selectSource(st.source2.id, false);
      try {
        screen2 = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: st.fps, max: st.fps }, cursor: pointerSeparate ? 'never' : 'always' }, audio: false });
      } finally { await api.selectSource(st.source.id, st.system); }
      streams.push(screen2);
      vtrack2 = screen2.getVideoTracks()[0];
      if (!vtrack2) throw new Error('No picture from the second window');
      const s2 = vtrack2.getSettings();
      if (s2.width > mw || s2.height > mh) {
        const k = Math.min(mw / s2.width, mh / s2.height);
        await vtrack2.applyConstraints({ width: Math.round(s2.width * k / 2) * 2, height: Math.round(s2.height * k / 2) * 2, frameRate: st.fps }).catch(() => {});
      }
    }
    let cam = null, mic = null;
    if (st.camera) { cam = await navigator.mediaDevices.getUserMedia({ video: { deviceId: st.cameraId ? { exact: st.cameraId } : undefined, width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } } }); streams.push(cam); }
    if (st.mic) { mic = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: st.micId ? { exact: st.micId } : undefined, channelCount: { ideal: 2 }, echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); streams.push(mic); }

    const RATE = [44100, 48000, 96000].includes(Number(st.recRate)) ? Number(st.recRate) : 48000;
    const ctx = new AudioContext({ sampleRate: RATE });
    await ctx.audioWorklet.addModule('rec-worklet.js');
    const sink = ctx.createGain(); sink.gain.value = 0; sink.connect(ctx.destination);

    // ---- files
    const specs = [native ? { role: 'screen', format: 'native', fps: Number(st.fps) || 30, codec: st.codec === 'hevc' ? 'hevc' : 'h264', max: [mw, mh], cursor: !pointerSeparate } : { role: 'screen', format: 'mp4' }];
    if (screen2) specs.push({ role: 'screen2', format: 'mp4' });
    else if (native && st.source2) specs.push({ role: 'screen2', format: 'native', fps: Number(st.fps) || 30, codec: st.codec === 'hevc' ? 'hevc' : 'h264', max: [mw, mh], cursor: false });
    if (cam) specs.push({ role: 'camera', format: 'mp4' });
    // an interface like a Scarlett Solo is one stereo device: input 1 (the mic) on the left, input 2 on the
    // right. Recording just the chosen input as mono keeps a mic from sounding one-sided.
    const devCh = mic ? Math.min(2, mic.getAudioTracks()[0].getSettings().channelCount || 1) : 0;
    const micIn = devCh < 2 ? 'stereo' : (st.micInput || 'auto');
    const micCh = !mic ? 0 : micIn === 'stereo' ? devCh : 1; // auto: input 1, mono (a voice)
    if (mic) specs.push({ role: 'mic', format: 'wav', sampleRate: RATE, channels: micCh });
    // the Mac's sound: from the browser's capture, or (macOS's recorder) from reel-capture into the same WAV
    if (sysTrack || (native && st.system)) specs.push({ role: 'system', format: 'wav', sampleRate: RATE, channels: 2 });

    if (part > 1) toast(`Part ${part}: starting the screen capture again…`, 2500);
    await countdown(part > 1 ? 1 : (st.countdown || 3));
    if (st.hide) { await api.hideWindow(); await new Promise(r => setTimeout(r, 350)); }
    const apps = st.sysMode === 'apps' ? st.apps.map(k => ({ key: k, name: (st.appNames || {})[k] || k })) : [];
    const type = pickType();
    const vs = vtrack ? vtrack.getSettings() : {};
    // the captured window changing size mid-take can damage the screen picture (the take of 16 Nov at 4:41 PM came
    // out smeared): say so at once, while stopping and starting again costs only a moment
    let sizeWarned = false;
    if (vtrack) sizeWatch = setInterval(() => {
      const now = vtrack.readyState === 'live' ? vtrack.getSettings() : null;
      if (!now || sizeWarned || (Math.abs((now.width || 0) - (vs.width || 0)) < 2 && Math.abs((now.height || 0) - (vs.height || 0)) < 2)) return;
      sizeWarned = true;
      const msg = `The recorded window changed size (${vs.width}×${vs.height} → ${now.width}×${now.height}). That can damage the screen picture: if it was by accident, stop and record again.`;
      try { new Notification('ProtoArt Reel: window size changed while recording', { body: msg, silent: false }); } catch { /* no notices */ }
      toast(msg, 12000);
    }, 1000);
    // the screen picture can end on its own (window closed, display unplugged): it ends whichever take is running
    let endTake = null, screenLost = false, paused = false, carryOn = false;
    // the drive filling up (1.11): a recording that runs out of space is cut off mid-write and damaged. Reel watches
    // the free space, says how long is left once it's low, and stops and saves by itself before it runs out
    {
      const LOW = 5e9, STOP = 1.5e9, gb = b => (b / 1e9).toFixed(1);
      const seen = []; let told = false, stopped = false;
      const say = (title, msg) => { try { new Notification(`ProtoArt Reel: ${title}`, { body: msg, silent: false }); } catch { /* no notices */ } toast(msg, 15000); };
      const free0 = await app.api.recFree?.(app.token).catch(() => null);
      if (free0 != null && free0 < LOW) say('little disk space', `Only ${gb(free0)} GB free on the drive Reel records to. Reel stops and saves by itself if it gets down to ${gb(STOP)} GB; free some space to record longer.`), told = true;
      if (app.api.recFree) diskWatch = setInterval(async () => {
        if (stopped || paused) return;
        const free = await app.api.recFree(app.token).catch(() => null);
        if (free == null) return;
        const now = performance.now();
        seen.push([now, free]); while (seen.length > 12) seen.shift();
        const rate = seen.length > 2 ? (seen[0][1] - free) / ((now - seen[0][0]) / 60000) : 0; // bytes a minute
        const mins = rate > 1e6 ? Math.max(0, (free - STOP) / rate) : null;
        if (free < STOP) {
          stopped = true;
          say('recording stopped: the drive is full', `The drive Reel records to is nearly full (${gb(free)} GB left), so Reel stopped and saved the recording before it could be damaged. Free some space to record more.`);
          log(`stopped: drive nearly full (${gb(free)} GB)`); endTake?.('stop');
        } else if (free < LOW && !told) {
          told = true;
          say('the drive is filling up', `Only ${gb(free)} GB free on the drive Reel records to${mins != null ? `: about ${Math.max(1, Math.round(mins))} more minute${Math.round(mins) === 1 ? '' : 's'} of recording` : ''}. Reel stops and saves by itself before it runs out.`);
        }
      }, 10000);
    }
    const log = m => { try { api.recLog?.(m); } catch { /* fine */ } };
    // (1.21) two windows: one of them going (closed, minimised, its app quit) no longer ends the take; the other
    // carries on, and you're told. Both gone, or the only window: the take ends and is saved, as before.
    let oneGone = ''; const armedAt = performance.now();
    const windowEnded = which => () => {
      log(`picture ended: ${which}${oneGone ? ` (after ${oneGone})` : ''} at ${((performance.now() - armedAt) / 1000).toFixed(1)} s`);
      if (oneGone || !vtrack2) { screenEnded(); return; }
      oneGone = which;
      const nm = which === 'second' ? st.source2?.name : st.source?.name;
      toast(`macOS stopped recording “${nm || `the ${which} window`}” (it was closed, minimised or moved to another Space). The other window is still recording; its half will freeze from here. STOP when you’re ready.`, 12000);
    };
    const screenEnded = () => {
      if (screenLost) return;
      screenLost = true;
      if (paused) { toast('The Mac stopped the screen capture during the pause (it may have locked or slept). Everything recorded so far is safe. RESUME carries on in a new part, right after this one; STOP saves it.', 12000); return; }
      toast('The screen capture stopped, so the recording was ended and saved.', 8000);
      endTake?.('stop');
    };
    if (vtrack) vtrack.addEventListener('ended', windowEnded('first'), { once: true });
    if (vtrack2) vtrack2.addEventListener('ended', windowEnded('second'), { once: true });
    else offEnded = api.onRecNativeEnded?.(screenEnded) || null;
    let tBegin = 0, tTrack = 0, starts = {};
    // One take after another: RETAKE on the panel throws the current take away (its files are deleted) and starts
    // a fresh one with the same screen, camera and microphone, without going back to the editor.
    for (let take = 1; ; take++) {
      let begun;
      try { begun = await api.recBegin(app.token, specs, apps, { clicks: !!st.clicks, keys: !!st.keys, ...(st.source2 ? { second: st.source2.id } : {}), plan: recPlanOf(app, st) }); }
      catch (e) {
        // macOS's recorder couldn't start (permission, a window gone…): the usual recorder takes over at once
        if (!native || take > 1) throw e;
        stopAll(); ctx.close().catch(() => {});
        toast(`macOS’s own recorder couldn’t start (${String(e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')}), so Reel is recording the usual way.`, 9000);
        return record(app, { ...st, native: false, native2: false, countdown: 1 }, part);
      }
      tBegin = performance.now();
      const nat = begun.__native; delete begun.__native;
      ids = begun;
      starts = {};
      // macOS's recorder had its first frame a moment before answering; the pointer track began before it too
      tTrack = nat ? tBegin - nat.cursorLeadMs : tBegin;
      if (nat) { starts.screen = tBegin - nat.leadMs; if (ids.system != null) starts.system = starts.screen; }
      if (nat?.leadMs2 != null) starts.screen2 = tBegin - nat.leadMs2; // (1.23: the second window, by macOS too)
      const done = [], nodes = [];

      // ---- video recorders
      const recorders = [];
      const addVideo = (role, stream, bps) => {
        const mr = new MediaRecorder(new MediaStream(stream.getVideoTracks()), { mimeType: type.replace(/,mp4a.*$/, ''), videoBitsPerSecond: bps });
        let chain = Promise.resolve();
        const myIds = ids;
        mr.ondataavailable = e => { if (e.data && e.data.size) chain = chain.then(async () => api.recChunk(myIds[role], new Uint8Array(await e.data.arrayBuffer()))); };
        mr.onstart = () => { starts[role] = performance.now(); };
        done.push(new Promise(res => { mr.onstop = () => chain.then(res); }));
        recorders.push(mr);
      };
      if (!native) addVideo('screen', screen, Math.min(45e6, Math.max(6e6, (vs.width || 1920) * (vs.height || 1080) * (st.fps || 30) * 0.14)));
      if (screen2) { const v2 = vtrack2.getSettings(); addVideo('screen2', screen2, Math.min(45e6, Math.max(6e6, (v2.width || 1920) * (v2.height || 1080) * (st.fps || 30) * 0.14))); }
      if (cam) addVideo('camera', cam, 8e6);

      // ---- audio capture
      const workers = [], levelTimers = [];
      const addAudio = (role, track, ch, pick) => {
        let src = ctx.createMediaStreamSource(new MediaStream([track]));
        nodes.push(src);
        if (pick) { // one input of a stereo interface (0 = input 1, 1 = input 2) or both summed, as mono
          const split = ctx.createChannelSplitter(2), g = ctx.createGain();
          src.connect(split);
          if (pick === 'mix') { split.connect(g, 0); split.connect(g, 1); g.gain.value = 0.5; } else split.connect(g, pick === '2' ? 1 : 0);
          g.channelCount = 1; g.channelCountMode = 'explicit';
          nodes.push(split, g);
          src = g;
        }
        const node = new AudioWorkletNode(ctx, 'rec-capture', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: ch, channelCountMode: 'explicit', processorOptions: { channels: ch } });
        src.connect(node); node.connect(sink);
        nodes.push(node);
        let stopped;
        done.push(new Promise(r => { stopped = r; }));
        const myIds = ids;
        node.port.onmessage = e => {
          const m = e.data;
          if (m.started !== undefined) starts[role] = performance.now();
          if (m.data) api.recChunk(myIds[role], new Uint8Array(m.data.buffer));
          if (m.stopped) stopped();
        };
        workers.push(node);
        // the mic's level on the floating panel (1.15): its peak every 100 ms
        if (role === 'mic' && api.recLevel) {
          const an = ctx.createAnalyser(); an.fftSize = 2048; src.connect(an); nodes.push(an);
          const buf = new Float32Array(an.fftSize);
          const iv = setInterval(() => { if (ctx.state === 'closed') { clearInterval(iv); return; } an.getFloatTimeDomainData(buf); let pk = 0; for (const x of buf) pk = Math.max(pk, Math.abs(x)); api.recLevel(pk); }, 100);
          levelTimers.push(iv);
        }
      };
      if (mic) addAudio('mic', mic.getAudioTracks()[0], micCh, micCh === 1 && devCh === 2 ? (micIn === '2' ? '2' : micIn === 'mix' ? 'mix' : '1') : null);
      if (sysTrack) addAudio('system', sysTrack, 2);

      // ---- go
      for (const n of workers) n.port.postMessage('start');
      for (const r of recorders) r.start(1000);
      going = true; // from here on, what's been recorded is kept whatever happens (unless you press RETAKE)
      app.setRecording(true);
      if (take > 1) toast(`Take ${take}: recording.`, 2000);

      let timer = null, timerLeft = st.stopAfter > 0 ? st.stopAfter * 60000 : 0, timerFrom = 0;
      let busy = false;
      paused = false;
      const reason = await new Promise(resolve => {
        endTake = resolve;
        app.onStopRecording = () => { log('stopped: STOP pressed'); resolve('stop'); };
        app.onDiscardRecording = () => { if (!busy) resolve('retake'); };
        // recording timer: counts recorded time, so a pause doesn't eat into it
        const arm = () => { if (timerLeft > 0) { timerFrom = performance.now(); timer = setTimeout(() => { log('stopped: the recording timer ran out'); resolve('stop'); }, timerLeft); } };
        arm();
        // PAUSE / RESUME (the floating panel, ⌥⇧⌘2 or the menu-bar icon): every recorder pauses in the same
        // instant, so the files simply leave the pause out and stay in sync. Nothing is captured while paused.
        app.onPauseRecording = async () => {
          if (busy) return;
          busy = true;
          paused = !paused;
          if (paused) {
            for (const r of recorders) if (r.state === 'recording') r.pause();
            for (const n of workers) n.port.postMessage('pause');
            if (timer) { clearTimeout(timer); timer = null; timerLeft = Math.max(1000, timerLeft - (performance.now() - timerFrom)); }
          } else {
            // the picture is gone: save what was recorded, then start the capture again in a new part
            if (screenLost) { busy = false; carryOn = true; resolve('stop'); return; }
            for (const r of recorders) if (r.state === 'paused') r.resume();
            for (const n of workers) n.port.postMessage('resume');
            arm();
          }
          app.setRecordingPaused(paused);
          try { await api.recPause(paused); } catch { /* the recording carries on regardless */ }
          busy = false;
        };
      });
      clearTimeout(timer);
      endTake = null;
      app.onStopRecording = null;
      app.onPauseRecording = null;
      app.onDiscardRecording = null;
      for (const r of recorders) if (r.state !== 'inactive') r.stop();
      for (const iv of levelTimers) clearInterval(iv);
      for (const n of workers) n.port.postMessage('stop');
      await Promise.race([Promise.all(done), new Promise(r => setTimeout(r, 5000))]);
      for (const n of nodes) { try { n.disconnect(); } catch { /* already */ } }
      if (reason !== 'retake' || screenLost) break;
      // ---- RETAKE: this take's files are deleted; a new take starts after a short count on the panel
      const old = ids; ids = null; going = false;
      if (paused) app.setRecordingPaused(false);
      await api.recDiscard(Object.values(old), 3);
      await new Promise(r => setTimeout(r, 3000));
    }
    stopAll();
    ctx.close();
    app.setRecording(false);
    const first = Math.min(...Object.values(starts));
    const offsets = {};
    for (const [k, v] of Object.entries(starts)) offsets[k] = (v - first) / 1000;
    const mins = Math.round((performance.now() - tBegin) / 60000);
    toast(mins >= 5 ? `Saving your ${mins}-minute recording… it’ll be on the timeline in a moment.` : 'Finishing the recording…', 600000);
    const res = await api.recEnd(Object.values(ids), offsets, carryOn && !!st.hide); // carrying on: the editor stays hidden
    toast('Recording saved.', 2500);
    // pointer track starts when the files are opened; the screen picture a moment later
    const cursorOffset = ((starts.screen ?? first) - tTrack) / 1000, cursorOffset2 = ((starts.screen2 ?? first) - tTrack) / 1000;
    const versus = !!(st.source2 && st.vs);
    if (versus) app._versusNext = true; // (its own questions come next, not the takes panel)
    const recId = app.addRecording(res, { cursorOffset, cursorOffset2, appLead: (first - tTrack) / 1000, source: st.source, names: st.source2 ? [st.source.name, st.source2.name] : null, pointerSeparate, keys: !!st.keys, marks: res.marks || [], label: st.label ? (part > 1 ? `${st.label} (part ${part})` : st.label) : '' });
    if (!versus && recId && app.doc?.plan && (res.marks || []).length) partsFromMarks(app, recId, res.marks); // (1.23) a template's steps, one ⚔-free section each
    if (st.source2 && !st.vs && recId) setTimeout(() => toast('Two windows recorded. To turn it into a versus video (rounds, scoreboard, winner): ⌘F › Versus video.', 8000), 2600);
    if (versus && recId) import('./versus.js').then(v => v.openVersus(app, { recId, names: app.doc?.plan?.versus ? sidesOf2(app, st) : [st.source.name, st.source2.name], rounds: String(st.vsRounds || '').split('\n').map(x => x.trim()).filter(Boolean), colA: st.vsColA, colB: st.vsColB, winners: res.winners || [] }))
      .catch(e => toast(`Couldn’t open the versus questions: ${e.message}`, 6000)).finally(() => { app._versusNext = false; });
    // its microphone written down word for word while you're not working, so FILLER WORDS on it is instant (1.11)
    { const files = new Set((res.media || []).filter(r => !r.error && r.role === 'mic').map(r => r.file)); if (files.size) transcribeLater(app, app.doc.media.filter(m => files.has(m.file)).map(m => m.id)); }
    // a take whose picture came out damaged: said at once, loudly, while it's easy to record again
    const bad = (res.media || []).filter(r => r.damaged);
    if (bad.length) warnDamaged(app, bad);
    return carryOn ? 'resume' : 'done';
  } catch (e) {
    stopAll();
    app.setRecording(false);
    if (ids && going) {
      // the recording had started: never throw it away. Save what there is; if even that fails, keep the files.
      try {
        const res = await api.recEnd(Object.values(ids), {});
        if (res?.media?.some(r => !r.error)) { app.addRecording(res, { cursorOffset: 0, appLead: 0, marks: res.marks || [], label: st.label || '' }); toast(`The recording hit a problem (${e.message}), but everything recorded was saved.`, 9000); return; }
      } catch { /* fall through: the files stay in the project's media folder */ }
      toast(`The recording hit a problem (${e.message}). The recorded files were kept in the project's media folder.`, 10000);
      return;
    }
    await api.recCancel(ids ? Object.values(ids) : []).catch(() => {});
    throw e;
  }
}

// (1.23) THE PLAN ON THE PANEL: what the floating panel shows while you record. A versus take: its rounds and the two
// sides (who won each is picked there as you go). A project from a story template: its steps. MARK moves to the next.
const shortName = n => String(n || '').replace(/\s+\d{1,2}:\d{2}(\s*[AP]M)?$/i, '').replace(/^GitHub - [^/]+\//, '').trim().slice(0, 24);
/** The two sides' names: the ones you typed in the Versus story template, else the windows'. */
function sidesOf2(app, st) {
  const ps = app.doc?.plan?.versus ? app.doc.plan.sides || [] : [];
  return [ps[0] && ps[0] !== 'Left' ? ps[0] : shortName(st.source?.name) || 'Left', ps[1] && ps[1] !== 'Right' ? ps[1] : shortName(st.source2?.name) || 'Right'];
}
export function recPlanOf(app, st) {
  if (st.source2 && st.vs) {
    const parts = String(st.vsRounds || '').split('\n').map(x => x.trim()).filter(Boolean);
    return parts.length ? { title: 'Round', parts, versus: true, sides: sidesOf2(app, st) } : null;
  }
  const p = app.doc?.plan;
  if (!p || !Array.isArray(p.parts) || !p.parts.length) return null;
  // the steps not recorded yet (a second take carries on where the first stopped)
  const done = (app.doc.labels || []).filter(l => l.plan || l.part).length;
  const left = p.parts.slice(Math.min(done, p.parts.length - 1));
  return { title: p.title || 'Part', parts: left, versus: false };
}
/** A template project's take: each part between your MARKs becomes a section on the ruler, named for its step. */
export function __partsFromMarks(app, recId, marks) { return partsFromMarks(app, recId, marks); } // (for the tests)
function partsFromMarks(app, recId, marks) {
  const p = app.doc.plan, done = (app.doc.labels || []).filter(l => l.plan || l.part).length;
  app.commit(d => {
    const lab = (d.labels || []).find(l => l.recording === recId);
    if (!lab) return;
    const ts = [lab.t0, ...marks.map(ms => lab.t0 + ms / 1000).filter(t => t > lab.t0 + 0.5 && t < lab.t1 - 0.5), lab.t1];
    const cols = ['#4fc2c6', '#ffb02a', '#62c554', '#c58cf0', '#f0705f', '#5b8def'];
    for (let i = 0; i + 1 < ts.length; i++) {
      const k = done + i;
      d.labels.push({ id: 'lb' + Math.random().toString(36).slice(2, 10), t0: ts[i], t1: ts[i + 1], text: p.parts[k] || `${p.title || 'Part'} ${k + 1}`, color: cols[k % cols.length], plan: true });
    }
    d.labels = d.labels.filter(l => l !== lab).sort((a, b) => a.t0 - b.t0);
  });
}
