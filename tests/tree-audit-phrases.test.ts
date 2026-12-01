import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { drawTree, treeText } from '../src/shared/tree';
import { resolvePos, type PosLookup, type WordNetPos } from '../src/shared/wordnet-pos';

const letters = [...'abcdefghijklmnopqrstuvwxyz0'];
const buckets = new Map(letters.map(letter => [
  letter, JSON.parse(readFileSync('public/dictionary/oewn-2025/pos-' + letter + '.json', 'utf8')) as Record<string, number>,
]));
const forms = JSON.parse(readFileSync('public/dictionary/oewn-2025/forms.json', 'utf8')) as Record<string, string[]>;
const parts: WordNetPos[] = ['noun', 'verb', 'adjective', 'adverb'];
const lookup: PosLookup = word => {
  const result = resolvePos(word, buckets, forms);
  const readings = parts.filter(part => result[part]).map(part => [part, result[part]] as const);
  return readings.length ? readings : undefined;
};

describe.each([['resource-free', undefined], ['WordNet', lookup]] as const)('phrase audit with %s analysis', (_route, pos) => {
  const phraseTree = (sentence: string) => treeText(drawTree(sentence, 'constituency', pos));
  const dependency = (sentence: string) => {
    const tree = drawTree(sentence, 'dependency', pos);
    const byWord = new Map(tree.nodes.map(node => [node.label, node]));
    return {
      root: tree.nodes.find(node => node.id === tree.root)?.label,
      arc(word: string, head: string, role: string) {
        expect(byWord.get(word)?.role, sentence + ' · ' + word).toBe(role);
        expect(byWord.get(head)?.children, sentence + ' · ' + head).toContain(byWord.get(word)?.id);
      },
    };
  };

  it.each([
    ['They looked up the number.', 'looked', 'up', 'number', '[PRT [RP up]] [NP'],
    ['Nia picked up the envelope.', 'picked', 'up', 'envelope', '[PRT [RP up]] [NP'],
    ['They handed in their report.', 'handed', 'in', 'report', '[PRT [RP in]] [NP'],
    ['Can you switch off the lamp?', 'switch', 'off', 'lamp', '[PRT [RP off]] [NP'],
    ['She put on the coat.', 'put', 'on', 'coat', '[PRT [RP on]] [NP'],
    ['She put the coat on.', 'put', 'on', 'coat', '[NP [DT the] [NN coat]] [PRT [RP on]]'],
    ['They looked the number up.', 'looked', 'up', 'number', '[NP [DT the] [NN number]] [PRT [RP up]]'],
    ['She ran down the battery.', 'ran', 'down', 'battery', '[PRT [RP down]] [NP'],
  ])('keeps the particle and direct object as separate constituents in %s', (sentence, verb, particle, noun, phrase) => {
    expect(phraseTree(sentence)).toContain(phrase);
    const graph = dependency(sentence);
    expect(graph.root).toBe(verb);
    graph.arc(particle, verb, 'compound:prt');
    graph.arc(noun, verb, 'obj');
    const ccg = drawTree(sentence, 'ccg', pos);
    expect(ccg.nodes.find(node => node.id === ccg.root)?.label).toBe('S');
    expect(ccg.nodes.some(node => node.label === '?')).toBe(false);
  });

  it.each([
    ['Kai walked off the platform.', 'walked', 'off', 'platform'],
    ['Mia looked up the chimney.', 'looked', 'up', 'chimney'],
    ['She ran down the street.', 'ran', 'down', 'street'],
    ['The child relied on her aunt.', 'relied', 'on', 'aunt'],
    ['She listened to her friend.', 'listened', 'to', 'friend'],
    ['She turned in the street.', 'turned', 'in', 'street'],
  ])('keeps the path or selected prepositional object in %s', (sentence, verb, preposition, noun) => {
    expect(phraseTree(sentence)).toMatch(new RegExp('\\[PP \\[(?:IN|TO) ' + preposition + '\\] \\[NP'));
    const graph = dependency(sentence);
    graph.arc(preposition, noun, 'case');
    graph.arc(noun, verb, 'obl');
  });

  it('retains intransitive particles and adjoining PPs, including genuine stranded prepositions', () => {
    const ordinary = dependency('We met up with the others.');
    ordinary.arc('up', 'met', 'compound:prt');
    ordinary.arc('with', 'others', 'case');
    expect(phraseTree('The paper was written on.')).toMatch(/\[PP \[IN on\] t[₀-₉]+\]/u);
  });

  it.each([
    ['Which book did Mary put on the table?', 'VB', 'book', 'on', 'table'],
    ['What did Mary put in the box?', 'VB', 'What', 'in', 'box'],
    ['Which book did she think Mary put on the table?', 'VBD', 'book', 'on', 'table'],
  ])('leaves an object gap before the locative in %s', (sentence, tag, filler, prep, place) => {
    expect(phraseTree(sentence)).toContain(`[VP [${tag} put] t₁ [PP [IN ${prep}] [NP`);
    expect(treeText(drawTree(sentence, 'xbar', pos))).toContain(`[V put] [NP t₁] [PP [P' [P ${prep}]`);
    const graph = dependency(sentence);
    graph.arc(filler, 'put', 'obj');
    graph.arc(prep, place, 'case');
    graph.arc(place, 'put', 'obl');
  });

  it('resolves the same placement frame inside an object relative', () => {
    const sentence = 'The book that Mary put on the table fell.';
    expect(phraseTree(sentence)).toContain('[VP [VBD put] t₁ [PP [IN on] [NP');
    const graph = dependency(sentence);
    graph.arc('that', 'put', 'obj');
    graph.arc('on', 'table', 'case');
    graph.arc('table', 'put', 'obl');
  });

  it.each([
    ['Which box did she put the book in?', 'box', 'book', 'in'],
    ['Which hook did she put the coat on?', 'hook', 'coat', 'on'],
    ['Which box did she put it in?', 'box', 'it', 'in'],
    ['Which box did he say Mary put the book in?', 'box', 'book', 'in'],
  ])('leaves the gap inside the stranded locative in %s', (sentence, filler, object, prep) => {
    expect(phraseTree(sentence)).toContain(`[PP [IN ${prep}] t₁]`);
    expect(treeText(drawTree(sentence, 'xbar', pos))).toContain(`[PP [P' [P ${prep}] [NP t₁]]]`);
    const graph = dependency(sentence);
    graph.arc(object, 'put', 'obj');
    graph.arc(filler, 'put', 'obl');
    graph.arc(prep, filler, 'case');
  });

  it.each(['Who put on the coat?', 'Who put the coat on?', 'Where did Mary put on the coat?', 'When did Mary put the coat on?', 'Which day did Mary put on the coat?'])(
    'retains the particle when the overt NP is the object in %s', sentence => {
      const graph = dependency(sentence);
      graph.arc('on', 'put', 'compound:prt');
      graph.arc('coat', 'put', 'obj');
    });

  it('parses an adjective as the complement of a full nominal object', () => {
    const sentence = 'Alice considers Bob intelligent.';
    expect(phraseTree(sentence)).toContain('[VP [VBZ considers] [NP [NNP Bob]] [ADJP [JJ intelligent]]]');
    expect(treeText(drawTree(sentence, 'xbar', pos))).toContain("[V considers] [NP [N' [N Bob]]] [AP [A' [A intelligent]]]");
    const graph = dependency(sentence);
    graph.arc('Bob', 'considers', 'obj');
    graph.arc('intelligent', 'considers', 'xcomp');
    const expanded = dependency('Alice considers the new student very intelligent.');
    expanded.arc('student', 'considers', 'obj');
    expanded.arc('intelligent', 'considers', 'xcomp');
    expanded.arc('very', 'intelligent', 'advmod');
    dependency('We kept the door open.').arc('open', 'kept', 'xcomp');
    dependency('Alice considers him intelligent.').arc('intelligent', 'considers', 'xcomp');
    dependency('She found something useful.').arc('useful', 'something', 'amod');
    dependency('She met someone intelligent.').arc('intelligent', 'someone', 'amod');
  });

  it.each([
    ['A student with glasses arrived yesterday.', 'student', 'glasses', 'arrived', 'yesterday'],
    ['The man without shoes waited patiently.', 'man', 'shoes', 'waited', 'patiently'],
    ['The boy with blue eyes runs quickly.', 'boy', 'eyes', 'runs', 'quickly'],
    ['A species of birds lives here.', 'species', 'birds', 'lives', 'here'],
    ['Different kinds of birds live here.', 'kinds', 'birds', 'live', 'here'],
  ])('preserves the finite matrix predicate outside the subject PP in %s', (sentence, subject, object, verb, adverb) => {
    const graph = dependency(sentence);
    expect(graph.root).toBe(verb);
    graph.arc(subject, verb, 'nsubj');
    graph.arc(object, subject, 'nmod');
    graph.arc(adverb, verb, 'advmod');
  });

  it('keeps nonfinite and fragment controls', () => {
    expect(phraseTree('Without a child sleeping, we could talk.'))
      .toContain('[PP [IN Without] [NP [DT a] [NN child]] [VP [VBG sleeping]]]');
    expect(phraseTree('With her dog gone, Mia cried.'))
      .toContain('[PP [IN With] [NP [PRP$ her] [NN dog]] [VP [VBN gone]]]');
    expect(dependency('A glass of water nearby.').root).toBe('glass');
  });

  it.each([
    ['The windows opened quickly and silently.', 'windows', 'opened', 'quickly', 'silently'],
    ['The gates closed slowly and quietly.', 'gates', 'closed', 'slowly', 'quietly'],
  ])('recovers the finite predicate with coordinated manner adverbs in %s', (sentence, subject, verb, first, second) => {
    const graph = dependency(sentence);
    expect(graph.root).toBe(verb);
    graph.arc(subject, verb, 'nsubj');
    graph.arc(first, verb, 'advmod');
    graph.arc(second, first, 'conj');
    graph.arc('and', second, 'cc');
  });

  it.each([
    ['With the lights flashing, the train left.', 'With', 'lights', 'flashing', 'left', '[VP [VBG flashing]]'],
    ['With the children quietly sleeping, we talked.', 'With', 'children', 'sleeping', 'talked', '[VP [ADVP [RB quietly]] [VBG sleeping]]'],
    ['With the windows open, we waited.', 'With', 'windows', 'open', 'waited', '[ADJP [JJ open]]'],
    ['With the staff following the rules, we finished early.', 'With', 'staff', 'following', 'finished', '[VP [VBG following] [NP [DT the] [NNS rules]]]'],
  ])('retains the nonfinite predicate after the absolute subject in %s', (sentence, marker, subject, predicate, matrix, phrase) => {
    expect(phraseTree(sentence)).toContain(phrase);
    const graph = dependency(sentence);
    graph.arc(marker, predicate, 'mark');
    graph.arc(subject, predicate, 'nsubj');
    graph.arc(predicate, matrix, 'advcl');
  });

  it('keeps noun compounds and genitives distinct from absolute clauses', () => {
    const stage = dependency('With stage lighting, the show looked better.');
    stage.arc('With', 'lighting', 'case');
    stage.arc('stage', 'lighting', 'compound');
    expect(phraseTree("With the gardener's weeding, the plot looked better."))
      .toContain("[PP [IN With] [NP [NP [DT the] [NN gardener] [POS 's]] [NN weeding]]]");
    const treaty = 'They acted in connection with the anti-proliferation treaty.';
    expect(phraseTree(treaty)).toContain('[PP [IN with] [NP [DT the] [NN anti-proliferation] [NN treaty]]]');
    const regarding = dependency('Sal checked with you regarding the consulting arrangement.');
    regarding.arc('you', 'checked', 'obl');
    regarding.arc('arrangement', 'checked', 'obl');
    regarding.arc('regarding', 'arrangement', 'case');
  });

  it('retains a passive reduced relative under its nominal, including a predicative name', () => {
    const sentence = 'They are also involved with another space company called SPACEHAB.';
    expect(phraseTree(sentence)).toContain('[NP [NP [DT another] [NN space] [NN company]] [VP [VBN called] [NP [NNP SPACEHAB]]]]');
    const graph = dependency(sentence);
    expect(graph.root).toBe('involved');
    graph.arc('called', 'company', 'acl');
    graph.arc('SPACEHAB', 'called', 'xcomp');
    const independent = dependency('They worked with a scientist named Leila.');
    independent.arc('named', 'scientist', 'acl');
    independent.arc('Leila', 'named', 'xcomp');
    dependency('The reporter called the manager.').arc('manager', 'called', 'obj');
    expect(phraseTree('It was too big a house.')).toContain('[NP [ADJP [RB too] [ADJP [JJ big]]] [NP [DT a] [NN house]]]');
  });

  it.each([
    ['Neither responded.', 'Neither', 'responded'],
    ['Both arrived.', 'Both', 'arrived'],
    ['Another volunteered.', 'Another', 'volunteered'],
    ['Each works independently.', 'Each', 'works'],
    ['Both work independently.', 'Both', 'work'],
  ])('licenses the fused determiner as subject in %s', (sentence, subject, verb) => {
    const graph = dependency(sentence);
    expect(graph.root).toBe(verb);
    graph.arc(subject, verb, 'nsubj');
  });

  it('retains determiner-led nominals, fused object NPs and adverbial inversion', () => {
    expect(phraseTree('Neither woman responded.')).toContain('[NP [DT Neither] [NN woman]]');
    expect(phraseTree('Neither did she.')).toContain('[RB Neither] [SQ [VBD did] [NP [PRP she]]]');
    dependency('The goose chased another.').arc('another', 'chased', 'obj');
  });

  it('keeps subtype nouns and degree idioms in distinct constructions', () => {
    const objectQuestion = dependency('What kind of soup did Ana make?');
    objectQuestion.arc('What', 'kind', 'det');
    objectQuestion.arc('soup', 'kind', 'nmod');
    objectQuestion.arc('kind', 'make', 'obj');
    const subjectQuestion = dependency('Which sort of cheese melts best?');
    subjectQuestion.arc('Which', 'sort', 'det');
    subjectQuestion.arc('cheese', 'sort', 'nmod');
    subjectQuestion.arc('sort', 'melts', 'nsubj');
    const degree = dependency('The room was sort of dark.');
    expect(degree.root).toBe('dark');
    degree.arc('sort', 'dark', 'advmod');
    degree.arc('of', 'sort', 'fixed');
    const demonstrative = dependency('That kind of hurts.');
    demonstrative.arc('That', 'hurts', 'nsubj');
    demonstrative.arc('kind', 'hurts', 'advmod');
    demonstrative.arc('of', 'kind', 'fixed');
    expect(phraseTree('It was kind of you.')).toContain('[ADJP [JJ kind] [PP [IN of] [NP [PRP you]]]]');
  });

  it('keeps the noun subtype and selected adjectival object in a corpus regression', () => {
    const regression = phraseTree('It is a cloth napkin kind of place, but I thought well worth it.');
    expect(regression).toContain('[NP [NP [DT a] [NN cloth] [NN napkin] [NN kind]] [PP [IN of] [NP [NN place]]]]');
    expect(regression).toContain('[ADJP [RB well] [ADJP [JJ worth] [NP [PRP it]]]]');
    const independent = 'The ticket was worth the price.';
    dependency(independent).arc('price', 'worth', 'obj');
    expect(drawTree(independent, 'ccg', pos).nodes.some(node => node.label === '?')).toBe(false);
  });

  it.each([
    ['It is kind of you to help.', 'kind', 'you', 'help'],
    ['It was nice of him to call.', 'nice', 'him', 'call'],
    ['It was rude of the children to shout.', 'rude', 'children', 'shout'],
    ['It was kind of the teacher to stop.', 'kind', 'teacher', 'stop'],
  ])('keeps the evaluative AP and the extraposed subject separate in %s', (sentence, adjective, nominal, verb) => {
    const graph = dependency(sentence);
    expect(graph.root).toBe(adjective);
    graph.arc('It', adjective, 'expl');
    graph.arc('of', nominal, 'case');
    graph.arc(nominal, adjective, 'obl');
    graph.arc(verb, adjective, 'csubj');
    graph.arc('to', verb, 'mark');
    expect(phraseTree(sentence)).toContain('[ADJP [JJ ' + adjective + '] [PP [IN of]');
  });

  it('preserves complete for-infinitives and ordinary nominal and PP controls', () => {
    const extraposed = dependency('It is easy for you to help.');
    extraposed.arc('It', 'easy', 'expl');
    extraposed.arc('help', 'easy', 'csubj');
    extraposed.arc('for', 'help', 'mark');
    extraposed.arc('you', 'help', 'nsubj');
    dependency('She is ready for Ana to start.').arc('start', 'ready', 'ccomp');
    dependency('They waited for us to leave.').arc('leave', 'waited', 'ccomp');
    dependency('They waited for the train.').arc('for', 'train', 'case');
    dependency('The plan for Ana to speak failed.').arc('speak', 'plan', 'acl');
    expect(phraseTree('It was a kind of flower.')).toContain('[NP [NP [DT a] [NN kind]] [PP [IN of] [NP [NN flower]]]]');
  });

  it('selects nominal arguments, predicative adjectives and adverbial modifiers by frame', () => {
    dependency('They bought light.').arc('light', 'bought', 'obj');
    dependency('We require light.').arc('light', 'require', 'obj');
    dependency('The clay got hard.').arc('hard', 'got', 'xcomp');
    dependency('They travel light.').arc('light', 'travel', 'advmod');
  });

  it('keeps the degree adverb inside the quantity phrase', () => {
    const quantity = dependency('Never have I seen so many cars.');
    quantity.arc('so', 'many', 'advmod');
    quantity.arc('cars', 'seen', 'obj');
    expect(phraseTree('We invited too few people.')).toContain('[NP [QP [RB too] [QP [JJ few]]] [NNS people]]');
  });

  it.each([
    ['The treaty opened ports and allowed foreigners to travel.', 'treaty', 'opened', 'allowed', 'foreigners', 'travel'],
    ['The town built new roads to farms and allowed visitors to travel safely.', 'town', 'built', 'allowed', 'visitors', 'travel'],
    ['The city opened public gardens and asked people to leave by nightfall.', 'city', 'opened', 'asked', 'people', 'leave'],
    ['They opened ports and allowed foreigners to travel.', 'They', 'opened', 'allowed', 'foreigners', 'travel'],
  ])('retains finite predicate coordination before the selected infinitive in %s', (sentence, subject, first, second, object, infinitive) => {
    const graph = dependency(sentence);
    expect(graph.root).toBe(first);
    graph.arc(subject, first, 'nsubj');
    graph.arc(second, first, 'conj');
    graph.arc(object, second, 'obj');
    graph.arc(infinitive, second, 'xcomp');
  });

  it('distinguishes nominal destinations, mixed tenses and true base verbs in s', () => {
    const nominal = dependency('The town built new roads to farms and churches.');
    nominal.arc('to', 'farms', 'case');
    nominal.arc('churches', 'farms', 'conj');
    const physical = dependency('The town built new roads to farms.');
    expect(physical.root).toBe('built');
    physical.arc('roads', 'built', 'obj');
    physical.arc('to', 'farms', 'case');
    const mixed = dependency('The company built roads to farms and opens shops.');
    mixed.arc('opens', 'built', 'conj');
    mixed.arc('shops', 'opens', 'obj');
    dependency('The team tried to focus.').arc('focus', 'tried', 'xcomp');
  });

  it.each([
    ['I am pleased with the service that I get at Luxe.', 'pleased', 'service', 'get', 'Luxe'],
    ['I am satisfied with the manuscript that he filed at Zenith.', 'satisfied', 'manuscript', 'filed', 'Zenith'],
  ])('keeps the locative inside the nominal relative in %s', (sentence, adjective, noun, verb, place) => {
    const graph = dependency(sentence);
    expect(graph.root).toBe(adjective);
    graph.arc('with', noun, 'case');
    graph.arc(verb, noun, 'acl:relcl');
    graph.arc('that', verb, 'obj');
    graph.arc('at', place, 'case');
    expect(phraseTree(sentence)).toMatch(/\[WDT that₁\].* t₁ \[PP \[IN at\]/u);
  });

  it('does not add a relative gap to a propositional nominal and an intransitive predicate', () => {
    const sentence = 'They were pleased with the news that she arrived at noon.';
    expect(phraseTree(sentence)).not.toMatch(/t[₀-₉]+/u);
    dependency(sentence).arc('at', 'noon', 'case');
  });
});
