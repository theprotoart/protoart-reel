// Core tests: MP4 mux/demux round trip, timeline editing, validation. Run: npm test
import test from 'node:test';
import assert from 'node:assert';
import { createRequire } from 'node:module';
import { Muxer, demux, BufferReader, sampleTime, keyframeBefore } from '../app/renderer/lib/mp4.js';
import * as M from '../app/renderer/model.js';
import { zoomProps, cursorAt, autoZoom, keysAt, clicksBetween } from '../app/renderer/cursor.js';
import { clickSample } from '../app/renderer/lib/click.js';
const require = createRequire(import.meta.url);
const validate = require('../app/validate.js');

// A real avcC (High profile, level 4.0) and AAC-LC stereo 48 kHz AudioSpecificConfig
const AVCC = Uint8Array.from([1, 0x64, 0, 0x28, 0xff, 0xe1, 0, 4, 0x67, 0x64, 0, 0x28, 1, 0, 4, 0x68, 0xee, 0x3c, 0x80]);
const ASC = Uint8Array.from([0x11, 0x90]);

function build({ frames = 90, fps = 30, audio = true } = {}) {
  const m = new Muxer({ video: { codec: 'avc1.640028', width: 1920, height: 1080, description: AVCC }, audio: audio ? { codec: 'mp4a.40.2', sampleRate: 48000, channels: 2, description: ASC } : null });
  const parts = [];
  let a = 0;
  for (let i = 0; i < frames; i++) {
    const data = new Uint8Array(100 + (i % 7)).fill(i & 255);
    parts.push(m.addVideo(data, { timestamp: (i * 1e6) / fps, duration: 1e6 / fps, key: i % 30 === 0 }));
    while (audio && a * 1024 / 48000 <= (i + 1) / fps) { parts.push(m.addAudio(new Uint8Array(20).fill(7), { timestamp: (a * 1024 * 1e6) / 48000, duration: (1024 * 1e6) / 48000, key: true })); a++; }
  }
  const head = m.finish();
  const total = head.length + parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  out.set(head, 0);
  let o = head.length;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return { file: out, frames, audioFrames: a };
}

test('MP4: what the muxer writes, the demuxer reads back exactly', async () => {
  const { file, frames, audioFrames } = build();
  const d = await demux(new BufferReader(file));
  const v = d.tracks.find(t => t.kind === 'video'), a = d.tracks.find(t => t.kind === 'audio');
  assert.strictEqual(v.codec, 'avc1.640028');
  assert.strictEqual(v.width, 1920); assert.strictEqual(v.height, 1080);
  assert.deepStrictEqual(Array.from(v.description), Array.from(AVCC));
  assert.strictEqual(v.samples.length, frames);
  assert.strictEqual(v.samples.filter(s => s.sync).length, 3);
  assert.ok(Math.abs(sampleTime(v, v.samples[45]) - 1.5) < 1e-6);
  // sample bytes land where the tables say
  for (const i of [0, 1, 44, 89]) assert.ok(file.subarray(v.samples[i].offset, v.samples[i].offset + v.samples[i].size).every(b => b === (i & 255)));
  assert.strictEqual(a.codec, 'mp4a.40.2');
  assert.strictEqual(a.sampleRate, 48000);
  assert.strictEqual(a.samples.length, audioFrames);
  assert.ok(Math.abs(d.duration - 3) < 0.05);
  assert.strictEqual(keyframeBefore(v, 1.9), 30);
});

test('MP4: moov comes before the media data (fast start)', () => {
  const { file } = build({ audio: false });
  const type = o => String.fromCharCode(...file.subarray(o + 4, o + 8));
  const ftypSize = new DataView(file.buffer).getUint32(0);
  assert.strictEqual(type(0), 'ftyp');
  assert.strictEqual(type(ftypSize), 'moov');
});

test('MP4: hevc and aac codec strings are derived from their configs', async () => {
  const hvcc = Uint8Array.from([1, 0x01, 0x60, 0, 0, 0, 0x90, 0, 0, 0, 0, 0, 0x5d, 0xf0, 0, 0xfc, 0xfd, 0xf8, 0xf8, 0, 0, 0x0f, 0]);
  const m = new Muxer({ video: { codec: 'hvc1.1.6.L93.90', width: 640, height: 360, description: hvcc } });
  const p = m.addVideo(new Uint8Array(10), { timestamp: 0, duration: 33333, key: true });
  const head = m.finish();
  const f = new Uint8Array(head.length + p.length); f.set(head); f.set(p, head.length);
  const d = await demux(new BufferReader(f));
  assert.strictEqual(d.tracks[0].codec, 'hvc1.1.6.L93.90');
});

// ---------------------------------------------------------------- model
const doc0 = () => M.normalize({ version: 1, canvas: { width: 1920, height: 1080, fps: 30 }, media: [{ id: 'm1', file: 'a.mp4', kind: 'video', duration: 10, width: 1920, height: 1080, hasAudio: true }], tracks: [{ id: 't1', name: 'T1' }, { id: 't2', name: 'T2' }], clips: [], markers: [] });

test('Model: split keeps the source continuous and moves later actions right', () => {
  const doc = doc0();
  const c = M.newMediaClip(doc, doc.media[0], 't1', 2); doc.clips.push(c);
  c.actions.push({ id: 'a1', t: 1, dur: 0.5, props: { scale: 2 } }, { id: 'a2', t: 6, dur: 1, props: { scale: 1 } });
  const [rid] = M.split(doc, 5, null);
  const r = doc.clips.find(x => x.id === rid);
  assert.strictEqual(c.duration, 3);
  assert.strictEqual(r.start, 5); assert.strictEqual(r.in, 3); assert.strictEqual(r.duration, 7);
  assert.deepStrictEqual(c.actions.map(a => a.id), ['a1']);
  assert.strictEqual(r.actions[0].t, 3);
  assert.strictEqual(r.props.scale, 2); // state at the cut carries over
});

