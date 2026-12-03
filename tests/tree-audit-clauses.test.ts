import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { drawModelConstituency, drawTree, treeText } from '../src/shared/tree';
import { movementPairs } from '../src/shared/tree-movement';
import { resolvePos, type PosLookup, type WordNetPos } from '../src/shared/wordnet-pos';

const base = 'public/dictionary/oewn-2025';
const buckets = new Map([...'abcdefghijklmnopqrstuvwxyz0'].map(letter =>
  [letter, JSON.parse(readFileSync(`${base}/pos-${letter}.json`, 'utf8')) as Record<string, number>]));
const forms = JSON.parse(readFileSync(`${base}/forms.json`, 'utf8')) as Record<string, string[]>;
const parts: WordNetPos[] = ['noun', 'verb', 'adjective', 'adverb'];
const lookup: PosLookup = word => {
  const counts = resolvePos(word, buckets, forms);
  return parts.filter(part => counts[part]).map(part => [part, counts[part]] as const);
};

describe.each([['offline', undefined], ['WordNet', lookup]] as const)('clause audit (%s)', (_, pos) => {
  function expectStructure(source: string, fragments: string[], dependencies: string[] = [], chains?: number) {
    const phrase = drawTree(source, 'constituency', pos);
    const text = treeText(phrase);
    for (const fragment of fragments) expect(text, source).toContain(fragment);
    if (chains !== undefined) expect(movementPairs(phrase.nodes, phrase.root), source).toHaveLength(chains);
    if (dependencies.length) {
      const rows = treeText(drawTree(source, 'dependency', pos)).split('\n');
      for (const row of dependencies) expect(rows, source).toContain(row);
      expect(rows.every(row => !/\st[₁-₉]/u.test(row)), source).toBe(true);
    }
  }

  it('keeps a clause-initial adverb inside the marked clause', () => {
    expectStructure("I joked to him that clearly he didn't want to be sold.",
      ['[PP [IN to] [NP [PRP him]]] [SBAR [IN that] [S [ADVP [RB clearly]] [NP [PRP he]]'],
      ['2 joked 0 root', '5 that 10 mark', '6 clearly 10 advmod', '7 he 10 nsubj', '10 want 2 ccomp', '13 sold 10 xcomp'], 0);
    expectStructure('They report that probably the shipment will arrive.',
      ['[SBAR [IN that] [S [ADVP [RB probably]] [NP [DT the] [NN shipment]]'],
      ['3 that 8 mark', '4 probably 8 advmod', '6 shipment 8 nsubj', '8 arrive 2 ccomp'], 0);
    expectStructure('I asked whether perhaps he left.',
      ['[SBAR [IN whether] [S [ADVP [RB perhaps]] [NP [PRP he]]'],
      ['3 whether 6 mark', '4 perhaps 6 advmod', '6 left 2 ccomp'], 0);
    expectStructure('We stayed because apparently the roads were unusable.',
      ['[SBAR [IN because] [S [ADVP [RB apparently]] [NP [DT the] [NNS roads]]'],
      ['3 because 8 mark', '4 apparently 8 advmod', '8 unusable 2 advcl'], 0);
    expectStructure('We laughed at that vividly colored bird.', ['[NP [DT that] [ADJP [RB vividly]'], ['4 that 7 det'], 0);
    expectStructure('The attacks that briefly took down popular websites were serious.',
      ['[SBAR [WHNP [WDT that₁]] [S t₁ [VP [ADVP [RB briefly]] [VBD took]'],
      ['3 that 5 nsubj', '4 briefly 5 advmod', '5 took 2 acl:relcl'], 1);
    // The original coordination allows a content complement or an ECM relative on “guy”.
    expectStructure("He kept on turning up at my barn and I joked to the guy that clearly he didn't want to be sold.",
      ['[CC and] [S [NP [PRP I]] [VP [VBD joked]', '[ADVP [RB clearly]] [NP [PRP he]]'],
      ['2 kept 0 root', '5 up 4 compound:prt', '11 joked 2 conj', '16 clearly 20 advmod', '23 sold 20 xcomp']);
  });

  it('distinguishes the temporal opener of a quoted statement from a quoted wh-question', () => {
    expectStructure('“When I’m playing him, I feel powerful,” he explained.',
      ['[ADJX [SBAR [WHADVP [WRB When]]', '[S [NP [PRP I]] [VP [VBP feel] [ADJP [JJ powerful]]]]'],
      ['4 ’m 5 aux', '5 playing 9 advcl', '9 feel 14 ccomp', '14 explained 0 root'], 0);
    expectStructure('“When did she leave?” he asked.', ['[WRB When₁]', '[ADVP t₁]'], ['5 leave 9 ccomp', '9 asked 0 root'], 1);
    expectStructure('“When did she leave,” he asked.', ['[WRB When₁]', '[ADVP t₁]'], ['5 leave 9 ccomp', '9 asked 0 root'], 1);
  });

  it('attaches the quotation to the reporting predicate in active, passive and inverted clauses', () => {
    expectStructure('“We agree,” the mayor had been quoted as saying.',
      ['[NN mayor₁]', '[VBN quoted] t₁ [PP [IN as] [VP [VBG saying]]]'],
      ['3 agree 10 ccomp', '7 mayor 10 nsubj:pass', '8 had 10 aux', '9 been 10 aux:pass', '10 quoted 0 root', '11 as 12 mark', '12 saying 10 advcl'], 1);
    expectStructure('“We agree,” was he quoted as saying?', ['[SQ [VBD was] [NP [PRP he₁]] [VP [VBN quoted] t₁'],
      ['3 agree 8 ccomp', '6 was 8 aux:pass', '7 he 8 nsubj:pass', '8 quoted 0 root', '10 saying 8 advcl'], 1);
    expectStructure('“We can help,” she quoted the nurse.', ['[VBD quoted] [NP [DT the] [NN nurse]]'],
      ['4 help 8 ccomp', '7 she 8 nsubj', '8 quoted 0 root', '10 nurse 8 obj'], 0);
    expectStructure('The editor quoted a price.', ['[VBD quoted] [NP'], ['3 quoted 0 root', '5 price 3 obj'], 0);
    expectStructure('The quote was brief.', ['[NN quote]'], ['2 quote 4 nsubj', '4 brief 0 root'], 0);
  });

  it('keeps an as-PP, a selected relative predicate and the following finite clause separate', () => {
    const source = 'News of the retreat came as a great shock to Danish public opinion which had considered the Danevirke to be impregnable, and General de Meza was promptly relieved of his command.';
    expectStructure(source, [
      '[VBD came] [PP [IN as] [NP [DT a] [JJ great] [NN shock]]]',
      '[WHNP [WDT which₁]] [S t₁ [VP [VBD had] [VP [VBN considered] [NP [DT the] [NNP Danevirke]] [VP [TO to] [VP [VB be] [ADJP [JJ impregnable]]',
      '[, ,]] [CC and] [S [NP',
    ], ['5 came 0 root', '6 as 9 case', '9 shock 5 obl', '10 to 13 case', '14 which 16 nsubj', '15 had 16 aux',
      '16 considered 13 acl:relcl', '18 Danevirke 16 obj', '19 to 21 mark', '20 be 21 cop', '21 impregnable 16 xcomp',
      '23 and 29 cc', '27 was 29 aux:pass', '29 relieved 5 conj'], 2);
  });

  it('recovers the selected theme and recipient from the relative and its remaining argument', () => {
    expectStructure('The letter that we sent arrived.', ['[VBD sent] t₁'], ['3 that 5 obj', '5 sent 2 acl:relcl'], 1);
    expectStructure('The boxes that they received were heavy.', ['[VBD received] t₁'], ['3 that 5 obj', '5 received 2 acl:relcl'], 1);
    expectStructure('The letter that we sent her arrived.', ['[VBD sent] [NP [PRP her]] t₁'], ['3 that 5 obj', '6 her 5 iobj'], 1);
    expectStructure('The clerk that she gave the letter arrived.', ['[VBD gave] t₁ [NP'], ['3 that 5 iobj', '7 letter 5 obj'], 1);
    expectStructure('The advice that she was given helped.', ['[VBN given] t₁ t₂'], ['3 that 6 obj', '4 she 6 nsubj:pass'], 2);
    expectStructure('The promise that we deliver on time is important.', ['[IN that]'], ['3 that 5 mark', '5 deliver 2 acl'], 0);
  });

  it('distinguishes a temporal gap from a selected object or a stranded locative', () => {
    expectStructure('The day that we arrived was sunny.', ['[VBD arrived] [ADVP t₁]'], ['5 arrived 2 acl:relcl'], 1);
    expectStructure('The day we arrived was sunny.', ['[VBD arrived] [ADVP t₁]'], [], 1);
    expectStructure('The day that we chose was sunny.', ['[VBD chose] t₁'], ['3 that 5 obj'], 1);
    expectStructure('What town do you live in?', ['[PP [IN in] t₁]'], ['2 town 5 obl', '6 in 2 case'], 1);
    expectStructure('The room we stayed in was cold.', ['[PP [IN in] t₁]'], ['4 stayed 2 acl:relcl'], 1);
    expectStructure('She slept in.', ['[PRT [RP in]]'], ['3 in 2 compound:prt'], 0);
  });

  it('preserves the embedded predicate with new antecedents, predicate words and clause boundaries', () => {
    expectStructure('The change came as a welcome surprise to the engineers who had believed the bridge to be unsafe.',
      ['[JJ welcome] [NN surprise]', '[WP who₁]] [S t₁'], ['3 came 0 root', '4 as 7 case', '13 believed 10 acl:relcl',
        '15 bridge 13 obj', '18 unsafe 13 xcomp'], 1);
    expectStructure('The news came as a relief to the doctors who considered the treatment to be effective and the director canceled the meeting.',
      [], ['4 as 6 case', '11 considered 9 acl:relcl', '16 effective 11 xcomp', '20 canceled 3 conj']);
    expectStructure('During the public meeting, the announcement came as a surprise to the local volunteers who had believed the main hall to be available on Saturday morning, and the chair moved the workshop to a smaller room where the children could continue their rehearsal without disturbing the library.',
      [], ['8 came 0 root', '9 as 11 case', '18 believed 15 acl:relcl', '21 hall 18 obj', '24 available 18 xcomp',
        '29 and 32 cc', '31 chair 32 nsubj', '32 moved 8 conj']);
    expectStructure('The discovery of a structural problem came as a shock to staff who had believed the building to be safe, and the librarian cancelled all the meetings planned for both the reading room and the hall.',
      [], ['7 came 0 root', '8 as 10 case', '15 believed 12 acl:relcl', '17 building 15 obj', '20 safe 15 xcomp',
        '25 cancelled 7 conj']);
    expectStructure('News of the emergency evacuation at the local public swimming pool came as a great shock to nearby residents who had believed the facility to be safe, and the mayor promptly asked the county safety department to begin a complete review of its most recent inspection report.',
      [], ['12 came 0 root', '13 as 16 case', '22 believed 19 acl:relcl', '24 facility 22 obj', '27 safe 22 xcomp',
        '33 asked 12 conj']);
    expectStructure('The staff discussed the plan with the doctor who considered the method to be effective.',
      [], ['3 discussed 0 root', '10 considered 8 acl:relcl', '12 method 10 obj', '15 effective 10 xcomp']);
  });

  it('preserves finite and reduced as-clauses, purpose infinitives and overt for-subjects', () => {
    expectStructure('The writer spoke as the two editors who had considered the text to be unsuitable entered the room.',
      ['[SBAR [IN as] [S [NP'], ['4 as 16 mark', '7 editors 16 nsubj', '10 considered 7 acl:relcl',
        '15 unsuitable 10 xcomp', '16 entered 3 advcl']);
    expectStructure('As was expected, the vote came as a surprise to the chair.', [],
      ['3 expected 7 advcl', '7 came 0 root', '8 as 10 case']);
    expectStructure('They came as volunteers to the shelter to help.', [], ['2 came 0 root', '3 as 4 case', '7 shelter 2 obl',
      '9 help 2 advcl']);
    expectStructure('Maya walked to the inspectors who had considered the proposal to introduce herself.', [],
      ['2 walked 0 root', '8 considered 5 acl:relcl', '10 proposal 8 obj', '12 introduce 2 advcl']);
    expectStructure('For them to leave now was a mistake.', [], ['1 For 4 mark', '2 them 4 nsubj', '4 leave 8 csubj']);
  });

  it('permits either nominal antecedent when the relative scope is genuinely ambiguous', () => {
    const source = 'The reporter spoke to the daughter of the editor who had considered the story to be true.';
    expectStructure(source, [], ['3 spoke 0 root', '10 who 12 nsubj', '14 story 12 obj', '17 true 12 xcomp'], 1);
    const rows = treeText(drawTree(source, 'dependency', pos)).split('\n');
    expect(rows).toContainEqual(expect.stringMatching(/^12 considered (6|9) acl:relcl$/u));
  });

  it('retains temporal compounds and the selected copular predicate inside a relative', () => {
    const source = 'The panel’s decision came as an unexpected shock to many residents who had considered the old railway bridge to be safe after the winter storms, and the county engineer promptly closed the only road that linked the two villages on opposite sides of the river.';
    expectStructure(source, [
      '[PP [IN as] [NP [DT an] [JJ unexpected] [NN shock]]]',
      '[VBN considered] [NP [DT the] [JJ old] [NN railway] [NN bridge]] [VP [TO to]',
      '[JJ safe] [PP [IN after] [NP [DT the] [NN winter] [NNS storms]]]',
    ], ['5 came 0 root', '6 as 9 case', '15 considered 12 acl:relcl', '19 bridge 15 obj', '22 safe 15 xcomp',
      '23 after 26 case', '25 winter 26 compound', '26 storms 22 obl', '33 closed 5 conj'], 2);
    expect(treeText(drawTree(source, 'xbar', pos))).toContain("[PP [P' [P after] [NP [Det the] [N' [N winter] [N' [N storms]]]]]]");

    expectStructure('The inspection came as a relief to villagers who had believed the hillside to be unstable after the autumn floods, and the council reopened the route in the morning.',
      [], ['4 as 6 case', '11 believed 8 acl:relcl', '16 unstable 11 xcomp', '17 after 20 case',
        '19 autumn 20 compound', '20 floods 16 obl', '25 reopened 3 conj']);
    expectStructure('The report came as an unexpected shock to the guards who had considered the old station to be secure after severe winter storms, and the chief revised the schedule.',
      [], ['4 as 7 case', '19 secure 13 xcomp', '20 after 23 case', '22 winter 23 compound', '23 storms 19 obl',
        '28 revised 3 conj']);
  });

  it('distinguishes complete temporal nominals from lexical finite predicates', () => {
    expectStructure('The museum reopened before a sharp morning rush.', ['[NN morning] [NN rush]'],
      ['4 before 8 case', '7 morning 8 compound', '8 rush 3 obl']);
    expectStructure('We will inspect the bridge after winter storms.', ['[NP [NN winter] [NNS storms]]'],
      ['6 after 8 case', '7 winter 8 compound', '8 storms 3 obl']);
    expectStructure('We sent a message before the train leaves.', ['[SBAR [IN before] [S [NP [DT the] [NN train]] [VP [VBZ leaves]]'],
      ['5 before 8 mark', '7 train 8 nsubj', '8 leaves 2 advcl']);
    expectStructure('Repairs must finish before the winter ends.', [],
      ['4 before 7 mark', '6 winter 7 nsubj', '7 ends 3 advcl']);
    expectStructure('We should wait until the rain stops.', [],
      ['4 until 7 mark', '6 rain 7 nsubj', '7 stops 3 advcl']);
    expectStructure('We waited until the storm ends.', [],
      ['3 until 6 mark', '5 storm 6 nsubj', '6 ends 2 advcl']);
    expectStructure('We should wait until the rains stop.', [],
      ['4 until 7 mark', '6 rains 7 nsubj', '7 stop 3 advcl']);
    expectStructure('We continued after the winter storms had ended.', [],
      ['3 after 8 mark', '5 winter 6 compound', '6 storms 8 nsubj', '7 had 8 aux', '8 ended 2 advcl']);
    expectStructure('The report came as an unexpected shock to the guards who had considered the old station to be secure before the train leaves, and the chief revised the schedule.',
      [], ['4 as 7 case', '13 considered 10 acl:relcl', '19 secure 13 xcomp', '20 before 23 mark',
        '22 train 23 nsubj', '23 leaves 19 advcl', '28 revised 3 conj']);
  });

  it('keeps finite as-clauses with an independent agent, including a collective subject', () => {
    expectStructure('The audience waits as a trainee who had believed the classroom to be vacant after the winter waves.',
      [], ['4 as 18 mark', '6 trainee 18 nsubj', '9 believed 6 acl:relcl', '15 after 17 case', '18 waves 3 advcl']);
    expectStructure('They wait as a team who work in the office rush to the exits.', [],
      ['3 as 11 mark', '5 team 11 nsubj', '7 work 5 acl:relcl', '11 rush 2 advcl']);
  });

  it('uses the complete noun phrase as the subject of an attested past-tense verb', () => {
    expectStructure('after the weekend plans changed',
      ['[FRAG [SBAR [IN after] [S [NP [DT the] [NN weekend] [NNS plans]] [VP [VBD changed]]'],
      ['1 after 5 mark', '3 weekend 4 compound', '4 plans 5 nsubj', '5 changed 0 root']);
    expectStructure('We left after the weekend plans changed.', [],
      ['3 after 7 mark', '5 weekend 6 compound', '6 plans 7 nsubj', '7 changed 2 advcl']);
    expectStructure('After the office schedules shifted, the branch called.', [],
      ['1 After 5 mark', '3 office 4 compound', '4 schedules 5 nsubj', '5 shifted 9 advcl']);
    expectStructure('After weekend travel plans suddenly changed, we waited.', ['[VP [ADVP [RB suddenly]] [VBD changed]]'],
      ['3 travel 4 compound', '4 plans 6 nsubj', '5 suddenly 6 advmod', '6 changed 9 advcl']);
    expectStructure('After the weekend plan changed, we left.', [],
      ['3 weekend 4 compound', '4 plan 5 nsubj', '5 changed 8 advcl']);
    expectStructure('After the weekend the plans changed.', ['[PP [IN After] [NP [DT the] [NN weekend]]]'],
      ['1 After 3 case', '3 weekend 6 obl', '5 plans 6 nsubj', '6 changed 0 root']);
  });

  it('preserves actual verbal plans and legitimate subject-oriented adjectives', () => {
    expectStructure('The manager plans the event.', ['[VP [VBZ plans] [NP [DT the] [NN event]]]'],
      ['2 manager 3 nsubj', '3 plans 0 root', '5 event 3 obj']);
    expectStructure('The chair speaks after the team plans to reopen the hall.', [],
      ['4 after 7 mark', '6 team 7 nsubj', '7 plans 3 advcl', '9 reopen 7 xcomp']);
    expectStructure('We acted after the committee plans for the festival.', [],
      ['3 after 6 mark', '5 committee 6 nsubj', '6 plans 2 advcl', '7 for 9 case']);
    expectStructure('The patient felt changed after the procedure.', ['[VBD felt] [ADJP [JJ changed]'],
      ['3 felt 0 root', '4 changed 3 xcomp']);
    expectStructure('After the manager looks worried, her staff gives her space.', ['[VBZ looks] [ADJP [JJ worried]]'],
      ['3 manager 4 nsubj', '4 looks 9 advcl', '5 worried 4 xcomp']);
    expectStructure('After the conductor returns tired, we open the stage door.', ['[VBZ returns] [ADJP [VBN tired]]'],
      ['3 conductor 4 nsubj', '4 returns 8 advcl']);
  });

  it('keeps the recovered finite clause inside the selected predicate of a relative', () => {
    expectStructure('The report came as a shock to colleagues who had considered the bookings to be reliable before the weekend plans changed, and the director called the team.',
      ['[PP [IN as] [NP [DT a] [NN shock]]]', '[SBAR [IN before] [S [NP [DT the] [NN weekend] [NNS plans]] [VP [VBD changed]]'],
      ['3 came 0 root', '4 as 6 case', '11 considered 8 acl:relcl', '13 bookings 11 obj', '16 reliable 11 xcomp',
        '17 before 21 mark', '19 weekend 20 compound', '20 plans 21 nsubj', '21 changed 16 advcl', '26 called 3 conj'], 1);
  });

  it('keeps perfect, passive and negated auxiliary slots distinct', () => {
    expectStructure('Have they had enough time?', ['[VBP Have]', '[VP [VBN had] [NP'], ['1 Have 3 aux', '3 had 0 root', '5 time 3 obj']);
    expectStructure('She had been warned to stop.', ['[VBD had] [VP [VBN been] [VP [VBN warned] t₁ [VP [TO to] [VP [VB stop]]]'],
      ['1 She 4 nsubj:pass', '2 had 4 aux', '3 been 4 aux:pass', '5 to 6 mark', '6 stop 4 xcomp'], 1);
    expectStructure("Don't you need to leave?", ["[SQ [VBP Do] [RB n't] [NP [PRP you]] [VP [VB need]"],
      ['1 Do 4 aux', "2 n't 4 advmod", '3 you 4 nsubj', '4 need 0 root', '6 leave 4 xcomp'], 0);
    expectStructure('Have you a pen?', ['[SQ [VBP Have] [NP [PRP you]] [NP [DT a] [NN pen]]'],
      ['1 Have 0 root', '2 you 1 nsubj', '4 pen 1 obj'], 0);
    expectStructure('They have burnt the toast.', ['[VBN burnt]'], ['2 have 3 aux', '3 burnt 0 root', '5 toast 3 obj'], 0);
    expectStructure('She told me to stop.', ['[VBD told] [NP [PRP me]] [VP [TO to] [VP [VB stop]]]'],
      ['3 me 2 obj', '4 to 5 mark', '5 stop 2 xcomp'], 0);
    expectStructure('He warned the driver to stop.', ['[NP [DT the] [NN driver]] [VP [TO to] [VP [VB stop]]]'],
      ['4 driver 2 obj', '5 to 6 mark', '6 stop 2 xcomp'], 0);
    expectStructure('They invited me to speak.', ['[VBD invited] [NP [PRP me]] [VP [TO to] [VP [VB speak]]]'],
      ['3 me 2 obj', '4 to 5 mark', '5 speak 2 xcomp'], 0);
    expectStructure('I told her to stop reading.', ['[TO to] [VP [VB stop] [VP [VBG reading]]]'],
      ['5 stop 2 xcomp', '6 reading 5 xcomp'], 0);
    expectStructure('She sent me to school.', ['[NP [PRP me]] [PP [IN to] [NP [NN school]]]'],
      ['3 me 2 obj', '4 to 5 case', '5 school 2 obl'], 0);
  });

  it('retains predicative adjectives and permits so only as a clausal coordinator', () => {
    expectStructure('Never have I been so sure.', ['[VBN been] [ADJP [RB so] [ADJP [JJ sure]]]'],
      ['2 have 6 aux', '4 been 6 cop', '5 so 6 advmod', '6 sure 0 root'], 0);
    expectStructure('She was happy, so we left.', ['[CC so] [S [NP [PRP we]]'],
      ['5 so 7 cc', '7 left 3 conj'], 0);
    expectStructure('I was not pleased to read the description.', ['[JJ pleased]'], [], 0);
    expectStructure('Food is often expired so check the dates every time!', ['[JJ expired]'], [], 0);
  });

  it('finds the inverted predicate after a full nominal subject', () => {
    expectStructure('Can the child skate?', ['[SQ [MD Can] [NP [DT the] [NN child]] [VP [VB skate]]]'],
      ['1 Can 4 aux', '3 child 4 nsubj', '4 skate 0 root'], 0);
    expectStructure('Could these birds nest here?', ['[NP [DT these] [NNS birds]] [VP [VB nest] [ADVP [RB here]]]'],
      ['1 Could 4 aux', '3 birds 4 nsubj', '4 nest 0 root', '5 here 4 advmod'], 0);
    expectStructure('Had the factory building walls collapsed?', ['[SQ [VBD Had]', '[NNS walls]] [VP [VBN collapsed]]]'],
      ['1 Had 6 aux', '5 walls 6 nsubj', '6 collapsed 0 root'], 0);
    expectStructure('Had John known, he would have asked?', ['[SBAR [VBD Had]', '[VBN known]', '[MD would]'],
      ['1 Had 3 aux', '3 known 8 advcl', '8 asked 0 root'], 0);
  });

  it('distinguishes selected embedded interrogatives from temporal adjuncts', () => {
    expectStructure('I wonder what you think he said.', ['[WDT what₁]', '[VBD said] t₁'],
      ['3 what 7 obj', '5 think 2 ccomp', '7 said 5 ccomp'], 1);
    expectStructure('She asked the guard when the library closes.', ['[WRB when₁]', '[VBZ closes] [ADVP t₁]'],
      ['4 guard 2 iobj', '5 when 8 advmod', '7 library 8 nsubj', '8 closes 2 ccomp'], 1);
    expectStructure('I asked a question when she arrived.', ['[WRB when]'], ['4 question 2 obj', '7 arrived 2 advcl'], 0);
    expectStructure("She hasn't been told where the file is.", ['[VBN told] t₂ [SBAR [WHADVP [WRB where₁]]'],
      ['1 She 5 nsubj:pass', '5 told 0 root', '6 where 5 ccomp', '9 is 6 cop'], 2);
    expectStructure('He wonders whether or not they need water.', ['[SBAR [IN whether]', '[VBP need]'],
      ['3 whether 7 mark', '7 need 2 ccomp', '8 water 7 obj'], 0);
    expectStructure('Whether or not she left is unclear.', ['[SBAR [IN Whether]', '[VBD left]'],
      ['1 Whether 5 mark', '5 left 7 csubj'], 0);
    expectStructure('Birds feed at dawn.', ['[VBP feed]'], ['1 Birds 2 nsubj', '2 feed 0 root'], 0);
  });

  it('keeps an infinitival purpose after a destination inside the lexical motion VP', () => {
    expectStructure('The company decided to send Erin to the clinic to be checked.',
      ['[VBD decided] [VP [TO to] [VP [VB send]', '[NP [NNP Erin]] [PP [IN to] [NP [DT the] [NN clinic]]] [VP [TO to] [VP [VB be] [VP [VBN checked]]]'],
      ['3 decided 0 root', '5 send 3 xcomp', '6 Erin 5 obj', '9 clinic 5 obl', '11 be 12 aux:pass', '12 checked 5 advcl'], 0);
    expectStructure('The guide agreed to take Rosa to the station to catch the train.',
      ['[VBD agreed] [VP [TO to] [VP [VB take]', '[PP [IN to] [NP [DT the] [NN station]]] [VP [TO to] [VP [VB catch]'],
      ['3 agreed 0 root', '5 take 3 xcomp', '9 station 5 obl', '11 catch 5 advcl', '13 train 11 obj'], 0);
    expectStructure('The decision to send Erin to the clinic to be checked.',
      ['[FRAG [NP [NP [DT The] [NN decision]] [VP [TO to] [VP [VB send]'],
      ['2 decision 0 root', '4 send 2 acl', '11 checked 4 advcl'], 0);
    expectStructure('She decided to be checked.', ['[VBD decided] [VP [TO to] [VP [VB be] [VP [VBN checked]]]'],
      ['2 decided 0 root', '5 checked 2 xcomp'], 0);
  });

  it('keeps object and adjunct relatives separate from unmarked content clauses', () => {
    expectStructure('The man we saw in class is my cousin.', ['[NN man₁]', '[VBD saw] t₁ [PP [IN in]'],
      ['4 saw 2 acl:relcl', '5 in 6 case', '6 class 4 obl'], 1);
    expectStructure('The dog they trained at the shelter found us.', ['[NN dog₁]', '[VBD trained] t₁ [PP [IN at]'],
      ['4 trained 2 acl:relcl', '7 shelter 4 obl', '8 found 0 root'], 1);
    expectStructure('The time I ate dinner is unclear.', ['[NN time₁]', '[VBD ate] [NP [NN dinner]] [ADVP t₁]'],
      ['4 ate 2 acl:relcl', '5 dinner 4 obj'], 1);
    expectStructure('The fact she left surprised me.', ['[NN fact]', '[VBD left]'], ['4 left 2 acl'], 0);
    expectStructure('The news she was promoted arrived.', ['[NN news]', '[PRP she₁]', '[VBN promoted] t₁'],
      ['3 she 5 nsubj:pass', '5 promoted 2 acl'], 1);
    expectStructure('The man she was introduced to arrived.', ['[NN man₁]', '[PRP she₂]', '[VBN introduced] t₂ [PP [IN to] t₁]'],
      ['3 she 5 nsubj:pass', '5 introduced 2 acl:relcl'], 2);
    expectStructure('The stage on which the children danced collapsed.', ['[WHPP [IN on] [WHNP [WDT which₁]]] [S [NP [DT the] [NNS children]]',
      '[VBD danced] [PP t₁]', '[VBD collapsed]'], ['4 which 7 obl', '6 children 7 nsubj', '7 danced 2 acl:relcl'], 1);
    expectStructure('What a beautiful morning!', ['[WDT What] [NP [DT a]'], [], 0);
  });

  it('places overt WH gaps in their selected argument positions', () => {
    expectStructure('Whom did you meet after dinner?', ['[VB meet] t₁ [PP [IN after]'], ['1 Whom 4 obj', '6 dinner 4 obl'], 1);
    expectStructure('Whose bicycles did they find?', ['[WP$ Whose₁]', '[VB find] t₁'],
      ['1 Whose 2 nmod:poss', '2 bicycles 5 obj'], 1);
    expectStructure('Who did you order to leave?', ['[VB order] t₁ [VP [TO to]'], ['1 Who 4 obj', '6 leave 4 xcomp'], 1);
    expectStructure('What did Maya tell Josh to buy?', ['[NNP Josh]] [VP [TO to] [VP [VB buy] t₁]'],
      ['1 What 7 obj', '5 Josh 4 obj', '7 buy 4 xcomp'], 1);
    expectStructure('Who did the librarian lend the magazine?', ['[VB lend] t₁ [NP [DT the] [NN magazine]]'],
      ['1 Who 5 iobj', '7 magazine 5 obj'], 1);
    expectStructure('What did the shopkeeper sell her?', ['[VB sell] [NP [PRP her]] t₁'],
      ['1 What 5 obj', '6 her 5 iobj'], 1);
    expectStructure('What were the children given?', ['[WDT What₂]', '[NNS children₁]', '[VBN given] t₁ t₂'],
      ['1 What 5 obj', '4 children 5 nsubj:pass'], 2);
    expectStructure('Which student did she give the prize?', ['[WDT Which₁]', '[VB give] t₁ [NP [DT the] [NN prize]]'],
      ['2 student 5 iobj', '7 prize 5 obj'], 1);
    expectStructure('Which gift did the teacher give the child?', ['[VB give] [NP [DT the] [NN child]] t₁'],
      ['2 gift 6 obj', '8 child 6 iobj'], 1);
    expectStructure('Which colleague did she give the guest?', ['[WDT Which]'], [], 0);
    expectStructure('Who was she introduced to?', ['[WP Who₂]', '[PRP she₁]', '[VBN introduced] t₁ [PP [IN to] t₂]'],
      ['1 Who 4 obl', '3 she 4 nsubj:pass', '5 to 1 case'], 2);
    expectStructure('The money was asked for.', ['[VBN asked] [PP [IN for] t₁]'], ['2 money 4 nsubj:pass', '5 for 2 case'], 1);
    expectStructure('What were the books sold for?', ['[VBN sold] t₁ [PP [IN for] t₂]'],
      ['1 What 5 obl', '4 books 5 nsubj:pass', '6 for 1 case'], 2);
    expectStructure('What were you asked for?', ['[VBN asked] t₁ [PP [IN for] t₂]'], ['1 What 4 obl', '3 you 4 nsubj:pass'], 2);
  });
});

it('finds the embedded subject gap in an installed parser clause with an unmarked SBAR', () => {
  const source = 'Which students did Maya say had passed the test?';
  const model = '(S1 (SBARQ (WHNP (WDT Which) (NNS students)) (SQ (VBD did) (NP (NNP Maya)) (VP (VB say) (SBAR (S (VP (VBD had) (VP (VBN passed) (NP (DT the) (NN test)))))))) (. ?)))';
  const phrase = drawModelConstituency(source, model);
  expect(treeText(phrase)).toContain('[SBAR [S t₁ [VP [VBD had] [VP [VBN passed]');
  expect(movementPairs(phrase.nodes, phrase.root)).toHaveLength(1);
});
