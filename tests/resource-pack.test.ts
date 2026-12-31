import { readFile } from 'node:fs/promises';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { unzipSync, zipSync } from 'fflate';
import { offlineGroups } from '../src/data/offline';
import { inspectResourcePack } from '../src/data/resourcePack';
import { resourceDigest } from '../src/data/resourceBytes';
import { installResourcePack } from '../src/data/installImportedPack';
import { unpackZip } from '../src/data/zip';
import { loadRuntimeResources, runtimeResources } from '../src/data/runtimeResources';

beforeEach(() => { vi.stubGlobal('fetch', vi.fn(async () => Response.json(runtimeResources))); });
afterEach(() => vi.unstubAllGlobals());

it('lists every downloadable resource except the direct-only models', () => {
  const releases = runtimeResources.downloads.packs;
  expect(offlineGroups.filter(group => !releases.some(release => release.id === group.id)).map(group => group.id).sort())
    .toEqual(['tree-aj-bert', 'tree-dependency', 'tree-hol-ccg', 'tree-stanza']);
});

it('rejects an oversized resource archive before refreshing the catalogue', async () => {
  await expect(inspectResourcePack(new Uint8Array(20 * 1024 * 1024 + 1))).rejects.toThrow('PACKAGE_SIZE');
  expect(fetch).not.toHaveBeenCalled();
});

it('ignores JSON key order but verifies the exact fields and file order in a listed ZIP', async () => {
  const data = new Uint8Array([1]);
  const sha256 = await resourceDigest(data);
  const files = ['a', 'b'].map(name => ({ sha256, bytes: 1, path: `/corpus/${name}.txt` }));
  const group = { id: 'corpus', version: 'v2', bytes: 2, files };
  const inspect = async (entries: unknown[], extra = {}) => {
    const manifest = { format: 'lingfern-public-resources', version: 1, groupId: group.id, groupVersion: group.version, files: entries, ...extra };
    const zip = zipSync({ 'manifest.json': new TextEncoder().encode(JSON.stringify(manifest)), 'corpus/a.txt': data, 'corpus/b.txt': data });
    const pack = { id: group.id, version: group.version, path: '/packs/corpus-v2.zip', bytes: zip.length, sha256: await resourceDigest(zip) };
    vi.mocked(fetch).mockResolvedValueOnce(Response.json({
      version: 1, offline: { version: 'v2', groups: [group] }, sources: { version: 1, packs: [] }, downloads: { version: 1, packs: [pack] },
    }));
    return inspectResourcePack(zip);
  };
  await expect(inspect(files)).resolves.toMatchObject({ id: group.id, version: group.version });
  await expect(inspect([files[1], files[0]])).rejects.toThrow('PACKAGE_MANIFEST');
  await expect(inspect([{ ...files[0], extra: true }, files[1]])).rejects.toThrow('PACKAGE_MANIFEST');
  await expect(inspect(files, { extra: true })).rejects.toThrow('PACKAGE_MANIFEST');
});

it.each(runtimeResources.downloads.packs)('verifies the official $id ZIP against the catalogue', async release => {
  const group = offlineGroups.find(item => item.id === release.id && item.version === release.version)!;
  const bytes = await readFile(`public${release.path}`);
  const pack = await inspectResourcePack(bytes);
  expect(pack.id).toBe(group.id);
  expect(pack.version).toBe(group.version);
  expect(Object.keys(pack.files)).toHaveLength(group.files.length + 1);
});

it('rejects changed bytes, foreign manifests, traversal, scripts and symlinks', async () => {
  const group = offlineGroups.find(item => item.id === 'grammar')!;
  const bytes = await readFile(`public/packs/${group.id}-${group.version}.zip`);
  const files = unzipSync(bytes);
  const first = group.files[0].path.slice(1);
  files[first][0] ^= 1;
  await expect(inspectResourcePack(zipSync(files))).rejects.toThrow('PACKAGE_INTEGRITY');
  const foreign = unzipSync(bytes);
  const manifest = JSON.parse(new TextDecoder().decode(foreign['manifest.json']));
  manifest.groupId = 'dictionary';
  foreign['manifest.json'] = new TextEncoder().encode(JSON.stringify(manifest));
  await expect(inspectResourcePack(zipSync(foreign))).rejects.toThrow('PACKAGE_INTEGRITY');
  const options = { maxCompressed: 20 * 1024 * 1024, maxExpanded: 40 * 1024 * 1024, maxFiles: 2000, allowName: (name: string) => name !== 'run.js', error: 'PACKAGE' };
  expect(() => unpackZip(zipSync({ ...unzipSync(bytes), '../escape.json': new Uint8Array([1]) }), options)).toThrow('PACKAGE_ZIP');
  expect(() => unpackZip(zipSync({ ...unzipSync(bytes), 'run.js': new Uint8Array([1]) }), options)).toThrow('PACKAGE_ZIP');
  const link = new Uint8Array(bytes);
  const view = new DataView(link.buffer);
  const central = link.findIndex((_, i) => i + 46 < link.length && view.getUint32(i, true) === 0x02014b50);
  view.setUint32(central + 38, 0xa0000000, true);
  expect(() => unpackZip(link, options)).toThrow('PACKAGE_ZIP');
});

it.each(['already changed', 'refreshing'])('rejects a ZIP when the catalogue is %s before writing to the cache', async phase => {
  const group = offlineGroups.find(item => item.id === 'grammar')!;
  const pack = await inspectResourcePack(await readFile(`public/packs/${group.id}-${group.version}.zip`));
  const originalVersion = group.version;
  const cache = { has: vi.fn(async () => false), open: vi.fn(async () => { throw new Error('CACHE_MUTATION_REACHED'); }) };
  vi.stubGlobal('window', { caches: cache }); vi.stubGlobal('caches', cache);
  vi.stubGlobal('navigator', { serviceWorker: { ready: Promise.resolve({ active: {} }), getRegistration: async () => ({ active: {} }) } });
  if (phase === 'already changed') group.version = '0000000000000000';
  else vi.mocked(loadRuntimeResources).mockImplementationOnce(async () => {
    group.version = '0000000000000000'; return runtimeResources;
  });
  try {
    await expect(installResourcePack(pack)).rejects.toThrow('PACKAGE_MANIFEST');
    expect(cache.open).not.toHaveBeenCalled();
  } finally { group.version = originalVersion; vi.unstubAllGlobals(); }
});

it('keeps every reading shard exactly once in independently bounded ZIP groups', async () => {
  const { readdir } = await import('node:fs/promises');
  const groups = offlineGroups.filter(group => group.id === 'corpus' || group.id === 'corpus-open-reading');
  const paths = groups.flatMap(group => group.files.map(file => file.path)).sort();
  expect(paths).toEqual((await readdir('public/corpus')).filter(name => /\.(json|mp3|md|txt)$/.test(name)).map(name => `/corpus/${name}`).sort());
  expect(new Set(paths).size).toBe(paths.length);
  for (const group of groups) expect(group.bytes).toBeLessThan(40 * 1024 * 1024);
});
