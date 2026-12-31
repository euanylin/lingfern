import { listeningSpacingValid, orderedListeningRows } from '../core/practiceAssembly';
import { corpusInterestMatch, corpusPreferenceScore, interestScore, preferenceScore, topicPool } from '../core/corpusPractice';
import { listeningComparisons, spokenApplications, spokenCorpusLesson, type Recording, type SpokenCorpus, type SpokenPartner } from '../core/spokenCorpus';
import { spokenProjection, type SpokenIndex } from '../core/spokenIndex';
import { canExtendListening } from '../core/corpusBounds';
import { longListeningSupport, qualifiedLongSeconds } from '../core/spokenLongAdmission';
import { lessonPackageIds, topicSchema, type CorpusQuestionKind, type Lesson } from '../shared/content';
import type { Preferences } from '../shared/preferences';
import { validateInterests } from '../shared/topicMatch';
import { communityCacheName, communityPackageReady } from './communityInstall';
import { textDigest } from './corpusReview';
import { communityPacks, type CommunityPackageRecord } from './db';
import { loadRuntimeResources, runtimeResources } from './runtimeResources';
import { verifiedSpokenCorpora } from './spokenCorpora';

type Request = {
  profileId: string; point: Preferences['listening']; maxSeconds: number; seed: number; packSeed: number;
  interests?: Preferences['interests']; topics: Preferences['interests'];
  seen: ReadonlySet<string>; seenRoots: ReadonlySet<string>; previewRoots: ReadonlySet<string>;
  focus?: { kind: CorpusQuestionKind; operation?: string }; preferNew: boolean;
  unfamiliar: ReadonlySet<string>; selected?: boolean;
};

const tables = new WeakMap<SpokenIndex, Map<string, SpokenIndex['banks'][number]>>();
const topicPosition = new Map(topicSchema.options.map((topic, index) => [topic, index]));

