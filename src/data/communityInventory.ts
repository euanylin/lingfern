import Dexie from 'dexie';
import { communityPacks, type CommunityPackageRecord } from './db';

export const communityPackKeys = (profileId: string) =>
  communityPacks.where(':id').between([profileId], [profileId, []], false, false).primaryKeys();

// Only verified source-only archives can be skipped. Preserve profile and hash
// order for imports, including mixed packages and older catalogue versions.
export async function communityImports(profileId: string, accepts: (pack: CommunityPackageRecord) => boolean) {
  const keys = await communityPackKeys(profileId);
  // Keep subsequent record reads visible to liveQuery across the lazy import.
  const known = keys.length ? await Dexie.waitFor(import('virtual:source-only-packs')).then(module => module.default, () => undefined) : undefined;
  const other = known ? keys.filter(([, hash]) => !Object.hasOwn(known, hash)) : keys;
  const imports: CommunityPackageRecord[] = [];
  for (let i = 0; i < other.length; i += 24) {
    const rows = await communityPacks.bulkGet(other.slice(i, i + 24));
    for (const pack of rows) if (pack?.state === 'ready' && accepts(pack)) imports.push(pack);
  }
  return { keys, known, imports };
}
