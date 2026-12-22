import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { cancelMovement, dependencyModelInput, drawInstalledDependency, drawUdpipeDependency, drawConlluDependency, drawModelCcg, drawModelConstituency, drawTree, isWrittenTreeInput, sentenceFileName, treeFileName, treeForms, treeText } from '../src/shared/tree';
import { isTraceLabel } from '../src/shared/tree-movement';
import { lemmaCandidates, lemmaReadings, resolvePos, type PosLookup, type WordNetPos } from '../src/shared/wordnet-pos';

const buckets = new Map([...'abcdefghijklmnopqrstuvwxyz0'].map(letter => [letter, JSON.parse(readFileSync(`public/dictionary/oewn-2025/pos-${letter}.json`, 'utf8')) as Record<string, number>]));
const forms = JSON.parse(readFileSync('public/dictionary/oewn-2025/forms.json', 'utf8')) as Record<string, string[]>;
const parts: WordNetPos[] = ['noun', 'verb', 'adjective', 'adverb'];
const lookup: PosLookup = word => {
  const counts = resolvePos(word, buckets, forms);
  const readings = parts.filter(part => counts[part] > 0).map(part => [part, counts[part]] as const);
  return readings.length ? readings : undefined;
};

it.each([['offline', undefined], ['dictionary', lookup]] as const)('preserves lexical boundaries, predicates and inflections in audit contrasts (%s)', (_, pos) => {
  const phrase = (sentence: string) => treeText(drawTree(sentence, 'constituency', pos));
  const dep = (sentence: string) => treeText(drawTree(sentence, 'dependency', pos));
  for (const [sentence, expected] of [
    ['You know the answer.', '[NP [PRP You]] [VP [VBP know] [NP [DT the] [NN answer]]]'],
    ['You know, I agree.', '[PRN [S [NP [PRP You]] [VP [VBP know]]] [, ,]] [S [NP [PRP I]] [VP [VBP agree]]]'],
    ['She is going to school.', '[VBG going] [PP [IN to] [NP [NN school]]]'],
    ['He is going to London.', '[VBG going] [PP [IN to] [NP [NNP London]]]'],
    ['She is going to visit us.', '[VBG going] [VP [TO to] [VP [VB visit] [NP [PRP us]]]]'],
    ['They let us go.', '[VBP let] [SBAR [NP [PRP us]] [VP [VB go]]]'],
    ['Let us go.', '[VB Let] [SBAR [NP [PRP us]] [VP [VB go]]]'],
    ['I like you.', '[VBP like] [NP [PRP you]]'],
    ['I like you too.', '[VBP like] [NP [PRP you]] [ADVP [RB too]]'],
    ['I like coffee now.', '[VBP like] [NP [NN coffee]] [ADVP [RB now]]'],
    ['He too.', '[NP [PRP He]] [ADVP [RB too]]'],
    ['Is he reading a book?', '[VBG reading] [NP [DT a] [NN book]]'],
    ['Is he still reading?', '[ADVP [RB still]] [VP [VBG reading]]'],
    ['Has he been reading?', '[VBN been] [VP [VBG reading]]'],
    ['Are they running?', '[VBG running]'],
    ['Was she singing?', '[VBG singing]'],
    ['What is he doing?', '[VBG doing] t₁'],
    ['Will the student read?', '[VB read]'],
    ['Will he read a book?', '[VB read] [NP [DT a] [NN book]]'],
    ['Could he swim?', '[VB swim]'],
    ['Can he sing?', '[VB sing]'],
    ['Who is running?', '[S t₁ [VP [VBZ is] [VP [VBG running]]]]'],
    ['Which student is singing?', '[S t₁ [VP [VBZ is] [VP [VBG singing]]]]'],
    ['What is happening?', '[S t₁ [VP [VBZ is] [VP [VBG happening]]]]'],
    ['Who is happy?', '[S t₁ [VP [VBZ is] [ADJP [JJ happy]]]]'],
    ['Who is the teacher?', '[SQ [VBZ is] [NP [DT the] [NN teacher]] [NP t₁]]'],
  ]) expect(phrase(sentence), sentence).toContain(expected);
  for (const [word, tag] of [
    ...['honest', 'modest', 'clever', 'bitter', 'eager', 'proper'].map(word => [word, 'JJ']),
    ['happier', 'JJR'], ['happiest', 'JJS'], ['bigger', 'JJR'], ['biggest', 'JJS'], ['better', 'JJR'], ['best', 'JJS'],
  ]) expect(phrase('She is ' + word + '.'), word).toContain('[' + tag + ' ' + word + ']');
  for (const [noun, singularVerb, pluralVerb] of [
    ['sheep', 'sleeps', 'sleep'], ['fish', 'swims', 'swim'], ['deer', 'runs', 'run'], ['series', 'begins', 'begin'],
  ]) {
    expect(phrase('One ' + noun + ' ' + singularVerb + '.')).toContain('[NN ' + noun + ']');
    expect(phrase('Two ' + noun + ' ' + pluralVerb + '.')).toContain('[NNS ' + noun + ']');
  }
  for (const [sentence, edges] of [
    ['I read the book at school.', ['4 book 2 obj', '5 at 6 case']],
    ['I met her at school.', ['3 her 2 obj', '4 at 5 case']],
    ['The teacher at school smiled.', ['3 at 4 case', '2 teacher 5 nsubj']],
    ['Who did it?', ['1 Who 2 nsubj', '3 it 2 obj']],
    ['Who did Mary see?', ['1 Who 4 obj', '3 Mary 4 nsubj']],
    ['Who does he think left?', ['1 Who 5 nsubj', '3 he 4 nsubj', '5 left 4 ccomp']],
    ['I believe him to be honest.', ['3 him 2 obj', '6 honest 2 xcomp']],
    ['I saw him leave.', ['3 him 2 obj', '4 leave 2 xcomp']],
    ['I want him to leave.', ['3 him 2 obj', '5 leave 2 xcomp']],
    ['I believe that he is honest.', ['4 he 6 nsubj', '6 honest 2 ccomp']],
    ['She called to say hello.', ['4 say 2 advcl']],
  ] as const) for (const edge of edges) expect(dep(sentence).split('\n'), sentence).toContain(edge);
});

