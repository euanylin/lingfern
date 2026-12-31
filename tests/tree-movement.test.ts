import treeFont from '../src/app/fern-tree-font.json';
import { expect, it } from 'vitest';
import { drawTree, layoutTree, moveConstituent, movementTargets, renameNode, sentenceFileName, treeFileName, treePdf, treeSvg, treeText, treeDiagramSchema, cancelMovement, type TreeDiagram } from '../src/shared/tree';
import { readTreeJson, syntaxAnalysis, treeJson } from '../src/shared/tree-diagram';
import { reverseMovement } from '../src/shared/tree-edit';
import { anchorMovements, isTraceLabel, labelIndex, movementPairs, nextIndex, normalizeMovementLabel, subscript, withIndex, withoutIndex } from '../src/shared/tree-movement';
import { lookup } from './fixtures/treeWordNet';

const traceLabel = (diagram: TreeDiagram) => diagram.nodes.find(node => isTraceLabel(node.label))?.label;
const indexed = (diagram: TreeDiagram, prefix: string) => diagram.nodes.find(node => node.label.startsWith(prefix) && labelIndex(node.label) !== undefined)?.label;

const pairs = (tree: TreeDiagram) => movementPairs(tree.nodes, tree.root);

it('reads and writes a movement index in a label', () => {
  expect(subscript(12)).toBe('₁₂');
  expect(withIndex('what', 2)).toBe('what₂');
  expect(withIndex('what₉', 3)).toBe('what₃');
  expect(withoutIndex('what₂')).toBe('what');
  expect(isTraceLabel('t₁')).toBe(true);
  expect(isTraceLabel('∅₂')).toBe(true);
  expect(isTraceLabel('t')).toBe(false);
  expect(isTraceLabel('the')).toBe(false);
  expect(nextIndex(['what₁', 't₂', 'book'])).toBe(3);
  expect(normalizeMovementLabel('what₁|Wh')).toBe('what₁|Wh');
  expect(labelIndex('what₁|Wh')).toBe(1);
  expect(withoutIndex('what₁|Wh')).toBe('what|Wh');
  expect(withIndex('what₁|Wh', 2)).toBe('what₂|Wh');
});

it('coindexes the constituent that moved with the trace it left behind', () => {
  const whQuestion = drawTree('what did you see', 'constituency', lookup);
  expect(traceLabel(whQuestion)).toBe('t₁');
  expect(indexed(whQuestion, 'what')).toBe('what₁');
  // Subject extraction leaves a subject trace even without auxiliary inversion.
  const subjectQuestion = drawTree('who wrote this letter', 'constituency', lookup);
  expect(traceLabel(subjectQuestion)).toBe('t₁');
  expect(indexed(subjectQuestion, 'who')).toBe('who₁');
  // An object relative, in its wh and zero forms.
  expect(traceLabel(drawTree('the book which I read is good', 'constituency', lookup))).toBe('t₁');
  expect(indexed(drawTree('the book which I read is good', 'constituency', lookup), 'which')).toBe('which₁');
  const zero = drawTree('the book I read is good', 'constituency', lookup);
  expect(traceLabel(zero)).toBe('t₁');
  expect(indexed(zero, 'book')).toBe('book₁');
  // A pied-piped relative leaves an adverbial trace.
  const pied = drawTree('the city in which I live is old', 'constituency', lookup);
  expect(traceLabel(pied)).toBe('t₁');
  expect(indexed(pied, 'which')).toBe('which₁');
  // A passive moves its subject out of the object slot; a "by" phrase is the evidence.
  const passive = drawTree('the letter was written by my father', 'constituency', lookup);
  expect(traceLabel(passive)).toBe('t₁');
  expect(indexed(passive, 'letter')).toBe('letter₁');
  // A cleft leaves a subject gap in its relative clause.
  const cleft = drawTree('it was John who broke the window', 'constituency', lookup);
  expect(traceLabel(cleft)).toBe('t₁');
  expect(indexed(cleft, 'who')).toBe('who₁');
});

