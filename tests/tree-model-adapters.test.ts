import { expect, test } from 'vitest';
import { drawModelCcg, drawModelConstituency, drawTree, drawUdpipeDependency, treeText } from '../src/shared/tree';

test.each([
  [
    'Which students did Maya say had passed the test?',
    '(S1 (SBARQ (WHNP (WDT Which) (NNS students)) (SQ (AUX did) (NP (NNP Maya)) (VP (VB say) (SBAR (S (VP (AUX had) (VP (VBN passed) (NP (DT the) (NN test)))))))) (. ?)))',
    '[VBD had] [VP [VBN passed] [NP [DT the] [NN test]]]',
  ],
  [
    "I'd already left.",
    "(S1 (S (NP (PRP I)) (VP (AUX 'd) (ADVP (RB already)) (VP (VBN left))) (. .)))",
    "[VBD 'd] [ADVP [RB already]] [VP [VBN left]]",
  ],
  [
    'Can she dance?',
    '(S1 (SQ (MD Can) (NP (PRP she)) (VP (NN dance)) (. ?)))',
    '[MD Can] [NP [PRP she]] [VP [VB dance]]',
  ],
  [
    'What has the team chosen?',
    '(S1 (SBARQ (WHNP (WP What)) (SQ (VBZ has) (NP (DT the) (NN team)) (VP (NN chosen))) (. ?)))',
    '[VBN chosen] t₁',
  ],
  [
    'Whose sister visited us?',
    '(S1 (SBARQ (NP (DT Whose) (NN sister)) (SQ (VP (VBD visited) (NP (PRP us)))) (. ?)))',
    '[WHNP [WP$ Whose₁] [NN sister]] [SQ t₁',
  ],
] as const)('checks selected verb tags from the packaged constituent parsers in %s', (source, brackets, expected) => {
  expect(treeText(drawModelConstituency(source, brackets))).toContain(expected);
});

test.each([
  ['They’d been chosen.', "(S1 (S (NP (PRP They)) (VP (AUX 'd) (VP (AUX been) (VP (VBN chosen)))) (. .)))", '[VBD ’d]', '[VBN been]', '3 been 4 aux:pass', '4 chosen 0 root'],
  ["I'd rather stay.", "(S1 (S (NP (PRP I)) (VP (MD 'd) (ADVP (RB rather)) (VP (VB stay))) (. .)))", "[MD 'd]", '[VB stay]', '3 rather 4 advmod', '4 stay 0 root'],
] as const)('distinguishes contracted had from would in %s', (source, model, auxiliary, predicate, dependent, root) => {
  for (const diagram of [drawModelConstituency(source, model), drawTree(source)]) {
    expect(treeText(diagram)).toContain(auxiliary);
    expect(treeText(diagram)).toContain(predicate);
  }
  const dependencies = treeText(drawTree(source, 'dependency')).split('\n');
  expect(dependencies).toEqual(expect.arrayContaining([dependent, root]));
});

test('preserves an explicitly bare syncretic verb selected by would', () => {
  const model = "(S1 (S (NP (PRP She)) (VP (MD 'd) (VP (VB read) (NP (DT the) (NN note)))) (. .)))";
  expect(treeText(drawModelConstituency("She'd read the note.", model))).toContain("[MD 'd] [VP [VB read]");
});

test('returns the matrix predicate outside a pied-piped relative', () => {
  const model = '(S1 (NP (NP (DT The) (NN car)) (SBAR (WHPP (IN in) (WHNP (WDT which))) (S (NP (PRP they)) (VP (VBD traveled) (ADVP (RB broke))))) (. .)))';
  const tree = treeText(drawModelConstituency('The car in which they traveled broke.', model));
  expect(tree).toBe('[S [NP [NP [DT The] [NN car]] [SBAR [WHPP [IN in] [WHNP [WDT which₁]]] [S [NP [PRP they]] [VP [VBD traveled] [PP t₁]]]]] [VP [VBD broke]] [. .]]');
});

test('rejects a model output that treats an em dash as a verb', () => {
  const model = '(S1 (S (NP (DT The) (NN package)) (VP (VBZ —) (SBAR (IN if) (S (NP (PRP it)) (VP (VP (VBZ arrives) (NP (NN today))) (CC —) (VP (VBZ goes) (ADVP (RB upstairs))))))) (. .)))';
  expect(() => drawModelConstituency('The package—if it arrives today—goes upstairs.', model)).toThrow('TREE_PARSE');
});

