import { expect, it, vi } from 'vitest';
const loaded = vi.hoisted(() => vi.fn());
vi.mock('../content/corpus/text-review-rules.json', async () => {
  loaded();
  return vi.importActual('../content/corpus/text-review-rules.json');
});
it('loads review rules only for listed roots and shares concurrent reads without bypassing holds', async () => {
  const { reviewedExcerpts } = await import('../src/data/corpus');
  expect(loaded).not.toHaveBeenCalled();
  const source = { rootId: 'wikipedia-article-000000000', sourceHash: '0'.repeat(64), originalText: 'Original sentence.' };
  const excerpts = [{ text: source.originalText }];
  expect(await Promise.all([reviewedExcerpts(source, excerpts), reviewedExcerpts(source, excerpts)])).toEqual([excerpts, excerpts]);
  expect(loaded).not.toHaveBeenCalled();
  const { default: rules } = await vi.importActual<{ default: typeof import('../content/corpus/text-review-rules.json') }>('../content/corpus/text-review-rules.json');
  expect(__LINGFERN_TEXT_REVIEW_ROOTS__).toEqual(rules.records.map(record => record.rootId));
  const held = rules.records.find(record => record.decision === 'withheld-text')!;
  const changed = rules.records.find(record => record.decision === 'accepted-text')!;
  expect(await Promise.all([held, changed].map(({ rootId }) => reviewedExcerpts({ ...source, rootId }, excerpts)))).toEqual([[], []]);
  expect(loaded).toHaveBeenCalledTimes(1);
  expect(await reviewedExcerpts({ ...source, rootId: held.rootId }, excerpts)).toEqual([]);
  expect(loaded).toHaveBeenCalledTimes(1);
});

it('withholds Orthodoxy, its Wikiquote copies and the specific David retelling chapter', async () => {
  const { reviewedExcerpts } = await import('../src/data/corpus');
  const source = { rootId: 'gutenberg-book-130', sourceHash: '0'.repeat(64) };
  const text = 'An ordinary sentence from the example work.';
  expect(await reviewedExcerpts(source, [{ text }])).toEqual([]);
  const quotes = [130, 131].map(id => ({ text, quoteProvenance: { rightsEvidence: { workId: `gutenberg-${id}` } } }));
  expect(await reviewedExcerpts({ ...source, rootId: 'wikiquote-page-1' }, quotes)).toEqual([quotes[1]]);
  const clips = ['8506-293168-0003', '8506-293169-0003'].map(id => ({ text, audioSourceId: `librispeech-${id}` }));
  expect(await reviewedExcerpts({ ...source, rootId: 'gutenberg-book-43585' }, clips)).toEqual([clips[1]]);
  expect(await reviewedExcerpts({ ...source, rootId: 'gutenberg-book-4540' }, [{ text }])).toEqual([{ text }]);
});

it.each([
  ['gutenberg-book-6933', 'fd432cd61ee7b163cb2990dc84085e46a458618caa4527334d8abb2666c841bd', '4857f1af2b719d3bcbc0bd37d4fbbebd41ae6f682d3ee2a33d51715c8d8703eb'],
  ['gutenberg-book-22775', 'bf73ffd490b9862f901035623d1fe08d7956beb799296b1361391261d489eb32', '473b7293a56ea7afa0120c876def66d9836ce4fd058dc936e2a3e9de603832ef'],
])('withholds only the reviewed recording from %s', async (rootId, held, kept) => {
  const { reviewedExcerpts } = await import('../src/data/corpus');
  const source = { rootId, sourceHash: '0'.repeat(64) };
  const clips = [held, kept].map(id => ({ id, text: 'Source excerpt.' }));
  expect(await reviewedExcerpts(source, clips)).toEqual([clips[1]]);
});