it('leaves clauses without movement alone', () => {
  // Appositives, complements and adjectival predicates do not acquire extraction gaps.
  for (const sentence of ['she has been working all day', 'the window was broken', 'she is tired', 'she herself arrived', 'the fact that she left is sad', 'he said that the world is flat']) {
    const diagram = drawTree(sentence, 'constituency', lookup);
    expect(traceLabel(diagram), sentence).toBeUndefined();
    expect(diagram.nodes.every(node => labelIndex(node.label) === undefined), sentence).toBe(true);
  }
});

it('links a subject-relative that to the subject gap and keeps content that unindexed', () => {
  const relative = 'The birds that grew tired fell.';
  expect(treeText(drawTree(relative, 'constituency', lookup))).toContain('[SBAR [WHNP [WDT that₁]] [S t₁ [VP');
  expect(treeText(drawTree(relative, 'dependency', lookup))).toContain('4 grew 2 acl:relcl');
  const ccg = drawTree(relative, 'ccg', lookup);
  expect(ccg.nodes[0].label).toBe('S');
  expect(ccg.nodes.some(node => node.label === '?')).toBe(false);
  for (const [sentence, marker] of [['The claim that she left surprised me.', '[IN that]'], ['That was true.', '[DT That]']]) {
    const diagram = drawTree(sentence, 'constituency', lookup);
    expect(treeText(diagram)).toContain(marker);
    expect(traceLabel(diagram)).toBeUndefined();
  }
});

it('keeps movement in phrase presentations and overt words in dependencies', () => {
  for (const form of ['constituency', 'xbar', 'bare', 'tag', 'cst', 'ast', 'feature'] as const) {
    const text = treeText(drawTree('what did you see', form, lookup));
    expect(text, form).toContain('₁');
  }
  for (const form of ['ccg', 'dependency'] as const) expect(treeText(drawTree('what did you see', form, lookup))).not.toContain('₁');
  const feature = drawTree('what did you see', 'feature', lookup);
  expect(feature.nodes.some(node => node.label.startsWith('what₁|'))).toBe(true);
  expect(pairs(feature)).toHaveLength(1);
});

it('names a saved diagram after its words, not its notation', () => {
  const diagram = drawTree('what did you see', 'constituency', lookup);
  expect(treeFileName(diagram)).toBe('what-did-you-see');
  expect(sentenceFileName('what did you see')).toBe('what-did-you-see');
});

it('draws only parent-child branches for coindexed phrase nodes', () => {
  const indexed = layoutTree(drawTree('(S A₁ B₂ t₂ t₁)'), () => 48);
  const plain = layoutTree(drawTree('(S A B t t)'), () => 48);
  expect(indexed.edges).toEqual(plain.edges);
  expect(indexed.edges).toHaveLength(4);
  expect([indexed.width, indexed.height]).toEqual([plain.width, plain.height]);
  const svg = treeSvg(indexed, { line: '#000' });
  expect(svg).not.toContain('<path');
  expect(svg.match(/<line /g)).toHaveLength(4);
  expect(svg).toContain('t₂');
  const pdf = new TextDecoder().decode(treePdf(indexed, treeFont));
  expect(pdf.match(/^S$/gm)).toHaveLength(4);
  expect(pdf).not.toContain('\nh\nf\n');
});

