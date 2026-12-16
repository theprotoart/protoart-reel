// (1.21) Drives the character handlers of main.js (add poses, remove, bring back, delete) with a stand-in for Electron, in a temp folder.
const Module = require('module'), path = require('path'), fs = require('fs'), os = require('os');
const APP = path.join(__dirname, '..', '..', 'app');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'chars-'));
const userData = path.join(tmp, 'ud'), builtin = path.join(tmp, 'app');
// a stand-in built-in character, in a copy of the app folder layout
fs.mkdirSync(path.join(builtin, 'assets', 'characters', 'protoart'), { recursive: true });
fs.writeFileSync(path.join(builtin, 'assets', 'characters', 'protoart', 'character.json'), JSON.stringify({ id: 'protoart', name: 'The ProtoArt', poses: [{ id: 'p001', file: 'p001.webp', thumb: 'p001.webp', w: 1, h: 1, cats: ['happy'] }, { id: 'p002', file: 'p002.webp', thumb: 'p002.webp', w: 1, h: 1, cats: [] }] }));
const pics = path.join(tmp, 'pics'); fs.mkdirSync(pics);
for (const n of ['a.png', 'b.png']) fs.writeFileSync(path.join(pics, n), Buffer.from('89504e470d0a1a0a', 'hex'));
const handlers = {}, trashed = [];
const noop = new Proxy(function () {}, { get: (t, k) => (k === 'then' ? undefined : noop), apply: () => noop, construct: () => noop });
const electron = new Proxy({}, { get: (t, k) => ({
  app: new Proxy({}, { get: (t, k) => (k === 'getPath' ? () => userData : k === 'whenReady' ? () => new Promise(() => {}) : k === 'isPackaged' ? false : noop) }),
  ipcMain: { handle: (c, f) => { handlers[c] = f; }, on: () => {} },
  dialog: { showOpenDialog: async () => ({ canceled: false, filePaths: [pics] }) },
  shell: { trashItem: async f => { trashed.push(path.basename(f)); fs.rmSync(f, { force: true }); } },
  nativeImage: { createFromPath: () => ({ getSize: () => ({ width: 300, height: 400 }), resize: () => ({ toPNG: () => Buffer.from('x') }) }) },
}[k] || noop) });
const origLoad = Module._load;
Module._load = function (req, parent, isMain) { if (req === 'electron') return electron; return origLoad.apply(this, arguments); };
let src = fs.readFileSync(path.join(APP, 'main.js'), 'utf8').replace("if (!fromEditor(event)) throw new Error('Not allowed');", '');
src = src.replace("const charBuiltIn = () => path.join(__dirname, 'assets', 'characters');", `const charBuiltIn = () => ${JSON.stringify(path.join(builtin, 'assets', 'characters'))};`);
const m = new Module(path.join(APP, 'main.js')); m.filename = path.join(APP, 'main.js'); m.paths = Module._nodeModulePaths(APP);
try { m._compile(src, m.filename); } catch (e) { console.log('load:', e.message.split('\n')[0]); }
const call = (c, ...a) => handlers[c]({}, ...a);
(async () => {
  const assert = require('assert');
  let [pk] = await call('chars:list');
  assert.deepEqual(pk.poses.map(q => q.id), ['p001', 'p002']);
  const added = await call('chars:addPoses', 'protoart');
  assert.deepEqual(added, ['u001', 'u002']);
  [pk] = await call('chars:list');
  assert.deepEqual(pk.poses.map(q => q.id), ['p001', 'p002', 'u001', 'u002']);
  assert.ok(fs.existsSync(path.join(userData, 'Characters', 'protoart', 'u001.png')));
  // remove (hide) and bring back
  await call('chars:tag', 'protoart', 'p002', { cats: [], hidden: true });
  [pk] = await call('chars:list');
  assert.deepEqual(pk.hidden.map(q => q.id), ['p002']);
  await call('chars:tag', 'protoart', 'p002', { cats: [] });
  [pk] = await call('chars:list'); assert.equal(pk.hidden.length, 0);
  // delete: an added one goes to the Trash; one of Reel's own comes off the list for good (and stays off after a tag)
  await call('chars:deletePose', 'protoart', 'u001');
  assert.deepEqual(trashed.sort(), ['u001-t.png', 'u001.png']);
  await call('chars:deletePose', 'protoart', 'p001');
  await call('chars:tag', 'protoart', 'p001', { cats: ['happy'] });
  [pk] = await call('chars:list');
  assert.deepEqual(pk.poses.map(q => q.id), ['p002', 'u002']);
  // a new one doesn't reuse a deleted number's neighbour wrongly
  const again = await call('chars:addPoses', 'protoart');
  assert.deepEqual(again, ['u003', 'u004']);
  // a character someone added: poses go into its own folder
  const cid = await call('chars:add', 'Mine');
  const more = await call('chars:addPoses', cid);
  [, pk] = await call('chars:list');
  assert.equal(pk.poses.length, 4); assert.deepEqual(more, ['u001', 'u002']);
  await call('chars:deletePose', cid, 'p001');
  [, pk] = await call('chars:list'); assert.equal(pk.poses.length, 3);
  console.log('ALL OK'); fs.rmSync(tmp, { recursive: true, force: true }); process.exit(0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
