// ◀ ▶ jump (1.16): the parts kept first, else the selected clips, else markers, else cuts; previous / next from the playhead.
import test from 'node:test';
import assert from 'node:assert/strict';
import { jumpTargets, jumpFrom, currentIndex } from '../app/renderer/jump.js';

const clip = (id, start, duration) => ({ id, type: 'media', start, duration, in: 0, speed: 1 });
const doc = { clips: [clip('a', 0, 10), clip('b', 10, 5), clip('c', 20, 5)], markers: [{ id: 'm1', t: 7 }], sections: [{ id: 's2', t0: 33, t1: 37 }, { id: 's1', t0: 26, t1: 27.5 }] };

test('parts first, in time order', () => {
  const { kind, list } = jumpTargets(doc, ['a', 'b']);
  assert.equal(kind, 'PART');
  assert.deepEqual(list.map(p => p.t0), [26, 33]);
});
test('no parts: the selected clips, then markers, then cuts', () => {
  const d = { ...doc, sections: [] };
  assert.deepEqual(jumpTargets(d, ['c', 'a']).list.map(p => p.t0), [0, 20]);
  assert.equal(jumpTargets(d, ['c']).kind, 'MARKER');
  assert.deepEqual(jumpTargets({ ...d, markers: [] }, []).list.map(p => p.t0), [0, 10, 15, 20, 25]);
});
test('previous and next from the playhead; the one it is in', () => {
  const list = [{ t0: 26 }, { t0: 33 }];
  assert.equal(jumpFrom(list, 0, 1), 0);
  assert.equal(jumpFrom(list, 26, 1), 1, 'on a part: the next one');
  assert.equal(jumpFrom(list, 33, 1), -1, 'past the last');
  assert.equal(jumpFrom(list, 33, -1), 0);
  assert.equal(jumpFrom(list, 26, -1), -1, 'before the first');
  assert.equal(currentIndex(list, 30), 0);
  assert.equal(currentIndex(list, 5), -1);
});
