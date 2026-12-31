import { previousCharniakPack, previousParser, replaceBuildRoots } from '../shared/portableWasm';
import { resourcePackLimits } from '../shared/resourceCatalogue';
import { resourceDigest, verifyBytes } from './resourceBytes';
import { forPackageFiles } from './packageFiles';
import { unpackZipAsync } from './zip';
import { readCachedCatalogue, requestCatalogue } from './catalogueReader';

const decoder = new TextDecoder('utf-8', { fatal: true });

export async function inspectResourcePack(bytes: Uint8Array) {
  if (bytes.length > resourcePackLimits.maxCompressed) throw new Error('PACKAGE_SIZE');
  // Archive inspection must not publish or replace the page's catalogue.
  const catalogue = await requestCatalogue().catch(async error => {
    const saved = await readCachedCatalogue();
    if (!saved) throw error;
    return saved;
  });
  const digest = await resourceDigest(bytes);
  const release = catalogue.downloads.packs.find(pack => pack.bytes === bytes.length && pack.sha256 === digest);
  const legacy = !release && previousCharniakPack.bytes === bytes.length && previousCharniakPack.sha256 === digest;
  if (!release && !legacy) throw new Error('PACKAGE_INTEGRITY');
  const group = catalogue.offline.groups.find(item => release ? item.id === release.id && item.version === release.version
    : item.id === previousCharniakPack.id && previousParser(item)?.previous === previousCharniakPack.version);
  if (!group) throw new Error('PACKAGE_MANIFEST');
  const paths = new Set(group.files.map(file => file.path.slice(1)));
  const files = await unpackZipAsync(bytes, {
    ...resourcePackLimits, error: 'PACKAGE',
    allowName: name => name === 'manifest.json' || paths.has(name),
  });
  const manifest = JSON.parse(decoder.decode(files['manifest.json'] ?? new Uint8Array()));
  const prior = legacy && previousParser(group);
  const expected = prior ? group.files.map(file => file.path.endsWith('.wasm') ? { ...file, sha256: prior.wasm.sha256 } : file) : group.files;
  // Catalogue validation can reorder object keys. The file list itself is ordered.
  const entries: unknown = manifest?.files;
  const matches = Array.isArray(entries) && entries.length === expected.length && expected.every(({ path, bytes, sha256 }, index) => {
    const entry = entries[index];
    return entry?.path === path && entry.bytes === bytes && entry.sha256 === sha256 && Object.keys(entry).length === 3;
  });
  if (!matches || manifest.format !== 'lingfern-public-resources' || manifest.version !== 1 || manifest.groupId !== group.id ||
    manifest.groupVersion !== (prior ? prior.previous : group.version) || Object.keys(manifest).length !== 5 ||
    Object.keys(files).length !== group.files.length + 1) throw new Error('PACKAGE_MANIFEST');
  await forPackageFiles(group.files, async file => {
    const data = files[file.path.slice(1)] as Uint8Array<ArrayBuffer>;
    if (!data || data.length !== file.bytes) throw new Error('PACKAGE_INTEGRITY');
    if (prior && file.path.endsWith('.wasm')) {
      await verifyBytes(data, prior.wasm.sha256, 'PACKAGE_INTEGRITY');
      replaceBuildRoots(data, prior.wasm.sha256);
    }
    await verifyBytes(data, file.sha256, 'PACKAGE_INTEGRITY');
  });
  if (prior) files['manifest.json'] = new TextEncoder().encode(JSON.stringify({ ...manifest, groupVersion: group.version, files: group.files }));
  return { id: group.id, version: group.version, files };
}

export type ResourcePack = Awaited<ReturnType<typeof inspectResourcePack>>;
