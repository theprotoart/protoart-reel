// (1.12) Characters: a pose stands in the bottom-right corner, a new pose takes the old one's place (the same bottom,
// edge and head size), pointing poses turn to point at the middle, and a pose clicked mid-clip changes it from there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { placeProps, swapProps, standing, facesMiddle, putPose, poseSize } from '../app/renderer/lib/characters.js';

const canvas = { width: 1920, height: 1080 };
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} ≉ ${b}`);
const doc = () => ({ canvas: { ...canvas }, tracks: [{ id: 'v', name: 'Video' }], media: [{ id: 'scr', kind: 'video', width: 1920, height: 1080 }],
  clips: [{ id: 's', type: 'media', media: 'scr', track: 'v', start: 0, duration: 30, props: { x: 0.5, y: 0.5, scale: 1, rotation: 0, opacity: 1, crop: [0, 0, 0, 0] } }] });
const pic = (id, w, h, extra = {}) => ({ id, kind: 'image', width: w, height: h, name: id, charPose: 'protoart/' + id, ...extra });

test('a pose stands in the bottom-right corner, its feet on the bottom edge, 46% of the frame tall', () => {
  const m = pic('a', 1200, 1300), p = placeProps(canvas, m, {});
  const s = standing(canvas, m, p);
  assert.equal(s.side, 'right');
  near(s.bottom, 1080, 1e-6); near(s.height, 1080 * 0.46, 1e-6); near(s.edge, 1920 * (1 - 0.015), 1e-6);
  // a whole-body pose 1.3× as tall
  near(standing(canvas, m, placeProps(canvas, m, { full: true })).height, 1080 * 0.46 * 1.3, 1e-6);
  // on the left: its outer edge at the left margin
  const l = standing(canvas, m, placeProps(canvas, m, {}, 'left'));
  assert.equal(l.side, 'left'); near(l.edge, 1920 * 0.015, 1e-6);
  // a tall frame (9:16): no wider than half the frame
  const v = { width: 1080, height: 1920 }, pv = placeProps(v, m, {});
  const sv = standing(v, m, pv); near(sv.height * (1200 / 1300), 540, 1e-6);
});

test('a new pose takes the place of the old one: the same side, edge and bottom, the head the same size', () => {
  const a = pic('a', 1200, 1300), b = pic('b', 1700, 1000);
  const moved = { ...placeProps(canvas, a, {}), x: 0.8, y: 0.6 }; // moved, still on the right
  const s0 = standing(canvas, a, moved), s1 = standing(canvas, b, swapProps(canvas, a, {}, moved, b, {}));
  assert.equal(s1.side, s0.side); near(s1.edge, s0.edge, 1e-6); near(s1.bottom, s0.bottom, 1e-6); near(s1.height, s0.height, 1e-6);
  near(standing(canvas, b, swapProps(canvas, a, {}, moved, b, { full: true })).height, s0.height * 1.3, 1e-6);
  near(standing(canvas, a, swapProps(canvas, b, { full: true }, swapProps(canvas, a, {}, moved, b, { full: true }), a, {})).height, s0.height, 1e-6);
});

test('pointing poses face the middle; others are left alone', () => {
  assert.equal(facesMiddle({ point: 'right' }, 'right'), true);
  assert.equal(facesMiddle({ point: 'up-left' }, 'right'), false);
  assert.equal(facesMiddle({ point: 'left' }, 'left'), true);
  assert.equal(facesMiddle({ point: 'down-right' }, 'left'), false);
  assert.equal(facesMiddle({ point: 'up' }, 'right'), null);
  assert.equal(facesMiddle({}, 'right'), null);
});

test('putting poses in: a new one on a Character track at the top, a change from the playhead, a selected clip swapped', () => {
  const d = doc(), a = pic('a', 1200, 1300), b = pic('b', 1300, 1200, { charPoint: 'right' }), c = pic('c', 1000, 1300, { charFull: true });
  d.media.push(a, b, c);
  const r1 = putPose(d, a, {}, 2);
  assert.equal(r1.mode, 'new');
  assert.equal(d.tracks[0].name, 'Character'); assert.ok(d.tracks[0].character);
  assert.equal(r1.clip.track, d.tracks[0].id); assert.equal(r1.clip.start, 2); assert.equal(r1.clip.duration, 28); // to the end of the recording under it
  assert.ok(!r1.clip.flipX);
  // mid-clip: cut there, the rest becomes the new pose, turned to point at the middle
  const r2 = putPose(d, b, { point: 'right' }, 3.5);
  assert.equal(r2.mode, 'from-here');
  const chars = d.clips.filter(k => k.track === d.tracks[0].id).sort((x, y) => x.start - y.start);
  assert.deepEqual(chars.map(k => [k.media, k.start, +(k.start + k.duration).toFixed(6)]), [['a', 2, 3.5], ['b', 3.5, 30]]);
  assert.equal(r2.clip.flipX, true);
  const sa = standing(d.canvas, a, chars[0].props), sb = standing(d.canvas, b, chars[1].props);
  near(sb.bottom, sa.bottom); near(sb.edge, sa.edge); near(sb.height, sa.height);
  // a non-pointing pose after it: the turn goes (it was only for pointing)
  const r3 = putPose(d, c, { full: true }, 3.5);
  assert.equal(r3.mode, 'swap'); assert.equal(r3.clip.id, r2.clip.id); assert.ok(!r3.clip.flipX);
  near(standing(d.canvas, c, r3.clip.props).height, sa.height * 1.3);
  // the selected one changes even with the playhead elsewhere
  const r4 = putPose(d, a, {}, 20, [chars[0].id]);
  assert.equal(r4.mode, 'swap'); assert.equal(r4.clip.id, chars[0].id);
  // a new one later runs until the next character clip on the track
  const r5 = putPose(d, a, {}, 0.5);
  assert.equal(r5.mode, 'new'); near(r5.clip.start + r5.clip.duration, 2);
  // a manual flip on a non-pointing pose is kept
  r5.clip.flipX = true;
  putPose(d, c, { full: true }, 0.5);
  assert.equal(r5.clip.flipX, true);
});

test('a pose can say how big it is drawn (cropped tighter or looser than most)', () => {
  assert.equal(poseSize({}), 1); assert.equal(poseSize({ full: true }), 1.3); assert.equal(poseSize({ size: 0.75 }), 0.75); assert.equal(poseSize({ size: 0.75, full: true }), 0.75);
  assert.equal(poseSize({ size: 99 }), 3); assert.equal(poseSize({ size: 'x' }), 1);
  const a = pic('a', 1200, 1300), b = pic('b', 1400, 860);
  const pa = placeProps(canvas, a, {}), sb = swapProps(canvas, a, {}, pa, b, { size: 0.7 });
  near(standing(canvas, b, sb).height, standing(canvas, a, pa).height * 0.7);
});

// ---- Auto Edit: poses following what's said
import { planPoses, placePoses, removeAutoPoses } from '../app/renderer/lib/characters.js';
import { readFileSync } from 'node:fs';
const PACK = JSON.parse(readFileSync(new URL('../app/assets/characters/protoart/character.json', import.meta.url), 'utf8'));
const say = (text, t0 = 0, rate = 0.35) => text.split(' ').map((w, i) => ({ text: w, t: t0 + i * rate, end: t0 + i * rate + rate * 0.8 }));

test('Auto Edit picks poses from what is said, never the same twice in a row, with no gaps', () => {
  const words = [
    ...say('Hey everyone, welcome back to the channel.', 0),
    ...say('Today I will show you how this works.', 3.2),
    ...say('Step one, open the settings panel.', 6.6),
    ...say('Look right here at this button.', 9.8),
    ...say('Wow, that was so much faster than before.', 13),
    ...say('Why does this happen though?', 16.5),
    ...say('Step two, ugh this error again is so annoying.', 19.5),
    ...say('So that is the whole thing explained for you.', 23.5),
    ...say('Thanks for watching and see you next time.', 27.5),
  ];
  const plan = planPoses(words, PACK.poses, { pace: 'calm', total: 40 });
  assert.ok(plan.length >= 6, `${plan.length} poses`);
  for (let i = 1; i < plan.length; i++) { assert.notEqual(plan[i].pose, plan[i - 1].pose); near(plan[i - 1].t1, plan[i].t0); }
  const at = t => plan.find(x => x.t0 <= t && t < x.t1).pose;
  assert.match(at(0.5).name || '', /walk-in|wave/, 'hello at the start');
  assert.ok(at(7).cats.includes('counting'), 'counting at step one');
  const look = at(10.5); assert.ok(look.cats.includes('pointing') && ['left', 'right', 'up-left', 'up-right', 'down-left', 'down-right'].includes(look.point), 'pointing at the screen');
  assert.ok(at(13.5).cats.includes('surprised'));
  assert.ok(at(17).cats.some(c => c === 'thinking' || c === 'confused'));
  assert.ok(at(29).cats.some(c => c === 'bye' || c === 'subscribe') && !/walk-in/.test(at(29).name || ''), 'goodbye (or like & subscribe) at the end');
  assert.ok(!plan.slice(1, -1).some(x => /walk-/.test(x.pose.name || '')), 'walking only to say hello and goodbye');
  // lively changes more often
  assert.ok(planPoses(words, PACK.poses, { pace: 'lively', total: 40 }).length >= plan.length);
  // a long stretch of plain talk: lively changes more often than calm
  const talk = say('so this is the part where I just keep on talking about the settings and the panels and the buttons and how they all fit together in the app for quite a while longer than usual', 0);
  assert.ok(planPoses(talk, PACK.poses, { pace: 'lively' }).length > planPoses(talk, PACK.poses, { pace: 'calm' }).length);
  assert.deepEqual(planPoses([], PACK.poses), []);
});

test('Auto Edit puts the poses on a Character track, and running it again replaces them', () => {
  const d = doc();
  const words = [...say('Look at this part here.', 0), ...say('Amazing right? It works great.', 4), ...say('Now the next bit is easy.', 8)];
  const plan = planPoses(words, PACK.poses, { total: 30 });
  const mediaOf = q => { let m = d.media.find(x => x.charPose === q.id); if (!m) { m = pic(q.id, q.w, q.h); d.media.push(m); } return m; };
  const n = placePoses(d, plan, mediaOf);
  assert.equal(n, plan.length);
  const track = d.tracks[0]; assert.ok(track.character);
  const cs = d.clips.filter(c => c.autoChar);
  assert.equal(cs.length, n); assert.ok(cs.every(c => c.track === track.id));
  const first = cs.sort((a, b) => a.start - b.start)[0];
  if (/left|right/.test(plan[0].pose.point || '')) assert.ok(first.charFlip);
  placePoses(d, plan, mediaOf);
  assert.equal(d.clips.filter(c => c.autoChar).length, n, 'replaced, not added twice');
  assert.equal(d.tracks.filter(t => t.character).length, 1);
  removeAutoPoses(d);
  assert.equal(d.clips.filter(c => c.autoChar).length, 0); assert.ok(!d.tracks.some(t => t.character));
});

test('standing in the middle: centred at the bottom, stays centred through pose changes, pointing up at the screen', () => {
  const a = pic('a', 1200, 1300), b = pic('b', 1700, 1000);
  const p = placeProps(canvas, a, {}, 'center');
  near(p.x, 0.5); near(standing(canvas, a, p).bottom, 1080);
  assert.equal(standing(canvas, a, p).side, 'center');
  const q = swapProps(canvas, a, {}, p, b, { size: 0.8 });
  near(q.x, 0.5); near(standing(canvas, b, q).bottom, 1080);
  assert.equal(facesMiddle({ point: 'right' }, 'center'), null);
  // a centred clip's pose changes keep it in the middle, and a pointing pose isn't turned
  const d = doc(); d.media.push(a, b);
  const r1 = putPose(d, a, {}, 1, [], { side: 'center' });
  near(r1.clip.props.x, 0.5);
  const r2 = putPose(d, b, { point: 'right' }, 1);
  near(r2.clip.props.x, 0.5); assert.ok(!r2.clip.flipX);
  const plan = planPoses([...say('Look right here at this.', 0), ...say('And now look at this one too.', 4)], PACK.poses, { side: 'center' });
  for (const x of plan) assert.ok(['up', 'up-left', 'up-right'].includes(x.pose.point), `${x.pose.id} points ${x.pose.point}`);
});

test('new clips (a recording’s sound, a clip moved off its track) never land on the Character track', async () => {
  const { freeTrack, openTrack } = await import('../app/renderer/model.js');
  const d = doc(); const a = pic('a', 1200, 1300); d.media.push(a);
  putPose(d, a, {}, 50);
  const ct = d.tracks.find(t => t.character);
  assert.equal(openTrack(d, ct.id, 0, 10), false, 'free there, but the Character track');
  const t = freeTrack(d, 0, 10);
  assert.notEqual(t, ct.id);
});

test('a pose crossfading in never asks the decoder for a time before its start (the Rust export refused it)', async () => {
  const { videoJob } = await import('../app/renderer/lib/videoplan.js');
  const d = doc(); d.canvas.fps = 30;
  d.media[0].file = 's.mp4';
  for (const [i, t] of [1.2345, 2.71, 3.3333].entries()) {
    const m = pic('m' + i, 1200, 1300, { file: `p${i}.webp` }); d.media.push(m);
    putPose(d, m, {}, t, []);
  }
  // crossfades between the poses (as in the project that failed): the incoming one shows from a moment before its start
  const cs = d.clips.filter(c => d.media.find(m => m.id === c.media)?.charPose).sort((a, b) => a.start - b.start);
  for (let i = 1; i < cs.length; i++) { cs[i - 1].xfadeOut = 0.1; cs[i].xfadeIn = 0.1; cs[i].in = 0; }
  const job = videoJob(d, 0, 6, 1920, 1080, 30, {});
  assert.ok(!job.why, job.why);
  for (const pt of job.parts.length ? job.parts : [job]) for (const s of pt.sources) assert.ok(s.from >= 0 && s.to >= s.from, JSON.stringify(s));
});

test('peeking poses go flush against their own edge, and Auto Edit leaves them out', () => {
  const a = pic('a', 1200, 1300), pl = pic('pl', 700, 1000), pr = pic('pr', 760, 960);
  const L = placeProps(canvas, pl, { edge: 'left' }, 'right'), s = standing(canvas, pl, L);
  assert.equal(s.side, 'left'); near(s.edge, 0); near(s.bottom, 1080);
  const R = swapProps(canvas, pl, { edge: 'left' }, L, pr, { edge: 'right' }), sr = standing(canvas, pr, R);
  assert.equal(sr.side, 'right'); near(sr.edge, 1920);
  // back to an ordinary pose: stays on that side
  assert.equal(standing(canvas, a, swapProps(canvas, pr, { edge: 'right' }, R, a, {})).side, 'right');
  const plan = planPoses(say('Hey there, look at this and wow this is amazing, step one is easy.', 0), PACK.poses, { pace: 'lively' });
  assert.ok(plan.length && plan.every(x => !x.pose.edge));
  assert.ok(PACK.poses.filter(q => q.edge).length >= 4);
});

test('Auto Edit puts a Like & subscribe pose where you ask people to subscribe', () => {
  const plan = planPoses([...say('So here is the thing I wanted to show you today.', 0), ...say('If this helped, smash that like and subscribe.', 4), ...say('And now back to the editor for the last part.', 8)], PACK.poses, { total: 20 });
  const at = t => plan.find(x => x.t0 <= t && t < x.t1).pose;
  assert.ok(at(5).cats.includes('subscribe'), at(5).id);
  assert.ok(!at(1).cats.includes('subscribe') && !at(9).cats.includes('subscribe'));
});

test('a new pose lasts as long as the clip under the playhead, goes on your Character track, and never gets crossfades', async () => {
  const { smoothCuts, clearTrackTransitions } = await import('../app/renderer/model.js');
  const d = doc(); const a = pic('a', 1200, 1300), b = pic('b', 1200, 1300); d.media.push(a, b);
  // two short clips under it
  d.clips[0].duration = 3;
  d.clips.push({ ...structuredClone(d.clips[0]), id: 's2', start: 3, duration: 2.5, in: 9 });
  // a track you set up for characters, under the others in the list
  d.tracks.push({ id: 'mine', name: 'My poses', character: true });
  const r = putPose(d, a, {}, 3.4);
  assert.equal(r.clip.track, 'mine', 'on your Character track');
  near(r.clip.start, 3.4); near(r.clip.start + r.clip.duration, 5.5, 1e-9);
  assert.ok(!d.tracks.some(t => t.character && t.id !== 'mine'), 'no new track made');
  // the next one, right after: no crossfade between poses, even when every cut is smoothed
  putPose(d, b, {}, 5.5); putPose(d, a, {}, 6.8);
  const n = smoothCuts(d, 0.1);
  assert.ok(!d.clips.some(c => c.track === 'mine' && (c.xfadeIn || c.xfadeOut)));
  // clearing a whole track's transitions
  const v = d.clips.filter(c => c.track === 'v');
  v[0].xfadeOut = 0.3; v[1].xfadeIn = 0.3; v[1].transOut = { type: 'dissolve', dur: 0.5 };
  assert.equal(clearTrackTransitions(d, 'v'), 2);
  assert.ok(v.every(c => !c.xfadeIn && !c.xfadeOut && (c.transOut?.type ?? 'none') === 'none'));
  assert.ok(v[1].hardCut, 'kept a straight cut');
  smoothCuts(d, 0.1);
  assert.ok(!v[1].xfadeIn, 'and smoothing doesn’t put it back');
});

test('removing the picture effects from a whole track leaves size, place, crop and flip alone', async () => {
  const { clearTrackEffects } = await import('../app/renderer/model.js');
  const d = doc(); const v = d.clips[0];
  d.clips.push({ ...structuredClone(v), id: 'other', track: 'w' }); d.tracks.push({ id: 'w', name: 'Other' });
  Object.assign(v, { filters: [{ type: 'blur', amount: 4 }], levels: { gamma: 1.2 }, frame: { type: 'browser' }, actions: [{ t: 1, type: 'zoom', scale: 2 }], cursor: { show: true, spotlight: true }, flipX: true });
  Object.assign(v.props, { radius: 20, shadow: 30, border: 4, x: 0.3, scale: 0.7, crop: [0.1, 0, 0, 0] });
  v.keys = { 'props.radius': [{ t: 0, v: 0 }, { t: 1, v: 20 }], 'props.x': [{ t: 0, v: 0.3 }] };
  d.clips[1].filters = [{ type: 'blur', amount: 4 }];
  assert.equal(clearTrackEffects(d, 'v'), 1);
  assert.ok(!v.filters && !v.levels && !v.frame && !v.actions.length && !v.cursor);
  assert.deepEqual([v.props.radius, v.props.shadow, v.props.border], [0, 0, 0]);
  assert.ok(!v.keys['props.radius'] && v.keys['props.x'], 'their keyframes go, the others stay');
  assert.deepEqual([v.props.x, v.props.scale, v.props.crop[0], v.flipX], [0.3, 0.7, 0.1, true]);
  assert.ok(d.clips[1].filters.length, 'the other track untouched');
});