test('restores source apostrophes and quotation marks in generated CCG leaves', () => {
  const model = '(<T S[dcl] 1 2> (<L S/S POS POS `` S/S>) (<T S[dcl] 0 2> (<T S[dcl] 1 2> (<L NP POS POS I NP>) (<T S[dcl]\\NP 0 2> (<T (S[dcl]\\NP)/(S[b]\\NP) 0 2> (<L (S[dcl]\\NP)/(S[b]\\NP) POS POS ca X>) (<L X\\X POS POS n\'t X>)) (<L S[b]\\NP POS POS go X>))) (<L X\\X POS POS \'\' X>)))';
  const { nodes } = drawModelCcg('“I can’t go”', model);
  expect(nodes.filter(node => !node.children.length).map(node => node.label.split('|')[0])).toEqual(['“', 'I', 'ca', 'n’t', 'go', '”']);
});

type UdToken = readonly [word: string, lemma: string, pos: string, tag: string, head: number, role: string];
const conllu = (tokens: readonly UdToken[]) => tokens.map(([word, lemma, pos, tag, head, role], index) =>
  [index + 1, word, lemma, pos, tag, '_', head, role, '_', '_'].join('\t')).join('\n');

test('preserves a valid inverted existential from UDPipe', () => {
  const source = 'Is there any kind of public transport available between noida and greater noida?';
  const model = conllu([
    ['Is', 'be', 'VERB', 'VBZ', 0, 'root'], ['there', 'there', 'PRON', 'EX', 1, 'expl'],
    ['any', 'any', 'DET', 'DT', 4, 'det'], ['kind', 'kind', 'NOUN', 'NN', 1, 'nsubj'],
    ['of', 'of', 'ADP', 'IN', 7, 'case'], ['public', 'public', 'ADJ', 'JJ', 7, 'amod'],
    ['transport', 'transport', 'NOUN', 'NN', 4, 'nmod'], ['available', 'available', 'ADJ', 'JJ', 4, 'amod'],
    ['between', 'between', 'ADP', 'IN', 10, 'case'], ['noida', 'noida', 'PROPN', 'NNP', 8, 'obl'],
    ['and', 'and', 'CCONJ', 'CC', 13, 'cc'], ['greater', 'great', 'ADJ', 'JJR', 13, 'amod'],
    ['noida', 'noida', 'PROPN', 'NNP', 10, 'conj'], ['?', '?', 'PUNCT', '.', 1, 'punct'],
  ]);
  expect(treeText(drawUdpipeDependency(source, model)).split('\n')).toEqual([
    '1 Is 0 root', '2 there 1 expl', '3 any 4 det', '4 kind 1 nsubj', '5 of 7 case', '6 public 7 amod',
    '7 transport 4 nmod', '8 available 4 amod', '9 between 10 case', '10 noida 8 obl', '11 and 13 cc',
    '12 greater 13 amod', '13 noida 10 conj', '14 ? 1 punct',
  ]);
});

test('recovers an overt relative subject misread as the relative head by UDPipe', () => {
  const model = conllu([
    ['The', 'the', 'DET', 'DT', 2, 'det'],
    ['stage', 'stage', 'NOUN', 'NN', 0, 'root'],
    ['on', 'on', 'ADP', 'IN', 4, 'case'],
    ['which', 'which', 'PRON', 'WDT', 6, 'nsubj'],
    ['the', 'the', 'DET', 'DT', 6, 'det'],
    ['children', 'child', 'NOUN', 'NNS', 2, 'acl:relcl'],
    ['danced', 'dance', 'VERB', 'VBN', 6, 'acl'],
    ['collapsed', 'collapse', 'VERB', 'VBN', 7, 'xcomp'],
    ['.', '.', 'PUNCT', '.', 2, 'punct'],
  ]);
  expect(treeText(drawUdpipeDependency('The stage on which the children danced collapsed.', model)).split('\n')).toEqual([
    '1 The 2 det', '2 stage 8 nsubj', '3 on 4 case', '4 which 7 obl', '5 the 6 det',
    '6 children 7 nsubj', '7 danced 2 acl:relcl', '8 collapsed 0 root', '9 . 8 punct',
  ]);
});