test('Model: actions animate between states with easing', () => {
  const doc = doc0();
  const c = M.newMediaClip(doc, doc.media[0], 't1', 0);
  c.actions.push({ id: 'a', t: 1, dur: 2, ease: 'linear', props: { scale: 3, x: 0.2 } });
  assert.strictEqual(M.propsAt(c, 0.5).scale, 1);
  assert.ok(Math.abs(M.propsAt(c, 2).scale - 2) < 1e-9);
  assert.ok(Math.abs(M.propsAt(c, 2).x - 0.35) < 1e-9);
  assert.strictEqual(M.propsAt(c, 5).scale, 3);
});

test('Model: trimming never runs past the media or into a neighbour', () => {
  const doc = doc0();
  const a = M.newMediaClip(doc, doc.media[0], 't1', 0); doc.clips.push(a);
  const b = M.newMediaClip(doc, doc.media[0], 't1', 12); doc.clips.push(b);
  M.trim(doc, a, 'end', 30, doc.media[0]);
  assert.strictEqual(a.duration, 10);
  M.trim(doc, b, 'start', 3, doc.media[0]);
  assert.strictEqual(b.start, 12); // its in-point is 0: can't extend left
  M.trim(doc, b, 'start', 14, doc.media[0]);
  assert.strictEqual(b.start, 14); assert.strictEqual(b.in, 2);
  M.trim(doc, b, 'start', 9, doc.media[0]);
  assert.strictEqual(b.start, 12); // back to the media start, not over clip a (ends at 10)
});

test('Model: ripple delete closes the gap on every track by the same amount (sync stays)', () => {
  const doc = doc0();
  const a = M.newMediaClip(doc, doc.media[0], 't1', 0), b = M.newMediaClip(doc, doc.media[0], 't1', 10), x = M.newMediaClip(doc, doc.media[0], 't2', 20);
  doc.clips.push(a, b, x);
  M.remove(doc, [a.id], true);
  assert.strictEqual(b.start, 0);
  assert.strictEqual(x.start, 10); // the other track moves with it, so it stays in step
});

test('Model: fades and ducking shape the gain', () => {
  const doc = doc0();
  const music = M.newMediaClip(doc, doc.media[0], 't2', 0); music.audio.fadeIn = 2; music.audio.duck = 0.5;
  const voice = M.newMediaClip(doc, doc.media[0], 't1', 4); voice.audio.voice = true; voice.duration = 2;
  doc.clips.push(music, voice);
  assert.ok(Math.abs(M.gainAt(doc, music, 1) - 0.5) < 1e-9);
  assert.ok(Math.abs(M.gainAt(doc, music, 5) - 0.5) < 1e-9);
  assert.strictEqual(M.gainAt(doc, music, 7), 1);
  doc.tracks[1].muted = true;
  assert.strictEqual(M.gainAt(doc, music, 7), 0);
});

test('Model: undo and redo restore whole states', () => {
  const doc = doc0(), h = new M.History();
  h.push(doc); doc.clips.push(M.newMediaClip(doc, doc.media[0], 't1', 0));
  const back = h.undo(doc);
  assert.strictEqual(back.clips.length, 0);
  assert.strictEqual(h.redo(back).clips.length, 1);
});

test('Cursor: zoom keeps the frame covering the canvas', () => {
  const p = zoomProps({ x: 0.99, y: 0.01 }, 2);
  assert.strictEqual(p.scale, 2);
  assert.ok(p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1);
  const data = { display: { bounds: { x: 0, y: 0, width: 1000, height: 500 } }, points: [[0, 100, 100], [1000, 900, 400]] };
  const c = cursorAt(data, 0, 0.5);
  assert.ok(Math.abs(c.x - 0.5) < 1e-9 && Math.abs(c.y - 0.5) < 1e-9);
  const still = { display: data.display, points: Array.from({ length: 200 }, (_, i) => [i * 33, i < 100 ? 200 : 800, 250]) };
  const acts = autoZoom(still, 0, { in: 0, duration: 6.6, speed: 1 });
  assert.ok(acts.length >= 2 && acts[0].props.scale > 1);
});

// ---------------------------------------------------------------- validation
test('Validate: names and paths can’t escape the project', () => {
  assert.strictEqual(validate.mediaName('../x.mp4'), false);
  assert.strictEqual(validate.mediaName('a/b.mp4'), false);
  assert.strictEqual(validate.mediaName('.hidden'), false);
  assert.strictEqual(validate.mediaName('rec-1-screen.mp4'), true);
  assert.strictEqual(validate.fileStem('../../etc/passwd'), 'etc passwd');
  assert.strictEqual(validate.paths(['relative/path']), null);
});

test('Validate: AI jobs are clamped and need a PNG start image', () => {
  const j = validate.aiJob({ prompt: 'a cat', width: 1290, height: 9999, steps: 500, seed: -4, strength: 3 });
  assert.strictEqual(j.width, 1296); assert.strictEqual(j.height, 2048);
  assert.strictEqual(j.steps, 50); assert.strictEqual(j.seed, 0); assert.strictEqual(j.strength, 0.95);
  assert.throws(() => validate.aiJob({ mode: 'img2img', prompt: 'x', image: new Uint8Array([1, 2, 3]) }));
  assert.throws(() => validate.aiJob({ prompt: '   ' }));
});

