import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';
import { backup, restore } from '../scripts/backup.mjs';

const script = resolve('scripts/resource-packs.mjs');
const launch = (root, ...args) => promisify(execFile)(process.execPath, args, { cwd: root, env: { ...process.env, LINGFERN_RESOURCE_PUBLIC_ROOT: join(root, 'public'), LINGFERN_RESOURCE_CATALOGUE_ROOT: join(root, 'content') } });

const build = (root, ...args) => launch(root, script, ...args);
function interrupted(root, operation, path) {
  const fault = `
    import fs from 'node:fs/promises';
    import { syncBuiltinESMExports } from 'node:module';
    const original = fs.${operation};
    fs.${operation} = async (...args) => {
      if (args[${operation === 'rename' ? 1 : 0}] === ${JSON.stringify(path)}) throw Error('INTERRUPTED');
      return original(...args);
    };
    syncBuiltinESMExports();
  `;
  return launch(root, '--import=data:text/javascript,' + encodeURIComponent(fault), script);
}

test('package limits include the manifest and are checked before replacing any output', async t => {
  const root = await mkdtemp(join(tmpdir(), 'lingfern-pack-limits-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const offline = join(root, 'content/offline-resources.json');
  const catalogue = join(root, 'content/resource-packs.json');
  const packs = join(root, 'public/packs');
  await mkdir(join(root, 'content'));
  await mkdir(join(root, 'public/corpus'), { recursive: true });
  const file = { path: '/corpus/sample.txt', bytes: 1, sha256: createHash('sha256').update('x').digest('hex') };
  const first = { id: 'corpus', version: '1111111111111111', bytes: 1, files: [file] };
  await writeFile(join(root, 'public', file.path), 'x');
  await writeFile(offline, JSON.stringify({ version: 'v1', groups: [first] }));
  await build(root);
  const oldCatalogue = await readFile(catalogue);
  const [oldName] = await readdir(packs);
  const oldPack = await readFile(join(packs, oldName));
  const unchanged = async () => {
    assert.deepEqual(await readdir(packs), [oldName]);
    assert.deepEqual(await readFile(join(packs, oldName)), oldPack);
    assert.deepEqual(await readFile(catalogue), oldCatalogue);
  };
  const next = { ...first, version: '2222222222222222' };
  for (const [limit, sizes] of [
    ['entry count', Array(2000).fill(1)],
    ['expanded size', [20 * 1024 * 1024, 20 * 1024 * 1024 - 1]],
  ]) await t.test(limit, async () => {
    const files = sizes.map((bytes, i) => ({ ...file, path: `/grammar/${i}.txt`, bytes }));
    const second = { id: 'grammar', version: 'v2', bytes: sizes.reduce((sum, size) => sum + size, 0), files };
    await writeFile(offline, JSON.stringify({ version: 'v2', groups: [next, second] }));
    const error = new RegExp(`Package exceeds ${limit} limit: grammar`);
    await assert.rejects(build(root), error);
    await assert.rejects(build(root, '--check'), error);
    await unchanged();
    // Direct-only groups do not need to fit inside a ZIP.
    await writeFile(offline, JSON.stringify({ version: 'v2', groups: [first, { ...second, id: 'tree-stanza' }] }));
    await build(root, '--check');
  });
  await t.test('a new package cannot overwrite a file at its destination', async () => {
    const path = join(packs, 'corpus-2222222222222222.zip');
    await writeFile(offline, JSON.stringify({ version: 'v2', groups: [next] }));
    await writeFile(path, 'unrelated');
    await assert.rejects(build(root), /Resource package conflict/);
    assert.equal(await readFile(path, 'utf8'), 'unrelated');
    await rm(path);
    await unchanged();
  });
  await t.test('a later source fails verification', async () => {
    const changed = { ...file, path: '/corpus/changed.txt' };
    await writeFile(join(root, 'public', changed.path), 'y');
    await writeFile(offline, JSON.stringify({ version: 'v2', groups: [next, { ...next, id: 'grammar', files: [changed] }] }));
    await assert.rejects(build(root), /Resource source changed/);
    await unchanged();
  });
  await t.test('different group IDs and versions produce the same ZIP path', async () => {
    const other = { ...file, path: '/corpus/second.txt' };
    await writeFile(join(root, 'public', other.path), 'x');
    const groups = [{ ...first, version: 'grammar-v2' }, { ...first, id: 'corpus-grammar', version: 'v2', files: [other] }];
    await writeFile(offline, JSON.stringify({ version: 'v2', groups }));
    await assert.rejects(build(root), /DUPLICATE_RESOURCE_PATH/);
    await unchanged();
  });
});

test('resource updates delete verified superseded outputs and preserve failed updates', async () => {
  const root = await mkdtemp(join(tmpdir(), 'lingfern-pack-update-'));
  const run = (...args) => build(root, ...args);
  const catalogue = (version, text) => {
    const file = { path: '/corpus/text.txt', bytes: Buffer.byteLength(text), sha256: createHash('sha256').update(text).digest('hex') };
    return JSON.stringify({ version, groups: [{ id: 'corpus', version, files: [file], bytes: file.bytes }] });
  };
  try {
    await mkdir(join(root, 'content'));
    await mkdir(join(root, 'public/corpus'), { recursive: true });
    await writeFile(join(root, 'public/corpus/text.txt'), 'Original source.');
    await writeFile(join(root, 'content/offline-resources.json'), catalogue('1111111111111111', 'Original source.'));
    await run();
    const oldName = 'corpus-1111111111111111.zip';
    const oldBytes = await readFile(join(root, 'public/packs', oldName));
    await writeFile(join(root, 'public/packs/unrelated.zip'), 'Do not move unknown files.');
    await writeFile(join(root, 'public/corpus/text.txt'), 'Expanded source.');
    const catalogueFile = join(root, 'content/resource-packs.json');
    const oldCatalogue = await readFile(catalogueFile);
    await assert.rejects(run(), /Resource source changed/);
    assert.deepEqual(await readFile(join(root, 'public/packs', oldName)), oldBytes);
    assert.deepEqual(await readFile(catalogueFile), oldCatalogue);
    await writeFile(join(root, 'content/offline-resources.json'), catalogue('1111111111111111', 'Expanded source.'));
    await assert.rejects(run(), /Resource package version reused/);
    assert.deepEqual(await readFile(join(root, 'public/packs', oldName)), oldBytes);
    assert.deepEqual(await readFile(catalogueFile), oldCatalogue);
    await writeFile(join(root, 'content/offline-resources.json'), catalogue('2222222222222222', 'Expanded source.'));
    await assert.rejects(run('--check'));
    assert.deepEqual(await readFile(join(root, 'public/packs', oldName)), oldBytes);
    await assert.rejects(readdir(join(root, 'private/resource-pack-archive')));
    await writeFile(catalogueFile + '.tmp', 'unrelated draft');
    const oldPath = join(root, 'public/packs', oldName);
    const receipt = catalogueFile + '.retiring.tmp';
    await writeFile(receipt, '{}');
    await assert.rejects(run(), /Unrecognized resource retirement receipt/);
    assert.equal(await readFile(receipt, 'utf8'), '{}');
    await rm(receipt);
    await assert.rejects(interrupted(root, 'rename', catalogueFile), /INTERRUPTED/);
    assert.deepEqual(await readFile(catalogueFile), oldCatalogue);
    assert.deepEqual(await readFile(oldPath), oldBytes);
    await assert.rejects(interrupted(root, 'unlink', oldPath), /INTERRUPTED/);
    assert.notDeepEqual(await readFile(catalogueFile), oldCatalogue);
    await assert.rejects(run('--check'), /Pending resource package retirement/);
    const restored = join(root, 'backup/restored');
    await restore(root, basename(await backup(root)), restored);
    await assert.rejects(readFile(join(restored, 'content/resource-packs.json.tmp')), { code: 'ENOENT' });
    await assert.rejects(build(restored, '--check'), /Pending resource package retirement/);
    await build(restored);
    assert.deepEqual((await readdir(join(restored, 'public/packs'))).sort(), ['corpus-2222222222222222.zip', 'unrelated.zip']);
    await writeFile(oldPath, 'changed after the interruption');
    await assert.rejects(run(), /Previous resource package changed/);
    assert.equal(await readFile(oldPath, 'utf8'), 'changed after the interruption');
    await writeFile(oldPath, oldBytes);
    await run();
    assert.equal(await readFile(catalogueFile + '.tmp', 'utf8'), 'unrelated draft');
    await assert.rejects(readFile(receipt), { code: 'ENOENT' });
    assert.deepEqual((await readdir(join(root, 'public/packs'))).sort(), ['corpus-2222222222222222.zip', 'unrelated.zip']);
    await assert.rejects(readFile(join(root, 'public/packs', oldName)), /ENOENT/);
    await run('--check'); await run();
    const currentCatalogue = await readFile(join(root, 'content/resource-packs.json'));
    const currentPack = await readFile(join(root, 'public/packs/corpus-2222222222222222.zip'));
    for (const timezone of ['UTC', 'Asia/Shanghai', 'America/New_York', 'Pacific/Kiritimati', 'Europe/Berlin']) {
      await promisify(execFile)(process.execPath, [script, '--check'], { cwd: root, env: { ...process.env, TZ: timezone, LINGFERN_RESOURCE_PUBLIC_ROOT: join(root, 'public'), LINGFERN_RESOURCE_CATALOGUE_ROOT: join(root, 'content') } });
      assert.deepEqual(await readFile(join(root, 'public/packs/corpus-2222222222222222.zip')), currentPack);
      assert.deepEqual(await readFile(join(root, 'content/resource-packs.json')), currentCatalogue);
    }
    const listedPath = join(root, 'public/packs/corpus-2222222222222222.zip');
    await writeFile(listedPath, 'Incomplete generated package.');
    await assert.rejects(run('--check'), /Resource package is stale/);
    await run();
    assert.deepEqual(await readFile(listedPath), currentPack);
    await writeFile(join(root, 'public/packs/corpus-2222222222222222.zip'), 'Unexpected corruption.');
    await writeFile(join(root, 'content/offline-resources.json'), catalogue('3333333333333333', 'Third source revision.'));
    await assert.rejects(run(), /Previous resource package changed/);
    assert.deepEqual(await readFile(join(root, 'content/resource-packs.json')), currentCatalogue);
    await assert.rejects(readFile(join(root, 'public/packs/corpus-3333333333333333.zip')), /ENOENT/);
    await writeFile(join(root, 'public/packs/corpus-2222222222222222.zip'), currentPack);
    await rm(join(root, 'public/corpus/text.txt'));
    await assert.rejects(run(), /ENOENT/);
    assert.deepEqual(await readFile(join(root, 'content/resource-packs.json')), currentCatalogue);
    await writeFile(join(root, 'public/corpus/text.txt'), 'Third source revision.');
    await writeFile(join(root, 'content/retained-resource-packs.json'), currentCatalogue);
    await run(); await run('--check');
    assert.deepEqual(await readFile(join(root, 'public/packs/corpus-2222222222222222.zip')), currentPack);
    assert.deepEqual((await readdir(join(root, 'public/packs'))).sort(), ['corpus-2222222222222222.zip', 'corpus-3333333333333333.zip', 'unrelated.zip']);
    await writeFile(join(root, 'content/offline-resources.json'), catalogue('2222222222222222', 'Third source revision.'));
    await assert.rejects(run(), /Resource package version reused/);
    assert.deepEqual(await readFile(join(root, 'public/packs/corpus-2222222222222222.zip')), currentPack);
    await writeFile(join(root, 'public/packs/corpus-2222222222222222.zip'), 'Corrupted retained publication.');
    await assert.rejects(run('--check'), /Retained resource package changed/);
  } finally { await rm(root, { recursive: true, force: true }); }
});