it('keeps question punctuation out of the projection choice and recognizes wrapped prose', () => {
  for (const question of ['Is he happy', 'What is he doing', 'Which book did Mary read']) {
    const plain = treeText(drawTree(question, 'xbar'));
    expect(plain).toMatch(/^\[CP/u);
    expect(treeText(drawTree(question + '?', 'xbar'))).toBe(plain.slice(0, -1) + ' [. ?]]');
  }
  for (const source of ['John left\n  after lunch.', 'John left\n  yesterday', 'John left\n  yesterday.',
    'The professor that helped us\n  has read a lot of books']) {
    expect(isWrittenTreeInput(source)).toBe(false);
    for (const form of treeForms) expect(drawTree(source, form)).toEqual(drawTree(source.replace(/\n\s+/u, ' '), form));
  }
  expect(treeText(drawTree('(Yesterday) John left.'))).toContain('[PRN [-LRB- "("] [ADVP [RB Yesterday]] [-RRB- ")"]]');
  expect(isWrittenTreeInput('My diagram\n  branch')).toBe(true);
});

it.each([['offline', undefined], ['dictionary', lookup]] as const)('keeps discourse modifiers and infinitival complements in their own clauses (%s)', (_, pos) => {
  for (const [sentence, edges] of [
    ['The bird flew away, however.', ['1 The 2 det', '2 bird 3 nsubj', '3 flew 0 root', '6 however 3 advmod']],
    ['The cat, as we expected, slept.', ['4 as 6 mark', '5 we 6 nsubj', '6 expected 8 advcl']],
    ['The bird, as usual, flew away.', ['4 as 5 mark', '5 usual 7 advcl']],
    ['The bird that followed cranes, as predicted by the researchers from the university, flew away.',
      ['4 followed 2 acl:relcl', '5 cranes 4 obj', '8 predicted 16 advcl', '16 flew 0 root']],
    ["other than that i don't know.", ['4 i 7 nsubj', '5 do 7 aux', "6 n't 7 advmod", '7 know 0 root']],
    ['“We’ve requested other nations to help us populate the zoo with different species of animals, including a pig,” Saqib said.',
      ['2 We 4 nsubj', '3 ’ve 4 aux', '4 requested 25 ccomp', '6 nations 4 obj', '8 help 4 xcomp', '25 said 0 root']],
    ['I requested plans to leave.', ['3 plans 2 obj', '5 leave 3 acl']],
  ] as const) {
    const dependency = treeText(drawTree(sentence, 'dependency', pos)).split('\n');
    for (const edge of edges) expect(dependency, sentence).toContain(edge);
  }
});

it('returns auto-indexed phrases and a moved head to their trace slots', () => {
  for (const [sentence, expected] of [
    ['Which book did Mary read', '[VP [VB read] [WHNP [WDT Which] [NOM [NN book]]]]'],
    ['To whom did he speak?', '[VP [VB speak] [WHPP [IN To] [WHNP [WP whom]]]]'],
    ['The letter was written by Mary', '[VBN written] [NP [DT The] [NN letter]]'],
  ]) {
    const diagram = drawTree(sentence);
    const trace = diagram.nodes.find(node => node.label === 't₁')!;
    const filler = diagram.nodes.find(node => node.label.endsWith('₁') && node !== trace)!;
    const restored = cancelMovement(diagram, trace.id).diagram;
    expect(cancelMovement(diagram, filler.id).diagram).toEqual(restored);
    expect(treeText(restored), sentence).toContain(expected);
    expect(restored.nodes.some(node => node.label.endsWith('₁') || !node.children.length && /^(?:WDT|WP|WHNP|T|C|V)$/u.test(node.label))).toBe(false);
  }
  const projected = drawTree('Which book did Mary read?', 'xbar');
  const trace = projected.nodes.find(node => node.label === 't₂')!;
  const restored = cancelMovement(projected, trace.id).diagram;
  expect(treeText(restored)).toContain('[T did]');
  expect(restored.nodes.some(node => node.label === 'C' && !node.children.length)).toBe(false);
  for (const form of treeForms.filter(form => form !== 'dependency' && form !== 'ccg')) {
    for (const [sentence, words] of [
      ['Which book did Mary read', ['Which', 'book']],
      ['To whom did he speak?', ['To', 'whom']],
      ['The letter was written by Mary', ['The', 'letter']],
    ] as const) {
      const generated = drawTree(sentence, form);
      const trace = generated.nodes.find(node => node.label === 't₁')!;
      const { diagram, selected } = cancelMovement(generated, trace.id);
      const index = new Map(diagram.nodes.map(node => [node.id, node]));
      const leaves = (id: string): string[] => {
        const node = index.get(id)!;
        return node.children.length ? node.children.flatMap(leaves) : [node.label.split('|', 1)[0]];
      };
      expect(leaves(selected), form + ' ' + sentence).toEqual(words);
      expect(diagram.nodes.some(node => node.label === 't₁')).toBe(false);
    }
  }
});

it('validates model dependency rows with the same rooted-tree rules as manual input', () => {
  const input = '# text = She left.\n1\tShe\tshe\tPRON\t_\t_\t2\tnsubj\t_\t_\n2\tleft\tleave\tVERB\t_\t_\t0\troot\t_\t_\n3\t.\t.\tPUNCT\t_\t_\t2\tpunct\t_\t_';
  const manual = '1 She 2 nsubj\n2 left 0 root\n3 . 2 punct';
  expect(isWrittenTreeInput(manual)).toBe(true);
  expect(drawConlluDependency(input)).toEqual(drawTree(manual));
  expect(() => drawConlluDependency(input + '\n\n' + input)).toThrow('TREE_PARSE');
  expect(() => drawConlluDependency(input.replace('\t2\tnsubj', '\t99\tnsubj'))).toThrow('TREE_PARSE');
});

it('checks the complete dependency model surface using original multiword forms', () => {
  const input = [
    '1-2\tmustn’t\t_\t_\t_\t_\t_\t_\t_\t_',
    '1\tmust\tmust\tAUX\tMD\t_\t3\taux\t_\t_',
    '2\tnot\tnot\tPART\tRB\t_\t3\tadvmod\t_\t_',
    '3\tgo\tgo\tVERB\tVB\t_\t0\troot\t_\t_',
  ].join('\n');
  expect(drawConlluDependency(input, "mustn't go").nodes.map(node => node.label)).toEqual(['must', 'not', 'go']);
  expect(() => drawConlluDependency(input, 'must not go')).toThrow('TREE_PARSE');
  expect(() => drawConlluDependency(input.replace('1-2', '1-4'), "mustn't go")).toThrow('TREE_PARSE');
});

it.each([
  ['dependency', (source: string) => drawConlluDependency('1\tApart\tapart\tADV\tRB\t_\t0\troot\t_\t_', source)],
  ['constituency', (source: string) => drawModelConstituency(source, '(S1 (ADVP (RB Apart)))')],
  ['CCG', (source: string) => drawModelCcg(source, '(<L N POS POS Apart N>)')],
] as const)('rejects removed input word boundaries in %s model output', (_, parse) => {
  expect(() => parse('Apart')).not.toThrow();
  expect(() => parse('A part')).toThrow('TREE_PARSE');
});

it.each([['offline', undefined], ['dictionary', lookup]] as const)('labels basic subjects and nominal modifiers accurately (%s)', (_, pos) => {
  const cases = [
    ['There are two reasons.', 'are', [['There', 'are', 'expl'], ['reasons', 'are', 'nsubj']]],
    ['Are there any questions?', 'Are', [['there', 'Are', 'expl'], ['questions', 'Are', 'nsubj']]],
    ['There will be problems.', 'be', [['There', 'be', 'expl'], ['will', 'be', 'aux'], ['problems', 'be', 'nsubj']]],
    ['There has been a change.', 'been', [['There', 'been', 'expl'], ['has', 'been', 'aux'], ['change', 'been', 'nsubj']]],
    ['She is there.', 'there', [['is', 'there', 'cop'], ['She', 'there', 'nsubj']]],
    ['Was the letter written yesterday?', 'written', [['Was', 'written', 'aux:pass'], ['letter', 'written', 'nsubj:pass']]],
    ['Has the letter been written?', 'written', [['Has', 'written', 'aux'], ['been', 'written', 'aux:pass'], ['letter', 'written', 'nsubj:pass']]],
    ['Is the letter arriving?', 'arriving', [['Is', 'arriving', 'aux'], ['letter', 'arriving', 'nsubj']]],
    ['To leave now would be rude.', 'rude', [['leave', 'rude', 'csubj'], ['To', 'leave', 'mark']]],
    ['That she left surprised me.', 'surprised', [['left', 'surprised', 'csubj'], ['That', 'left', 'mark']]],
    ['Because she left, I called.', 'called', [['left', 'called', 'advcl']]],
    ['The book I bought is new.', 'new', [['bought', 'book', 'acl:relcl'], ['I', 'bought', 'nsubj']]],
    ['I bought the book you recommended.', 'bought', [['book', 'bought', 'obj'], ['recommended', 'book', 'acl:relcl'], ['you', 'recommended', 'nsubj']]],
    ['She has bought the book you recommended.', 'bought', [['recommended', 'book', 'acl:relcl'], ['has', 'bought', 'aux']]],
    ['I met the girl who won.', 'met', [['girl', 'met', 'obj'], ['won', 'girl', 'acl:relcl'], ['who', 'won', 'nsubj']]],
    ['I saw the man who won.', 'saw', [['won', 'man', 'acl:relcl'], ['who', 'won', 'nsubj']]],
    ['I found the book he lost.', 'found', [['lost', 'book', 'acl:relcl'], ['he', 'lost', 'nsubj']]],
    ['The house you live in is old.', 'old', [['live', 'house', 'acl:relcl'], ['in', 'live', 'obl']]],
    ['The woman who I spoke to arrived.', 'arrived', [['spoke', 'woman', 'acl:relcl'], ['who', 'spoke', 'obl'], ['to', 'who', 'case']]],
    ['This is the person who we heard of.', 'person', [['heard', 'person', 'acl:relcl'], ['who', 'heard', 'obl'], ['of', 'who', 'case']]],
    ['I told him she left.', 'told', [['him', 'told', 'iobj'], ['left', 'told', 'ccomp'], ['she', 'left', 'nsubj']]],
    ['I informed him she left.', 'informed', [['him', 'informed', 'iobj'], ['left', 'informed', 'ccomp'], ['she', 'left', 'nsubj']]],
    ['I told my friends he had left.', 'told', [['friends', 'told', 'iobj'], ['left', 'told', 'ccomp']]],
    ['I know she left.', 'know', [['left', 'know', 'ccomp'], ['she', 'left', 'nsubj']]],
    ['The man wearing a hat smiled.', 'smiled', [['wearing', 'man', 'acl'], ['hat', 'wearing', 'obj']]],
    ['The claim that she left surprised me.', 'surprised', [['left', 'claim', 'acl']]],
    ['He became a teacher.', 'became', [['teacher', 'became', 'xcomp']]],
    ['I want to use the key.', 'want', [['use', 'want', 'xcomp'], ['to', 'use', 'mark'], ['key', 'use', 'obj']]],
    ['I might just sell the car and get you to drive me around all winter.', 'sell', [['and', 'get', 'cc'], ['get', 'sell', 'conj'], ['you', 'get', 'obj'], ['drive', 'get', 'xcomp']]],
    ['She will call and ask him to leave.', 'call', [['and', 'ask', 'cc'], ['ask', 'call', 'conj'], ['him', 'ask', 'obj'], ['leave', 'ask', 'xcomp']]],
    ['They got him to leave.', 'got', [['him', 'got', 'obj'], ['leave', 'got', 'xcomp']]],
    ['She bought a ticket to travel.', 'bought', [['travel', 'bought', 'advcl']]],
    ['We went to school.', 'went', [['school', 'went', 'obl'], ['to', 'school', 'case']]],
    ['It was close. To the east, a bird sang.', 'close', [['sang', 'close', 'parataxis'], ['east', 'sang', 'obl']]],
    ['We saw a lot. Of course we left.', 'saw', [['lot', 'saw', 'obj'], ['left', 'saw', 'parataxis']]],
  ] as const;
  for (const [sentence, root, edges] of cases) {
    const tree = drawTree(sentence, 'dependency', pos);
    expect(tree.nodes.find(node => node.id === tree.root)?.label, sentence).toBe(root);
    for (const [word, head, role] of edges) {
      const dependent = tree.nodes.find(node => node.label === word);
      expect(dependent?.role, `${sentence} ${word}`).toBe(role);
      expect(tree.nodes.find(node => node.label === head)?.children, `${sentence} ${word}`).toContain(dependent?.id);
    }
  }
  expect(treeText(drawTree('That she left surprised me.', 'constituency', pos))).toContain('[VBD surprised]');
  expect(treeText(drawTree('He became a teacher.', 'constituency', pos))).toContain('[VBD became]');
  expect(treeText(drawTree('I bought the book you recommended.', 'constituency', pos))).toContain('[NN book₁]] [SBAR [NP [PRP you]] [VP [VBD recommended] t₁]');
  expect(treeText(drawTree('She bought a lot of books.', 'constituency', pos))).toContain('[DT "a lot of"]');
  expect(treeText(drawTree('The house you live in is old.', 'constituency', pos))).toContain('[VP [VBP live] [PP [IN in] t₁]]');
});

it.each([['offline', undefined], ['dictionary', lookup]] as const)('indexes the subject of an inverted passive (%s)', (_, pos) => {
  for (const sentence of ['Was the letter written yesterday?', 'Has the letter been written?']) {
    const tree = drawTree(sentence, 'constituency', pos);
    const gap = tree.nodes.find(node => isTraceLabel(node.label));
    expect(gap?.label, sentence).toBe('t₁');
    const predicate = tree.nodes.find(node => node.children.includes(gap!.id));
    expect(predicate?.label, sentence).toBe('VP');
    expect(tree.nodes.some(node => node.label === 'letter₁'), sentence).toBe(true);
    for (const form of treeForms) {
      expect(treeFileName(drawTree(sentence, form, pos)), `${sentence} ${form}`).toBe(sentenceFileName(sentence.slice(0, -1)));
    }
  }
});

it.each([['offline', undefined], ['dictionary', lookup]] as const)('derives paired comparative correlatives (%s)', (_, pos) => {
  for (const sentence of ['the more you read, the more you learn', 'the less she eats, the thinner she gets', 'the harder you work, the better you become']) {
    const ccg = drawTree(sentence, 'ccg', pos);
    expect(ccg.nodes[0].label, sentence).toBe('S');
    expect(ccg.nodes.some(node => node.label === '?'), sentence).toBe(false);
    expect(treeText(ccg)).toContain('Corr');
    for (const form of treeForms) expect(treeFileName(drawTree(sentence, form, pos)), `${sentence} ${form}`).toBe(sentenceFileName(sentence.replace(/[,.;:!?]/gu, '')));
  }
  for (const input of ['(S (CMP (DT the) (QP (JJ more))) (S (NP (PRP you)) (VP (VBP read))))', '(S (S (CMP (DT the) (QP (JJ more))) (S (NP (PRP you)) (VP (VBP read)))) (NP (DT the) (NN cat)))']) expect(drawTree(input, 'ccg').nodes[0].label).toBe('?');
  expect(treeText(drawTree('the number of students is rising', 'ccg', pos))).not.toContain('Corr');
});

it.each([['offline', undefined], ['dictionary', lookup]] as const)('keeps prepositional passive gaps and lexical CCG valency (%s)', (_, pos) => {
  for (const sentence of ['the bed was slept in', 'the bed has been slept in', 'the child was looked after', 'the children were looked after by Mary', 'the chair was sat on', 'the problem was talked about']) {
    const phrase = drawTree(sentence, 'constituency', pos);
    const gap = phrase.nodes.find(node => isTraceLabel(node.label))!;
    expect(gap, sentence).toBeDefined();
    const pp = phrase.nodes.find(node => node.children.includes(gap.id))!;
    expect(pp.label, sentence).toBe('PP');
    const preposition = phrase.nodes.find(node => node.id === pp.children[0])!;
    expect(preposition.label, sentence).toBe('IN');
    expect(treeText(drawTree(sentence, 'ccg', pos)), sentence).toContain('(S\\NP)/(PP/NP)');
    expect(drawTree(sentence, 'ccg', pos).nodes.some(node => node.label === '?'), sentence).toBe(false);
    const dependency = drawTree(sentence, 'dependency', pos);
    expect(dependency.nodes.find(node => node.label === phrase.nodes.find(node => node.id === preposition.children[0])!.label)?.role, sentence).toBe('case');
    expect(dependency.nodes.some(node => isTraceLabel(node.label)), sentence).toBe(false);
    for (const form of treeForms) expect(treeFileName(drawTree(sentence, form, pos)), `${sentence} ${form}`).toBe(sentenceFileName(sentence.replace(/[,.;:!?]/gu, '')));
  }
});

it('keeps particles and ordinary temporal adverbs out of stranded-preposition frames', () => {
  for (const sentence of ['the work was handed in', 'the meeting was called off']) {
    const tree = drawTree(sentence, 'constituency', lookup);
    const gap = tree.nodes.find(node => isTraceLabel(node.label))!;
    expect(gap, sentence).toBeDefined();
    expect(tree.nodes.find(node => node.children.includes(gap.id))?.label, sentence).toBe('VP');
    expect(treeText(tree), sentence).toContain('[PRT [RP');
    expect(drawTree(sentence, 'ccg', lookup).nodes.some(node => node.label === '?'), sentence).toBe(false);
  }
  for (const sentence of ['she has finished after', 'she slept in', 'she looks after the child']) {
    expect(drawTree(sentence, 'constituency', lookup).nodes.some(node => isTraceLabel(node.label)), sentence).toBe(false);
  }
});

it('resolves regular degree morphology without borrowing noun or verb readings', () => {
  for (const [word, base] of [['thinner', 'thin'], ['happier', 'happy'], ['largest', 'large'], ['biggest', 'big']]) {
    expect(lemmaReadings(word)).toContainEqual({ candidate: base, allowed: ['adjective', 'adverb'] });
  }
  expect(lemmaReadings('teacher').some(reading => reading.candidate === 'teach' && reading.allowed?.includes('verb'))).toBe(false);
  expect(lemmaCandidates('thinner', undefined, 'verb')).not.toContain('thin');
  expect(lemmaCandidates('handed', undefined, 'verb')).toContain('hand');
  expect(resolvePos('thinner', new Map([['t', { thin: (5 << 8) | (7 << 4) | 3 }]]))).toEqual({ adjective: 5, adverb: 0, verb: 0, noun: 0 });
});

it('preserves literal labels and edge roles when generated trees are copied back into the editor', () => {
  const word = 'alice@example.org';
  const auto = drawModelCcg(word, '(<L NP NNP NNP ' + word + ' NP>)');
  const natural = drawTree('Email ' + word + '.');
  expect(natural.nodes.some(node => node.label === word && !node.role)).toBe(true);
  for (const diagram of [natural, auto]) expect(drawTree(treeText(diagram)).nodes).toEqual(diagram.nodes);
  const manual = drawTree('[S "New York@place"]');
  expect(manual.nodes[1]).toMatchObject({ label: 'New York', role: 'place' });
  manual.nodes[1].label = 'a "quoted" @ name';
  manual.nodes[1].role = 'a @ role';
  expect(drawTree(treeText(manual))).toEqual(manual);
});

it('round-trips literal dependency fields while retaining the older space notation', () => {
  const input = '1\ta_b\t_\tNOUN\tNN\t_\t2\tnsubj\t_\t_\n2\twins\t_\tVERB\tVBZ\t_\t0\troot\t_\t_';
  const diagram = drawConlluDependency(input, 'a_b wins');
  diagram.nodes[0].role = 'subject relation';
  expect(drawTree(treeText(diagram))).toEqual(diagram);
  expect(drawTree('1 New_York 0 root').nodes[0].label).toBe('New York');
  for (const broken of [input.replace('nsubj', '_'), input.replace('nsubj', 'root'), input.replace('root', 'dep')]) {
    expect(() => drawConlluDependency(broken)).toThrow('TREE_PARSE');
  }
});

it('preserves lexical subscripts and rejects private-use input', () => {
  for (const form of ['dependency', 'constituency'] as const) expect(drawTree('CO₂ rises.', form).nodes.some(n => n.label === 'CO₂')).toBe(true);
  const tree = '(S1 (S (NP (NN CO₂)) (VP (VBZ rises)) (. .)))';
  for (const form of ['constituency', 'xbar', 'bare'] as const) expect(drawModelConstituency('CO₂ rises.', tree, form).nodes.some(n => n.label === 'CO₂')).toBe(true);
  expect(() => drawTree('[S x\ue001]')).toThrow('TREE_PARSE');
});

it('keeps a long lexical token intact when its feature or category exceeds the node limit', () => {
  const word = 'a'.repeat(199);
  for (const form of ['feature', 'ccg'] as const) {
    expect(drawTree('[NP [NN ' + word + ']]', form).nodes.some(node => node.label === word)).toBe(true);
  }
});

it('recognizes an indented prose continuation and a category-labelled outline', () => {
  expect(drawTree('The cat\n  slept.')).toEqual(drawTree('The cat slept.'));
  expect(treeText(drawTree('My diagram\n  branch'))).toBe('["My diagram" branch]');
  expect(treeText(drawTree('My diagram\n  NP\n    leaf.'))).toBe('["My diagram" [NP leaf.]]');
});

it.each(['“What?” my mother says.', '“Okay,” my mother says.', '“Renata,” my mother says.'])('keeps quoted speech apart from its reporting clause in %s', source => {
  const text = treeText(drawTree(source));
  expect(text).toMatch(/”\]\] \[NP \[PRP\$ my\] \[NN mother\]\] \[VP \[VBZ says\]\]/u);
  expect(text).not.toContain('t₁');
});