it('moves a whole subtree through two sites and restores either trace after a round trip', () => {
  const start = drawTree('[CP [C that] [TP [NP she] [VP saw [DP the cat] yesterday]]]');
  const id = (d: TreeDiagram, label: string) => d.nodes.find(node => node.label === label)!.id;
  const dp = id(start, 'DP'), tp = id(start, 'TP');
  const first = moveConstituent(start, dp, tp);
  expect(treeText(first)).toBe('[CP [C that] [TP [DP₁ the cat] [NP she] [VP saw t₁ yesterday]]]');
  const second = moveConstituent(first, dp, first.root);
  expect(treeText(second)).toBe('[CP [DP₁ the cat] [C that] [TP t₁ [NP she] [VP saw t₁ yesterday]]]');
  expect(pairs(second)).toHaveLength(2);
  const independent = moveConstituent(second, id(second, 'NP'), id(second, 'C'));
  expect(treeText(independent)).toBe('[CP [DP₁ the cat] [C [NP₂ she] that] [TP t₁ t₂ [VP saw t₁ yesterday]]]');
  expect(pairs(independent).map(pair => pair.index).sort()).toEqual([1, 1, 2]);
  expect(cancelMovement(independent, id(independent, 'NP₂')).diagram).toEqual(second);
  const movedAgain = moveConstituent(independent, dp, id(independent, 'C'));
  expect(pairs(movedAgain).map(pair => pair.index).sort()).toEqual([1, 1, 1, 2]);
  for (const saved of [treeDiagramSchema.parse(JSON.parse(JSON.stringify(second))), drawTree(treeText(second))]) {
    expect(() => cancelMovement(saved, id(saved, 'DP₁'))).toThrow('TREE_CHOOSE_TRACE');
    const intermediate = saved.nodes.find(node => node.label === 'TP')!.children[0];
    const back = cancelMovement(saved, intermediate);
    expect(treeText(back.diagram)).toBe(treeText(first));
    expect(treeText(cancelMovement(back.diagram, back.selected).diagram)).toBe(treeText(start));
    const original = saved.nodes.find(node => node.label === 'VP')!.children[1];
    expect(treeText(cancelMovement(saved, original).diagram)).toBe('[CP [C that] [TP t₁ [NP she] [VP saw [DP₁ the cat] yesterday]]]');
  }
  expect(treeText(start)).toBe('[CP [C that] [TP [NP she] [VP saw [DP the cat] yesterday]]]');
  for (const target of [dp, id(start, 'cat'), id(start, 'VP')]) expect(moveConstituent(start, dp, target)).toBe(start);
  const trace = id(first, 't₁');
  expect(moveConstituent(first, trace, first.root)).toBe(first);
  expect(moveConstituent(first, dp, trace)).toBe(first);
  expect(moveConstituent(start, start.root, dp)).toBe(start);
});

it.each(['ast', 'feature'] as const)('returns the exact dropped word to its old position in %s', form => {
  for (const [sentence, label] of [['The girl from France reads.', 'France'], ['John likes Jill.', 'Jill']]) {
    const original = drawTree(sentence, form);
    const from = original.nodes.find(node => node.label.split('|')[0] === label)!;
    const to = original.nodes.find(node => node.label.split('|')[0] === 'NP')!;
    const moved = moveConstituent(original, from.id, to.id);
    const saved = readTreeJson(treeJson(moved).text);
    const [pair] = pairs(saved);
    expect(pair.antecedent).toBe(from.id);
    expect(anchorMovements(saved)).toEqual(saved);
    for (const id of [from.id, pair.trace]) {
      expect(cancelMovement(saved, id)).toEqual({ diagram: original, selected: from.id });
    }
  }
});

it('keeps an existing empty landing head when cancelling a manual move', () => {
  const original = drawTree('[CP C [TP [NP John] [VP [T did] leave]]]');
  const from = original.nodes.find(node => node.label === 'did')!;
  const to = original.nodes.find(node => node.label === 'C')!;
  const moved = moveConstituent(original, from.id, to.id);
  expect(pairs(moved)).toHaveLength(1);
  expect(cancelMovement(moved, from.id).diagram).toEqual(original);
});

