import { corpusBankKind, customCorpusLimit } from '../core/corpusLimits';
import { maxInstalledSpokenBanks, storedSpokenCorpusSchema } from '../core/spokenSchema';
import { communityPackageReady } from './communityInstall';
import { loadReviews, reviewedExcerpts } from './corpusReview';
import { communityPacks, type CommunityPackageRecord } from './db';
import { practiceInventory, publicListeningHashes, readyPracticePacks } from './practicePacks';
import { loadRuntimeResources, runtimeResources } from './runtimeResources';

export async function selectedSpokenBanks(profileId: string, materials: readonly string[], extend: boolean) {
  const { hashes } = await practiceInventory(profileId);
  if (hashes.length < 8 || hashes.length > maxInstalledSpokenBanks) return;
  const modules = await Promise.all([import('virtual:spoken-picker'), import('virtual:source-only-packs')]).catch(() => undefined);
  const labels = modules?.[0].default, known = modules?.[1].default;
  if (!labels || !known) return;
  const { sources } = await loadRuntimeResources();
  const ids = new Map(sources.packs.filter(row => row.skill === 'listening').map(row => [row.sha256, row.id]));
  const relevant = await publicListeningHashes(profileId, hashes, known);
  if (!relevant || relevant.some(hash => !labels[hash] || labels[hash]?.id !== ids.get(hash))) return;
  const wanted = new Set(materials);
  // The picker limit can depend on an extended pair outside the selection.
  const matching = relevant.filter(hash => extend && labels[hash]!.long || labels[hash]!.rows.some(([root]) => wanted.has(root)));
  if (matching.length > 24) return;
  const owners = await communityPacks.bulkGet(matching.map(hash => [profileId, hash]));
  return verifiedSpokenCorpora(owners.filter(row => !!row));
}

export async function loadSpokenCorpora(profileId: string, selection?: { materials: readonly string[]; extend: boolean }) {
  if (import.meta.env.PROD && selection?.materials.length) {
    const selected = await selectedSpokenBanks(profileId, selection.materials, selection.extend);
    if (selected) return selected;
  }
  const packs = await readyPracticePacks(profileId, pack => !!pack.spoken, 'listening');
  return verifiedSpokenCorpora(packs);
}

export async function reviewedSpokenBank(value: unknown, hash: string) {
  const spoken = storedSpokenCorpusSchema.parse(value);
  if (spoken.communityPackageId !== hash) throw new Error('CORPUS_INTEGRITY');
  const records = (await Promise.all(spoken.records.map(async record => ({ ...record,
    clips: await reviewedExcerpts(record, record.clips) })))).filter(record => record.clips.length);
  if (records.length) return { ...spoken, records };
}

export async function verifiedSpokenCorpora(packs: CommunityPackageRecord[]) {
  // A new offline profile can have neither a catalogue nor a recording bank.
  if (!packs.length) return [];
  await loadRuntimeResources();
  let custom = 0;
  const banks = packs.filter(pack => {
    if (pack.state !== 'ready') return false;
    const kind = corpusBankKind(pack, 'listening', runtimeResources.sources.packs);
    if (kind === 'custom') custom++;
    return !!kind;
  });
  if (banks.length > maxInstalledSpokenBanks || custom > customCorpusLimit) throw new Error('CORPUS_LIMIT');
  // Let the lazy review table load while Cache Storage checks the recordings.
  const reviews = Promise.resolve(loadReviews(banks.flatMap(pack => pack.spoken!.records))).catch(() => undefined);
  const ready = await Promise.all(banks.map(async pack => {
    if (!await communityPackageReady(pack)) return;
    await reviews;
    return reviewedSpokenBank(pack.spoken, pack.hash);
  }));
  return ready.filter((bank): bank is NonNullable<typeof bank> => !!bank);
}
