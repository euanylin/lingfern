import { expect, test } from 'vitest';
import { drawModelConstituency, drawTree, treeForms, treeText } from '../src/shared/tree';

test('preserves literal Penn quotes and ordinary quotes at their own offsets', () => {
  const brackets = "(S1 (S (`` ``) (NP (PRP She)) (VP (VBD left)) (. .) ('' '')))";
  for (const [open, close] of [['``', "''"], ['“', '”'], ['"', '"'], ['``', '”']]) {
    const diagram = drawModelConstituency(open + 'She left.' + close, brackets);
    expect(diagram.nodes.filter(node => !node.children.length).map(node => node.label)).toEqual([open, 'She', 'left', '.', close]);
  }
  for (const source of ["''She left.``", "`She left.''", "``They left.''", 'She left.']) {
    expect(() => drawModelConstituency(source, brackets)).toThrow('TREE_PARSE');
  }
});

test('imports a matching Charniak tree and normalizes its auxiliary POS tag', () => {
  const tree = drawModelConstituency('She is ready.', '(S1 (S (NP (PRP She)) (VP (AUX is) (ADJP (JJ ready))) (. .)))');
  expect(tree.form).toBe('constituency');
  expect(tree.nodes.map(node => node.label)).toEqual(['S', 'NP', 'PRP', 'She', 'VP', 'VBZ', 'is', 'ADJP', 'JJ', 'ready', '.', '.']);
});

test('restores PTB bracket aliases while verifying the displayed sentence', () => {
  const tree = drawModelConstituency('(Hello.)', '(S1 (PRN (-LRB- -LRB-) (INTJ (UH Hello) (. .)) (-RRB- -RRB-)))');
  expect(tree.nodes.filter(node => !node.children.length).map(node => node.label)).toEqual(['(', 'Hello', '.', ')']);
});

test.each([
  ['She is ready.', '(S1 (S (NP (PRP He)) (VP (AUX is) (ADJP (JJ ready))) (. .)))'],
  ['She is ready.', '(S1 (S (NP (PRP She)) (VP (AUX is) (ADJP (JJ ready)))))'],
  ['She is ready.', '(S1 (S (NP (PRP She)) (VP (AUX is) (ADJP (JJ ready))) (. .))) (S1 (NP (NN extra)))'],
  ['have finished', '(S1 (FRAG (VP (AUX have) (VP (VBN finished)))))'],
])('rejects mismatched text, multiple trees or an auxiliary with an ambiguous tag', (source, brackets) => {
  expect(() => drawModelConstituency(source, brackets)).toThrow('TREE_PARSE');
});

const objectRelative = '(S1 (S (NP (NP (DT The) (NN book)) (SBAR (WHNP (WDT that)) (S (NP (PRP she)) (VP (VBD bought))))) (VP (VBD vanished)) (. .)))';
const subjectRelative = '(S1 (S (NP (NP (DT The) (NN bird)) (SBAR (WHNP (WP who)) (S (VP (VBD sang))))) (VP (VBD left)) (. .)))';

test.each([
  ['The book that she bought vanished.', objectRelative, 'that₁', 'VP'],
  ['The bird who sang left.', subjectRelative, 'who₁', 'S'],
  ['What did she buy?', '(S1 (SBARQ (WHNP (WP What)) (SQ (VBD did) (NP (PRP she)) (VP (VB buy))) (. ?)))', 'What₁', 'VP'],
  ['Who left?', '(S1 (SBARQ (WHNP (WP Who)) (SQ (VP (VBD left))) (. ?)))', 'Who₁', 'SQ'],
])('attaches the gap of %s to the licensed model constituent', (source, brackets, filler, parent) => {
  const { nodes } = drawModelConstituency(source, brackets);
  const gap = nodes.find(node => node.label === 't₁')!;
  expect(nodes.some(node => node.label === filler)).toBe(true);
  expect(nodes.find(node => node.children.includes(gap.id))?.label).toBe(parent);
});

