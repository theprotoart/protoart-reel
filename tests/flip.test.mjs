// (1.12) ↔ FLIP: a picture or video mirrored side to side inside its box, in the export the Rust core draws as in the
// editor (compositor.js drawMedia scales by −1 after the turn and the stabilizing, frameplan.js the same as a matrix).
import test from 'node:test';
import assert from 'node:assert/strict';
import { framePlan } from '../app/renderer/lib/frameplan.js';

const props = o => ({ x: 0.5, y: 0.5, scale: 1, rotation: 0, opacity: 1, crop: [0, 0, 0, 0], ...o });
const clip = (o = {}, p = {}) => ({ id: 'c1', type: 'media', media: 'a', track: 't1', start: 0, duration: 2, in: 0, speed: 1, props: props(p), transIn: { type: 'none', dur: 0.5 }, transOut: { type: 'none', dur: 0.5 }, ...o });
const docOf = c => ({ canvas: { width: 320, height: 180, background: '#000000' }, media: [{ id: 'a', kind: 'image', file: 'a.png', width: 400, height: 300 }], tracks: [{ id: 't1' }], clips: [c] });
const at = (M, u, v) => [M[0] * u + M[2] * v + M[4], M[1] * u + M[3] * v + M[5]];
const box = l => { const [x0, y0] = at(l.m, l.rect[0], l.rect[1]), [x1, y1] = at(l.m, l.rect[2], l.rect[3]); return [Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)].map(v => +v.toFixed(6)); };

for (const [name, p] of [['full size', {}], ['smaller, moved, cropped', { scale: 0.45, x: 0.3, y: 0.6, crop: [0.1, 0.05, 0.2, 0] }], ['turned', { rotation: 30, scale: 0.6 }]]) {
  test(`a flipped picture fills the same place, mirrored (${name})`, () => {
    const a = framePlan(docOf(clip({}, p)), 1, 320, 180), b = framePlan(docOf(clip({ flipX: true }, p)), 1, 320, 180);
    assert.ok(!a.why && !b.why, a.why || b.why);
    const [la, lb] = [a.layers[0], b.layers[0]];
    assert.deepEqual(lb.rect, la.rect, 'the same part of the picture');
    // the source's left edge lands where its right edge was: the picture mirrored about its box's middle
    const [cx, cy] = [p.x ?? 0.5, p.y ?? 0.5].map((v, i) => v * [320, 180][i]);
    const rot = ((p.rotation || 0) * Math.PI) / 180, ax = [Math.cos(rot), Math.sin(rot)];
    for (const [u, v] of [[la.rect[0], la.rect[1]], [la.rect[2], la.rect[3]], [(la.rect[0] + la.rect[2]) / 2, la.rect[1]]]) {
      const [xa, ya] = at(la.m, u, v), [xb, yb] = at(lb.m, u, v);
      // along the box's own width the two are opposite; across it the same
      const da = (xa - cx) * ax[0] + (ya - cy) * ax[1], db = (xb - cx) * ax[0] + (yb - cy) * ax[1];
      const ea = -(xa - cx) * ax[1] + (ya - cy) * ax[0], eb = -(xb - cx) * ax[1] + (yb - cy) * ax[0];
      assert.ok(Math.abs(da + db) < 1e-6 && Math.abs(ea - eb) < 1e-6, `point ${u},${v}: ${da},${ea} vs ${db},${eb}`);
    }
    if (!p.rotation) assert.deepEqual(box(lb), box(la), 'the same box on the canvas');
  });
}