test.each([
  [
    'Had the guests already left?',
    [
      ['Had', 'have', 'VERB', 'VBD', 0, 'root'],
      ['the', 'the', 'DET', 'DT', 3, 'det'],
      ['guests', 'guest', 'NOUN', 'NNS', 1, 'obj'],
      ['already', 'already', 'ADV', 'RB', 5, 'advmod'],
      ['left', 'leave', 'VERB', 'VBN', 3, 'acl'],
      ['?', '?', 'PUNCT', '.', 1, 'punct'],
    ],
    ['1 Had 5 aux', '2 the 3 det', '3 guests 5 nsubj', '4 already 5 advmod', '5 left 0 root', '6 ? 5 punct'],
  ],
  [
    'Who has the doctor called?',
    [
      ['Who', 'who', 'PRON', 'WP', 2, 'nsubj'],
      ['has', 'have', 'VERB', 'VBZ', 0, 'root'],
      ['the', 'the', 'DET', 'DT', 4, 'det'],
      ['doctor', 'doctor', 'NOUN', 'NN', 2, 'obj'],
      ['called', 'call', 'VERB', 'VBN', 4, 'acl'],
      ['?', '?', 'PUNCT', '.', 2, 'punct'],
    ],
    ['1 Who 5 obj', '2 has 5 aux', '3 the 4 det', '4 doctor 5 nsubj', '5 called 0 root', '6 ? 5 punct'],
  ],
  [
    'What were the children given?',
    [
      ['What', 'what', 'PRON', 'WP', 0, 'root'],
      ['were', 'be', 'AUX', 'VBD', 1, 'cop'],
      ['the', 'the', 'DET', 'DT', 4, 'det'],
      ['children', 'child', 'NOUN', 'NNS', 1, 'nsubj'],
      ['given', 'give', 'VERB', 'VBN', 4, 'acl'],
      ['?', '?', 'PUNCT', '.', 1, 'punct'],
    ],
    ['1 What 5 obj', '2 were 5 aux:pass', '3 the 4 det', '4 children 5 nsubj:pass', '5 given 0 root', '6 ? 5 punct'],
  ],
  [
    'Which tools were the apprentices given?',
    [
      ['Which', 'which', 'PRON', 'WDT', 2, 'nmod:poss'],
      ['tools', 'tool', 'NOUN', 'NNS', 5, 'nsubj'],
      ['were', 'be', 'AUX', 'VBD', 5, 'cop'],
      ['the', 'the', 'DET', 'DT', 5, 'det'],
      ['apprentices', 'apprentice', 'NOUN', 'NNS', 0, 'root'],
      ['given', 'give', 'VERB', 'VBN', 5, 'acl'],
      ['?', '?', 'PUNCT', '.', 5, 'punct'],
    ],
    ['1 Which 2 det', '2 tools 6 obj', '3 were 6 aux:pass', '4 the 5 det', '5 apprentices 6 nsubj:pass', '6 given 0 root', '7 ? 6 punct'],
  ],
  [
    'Who has the key found yesterday?',
    [
      ['Who', 'who', 'PRON', 'WP', 2, 'nsubj'],
      ['has', 'have', 'VERB', 'VBZ', 0, 'root'],
      ['the', 'the', 'DET', 'DT', 4, 'det'],
      ['key', 'key', 'NOUN', 'NN', 2, 'obj'],
      ['found', 'find', 'VERB', 'VBN', 4, 'acl'],
      ['yesterday', 'yesterday', 'ADV', 'RB', 5, 'advmod'],
      ['?', '?', 'PUNCT', '.', 2, 'punct'],
    ],
    ['1 Who 2 nsubj', '2 has 0 root', '3 the 4 det', '4 key 2 obj', '5 found 4 acl', '6 yesterday 5 advmod', '7 ? 2 punct'],
  ],
] as const)('keeps the licensed analysis of the participle in %s', (source, input, expected) => {
  expect(treeText(drawUdpipeDependency(source, conllu(input))).split('\n')).toEqual(expected);
});

test.each([
  [
    "I'd already left.",
    [
      ['I', 'I', 'PRON', 'PRP', 4, 'nsubj:pass'],
      ["'d", 'would', 'AUX', 'VBD', 4, 'aux:pass'],
      ['already', 'already', 'ADV', 'RB', 4, 'advmod'],
      ['left', 'leave', 'VERB', 'VBN', 0, 'root'],
      ['.', '.', 'PUNCT', '.', 4, 'punct'],
    ],
    ["1 I 4 nsubj", "2 'd 4 aux", '3 already 4 advmod', '4 left 0 root', '5 . 4 punct'],
  ],
  [
    "They'd been warned.",
    [
      ['They', 'they', 'PRON', 'PRP', 4, 'nsubj:pass'],
      ["'d", 'have', 'AUX', 'VBD', 4, 'aux:pass'],
      ['been', 'be', 'AUX', 'VBN', 4, 'aux:pass'],
      ['warned', 'warn', 'VERB', 'VBN', 0, 'root'],
      ['.', '.', 'PUNCT', '.', 4, 'punct'],
    ],
    ["1 They 4 nsubj:pass", "2 'd 4 aux", '3 been 4 aux:pass', '4 warned 0 root', '5 . 4 punct'],
  ],
] as const)('distinguishes contracted had/would from a passive auxiliary in %s', (source, input, expected) => {
  expect(treeText(drawUdpipeDependency(source, conllu(input))).split('\n')).toEqual(expected);
});
