import retainedListening from '../../content/corpus/retained-listening-packs.json';
import meaningScopes from '../../content/corpus/beginner-meaning-scopes.json';
import shortReading from '../../content/corpus/short-reading-scopes.json';
import { corpusCanFocus, corpusLesson, corpusMaterialRoot, corpusVerification, maxCorpusWords, readingFocusCycle, readingQuoteText, restorationWords, type Corpus } from '../core/corpus';
import { corpusOperation, startingBounds } from '../core/corpusPractice';
import { matchesSavedPrompt, matchesShortGap, restorationSentence } from '../core/corpusSegments';
import { listeningComparisons, spokenApplications, spokenCorpusLesson } from '../core/spokenCorpus';
import { matchingRecordingEdition, type SpokenCorpus } from '../core/spokenSchema';
import { maxQualifiedSpokenSeconds } from '../core/spokenLongAdmission';
import type { SentenceGap } from '../core/beginnerListening';
import type { CorpusQuestionKind, Lesson } from '../shared/content';
import { loadReadingCorpus, loadSpokenCorpora, reviewedReading } from './corpus';
import { withReadingDraw } from './readingIndex';
import { runtimeResources } from './runtimeResources';
import type { CompletionSummary, SubmittedAnswer } from './progress';

type Summary = CompletionSummary['payload'];
type Prompt = Partial<Pick<SubmittedAnswer, 'prompt' | 'recordId' | 'sessionId' | 'contentHash' | 'rootId' | 'questionId'>>;
type Excerpt = Corpus['records'][number]['passages'][number] | SpokenCorpus['records'][number]['clips'][number];

// Old single-question records do not contain a lesson. Match the gap against
// the reviewed excerpt, never against the learner's (possibly wrong) answer.
function savedGap(excerpt: Excerpt, prompt: string | undefined, rootId: string) {
  const sentence = prompt?.split('\n').slice(1).join('\n');
  if (!sentence?.includes('________')) return;
  const [left, right] = sentence.split('________');
  const cue = prompt?.match(/^Use match \d+ of \d+\b/)?.[0];
  const { text, language } = excerpt;
  const beginner = 'startingPoints' in excerpt && !!excerpt.startingPoints;
  let seed: number | undefined, fragment: number | undefined, count = 0;
  for (const { word, index } of restorationWords(text, language, beginner, rootId)) {
    const end = index + word.length;
    if (seed === undefined && index >= left.length && text.startsWith(left, index - left.length) && text.startsWith(right, end)) {
      // Prefer an exact sentence. Some older prompts kept only the words around the gap.
      const matches = (legacy: boolean) => {
        const found = restorationSentence(text, { start: index, end }, 'audio' in excerpt, legacy);
        return found?.gap === sentence && (!cue || found.cue === cue + '. ');
      };
      if (matches(false) || matches(true)) seed = count;
      else if (!cue) fragment ??= count;
    }
    count++;
  }
  seed ??= fragment;
  if (seed !== undefined) return { seed, count };
}

// The second excerpt uses the next seed. Only try seeds that preserve the selected gap.
function gapSeed(first: ReturnType<typeof savedGap>, second?: ReturnType<typeof savedGap>) {
  if (!first) return second ? (second.seed + second.count - 1) % second.count : 0;
  if (second) {
    for (let i = 0, seed = first.seed; i < second.count; i++, seed += first.count) {
      if ((seed + 1) % second.count === second.seed) return seed;
    }
  }
  return first.seed;
}

function verificationSeed(text: string, prompt: string, other?: string, pairedPrompt?: string) {
  const seeds = [0, 1, 2, 3].filter(seed => corpusVerification(text, seed)?.prompt === prompt);
  if (other && pairedPrompt) return seeds.find(seed => corpusVerification(other, seed + 1)?.prompt === pairedPrompt) ?? seeds[0] ?? 0;
  return seeds[0] ?? 0;
}

