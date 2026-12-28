import { communityPacks, db, type CommunityPackageRecord } from './db';
import { communityPackageReady } from './communityInstall';

export const practicePackKeys = (profileId: string) =>
  communityPacks.where(':id').between([profileId], [profileId, []], false, false).primaryKeys();

export function practiceInventory(profileId: string) {
  return db.transaction('r', communityPacks, async () => {
    const keys = await practicePackKeys(profileId);
    const staged = new Set(keys.length ? (await communityPacks.where('state').equals('staged').primaryKeys())
      .filter(([owner]) => owner === profileId).map(([, hash]) => hash) : []);
    return { staged, hashes: keys.map(([, hash]) => hash).filter(hash => !staged.has(hash)) };
  });
}

type LocalReading = { hash: string; local: import('../core/corpusSchema').Corpus['records'] };
type PublicReading = import('../shared/readingDraw').ReadingSupplement;

// A private archive can overlap a public book. Review it on every request and
// keep all its owners in primary-key order, including any later public copies.
export async function readingSources(profileId: string, file: import('../shared/readingDraw').ReadingFile | undefined, maxWords: number) {
  const { hashes } = await practiceInventory(profileId);
  const imports: CommunityPackageRecord[] = [], banks: PublicReading[] = [], entries: (PublicReading | LocalReading)[] = [];
  const localRoots = new Set<string>();
  const directory = { imports, banks, entries, localRoots, capabilities: [] as string[][] };
  if (!hashes.length) return directory;
  const { default: known } = await import('virtual:source-only-packs');
  const other = hashes.filter(hash => !known[hash]);
  for (let start = 0; start < other.length; start += 24) {
    const rows = await communityPacks.bulkGet(other.slice(start, start + 24).map(hash => [profileId, hash]));
    for (const row of rows) {
      if (row?.state !== 'ready') return;
      if (row.lessons.some(lesson => lesson.skill === 'reading' && !lesson.mode)) imports.push(row);
      if (!row.corpus) continue;
      if (entries.length >= 100) return;
      const [{ corpusSchema }, { reviewedReading }] = await Promise.all([import('../core/corpusSchema'), import('./corpus')]);
      const local = await reviewedReading(corpusSchema.parse(row.corpus).records, maxWords);
      if (local.some(record => record.passages.some(passage => passage.quoteProvenance))) return;
      for (const record of local) localRoots.add(record.rootId);
      entries.push({ hash: row.hash, local });
    }
  }
  const reading = hashes.filter(hash => known[hash] === 'reading');
  if (!reading.length) return directory;
  if (!file || reading.length + entries.length > 512) return;
  const [index, catalogue] = await Promise.all([
    import('./readingArchive').then(module => module.readingSupplements(file)),
    import('./runtimeResources').then(module => module.loadRuntimeResources()),
  ]);
  const available = new Map(index.banks.map(bank => [bank.hash, bank]));
  const current = new Map(catalogue.sources.packs.filter(entry => entry.skill === 'reading').map(entry => [entry.sha256, entry.id]));
  for (const hash of reading) {
    const bank = available.get(hash);
    if (!bank || current.get(hash) !== bank.id) return;
    banks.push(bank);
  }
  directory.capabilities = index.capabilities;
  if (!entries.length) return { ...directory, entries: banks };
  entries.push(...banks);
  entries.sort((a, b) => a.hash < b.hash ? -1 : a.hash > b.hash ? 1 : 0);
  return directory;
}

// Read only unknown packages. Keep private data scoped to this profile snapshot.
export async function listeningSources(profileId: string, hashes: string[], known: Record<string, string | undefined>) {
  const extra = hashes.filter(hash => !known[hash]);
  const imports: CommunityPackageRecord[] = [];
  for (let i = 0; i < extra.length; i += 24) {
    const rows = await communityPacks.bulkGet(extra.slice(i, i + 24).map(hash => [profileId, hash]));
    for (const pack of rows) {
      if (pack?.state !== 'ready') return;
      if (pack.spoken || pack.lessons.some(lesson => lesson.skill === 'listening' && !lesson.mode)) imports.push(pack);
    }
  }
  return { hashes: hashes.filter(hash => known[hash] === 'listening'), imports };
}

export async function publicListeningHashes(profileId: string, hashes: string[], known: Record<string, string | undefined>) {
  const sources = await listeningSources(profileId, hashes, known);
  if (sources && !sources.imports.length) return sources.hashes;
}

// The catalogue displays every imported lesson, but needs only one working
// source per skill to offer corpus practice. Never scan all site recordings.
export async function cataloguePacks(profileId: string, builtin: boolean) {
  const keys = await practicePackKeys(profileId);
  if (!keys.length) return [];
  const known = await import('virtual:source-only-packs').then(module => module.default, () => undefined);
  const other = known ? keys.filter(([, hash]) => !Object.hasOwn(known, hash)) : keys;
  const imports: CommunityPackageRecord[] = [];
  for (let i = 0; i < other.length; i += 24) {
    const rows = await communityPacks.bulkGet(other.slice(i, i + 24));
    for (const pack of rows) if (pack?.state === 'ready' && (pack.lessons.length || pack.corpus || pack.spoken)) imports.push(pack);
  }
  if (!builtin && !imports.some(pack => pack.lessons.length)) return [];
  const ready = await Promise.all(imports.map(communityPackageReady));
  const available = imports.filter((_, i) => ready[i]);
  if (!known || !builtin && !available.some(pack => pack.lessons.length)) return available;
  const samples = await Promise.all((['reading', 'listening'] as const).map(async skill => {
    const field = skill === 'reading' ? 'corpus' : 'spoken';
    if (available.some(pack => pack[field]?.records.length)) return;
    for (const key of keys) if (known[key[1]] === skill) {
      const pack = await communityPacks.get(key);
      if (pack?.state === 'ready' && pack[field]?.records.length && await communityPackageReady(pack)) return pack;
    }
  }));
  return available.concat(samples.filter(pack => !!pack));
}

// Keep one snapshot and the same hash order as the profile index. Read a bounded page
// at a time so a small picker need not keep unrelated texts and dictionaries in memory.
export async function readyPracticePacks(profileId: string, accepts: (pack: CommunityPackageRecord) => boolean, scope?: 'reading' | 'listening' | 'lessons') {
  const keys = scope && import.meta.env.PROD ? await practicePackKeys(profileId) : undefined;
  if (keys && !keys.length) return [];
  const known = keys && keys.length >= 8
    ? await import('virtual:source-only-packs').then(module => module.default, () => undefined) : undefined;
  return db.transaction('r', communityPacks, async () => {
    const packs: CommunityPackageRecord[] = [];
    const batch = 24;
    if (known) {
      const keys = await practicePackKeys(profileId);
      const relevant = keys.filter(([, hash]) => !Object.hasOwn(known, hash) || known[hash] === scope);
      if (relevant.length < keys.length / 2) {
        for (let i = 0; i < relevant.length; i += batch) {
          const rows = await communityPacks.bulkGet(relevant.slice(i, i + batch));
          for (const row of rows) if (row?.state === 'ready' && accepts(row)) packs.push(row);
        }
        return packs;
      }
    }
    let after = [profileId];
    for (;;) {
      const rows = await communityPacks.where(':id').between(after, [profileId, []], false, false).limit(batch).toArray();
      for (const row of rows) if (row.state === 'ready' && accepts(row)) packs.push(row);
      if (rows.length < batch) return packs;
      after = [profileId, rows[rows.length - 1].hash];
    }
  });
}
