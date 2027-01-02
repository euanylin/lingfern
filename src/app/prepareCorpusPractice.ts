import quoteOverlaps from 'virtual:reading-quote-overlaps';
import { listeningSpacingValid, orderedListeningRows, singlePointListening } from '../core/practiceAssembly';
import { canExtendListening, selectableReading } from '../core/corpusBounds';
import type { SpokenCorpus } from '../core/spokenCorpus';
import { sourcePacks, installedSourcePacks, installSourcePack } from '../data/sourcePacks';
import type { ReadingRequest } from '../data/readingDraw';
import { goalReviews } from '../data/goalReview';
import { topicPool, beginnerSentenceReady, corpusInterestMatch, corpusPreferenceScore, corpusOperation, corpusPracticeHistory, corpusPracticeLimits } from '../core/corpusPractice';
import { wordListeningLesson } from '../core/wordListening';
import sentenceSources from '../../public/audio/a1-sentences/SENTENCES.json';
import wordSources from '../../public/ipa/SOURCES.json';
import meaningSources from '../../public/audio/a1-sentences/MEANING.json';
import numericSources from '../../public/audio/a1-sentences/NUMERIC.json';
import { offlineGroupReady } from '../data/offline';
import { loadRuntimeResources } from '../data/runtimeResources';
import { communityPackageReady } from '../data/communityInstall';
import { db, exposures, syncEvents, type Attempt, type Session } from '../data/db';
import { readSyncSnapshot } from '../data/sync';
import type { listeningPlan } from '../data/listeningPlan';
import { readyPracticePacks } from '../data/practicePacks';
import { selectedReadingFiles, withReadingDraw } from '../data/readingIndex';
import { corpusUnavailable } from '../data/corpusDownload';
import type { Lesson, Locale, CorpusQuestionKind } from '../shared/content';
import { topicSchema } from '../shared/content';
import { authoredCommunityLesson } from '../shared/practiceWorkspace';
import type { Preferences } from '../shared/preferences';
import { automaticQuestionKinds, communityMaterialChoices, practiceSelectionMatches, practiceSelectionSchema, type PracticeSelection } from '../shared/practiceSelection';

const unfamiliarGoals = new Set(["argument-boundaries-in-context", "attributed-views-in-context", "claim-example-link", "complex-pragmatics", "contextual-comparison", "disagreement-synthesis", "discourse-organization-in-context", "explicit-basic-instruction", "explicit-detail-verification", "explicit-person-description", "explicit-personal-update", "explicit-place-relation", "explicit-planned-order", "explicit-small-count", "explicit-stated-need", "explicit-stated-preference", "explicit-stated-reason", "explicit-stated-time", "faithful-paraphrase", "implicit-intention-in-context", "indirect-stance-in-context", "information-density-in-context", "integrated-source-information", "layered-positions", "nuanced-meaning-in-context", "qualified-concession-meaning", "register-audience-in-context", "rhetorical-function-in-context", "speaker-attitude-in-context"]);

type Plan = Promise<Awaited<ReturnType<typeof listeningPlan>> | undefined>;
type PracticeReason = 'reteach' | 'retry' | 'review';

async function organize(lesson: Lesson, banks: SpokenCorpus[], kinds: readonly CorpusQuestionKind[]) {
  if (!banks.length) {
    const ready = singlePointListening(lesson, kinds);
    if (ready) return ready;
  }
  return (await import('../core/practiceOrganization')).organizePractice(lesson, banks, kinds);
}

async function loadReadingCorpus(...args: Parameters<typeof import('../data/corpus').loadReadingCorpus>) {
  return (await import('../data/corpus')).loadReadingCorpus(...args);
}

async function loadSpokenCorpora(...args: Parameters<typeof import('../data/spokenCorpora').loadSpokenCorpora>) {
  return (await import('../data/spokenCorpora')).loadSpokenCorpora(...args);
}

function tryIndexedReading(input: ReadingRequest) {
  // An A1 sentence needs no catalogue. Start all three reads together for a book.
  if (input.point === 'A1') void loadRuntimeResources().catch(() => {});
  return withReadingDraw((manifest, draw) => draw.indexedReading(manifest, input));
}

async function shortSources(level: Preferences['listening']) {
  if (level !== 'A1' && level !== 'A2' && level !== 'B1') return [];
  return (await import('../core/spokenShort')).shortSources(level);
}
type ShortGroup = Awaited<ReturnType<typeof shortSources>>[number];

async function importedPracticeLessons(profileId: string, skill: 'reading' | 'listening') {
  const packs = await readyPracticePacks(profileId, pack => pack.lessons.some(lesson => lesson.skill === skill), 'lessons');
  const ready = await Promise.all(packs.map(async pack => await communityPackageReady(pack) ? pack.lessons.filter(lesson => lesson.skill === skill && !lesson.mode) : []));
  return ready.flat();
}

function emptyIfUnavailable(error: unknown) {
  if (corpusUnavailable(error)) {
    return { version: 1 as const, records: [], failures: [] };
  }
  throw error;
}

function canDownload(online: boolean) {
  return online && (typeof navigator === 'undefined' || navigator.onLine !== false);
}

