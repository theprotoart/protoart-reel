// (1.23) THE INSERTS' GRAPHICS: what ＋ INSERT puts in at the playhead, style by style. Tutorial: a tip or a warning,
// before/after, keys pressed, a checkpoint, the steps' progress bar, a "you did it" card. Review: a rating, the verdict
// stamp, pros and cons, a spec counting up, an unboxing, a price tag. Documentary: a date and place typed out, an archive
// photo, a quote, a year on a timeline, an interview name, travel on a map. Reaction: instant replay, a reaction
// stamp, a hot take, the hype meter. Any style: a sponsor card, a subscribe nudge, a countdown, a blooper stamp.
// Drawn in element units round the middle of their box; img(id) gives a picture put in a slot.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const eo = k => 1 - (1 - k) ** 3;
const eio = k => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
const back = k => { const c = 1.7; return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2; };
const IMPACT = 'Impact, "Arial Black", "Avenir Next Condensed", sans-serif', SANS = '"Avenir Next", "Helvetica Neue", Arial, sans-serif', SERIF = 'Georgia, "Times New Roman", serif';
const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); };
const inOut = (t, d, a = 0.3, b = 0.3) => eo(clamp(t / a, 0, 1)) * eio(clamp((d - t) / b, 0, 1));
function fit(ctx, s, x, y, maxW) { const m = /(\d+)px/.exec(ctx.font); let z = m ? +m[1] : 40; while (z > 12 && ctx.measureText(s).width > maxW) { z -= 2; ctx.font = ctx.font.replace(/\d+px/, z + 'px'); } ctx.fillText(s, x, y); }
function cover(ctx, pic, x, y, w, h, zoom = 1, px = 0, py = 0) {
  const iw = pic.naturalWidth || pic.videoWidth || pic.width, ih = pic.naturalHeight || pic.videoHeight || pic.height; if (!iw || !ih) return;
  const s = Math.max(w / iw, h / ih) * zoom; ctx.drawImage(pic, x + (w - iw * s) / 2 + px, y + (h - ih * s) / 2 + py, iw * s, ih * s);
}
const lines = s => String(s || '').split('\n').map(x => x.trim()).filter(Boolean);
function label(ctx, s, x, y, font, col, align = 'left') { ctx.font = font; ctx.fillStyle = col; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y); }
const lcg = seed => { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
function star(ctx, x, y, r, fill) { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
function stamp(ctx, text, t, col, size = 150, w = 900) {
  const k = clamp(t / 0.18, 0, 1), s = 1 + (1 - eo(k)) * 2.2;
  ctx.save(); ctx.rotate(-0.12); ctx.scale(s, s); ctx.globalAlpha *= k;
  ctx.lineWidth = 16; ctx.strokeStyle = col; rr(ctx, -w / 2, -size * 0.75, w, size * 1.5, 24); ctx.stroke();
  ctx.lineWidth = 5; rr(ctx, -w / 2 + 18, -size * 0.75 + 18, w - 36, size * 1.5 - 36, 14); ctx.stroke();
  ctx.font = `900 ${size}px ${IMPACT}`; ctx.fillStyle = col; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; fit(ctx, text, 0, 6, w - 80);
  // worn ink: a few holes in it
  const r = lcg(text.length * 7); ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 40; i++) { ctx.beginPath(); ctx.arc((r() - 0.5) * w, (r() - 0.5) * size * 1.4, 2 + r() * 6, 0, 7); ctx.fill(); }
  ctx.restore();
}

export const EXTRA_ELEMENTS = {
  // ---------------------------------------------------------------- tutorial
  tipNote: { name: 'Tip / warning', group: 'Tutorial', box: [760, 300], defaults: { tone: 'tip', head: 'PRO TIP', text: 'Hold ⇧ to keep the proportions', accent: '#ffd23f' },
    fields: [{ key: 'head', label: 'Heading' }, { key: 'text', label: 'What it says' }],
    draw(ctx, e, t, d) {
      const warn = e.tone === 'warn', k = inOut(t, d, 0.35, 0.3), r = clamp(t / 0.35, 0, 1);
      ctx.save(); ctx.globalAlpha *= k; ctx.translate(0, (1 - back(r)) * 60); ctx.rotate(warn ? 0 : -0.03);
      if (warn) { ctx.fillStyle = '#d8261c'; rr(ctx, -380, -130, 760, 260, 20); ctx.fill(); ctx.fillStyle = '#ffd23f'; for (let x = -380; x < 380; x += 60) { ctx.save(); ctx.beginPath(); ctx.rect(-380, -130, 760, 26); ctx.clip(); ctx.beginPath(); ctx.moveTo(x, -130); ctx.lineTo(x + 30, -130); ctx.lineTo(x + 4, -104); ctx.lineTo(x - 26, -104); ctx.fill(); ctx.restore(); } }
      else { ctx.fillStyle = '#ffe873'; ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 10; ctx.fillRect(-360, -130, 720, 260); ctx.shadowColor = 'transparent'; ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(-90, -150, 180, 40); }
      label(ctx, (warn ? '⚠ ' : '★ ') + String(e.head || (warn ? 'CAREFUL!' : 'PRO TIP')).toUpperCase(), -320, -64 + (warn ? 14 : 0), `900 46px ${IMPACT}`, warn ? '#ffffff' : '#7a4b00');
      ctx.font = `700 44px ${SANS}`; ctx.fillStyle = warn ? '#ffffff' : '#2a1a00'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; fit(ctx, String(e.text || ''), -320, 30 + (warn ? 10 : 0), 640);
      ctx.restore();
    } },
  beforeAfter: { name: 'Before / after', group: 'Tutorial', box: [1500, 860], defaults: { a: 'BEFORE', b: 'AFTER', accent: '#ffd23f' },
    fields: [{ key: 'a', label: 'Left label' }, { key: 'b', label: 'Right label' }], slots: [{ key: 'img1', label: 'Before' }, { key: 'img2', label: 'After' }],
    draw(ctx, e, t, d, img) {
      const k = inOut(t, d, 0.4, 0.4), A = img && img(e.img1), B = img && img(e.img2), W = 1400, H = 788;
      const wipe = 0.5 + Math.sin(clamp((t - 0.6) / Math.max(1, d - 1.4), 0, 1) * Math.PI * 2) * 0.38;
      ctx.save(); ctx.globalAlpha *= k; ctx.scale(0.9 + 0.1 * k, 0.9 + 0.1 * k);
      ctx.fillStyle = '#111'; rr(ctx, -W / 2 - 10, -H / 2 - 10, W + 20, H + 20, 24); ctx.fill();
      ctx.save(); rr(ctx, -W / 2, -H / 2, W, H, 16); ctx.clip();
      if (A) cover(ctx, A, -W / 2, -H / 2, W, H); else { ctx.fillStyle = '#3a3f4a'; ctx.fillRect(-W / 2, -H / 2, W, H); }
      ctx.save(); ctx.beginPath(); ctx.rect(-W / 2 + W * wipe, -H / 2, W, H); ctx.clip(); if (B) cover(ctx, B, -W / 2, -H / 2, W, H); else { ctx.fillStyle = '#5a6a3a'; ctx.fillRect(-W / 2, -H / 2, W, H); } ctx.restore();
      ctx.restore();
      const x = -W / 2 + W * wipe; ctx.fillStyle = '#fff'; ctx.fillRect(x - 4, -H / 2, 8, H); ctx.beginPath(); ctx.arc(x, 0, 38, 0, 7); ctx.fill();
      label(ctx, '◀ ▶', x, 2, `900 26px ${SANS}`, '#111', 'center');
      for (const [s, xx, al] of [[e.a, -W / 2 + 30, 'left'], [e.b, W / 2 - 30, 'right']]) { ctx.font = `900 48px ${IMPACT}`; const w = ctx.measureText(String(s)).width + 40; ctx.fillStyle = 'rgba(0,0,0,.7)'; rr(ctx, al === 'left' ? xx - 10 : xx - w + 10, -H / 2 + 24, w, 70, 12); ctx.fill(); label(ctx, String(s).toUpperCase(), xx + (al === 'left' ? 10 : -10), -H / 2 + 60, `900 48px ${IMPACT}`, e.accent, al); }
      ctx.restore();
    } },
  keycaps: { name: 'Keyboard shortcut', group: 'Tutorial', box: [1100, 260], defaults: { text: '⌘ ⇧ S', sub: 'Save a copy', accent: '#3ff2a0' }, fields: [{ key: 'text', label: 'Keys (space between)' }, { key: 'sub', label: 'What it does' }],
    draw(ctx, e, t, d) {
      const keys = String(e.text || '').split(/\s+|\+/).filter(Boolean).slice(0, 6), k = inOut(t, d, 0.3, 0.3);
      ctx.save(); ctx.globalAlpha *= k;
      ctx.font = `800 64px ${SANS}`; const ws = keys.map(s => Math.max(120, ctx.measureText(s).width + 70)), total = ws.reduce((a, b) => a + b, 0) + (keys.length - 1) * 50;
      let x = -total / 2;
      keys.forEach((s, i) => {
        const ki = clamp((t - 0.15 - i * 0.18) / 0.2, 0, 1), press = (t - 0.15 - i * 0.18) > 0.25 && (t - 0.15 - i * 0.18) < 0.45 ? 10 : 0, w = ws[i];
        ctx.save(); ctx.globalAlpha *= ki; ctx.translate(0, (1 - eo(ki)) * -40);
        ctx.fillStyle = '#1b1d22'; rr(ctx, x, -70 + 14, w, 130, 22); ctx.fill();
        ctx.fillStyle = '#f4f4f6'; rr(ctx, x, -70 + press, w, 124, 22); ctx.fill(); ctx.strokeStyle = '#c9cbd2'; ctx.lineWidth = 3; ctx.stroke();
        label(ctx, s, x + w / 2, -8 + press, `800 64px ${SANS}`, '#1b1d22', 'center'); ctx.restore();
        if (i < keys.length - 1) label(ctx, '+', x + w + 25, -6, `800 50px ${SANS}`, '#ffffff', 'center');
        x += w + 50;
      });
      if (e.sub) label(ctx, String(e.sub), 0, 105, `700 42px ${SANS}`, e.accent, 'center');
      ctx.restore();
    } },
  checkpoint: { name: 'Checkpoint', group: 'Tutorial', box: [900, 760], defaults: { text: 'You should now have this', accent: '#3ff2a0' }, fields: [{ key: 'text', label: 'What it says' }], slots: [{ key: 'img1', label: 'What it should look like' }],
    draw(ctx, e, t, d, img) {
      const k = inOut(t, d, 0.35, 0.3), pic = img && img(e.img1);
      ctx.save(); ctx.globalAlpha *= k; ctx.scale(0.85 + 0.15 * eo(clamp(t / 0.35, 0, 1)), 0.85 + 0.15 * eo(clamp(t / 0.35, 0, 1)));
      ctx.fillStyle = 'rgba(14,20,18,.94)'; rr(ctx, -440, -370, 880, 740, 30); ctx.fill(); ctx.strokeStyle = e.accent; ctx.lineWidth = 6; ctx.stroke();
      label(ctx, String(e.text || ''), 0, -315, `800 46px ${SANS}`, '#ffffff', 'center');
      ctx.save(); rr(ctx, -380, -260, 760, 560, 18); ctx.clip(); if (pic) cover(ctx, pic, -380, -260, 760, 560); else { ctx.fillStyle = '#26302c'; ctx.fillRect(-380, -260, 760, 560); } ctx.restore();
      if (t > 0.7) { ctx.save(); ctx.translate(250, 200); const s = clamp((t - 0.7) / 0.18, 0, 1); ctx.scale(1 + (1 - eo(s)) * 2, 1 + (1 - eo(s)) * 2); ctx.globalAlpha *= s;
        ctx.beginPath(); ctx.arc(0, 0, 110, 0, 7); ctx.fillStyle = e.accent; ctx.fill(); ctx.lineWidth = 22; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#04261b'; ctx.beginPath(); ctx.moveTo(-50, 0); ctx.lineTo(-12, 40); ctx.lineTo(55, -40); ctx.stroke(); ctx.restore(); }
      ctx.restore();
    } },
  stepProgress: { name: 'Steps progress bar', group: 'Tutorial', box: [1800, 80], hidden: true, defaults: { steps: [], accent: '#3ff2a0' },
    draw(ctx, e, t, d) {
      const st = Array.isArray(e.steps) ? e.steps : [], n = st.length; if (!n) return;
      let i = 0; for (let j = 0; j < n; j++) if (t >= st[j][0]) i = j;
      const span = j => [st[j][0], j + 1 < n ? st[j + 1][0] : d], [a, b] = span(i), f = (i + clamp((t - a) / Math.max(0.01, b - a), 0, 1)) / n;
      ctx.save(); ctx.globalAlpha *= eio(clamp(t / 0.4, 0, 1)) * eio(clamp((d - t) / 0.4, 0, 1));
      ctx.fillStyle = 'rgba(0,0,0,.55)'; rr(ctx, -900, -26, 1800, 52, 26); ctx.fill();
      ctx.fillStyle = e.accent; rr(ctx, -894, -20, Math.max(40, 1788 * f), 40, 20); ctx.fill();
      for (let j = 1; j < n; j++) { ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillRect(-900 + 1800 * j / n - 2, -20, 4, 40); }
      label(ctx, `STEP ${i + 1} OF ${n}`, -870, 2, `800 26px ${SANS}`, f > 0.12 ? '#04261b' : '#ffffff');
      ctx.restore();
    } },
  doneCard: { name: 'You did it!', group: 'Tutorial', box: [1920, 1080], defaults: { text: 'YOU DID IT!', sub: 'Show me yours in the comments', accent: '#3ff2a0' }, fields: [{ key: 'text', label: 'Heading' }, { key: 'sub', label: 'Under it' }], slots: [{ key: 'img1', label: 'The finished thing' }],
    draw(ctx, e, t, d, img, W = 1920, H = 1080) {
      const k = inOut(t, d, 0.4, 0.4), pic = img && img(e.img1);
      ctx.save(); ctx.globalAlpha *= k; ctx.fillStyle = 'rgba(8,14,12,.9)'; ctx.fillRect(-W / 2, -H / 2, W, H);
      if (pic) { ctx.save(); const s = clamp((t - 0.3) / 0.5, 0, 1); ctx.translate(0, 60); ctx.rotate(-0.03); ctx.scale(0.8 + 0.2 * eo(s), 0.8 + 0.2 * eo(s)); ctx.fillStyle = '#fff'; ctx.fillRect(-370, -270, 740, 600); ctx.save(); ctx.beginPath(); ctx.rect(-345, -245, 690, 480); ctx.clip(); cover(ctx, pic, -345, -245, 690, 480); ctx.restore(); ctx.restore(); }
      const r = lcg(3); for (let i = 0; i < 80; i++) { const x = (r() - 0.5) * W, y = -H / 2 + ((t * (0.3 + r() * 0.5) + r()) % 1) * H; ctx.fillStyle = ['#3ff2a0', '#ffd23f', '#ffffff', '#5b8def'][i % 4]; ctx.fillRect(x, y, 10, 16); }
      const s = clamp(t / 0.3, 0, 1); ctx.save(); ctx.translate(0, pic ? -380 : -40); ctx.scale(1 + (1 - eo(s)) * 1.5, 1 + (1 - eo(s)) * 1.5); label(ctx, String(e.text || ''), 0, 0, `900 140px ${IMPACT}`, e.accent, 'center'); ctx.restore();
      label(ctx, String(e.sub || ''), 0, pic ? 440 : 100, `700 48px ${SANS}`, '#ffffff', 'center');
      ctx.restore();
    } },
  // ---------------------------------------------------------------- review
  ratingMeter: { name: 'Rating', group: 'Review', box: [1000, 260], defaults: { text: 'Build quality', score: 8, max: 10, accent: '#ffcc33' }, fields: [{ key: 'text', label: 'What it rates' }, { key: 'score', label: 'Score' }, { key: 'max', label: 'Out of' }],
    draw(ctx, e, t, d) {
      const max = Math.max(1, Math.min(10, Number(e.max) || 10)), sc = clamp(Number(e.score) || 0, 0, max), k = inOut(t, d, 0.3, 0.3), f = eo(clamp((t - 0.3) / 0.9, 0, 1));
      ctx.save(); ctx.globalAlpha *= k; ctx.fillStyle = 'rgba(16,10,10,.9)'; rr(ctx, -500, -130, 1000, 260, 24); ctx.fill();
      label(ctx, String(e.text || '').toUpperCase(), -460, -70, `900 46px ${IMPACT}`, '#ffffff');
      const now = sc * f; label(ctx, `${(Math.round(now * 10) / 10).toFixed(max <= 5 ? 1 : 0)}/${max}`, 460, -70, `900 64px ${IMPACT}`, e.accent, 'right');
      if (max <= 5) for (let i = 0; i < max; i++) { const lit = clamp(now - i, 0, 1); star(ctx, -420 + i * 110, 40, 46, '#3a2a2a'); if (lit > 0) { ctx.save(); ctx.beginPath(); ctx.rect(-466 + i * 110, -10, 92 * lit, 100); ctx.clip(); star(ctx, -420 + i * 110, 40, 46, e.accent); ctx.restore(); } }
      else for (let i = 0; i < max; i++) { const lit = clamp(now - i, 0, 1), x = -460 + i * 92; ctx.fillStyle = '#3a2a2a'; rr(ctx, x, 10, 80, 60, 10); ctx.fill(); if (lit > 0) { ctx.fillStyle = i >= max * 0.7 ? '#3ff2a0' : i >= max * 0.4 ? e.accent : '#ff4d4d'; rr(ctx, x, 10, 80 * lit, 60, 10); ctx.fill(); } }
      ctx.restore();
    } },
  verdictStamp: { name: 'Verdict stamp', group: 'Review', box: [1300, 700], defaults: { text: 'BUY IT', sub: '', accent: '#3ff2a0' }, fields: [{ key: 'text', label: 'Verdict' }, { key: 'sub', label: 'Under it (the score)' }],
    draw(ctx, e, t, d) {
      const k = clamp((d - t) / 0.4, 0, 1); ctx.save(); ctx.globalAlpha *= k;
      ctx.fillStyle = `rgba(0,0,0,${0.55 * clamp(t / 0.2, 0, 1)})`; ctx.fillRect(-1000, -600, 2000, 1200);
      stamp(ctx, String(e.text || '').toUpperCase(), t, e.accent, 170, 1000);
      if (e.sub && t > 0.4) label(ctx, String(e.sub), 0, 230, `800 54px ${SANS}`, '#ffffff', 'center');
      ctx.restore();
    } },
  prosList: { name: 'Pros and cons (running)', group: 'Review', box: [640, 760], hidden: true, defaults: { items: [], accent: '#3ff2a0' },
    draw(ctx, e, t, d) {
      const items = (Array.isArray(e.items) ? e.items : []).filter(x => x.t <= t + 0.6).slice(-8), k = inOut(t, d, 0.3, 0.4);
      if (!items.length) return;
      ctx.save(); ctx.globalAlpha *= k; let y = -340;
      label(ctx, 'PROS & CONS', -300, y, `900 40px ${IMPACT}`, '#ffffff'); y += 64;
      for (const it of items) {
        const a = clamp((t - it.t) / 0.4, 0, 1), fly = 1 - eo(a);
        ctx.save(); ctx.globalAlpha *= a; ctx.translate(fly * -700, fly * 200); ctx.scale(1 + fly * 0.6, 1 + fly * 0.6);
        const col = it.pro ? '#2fbf71' : '#e8361a'; ctx.fillStyle = col; rr(ctx, -300, y - 34, 600, 68, 34); ctx.fill();
        label(ctx, it.pro ? '＋' : '−', -262, y + 1, `900 44px ${SANS}`, '#ffffff', 'center');
        ctx.font = `700 34px ${SANS}`; ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; fit(ctx, String(it.text || ''), -226, y + 2, 500);
        ctx.restore(); y += 84;
      }
      ctx.restore();
    } },
  specCount: { name: 'Spec card', group: 'Review', box: [800, 360], defaults: { text: 'BATTERY', value: '18', unit: 'hours', accent: '#ffcc33' }, fields: [{ key: 'text', label: 'What it is' }, { key: 'value', label: 'Number' }, { key: 'unit', label: 'Unit' }],
    draw(ctx, e, t, d) {
      const k = inOut(t, d, 0.3, 0.3), v = parseFloat(String(e.value).replace(/[^\d.]/g, '')) || 0, f = eo(clamp((t - 0.2) / 1, 0, 1)), dec = (String(e.value).split('.')[1] || '').length;
      const pre = String(e.value).match(/^[^\d]*/)[0];
      ctx.save(); ctx.globalAlpha *= k; ctx.fillStyle = 'rgba(16,10,10,.9)'; rr(ctx, -400, -180, 800, 360, 28); ctx.fill(); ctx.strokeStyle = e.accent; ctx.lineWidth = 5; ctx.stroke();
      label(ctx, String(e.text || '').toUpperCase(), 0, -110, `900 44px ${IMPACT}`, e.accent, 'center');
      label(ctx, pre + (v * f).toFixed(dec), 0, 10, `900 150px ${IMPACT}`, '#ffffff', 'center');
      label(ctx, String(e.unit || ''), 0, 120, `700 42px ${SANS}`, '#d9d2c4', 'center');
      ctx.restore();
    } },
  unboxing: { name: 'Unboxing', group: 'Review', box: [900, 800], defaults: { text: 'TA-DA!', accent: '#ffcc33' }, fields: [{ key: 'text', label: 'Word' }], slots: [{ key: 'img1', label: 'What comes out' }],
    draw(ctx, e, t, d, img) {
      const k = clamp((d - t) / 0.35, 0, 1), lid = eo(clamp((t - 0.3) / 0.4, 0, 1)), up = eo(clamp((t - 0.6) / 0.5, 0, 1)), pic = img && img(e.img1);
      ctx.save(); ctx.globalAlpha *= k * clamp(t / 0.2, 0, 1);
      // rays as it opens
      if (up > 0) { ctx.save(); ctx.globalAlpha *= up * 0.6; for (let i = 0; i < 14; i++) { ctx.rotate(Math.PI / 7); ctx.fillStyle = 'rgba(255,230,140,.5)'; ctx.beginPath(); ctx.moveTo(0, 100); ctx.lineTo(-40, -600); ctx.lineTo(40, -600); ctx.fill(); } ctx.restore(); }
      if (pic && up > 0) { ctx.save(); ctx.translate(0, 120 - up * 300); ctx.scale(0.5 + 0.5 * up, 0.5 + 0.5 * up); ctx.save(); rr(ctx, -220, -170, 440, 340, 20); ctx.clip(); cover(ctx, pic, -220, -170, 440, 340); ctx.restore(); ctx.restore(); }
      ctx.fillStyle = '#b5762c'; ctx.fillRect(-300, 100, 600, 280); ctx.fillStyle = '#8f5a1e'; ctx.fillRect(-300, 100, 600, 40); ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(-30, 100, 60, 280);
      ctx.save(); ctx.translate(-300, 100); ctx.rotate(-lid * 1.9); ctx.fillStyle = '#c98a3a'; ctx.fillRect(0, -14, 300, 28); ctx.restore();
      ctx.save(); ctx.translate(300, 100); ctx.rotate(lid * 1.9); ctx.fillStyle = '#c98a3a'; ctx.fillRect(-300, -14, 300, 28); ctx.restore();
      if (t > 0.9) { const s = clamp((t - 0.9) / 0.2, 0, 1); ctx.save(); ctx.translate(0, -330); ctx.rotate(-0.08); ctx.scale(0.4 + 0.6 * back(s), 0.4 + 0.6 * back(s)); label(ctx, String(e.text || ''), 0, 0, `900 130px ${IMPACT}`, e.accent, 'center'); ctx.restore(); }
      ctx.restore();
    } },
  priceTag: { name: 'Price tag', group: 'Review', box: [700, 500], defaults: { text: '$129', was: '$199', accent: '#ff4d4d' }, fields: [{ key: 'text', label: 'Price' }, { key: 'was', label: 'Was (on sale)' }],
    draw(ctx, e, t, d) {
      const k = inOut(t, d, 0.2, 0.3), sw = Math.sin(t * 6) * 0.25 * Math.exp(-t * 2);
      ctx.save(); ctx.globalAlpha *= k; ctx.translate(0, -200); ctx.rotate(sw + 0.08);
      ctx.strokeStyle = '#ddd'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, -60); ctx.lineTo(0, 30); ctx.stroke();
      ctx.fillStyle = '#fff6e0'; ctx.beginPath(); ctx.moveTo(-60, 30); ctx.lineTo(60, 30); ctx.lineTo(240, 130); ctx.lineTo(240, 420); ctx.lineTo(-240, 420); ctx.lineTo(-240, 130); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#c9b58a'; ctx.lineWidth = 4; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 90, 18, 0, 7); ctx.fillStyle = '#333'; ctx.fill();
      label(ctx, String(e.text || ''), 0, 270, `900 120px ${IMPACT}`, '#1a1a1a', 'center');
      if (e.was) { label(ctx, String(e.was), 0, 170, `800 54px ${SANS}`, '#888', 'center'); const sk = clamp((t - 0.6) / 0.25, 0, 1); if (sk > 0) { ctx.strokeStyle = e.accent; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(-90, 190); ctx.lineTo(-90 + 180 * sk, 150); ctx.stroke(); }
        if (t > 0.9) { ctx.save(); ctx.translate(170, 380); ctx.rotate(-0.3); ctx.fillStyle = e.accent; ctx.beginPath(); ctx.arc(0, 0, 80, 0, 7); ctx.fill(); label(ctx, 'SALE', 0, 2, `900 44px ${IMPACT}`, '#fff', 'center'); ctx.restore(); } }
      ctx.restore();
    } },
  // ---------------------------------------------------------------- documentary
  dateType: { name: 'Date and place', group: 'Documentary', box: [1400, 200], defaults: { text: 'March 2024 — Los Angeles', accent: '#ffb347' }, fields: [{ key: 'text', label: 'Date and place' }],
    draw(ctx, e, t, d) {
      const s = String(e.text || ''), n = Math.floor(clamp((t - 0.2) / 1.4, 0, 1) * s.length), k = eio(clamp((d - t) / 0.4, 0, 1));
      ctx.save(); ctx.globalAlpha *= k; ctx.font = `600 56px "Courier New", Courier, monospace`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#f5e6c8';
      const shown = s.slice(0, n), w = ctx.measureText(s).width; ctx.fillText(shown, -w / 2, 0);
      if (Math.floor(t * 2.5) % 2 === 0) { ctx.fillStyle = e.accent; ctx.fillRect(-w / 2 + ctx.measureText(shown).width + 6, -30, 26, 60); }
      ctx.restore();
    } },
  archivePhoto: { name: 'Archive photo', group: 'Documentary', box: [1500, 1000], defaults: { text: '', accent: '#ffb347' }, fields: [{ key: 'text', label: 'Caption' }], slots: [{ key: 'img1', label: 'The photo' }],
    draw(ctx, e, t, d, img) {
      const k = inOut(t, d, 0.6, 0.6), pic = img && img(e.img1), z = 1 + 0.12 * (t / Math.max(1, d)), W = 1300, H = 820;
      ctx.save(); ctx.globalAlpha *= k; ctx.rotate(-0.015);
      ctx.fillStyle = '#efe6d2'; ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 40; ctx.fillRect(-W / 2 - 40, -H / 2 - 40, W + 80, H + (e.text ? 150 : 80)); ctx.shadowColor = 'transparent';
      ctx.save(); ctx.beginPath(); ctx.rect(-W / 2, -H / 2, W, H); ctx.clip();
      try { ctx.filter = 'sepia(.55) contrast(1.05)'; } catch { /* fine */ }
      if (pic) cover(ctx, pic, -W / 2, -H / 2, W, H, z, -40 * t / Math.max(1, d), -20 * t / Math.max(1, d)); else { ctx.fillStyle = '#6b5a40'; ctx.fillRect(-W / 2, -H / 2, W, H); }
      ctx.filter = 'none'; const r = lcg(Math.floor(t * 12)); ctx.fillStyle = 'rgba(255,255,255,.08)'; for (let i = 0; i < 120; i++) ctx.fillRect((r() - 0.5) * W, (r() - 0.5) * H, 2, 2 + r() * 30);
      ctx.restore();
      if (e.text) { ctx.font = `italic 44px ${SERIF}`; ctx.fillStyle = '#3a2e1c'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; fit(ctx, String(e.text), 0, H / 2 + 50, W); }
      ctx.restore();
    } },
  quoteCard: { name: 'Quote', group: 'Documentary', box: [1500, 700], defaults: { text: 'The best tools are the ones you forget you’re using.', sub: 'A friend of the show', accent: '#ffb347' }, fields: [{ key: 'text', label: 'Quote' }, { key: 'sub', label: 'Who said it' }],
    draw(ctx, e, t, d) {
      const k = inOut(t, d, 0.6, 0.5); ctx.save(); ctx.globalAlpha *= k;
      label(ctx, '“', -640, -200, `160px ${SERIF}`, e.accent);
      const words = String(e.text || '').split(/\s+/); ctx.font = `italic 64px ${SERIF}`; const ls = []; let cur = '';
      for (const w of words) { const tr = cur ? cur + ' ' + w : w; if (ctx.measureText(tr).width > 1200 && cur) { ls.push(cur); cur = w; } else cur = tr; } if (cur) ls.push(cur);
      ls.slice(0, 5).forEach((l, i) => { ctx.save(); ctx.globalAlpha *= clamp((t - 0.3 - i * 0.25) / 0.5, 0, 1); label(ctx, l, -560, -120 + i * 86, `italic 64px ${SERIF}`, '#f5e6c8'); ctx.restore(); });
      ctx.save(); ctx.globalAlpha *= clamp((t - 0.8 - ls.length * 0.25) / 0.5, 0, 1); ctx.fillStyle = e.accent; ctx.fillRect(-560, -120 + Math.min(5, ls.length) * 86 + 10, 80, 4); label(ctx, String(e.sub || ''), -460, -120 + Math.min(5, ls.length) * 86 + 12, `600 40px ${SANS}`, e.accent); ctx.restore();
      ctx.restore();
    } },
  yearLine: { name: 'Timeline year', group: 'Documentary', box: [1800, 360], defaults: { text: '2024', from: '2019', sub: 'The first version ships', accent: '#ffb347' }, fields: [{ key: 'from', label: 'From year' }, { key: 'text', label: 'To year' }, { key: 'sub', label: 'What happened' }],
    draw(ctx, e, t, d) {
      const k = inOut(t, d, 0.4, 0.4), a = parseInt(e.from, 10), b = parseInt(e.text, 10), mv = eio(clamp((t - 0.3) / 1, 0, 1));
      ctx.save(); ctx.globalAlpha *= k; ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(-900, -180, 1800, 360);
      ctx.strokeStyle = '#f5e6c8'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-850, 40); ctx.lineTo(850, 40); ctx.stroke();
      if (Number.isFinite(a) && Number.isFinite(b) && b !== a) {
        const n = Math.abs(b - a), step = 1700 / Math.max(4, n + 2);
        for (let i = -1; i <= n + 1; i++) { const x = -850 + step + i * step - mv * n * step + 0; if (x < -850 || x > 850) continue; ctx.fillStyle = '#f5e6c8'; ctx.fillRect(x - 2, 24, 4, 32); label(ctx, String(a + Math.sign(b - a) * i), x, 90, `600 30px ${SANS}`, '#cbbd9e', 'center'); }
      }
      ctx.beginPath(); ctx.arc(-850 + (Number.isFinite(a) ? 1700 / Math.max(4, Math.abs(b - a) + 2) : 850), 40, 18, 0, 7); ctx.fillStyle = e.accent; ctx.fill();
      label(ctx, String(e.text || ''), -850 + (Number.isFinite(a) ? 1700 / Math.max(4, Math.abs(b - a) + 2) : 850) - 20, -60, `italic 700 96px ${SERIF}`, e.accent);
      ctx.save(); ctx.globalAlpha *= clamp((t - 1.2) / 0.4, 0, 1); label(ctx, String(e.sub || ''), 120, -60, `600 44px ${SANS}`, '#f5e6c8'); ctx.restore();
      ctx.restore();
    } },
  interviewName: { name: 'Interview name', group: 'Documentary', box: [1200, 220], defaults: { text: 'Alex Rivera', sub: 'Founder, ProtoArt', accent: '#ffb347' }, fields: [{ key: 'text', label: 'Name' }, { key: 'sub', label: 'Who they are' }],
    draw(ctx, e, t, d) {
      const k = eio(clamp(t / 0.6, 0, 1)) * eio(clamp((d - t) / 0.5, 0, 1)), w = eo(clamp(t / 0.7, 0, 1));
      ctx.save(); ctx.globalAlpha *= k; ctx.fillStyle = e.accent; ctx.fillRect(-560, -70, 6, 150);
      ctx.save(); ctx.beginPath(); ctx.rect(-550, -100, 1100 * w, 220); ctx.clip();
      label(ctx, String(e.text || ''), -520, -18, `italic 600 72px ${SERIF}`, '#f5e6c8'); label(ctx, String(e.sub || '').toUpperCase().split('').join(' '), -520, 50, `600 26px ${SANS}`, e.accent);
      ctx.restore(); ctx.restore();
    } },
  mapTravel: { name: 'Map travel', group: 'Documentary', box: [1700, 960], defaults: { a: 'Los Angeles', b: 'Tokyo', accent: '#ffb347', icon: 'plane' }, fields: [{ key: 'a', label: 'From' }, { key: 'b', label: 'To' }],
    draw(ctx, e, t, d) {
      const k = inOut(t, d, 0.5, 0.5), f = eio(clamp((t - 0.6) / Math.max(1, d - 1.6), 0, 1));
      ctx.save(); ctx.globalAlpha *= k;
      // an old map: parchment, a grid, coast-like blobs (its own drawing, not a real map)
      ctx.fillStyle = '#e9dcbc'; rr(ctx, -820, -440, 1640, 880, 20); ctx.fill();
      ctx.strokeStyle = 'rgba(120,90,50,.18)'; ctx.lineWidth = 2; for (let x = -800; x <= 800; x += 100) { ctx.beginPath(); ctx.moveTo(x, -430); ctx.lineTo(x, 430); ctx.stroke(); } for (let y = -400; y <= 400; y += 100) { ctx.beginPath(); ctx.moveTo(-810, y); ctx.lineTo(810, y); ctx.stroke(); }
      const r = lcg(9); ctx.fillStyle = 'rgba(150,120,70,.35)'; for (let i = 0; i < 6; i++) { ctx.beginPath(); const cx = (r() - 0.5) * 1300, cy = (r() - 0.5) * 600; for (let j = 0; j <= 12; j++) { const a = j / 12 * Math.PI * 2, q = 120 + r() * 120; ctx.lineTo(cx + Math.cos(a) * q * 1.4, cy + Math.sin(a) * q); } ctx.fill(); }
      const A = [-560, 120], B = [560, -100], C = [0, -380], pt = s => [(1 - s) ** 2 * A[0] + 2 * (1 - s) * s * C[0] + s * s * B[0], (1 - s) ** 2 * A[1] + 2 * (1 - s) * s * C[1] + s * s * B[1]];
      ctx.setLineDash([18, 16]); ctx.strokeStyle = '#a3311f'; ctx.lineWidth = 7; ctx.beginPath(); for (let s = 0; s <= f; s += 0.01) { const [x, y] = pt(s); ctx.lineTo(x, y); } ctx.stroke(); ctx.setLineDash([]);
      for (const [p, n] of [[A, e.a], [B, e.b]]) { ctx.beginPath(); ctx.arc(p[0], p[1], 16, 0, 7); ctx.fillStyle = '#a3311f'; ctx.fill(); label(ctx, String(n || ''), p[0], p[1] + 54, `italic 700 46px ${SERIF}`, '#3a2e1c', 'center'); }
      const [px, py] = pt(f), [qx, qy] = pt(Math.min(1, f + 0.01)); ctx.save(); ctx.translate(px, py); ctx.rotate(Math.atan2(qy - py, qx - px));
      ctx.fillStyle = '#1f2a3a'; ctx.beginPath(); ctx.moveTo(40, 0); ctx.lineTo(-30, -10); ctx.lineTo(-30, 10); ctx.closePath(); ctx.fill(); ctx.fillRect(-10, -34, 14, 68); ctx.fillRect(-34, -14, 8, 28); ctx.restore();
      ctx.restore();
    } },
  // ---------------------------------------------------------------- reaction
  replayTag: { name: 'Instant replay', group: 'Reaction', box: [1920, 1080], hidden: true, defaults: { accent: '#ff6bd5' },
    draw(ctx, e, t, d, _img, W = 1920, H = 1080) {
      const k = clamp(t / 0.15, 0, 1) * clamp((d - t) / 0.2, 0, 1);
      ctx.save(); ctx.globalAlpha *= k;
      ctx.strokeStyle = e.accent; ctx.lineWidth = 14; ctx.strokeRect(-W / 2 + 7, -H / 2 + 7, W - 14, H - 14);
      ctx.fillStyle = 'rgba(0,0,0,.6)'; rr(ctx, -W / 2 + 50, -H / 2 + 50, 560, 100, 16); ctx.fill();
      if (Math.floor(t * 2) % 2 === 0) { ctx.beginPath(); ctx.arc(-W / 2 + 100, -H / 2 + 100, 18, 0, 7); ctx.fillStyle = '#ff3030'; ctx.fill(); }
      label(ctx, 'INSTANT REPLAY', -W / 2 + 140, -H / 2 + 102, `900 52px ${IMPACT}`, '#ffffff');
      label(ctx, '0.5×', W / 2 - 60, H / 2 - 60, `900 60px ${IMPACT}`, e.accent, 'right');
      ctx.restore();
    } },
  reactStamp: { name: 'Reaction stamp', group: 'Reaction', box: [600, 600], defaults: { face: 'shocked', text: '', accent: '#ffd23f' }, fields: [{ key: 'text', label: 'Word under it' }],
    draw(ctx, e, t, d) {
      const s = clamp(t / 0.25, 0, 1), k = clamp((d - t) / 0.25, 0, 1), wob = Math.sin(t * 18) * 0.06 * Math.exp(-t * 3);
      ctx.save(); ctx.globalAlpha *= k; ctx.rotate(wob); ctx.scale(back(s), back(s));
      // a face of its own: a round yellow face, its expression by e.face
      ctx.beginPath(); ctx.arc(0, -20, 210, 0, 7); ctx.fillStyle = e.face === 'mind' ? '#ffb347' : '#ffd23f'; ctx.fill(); ctx.lineWidth = 12; ctx.strokeStyle = '#3a2400'; ctx.stroke();
      ctx.fillStyle = '#3a2400';
      if (e.face === 'laugh') { for (const x of [-80, 80]) { ctx.beginPath(); ctx.lineWidth = 14; ctx.arc(x, -70, 34, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); } ctx.beginPath(); ctx.arc(0, 20, 120, 0, Math.PI); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#5bc8ff'; for (const x of [-150, 150]) { ctx.beginPath(); ctx.ellipse(x, -20 + ((t * 300) % 120), 18, 28, 0, 0, 7); ctx.fill(); } }
      else if (e.face === 'mind') { for (const x of [-80, 80]) { ctx.beginPath(); ctx.arc(x, -40, 26, 0, 7); ctx.fill(); } ctx.beginPath(); ctx.ellipse(0, 80, 50, 34, 0, 0, 7); ctx.fill();
        const b = clamp((t - 0.3) / 0.4, 0, 1); if (b > 0) { const r = lcg(4); for (let i = 0; i < 14; i++) { const a = -Math.PI / 2 + (r() - 0.5) * 2.2, q = 200 + b * (120 + r() * 160); ctx.fillStyle = ['#ff6b3d', '#ffd23f', '#fff'][i % 3]; ctx.beginPath(); ctx.arc(Math.cos(a) * q, -150 + Math.sin(a) * q * 0.6, 20 * (1 - b * 0.4), 0, 7); ctx.fill(); } } }
      else { for (const x of [-80, 80]) { ctx.beginPath(); ctx.arc(x, -60, 44, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(x, -60, 16, 0, 7); ctx.fillStyle = '#3a2400'; ctx.fill(); } ctx.beginPath(); ctx.ellipse(0, 90, 50, 70, 0, 0, 7); ctx.fill(); }
      if (e.text) label(ctx, String(e.text).toUpperCase(), 0, 260, `900 70px ${IMPACT}`, e.accent, 'center');
      ctx.restore();
    } },
  hotTake: { name: 'Hot take', group: 'Reaction', box: [1500, 300], defaults: { text: 'This changes everything', accent: '#ff5a1f' }, fields: [{ key: 'text', label: 'Your take' }],
    draw(ctx, e, t, d) {
      const k = inOut(t, d, 0.25, 0.3), x = (1 - eo(clamp(t / 0.3, 0, 1))) * -1600;
      ctx.save(); ctx.globalAlpha *= k; ctx.translate(x, 0); ctx.transform(1, 0, -0.15, 1, 0, 0);
      // flames along the top (its own drawing)
      const r = lcg(2); for (let i = 0; i < 40; i++) { const fx = -700 + i * 36, h = 60 + Math.abs(Math.sin(t * 8 + i)) * 70 + r() * 30; ctx.fillStyle = i % 2 ? '#ffb000' : '#ff5a1f'; ctx.beginPath(); ctx.moveTo(fx - 22, -70); ctx.quadraticCurveTo(fx, -70 - h, fx + 22, -70); ctx.fill(); }
      ctx.fillStyle = '#1a0800'; ctx.fillRect(-720, -80, 1440, 200); ctx.fillStyle = e.accent; ctx.fillRect(-720, -80, 260, 200);
      label(ctx, '🔥', -590, 20, `90px ${SANS}`, '#fff', 'center');
      label(ctx, 'HOT TAKE', -430, -30, `900 40px ${IMPACT}`, e.accent); ctx.font = `900 64px ${IMPACT}`; ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; fit(ctx, String(e.text || '').toUpperCase(), -430, 40, 1100);
      ctx.restore();
    } },
  hypeMeter: { name: 'Hype meter', group: 'Reaction', box: [160, 900], hidden: true, defaults: { marks: [], accent: '#ff6bd5' },
    draw(ctx, e, t, d) {
      const m = Array.isArray(e.marks) ? e.marks : [], n = Math.max(1, m.length), got = m.filter(x => x <= t).length;
      const last = m.filter(x => x <= t).pop() ?? -9, pop = Math.exp(-(t - last) * 4);
      const lvl = clamp(got / n, 0, 1), k = eio(clamp(t / 0.5, 0, 1)) * eio(clamp((d - t) / 0.5, 0, 1));
      ctx.save(); ctx.globalAlpha *= k; ctx.scale(1 + pop * 0.12, 1 + pop * 0.12);
      ctx.fillStyle = 'rgba(0,0,0,.6)'; rr(ctx, -60, -420, 120, 840, 60); ctx.fill();
      const g = ctx.createLinearGradient(0, 400, 0, -400); g.addColorStop(0, '#3ff2a0'); g.addColorStop(0.5, '#ffd23f'); g.addColorStop(1, '#ff3030');
      ctx.fillStyle = g; rr(ctx, -44, 404 - 808 * lvl, 88, Math.max(10, 808 * lvl), 44); ctx.fill();
      label(ctx, lvl >= 1 ? 'MAX!' : 'HYPE', 0, -470, `900 44px ${IMPACT}`, lvl >= 1 && Math.floor(t * 6) % 2 ? '#ff3030' : '#ffffff', 'center');
      ctx.restore();
    } },
  // ---------------------------------------------------------------- any style
  sponsorCard: { name: 'Sponsor spot', group: 'Extras', box: [1000, 280], defaults: { text: 'Your sponsor', sub: 'This video is sponsored by', accent: '#5b8def' }, fields: [{ key: 'sub', label: 'Line above' }, { key: 'text', label: 'Sponsor' }], slots: [{ key: 'img1', label: 'Their logo' }],
    draw(ctx, e, t, d, img) {
      const k = inOut(t, d, 0.4, 0.4), logo = img && img(e.img1);
      ctx.save(); ctx.globalAlpha *= k; ctx.translate((1 - eo(clamp(t / 0.4, 0, 1))) * 400, 0);
      ctx.fillStyle = 'rgba(12,14,20,.92)'; rr(ctx, -500, -140, 1000, 280, 30); ctx.fill(); ctx.strokeStyle = e.accent; ctx.lineWidth = 4; ctx.stroke();
      if (logo) { ctx.save(); rr(ctx, -470, -110, 220, 220, 20); ctx.clip(); cover(ctx, logo, -470, -110, 220, 220); ctx.restore(); }
      const x = logo ? -220 : -460; label(ctx, String(e.sub || ''), x, -40, `600 34px ${SANS}`, '#b9c2d6'); ctx.font = `800 70px ${SANS}`; ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; fit(ctx, String(e.text || ''), x, 40, 460 - x);
      ctx.restore();
    } },
  subscribeNudge: { name: 'Subscribe nudge', group: 'Extras', box: [900, 260], defaults: { text: 'SUBSCRIBE', accent: '#e8261c' }, fields: [{ key: 'text', label: 'Button' }],
    draw(ctx, e, t, d) {
      const k = inOut(t, d, 0.3, 0.3), click = clamp((t - 1.1) / 0.15, 0, 1), done = t > 1.25;
      ctx.save(); ctx.globalAlpha *= k; ctx.scale(0.9 + 0.1 * back(clamp(t / 0.35, 0, 1)), 0.9 + 0.1 * back(clamp(t / 0.35, 0, 1)));
      ctx.fillStyle = done ? '#3a3a3a' : e.accent; rr(ctx, -320, -70, 520, 140, 70); ctx.fill();
      label(ctx, done ? 'SUBSCRIBED ✓' : String(e.text || 'SUBSCRIBE'), -60, 2, `900 54px ${IMPACT}`, '#fff', 'center');
      // the bell, ringing once it's pressed
      ctx.save(); ctx.translate(310, 0); ctx.rotate(done ? Math.sin(t * 30) * 0.3 * Math.exp(-(t - 1.25) * 2) : 0);
      ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.moveTo(-50, 40); ctx.quadraticCurveTo(-50, -60, 0, -60); ctx.quadraticCurveTo(50, -60, 50, 40); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.arc(0, 52, 14, 0, 7); ctx.fill(); ctx.restore();
      // the pointer clicking it
      const px = 100 + (1 - eo(clamp((t - 0.4) / 0.6, 0, 1))) * 300, py = 30 + (1 - eo(clamp((t - 0.4) / 0.6, 0, 1))) * 180;
      ctx.save(); ctx.translate(px, py); ctx.scale(1 - click * 0.15, 1 - click * 0.15); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 70); ctx.lineTo(18, 54); ctx.lineTo(30, 80); ctx.lineTo(42, 74); ctx.lineTo(30, 48); ctx.lineTo(52, 48); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
      ctx.restore();
    } },
  countdown: { name: 'Countdown', group: 'Extras', box: [1920, 1080], defaults: { from: 3, text: 'GO!', accent: '#ffd23f' }, fields: [{ key: 'from', label: 'From' }, { key: 'text', label: 'Then' }],
    draw(ctx, e, t, d, _img, W = 1920, H = 1080) {
      const from = Math.max(1, Math.min(10, Number(e.from) || 3)), step = Math.max(0.5, (d - 0.6) / (from + 1)), i = Math.floor(t / step), lt = (t - i * step) / step;
      ctx.save(); ctx.globalAlpha *= clamp((d - t) / 0.2, 0, 1);
      ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(-W / 2, -H / 2, W, H);
      ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(0, 0, 300, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * lt); ctx.stroke();
      const s = i < from ? String(from - i) : String(e.text || 'GO!'), z = 1 + (1 - eo(clamp(lt / 0.3, 0, 1))) * 1.5;
      ctx.save(); ctx.scale(z, z); label(ctx, s, 0, 10, `900 ${i < from ? 360 : 260}px ${IMPACT}`, i < from ? '#ffffff' : e.accent, 'center'); ctx.restore();
      ctx.restore();
    } },
  blooperStamp: { name: 'Blooper', group: 'Extras', box: [1920, 1080], hidden: true, defaults: { text: 'BLOOPER!', accent: '#ff3060' },
    draw(ctx, e, t, d, _img, W = 1920, H = 1080) {
      ctx.save(); ctx.globalAlpha *= clamp((d - t) / 0.3, 0, 1);
      ctx.strokeStyle = e.accent; ctx.lineWidth = 12; ctx.setLineDash([40, 24]); ctx.lineDashOffset = -t * 120; ctx.strokeRect(-W / 2 + 20, -H / 2 + 20, W - 40, H - 40); ctx.setLineDash([]);
      if (t < 1.6) { ctx.save(); ctx.translate(W / 2 - 420, -H / 2 + 200); stamp(ctx, String(e.text || 'BLOOPER!'), t, e.accent, 90, 620); ctx.restore(); }
      ctx.restore();
    } },
};