test('Validate: recording tracks only allow known roles and formats', () => {
  assert.throws(() => validate.recTracks([{ role: 'keylogger', format: 'mp4' }]));
  // (1.21) a second window, recorded beside the first: a video file only
  assert.deepStrictEqual(validate.recTracks([{ role: 'screen', format: 'mp4' }, { role: 'screen2', format: 'mp4' }]), [{ role: 'screen', format: 'mp4' }, { role: 'screen2', format: 'mp4' }]);
  assert.throws(() => validate.recTracks([{ role: 'screen2', format: 'wav', sampleRate: 48000, channels: 2 }]));
  // (1.23) the second window of a two-window take by macOS's recorder too (without the pointer); a mic never
  assert.deepStrictEqual(validate.recTracks([{ role: 'screen2', format: 'native', fps: 30, codec: 'h264', max: [1920, 1080], cursor: false }]), [{ role: 'screen2', format: 'native', fps: 30, codec: 'h264', max: [1920, 1080], cursor: false }]);
  assert.throws(() => validate.recTracks([{ role: 'mic', format: 'native', fps: 30, codec: 'h264', max: [1920, 1080] }]));
  assert.throws(() => validate.recTracks([{ role: 'mic', format: 'wav', sampleRate: 1, channels: 2 }]));
  assert.deepStrictEqual(validate.recTracks([{ role: 'screen', format: 'mp4', extra: 1 }]), [{ role: 'screen', format: 'mp4' }]);
});

test('Validate: the project file must look like a project', () => {
  assert.throws(() => validate.project({ version: 1, clips: [], media: [{ file: '../../x' }] }));
  assert.throws(() => validate.project([]));
  assert.ok(validate.project(validate.newProject('x')));
});

test('Validate: per-app audio settings and app lists', () => {
  assert.deepStrictEqual(validate.audioRule({ volume: 9, mute: true, eq: [30, -30, 'x'], output: 'BuiltIn' }), { volume: 4, mute: true, eq: [24, -24, 0], strip: [], pan: 0, output: 'BuiltIn' });
  // channel strip: filter kinds, ranges and count are clamped; pan stays within L/R
  const r = validate.audioRule({ pan: -3, strip: [[3, 5, 0, 0.7], [9, 1e6, 99, 50], 'x', [0, 2500, -6, 1.2], [1], [2], [2], [2], [2]] });
  assert.strictEqual(r.pan, -1);
  assert.strictEqual(r.strip.length, 5);
  assert.deepStrictEqual(r.strip[0], [3, 10, 0, 0.7]);
  assert.deepStrictEqual(r.strip[1], [3, 22000, 24, 10]);
  assert.deepStrictEqual(r.strip[2], [0, 2500, -6, 1.2]);
  assert.throws(() => validate.recApps([{ key: '../../evil' }]));
  assert.deepStrictEqual(validate.recApps([{ key: 'com.spotify.client', name: 'Spotify' }]), [{ key: 'com.spotify.client', name: 'Spotify' }]);
  assert.strictEqual(validate.appKey('pid:123'), true);
});

test('MP4: negative frame offsets in a version-0 ctts don’t make a 397-hour file', async () => {
  // B-frame order: I P B B P B B … (presentation timestamps out of decode order)
  const m = new Muxer({ video: { codec: 'avc1.640028', width: 1920, height: 1080, description: AVCC }, audio: null });
  const fps = 30, order = [];
  for (let g = 0; g < 30; g++) { const b = g * 3; order.push(b, b + 2, b + 1); }
  const parts = order.map((f, i) => m.addVideo(new Uint8Array(50).fill(i & 255), { timestamp: (f * 1e6) / fps, duration: 1e6 / fps, key: i % 30 === 0 }));
  const head = m.finish();
  const file = new Uint8Array(head.length + parts.reduce((n, p) => n + p.length, 0));
  file.set(head, 0); let o = head.length; for (const p of parts) { file.set(p, o); o += p.length; }
  // Rewrite ctts as version 0, as Apple's writers do while still storing negative offsets.
  let at = -1;
  for (let i = 0; i < head.length - 4; i++) if (file[i] === 0x63 && file[i + 1] === 0x74 && file[i + 2] === 0x74 && file[i + 3] === 0x73) { at = i; break; }
  assert.ok(at > 0, 'muxer wrote a ctts box');
  file[at + 4] = 0;
  const d = await demux(new BufferReader(file));
  assert.ok(d.duration > 2.9 && d.duration < 3.2, `duration ${d.duration}`);
});

test('Keyframes: values interpolate, hold, and drive the drawn clip', () => {
  const c = M.newCalloutClip('t1', 0);
  M.putKey(c, 'callout.x', 1, 0.2); M.putKey(c, 'callout.x', 3, 0.6);
  assert.strictEqual(M.paramAt(c, 'callout.x', 0), 0.2);          // flat before the first key
  assert.ok(Math.abs(M.paramAt(c, 'callout.x', 2) - 0.4) < 1e-9); // linear in between
  assert.strictEqual(M.paramAt(c, 'callout.x', 9), 0.6);          // flat after the last
  c.keys['callout.x'][0].ease = 'hold';
  assert.strictEqual(M.paramAt(c, 'callout.x', 2.9), 0.2);
  assert.strictEqual(M.animated(c, 3).callout.x, 0.6);
  assert.strictEqual(c.callout.x, 0.5, 'the base value is untouched');
  // once animated, setting a value writes a key at that time
  M.setParam(c, 'callout.x', 2, 0.9);
  assert.strictEqual(c.keys['callout.x'].length, 3);
  M.removeKey(c, 'callout.x', 2); M.removeKey(c, 'callout.x', 1); M.removeKey(c, 'callout.x', 3);
  assert.strictEqual(c.keys, undefined);
});