test.each([
  ['The claim that she left surprised me.', '(S1 (S (NP (DT The) (NN claim) (SBAR (IN that) (S (NP (PRP she)) (VP (VBD left))))) (VP (VBD surprised) (NP (PRP me))) (. .)))'],
  ['She slept while he read.', '(S1 (S (NP (PRP She)) (VP (VBD slept) (SBAR (IN while) (S (NP (PRP he)) (VP (VBD read))))) (. .)))'],
])('leaves a complete content or adjunct clause unindexed in %s', (source, brackets) => {
  expect(drawModelConstituency(source, brackets).nodes.some(node => node.label.includes('₁'))).toBe(false);
});

test.each(['tag', 'cst', 'xbar', 'bare', 'ast', 'feature'] as const)('projects the annotated model into %s', form => {
  const diagram = drawModelConstituency('The book that she bought vanished.', objectRelative, form);
  expect(diagram.form).toBe(form);
  expect(diagram.nodes.some(node => node.label.startsWith('that₁'))).toBe(true);
  expect(diagram.nodes.some(node => node.label === 't₁')).toBe(true);
});

test('rejects a fragment that swallowed the matrix verb into a finite relative VP', () => {
  expect(() => drawModelConstituency('The bird who sang left.', '(S1 (FRAG (NP (NP (DT The) (NN bird)) (SBAR (WHNP (WP who)) (S (VP (VBD sang) (VP (VBD left)))))) (. .)))')).toThrow();
});

