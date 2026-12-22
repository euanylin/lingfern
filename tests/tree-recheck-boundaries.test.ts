import { expect, it } from 'vitest';
import { drawTree, treeText } from '../src/shared/tree';
import { movementPairs } from '../src/shared/tree-movement';

function analyze(input: string) {
  const diagram = drawTree(input);
  return {
    text: treeText(diagram),
    links: movementPairs(diagram.nodes, diagram.root),
    dependencies: treeText(drawTree(input, 'dependency')).split('\n'),
  };
}

it('keeps the reporting matrix outside an age appositive and its supplementary relative', () => {
  const result = analyze('Rosa Chen, 23, who with her brother was on the committee, said her train was delayed.');
  expect(result.text).toContain('[NP [NNP Rosa] [NNP Chen]] [, ,] [NP [CD 23]] [, ,]');
  expect(result.text).toContain('[WHNP [WP who₁]] [S t₁ [PP [IN with] [NP [PRP$ her] [NN brother]]]');
  expect(result.links).toHaveLength(2);
  expect(result.dependencies).toEqual(expect.arrayContaining(['4 23 1 appos', '13 committee 1 acl:relcl', '15 said 0 root', '19 delayed 15 ccomp']));
});

it('treats a quotation interrupted by an ellipsis as the subject of an adverbial clause', () => {
  const result = analyze('According to Maya, a fight broke out after "two volunteers... who wore yellow shirts" arrived on Tuesday.');
  expect(result.text).toContain('[SBAR [IN after] [S [NP');
  expect(result.text).toContain('[NP [CD two] [NNS volunteers]] [. ...] [SBAR [WHNP [WP who₁]]');
  expect(result.dependencies).toEqual(expect.arrayContaining(['7 broke 0 root', '8 out 7 compound:prt', '9 after 19 mark',
    '12 volunteers 19 nsubj', '15 wore 12 acl:relcl', '19 arrived 7 advcl']));
});

it('distinguishes a fronted PP in a subject relative from a fronted PP in a content clause', () => {
  const fragment = analyze('A level that in both cases is at the top.');
  expect(fragment.text).toContain('[NP [NP [DT A] [NN level]] [SBAR [WHNP [WDT that₁]] [S t₁ [PP [IN in] [NP [PDT both] [NNS cases]]] [VP [VBZ is]');
  expect(fragment.dependencies).toContain('2 level 0 root');

  const sentence = analyze('The book that after the update needs proofreading is on my desk.');
  expect(sentence.text).toContain('[VBZ needs] [VP [VBG proofreading]]]]]] [VP [VBZ is]');
  expect(sentence.dependencies).toEqual(expect.arrayContaining(['7 needs 2 acl:relcl', '12 desk 0 root']));

  const content = analyze('The engineer reported that in both cases the device was safe.');
  expect(content.text).toContain('[SBAR [IN that] [S [PP [IN in] [NP [PDT both] [NNS cases]]] [NP [DT the] [NN device]]');
  expect(content.links).toHaveLength(0);
  expect(content.dependencies).toEqual(expect.arrayContaining(['4 that 11 mark', '9 device 11 nsubj', '11 safe 3 ccomp']));
});

it('resolves an infinitival complement of a noun across its intervening PP', () => {
  const result = analyze('They told the radio station it would be the responsibility of the owner to decide whether to reopen.');
  expect(result.text).toContain('[VBD told] [NP [DT the] [JJ radio] [NN station]] [SBAR [NP [PRP it]]');
  expect(result.text).toContain('[NP [DT the] [NN responsibility]] [PP [IN of] [NP [DT the] [NN owner]]]] [VP [TO to] [VP [VB decide] [SBAR [IN whether]');
  expect(result.dependencies).toEqual(expect.arrayContaining(['5 station 2 iobj', '10 responsibility 2 ccomp', '15 decide 10 acl', '18 reopen 15 ccomp']));
});

it('keeps an infinitive after a selecting noun and a for-marked clausal subject distinct', () => {
  const nominal = analyze('A plan to cut travel costs surprised the board.');
  expect(nominal.dependencies).toEqual(expect.arrayContaining(['2 plan 7 nsubj', '4 cut 2 acl', '6 costs 4 obj', '7 surprised 0 root']));
  const clause = analyze('For them to leave now was a mistake.');
  expect(clause.dependencies).toEqual(expect.arrayContaining(['1 For 4 mark', '2 them 4 nsubj', '4 leave 8 csubj', '8 mistake 0 root']));
});

it('keeps perfect progressive, purpose, free relative and the following coordinate separate', () => {
  const result = analyze('Students like Rae have been meeting with counsellors at the school to talk about what happened, but she left.');
  expect(result.text).toContain('[VBP have] [VP [VBN been] [VP [VBG meeting]');
  expect(result.text).toContain('[VP [VB talk] [PP [IN about] [SBAR [WHNP [WDT what₁]] [S t₁ [VP [VBD happened]]');
  expect(result.dependencies).toEqual(expect.arrayContaining(['6 meeting 0 root', '8 counsellors 6 obl', '11 school 6 obl', '13 talk 6 advcl',
    '14 about 16 mark', '15 what 16 nsubj', '16 happened 13 advcl', '20 left 6 conj']));
});

it('separates passive agents from purpose and selected infinitives', () => {
  const purpose = analyze('The password was used by some students to unlock a door.');
  expect(purpose.text).toContain('[VBN used] t₁ [PP [IN by] [NP [DT some] [NNS students]]] [VP [TO to] [VP [VB unlock]');
  expect(purpose.dependencies).toEqual(expect.arrayContaining(['2 password 4 nsubj:pass', '7 students 4 obl:agent', '9 unlock 4 advcl', '11 door 9 obj']));
  const selected = analyze('She was asked by the instructor to stop.');
  expect(selected.dependencies).toEqual(expect.arrayContaining(['1 She 3 nsubj:pass', '6 instructor 3 obl:agent', '8 stop 3 xcomp']));
  expect(analyze('She agreed in town to leave.').dependencies).toContain('6 leave 2 xcomp');
});

it('recognizes quantified subjects and repeated that markers in a selected coordination', () => {
  const direct = analyze('I know that more than six are waiting.');
  expect(direct.text).toContain('[SBAR [IN that] [S [NP [QP [IN "more than"] [QP [CD six]]]]');
  expect(direct.dependencies).toEqual(expect.arrayContaining(['3 that 8 mark', '6 six 8 nsubj', '8 waiting 2 ccomp']));
  const coordinated = analyze('She said that at least five people agreed and that more than six are waiting.');
  expect(coordinated.text).toContain('[SBAR [SBAR [IN that] [S [NP [QP [RB "at least"]');
  expect(coordinated.text).toContain('[CC and] [SBAR [IN that]');
  expect(coordinated.dependencies).toEqual(expect.arrayContaining(['8 agreed 2 ccomp', '9 and 15 cc', '10 that 15 mark', '13 six 15 nsubj', '15 waiting 8 conj']));
  // The demonstrative still determines the outer noun after UD word segmentation.
  expect(analyze('That five-person group arrived.').dependencies).toEqual([
    '1 That 5 det', '2 five 4 nummod', '3 - 2 punct', '4 person 5 compound', '5 group 6 nsubj', '6 arrived 0 root', '7 . 6 punct',
  ]);
});