test('Keyframes: split and trim keep the motion where it was on screen', () => {
  const doc = { tracks: [{ id: 't1' }], clips: [], media: [], markers: [] };
  const c = M.newCalloutClip('t1', 0); c.duration = 4; doc.clips.push(c);
  M.putKey(c, 'callout.x', 0, 0); M.putKey(c, 'callout.x', 4, 1);
  const [id] = M.split(doc, 2, [c.id]);
  const right = doc.clips.find(x => x.id === id);
  assert.ok(Math.abs(M.paramAt(c, 'callout.x', 1) - 0.25) < 1e-9);
  assert.ok(Math.abs(M.paramAt(right, 'callout.x', 0) - 0.5) < 1e-9);
  assert.ok(Math.abs(M.paramAt(right, 'callout.x', 1) - 0.75) < 1e-9);
  M.trim(doc, right, 'start', 3, null);
  assert.ok(Math.abs(M.paramAt(right, 'callout.x', 0) - 0.75) < 1e-9);
});

test('Tracks: volume automation, solo and pan shape the sound', () => {
  const tA = { id: 'a', volume: 1 }, tB = { id: 'b' };
  const doc = { tracks: [tA, tB], clips: [], media: [], markers: [] };
  const c = { id: 'c', type: 'media', track: 'a', start: 0, duration: 10, audio: { volume: 1 } };
  const d = { id: 'd', type: 'media', track: 'b', start: 0, duration: 10, audio: { volume: 1 } };
  doc.clips.push(c, d);
  tA.auto = { volume: [{ t: 0, v: 1, ease: 'linear' }, { t: 4, v: 0.5, ease: 'linear' }] };
  assert.ok(Math.abs(M.gainAt(doc, c, 2) - 0.75) < 1e-9);
  tA.autoMode = 'off'; tA.volume = 0.3;
  assert.ok(Math.abs(M.gainAt(doc, c, 2) - 0.3) < 1e-9);
  tB.solo = true;
  assert.strictEqual(M.gainAt(doc, c, 2), 0);
  assert.strictEqual(M.gainAt(doc, d, 2), 1);
  tB.pan = -0.5; d.audio.pan = -0.2;
  assert.ok(Math.abs(M.panAt(doc, d, 1) + 0.7) < 1e-9);
  assert.deepStrictEqual(M.panGains(0), [1, 1]);
  const [l, r] = M.panGains(-0.5); assert.strictEqual(l, 1); assert.strictEqual(r, 0.5);
  assert.ok(Math.abs(M.posToGain(M.gainToPos(0.5)) - 0.5) < 1e-9);
});

test('Editing: freeze-frame gaps keep every track in sync; locks and groups hold', () => {
  const doc = { tracks: [{ id: 't1' }, { id: 't2' }], clips: [], media: [], markers: [{ id: 'k', t: 5 }] };
  const v = { id: 'v', type: 'media', track: 't1', start: 0, duration: 10, in: 0, speed: 1, props: { ...M.DEFAULT_PROPS }, actions: [] };
  const a = { id: 'a', type: 'media', track: 't2', start: 0, duration: 10, in: 0, speed: 1, props: { ...M.DEFAULT_PROPS }, actions: [] };
  const later = { id: 'l', type: 'text', track: 't2', start: 12, duration: 2, props: { ...M.DEFAULT_PROPS }, actions: [] };
  doc.clips.push(v, a, later);
  M.insertTime(doc, 4, 2);
  const right = id => doc.clips.find(c => c.track === doc.clips.find(x => x.id === id).track && c.start === 6 && c.id !== id);
  assert.strictEqual(v.duration, 4); assert.strictEqual(a.duration, 4);
  assert.strictEqual(right('v').in, 4); assert.strictEqual(right('a').in, 4);
  assert.strictEqual(later.start, 14); assert.strictEqual(doc.markers[0].t, 7);
  // locked clips can't be deleted or split
  v.locked = true;
  M.remove(doc, ['v', 'l'], false);
  assert.ok(doc.clips.some(c => c.id === 'v')); assert.ok(!doc.clips.some(c => c.id === 'l'));
  assert.deepStrictEqual(M.split(doc, 2, ['v']), []);
  // groups select together
  v.group = 'g'; a.group = 'g';
  assert.deepStrictEqual(M.withGroups(doc, ['a']).sort(), ['a', 'v']);
  // SMPTE display
  M.timeFormat.smpte = true; M.timeFormat.fps = 30;
  assert.strictEqual(M.fmtTime(61.5), '01:01:15');
  M.timeFormat.smpte = false;
  assert.strictEqual(M.fmtTime(61.5), '01:01.5');
});

