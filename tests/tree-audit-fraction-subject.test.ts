import { expect, it } from 'vitest';
import { drawTree, treeForms, treeText } from '../src/shared/tree';

const dependencies = (source: string) => treeText(drawTree(source, 'dependency')).split('\n');

it('keeps the finite while clause after the fused numeral subject in the original PUD sentence', () => {
  const source = 'Four in 10 adults have been injured due to bad weather while nine in 10 underestimate how chilly Britain can get in the winter time.';
  expect(treeText(drawTree(source))).toContain('[SBAR [IN while] [S [NP [CD nine] [PP [IN in] [NP [CD 10]]]] [VP [VBP underestimate] [SBAR [WHADJP');
  expect(dependencies(source)).toEqual(expect.arrayContaining([
    '3 10 4 nummod', '4 adults 1 nmod', '12 while 16 mark', '13 nine 16 nsubj', '14 in 15 case',
    '15 10 13 nmod', '16 underestimate 7 advcl', '19 Britain 21 nsubj',
  ]));
});

it.each([
  ['Three in ten prefer the early shift.', '[VP [VBP prefer]', ['1 Three 4 nsubj', '2 in 3 case', '3 ten 1 nmod', '4 prefer 0 root']],
  ['Three in ten work at home.', '[VP [VBP work]', ['1 Three 4 nsubj', '3 ten 1 nmod', '4 work 0 root', '6 home 4 obl']],
  ['While 3 in 10 prefer the early shift, the others stayed.', '[VP [VBP prefer]', ['1 While 5 mark', '2 3 5 nsubj', '5 prefer 12 advcl', '12 stayed 0 root']],
  ['The analysts will stay while three in ten often prefer the early shift.', '[VP [ADVP [RB often]] [VBP prefer]', ['5 while 10 mark', '6 three 10 nsubj', '9 often 10 advmod', '10 prefer 4 advcl']],
  ['One in ten works at home.', '[VP [VBZ works]', ['1 One 4 nsubj', '3 ten 1 nmod', '4 works 0 root']],
])('keeps the finite predicate in %s', (source, predicate, rows) => {
  expect(treeText(drawTree(source))).toContain(predicate);
  expect(dependencies(source)).toEqual(expect.arrayContaining(rows));
});

it('keeps an overt denominator noun, a locative PP, and a while clause with an ordinary NP', () => {
  expect(dependencies('Six in ten repair shops have closed.')).toEqual(expect.arrayContaining([
    '1 Six 7 nsubj', '2 in 5 case', '3 ten 5 nummod', '4 repair 5 compound', '5 shops 1 nmod', '7 closed 0 root',
  ]));
  expect(dependencies('They worked in ten offices.')).toEqual(expect.arrayContaining(['2 worked 0 root', '3 in 5 case', '4 ten 5 nummod', '5 offices 2 obl']));
  expect(dependencies('The analysts will leave while the others prepare dinner.')).toEqual(expect.arrayContaining([
    '4 leave 0 root', '5 while 8 mark', '7 others 8 nsubj', '8 prepare 4 advcl', '9 dinner 8 obj',
  ]));
});

it.each(['2½', '1⅔', '21⁄2'])('retains the numeric value of %s through tree display and text import', amount => {
  const source = `They ran ${amount} miles.`;
  expect(dependencies(source)).toContain(`3 ${amount} 4 nummod`);
  for (const form of treeForms) {
    const text = treeText(drawTree(source, form));
    expect(text, form).toContain(amount);
    expect(treeText(drawTree(text, form)), form).toContain(amount);
  }
});
