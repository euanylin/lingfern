import { applyReadingQuotes, automaticReadingFocus, corpusCanFocus, corpusLesson, corpusMaterialRoot, corpusPassageEligible, filterCorpusPassages, pickReadingPassage,
  readingCapabilityKey, readingQuoteTarget, unseenCorpusPassages, type Corpus, type ReadingPlan } from '../core/corpus';
import { bestCandidates, corpusInterestMatch, corpusPreferenceScore, interestScore, preferenceScore } from '../core/corpusPractice';
import { admittedLongText } from '../core/spokenLongAdmission';
import { topicSchema, type CorpusQuestionKind } from '../shared/content';
import type { Preferences } from '../shared/preferences';
import { readingIdPrefix, readingSliceBytes, type ReadingFile, type ReadingManifest, type ReadingSupplement } from '../shared/readingDraw';
import { loadReadingCorpus, mergeReadingRecords, reviewedReading, withReadingHistory } from './corpus';
import { textDigest } from './corpusReview';
import { offlineReadingFiles, readingIndex, sameReadingFiles } from './readingIndex';
import { readingSources } from './practicePacks';
import { communityPacks } from './db';
import { loadRuntimeResources } from './runtimeResources';
import { readingTable, readingQuotes, readingRanking, seenReadings, verifiedReadingBytes, verifiedReadingJson, type Candidate } from './readingArchive';
import { forPackageFiles } from './packageFiles';

type Source = Corpus['records'][number];
type Passage = Source['passages'][number];
function shardCache() {
  return { cached: new Map<string, Promise<Source[]>>(), originals: new Map<string, ReturnType<typeof verifiedReadingBytes>>() };
}
const onlineCache = shardCache();
type Shard = ReadingFile & { cache?: ReturnType<typeof shardCache> };
// At most two large offline originals. Keep verified bytes instead of a second parsed corpus.
async function original(file: Shard, roots?: ReadonlySet<string>) {
  const { originals } = file.cache ?? onlineCache;
  let request = originals.get(file.sha256);
  if (!request) {
    if (originals.size >= 2) originals.delete(originals.keys().next().value!);
    request = verifiedReadingBytes(file)
      .catch(error => { if (originals.get(file.sha256) === request) originals.delete(file.sha256); throw error; });
    originals.set(file.sha256, request);
  }
  const bytes = await request, decoder = new TextDecoder('utf-8', { fatal: true });
  if (!file.ranges || !roots) return (JSON.parse(decoder.decode(bytes)) as Corpus).records;
  const records: Source[] = [];
  for (const [root, [start, end]] of Object.entries(file.ranges)) if (roots.has(root)) {
    const record = JSON.parse(decoder.decode(bytes.subarray(start, end))) as Source;
    if (record.rootId !== root) throw new Error('CORPUS_INTEGRITY');
    records.push(record);
  }
  return records;
}

function shard(file: Shard, words: number, roots?: ReadonlySet<string>, prefix?: string) {
  if (file.bytes > readingSliceBytes) return original(file, roots).then(records => {
    const books = roots ? records.filter(record => roots.has(record.rootId)) : records;
    // Independent open textbook paragraphs have their own evidence digest.
    if (prefix && books.length === 1) {
      const book = books[0];
      const matches = book.passages.filter(passage => passage.id.startsWith(prefix));
      if (matches.length === 1 && matches[0].sourceProvenance) return reviewedReading([{ ...book, passages: matches }], words);
    }
    return reviewedReading(books, words);
  });
  const { cached } = file.cache ?? onlineCache;
  const key = file.sha256 + ':' + words;
  const previous = cached.get(key);
  if (previous) return previous;
  // Bound the cache, and never retain an installed bank or a caller's exposure state.
  if (cached.size >= 12) cached.delete(cached.keys().next().value!);
  // The build validated every indexed source. Accept only those exact signed-off bytes.
  const request = verifiedReadingJson(file).then(value => reviewedReading((value as Corpus).records, words))
    .catch(error => { if (cached.get(key) === request) cached.delete(key); throw error; });
  cached.set(key, request);
  return request;
}

export type ReadingRequest = {
  profileId: string; point: Preferences['reading']; maxWords: number; seed: number; packSeed: number;
  interests?: Preferences['interests']; topics?: Preferences['interests'];
  seen: ReadonlySet<string>; excluded: ReadonlySet<string>; focus?: CorpusQuestionKind; operation?: string;
  includeResponse?: boolean; offline?: boolean;
};

