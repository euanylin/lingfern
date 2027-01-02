import type { CommunityPack } from './communityPack';
import { communityCacheName, communityPackageReady, damagedPackageFiles, packageContentType, installCommunityPack } from './communityInstall';
import { communityPacks } from './db';
import { installedOfflineVersion, offlineCacheName, offlineGroups, offlineMarker, waitForOfflineWorker } from './offline';
import type { ResourcePack } from './resourcePack';
import { notifyResourceChange } from './resourceChanges';
import { mutateResourceCache } from './resourceMutation';
import { ensureOfflineCatalogue, loadRuntimeResources } from './runtimeResources';

export type InspectedPack = { kind: 'community'; pack: CommunityPack } | { kind: 'resource'; pack: ResourcePack };

// A legacy parser cache can be usable without publishing the imported edition.
async function currentEditionReady(group: (typeof offlineGroups)[number]) {
  return await installedOfflineVersion(group) === group.version;
}

export async function installImportedPack(item: InspectedPack, profileId: string, signal: AbortSignal) {
  signal.throwIfAborted();
  let changed = false, filesReady = false;
  let lastWrite = Promise.resolve();
  const trackWrite = (write: Promise<void>) => {
    // Public ZIP writes are sequential. The installer still receives the original rejection.
    lastWrite = write.then(() => { changed = true; }, () => {});
  };
  const markReady = () => { filesReady = true; };
  try {
    if (item.kind === 'resource') await installResourcePack(item.pack, signal, markReady, trackWrite);
    else await installCommunityPack(item.pack, profileId, signal, { onFilesReady: markReady });
    changed = true;
  } catch (error) {
    if (!signal.aborted || !(error === signal.reason || error instanceof Error && error.name === 'AbortError')) throw error;
    // Never restart an interrupted verification. A final write can still finish after cancellation.
    if (!filesReady) throw error;
    if (item.kind === 'resource') {
      const group = offlineGroups.find(group => group.id === item.pack.id && group.version === item.pack.version);
      if (group && await currentEditionReady(group)) {
        await ensureOfflineCatalogue(group, undefined, 'before-notification');
        return;
      }
    } else {
      const record = await communityPacks.get([profileId, item.pack.hash]);
      if (record?.state === 'ready' && await communityPackageReady(record)
        && !(await damagedPackageFiles(communityCacheName(record.hash), item.pack)).size) return;
    }
    throw error;
  } finally {
    // The IndexedDB lock can abort before a final Cache.put settles. Let the caller
    // return immediately, then refresh once so even unmarked files are removable.
    void lastWrite.then(() => { if (changed || filesReady) notifyResourceChange(); });
  }
}

export async function installResourcePack(pack: ResourcePack, signal?: AbortSignal, onFilesReady?: () => void, trackWrite?: (write: Promise<void>) => void) {
  await loadRuntimeResources('await-refresh', signal);
  // The inspection worker can have a newer catalogue than the open page.
  const group = offlineGroups.find(item => item.id === pack.id && item.version === pack.version);
  if (!group) throw new Error('PACKAGE_MANIFEST');
  if (!('caches' in window)) throw new Error('UNSUPPORTED');
  await waitForOfflineWorker(signal);
  await ensureOfflineCatalogue(group, signal);
  const name = offlineCacheName(group);
  await mutateResourceCache(name, async assertActive => {
    const ready = await currentEditionReady(group);
    const repair = ready ? await damagedPackageFiles(name, pack, signal) : undefined;
    signal?.throwIfAborted(); assertActive();
    if (ready && !repair?.size) return onFilesReady?.();
    const cache = await caches.open(name);
    const put = (path: string, response: Response) => {
      const write = cache.put(path, response);
      trackWrite?.(write);
      return write;
    };
    for (const file of group.files) {
      if (repair && !repair.has(file.path.slice(1))) continue;
      signal?.throwIfAborted(); assertActive();
      const data = pack.files[file.path.slice(1)];
      const mime = packageContentType(file.path);
      const type = mime === 'text/plain' ? 'text/plain; charset=utf-8' : mime;
      await put(file.path, new Response(new Uint8Array(data), { headers: { 'Content-Type': type, 'Content-Length': String(data.length) } }));
    }
    onFilesReady?.();
    signal?.throwIfAborted(); assertActive();
    if (!ready) await put(offlineMarker(group), new Response(group.version));
    const complete = await currentEditionReady(group);
    signal?.throwIfAborted(); assertActive();
    if (!complete) throw new Error('PACKAGE_INCOMPLETE');
  }, signal);
  await ensureOfflineCatalogue(group, signal, trackWrite ? 'before-notification' : 'published');
  return group.id;
}