const kinds = new Map<string, CorpusQuestionKind>([
  ['restore', 'completion'], ['sequence', 'sequence'], ['years', 'table'], ['table', 'table'],
  ['meaning', 'evidence'], ['evidence', 'evidence'], ['qualify', 'evidence'], ['cond', 'evidence'],
  ['eval', 'evidence'], ['assign', 'evidence'], ['conc', 'evidence'],
  ['speakers', 'matching'], ['sources', 'matching'], ['rooms', 'matching'], ['people', 'matching'], ['role', 'matching'], ['request', 'matching'],
  ['ind', 'matching'], ['arg', 'matching'], ['reg', 'matching'], ['org', 'matching'], ['cx', 'matching'],
  ['result', 'choice'], ['ref', 'choice'],
]);
function savedFocus(questionId: string, prompt?: string): { kind: CorpusQuestionKind; operation?: string } | undefined {
  const suffix = questionId.split('-').at(-1)!;
  const choice = prompt ? corpusOperation({ prompt }) : undefined;
  const kind = choice ? 'choice' : kinds.get(suffix);
  if (!kind) return;
  return { kind, operation: kind === 'choice' ? choice : prompt ? corpusOperation({ kind, prompt }) : undefined };
}

const excerptPrefix = (id: string) => /^corpus-([a-f0-9]{16,64})-/.exec(id)?.[1];

// A reviewed count task uses a shorter excerpt with its own material hash.
function sourcePrefix(row: Summary) {
  const prefix = excerptPrefix(row.questionId);
  return prefix && row.skill === 'reading' && row.questionId.endsWith('-count')
    ? meaningScopes.quantity.find(scope => scope.rootId === row.rootId && scope.materialSha256 === prefix)?.passageId ?? prefix : prefix;
}

const readingLimits = [...new Set(Object.values(startingBounds).flatMap(bounds => bounds.words))].sort((a, b) => a - b);

function reviewLimit(excerpts: ReadonlyMap<string, string>) {
  // Short alternatives are reviewed only when their parent exceeds the word limit.
  let words = 0;
  for (const scope of shortReading.records) {
    const id = excerpts.get(scope.rootId);
    if (id && scope.sha256.startsWith(id)) words = Math.max(words, scope.words);
  }
  return words ? readingLimits.find(limit => limit >= words) ?? 700 : 700;
}

// Joined passages depend on the original word limit, which summaries omit.
async function restoreJoinedPassages(corpus: Corpus, excerpts: ReadonlyMap<string, string>) {
  const records = corpus.records.slice();
  for (const [root, prefix] of excerpts) {
    const index = records.findIndex(record => record.rootId === root);
    const source = records[index];
    if (!prefix || !source?.originalText || source.passages.some(passage => passage.id.startsWith(prefix))) continue;
    for (const limit of readingLimits) {
      if (limit <= 700) continue;
      const [reviewed] = await reviewedReading([source], limit);
      const matches = reviewed?.passages.filter(passage => passage.wordCount > 700 && passage.id.startsWith(prefix));
      if (!matches?.length) continue;
      records[index] = { ...source, passages: [...source.passages, ...matches] };
      break;
    }
  }
  return { ...corpus, records };
}

function readingMatches(corpus: Corpus, matches: (root: string, id: string) => boolean) {
  const found = corpus.records.flatMap(source => source.passages.filter(passage =>
    matches(corpusMaterialRoot(source, passage), passage.id)).map(passage => ({ source, passage })));
  if (found.length < 2) return found;
  // A quotation can reproduce an entire paragraph with the same ID and text.
  return found.filter(({ source, passage }) => !passage.quoteProvenance || !found.some(original =>
    !original.passage.quoteProvenance && original.source.rootId === corpusMaterialRoot(source, passage)
    && original.passage.id === passage.id && original.passage.text === passage.text));
}

