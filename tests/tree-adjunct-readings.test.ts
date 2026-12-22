import { expect, it } from 'vitest';
import { drawTree, projectTreeInput, projectTreeModel, treeDiagramSchema, treeForms, treeSource, type TreeDiagram } from '../src/shared/tree';
import { dependencyReadings } from '../src/shared/tree-ambiguity';
import { movementPairs } from '../src/shared/tree-movement';

function links(tree: TreeDiagram) {
  const labels = new Map(tree.nodes.map(node => [node.id, node.label]));
  return movementPairs(tree.nodes, tree.root).map(({ trace, antecedent, index }) =>
    [labels.get(antecedent), labels.get(trace), index]);
}

const question = 'Which proposal did Laura say that the committee approved before the meeting ended?';
it.each(treeForms)('moves only the time clause and retains the object gap in %s', form => {
  const { diagram, readings = [] } = projectTreeInput(question, form);
  expect(readings.map(r => r.reading)).toEqual([
    'before the meeting ended · SBAR←VP (approved)', 'before the meeting ended · SBAR←VP (say)',
  ]);
  expect(diagram).toEqual(drawTree(question, form));
  expect(readings[0].diagram).toEqual(diagram);
  const [low, high] = readings.map(r => treeDiagramSchema.parse(structuredClone(r.diagram)));
  expect(treeSource(high)).not.toBe(treeSource(low));
  expect(links(high)).toEqual(links(low));
  if (form === 'constituency') expect(links(low)).toHaveLength(1);
  if (form === 'dependency') {
    expect(treeSource(low)).toContain('2 proposal 9 obj');
    expect(treeSource(low)).toContain('9 approved 5 ccomp');
    expect(treeSource(high)).toBe(treeSource(low).replace('13 ended 9 advcl', '13 ended 5 advcl'));
  }
  if (form === 'bare' || form === 'xbar') {
    expect(readings.every(r => r.basis?.form === 'constituency')).toBe(true);
    expect(readings[1].basis).not.toEqual(readings[0].basis);
  }
});

it.each([
  ['They said she would return after the rain stopped.', 'return', 'said'],
  ['I believed that he left because it was late.', 'left', 'believed'],
])('finds both hosts in %s', (source, low, high) => {
  const { readings = [] } = projectTreeInput(source, 'dependency');
  expect(readings.map(r => r.reading.split(' · ')[1])).toEqual(['SBAR←VP (' + low + ')', 'SBAR←VP (' + high + ')']);
});

it.each([
  'She opened the window before they left.',
  'She said “He left before we arrived.”',
  'The girl who left before the boy arrived came home.',
  'They asked whether the files changed.',
  'She knew that the lights failed.',
])('respects closed or absent attachment sites in %s', source => {
  const { diagram, readings = [] } = projectTreeInput(source, 'dependency');
  for (const options of [readings, dependencyReadings(diagram)]) {
    expect(options.some(r => r.reading.includes('SBAR←'))).toBe(false);
  }
});

it.each([2, 5])('preserves the installed parser’s selected governor %i and offers the other one', governor => {
  const source = 'She reported that they left before the train arrived.';
  const output = [
    '1 She she PRON PRP _ 2 nsubj _ _',
    '2 reported report VERB VBD _ 0 root _ _',
    '3 that that SCONJ IN _ 5 mark _ _',
    '4 they they PRON PRP _ 5 nsubj _ _',
    '5 left leave VERB VBD _ 2 ccomp _ _',
    '6 before before SCONJ IN _ 9 mark _ _',
    '7 the the DET DT _ 8 det _ _',
    '8 train train NOUN NN _ 9 nsubj _ _',
    '9 arrived arrive VERB VBD _ ' + governor + ' advcl _ _',
    '10 . . PUNCT . _ 2 punct _ _',
  ].join('\n').replaceAll(' ', '\t');
  const { diagram, readings = [] } = projectTreeModel({ source, form: 'dependency', output });
  expect(readings).toHaveLength(2);
  expect(readings[0].diagram).toEqual(diagram);
  const original = treeSource(diagram);
  const edge = '9 arrived ' + governor + ' advcl';
  expect(original).toContain(edge);
  expect(treeSource(readings[1].diagram)).toBe(original.replace(edge, '9 arrived ' + (governor === 2 ? 5 : 2) + ' advcl'));
  expect(projectTreeInput(original, 'dependency').readings).toBeUndefined();
});

it('offers independent modifiers one at a time without mutating a dependency diagram', () => {
  const source = 'She saw a girl with a telescope and he saw a boy with a camera.';
  const diagram = drawTree(source, 'dependency');
  const before = treeSource(diagram).split('\n');
  const options = dependencyReadings(diagram);
  expect(options.slice(1).map(r => r.reading)).toEqual(['with a telescope · PP←NP (girl)', 'with a camera · PP←NP (boy)']);
  for (const option of options.slice(1)) {
    const after = treeSource(option.diagram).split('\n');
    expect(after.filter((edge, index) => before[index] !== edge)).toHaveLength(1);
  }
  expect(treeSource(diagram).split('\n')).toEqual(before);
});