it('recovers an unmarked manual trace only when the previous board reproduces the edit', () => {
  const original = drawTree('[CP C [TP [NP John] [VP [T did] leave]]]');
  const head = original.nodes.find(n => n.label === 'did')!.id;
  const target = original.nodes.find(n => n.label === 'C')!.id;
  const moved = moveConstituent(original, head, target);
  const trace = pairs(moved)[0].trace;
  const old = readTreeJson(treeJson(moved).text.replaceAll('"' + trace + '"', '"n999"'));
  const step = { previous: original };
  const before = structuredClone([old, original]);
  expect(treeText(old)).toBe(treeText(moved));
  expect(cancelMovement(old, head).diagram).not.toEqual(original);
  for (const id of [head, 'n999']) {
    expect(reverseMovement(old, id, () => true, step)).toEqual({ diagram: original, selected: head });
    expect(reverseMovement(moved, id === head ? id : trace, () => true, { previous: old }).diagram).toEqual(original);
  }
  expect([old, original]).toEqual(before);

  const changed = structuredClone(old);
  changed.nodes.find(n => n.label === 'leave')!.label = 'return';
  const reordered = structuredClone(old);
  reordered.nodes.find(n => n.label === 'TP')!.children.reverse();
  const annotated = structuredClone(old);
  annotated.nodes.find(n => n.label === 'John')!.role = 'subject';
  const analysis = syntaxAnalysis(treeText(old), { language: 'en', autoLanguage: true });
  const restored = { ...old, analysis };
  expect(reverseMovement(restored, head, () => true, { ...step, analysisAdded: true }).diagram).toEqual({ ...original, analysis });
  for (const other of [changed, reordered, annotated, restored, { ...old, form: 'ast' as const }]) {
    expect(reverseMovement(other, head, () => true, step)).toEqual(reverseMovement(other, head, () => true));
  }
  expect(reverseMovement(old, head, () => true, { previous: changed })).toEqual(reverseMovement(old, head, () => true));
});

it('does not move a label that becomes another trace when indexed', () => {
  const tree = drawTree('[S [NP X] [VP sits]]');
  const from = tree.nodes.find(node => node.label === 'X')!;
  const to = tree.nodes.find(node => node.label === 'VP')!;
  for (const label of ['e', 't', '∅', '⟨leaf⟩', 'e@4', 't@2', '∅@4', '⟨leaf⟩@A']) {
    const original = renameNode(tree, from.id, label);
    expect(movementTargets(original, from.id).size).toBe(0);
    expect(moveConstituent(original, from.id, to.id)).toBe(original);
  }
  for (const label of ['E', 'T', 'E₁', 'É', 'e-mail', 'tea', 'e|N', 'E@4']) {
    const original = renameNode(tree, from.id, label);
    const moved = moveConstituent(original, from.id, to.id);
    const saved = readTreeJson(treeJson(moved).text);
    expect(pairs(saved)).toHaveLength(1);
    expect(cancelMovement(saved, pairs(saved)[0].trace).diagram).toEqual(original);
  }
});

it('reattaches dependency subtrees without changing tokens, roles or word order', () => {
  const tree = drawTree('1 I 2 nsubj\n2 read 0 root\n3 books 2 obj');
  const [subject, verb, object] = ['I','read','books'].map(word => tree.nodes.find(node => node.label === word)!);
  const moved = moveConstituent(tree, object.id, subject.id);
  expect(moved.nodes.find(node => node.id === subject.id)!.children).toContain(object.id);
  expect(moved.nodes.find(node => node.id === verb.id)!.children).not.toContain(object.id);
  expect(moved.nodes.map(({ label, role, order }) => [label, role, order])).toEqual(tree.nodes.map(({ label, role, order }) => [label, role, order]));
});

