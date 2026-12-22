import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { editableTree } from '../src/app/StructureTools';
import { convertTheory } from '../src/shared/theory-conversion';
import { drawModelConstituency, drawTree, treeText, type TreeDiagram } from '../src/shared/tree';
import { anchorMovements, movementPairs } from '../src/shared/tree-movement';
import { theoryPresets } from '../src/shared/tree-theory';
import { diagnose, syntaxTerminals } from '../src/shared/tree-validation';
import { posLookup } from '../src/shared/wordnet-pos';

const dictionary = (file: string) => JSON.parse(readFileSync(`public/dictionary/oewn-2025/${file}.json`, 'utf8'));
const lookup = posLookup(new Map([...'abcdefghijklmnopqrstuvwxyz0'].map(key => [key, dictionary('pos-' + key)])), dictionary('forms'));
const question = 'Which book did the professor who teaches linguistics recommend that the students read before they submitted their final essays';

function edge(tree: TreeDiagram, word: string, head: string, role: string) {
  const child = tree.nodes.find(node => node.label === word)!;
  expect(child.role, word).toBe(role);
  expect(tree.nodes.find(node => node.children.includes(child.id))?.label, word).toBe(head);
}

it.each([['rules', undefined], ['dictionary', lookup]] as const)('keeps both WH chains with or without a final stop (%s)', (_, pos) => {
  for (const stop of ['', '?']) {
    const source = question + stop;
    const tree = anchorMovements(drawTree(source, 'constituency', pos));
    expect(treeText(tree)).toContain('[S t₁ [VP [VBZ teaches]');
    expect(treeText(tree)).toContain('[NN linguistics]');
    expect(treeText(tree)).toContain('[VP [VB read] t₂ [SBAR [IN before]');
    expect(treeText(tree)).toContain('[WHNP₂ [WDT Which]');
    expect(movementPairs(tree.nodes, tree.root)).toHaveLength(2);
    expect(syntaxTerminals(tree)).toEqual([...question.split(' '), ...(stop ? [stop] : [])]);
    const dep = drawTree(source, 'dependency', pos);
    edge(dep, 'professor', 'recommend', 'nsubj');
    edge(dep, 'teaches', 'professor', 'acl:relcl');
    edge(dep, 'who', 'teaches', 'nsubj');
    edge(dep, 'book', 'read', 'obj');
    edge(dep, 'read', 'recommend', 'ccomp');
    edge(dep, 'students', 'read', 'nsubj');
    edge(dep, 'submitted', 'read', 'advcl');
    edge(dep, 'they', 'submitted', 'nsubj');
    edge(dep, 'before', 'submitted', 'mark');
    if (stop) edge(dep, stop, 'recommend', 'punct');
    const ccg = drawTree(source, 'ccg', pos);
    expect(ccg.nodes[0].label).toBe('S');
    expect(ccg.nodes.some(node => node.label === '?')).toBe(false);
  }
});

it.each([
  ['Which novel did the teacher, who lives here, say that Mary bought after she graduated?', 'novel', 'bought', 'graduated'],
  ['Which article did he say they wrote while the team waited?', 'article', 'wrote', 'waited'],
  ['What did they write when he arrived?', 'What', 'write', 'arrived'],
  ['What did he tell her that the children would read before they left?', 'What', 'read', 'left'],
  ['Which book did she say that he thought Mary bought before the train arrived?', 'book', 'bought', 'arrived'],
  ['I asked which poem the students read just before they left.', 'poem', 'read', 'left'],
])('places the missing object before the finite modifier in %s', (source, filler, verb, adjunct) => {
  const dep = drawTree(source, 'dependency');
  edge(dep, filler, verb, 'obj');
  edge(dep, adjunct, verb, 'advcl');
});

it.each([
  ['Who do you think arrived after the meeting ended?', 'Who', 'arrived'],
  ['Which student did the teacher say left before the bell rang?', 'student', 'left'],
  ['What did she say happened after he left?', 'What', 'happened'],
])('keeps the missing subject in the embedded clause of %s', (source, filler, verb) => {
  const dep = drawTree(source, 'dependency');
  edge(dep, filler, verb, 'nsubj');
  expect(dep.nodes.find(node => node.label === verb)?.role).toBe('ccomp');
});