async function practiceReading(profileId: string, maxWords: number, point?: Preferences['reading'], materials: readonly string[] = [], online = true) {
  if (import.meta.env.PROD && materials.length) {
    const selected = await withReadingDraw((manifest, draw) => draw.selectedBooks(manifest, profileId, maxWords, materials, online, { point }));
    if (selected) return selected;
  }
  const paths = await selectedReadingFiles(materials, point);
  if (!online) return loadReadingCorpus(profileId, maxWords, paths, false);
  return paths ? loadReadingCorpus(profileId, maxWords, paths) : loadReadingCorpus(profileId, maxWords);
}

// Share reads only within one preparation, so later starts still see resource changes.
function shortResources() {
  let short: ReturnType<typeof shortSources> | undefined;
  const groups = new Map<string, Promise<boolean>>();
  return {
    short: (level: Preferences['listening']) => short ??= shortSources(level),
    ready: (group: string) => {
      if (!groups.has(group)) groups.set(group, offlineGroupReady(group));
      return groups.get(group)!;
    },
  };
}

function practiceResources(profileId: string, read: () => ReturnType<typeof loadReadingCorpus>,
  selection?: Parameters<typeof loadSpokenCorpora>[1], draw?: Awaited<ReturnType<typeof listeningPlan>>['draw']) {
  let reading: ReturnType<typeof loadReadingCorpus> | undefined;
  let spoken: ReturnType<typeof loadSpokenCorpora> | undefined;
  return {
    profileId, draw, ...shortResources(),
    reading: () => reading ??= read(),
    spoken: () => spoken ??= loadSpokenCorpora(profileId, selection),
  };
}

// Short tasks can satisfy a manual choice without consulting installed recordings.
// Keep short labels last in the full picker, including shared roots.
async function listeningMaterials(resources: ReturnType<typeof practiceResources>, level: Preferences['listening'], maxSeconds: number,
  online: boolean, sentencesReady: boolean, add: (root: string, title: string, hash?: string) => void, required?: readonly string[]) {
  const short = [], missing = required && new Set(required);
  for (const group of await resources.short(level)) {
    if (group.group === 'audio-beginner' && !sentencesReady || !online && !await resources.ready(group.group)) continue;
    for (const source of group.sources) if (source.audio.duration <= maxSeconds) {
      short.push(source);
      missing?.delete(source.rootId);
    }
  }
  if (level !== 'A1' && (!missing || missing.size)) {
    const [banks, { qualifiedLongSeconds }] = await Promise.all([resources.spoken(), import('../core/spokenLongAdmission')]);
    const seconds = qualifiedLongSeconds(banks, level, maxSeconds);
    for (const bank of banks) for (const record of bank.records) {
      if (record.clips.some(clip => clip.audio.duration <= seconds)) add(record.rootId, record.title, record.sourceHash);
    }
  }
  for (const source of short) add(source.rootId, source.title);
}

export async function practiceMaterials(profileId: string, skill: 'reading' | 'listening', preferences?: Preferences, history: Session[] = [], records: Attempt[] = [], online = true, resources?: ReturnType<typeof practiceResources>) {
  online = canDownload(online);
  const { maxWords, maxSeconds } = corpusPracticeLimits(history, records, profileId, skill, preferences?.[skill]);
  resources ??= practiceResources(profileId, () => practiceReading(profileId, maxWords, undefined, [], online));
  const point = preferences?.[skill] ?? 'B2';
  const [imported, { materialTopic }] = await Promise.all([importedPracticeLessons(profileId, skill), import('../data/materialTopics')]);
  const choices = communityMaterialChoices(imported);
  const add = (root: string, title: string, hash?: string) => choices.set(root, { value: root, label: title, group: materialTopic(root, hash) });
  if (skill === 'reading') {
    const corpus = await resources.reading().catch(emptyIfUnavailable);
    for (const record of corpus.records) if (selectableReading(record, maxWords, point)) add(record.rootId, record.title, record.sourceHash);
    if (preferences?.reading === 'A1') for (const source of sentenceSources) add(source.rootId, source.title);
  } else {
    const sentencesReady = point === 'A1' && beginnerSentenceReady(history, records, profileId);
    await listeningMaterials(resources, preferences?.listening, maxSeconds, online, sentencesReady, add);
  }
  return [...choices.values()].sort((a, b) => a.label.localeCompare(b.label, 'en'));
}

type ListeningDraw = {
  point: Preferences['listening']; interests: Preferences['interests'] | undefined; seconds: number;
  seed: number; seen: ReadonlySet<string>; manual?: CorpusQuestionKind; retryBanks?: () => SpokenCorpus[];
};

async function drawListeningPair(banks: SpokenCorpus[], input: ListeningDraw, kind?: CorpusQuestionKind, operation?: string) {
  const { spokenApplications, spokenCorpusLesson } = await import('../core/spokenCorpus');
  const scan = spokenApplications();
  for (const bank of banks) {
    const candidate = spokenCorpusLesson(bank, input.seen, input.seed, input.seconds, input.point, input.interests, kind, operation, banks, !input.manual, scan);
    if (candidate) return candidate;
  }
}