function installedRecords(profileId: string, maxWords: number) {
  // Profile reads live for one draw. Recheck the original package, not a projected row.
  const reads = new Map<string, Promise<Source[]>>();
  return async (bank: ReadingSupplement, roots?: ReadonlySet<string>) => {
    let request = reads.get(bank.hash);
    if (!request) {
      request = communityPacks.get([profileId, bank.hash]).then(async owner => {
        if (owner?.state !== 'ready' || owner.id !== bank.id || !owner.corpus
          || await textDigest(JSON.stringify(owner.corpus)) !== bank.digest) throw new Error('MISSING_CORPUS');
        return owner.corpus.records;
      });
      reads.set(bank.hash, request);
    }
    const records = await request;
    return reviewedReading(roots ? records.filter(record => roots.has(record.rootId)) : records, maxWords);
  };
}

async function materialize(manifest: ReadingManifest, item: Candidate, maxWords: number, read: ReturnType<typeof installedRecords>) {
  if (item.local) return item.local;
  const records = item.supplement ? await read(item.supplement.bank, new Set([item.root])) : await shard(manifest.files[item.file], maxWords, new Set([item.root]), item.prefix);
  const source = records.find(record => record.rootId === item.root);
  const matches = source?.passages.filter(passage => passage.id.startsWith(item.prefix));
  const passage = matches?.length === 1 ? matches[0] : undefined;
  if (!source || !passage || passage.wordCount !== item.words) throw new Error('CORPUS_INTEGRITY');
  return { source, passage };
}

function emptyCorpus(): Corpus { return { version: 1, records: [], failures: [] }; }

// Reassemble only books with installed additions or overlapping history windows. A short
// review is appended after the whole book, even when its parent is in the first slice.
async function completeBooks({ manifest, active }: Scope, index: Awaited<ReturnType<typeof readingTable>>, roots: Set<string>, maxWords: number) {
  const files = new Set<ReadingFile>(), order = new Map<string, number>();
  // Restore source order even if the user chose books in a different order.
  const booksInOrder = [...roots].map(root => index.books.get(root)).filter(book => !!book).sort((a, b) => a[0].index - b[0].index);
  for (const book of booksInOrder) for (const item of book) {
    if (active && !active[item.file]) continue;
    files.add(manifest.files[item.file]);
    order.set(item.prefix, item.index);
  }
  const books: Source[][] = [];
  await forPackageFiles([...files].map((file, i) => ({ file, i })), async ({ file, i }) => {
    books[i] = (await shard(file, maxWords, roots)).filter(source => roots.has(source.rootId));
  });
  const position = (p: Passage) => order.get(p.id.slice(0, readingIdPrefix)) ?? Infinity;
  return mergeReadingRecords(books.flat()).map(source => ({ ...source, passages: source.passages.toSorted((a, b) => position(a) - position(b)) }));
}

async function readingScope(manifest: ReadingManifest, offline: boolean) {
  if (!sameReadingFiles(await loadRuntimeResources(), manifest.originals)) return;
  if (!offline) return { manifest };
  const cachesByPath = new Map<string, string[]>();
  const available = await offlineReadingFiles(manifest.originals, cachesByPath);
  if (!available) return;
  // Offline groups store complete originals, never the server's on-demand slices.
  // Recheck storage on every draw, sharing verified originals only within this one.
  const cache = shardCache();
  const local = (file: ReadingFile) => ({ ...file, cache, cacheNames: cachesByPath.get(file.path) ?? [] });
  const originals = manifest.originals.map(local);
  const files = manifest.files.map(file => file.original === undefined ? local(file) : originals[file.original]);
  const partial = available.size !== manifest.originals.length;
  const active = partial ? files.map(file => file.cacheNames.length > 0) : undefined;
  return { manifest: { ...manifest, files, originals }, active, available: partial ? available : undefined };
}

type Scope = NonNullable<Awaited<ReturnType<typeof readingScope>>>;

type Directory = NonNullable<Awaited<ReturnType<typeof readingSources>>>;

async function installedBooks(directory: Directory, scope: Scope, roots: Set<string>, read: ReturnType<typeof installedRecords>) {
  const records: Source[][] = [];
  await forPackageFiles(directory.entries.map((bank, i) => ({ bank, i })), async ({ bank, i }) => {
    if ('local' in bank) { records[i] = bank.local.filter(record => roots.has(record.rootId)); return; }
    const wanted = new Set(bank.copies.filter(([root, file]) => roots.has(root)
      && (file < 0 || directory.localRoots.has(root) || scope.available && !scope.available.has(file))).map(([root]) => root));
    if (wanted.size) records[i] = await read(bank, wanted);
  });
  return records.flat();
}