it('treats a manually indexed pair the same way as an automatic one', () => {
  const diagram = treeDiagramSchema.parse({
    root: 'n1',
    nodes: [
      { id: 'n1', label: 'S', children: ['n2', 'n3'] },
      { id: 'n2', label: 'NP', children: ['n4'] },
      { id: 'n4', label: 'what₂', children: [] },
      { id: 'n3', label: 'VP', children: ['n5', 'n6'] },
      { id: 'n5', label: 'see', children: [] },
      { id: 'n6', label: 't₂', children: [] },
    ],
  });
  expect(pairs(diagram)).toHaveLength(1);
  const dependency = drawTree(treeText(diagram), 'dependency');
  expect(dependency.nodes.some(node => isTraceLabel(node.label))).toBe(false);
  expect(dependency.nodes.map(node => node.label)).toEqual(['what', 'see']);
  // Equal indices without a gap do not establish a direction.
  const linked = treeDiagramSchema.parse({
    root: 'n1',
    nodes: [
      { id: 'n1', label: 'S', children: ['n2', 'n3'] },
      { id: 'n2', label: 'Mary₁', children: [] },
      { id: 'n3', label: 'VP', children: ['n4'] },
      { id: 'n4', label: 'left₁', children: [] },
    ],
  });
  expect(pairs(linked)).toEqual([]);
  expect(cancelMovement(linked, 'n4').diagram).toBe(linked);
});

it('allocates a free movement index when the tree already uses 99', () => {
  const diagram = drawTree('(S known₉₉ t₉₉ new target)');
  const filler = diagram.nodes.find(node => node.label === 'new')!;
  const target = diagram.nodes.find(node => node.label === 'target')!;
  const linked = moveConstituent(diagram, filler.id, target.id);
  expect(linked.nodes.map(node => node.label)).toEqual(['S', 'known₉₉', 't₉₉', 'new₁', 'target', 't₁']);
  expect(pairs(linked)).toHaveLength(2);
  expect(() => nextIndex(Array.from({ length: 99 }, (_, index) => withIndex('used', index + 1)))).toThrow('TREE_MOVE_INDEX');
});

it('does not infer an arrow from the order of siblings with the same index', () => {
  const diagram = drawTree('(S A₁ B₁)');
  expect(pairs(diagram)).toHaveLength(0);
  expect(pairs({ ...diagram, nodes: [...diagram.nodes].reverse() })).toEqual(pairs(diagram));
});

it('keeps a word’s lexical subscript when moving and restoring it',()=>{
  const tree=drawTree('[S [NP H₂] [VP measured CO₂]]');
  const word=tree.nodes.find(n=>n.label==='CO₂')!;
  const moved=moveConstituent(tree,word.id,tree.root);
  expect(treeText(moved)).toBe('[S CO₂_₃ [NP H₂] [VP measured t₃]]');
  expect(pairs(moved)).toHaveLength(1);
  expect(cancelMovement(moved,word.id).diagram).toEqual(tree);
});

it.each(['PRO','pro'])('never cancels or overwrites a %s coindex when undoing movement',pronoun=>{
  const tree=drawTree('[TP [DP_1 Jo] [VP t_1 [V tries] [TP '+pronoun+'_1 [VP to leave]]]]');
  const control=tree.nodes.find(n=>n.label===pronoun+'₁')!;
  expect(pairs(tree)).toHaveLength(1);
  expect(cancelMovement(tree,control.id).diagram).toBe(tree);
  const restored=cancelMovement(tree,pairs(tree)[0].trace).diagram;
  expect(restored.nodes.map(n=>n.label)).toEqual(expect.arrayContaining(['DP₁',pronoun+'₁']));
  expect(pairs(restored)).toEqual([]);
});


it.each([
  ['the city where I live is old', 'where', 'ADVP'],
  ['the man who caught the ball is my uncle', 'who', 'S'],
  ['who wrote this letter', 'who', 'S'],
  ['which student won the prize', 'which', 'S'],
  ['whose car broke down', 'whose', 'S'],
  ['the book which fell was old', 'which', 'S'],
  ['what has she written', 'what', 'VP'],
  ['what did he say that Mary bought', 'what', 'VP'],
  ['who did you talk to', 'who', 'PP'],
  ['which chair did she sit on', 'which', 'PP'],
  ['to whom did you speak', 'whom', 'PP'],
  ['where did he put the book', 'where', 'ADVP'],
  ['when did she arrive', 'when', 'ADVP'],
  ['why did he leave', 'why', 'ADVP'],
  ['the city was founded', 'city', 'VP'],
  ['the letter has been written by Mary', 'letter', 'VP'],
  ['the students were given a test', 'students', 'VP'],
])('marks the actual extraction position: %s', (sentence, filler, parentLabel) => {
  const diagram = drawTree(sentence, 'constituency', lookup);
  const gap = diagram.nodes.find(node => isTraceLabel(node.label))!;
  expect(gap?.label).toBe('t₁');
  expect(indexed(diagram, filler)).toBe(`${filler}₁`);
  expect(diagram.nodes.find(node => node.children.includes(gap.id))?.label).toBe(parentLabel);
  expect(pairs(diagram)).toHaveLength(1);
  const dependency = drawTree(sentence, 'dependency', lookup);
  expect(dependency.nodes.map(node => node.label)).toEqual(sentence.split(' '));
  expect(dependency.nodes.some(node => isTraceLabel(node.label))).toBe(false);
});