test('Pointer track: clicks, click sounds and the keystroke display', () => {
  const data = { display: { bounds: { x: 0, y: 0, width: 1000, height: 500 } }, points: [[0, 100, 100], [2000, 500, 250]],
    clicks: [[500, 0, 200, 125], [560, 'u', 200, 125], [1500, 1, 400, 200]],
    keys: [[100, '', 'H'], [250, '⇧', 'I'], [3000, '⌘', 'C'], [6000, '', 'SPACE'], [6100, '', 'A']] };
  const p = cursorAt(data, 0, 0.7);
  assert.ok(Math.abs(p.click - 0.2) < 1e-9); assert.strictEqual(p.button, 0); assert.strictEqual(p.pt, 1000);
  assert.strictEqual(cursorAt(data, 0, 1.3).click, null);
  assert.strictEqual(cursorAt(data, 0, 1.6).button, 1);
  assert.deepStrictEqual(clicksBetween(data, 0, 0, 2), [0.5, 1.5]);
  assert.deepStrictEqual(clicksBetween(data, 0.5, 0, 1), [0]);      // offset shifts media time
  assert.strictEqual(keysAt(data, 0, 0.3).text, 'hI');             // typing joins, shift keeps case
  assert.strictEqual(keysAt(data, 0, 3.2).text, '⌘C');             // shortcuts stand alone
  assert.strictEqual(keysAt(data, 0, 2.5), null);                  // nothing shown after the hold
  assert.strictEqual(keysAt(data, 0, 6.2, { modsOnly: true }), null);
  assert.strictEqual(keysAt(data, 0, 6.2).text, ' a');
  const cs = clickSample(48000);
  assert.ok(cs.length > 1000 && Math.max(...cs.map(Math.abs)) < 1.2 && Math.abs(cs[cs.length - 1]) < 0.02);
});

test('Captions: SRT and WebVTT round trip, tags dropped, and time inserts move them', () => {
  const srt = '1\r\n00:00:01,500 --> 00:00:03,000\r\nHello <i>there</i>\r\n\r\n2\r\n00:01:02,250 --> 00:01:04,000\r\nTwo lines\r\nof text\r\n';
  const caps = M.parseCaptions(srt);
  assert.strictEqual(caps.length, 2);
  assert.deepStrictEqual([caps[0].t, caps[0].end, caps[0].text], [1.5, 3, 'Hello there']);
  assert.strictEqual(caps[1].text, 'Two lines\nof text');
  const back = M.parseCaptions(M.toSRT(caps));
  assert.deepStrictEqual(back.map(c => [c.t, c.end, c.text]), caps.map(c => [c.t, c.end, c.text]));
  const vtt = M.toVTT(caps);
  assert.ok(vtt.startsWith('WEBVTT') && vtt.includes('00:01:02.250 --> 00:01:04.000'));
  assert.deepStrictEqual(M.parseCaptions(vtt).map(c => c.t), [1.5, 62.25]);
  assert.strictEqual(M.parseCaptions('WEBVTT\n\n00:05.000 --> 00:06.000\nShort form').at(0).t, 5);
  const doc = { tracks: [{ id: 't' }], clips: [], media: [], markers: [], captions: caps };
  M.insertTime(doc, 2, 1);
  assert.deepStrictEqual([caps[0].t, caps[0].end], [1.5, 4]);   // spans the gap: grows
  assert.deepStrictEqual([caps[1].t, caps[1].end], [63.25, 65]); // after: moves
  assert.strictEqual(M.captionAt(doc, 3.9).text, 'Hello there');
});

test('Filters: .cube LUTs load in the shader layout; stacks add up; bypass works', async () => {
  const { parseCube, filterParams, needsGl } = await import('../app/renderer/lib/glfx.js');
  // identity LUT, size 2, red fastest
  let txt = 'TITLE "id"\nLUT_3D_SIZE 2\n';
  for (let b = 0; b < 2; b++) for (let g = 0; g < 2; g++) for (let r = 0; r < 2; r++) txt += `${r} ${g} ${b}\n`;
  const L = parseCube(txt);
  assert.strictEqual(L.size, 2);
  const at = (r, g, b) => { const i = ((g * 4) + b * 2 + r) * 3; return [...L.data2d.slice(i, i + 3)]; };
  assert.deepStrictEqual(at(1, 0, 0), [255, 0, 0]);
  assert.deepStrictEqual(at(0, 1, 1), [0, 255, 255]);
  assert.throws(() => parseCube('LUT_1D_SIZE 4\n0 0 0'));
  const u = filterParams([{ type: 'color', exposure: 0.5 }, { type: 'color', exposure: 0.25, off: true }, { type: 'look', look: 'warm', amount: 0.5 }, { type: 'blur', amount: 6 }]);
  assert.strictEqual(u.exposure, 0.5); assert.ok(Math.abs(u.temperature - 0.175) < 1e-9); assert.strictEqual(u.blur, 6);
  assert.ok(needsGl(u, false));
  assert.ok(!needsGl(filterParams([{ type: 'blur', amount: 4 }]), false)); // blur alone stays on the 2D canvas
  assert.ok(needsGl(filterParams([]), true)); // a matte needs the GPU pass
});

