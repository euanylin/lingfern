import { offlineCacheName, offlineGroupReady, offlineGroups, offlineMarker, waitForOfflineWorker } from './offline';
import { previousCharniakPack, previousParser, replaceBuildRoots } from '../shared/portableWasm';
import { resourceDigest, verifyBytes } from './resourceBytes';
import { unpackZip } from './zip';
import { loadRuntimeResources, runtimeResources } from './runtimeResources';
import { mutateResourceCache } from './resourceMutation';

const decoder = new TextDecoder('utf-8', { fatal: true });

export async function inspectResourcePack(bytes: Uint8Array) {
  await loadRuntimeResources('await-refresh');
  const knownPaths = new Set(offlineGroups.flatMap(group => group.files.map(file => file.path.slice(1))));
  if (bytes.length > 20 * 1024 * 1024) throw new Error('PACKAGE_SIZE');
  const digest = await resourceDigest(new Uint8Array(bytes));
  const release = runtimeResources.downloads.packs.find(pack => pack.bytes === bytes.length && pack.sha256 === digest);
  const legacy = !release && previousCharniakPack.bytes === bytes.length && previousCharniakPack.sha256 === digest;
  if (!release && !legacy) throw new Error('PACKAGE_INTEGRITY');
  const group = offlineGroups.find(item => release ? item.id === release.id && item.version === release.version
    : item.id === previousCharniakPack.id && previousParser(item)?.previous === previousCharniakPack.version);
  if (!group) throw new Error('PACKAGE_MANIFEST');
  const files = unpackZip(bytes, { maxCompressed: 20 * 1024 * 1024, maxExpanded: 40 * 1024 * 1024, maxFiles: 2000, allowName: name => name === 'manifest.json' || knownPaths.has(name), error: 'PACKAGE' });
  const manifest = JSON.parse(decoder.decode(files['manifest.json'] ?? new Uint8Array()));
  const prior = legacy && previousParser(group);
  const expected = prior ? group.files.map(file => file.path.endsWith('.wasm') ? { ...file, sha256: prior.wasm.sha256 } : file) : group.files;
  if (manifest.format !== 'lingfern-public-resources' || manifest.version !== 1 || manifest.groupId !== group.id || manifest.groupVersion !== (prior ? prior.previous : group.version) || JSON.stringify(manifest.files) !== JSON.stringify(expected) || Object.keys(files).length !== group.files.length + 1) throw new Error('PACKAGE_MANIFEST');
  for (const file of group.files) {
    const data = files[file.path.slice(1)] as Uint8Array<ArrayBuffer>;
    if (!data || data.length !== file.bytes) throw new Error('PACKAGE_INTEGRITY');
    if (prior && file.path.endsWith('.wasm')) {
      await verifyBytes(data, prior.wasm.sha256, 'PACKAGE_INTEGRITY');
      replaceBuildRoots(data, prior.wasm.sha256);
    }
    await verifyBytes(data, file.sha256, 'PACKAGE_INTEGRITY');
  }
  if (prior) files['manifest.json'] = new TextEncoder().encode(JSON.stringify({ ...manifest, groupVersion: group.version, files: group.files }));
  return { id: group.id, version: group.version, files };
}

export type ResourcePack = Awaited<ReturnType<typeof inspectResourcePack>>;

// Keep database mutations out of inspection-worker imports.
export async function installResourcePack(pack: ResourcePack, signal?: AbortSignal) {
  await loadRuntimeResources('await-refresh');
  // The inspection worker can have a newer catalogue than the open page.
  const group = offlineGroups.find(item => item.id === pack.id && item.version === pack.version);
  if (!group) throw new Error('PACKAGE_MANIFEST');
  if (!('caches' in window)) throw new Error('UNSUPPORTED');
  await waitForOfflineWorker(signal);
  const ready = await offlineGroupReady(group);
  signal?.throwIfAborted();
  if (ready) return group.id;
  return mutateResourceCache(offlineCacheName(group), async assertActive => {
    const ready = await offlineGroupReady(group);
    signal?.throwIfAborted(); assertActive();
    if (ready) return group.id;
    const cache = await caches.open(offlineCacheName(group));
    for (const file of group.files) {
      signal?.throwIfAborted(); assertActive();
      const data = pack.files[file.path.slice(1)];
      const type = file.path.endsWith('.mp3') ? 'audio/mpeg' : file.path.endsWith('.json') ? 'application/json'
        : file.path.endsWith('.wasm') ? 'application/wasm' : /\.(?:udpipe|bin)$/u.test(file.path) ? 'application/octet-stream' : 'text/plain; charset=utf-8';
      await cache.put(file.path, new Response(new Uint8Array(data), { headers: { 'Content-Type': type, 'Content-Length': String(data.length) } }));
    }
    signal?.throwIfAborted(); assertActive();
    await cache.put(offlineMarker(group), new Response(group.version));
    const complete = await offlineGroupReady(group);
    signal?.throwIfAborted(); assertActive();
    if (!complete) throw new Error('PACKAGE_INCOMPLETE');
    return group.id;
  }, signal);
}
