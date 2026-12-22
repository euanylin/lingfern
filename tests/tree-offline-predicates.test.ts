import { expect, it } from 'vitest';
import { drawTree, treeSource } from '../src/shared/tree';

const rows = (source: string) => treeSource(drawTree(source, 'dependency')).split('\n');

it.each([
  ['It was estimated that the lights failed.', ['1 It 3 expl', '2 was 3 aux:pass', '7 failed 3 csubj:pass']],
  ['It is interesting to see the results.', ['1 It 3 expl', '2 is 3 cop', '5 see 3 csubj']],
  ['It is very hard to imagine.', ['1 It 4 expl', '3 very 4 advmod', '4 hard 0 root', '6 imagine 4 csubj']],
  ['It is best to start early.', ['1 It 3 expl', '3 best 0 root', '5 start 3 csubj']],
  ['It was difficult for her not to laugh.', ['1 It 3 expl', '4 for 8 mark', '5 her 8 nsubj', '6 not 8 advmod', '8 laugh 3 csubj']],
  ['It was an honor to speak here.', ['1 It 4 expl', '4 honor 0 root', '6 speak 4 csubj']],
  ['It is a relief that the team won.', ['1 It 4 expl', '5 that 8 mark', '8 won 4 csubj']],
  ['It astonished them that the lake froze.', ['1 It 2 expl', '3 them 2 obj', '7 froze 2 csubj']],
  ['It surprised them yesterday.', ['1 It 2 nsubj', '3 them 2 obj']],
  ['It is a machine that cleans the floor.', ['1 It 4 nsubj', '5 that 6 nsubj', '6 cleans 4 acl:relcl']],
  ['It was important to Mary.', ['1 It 3 nsubj', '4 to 5 case', '5 Mary 3 obl']],
  ['The school was closed in 1985.', ['2 school 4 nsubj:pass', '3 was 4 aux:pass']],
  ['The bridge was recently repaired.', ['2 bridge 5 nsubj:pass', '3 was 5 aux:pass', '4 recently 5 advmod']],
  ['The children were tired.', ['2 children 4 nsubj', '3 were 4 cop']],
  ['She was too tired to work.', ['3 too 4 advmod', '6 work 4 advcl']],
  ['They planned to help the others.', ['4 help 2 xcomp']],
  ['The teachers worked to improve attendance.', ['5 improve 3 advcl']],
  ['The manager drove him to quit.', ['4 him 3 obj', '6 quit 3 xcomp']],
  ['They are going to leave.', ['5 leave 3 xcomp']],
  ['The team went on to win.', ['4 on 3 compound:prt', '6 win 3 xcomp']],
  ['She earns a million a year.', ['4 million 2 obj', '6 year 2 obl:unmarked']],
  ['They gave the project a week.', ['4 project 2 iobj', '6 week 2 obj']],
])('distinguishes subjects, complements and adjuncts in %s', (source, expected) => {
  expect(rows(source)).toEqual(expect.arrayContaining(expected));
});

it.each([
  ['They work very hard to earn money.', 'hard'],
  ['He runs fast to catch the train.', 'fast'],
])('keeps the manner adverb outside an adjective phrase in %s', (source, adverb) => {
  const text = treeSource(drawTree(source, 'constituency'));
  expect(text).toContain('[RB ' + adverb + ']');
  expect(text).not.toContain('[JJ ' + adverb + ']');
});

