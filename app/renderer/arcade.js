// (1.23) THE ARCADE: the home screen's row of video styles, each its own cabinet (Versus, Tutorial, Product review,
// Documentary, Reaction). Slide along it (‹ ›, the arrow keys, a swipe or the scroll wheel); the one in the middle
// lights up and plays a little preview of its look on its screen. START (or a click on it) begins that kind of video:
// name its parts, then record them, with the recording panel showing which one you're on.
import { el } from './ui.js';
import { STORIES } from './lib/plans.js';

const LOOKS = {
  versus: { marquee: 'VERSUS', c1: '#ff2bd6', c2: '#18e6ff', body: '#1a0b2e', screen: 'vs', tag: 'Two apps, round by round' },
  tutorial: { marquee: 'TUTORIAL', c1: '#3ff2a0', c2: '#ffd23f', body: '#0c2a24', screen: 'steps', tag: 'Show how, step by step' },
  review: { marquee: 'REVIEW', c1: '#ff4d4d', c2: '#ffcc33', body: '#2a0d0d', screen: 'stars', tag: 'The good, the bad, the verdict' },
  documentary: { marquee: 'DOCUMENTARY', c1: '#ffb347', c2: '#f5e6c8', body: '#231a10', screen: 'film', tag: 'Chapters that tell a story' },
  reaction: { marquee: 'REACTION', c1: '#b36bff', c2: '#ff6bd5', body: '#1c0f2e', screen: 'react', tag: 'Watch it, react to it' },
};

function screenOf(kind) {
  switch (kind) {
    case 'vs': return el('div', { class: 'ac-scr ac-vs' },
      el('div', { class: 'ac-bars' }, el('i', { class: 'l' }), el('b', { text: 'VS' }), el('i', { class: 'r' })),
      el('div', { class: 'ac-fight' }, el('span', { class: 'p1', text: 'P1' }), el('span', { class: 'ko', text: 'K.O.!' }), el('span', { class: 'p2', text: 'P2' })));
    case 'steps': return el('div', { class: 'ac-scr ac-steps' }, ...[1, 2, 3].map(n => el('div', { class: 'ac-step', style: `--d:${n * 0.5}s` }, el('b', { text: String(n) }), el('i'))));
    case 'stars': return el('div', { class: 'ac-scr ac-stars' }, el('div', { class: 'ac-row' }, ...[1, 2, 3, 4, 5].map(n => el('span', { style: `--d:${n * 0.25}s`, text: '★' }))), el('div', { class: 'ac-verdict', text: 'VERDICT' }));
    case 'film': return el('div', { class: 'ac-scr ac-film' }, el('div', { class: 'ac-grain' }), el('div', { class: 'ac-chapter' }, el('small', { text: 'CHAPTER ONE' }), el('b', { text: 'The beginning' })));
    case 'react': return el('div', { class: 'ac-scr ac-react' }, el('div', { class: 'ac-clip' }), el('div', { class: 'ac-face', text: '!' }));
    default: return el('div', { class: 'ac-scr' });
  }
}

function objectOf(id, L) {
  const tag = el('div', { class: 'ac-tag', text: L.marquee });
  switch (id) {
    case 'documentary': // a film reel turning, its film running out below with the picture in its frames
      return [tag,
        el('div', { class: 'ac-reel' }, ...[0, 1, 2, 3, 4].map(k => el('i', { style: `--k:${k}` })), el('b')),
        el('div', { class: 'ac-strip' }, el('div', { class: 'ac-holes' }), el('div', { class: 'ac-frames' }, screenOf('film'), el('div', { class: 'ac-scr ac-film f2' }), el('div', { class: 'ac-scr ac-film f3' })), el('div', { class: 'ac-holes' }))];
    case 'tutorial': // a chalkboard on an easel
      return [tag, el('div', { class: 'ac-board' }, screenOf('steps'), el('div', { class: 'ac-chalk' })), el('div', { class: 'ac-easel' }, el('i'), el('i'), el('i'))];
    case 'review': // a product box, lid lifting, the stars coming out
      return [tag, el('div', { class: 'ac-box' }, el('div', { class: 'ac-lid' }), el('div', { class: 'ac-boxface' }, screenOf('stars')), el('div', { class: 'ac-ribbon' }))];
    case 'reaction': // an old TV on legs, a face popping up in the corner
      return [tag, el('div', { class: 'ac-tv' }, el('div', { class: 'ac-ant' }, el('i'), el('i')), el('div', { class: 'ac-tvbody' }, el('div', { class: 'ac-tvscr' }, screenOf('react')), el('div', { class: 'ac-knobs' }, el('i'), el('i'))), el('div', { class: 'ac-legs' }, el('i'), el('i')))];
    default: // versus: the arcade cabinet
      return [el('div', { class: 'ac-marquee' }, el('span', { text: L.marquee })),
        el('div', { class: 'ac-bezel' }, screenOf(L.screen)),
        el('div', { class: 'ac-panel' }, el('span', { class: 'ac-stick' }), el('span', { class: 'ac-btn b1' }), el('span', { class: 'ac-btn b2' }), el('span', { class: 'ac-btn b3' })),
        el('div', { class: 'ac-base' }, el('span', { class: 'ac-coin', text: 'START' }))];
  }
}

