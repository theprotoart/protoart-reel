// (1.24) VERSUS EXTRAS: graphics for telling a versus video honestly. The cold open's stopwatch (it can stay in a
// corner through the timed rounds), an age bar (how long each has been around, with a ghost of "in a year"), a
// stamp ("NO SPIN"), a "made by me" tag, the rules ticked off one by one, a same-seed badge, a category card ("FIRST
// PICTURE"), a speed race, a picture fanning out into its upscalers, a memory meter (does the model fit your Mac?),
// a round-lost stinger, the rough edges, the privacy row, the weighted scorecard (more rounds isn't always the win),
// two trophies, who should pick which, and one models folder shared by both.
// Drawn in element units round the middle of their box; e.a / e.b are the two names, e.colA / e.colB their colours
// (taken from the versus video when put in), img(id) a picture put in a slot.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const eo = k => 1 - (1 - k) ** 3;
const eio = k => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
const back = k => { const c = 1.7; return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2; };
const IMPACT = 'Impact, "Arial Black", "Avenir Next Condensed", sans-serif', SANS = '"Avenir Next", "Helvetica Neue", Arial, sans-serif', MONO = 'Menlo, "SF Mono", Monaco, monospace';
const EMOJI = s => `${s}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); };
const inOut = (t, d, a = 0.3, b = 0.3) => eo(clamp(t / a, 0, 1)) * eio(clamp((d - t) / b, 0, 1));
/**
 * Words that stay readable: shrunk at most to 80 % to fit, then put on two lines (split at the space nearest the
 * middle), shrinking further only if a line still won't fit, and never below 60 % (or 30 px). A dark shadow under
 * every line, so it reads over any picture.
 */
function fit(ctx, s, x, y, maxW) {
  const m = /(\d+)px/.exec(ctx.font), z0 = m ? +m[1] : 40, set = z => { ctx.font = ctx.font.replace(/\d+px/, Math.round(z) + 'px'); };
  const floor = Math.max(30, z0 * 0.6);
  for (let z = z0; z >= z0 * 0.8; z -= 2) { set(z); if (ctx.measureText(s).width <= maxW) { ctx.fillText(s, x, y); return; } }
  const words = String(s).split(' ');
  if (words.length > 1) {
    let best = 1, bw = Infinity;
    for (let i = 1; i < words.length; i++) { const a = words.slice(0, i).join(' '), b = words.slice(i).join(' '), w = Math.max(ctx.measureText(a).width, ctx.measureText(b).width); if (w < bw) { bw = w; best = i; } }
    const a = words.slice(0, best).join(' '), b = words.slice(best).join(' ');
    let z = z0 * 0.8; set(z);
    while (z > floor && Math.max(ctx.measureText(a).width, ctx.measureText(b).width) > maxW) { z -= 2; set(z); }
    const lh = z * 1.08; ctx.fillText(a, x, y - lh / 2); ctx.fillText(b, x, y + lh / 2); return;
  }
  let z = z0 * 0.8; while (z > floor && ctx.measureText(s).width > maxW) { z -= 2; set(z); }
  ctx.fillText(s, x, y);
}
function label(ctx, s, x, y, font, col, align = 'left', maxW = 0) {
  ctx.save(); ctx.font = font; ctx.fillStyle = col; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,.85)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 2;
  if (maxW) fit(ctx, s, x, y, maxW); else ctx.fillText(s, x, y);
  ctx.restore();
}
const lines = s => String(s || '').split('\n').map(x => x.trim()).filter(Boolean);
const num = (v, f = 0) => { const n = parseFloat(String(v ?? '').replace(/[^0-9.\-]/g, '')); return Number.isFinite(n) ? n : f; };
const lcg = seed => { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
function cover(ctx, pic, x, y, w, h) {
  const iw = pic?.naturalWidth || pic?.videoWidth || pic?.width, ih = pic?.naturalHeight || pic?.videoHeight || pic?.height; if (!iw || !ih) return false;
  const s = Math.max(w / iw, h / ih); ctx.drawImage(pic, x + (w - iw * s) / 2, y + (h - ih * s) / 2, iw * s, ih * s); return true;
}
/** A dark panel with a coloured rim: the look all of these share (the versus scoreboard's). */
function panel(ctx, x, y, w, h, rim, r = 26) {
  ctx.fillStyle = 'rgba(10,8,18,.92)'; rr(ctx, x, y, w, h, r); ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = rim; ctx.stroke();
}
/** An avatar: the side's picture in a rounded square, else its initial on its colour. */
function avatar(ctx, pic, name, col, x, y, s) {
  ctx.save(); rr(ctx, x - s / 2, y - s / 2, s, s, s * 0.2); ctx.fillStyle = col; ctx.fill(); ctx.clip();
  if (!(pic && cover(ctx, pic, x - s / 2, y - s / 2, s, s))) label(ctx, String(name || '?').trim().charAt(0).toUpperCase(), x, y + s * 0.04, `900 ${s * 0.55}px ${IMPACT}`, '#fff', 'center');
  ctx.restore(); ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,.85)'; rr(ctx, x - s / 2, y - s / 2, s, s, s * 0.2); ctx.stroke();
}
function tick(ctx, x, y, s, k, col) { if (k <= 0) return; ctx.beginPath(); ctx.moveTo(x - s * 0.5, y); ctx.lineTo(x - s * 0.5 + s * 0.35 * Math.min(1, k * 2), y + s * 0.35 * Math.min(1, k * 2)); if (k > 0.5) ctx.lineTo(x - s * 0.15 + s * 0.65 * (k - 0.5) * 2, y + s * 0.35 - s * 0.85 * (k - 0.5) * 2); ctx.lineWidth = s * 0.16; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = col; ctx.stroke(); }
function cross(ctx, x, y, s, k, col) { if (k <= 0) return; const a = Math.min(1, k * 2), b = clamp(k * 2 - 1, 0, 1); ctx.lineWidth = s * 0.16; ctx.lineCap = 'round'; ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(x - s / 2, y - s / 2); ctx.lineTo(x - s / 2 + s * a, y - s / 2 + s * a); if (b) { ctx.moveTo(x + s / 2, y - s / 2); ctx.lineTo(x + s / 2 - s * b, y - s / 2 + s * b); } ctx.stroke(); }
function stamp(ctx, text, t, col, size = 150, w = 900) {
  const k = clamp(t / 0.18, 0, 1), s = 1 + (1 - eo(k)) * 2.2;
  ctx.save(); ctx.rotate(-0.1); ctx.scale(s, s); ctx.globalAlpha *= k;
  ctx.lineWidth = 16; ctx.strokeStyle = col; rr(ctx, -w / 2, -size * 0.75, w, size * 1.5, 24); ctx.stroke();
  ctx.lineWidth = 5; rr(ctx, -w / 2 + 18, -size * 0.75 + 18, w - 36, size * 1.5 - 36, 14); ctx.stroke();
  ctx.font = `900 ${size}px ${IMPACT}`; ctx.fillStyle = col; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; fit(ctx, text, 0, 6, w - 80);
  const r = lcg(text.length * 7 + 3); ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 46; i++) { ctx.beginPath(); ctx.arc((r() - 0.5) * w, (r() - 0.5) * size * 1.4, 2 + r() * 6, 0, 7); ctx.fill(); }
  ctx.restore();
}
const NAMES = [{ key: 'a', label: 'Left name' }, { key: 'b', label: 'Right name' }];
const VS = { a: 'Protoart Studio', b: 'Draw Things', colA: '#2a7cff', colB: '#ff8a1f', color: '#ffffff', accent: '#ffd60a' };
const PICS = [{ key: 'img1', label: 'Left picture' }, { key: 'img2', label: 'Right picture' }];
const mmss = s => { s = Math.max(0, s); const m = Math.floor(s / 60), r = s - m * 60; return `${String(m).padStart(2, '0')}:${r.toFixed(1).padStart(4, '0')}`; };

export const VS_EXTRAS = {
  // A stopwatch ticking: big on black for the cold open, or small in a corner through the timed rounds
  vxStopwatch: { name: 'Stopwatch', group: 'Versus', box: [520, 600], defaults: { text: '', from: '0', accent: '#ffd60a', color: '#ffffff' },
    fields: [{ key: 'text', label: 'Words under it (optional)' }, { key: 'from', label: 'Starts at (seconds)' }],
    draw(ctx, e, t, d) {
      const k = inOut(t, d, 0.25, 0.25), s = num(e.from) + t, R = 210;
      ctx.save(); ctx.globalAlpha *= k; ctx.translate(0, -40);
      ctx.fillStyle = '#e9e4d8'; rr(ctx, -40, -R - 70, 80, 50, 10); ctx.fill(); ctx.fillRect(-14, -R - 30, 28, 30);
      ctx.save(); ctx.rotate(0.62); ctx.fillRect(-14, -R - 40, 28, 40); ctx.restore();
      ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fillStyle = '#111'; ctx.fill(); ctx.lineWidth = 16; ctx.strokeStyle = '#e9e4d8'; ctx.stroke();
      for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2, l = i % 5 ? 14 : 30; ctx.beginPath(); ctx.moveTo(Math.sin(a) * (R - 22), -Math.cos(a) * (R - 22)); ctx.lineTo(Math.sin(a) * (R - 22 - l), -Math.cos(a) * (R - 22 - l)); ctx.lineWidth = i % 5 ? 3 : 6; ctx.strokeStyle = i % 5 ? '#777' : '#eee'; ctx.stroke(); }
      const a = (s % 60) / 60 * Math.PI * 2; // the hand ticks once a second, with a little settle
      const tickA = (Math.floor(s % 60) + eo(clamp((s % 1) / 0.12, 0, 1))) / 60 * Math.PI * 2;
      ctx.save(); ctx.rotate(Number.isFinite(tickA) ? tickA : a); ctx.beginPath(); ctx.moveTo(0, 26); ctx.lineTo(0, -(R - 40)); ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.strokeStyle = e.accent; ctx.stroke(); ctx.restore();
      ctx.beginPath(); ctx.arc(0, 0, 14, 0, 7); ctx.fillStyle = e.accent; ctx.fill();
      label(ctx, mmss(s), 0, R * 0.42, `700 46px ${MONO}`, e.color, 'center');
      ctx.restore();
      if (e.text) { ctx.save(); ctx.globalAlpha *= k * clamp((t - 0.4) / 0.4, 0, 1); label(ctx, String(e.text), 0, 250, `600 40px ${SANS}`, e.color, 'center', 500); ctx.restore(); }
    } },

  // How long each has been around: two bars, one long, one a sliver; "in a year" as a ghost outline
  vxAge: { name: 'Age bar', group: 'Versus', box: [1500, 420], defaults: { ...VS, a: 'Draw Things', b: 'Protoart Studio', colA: '#ff8a1f', colB: '#2a7cff', ageA: '~4 years', ageB: '~10 weeks', share: '0.047', ghost: '', ghostShare: '0.25' },
    fields: [{ key: 'a', label: 'Top name' }, { key: 'ageA', label: 'Its age' }, { key: 'b', label: 'Bottom name' }, { key: 'ageB', label: 'Its age' }, { key: 'share', label: 'Bottom bar, share of the top (0–1)' }, { key: 'ghost', label: 'Ghost label ("1 year", or empty)' }, { key: 'ghostShare', label: 'Ghost, share of the top (0–1)' }],
    slots: PICS,
    draw(ctx, e, t, d, img) {
      const k = inOut(t, d, 0.3, 0.35), W = 1060, x0 = -380;
      ctx.save(); ctx.globalAlpha *= k; panel(ctx, -735, -200, 1470, 400, 'rgba(255,255,255,.16)');
      const row = (i, name, age, share, col, pic) => {
        const y = i ? 90 : -90, g = eo(clamp((t - 0.25 - i * 0.6) / (i ? 0.5 : 1.3), 0, 1)), w = Math.max(18, W * clamp(share, 0, 1) * g);
        avatar(ctx, pic, name, col, -640, y, 110);
        label(ctx, String(name || '').toUpperCase(), x0, y - 70, `900 40px ${IMPACT}`, e.color, 'left', 600);
        ctx.fillStyle = 'rgba(255,255,255,.08)'; rr(ctx, x0, y - 38, W, 76, 14); ctx.fill();
        const gr = ctx.createLinearGradient(x0, 0, x0 + w, 0); gr.addColorStop(0, col); gr.addColorStop(1, '#ffffff'); ctx.fillStyle = gr; rr(ctx, x0, y - 38, w, 76, 14); ctx.fill();
        label(ctx, String(age || ''), x0 + w + 22, y + 2, `900 50px ${IMPACT}`, col, 'left');
      };
      row(0, e.a, e.ageA, 1, e.colA, img?.(e.img1));
      row(1, e.b, e.ageB, num(e.share, 0.04), e.colB, img?.(e.img2));
      if (e.ghost) { // the "imagine it in a year" outline, drawn out after the bar
        const g = eio(clamp((t - 1.6) / 1, 0, 1)), w = W * clamp(num(e.ghostShare, 0.25), 0, 1) * g;
        if (g > 0) { ctx.setLineDash([16, 12]); ctx.lineWidth = 4; ctx.strokeStyle = e.colB; rr(ctx, x0, 52, Math.max(18, w), 76, 14); ctx.stroke(); ctx.setLineDash([]);
          ctx.globalAlpha *= g; label(ctx, String(e.ghost), x0 + Math.max(18, w) + 22, 150, `italic 700 36px ${SANS}`, e.colB, 'left'); }
      }
      ctx.restore();
    } },

  // A rubber stamp: NO SPIN, EVERY LOSS SHOWN…
  vxStamp: { name: 'Stamp', group: 'Versus', box: [1000, 360], defaults: { text: 'NO SPIN', accent: '#ff3b30', color: '#ffffff' }, fields: [{ key: 'text', label: 'Stamp' }],
    draw(ctx, e, t, d) { ctx.save(); ctx.globalAlpha *= eio(clamp((d - t) / 0.3, 0, 1)); stamp(ctx, String(e.text || '').toUpperCase(), t, e.accent, 140, 900); ctx.restore(); } },

  // "Made by me": a lower third under your camera
  vxMadeBy: { name: '"Made by me" tag', group: 'Versus', box: [760, 140], defaults: { text: 'Made by me', sub: '~10 weeks old', accent: '#2a7cff', color: '#ffffff' },
    fields: [{ key: 'text', label: 'Tag' }, { key: 'sub', label: 'Second part' }],
    draw(ctx, e, t, d) {
      const k = eo(clamp(t / 0.35, 0, 1)), out = eio(clamp((d - t) / 0.3, 0, 1));
      ctx.save(); ctx.globalAlpha *= out; ctx.translate((1 - k) * -500, 0);
      ctx.font = `800 46px ${SANS}`; const w1 = ctx.measureText(String(e.text || '')).width + 70; ctx.font = `600 40px ${SANS}`; const w2 = String(e.sub || '') ? ctx.measureText(String(e.sub)).width + 60 : 0;
      const x = -380; ctx.fillStyle = e.accent; rr(ctx, x, -45, w1, 90, 14); ctx.fill();
      label(ctx, String(e.text || ''), x + 35, 2, `800 46px ${SANS}`, e.color);
      if (w2) { ctx.fillStyle = 'rgba(10,8,18,.9)'; rr(ctx, x + w1 - 14, -45, w2 + 14, 90, [0, 14, 14, 0]); ctx.fill(); label(ctx, String(e.sub), x + w1 + 22, 2, `600 40px ${SANS}`, e.color); }
      ctx.restore();
    } },

  // The rules, ticked off one by one
  vxRules: { name: 'The rules (checklist)', group: 'Versus', box: [1100, 760], multiline: ['text'], defaults: { head: 'THE RULES', text: 'Same Mac\nSame prompt\nSame seed\nSame model where possible\nNo cloud compute\nA timer on screen', accent: '#ffd60a', color: '#ffffff' },
    fields: [{ key: 'head', label: 'Heading' }, { key: 'text', label: 'Rules (one a line)' }],
    boxOf: e => [1100, 170 + Math.min(8, lines(e.text).length) * 88],
    draw(ctx, e, t, d) {
      const items = lines(e.text).slice(0, 8), h = 170 + items.length * 88, y0 = -h / 2, k = inOut(t, d, 0.3, 0.35);
      ctx.save(); ctx.globalAlpha *= k; panel(ctx, -550, y0, 1100, h, e.accent);
      label(ctx, String(e.head || '').toUpperCase(), 0, y0 + 78, `900 66px ${IMPACT}`, e.accent, 'center', 1000);
      items.forEach((it, i) => {
        const at = 0.45 + i * 0.4, ik = eo(clamp((t - at) / 0.25, 0, 1)), y = y0 + 180 + i * 88;
        ctx.save(); ctx.globalAlpha *= ik; ctx.translate((1 - ik) * 50, 0);
        ctx.lineWidth = 5; ctx.strokeStyle = e.accent; rr(ctx, -470, y - 28, 56, 56, 10); ctx.stroke();
        tick(ctx, -440, y - 4, 40, clamp((t - at - 0.15) / 0.22, 0, 1), e.accent);
        label(ctx, it, -380, y + 2, `700 48px ${SANS}`, e.color, 'left', 830);
        ctx.restore();
      });
      ctx.restore();
    } },

  // Same prompt, same seed: a chip pinned over the split
  vxSeed: { name: 'Same-seed badge', group: 'Versus', box: [1560, 150], defaults: { text: 'A vintage cream scooter on a cobblestone street', sub: 'Seed 1234567', accent: '#ffd60a', color: '#ffffff' },
    fields: [{ key: 'text', label: 'Prompt (short)' }, { key: 'sub', label: 'Seed' }],
    draw(ctx, e, t, d) {
      const k = inOut(t, d, 0.3, 0.3), s = back(clamp(t / 0.35, 0, 1));
      ctx.save(); ctx.globalAlpha *= k; ctx.scale(0.6 + 0.4 * s, 0.6 + 0.4 * s);
      panel(ctx, -770, -62, 1540, 124, e.accent, 62);
      ctx.fillStyle = e.accent; rr(ctx, -758, -50, 320, 100, 50); ctx.fill();
      label(ctx, String(e.sub || '').toUpperCase(), -598, 3, `900 42px ${IMPACT}`, '#14041a', 'center', 290);
      label(ctx, `“${String(e.text || '')}”`, -410, 3, `italic 600 44px ${SANS}`, e.color, 'left', 1150);
      ctx.restore();
    } },

  // A category's title card: FIRST PICTURE, then what's in it
  vxCategory: { name: 'Category card', group: 'Versus', box: [1920, 1080], multiline: ['list'], defaults: { sub: 'PART 1', text: 'FIRST PICTURE', list: 'Install · Reliability · Speed · iPhone & iPad · Video · Infinite canvas', accent: '#ffd60a', color: '#ffffff' },
    fields: [{ key: 'sub', label: 'Part' }, { key: 'text', label: 'Category' }, { key: 'list', label: 'What it covers (optional)' }],
    draw(ctx, e, t, d, _img, W = 1920, H = 1080) {
      const k = eio(clamp(t / 0.4, 0, 1)), out = eio(clamp((d - t) / 0.4, 0, 1));
      ctx.save(); ctx.globalAlpha *= out;
      ctx.fillStyle = 'rgba(6,4,12,.86)'; ctx.fillRect(-W / 2, -H / 2, W, H);
      ctx.save(); ctx.globalAlpha *= 0.18; ctx.strokeStyle = e.accent; ctx.lineWidth = 2; for (let x = -W / 2; x < W / 2; x += 80) { ctx.beginPath(); ctx.moveTo(x + (t * 30) % 80, -H / 2); ctx.lineTo(x + (t * 30) % 80 - 300, H / 2); ctx.stroke(); } ctx.restore();
      ctx.save(); ctx.translate((1 - k) * -W, 0); ctx.transform(1, 0, -0.16, 1, 0, 0); ctx.fillStyle = e.accent; ctx.fillRect(-W / 2, -120, W, 200); ctx.restore();
      ctx.globalAlpha *= k;
      label(ctx, String(e.sub || '').toUpperCase().split('').join(' '), 0, -190, `900 46px ${IMPACT}`, e.accent, 'center');
      label(ctx, String(e.text || '').toUpperCase(), 0, -16, `900 150px ${IMPACT}`, '#14041a', 'center', W - 200);
      const L = lines(e.list).join(' · ');
      if (L) { ctx.globalAlpha *= clamp((t - 0.5) / 0.5, 0, 1); label(ctx, L, 0, 200, `700 52px ${SANS}`, e.color, 'center', W - 240); }
      ctx.restore();
    } },

  // A speed race: two bars fill as each one did, the times stamped at the end
  vxRace: { name: 'Speed race', group: 'Versus', box: [1500, 420], defaults: { ...VS, ta: '42', tb: '31', head: 'TIME TO FIRST PICTURE' },
    fields: [{ key: 'head', label: 'Heading' }, ...NAMES.slice(0, 1), { key: 'ta', label: 'Left time (seconds)' }, NAMES[1], { key: 'tb', label: 'Right time (seconds)' }],
    slots: PICS,
    draw(ctx, e, t, d, img) {
      const k = inOut(t, d, 0.3, 0.35), ta = Math.max(0.1, num(e.ta, 40)), tb = Math.max(0.1, num(e.tb, 30)), slow = Math.max(ta, tb);
      const run = Math.max(0.8, d - 1.6), clock = clamp((t - 0.4) / run, 0, 1) * slow, W = 940, x0 = -470;
      ctx.save(); ctx.globalAlpha *= k; panel(ctx, -740, -210, 1480, 420, e.accent);
      label(ctx, String(e.head || '').toUpperCase(), 0, -150, `900 48px ${IMPACT}`, e.accent, 'center', 1300);
      [[e.a, ta, e.colA, img?.(e.img1), -20], [e.b, tb, e.colB, img?.(e.img2), 130]].forEach(([name, tt, col, pic, y]) => {
        const g = clamp(clock / tt, 0, 1), done = clock >= tt;
        avatar(ctx, pic, name, col, -560, y - 10, 100);
        label(ctx, String(name || '').toUpperCase(), x0, y - 54, `900 38px ${IMPACT}`, e.color, 'left', 700);
        ctx.fillStyle = 'rgba(255,255,255,.08)'; rr(ctx, x0, y - 30, W, 60, 12); ctx.fill();
        ctx.fillStyle = col; rr(ctx, x0, y - 30, Math.max(12, W * g), 60, 12); ctx.fill();
        const shown = done ? tt : clock;
        label(ctx, `${shown.toFixed(1)} s`, x0 + W + 20, y + 2, `900 44px ${IMPACT}`, done ? col : e.color, 'left');
        if (done && tt === Math.min(ta, tb)) { ctx.save(); ctx.globalAlpha *= eo(clamp((clock - tt) / slow * 6, 0, 1)); label(ctx, '⚡ FASTER', x0 + W * g - 20, y + 2, `900 30px ${IMPACT}`, '#14041a', 'right'); ctx.restore(); }
      });
      ctx.restore();
    } },

  // One picture fanning out into its upscalers: "11 UPSCALERS"
  vxFan: { name: 'Fan-out (e.g. 11 upscalers)', group: 'Versus', box: [1600, 860], multiline: ['list'], defaults: { text: '11 UPSCALERS', count: '11', list: '4x-UltraSharp\nUltraSharp V2\nUltraSharp V2 Lite\nNomos WebPhoto\nNomos8kSC\nAnimeSharp\nReal-ESRGAN\nReal-ESRGAN 2×\nReal-ESRGAN fast\nReal-ESRGAN Anime\nAnimeVideo v3', accent: '#ffd60a', color: '#ffffff' },
    fields: [{ key: 'text', label: 'Heading' }, { key: 'count', label: 'How many' }, { key: 'list', label: 'Their names (optional, one a line)' }],
    slots: [{ key: 'img1', label: 'The picture' }],
    draw(ctx, e, t, d, img) {
      const n = clamp(Math.round(num(e.count, 11)), 2, 16), names = lines(e.list), pic = img?.(e.img1), k = inOut(t, d, 0.3, 0.35);
      ctx.save(); ctx.globalAlpha *= k; panel(ctx, -790, -425, 1580, 850, 'rgba(255,255,255,.16)');
      label(ctx, String(e.text || '').toUpperCase(), 0, -355, `900 80px ${IMPACT}`, e.accent, 'center', 1500);
      const card = (x, y, w, h, rot, i) => { ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
        ctx.fillStyle = '#fff'; rr(ctx, -w / 2 - 6, -h / 2 - 6, w + 12, h + 12, 10); ctx.fill();
        ctx.save(); rr(ctx, -w / 2, -h / 2, w, h, 6); ctx.clip();
        if (!(pic && cover(ctx, pic, -w / 2, -h / 2, w, h))) { const g = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2); g.addColorStop(0, `hsl(${(i * 37) % 360},60%,45%)`); g.addColorStop(1, '#111'); ctx.fillStyle = g; ctx.fillRect(-w / 2, -h / 2, w, h); }
        ctx.restore(); if (names[i]) { ctx.fillStyle = 'rgba(0,0,0,.82)'; ctx.fillRect(-w / 2, h / 2 - 64, w, 64); label(ctx, names[i], 0, h / 2 - 32, `800 36px ${SANS}`, '#fff', 'center', w - 14); }
        ctx.restore(); };
      const g = eo(clamp((t - 0.5) / 0.9, 0, 1)), gr = names.length ? eio(clamp((t - 1.9) / 0.7, 0, 1)) : 0; // fanned out, then (with names) a grid you can read
      const per = n > 8 ? 4 : Math.min(4, Math.ceil(n / 2)), rows = Math.ceil(n / per), cw = 330, ch = 150, gapx = 22, gapy = 22;
      for (let i = 0; i < n; i++) {
        const f = n === 1 ? 0.5 : i / (n - 1), ang = (-0.62 + f * 1.24) * g, R = 760;
        const fx = Math.sin(ang) * R, fy = 640 - Math.cos(ang) * R * (0.4 + 0.6 * g) - 40;
        const r = Math.floor(i / per), c = i % per, inRow = Math.min(per, n - r * per);
        const gx = (c - (inRow - 1) / 2) * (cw + gapx), gy = 20 + (r - (rows - 1) / 2) * (ch + gapy);
        const x = fx + (gx - fx) * gr, y = fy + (gy - fy) * gr, w = 250 + (cw - 250) * gr, h = 180 + (ch - 180) * gr;
        card(x, y, w, h, ang * 0.8 * (1 - gr), i);
      }
      // the counter climbing as they come out
      if (gr < 1) label(ctx, `×${Math.max(1, Math.round(n * g))}`, 0, 330, `900 70px ${IMPACT}`, e.color, 'center');
      ctx.restore();
    } },

  // Does the model fit your Mac? A memory gauge, the model sliding in: green fits, red doesn't
  vxMemory: { name: 'Memory meter', group: 'Versus', box: [1400, 420], defaults: { text: 'Your Mac', mem: '8', need: '8', model: 'FLUX.2 Klein 4B · 4-bit', accent: '#ffd60a', color: '#ffffff' },
    fields: [{ key: 'text', label: 'Label' }, { key: 'mem', label: 'Memory (GB)' }, { key: 'model', label: 'Model' }, { key: 'need', label: 'It needs a Mac with (GB)' }],
    draw(ctx, e, t, d) {
      const k = inOut(t, d, 0.3, 0.35), mem = Math.max(1, num(e.mem, 8)), need = Math.max(0.1, num(e.need, 8)), fits = need <= mem;
      const W = 1100, x0 = -550, g = eo(clamp((t - 0.5) / 0.9, 0, 1)), col = fits ? '#34c759' : '#ff3b30';
      ctx.save(); ctx.globalAlpha *= k; panel(ctx, -680, -190, 1360, 380, e.accent);
      label(ctx, `${String(e.text || '').toUpperCase()}: ${mem} GB`, x0, -120, `900 48px ${IMPACT}`, e.color, 'left', 900);
      ctx.fillStyle = 'rgba(255,255,255,.08)'; rr(ctx, x0, -60, W, 100, 16); ctx.fill(); // this Mac's memory
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.stroke();
      const w = W * Math.min(1.18, need / mem), slide = (1 - g) * 700; // the model: a Mac this big, sliding in (past the end: too big)
      ctx.save(); ctx.globalAlpha *= g; ctx.fillStyle = col; rr(ctx, x0 + 10 + slide, -50, w - 20, 80, 12); ctx.fill();
      label(ctx, `${e.model || 'Model'} · needs ${need} GB`, x0 + 34 + slide, -10, `800 38px ${SANS}`, '#0b0b0b', 'left', Math.min(w, W) - 60);
      ctx.restore();
      if (t > 1.5) { ctx.save(); ctx.globalAlpha *= eo(clamp((t - 1.5) / 0.3, 0, 1)); label(ctx, fits ? '✓ FITS' : '✗ TOO BIG', 0, 110, `900 64px ${IMPACT}`, col, 'center'); ctx.restore(); }
      ctx.restore();
    } },

  // A round lost: no excuses, just the card
  vxLoss: { name: 'Round to… (loss card)', group: 'Versus', box: [1500, 360], defaults: { text: 'Draw Things', sub: 'ROUND TO', accent: '#ff8a1f', color: '#ffffff' },
    fields: [{ key: 'sub', label: 'Words before' }, { key: 'text', label: 'Who took it' }],
    draw(ctx, e, t, d) {
      const k = eo(clamp(t / 0.22, 0, 1)), out = eio(clamp((d - t) / 0.3, 0, 1));
      ctx.save(); ctx.globalAlpha *= out;
      ctx.save(); ctx.transform(1, 0, -0.2, 1, 0, 0); ctx.translate((1 - k) * 1400, 0); ctx.fillStyle = '#0b0b0b'; ctx.fillRect(-760, -110, 1520, 220); ctx.fillStyle = e.accent; ctx.fillRect(-760, -110, 22, 220); ctx.fillRect(738, -110, 22, 220); ctx.restore();
      ctx.globalAlpha *= k;
      label(ctx, String(e.sub || '').toUpperCase(), 0, -58, `900 46px ${IMPACT}`, 'rgba(255,255,255,.75)', 'center');
      label(ctx, String(e.text || '').toUpperCase(), 0, 30, `900 104px ${IMPACT}`, e.accent, 'center', 1360);
      ctx.restore();
    } },

  // The honest list: each rough edge crossed in
  vxRough: { name: 'Rough edges (✗ list)', group: 'Versus', box: [1100, 760], multiline: ['text'], defaults: { head: 'ROUGH EDGES', text: 'Not on the App Store\nmacOS asks to allow it at first\nApple Silicon Macs only\nA first-run setup\nIts video is newer\nThe engine can stop with an error', accent: '#ff3b30', color: '#ffffff' },
    fields: [{ key: 'head', label: 'Heading' }, { key: 'text', label: 'One a line' }],
    boxOf: e => [1100, 170 + Math.min(8, lines(e.text).length) * 88],
    draw(ctx, e, t, d) {
      const items = lines(e.text).slice(0, 8), h = 170 + items.length * 88, y0 = -h / 2, k = inOut(t, d, 0.3, 0.35);
      ctx.save(); ctx.globalAlpha *= k; panel(ctx, -550, y0, 1100, h, e.accent);
      label(ctx, String(e.head || '').toUpperCase(), 0, y0 + 78, `900 66px ${IMPACT}`, e.accent, 'center', 1000);
      items.forEach((it, i) => {
        const at = 0.45 + i * 0.4, ik = eo(clamp((t - at) / 0.25, 0, 1)), y = y0 + 180 + i * 88;
        ctx.save(); ctx.globalAlpha *= ik; ctx.translate((1 - ik) * 50, 0);
        cross(ctx, -442, y, 40, clamp((t - at - 0.1) / 0.25, 0, 1), e.accent);
        label(ctx, it, -380, y + 2, `700 48px ${SANS}`, e.color, 'left', 830);
        ctx.restore();
      });
      ctx.restore();
    } },

  // No account, no cloud, no telemetry: three crossed out, and the licence
  vxPrivacy: { name: 'Privacy row', group: 'Versus', box: [1500, 520], defaults: { text: 'No account · No cloud · No telemetry', sub: 'OPEN SOURCE · APACHE-2.0', accent: '#34c759', color: '#ffffff' },
    fields: [{ key: 'text', label: 'Three things (split with ·)' }, { key: 'sub', label: 'Badge' }],
    draw(ctx, e, t, d) {
      const k = inOut(t, d, 0.3, 0.35), words = String(e.text || '').split(/\s*[·|,]\s*/).filter(Boolean).slice(0, 4), icons = ['👤', '☁️', '📡', '💳'];
      ctx.save(); ctx.globalAlpha *= k;
      const n = words.length || 1, gap = 420;
      words.forEach((w, i) => {
        const x = (i - (n - 1) / 2) * gap, at = 0.3 + i * 0.35, ik = back(clamp((t - at) / 0.35, 0, 1));
        ctx.save(); ctx.translate(x, -60); ctx.scale(ik, ik);
        ctx.beginPath(); ctx.arc(0, 0, 120, 0, 7); ctx.fillStyle = 'rgba(10,8,18,.92)'; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.stroke();
        ctx.font = EMOJI(110); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(icons[i % icons.length], 0, 6);
        const s = clamp((t - at - 0.25) / 0.25, 0, 1); // the slash
        if (s > 0) { ctx.beginPath(); ctx.moveTo(-85, -85); ctx.lineTo(-85 + 170 * s, -85 + 170 * s); ctx.lineWidth = 18; ctx.lineCap = 'round'; ctx.strokeStyle = '#ff3b30'; ctx.stroke(); }
        ctx.restore();
        ctx.save(); ctx.globalAlpha *= clamp((t - at) / 0.3, 0, 1); label(ctx, w, x, 115, `800 44px ${SANS}`, e.color, 'center', gap - 30); ctx.restore();
      });
      if (e.sub) { const bk = eo(clamp((t - 0.4 - n * 0.35) / 0.3, 0, 1)); ctx.save(); ctx.globalAlpha *= bk; ctx.font = `900 40px ${IMPACT}`; const bw = ctx.measureText(String(e.sub)).width + 80;
        ctx.fillStyle = e.accent; rr(ctx, -bw / 2, 175, bw, 74, 37); ctx.fill(); label(ctx, String(e.sub), 0, 213, `900 40px ${IMPACT}`, '#06240f', 'center'); ctx.restore(); }
      ctx.restore();
    } },

  // More rounds isn't the whole story: the plain count, then weighted by what matters most, and the lead flips
  vxWeighted: { name: 'Weighted scorecard', group: 'Versus', box: [1500, 900], multiline: ['text'],
    defaults: { ...VS, head: 'ROUNDS WON', head2: 'WEIGHTED BY WHAT MATTERS MOST', text: 'Install | b | 3\nReliability | b | 3\nSpeed | b | 2\nEdit with words | a | 1\nChains | a | 1\nRelight | a | 1\nUpscalers | a | 1' },
    fields: [...NAMES, { key: 'head', label: 'First heading' }, { key: 'head2', label: 'Second heading' }, { key: 'text', label: 'Rounds: name | a or b | weight (one a line)' }],
    slots: PICS,
    boxOf: () => [1500, 900],
    draw(ctx, e, t, d, img) {
      const rows = lines(e.text).map(l => l.split('|').map(x => x.trim())).map(([n, w, wt]) => ({ n, w: /^b/i.test(w || '') ? 'b' : /^a/i.test(w || '') ? 'a' : '', wt: Math.max(0, num(wt, 1)) })).filter(r => r.w);
      const ca = rows.filter(r => r.w === 'a').length, cb = rows.filter(r => r.w === 'b').length;
      const wa = rows.filter(r => r.w === 'a').reduce((s, r) => s + r.wt, 0), wb = rows.filter(r => r.w === 'b').reduce((s, r) => s + r.wt, 0);
      const k = inOut(t, d, 0.3, 0.4), flipAt = Math.max(2, d * 0.45), f = eio(clamp((t - flipAt) / 0.8, 0, 1));
      const va = ca + (wa - ca) * f, vb = cb + (wb - cb) * f, mx = Math.max(ca, cb, wa, wb, 1);
      ctx.save(); ctx.globalAlpha *= k; panel(ctx, -740, -440, 1480, 880, e.accent);
      // the heading turns over
      ctx.save(); ctx.translate(0, -360); ctx.scale(1, Math.abs(Math.cos(f * Math.PI)) || 0.001);
      label(ctx, String(f < 0.5 ? e.head : e.head2 || '').toUpperCase(), 0, 0, `900 60px ${IMPACT}`, e.accent, 'center', 1360); ctx.restore();
      const grow = eo(clamp((t - 0.3) / 0.9, 0, 1));
      [[e.a, va, e.colA, img?.(e.img1), -200], [e.b, vb, e.colB, img?.(e.img2), 20]].forEach(([name, v, col, pic, y]) => {
        avatar(ctx, pic, name, col, -620, y + 40, 120);
        label(ctx, String(name || '').toUpperCase(), -530, y - 10, `900 40px ${IMPACT}`, e.color, 'left', 600);
        const W = 900, w = Math.max(14, W * v / mx * grow);
        ctx.fillStyle = 'rgba(255,255,255,.08)'; rr(ctx, -530, y + 30, W, 70, 12); ctx.fill(); ctx.fillStyle = col; rr(ctx, -530, y + 30, w, 70, 12); ctx.fill();
        label(ctx, String(Math.round(v * grow)), -530 + w + 22, y + 68, `900 70px ${IMPACT}`, col, 'left');
      });
      // who leads, and the rounds that count for more
      const lead = va === vb ? '' : va > vb ? e.a : e.b;
      if (lead) { ctx.save(); ctx.globalAlpha *= grow; label(ctx, `${String(lead).toUpperCase()} LEADS`, 0, 230, `900 56px ${IMPACT}`, va > vb ? e.colA : e.colB, 'center', 1300); ctx.restore(); }
      if (f > 0) { const heavy = rows.filter(r => r.wt > 1).map(r => `${r.n} ×${r.wt}`).join('   ·   ');
        ctx.save(); ctx.globalAlpha *= f; label(ctx, heavy, 0, 330, `700 38px ${SANS}`, e.color, 'center', 1360); ctx.restore(); }
      ctx.restore();
    } },

  // Two trophies: Best Generator, Biggest Studio
  vxTrophies: { name: 'Two trophies', group: 'Versus', box: [1700, 820], defaults: { ...VS, a: 'Draw Things', b: 'Protoart Studio', colA: '#ff8a1f', colB: '#2a7cff', text: 'BEST GENERATOR', sub: 'BIGGEST STUDIO' },
    fields: [{ key: 'text', label: 'Left award' }, { key: 'a', label: 'Left winner' }, { key: 'sub', label: 'Right award' }, { key: 'b', label: 'Right winner' }],
    slots: PICS,
    draw(ctx, e, t, d, img) {
      const k = inOut(t, d, 0.3, 0.4);
      ctx.save(); ctx.globalAlpha *= k; panel(ctx, -840, -400, 1680, 800, 'rgba(255,255,255,.16)');
      [[-420, e.text, e.a, e.colA, img?.(e.img1), 0.2], [420, e.sub, e.b, e.colB, img?.(e.img2), 0.7]].forEach(([x, award, who, col, pic, at]) => {
        const s = back(clamp((t - at) / 0.45, 0, 1)), glow = 0.5 + 0.5 * Math.sin(t * 3 + x);
        ctx.save(); ctx.translate(x, -60); ctx.scale(s, s);
        const g = ctx.createRadialGradient(0, -40, 10, 0, -40, 320); g.addColorStop(0, `rgba(255,214,10,${0.35 + 0.15 * glow})`); g.addColorStop(1, 'rgba(255,214,10,0)'); ctx.fillStyle = g; ctx.fillRect(-340, -360, 680, 640);
        const gold = ctx.createLinearGradient(-130, 0, 130, 0); gold.addColorStop(0, '#b8860b'); gold.addColorStop(0.5, '#ffe27a'); gold.addColorStop(1, '#b8860b');
        ctx.fillStyle = gold; ctx.beginPath(); ctx.moveTo(-130, -240); ctx.lineTo(130, -240); ctx.quadraticCurveTo(125, -60, 0, -20); ctx.quadraticCurveTo(-125, -60, -130, -240); ctx.fill();
        ctx.lineWidth = 22; ctx.strokeStyle = gold; ctx.beginPath(); ctx.arc(-130, -170, 55, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke(); ctx.beginPath(); ctx.arc(130, -170, 55, Math.PI * 1.5, Math.PI * 0.5); ctx.stroke();
        ctx.fillRect(-22, -30, 44, 80); ctx.fillRect(-110, 50, 220, 40); ctx.fillStyle = '#2b2b2b'; ctx.fillRect(-140, 90, 280, 70);
        avatar(ctx, pic, who, col, 0, -150, 110);
        ctx.restore();
        ctx.save(); ctx.globalAlpha *= clamp((t - at - 0.3) / 0.3, 0, 1);
        label(ctx, String(award || '').toUpperCase(), x, 200, `900 52px ${IMPACT}`, e.accent, 'center', 760);
        label(ctx, String(who || ''), x, 275, `800 50px ${SANS}`, e.color, 'center', 760);
        ctx.restore();
      });
      ctx.restore();
    } },

  // Who should pick which: two columns
  vxPick: { name: 'Who should pick which', group: 'Versus', box: [1760, 820], multiline: ['listA', 'listB'],
    defaults: { ...VS, head: 'WHO SHOULD PICK WHICH', listA: 'You edit and finish pictures\nYou build workflows (Chain)\nYou want open source, no account\nYou have ComfyUI / A1111 models', listB: 'You want App Store updates\nYou make on iPhone and iPad\nYou make video\nYou want free cloud compute' },
    fields: [{ key: 'head', label: 'Heading' }, NAMES[0], { key: 'listA', label: 'Pick it if… (one a line)' }, NAMES[1], { key: 'listB', label: 'Pick it if… (one a line)' }],
    slots: PICS,
    draw(ctx, e, t, d, img) {
      const k = inOut(t, d, 0.3, 0.4);
      ctx.save(); ctx.globalAlpha *= k;
      label(ctx, String(e.head || '').toUpperCase(), 0, -360, `900 66px ${IMPACT}`, e.accent, 'center', 1600);
      [[-440, e.a, e.colA, img?.(e.img1), lines(e.listA), -1], [440, e.b, e.colB, img?.(e.img2), lines(e.listB), 1]].forEach(([x, name, col, pic, items, dir]) => {
        const ck = eo(clamp((t - 0.2) / 0.4, 0, 1));
        ctx.save(); ctx.translate(dir * (1 - ck) * 400, 0); panel(ctx, x - 410, -280, 820, 640, col);
        avatar(ctx, pic, name, col, x - 320, -190, 100);
        label(ctx, `PICK ${String(name || '').toUpperCase()} IF…`, x - 250, -190, `900 46px ${IMPACT}`, col, 'left', 630);
        items.slice(0, 5).forEach((it, i) => { const ik = eo(clamp((t - 0.6 - i * 0.3) / 0.25, 0, 1)); ctx.save(); ctx.globalAlpha *= ik;
          ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x - 340, -70 + i * 100, 12, 0, 7); ctx.fill();
          label(ctx, it, x - 305, -68 + i * 100, `600 44px ${SANS}`, e.color, 'left', 690); ctx.restore(); });
        ctx.restore();
      });
      ctx.restore();
    } },

  // Both apps, one models folder: arrows into it
  vxFolder: { name: 'Shared models folder', group: 'Versus', box: [1500, 800], defaults: { ...VS, text: 'Your models, in both', sub: 'Protoart reads Draw Things’ Models folder and sets up the same models' },
    fields: [NAMES[0], NAMES[1], { key: 'text', label: 'Folder label' }, { key: 'sub', label: 'Line under it' }],
    slots: PICS,
    draw(ctx, e, t, d, img) {
      const k = inOut(t, d, 0.3, 0.4);
      ctx.save(); ctx.globalAlpha *= k; panel(ctx, -740, -385, 1480, 790, 'rgba(255,255,255,.16)');
      avatar(ctx, img?.(e.img1), e.a, e.colA, -560, -170, 170); avatar(ctx, img?.(e.img2), e.b, e.colB, 560, -170, 170);
      label(ctx, String(e.a || ''), -560, -40, `800 44px ${SANS}`, e.color, 'center', 420); label(ctx, String(e.b || ''), 560, -40, `800 44px ${SANS}`, e.color, 'center', 420);
      // the folder
      const fs = back(clamp((t - 0.3) / 0.4, 0, 1)); ctx.save(); ctx.translate(0, 120); ctx.scale(fs, fs);
      ctx.fillStyle = '#e0a526'; rr(ctx, -190, -120, 150, 50, 14); ctx.fill(); ctx.fillStyle = '#f5c242'; rr(ctx, -190, -90, 380, 230, 20); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.fillRect(-190, -40, 380, 6); label(ctx, '🧠', 0, 30, EMOJI(90), '#000', 'center'); ctx.restore();
      // arrows, drawn in, a dot travelling along each
      const arrow = (x0, y0, x1, y1, col, at) => { const g = eio(clamp((t - at) / 0.6, 0, 1)); if (g <= 0) return;
        const mx = (x0 + x1) / 2, my = Math.min(y0, y1) + 40, pt = s => [(1 - s) ** 2 * x0 + 2 * (1 - s) * s * mx + s * s * x1, (1 - s) ** 2 * y0 + 2 * (1 - s) * s * my + s * s * y1];
        ctx.beginPath(); for (let i = 0; i <= 30; i++) { const [px, py] = pt(i / 30 * g); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.strokeStyle = col; ctx.setLineDash([2, 22]); ctx.stroke(); ctx.setLineDash([]);
        if (g >= 1) { const s = (t * 0.6) % 1, [px, py] = pt(s); ctx.beginPath(); ctx.arc(px, py, 12, 0, 7); ctx.fillStyle = col; ctx.fill(); } };
      arrow(-470, -80, -210, 120, e.colA, 0.7); arrow(470, -80, 210, 120, e.colB, 0.9);
      ctx.save(); ctx.globalAlpha *= clamp((t - 0.6) / 0.4, 0, 1);
      label(ctx, String(e.text || '').toUpperCase(), 0, 300, `900 54px ${IMPACT}`, e.accent, 'center', 1200);
      if (e.sub) label(ctx, String(e.sub), 0, 370, `600 40px ${SANS}`, e.color, 'center', 1300);
      ctx.restore(); ctx.restore();
    } },
  // The ending's question to the viewers, pointing down to the comments
  vxAsk: { name: 'Ask the viewers', group: 'Versus', box: [1500, 560], multiline: ['text'], defaults: { head: 'TELL ME IN THE COMMENTS', text: 'Which round surprised you?\nWhat should Protoart add next?', accent: '#ffd60a', color: '#ffffff' },
    fields: [{ key: 'head', label: 'Heading' }, { key: 'text', label: 'Questions (one a line)' }],
    draw(ctx, e, t, d) {
      const qs = lines(e.text).slice(0, 3), k = inOut(t, d, 0.3, 0.35), h = 190 + qs.length * 90;
      ctx.save(); ctx.globalAlpha *= k; panel(ctx, -700, -h / 2 - 40, 1400, h, e.accent);
      label(ctx, `💬 ${String(e.head || '').toUpperCase()}`, 0, -h / 2 + 30, `900 54px ${IMPACT}`, e.accent, 'center', 1300);
      qs.forEach((q, i) => { const ik = eo(clamp((t - 0.4 - i * 0.4) / 0.3, 0, 1)); ctx.save(); ctx.globalAlpha *= ik; ctx.translate(0, (1 - ik) * 30); label(ctx, q, 0, -h / 2 + 130 + i * 90, `700 50px ${SANS}`, e.color, 'center', 1300); ctx.restore(); });
      const b = Math.sin(t * 5) * 14; ctx.save(); ctx.translate(0, h / 2 + 40 + b); ctx.fillStyle = e.accent; ctx.beginPath(); ctx.moveTo(-50, -30); ctx.lineTo(50, -30); ctx.lineTo(0, 30); ctx.closePath(); ctx.fill(); ctx.restore();
      ctx.restore();
    } },
  // (1.24) THREE OR MORE: the scoreboard as one row, an avatar, a name and points for each; a point pops in with a +1,
  // and a crown over whoever leads. players: [{ key, name, color, img }]; steps: [{ t, pts: { key: n } }]
  vsScoreN: { name: 'Scoreboard (3 or more)', group: 'Versus', hidden: true, box: [1840, 230], defaults: { players: [], steps: [], accent: '#ffd60a', color: '#ffffff' },
    slots: [1, 2, 3, 4, 5, 6, 7, 8].map(i => ({ key: 'img' + i, label: `Picture ${i}` })),
    slotsFor: e => (e.players || []).map((p, i) => ({ key: 'img' + (i + 1), label: `${p.name || `Picture ${i + 1}`}’s picture` })),
    draw(ctx, e, t, d, img) {
      const P = (e.players || []).slice(0, 8), n = P.length; if (!n) return;
      const steps = e.steps || [], k = inOut(t, d, 0.35, 0.35);
      let si = 0; for (let i = 0; i < steps.length; i++) if (steps[i].t <= t + 1e-6) si = i;
      const now = steps[si]?.pts || {}, was = si > 0 ? steps[si - 1].pts : {}, since = t - (steps[si]?.t ?? -9);
      const top = Math.max(0, ...P.map(p => now[p.key] || 0)), leaders = P.filter(p => (now[p.key] || 0) === top);
      const W = 1820, slot = W / n, av = Math.min(118, slot * 0.36);
      ctx.save(); ctx.globalAlpha *= k; ctx.translate(0, (1 - eo(clamp(t / 0.35, 0, 1))) * -120);
      panel(ctx, -W / 2, -100, W, 200, e.accent, 26);
      P.forEach((p, i) => {
        const cx = -W / 2 + slot * (i + 0.5), pts = now[p.key] || 0, got = si > 0 && since < 0.9 && pts > (was[p.key] || 0);
        const pop = got ? 1 + 0.35 * Math.sin(clamp(since / 0.5, 0, 1) * Math.PI) : 1;
        if (i) { ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(-W / 2 + slot * i - 1, -78, 2, 156); }
        const ax = cx - slot * 0.22;
        avatar(ctx, img?.(e['img' + (i + 1)] || p.img), p.name, p.color, ax, -8, av);
        if (top > 0 && leaders.length === 1 && leaders[0] === p) label(ctx, '👑', ax, -8 - av / 2 - 22, EMOJI(Math.round(av * 0.42)), '#fff', 'center');
        ctx.save(); ctx.translate(cx + slot * 0.2, -18); ctx.scale(pop, pop);
        label(ctx, String(pts), 0, 0, `900 ${Math.round(Math.min(96, slot * 0.3))}px ${IMPACT}`, p.color, 'center');
        ctx.restore();
        label(ctx, String(p.name || '').toUpperCase(), cx, 64, `900 ${Math.round(Math.min(40, slot * 0.14))}px ${IMPACT}`, e.color, 'center', slot - 24);
        if (got) { ctx.save(); ctx.globalAlpha *= 1 - clamp(since / 0.9, 0, 1); label(ctx, '+1', cx + slot * 0.2 + 40, -60 - since * 60, `900 44px ${IMPACT}`, e.accent, 'left'); ctx.restore(); }
      });
      ctx.restore();
    } },

  // (1.24) THREE OR MORE: the intro, each one slamming in after the other, VS between them
  vsIntroN: { name: 'Intro (3 or more)', group: 'Versus', hidden: true, box: [1920, 1080], defaults: { players: [], text: '', accent: '#ffd60a', color: '#ffffff' },
    slots: [1, 2, 3, 4, 5, 6, 7, 8].map(i => ({ key: 'img' + i, label: `Picture ${i}` })),
    slotsFor: e => (e.players || []).map((p, i) => ({ key: 'img' + (i + 1), label: `${p.name || `Picture ${i + 1}`}’s picture` })),
    draw(ctx, e, t, d, img, W = 1920, H = 1080) {
      const P = (e.players || []).slice(0, 8), n = P.length; if (!n) return;
      const out = eio(clamp((d - t) / 0.35, 0, 1)), per = Math.min(0.45, (d - 1) / Math.max(1, n));
      ctx.save(); ctx.globalAlpha *= out;
      ctx.fillStyle = 'rgba(6,4,12,.92)'; ctx.fillRect(-W / 2, -H / 2, W, H);
      const cols = n <= 4 ? n : Math.ceil(n / 2), rows = n <= 4 ? 1 : 2, cw = (W - 160) / cols, s = Math.min(cw * 0.62, rows === 1 ? 330 : 250);
      P.forEach((p, i) => {
        const r = Math.floor(i / cols), c = i % cols, inRow = Math.min(cols, n - r * cols);
        const x = (c - (inRow - 1) / 2) * cw, y = rows === 1 ? -40 : -200 + r * 380;
        const kk = clamp((t - 0.15 - i * per) / 0.3, 0, 1); if (kk <= 0) return;
        const z = 1 + (1 - eo(kk)) * 1.8;
        ctx.save(); ctx.translate(x, y); ctx.scale(z, z); ctx.globalAlpha *= eo(kk);
        avatar(ctx, img?.(e['img' + (i + 1)] || p.img), p.name, p.color, 0, 0, s);
        ctx.restore();
        ctx.save(); ctx.globalAlpha *= eo(kk); label(ctx, String(p.name || '').toUpperCase(), x, y + s / 2 + 42, `900 ${rows === 1 ? 50 : 40}px ${IMPACT}`, p.color, 'center', cw - 30); ctx.restore();
        if (c < inRow - 1) { const vk = clamp((t - 0.3 - (i + 1) * per) / 0.25, 0, 1); if (vk > 0) { ctx.save(); ctx.globalAlpha *= vk; label(ctx, 'VS', x + cw / 2, y, `900 ${rows === 1 ? 84 : 64}px ${IMPACT}`, e.accent, 'center'); ctx.restore(); } }
      });
      if (e.text) { const tk = clamp((t - 0.3 - n * per) / 0.4, 0, 1); ctx.save(); ctx.globalAlpha *= tk; label(ctx, String(e.text), 0, H / 2 - 110, `700 50px ${SANS}`, e.color, 'center', W - 200); ctx.restore(); }
      ctx.restore();
    } },

  // (1.24) THREE OR MORE: the results, each round and who took it, then the points
  vsResultsN: { name: 'Results (3 or more)', group: 'Versus', hidden: true, box: [1500, 1000], defaults: { players: [], rows: [], head: 'THE RESULTS', accent: '#ffd60a', color: '#ffffff' },
    draw(ctx, e, t, d) {
      const P = e.players || [], rows = (e.rows || []).slice(0, 12), k = inOut(t, d, 0.35, 0.35);
      const lh = Math.min(64, 560 / Math.max(1, rows.length)), h = 150 + rows.length * lh + 150, y0 = -h / 2;
      ctx.save(); ctx.globalAlpha *= k; panel(ctx, -720, y0, 1440, h, e.accent);
      label(ctx, String(e.head || '').toUpperCase(), 0, y0 + 70, `900 64px ${IMPACT}`, e.accent, 'center', 1300);
      rows.forEach((r, i) => {
        const y = y0 + 150 + i * lh + lh / 2, rk = eo(clamp((t - 0.3 - i * 0.18) / 0.25, 0, 1)); if (rk <= 0) return;
        ctx.save(); ctx.globalAlpha *= rk;
        label(ctx, String(r.name || ''), -640, y, `700 ${Math.round(lh * 0.62)}px ${SANS}`, e.color, 'left', 760);
        const w = P.find(p => p.key === r.winner);
        const chip = w ? String(w.name || '').toUpperCase() : r.winner === 'tie' ? 'TIE' : '—', col = w ? w.color : 'rgba(255,255,255,.25)';
        ctx.font = `900 ${Math.round(lh * 0.5)}px ${IMPACT}`; const cw = Math.min(520, ctx.measureText(chip).width + 50);
        ctx.fillStyle = col; rr(ctx, 640 - cw, y - lh * 0.4, cw, lh * 0.8, lh * 0.4); ctx.fill();
        label(ctx, chip, 640 - cw / 2, y + 2, `900 ${Math.round(lh * 0.5)}px ${IMPACT}`, '#fff', 'center', cw - 20);
        ctx.restore();
      });
      // the points, most first
      const pk = clamp((t - 0.4 - rows.length * 0.18) / 0.35, 0, 1);
      if (pk > 0) {
        const tot = P.map(p => ({ ...p, n: rows.filter(r => r.winner === p.key).length })).sort((a, b) => b.n - a.n);
        const yb = y0 + h - 80, sw = 1360 / Math.max(1, tot.length);
        ctx.save(); ctx.globalAlpha *= pk;
        tot.forEach((p, i) => { const x = -680 + sw * (i + 0.5); label(ctx, `${p.n}`, x - 10, yb, `900 56px ${IMPACT}`, p.color, 'right'); label(ctx, String(p.name || ''), x, yb + 2, `700 28px ${SANS}`, e.color, 'left', sw / 2 + 10); });
        ctx.restore();
      }
      ctx.restore();
    } },
};

// They play at their own pace however long the clip is: each reveals, then holds (a stopwatch keeps real time)
for (const def of Object.values(VS_EXTRAS)) def.realTime = true;