test.each([
  ['The girl who wrote the letter is my sister', '(S1 (NP (NP (DT The) (NN girl)) (SBAR (WHNP (WP who)) (S (VP (VBD wrote) (SBAR (S (NP (DT the) (NN letter)) (VP (AUX is) (NP (PRP$ my) (NN sister))))))))))', '[VP [VBZ is] [NP [PRP$ my] [NN sister]]]'],
  ['The dog that barked ran', '(S1 (NP (NP (DT The) (NN dog)) (SBAR (WHNP (WDT that)) (S (VP (VBD barked) (X (VBD ran)))))))', '[VP [VBD ran]]'],
  ['The dog that barked ran away', '(S1 (S (NP (NP (DT The) (NN dog)) (SBAR (WHNP (WDT that)) (S (VP (VBD barked))))) (VP (VBD ran) (PRT (RP away)))))', '[VP [VBD ran] [PRT [RP away]]]'],
  ['The girl who the guards stopped left', '(S1 (NP (NP (DT The) (NN girl)) (SBAR (WHNP (WP who)) (S (NP (DT the) (NNS guards)) (VP (VBD stopped) (VP (VBN left)))))))', '[VP [VBD left]]'],
  ['The girl who the guards stopped left angrily', '(S1 (NP (NP (DT The) (NN girl)) (SBAR (WHNP (WP who)) (S (NP (DT the) (NNS guards)) (VP (VBD stopped) (VP (VBN left) (ADVP (RB angrily))))))))', '[VP [VBD left] [ADVP [RB angrily]]]'],
  ['The bird that the cat chased flew away', '(S1 (NP (DT The) (NN bird) (SBAR (IN that) (S (NP (DT the) (NN cat)) (VP (VBD chased) (SBAR (S (VP (VBD flew) (ADVP (RB away))))))))))', '[VP [VBD flew] [PRT [RP away]]]'],
])('recovers the matrix predicate for %s', (source, brackets, predicate) => {
  const phrase = treeText(drawTree(source));
  expect(phrase).toMatch(/^\[S \[NP/u);
  expect(phrase.endsWith(` ${predicate}]`)).toBe(true);
  expect(phrase).toContain('t₁');
  for (const form of treeForms) {
    if (form === 'dependency' || form === 'ccg') continue;
    expect(drawModelConstituency(source, brackets, form), form).toEqual(drawTree(source, form));
  }
  expect(drawTree(source, 'ccg').nodes.map(node => node.label)).not.toContain('?');
});

test.each([
  ['The man who said the doctor was late', '(VBD said) (SBAR (S (NP (DT the) (NN doctor)) (VP (VBD was) (ADJP (JJ late)))))'],
  ['The girl who wrote the letter was missing', '(VBD wrote) (SBAR (S (NP (DT the) (NN letter)) (VP (VBD was) (ADJP (JJ missing)))))'],
  ['The girl who wrote that the letter is missing', '(VBD wrote) (SBAR (IN that) (S (NP (DT the) (NN letter)) (VP (VBZ is) (ADJP (JJ missing)))))'],
  ['The girl who wrote the letter', '(VBD wrote) (NP (DT the) (NN letter))'],
])('preserves a nominal fragment with its own relative in %s', (source, vp) => {
  const antecedent = source.startsWith('The man') ? 'man' : 'girl';
  const brackets = `(S1 (NP (NP (DT The) (NN ${antecedent})) (SBAR (WHNP (WP who)) (S (VP ${vp})))))`;
  const result = treeText(drawModelConstituency(source, brackets));
  expect(result).toMatch(/^\[NP /u);
  expect(result).toContain('[S t₁ [VP');
  if (vp.includes('SBAR')) expect(result.match(/\[SBAR /gu)).toHaveLength(2);
});

test.each([
  ['The book that she bought is new', '(IN that) ', '[WHNP [WDT that₁]]'],
  ['The book she bought is new', '', '[NN book₁]'],
])('recovers the object gap in the unmarked model relative %s', (source, marker, filler) => {
  const model = `(S1 (S (NP (DT The) (NN book) (SBAR ${marker}(S (NP (PRP she)) (VP (VBD bought))))) (VP (VBZ is) (ADJP (JJ new)))))`;
  const result = treeText(drawModelConstituency(source, model));
  expect(result).toContain(filler);
  expect(result).toContain('[VP [VBD bought] t₁]');
});

test('places the object gap before a trailing adverb in both installed and rule analyses', () => {
  const source = 'What did she buy yesterday?';
  const brackets = '(S1 (SBARQ (WHNP (WP What)) (SQ (VBD did) (NP (PRP she)) (VP (VB buy) (ADVP (RB yesterday)))) (. ?)))';
  for (const diagram of [drawModelConstituency(source, brackets), drawTree(source)]) {
    expect(treeText(diagram)).toMatch(/\[VB buy\] t₁.*yesterday/u);
  }
});

test.each([
  ['birds', 'NNS', 'that', 'VBD', 'followed', 'cranes'],
  ['students', 'NNS', 'that', 'VBD', 'studied', 'plants'],
  ['gardeners', 'NNS', 'who', 'VBD', 'planted', 'roses'],
  ['workers', 'NNS', 'who', 'VBD', 'fixed', 'locks'],
  ['children', 'NNS', 'who', 'VBD', 'saw', 'ducks'],
  ['students', 'NNS', 'who', 'VBP', 'study', 'plants'],
  ['volunteers', 'NNS', 'who', 'VBD', 'packed', 'boxes'],
  ['bird', 'NN', 'that', 'VBD', 'followed', 'cranes'],
  ['student', 'NN', 'who', 'VBD', 'studied', 'plants'],
  ['worker', 'NN', 'who', 'VBZ', 'fixes', 'locks'],
])('reads a bare plural object in the relative headed by %s', (head, headTag, marker, tag, verb, object) => {
  const source = ['The', head, marker, verb, object].join(' ');
  const operator = marker === 'that' ? 'WDT' : 'WP';
  const brackets = '(S1 (NP (NP (DT The) (' + headTag + ' ' + head + ')) (SBAR (WHNP (' + operator + ' ' + marker + '))'
    + ' (S (VP (' + tag + ' ' + verb + ') (NP (NNS ' + object + ')))))))';
  const phrase = drawTree(source);
  expect(phrase.nodes[0].label).toBe('NP');
  expect(treeText(phrase)).toContain('[S t₁ [VP [' + tag + ' ' + verb + '] [NP [NNS ' + object + ']]]]');
  for (const form of treeForms) {
    if (form !== 'dependency' && form !== 'ccg') expect(drawTree(source, form), form).toEqual(drawModelConstituency(source, brackets, form));
  }
  const ccg = drawTree(source, 'ccg');
  expect(ccg.nodes[0].label).toBe('NP');
  expect(ccg.nodes.map(node => node.label)).toContain(object + '|NP');
  expect(ccg.nodes.map(node => node.label)).not.toContain('?');
  expect(treeText(drawTree(source, 'dependency'))).toBe(
    ['1 The 2 det', '2 ' + head + ' 0 root', '3 ' + marker + ' 4 nsubj', '4 ' + verb + ' 2 acl:relcl', '5 ' + object + ' 4 obj'].join('\n'),
  );
});

test('keeps a real matrix verb after a relative with a bare plural object', () => {
  const cases = [
    ['The birds that followed cranes flew away', '[VP [VBD flew] [PRT [RP away]]]'],
    ['The birds that followed foxes nest nearby', '[VP [VBP nest] [ADVP [RB nearby]]]'],
    ['The bird that followed cranes flew away', '[VP [VBD flew] [PRT [RP away]]]'],
    ['The bird that followed cranes is hungry', '[VP [VBZ is] [ADJP [JJ hungry]]]'],
    ['The bird that followed cranes flies', '[VP [VBZ flies]]'],
    ['The bird that followed cranes can fly', '[VP [MD can] [VP [VB fly]]]'],
    ['The bird that followed cranes often flies', '[VP [ADVP [RB often]] [VBZ flies]]'],
    ['The bird that followed cranes usually lands here', '[VP [ADVP [RB usually]] [VBZ lands] [ADVP [RB here]]]'],
    ['The bird that followed cranes, however, flew away', '[VP [PRN [, ,] [ADVP [RB however]] [, ,]] [VBD flew] [PRT [RP away]]]'],
    ['The worker who fixes locks smiled', '[VP [VBD smiled]]'],
    ['The bird that followed the ducks dives', '[VP [VBZ dives]]'],
  ] as const;
  for (const [source, predicate] of cases) {
    const result = treeText(drawTree(source));
    expect(result, source).toMatch(/^\[S \[NP/u);
    expect(result, source).toContain('t₁');
    expect(result.endsWith(' ' + predicate + ']'), source).toBe(true);
    if (source.includes('followed cranes')) expect(result, source).toContain('[VBD followed] [NP [NNS cranes]]');
  }
  expect(treeText(drawTree('The bird that followed cranes flies', 'dependency'))).toContain('5 cranes 4 obj\n6 flies 0 root');
  expect(treeText(drawTree('I know that cranes fly'))).toContain('[SBAR [IN that] [S [NP [NNS cranes]]');
});

test.each([
  ['The bird that followed cranes its neck', '[VP [VBZ cranes] [NP [PRP$ its] [NN neck]]]'],
  ['The worker who fixes locks the door', '[VP [VBZ locks] [NP [DT the] [NN door]]]'],
  ['The bird that followed sings', '[VP [VBZ sings]]'],
  ['The plane that followed lands', '[VP [VBZ lands]]'],
])('keeps the singular matrix predicate in %s', (source, predicate) => {
  const result = treeText(drawTree(source));
  expect(result).toMatch(/^\[S \[NP .*\[S t₁ \[VP \[VB[ZD] [^\]]+\]\]\]/u);
  expect(result.endsWith(' ' + predicate + ']')).toBe(true);
});

test.each([
  '(S1 (NP (NP (DT The) (NNS birds)) (SBAR (WHNP (WDT that)) (S (VP (VBD followed) (NP (NP (NNS foxes)) (VP (NN nest) (ADVP (RB nearby)))))))))',
  '(S1 (S (NP (NP (DT The) (NNS birds)) (SBAR (WHNP (WDT that)) (S (VP (VBD followed) (NP (NNS foxes)))))) (VP (NN nest) (ADVP (RB nearby)))))',
])('recovers a noun-tagged matrix verb from a surface-aligned constituent model', brackets => {
  const sentence = 'The birds that followed foxes nest nearby';
  expect(drawModelConstituency(sentence, brackets)).toEqual(drawTree(sentence));
});

test('recovers an object relative governed by an indefinite pronoun without a model', () => {
  const diagram = drawTree('Everything that she bought broke.');
  expect(treeText(diagram)).toContain('[WHNP [WDT that₁]] [S [NP [PRP she]] [VP [VBD bought] t₁]]');
  expect(treeText(drawTree('The claim that she left surprised me.'))).not.toContain('t₁');
});

test.each(['xbar', 'bare'] as const)('preserves introductory material and coordinated predicates in %s', form => {
  const cases = [
    ['Well, what did she buy?', '(S1 (SBARQ (INTJ (UH Well)) (, ,) (WHNP (WP what)) (SQ (VBD did) (NP (PRP she)) (VP (VB buy))) (. ?)))'],
    ['She often has time.', '(S1 (S (NP (PRP She)) (ADVP (RB often)) (VP (VBZ has) (NP (NN time))) (. .)))'],
    ['The birds were tired and sang.', '(S1 (S (NP (DT The) (NNS birds)) (VP (VP (VBD were) (ADJP (JJ tired))) (CC and) (VP (VBD sang))) (. .)))'],
    ['She is tired or ill.', '(S1 (S (NP (PRP She)) (VP (VBZ is) (ADJP (JJ tired)) (CC or) (ADJP (JJ ill))) (. .)))'],
    ['To help, we are staying.', '(S1 (S (S (VP (TO To) (VP (VB help)))) (, ,) (NP (PRP we)) (VP (VBP are) (VP (VBG staying))) (. .)))'],
  ];
  for (const [source, brackets] of cases) expect(drawModelConstituency(source, brackets, form).form).toBe(form);
});

test('rejects a punctuation-only relative operator and a lexical quote tag', () => {
  for (const part of ["(WHNP ('' ”))", '(CC ”)']) {
    expect(() => drawModelConstituency('”', '(S1 (FRAG ' + part + '))')).toThrow('TREE_PARSE');
  }
});

test('places matrix and embedded degree predicates after the copula', () => {
  const degree = '(WHADJP (WRB how) (JJ tall))';
  const examples = [
    ['how tall is she?', '(SBARQ ' + degree + ' (SQ (VBZ is) (NP (PRP she))) (. ?))'],
    ['I wonder how tall she is.', '(S (NP (PRP I)) (VP (VBP wonder) (SBAR ' + degree + ' (S (NP (PRP she)) (VP (VBZ is))))) (. .))'],
  ];
  for (const [source, body] of examples) {
    const brackets = '(S1 ' + body + ')';
    const text = treeText(drawModelConstituency(source, brackets));
    expect(text).toContain('[WRB how₁]');
    expect(text).toContain('[ADJP t₁]');
    expect(treeText(drawModelConstituency(source, brackets, 'xbar'))).toContain('[CP [AP');
  }
});

test('licenses an object before a selected PP and blocks saturated or coordinated predicates', () => {
  const prep = '(PP (IN on) (NP (DT the) (NN table)))';
  const examples = [
    ['put on the table', '(VB put) ' + prep, true],
    ['depend on the table', '(VB depend) ' + prep, false],
    ['put it on the table', '(VB put) (NP (PRP it)) ' + prep, false],
    ['sing and play it', '(VP (VB sing)) (CC and) (VP (VB play) (NP (PRP it)))', false],
  ] as const;
  for (const [words, vp, gap] of examples) {
    const text = treeText(drawModelConstituency('What did she ' + words + '?',
      '(S1 (SBARQ (WHNP (WP What)) (SQ (VBD did) (NP (PRP she)) (VP ' + vp + ')) (. ?)))'));
    expect(text.includes('t₁')).toBe(gap);
    if (gap) expect(text).toContain('[VB put] t₁ [PP');
  }
});

test('indexes the wh-word inside a partitive and a zero relative with a stranded preposition', () => {
  const partitive = drawModelConstituency('all of which broke', '(S1 (SBAR (WHNP (DT all) (WHPP (IN of) (WHNP (WDT which)))) (S (VP (VBD broke)))))');
  expect(treeText(partitive)).toContain('[WDT which₁]');
  const zero = drawModelConstituency('the chair I sat on', '(S1 (NP (NP (DT the) (NN chair)) (SBAR (S (NP (PRP I)) (VP (VBD sat) (PP (IN on)))))))');
  expect(treeText(zero)).toMatch(/chair₁.*\[PP \[IN on\] t₁\]/u);
});

test('distinguishes embedded temporal questions from temporal modifiers', () => {
  for (const [word, tag, object, indexed] of [['wonder', 'VBP', '', true], ['left', 'VBD', '', false], ['asked', 'VBD', ' (NP (DT a) (NN question))', false]] as const) {
    const source = 'I ' + word + (object ? ' a question' : '') + ' when she arrived.';
    const model = '(S1 (S (NP (PRP I)) (VP (' + tag + ' ' + word + ')' + object + ' (SBAR (WHADVP (WRB when)) (S (NP (PRP she)) (VP (VBD arrived))))) (. .)))';
    expect(treeText(drawModelConstituency(source, model)).includes('when₁')).toBe(indexed);
  }
});

test('keeps expletives separate from passive patients', () => {
  const model = '(S1 (S (NP (PRP It)) (VP (VBD was) (VP (VBN said) (SBAR (IN that) (S (NP (PRP she)) (VP (VBD left)))))) (. .)))';
  expect(treeText(drawModelConstituency('It was said that she left.', model))).not.toContain('It₁');
  expect(treeText(drawModelConstituency('It was repaired.', '(S1 (S (NP (PRP It)) (VP (VBD was) (VP (VBN repaired))) (. .)))'))).toContain('It₁');
});

test('recovers a fronted predicate only when its clause has a vacant predicate position', () => {
  const topic = '(ADJP (RB Very) (JJ quiet))';
  const tree = drawModelConstituency('Very quiet she seemed.', '(S1 (S ' + topic + ' (NP (PRP she)) (VP (VBD seemed)) (. .)))');
  expect(treeText(tree)).toMatch(/quiet₁.*\[VBD seemed\] \[ADJP t₁\]/u);
  const saturated = drawModelConstituency('Last week, it was cold.', '(S1 (S (NP (JJ Last) (NN week)) (, ,) (NP (PRP it)) (VP (VBD was) (ADJP (JJ cold))) (. .)))');
  expect(treeText(saturated)).not.toContain('t₁');
});

test.each([
  ['She left and he had time.', '(S (S (NP (PRP She)) (VP (VBD left))) (CC and) (S (NP (PRP he)) (VP (AUX had) (NP (NN time)))) (. .))', '[VBD had]'],
  ["Don't go.", "(S (VP (AUX Do) (RB n't) (VP (VB go))) (. .))", '[VB Do]'],
  ['I know who had time.', '(S (NP (PRP I)) (VP (VBP know) (SBAR (WHNP (WP who)) (S (VP (AUX had) (NP (NN time)))))) (. .))', '[VBD had]'],
  ['I have finished.', '(S (NP (PRP I)) (VP (AUX have) (VP (VBN finished))) (. .))', '[VBP have]'],
  ['Have they left?', '(SQ (AUX Have) (NP (PRP they)) (VP (VBN left)) (. ?))', '[VBP Have]'],
  ['I had had enough.', '(S (NP (PRP I)) (VP (AUX had) (VP (AUX had) (NP (NN enough)))) (. .))', '[VBD had] [VP [VBN had]'],
  ['She may have left.', '(S (NP (PRP She)) (VP (MD may) (VP (AUX have) (VP (VBN left)))) (. .))', '[VB have]'],
  ['They want to do more.', '(S (NP (PRP They)) (VP (VBP want) (S (VP (TO to) (VP (AUX do) (NP (JJR more)))))) (. .))', '[VB do]'],
])('resolves the Charniak auxiliary slot in %s', (source, body, tag) => {
  expect(treeText(drawModelConstituency(source, '(S1 ' + body + ')'))).toContain(tag);
});

test('recovers a final closing quote without discarding the preceding clause', () => {
  const diagram = drawModelConstituency('She left.”', '(S1 (S (S (NP (PRP She)) (VP (VBD left)) (. .)) (ADJP (JJ ”))))');
  expect(treeText(diagram)).toContain("[VP [VBD left]] [. .]] ['' ”]");
  expect(diagram.nodes.some(node => node.label === 'ADJP')).toBe(false);
});
