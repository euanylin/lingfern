import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { drawTree, treeText } from '../src/shared/tree';
import { fallbackPos, finiteClauseVerbs, objectInfinitiveVerbs } from '../src/shared/tree-lexicon';
import { lemmaCandidates, posLookup, resolvePos } from '../src/shared/wordnet-pos';

const dictionary = 'public/dictionary/oewn-2025';
const buckets = new Map([...'abcdefghijklmnopqrstuvwxyz0'].map(letter =>
  [letter, JSON.parse(readFileSync(`${dictionary}/pos-${letter}.json`, 'utf8')) as Record<string, number>]));
const forms = JSON.parse(readFileSync(`${dictionary}/forms.json`, 'utf8')) as Record<string, string[]>;
const installed = posLookup(buckets, forms);

it('limits inherited parts of speech without filtering directly attested surface readings', () => {
  expect(resolvePos('study', buckets, forms).noun).toBeGreaterThan(0);
  expect(resolvePos('studied', buckets, forms)).toMatchObject({ noun: 0, verb: 6, adjective: 1 });
  expect(fallbackPos('studied')).toEqual(installed('studied'));
  expect(lemmaCandidates('tidied', {}, 'noun')).not.toContain('tidy');
  expect(lemmaCandidates('tidied', {}, 'adjective')).toContain('tidy');
  expect(resolvePos('tidied', buckets, forms)).toMatchObject({ noun: 0, verb: 1 });
  expect(resolvePos('married', buckets, forms).noun).toBeGreaterThan(0);
  expect(installed('went')).toEqual([['verb', 15]]);
  expect(fallbackPos('went')).toEqual(installed('went'));
  expect(resolvePos('saw', buckets, forms).noun).toBeGreaterThan(0);
  expect(lemmaCandidates('saw', forms, 'noun')).not.toContain('see');
  expect(lemmaCandidates('saw', forms, 'verb')).toContain('see');
  expect(lemmaCandidates('axes', forms).slice(0, 2)).toEqual(['ax', 'axis']);
  expect(lemmaCandidates('axes', forms, 'noun')).toEqual(expect.arrayContaining(['ax', 'axis']));
  expect(resolvePos('axis', buckets, forms).verb).toBe(0);
  expect(resolvePos('flies', buckets, forms)).toMatchObject({ noun: 5, verb: 14 });
});

it('admits regular -oes verbs alongside attested noun alternatives', () => {
  expect(lemmaCandidates('goes', {}, 'verb')).toContain('go');
  expect(lemmaCandidates('echoes', forms, 'verb')).toContain('echo');
  expect(finiteClauseVerbs.has('echoes')).toBe(true);
  expect(objectInfinitiveVerbs.has('vetoes')).toBe(true);
  expect(resolvePos('echoes', buckets, forms).noun).toBeGreaterThan(0);
});

it('retains low-frequency surface nouns that compete with a real verb reading', () => {
  expect(fallbackPos('clothes')).toEqual(installed('clothes'));
  expect(resolvePos('clothes', buckets, forms)).toMatchObject({ noun: 1, verb: 3 });
});

it('looks up typographic and straight apostrophes by the same lexical spelling', () => {
  expect(installed("o'clock")).toEqual([['adverb', 1]]);
  expect(installed('O’CLOCK')).toEqual(installed("o'clock"));
});

