// (1.19) Locked add-on package versions: used as pip constraints only for the Python they were made with.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import os from 'node:os';

const kitten = createRequire(import.meta.url)('../app/engine/kitten.js');
const LOCKS = fs.mkdtempSync(path.join(os.tmpdir(), 'reel-locks-'));
const f = path.join(LOCKS, 'zz-test.txt');
after(() => fs.rmSync(LOCKS, { recursive: true, force: true }));

test('no lock: pip picks as before', () => { assert.deepEqual(kitten.lockArgs('zz-test', '3.12', LOCKS), []); });
test('a lock for this Python: passed as constraints', () => {
  fs.writeFileSync(f, '# Test: package versions locked 2026-11-29 from a working install (Python 3.12)\nnumpy==2.1.3\n');
  assert.deepEqual(kitten.lockArgs('zz-test', '3.12', LOCKS), ['-c', f]);
});
test('a lock made with another Python is left out (it may need other versions)', () => {
  assert.deepEqual(kitten.lockArgs('zz-test', '3.11', LOCKS), []);
});
test('every add-on installer asks for its lock', () => {
  const src = n => fs.readFileSync(new URL(`../app/engine/${n}.js`, import.meta.url), 'utf8');
  assert.match(src('kitten'), /lockArgs\('kitten', base\.version\)/);
  assert.match(src('verbatim'), /lockArgs\('verbatim', base\.version\)/);
  assert.match(src('ghost'), /lockArgs\('ghost', base\.version\)/);
});