it('imports a model terminal containing bracket syntax as one word', () => {
  const word = 'array[1]';
  const model = '(S1 (NP (NN "array[1]")))';
  const parsed = drawModelConstituency(word, model);
  expect(parsed.nodes.at(-1)?.label).toBe(word);
  expect(drawTree(treeText(parsed))).toEqual(parsed);
});

it('parses excerpt boundaries without inventing the missing end of a quotation', () => {
  for (const [input, mark] of [['“The lights went out.', '“'], ['We stayed there.”', '”']]) {
    const result = drawTree(input, 'dependency');
    expect(result.nodes.filter(node => ['“', '”'].includes(node.label)).map(node => node.label)).toEqual([mark]);
    expect(result.nodes.find(node => node.label === mark)?.role).toBe('punct');
  }
  for (const input of ['She said, "They left.', '"They left," wrote Sam.', 'She said, "They left."']) {
    const tree = drawTree(input, 'dependency');
    expect(tree.nodes.find(node => node.id === tree.root)?.label).toBe(input.startsWith('"') ? 'wrote' : 'said');
    expect(tree.nodes.find(node => node.label === 'left')?.role).toBe('ccomp');
  }
  expect(() => drawTree('She opened (the letter.')).toThrow('TREE_PARSE');
});

it('attaches both relative-clause commas locally and the final stop to the matrix', () => {
  const tree = drawTree('The book, which she bought, fell.', 'dependency');
  const bought = tree.nodes.find(node => node.label === 'bought')!;
  expect(bought.role).toBe('acl:relcl');
  const commas = tree.nodes.filter(node => node.label === ',');
  expect(commas).toHaveLength(2);
  for (const comma of commas) expect(bought.children).toContain(comma.id);
  expect(tree.nodes.find(node => node.id === tree.root)?.label).toBe('fell');
  expect(tree.nodes.find(node => node.label === 'fell')?.children).toContain(tree.nodes.at(-1)?.id);
});

