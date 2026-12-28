import { canExtendListening } from '../core/corpusBounds';
import type { SpokenCorpus } from '../core/spokenSchema';
import type { Preferences } from '../shared/preferences';
import { communityCacheName, communityMarker, communityPackageReady } from './communityInstall';
import { communityPacks, type CommunityPackageRecord } from './db';
import { loadRuntimeResources } from './runtimeResources';
import { verifyBytes } from './resourceBytes';

type LabelRow = [root: string, label: string, group: string, minimum: number];
export type ListeningPicker = Record<string, { id: string; media: string; long: boolean; reviewed?: string; rows: LabelRow[] } | undefined>;
export type ListeningChoice = { value: string; label: string; group: string; verify?: () => Promise<boolean> };
const encoder = new TextEncoder();

// Check the complete public file list, including clips currently held from practice.
// A changed or nonstandard cache goes through the full owner check instead.
async function present(profileId: string, hash: string, digest: string) {
  const name = communityCacheName(hash);
  const cache = await caches.open(name);
  const origin = location.origin, marker = origin + communityMarker(hash);
  const paths = [];
  let ready = false;
  for (const { url } of await cache.keys()) {
    if (url === marker) ready = true;
    else paths.push(url.startsWith(origin + '/') ? url.slice(origin.length) : url);
  }
  if (!ready) return false;
  try {
    await verifyBytes(encoder.encode(paths.sort().join('\n')), digest, 'NONSTANDARD_CACHE');
  } catch (error) {
    // A single incomplete install should not force every other bank through
    // full text review. A complete but unusual cache still takes that path.
    const owner = await communityPacks.get([profileId, hash]);
    if (owner?.state === 'ready' && owner.spoken?.communityPackageId === hash && !await communityPackageReady(owner)) return false;
    throw error;
  }
  return true;
}

// Start the first page alongside the marker lookups. Later changes to the
// visible rows (missing owners, search, expansion) go through the same check.
function firstPage(labels: ListeningPicker, hashes: string[], selected: readonly string[], seconds: number, limit: number) {
  const owners = new Set<string>(), roots = new Set(selected), counts = new Map([['general', 0]]);
  const rows = new Map<string, { hash: string; label: string; group: string }>();
  for (const hash of hashes) {
    for (const [value, label, group, minimum] of labels[hash]!.rows) {
      if (roots.has(value)) {
        owners.add(hash);
        counts.set(group, 0);
      } else if (minimum <= seconds) rows.set(value, { hash, label, group });
    }
  }
  const candidates = [...rows.values()].filter(row => counts.has(row.group));
  for (const { group, hash } of candidates.sort((a, b) => a.label.localeCompare(b.label, 'en'))) {
    const count = counts.get(group)!;
    if (count >= limit) continue;
    counts.set(group, count + 1);
    owners.add(hash);
  }
  return owners;
}

// Only byte-identical reviewed banks can establish an extended listening limit.
// The caller also verifies the full local recording list for each of these banks.
async function reviewedLongBanks(labels: ListeningPicker, profileId: string, hashes: string[]) {
  const owners = await communityPacks.bulkGet(hashes.map(hash => [profileId, hash]));
  const banks = new Map<string, SpokenCorpus>();
  await Promise.all(owners.map(async (owner, i) => {
    const hash = hashes[i], label = labels[hash]!;
    if (owner?.state !== 'ready' || owner.id !== label.id || !label.reviewed || owner.spoken?.communityPackageId !== hash) return;
    const json = JSON.stringify(owner.spoken);
    await verifyBytes(encoder.encode(json), label.reviewed, 'NONSTANDARD_BANK');
    banks.set(hash, JSON.parse(json));
  }));
  return banks;
}

export async function indexedChoices(labels: ListeningPicker, profileId: string, hashes: string[], point: Preferences['listening'], maxSeconds: number,
  options?: { selected?: readonly string[]; pageSize: number; imports?: CommunityPackageRecord[] }) {
  if (hashes.some(hash => !labels[hash])) return;
  const local = options?.imports?.filter(pack => pack.spoken) ?? [];
  if (local.some(pack => pack.profileId !== profileId)) return;
  const expand = canExtendListening(point, maxSeconds);
  const extended = expand ? hashes.filter(hash => labels[hash]!.long) : [];
  // Check the installation marker for the directory. Verify each full cache
  // before showing its first row, sharing the check only within this snapshot.
  const directory = hashes.length >= 24 && typeof caches.match === 'function';
  const deferred = new Map<string, () => Promise<boolean>>();
  const [resources, available, long, admission, extra] = await Promise.all([
    loadRuntimeResources(),
    caches.keys().then(names => {
      const stored = new Set(names);
      const priority = directory && options?.selected ? firstPage(labels, hashes, options.selected, maxSeconds, options.pageSize) : undefined;
      return Promise.all(hashes.map(hash => {
        const entry = labels[hash]!;
        if (!expand && !entry.rows.some(row => row[3] <= maxSeconds)) return false;
        if (!stored.has(communityCacheName(hash))) return false;
        if (priority && !entry.long && !priority.has(hash)) {
          let verified: Promise<boolean> | undefined;
          deferred.set(hash, () => verified ??= caches.has(communityCacheName(hash)).then(exists => exists && present(profileId, hash, entry.media)));
          return caches.match(communityMarker(hash), { cacheName: communityCacheName(hash) }).then(Boolean);
        }
        return present(profileId, hash, entry.media);
      }));
    }),
    extended.length ? reviewedLongBanks(labels, profileId, extended) : undefined,
    expand && (extended.length || local.length) ? import('../core/spokenLongAdmission') : undefined,
    local.length ? Promise.all([
      import('./spokenCorpora').then(module => module.verifiedSpokenCorpora(local)), import('./materialTopics'),
    ]) : undefined,
  ]);
  const current = new Map(resources.sources.packs.map(pack => [pack.sha256, pack]));
  if (hashes.some(hash => labels[hash]!.id !== current.get(hash)?.id || current.get(hash)?.skill !== 'listening')) return;
  if (long && long.size !== extended.length) return;
  const rows = new Map<string, LabelRow[]>(), support: SpokenCorpus[] = [];
  for (const [i, hash] of hashes.entries()) if (available[i]) {
    rows.set(hash, labels[hash]!.rows);
    const bank = long?.get(hash);
    if (bank) support.push(bank);
  }
  if (extra) {
    const [banks, { materialTopic }] = extra;
    for (const bank of banks) {
      if (!bank.communityPackageId || rows.has(bank.communityPackageId)) return;
      support.push(bank);
      rows.set(bank.communityPackageId, bank.records.map(record => [
        record.rootId, record.title, materialTopic(record.rootId, record.sourceHash), Math.min(...record.clips.map(clip => clip.audio.duration)),
      ]));
    }
  }
  const seconds = admission?.qualifiedLongSeconds(support, point, maxSeconds) ?? maxSeconds;
  const choices = new Map<string, ListeningChoice>();
  // Match the profile's primary-key order for roots shared by several sources.
  for (const hash of extra ? [...rows.keys()].sort() : rows.keys()) {
    const verify = deferred.get(hash);
    for (const [value, label, group, minimum] of rows.get(hash)!) {
      if (minimum <= seconds) choices.set(value, verify ? { value, label, group, verify } : { value, label, group });
    }
  }
  return choices;
}