// A dropped table or matching item would leave the teaching and retry label on a different task.
async function organizePair(raw: Lesson, banks: SpokenCorpus[], kinds: readonly CorpusQuestionKind[], input: ListeningDraw) {
  const first = raw.materials[0].questions[0], kind = 'kind' in first ? first.kind : undefined;
  if (raw.skill !== 'listening' || raw.generation?.generator !== 'corpus-v1' || !banks.length
    || kind !== 'table' && kind !== 'matching') return organize(raw, banks, kinds);
  const level = input.point ?? raw.targetLevel, operation = corpusOperation(first);
  let candidate: Lesson | undefined = raw, alternatives: SpokenCorpus[] | undefined;
  let excluded: Set<string> | undefined;
  while (candidate) {
    if (kind === 'matching' && candidate.targetLevel === 'C1') {
      const { listeningComparisons } = await import('../core/spokenCorpus');
      candidate = listeningComparisons(candidate, input.seed);
    }
    const failed = candidate.materials.filter(item => !listeningSpacingValid([orderedListeningRows(item.questions[0])], level));
    if (!failed.length) {
      try {
        const result = await organize(candidate, banks, kinds);
        for (const [i, item] of candidate.materials.entries()) {
          if (!result.materials[i].questions.some(question => question.id === item.questions[0].id)) failed.push(item);
        }
        if (!failed.length) return result;
      } catch (error) {
        if (!(error instanceof Error) || error.message !== 'NO_USABLE_QUESTIONS') throw error;
        failed.push(...candidate.materials);
      }
    }
    excluded ??= new Set(input.seen);
    const before = excluded.size;
    for (const item of failed) excluded.add(item.id.slice('corpus-'.length));
    if (before === excluded.size) break;
    if (!alternatives) {
      alternatives = input.retryBanks?.() ?? banks;
      if (kind === 'table') {
        const { corpusDates } = await import('../core/corpusExercises');
        // Retain only potential year recordings before retrying across large installed libraries.
        alternatives = alternatives.map(bank => ({ ...bank, records: bank.records.map(source => ({ ...source,
          clips: source.clips.filter(clip => clip.audio.duration <= input.seconds && !excluded!.has(clip.id) && corpusDates(clip.text, input.seed)),
        })).filter(source => source.clips.length) })).filter(bank => bank.records.length);
      }
    }
    candidate = await drawListeningPair(alternatives, { ...input, seen: excluded }, kind, operation);
  }
  // An explicit selection tries its next allowed kind in the caller. Automatic starts
  // can reuse the same recordings with a newly generated completion lesson.
  if (input.manual) return;
  const pair = raw.materials.flatMap(item => {
    const bank = banks.find(bank => bank.communityPackageId === (item.communityPackageId ?? raw.communityPackageId));
    const source = bank?.records.find(source => source.rootId === item.rootId);
    const clip = source?.clips.find(clip => 'corpus-' + clip.id === item.id);
    return bank && source && clip ? [{ ...bank, records: [{ ...source, clips: [clip] }] }] : [];
  });
  if (pair.length !== raw.materials.length) return;
  const fallback = await drawListeningPair(pair, input, 'completion');
  if (fallback) return organize(fallback, pair, kinds);
  // Some long recordings only support their reviewed operation. Respect those limits.
  const reference = await drawListeningPair(pair, input, 'choice', 'choice:reference');
  if (reference) return organize(reference, pair, kinds);
  if (!alternatives?.length) return;
  const replacement = await drawListeningPair(alternatives, input, 'completion');
  if (replacement) return organize(replacement, alternatives, kinds);
}