function recordedClip(banks: SpokenCorpus[], rootId: string, prefix: string) {
  const matches = banks.flatMap(bank => bank.records.filter(source => source.rootId === rootId)
    .flatMap(source => source.clips.filter(clip => clip.id.startsWith(prefix)).map(clip => ({ bank, source, clip }))));
  if (matches.length === 1) return matches[0];
  if (matches.length > 1 && matches.every(({ bank }) => runtimeResources.sources.packs.some(pack =>
    pack.skill === 'listening' && pack.sha256 === bank.communityPackageId))) {
    // Reviewed copies can differ in their cache directory and the other clips in the pack.
    const copies = new Set(matches.map(({ bank, source, clip }) => {
      const audio = { ...clip.audio, src: clip.audio.src.replace('/audio/community-' + bank.communityPackageId + '/', '') };
      return JSON.stringify([{ ...source, clips: undefined }, { ...clip, audio }]);
    }));
    if (copies.size === 1) return matches[0];
  }
  if (matches.length !== 2) return;
  const pair = retainedListening.records.find(row => row.replacementSha256
    && matches.some(({ bank }) => bank.communityPackageId === row.sha256)
    && matches.some(({ bank }) => bank.communityPackageId === row.replacementSha256));
  if (!pair) return;
  const [old, current] = matches[0].bank.communityPackageId === pair.sha256 ? matches : [matches[1], matches[0]];
  if (old.source.id !== current.source.id || old.source.sourceHash !== current.source.sourceHash ||
    old.clip.id !== current.clip.id || old.clip.text !== current.clip.text || old.clip.audio.duration !== current.clip.audio.duration ||
    old.clip.segments.length !== current.clip.segments.length || !old.clip.segments.every((segment, index) => {
      const part = current.clip.segments[index];
      return segment.text === part.text && segment.start === part.start && segment.end === part.end &&
        segment.audioStart === part.audioStart && segment.audioEnd === part.audioEnd;
    })) return;
  if (matchingRecordingEdition(current.source, current.clip, false, old.clip.audio.sha256)
    && matchingRecordingEdition(old.source, old.clip, true, current.clip.audio.sha256)) return current;
}

// Built-in audio groups are not community packs. Match the generated question on its exact recording.
async function shortHistory(value: Summary, prompt: string | undefined, peers: Summary[], partner?: SentenceGap) {
  const point = value.level === 'B2' ? 'A1' : value.level;
  if (point !== 'A1' && point !== 'A2' && point !== 'B1') return;
  const prefix = excerptPrefix(value.questionId);
  const gap = prompt ? { rootId: value.rootId, prompt, partner } : undefined;
  // Other recordings remain usable if the optional audio module is unavailable.
  const groups = await import('../core/spokenShort').then(module => module.shortSources(point, gap)).catch(() => []);
  const seen = new Set<string>();
  for (const group of groups) {
    if ((group.kind === 'completion') !== value.questionId.endsWith('-restore')) continue;
    const key = (source: typeof group.sources[number]) =>
      'sha256' in source.audio ? source.audio.sha256 : 'sha256' in source ? source.sha256 : undefined;
    const index = group.sources.findIndex(source => source.rootId === value.rootId && key(source) === prefix);
    const target = group.sources[index];
    if (!target) continue;
    for (const [i, other] of group.sources.entries()) {
      if (other.rootId === target.rootId) continue;
      if (peers.length && !peers.some(peer => peer.rootId === other.rootId && key(other) === excerptPrefix(peer.questionId))) continue;
      const lesson = group.generate(i < index ? [other, target] : [target, other], seen, 0);
      if (lesson?.targetLevel !== value.level) continue;
      const item = lesson.materials.find(material => material.rootId === value.rootId && material.questions[0].id === value.questionId);
      if (!item || prompt && !matchesSavedPrompt(item.questions[0].prompt, prompt)) continue;
      if (peers.length && !lesson.materials.some(material => peers.some(peer =>
        peer.rootId === material.rootId && peer.questionId === material.questions[0].id))) continue;
      return lesson;
    }
  }
}