// Only explicitly reviewed beginner texts can take part in these draws.
async function beginnerBooks({ manifest, active }: Scope, point: 'A1' | 'A2', maxWords: number, roots?: ReadonlySet<string>) {
  const files = new Set(manifest.beginners[point].filter(i => !active || active[i]).map(i => manifest.files[i]));
  const banks = await Promise.all([...files].map(file => shard(file, maxWords, roots)));
  return banks.flat().filter(source => !roots || roots.has(source.rootId));
}

// History credits a quotation to its original book. The bytes live in a separate collection.
async function savedQuotes({ manifest, active }: Scope, directory: Directory, maxWords: number,
  excerpts: ReadonlyMap<string, string>, read: ReturnType<typeof installedRecords>) {
  if (!manifest.quotationIndex) return [];
  const files = new Set<ReadingFile>(), positions = new Set<number>(), ids = new Map<string, string>();
  const quotes = await readingQuotes(manifest.quotationIndex);
  quotes.forEach(([root, id, , , , file], i) => {
    const prefix = excerpts.get(root);
    if (!prefix || !id.startsWith(prefix)) return;
    ids.set(id, root);
    if (!active || active[file]) files.add(manifest.files[file]);
    else positions.add(i);
  });
  const banks = directory.banks.filter(bank => bank.quotes.some(i => positions.has(i)));
  const records: Source[][] = [];
  await forPackageFiles([...files, ...banks].map((file, i) => ({ file, i })), async ({ file, i }) => {
    const sources = 'copies' in file ? await read(file) : await shard(file, maxWords);
    records[i] = sources.map(source => ({ ...source, passages: source.passages.filter(passage =>
      passage.quoteProvenance && ids.get(passage.id) === corpusMaterialRoot(source, passage)) })).filter(row => row.passages.length);
  });
  return records.flat();
}

// Keep the ordinary corpus order, including installed additions. The picker
// can supply its existing snapshot and does not need session-specific exclusions.
export async function selectedBooks(manifest: ReadingManifest, profileId: string, maxWords: number, materials: readonly string[], online: boolean,
  options: { point?: Preferences['reading']; picker?: Directory; excerpts?: ReadonlyMap<string, string> } = {}) {
  if (!manifest.limits.includes(maxWords)) return;
  const scope = await readingScope(manifest, !online);
  if (!scope) return;
  const { point, picker } = options, roots = new Set(materials);
  const beginner = point === 'A1' || point === 'A2';
  const [directory, index] = await Promise.all([
    picker ?? readingSources(profileId, manifest.supplements, maxWords),
    beginner ? undefined : readingTable(manifest.table),
  ]);
  if (!directory) return;
  const read = installedRecords(profileId, maxWords);
  const quotes = new Map<string, string>();
  if (options.excerpts && index) for (const root of index.quotes) {
    const id = options.excerpts.get(root);
    if (!id || !roots.has(root)) continue;
    const book = index.books.get(root)?.find(row => id.startsWith(row.prefix));
    if (!book || scope.active && !scope.active[book.file]) quotes.set(root, id);
  }
  const saved = quotes.size ? await savedQuotes(scope, directory, maxWords, quotes, read) : [];
  for (const source of saved) for (const passage of source.passages) roots.delete(corpusMaterialRoot(source, passage));
  const [bundled, additions] = await Promise.all([
    beginner ? beginnerBooks(scope, point, maxWords, roots) : completeBooks(scope, index!, roots, maxWords),
    installedBooks(directory, scope, roots, read),
  ]);
  const sources = mergeReadingRecords([...bundled, ...additions, ...saved]);
  return picker ? { ...emptyCorpus(), records: sources } : withReadingHistory(profileId, sources);
}