it.each([
  ['I asked who wrote the letter', 'who'],
  ['I know who came', 'who'],
  ['she wondered which book he read', 'which'],
  ['I asked what she bought', 'what'],
  ['I know what he has written', 'what'],
  ['I know what he said that Mary bought', 'what'],
])('marks overt wh extraction inside an embedded clause: %s', (sentence, filler) => {
  const diagram = drawTree(sentence, 'constituency', lookup);
  expect(indexed(diagram, filler)).toBe(`${filler}₁`);
  expect(diagram.nodes.filter(node => isTraceLabel(node.label))).toHaveLength(1);
  expect(pairs(diagram)).toHaveLength(1);
  expect(drawTree(sentence, 'dependency', lookup).nodes.map(node => node.label)).toEqual(sentence.split(' '));
});

it.each([
  ['the letter from Mary was written by John', 'letter', 'Mary'],
  ['the book on the table was written by Mary', 'book', 'table'],
])('indexes the passive subject head rather than its modifier: %s', (sentence, head, modifier) => {
  const diagram = drawTree(sentence, 'constituency', lookup);
  expect(indexed(diagram, head)).toBe(`${head}₁`);
  expect(indexed(diagram, modifier)).toBeUndefined();
  expect(pairs(diagram)[0]?.antecedent).toBe(diagram.nodes.find(node => node.label === `${head}₁`)?.id);
});

it('keeps relative and passive chains separate without reindexing a trace as a filler', () => {
  const diagram = drawTree('the book which John read was written by Mary', 'constituency', lookup);
  expect(indexed(diagram, 'which')).toBe('which₁');
  expect(indexed(diagram, 'book')).toBe('book₂');
  expect(diagram.nodes.filter(node => isTraceLabel(node.label)).map(node => node.label)).toEqual(['t₁', 't₂']);
  expect(pairs(diagram)).toHaveLength(2);
});

it('retains every gap sharing a lexical antecedent in layout and exports', () => {
  const diagram = drawTree('the book I read was written by Mary', 'constituency', lookup);
  expect(indexed(diagram, 'book')).toBe('book₁');
  expect(diagram.nodes.filter(node => isTraceLabel(node.label)).map(node => node.label)).toEqual(['t₁', 't₁']);
  const layout = layoutTree(diagram);
  const svg = treeSvg(layout, { line: '#000' });
  expect(svg.match(/>t₁</gu)).toHaveLength(2);
  expect(svg).not.toContain('<path');
  expect(drawTree('the book I read was written by Mary', 'dependency', lookup).nodes.map(node => node.label)).toEqual('the book I read was written by Mary'.split(' '));
  expect(pairs(drawTree('(S book₁ (VP t₁ t₁))'))).toHaveLength(2);
  expect(pairs(drawTree('(S t₁ t₁)'))).toHaveLength(0);
});

it('does not let a nested clause gap suppress a matrix adverbial gap', () => {
  const diagram = drawTree('where did Mary put the book which John read', 'constituency', lookup);
  expect(indexed(diagram, 'which')).toBe('which₁');
  expect(indexed(diagram, 'where')).toBe('where₂');
  const gap = diagram.nodes.find(node => node.label === 't₂')!;
  expect(diagram.nodes.find(node => node.children.includes(gap.id))?.label).toBe('ADVP');
  expect(pairs(diagram)).toHaveLength(2);
});