it('keeps actual word boundaries in automatic dependency output and preserves manual labels', () => {
  const dep = drawTree('We stayed because of the storm.', 'dependency');
  expect(dep.nodes.map(node => node.label)).toEqual(['We', 'stayed', 'because', 'of', 'the', 'storm', '.']);
  expect(dep.nodes.find(node => node.label === 'of')?.role).toBe('fixed');
  expect(treeText(drawTree('We stayed because of the storm.'))).toContain('"because of"');
  expect(drawTree('[NP [NN "because of"]]', 'dependency').nodes.map(node => node.label)).toEqual(['because of']);
});

it('retains the real heads of fragments, parentheticals and nominal complements', () => {
  for (const [input, head] of [['2) We stayed.', 'stayed'], ['She has, however, been seen.', 'seen'], ['Before lunch;', 'lunch']]) {
    const tree = drawTree(input, 'dependency');
    expect(tree.nodes.find(node => node.id === tree.root)?.label).toBe(head);
  }
  const tree = drawTree('They gave him a box of letters.', 'dependency');
  const letters = tree.nodes.find(node => node.label === 'letters')!;
  expect(letters.role).toBe('nmod');
  expect(tree.nodes.find(node => node.label === 'box')?.children).toContain(letters.id);
});

it('keeps the copula and case marker connected in a stranded copular question', () => {
  const tree = drawTree('We know what the argument is about.', 'dependency');
  expect(tree.nodes.find(node => node.label === 'about')?.role).toBe('case');
  expect(tree.nodes.find(node => node.label === 'what')?.children).toContain(tree.nodes.find(node => node.label === 'about')?.id);
});