// Public hints only. Never reuse a previous profile's installation, media checks or exclusions.
export async function indexedListening(index: SpokenIndex, hashes: string[], input: Request) {
  const { profileId, point, seed, packSeed, maxSeconds, interests = [], topics, seen, seenRoots, previewRoots, focus } = input;
  validateInterests(interests);
  validateInterests(topics);
  const [catalogue, names] = await Promise.all([loadRuntimeResources(), caches.keys()]);
  const current = new Map(catalogue.sources.packs.map(pack => [pack.sha256, pack]));
  const stored = new Set(names);
  const snapshot = catalogue.sources.packs.slice();
  const table = tables.get(index) ?? new Map(index.banks.map(item => [item[0], item]));
  tables.set(index, table);
  const verified = new Map<string, SpokenCorpus>();
  const local = new Map<string, SpokenIndex['banks'][number]>();
  const traits = index.traits.slice();
  const other = hashes.filter(hash => !current.has(hash) || current.get(hash)?.skill === 'listening' && !table.has(hash));
  if (other.length) {
    // Custom and retained packages have no public hints. Validate them before
    // computing temporary rows, and keep the public index immutable.
    const records: CommunityPackageRecord[] = [];
    for (let i = 0; i < other.length; i += 24) {
      const rows = await communityPacks.bulkGet(other.slice(i, i + 24).map(hash => [profileId, hash]));
      for (const row of rows) if (row?.spoken) records.push(row);
    }
    const banks = await verifiedSpokenCorpora(records);
    const project = spokenProjection(traits);
    for (const bank of banks) {
      const hash = bank.communityPackageId!;
      verified.set(hash, bank);
      local.set(hash, project(hash, '', bank.records));
    }
  }
  const installed: SpokenIndex['banks'] = [];
  for (const hash of hashes) {
    const entry = local.get(hash) ?? (current.get(hash)?.skill === 'listening' && stored.has(communityCacheName(hash)) ? table.get(hash) : undefined);
    if (entry?.[3].length) installed.push(entry);
  }
  if (!installed.length) return;
  const read = async (hash: string) => {
    const prior = verified.get(hash);
    if (prior) return prior;
    const pack = await communityPacks.get([profileId, hash]);
    const expected = table.get(hash)?.[1];
    if (!pack || !expected || pack.id !== current.get(hash)?.id || pack.state !== 'ready' || pack.spoken?.communityPackageId !== hash) return;
    // The build hashes the reviewed bank, including its transcripts, holds and
    // alignment. Only an exact copy can skip loading the complete review table.
    const json = JSON.stringify(pack.spoken);
    let bank: SpokenCorpus;
    if (await textDigest(json) === expected) {
      bank = JSON.parse(json);
      if (!await communityPackageReady({ ...pack, spoken: bank })) return;
    } else {
      const [reviewed] = await verifiedSpokenCorpora([pack]);
      if (!reviewed || await textDigest(JSON.stringify(reviewed)) !== expected) return;
      bank = reviewed;
    }
    verified.set(hash, bank);
    return bank;
  };
  const filter = (bank: SpokenCorpus) => topics.length || input.selected ? { ...bank, records: bank.records.map(record => ({ ...record,
    clips: record.clips.filter(clip => !topics.length || corpusInterestMatch(record.title + '\n' + clip.text, topics)),
  })).filter(record => record.clips.length && (!input.selected || !previewRoots.has(record.rootId))) } : bank;
  const hit = (hits: string, topic: typeof topics[number]) => Number.parseInt(hits[topicPosition.get(topic)!], 16);
  // Longer windows must still qualify in distinct, installed, reviewed works.
  let seconds = maxSeconds;
  if (canExtendListening(point, maxSeconds)) {
    const locations = new Map<string, string>();
    for (const [hash, , long, rows] of installed) if (long) {
      for (const [root, clips] of rows) for (const [id, , , hits] of clips) {
        if (input.selected && previewRoots.has(root)) continue;
        if (!topics.length || topics.some(topic => hit(hits, topic))) locations.set(id, hash);
      }
    }
    const support = longListeningSupport(locations, point, maxSeconds);
    const extended = await Promise.all([...support.packages].map(read));
    if (extended.some(bank => !bank)) return;
    seconds = qualifiedLongSeconds(extended.map(bank => filter(bank!)), point, maxSeconds);
    if (seconds !== support.seconds) return;
  }
  const operations = traits.map(({ shared, specific }) => point === 'A2' || point === 'A1'
    ? shared.filter(key => key === 'completion' || key === 'sequence')
    : point && point !== 'B1' ? shared.concat(specific[point] ?? []) : shared);
  const score = (hits: string, effort: number, value: number) => preferenceScore(effort, interestScore(interests, value, topic => hit(hits, topic)), point);
  const ranks = new Map<SpokenPartner, number>();
  const requestedKind = input.selected ? focus?.kind : undefined;
  const supports = operations.map(keys => !requestedKind || keys.some(key => key === requestedKind || key.startsWith(requestedKind + ':')));
  const banks = installed.flatMap(([hash, , , rows]) => {
    const records = rows.flatMap(([rootId, clips]) => {
      if (topics.length) clips = clips.filter(([, , , hits]) => topics.some(topic => hit(hits, topic)));
      if (topics.length && !clips.length) return [];
      const eligible: SpokenPartner[] = [];
      let available = false;
      for (const [id, duration, traits, hits, effort, levels] of clips) {
        if (seen.has(id) || duration > seconds) continue;
        available = true;
        if (!supports[traits] || levels && (!point || !levels.includes(point))) continue;
        const item = { packageId: hash, source: { rootId }, clip: { id }, operations: operations[traits],
          score: interests.length ? score(hits, effort, seed + 1) : 0 };
        if (interests.length) ranks.set(item, score(hits, effort, seed));
        eligible.push(item);
      }
      return [{ rootId, eligible, available }];
    });
    return topics.length && !records.length ? [] : [{ hash, records: records.filter(record => !previewRoots.has(record.rootId)) }];
  });
  for (const fresh of input.preferNew ? [true, false] : [false]) {
    const candidates = fresh ? banks.map(bank => ({ ...bank, records: bank.records.filter(record => !seenRoots.has(record.rootId)) }))
      .filter(bank => bank.records.length) : banks;
    if (!candidates.length) continue;
    let start = packSeed;
    if (!focus && !interests.length && banks.length > 1 && candidates.length > 1) {
      const available = candidates.filter(bank => bank.records.some(record => record.available));
      if (!available.length) continue;
      const { pick } = topicPool(available, { seed: packSeed, group: bank => current.get(bank.hash)?.topic ?? bank.hash });
      start = candidates.indexOf(pick!);
    }
    const rows = candidates.flatMap(bank => bank.records.flatMap(record => record.eligible));
    const ranked = candidates.map((_, order) => {
      const bank = candidates[(start + order) % candidates.length];
      let bound = -Infinity;
      for (const record of bank.records) for (const item of record.eligible) bound = Math.max(bound, ranks.get(item) ?? 0);
      return { bank, order, bound };
    });
    // Search by upper bound. A tie belongs to the earlier bank in the original rotation.
    const rank = interests.length && !focus;
    if (rank) ranked.sort((a, b) => b.bound - a.bound || a.order - b.order);
    let best: { lesson: Lesson; score: number; order: number } | undefined;
    for (const { bank, order, bound } of ranked) {
      if (bound === -Infinity) continue;
      if (best && (bound < best.score || bound === best.score && order > best.order)) continue;
      const source = await read(bank.hash);
      if (!source) return;
      const primary = filter(source);
      const eligible = { ...primary, records: primary.records.filter(record => !previewRoots.has(record.rootId) && (!fresh || !seenRoots.has(record.rootId))) };
      let requested: SpokenPartner | undefined;
      const resolve = (selected: SpokenPartner): Recording | undefined => {
        const pack = verified.get(selected.packageId);
        if (!pack) { requested = selected; return; }
        const source = pack.records.find(record => record.rootId === selected.source.rootId);
        const clip = source?.clips.find(record => record.id === selected.clip.id);
        if (source && clip) return { source, clip, packageId: selected.packageId };
      };
      const draw = () => spokenCorpusLesson(eligible, seen, seed, seconds, point, interests, focus?.kind, focus?.operation, [], !input.selected,
        spokenApplications({ rows, resolve }));
      let lesson = draw();
      if (requested) {
        if (!await read(requested.packageId)) return;
        lesson = draw();
        if (!lesson) return;
      }
      if (!lesson) continue;
      if (input.unfamiliar.has(lesson.goalId) && lesson.materials.some(material => seenRoots.has(material.rootId))) return input.selected ? null : undefined;
      const first = lesson.materials[0];
      const value = rank ? corpusPreferenceScore(first.title, first.blocks.map(block => block.text).join('\n'), interests, seed, point, first.audio?.duration) : 0;
      if (!best || value > best.score || value === best.score && order < best.order) best = { lesson, score: value, order };
      if (!rank) break;
    }
    if (best) {
      const lesson = listeningComparisons(best.lesson, seed);
      const ids = new Set(lessonPackageIds(lesson));
      // Multi-answer items can fail spacing checks during assembly. Keep the
      // small set of eligible banks available for a retry with the same seed.
      const anchor = lesson.materials[0].questions[0];
      const kind = requestedKind ?? ('kind' in anchor ? anchor.kind : undefined);
      if ((kind === 'table' || kind === 'matching') && (requestedKind || lesson.materials.some(material =>
        !listeningSpacingValid([orderedListeningRows(material.questions[0])], point ?? lesson.targetLevel)))) {
        for (const row of rows) if (row.operations.some(key => key === kind || key.startsWith(kind + ':'))) ids.add(row.packageId);
        if (ids.size > 32) return;
        const checked = await Promise.all([...ids].map(read));
        if (checked.some(bank => !bank)) return;
      }
      const active = runtimeResources.sources.packs;
      if (active.length !== snapshot.length || snapshot.some((pack, i) => pack.sha256 !== active[i].sha256 ||
        pack.id !== active[i].id || pack.skill !== active[i].skill || pack.topic !== active[i].topic)) return;
      const selected = installed.filter(([hash]) => ids.has(hash)).map(([hash]) => verified.get(hash)!);
      return { lesson, seconds, banks: input.selected ? selected.map(filter) : selected };
    }
  }
  // Only an exhaustive, explicit kind search can prove there is no match.
  // Undefined above signals an incomplete index and invokes the full resolver.
  if (requestedKind) return null;
}
