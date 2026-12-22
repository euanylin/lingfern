import { expect, it } from 'vitest';
import { drawModelConstituency, drawTree, treeText, type TreeDiagram } from '../src/shared/tree';
import { isTraceLabel } from '../src/shared/tree-movement';

const compact = (tree: TreeDiagram) => treeText(tree).replace(/\n\s*/gu, ' ');
const xbar = (source: string) => compact(drawTree(source, 'xbar'));

it.each([
  ['The child slept soundly.', "[V' [V' [V slept]] [AdvP [Adv' [Adv soundly]]]]"],
  ['The child slept on the couch.', "[V' [V' [V slept]] [PP [P' [P on]"],
  ['The child relied on her aunt.', "[V' [V relied] [PP [P' [P on]"],
  ['They put the book on the table.', "[V' [V put] [NP [Det the] [N' [N book]]] [PP [P' [P on]"],
  ['They put the book there.', "[V' [V put] [NP [Det the] [N' [N book]]] [AdvP [Adv' [Adv there]]]"],
  ['Where did she put the book?', "[V' [V put] [NP [Det the] [N' [N book]]] [AdvP t₁]]"],
  ['When will she put the book down?', "[V' [V' [V put] [NP [Det the] [N' [N book]]] [PRT [Prt down]]] [AdvP t₁]]"],
  ['The portrait of the poet hung in the hall.', "[NP [Det The] [N' [N portrait] [PP [P' [P of]"],
  ['The book on the shelf fell.', "[NP [Det The] [N' [N' [N book]] [PP [P' [P on]"],
  ['The book she bought is new.', "[NP [Det The] [N' [N' [N book₁]] [CP"],
  ['The fact that they left surprised me.', "[NP [Det The] [N' [N fact] [CP [C' [C that]"],
  ['The claim the mayor resigned surprised us.', "[NP [Det The] [N' [N claim] [CP [C' [C ∅]"],
  ['The claim the mayor rejected surprised us.', "[NP [Det The] [N' [N' [N claim₁]] [CP [C' [C ∅]"],
  ['They were fond of music.', "[A' [A fond] [PP [P' [P of]"],
  ['They were happy in London.', "[A' [A' [A happy]] [PP [P' [P in]"],
  ['With the lights flashing, the train left.', "[P' [P With] [SC [NP [Det the] [N' [N lights]]] [VP [V' [V flashing]]]]]"],
  ['To read the book takes time.', "[T' [T pres] [VP [V' [V takes]"],
  ['Her plan is to leave.', "[V' [V t₁] [TP [T' [T to] [VP [V' [V leave]]]]]"],
])('keeps the licensed projection for %s', (source, structure) => {
  expect(xbar(source)).toContain(structure);
});

it.each([
  ['Never did she complain.', 'did', 1],
  ['Only then did we understand.', 'did', 1],
  ['Had I known, I would have stayed.', 'Had', 2],
  ['Is she?', 'Is', 1],
  ['Will she?', 'Will', 1],
  ['Have you a pen?', 'Have', 2],
] as const)('pairs the overt C head and all lower copies in %s', (source, auxiliary, copies) => {
  for (const form of ['xbar', 'bare'] as const) {
    const tree = drawTree(source, form);
    const terminal = tree.nodes.find(node => node.label === `${auxiliary}₁` && !node.children.length);
    const gaps = tree.nodes.filter(node => isTraceLabel(node.label));
    expect(terminal, form).toBeDefined();
    expect(gaps.map(node => node.label), form).toEqual(Array<string>(copies).fill('t₁'));
    if (form === 'xbar') {
      const parent = (id: string) => tree.nodes.find(node => node.children.includes(id))?.label;
      expect(parent(terminal!.id)).toBe('C');
      expect(gaps.map(node => parent(node.id))).toEqual(copies === 2 ? ['T', 'V'] : ['T']);
    }
  }
});

it.each([
  ['The answer is, "Yes!"', 'Yes', 'is', 'answer', 'nsubj'],
  ['Her response was: “Absolutely.”', 'Absolutely', 'was', 'response', 'nsubj'],
  ['The reply was, "I agree."', 'agree', 'was', 'reply', 'nsubj:outer'],
  ['The only problem is that we are late.', 'late', 'is', 'problem', 'nsubj:outer'],
  ['The idea may be that we should wait.', 'wait', 'be', 'idea', 'nsubj:outer'],
  ['Their hope had been that the rain would stop.', 'stop', 'been', 'hope', 'nsubj:outer'],
  ['Her plan is to leave.', 'leave', 'is', 'plan', 'nsubj:outer'],
  ['Was her plan to leave?', 'leave', 'Was', 'plan', 'nsubj:outer'],
  ['Is your hope that they return?', 'return', 'Is', 'hope', 'nsubj:outer'],
] as const)('links a copular predicate and its outer subject in %s', (source, predicate, copula, subject, role) => {
  const tree = drawTree(source, 'dependency');
  const word = (value: string) => tree.nodes.find(node => node.label === value)!;
  expect(tree.root).toBe(word(predicate).id);
  expect(word(predicate).children).toEqual(expect.arrayContaining([word(copula).id, word(subject).id]));
  expect(word(copula).role).toBe('cop');
  expect(word(subject).role).toBe(role);
});

