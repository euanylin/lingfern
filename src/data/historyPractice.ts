import { corpusLesson, corpusMaterialRoot, restorationWords } from '../core/corpus';
import { spokenCorpusLesson } from '../core/spokenCorpus';
import { maxQualifiedSpokenSeconds } from '../core/spokenLongAdmission';
import type { CorpusQuestionKind, Lesson } from '../shared/content';
import { loadReadingCorpus, loadSpokenCorpora } from './corpus';
import { withReadingDraw } from './readingIndex';
import type { CompletionSummary } from './progress';

type Summary = CompletionSummary['payload'];
type Excerpt = { text: string; language?: Parameters<typeof restorationWords>[1] };

// Old single-question records do not contain a lesson. Match the gap against
// the reviewed excerpt, never against the learner's (possibly wrong) answer.
function gapSeed(excerpt: Excerpt, prompt: string | undefined, beginner = false) {
  const sentence = prompt?.split('\n').slice(1).join('\n');
  if (!sentence?.includes('________')) return 0;
  const [left, right] = sentence.split('________');
  const { text, language } = excerpt;
  let seed = 0;
  for (const { word, index } of restorationWords(text, language, beginner)) {
    if (text.slice(0, index).endsWith(left) && text.slice(index + word.length).startsWith(right)) return seed;
    seed++;
  }
  return 0;
}

const kinds = new Map<string, CorpusQuestionKind>([
  ['restore', 'completion'], ['sequence', 'sequence'], ['years', 'table'], ['meaning', 'evidence'],
]);
const excerptPrefix = (id: string) => /^corpus-([a-f0-9]{16,64})-/.exec(id)?.[1];

// Start a separate practice on the identified excerpt. Only a verified sync
// snapshot can restore the full original exercise and its submitted records.
export async function historyLesson(profileId: string, value: Summary, prompt: string | undefined, related: CompletionSummary[]): Promise<Lesson | undefined> {
  const { rootId, level, questionId } = value;
  const prefix = excerptPrefix(questionId);
  if (!prefix || value.mode === 'check') return;
  const focus = kinds.get(questionId.split('-').at(-1)!);
  // Prefer the other excerpt of the same exercise if both are installed.
  const peers = related.map(row => row.payload).filter(item => item.sessionId === value.sessionId
    && item.contentHash === value.contentHash && item.skill === value.skill && item.rootId !== rootId);
  const paired = (root: string, id: string) => peers.some(item => {
    const part = excerptPrefix(item.questionId);
    return part && item.rootId === root && id.startsWith(part);
  });
  const seen = new Set<string>();
  // A complete pair can be reconstructed from just its owners. Keep the original
  // all-source fallback when the companion is absent or unsuitable for the operation.
  const roots = [...new Set([rootId, ...peers.map(item => item.rootId)])];
  const pairedDraw = import.meta.env.PROD && roots.length > 1 && roots.length <= 12;
  let lesson: Lesson | undefined;
  if (value.skill === 'listening') {
    const generateFrom = (banks: Awaited<ReturnType<typeof loadSpokenCorpora>>, pairOnly: boolean) => {
      const matches = banks.flatMap(bank => bank.records.filter(source => source.rootId === rootId)
        .flatMap(source => source.clips.filter(clip => clip.id.startsWith(prefix)).map(clip => ({ bank, source, clip }))));
      if (matches.length !== 1) return;
      const { bank, source, clip } = matches[0];
      const primary = { ...bank, records: [{ ...source, clips: [clip] }] };
      const seed = gapSeed(clip, prompt);
      const partners = peers.length ? banks.map(bank => ({ ...bank, records: bank.records.map(source => ({ ...source,
        clips: source.clips.filter(clip => paired(source.rootId, clip.id)),
      })).filter(source => source.clips.length) })).filter(bank => bank.records.length) : [];
      const generate = (other: typeof banks) => spokenCorpusLesson(primary, seen, seed, maxQualifiedSpokenSeconds, level, [], focus, undefined, other, false);
      return (partners.length ? generate(partners) : undefined) ?? (pairOnly ? undefined : generate(banks));
    };
    if (pairedDraw) {
      const { selectedSpokenBanks } = await import('./spokenCorpora');
      const banks = await selectedSpokenBanks(profileId, roots, false);
      if (banks) lesson = generateFrom(banks, true);
    }
    lesson ??= generateFrom(await loadSpokenCorpora(profileId), false);
  } else {
    const generateFrom = (corpus: Awaited<ReturnType<typeof loadReadingCorpus>>, pairOnly: boolean) => {
      const matches = corpus.records.flatMap(source => source.passages.filter(passage =>
        passage.id.startsWith(prefix) && corpusMaterialRoot(source, passage) === rootId).map(passage => ({ source, passage })));
      if (matches.length !== 1) return;
      const { source, passage } = matches[0];
      const primary = { ...corpus, records: [{ ...source, passages: [passage] }] };
      const seed = gapSeed(passage, prompt, level === 'A1' || level === 'A2');
      const partners = peers.length ? corpus.records.map(source => ({ ...source,
        passages: source.passages.filter(passage => paired(corpusMaterialRoot(source, passage), passage.id)),
      })).filter(source => source.passages.length) : [];
      const generate = (records: typeof corpus.records) => corpusLesson(primary, seen, seed, 700, level, [], focus, undefined, { ...corpus, records }, false);
      return (partners.length ? generate(partners) : undefined) ?? (pairOnly ? undefined : generate(corpus.records));
    };
    if (pairedDraw && level !== 'A1' && level !== 'A2') {
      const books = await withReadingDraw((manifest, draw) => draw.selectedBooks(manifest, profileId, 700, roots, navigator.onLine));
      if (books && roots.every(root => books.records.some(record => record.rootId === root))) lesson = generateFrom(books, true);
    }
    lesson ??= generateFrom(await loadReadingCorpus(profileId), false);
  }
  const first = lesson?.materials[0];
  if (first?.rootId === rootId && first.id.startsWith('corpus-' + prefix)) return lesson;
}
