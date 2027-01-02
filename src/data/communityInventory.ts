import Dexie from 'dexie';
import { corpusBankKind, customCorpusLimit, maxInstalledCorpusBanks, type CorpusSkill } from '../core/corpusLimits';
import { untilAborted, withDeadline } from '../shared/deadline';
import { loadCachedRuntimeResources, runtimeResources } from './runtimeResources';
import { communityPacks, type CommunityPackageRecord } from './tables';

export { customCorpusLimit };
export const customCorpusLimitError = 'CUSTOM_CORPUS_LIMIT';
type Bank = Parameters<typeof corpusBankKind>[0];
type SourceOnly = typeof import('virtual:source-only-packs').default;

export function isCustomCorpus(pack: Bank, skill?: CorpusSkill, sources: Parameters<typeof corpusBankKind>[2] = runtimeResources.sources.packs): boolean {
  return skill ? corpusBankKind(pack, skill, sources) === 'custom'
    : isCustomCorpus(pack, 'reading', sources) || isCustomCorpus(pack, 'listening', sources);
}

export const communityPackKeys = (profileId: string) =>
  communityPacks.where(':id').between([profileId], [profileId, []], false, false).primaryKeys();

// Load the optional index before opening the write transaction.
export async function prepareCorpusCheck(profileId: string, pack: Bank, signal?: AbortSignal) {
  if (!pack.corpus && !pack.spoken) return;
  const cached = () => loadCachedRuntimeResources().catch(() => {});
  await (signal ? untilAborted(signal, cached) : cached());
  if (!import.meta.env.PROD) return;
  const threshold = isCustomCorpus(pack) ? customCorpusLimit : maxInstalledCorpusBanks;
  if (await communityPacks.where('profileId').equals(profileId).count() < threshold) return;
  return withDeadline(signal ?? new AbortController().signal, 1500, () => import('virtual:source-only-packs'))
    .then(module => module.default, () => undefined);
}

// Count inside the write transaction. Different cache locks can race for the last slot.
export async function checkCorpusCapacity(profileId: string, pack: Bank, known?: SourceOnly, signal?: AbortSignal) {
  if (!pack.corpus && !pack.spoken) return;
  const count = await communityPacks.where('profileId').equals(profileId).count();
  if (count < customCorpusLimit) return;
  const sources = runtimeResources.sources.packs.slice();
  const checks = (['reading', 'listening'] as const).flatMap(skill => {
    const kind = corpusBankKind(pack, skill, sources);
    if (!kind || kind === 'site' && count < maxInstalledCorpusBanks) return [];
    return [{ skill, kind, total: 0, custom: 0 }];
  });
  if (!checks.length) return;
  const keys = await communityPackKeys(profileId);
  const staged = new Set((await communityPacks.where('state').equals('staged').primaryKeys())
    .filter(([owner]) => owner === profileId).map(([, hash]) => hash));
  if (!staged.has(pack.hash) && keys.some(([, hash]) => hash === pack.hash)) return;
  // Skip bank reads only for source-only hashes confirmed by the current catalogue.
  const indexed = new Map(sources.filter(source => known?.[source.sha256] === source.skill)
    .map(source => [source.sha256, source.skill]));
  const other = keys.filter(([, hash]) => {
    if (staged.has(hash)) return false;
    const skill = indexed.get(hash);
    if (!skill) return true;
    for (const check of checks) if (skill === check.skill) check.total++;
    return false;
  });
  // Each unknown ZIP adds at most one bank per skill.
  if (checks.every(check => check.total + other.length < maxInstalledCorpusBanks
    && (check.kind === 'site' || other.length < customCorpusLimit))) return;
  for (let i = 0; i < other.length; i += 24) {
    signal?.throwIfAborted();
    const rows = await communityPacks.bulkGet(other.slice(i, i + 24));
    for (const row of rows) {
      if (row?.state !== 'ready') continue;
      for (const check of checks) {
        const kind = corpusBankKind(row, check.skill, sources);
        if (kind) check.total++;
        if (kind === 'custom' && check.kind === 'custom' && ++check.custom >= customCorpusLimit) throw new Error(customCorpusLimitError);
      }
    }
  }
  if (checks.some(check => check.total >= maxInstalledCorpusBanks)) throw new Error('CORPUS_LIMIT');
}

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
