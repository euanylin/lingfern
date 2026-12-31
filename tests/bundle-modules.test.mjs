import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { dictionaryModule, languageModelModule } from '../scripts/build-chunks.ts';
import { splitGraphviz, splitModule } from '../scripts/bundle-modules.ts';

async function execute(t, entry, parts) {
  const root = await mkdtemp(join(tmpdir(), 'lingfern-esm-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const paths = [...parts.keys()].map((id, i) => [JSON.stringify(id), JSON.stringify('./part-' + i + '.mjs')]);
  const modules = [...parts.values(), entry].map((code, i) => {
    for (const [id, file] of paths) code = code.replaceAll(id, file);
    return writeFile(join(root, 'part-' + i + '.mjs'), code);
  });
  await Promise.all(modules);
  return import(pathToFileURL(join(root, 'part-' + parts.size + '.mjs')).href);
}

test('the compact language detector retains every n-gram, language and score in order', async t => {
  const { ngramsData } = await import('../node_modules/eld/src/ngrams/extrasmall.js');
  const files = new Map();
  const entry = languageModelModule(ngramsData, files);
  const result = await execute(t, entry, files);
  const { createEld } = await import('../node_modules/eld/src/languageDetector.js');
  const detector = data => {
    const { instance, loadData } = createEld();
    loadData(data);
    return instance;
  };
  const baseline = detector(ngramsData), compact = detector(result.ngramsData);
  for (const sample of ['The cat sleeps on the mat.', '这是一个例句。', 'Una oración de prueba.', 'أين المكتبة؟', '']) {
    const expected = baseline.detect(sample), actual = compact.detect(sample);
    assert.equal(actual.language, expected.language);
    assert.deepEqual(actual.getScores(), expected.getScores());
    assert.equal(actual.isReliable(), expected.isReliable());
  }
  assert.deepEqual(result.ngramsData, ngramsData);
  assert.deepEqual(Object.keys(result.ngramsData.ngrams), Object.keys(ngramsData.ngrams));
  for (const code of files.values()) assert(Buffer.byteLength(code) < 500_000);
});

test('split Graphviz data loads the same engine and renders the same DOT', async t => {
  const files = new Map();
  const source = await readFile('node_modules/@hpcc-js/wasm-graphviz/dist/index.js', 'utf8');
  const entry = splitGraphviz(source, files, '\0graphviz:');
  assert(files.size > 1);
  for (const code of [entry, ...files.values()]) assert(Buffer.byteLength(code) <= 500_000);
  const before = await (await import('@hpcc-js/wasm-graphviz')).Graphviz.load();
  const after = await (await execute(t, entry, files)).Graphviz.load();
  const dot = 'digraph { "例" -> "Test" }';
  assert.equal(after.dot(dot), before.dot(dot));
});

test('split engines preserve initialization order, recursion and writable live bindings', async t => {
  const { entry, parts } = splitModule([
    'let count = 0;',
    'const first = next("中文");',
    'function next(label) { return { label, value: ++count }; }',
    'function even(n) { return n === 0 || odd(n - 1); }',
    'function odd(n) { return n > 0 && even(n - 1); }',
    'const second = next("two");',
    'export { first, second, count, next as advance, even };',
  ].join('\n'), 'engine.mjs', 45);
  assert(parts.length > 2);
  const engine = await execute(t, entry, new Map(parts.map((code, i) => ['./engine.mjs?lingfern-part=' + i, code])));
  assert.deepEqual(engine.first, { label: '中文', value: 1 });
  assert.equal(engine.second.value, 2);
  assert.equal(engine.even(8), true);
  assert.equal(engine.advance('three').value, 3);
  assert.equal(engine.count, 3);
});

for (const path of ['en','fr','it','es','pt','de','ru','pl','hu','fi'].map(code=>'content/morphology-'+code+'.json').concat('content/corpus/text-review-rules.json')) {
  test('reassembles every field in ' + path, async t => {
    const source = await readFile(path, 'utf8');
    const files = new Map();
    const entry = dictionaryModule(source, 'fixture', files);
    assert(files.size > 1);
    const result = await execute(t, entry, files);
    assert.deepEqual(result.default, JSON.parse(source));
  });
}