test('Gaps, ripple ranges and rolling edits', () => {
  const mk = (id, track, start, duration, extra = {}) => ({ id, type: 'media', media: 'm', track, start, duration, in: 0, speed: 1, props: {}, actions: [], ...extra });
  const doc = { tracks: [{ id: 'a' }, { id: 'b' }], media: [{ id: 'm', kind: 'video', duration: 100 }], markers: [{ t: 9 }], captions: [{ t: 9, end: 10, text: 'x' }],
    clips: [mk('1', 'a', 0, 4), mk('2', 'a', 6, 4), mk('3', 'b', 1, 2), mk('4', 'b', 8, 2)] };
  // a gap on one track only
  assert.deepStrictEqual(M.gapAt(doc, 5, 'a'), { a: 4, b: 6 });
  assert.deepStrictEqual(M.gapAt(doc, 5, null), { a: 4, b: 6 });
  assert.strictEqual(M.closeGap(doc, 5, 'a'), 2);
  assert.strictEqual(doc.clips.find(c => c.id === '2').start, 4);
  assert.strictEqual(doc.clips.find(c => c.id === '4').start, 8, 'other tracks stay');
  assert.strictEqual(doc.markers[0].t, 9, 'single-track close leaves markers');
  // every gap on track b
  assert.strictEqual(M.closeAllGaps(doc, 'b'), 6);
  assert.deepStrictEqual(doc.clips.filter(c => c.track === 'b').map(c => c.start), [0, 2]);
  // remove 1..3 across all tracks
  const d2 = { tracks: [{ id: 'a' }], media: doc.media, markers: [{ t: 2 }, { t: 5 }], captions: [{ t: 4, end: 5, text: 'y' }], clips: [mk('x', 'a', 0, 6)] };
  assert.strictEqual(M.removeRange(d2, 1, 3), 2);
  assert.deepStrictEqual(d2.clips.map(c => [c.start, c.duration, c.in]).sort((p, q) => p[0] - q[0]), [[0, 1, 0], [1, 3, 3]]);
  assert.deepStrictEqual(d2.markers.map(m => m.t), [3]);
  assert.deepStrictEqual([d2.captions[0].t, d2.captions[0].end], [2, 3]);
  // rolling edit
  const d3 = { tracks: [{ id: 'a' }], media: doc.media, clips: [mk('l', 'a', 0, 5), mk('r', 'a', 5, 5, { in: 10 })] };
  const [l, r] = d3.clips;
  assert.strictEqual(M.neighbour(d3, l, 'end'), r);
  assert.strictEqual(M.roll(d3, l, r, 6), 6);
  assert.deepStrictEqual([l.duration, r.start, r.duration, r.in], [6, 6, 4, 11]);
  M.roll(d3, l, r, -50); // can't go past the left clip's start
  assert.ok(l.duration >= 0.05 && Math.abs(r.start - l.duration) < 1e-9);
});

test('Console: fader law, strip EQ and system-sound filter', async () => {
  globalThis.document ||= undefined;
  const { faderDb, faderPos, stripFilters, stripVolume, STRIP_DEFAULT, isSystemSound } = await import('../app/renderer/mixer.js');
  for (const db of [-60, -40, -20, -10, -5, 0, 5, 10]) assert.ok(Math.abs(faderDb(faderPos(db)) - db) < 1e-6, `round trip ${db}`);
  assert.strictEqual(faderDb(0), -Infinity); assert.ok(Math.abs(faderPos(0) - 0.78) < 1e-9);
  for (let p = 0.01; p < 1; p += 0.01) assert.ok(faderDb(p) < faderDb(p + 0.01), 'monotonic');
  assert.deepStrictEqual(stripFilters({ ...STRIP_DEFAULT, eqIn: false }), []);
  const f = stripFilters({ ...STRIP_DEFAULT, hpf: 80, hf: 3 });
  assert.deepStrictEqual(f.map(x => x[0]), [3, 1, 0, 0, 2]);
  assert.strictEqual(stripVolume({ trim: 12, fader: 10 }), 4); // capped at +12 dB
  assert.ok(Math.abs(stripVolume({ trim: 0, fader: 0 }) - 1) < 1e-9);
  assert.ok(isSystemSound({ key: 'com.apple.audiomxd', name: 'com.apple.audiomxd' }));
  assert.ok(isSystemSound({ key: 'com.github.Electron.helper', name: 'com.github.Electron.helper' }));
  assert.ok(!isSystemSound({ key: 'com.apple.Music', name: 'Music', icon: 'x' }));
  assert.ok(!isSystemSound({ key: 'com.spotify.client', name: 'Spotify', icon: 'x' }));
});

test('Cursor: a window recording follows the window as it moves, and skips the pointer outside it', () => {
  // the window at (100, 50) 800 × 400, moved right by 200 after 2 s
  const data = { display: null, window: { id: 7, frames: [[0, 100, 50, 800, 400], [2000, 300, 50, 800, 400]] }, points: [[0, 500, 250], [1000, 500, 250], [3000, 700, 250]] };
  const a = cursorAt(data, 0, 0.5), b = cursorAt(data, 0, 3);
  assert.ok(Math.abs(a.x - 0.5) < 1e-9 && Math.abs(a.y - 0.5) < 1e-9);
  assert.ok(Math.abs(b.x - 0.5) < 1e-9, 'placed on where the window had moved to');
  assert.strictEqual(cursorAt({ display: null, points: [[0, 1, 1]] }, 0, 0), null, 'old window recordings: no place');
  // resting outside the window (another app) makes no zoom; resting inside does
  const outside = { display: null, window: { id: 7, frames: [[0, 0, 0, 1000, 500]] }, points: Array.from({ length: 200 }, (_, i) => [i * 33, 1500, 250]) };
  assert.strictEqual(autoZoom(outside, 0, { in: 0, duration: 6.6, speed: 1 }).length, 0);
  const inside = { ...outside, points: outside.points.map(([t]) => [t, 800, 250]) };
  assert.ok(autoZoom(inside, 0, { in: 0, duration: 6.6, speed: 1 }).length >= 2);
});

test('Cursor: zooming a picture with bars beside it lands the pointer in the middle', () => {
  const fw = 0.6, fh = 1, zoom = 2, pt = { x: 0.55, y: 0.4 };
  const p = zoomProps(pt, zoom, fw, fh);
  // where that point of the picture ends up on the canvas
  assert.ok(Math.abs(p.x + (pt.x - 0.5) * fw * p.scale - 0.5) < 1e-9);
  assert.ok(Math.abs(p.y + (pt.y - 0.5) * fh * p.scale - 0.5) < 1e-9);
  // near the edge it stops where the picture's edge meets the canvas's edge
  const e = zoomProps({ x: 1, y: 0.5 }, zoom, fw, fh);
  assert.ok(Math.abs(e.x + 0.5 * fw * e.scale - 1) < 1e-9);
  // too narrow to fill the canvas even zoomed: it stays centred across
  assert.strictEqual(zoomProps({ x: 0.9, y: 0.5 }, 1.5, 0.5, 1).x, 0.5);
});