it('keeps temporal adjuncts distinct from interrogative operators', () => {
  for (const sentence of ['she smiled when he arrived', 'when he arrived we left']) {
    expect(drawTree(sentence, 'constituency', lookup).nodes.some(node => isTraceLabel(node.label))).toBe(false);
  }
});


it('keeps a by-passive wh-question verbal rather than treating its participle as a subject noun', () => {
  const diagram = drawTree('who was seen by Mary', 'constituency', lookup);
  expect(indexed(diagram, 'who')).toBe('who₁');
  expect(diagram.nodes.some(node => node.label === 'VBN' && diagram.nodes.find(word => word.id === node.children[0])?.label === 'seen')).toBe(true);
  expect(pairs(diagram)).toHaveLength(2);
  expect(treeText(diagram)).toContain('[S t₁ [VP [VBD was] [VP [VBN seen] t₁ [PP');
  const dependency = drawTree('who was seen by Mary', 'dependency', lookup);
  expect(dependency.nodes.find(node => node.label === 'who')?.role).toBe('nsubj:pass');
  expect(dependency.nodes.find(node => node.label === 'was')?.role).toBe('aux:pass');
  expect(dependency.nodes.find(node => node.label === 'Mary')?.role).toBe('obl:agent');
  const nominal = drawTree('what was the book by Mary', 'constituency', lookup);
  expect(nominal.nodes.some(node => node.label === 'VBN')).toBe(false);
});

it('locates subject and object gaps across dictionary-licensed zero-that complements', () => {
  for (const [sentence, predicate, role, gap] of [
    ['who do you think wrote the letter', 'wrote', 'nsubj', '[S t₁ [VP [VBD wrote]'],
    ['what do you think John bought', 'bought', 'obj', '[VP [VBD bought] t₁]'],
    ['who do you believe Mary said wrote the letter', 'wrote', 'nsubj', '[S t₁ [VP [VBD wrote]'],
    ['what did Mary say John thought Bill bought', 'bought', 'obj', '[VP [VBD bought] t₁]'],
    ['who do you think has left', 'left', 'nsubj', '[S t₁ [VP [VBZ has]'],
  ]) {
    const tree = drawTree(sentence, 'constituency', lookup);
    expect(treeText(tree), sentence).toContain(gap);
    expect(pairs(tree), sentence).toHaveLength(1);
    const dependencies = drawTree(sentence, 'dependency', lookup);
    const filler = dependencies.nodes.find(node => node.label === sentence.split(' ')[0])!;
    expect(filler.role, sentence).toBe(role);
    expect(dependencies.nodes.find(node => node.label === predicate)?.children, sentence).toContain(filler.id);
    expect(dependencies.nodes.map(node => node.label), sentence).toEqual(sentence.split(' '));
    expect(treeText(drawTree(sentence, 'ccg', lookup)), sentence).not.toMatch(/t₁|who₁|what₁/u);
  }
  expect(treeText(drawTree('the book which I think John bought is old', 'constituency', lookup))).toContain('[VP [VBD bought] t₁]');
});

it('attaches fronted adjuncts and stranded prepositions at their generated gap', () => {
  for (const [sentence, fillerWord, predicateWord, role, caseWord] of [
    ['who did she speak to', 'who', 'speak', 'obl', 'to'],
    ['where did he put the book', 'where', 'put', 'advmod', ''],
    ['to whom did you speak', 'whom', 'speak', 'obl', 'to'],
    ['who do you think John spoke to', 'who', 'spoke', 'obl', 'to'],
  ]) {
    const tree = drawTree(sentence, 'dependency', lookup);
    const filler = tree.nodes.find(node => node.label === fillerWord)!;
    const predicate = tree.nodes.find(node => node.label === predicateWord)!;
    expect(filler.role, sentence).toBe(role);
    expect(predicate.children, sentence).toContain(filler.id);
    if (caseWord) {
      const marker = tree.nodes.find(node => node.label === caseWord)!;
      expect(marker.role, sentence).toBe('case');
      expect(filler.children, sentence).toContain(marker.id);
    }
    expect(tree.nodes.map(node => node.label), sentence).toEqual(sentence.split(' '));
  }
});

