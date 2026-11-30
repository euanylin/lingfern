import { expect, it } from 'vitest';
import { drawConlluDependency, drawModelCcg, drawModelConstituency, drawTree, drawUdpipeDependency, treeFileName, treeForms, treeText, type TreeDiagram } from '../src/shared/tree';
import { isTraceLabel, movementPairs, withIndex, withoutIndex } from '../src/shared/tree-movement';

const leaves = (tree: TreeDiagram) => tree.nodes.filter(node => !node.children.length);
const phraseForms = ['constituency', 'xbar', 'bare', 'tag', 'cst', 'ast', 'feature'] as const;
const tokens = (tree: TreeDiagram) => leaves(tree).map(node => node.label.split('|')[0]);

it('preserves ordinary lexical subscripts throughout the automatic views', () => {
  for (const form of treeForms) {
    const tree = drawTree('They measured CO₂ and H₂.', form);
    expect(treeFileName(tree), form).toBe('They-measured-CO₂-and-H₂');
    expect(tree.nodes.map(node => node.label.split('|')[0]), form).toEqual(expect.arrayContaining(['CO₂', 'H₂']));
    expect(movementPairs(tree.nodes, tree.root, { explicitOnly: true }), form).toHaveLength(0);
  }
  expect(drawTree('They measured CO₂.', 'feature').nodes.map(node => node.label)).toContain('NP|HEAD CO₂');
  expect(treeText(drawTree('(S (NP Model₃) (VP (VBD arrived)))', 'dependency'))).toContain('1 Model₃ 2 nsubj');
});

it('preserves a lexical subscript on a relative antecedent and adds a distinct coindex', () => {
  const source = 'The model₃ we bought arrived.';
  for (const form of phraseForms) {
    const tree = drawTree(source, form);
    expect(tokens(tree), form).toEqual(expect.arrayContaining(['model₃_₁', 't₁']));
    const pair = movementPairs(tree.nodes, tree.root, { bare: form === 'bare' });
    expect(pair, form).toHaveLength(1);
    expect(tree.nodes.find(node => node.id === pair[0].antecedent)?.label, form).toMatch(/^model₃_₁(?:\||$)/u);
    expect(tree.nodes.find(node => node.id === pair[0].trace)?.label, form).toBe('t₁');
  }
  expect(treeText(drawTree(source, 'dependency')).split('\n')).toEqual([
    '1 The 2 det', '2 model₃ 5 nsubj', '3 we 4 nsubj', '4 bought 2 acl:relcl', '5 arrived 0 root', '6 . 5 punct',
  ]);
  const ccg = tokens(drawTree(source, 'ccg'));
  expect(ccg).toEqual(['The', 'model₃', 'we', 'bought', 'arrived', '.']);
  expect(drawTree(source, 'feature').nodes.map(node => node.label)).toContain('NP|HEAD model₃');
  expect(drawTree(source, 'bare').nodes.some(node => node.children.length && node.label === 'model₃')).toBe(true);
});

it('reads a model frontier with shared lexical subscripts and preserves an indexed-looking variable', () => {
  const source = 'They measured t₂ and H₂.';
  const model = '(S1 (S (NP (PRP They)) (VP (VBD measured) (NP (NN t₂) (CC and) (NN H₂))) (. .)))';
  for (const form of ['xbar', 'bare'] as const) {
    expect(tokens(drawModelConstituency(source, model, form)).filter(word => !word.startsWith('T[') && word !== 'past')).toEqual(['They', 'measured', 't₂', 'and', 'H₂', '.']);
  }
  expect(tokens(drawTree('They measured t₂.', 'ccg'))).toEqual(['They', 'measured', 't₂', '.']);
});

it('reserves a lexical numeric suffix while introducing a separate auxiliary chain', () => {
  const source = 'CO₂ was measured.';
  const model = '(S1 (S (NP (NN CO₂)) (VP (VBD was) (VP (VBN measured))) (. .)))';
  for (const form of ['xbar', 'bare'] as const) {
    const tree = drawModelConstituency(source, model, form);
    expect(tokens(tree), form).toEqual(['CO₂_₁', 'was₃', 't₃', 'measured', 't₁', '.']);
    expect(treeFileName(tree), form).toBe('CO₂-was-measured');
  }
  const written = '(S (NP (NN CO₂_₁)) (VP (VBD was) (VP (VBN measured) t₁)) (. .))';
  expect(treeText(drawTree(written, 'dependency'))).toContain('1 CO₂ 3 nsubj:pass');
});

it('keeps written coindex and movement conventions compatible', () => {
  const written = drawTree('(S left₁ right₁ (VP book₂ t₂ t₂))');
  expect(movementPairs(written.nodes, written.root).map(pair => pair.index)).toEqual([1, 2, 2]);
  expect(movementPairs(written.nodes, written.root, { bare: true }).map(pair => pair.index)).toEqual([1, 2, 2]);
  expect(isTraceLabel('t₂')).toBe(true);
  expect(withIndex('what₁|Wh', 2)).toBe('what₂|Wh');
  expect(withIndex('model₃_₁|N', 2)).toBe('model₃_₂|N');
  expect(withoutIndex('model₃_₂|N')).toBe('model₃|N');
});