it('keeps the adjective as the predicate with extraposed it and a finite clausal subject', () => {
  const tree = drawTree('It is clear that the report was delayed.', 'dependency');
  const clear = tree.nodes.find(node => node.label === 'clear')!;
  const delayed = tree.nodes.find(node => node.label === 'delayed')!;
  expect(tree.root).toBe(clear.id);
  expect(clear.children).toContain(delayed.id);
  expect(delayed.role).toBe('csubj');
  expect(tree.nodes.find(node => node.label === 'It')?.role).toBe('expl');
});

it.each([
  ['Medicine was also studied, especially in southern Italy.', 'Medicine', 'was', 'studied'],
  ['His skill in getting answers for taxpayers will be sorely missed.', 'skill', 'be', 'missed'],
  ['The applicants were finally accepted.', 'applicants', 'were', 'accepted'],
  ['The results were not included.', 'results', 'were', 'included'],
] as const)('keeps a verbal passive with a medial adverb in %s', (source, patient, auxiliary, participle) => {
  const tree = drawTree(source, 'dependency');
  const word = (value: string) => tree.nodes.find(node => node.label === value)!;
  expect(tree.root).toBe(word(participle).id);
  expect(word(participle).children).toEqual(expect.arrayContaining([word(auxiliary).id, word(patient).id]));
  expect(word(auxiliary).role).toBe('aux:pass');
  expect(word(patient).role).toBe('nsubj:pass');
  expect(xbar(source)).toContain(`[V ${participle}]`);
});

it.each([
  ['There were two people talking in the hall.', 'were', 'people', 'talking'],
  ['There is a child reading a book.', 'is', 'child', 'reading'],
  ['Is there someone waiting?', 'Is', 'someone', 'waiting'],
  ['There were several letters written by students.', 'were', 'letters', 'written'],
] as const)('keeps existential be as head and the reduced relative with its nominal in %s', (source, root, subject, modifier) => {
  const tree = drawTree(source, 'dependency');
  const word = (label: string) => tree.nodes.find(node => node.label === label)!;
  expect(tree.root).toBe(word(root).id);
  expect(word(root).children).toContain(word(subject).id);
  expect(word(subject).children).toContain(word(modifier).id);
  expect(word(subject).role).toBe('nsubj');
  expect(word(modifier).role).toBe('acl');
});

it('keeps the whole nominal associate after inverted existential be', () => {
  const source = 'Is there any kind of public transport available?';
  const tree = drawTree(source, 'dependency');
  const word = (label: string) => tree.nodes.find(node => node.label === label)!;
  expect(tree.root).toBe(word('Is').id);
  expect(word('Is').children).toEqual(expect.arrayContaining([word('there').id, word('kind').id]));
  expect(word('there').role).toBe('expl');
  expect(word('kind').children).toEqual(expect.arrayContaining([word('transport').id, word('available').id]));
  expect(word('transport').role).toBe('nmod');
  expect(word('available').role).toBe('amod');
  expect(xbar('Was she to leave at six?')).toContain("[C' [C Was₁] [TP");
});

it.each([
  ['"Wonderful!" Winston beams.', 'Wonderful', 'Winston', 'beams', 'parataxis'],
  ['“Terrific!” Nora exclaimed.', 'Terrific', 'Nora', 'exclaimed', 'ccomp'],
] as const)('preserves the exclamation and its attribution in %s', (source, interjection, speaker, verb, role) => {
  expect(compact(drawTree(source))).toContain(`[ADJP [JJ ${interjection}]] [. !]`);
  const tree = drawTree(source, 'dependency');
  const word = (label: string) => tree.nodes.find(node => node.label === label)!;
  expect(tree.root).toBe(word(verb).id);
  expect(word(interjection).role).toBe(role);
  expect(word(speaker).role).toBe('nsubj');
  expect(word(verb).children).toEqual(expect.arrayContaining([word(interjection).id, word(speaker).id]));
});

it('keeps the entire nominal when an installed phrase analysis supplies a flat genitive', () => {
  const source = "John's book fell.";
  const model = "(S1 (S (NP (NNP John) (POS 's) (NN book)) (VP (VBD fell)) (. .)))";
  const tree = drawModelConstituency(source, model, 'xbar');
  expect(compact(tree)).toContain("[NP [DP [NP [N' [N John]]] [D' [D 's]]] [N' [N book]]]");
  for (const form of ['xbar', 'bare'] as const) {
    expect(compact(drawModelConstituency(source, model, form))).toBe(compact(drawTree(source, form)));
  }
});

it('keeps a written chain with index 99 and gives a raised head an available index', () => {
  const source = '[S [NP [DT the] [NN book₉₉]] [VP [VBD was] [VP [VBN read] t₉₉]]]';
  for (const form of ['xbar', 'bare'] as const) {
    const tree = drawTree(source, form);
    const labels = tree.nodes.filter(node => !node.children.length).map(node => node.label);
    expect(labels).toEqual(['the', 'book₉₉', 'was₁', 't₁', 'read', 't₉₉']);
  }
});