// (1.23) a bleep put on by hand: the voice dips, a tone on a Censor track right under the voice; the swearing finder
// leaves it; taking it out brings the voice back
test('censor: bleep a stretch by hand on a Censor track under the voice, kept by the finder, taken out again', async () => {
  const { addCensor, removeCensor, applyBleeps } = await import('../app/renderer/lib/profanity.js');
  const doc = { tracks: [{ id: 'v' }, { id: 'a', name: 'Mic' }, { id: 'm', name: 'Music' }], media: [{ id: 'mic', kind: 'audio', hasAudio: true }, { id: 'tone', kind: 'audio', duration: 3, bleepTone: true }],
    clips: [{ id: 'c1', type: 'media', media: 'mic', track: 'a', start: 0, duration: 20, audio: { volume: 1 } }] };
  let n = 0;
  const newClip = (d, m, track, start) => ({ id: 'x' + (++n), type: 'media', media: m.id, track, start, duration: 3, audio: {} });
  const addTrack = (d, at) => { const t = { id: 'T' + at }; d.tracks.splice(at, 0, t); return t; };
  const id = addCensor(doc, 5, 5.6, ['c1'], { mode: 'bleep', tone: doc.media[1], newClip, addTrack, uid: () => 'B1' });
  assert.equal(id, 'B1');
  assert.equal(doc.tracks[2].censor, true, 'a Censor track right under the voice');
  assert.equal(doc.tracks[2].name, 'Censor');
  const tone = doc.clips.find(c => c.style === 'censor');
  assert.equal(tone.track, doc.tracks[2].id); assert.equal(tone.start, 5); assert.ok(Math.abs(tone.duration - 0.6) < 1e-9);
  const keys = doc.clips[0].keys['audio.volume'];
  assert.ok(keys.some(k => k.t === 5 && k.v === 0) && keys.some(k => Math.abs(k.t - 5.6) < 1e-9 && k.v === 0));
  applyBleeps(doc, [], {}); // the swearing finder run again (nothing found): the hand-made bleep stays
  assert.ok(doc.clips.some(c => c.style === 'censor')); assert.ok(doc.clips[0].keys?.['audio.volume']?.length);
  assert.equal(removeCensor(doc, 'B1'), true);
  assert.ok(!doc.clips.some(c => c.style === 'censor')); assert.equal(doc.clips[0].keys, undefined, 'the voice back');
  assert.ok(!doc.tracks.some(t => t.censor), 'an empty Censor track goes');
});

// (1.23) screen reading: what the model answers, read; the real private details told from guesses; frames joined
// into spans to blur; the frames to look at (where the screen changed); names; the YouTube description
test('screen reading: findings parsed and checked, joined into spans; changed frames; names; YouTube description', async () => {
  const S = await import('../app/renderer/lib/screenread.js');
  const ans = '```json\n{"kind":"email","text":"bob@example.com","box":[100,200,300,240]}\n{"kind":"key","text":"sk-ab12CD34ef56GH78ij","box":[0.5,0.5,0.9,0.55]}\n{"kind":"email","text":"N/A","box":[1,1,2,2]}\n{"kind":"weather","text":"sunny"}\n{"kind":"phone","text":"call me"}\n```';
  const f = S.parseFindings(ans);
  assert.deepStrictEqual(f.map(x => x.kind), ['email', 'key']);
  assert.deepStrictEqual(f[0].box, [0.1, 0.2, 0.3, 0.24]);
  assert.deepStrictEqual(f[1].box, [0.5, 0.5, 0.9, 0.55], 'a box in 0..1 is taken as it is');
  assert.deepStrictEqual(S.parseFindings('NONE'), []);
  assert.ok(!S.masked(f[0]).includes('bob@example'), 'not shown in full');
  // the same thing on frames that touch: one span, its box round both
  const spans = S.joinSpans([
    { t0: 0, t1: 4, kind: 'email', text: 'bob@example.com', box: [0.1, 0.2, 0.3, 0.24], clip: 'c' },
    { t0: 4, t1: 9, kind: 'email', text: 'Bob@Example.com ', box: [0.12, 0.18, 0.32, 0.24], clip: 'c' },
    { t0: 30, t1: 32, kind: 'email', text: 'bob@example.com', box: null, clip: 'c' },
  ]);
  assert.equal(spans.length, 2);
  assert.deepStrictEqual([spans[0].t0, spans[0].t1], [0, 9]);
  assert.deepStrictEqual(spans[0].box, [0.1, 0.18, 0.32, 0.24]);
  // looks where the screen changed (and at least every 20 s)
  const g = v => new Uint8Array(16).fill(v), times = [0, 2, 4, 6, 8, 30, 32];
  const looks = S.changedFrames([g(10), g(11), g(60), g(60), g(61), g(61), g(61)], times, { change: 5, every: 20 });
  assert.deepStrictEqual(looks.map(l => l.i), [0, 2, 5]);
  assert.deepStrictEqual(looks.map(l => [l.t0, l.t1]), [[0, 4], [2, 30], [8, 34]]);
  assert.deepStrictEqual(S.parseName('{"title":"Protoart Studio","heading":"Inpainting","name":"inpainting a koala."}'), { title: 'Protoart Studio', heading: 'Inpainting', name: 'Inpainting a koala' });
  assert.equal(S.parseName('no idea'), null);
  // the description: chapters from 0:00, at least 10 s apart, with who won
  const d = S.youtubeDescription({ a: 'ProtoArt Studio', b: 'DiffusionBee', chapters: [{ t: 3, name: 'GitHub', winner: 'a' }, { t: 63, name: 'Install', winner: 'b' }, { t: 70, name: 'Too soon', winner: 'a' }, { t: 120, name: 'Loading', winner: 'tie' }], to: 400 });
  assert.match(d, /Final score: ProtoArt Studio 2 – DiffusionBee 1 \(1 draw\)/);
  assert.match(d, /\n0:00 GitHub \(ProtoArt Studio\)\n1:03 Install \(DiffusionBee\)\n2:00 Loading \(draw\)/);
  assert.ok(!/Too soon/.test(d));
});