it('marks embedded non-temporal wh adjuncts and pied-piped complements', () => {
  for (const [sentence, filler, gap, predicateWord, role] of [
    ['I know where she lives', 'where₁', '[ADVP t₁]', 'lives', 'advmod'],
    ['I asked why she left', 'why₁', '[ADVP t₁]', 'left', 'advmod'],
    ['I know how he solved the problem', 'how₁', '[ADVP t₁]', 'solved', 'advmod'],
    ['I asked to whom she spoke', 'whom₁', '[PP t₁]', 'spoke', 'obl'],
  ]) {
    const diagram = drawTree(sentence, 'constituency', lookup);
    expect(diagram.nodes.some(node => node.label === filler), sentence).toBe(true);
    expect(treeText(diagram), sentence).toContain(gap);
    expect(pairs(diagram), sentence).toHaveLength(1);
    const dependency = drawTree(sentence, 'dependency', lookup);
    const operator = dependency.nodes.find(node => node.label === withoutIndex(filler))!;
    expect(operator.role, sentence).toBe(role);
    expect(dependency.nodes.find(node => node.label === predicateWord)?.children, sentence).toContain(operator.id);
    expect(dependency.nodes.map(node => node.label), sentence).toEqual(sentence.split(' '));
  }
  for (const sentence of ['I left when she arrived', 'I wonder whether she left']) {
    expect(drawTree(sentence, 'constituency', lookup).nodes.some(node => isTraceLabel(node.label)), sentence).toBe(false);
  }
});

it('places an existing prepositional-passive gap inside the preposition phrase', () => {
  for (const [sentence, preposition, subjectWord] of [
    ['the chair was sat on', 'on', 'chair'],
    ['this problem was talked about', 'about', 'problem'],
    ['the paper was written on', 'on', 'paper'],
  ]) {
    expect(treeText(drawTree(sentence, 'constituency', lookup)), sentence).toContain(`[PP [IN ${preposition}] t₁]`);
    const dependency = drawTree(sentence, 'dependency', lookup);
    const subject = dependency.nodes.find(node => node.label === subjectWord)!;
    const marker = dependency.nodes.find(node => node.label === preposition)!;
    expect(subject.role, sentence).toBe('nsubj:pass');
    expect(marker.role, sentence).toBe('case');
    expect(subject.children, sentence).toContain(marker.id);
    expect(dependency.nodes.map(node => node.label), sentence).toEqual(sentence.split(' '));
  }
});

it('retains missing irregular participles after be and have', () => {
  for (const [sentence, participle] of [
    ['she has slept', 'slept'],
    ['the house was sold', 'sold'],
    ['she has got a book', 'got'],
  ]) expect(treeText(drawTree(sentence, 'constituency', lookup)), sentence).toContain(`[VBN ${participle}]`);
  expect(drawTree('the house was sold', 'dependency', lookup).nodes.find(node => node.label === 'house')?.role).toBe('nsubj:pass');
});


it('keeps do and have bare after infinitives, modals and do-support', () => {
  for (const [sentence, word] of [
    ['I asked how to do it', 'do'],
    ['I want to have a book', 'have'],
    ['she will have a book', 'have'],
    ['she will not do it', 'do'],
    ['did you have a book', 'have'],
    ['she did not do it', 'do'],
  ]) expect(treeText(drawTree(sentence, 'constituency', lookup)), sentence).toContain(`[VB ${word}]`);
  expect(treeText(drawTree('I have a book', 'constituency', lookup))).toContain('[VBP have]');
  expect(treeText(drawTree('I do it', 'constituency', lookup))).toContain('[VBP do]');
});
