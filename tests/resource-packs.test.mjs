import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';

test('resource updates delete verified superseded outputs and preserve failed updates', async () => {
  const root = await mkdtemp(join(tmpdir(), 'lingfern-pack-update-'));
  const script = resolve('scripts/resource-packs.mjs');
  const run = (...args) => promisify(execFile)(process.execPath, [script, ...args], { cwd: root, env: { ...process.env, LINGFERN_RESOURCE_PUBLIC_ROOT: join(root, 'public'), LINGFERN_RESOURCE_CATALOGUE_ROOT: join(root, 'content') } });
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
    await mkdir(catalogueFile + '.tmp');
    await assert.rejects(run(), /EISDIR/);
    assert.deepEqual(await readFile(catalogueFile), oldCatalogue);
    assert.deepEqual(await readFile(join(root, 'public/packs', oldName)), oldBytes);
    await rm(catalogueFile + '.tmp', { recursive: true });
    await run();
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