describe.each([['offline', undefined], ['WordNet', installed]] as const)('lexical integrity (%s)', (_, pos) => {
  function expectRows(source: string, rows: string[]) {
    const graph = treeText(drawTree(source, 'dependency', pos)).split('\n');
    expect(graph, source).toEqual(expect.arrayContaining(rows));
  }

  it('uses the finite verb in an inflected question and preserves a homographic noun object', () => {
    expectRows('Who studied plants?', ['1 Who 2 nsubj', '2 studied 0 root', '3 plants 2 obj']);
    expectRows('She vetoes the plan.', ['2 vetoes 0 root', '4 plan 2 obj']);
    expectRows('They cleaned their axes.', ['4 axes 2 obj']);
    expectRows('He picked up the saw.', ['5 saw 2 obj']);
  });

  it('keeps identical word forms in their independently licensed nominal and verbal positions', () => {
    expectRows('The stains on the clothes were visible.', ['2 stains 7 nsubj', '3 on 5 case', '5 clothes 2 nmod', '6 were 7 cop']);
    expectRows('She clothes the baby.', ['1 She 2 nsubj', '2 clothes 0 root', '4 baby 2 obj']);
  });

  it('distinguishes a copular predicate from a perfect and a prepositional passive', () => {
    expect(treeText(drawTree("Britt's Pizza is long gone.", 'constituency', pos)))
      .toContain('[VP [VBZ is] [ADJP [RB long] [ADJP [JJ gone]]]]');
    expectRows('The shop is long gone.', ['2 shop 5 nsubj', '3 is 5 cop', '4 long 5 advmod', '5 gone 0 root']);
    expectRows('Was the shop long gone?', ['1 Was 5 cop', '3 shop 5 nsubj', '4 long 5 advmod', '5 gone 0 root']);
    expectRows('The shop has long gone.', ['2 shop 5 nsubj', '3 has 5 aux', '4 long 5 advmod', '5 gone 0 root']);
    expectRows('The file was gone through carefully by our staff.', ['2 file 4 nsubj:pass', '3 was 4 aux:pass', '4 gone 0 root', '9 staff 4 obl:agent']);
  });

  it('retains a shared subject across predicates and a relative inside the passive conjunct', () => {
    expectRows('This is either gross incompetence or was done with dark ulterior motives that can scarcely be guessed at.', [
      '1 This 5 nsubj', '5 incompetence 0 root', '6 or 8 cc', '7 was 8 aux:pass', '8 done 5 conj',
      '12 motives 8 obl', '13 that 17 nsubj:pass', '15 scarcely 17 advmod', '17 guessed 12 acl:relcl', '18 at 17 obl',
    ]);
    expectRows('It was either gross negligence or was arranged by devious managers that can no longer be counted on.', [
      '8 arranged 5 conj', '11 managers 8 obl:agent', '17 counted 11 acl:relcl', '18 on 17 obl',
    ]);
  });

  it('retains explicit subjects in coordinated polar questions and negative inversion', () => {
    expectRows('Was it either incompetence or was it done with malice?', ['2 it 4 nsubj', '7 it 8 nsubj:pass', '8 done 4 conj']);
    expectRows('Either it started at noon or the clocks were already wrong.', ['2 it 3 nsubj', '8 clocks 11 nsubj', '11 wrong 3 conj']);
    expectRows('She is neither tired nor is she very ill.', ['1 She 4 nsubj', '5 nor 9 cc', '7 she 9 nsubj', '9 ill 4 conj']);
  });

  it('selects an impersonal weather progressive without generalizing it to adjectives or -ing nouns', () => {
    const source = 'Is it raining or is it snowing?';
    expect(treeText(drawTree(source, 'constituency', pos))).toContain('[SQ [VBZ Is] [NP [PRP it]] [VP [VBG raining]]]');
    expectRows(source, ['1 Is 3 aux', '2 it 3 nsubj', '5 is 7 aux', '6 it 7 nsubj', '7 snowing 3 conj']);
    expectRows('Was it pouring or was it drizzling?', ['1 Was 3 aux', '5 was 7 aux', '7 drizzling 3 conj']);
    expectRows('Is it not raining?', ['1 Is 4 aux', '2 it 4 nsubj', '3 not 4 advmod']);
    expectRows('Is the book interesting or is the room quiet?', ['1 Is 4 cop', '3 book 4 nsubj', '6 is 9 cop', '9 quiet 4 conj']);
    expectRows('Is he enjoying the painting?', ['1 Is 3 aux', '3 enjoying 0 root', '5 painting 3 obj']);
    expectRows('Did she buy the painting?', ['1 Did 3 aux', '3 buy 0 root', '5 painting 3 obj']);
  });

  it('recognizes a stranded modal with an adverb and preserves homographic verbs', () => {
    expectRows('I should probably.', ['1 I 2 nsubj', '2 should 0 root', '3 probably 2 advmod']);
    expectRows('They can fast safely.', ['2 can 3 aux', '3 fast 0 root', '4 safely 3 advmod']);
  });

  it('recognizes locative and exceptive prepositions after independent past-tense predicates', () => {
    expectRows('everyone came except for John', ['1 everyone 2 nsubj', '2 came 0 root', '3 except 5 case', '4 for 3 fixed', '5 John 2 obl']);
    expectRows('she stood beside the door', ['1 she 2 nsubj', '2 stood 0 root', '3 beside 5 case', '5 door 2 obl']);
    expectRows('Everyone except Mira left.', ['1 Everyone 4 nsubj', '2 except 3 case', '3 Mira 1 nmod', '4 left 0 root']);
    expectRows('Except for Leo, all the children stayed.', ['1 Except 3 case', '2 for 1 fixed', '3 Leo 8 obl', '8 stayed 0 root']);
  });

  it('distinguishes the continuative particle from a preposition with a nominal object', () => {
    expectRows('she went on to explain', ['1 she 2 nsubj', '2 went 0 root', '3 on 2 compound:prt', '4 to 5 mark', '5 explain 2 xcomp']);
    expectRows('The child goes on to describe another animal.', ['3 goes 0 root', '4 on 3 compound:prt', '6 describe 3 xcomp', '8 animal 6 obj']);
    expectRows('They had gone on to provide some details.', ['2 had 3 aux', '4 on 3 compound:prt', '6 provide 3 xcomp']);
    expectRows('They went on a trip.', ['2 went 0 root', '3 on 5 case', '5 trip 2 obl']);
  });

  it('keeps particles attached to their lexical verbs inside finite so that clauses', () => {
    expectRows('Reagan believed that God had spared his life so that he might go on to fulfill a greater purpose.', [
      '9 so 13 mark', '10 that 9 fixed', '11 he 13 nsubj', '12 might 13 aux', '13 go 6 advcl', '14 on 13 compound:prt', '16 fulfill 13 xcomp',
    ]);
    expectRows('I told Ava so that she might go on to review the plans.', ['4 so 8 mark', '5 that 4 fixed', '8 go 2 advcl', '9 on 8 compound:prt', '11 review 8 xcomp']);
    expectRows('He turned the music down, so that I could hear you.', ['4 music 2 obj', '5 down 2 compound:prt', '7 so 11 mark', '8 that 7 fixed', '11 hear 2 advcl']);
    expectRows('Maya lowered the music so that quiet neighbors could hear.', ['5 so 10 mark', '6 that 5 fixed', '8 neighbors 10 nsubj', '10 hear 2 advcl']);
  });

  it('distinguishes purpose markers from a result coordinator followed by demonstrative that', () => {
    expectRows('He apologized, so that settled it.', ['4 so 6 cc', '5 that 6 nsubj', '6 settled 2 conj']);
    expectRows('He apologized so that immediately settled it.', ['3 so 6 cc', '4 that 6 nsubj', '5 immediately 6 advmod']);
    expectRows('He delayed his departure so that we could talk, so that suited everyone.', [
      '5 so 9 mark', '6 that 5 fixed', '9 talk 2 advcl', '11 so 13 cc', '12 that 13 nsubj',
    ]);
    expectRows('The committee adjusted the schedule so that you could speak and we could take notes.', ['6 so 10 mark', '7 that 6 fixed', '10 speak 3 advcl', '14 take 10 conj']);
  });

  it.each(["o'clock", 'o’clock'])('keeps the numeral and lexical adverb within the clock complement %s', clock => {
    const source = `The visitors left at six ${clock}.`;
    expect(treeText(drawTree(source, 'constituency', pos))).toContain(`[PP [IN at] [ADVP [CD six] [RB ${clock}]]]`);
    expect(treeText(drawTree(source, 'xbar', pos))).toContain(`[PP [P' [P at] [AdvP [Adv' [Num six] [Adv' [Adv ${clock}]]]]]]`);
    expect(treeText(drawTree(source, 'bare', pos))).toContain(`[at at [${clock} six ${clock}]]`);
    expect(treeText(drawTree(source, 'ccg', pos))).toContain(`[NP six|NP ${clock}|NP\\NP]`);
    expectRows(source, ['3 left 0 root', '4 at 6 case', '5 six 6 nummod', `6 ${clock} 3 obl`, '7 . 3 punct']);
  });

  it('distinguishes an approximate clock hour, a count, and an independent adverb', () => {
    expectRows('They arrived at about five o’clock.', ['3 at 6 case', '4 about 5 advmod', '5 five 6 nummod', '6 o’clock 2 obl']);
    expect(treeText(drawTree('They arrived at about five o’clock.', 'ccg', pos))).toContain('[NP [NP about|NP/NP five|NP] o’clock|NP\\NP]');
    expectRows('They arrived around five o’clock.', ['3 around 5 case', '4 five 5 nummod', '5 o’clock 2 obl']);
    expectRows('They bought five crates.', ['3 five 4 nummod', '4 crates 2 obj']);
    expectRows('He arrived quickly.', ['3 quickly 2 advmod']);
  });

  it('licenses clock expressions as nominal subjects while preserving clock adjuncts', () => {
    const source = 'He thinks six o’clock is too early.';
    expect(treeText(drawTree(source, 'constituency', pos))).toContain('[S [NP [QP [CD six] [RB o’clock]]] [VP [VBZ is]');
    expect(treeText(drawTree(source, 'ccg', pos))).toContain('[S [NP six|NP o’clock|NP\\NP] [S\\NP');
    expectRows(source, ['2 thinks 0 root', '3 six 7 nsubj', '4 o’clock 3 advmod', '7 early 2 ccomp']);
    expectRows('They agreed seven o’clock would be convenient.', ['3 seven 7 nsubj', '5 would 7 aux', '7 convenient 2 ccomp']);
    expectRows('At six o’clock they left.', ['1 At 3 case', '3 o’clock 5 obl', '4 they 5 nsubj']);
  });

  it('attaches a modified temporal clause to the matrix and retains a temporal PP with a noun', () => {
    const source = 'She called at eleven o’clock, just before the alarm sounded.';
    expect(treeText(drawTree(source, 'constituency', pos))).toContain('[SBAR [RB just] [IN before] [S [NP [DT the] [NN alarm]] [VP [VBD sounded]]]]');
    expectRows(source, ['2 called 0 root', '5 o’clock 2 obl', '8 before 11 mark', '10 alarm 11 nsubj', '11 sounded 2 advcl']);
    expectRows('She left at six o’clock shortly after the doors closed.', ['2 left 0 root', '7 after 10 mark', '9 doors 10 nsubj', '10 closed 2 advcl']);
    expectRows('Right after the lecture ended, they arrived.', ['2 after 5 mark', '5 ended 8 advcl', '7 they 8 nsubj']);
    expectRows('They arrived right after the lecture.', ['2 arrived 0 root', '4 after 6 case', '6 lecture 2 obl']);
  });

  it('preserves separate finite temporal and purpose adjuncts after call back', () => {
    const source = 'The broker called back shortly after I spoke to you to let me know that the kestrel air park building and the strip center at fm78 & walzem had both sold.';
    const edges = ['2 broker 3 nsubj', '3 called 0 root', '4 back 3 compound:prt', '6 after 8 mark', '8 spoke 3 advcl',
      '9 to 10 case', '10 you 8 obl', '11 to 12 mark', '12 let 3 advcl'];
    expectRows(source, edges);
    expectRows('The dispatcher called back shortly after I spoke to you to let me know that the delivery had arrived.',
      edges.map(edge => edge.replace('broker', 'dispatcher')));
    expectRows('He arrived just after she called to warn him.', ['2 arrived 0 root', '6 called 2 advcl', '8 warn 6 advcl']);
    expect(treeText(drawTree('The week shortly after he left was unusually quiet.', 'constituency', pos)))
      .toContain('[NP [NP [DT The] [NN week]] [SBAR [RB shortly] [IN after]');
  });

  it('preserves the finite boundaries and surface clitics around a clock complement', () => {
    expectRows('Why won’t the visitors leave until eight o’clock?', [
      '1 Why 6 advmod', '2 wo 6 aux', '3 n’t 6 advmod', '5 visitors 6 nsubj',
      '6 leave 0 root', '7 until 9 case', '8 eight 9 nummod', '9 o’clock 6 obl',
    ]);
    expectRows('The bus which arrived at three o’clock was full.', [
      '4 arrived 2 acl:relcl', '5 at 7 case', '6 three 7 nummod', '7 o’clock 4 obl', '9 full 0 root',
    ]);
    expectRows('We met at three o’clock and Mina arrived at four o’clock.', [
      '2 met 0 root', '5 o’clock 2 obl', '8 arrived 2 conj', '11 o’clock 8 obl',
    ]);
  });
});
