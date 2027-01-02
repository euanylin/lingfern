import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, mkdir, readFile, writeFile, rm, stat, truncate } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runtimeResources } from '../scripts/runtime-resources.mjs';
import { sha } from '../scripts/topic-packs.mjs';

test('the published catalogue distinguishes every topic package while preserving installation metadata', async () => {
 const [source, published] = await Promise.all(['content/source-packs.json', 'public/resources/catalogue.json'].map(async file => JSON.parse(await readFile(file, 'utf8'))));
 const packs = published.sources.packs;
 assert.deepEqual(packs.map((pack, index) => ({ ...pack, title: source.packs[index].title })), source.packs);
 for (const locale of ['en', 'zh-Hans', 'zh-Hant']) {
  const labels = packs.map(pack => pack.title[locale]);
  assert.equal(new Set(labels).size, packs.length);
  for (const label of labels) {
   const preview = label.split(' · ').slice(2).join(' · ');
   assert(preview.trim() && preview === preview.trim() && !preview.endsWith('/'), label);
  }
 }
});

test('runtime catalogue preserves complete inputs and rejects stale or changed assets without writes', async () => {
 const root = await mkdtemp(join(tmpdir(), 'lingfern-resources-'));
 const publicRoot = join(root, 'public'), catalogueRoot = join(root, 'content');
 await mkdir(publicRoot); await mkdir(catalogueRoot);
 try {
  const bytes = Buffer.from('exact immutable bytes'), file = { path: '/corpus/test.json', bytes: bytes.length, sha256: sha(bytes) };
  await mkdir(join(publicRoot, 'corpus'));
  await writeFile(join(publicRoot, file.path), bytes);
  const offline = { version: 'fixed', groups: [{ id: 'reading', version: 'fixed', files: [file], bytes: bytes.length }] };
  const sources = { version: 1, packs: [] };
  const downloads = { version: 1, packs: [] };
  for (const [name, value] of Object.entries({ 'offline-resources.json': offline, 'source-packs.json': sources, 'resource-packs.json': downloads })) await writeFile(join(catalogueRoot, name), JSON.stringify(value));
  const options = { publicRoot, catalogueRoot };
  await assert.rejects(runtimeResources({ ...options, check: true }), /RESOURCE_CATALOGUE_STALE/);
  await assert.rejects(stat(join(publicRoot, 'resources')), { code: 'ENOENT' });
  const generated = await runtimeResources(options), frozen = await readFile(generated.path);
  assert.deepEqual(generated.catalogue, { version: 1, offline, sources, downloads });
  assert.equal(generated.assets, 1); assert.equal(generated.publicFiles, 2);
  assert.equal((await runtimeResources({ ...options, check: true })).sha256, generated.sha256);
  const extraAsset = join(publicRoot, 'extra.bin');
  await writeFile(extraAsset, '');
  await truncate(extraAsset, 20 * 1024 * 1024);
  assert.equal((await runtimeResources({ ...options, check: true })).sha256, generated.sha256);
  await truncate(extraAsset, 20 * 1024 * 1024 + 1);
  for (const check of [false, true]) {
   await assert.rejects(runtimeResources({ ...options, check }), /RESOURCE_STATIC_ASSET_LIMIT/);
   assert.deepEqual(await readFile(generated.path), frozen);
  }
  await rm(extraAsset);
  await mkdir(join(publicRoot, 'source-packs/staged'), { recursive: true });
  for (const name of ['unlisted.zip', 'staged/draft.ZIP']) {
   const extra = join(publicRoot, 'source-packs', name);
   await writeFile(extra, 'unlisted');
   for (const check of [false, true]) {
    await assert.rejects(runtimeResources({ ...options, check }), /UNLISTED_SOURCE_ASSET/);
    assert.equal(await readFile(extra, 'utf8'), 'unlisted');
    assert.deepEqual(await readFile(generated.path), frozen);
   }
   await rm(extra);
  }
  await mkdir(join(publicRoot, 'packs/staged'), { recursive: true });
  for (const name of ['staged/draft.zip', 'UNLISTED.ZIP']) {
   const extra = join(publicRoot, 'packs', name);
   await writeFile(extra, 'unlisted');
   assert.equal((await runtimeResources(options)).sha256, generated.sha256);
   await assert.rejects(runtimeResources({ ...options, check: true }), /UNLISTED_DOWNLOAD_ASSET/);
   assert.equal(await readFile(extra, 'utf8'), 'unlisted');
   assert.deepEqual(await readFile(generated.path), frozen);
   await rm(extra);
  }
  const retained = { ...file, id: 'reading', version: '1111111111111111', path: '/packs/reading-1111111111111111.zip' };
  await writeFile(join(publicRoot, retained.path), bytes);
  await writeFile(join(catalogueRoot, 'retained-resource-packs.json'), JSON.stringify({ version: 1, packs: [retained] }));
  assert.equal((await runtimeResources({ ...options, check: true })).sha256, generated.sha256);
  await writeFile(join(publicRoot, file.path), 'changed');
  await assert.rejects(runtimeResources(options), /RESOURCE_ASSET_CHANGED/);
  assert.deepEqual(await readFile(generated.path), frozen);
  await writeFile(join(publicRoot, file.path), bytes);
  for (const [group, error] of [
   [{ ...offline.groups[0], bytes: bytes.length + 1 }, /RESOURCE_BYTES/],
   [{ ...offline.groups[0], files: [file, file], bytes: 2 * bytes.length }, /DUPLICATE_RESOURCE_PATH/],
   [{ ...offline.groups[0], files: [{ ...file, path: '/../outside' }] }, /PUBLIC_RESOURCE_PATH/],
  ]) {
   await writeFile(join(catalogueRoot, 'offline-resources.json'), JSON.stringify({ ...offline, groups: [group] }));
   await assert.rejects(runtimeResources(options), error);
   assert.deepEqual(await readFile(generated.path), frozen);
  }
 } finally { await rm(root, { recursive: true, force: true }); }
});