// Match the full merge order. A complete bundle wins over a byte-identical
// copy, but a missing offline group can be supplied by one or more installed banks.
function availableBooks(index: Awaited<ReturnType<typeof readingTable>>, scope: Scope,
  directory: Awaited<ReturnType<typeof readingSources>>) {
  if (!scope.active && !directory?.entries.length) return index.books;
  const books = new Map<string, Candidate[]>();
  for (const [root, items] of index.books) if (!scope.active || scope.active[items[0].file]) books.set(root, items);
  if (!directory) return books;
  for (const bank of directory.entries) {
    if ('local' in bank) {
      // Reserve the correct position for private books. Their passages are resolved in full below.
      for (const { rootId } of bank.local) if (!books.has(rootId)) books.set(rootId, []);
      continue;
    }
    const extra = new Map(bank.records.map(record => [record[0], record]));
    for (const [root, file, subset] of bank.copies) {
      if (file >= 0 && (!scope.available || scope.available.has(file))) continue;
      let items: Candidate[];
      if (file < 0) {
        const record = extra.get(root);
        if (!record) continue;
        const [, , family, group, rows] = record;
        items = rows.map(([prefix, words, pattern, values, effort, limits]) => ({
          root, family, topic: group === 'general' ? family : group, prefix, words, limits, index: -1, file: -1,
          capabilities: directory.capabilities[pattern], supplement: { bank, rank: [values, effort] },
        }));
      } else {
        const original = index.books.get(root);
        if (!original) continue;
        const selected = subset ? subset.map(prefix => original.find(item => item.prefix === prefix)!) : original;
        if (selected.some(item => !item)) throw new Error('CORPUS_INTEGRITY');
        items = selected.map(item => ({ ...item, supplement: { bank } }));
      }
      if (!items.length) continue;
      const earlier = books.get(root);
      if (!earlier) books.set(root, items);
      else {
        const known = new Set(earlier.map(item => item.prefix));
        books.set(root, earlier.concat(items.filter(item => !known.has(item.prefix))));
      }
    }
  }
  return books;
}

