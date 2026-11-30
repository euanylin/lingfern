import { expect, it } from 'vitest';
import { drawTree, treeText } from '../src/shared/tree';

type Edge = [word: string, governor: string, relation: string];

function expectDependencies(source: string, root: string, edges: Edge[]) {
  const tree = drawTree(source, 'dependency');
  const node = (word: string) => tree.nodes.find(part => part.label === word);
  expect(tree.nodes.find(part => part.id === tree.root)?.label).toBe(root);
  for (const [word, governor, relation] of edges) {
    expect(node(word)?.role, word).toBe(relation);
    expect(node(governor)?.children, `${governor} → ${word}`).toContain(node(word)?.id);
  }
}

it.each([
  ['Several years ago I developed a test.', 'developed', 'years', 'test'],
  ['Several years ago, I developed a test.', 'developed', 'years', 'test'],
  ['I developed a test several years ago.', 'developed', 'years', 'test'],
  ['I met the guide three hours ago.', 'met', 'hours', 'guide'],
])('keeps the duration separate from the object in %s', (source, verb, unit, object) => {
  expectDependencies(source, verb, [[unit, 'ago', 'obl:unmarked'], ['ago', verb, 'advmod'], [object, verb, 'obj']]);
  const structure = treeText(drawTree(source));
  expect(structure).toMatch(new RegExp(`\\[ADVP \\[NP .*\\[NNS ${unit}\\]\\] \\[RB ago\\]\\]`, 'u'));
});

it('accepts ordinary, approximate and compound duration measures', () => {
  expectDependencies('A year ago this tree died.', 'died', [['year', 'ago', 'obl:unmarked'], ['ago', 'died', 'advmod']]);
  expectDependencies('The experiment ended three seconds ago.', 'ended', [['experiment', 'ended', 'nsubj'], ['three', 'seconds', 'nummod'], ['seconds', 'ago', 'obl:unmarked'], ['ago', 'ended', 'advmod']]);
  expectDependencies('The exchange started two business days ago.', 'started', [['exchange', 'started', 'nsubj'], ['business', 'days', 'compound'], ['days', 'ago', 'obl:unmarked'], ['ago', 'started', 'advmod']]);
  expectDependencies('I arrived about two hours ago.', 'arrived', [['about', 'two', 'advmod'], ['two', 'hours', 'nummod'], ['hours', 'ago', 'obl:unmarked']]);
});

it('keeps an ordinary temporal preposition and the adjacent finite clause', () => {
  expectDependencies('I waited for two hours.', 'waited', [['for', 'hours', 'case'], ['hours', 'waited', 'obl']]);
  expectDependencies('He arrived before the match ended.', 'arrived', [['before', 'ended', 'mark'], ['match', 'ended', 'nsubj'], ['ended', 'arrived', 'advcl']]);
});

it('makes the overt degree adverb and the elliptical comparative standard separate constituents', () => {
  const source = 'They did it more than ever before.';
  expect(treeText(drawTree(source))).toContain('[ADVP [RBR more] [SBAR [IN than] [ADVP [RB ever] [ADVP [RB before]]]]]');
  expect(treeText(drawTree(source, 'xbar'))).toContain("[AdvP [Adv' [Adv more] [CP [C' [C than]");
  expectDependencies(source, 'did', [['it', 'did', 'obj'], ['more', 'did', 'advmod'], ['than', 'before', 'mark'], ['ever', 'before', 'advmod'], ['before', 'more', 'advcl']]);
});

it('generalizes temporal comparative standards without reclassifying numeric comparatives', () => {
  expectDependencies('They did it less than ever.', 'did', [['less', 'did', 'advmod'], ['than', 'ever', 'mark'], ['ever', 'less', 'advcl']]);
  expectDependencies('They worked harder than ever before.', 'worked', [['harder', 'worked', 'advmod'], ['before', 'harder', 'advcl']]);
  expectDependencies('She is happier than ever before.', 'happier', [['is', 'happier', 'cop'], ['before', 'happier', 'advcl']]);
  expectDependencies('More than three birds flew past.', 'flew', [['birds', 'flew', 'nsubj'], ['three', 'birds', 'nummod'], ['More', 'three', 'advmod'], ['than', 'More', 'fixed']]);
});

it('keeps measured equatives and the standard after an adjective’s own complement', () => {
  expectDependencies('The relay finished as early as ten seconds ago.', 'finished', [['ten', 'seconds', 'nummod'], ['seconds', 'early', 'obl'], ['early', 'ago', 'advmod'], ['ago', 'finished', 'advmod']]);
  expectDependencies('In early April, I arrived as late as three days ago.', 'arrived', [['three', 'days', 'nummod'], ['days', 'late', 'obl'], ['late', 'ago', 'advmod'], ['ago', 'arrived', 'advmod']]);
  expectDependencies('With many species now closer to extinction than ever before, the group expanded.', 'expanded', [
    ['species', 'closer', 'nsubj'], ['extinction', 'closer', 'obl'], ['than', 'before', 'mark'], ['ever', 'before', 'advmod'], ['before', 'closer', 'advcl'],
  ]);
});
