import { expect, test } from 'vitest';
import { drawModelCcg, drawModelConstituency, drawTree, isWrittenTreeInput, prepareModelCcg, treeFileName, treeText } from '../src/shared/tree';
import holQuotes from './fixtures/hol-ccg-quotation-boundaries.json';
import holInterrupted from './fixtures/hol-ccg-interrupted-question.json';
import holObjects from './fixtures/hol-ccg-reporting-objects.json';
import holReporting from './fixtures/hol-ccg-reporting-subjects.json';
import { quotedQuestionNode } from './fixtures/tree-reported-questions';
import { interruptedQuestionParts, interruptedQuestions } from './fixtures/tree-interrupted-questions';

test('joins an aligned Hol-CCG WH reply at the original interruption', () => {
  const { source, quote, auto, reply } = holInterrupted;
  const [, , report, wh] = interruptedQuestions[0];
  const prepared = prepareModelCcg(source, auto);
  expect(prepared.diagram).toEqual(drawTree(source, 'ccg'));
  expect(prepared.quoteRetry?.text).toBe(quote);
  expect(() => prepareModelCcg(source, auto.replace('Where', 'When'))).toThrow('TREE_PARSE');
  expect(prepared.quoteRetry?.convert(reply.replace('Where', 'When'))).toBeUndefined();
  expect(prepared.quoteRetry?.convert(reply.replaceAll('S[wq]', 'S[dcl]'))).toBeUndefined();
  const diagram = prepared.quoteRetry!.convert(reply)!;
  expect(diagram.nodes.map(node => node.label)).toContain(wh);
  expect(interruptedQuestionParts(diagram)).toEqual({
    category: 'S[wq]', question: quote, report, reports: 1, surface: source.replace(/\s/gu, ''),
  });
  const nonReport = source.replace('asked', 'saw');
  expect(prepareModelCcg(nonReport, auto.replaceAll('asked', 'saw')).quoteRetry?.text).not.toBe(quote);
});

const auto = String.raw`ID=example.1 PARSER=GOLD NUMPARSE=1
(<T S[dcl] 0 2>
  (<T S[dcl] 1 2> (<L NP PRP PRP She NP>) (<L S[dcl]\NP VBD VBD left S[dcl]\NP>) )
  (<L . . . . .>) )`;

test('imports a single CCGbank AUTO derivation and preserves categories and branch order', () => {
  expect(isWrittenTreeInput(auto)).toBe(true);
  const tree = drawTree(auto, 'dependency');
  expect(tree.form).toBe('ccg');
  expect(tree.nodes.map(node => [node.label, node.children])).toEqual([
    ['S[dcl]', ['n2', 'n5']],
    ['S[dcl]', ['n3', 'n4']],
    ['She|NP', []],
    [String.raw`left|S[dcl]\NP`, []],
    ['.|.', []],
  ]);
  expect(treeFileName(tree)).toBe('She-left');
  expect(drawTree(treeText(tree)).nodes).toEqual(tree.nodes);
});

test('recognizes a standalone lexical AUTO node without treating @ as a role', () => {
  const tree = drawTree('(<L NP NNP NNP test@example.org NP>)');
  expect(tree.form).toBe('ccg');
  expect(tree.nodes).toEqual([{ id: 'n1', label: 'test@example.org|NP', children: [] }]);
});

test.each([
  '(<T S[dcl] 1 1> (<L NP PRP PRP She NP>) )',
  '(<T S[dcl] 0 2> (<L NP PRP PRP She NP>) )',
  '(<T S[dcl] 0 1> (<L NP PRP PRP She NP>) (<L N NN NN dog N>) )',
  '(<L NP PRP PRP She>)',
  '(<L NP PRP PRP She NP>) trailing',
  '(<L NP PRP PRP She NP>)\n(<L N NN NN dog N>)',
])('rejects malformed or multiple CCGbank AUTO trees %s', input => {
  expect(isWrittenTreeInput(input)).toBe(true);
  expect(() => drawTree(input)).toThrow('TREE_PARSE');
});


test('validates the full source surface before using a generated CCG tree', () => {
  expect(drawModelCcg('She left.', auto).form).toBe('ccg');
  expect(() => drawModelCcg('She stayed.', auto)).toThrow('TREE_PARSE');
  const brackets = '(<T NP 0 2> (<L -LRB- POS POS -LRB- -LRB->) (<L N POS POS word N>) )';
  expect(drawModelCcg('(word', brackets).nodes.map(node => node.label)).toContain('(|-LRB-');
});

