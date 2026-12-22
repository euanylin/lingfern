import { expect, test } from 'vitest';
import { drawTree, treeText } from '../src/shared/tree';
import { syntaxTerminals } from '../src/shared/tree-validation';

test.each([
  ['A well-known artist smiled.', ['2 well 4 advmod', '3 - 2 punct', '4 known 5 amod', '5 artist 6 nsubj']],
  ['A family-owned business grew.', ['2 family 4 compound', '4 owned 5 amod']],
  ['The data-driven approach failed.', ['2 data 4 compound', '4 driven 5 amod']],
  ['A high-speed train arrived.', ['2 high 4 amod', '4 speed 5 compound']],
  ['A 10-year-old boy left.', ['2 10 4 nummod', '4 year 6 compound', '6 old 7 amod', '7 boy 8 nsubj']],
  ['They sold 1,200–1,500 tickets.', ['3 1,200 6 nummod', '4 – 5 case', '5 1,500 3 nmod', '6 tickets 2 obj']],
  ['They returned at 08:30–11:30.', ['3 at 4 case', '4 08:30 2 obl', '5 – 6 case', '6 11:30 4 nmod']],
  ['They paid $5,000.', ['3 $ 2 obj', '4 5,000 3 nummod']],
  ['Sales rose by 15%.', ['3 by 5 case', '4 15 5 nummod', '5 % 2 obl']],
  ['The company offered a 10–25% discount.', ['5 10 8 nummod', '6 – 7 case', '7 25 5 nmod', '8 % 9 nummod']],
  ['Coffee and/or tea arrived.', ['1 Coffee 6 nsubj', '2 and 5 cc', '3 / 4 cc', '4 or 2 conj', '5 tea 1 conj']],
  ['They re-opened the e-mail.', ['2 re-opened 0 root', '4 e-mail 2 obj']],
  ['He left on 2021-06-01.', ['4 2021-06-01 2 obl']],
] as const)('redirects edges through each syntactic word without losing the spelling in %s', (source, expected) => {
  const tree = drawTree(source, 'dependency');
  expect(treeText(tree).split('\n')).toEqual(expect.arrayContaining([...expected]));
  expect(syntaxTerminals(tree).join('')).toBe(source.replace(/\s/gu, ''));
});

test('keeps the surface word in a constituent tree and honors explicit token boundaries', () => {
  expect(treeText(drawTree('A well-known artist smiled.'))).toContain('well-known]');
  const rows = '1 well-known 2 amod\n2 artist 0 root';
  expect(treeText(drawTree(rows, 'dependency'))).toBe(rows);
  expect(treeText(drawTree('(NP (JJ well-known) (NN artist))', 'dependency'))).toBe(rows);
});
