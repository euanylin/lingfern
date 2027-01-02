import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, writeFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import fc from 'fast-check';
import { checkCorpusOutputs, corpusShards, writeCorpusShards } from '../scripts/corpus-shards.mjs';

test('the prepared reading catalogue includes every packaged source in order', async () => {
  const expected = [];
  for (const family of ['gutenberg', 'voa', 'additional']) {
    const { records } = JSON.parse(await readFile('content/corpus/' + family + '.json', 'utf8'));
    for (const { id, title, authors, originalUrl } of records) expected.push({ id, title, authors, originalUrl });
  }
  assert.deepEqual(JSON.parse(await readFile('content/corpus/catalogue.json', 'utf8')), expected);
});

test('bounded shards conserve records, order and first-shard errors without splitting a source', () => {
  fc.assert(fc.property(fc.array(fc.integer({ min: 1, max: 200 }), { minLength: 1, maxLength: 320 }), sizes => {
    const records = sizes.map((size, id) => ({ id, text: '叶'.repeat(size) }));
    const corpus = { version: 1, records, failures: [{ url: 'https://example.com', error: 'held' }] };
    const shards = corpusShards(corpus, 2400);
    assert.deepEqual(shards.flatMap(text => JSON.parse(text).records), records);
    assert(shards.every(text => Buffer.byteLength(text) <= 2400 && JSON.parse(text).records.length <= 100));
    assert.deepEqual(JSON.parse(shards[0]).failures, corpus.failures);
    assert(shards.slice(1).every(text => !JSON.parse(text).failures.length));
  }));
  assert.equal(corpusShards({ version: 1, failures: [], records: Array.from({ length: 201 }, (_, id) => ({ id })) }).length, 3);
  assert.throws(() => corpusShards({ version: 1, records: [{ text: 'x'.repeat(3000) }] }, 2400), /CORPUS_SOURCE_TOO_LARGE/);
  assert.throws(() => corpusShards({ version: 1, records: [] }), /MISSING_CORPUS/);
});

test('shard limits include separators, escaping and the final newline', () => {
  const records = [{ text: '🌿”' }, { text: 'Text\n"quoted"' }];
  const corpus = { version: 1, records, failures: [{ url: 'https://example.org' }] };
  const bytes = JSON.stringify(corpus) + '\n';
  const limit = Buffer.byteLength(bytes);
  assert.deepEqual(corpusShards(corpus, limit), [bytes]);
  assert.deepEqual(corpusShards(corpus, limit - 1).map(text => JSON.parse(text)), [
    { ...corpus, records: records.slice(0, 1) },
    { ...corpus, records: records.slice(1), failures: [] },
  ]);
});

const article = (id, family = 'nasa') => ({ id: `${family}-${id}`, rootId: `${family}-article-${id}` });
const bank = (...records) => ({ version: 1, records, failures: [] });

test('only regenerated inert family shards are removed; invalid stale inputs cannot cause writes', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'lingfern-shards-'));
  try {
    const corpus = { version: 1, failures: [], records: Array.from({ length: 201 }, (_, id) => article(id)) };
    await writeFile(join(directory, 'original.txt'), 'retained source');
    await writeCorpusShards('additional', corpus, directory);
    assert.deepEqual(JSON.parse(await readFile(join(directory, 'additional-3.json'))).records, [article(200)]);
    await writeCorpusShards('additional', { ...corpus, records: [article(9)] }, directory);
    assert.deepEqual((await readdir(directory)).sort(), ['additional.json', 'original.txt']);
    await writeFile(join(directory, 'additional-4.json'), 'not a prepared corpus');
    const previous = await readFile(join(directory, 'additional.json'));
    await assert.rejects(writeCorpusShards('additional', corpus, directory));
    assert.deepEqual(await readFile(join(directory, 'additional.json')), previous);
    await assert.rejects(writeCorpusShards('../raw', corpus, directory), /INVALID_CORPUS_FAMILY/);
    assert.equal(await readFile(join(directory, 'original.txt'), 'utf8'), 'retained source');
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('a shard rebuild refuses ambiguous or unrelated files before replacing the first shard', async t => {
  const corpus = { version: 1, records: [article(1, 'voa')], failures: [] };
  for (const [name, data] of [
    ['voa-1.json', corpus],
    ['voa-2.json', { version: 1, records: [] }],
    ['voa-2.json', { ...corpus, failures: [{ error: 'independent review' }] }],
    ['voa.json', { draft: true }],
  ]) {
    const directory = await mkdtemp(join(tmpdir(), 'lingfern-shard-conflict-'));
    t.after(() => rm(directory, { recursive: true, force: true }));
    const first = join(directory, 'voa.json');
    await writeFile(first, JSON.stringify(corpus));
    await writeFile(join(directory, name), JSON.stringify(data));
    const previous = await readFile(first);
    await assert.rejects(writeCorpusShards('voa', { ...corpus, records: [article(2, 'voa')] }, directory), /CORPUS_STALE_OUTPUT/);
    assert.deepEqual(await readFile(first), previous);
    assert.deepEqual(JSON.parse(await readFile(join(directory, name))), data);
  }
});

test('archive layout changes preserve every reading family and refuse foreign records before writing', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'lingfern-corpus-family-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const sources = {
    gutenberg: [{ id: 'gutenberg-1', rootId: 'gutenberg-book-1' }],
    voa: [article(2, 'voa'), { id: 'lingfern-dialogue-test', rootId: 'lingfern-dialogue-test' }],
    additional: [article(3), article(4, 'noaa'), article(68924980278435, 'usgs'),
      article('10.3389-frym.2021.12345', 'frontiers'), article('10.1371-journal.pone.12345', 'plos')],
    'open-reading': [{ id: 'openstax-abc', rootId: 'openstax-book-abc' }, { id: 'bccampus-abc', rootId: 'bccampus-book-abc' }],
  };
  for (const [family, records] of Object.entries(sources)) {
    const first = join(directory, family + '.json'), second = join(directory, family + '-2.json');
    const legacy = JSON.stringify(bank(...records)) + '  ';
    const other = family === 'voa' ? sources.gutenberg[0] : sources.voa[0];
    for (const conflict of [other, { ...records[0], rootId: other.rootId }, null]) {
      const foreign = JSON.stringify(bank(...records, conflict));
      await writeFile(first, legacy);
      await writeFile(second, foreign);
      await assert.rejects(writeCorpusShards(family, bank(...records), directory), /CORPUS_STALE_OUTPUT/);
      assert.equal(await readFile(first, 'utf8'), legacy);
      assert.equal(await readFile(second, 'utf8'), foreign);
    }
    await writeFile(second, legacy);
    await assert.rejects(writeCorpusShards(family, bank(other), directory), /CORPUS_STALE_OUTPUT/);
    assert.equal(await readFile(first, 'utf8'), legacy);
    await writeCorpusShards(family, bank(...records), directory);
    assert.deepEqual(JSON.parse(await readFile(first)), bank(...records));
    assert(!(await readdir(directory)).includes(family + '-2.json'));
  }
});