it('keeps source spelling when a second determiner disambiguates an informal contraction', () => {
  const tree = drawTree('Its a train.', 'dependency');
  expect(tree.nodes.map(node => node.label)).toEqual(['It', 's', 'a', 'train', '.']);
  expect(tree.nodes[1].role).toBe('cop');
  expect(drawTree('Its engine stopped.', 'dependency').nodes[0]).toMatchObject({ label: 'Its', role: 'nmod:poss' });
});

it('keeps the abandoned and resumed predicates distinct in interrupted speech', () => {
  const repair = drawTree("So he's got a -- I'm a singer and I write songs.", 'dependency');
  expect(repair.nodes.find(node => node.id === repair.root)?.label).toBe('singer');
  expect(repair.nodes.find(node => node.label === 'got')?.role).toBe('reparandum');
  const pause = drawTree('We slept...they left.', 'dependency');
  expect(pause.nodes.map(node => node.label)).toEqual(['We', 'slept', '...', 'they', 'left', '.']);
  expect(pause.nodes.find(node => node.label === 'left')?.role).toBe('parataxis');
  const excerpt = drawTree('"...they left."', 'dependency');
  expect(excerpt.nodes.map(node => node.label)).toEqual(['"', '...', 'they', 'left', '.', '"']);
});


it('moves the external governor and case marker to the day of a connected UDPipe date', () => {
  const fields = [
    ['On', 'ADP', 2, 'case'], ['June', 'PROPN', 6, 'obl:tmod'], ['14', 'NUM', 2, 'nummod'],
    [',', 'PUNCT', 5, 'punct'], ['2020', 'NUM', 2, 'nummod'], ['come', 'VERB', 0, 'root'],
  ];
  const input = fields.map(([word, pos, head, role], i) => [i + 1, word, '_', pos, '_', '_', head, role, '_', '_'].join('\t')).join('\n');
  const adapted = drawUdpipeDependency('On June 14, 2020 come', input);
  expect(adapted.nodes[2]).toMatchObject({ label: '14', role: 'obl:unmarked' });
  expect(adapted.nodes[2].children).toEqual(['n1', 'n2', 'n5']);
  expect(adapted.nodes[4].children).toEqual(['n4']);
  expect(drawConlluDependency(input).nodes[1].role).toBe('obl:tmod');
  expect(() => drawUdpipeDependency('On June 14, 2020 come', input.replace('3\t14\t_\tNUM\t_\t_\t2', '3\t14\t_\tNUM\t_\t_\t3'))).toThrow();
});

