// (1.21) The versus video's working-out: rounds, scores, the results table, the pointer's side, the layout.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spreadPicture, VS, roundSpans, tally, scoreSteps, tableRows, pointerSides, clipRect, versusLayout, sidesOf, refitRounds, winnersFromTable, highlightList } from '../app/renderer/lib/versus.js';
import { picFit } from '../app/renderer/lib/elements.js';

test('rounds: split at each MARK or clap, named from your list; none: split evenly by the names', () => {
  const r = roundSpans(10, 70, [30, 50, 9, 70.2, 69.8], ['Speed', 'Quality']);
  assert.deepEqual(r.map(x => [x.name, x.t0, x.t1]), [['Speed', 10, 30], ['Quality', 30, 50], ['Round 3', 50, 70]]);
  const e = roundSpans(0, 60, [], ['A', 'B', 'C']);
  assert.deepEqual(e.map(x => [x.name, x.t0, x.t1]), [['A', 0, 20], ['B', 20, 40], ['C', 40, 60]]);
  assert.equal(roundSpans(0, 60, [], []).length, 1);
  assert.equal(roundSpans(0, 3, [], ['A', 'B', 'C', 'D']).length, 1, 'a very short take: not cut into slivers');
});

test('scores: a point per round won, a tie scores nothing, each landing just before its round ends', () => {
  const rounds = [{ t0: 0, t1: 10, winner: 'a' }, { t0: 10, t1: 20, winner: 'tie' }, { t0: 20, t1: 30, winner: 'b' }, { t0: 30, t1: 40, winner: 'a' }];
  assert.deepEqual(tally(rounds), { a: 2, b: 1, winner: 'a', byPoints: 'a' });
  assert.deepEqual(scoreSteps(rounds, 1), [{ t: 0, a: 0, b: 0 }, { t: 10 - VS.settle - 1, a: 1, b: 0 }, { t: 30 - VS.settle - 1, a: 1, b: 1 }, { t: 40 - VS.settle - 1, a: 2, b: 1 }]);
  assert.equal(tally([{ winner: 'a' }, { winner: 'b' }]).winner, 'tie');
  assert.equal(tableRows([{ name: 'Speed', winner: 'a' }, { name: 'A | B', winner: 'tie' }, { name: 'Price', winner: null }]), 'R1 Speed | ✓* | –\nR2 A   B | = | =\nR3 Price |  | '); // (1.23: every round, numbered; one not decided yet blank)
});

test('the spotlight follows the pointer from one window to the other, holding before it moves', () => {
  // window ① at (0,0) 800×600, window ② at (900,0) 800×600; the pointer over ① for 3 s, a quick pass over ② (0.2 s),
  // back over ①, then over ② from 6 s
  const points = [];
  for (let ms = 0; ms <= 9000; ms += 33) {
    const x = ms < 3000 ? 400 : ms < 3200 ? 1200 : ms < 6000 ? 400 : 1200;
    points.push([ms, x, 300]);
  }
  const data = { points, window: { frames: [[0, 0, 0, 800, 600]] }, window2: { frames: [[0, 900, 0, 800, 600]] } };
  const sides = pointerSides(data, { start: 20, in: 0, speed: 1 }, 0, 20, 29);
  assert.deepEqual(sides.map(s => s[1]), ['a', 'b']);
  assert.ok(Math.abs(sides[1][0] - 6) < 0.1, `moves at about 6 s: ${sides[1][0]}`);
  assert.deepEqual(pointerSides({ points, window: { frames: [] } }, { start: 0 }, 0, 0, 9), [], 'no second window: no spotlight');
});

test('layout: each window in its half, under the scoreboard; its place as fractions of the picture', () => {
  for (const [w, h] of [[1600, 1000], [1200, 1300], [2560, 1440]]) {
    const pa = versusLayout(1920, 1080, w, h, 0), pb = versusLayout(1920, 1080, w, h, 1);
    const ra = clipRect(1920, 1080, w, h, pa), rb = clipRect(1920, 1080, w, h, pb);
    assert.ok(ra[0] >= 0 && ra[0] + ra[2] <= 0.5 + 1e-3 && rb[0] >= 0.5 - 1e-3 && rb[0] + rb[2] <= 1 + 1e-3, `${w}×${h}: halves`);
    assert.ok(ra[1] >= 0.13, `${w}×${h}: room for the scoreboard above (${ra[1]})`);
    assert.ok(ra[1] + ra[3] <= 1, `${w}×${h}: inside the picture`);
  }
});

