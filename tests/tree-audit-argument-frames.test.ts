import { expect, it } from 'vitest';
import { drawTree, treeText } from '../src/shared/tree';

it.each([
  'Please update whatever you need to update.',
  'Please update whatever you need to.',
])('uses the imperative predicate as the root in %s', source => {
  expect(treeText(drawTree(source))).toContain('[ADVP [RB Please]] [VP [VB update]');
  expect(treeText(drawTree(source, 'dependency')).split('\n')).toContain('2 update 0 root');
});

it('retains the separate matrix predicate after a bare concessive', () => {
  const source = 'Try as she might, she could not open it.';
  expect(treeText(drawTree(source, 'dependency')).split('\n')).toContain('9 open 0 root');
});

it.each([
  ['It takes children four minutes to cross the bridge.', '[NP [NNS children]] [NP [CD four] [NNS minutes]]', ['1 It 2 expl', '3 children 2 iobj', '4 four 5 nummod', '5 minutes 2 obj', '7 cross 2 csubj']],
  ['It took two hours to copy the files.', '[NP [CD two] [NNS hours]]', ['1 It 2 expl', '3 two 4 nummod', '4 hours 2 obj', '6 copy 2 csubj']],
  ['It took us an hour to get there.', '[NP [PRP us]] [NP [DT an] [NN hour]]', ['1 It 2 expl', '3 us 2 iobj', '5 hour 2 obj', '7 get 2 csubj']],
  ['It will take Elena two weeks to finish.', '[NP [NNP Elena]] [NP [CD two] [NNS weeks]]', ['1 It 3 expl', '2 will 3 aux', '4 Elena 3 iobj', '6 weeks 3 obj', '8 finish 3 csubj']],
  ['It takes passengers about four minutes to board.', '[NP [NNS passengers]] [NP [QP [IN about] [QP [CD four]]] [NNS minutes]]', ['1 It 2 expl', '3 passengers 2 iobj', '4 about 5 advmod', '5 four 6 nummod', '6 minutes 2 obj', '8 board 2 csubj']],
  ['It takes four minutes for the children to cross the bridge.', '[NP [CD four] [NNS minutes]] [SBAR [IN for]', ['1 It 2 expl', '3 four 4 nummod', '4 minutes 2 obj', '7 children 9 nsubj', '9 cross 2 csubj']],
] as const)('separates the experiencer, duration and activity in %s', (source, constituents, dependencies) => {
  expect(treeText(drawTree(source))).toContain(constituents);
  expect(treeText(drawTree(source, 'dependency')).split('\n')).toEqual(expect.arrayContaining([...dependencies]));
});

it.each([
  ['He took four minutes to explain.', ['1 He 2 nsubj', '3 four 4 nummod', '4 minutes 2 obj']],
  ['It took children to the park to see the turtles.', ['1 It 2 nsubj', '3 children 2 obj', '6 park 2 obl', '8 see 2 advcl']],
] as const)('keeps the referential subject and its dependents in %s', (source, dependencies) => {
  expect(treeText(drawTree(source, 'dependency')).split('\n')).toEqual(expect.arrayContaining([...dependencies]));
});