it('retains the original enumerator and rejects an incomplete model response', () => {
  const body = 'I waited.';
  const conllu = '1\tI\tI\tPRON\t_\t_\t2\tnsubj\t_\t_\n2\twaited\twait\tVERB\t_\t_\t0\troot\t_\t_\n3\t.\t.\tPUNCT\t_\t_\t2\tpunct\t_\t_';
  for (const marker of ['(4)', '[4]', '4)', '(c)', 'iv)', '12.']) {
    const text = `${marker} ${body}`;
    expect(isWrittenTreeInput(text)).toBe(false);
    expect(dependencyModelInput(text)).toBe(body);
    const tree = drawInstalledDependency(text, conllu);
    expect(tree.nodes.find(node => node.id === tree.root)?.label).toBe('waited');
    expect(tree.nodes.map(node => node.label).join('')).toBe(marker + 'Iwaited.');
    expect(tree.nodes.filter(node => node.role === 'discourse')).toHaveLength(1);
    if (marker === '4)') expect(tree.nodes.slice(0, 2).map(node => node.label)).toEqual(['4', ')']);
    expect(() => drawInstalledDependency(text, conllu.split('\n').slice(0, 2).join('\n'))).toThrow();
  }
  expect(isWrittenTreeInput('(S (NP I) (VP waited))')).toBe(true);
  expect(isWrittenTreeInput('(a)\n  The heading')).toBe(true);
  expect(isWrittenTreeInput('1. Title\n  Existing child')).toBe(true);
  expect(dependencyModelInput('The ratio is 12/17.')).toBe('The ratio is 12/17.');
});