/** The row, built into `host`; `onStart(story)` when a style is picked. */
export function mountArcade(host, onStart) {
  let at = 0;
  const cabs = STORIES.map((sto, i) => {
    const L = LOOKS[sto.id] || LOOKS.versus;
    // each style is its own thing: an arcade cabinet, a film reel and strip, a chalkboard, a product box, a TV
    const cab = el('div', { class: `ac-cab ac-${sto.id}`, role: 'button', tabindex: '-1', 'data-style': sto.id, title: `${sto.name}: ${sto.sub}`,
      style: `--c1:${L.c1};--c2:${L.c2};--body:${L.body}`,
      onclick: () => (i === at ? onStart(sto) : go(i)) }, ...objectOf(sto.id, L));
    return cab;
  });
  const track = el('div', { class: 'ac-track' }, ...cabs);
  const title = el('b', { class: 'ac-name' }), sub = el('span', { class: 'ac-sub' });
  const start = el('button', { class: 'hw amber ac-start', type: 'button', text: '▶ START', onclick: () => onStart(STORIES[at]) });
  const prev = el('button', { class: 'ac-arrow', type: 'button', text: '‹', 'aria-label': 'The style before', onclick: () => go(at - 1) });
  const next = el('button', { class: 'ac-arrow', type: 'button', text: '›', 'aria-label': 'The next style', onclick: () => go(at + 1) });
  const dots = el('div', { class: 'ac-dots' }, ...STORIES.map((s, i) => el('button', { type: 'button', 'aria-label': s.name, onclick: () => go(i) })));
  const root = el('div', { class: 'arcade', tabindex: '0', 'aria-label': 'Pick a style of video' },
    el('div', { class: 'ac-head' }, el('span', { class: 'engr', text: 'Pick a style' }), el('small', { text: 'Turn it round, then START: Reel sets it up and walks you through recording it' })),
    el('div', { class: 'ac-stage' }, prev, el('div', { class: 'ac-window' }, track), next),
    el('div', { class: 'ac-foot' }, el('div', { class: 'ac-label' }, title, sub), dots, start));
  // (1.23) a merry-go-round: the styles go round in a ring, the one at the front big and lit, the others smaller and
  // dimmer as they go round behind it (they hide behind each other rather than sliding sideways). The ring turns the
  // short way round, so going from the last to the first turns one step on.
  const N = STORIES.length, R = 205, DEPTH = 0.42;
  let shown = 0, raf = 0;
  const place = a => cabs.forEach((c, k) => {
    const th = (k - a) * 2 * Math.PI / N, x = Math.sin(th) * R, z = Math.cos(th); // z: 1 at the front, −1 at the back
    const sc = 1 - (1 - z) / 2 * DEPTH, dim = 1 - (1 - z) / 2 * 0.75;
    c.style.transform = `translateX(${x.toFixed(1)}px) translateY(${((1 - z) * -14).toFixed(1)}px) scale(${sc.toFixed(3)})`;
    c.style.filter = `brightness(${dim.toFixed(3)}) blur(${((1 - z) * 0.9).toFixed(2)}px)`;
    c.style.zIndex = String(Math.round(z * 100) + 100);
    c.style.opacity = String(Math.max(0.35, 0.55 + z * 0.45));
  });
  const turnTo = target => {
    cancelAnimationFrame(raf);
    const from = shown, t0 = performance.now(), dur = 520;
    const ease = t => 1 - Math.pow(1 - t, 3);
    const step = now => { const t = Math.min(1, (now - t0) / dur); shown = from + (target - from) * ease(t); place(shown); if (t < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  };
  let target = 0;
  function go(i) {
    const was = at;
    at = (i + N) % N;
    let dlt = at - was; if (dlt > N / 2) dlt -= N; if (dlt < -N / 2) dlt += N; // the short way round
    target += (i === was ? 0 : dlt);
    cabs.forEach((c, k) => c.classList.toggle('on', k === at));
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { shown = target; place(shown); } else turnTo(target);
    [...dots.children].forEach((b, k) => b.classList.toggle('on', k === at));
    title.textContent = STORIES[at].name; sub.textContent = (LOOKS[STORIES[at].id] || {}).tag || STORIES[at].sub;
    root.dataset.style = STORIES[at].id;
  }
  root.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(at - 1); } else if (e.key === 'ArrowRight') { e.preventDefault(); go(at + 1); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onStart(STORIES[at]); }
  });
  // a swipe (two fingers sideways on a trackpad, or a drag)
  let acc = 0, lastWheel = 0;
  root.addEventListener('wheel', e => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    const now = performance.now(); if (now - lastWheel > 300) acc = 0; lastWheel = now;
    acc += e.deltaX; if (Math.abs(acc) > 60) { go(at + Math.sign(acc)); acc = 0; lastWheel = now + 250; }
  }, { passive: false });
  let x0 = null;
  track.addEventListener('pointerdown', e => { x0 = e.clientX; });
  window.addEventListener('pointerup', e => { if (x0 == null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 50) go(at - Math.sign(dx)); });
  place(0); go(0);
  // (1.23) folds away to one line, so your projects are in view (remembered)
  const fold = el('button', { class: 'ac-fold', type: 'button', 'aria-expanded': 'true', onclick: () => setFolded(!root.classList.contains('folded')) });
  const setFolded = f => { root.classList.toggle('folded', f); fold.textContent = f ? '▸ SHOW STYLES' : '▾ HIDE'; fold.setAttribute('aria-expanded', String(!f)); try { localStorage.setItem('reel.arcadeFolded', f ? '1' : ''); } catch { /* fine */ } };
  root.querySelector('.ac-head').append(fold);
  let was = false; try { was = localStorage.getItem('reel.arcadeFolded') === '1'; } catch { /* fine */ }
  setFolded(was);
  host.replaceChildren(root);
  return { go, get at() { return at; } };
}