type ConlluToken = [word: string, lemma: string, pos: string, tag: string, head: number, role: string];
const conllu = (rows: ConlluToken[]) => rows.map(([word, lemma, pos, tag, head, role], index) =>
  [index + 1, word, lemma, pos, tag, '_', head, role, '_', '_'].join('\t')).join('\n');

it('rejects an invented lexical split in each installed conversion while keeping explicit imports', () => {
  const phrase = '(S1 (S (NP (DT A) (NN part)) (VP (VBD fell)) (. .)))';
  const ccg = '(<T S[dcl] 0 2> (<T S[dcl] 1 2> (<T NP 1 2> (<L NP/N DT DT A NP/N>) (<L N NN NN part N>)) (<L S[dcl]\\NP VBD VBD fell S[dcl]\\NP>)) (<L . . . . .>))';
  const dependency = conllu([['A', 'a', 'DET', 'DT', 2, 'det'], ['part', 'part', 'NOUN', 'NN', 3, 'nsubj'], ['fell', 'fall', 'VERB', 'VBD', 0, 'root'], ['.', '.', 'PUNCT', '.', 3, 'punct']]);
  const modelPaths = [
    (source: string) => tokens(drawModelConstituency(source, phrase)),
    (source: string) => tokens(drawModelCcg(source, ccg)),
    (source: string) => drawUdpipeDependency(source, dependency).nodes.map(node => node.label),
  ];
  for (const analyze of modelPaths) {
    expect(() => analyze('Apart fell.')).toThrow('TREE_PARSE');
    expect(analyze('A part fell.')).toEqual(['A', 'part', 'fell', '.']);
  }
  expect(drawConlluDependency(dependency, 'Apart fell.').nodes.map(node => node.label)).toEqual(['A', 'part', 'fell', '.']);
});

it('keeps attested negative and colloquial model token splits', () => {
  const negative = '(S1 (S (NP (PRP We)) (VP (MD ca) (RB n\'t) (VP (VB go))) (. .)))';
  const colloquial = '(S1 (S (NP (PRP They)) (VP (VBP wan) (S (VP (TO na) (VP (VB go))))) (. .)))';
  expect(tokens(drawModelConstituency('We can’t go.', negative))).toEqual(['We', 'ca', 'n’t', 'go', '.']);
  expect(tokens(drawModelConstituency('They wanna go.', colloquial))).toEqual(['They', 'wan', 'na', 'go', '.']);
  expect(() => drawModelConstituency('They wanago.', '(S1 (S (NP (PRP They)) (VP (VBP wa) (S (VP (TO na) (VP (VB go))))) (. .)))')).toThrow('TREE_PARSE');
});

it.each([['CO₂', 'CO', '₂'], ['C₁₂', 'C₁', '₂']])('keeps the subscript digits in the installed token %s', (word, left, right) => {
  const model = (nominal: string) => `(S1 (S (NP ${nominal}) (VP (VBZ rises)) (. .)))`;
  expect(tokens(drawModelConstituency(`${word} rises.`, model(`(NN ${word})`)))).toEqual([word, 'rises', '.']);
  expect(() => drawModelConstituency(`${word} rises.`, model(`(NN ${left}) (CD ${right})`))).toThrow('TREE_PARSE');
});

it('keeps the installed boundary between a numeral and its clock marker', () => {
  const raw = conllu([['It', 'it', 'PRON', 'PRP', 2, 'nsubj'], ['opens', 'open', 'VERB', 'VBZ', 0, 'root'],
    ['at', 'at', 'ADP', 'IN', 4, 'case'], ['10', '10', 'NUM', 'CD', 2, 'obl'], ['am', 'am', 'ADV', 'RB', 4, 'advmod'], ['.', '.', 'PUNCT', '.', 2, 'punct']]);
  expect(drawUdpipeDependency('It opens at 10am.', raw).nodes.map(node => node.label)).toEqual(['It', 'opens', 'at', '10', 'am', '.']);
});

it('restores the exact spelling after Hol-CCG normalizes subscripts', () => {
  const auto = (subject: string) => `(<T S[dcl] 0 2> (<T S[dcl] 1 2> ${subject} (<L S[dcl]\\NP VBD VBD rose S[dcl]\\NP>)) (<L . . . . .>))`;
  const leaf = (word: string) => `(<L NP NN NN ${word} NP>)`;
  expect(tokens(drawModelCcg('C₁₂ rose.', auto(leaf('C12'))))).toEqual(['C₁₂', 'rose', '.']);
  expect(tokens(drawModelCcg('C12 rose.', auto(leaf('C12'))))).toEqual(['C12', 'rose', '.']);
  expect(() => drawModelCcg('C₁₂ rose.', auto(leaf('C13')))).toThrow('TREE_PARSE');
  expect(() => drawModelCcg('C₁₂ rose.', auto(`(<T NP 0 2> ${leaf('C1')} ${leaf('2')})`))).toThrow('TREE_PARSE');
  expect(() => drawModelCcg('C 12 rose.', auto(leaf('C12')))).toThrow('TREE_PARSE');
});