// The index never supplies question text. Revalidate both source files, then use the ordinary generator.
export async function indexedReading(manifest: ReadingManifest, input: ReadingRequest) {
  const { point, maxWords, seed, packSeed, seen, excluded, focus, operation, profileId, interests = [], topics = [], includeResponse = true } = input;
  if (!manifest.limits.includes(maxWords)) return;
  const scope = await readingScope(manifest, !!input.offline);
  if (!scope) return;
  manifest = scope.manifest;
  const beginner = point === 'A1' || point === 'A2';
  const read = installedRecords(profileId, maxWords);
  const [directory, index, ranking] = await Promise.all([
    readingSources(profileId, manifest.supplements, maxWords),
    beginner ? undefined : readingTable(manifest.table),
    !beginner && interests.length ? readingRanking(manifest.ranking) : undefined,
  ]);
  const installed = directory ? emptyCorpus() : await loadReadingCorpus(profileId, maxWords, new Set(), !input.offline).catch(error => {
    if (error instanceof Error && error.message === 'MISSING_CORPUS') return emptyCorpus();
    throw error;
  });
  const allowed = (source: Source, passage: Passage) => !topics.length || corpusInterestMatch(source.title + '\n' + passage.text, topics);
  const filter = (records: Source[]) => filterCorpusPassages({ ...emptyCorpus(), records }, (source, passage) =>
    !excluded.has(corpusMaterialRoot(source, passage)) && allowed(source, passage));
  if (beginner) {
    const picker = input.offline ? await readingIndex() : undefined;
    if (input.offline && !picker) return;
    const roots = new Set(picker?.rows.filter(row => point === 'A1' ? row[5] : row[6]).map(row => row[0]));
    for (const root of directory?.localRoots ?? []) roots.add(root);
    const [bundled, additions] = await Promise.all([
      beginnerBooks(scope, point, maxWords, picker ? roots : undefined),
      directory && (scope.available || directory.localRoots.size) ? installedBooks(directory, scope, roots, read) : [],
    ]);
    const records = mergeReadingRecords([...bundled, ...additions, ...installed.records]);
    return corpusLesson(filter(records), seen, seed, maxWords, point, interests, focus, operation, undefined, includeResponse);
  }
  if (!index) return;
  const books = availableBooks(index, scope, directory);
  const expanded = new Set([...(directory?.localRoots ?? []), ...installed.records.map(source => source.rootId)]
    .filter(root => books.has(root) && !excluded.has(root)));
  const previous = input.offline ? new Set<number>() : await seenReadings(index, manifest.ids, seen, new Set([...expanded, ...excluded]));
  if (seen.size) {
    const prefixes = new Set([...seen].map(id => id.slice(0, readingIdPrefix)));
    for (const i of previous) {
      const root = index.candidates[i].root;
      if (index.ranged.has(root) || books.get(root)?.some(item => item.supplement)) expanded.add(root);
    }
    // Prefixes only locate possible matches. Check full IDs and overlapping ranges in the book.
    if (input.offline || directory?.banks.length) for (const [root, items] of books) {
      if (!excluded.has(root) && items.some(item => (input.offline || item.supplement) && prefixes.has(item.prefix))) expanded.add(root);
    }
  }
  const [originals, additions] = expanded.size ? await Promise.all([
    completeBooks(scope, index, expanded, maxWords),
    directory ? installedBooks(directory, scope, expanded, read) : [],
  ]) : [[], []];
  installed.records.push(...additions);
  const local = filter(mergeReadingRecords([...originals, ...installed.records]));
  if (seen.size && local.records.length) await withReadingHistory(profileId, local.records);
  const balanceTopics = !focus && !interests.length;
  const readingTopic = balanceTopics && local.records.length ? (await import('./materialTopics')).readingTopic : undefined;
  const hits = (values: string, topic: Preferences['interests'][number]) => Number.parseInt(values[topicSchema.options.indexOf(topic)], 16);
  const matches = (values: string) => topics.some(topic => hits(values, topic) > 0);
  const bundledQuotes = manifest.quotes.every(file => !scope.active || scope.active[file]);
  if (!bundledQuotes && manifest.quotes.some(file => scope.active?.[file])) return;
  const quoteBanks = !bundledQuotes && directory ? directory.banks.filter(bank => bank.quotes.length) : [];
  const availableQuotes = quoteBanks.length && manifest.quotationIndex ? await readingQuotes(manifest.quotationIndex) : undefined;
  if (quoteBanks.length && !availableQuotes) return;
  const hasQuotes = (bundledQuotes && (topics.length && ranking ? ranking.quotes.some(([root, values]) => !excluded.has(root) && matches(values))
    : index.quotes.some(root => !excluded.has(root)))) || quoteBanks.some(bank => bank.quotes.some(i =>
      !excluded.has(availableQuotes![i][0]) && (!topics.length || !ranking || matches(ranking.quotes[i][1]))))
    || local.records.some(source => source.passages.some(p => p.quoteProvenance));
  const drawSeed = hasQuotes ? Math.floor(seed / 16) : seed;
  const enough = (words: number) => words <= maxWords && (point !== 'C1' && point !== 'C2' || words >= 120);
  const eligible: Candidate[] = [];
  const byRoot = new Map<string, Candidate[]>();
  for (const source of local.records) {
    const items: Candidate[] = [];
    for (const passage of unseenCorpusPassages(source, seen)) {
      if (hasQuotes && passage.quoteProvenance) continue;
      if (passage.startingPoints || !enough(passage.wordCount) || !corpusPassageEligible(passage, drawSeed, point)) continue;
      items.push({ root: source.rootId, family: source.id.split('-')[0], topic: readingTopic?.({ source }) ?? '', prefix: passage.id, index: -1,
        words: passage.wordCount, file: -1, local: { source, passage } });
    }
    byRoot.set(source.rootId, items);
  }
  for (const [root, items] of books) {
    if (excluded.has(root)) continue;
    if (expanded.has(root)) {
      const resolved = byRoot.get(root);
      if (resolved) { eligible.push(...resolved); byRoot.delete(root); }
      continue;
    }
    for (const item of items) {
      if (previous.has(item.index) || !enough(item.words) || item.limits && !item.limits.includes(maxWords)) continue;
      if (topics.length && ranking && !matches((item.supplement?.rank ?? ranking.rows[item.index])[0])) continue;
      if (item.capabilities!.includes('completion') || item.capabilities!.includes('eligible-' + point)) eligible.push(item);
    }
  }
  for (const items of byRoot.values()) eligible.push(...items);
  const supports = (item: Candidate, kind: CorpusQuestionKind, operation?: string) => item.local
    ? corpusCanFocus(item.local.passage, drawSeed, point, kind, operation) : item.capabilities!.includes(readingCapabilityKey(kind, point, operation));
  function hasPair(kind: CorpusQuestionKind, operation: string) {
    let first: string | undefined;
    for (const item of eligible) if (item.root !== first && supports(item, kind, operation)) {
      if (first) return true;
      first = item.root;
    }
    return false;
  }
  const references = new Set(eligible.filter(item => item.local ? admittedLongText(item.local.passage.text) :
    item.capabilities!.includes('long-reference')).map(item => item.root));
  const automatic = focus ? undefined : automaticReadingFocus(drawSeed, eligible.length, point, hasPair, references.size >= 2);
  const kind = focus ?? automatic?.[0], target = operation ?? automatic?.[1];
  const focused = kind ? eligible.filter(item => supports(item, kind, target)) : [];
  const prefer = (items: Candidate[], value: number) => !ranking ? items : bestCandidates(items, item => {
    if (item.local) return corpusPreferenceScore(item.local.source.title, item.local.passage.text, interests, value, point);
    const [values, effort] = item.supplement?.rank ?? ranking.rows[item.index];
    return preferenceScore(effort, interestScore(interests, value, topic => hits(values, topic)), point);
  });
  const pick = (items: Candidate[], value: number, balance = false) => pickReadingPassage(items, value, point, item => item.words,
    item => item.family, items => prefer(items, value), balance && balanceTopics ? { seed: packSeed, group: item => item.topic } : undefined);
  const first = pick(focused, drawSeed, true) ?? pick(eligible, drawSeed, true);
  if (!first) return;
  const nextSeed = (drawSeed + 1) >>> 0;
  const second = pick(focused.filter(item => item.root !== first.root), nextSeed)
    ?? pick(eligible.filter(item => item.root !== first.root), nextSeed);
  if (!second) return;
  const quota = hasQuotes && seed % 16 === 0;
  const [a, b, quotes] = await Promise.all([
    materialize(manifest, first, maxWords, read), materialize(manifest, second, maxWords, read),
    quota && bundledQuotes && manifest.quotationIndex && !local.records.some(r => r.passages.some(p => p.quoteProvenance))
      ? readingQuotes(manifest.quotationIndex) : undefined,
  ]);
  if (a.passage.id === b.passage.id) return;
  let replacement: Candidate | undefined;
  const requestApplication: ReadingPlan['requestApplication'] = (kind, operation) => {
    // An unknown or unsupported tag needs the complete resolver, never a guessed replacement.
    if (!supports(first, kind, operation)) return true;
    replacement = pick(eligible.filter(item => item.root !== first.root && supports(item, kind, operation)), nextSeed);
    return !!replacement;
  };
  const generate = (application: typeof b) => {
    const plan: ReadingPlan = { count: eligible.length, automatic, first: a.passage.id, second: application.passage.id, hasQuotes, balanceTopics, requestApplication };
    const selected = [a, application].map(({ source, passage }) => ({ ...source, passages: [passage] }));
    const corpus = { ...emptyCorpus(), records: selected };
    return corpusLesson(corpus, seen, seed, maxWords, point, interests, focus, operation, undefined, includeResponse, undefined, plan);
  };
  let lesson = generate(b);
  if (!lesson && replacement && replacement !== second) {
    const alternative = await materialize(manifest, replacement, maxWords, read);
    if (alternative.passage.id !== a.passage.id) lesson = generate(alternative);
  }
  if (!lesson || !quota) return lesson;
  const goal = readingQuoteTarget(lesson, point);
  if (!goal) return lesson;
  const apply = (records: Source[]) => applyReadingQuotes(lesson, filter(records).records, seen, maxWords, point, includeResponse);
  if (quotes && goal.capability) {
    // Rotate across all eligible quotes before testing the operation. A possible text
    // collision requires exact comparison with the original text, never a prefix decision.
    const primary = (await textDigest(goal.primaryText)).slice(0, readingIdPrefix);
    const choices = quotes.filter(([root, id, , words], i) => root !== goal.primary.rootId && !excluded.has(root)
      && !seen.has(id) && enough(words) && (!topics.length || !ranking || matches(ranking.quotes[i][1])));
    if (!choices.some(row => row[2] === primary)) {
      for (let offset = 0; offset < choices.length; offset++) {
        const [, id, , , pattern, file] = choices[(drawSeed + offset) % choices.length];
        if (!index.capabilities[pattern].includes(goal.capability)) continue;
        const records = await shard(manifest.files[file], maxWords);
        const source = records.find(r => r.passages.some(p => p.id === id));
        if (!source) throw new Error('CORPUS_INTEGRITY');
        const result = apply([{ ...source, passages: source.passages.filter(p => p.id === id) }]);
        if (result !== lesson) return result;
      }
      return lesson;
    }
  }
  const all = bundledQuotes ? await Promise.all(manifest.quotes.map(file => shard(manifest.files[file], maxWords)))
    : await Promise.all(quoteBanks.map(bank => read(bank)));
  return apply([...all.flat(), ...local.records].map(source => ({ ...source, passages: source.passages.filter(p => p.quoteProvenance) })));
}
