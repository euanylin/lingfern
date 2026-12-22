import { expect, it } from 'vitest';
import { drawTree, isWrittenTreeInput, labelLines, sentenceFileName, treeForms, treeText } from '../src/shared/tree';

it.each([
  ['she said "we left."', 'said', 'left'],
  ["she said 'we left.'", 'said', 'left'],
  ['she said “he said ‘we left.’”', 'said', 'left'],
])('parses quoted clauses in %s', (sentence, root, embedded) => {
  const tree = drawTree(sentence, 'dependency');
  expect(tree.nodes.find(node => node.id === tree.root)?.label).toBe(root);
  expect(tree.nodes.find(node => node.label === embedded)?.role).toBe('ccomp');
  const marks = tree.nodes.filter(node => /^['"“”‘’]$/u.test(node.label));
  expect(marks.map(node => node.label)).toEqual(sentence.match(/['"“”‘’]/gu));
  expect(marks.every(node => node.role === 'punct')).toBe(true);
  expect(tree.nodes.some(node => node.label === 'we')).toBe(true);
});

it.each([['(', ')'], ['[', ']'], ['{', '}']])('keeps an adverb inside %s %s separate from the main clause', (left, right) => {
  const tree = drawTree(`she ${left}quietly${right} left.`, 'dependency');
  expect(tree.nodes.map(node => node.label)).toEqual(['she', left, 'quietly', right, 'left', '.']);
  expect(tree.nodes[2].children).toEqual([tree.nodes[1].id, tree.nodes[3].id]);
  expect(tree.nodes.find(node => node.id === tree.root)?.label).toBe('left');
  expect(tree.nodes.find(node => node.label === 'quietly')?.role).toBe('advmod');
});

it.each([['(', ')'], ['—', '—'], ['–', '–']])('attaches a %s-delimited supplement to its nominal host', (left, right) => {
  for (const [aside, head, role] of [['who wrote the letter', 'wrote', 'acl:relcl'], ['a teacher', 'teacher', 'appos']]) {
    const tree = drawTree(`My sister${left}${aside}${right}left.`, 'dependency');
    const host = tree.nodes.find(node => node.label === 'sister')!;
    const content = tree.nodes.find(node => node.label === head)!;
    expect(host.children).toContain(content.id);
    expect(content.role).toBe(role);
    const marks = tree.nodes.filter(node => node.label === left || node.label === right);
    expect(marks).toHaveLength(2);
    expect(content.children).toEqual(expect.arrayContaining(marks.map(node => node.id)));
  }
});

it('does not lose the first word of a parenthesized sentence', () => {
  const tree = drawTree('(the cat slept.)', 'dependency');
  expect(tree.nodes.map(node => node.label)).toEqual(['(', 'the', 'cat', 'slept', '.', ')']);
  expect(tree.nodes.find(node => node.id === tree.root)?.label).toBe('slept');
  expect(treeText(drawTree('(S (NP (PRP she)) (VP (VBD left)))'))).toBe('[S [NP [PRP she]] [VP [VBD left]]]');
});

it.each(['(we left)', '(I left)', '(the cat slept)', '(she (quietly) left.)'])('recognizes prose parentheses in %s', sentence => {
  expect(isWrittenTreeInput(sentence)).toBe(false);
  const tree = drawTree(sentence, 'dependency');
  expect(tree.nodes[0].label).toBe('(');
  expect(tree.nodes.at(-1)?.label).toBe(')');
  expect(tree.nodes[0].role).toBe('punct');
  expect(tree.nodes.at(-1)?.role).toBe('punct');
});

it.each([
  ['[1] The students left.', '1', 'discourse', 'left'],
  ['(After the meeting) the students returned home.', 'meeting', 'obl', 'returned'],
  ['(I think) they will leave.', 'think', 'parataxis', 'leave'],
  ['[The teacher] arrived early.', 'teacher', 'nsubj', 'arrived'],
])('identifies bracketed prose before a main clause in %s', (sentence, enclosed, role, root) => {
  expect(isWrittenTreeInput(sentence)).toBe(false);
  const { nodes, root: rootId } = drawTree(sentence, 'dependency');
  expect(nodes.map(node => node.label).join('')).toBe(sentence.replace(/\s/gu, ''));
  const head = nodes.find(node => node.label === enclosed)!;
  expect(head.role).toBe(role);
  expect(nodes.find(node => node.id === rootId)?.label).toBe(root);
  const marks = nodes.filter(node => ['(', ')', '[', ']'].includes(node.label));
  expect(marks).toHaveLength(2);
  expect(marks.every(node => node.role === 'punct' && head.children.includes(node.id))).toBe(true);
});

it('keeps quoted nominals inside the determiner phrase', () => {
  const tree = drawTree('we bought a “small cat”.', 'dependency');
  const cat = tree.nodes.find(node => node.label === 'cat')!;
  const article = tree.nodes.find(node => node.label === 'a')!;
  expect(cat.role).toBe('obj');
  expect(article.role).toBe('det');
  expect(cat.children).toContain(article.id);
});

it.each([
  ['(Sarah said, “They left.”)', 'said', 'left'],
  ['(Mary asked, "Who came?")', 'asked', 'came'],
  ['(Yesterday, Mary asked, “Who came?”)', 'asked', 'came'],
  ['(Sarah said, ‘They left.’)', 'said', 'left'],
  ['“She shouted, ‘Stop!’”', 'shouted', 'Stop'],
])('keeps the reporting predicate and every delimiter in %s', (sentence, main, embedded) => {
  expect(isWrittenTreeInput(sentence)).toBe(false);
  const tree = drawTree(sentence, 'dependency');
  const root = tree.nodes.find(node => node.id === tree.root)!;
  expect(root.label).toBe(main);
  const clause = tree.nodes.find(node => node.label === embedded)!;
  expect(clause.role).toBe('ccomp');
  expect(root.children).toContain(clause.id);
  expect(tree.nodes.map(node => node.label).join('')).toBe(sentence.replace(/\s/gu, ''));
  expect(root.children).toEqual(expect.arrayContaining([tree.nodes[0].id, tree.nodes.at(-1)!.id]));
});

it.each([
  ['After the meeting, John said, “They left.”', 'meeting', 'obl'],
  ['After they arrived, John said, “They left.”', 'arrived', 'advcl'],
])('puts the opener and the quotation on the reporting verb in %s', (text, word, role) => {
  const tree = drawTree(text, 'dependency');
  const verb = tree.nodes.find(node => node.id === tree.root)!;
  expect(verb.label).toBe('said');
  for (const [token, expected] of [[word, role], ['left', 'ccomp']]) {
    const node = tree.nodes.find(part => part.label === token)!;
    expect(node.role).toBe(expected);
    expect(verb.children).toContain(node.id);
  }
});

it('keeps literal vertical bars separate from the lexical category in multiline labels', () => {
  for (const form of ['ccg', 'feature'] as const) {
    const tree = drawTree('We chose x | y today.', form);
    const token = tree.nodes.find(node => !node.children.length && node.label.startsWith('||'))!;
    expect(labelLines(token.label)).toEqual(['|', expect.stringMatching(/^N/u)]);
  }
  expect(labelLines('|')).toEqual(['|']);
  expect(labelLines('one|two|three')).toEqual(['one', 'two', 'three']);
});

it.each(['(root "Who came?")', '(root a "sample?")', '(NP "They left.")'])('preserves a quoted manual leaf in %s', text => {
  expect(isWrittenTreeInput(text)).toBe(true);
  expect(() => drawTree(text)).not.toThrow();
});

it.each(['she said “we left.', 'she (quietly left.', 'she left.)'])('rejects unbalanced delimiters in %s', sentence => {
  expect(() => drawTree(sentence)).toThrow('TREE_PARSE');
});

it.each([':)', ':-)', ':(', ';-)'])('keeps the emoticon %s distinct from a prose delimiter', input => {
  expect(drawTree(input, 'dependency').nodes.map(node => node.label)).toEqual([input]);
});

it('accepts an unindented line wrap without treating it as an outline', () => {
  expect(treeText(drawTree('the cat\nslept.'))).toBe(treeText(drawTree('the cat slept.')));
  expect(sentenceFileName('the cat\nslept.')).toBe(sentenceFileName('the cat slept.'));
  expect(sentenceFileName('(the cat slept.)')).toBeDefined();
});

it('preserves overt content across all nine presentations with nested delimiters', () => {
  for (const form of treeForms) {
    const tree = drawTree('she said “he (quietly) said ‘we left.’”', form);
    const words = tree.nodes.filter(node => tree.kind === 'dependency' || !node.children.length)
      .map(node => node.label.split('|')[0]);
    for (const word of ['she', 'he', 'quietly', 'we', 'left']) expect(words, form).toContain(word);
    expect(words.filter(word => word === 'said'), form).toHaveLength(2);
  }
});

it.each([' [root leaf] ', '(S (NP (PRP she)) (VP (VBD left)))', 'root\n  leaf', '[the cat slept.]'])('preserves explicit structures in %s', input => {
  expect(isWrittenTreeInput(input)).toBe(true);
  expect(() => drawTree(input)).not.toThrow();
});