async function selectedPractice(selection: PracticeSelection, input: { preferences?: Preferences; online: boolean; skill: 'reading' | 'listening'; interests?: Preferences['interests']; maxWords: number; maxSeconds: number; seen: ReadonlySet<string>; seenRoots: ReadonlySet<string>; previewRoots: ReadonlySet<string>; seed: number; sentencesReady: boolean }, resources: ReturnType<typeof practiceResources>, kind?: CorpusQuestionKind) {
  const { preferences, online, skill, interests, maxWords, maxSeconds, seen, seenRoots, previewRoots, seed } = input;
  const allowed = (root: string, text: string, dailyLife = false) => (!selection.materials.length || selection.materials.includes(root)) && !previewRoots.has(root) && (!selection.topics.length || (dailyLife ? selection.topics.includes('daily-life') : corpusInterestMatch(text, selection.topics)));
  let lesson: Lesson | undefined;
  const banks: SpokenCorpus[] = [];
  let seconds = maxSeconds;
  const drawInput = () => ({ point: preferences?.listening, interests, seconds, seed, seen, manual: kind });
  if (skill === 'reading') {
    if (preferences?.reading === 'A1' && (!kind || kind === 'choice')) {
      const { sentencePolarityLesson } = await import('../core/beginnerListening');
      lesson = sentencePolarityLesson(sentenceSources.filter(source => !seenRoots.has(source.rootId) && allowed(source.rootId, source.title + '\n' + source.text, true)), seen, seed, 'reading');
    }
    if (!lesson && (online || import.meta.env.PROD) && kind && !selection.materials.length) {
      lesson = await tryIndexedReading({ profileId: resources.profileId, point: preferences?.reading, maxWords, seed, packSeed: 0,
        seen, excluded: previewRoots, interests, topics: selection.topics, focus: kind, includeResponse: false, offline: !online });
    }
    if (!lesson) {
      const [loaded, { corpusLesson, corpusMaterialRoot, filterCorpusPassages, selectedReadingOperation }] = await Promise.all([resources.reading().catch(emptyIfUnavailable), import('../core/corpus')]);
      const corpus = filterCorpusPassages(loaded, (record, passage) =>
        allowed(corpusMaterialRoot(record, passage), record.title + '\n' + passage.text));
      const operation = kind && selection.materials.length ? selectedReadingOperation(corpus, seen, seed, maxWords, preferences?.reading, kind) : undefined;
      lesson = corpusLesson(corpus, seen, seed, maxWords, preferences?.reading, interests, kind, operation, undefined, !selection.kinds.length);
    }
  } else {
    for (const group of await resources.short(preferences?.listening)) {
      if (kind && group.kind !== kind || group.group === 'audio-beginner' && !input.sentencesReady || !online && !await resources.ready(group.group)) continue;
      lesson = group.generate(group.sources.filter(source => source.audio.duration <= maxSeconds && !seenRoots.has(source.rootId) && allowed(source.rootId, source.title + '\n' + ('text' in source ? source.text : source.title), group.level === 'A1')), seen, seed);
      if (lesson) break;
    }
    if (!lesson && kind && !selection.materials.length && resources.draw) {
      const draw = await resources.draw;
      const result = await draw?.({ profileId: resources.profileId, point: preferences?.listening, maxSeconds, seed,
        packSeed: 0, interests, topics: selection.topics, seen, seenRoots, previewRoots, focus: { kind },
        preferNew: false, unfamiliar: unfamiliarGoals, selected: true });
      if (result === null) return;
      if (result) { lesson = result.lesson; seconds = result.seconds; banks.push(...result.banks); }
    }
    if (!lesson && preferences?.listening !== 'A1') {
      const [installed, { qualifiedLongSeconds }] = await Promise.all([
        resources.spoken(), import('../core/spokenLongAdmission'),
      ]);
      for (const bank of installed) banks.push({ ...bank, records: bank.records.map(record => ({ ...record, clips: record.clips.filter(clip => allowed(record.rootId, record.title + '\n' + clip.text)) })).filter(record => record.clips.length) });
      seconds = qualifiedLongSeconds(banks, preferences?.listening, maxSeconds);
      lesson = await drawListeningPair(banks, drawInput(), kind);
    }
  }
  if (!lesson || unfamiliarGoals.has(lesson.goalId) && lesson.materials.some(material => seenRoots.has(material.rootId))) return;
  try {
    const result = await organizePair(lesson, banks, automaticQuestionKinds(seed, selection.kinds), drawInput());
    if (result && unfamiliarGoals.has(result.goalId) && result.materials.some(item => seenRoots.has(item.rootId))) return;
    return result && practiceSelectionMatches(result, selection) ? result : undefined;
  } catch (error) {
    if (kind && (skill === 'reading' || kind === 'matching' || kind === 'table') && error instanceof Error && error.message === 'NO_USABLE_QUESTIONS') return;
    throw error;
  }
}