test('two windows: the pointer shows on one only, the one it’s over; where they overlap, the one last clicked in', async () => {
  const { cursorAt, pointerWindow } = await import('../app/renderer/cursor.js');
  // ① at (0,0) 1000×700, ② at (600,100) 1000×700: they overlap from x 600 to 1000
  const data = { points: [[0, 300, 300], [1000, 800, 400], [2000, 800, 400], [3000, 1400, 400], [4000, 800, 400]],
    clicks: [[3000, 'l']], window: { frames: [[0, 0, 0, 1000, 700]] }, window2: { frames: [[0, 600, 100, 1000, 700]] } };
  // only over ①
  assert.ok(cursorAt(data, 0, 0, 0, 'window')); assert.equal(cursorAt(data, 0, 0, 0, 'window2'), null);
  // in the overlap with nothing clicked yet: one of them (the nearer middle), never both
  const w = pointerWindow(data, 1500, 800, 400);
  assert.ok(w === 'window' || w === 'window2');
  assert.equal(!!cursorAt(data, 0, 1.5, 0, 'window'), w === 'window'); assert.equal(!!cursorAt(data, 0, 1.5, 0, 'window2'), w === 'window2');
  // clicked in ② (at x 1400, only ②): back in the overlap, it's ②'s, never both
  assert.equal(pointerWindow(data, 4000, 800, 400), 'window2');
  assert.equal(cursorAt(data, 0, 4, 0, 'window'), null);
  assert.ok(cursorAt(data, 0, 4, 0, 'window2'));
  // one window recorded on its own (no window2): (1.24) only while it's over that window, so several windows recorded
  // at the same time don't all show it
  const one = { points: data.points, window: data.window };
  assert.ok(cursorAt(one, 0, 0, 0));
  assert.equal(cursorAt(one, 0, 3, 0), null);
});

test('fixing a result: the overall winner can be picked whatever the score; sides swap; the results read back', () => {
  const rounds = [{ name: 'Speed', winner: 'a' }, { name: 'Price', winner: 'b' }];
  assert.equal(tally(rounds).winner, 'tie');
  assert.equal(tally(rounds, 'b').winner, 'b');
  assert.equal(tally(rounds, 'auto').winner, 'tie');
  assert.deepEqual(sidesOf({ swap: true }), ['b', 'a']);
  const t = tableRows(rounds, true);
  assert.equal(t, 'R1 Speed | – | ✓*\nR2 Price | ✓* | –', 'swapped: B in the left column');
  assert.deepEqual(winnersFromTable(t, true), ['a', 'b']);
  assert.deepEqual(winnersFromTable('X | = | =\nY | – | –'), ['tie', null]);
});

test('the rounds follow the take when it gets shorter (ums cut) and stay put when it does not', () => {
  const r = [{ t0: 10, t1: 30 }, { t0: 30, t1: 50 }];
  assert.equal(refitRounds(r, [10, 50], [10, 50]), r);
  assert.equal(refitRounds(r, undefined, [10, 30]), r);
  assert.deepEqual(refitRounds(r, [10, 50], [10, 30]).map(x => [x.t0, x.t1]), [[10, 20], [20, 30]]);
});

test('a picture in a box: logos and icons whole, a photo of the box shape filling it, or as chosen', () => {
  assert.equal(picFit('auto', 512, 512, 800, 560), 'fit', 'a square icon in a wide box: whole');
  assert.equal(picFit('auto', 1600, 1000, 800, 560), 'fill', 'a photo the shape of the box: fills it');
  assert.equal(picFit('auto', 1600, 1000, 800, 560, true), 'fit', 'see-through corners: whole');
  assert.equal(picFit('fill', 512, 512, 800, 560), 'fill');
  assert.equal(picFit('fit', 1600, 1000, 800, 560), 'fit');
});