test.each(holReporting.repairs)('restores the reporting subject $subject from the installed model output', ({ source, auto, subject, attachment, quotedTerminal }) => {
  const wrong = String.raw`${subject}|S\S`;
  expect(drawTree(auto, 'ccg').nodes.map(node => node.label)).toContain(wrong);
  const diagram = drawModelCcg(source, auto);
  const label = subject + '|NP';
  const leaf = diagram.nodes.find(node => node.label === label);
  expect(leaf).toBeDefined();
  expect(diagram.nodes.find(node => node.children.includes(leaf!.id))?.label).toBe(attachment);
  const labels = diagram.nodes.map(node => node.label);
  expect(labels).toContain(quotedTerminal);
  expect(labels).not.toContain(wrong);
  expect(labels).not.toContain('?');
});

test.each(holObjects.repairs)('restores the object and subject of asked in $source', ({ source, auto, quotedTerminal }) => {
  const wrong = String.raw`him|S\S`;
  const verb = String.raw`asked|((S\S)\NP)/NP`;
  expect(drawTree(auto, 'ccg').nodes.map(node => node.label)).toContain(wrong);
  const model = drawModelCcg(source, auto);
  for (const diagram of [drawTree(source, 'ccg'), model]) {
    const byId = new Map(diagram.nodes.map(node => [node.id, node]));
    const object = diagram.nodes.find(node => node.label === 'him|NP');
    const subject = diagram.nodes.find(node => node.label === 'she|NP');
    expect(object).toBeDefined();
    expect(subject).toBeDefined();
    const verbPhrase = diagram.nodes.find(node => node.children.includes(object!.id));
    expect(verbPhrase?.label).toBe(String.raw`(S\S)\NP`);
    expect(verbPhrase?.children.map(id => byId.get(id)?.label)).toEqual([verb, 'him|NP']);
    const report = diagram.nodes.find(node => node.children.includes(subject!.id));
    expect(report?.label).toBe(String.raw`S\S`);
    expect(report?.children).toEqual([subject!.id, verbPhrase!.id]);
    const labels = diagram.nodes.map(node => node.label);
    expect(labels).not.toContain(wrong);
    expect(labels).not.toContain('?');
  }
  expect(model.nodes.map(node => node.label)).toContain(quotedTerminal);
});

test('preserves an intact quote and a legitimate reporting modifier', () => {
  const { source, auto } = holReporting.modifierControl;
  const imported = drawTree(auto, 'ccg');
  const expected = imported.nodes.map(node => ({ ...node, label: node.label.replace(/^``\|/u, '“|').replace(/^''\|/u, '”|') }));
  const diagram = drawModelCcg(source, auto);
  expect(diagram.nodes).toEqual(expected);
  expect(diagram.nodes.map(node => node.label)).toContain(String.raw`quietly|S\S`);
  expect(prepareModelCcg(source, auto).quoteRetry).toBeUndefined();
});

test.each(holQuotes)('keeps a complete WH question within its quotation in $source', ({ source, quote, auto, reply, marker }) => {
  const analysis = prepareModelCcg(source, auto);
  expect(analysis.quoteRetry?.text).toBe(reply ? quote : undefined);
  expect(quotedQuestionNode(drawTree(source, 'ccg'), quote)?.label).toBe('S');
  expect(quotedQuestionNode(analysis.diagram, quote)).toBeDefined();
  const kept = reply ? analysis.quoteRetry?.convert(reply) : analysis.diagram;
  expect(kept).toBeDefined();
  expect(quotedQuestionNode(kept!, quote)?.label).toBe('S[wq]');
  expect(kept!.nodes.map(node => node.label)).toContain(marker + '|S[wq]/S[q]');
  if (source === holObjects.repairs[0].source) {
    expect(treeText(kept!)).toContain(String.raw`[S\S she|NP ["(S\S)\NP" "asked|((S\S)\NP)/NP" him|NP]]`);
  }
  if (source.endsWith('quietly.')) {
    expect(kept!.nodes.map(node => node.label)).toContain(String.raw`quietly|((S\S)\NP)\((S\S)\NP)`);
  }
});

test('rejects a standalone quote reply with different text or a non-WH root', () => {
  const { source, quote, auto, reply } = holQuotes[0];
  const analysis = prepareModelCcg(source, auto);
  const retry = analysis.quoteRetry!;
  expect(retry.text).toBe(quote);
  expect(retry.convert(reply!.replace(/\bWhere\b/u, 'When'))).toBeUndefined();
  expect(retry.convert(reply!.replace('(<T S[wq]', '(<T S[dcl]'))).toBeUndefined();
  expect(quotedQuestionNode(analysis.diagram, quote)?.label).toBe('S');
});


test('round-trips literal brackets and quotes in copied model trees', () => {
  const phrase = drawModelConstituency('("go")', "(S1 (S (-LRB- -LRB-) (`` ``) (VB go) ('' '') (-RRB- -RRB-)))");
  expect(drawTree(treeText(phrase)).nodes).toEqual(phrase.nodes);
  const ccg = drawModelCcg('(word', '(<T NP 0 2> (<L -LRB- POS POS -LRB- -LRB->) (<L N POS POS word N>) )');
  expect(drawTree(treeText(ccg)).nodes).toEqual(ccg.nodes);
});