it('uses an original word boundary to distinguish a false negation from separate tokens', () => {
  const raw = '1\ttranspla\ttranspla\tNOUN\tNN\t_\t3\tcompound\t_\tSpaceAfter=No\n2\tnt\tnot\tPART\tRB\t_\t3\tadvmod\t_\t_\n3\tunit\tunit\tNOUN\tNN\t_\t0\troot\t_\t_';
  expect(drawUdpipeDependency('transplant unit', raw).nodes.map(node => node.label)).toEqual(['transplant', 'unit']);
  expect(drawUdpipeDependency('transpla nt unit', raw).nodes).toHaveLength(3);
  expect(drawConlluDependency(raw, 'transplant unit').nodes).toHaveLength(3);
});

it.each([
  ['landed', 'land', 'flew', 'flew'],
  ['followed', 'follow', 'cranes', 'insects'],
])('validates the last word against the main predicate after %s', (verb, lemma, last, root) => {
  const rows = [
    ['The', 'the', 'DET', 'DT', 2, 'det'], ['insects', 'insect', 'NOUN', 'NNS', 0, 'root'],
    ['that', 'that', 'PRON', 'WDT', 4, 'nsubj'], [verb, lemma, 'VERB', 'VBD', 2, 'acl:relcl'],
    [last, last, 'NOUN', 'NN', 4, 'obj'],
  ].map(([word, base, pos, tag, head, relation], index) => [index + 1, word, base, pos, tag, '_', head, relation, '_', '_'].join('\t')).join('\n');
  const result = drawUdpipeDependency('The insects that ' + verb + ' ' + last, rows);
  expect(result.nodes.find(node => node.id === result.root)?.label).toBe(root);
  expect(result.nodes.find(node => node.label === verb)?.role).toBe('acl:relcl');
  expect(drawConlluDependency(rows).root).toBe('n2');
});

