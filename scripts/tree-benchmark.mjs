// Local gold-tree evaluation. Reference text and detailed results stay outside public assets.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { normalizeTreeInput } from '../src/shared/tree-movement.ts';

const fingerprint = value => createHash('sha256').update(value).digest('hex');
const codeFiles = [
  'src/shared/tree.ts', 'src/shared/tree-edit.ts', 'src/shared/tree-notation.ts',
  'src/shared/tree-parse.ts', 'src/shared/tree-ranking.ts', 'src/shared/tree-forms.ts', 'src/shared/tree-confidence.ts',
  'src/shared/tree-auxiliary.ts', 'src/shared/tree-dates.ts', 'src/shared/tree-movement.ts', 'src/shared/tree-punctuation.ts',
  'src/shared/tree-dependency-words.ts', 'src/shared/tree-udpipe.ts', 'src/shared/tree-model-clauses.ts', 'src/shared/tree-ambiguity.ts', 'src/shared/tree-diagram.ts',
  'src/shared/theory-view.ts', 'src/shared/wordnet-pos.ts', 'src/shared/tree-lexicon.ts', 'src/shared/tree-fallback-lexicon.ts',
  'src/shared/tree-common-words.ts', 'src/shared/tree-theory.ts', 'src/shared/tree-validation.ts',
  'src/shared/tree-conformance.ts', 'src/shared/tree-question-review.ts', 'src/shared/graphemes.ts',
  'src/shared/deadline.ts', 'src/shared/referenceJson.ts',
  'content/tree-inflection-pos.json', 'content/tree-clause-frames.json', 'scripts/tree-benchmark.mjs',
];
const dictionaryFiles = [...'abcdefghijklmnopqrstuvwxyz0'].map(letter => `public/dictionary/oewn-2025/pos-${letter}.json`).concat('public/dictionary/oewn-2025/forms.json');
const hashes = paths => Object.fromEntries(paths.map(path => [path, fingerprint(readFileSync(path))]));

export function parseConllu(text) {
  const sentences = [];
  const ids = new Set();
  for (const block of text.trim().split(/\r?\n\s*\r?\n/u)) {
    const id = /^# sent_id = (.+)$/mu.exec(block)?.[1];
    const source = /^# text = (.+)$/mu.exec(block)?.[1];
    assert(id && source && !ids.has(id), 'Missing or duplicate sentence metadata');
    ids.add(id);
    const tokens = block.split(/\r?\n/u).filter(line => line && !line.startsWith('#')).flatMap(line => {
      const fields = line.split('\t');
      assert.equal(fields.length, 10, 'Expected ten CoNLL-U columns');
      if (/^\d+[-.]\d+$/u.test(fields[0])) return [];
      assert(/^[1-9]\d*$/u.test(fields[0]) && /^(?:0|[1-9]\d*)$/u.test(fields[6]), 'Invalid word or head index');
      assert(fields[1] && fields[7] && fields[7] !== '_', 'Missing word or dependency label');
      assert.equal(fields[6] === '0', fields[7] === 'root', 'Inconsistent gold root label');
      return [{ id: Number(fields[0]), word: fields[1], pos: fields[3], tag: fields[4], head: Number(fields[6]), relation: fields[7] }];
    });
    assert(tokens.length > 0 && tokens.filter(token => token.head === 0).length === 1, 'Expected one gold root');
    for (const [index, token] of tokens.entries()) {
      assert(token.id === index + 1 && token.head <= tokens.length && token.head !== token.id, 'Invalid gold tree index');
    }
    const rooted = new Set([0]);
    for (const token of tokens) {
      if (rooted.has(token.id)) continue;
      const path = new Set();
      for (let head = token.id; !rooted.has(head); head = tokens[head - 1].head) {
        assert(!path.has(head), 'Cyclic gold tree');
        path.add(head);
      }
      for (const id of path) rooted.add(id);
    }
    sentences.push({ id, text: source, tokens });
  }
  return sentences;
}

export function dependencyTokens(diagram) {
  const ordered = [...diagram.nodes].sort((left, right) => left.order - right.order);
  const positions = new Map(ordered.map((node, index) => [node.id, index + 1]));
  const heads = new Map(ordered.flatMap(node => node.children.map(child => [child, positions.get(node.id)])));
  return ordered.map(node => ({ word: node.label, head: heads.get(node.id) ?? 0, relation: node.id === diagram.root ? 'root' : node.role }));
}

