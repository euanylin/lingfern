import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { drawTree, treeText } from '../src/shared/tree';
import { posLookup } from '../src/shared/wordnet-pos';

const dictionary = 'public/dictionary/oewn-2025';
const lookup = posLookup(new Map([...'abcdefghijklmnopqrstuvwxyz0'].map(partition => [partition,
  JSON.parse(readFileSync(`${dictionary}/pos-${partition}.json`, 'utf8')) as Record<string, number>])),
JSON.parse(readFileSync(`${dictionary}/forms.json`, 'utf8')) as Record<string, string[]>);

describe.each([['offline', undefined], ['WordNet', lookup]] as const)('comparative boundaries (%s)', (_, pos) => {
  function expectDependencies(source: string, expected: readonly string[]) {
    expect(treeText(drawTree(source, 'dependency', pos)).split('\n'), source).toEqual(expect.arrayContaining([...expected]));
  }

  it.each(['well', 'loudly'])('attaches the finite standard to the degree adverb %s', word => {
    const source = `She sings as ${word} as he does.`;
    expect(treeText(drawTree(source, 'constituency', pos))).toContain(
      `[ADVP [RB as] [ADVP [RB ${word}]] [SBAR [IN as] [S [NP [PRP he]] [VP [VBZ does]]]]]`,
    );
    expect(treeText(drawTree(source, 'xbar', pos))).toContain(`[Adv ${word}]] [CP [C' [C as]`);
    expectDependencies(source, ['2 sings 0 root', '3 as 4 advmod', `4 ${word} 2 advmod`, '5 as 7 mark', '6 he 7 nsubj', '7 does 4 advcl']);
  });

  it.each([
    ['The birds sing as well as the dogs howl.', ['3 sing 0 root', '5 well 3 advmod', '6 as 9 mark', '8 dogs 9 nsubj', '9 howl 5 advcl']],
    ['They spoke as forcefully as the chair had spoken.', ['2 spoke 0 root', '4 forcefully 2 advmod', '5 as 9 mark', '7 chair 9 nsubj', '8 had 9 aux', '9 spoken 4 advcl']],
    ['He works as fast as she does.', ['2 works 0 root', '4 fast 2 advmod', '6 she 7 nsubj', '7 does 4 advcl']],
    ['He is as fast as she is.', ['2 is 4 cop', '4 fast 0 root', '6 she 7 nsubj', '7 is 4 advcl']],
    ['She ran as far as he did.', ['4 far 2 advmod', '5 as 7 mark', '6 he 7 nsubj', '7 did 4 advcl']],
    ['She sings as loudly as her brother.', ['4 loudly 2 advmod', '5 as 7 case', '7 brother 4 obl']],
    ['Sing as well as you can.', ['1 Sing 0 root', '3 well 1 advmod', '5 you 6 nsubj', '6 can 3 advcl']],
  ] as const)('retains the appropriate comparative head and standard in %s', expectDependencies);

  it('keeps a standard’s relative clause inside the first conjunct', () => {
    const source = 'They travelled as far as the bridge which crosses the river, but we turned back.';
    const constituency = treeText(drawTree(source, 'constituency', pos));
    expect(constituency).toContain('[NP [NP [DT the] [NN bridge]] [SBAR [WHNP [WDT which₁]] [S t₁ [VP [VBZ crosses]');
    expect(constituency).toContain('[CC but] [S [NP [PRP we]] [VP [VBD turned]');
    expectDependencies(source, ['2 travelled 0 root', '5 as 7 case', '7 bridge 4 obl', '8 which 9 nsubj', '9 crosses 7 acl:relcl', '11 river 9 obj', '15 turned 2 conj']);
  });

  it('keeps the Thermopylae relative and following independent clause in their own domains', () => {
    const source = 'The Macedonian army advanced as far as the pass of Thermopylae which divides Greece in two parts, but it did not attempt to take it because it was strongly guarded by a joint force of Athenians, Spartans, and Achaeans.';
    const constituency = treeText(drawTree(source, 'constituency', pos));
    expect(constituency).toContain('[SBAR [WHNP [WDT which₁]] [S t₁ [VP [VBZ divides] [NP [NNP Greece]] [PP [IN in] [NP [CD two] [NNS parts]]]]');
    expect(constituency).toContain('[CC but] [S [NP [PRP it]] [VP [VBD did]');
    expect(treeText(drawTree(source, 'xbar', pos))).toMatch(/^\[ConjP .*\[Wh which₁\].*\[NP t₁\].*\[Conj' \[Conj but\]/u);
    expectDependencies(source, ['4 advanced 0 root', '5 as 6 advmod', '6 far 4 advmod', '7 as 9 case', '9 pass 6 obl', '12 which 13 nsubj', '14 Greece 13 obj', '15 in 17 case', '17 parts 13 obl', '23 attempt 4 conj']);
    // The relative can modify the full standard or its embedded nominal.
    expect(treeText(drawTree(source, 'dependency', pos))).toMatch(/^13 divides (?:9|11) acl:relcl$/mu);
  });

  it('coordinates the adverbs in the historical PUD sentence', () => {
    const source = 'Privately as well as publicly, Springer vigorously pursued reconciliation with the Jewish people and took many trips to Israel.';
    expect(treeText(drawTree(source, 'constituency', pos))).toContain('[ADVP [ADVP [RB Privately]] [CC "as well as"] [ADVP [RB publicly]]]');
    expect(treeText(drawTree(source, 'xbar', pos))).toContain('[Conj\' [Conj "as well as"] [AdvP');
    expectDependencies(source, ['1 Privately 9 advmod', '2 as 5 cc', '3 well 2 fixed', '4 as 2 fixed', '5 publicly 1 conj', '7 Springer 9 nsubj', '9 pursued 0 root', '16 took 9 conj']);
    expectDependencies('He works quietly as well as efficiently.', ['3 quietly 2 advmod', '4 as 7 cc', '5 well 4 fixed', '6 as 4 fixed', '7 efficiently 3 conj']);
  });

  it('preserves nominal addition and the fixed conditional marker', () => {
    const nominal = 'John as well as Mary came.';
    expect(treeText(drawTree(nominal, 'constituency', pos))).toContain('[PP [IN "as well as"] [NP [NNP Mary]]]');
    expectDependencies(nominal, ['1 John 6 nsubj', '2 as 5 case', '5 Mary 1 nmod', '6 came 0 root']);
    expectDependencies('The tennis coaches as well as Ella have.', ['3 coaches 8 nsubj', '4 as 7 case', '7 Ella 3 nmod', '8 have 0 root']);
    expect(treeText(drawTree('As long as you agree, we can proceed.', 'constituency', pos))).toContain('[SBAR [IN "As long as"] [S [NP [PRP you]] [VP [VBP agree]]]]');
  });
});