test('the package checks all destinations and standalone VOA preparation preserves earlier shards', async t => {
  const root = await mkdtemp(join(tmpdir(), 'lingfern-voa-shards-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const directory = join(root, 'public/corpus'), content = join(root, 'content/corpus');
  for (const dir of [directory, content]) await mkdir(dir, { recursive: true });
  const run = () => spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/additional-voa.mjs', import.meta.url))], { cwd: root, encoding: 'utf8' });
  const first = join(directory, 'voa.json'), second = join(directory, 'voa-2.json'), full = join(content, 'voa.json');
  const original = JSON.stringify(bank(article(1, 'voa'))) + '  ';
  const legacy = JSON.stringify(bank(...Array.from({ length: 101 }, (_, id) => article(id + 1, 'voa'))));
  const conflict = JSON.stringify(bank(article(2)));
  await writeFile(join(content, 'voa-additional-sources.json'), '{"records":[]}');
  await writeFile(first, original);
  await writeFile(full, legacy);
  await writeFile(second, conflict);
  await assert.rejects(checkCorpusOutputs(directory, content), /CORPUS_STALE_OUTPUT/);
  assert.match(run().stderr, /CORPUS_STALE_OUTPUT/);
  assert.equal(await readFile(first, 'utf8'), original);
  assert.equal(await readFile(second, 'utf8'), conflict);
  assert.equal(await readFile(full, 'utf8'), legacy);
  await writeFile(second, JSON.stringify(bank(...JSON.parse(legacy).records.slice(1))));
  await writeFile(full, conflict);
  await assert.rejects(checkCorpusOutputs(directory, content), /CORPUS_STALE_OUTPUT/);
  assert.match(run().stderr, /CORPUS_STALE_OUTPUT/);
  assert.equal(await readFile(first, 'utf8'), original);
  assert.equal(await readFile(full, 'utf8'), conflict);
  const divergent = JSON.stringify(bank(article(123, 'voa')));
  await writeFile(full, divergent);
  assert.match(run().stderr, /CORPUS_BANK_MISMATCH/);
  assert.equal(await readFile(first, 'utf8'), original);
  assert.equal(await readFile(full, 'utf8'), divergent);
  await writeFile(full, legacy);
  await checkCorpusOutputs(directory, content);
  const result = run();
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(await readFile(full)), JSON.parse(legacy));
  assert.deepEqual(JSON.parse(await readFile(second)).records, [article(101, 'voa')]);
});

test('standalone beginner preparation accepts a bare empty seed and leaves the last complete bank on failure', async t => {
  const root = await mkdtemp(join(tmpdir(), 'lingfern-voa-seed-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const directory = join(root, 'public/corpus'), content = join(root, 'content/corpus');
  for (const dir of [directory, content]) await mkdir(dir, { recursive: true });
  const run = () => spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/beginner-corpus.mjs', import.meta.url))], { cwd: root, encoding: 'utf8' });
  const first = join(directory, 'voa.json'), full = join(content, 'voa.json');
  await writeFile(first, JSON.stringify(bank()));
  await writeFile(join(content, 'voa-beginners.json'), '[]');
  await writeFile(join(content, 'voa-beginner-review.json'), '{"records":[]}');
  const dialogues = join(content, 'lingfern-dialogues.json');
  const row = { id: 'lingfern-dialogue-test', rootId: 'lingfern-dialogue-test', title: 'Example', text: 'Sample.', startingPoints: ['A1', 'A2'] };
  await writeFile(dialogues, JSON.stringify({ records: [row] }));
  const result = run();
  assert.equal(result.status, 0, result.stderr);
  const before = await readFile(first), original = await readFile(full);
  assert.equal(JSON.parse(before).records[0].id, row.id);
  await rm(dialogues);
  assert.equal(run().status, 0);
  assert.deepEqual(await readFile(first), before);
  assert.deepEqual(await readFile(full), original);
  await writeFile(dialogues, JSON.stringify({ records: [{ ...row, rootId: 'voa-article-1' }] }));
  assert.match(run().stderr, /INVALID_LINGFERN_DIALOGUE/);
  assert.deepEqual(await readFile(first), before);
  assert.deepEqual(await readFile(full), original);
});
