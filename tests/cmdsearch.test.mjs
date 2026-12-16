import { test } from 'node:test';
import assert from 'node:assert/strict';
import { searchCommands, mergeEntries } from '../app/renderer/lib/cmdsearch.js';

const E = [
  { cmd: 'remove-background', label: '✂ Remove background', text: 'Remove the background of the selected picture or video' },
  { cmd: 'export', label: 'Export…', keys: '⌘E', where: 'File' },
  { cmd: 'captions-export', label: 'Export captions (SRT)', where: 'Captions' },
  { cmd: 'settings', label: 'Settings…', where: 'ProtoArt Reel' },
  { cmd: 'clone-voice', label: 'Clone a voice', where: 'Audio' },
  { cmd: 'colour-wheels', label: '◐ Colour wheels' },
  { cmd: 'split', label: 'Splice', text: 'Cut the selected clips in two at the playhead' },
];
const top = q => searchCommands(E, q)[0]?.cmd;

test('finds a command by its own name, or by what other apps call it', () => {
  assert.equal(top('remove background'), 'remove-background');
  assert.equal(top('green screen'), 'remove-background');
  assert.equal(top('chroma key'), 'remove-background');
  assert.equal(top('transparent'), 'remove-background');
  assert.equal(top('preferences'), 'settings');
  assert.equal(top('train voice'), 'clone-voice');
  assert.equal(top('razor'), 'split');
  assert.equal(top('color wheels'), 'colour-wheels'); // US spelling
});
test('a few letters are enough, and the plainer name comes first', () => {
  assert.equal(top('rem'), 'remove-background');
  assert.equal(top('exp'), 'export');
  assert.deepEqual(searchCommands(E, 'export').map(e => e.cmd).slice(0, 2), ['export', 'captions-export']);
});
test('every word must be found; nothing typed finds nothing', () => {
  assert.equal(searchCommands(E, 'export banana').length, 0);
  assert.equal(searchCommands(E, '   ').length, 0);
});
test('one entry a command, keeping its shortcut and joining what each place says', () => {
  const m = mergeEntries([{ cmd: 'export', label: 'Export…', where: 'File', keys: '⌘E' }], [{ cmd: 'export', label: 'EXPORT', text: 'Make the finished movie' }]);
  assert.equal(m.length, 1);
  assert.equal(m[0].keys, '⌘E');
  assert.match(m[0].text, /finished movie/);
});
