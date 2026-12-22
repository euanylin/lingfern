import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { drawTree, treeText } from '../src/shared/tree';
import { posLookup } from '../src/shared/wordnet-pos';

const dictionary = 'public/dictionary/oewn-2025';
const lookup = posLookup(new Map([...'abcdefghijklmnopqrstuvwxyz0'].map(partition => [partition,
  JSON.parse(readFileSync(`${dictionary}/pos-${partition}.json`, 'utf8')) as Record<string, number>])),
JSON.parse(readFileSync(`${dictionary}/forms.json`, 'utf8')) as Record<string, string[]>);

describe.each([['offline', undefined], ['WordNet', lookup]] as const)('possessive boundaries (%s)', (_, pos) => {
  function expectDependencies(source: string, expected: readonly string[]) {
    expect(treeText(drawTree(source, 'dependency', pos)).split('\n'), source).toEqual(expect.arrayContaining([...expected]));
  }

  it('projects a dated possessive as the lexical predicate’s nominal object', () => {
    const source = 'We will leave after the manager plans tomorrow’s events.';
    expect(treeText(drawTree(source, 'constituency', pos))).toContain(
      '[SBAR [IN after] [S [NP [DT the] [NN manager]] [VP [VBZ plans] [NP [NP [NN tomorrow] [POS ’s]] [NNS events]]]',
    );
    expect(treeText(drawTree(source, 'xbar', pos))).toContain("[V plans] [NP [DP [NP [N' [N tomorrow]]] [D' [D ’s]]] [N' [N events]]]");
    expectDependencies(source, ['4 after 7 mark', '6 manager 7 nsubj', '7 plans 3 advcl', '8 tomorrow 10 nmod:poss', '9 ’s 8 case', '10 events 7 obj']);
  });

  it.each([
    ['After the manager plans tomorrow’s events, we will leave.', ['1 After 4 mark', '3 manager 4 nsubj', '4 plans 11 advcl', '7 events 4 obj', '11 leave 0 root']],
    ['After the manager plans tomorrow’s events.', ['1 After 4 mark', '3 manager 4 nsubj', '4 plans 0 root', '7 events 4 obj']],
    ["The teacher marks yesterday's assignments.", ['3 marks 0 root', '4 yesterday 6 nmod:poss', "5 's 4 case", '6 assignments 3 obj']],
    ['The editor checks tonight’s very short headline.', ['3 checks 0 root', '4 tonight 8 nmod:poss', '5 ’s 4 case', '8 headline 3 obj']],
    ['We will start before the clerk prints next week’s agenda.', ['4 before 7 mark', '6 clerk 7 nsubj', '7 prints 3 advcl', '9 week 11 nmod:poss', '11 agenda 7 obj']],
    ['We were invited after yesterday’s events.', ['3 invited 0 root', '4 after 7 case', '5 yesterday 7 nmod:poss', '6 ’s 5 case', '7 events 3 obl']],
    ['After the manager plans, tomorrow’s events will be ready.', ['4 plans 11 advcl', '6 tomorrow 8 nmod:poss', '8 events 11 nsubj', '11 ready 0 root']],
    ['The manager’s plans changed after the party.', ['2 manager 4 nmod:poss', '4 plans 5 nsubj', '5 changed 0 root', '6 after 8 case']],
    ['Tomorrow’s our busiest day.', ['2 ’s 5 cop', '3 our 5 nmod:poss', '5 day 0 root']],
    ['The coach’s already preparing tomorrow’s schedule.', ['2 coach 5 nsubj', '3 ’s 5 aux', '5 preparing 0 root', '6 tomorrow 8 nmod:poss', '7 ’s 6 case', '8 schedule 5 obj']],
    ['Today’s incident proves this point.', ['1 Today 3 nmod:poss', '2 ’s 1 case', '3 incident 4 nsubj', '4 proves 0 root']],
    ['Tomorrow’s meeting will start later.', ['1 Tomorrow 3 nmod:poss', '2 ’s 1 case', '3 meeting 5 nsubj', '4 will 5 aux', '5 start 0 root']],
    ['Tomorrow’s operating hours changed.', ['1 Tomorrow 4 nmod:poss', '2 ’s 1 case', '4 hours 5 nsubj', '5 changed 0 root']],
    ['Tonight’s remaining tasks need attention.', ['1 Tonight 4 nmod:poss', '2 ’s 1 case', '4 tasks 5 nsubj', '5 need 0 root', '6 attention 5 obj']],
  ] as const)('keeps the intended clause and clitic roles in %s', expectDependencies);

  it.each([
    ['Is tomorrow’s meeting cancelled?', ['1 Is 5 aux:pass', '2 tomorrow 4 nmod:poss', '3 ’s 2 case', '4 meeting 5 nsubj:pass', '5 cancelled 0 root']],
    ['Isn’t today’s meeting cancelled?', ['1 Is 6 aux:pass', '3 today 5 nmod:poss', '4 ’s 3 case', '5 meeting 6 nsubj:pass', '6 cancelled 0 root']],
    ['Does tonight’s meeting start at six?', ['1 Does 5 aux', '2 tonight 4 nmod:poss', '3 ’s 2 case', '4 meeting 5 nsubj', '5 start 0 root']],
    ['Is tomorrow’s meeting at noon?', ['1 Is 6 cop', '2 tomorrow 4 nmod:poss', '3 ’s 2 case', '4 meeting 6 nsubj', '6 noon 0 root']],
    ['Is tomorrow’s interview still happening?', ['1 Is 6 aux', '2 tomorrow 4 nmod:poss', '3 ’s 2 case', '4 interview 6 nsubj', '6 happening 0 root']],
    ['What’s tomorrow’s schedule?', ['1 What 0 root', '2 ’s 1 cop', '3 tomorrow 5 nmod:poss', '4 ’s 3 case', '5 schedule 1 nsubj']],
  ] as const)('keeps the operator separate from the dated subject in %s', expectDependencies);

  it('keeps a dated object inside a temporal clause under a relative', () => {
    const source = 'The report came as a shock to colleagues who had considered the bookings to be reliable before the manager plans tomorrow’s events, and the director called the team.';
    expectDependencies(source, ['3 came 0 root', '4 as 6 case', '16 reliable 11 xcomp', '17 before 20 mark', '19 manager 20 nsubj', '23 events 20 obj', '28 called 3 conj']);
  });

  it('preserves both overt subjects of coordinated polar questions and a shared subject of coordinated predicates', () => {
    expectDependencies('Is today’s meeting cancelled, or did it start?', ['4 meeting 5 nsubj:pass', '5 cancelled 0 root', '8 did 10 aux', '9 it 10 nsubj', '10 start 5 conj']);
    expectDependencies('Did it start or is tomorrow’s interview still happening?', ['2 it 3 nsubj', '3 start 0 root', '8 interview 10 nsubj', '9 still 10 advmod', '10 happening 3 conj']);
    expectDependencies('Is tomorrow’s meeting still happening?', ['4 meeting 6 nsubj', '5 still 6 advmod', '6 happening 0 root']);
    const sentence = 'Is today’s meeting cancelled or postponed?';
    expect(treeText(drawTree(sentence, 'constituency', pos)).match(/\[SQ /gu)).toHaveLength(1);
    expectDependencies(sentence, ['5 cancelled 0 root', '7 postponed 5 conj']);
  });
});