// These A1 reading questions use a recording hash, but the lesson itself has no audio.
async function polarityHistory(value: Summary, prompt: string | undefined, peers: Summary[], otherPrompt?: string) {
  if (peers.length > 1 || [value, ...peers].some(row => row.skill !== 'reading' || row.level !== 'A1'
    || row.goalId !== 'stated-polarity-verification' || !row.questionId.endsWith('-rpol'))) return;
  const [{ sentencePolarityLesson }, { default: sources }] = await Promise.all([
    import('../core/beginnerListening'), import('../../public/audio/a1-sentences/SENTENCES.json'),
  ]);
  const [peer] = peers;
  const seen = new Set<string>();
  for (const other of sources) {
    if (other.rootId === value.rootId || peer && other.rootId !== peer.rootId) continue;
    const pair = sources.filter(source => source.rootId === value.rootId || source.rootId === other.rootId);
    if (pair.length !== 2) continue;
    // For each reviewed pair the ordered draws cycle over 1, 2 or 3 statements.
    // The first three seed bits also determine the order and prompt polarity.
    for (let seed = 0; seed < 24; seed++) {
      const lesson = sentencePolarityLesson(pair, seen, seed, 'reading');
      const matches = (row: Summary, saved?: string) => lesson?.materials.some(({ rootId, questions: [q] }) =>
        rootId === row.rootId && q.id === row.questionId && (!saved || q.prompt === saved));
      if (matches(value, prompt) && (!peer || matches(peer, otherPrompt))) return lesson;
    }
  }
}

const supplemental = /^corpus-[a-f0-9]{33}-(?:extra-\d+-\d+(?:-choice)?|meaning-\d+-\d+-\d+|(?:dates|order)-\d+-\d+)$/;

type ReplayGroup = { responses: ReadonlyMap<string, string | undefined>; banks?: SpokenCorpus[] };

async function replayGroup(profileId: string, value: Summary, group: Summary[], saved: (item: Summary) => string | undefined) {
  const anchors = new Map<string, Summary>();
  // An original task identifies the operation. A response still has the full excerpt ID.
  const priority = (id: string) => supplemental.test(id) ? 0 : id.endsWith('-response') ? 1 : 2;
  for (const row of group) {
    const previous = anchors.get(row.rootId);
    if (!previous || priority(row.questionId) > priority(previous.questionId)) anchors.set(row.rootId, row);
  }
  if (anchors.size > 2) return;
  const pair = [...anchors.values()];
  const { organizePractice } = await import('../core/practiceOrganization');
  const prompts = new Map<string, string | undefined>();
  for (const item of group) if (!prompts.get(item.questionId)) prompts.set(item.questionId, saved(item));
  const responses = new Map([...prompts].filter(([id]) => id.endsWith('-response')));
  // Try the original pair in either teaching order. A single source needs a new partner.
  for (const lead of pair) {
    const other = lead === pair[0] ? pair[1] : pair[0], text = other && saved(other);
    const partner = text ? { rootId: other.rootId, prompt: text } : undefined;
    const context: ReplayGroup = { responses };
    const raw = await replay(profileId, lead, saved(lead), other ? [other] : [], partner, context);
    if (!raw || raw.goalId !== value.goalId || raw.targetLevel !== value.level) continue;
    // With just one surviving source, retain the new partner's first question.
    if (!other) for (const material of raw.materials) {
      if (material.rootId !== lead.rootId) prompts.set(material.questions[0].id, undefined);
    }
    let lesson: Lesson;
    // Apply the same two-row C1 comparisons as the original draw before checking listening timing.
    const candidate = raw.skill === 'listening' ? listeningComparisons(raw, raw.generation?.seed ?? 0) : raw;
    try { lesson = organizePractice(candidate, context.banks, [], prompts); }
    catch (error) {
      if (error instanceof Error && ['NO_USABLE_CONTENT', 'NO_USABLE_QUESTIONS'].includes(error.message)) continue;
      throw error;
    }
    if (group.every(item => matchesQuestion(lesson, item, saved(item)))) return lesson;
    // Short older lessons could include a response beyond today's question budget.
    if (responses.size && raw.materials.every(m => m.questions.every(q => prompts.has(q.id)))
      && group.every(item => matchesQuestion(raw, item, saved(item)))) return raw;
  }
}

function matchesQuestion(lesson: Lesson | undefined, row: Summary, text?: string) {
  return lesson?.materials.some(material => material.rootId === row.rootId &&
    material.questions.some(q => {
      if (q.id !== row.questionId) return false;
      if (!text || matchesSavedPrompt(q.prompt, text)) return true;
      if (!q.id.endsWith('-restore') || !('kind' in q) || q.kind !== 'completion') return false;
      const block = material.blocks.find(item => item.id === q.blockId);
      return !!block && matchesShortGap(block.text, q.prompt, text, q.answer, q.evidence);
    }));
}