it.each([
  ['Who did the staff say closed the door?', 'Who', 'closed', 'door'],
  ['Which child did you think painted the picture?', 'child', 'painted', 'picture'],
  ['What did the drivers believe caused the delay', 'What', 'caused', 'delay'],
])('recovers a finite past with an overt object under a bridge verb in %s', (source, filler, verb, object) => {
  for (const pos of [undefined, lookup]) {
    const dep = drawTree(source, 'dependency', pos);
    edge(dep, filler, verb, 'nsubj');
    edge(dep, object, verb, 'obj');
    expect(dep.nodes.find(node => node.label === verb)?.role).toBe('ccomp');
    const tree = drawTree(source, 'constituency', pos);
    expect(treeText(tree)).toContain('[S t₁ [VP [VBD '+verb+']');
    expect(movementPairs(tree.nodes, tree.root)).toHaveLength(1);
  }
});

it.each([
  ['Who did she think the child pushed?', 'pushed', 'obj'],
  ['Who did the club hire to repair the car?', 'hire', 'obj'],
  ['Who did you see carrying the tray?', 'see', 'obj'],
  ['What did the nurse want cleaned?', 'want', 'obj'],
  ['Who did they say was given a prize?', 'given', 'nsubj:pass'],
])('preserves the gap and voice of %s', (source, head, role) => {
  edge(drawTree(source, 'dependency'), source.split(' ')[0], head, role);
});

it('does not cross an interrogative boundary, duplicate an overt object or turn a PP into a clause', () => {
  for (const source of ['What did he ask whether she read?', 'What did he say that she read a book before he left?']) {
    expect(treeText(drawTree(source))).not.toMatch(/t[₀-₉]/u);
  }
  edge(drawTree('What did she read before them?', 'dependency'), 'before', 'them', 'case');
  expect(treeText(drawTree('She suggested that he had already left.'))).toContain('[VBD had]');
  expect(treeText(drawTree('The tests suggest that they have finished.'))).toContain('[VBP have]');
  expect(treeText(drawTree('I think that the students write papers.', 'xbar'))).toContain('[T pres] [VP [V\' [V write]');
  expect(treeText(drawTree('He said that the students read the book.'))).toContain('[VBD read]');
  expect(treeText(drawTree('She studies physics.'))).toContain('[NN physics]');
  expect(treeText(drawTree('She studies different topics.'))).toContain('[NNS topics]');
});

it('distinguishes a transferred nominal from a selected gerund before a clause boundary', () => {
  for (const pos of [undefined, lookup]) {
    const dep = drawTree('What did she say the city would build once it received funding?', 'dependency', pos);
    edge(dep, 'What', 'build', 'obj');
    edge(dep, 'received', 'build', 'advcl');
    edge(dep, 'funding', 'received', 'obj');
    edge(drawTree('They received training before they left.', 'dependency', pos), 'training', 'received', 'obj');
    expect(treeText(drawTree('They stopped working before she left.', 'constituency', pos))).toContain('[VBG working]');
  }
});

it('repairs a matrix predicate swallowed by a model relative only on aligned input', () => {
  const source = 'Which novel did the teacher who teaches music say that Mary bought after she graduated?';
  const time = '(SBAR (IN after) (S (NP (PRP she)) (VP (VBD graduated))))';
  const content = `(SBAR (IN that) (S (NP (NNP Mary)) (VP (VBD bought) ${time})))`;
  const buried = `(SBAR (S (NP (NN music)) (VP (VBP say) ${content})))`;
  const subject = `(NP (NP (DT the) (NN teacher)) (SBAR (WHNP (WP who)) (S (VP (VBZ teaches) ${buried}))))`;
  const wrong = `(S1 (SBARQ (WHNP (WDT Which) (NN novel)) (SQ (VP (AUX did) ${subject})) (. ?)))`;
  const text = treeText(drawModelConstituency(source, wrong));
  expect(text).toContain('[VP [VB say] [SBAR [IN that]');
  expect(text).toContain('[VBD bought] t₂ [SBAR [IN after]');
  expect(() => drawModelConstituency(source, wrong.replace('music', 'history'))).toThrow('TREE_PARSE');
});

it('preserves overt words, indices and the mandative reading through the editor projections', () => {
  const source = question + '?';
  const tree = editableTree(anchorMovements(drawTree(source)), source);
  for (const preset of ['basic', 'xbar', 'xbar-full', 'gb', 'bare', 'minimalist'] as const) {
    const view = convertTheory(tree, theoryPresets[preset]);
    expect(syntaxTerminals(view), preset).toEqual([...question.split(' '), '?']);
    expect(diagnose(view).filter(d => d.kind === 'constraint' || d.kind === 'data'), preset).toEqual([]);
    if (preset !== 'basic') expect(treeText(view), preset).toContain('subj');
  }
});