it.each([
  ['When he opened the box, the lights went out.', ['3 opened 9 advcl', '5 box 3 obj', '8 lights 9 nsubj']],
  ['When he left is unknown.', ['3 left 5 csubj', '5 unknown 0 root']],
  ['Having closed the shop, Janet drove home and called her brother.', [
    '2 closed 7 advcl', '4 shop 2 obj', '6 Janet 7 nsubj', '10 called 7 conj', '12 brother 10 obj',
  ]],
  ['They sold furniture and carpets.', ['3 furniture 2 obj', '5 carpets 3 conj']],
  ['The class could read the letter and discuss the argument.', ['3 could 4 aux', '6 letter 4 obj', '8 discuss 4 conj', '10 argument 8 obj']],
  ['The child opened the box and the father read the letter.', ['5 box 3 obj', '8 father 9 nsubj', '9 read 3 conj', '11 letter 9 obj']],
  ['They found the letter that he wrote.', ['4 letter 2 obj', '5 that 7 obj', '7 wrote 4 acl:relcl']],
  ['He told Ana that they would leave.', ['3 Ana 2 iobj', '4 that 7 mark', '7 leave 2 ccomp']],
  ['She announced that "the train had arrived."', ['3 that 8 mark', '4 " 8 punct', '8 arrived 2 ccomp', '10 " 8 punct']],
])('keeps the clause boundary and coordinate heads in %s', (source, expected) => {
  expect(rows(source)).toEqual(expect.arrayContaining(expected));
});

it.each([
  ['We discussed the plan with British Prime Minister Mary Brown.', [
    '4 plan 2 obj', '5 with 9 case', '6 British 8 amod', '8 Minister 9 nmod:desc', '9 Mary 2 obl', '10 Brown 9 flat',
  ]],
  ['She gave Professor Alice Morgan a book.', ['3 Professor 4 nmod:desc', '4 Alice 2 iobj', '5 Morgan 4 flat', '7 book 2 obj']],
  ['Ella discussed the report with the new director Aaron Bell.', ['4 report 2 obj', '8 director 2 obl', '9 Aaron 8 appos', '10 Bell 9 flat']],
  ['Mr. Green met Ms. White.', ['1 Mr. 2 nmod:desc', '2 Green 3 nsubj', '4 Ms. 5 nmod:desc', '5 White 3 obj']],
  ['We sent it to No. 54.', ['5 No. 2 obl', '6 54 5 flat']],
  ['The records (ID Nos. 71, 82, 95) were sorted.', ['6 71 5 flat', '8 82 6 conj', '10 95 6 conj']],
  ['They reviewed file Nos. 16 and 17.', ['4 Nos. 2 obj', '5 16 4 flat', '7 17 5 conj']],
  ['An older map (Fig. 22) was useful.', ['5 Fig. 3 appos', '6 22 5 flat']],
  ['The archives (Vol. 8) arrived.', ['4 Vol. 2 appos', '5 8 4 flat']],
  ['No. They waited instead.', ['1 No 0 root', '2 . 1 punct']],
  ['Mara– a skilled pilot– landed the plane.', ['2 – 5 punct', '5 pilot 1 appos', '6 – 5 punct', '7 landed 0 root']],
  ['The pilot flew QX-42.', ['4 QX 3 obj', '5 - 6 punct', '6 42 4 flat']],
  ['We tested the 7-XYZ sensor.', ['4 7 6 nummod', '5 - 4 punct', '6 XYZ 7 compound', '7 sensor 2 obj']],
  ['We spent £3,000–£6,000.', ['3 £ 2 obj', '4 3,000 3 nummod', '5 – 6 case', '6 £ 3 nmod', '7 6,000 6 nummod']],
  ['The project cost £1.3bn.', ['4 £ 3 obj', '5 1.3 6 compound', '6 bn 4 nummod']],
])('preserves the spelling of names, numbers and boundaries in %s', (source, expected) => {
  const result = rows(source);
  expect(result).toEqual(expect.arrayContaining(expected));
  expect(result.map(row => row.split(' ')[1]).join('')).toBe(source.replaceAll(' ', ''));
});

it.each([
  ['The code is 12345-6789.', '12345-6789'],
  ['The guide mentioned the B-Side.', 'B-Side'],
  ['They developed an e-reader.', 'e-reader'],
  ['Smith et al., however, disagreed.', 'al.'],
  ['They arrived on Sat. morning.', 'Sat.'],
])('keeps a single lexical spelling in %s', (source, word) => {
  expect(rows(source).map(row => row.split(' ')[1])).toContain(word);
});
