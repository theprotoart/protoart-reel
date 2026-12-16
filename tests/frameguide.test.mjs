// The viewer's frame guide (1.16): the part of the canvas a 9:16, 4:5 or square version keeps, in the middle.
import test from 'node:test';
import assert from 'node:assert/strict';
import { guideCrop, FORMATS } from '../app/renderer/lib/reframe.js';

const close = (a, b) => Object.keys(b).forEach(k => assert.ok(Math.abs(a[k] - b[k]) < 1e-9, `${k}: ${a[k]} vs ${b[k]}`));

test('9:16 on a wide canvas: full height, in the middle', () => {
  const g = guideCrop({ width: 1920, height: 1080 }, FORMATS.vertical);
  close(g, { x: (1920 - 607.5) / 2 / 1920, y: 0, w: 607.5 / 1920, h: 1 });
});
test('4:5 and square on the user’s 3274 × 2160 canvas', () => {
  close(guideCrop({ width: 3274, height: 2160 }, FORMATS.portrait), { y: 0, h: 1, w: 1728 / 3274, x: (3274 - 1728) / 2 / 3274 });
  close(guideCrop({ width: 3274, height: 2160 }, FORMATS.square), { y: 0, h: 1, w: 2160 / 3274 });
});
test('a canvas already tall: a square guide is full width, in the middle', () => {
  close(guideCrop({ width: 1080, height: 1920 }, FORMATS.square), { x: 0, w: 1, h: 1080 / 1920, y: (1920 - 1080) / 2 / 1920 });
});
