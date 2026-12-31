import assert from 'node:assert/strict';
import test from 'node:test';
import { benchmark, clauseProfile, compareDependencies, dependencyTokens, errorUpperBound, parseConllu } from '../scripts/tree-benchmark.mjs';

const source = '# sent_id = fixture-1\n# text = She left.\n1\tShe\tshe\tPRON\tPRP\t_\t2\tnsubj\t_\t_\n2\tleft\tleave\tVERB\tVBD\t_\t0\troot\t_\t_\n3\t.\t.\tPUNCT\t.\t_\t2\tpunct\t_\t_';

test('reads one rooted gold tree and rejects corrupt or duplicate annotations', () => {
  assert.equal(parseConllu(source)[0].tokens.length, 3);
  assert.throws(() => parseConllu(source + '\n\n' + source));
  assert.throws(() => parseConllu(source.replace('\t0\troot', '\t1\troot')));
  assert.throws(() => parseConllu(source.replace('\t2\tnsubj', '\t8\tnsubj')));
  assert.throws(() => parseConllu(source.replace('\t2\tnsubj', '\t3\tnsubj').replace('\t2\tpunct', '\t8\tpunct')), /Invalid gold tree index/);
  assert.throws(() => parseConllu(source.replace('\t0\troot', '\t0\tobj')), /root/);
  assert.throws(() => parseConllu(source.replace('\t2\tnsubj', '\t2\troot')), /root/);
  assert.throws(() => parseConllu(source.replace('\t2\tnsubj', '\t3\tnsubj').replace('\t2\tpunct', '\t1\tpunct')), /Cyclic gold tree/);
  assert.throws(() => parseConllu(source.replace('\t2\tnsubj', '\t2\t_')), /dependency label/);
});

test('rejects report destinations outside the private directory before opening the reference', async () => {
  for (const output of ['public/report.json', 'private/verification-copy/report.json', 'private/verification/../report.json']) {
    await assert.rejects(benchmark('unused.conllu', output), /Use private\/verification/);
  }
});

test('separates parallel clause edges from nesting and keeps the length boundaries inclusive', () => {
  const make = length => Array.from({ length }, (_, i) => ({ head: i ? 1 : 0, relation: i ? 'obj' : 'root' }));
  assert.equal(clauseProfile(make(24)).complex, false);
  assert.equal(clauseProfile(make(25)).complex, true);
  const tokens = make(16);
  tokens[2].relation = 'acl:relcl';
  tokens[7].relation = 'csubj:pass';
  assert.deepEqual(clauseProfile(tokens), { clauses: 2, depth: 1, complex: true });
  tokens[7].head = 6;
  tokens[5].head = 3;
  assert.deepEqual(clauseProfile(tokens.slice(0, 15)), { clauses: 2, depth: 2, complex: false });
});

test('counts wrong heads, labels, missing words and punctuation as whole-tree errors', () => {
  const gold = parseConllu(source)[0].tokens;
  assert.equal(compareDependencies(gold, gold).exact, true);
  assert.equal(compareDependencies(gold, gold.slice(0, 2)).exact, false);
  for (const change of [{ head: 0 }, { relation: 'obj' }, { word: 'They' }]) {
    const predicted = gold.map(token => ({ ...token }));
    Object.assign(predicted[0], change);
    assert.equal(compareDependencies(gold, predicted).exact, false);
  }
  const punctuation = gold.map(token => ({ ...token }));
  punctuation[2].head = 1;
  assert.equal(compareDependencies(gold, punctuation).exact, false);
  assert.equal(compareDependencies(gold, []).correctLabels, 0);
});

test('both scores preserve phonetic modifiers and literal subscripts while normalizing fullwidth words', async () => {
  const { scoreConstituency } = await import('../scripts/tree-constituency-evaluation.mjs');
  const token = word => [{ word, head: 0, relation: 'root' }];
  const phrase = word => ['S', [['NN', [word]]]];
  for (const [gold, predicted, aligned] of [['pʰ', 'ph', false], ['CO₂', 'CO2', false], ['ＣＯ₂', 'CO₂', true]]) {
    assert.equal(compareDependencies(token(gold), token(predicted)).aligned, aligned, gold);
    assert.equal(scoreConstituency(phrase(gold), phrase(predicted)).aligned, aligned, gold);
  }
});

test('reads graph heads rather than assuming display order equals parent order', () => {
  assert.deepEqual(dependencyTokens({ root: 'v', nodes: [{ id: 'v', label: 'left', order: 2, children: ['s'] }, { id: 's', label: 'She', order: 1, children: [], role: 'nsubj' }] }), [{ word: 'She', head: 2, relation: 'nsubj' }, { word: 'left', head: 0, relation: 'root' }]);
});

test('does not call a small zero-error sample proof of below-one-percent error', () => {
  assert(errorUpperBound(0, 100) > .01);
  assert(errorUpperBound(0, 300) < .01);
  assert.equal(errorUpperBound(100, 100), 1);
  // For one failure in two trials the CDF is 1-p², giving sqrt(.95).
  assert(Math.abs(errorUpperBound(1, 2) - Math.sqrt(.95)) < 1e-12);
  assert(errorUpperBound(1, 300) > errorUpperBound(0, 300));
});

test('excludes movement notation from the scored lexical surface while retaining the empty category', async () => {
  const { constituencyEvaluationTree } = await import('../scripts/tree-constituency-evaluation.mjs');
  const diagram = { root: 's', nodes: [
    { id: 's', label: 'S', children: ['wh', 't'] },
    { id: 'wh', label: 'WP', children: ['word'] },
    { id: 'word', label: 'who₁', children: [] },
    { id: 't', label: 't₁', children: [] },
  ] };
  assert.deepEqual(constituencyEvaluationTree(diagram), ['S', [['WP', ['who']], ['-NONE-', ['t₁']]]]);
  diagram.nodes[0].children.push('substance');
  diagram.nodes.push({ id: 'substance', label: 'CO₂', children: [] });
  assert.equal(constituencyEvaluationTree(diagram)[1].at(-1), 'CO₂');
});

test('scores repeated constituents, excludes empty-only spans, and penalizes changed surfaces and failures', async () => {
  const { scoreConstituency } = await import('../scripts/tree-constituency-evaluation.mjs');
  const reference = ['ROOT', [['S', [['NP-SBJ', [['NP', [['WP', ['who']]]]]], ['VP', [['VBD', ['left']]]]]]]];
  const prediction = ['S', [['NP', [['WP', ['who']]]], ['VP', [['VBD', ['left']], ['NP', [['-NONE-', ['t₁']]]]]]]];
  assert.deepEqual(scoreConstituency(reference, prediction), { gold: 4, predicted: 3, correct: 3, exact: false, aligned: true });
  assert.equal(scoreConstituency(reference, ['S', [['NN', ['other']]]]).correct, 0);
  assert.equal(scoreConstituency(reference, null).gold, 4);
  assert.equal(scoreConstituency(reference, reference).exact, true);
});

test('scores untagged leaves beside a phrase without adding a constituent', async () => {
  const { scoreConstituency } = await import('../scripts/tree-constituency-evaluation.mjs');
  const noun = ['NP', [['NN', ['rain']]]];
  const gold = ['S', [['VB', ['See']], noun, ['.', ['!']]]];
  assert.deepEqual(scoreConstituency(gold, ['S', ['See', noun, '!']]), {
    aligned: true, gold: 2, predicted: 2, correct: 2, exact: true,
  });
});