export function compareDependencies(gold, predicted) {
  const aligned = gold.length === predicted.length && gold.every((token, index) => normalizeTreeInput(token.word) === normalizeTreeInput(predicted[index].word));
  let correctHeads = 0, correctLabels = 0, correctLexicalLabels = 0;
  if (aligned) for (const [index, token] of gold.entries()) {
    if (token.head !== predicted[index].head) continue;
    correctHeads++;
    if (token.relation !== predicted[index].relation) continue;
    correctLabels++;
    if (token.pos !== 'PUNCT') correctLexicalLabels++;
  }
  return { aligned, exact: aligned && correctLabels === gold.length, correctHeads, correctLabels, correctLexicalLabels };
}

// Exact one-sided 95% binomial upper bound, computed in log space, not a rounded success rate.
export function errorUpperBound(errors, total, alpha = .05) {
  assert(Number.isInteger(total) && total > 0 && Number.isInteger(errors) && errors >= 0 && errors <= total);
  assert(alpha > 0 && alpha < 1);
  if (errors === total) return 1;
  if (errors === 0) return -Math.expm1(Math.log(alpha) / total);
  const cdf = probability => {
    const p = Math.log(probability), q = Math.log1p(-probability);
    let term = total * q, sum = term;
    for (let index = 1; index <= errors; index++) {
      term += Math.log(total - index + 1) - Math.log(index) + p - q;
      const maximum = Math.max(sum, term);
      sum = maximum + Math.log(Math.exp(sum - maximum) + Math.exp(term - maximum));
    }
    return Math.exp(sum);
  };
  let low = errors / total, high = 1;
  for (let iteration = 0; iteration < 60; iteration++) {
    const middle = (low + high) / 2;
    if (cdf(middle) > alpha) low = middle;
    else high = middle;
  }
  return high;
}

// Count clausal edges along each path to the verified root so parallel relatives stay distinct
// from nested clauses.
export function clauseProfile(tokens) {
  const clause = tokens.map(token => /^(?:acl|advcl|ccomp|csubj|xcomp)(?::|$)/u.test(token.relation));
  const clauses = clause.filter(Boolean).length;
  let depth = 0;
  for (let i = 0; i < tokens.length; i++) {
    if (!clause[i]) continue;
    let current = 1;
    for (let head = tokens[i].head; head; head = tokens[head - 1].head) if (clause[head - 1]) current++;
    depth = Math.max(depth, current);
  }
  return { clauses, depth, complex: tokens.length >= 25 || tokens.length >= 16 && clauses >= 2 };
}

function strata(sentence) {
  const count = sentence.tokens.length;
  const length = count <= 5 ? '1-5' : count <= 10 ? '6-10' : count <= 20 ? '11-20' : count <= 40 ? '21-40' : count <= 80 ? '41-80' : count <= 200 ? '81-200' : '201+';
  const relations = new Set(sentence.tokens.map(token => token.relation));
  const structures = ['all'];
  const profile = clauseProfile(sentence.tokens);
  if (profile.complex) structures.push('long-or-complex');
  if (count >= 40) structures.push('40-plus');
  if (profile.clauses >= 2) structures.push('multiple-clauses');
  if (profile.depth >= 2) structures.push('nested-clauses');
  for (const relation of ['conj', 'ccomp', 'xcomp', 'advcl', 'acl:relcl', 'nsubj:pass', 'iobj']) if (relations.has(relation)) structures.push(relation);
  if (sentence.tokens.some(token => token.tag === 'MD')) structures.push('modal');
  if (sentence.text.endsWith('?')) structures.push('question');
  return { length, structures, ...profile, genre: sentence.id.split('-')[0] };
}