// Start a separate practice on the identified excerpt. Only a verified sync
// snapshot can restore the full original exercise and its submitted records.
export async function historyLesson(profileId: string, value: Summary, prompt: string | undefined, related: CompletionSummary[],
  answers?: ReadonlyMap<string, Prompt>): Promise<Lesson | undefined> {
  if (value.mode === 'check') return;
  const rows = [value], copies: Summary[] = [];
  for (const { payload: item } of related) {
    if (item.recordId === value.recordId || item.contentHash !== value.contentHash || item.skill !== value.skill
      || item.mode !== value.mode || item.goalId !== value.goalId || item.level !== value.level) continue;
    if (item.sessionId === value.sessionId) rows.push(item);
    else if (answers?.size) copies.push(item);
  }
  const saved = (item: Summary) => item.recordId === value.recordId ? prompt : answers?.get(item.recordId)?.prompt;
  if (answers && copies.length && /^[a-f0-9]{64}$/.test(value.contentHash)) {
    // The hash covers the whole lesson. Repeated sessions may supply missing text,
    // but never introduce another question or override a surviving prompt.
    const missing = new Map(rows.filter(item => !saved(item)).map(item => [item.questionId, item]));
    const repeats = new Map<string, string | null>();
    for (const item of copies) {
      const target = missing.get(item.questionId);
      if (!target || item.recordId === target.recordId || item.rootId !== target.rootId) continue;
      const answer = answers.get(item.recordId);
      if (!answer || answer.recordId !== item.recordId || answer.sessionId !== item.sessionId || answer.contentHash !== item.contentHash
        || answer.rootId !== item.rootId || answer.questionId !== item.questionId || !answer.prompt?.trim()) continue;
      const prior = repeats.get(target.recordId);
      repeats.set(target.recordId, prior === undefined || prior === answer.prompt ? answer.prompt : null);
    }
    if ([...repeats.values()].some(Boolean)) {
      const recovered = (item: Summary) => saved(item) || repeats.get(item.recordId) || undefined;
      const lesson = await replayRows(profileId, rows, recovered);
      if (lesson?.skill === value.skill && lesson.goalId === value.goalId && lesson.targetLevel === value.level
        && rows.every(row => matchesQuestion(lesson, row, recovered(row)))) return lesson;
    }
  }
  return replayRows(profileId, rows, saved);
}

async function replayRows(profileId: string, rows: Summary[], saved: (item: Summary) => string | undefined) {
  const [value] = rows;
  const prompt = saved(value);
  if (rows.some(item => supplemental.test(item.questionId) || item.questionId.endsWith('-response'))) {
    const lesson = await replayGroup(profileId, value, rows, saved);
    if (lesson) return lesson;
  }
  const peers = rows.filter(item => item.rootId !== value.rootId);
  const peer = peers.length === 1 ? peers[0] : undefined;
  const otherPrompt = peer && saved(peer);
  if (value.questionId.endsWith('-rpol')) return polarityHistory(value, prompt, peers, otherPrompt);
  const first = await replay(profileId, value, prompt, peers, peer && otherPrompt ? { rootId: peer.rootId, prompt: otherPrompt } : undefined);
  if (!peer) return first;
  if (matchesQuestion(first, peer, otherPrompt) && matchesQuestion(first, value, prompt)) return first;
  // Some pairs only admit the original teaching order.
  const reversed = await replay(profileId, peer, otherPrompt, [value], prompt ? { rootId: value.rootId, prompt } : undefined);
  return matchesQuestion(reversed, peer, otherPrompt) && matchesQuestion(reversed, value, prompt) ? reversed : first;
}

