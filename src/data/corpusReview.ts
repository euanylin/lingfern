import type { z } from 'zod';
import { corpusMaterialRoot, type Corpus, type corpusLanguageSchema } from '../core/corpusSchema';
import { admittedLongClip, qualifiedSourceReviews } from '../core/spokenLongAdmission';

type TextReview = typeof import('../../content/corpus/text-review-rules.json')['records'][number];
let reviews: Promise<Map<string, TextReview>> | undefined;
const localReviews = new Map<string, TextReview>(qualifiedSourceReviews.map(record => [record.rootId, record]));
const verifiedExclusions = new WeakMap<TextReview, string>();
if (localReviews.size !== qualifiedSourceReviews.length) throw new Error('CORPUS_REVIEW_CONFLICT');
// Unbundled audit tools always use the full table. The build derives the filter from that exact file.
const reviewedIds = typeof __LINGFERN_TEXT_REVIEW_ROOTS__ === 'undefined' ? undefined : new Set(__LINGFERN_TEXT_REVIEW_ROOTS__);
export function loadReviews(sources: readonly { rootId: string }[]) {
  if (reviewedIds && !sources.some(source => reviewedIds.has(source.rootId))) return localReviews;
  return reviews ??= import('../../content/corpus/text-review-rules.json')
  .then(({ default: rules }) => {
    const records = [...rules.records, ...qualifiedSourceReviews];
    if (new Set(records.map(record => record.rootId)).size !== records.length) throw new Error('CORPUS_REVIEW_CONFLICT');
    return new Map(records.map(record => [record.rootId, record]));
  })
  .catch(error => { reviews = undefined; throw error; });
}
export const textDigest = async (text: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map(value => value.toString(16).padStart(2, '0')).join('');
// Apply later editorial holds to new starts without rewriting published packs or saved lessons.
const orthodoxyRoot = 'gutenberg-book-130';
const heldListeningClips = new Map([
  ['gutenberg-book-6933', 'fd432cd61ee7b163cb2990dc84085e46a458618caa4527334d8abb2666c841bd'],
  ['gutenberg-book-22775', 'bf73ffd490b9862f901035623d1fe08d7956beb799296b1361391261d489eb32'],
]);
export async function reviewedExcerpts<T extends { id?: string; text: string; language?: z.infer<typeof corpusLanguageSchema>; audioSourceId?: string; quoteProvenance?: { rightsEvidence: { workId: string } } }>(source: Pick<Corpus['records'][number], 'rootId' | 'sourceHash' | 'originalText'>, excerpts: T[]): Promise<T[]> {
  if (source.rootId === orthodoxyRoot) return [];
  if (source.rootId === 'gutenberg-book-43585') excerpts = excerpts.filter(excerpt => !excerpt.audioSourceId?.startsWith('librispeech-8506-293168-'));
  const held = heldListeningClips.get(source.rootId);
  if (held) excerpts = excerpts.filter(excerpt => excerpt.id !== held);
  if (excerpts.some(excerpt => excerpt.quoteProvenance)) excerpts = excerpts.filter(excerpt => corpusMaterialRoot(source, excerpt) !== orthodoxyRoot);
  const review = (await loadReviews([source])).get(source.rootId);
  if (!review) {
    const originalHash = source.originalText && excerpts.some(excerpt => admittedLongClip(excerpt)) ? await textDigest(source.originalText) : undefined;
    return excerpts.filter(excerpt => {
      const admitted = admittedLongClip(excerpt);
      if (!admitted) return true;
      // Keep new window reviews scene-bound without replacing earlier short-bank evidence.
      return !('spokenTranscript' in admitted) && admitted.rootId === source.rootId && admitted.sourceHash === source.sourceHash
        && !!source.originalText && originalHash === admitted.originalTextSha256
        && source.originalText.slice(admitted.originalWindow[0], admitted.originalWindow[1]) === excerpt.text;
    });
  }
  if (review.decision === 'withheld-text' || source.sourceHash !== review.articleSha256 || !source.originalText) return [];
  const original = source.originalText;
  if (await textDigest(original) !== review.textSha256) return [];
  const spans = review.excludedSpans;
  if (spans.length) {
    // Only memoize the public rules. Every installed copy still has to match the full text.
    const signature = review.textSha256 + JSON.stringify(spans);
    if (verifiedExclusions.get(review) !== signature) {
      if ((await Promise.all(spans.map(async span => span.start < 0 || span.end <= span.start || span.end > original.length || await textDigest(original.slice(span.start, span.end)) !== span.sha256))).some(Boolean)) return [];
      verifiedExclusions.set(review, signature);
    }
  }
  const targets = new Set(('excludedTargets' in review ? review.excludedTargets ?? [] : []).map(word => word.toLowerCase()));
  return excerpts.filter(excerpt => {
    const admitted = admittedLongClip(excerpt);
    if (admitted && 'spokenTranscript' in admitted && admitted.spokenTranscript) {
      // Retain recorded headings/captions and all holds on the bound written source.
      return admitted.rootId === source.rootId && admitted.sourceHash === source.sourceHash
        && admitted.originalTextSha256 === review.textSha256 && admitted.spokenTranscript.sourceRanges.length > 0
        && admitted.spokenTranscript.sourceRanges.every(range => Number.isSafeInteger(range.start) && Number.isSafeInteger(range.end)
          && range.start >= 0 && range.end > range.start && range.end <= original.length
          && original.slice(range.start, range.end) === range.text
          && !spans.some(span => range.start < span.end && range.end > span.start));
    }
    let start = original.indexOf(excerpt.text);
    if (!excerpt.text || start < 0) return false;
    while (start >= 0) {
      if (spans.some(span => start < span.end && start + excerpt.text.length > span.start)) return false;
      start = original.indexOf(excerpt.text, start + 1);
    }
    return true;
  }).map(excerpt => !targets.size || !excerpt.language ? excerpt : { ...excerpt, language: { ...excerpt.language,
    tokens: excerpt.language.tokens.filter(token => !targets.has(excerpt.text.slice(token.start, token.end).toLowerCase())) } });
}