test('flipping twice is the picture as it was; pointer effects on a flipped picture are mirrored with it (1.12)', () => {
  const a = framePlan(docOf(clip()), 1, 320, 180), b = framePlan(docOf(clip({ flipX: false })), 1, 320, 180);
  assert.deepEqual(b.layers[0].m, a.layers[0].m);
  const d = docOf(clip({ flipX: true, cursor: { show: true } }));
  d.media[0].kind = 'video'; d.media[0].cursor = 'a-cursor.json';
  d.clips[0].cursor = { show: true, highlight: true, magnify: true };
  // the pointer a quarter of the way in on the source: three quarters across on the mirrored picture
  const p = framePlan(d, 1, 320, 180, undefined, () => ({ x: 0.25, y: 0.5, pt: 1440 }));
  assert.ok(!p.why, p.why);
  const ink = p.layers.filter(l => l.ink).pop().ink, sh = ink.shapes[0];
  const [px] = at(ink.m, sh.x, sh.y);
  assert.ok(Math.abs(px - 220) < 1e-6, `the highlight at ${px} (the picture spans 40–280: a quarter in from its right edge)`);
  // and the picture there is the source's quarter: the same point through the picture's own matrix
  const pic = p.layers[0], [qx] = at(pic.m, 0.25 * 400, 0.5 * 300);
  assert.ok(Math.abs(qx - px) < 1e-6, `${qx} vs ${px}`);
  // the magnifier shows the mirrored picture too (its matrix flips x)
  const lens = p.layers.find(l => l.look && l.media);
  assert.ok(lens.m[0] < 0, 'mirrored lens');
});

test('pointer effects on a stabilized picture move with it, cut to its box (1.12)', async () => {
  const d = docOf(clip({ cursor: { show: true, highlight: true } }));
  d.media[0].kind = 'video'; d.media[0].cursor = 'a-cursor.json';
  d.clips[0].stab = { rate: 10, zoom: 1.1, smooth: 0.5, x: Array.from({ length: 21 }, (_, i) => (i % 2 ? 0.03 : -0.03)), y: Array.from({ length: 21 }, (_, i) => (i % 3 ? 0.02 : -0.02)), r: Array.from({ length: 21 }, (_, i) => (i % 2 ? 0.01 : -0.01)) };
  const { stabilizeAt } = await import('../app/renderer/lib/stabilize.js');
  const s = stabilizeAt(d.clips[0].stab, 1);
  assert.ok(s && Math.abs(s.x) > 1e-3 && Math.abs(s.rot) > 1e-4, `a real shake to take out: ${JSON.stringify(s)}`);
  const p = framePlan(d, 1, 320, 180, undefined, () => ({ x: 0.3, y: 0.6, pt: 1440 }));
  assert.ok(!p.why, p.why);
  const ink = p.layers.filter(l => l.ink).pop().ink, sh = ink.shapes[0];
  const [ix, iy] = at(ink.m, sh.x, sh.y), [qx, qy] = at(p.layers[0].m, 0.3 * 400, 0.6 * 300);
  assert.ok(Math.abs(ix - qx) < 1e-6 && Math.abs(iy - qy) < 1e-6, `effect at ${ix},${iy}; picture point at ${qx},${qy}`);
  assert.ok(ink.cut, 'cut to the box, as the editor clips a stabilized picture');
});

test('pointer effects on a brightened or desaturated picture: their colours changed as the editor’s filter does (1.12)', async () => {
  const { filterColor } = await import('../app/renderer/lib/frameplan.js');
  // brightness(2) then saturate(0), as frame.rs's own test: (100, 50, 0) → (200, 100, 0) → grey 114.1
  const g = filterColor([100, 50, 0, 0.7], { bright: 2, sat: 0 });
  assert.ok(g.slice(0, 3).every(v => Math.abs(v - 114.1) < 0.05) && g[3] === 0.7, String(g));
  const d = docOf(clip({ cursor: { show: true, highlight: true, magnify: true } }, { bright: 1.4, sat: 0.5 }));
  d.media[0].kind = 'video'; d.media[0].cursor = 'a-cursor.json';
  const p = framePlan(d, 1, 320, 180, undefined, () => ({ x: 0.5, y: 0.5, pt: 1440 }));
  assert.ok(!p.why, p.why);
  const ink = p.layers.filter(l => l.ink).pop().ink;
  assert.deepEqual(ink.shapes[0].c0, filterColor([255, 214, 10, 0.45], { bright: 1.4, sat: 0.5 }), 'the highlight’s yellow, brightened and paler');
  assert.ok(p.layers.find(l => l.look && l.media && l !== p.layers[0])?.filter?.bright === 1.4, 'the magnifier filtered as the picture');
  // a blur still goes to the editor (it would blur the effects too)
  d.clips[0].props.blur = 3;
  assert.match(framePlan(d, 1, 320, 180, undefined, () => ({ x: 0.5, y: 0.5, pt: 1440 })).why || '', /blurred/);
});
