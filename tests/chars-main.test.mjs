// (1.21) Your character's poses on disk: + ADD POSES (Reel's own character and yours), Remove this pose and bringing it
// back, Delete for good (an added pose to the Trash, one of Reel's own off the list for good), numbers never reused.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

test('poses can be added, removed, brought back and deleted', () => {
  const out = execFileSync(process.execPath, [fileURLToPath(new URL('./helpers/chars-main.cjs', import.meta.url))], { encoding: 'utf8', timeout: 60000 });
  assert.match(out, /ALL OK/, out);
});