test('The spotlight as you set it: swapped, lit by hand, or neither', async () => {
  const { spotSides } = await import('../app/renderer/lib/versus.js');
  const s = [[0, 'a'], [5, 'b'], [10, 'a']];
  assert.deepEqual(spotSides(s, { swap: true }), [[0, 'b'], [5, 'a'], [10, 'b']]);
  assert.deepEqual(spotSides(s, { fixes: [{ t0: 105, t1: 110, side: 'a' }], from: 100, to: 120 }), [[0, 'a']]);
  assert.deepEqual(spotSides(s, { fixes: [{ t0: 102, t1: 104, side: '' }], from: 100, to: 120 }), [[0, 'a'], [2, ''], [4, 'a'], [5, 'b'], [10, 'a']]);
  assert.deepEqual(spotSides(s, { fixes: [{ t0: 50, t1: 60, side: 'b' }], from: 100, to: 120 }), s);
});

test('A versus spotlight cut in two carries on where the light was', async () => {
  const M = await import('../app/renderer/model.js');
  const doc = M.newDoc ? M.newDoc() : { clips: [], tracks: [{ id: 't1' }], media: [] };
  doc.clips.push({ id: 'sp', type: 'element', track: doc.tracks[0].id, start: 10, duration: 20, props: { x: 0.5, y: 0.5, scale: 1, opacity: 1, rotation: 0, crop: [0, 0, 0, 0] }, element: { kind: 'vsSpot', sides: [[0, 'a'], [6, 'b'], [12, 'a']] } });
  M.split(doc, 18, ['sp']);
  const right = doc.clips.find(c => c.id !== 'sp' && c.element?.kind === 'vsSpot');
  assert.deepEqual(right.element.sides, [[0, 'b'], [4, 'a']]);
});

test('The versus extras: each draws through its whole length without an error (1.24)', async () => {
  const { ELEMENTS, drawElement } = await import('../app/renderer/lib/elements.js');
  const grad = { addColorStop() {} };
  const ctx = new Proxy({ font: '40px sans-serif', measureText: s => ({ width: String(s).length * 20 }), createLinearGradient: () => grad, createRadialGradient: () => grad, setLineDash() {} },
    { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
  const kinds = Object.keys(ELEMENTS).filter(k => k.startsWith('vx'));
  assert.ok(kinds.length >= 18);
  for (const kind of kinds) for (const t of [0, 0.5, 1.5, 3, 5.9]) drawElement(ctx, { kind, ...ELEMENTS[kind].defaults }, { x: 0.5, y: 0.5, scale: 1 }, t, 6, 1920, 1080, () => null);
});

test('A versus piece that strays onto another track goes back to its own (1.24)', async () => {
  const { homeVersusPieces } = await import('../app/renderer/model.js');
  const doc = { tracks: [{ id: 'ts', versus: 'spot' }, { id: 'tc', versus: 'score' }, { id: 'v5' }], clips: [
    { id: 'a', versus: 'x', type: 'element', track: 'ts', start: 0, duration: 5, element: { kind: 'vsSpot' } },
    { id: 'b', versus: 'x', type: 'element', track: 'v5', start: 9, duration: 5, element: { kind: 'vsSpot' } },
    { id: 'c', versus: 'x', type: 'element', track: 'v5', start: 0, duration: 5, element: { kind: 'vsScore' } },
    { id: 'd', type: 'media', track: 'v5', start: 0, duration: 5 }] };
  assert.equal(homeVersusPieces(doc), 2);
  assert.deepEqual(doc.clips.map(c => c.track), ['ts', 'ts', 'tc', 'v5']);
});

test('One window recorded on its own: the pointer shows only while it is over that window (1.24)', () => {
  const data = { points: [[0, 50, 50], [1000, 150, 50], [2000, 500, 50]], window: { frames: [[0, 0, 0, 200, 100]] } };
  assert.ok(cursorAt(data, 0, 0.5));
  assert.strictEqual(cursorAt(data, 0, 1.8), null);
});

test('Three or more contestants: points for each, the most wins, level at the top is a tie (1.24)', async () => {
  const { tally, playersOf, scoreStepsN } = await import('../app/renderer/lib/versus.js');
  const cfg = { a: { name: 'A' }, b: { name: 'B' }, c: { name: 'C' }, d: { name: 'D' } };
  assert.deepEqual(playersOf(cfg), ['a', 'b', 'c', 'd']);
  const r = [{ winner: 'c', t1: 10 }, { winner: 'c', t1: 20 }, { winner: 'd', t1: 30 }, { winner: 'tie', t1: 40 }];
  assert.equal(tally(r).winner, 'c');
  assert.equal(tally(r).c, 2);
  assert.equal(tally([{ winner: 'c' }, { winner: 'd' }]).winner, 'tie');
  assert.deepEqual(scoreStepsN(r, 0, ['a', 'b', 'c', 'd']).at(-1).pts, { a: 0, b: 0, c: 2, d: 1 });
});
