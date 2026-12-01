import type { CommunityPack } from './communityPack';
import { communityPackageReady, installCommunityPack } from './communityInstall';
import { communityPacks } from './db';
import { offlineGroupReady, offlineGroups } from './offline';
import { installResourcePack, type ResourcePack } from './resourcePack';

export type InspectedPack = { kind: 'community'; pack: CommunityPack } | { kind: 'resource'; pack: ResourcePack };

export async function installImportedPack(item: InspectedPack, profileId: string, signal: AbortSignal) {
  signal.throwIfAborted();
  try {
    if (item.kind === 'resource') await installResourcePack(item.pack, signal);
    else await installCommunityPack(item.pack, profileId, signal);
  } catch (error) {
    if (!signal.aborted || !(error === signal.reason || error instanceof Error && error.name === 'AbortError')) throw error;
    // The installer can observe cancellation after a write has made this package usable.
    if (item.kind === 'resource') {
      const group = offlineGroups.find(group => group.id === item.pack.id && group.version === item.pack.version);
      if (group && await offlineGroupReady(group)) return;
    } else {
      const record = await communityPacks.get([profileId, item.pack.hash]);
      if (record?.state === 'ready' && await communityPackageReady(record)) return;
    }
    throw error;
  }
}