export async function prepareCorpusPractice({ profileId, preferences, history, records, online, skill, topic, selection, isCurrent = () => true, allowSourceInstall = true, previewIds = [], previewRoots: previousPreviewRoots = new Set<string>() }: {
  locale: Locale; profileId: string; preferences?: Preferences; history: Session[]; records: Attempt[]; online: boolean; skill: 'reading' | 'listening'; topic?: Preferences['interests'][number]; selection?: PracticeSelection; isCurrent?: () => boolean; allowSourceInstall?: boolean; previewIds?: string[]; previewRoots?: ReadonlySet<string>;
}, prepared?: Plan | (() => Plan)): Promise<{ lesson?: Lesson; reason?: PracticeReason; downloadFailed: boolean }> {
  online = canDownload(online);
  const prepareListening = () => typeof prepared === 'function' ? prepared() : prepared;
  if (selection) selection = practiceSelectionSchema.parse(selection);
  const topics = topic !== undefined ? [topicSchema.parse(topic)] : selection?.topics ?? [];
  if (topics.length && skill === 'listening' && preferences?.listening === 'A1' && !topics.includes('daily-life')
    && !selection?.materials.some(root => root.startsWith('community:'))) return { downloadFailed: false };
  // Topic matches use keywords and may miss relevant excerpts.
  const interests = topics.length ? topics : preferences?.interests;
  const ownHistory = history.filter(session => session.profileId === profileId);
  const reviews = goalReviews([], ownHistory.filter(session => session.lesson.skill === skill), records.filter(record => record.profileId === profileId));
  const { seen: reserved, maxWords, maxSeconds, focus } = corpusPracticeHistory(history, records, profileId, skill, 'all', preferences?.[skill], reviews);
  const matchesFocus = (lesson: Lesson) => !!focus && corpusOperation(lesson.materials[0].questions[0]) === focus.operation;
  const requestedFocus = focus?.kind;
  const freshReview = focus?.reason === 'review';
  if (!isCurrent()) return { downloadFailed: false };
  // Local rows include legacy visits. Remote visits can survive removal of the practice itself.
  const [localExposures, { merged }] = await db.transaction('r', exposures, syncEvents, () => Promise.all([
    exposures.where('profileId').equals(profileId).toArray(),
    readSyncSnapshot(profileId, db, ['exposure', 'deletion']),
  ]));
  if (!isCurrent()) return { downloadFailed: false };
  // A cold offline Today visit may not have populated the audio group catalogue yet.
  if (!online && skill === 'listening' && ['A1', 'A2', 'B1'].includes(preferences?.listening ?? '')) {
    await loadRuntimeResources().catch(() => undefined);
  }
  const seen = new Set([...reserved, ...previewIds]);
  const previous = ownHistory.flatMap(session => session.lesson.materials);
  const roots = new Set(previous.map(material => material.rootId));
  const remember = (id: string) => { if (id.startsWith('corpus-')) seen.add(id.slice('corpus-'.length)); };
  for (const exposure of localExposures) {
    roots.add(exposure.rootId);
    for (const contact of exposure.contacts ?? []) remember(contact.materialId);
  }
  for (const { payload } of merged.exposures) {
    roots.add(payload.rootId);
    remember(payload.materialId);
  }
  // Equivalent passages on other pages have different text hashes.
  if (skill === 'reading') for (const group of quoteOverlaps) {
    if (group.some(id => seen.has(id))) for (const id of group) seen.add(id);
  }
  const admission = roots.size || skill === 'listening' && previousPreviewRoots.size
    ? await import('../core/spokenLongAdmission') : undefined;
  const knownRoots = admission?.qualifiedKnownRoots(roots, previous) ?? roots;
  const seenRoots = skill === 'listening' && admission ? admission.relatedListeningRoots(knownRoots) : knownRoots;
  const previewRoots = skill === 'listening' && admission ? admission.relatedListeningRoots(previousPreviewRoots) : previousPreviewRoots;
  const [packSeed, seed] = crypto.getRandomValues(new Uint32Array(2));
  if (selection && (selection.kinds.length || selection.materials.length)) {
    const { materials } = selection;
    const resources = practiceResources(profileId, () => practiceReading(profileId, maxWords, preferences?.reading, materials, online),
      { materials, extend: canExtendListening(preferences?.listening, maxSeconds) }, (await prepareListening())?.draw);
    const community = materials.filter(root => root.startsWith('community:'));
    if (community.length) {
      const imported = await importedPracticeLessons(profileId, skill);
      const available = new Set(imported.flatMap(lesson => lesson.materials.map(material => material.rootId)));
      if (community.some(root => !available.has(root))) return { downloadFailed: false };
      if (materials.length !== community.length) {
        for (const item of await practiceMaterials(profileId, skill, preferences, history, records, online, resources)) available.add(item.value);
        if (materials.some(root => !available.has(root))) return { downloadFailed: false };
      }
      const matches = imported.filter(lesson => practiceSelectionMatches(lesson, selection));
      const selected = matches.find(lesson => lesson.materials.length === community.length) ?? matches[0];
      return { lesson: selected ? await organize(authoredCommunityLesson(selected), [], selection.kinds) : undefined, downloadFailed: false };
    }
    const sentencesReady = skill === 'listening' && preferences?.listening === 'A1' && beginnerSentenceReady(history, records, profileId);
    if (materials.length) {
      // Starting a selection needs membership, not localized labels, groups or sorting.
      const available = new Set<string>();
      if (skill === 'reading') {
        const point = preferences?.reading ?? 'B2';
        if (point === 'A1') for (const source of sentenceSources) available.add(source.rootId);
        if (materials.some(root => !available.has(root))) {
          for (const record of (await resources.reading().catch(emptyIfUnavailable)).records) {
            if (selectableReading(record, maxWords, point)) available.add(record.rootId);
          }
        }
      } else {
        await listeningMaterials(resources, preferences?.listening, maxSeconds, online, sentencesReady, root => available.add(root), materials);
      }
      if (materials.some(root => !available.has(root))) return { downloadFailed: false };
    }
    for (let offset = 0; offset < Math.max(1, selection.kinds.length); offset++) {
      const kind = selection.kinds.length ? selection.kinds[(seed + offset) % selection.kinds.length] : undefined;
      const lesson = await selectedPractice({ ...selection, topics }, { preferences, online, skill, interests, maxWords, maxSeconds, seen, seenRoots, previewRoots, seed, sentencesReady }, resources, kind);
      if (lesson) return { lesson, downloadFailed: false };
    }
    return { downloadFailed: false };
  }
  let next: Lesson | undefined;
  const alignmentBanks: SpokenCorpus[] = [];
  let alignmentSeconds: number = maxSeconds, partial = false;
  const local = shortResources();
  const sentencesReady = skill === 'listening' && preferences?.listening === 'A1' && beginnerSentenceReady(history, records, profileId);
  const eligibleShort = (source: ShortGroup['sources'][number]) => source.audio.duration <= maxSeconds
    && !previewRoots.has(source.rootId) && !seenRoots.has(source.rootId);
  const drawShort = async (group: ShortGroup) => {
    if (!online && !await local.ready(group.group)) return;
    const available = group.sources.filter(source => eligibleShort(source)
      && (!topics.length || group.level === 'A1' || corpusInterestMatch(source.title + '\n' + source.text, topics)));
    return group.generate(available, seen, seed);
  };
  let preferredShort: ShortGroup | undefined;
  if (skill === 'listening' && (preferences?.listening === 'A2' || preferences?.listening === 'B1')) {
    const groups = await local.short(preferences.listening);
    preferredShort = groups.find(group => requestedFocus === 'choice' ? group.operation === focus?.operation : !requestedFocus && group.slot === seed % 12);
    if (preferredShort) next = await drawShort(preferredShort);
    if (preferredShort && requestedFocus === 'choice' && !next) return { downloadFailed: false };
  }

  const balanceTopics = !focus && !interests?.length;
  if (!next && skill === 'listening' && (preferences?.listening === 'A2' || preferences?.listening === 'B1')) {
    // A longer recording needs the catalogue. Start it alongside the installed-bank lookup.
    void loadRuntimeResources().catch(() => {});
  }
  const plan = !next && skill === 'listening' ? await prepareListening() : undefined;
  const draw = await plan?.draw;
  if (draw) {
    const result = await draw({
      profileId, point: preferences?.listening, maxSeconds, seed, packSeed, interests, topics, seen, seenRoots, previewRoots, focus,
      preferNew: freshReview || (!focus && seenRoots.size > 0), unfamiliar: unfamiliarGoals,
    });
    if (result) { next = result.lesson; alignmentSeconds = result.seconds; alignmentBanks.push(...result.banks); }
  }
  let downloadedFallback: Lesson | undefined;
  let downloadFailed = false;
  // Use eligible local text/audio before putting a new package download on the Start path.
  async function* sources() {
    yield undefined;
    if (allowSourceInstall && isCurrent() && canDownload(online) && (skill === 'listening' && preferences?.listening !== 'A1' || skill === 'reading' && !['A1', 'A2'].includes(preferences?.reading ?? 'B2'))) {
      const installedPacks = await installedSourcePacks(profileId, skill);
      if (!isCurrent()) return;
      const available = sourcePacks.filter(pack => pack.skill === skill && (!topics.length || topics.some(topic => topic === pack.topic)) && !installedPacks.has(pack.id) && (skill === 'listening' ? pack.minSeconds !== null && pack.minSeconds <= maxSeconds : pack.minWords !== null && pack.minWords <= maxWords));
      if (available.length) {
        const chosen = interests?.length ? available[packSeed % available.length]
          : topicPool(available, { seed: packSeed, group: pack => pack.topic }, 'download').pick!;
        if (plan?.starter && !focus && !alignmentBanks.length) {
          const start = await plan.starter();
          if (!isCurrent() || !canDownload(online)) return;
          const candidate = await start?.(chosen, profileId).catch(() => undefined);
          if (candidate) yield candidate;
        }
        if (!isCurrent() || !canDownload(online)) return;
        try { yield await installSourcePack(chosen, profileId); }
        catch { downloadFailed = true; }
        if (skill === 'listening') yield undefined;
      }
    }
  }
  for await (const source of sources()) {
    if (!isCurrent()) return { downloadFailed };
    if (next) break;
    if (skill === 'reading') {
      const polarityRequested = requestedFocus === 'choice' && focus?.operation === 'choice:stated-polarity';
      const sentencesAllowed = preferences?.reading === 'A1' && (!topics.length || topics.includes('daily-life'));
      const preferSentences = sentencesAllowed && (polarityRequested || !requestedFocus && seed % 2 === 1)
        && (!interests?.length || interests.includes('daily-life'));
      const drawSentences = async () => {
        const { sentencePolarityLesson } = await import('../core/beginnerListening');
        return sentencePolarityLesson(sentenceSources.filter(source => !previewRoots.has(source.rootId) && !seenRoots.has(source.rootId)), seen, seed, 'reading');
      };
      if (preferSentences) next = await drawSentences();
      if (!next && polarityRequested) return { downloadFailed };
      if (!next && (online || import.meta.env.PROD) && !source) {
        const excluded = freshReview || balanceTopics && !['A1', 'A2'].includes(preferences?.reading ?? 'B2')
          ? new Set([...previewRoots, ...seenRoots]) : previewRoots;
        next = await tryIndexedReading({ profileId, point: preferences?.reading, maxWords, seed, packSeed, seen, excluded, interests, topics, offline: !online,
          focus: requestedFocus, operation: requestedFocus ? focus?.operation : undefined });
        if (next && unfamiliarGoals.has(next.goalId) && next.materials.some(material => seenRoots.has(material.rootId))) next = undefined;
      }
      if (!next) {
        const [loaded, { corpusLesson, corpusMaterialRoot, filterCorpusPassages, filterCorpusRoots }] = await Promise.all([
          practiceReading(profileId, maxWords, preferences?.reading, [], online).catch(emptyIfUnavailable), import('../core/corpus'),
        ]);
        const corpus = filterCorpusPassages(loaded, (record, passage) => !previewRoots.has(corpusMaterialRoot(record, passage))
          && (!topics.length || corpusInterestMatch(record.title + '\n' + passage.text, topics)));
        const draw = balanceTopics && !['A1', 'A2'].includes(preferences?.reading ?? 'B2')
          ? { seed: packSeed, group: (await import('../data/materialTopics')).readingTopic } : undefined;
        if (freshReview || draw && seenRoots.size) next = corpusLesson(filterCorpusRoots(corpus, seenRoots), seen, seed, maxWords, preferences?.reading, interests, requestedFocus, requestedFocus ? focus?.operation : undefined, undefined, true, draw);
        next ??= corpusLesson(corpus, seen, seed, maxWords, preferences?.reading, interests, requestedFocus, requestedFocus ? focus?.operation : undefined, undefined, true, draw);
        if (next && unfamiliarGoals.has(next.goalId) && next.materials.some(material => seenRoots.has(material.rootId))) next = corpusLesson(filterCorpusRoots(corpus, seenRoots), seen, seed, maxWords, preferences?.reading, interests, ['explicit-person-description', 'claim-example-link', 'discourse-organization-in-context', 'register-audience-in-context', 'argument-boundaries-in-context', 'indirect-stance-in-context'].includes(next.goalId) ? 'matching' : 'choice', corpusOperation(next.materials[0].questions[0]));
        // The automatic operation may lack a second work. Try an exact completion pair on the same draw.
        if (!next && !focus && (!online || !topics.length) && !['A1', 'A2'].includes(preferences?.reading ?? 'B2')) {
          const completion = corpusLesson(corpus, seen, seed, maxWords, preferences?.reading, interests, 'completion', undefined, undefined, true, draw);
          if (completion?.materials.every(material => corpusOperation(material.questions[0]) === 'completion')) next = completion;
        }
        if (!next && !online && !focus && sentencesAllowed && !preferSentences) next = await drawSentences();
      }
    }
    else if (preferences?.listening === 'A1') {
      const drawWords = async () => online || await local.ready('ipa')
        ? wordListeningLesson(wordSources.filter(source => !previewRoots.has(`ipa-word-${source.word}`)), seen, seed) : undefined;
      const reviewWords = freshReview && focus.goalId === 'heard-word-recognition';
      if (reviewWords) next = await drawWords();
      if (!next && sentencesReady && (online || await local.ready('audio-beginner'))) {
        const { sentenceListeningLesson, sentencePolarityLesson, sentenceDescriptionLesson, sentenceMeaningLesson, sentenceNumericLesson } = await import('../core/beginnerListening');
        const available = sentenceSources.filter(eligibleShort);
        const numericKinds = ['count', 'time'] as const;
        const numericKind = requestedFocus === 'choice' ? numericKinds.find(kind => focus?.operation === `choice:heard-${kind}`) : !requestedFocus ? numericKinds[seed % 11 - 6] : undefined;
        if (numericKind) {
          next = sentenceNumericLesson(numericSources[numericKind].filter(eligibleShort), seen, seed, numericKind);
          if (!next && requestedFocus === 'choice') return { downloadFailed };
        }
        const kinds = ['location', 'instruction', 'verification'] as const;
        const meaningKind = requestedFocus === 'choice' ? kinds.find(kind => focus?.operation === `choice:heard-${kind}`) : !requestedFocus ? kinds[seed % 7 - 2] : undefined;
        if (!next && meaningKind) {
          next = sentenceMeaningLesson(meaningSources[meaningKind].filter(eligibleShort), seen, seed, meaningKind);
          if (!next && requestedFocus === 'choice') return { downloadFailed };
        }
        const descriptionRequested = requestedFocus === 'choice' && focus?.operation === 'choice:heard-description';
        if (!next && (descriptionRequested || !requestedFocus && seed % 3 === 2)) next = sentenceDescriptionLesson(available, seen, seed);
        if (!next && !descriptionRequested && (requestedFocus === 'choice' || !requestedFocus && seed % 2 === 1)) next = sentencePolarityLesson(available, seen, seed);
        if (!next && requestedFocus !== 'choice') next = sentenceListeningLesson(available, seen, seed);
      }
      if (!next && !reviewWords && requestedFocus !== 'choice') next = await drawWords();
    } else {
      const first = source && 'prepare' in source ? source : undefined;
      const [loadedBanks, { spokenApplications, spokenCorpusLesson }, { qualifiedLongSeconds }] = await Promise.all([
        first ? [first.spoken] : loadSpokenCorpora(profileId), import('../core/spokenCorpus'), import('../core/spokenLongAdmission'),
      ]);
      alignmentBanks.push(...loadedBanks, ...(source?.spoken ? [source.spoken] : []));
      const installedBanks = topics.length ? loadedBanks.map(bank => ({ ...bank, records: bank.records.map(record => ({ ...record, clips: record.clips.filter(clip => corpusInterestMatch(record.title + '\n' + clip.text, topics)) })).filter(record => record.clips.length) })).filter(bank => bank.records.length) : loadedBanks;
      const qualifiedSeconds = qualifiedLongSeconds(installedBanks, preferences?.listening, maxSeconds);
      alignmentSeconds = qualifiedSeconds;
      const banks = (source?.spoken && !interests?.length ? [source.spoken] : installedBanks).map(bank => ({ ...bank, records: bank.records.filter(source => !previewRoots.has(source.rootId)) }));
      const packTopics = balanceTopics && banks.length > 1
        ? new Map(sourcePacks.filter(pack => pack.skill === 'listening').map(pack => [pack.sha256, pack.topic])) : undefined;
      const preferNewWorks = freshReview || (!focus && seenRoots.size > 0);
      for (const freshOnly of preferNewWorks ? [true, false] : [false]) {
        const applicationBanks = installedBanks.map(other => ({ ...other, records: other.records.filter(record => !previewRoots.has(record.rootId) && (!freshOnly || !seenRoots.has(record.rootId))) }));
        const candidates = freshOnly ? banks.map(bank => ({ ...bank, records: bank.records.filter(source => !seenRoots.has(source.rootId)) })).filter(bank => bank.records.length) : banks;
        let start = packSeed;
        if (packTopics && candidates.length > 1) {
          const available = candidates.filter(bank => bank.records.some(record => record.clips.some(clip =>
            !clip.qualityFlags.length && !seen.has(clip.id) && clip.audio.duration <= qualifiedSeconds)));
          if (!available.length) continue;
          const { pick } = topicPool(available, { seed: packSeed, group: bank => packTopics.get(bank.communityPackageId!) ?? bank.communityPackageId! });
          start = candidates.indexOf(pick!);
        }
        const scan = spokenApplications();
        for (let offset = 0; offset < candidates.length; offset++) {
          const eligible = candidates[(start + offset) % candidates.length];
          let candidate = spokenCorpusLesson(eligible, seen, seed, qualifiedSeconds, preferences?.listening, interests, requestedFocus, requestedFocus ? focus?.operation : undefined, applicationBanks, true, scan);
          if (candidate && unfamiliarGoals.has(candidate.goalId) && candidate.materials.some(material => seenRoots.has(material.rootId))) {
            const unseen = { ...eligible, records: eligible.records.filter(record => !seenRoots.has(record.rootId)) };
            const unseenApplications = applicationBanks.map(other => ({ ...other, records: other.records.filter(record => !seenRoots.has(record.rootId)) }));
            candidate = spokenCorpusLesson(unseen, seen, seed, qualifiedSeconds, preferences?.listening, interests, ['claim-example-link', 'discourse-organization-in-context', 'register-audience-in-context', 'argument-boundaries-in-context', 'indirect-stance-in-context'].includes(candidate.goalId) ? 'matching' : 'choice', corpusOperation(candidate.materials[0].questions[0]), unseenApplications);
          }
          if (!candidate) continue;
          const preference = (lesson: Lesson) => corpusPreferenceScore(lesson.materials[0].title, lesson.materials[0].blocks.map(block => block.text).join('\n'), interests ?? [], seed, preferences?.listening, lesson.materials[0].audio?.duration);
          if (!next || preference(candidate) > preference(next)) next = candidate;
          if (focus && matchesFocus(candidate)) { next = candidate; break; }
          if (!focus && !interests?.length) { next = candidate; break; }
        }
        if (next) break;
      }
      if (first) {
        if (!isCurrent()) return { downloadFailed };
        if (next && await first.prepare(next).catch(() => false)) { partial = true; break; }
        // No pair, stale manifest or older Worker. Install the same archive normally.
        next = undefined;
        alignmentBanks.length = 0;
        continue;
      }
    }
    // Unrelated new tasks must not hide installed focused practice.
    if (source && next && focus && !matchesFocus(next)) {
      downloadedFallback = next;
      next = undefined;
      continue;
    }
    if (next) break;
  }
  // The rotation is a preference. When no installed long pair fits, try the
  // other local recordings without relaxing a directed review or a selection.
  if (!next && !online && !focus && skill === 'listening') {
    const groups = await local.short(preferences?.listening);
    for (let offset = 0; offset < groups.length; offset++) {
      const group = groups[(seed + offset) % groups.length];
      if (group === preferredShort || group.group === 'ipa' || group.group === 'audio-beginner' && !sentencesReady) continue;
      next = await drawShort(group);
      if (next) { alignmentBanks.length = 0; break; }
    }
  }
  if (downloadedFallback && (!next || !matchesFocus(next))) next = downloadedFallback;
  if (next && requestedFocus && focus?.operation && next.materials.some(material => corpusOperation(material.questions[0]) !== focus.operation)) next = undefined;
  if (!next) return { downloadFailed };
  const preferNew = next.materials.every(item => !seenRoots.has(item.rootId));
  let lesson = await organizePair(next, alignmentBanks, automaticQuestionKinds(seed), {
    point: preferences?.listening, interests, seconds: alignmentSeconds, seed, seen,
    retryBanks: () => partial ? [] : alignmentBanks.map(bank => ({ ...bank, records: bank.records
      .filter(record => !previewRoots.has(record.rootId) && (!preferNew || !seenRoots.has(record.rootId)))
      .map(record => ({ ...record, clips: record.clips.filter(clip => !topics.length || corpusInterestMatch(record.title + '\n' + clip.text, topics)) })) })),
  });
  if (!lesson && draw && !partial && next.skill === 'listening') {
    // A compact index may have returned only the banks for the failed operation.
    const other = await draw({
      profileId, point: preferences?.listening, maxSeconds, seed, packSeed, interests, topics, seen, seenRoots, previewRoots,
      focus: { kind: 'completion' }, preferNew, unfamiliar: unfamiliarGoals, selected: true,
    });
    if (other) lesson = await organize(other.lesson, other.banks, automaticQuestionKinds(seed));
  }
  const reason = lesson && focus && lesson.materials.every(material => material.questions.some(question => corpusOperation(question) === focus.operation))
    && (!freshReview || lesson.goalId === focus.goalId && lesson.targetLevel === focus.targetLevel
      && lesson.materials.every(material => !seenRoots.has(material.rootId))) ? focus.reason : undefined;
  return { lesson, reason, downloadFailed };
}