it.each([
  ['The insects that landed flew away', [2, 0, 4, 2, 4, 4], ['det', 'root', 'nsubj', 'acl:relcl', 'obj', 'advmod'],
    ['DT', 'NNS', 'WDT', 'VBD', 'NN', 'RB'], [2, 5, 4, 2, 0, 5], ['det', 'nsubj', 'nsubj', 'acl:relcl', 'root', 'advmod']],
  ['The dog that barked ran away', [2, 5, 4, 5, 0, 5], ['det', 'nsubj', 'nsubj', 'acl:relcl', 'root', 'advmod'],
    ['DT', 'NN', 'WDT', 'VBD', 'VBD', 'RB'], [2, 5, 4, 2, 0, 5], ['det', 'nsubj', 'nsubj', 'acl:relcl', 'root', 'advmod']],
  ['The birds that the cat chased flew away', [2, 0, 7, 5, 7, 7, 2, 7], ['det', 'root', 'obj', 'det', 'nsubj', 'amod', 'acl:relcl', 'advmod'],
    ['DT', 'NNS', 'WDT', 'DT', 'NN', 'VBN', 'NN', 'RB'], [2, 7, 6, 5, 6, 2, 0, 7], ['det', 'nsubj', 'obj', 'det', 'nsubj', 'acl:relcl', 'root', 'advmod']],
])('repairs affected attachments and preserves the model adverb in %s', (source, heads, labels, tags, repairedHeads, repairedLabels) => {
  const pos: Record<string, string> = { DT: 'DET', WDT: 'PRON', NN: 'NOUN', NNS: 'NOUN', VBD: 'VERB', VBN: 'VERB', RB: 'ADV' };
  const words = source.split(' ');
  const rows = words.map((word, index) => [index + 1, word, word, pos[tags[index]], tags[index], '_', heads[index], labels[index], '_', '_'].join('\t')).join('\n');
  const expected = words.map((word, index) => [index + 1, word, repairedHeads[index], repairedLabels[index]].join(' ')).join('\n');
  expect(treeText(drawUdpipeDependency(source, rows))).toBe(expected);
});

it('restores a noun-tagged verb and a misattached compound after a plural relative', () => {
  const sentence = 'The birds that followed foxes nest nearby';
  const rows = [
    ['The', 'DET', 'DT', 2, 'det'], ['birds', 'NOUN', 'NNS', 0, 'root'],
    ['that', 'PRON', 'WDT', 4, 'nsubj'], ['followed', 'VERB', 'VBD', 2, 'acl:relcl'],
    ['foxes', 'NOUN', 'NNS', 6, 'compound'], ['nest', 'NOUN', 'NN', 4, 'obj'], ['nearby', 'ADV', 'RB', 4, 'advmod'],
  ].map(([word, pos, tag, head, role], i) => [i + 1, word, word, pos, tag, '_', head, role, '_', '_'].join('\t')).join('\n');
  expect(treeText(drawUdpipeDependency(sentence, rows))).toBe(treeText(drawTree(sentence, 'dependency')));
  expect(drawConlluDependency(rows).root).toBe('n2');
});

it.each([
  ['called', 'call', 'advcl', 'n2'],
  ['seemed', 'seem', 'xcomp', 'n4'],
])('uses the governing verb to distinguish a purpose clause after %s', (verb, lemma, firstRole, secondHead) => {
  const rows = [
    ['He', 'he', 'PRON', 'PRP', 2, 'nsubj'], [verb, lemma, 'VERB', 'VBD', 0, 'root'],
    ['to', 'to', 'PART', 'TO', 4, 'mark'], ['read', 'read', 'VERB', 'VB', 2, 'xcomp'],
    ['and', 'and', 'CCONJ', 'CC', 7, 'cc'], ['to', 'to', 'PART', 'TO', 7, 'mark'],
    ['respond', 'respond', 'VERB', 'VB', 2, 'conj'],
  ].map(([word, base, pos, tag, head, relation], index) => [index + 1, word, base, pos, tag, '_', head, relation, '_', '_'].join('\t')).join('\n');
  const result = drawUdpipeDependency(`He ${verb} to read and to respond`, rows);
  expect(result.nodes.find(node => node.label === 'read')?.role).toBe(firstRole);
  expect(result.nodes.find(node => node.id === secondHead)?.children).toContain('n7');
  expect(drawConlluDependency(rows).nodes[1].children).toContain('n7');
});
