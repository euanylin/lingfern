import { expect, it, vi } from 'vitest';
import { corpusSchema, storedCorpusSchema, validCorpusSource } from '../src/core/corpusSchema';
import { communityZip } from './fixtures/community-zip';
import { readFileSync } from 'node:fs';
const loaded = vi.hoisted(() => vi.fn());
vi.mock('../content/corpus/text-review-rules.json', async () => {
  loaded();
  return vi.importActual('../content/corpus/text-review-rules.json');
});
it('loads reviews by root or source and shares concurrent reads without bypassing holds', async () => {
  const { reviewedExcerpts } = await import('../src/data/corpus');
  expect(loaded).not.toHaveBeenCalled();
  const source = { rootId: 'wikipedia-article-000000000', sourceHash: '0'.repeat(64), originalText: 'Original sentence.' };
  const excerpts = [{ text: source.originalText }];
  expect(await Promise.all([reviewedExcerpts(source, excerpts), reviewedExcerpts(source, excerpts)])).toEqual([excerpts, excerpts]);
  expect(loaded).not.toHaveBeenCalled();
  const { default: rules } = await vi.importActual<{ default: typeof import('../content/corpus/text-review-rules.json') }>('../content/corpus/text-review-rules.json');
  expect(__LINGFERN_TEXT_REVIEW_KEYS__).toEqual(rules.records.flatMap(row => [row.rootId, row.articleSha256.slice(0, 8)]));
  const held = rules.records.find(record => record.decision === 'withheld-text')!;
  const changed = rules.records.find(record => record.decision === 'accepted-text')!;
  const relabelled = { ...source, rootId: 'wikipedia-article-999999999', sourceHash: held.articleSha256 };
  expect(await reviewedExcerpts(relabelled, excerpts)).toEqual([]);
  expect(await reviewedExcerpts({ ...relabelled, sourceHash: held.articleSha256.slice(0, 8) + '1'.repeat(56) }, excerpts)).toEqual(excerpts);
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
  const heldHash = 'ec525c93afddb05465bf6fa0af8f873078b8e42a2a24f9b999582994f054fdf2';
  expect(await reviewedExcerpts({ rootId: 'gutenberg-book-131', sourceHash: heldHash }, [{ text }])).toEqual([]);
  const quotes = [130, 131, '0130'].map(id => ({ text, quoteProvenance: { rightsEvidence: { workId: `gutenberg-${id}` } } }));
  expect(await reviewedExcerpts({ ...source, rootId: 'wikiquote-page-1' }, quotes)).toEqual([quotes[1]]);
  const copy = { text, quoteProvenance: { rightsEvidence: { workId: 'gutenberg-131', sourceHash: heldHash } } };
  expect(await reviewedExcerpts({ ...source, rootId: 'wikiquote-page-1' }, [copy])).toEqual([]);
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

it('binds Gutenberg book numbers and article identities to their download and licence', () => {
  const book = { id: 'gutenberg-130', rootId: 'gutenberg-book-130', originalUrl: 'https://www.gutenberg.org/ebooks/130',
    downloadUrl: 'https://www.gutenberg.org/cache/epub/130/pg130.txt', licenceUrl: 'https://www.gutenberg.org/policy/license.html' };
  const wiki = 'https://en.wikipedia.org/wiki/Example?oldid=482';
  const article = { id: 'wikipedia-321', rootId: 'wikipedia-article-321', originalUrl: wiki, downloadUrl: wiki,
    licenceUrl: 'https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use' };
  const voa = 'https://learningenglish.voanews.com/a/example/123.html';
  const broadcast = { id: 'voa-123', rootId: 'voa-article-123', originalUrl: voa, downloadUrl: voa,
    licenceUrl: 'https://learningenglish.voanews.com/p/6861.html' };
  for (const source of [book, article, broadcast]) {
    expect(validCorpusSource(source)).toBe(true);
    for (const change of [{ rootId: source.rootId + '1' }, { id: source.id + '1' },
      { originalUrl: source === article ? voa : wiki }, { downloadUrl: source === article ? voa : wiki },
      { licenceUrl: source === article ? book.licenceUrl : article.licenceUrl }])
      expect(validCorpusSource({ ...source, ...change })).toBe(false);
  }
  for (const url of [book.downloadUrl.replace('/130/', '/131/'), book.downloadUrl.replace('pg130', 'pg131')])
    expect(validCorpusSource({ ...book, downloadUrl: url })).toBe(false);
  const other = voa.replace('/123.', '/124.');
  expect(validCorpusSource({ ...broadcast, originalUrl: other, downloadUrl: other })).toBe(false);
  const index = JSON.parse(readFileSync('content/corpus/cloud-listening-sources.json', 'utf8'));
  const volume = index.sources.find((row: { bookId: string }) => row.bookId === '2150');
  const poe = { ...book, id: 'gutenberg-2150', rootId: volume.rootId, sourceHash: volume.sourceHash,
    originalUrl: 'https://www.gutenberg.org/ebooks/2150', downloadUrl: volume.sourceUrl };
  expect(validCorpusSource(poe)).toBe(true);
  expect(validCorpusSource({ ...poe, sourceHash: '0'.repeat(64) })).toBe(false);
});

it('rejects a relabelled work on import and keeps valid neighbours available in stored banks', async () => {
  const { inspectCommunityPack } = await import('../src/data/communityPack');
  const { reviewedReading } = await import('../src/data/corpus');
  const book = JSON.parse(readFileSync('public/corpus/gutenberg.json', 'utf8')).records[0];
  const forged = { ...book, id: 'gutenberg-130', rootId: 'wikipedia-article-9999999',
    originalUrl: 'https://www.gutenberg.org/ebooks/130', downloadUrl: 'https://www.gutenberg.org/cache/epub/130/pg130.txt' };
  const bytes = (data: unknown) => new TextEncoder().encode(JSON.stringify(data));
  const corpus = { version: 1, records: [forged], failures: [] };
  const zip = communityZip({ 'lessons.json': bytes([]), 'corpus.json': bytes(corpus), 'sources.json': bytes([{
    id: forged.id, title: forged.title, author: forged.authors.join(', '), license: forged.licence, attribution: forged.attribution, sourceUrl: forged.originalUrl,
  }]) }, 'synthetic-source', 'B2', 0);
  await expect(inspectCommunityPack(zip)).rejects.toThrow('COMMUNITY_SOURCE');
  expect(corpusSchema.safeParse(corpus).success).toBe(false);
  const stored = storedCorpusSchema.parse({ ...corpus, records: [forged, book] });
  expect((await reviewedReading(stored.records)).map(row => row.id)).toEqual([book.id]);
  expect(stored.records).toHaveLength(2);
});