export async function benchmark(input, output, withDictionary = true) {
  assert(input && output, 'Usage: node scripts/tree-benchmark.mjs <gold.conllu> <new-private-report.json> [--no-dictionary]');
  const reports = resolve('private/verification');
  assert(resolve(output).startsWith(reports + sep), 'Use private/verification for benchmark output');
  // A linked directory must not redirect reference text into public assets.
  const parent = realpathSync(dirname(output));
  assert(parent === reports || parent.startsWith(reports + sep), 'Expected a private report directory');
  assert(!existsSync(output), 'A benchmark report must be written to a new path');
  const inputs = withDictionary ? dictionaryFiles : [];
  const code = hashes(codeFiles), dictionary = hashes(inputs);
  const source = readFileSync(input, 'utf8');
  const sentences = parseConllu(source);
  const { createServer } = await import('vite');
  const server = await createServer({ configFile: false, optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom' });
  const results = [];
  const originalFetch = globalThis.fetch;
  let requests = 0;
  try {
    const { drawTree } = await server.ssrLoadModule('/src/shared/tree.ts');
    const { loadSentencePos } = await server.ssrLoadModule('/src/shared/tree-parse.ts');
    // Exercise the page's actual conditional bucket/inflection loading, not an oracle lexicon.
    globalThis.fetch = async url => {
      requests++;
      assert(withDictionary, 'Unexpected fetch with no optional dictionary');
      assert(typeof url === 'string' && /^\/dictionary\/oewn-2025\/(?:pos-[a-z0]\.json|forms\.json)$/u.test(url), 'Unexpected benchmark request');
      return new Response(readFileSync(`public${url}`), { headers: { 'Content-Type': 'application/json' } });
    };
    for (const sentence of sentences) {
      const start = performance.now();
      let predicted = [], failure;
      try {
        const lookup = withDictionary ? await loadSentencePos(sentence.text) : undefined;
        predicted = dependencyTokens(drawTree(sentence.text, 'dependency', lookup));
      }
      catch (error) { failure = error instanceof Error ? error.message : 'UNKNOWN'; }
      results.push({ id: sentence.id, text: sentence.text, gold: sentence.tokens, predicted, ...compareDependencies(sentence.tokens, predicted), ...strata(sentence), ...(failure ? { failure } : {}), milliseconds: performance.now() - start });
      if (results.length % 100 === 0) console.log(`Evaluated ${results.length}/${sentences.length}`);
    }
  } finally { globalThis.fetch = originalFetch; await server.close(); }
  const summarize = rows => {
    const errors = rows.filter(row => !row.exact).length;
    const words = rows.reduce((sum, row) => sum + row.gold.length, 0);
    const aligned = rows.filter(row => row.aligned);
    const lexical = aligned.reduce((sum, row) => sum + row.gold.filter(word => word.pos !== 'PUNCT').length, 0);
    return {
      sentences: rows.length, errors, treeErrorRate: errors / rows.length, oneSided95Upper: errorUpperBound(errors, rows.length),
      parseFailures: rows.filter(row => row.failure).length, tokenMismatches: rows.filter(row => !row.failure && !row.aligned).length,
      words, unlabeledAttachment: rows.reduce((sum, row) => sum + row.correctHeads, 0) / words,
      labeledAttachment: rows.reduce((sum, row) => sum + row.correctLabels, 0) / words,
      alignedSentences: aligned.length, alignedLexicalWords: lexical,
      alignedLexicalAttachment: lexical ? aligned.reduce((sum, row) => sum + row.correctLexicalLabels, 0) / lexical : null,
    };
  };
  const summary = summarize(results);
  const by = key => Object.fromEntries([...new Set(results.flatMap(row => row[key]))].sort().map(value => [value, summarize(results.filter(row => Array.isArray(row[key]) ? row[key].includes(value) : row[key] === value))]));
  assert.deepEqual(hashes(codeFiles), code, 'Parser or evaluator source changed during the benchmark');
  if (!withDictionary) assert.equal(requests, 0, 'The built-in parser must work without resource requests');
  assert.deepEqual(hashes(inputs), dictionary, 'Dictionary data changed during the benchmark');
  const report = { date: new Date().toISOString(), scope: 'UD basic dependencies; whole-tree exact match, including punctuation; all input sentences counted', runtime: process.version, source: { path: input, sha256: fingerprint(source) }, code, lexicalSource: withDictionary ? 'wordnet-dictionary' : 'built-in', dictionary, summary, belowOnePercent: summary.treeErrorRate < .01 && summary.oneSided95Upper < .01, byLength: by('length'), byStructure: by('structures'), byGenre: by('genre'), results };
  writeFileSync(output, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
  console.log(JSON.stringify({ output, ...summary, belowOnePercent: report.belowOnePercent }, null, 2));
  return report;
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const [input, output, mode, ...extra] = process.argv.slice(2);
  assert(!extra.length && (mode === undefined || mode === '--no-dictionary'), 'Unknown benchmark option');
  await benchmark(input, output, mode !== '--no-dictionary');
}