test('a picture put in one versus graphic goes to every one showing that side, by name, else the same side', () => {
  const el = (kind, e) => ({ type: 'element', element: { kind, ...e } });
  const src = el('cmpVs', { cap1: 'Protoart Studio', cap2: 'DiffusionBee', img2: 'm-bee', img2Fit: 'fit' });
  const other = el('cmpVs', { cap1: 'DiffusionBee 2.5.3', cap2: 'App B' }); // no name matches: the same side, empty
  const swapped = el('cmpVs', { cap1: 'diffusionbee', cap2: 'Protoart Studio' }); // by name: the left one
  const score = el('vsScore', { text: 'Protoart Studio', sub: 'DiffusionBee' });
  const win = el('cmpWinner', { text: 'WINNER', sub: 'DiffusionBee' }), tie = el('cmpWinner', { text: 'IT’S A TIE', sub: 'A = B' });
  const doc = { clips: [src, other, swapped, score, win, tie], versus: { id: 'v', a: { name: 'Protoart Studio' }, b: { name: 'DiffusionBee' } } };
  assert.equal(spreadPicture(doc, src, 'img2'), 4);
  assert.equal(other.element.img2, 'm-bee');
  assert.equal(swapped.element.img1, 'm-bee'); assert.equal(swapped.element.img2, undefined);
  assert.equal(score.element.img2, 'm-bee'); assert.equal(score.element.img2Fit, 'fit');
  assert.equal(win.element.img1, 'm-bee'); assert.equal(tie.element.img1, undefined);
  assert.equal(doc.versus.b.pic.img, 'm-bee', 'kept for a rebuild');
});

test('(1.23) highlight shorts: one for each round decided (its last seconds, with its splash), and the finish', () => {
  const cfg = { a: { name: 'Reel' }, b: { name: 'Bee' }, rounds: [{ name: 'Speed', t0: 0, t1: 30, winner: 'a' }, { name: 'Price', t0: 30, t1: 36, winner: null }, { name: 'Ease', t0: 36, t1: 60, winner: 'b' }] };
  assert.deepEqual(highlightList(cfg).map(s => [s.from, Math.round(s.to * 10) / 10, s.title]), [
    [16, 30.2, 'Reel vs Bee · Speed'], [46, 60.2, 'Reel vs Bee · Ease'], [54, Math.round((60 + VS.table + VS.winner) * 10) / 10, 'Reel vs Bee · the winner']]);
  assert.deepEqual(highlightList({ ...cfg, rounds: cfg.rounds.map(r => ({ ...r, winner: null })) }), [], 'nothing decided: no shorts');
});

// (1.23) a versus piece trimmed on the timeline keeps its length; the intro trimmed: everything after it follows
import { versusTrimmed } from '../app/renderer/model.js';
test('versus intro trimmed shorter: the rounds, recordings, sounds and labels after it move up; lengths kept', () => {
  const doc = { tracks: [{ id: 't1' }, { id: 't2' }, { id: 'lk', locked: true }], labels: [{ t0: 5.8, t1: 60, vs: 'v1' }], markers: [{ t: 10 }], range: { in: 0, out: 100 },
    versusList: [{ id: 'v1' }],
    clips: [
      { id: 'i', name: 'Versus · intro', versus: 'v1', track: 't1', start: 0, duration: 3, element: { kind: 'cmpVs' } },
      { id: 'r', name: 'Versus · Round 1', versus: 'v1', track: 't1', start: 5.8, duration: 1.6, element: { kind: 'vsRound' } },
      { id: 'm', type: 'media', track: 't2', start: 5.8, duration: 50 },
      { id: 'k', type: 'media', track: 'lk', start: 20, duration: 5 },
    ] };
  const sh = versusTrimmed(doc, doc.clips[0], 'end', { start: 0, end: 5.8 });
  assert.ok(Math.abs(sh + 2.8) < 1e-9);
  const at = id => doc.clips.find(c => c.id === id).start;
  assert.ok(Math.abs(at('r') - 3) < 1e-9 && Math.abs(at('m') - 3) < 1e-9);
  assert.equal(at('k'), 20, 'a locked track stays');
  assert.ok(Math.abs(doc.labels[0].t0 - 3) < 1e-9 && Math.abs(doc.markers[0].t - 7.2) < 1e-9 && Math.abs(doc.range.out - 97.2) < 1e-9);
  assert.equal(doc.versusList[0].lens['Versus · intro'].d, 3);
  // a ROUND splash trimmed from its start: its end stays where it was on the next build
  const r = doc.clips[1]; r.start = 3.4; r.duration = 1.2;
  assert.equal(versusTrimmed(doc, r, 'start', { start: 3, end: 4.6 }), 0);
  assert.deepEqual(doc.versusList[0].lens['Versus · Round 1'], { d: 1.2, end: true });
});