async function replay(profileId: string, value: Summary, prompt: string | undefined, peers: Summary[], partner?: SentenceGap, group?: ReplayGroup) {
  const includeResponse = !!group?.responses.size;
  const { rootId, level, questionId } = value;
  const prefix = excerptPrefix(questionId);
  if (!prefix) return;
  const request = savedFocus(questionId, prompt);
  const focus = request?.kind, operation = request?.operation;
  const application = peers.length === 1 ? savedFocus(peers[0].questionId, partner?.prompt) : undefined;
  const targets = peers.map(item => ({ root: item.rootId, prefix: sourcePrefix(item) }));
  const paired = (root: string, id: string) => targets.some(item => item.root === root && item.prefix && id.startsWith(item.prefix));
  const seen = new Set<string>();
  // Try the original pair before loading the full collection.
  const roots = [...new Set([rootId, ...peers.map(item => item.rootId)])];
  const pairedDraw = import.meta.env.PROD && roots.length > 1 && roots.length <= 12;
  let lesson: Lesson | undefined;
  if (value.skill === 'listening') {
    const short = await shortHistory(value, prompt, peers, partner);
    if (short) return short;
    const generateFrom = (banks: SpokenCorpus[], pairOnly: boolean) => {
      const selected = recordedClip(banks, rootId, prefix);
      if (!selected) return;
      const { bank, source, clip } = selected;
      if (group) group.banks = banks;
      const primary = { ...bank, records: [{ ...source, clips: [clip] }] };
      const partners = peers.length ? banks.map(bank => ({ ...bank, records: bank.records.map(source => ({ ...source,
        clips: source.clips.filter(clip => paired(source.rootId, clip.id)),
      })).filter(source => source.clips.length) })).filter(bank => bank.records.length) : [];
      const otherClip = partner && partners[0]?.records[0]?.clips[0];
      const pairedGap = partner && otherClip && savedGap(otherClip, partner.prompt, partner.rootId);
      const seed = gapSeed(savedGap(clip, prompt, source.rootId), pairedGap);
      const applicationGap = otherClip && pairedGap ? { clip: otherClip, seed: pairedGap.seed } : undefined;
      const draw = (other: typeof banks, op?: string) =>
        spokenCorpusLesson(primary, seen, seed, maxQualifiedSpokenSeconds, level, [], focus, op, other, includeResponse,
          spokenApplications(undefined, applicationGap));
      const generate = (other: typeof banks) => draw(other, operation) ?? (operation ? draw(other) : undefined);
      return (partners.length ? generate(partners) : undefined) ?? (pairOnly ? undefined : generate(banks));
    };
    if (pairedDraw) {
      const { selectedSpokenBanks } = await import('./spokenCorpora');
      const banks = await selectedSpokenBanks(profileId, roots, false);
      if (banks) lesson = generateFrom(banks, true);
    }
    lesson ??= generateFrom(await loadSpokenCorpora(profileId), false);
  } else {
    const passagePrefix = sourcePrefix(value) ?? prefix;
    const excerpts = new Map(targets.map(item => [item.root, item.prefix ?? '']));
    excerpts.set(rootId, passagePrefix);
    const limit = reviewLimit(excerpts);
    const generateFrom = (corpus: Corpus, pairOnly: boolean) => {
      const matches = readingMatches(corpus, (root, id) => root === rootId && id.startsWith(passagePrefix));
      if (matches.length !== 1) return;
      const { source, passage } = matches[0];
      const primary = { ...corpus, records: [{ ...source, passages: [passage] }] };
      // Older summaries store the curriculum level, even for beginner passages labelled B2.
      const points = level === 'B2' && passage.startingPoints ? passage.startingPoints : [level];
      const partners = peers.length ? readingMatches(corpus, paired).map(({ source, passage }) => ({ ...source, passages: [passage] })) : [];
      const other = partners.length === 1 ? partners[0].passages[0] : undefined;
      const selectedGap = savedGap(passage, prompt, source.rootId);
      const pairedGap = other && savedGap(other, partner?.prompt, partners[0].rootId);
      const seed = prompt && questionId.endsWith('-verify')
        ? verificationSeed(passage.text, prompt, other?.text, partner?.prompt)
        : gapSeed(selectedGap, pairedGap);
      if (other && !passage.startingPoints && !other.startingPoints) {
        // Quotations can only be the second excerpt, whichever entry was opened.
        const swap = !!passage.quoteProvenance;
        const [first, second] = swap ? [other, passage] : [passage, other];
        if (first.quoteProvenance || first.id === second.id ||
          second.quoteProvenance && readingQuoteText(first.text) === readingQuoteText(second.text)) return;
        const lead = swap ? application : request, follow = swap ? request : application;
        const firstSeed = swap ? gapSeed(pairedGap, selectedGap) : seed;
        // A retired sequence or date table can still use the same reviewed passage.
        const replace = (lead?.kind === 'sequence' || lead?.kind === 'table') && !corpusCanFocus(first, firstSeed, level, lead.kind);
        const exact = { ...corpus, records: [primary.records[0], ...partners] };
        const plan = {
          count: 2, first: first.id, second: second.id, hasQuotes: false, balanceTopics: false,
          application: replace && second.quoteProvenance ? undefined : follow, requestApplication: () => !!second.quoteProvenance,
          // A revised word list can make the two recorded gaps impossible to draw with consecutive seeds.
          applicationGapSeed: follow?.kind === 'completion' ? (swap ? selectedGap : pairedGap)?.seed : undefined,
        };
        const draw = (value: number) => corpusLesson(exact, seen, value, maxCorpusWords, level, [],
          replace ? 'completion' : lead?.kind, replace ? undefined : lead?.operation, undefined, includeResponse, undefined, plan);
        const lesson = draw(firstSeed);
        // The alternate sequence rotation can put two named speakers in the saved order.
        if (lesson && lead?.kind === 'sequence' && group && lesson.materials.some(m =>
          m.questions.some(q => group.responses.get(q.id) && group.responses.get(q.id) !== q.prompt))) {
          return draw((firstSeed + 1) >>> 0) ?? lesson;
        }
        if (lesson || pairOnly || swap) return lesson;
      }
      if (passage.quoteProvenance) return;
      const generate = (records: typeof corpus.records) => {
        for (const point of points) {
          if (!passage.startingPoints) {
            const draw = (op?: string) => corpusLesson(primary, seen, seed, Math.max(700, passage.wordCount), point, [], focus, op, { ...corpus, records }, includeResponse);
            return draw(operation) ?? (operation ? draw() : undefined);
          }
          // Some beginner operations need an explicit target even on the exact passage.
          for (const [kind, operation] of readingFocusCycle(point)) {
            if (focus ? kind !== focus : kind !== 'choice' && kind !== 'matching') continue;
            if (!corpusCanFocus(passage, seed, point, kind, operation)) continue;
            const next = corpusLesson(primary, seen, seed, 700, point, [], kind, operation, { ...corpus, records }, includeResponse);
            if (next?.materials[0].questions[0].id === questionId) return next;
          }
        }
      };
      return (partners.length ? generate(partners) : undefined) ?? (pairOnly ? undefined : generate(corpus.records));
    };
    if (pairedDraw) {
      // Installed copies can restore the pair even when the browser reports a connection.
      for (const online of navigator.onLine ? [false, true] : [false]) {
        const books = await withReadingDraw((manifest, draw) => draw.selectedBooks(manifest, profileId, limit, roots, online, { point: level, excerpts }));
        if (!books) continue;
        lesson = generateFrom(await restoreJoinedPassages(books, excerpts), true);
        if (lesson) break;
      }
    }
    lesson ??= generateFrom(await restoreJoinedPassages(await loadReadingCorpus(profileId, limit), excerpts), false);
  }
  const first = lesson?.materials[0];
  if (first?.rootId === rootId && first.id.startsWith('corpus-' + prefix)) return lesson;
  const quote = lesson?.materials[1];
  if (lesson?.sourceId === 'wikiquote-corpus' && quote?.rootId === rootId) {
    if (quote.questions[0].id === questionId) return lesson;
    // A quotation must follow the first excerpt's new task on the same saved pair.
    if ((focus === 'sequence' || focus === 'table') && application?.kind === focus && quote.id.startsWith('corpus-' + prefix)
      && quote.questions[0].id === quote.id + '-restore') return lesson;
  }
}
