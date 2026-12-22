import { expect, it } from 'vitest';
import { drawConlluDependency, drawModelCcg, drawModelConstituency, drawTree, drawUdpipeDependency, treeFileName, treeForms, treeText, type TreeDiagram } from '../src/shared/tree';
import { isTraceLabel, movementPairs, withIndex, withoutIndex } from '../src/shared/tree-movement';

const leaves = (tree: TreeDiagram) => tree.nodes.filter(node => !node.children.length);
const phraseForms = ['constituency', 'xbar', 'bare', 'tag', 'cst', 'ast', 'feature'] as const;
const tokens = (tree: TreeDiagram) => leaves(tree).map(node => node.label.split('|')[0]);

it('preserves ordinary lexical subscripts throughout the automatic views', () => {
  for (const form of treeForms) {
    const tree = drawTree('They measured CO₂ and H₂.', form);
    expect(treeFileName(tree), form).toBe('They-measured-CO₂-and-H₂');
    expect(tree.nodes.map(node => node.label.split('|')[0]), form).toEqual(expect.arrayContaining(['CO₂', 'H₂']));
    expect(movementPairs(tree.nodes, tree.root), form).toHaveLength(0);
  }
  expect(drawTree('They measured CO₂.', 'feature').nodes.map(node => node.label)).toContain('NP|HEAD CO₂');
  expect(treeText(drawTree('(S (NP Model₃) (VP (VBD arrived)))', 'dependency'))).toContain('1 Model₃ 2 nsubj');
});

it('preserves a lexical subscript on a relative antecedent and adds a distinct coindex', () => {
  const source = 'The model₃ we bought arrived.';
  for (const form of phraseForms) {
    const tree = drawTree(source, form);
    expect(tokens(tree), form).toEqual(expect.arrayContaining(['model₃_₁', 't₁']));
    const pair = movementPairs(tree.nodes, tree.root, { bare: form === 'bare' });
    expect(pair, form).toHaveLength(1);
    expect(tree.nodes.find(node => node.id === pair[0].antecedent)?.label, form).toMatch(/^model₃_₁(?:\||$)/u);
    expect(tree.nodes.find(node => node.id === pair[0].trace)?.label, form).toBe('t₁');
  }
  expect(treeText(drawTree(source, 'dependency')).split('\n')).toEqual([
    '1 The 2 det', '2 model₃ 5 nsubj', '3 we 4 nsubj', '4 bought 2 acl:relcl', '5 arrived 0 root', '6 . 5 punct',
  ]);
  const ccg = tokens(drawTree(source, 'ccg'));
  expect(ccg).toEqual(['The', 'model₃', 'we', 'bought', 'arrived', '.']);
  expect(drawTree(source, 'feature').nodes.map(node => node.label)).toContain('NP|HEAD model₃');
  expect(drawTree(source, 'bare').nodes.some(node => node.children.length && node.label === 'model₃')).toBe(true);
});

it('reads a model frontier with shared lexical subscripts and preserves an indexed-looking variable', () => {
  const source = 'They measured t₂ and H₂.';
  const model = '(S1 (S (NP (PRP They)) (VP (VBD measured) (NP (NN t₂) (CC and) (NN H₂))) (. .)))';
  for (const form of ['xbar', 'bare'] as const) {
    expect(tokens(drawModelConstituency(source, model, form)).filter(word => !word.startsWith('T[') && word !== 'past')).toEqual(['They', 'measured', 't₂', 'and', 'H₂', '.']);
  }
  expect(tokens(drawTree('They measured t₂.', 'ccg'))).toEqual(['They', 'measured', 't₂', '.']);
});

it('reserves a lexical numeric suffix while introducing a separate auxiliary chain', () => {
  const source = 'CO₂ was measured.';
  const model = '(S1 (S (NP (NN CO₂)) (VP (VBD was) (VP (VBN measured))) (. .)))';
  for (const form of ['xbar', 'bare'] as const) {
    const tree = drawModelConstituency(source, model, form);
    expect(tokens(tree), form).toEqual(['CO₂_₁', 'was₃', 't₃', 'measured', 't₁', '.']);
    expect(treeFileName(tree), form).toBe('CO₂-was-measured');
  }
  const written = '(S (NP (NN CO₂_₁)) (VP (VBD was) (VP (VBN measured) t₁)) (. .))';
  expect(treeText(drawTree(written, 'dependency'))).toContain('1 CO₂ 3 nsubj:pass');
});

it('distinguishes repeated word indices from explicit gaps', () => {
  const written = drawTree('(S left₁ right₁ (VP book₂ t₂ t₂))');
  expect(movementPairs(written.nodes, written.root).map(pair => pair.index)).toEqual([2, 2]);
  expect(movementPairs(written.nodes, written.root, { bare: true }).map(pair => pair.index)).toEqual([2, 2]);
  expect(isTraceLabel('t₂')).toBe(true);
  expect(withIndex('what₁|Wh', 2)).toBe('what₂|Wh');
  expect(withIndex('model₃_₁|N', 2)).toBe('model₃_₂|N');
  expect(withoutIndex('model₃_₂|N')).toBe('model₃|N');
});

type ConlluToken = [word: string, lemma: string, pos: string, tag: string, head: number, role: string];
const conllu = (rows: ConlluToken[]) => rows.map(([word, lemma, pos, tag, head, role], index) =>
  [index + 1, word, lemma, pos, tag, '_', head, role, '_', '_'].join('\t')).join('\n');

it('distinguishes a selected wh-infinitive from a nominal with an infinitive, preserving explicit imports', () => {
  const raw = conllu([
    ['We', 'we', 'PRON', 'PRP', 2, 'nsubj'],
    ['asked', 'ask', 'VERB', 'VBD', 0, 'root'],
    ['which', 'which', 'DET', 'WDT', 4, 'det'],
    ['book', 'book', 'NOUN', 'NN', 2, 'obj'],
    ['to', 'to', 'PART', 'TO', 6, 'mark'],
    ['read', 'read', 'VERB', 'VB', 4, 'acl'],
    ['.', '.', 'PUNCT', '.', 2, 'punct'],
  ]);
  const source = 'We asked which book to read.';
  expect(treeText(drawUdpipeDependency(source, raw)).split('\n')).toEqual(expect.arrayContaining(['4 book 6 obj', '6 read 2 ccomp']));
  expect(treeText(drawConlluDependency(raw, source)).split('\n')).toEqual(expect.arrayContaining(['4 book 2 obj', '6 read 4 acl']));
  const ordinary = raw.replace('asked\task', 'found\tfind').replace('which\twhich\tDET\tWDT', 'a\ta\tDET\tDT');
  expect(treeText(drawUdpipeDependency('We found a book to read.', ordinary))).toBe(treeText(drawConlluDependency(ordinary)));
});

it('recovers a stranded case marker and does not make the wh object an infinitival subject', () => {
  const raw = conllu([
    ['She', 'she', 'PRON', 'PRP', 2, 'nsubj'],
    ['asked', 'ask', 'VERB', 'VBD', 0, 'root'],
    ['who', 'who', 'PRON', 'WP', 5, 'nsubj'],
    ['to', 'to', 'PART', 'TO', 5, 'mark'],
    ['talk', 'talk', 'VERB', 'VB', 2, 'ccomp'],
    ['to', 'to', 'ADP', 'IN', 5, 'obl'],
    ['.', '.', 'PUNCT', '.', 2, 'punct'],
  ]);
  expect(treeText(drawUdpipeDependency('She asked who to talk to.', raw)).split('\n'))
    .toEqual(expect.arrayContaining(['3 who 5 obl', '4 to 5 mark', '5 talk 2 ccomp', '6 to 3 case']));
});

it('requires both the contact relative and a separate object before promoting a past predicate', () => {
  const raw = conllu([
    ['The', 'the', 'DET', 'DT', 2, 'det'],
    ['scientist', 'scientist', 'NOUN', 'NN', 0, 'root'],
    ['we', 'we', 'PRON', 'PRP', 4, 'nsubj'],
    ['interviewed', 'interview', 'VERB', 'VBD', 2, 'acl:relcl'],
    ['praised', 'praise', 'VERB', 'VBN', 4, 'xcomp'],
    ['the', 'the', 'DET', 'DT', 7, 'det'],
    ['workers', 'worker', 'NOUN', 'NNS', 5, 'obj'],
    ['.', '.', 'PUNCT', '.', 2, 'punct'],
  ]);
  expect(treeText(drawUdpipeDependency('The scientist we interviewed praised the workers.', raw)).split('\n'))
    .toEqual(expect.arrayContaining(['2 scientist 5 nsubj', '3 we 4 nsubj', '4 interviewed 2 acl:relcl', '5 praised 0 root', '7 workers 5 obj']));
  expect(treeText(drawConlluDependency(raw))).toContain('2 scientist 0 root');
});

it('separates a relative from a duplicate matrix subject without editing imported edges', () => {
  const source = 'The advisor that everyone trusts left.';
  const raw = conllu([
    ['The', 'the', 'DET', 'DT', 2, 'det'],
    ['advisor', 'advisor', 'NOUN', 'NN', 6, 'nsubj'],
    ['that', 'that', 'SCONJ', 'IN', 6, 'mark'],
    ['everyone', 'everyone', 'PRON', 'NN', 5, 'nmod:poss'],
    ['trusts', 'trust', 'NOUN', 'NNS', 6, 'nsubj'],
    ['left', 'leave', 'VERB', 'VBD', 0, 'root'],
    ['.', '.', 'PUNCT', '.', 6, 'punct'],
  ]);
  expect(treeText(drawUdpipeDependency(source, raw)).split('\n')).toEqual(expect.arrayContaining([
    '2 advisor 6 nsubj', '3 that 5 obj', '4 everyone 5 nsubj', '5 trusts 2 acl:relcl', '6 left 0 root',
  ]));
  expect(treeText(drawConlluDependency(raw, source))).toContain('5 trusts 6 nsubj');
});

it('keeps a day adverb outside a stranded preposition', () => {
  const source = 'The manager that I spoke to yesterday left.';
  const raw = conllu([
    ['The', 'the', 'DET', 'DT', 2, 'det'],
    ['manager', 'manager', 'NOUN', 'NN', 8, 'nsubj'],
    ['that', 'that', 'PRON', 'WDT', 5, 'obj'],
    ['I', 'I', 'PRON', 'PRP', 5, 'nsubj'],
    ['spoke', 'speak', 'VERB', 'VBD', 2, 'acl:relcl'],
    ['to', 'to', 'ADP', 'IN', 7, 'case'],
    ['yesterday', 'yesterday', 'NOUN', 'NN', 5, 'obl'],
    ['left', 'leave', 'VERB', 'VBD', 0, 'root'],
    ['.', '.', 'PUNCT', '.', 8, 'punct'],
  ]);
  expect(treeText(drawUdpipeDependency(source, raw)).split('\n'))
    .toEqual(expect.arrayContaining(['3 that 5 obl', '6 to 3 case', '7 yesterday 5 advmod']));
  expect(treeText(drawConlluDependency(raw, source))).toContain('6 to 7 case');
});

it('restores a recipient followed by a complete clause and respects a genuine object gap', () => {
  const raw = conllu([
    ['She', 'she', 'PRON', 'PRP', 2, 'nsubj'],
    ['warned', 'warn', 'VERB', 'VBD', 0, 'root'],
    ['the', 'the', 'DET', 'DT', 4, 'det'],
    ['students', 'student', 'NOUN', 'NNS', 2, 'obj'],
    ['that', 'that', 'PRON', 'WDT', 8, 'obj'],
    ['prices', 'price', 'NOUN', 'NNS', 8, 'nsubj'],
    ['would', 'would', 'AUX', 'MD', 8, 'aux'],
    ['fall', 'fall', 'VERB', 'VB', 4, 'acl:relcl'],
    ['.', '.', 'PUNCT', '.', 2, 'punct'],
  ]);
  const source = 'She warned the students that prices would fall.';
  expect(treeText(drawUdpipeDependency(source, raw)).split('\n'))
    .toEqual(expect.arrayContaining(['4 students 2 iobj', '5 that 8 mark', '8 fall 2 ccomp']));
  expect(treeText(drawConlluDependency(raw, source))).toContain('8 fall 4 acl:relcl');
  const gap = raw.replace('prices\tprice', 'teachers\tteacher').replace('fall\tfall', 'invite\tinvite');
  expect(treeText(drawUdpipeDependency('She warned the students that teachers would invite.', gap)).split('\n'))
    .toEqual(expect.arrayContaining(['5 that 8 obj', '8 invite 4 acl:relcl']));
});

it('keeps the complementizer in a passive content clause without an object gap', () => {
  const raw = conllu([
    ['There', 'there', 'PRON', 'EX', 2, 'expl'],
    ['was', 'be', 'VERB', 'VBD', 0, 'root'],
    ['talk', 'talk', 'NOUN', 'NN', 2, 'nsubj'],
    ['that', 'that', 'SCONJ', 'IN', 8, 'mark'],
    ['the', 'the', 'DET', 'DT', 6, 'det'],
    ['plan', 'plan', 'NOUN', 'NN', 8, 'nsubj:pass'],
    ['was', 'be', 'AUX', 'VBD', 8, 'aux:pass'],
    ['approved', 'approve', 'VERB', 'VBN', 3, 'acl'],
    ['.', '.', 'PUNCT', '.', 2, 'punct'],
  ]);
  expect(treeText(drawUdpipeDependency('There was talk that the plan was approved.', raw)).split('\n'))
    .toEqual(expect.arrayContaining(['4 that 8 mark', '6 plan 8 nsubj:pass', '8 approved 3 acl']));
});

it('aligns two parallel of-phrases and preserves a shared preposition with one pair of objects', () => {
  const raw = conllu([
    ['We', 'we', 'PRON', 'PRP', 2, 'nsubj'],
    ['assessed', 'assess', 'VERB', 'VBD', 0, 'root'],
    ['the', 'the', 'DET', 'DT', 4, 'det'],
    ['costs', 'cost', 'NOUN', 'NNS', 2, 'obj'],
    ['of', 'of', 'ADP', 'IN', 7, 'case'],
    ['the', 'the', 'DET', 'DT', 7, 'det'],
    ['project', 'project', 'NOUN', 'NN', 4, 'nmod'],
    ['and', 'and', 'CCONJ', 'CC', 10, 'cc'],
    ['the', 'the', 'DET', 'DT', 10, 'det'],
    ['benefits', 'benefit', 'NOUN', 'NNS', 7, 'conj'],
    ['of', 'of', 'ADP', 'IN', 13, 'case'],
    ['the', 'the', 'DET', 'DT', 13, 'det'],
    ['plan', 'plan', 'NOUN', 'NN', 10, 'nmod'],
  ]);
  const source = 'We assessed the costs of the project and the benefits of the plan';
  expect(treeText(drawUdpipeDependency(source, raw))).toContain('10 benefits 4 conj');
  expect(treeText(drawConlluDependency(raw))).toContain('10 benefits 7 conj');
  const shared = raw.split('\n').slice(0, 10).join('\n').replace('benefits\tbenefit\tNOUN\tNNS\t_\t7', 'plan\tplan\tNOUN\tNN\t_\t2');
  expect(treeText(drawUdpipeDependency('We assessed the costs of the project and the plan', shared))).toContain('10 plan 7 conj');
});

it('binds the reporting comma and paired quotes to the utterance only for automatic dependencies', () => {
  const source = '“We left,” she said.';
  const raw = conllu([
    ['“', '“', 'PUNCT', '``', 7, 'punct'], ['We', 'we', 'PRON', 'PRP', 3, 'nsubj'],
    ['left', 'leave', 'VERB', 'VBD', 7, 'ccomp'], [',', ',', 'PUNCT', ',', 7, 'punct'],
    ['”', '”', 'PUNCT', "''", 7, 'punct'], ['she', 'she', 'PRON', 'PRP', 7, 'nsubj'],
    ['said', 'say', 'VERB', 'VBD', 0, 'root'], ['.', '.', 'PUNCT', '.', 7, 'punct'],
  ]);
  expect(treeText(drawUdpipeDependency(source, raw)).split('\n')).toEqual(expect.arrayContaining([
    '1 “ 3 punct', '4 , 3 punct', '5 ” 3 punct', '8 . 7 punct',
  ]));
  expect(treeText(drawConlluDependency(raw, source)).split('\n')).toEqual(expect.arrayContaining([
    '1 “ 7 punct', '4 , 7 punct', '5 ” 7 punct',
  ]));
});

it.each([['“', '”'], ['‘', '’'], ['"', '"'], ["'", "'"]])('keeps a quoted copular predicate inside %s…%s', (open, close) => {
  const source = open + 'Why are we here?' + close + ' asked the teacher.';
  const raw = conllu([
    [open, open, 'PUNCT', 'PUNCT', 5, 'punct'], ['Why', 'why', 'ADV', 'WRB', 5, 'advmod'],
    ['are', 'be', 'AUX', 'VBP', 5, 'cop'], ['we', 'we', 'PRON', 'PRP', 5, 'nsubj'],
    ['here', 'here', 'ADV', 'RB', 8, 'advmod'], ['?', '?', 'PUNCT', '.', 5, 'punct'],
    [close, close, 'PUNCT', 'PUNCT', 5, 'punct'], ['asked', 'ask', 'VERB', 'VBD', 0, 'root'],
    ['the', 'the', 'DET', 'DT', 10, 'det'], ['teacher', 'teacher', 'NOUN', 'NN', 8, 'obj'], ['.', '.', 'PUNCT', '.', 8, 'punct'],
  ]);
  expect(treeText(drawUdpipeDependency(source, raw)).split('\n')).toEqual(expect.arrayContaining([
    '2 Why 5 advmod', '3 are 5 cop', '4 we 5 nsubj', '5 here 8 ccomp', '6 ? 5 punct', '10 teacher 8 nsubj', '11 . 8 punct',
  ]));
  expect(treeText(drawConlluDependency(raw))).toContain('5 here 8 advmod');
  const unconfirmed = raw.replace('\t5\tcop\t', '\t5\taux\t');
  expect(treeText(drawUdpipeDependency(source, unconfirmed))).toContain('5 here 8 advmod');
});

it('separates the reporting subject from the subject inside the quotation', () => {
  const source = '"Why are you here?" he asked the manager.';
  const raw = conllu([
    ['"', '"', 'PUNCT', 'PUNCT', 5, 'punct'], ['Why', 'why', 'ADV', 'WRB', 5, 'advmod'],
    ['are', 'be', 'AUX', 'VBP', 5, 'cop'], ['you', 'you', 'PRON', 'PRP', 5, 'nsubj'],
    ['here', 'here', 'ADV', 'RB', 9, 'advmod'], ['?', '?', 'PUNCT', '.', 5, 'punct'],
    ['"', '"', 'PUNCT', 'PUNCT', 5, 'punct'], ['he', 'he', 'PRON', 'PRP', 5, 'nsubj'],
    ['asked', 'ask', 'VERB', 'VBD', 0, 'root'], ['the', 'the', 'DET', 'DT', 11, 'det'],
    ['manager', 'manager', 'NOUN', 'NN', 9, 'obj'], ['.', '.', 'PUNCT', '.', 9, 'punct'],
  ]);
  expect(treeText(drawUdpipeDependency(source, raw)).split('\n')).toEqual(expect.arrayContaining([
    '4 you 5 nsubj', '5 here 9 ccomp', '8 he 9 nsubj', '11 manager 9 obj',
  ]));
  expect(treeText(drawConlluDependency(raw))).toContain('8 he 5 nsubj');
});

it('keeps a quoted copula with the predicate when the model put it on the subject', () => {
  const source = '“Who are you?” said the man.';
  const raw = conllu([
    ['“', '“', 'PUNCT', 'PUNCT', 2, 'punct'], ['Who', 'who', 'PRON', 'WP', 7, 'ccomp'],
    ['are', 'be', 'AUX', 'VBP', 4, 'cop'], ['you', 'you', 'PRON', 'PRP', 2, 'nsubj'],
    ['?', '?', 'PUNCT', '.', 2, 'punct'], ['”', '”', 'PUNCT', 'PUNCT', 2, 'punct'],
    ['said', 'say', 'VERB', 'VBD', 0, 'root'], ['the', 'the', 'DET', 'DT', 9, 'det'],
    ['man', 'man', 'NOUN', 'NN', 7, 'nsubj'], ['.', '.', 'PUNCT', '.', 7, 'punct'],
  ]);
  expect(treeText(drawUdpipeDependency(source, raw))).toContain('3 are 2 cop');
  expect(treeText(drawConlluDependency(raw))).toContain('3 are 4 cop');
});

it('distinguishes an identifier from a quantity and a numerical range', () => {
  const source = 'Chapter 3 covers 20–30 pages.';
  const raw = conllu([
    ['Chapter', 'chapter', 'NOUN', 'NN', 3, 'nsubj'], ['3', '3', 'NUM', 'CD', 1, 'nummod'],
    ['covers', 'cover', 'VERB', 'VBZ', 0, 'root'], ['20', '20', 'NUM', 'CD', 7, 'nummod'],
    ['–', '–', 'PUNCT', 'HYPH', 7, 'punct'], ['30', '30', 'NUM', 'CD', 7, 'nummod'],
    ['pages', 'page', 'NOUN', 'NNS', 3, 'obj'], ['.', '.', 'PUNCT', '.', 3, 'punct'],
  ]);
  expect(treeText(drawUdpipeDependency(source, raw)).split('\n')).toEqual(expect.arrayContaining([
    '2 3 1 flat', '4 20 7 nummod', '5 – 6 case', '6 30 4 nmod',
  ]));
  expect(treeText(drawConlluDependency(raw, source)).split('\n')).toEqual(expect.arrayContaining([
    '2 3 1 nummod', '5 – 7 punct', '6 30 7 nummod',
  ]));
});

it('distinguishes instrumental use from habitual used to in installed analyses', () => {
  const subject: ConlluToken = ['She', 'she', 'PRON', 'PRP', 2, 'nsubj'];
  const verb: ConlluToken = ['used', 'use', 'VERB', 'VBD', 0, 'root'];
  const raw = conllu([subject, verb, ['it', 'it', 'PRON', 'PRP', 2, 'obj'],
    ['to', 'to', 'PART', 'TO', 5, 'mark'], ['write', 'write', 'VERB', 'VB', 2, 'xcomp']]);
  expect(treeText(drawUdpipeDependency('She used it to write', raw))).toContain('5 write 2 advcl');
  expect(treeText(drawConlluDependency(raw))).toContain('5 write 2 xcomp');
  const habitual = conllu([subject, verb, ['to', 'to', 'PART', 'TO', 4, 'mark'], ['write', 'write', 'VERB', 'VB', 2, 'xcomp']]);
  expect(treeText(drawUdpipeDependency('She used to write', habitual))).toContain('4 write 2 xcomp');
});

it('keeps extraposed infinitives apart from predicates with a referential subject', () => {
  const frame = (word: string) => conllu([
    ['It', 'it', 'PRON', 'PRP', 3, 'nsubj'], ['is', 'be', 'AUX', 'VBZ', 3, 'cop'],
    [word, word, 'ADJ', 'JJ', 0, 'root'], ['to', 'to', 'PART', 'TO', 5, 'mark'], ['leave', 'leave', 'VERB', 'VB', 3, 'xcomp'],
  ]);
  expect(treeText(drawUdpipeDependency('It is important to leave', frame('important'))).split('\n'))
    .toEqual(expect.arrayContaining(['1 It 3 expl', '5 leave 3 csubj']));
  expect(treeText(drawUdpipeDependency('It is ready to leave', frame('ready'))).split('\n'))
    .toEqual(expect.arrayContaining(['1 It 3 nsubj', '5 leave 3 xcomp']));
  expect(treeText(drawConlluDependency(frame('important')))).toContain('1 It 3 nsubj');
});

it.each<[string, ConlluToken[], string[]]>([
  ['What is the book about?', [
    ['What', 'what', 'PRON', 'WP', 0, 'root'], ['is', 'be', 'AUX', 'VBZ', 1, 'cop'],
    ['the', 'the', 'DET', 'DT', 4, 'det'], ['book', 'book', 'NOUN', 'NN', 1, 'nmod'],
    ['about', 'about', 'ADP', 'IN', 4, 'case'], ['?', '?', 'PUNCT', '.', 1, 'punct'],
  ], ['4 book 1 nsubj', '5 about 1 case']],
  ['Who is that letter from?', [
    ['Who', 'who', 'PRON', 'WP', 2, 'nsubj'], ['is', 'be', 'VERB', 'VBZ', 0, 'root'],
    ['that', 'that', 'DET', 'DT', 4, 'det'], ['letter', 'letter', 'NOUN', 'NN', 2, 'nsubj'],
    ['from', 'from', 'ADP', 'IN', 4, 'case'], ['?', '?', 'PUNCT', '.', 2, 'punct'],
  ], ['1 Who 0 root', '2 is 1 cop', '4 letter 1 nsubj', '5 from 1 case', '6 ? 1 punct']],
  ['I wonder what she is afraid of.', [
    ['I', 'I', 'PRON', 'PRP', 2, 'nsubj'], ['wonder', 'wonder', 'VERB', 'VBP', 0, 'root'],
    ['what', 'what', 'PRON', 'WP', 6, 'obj'], ['she', 'she', 'PRON', 'PRP', 6, 'nsubj'],
    ['is', 'be', 'AUX', 'VBZ', 6, 'cop'], ['afraid', 'afraid', 'ADJ', 'JJ', 2, 'ccomp'],
    ['of', 'of', 'ADP', 'IN', 6, 'obl'], ['.', '.', 'PUNCT', '.', 2, 'punct'],
  ], ['3 what 6 obl', '6 afraid 2 ccomp', '7 of 3 case']],
  ['Which report was she likely to submit?', [
    ['Which', 'which', 'DET', 'WDT', 2, 'det'], ['report', 'report', 'NOUN', 'NN', 5, 'nsubj'],
    ['was', 'be', 'AUX', 'VBD', 5, 'cop'], ['she', 'she', 'PRON', 'PRP', 5, 'nsubj'],
    ['likely', 'likely', 'ADJ', 'JJ', 0, 'root'], ['to', 'to', 'PART', 'TO', 7, 'mark'],
    ['submit', 'submit', 'VERB', 'VB', 5, 'xcomp'], ['?', '?', 'PUNCT', '.', 5, 'punct'],
  ], ['2 report 7 obj', '4 she 5 nsubj', '7 submit 5 xcomp']],
  ['I know which book the researcher was likely to read.', [
    ['I', 'I', 'PRON', 'PRP', 2, 'nsubj'], ['know', 'know', 'VERB', 'VBP', 0, 'root'],
    ['which', 'which', 'PRON', 'WDT', 4, 'nsubj'], ['book', 'book', 'VERB', 'VBP', 2, 'ccomp'],
    ['the', 'the', 'DET', 'DT', 6, 'det'], ['researcher', 'researcher', 'NOUN', 'NN', 8, 'nsubj'],
    ['was', 'be', 'AUX', 'VBD', 8, 'cop'], ['likely', 'likely', 'ADJ', 'JJ', 4, 'ccomp'],
    ['to', 'to', 'PART', 'TO', 10, 'mark'], ['read', 'read', 'VERB', 'VB', 8, 'xcomp'],
    ['.', '.', 'PUNCT', '.', 2, 'punct'],
  ], ['3 which 4 det', '4 book 10 obj', '8 likely 2 ccomp', '10 read 8 xcomp']],
  ['How easy is it for them to finish the report?', [
    ['How', 'how', 'ADV', 'WRB', 2, 'advmod'], ['easy', 'easy', 'ADJ', 'JJ', 0, 'root'],
    ['is', 'be', 'AUX', 'VBZ', 6, 'cop'], ['it', 'it', 'PRON', 'PRP', 6, 'nsubj'],
    ['for', 'for', 'ADP', 'IN', 6, 'case'], ['them', 'they', 'PRON', 'PRP', 2, 'nsubj'],
    ['to', 'to', 'PART', 'TO', 8, 'mark'], ['finish', 'finish', 'VERB', 'VB', 6, 'acl'],
    ['the', 'the', 'DET', 'DT', 10, 'det'], ['report', 'report', 'NOUN', 'NN', 8, 'obj'],
    ['?', '?', 'PUNCT', '.', 2, 'punct'],
  ], ['3 is 2 cop', '4 it 2 expl', '5 for 8 mark', '6 them 8 nsubj', '8 finish 2 csubj']],
  ['We are being asked to leave.', [
    ['We', 'we', 'PRON', 'PRP', 4, 'nsubj:pass'], ['are', 'be', 'AUX', 'VBP', 4, 'aux'],
    ['being', 'be', 'AUX', 'VBG', 4, 'aux:pass'], ['asked', 'ask', 'VERB', 'VBN', 0, 'root'],
    ['to', 'to', 'PART', 'TO', 6, 'mark'], ['leave', 'leave', 'VERB', 'VB', 4, 'xcomp'],
    ['.', '.', 'PUNCT', '.', 4, 'punct'],
  ], ['1 We 4 nsubj:pass', '2 are 4 aux', '3 being 4 aux:pass', '6 leave 4 xcomp']],
  ['She was still in the office.', [
    ['She', 'she', 'PRON', 'PRP', 2, 'nsubj'], ['was', 'be', 'VERB', 'VBD', 0, 'root'],
    ['still', 'still', 'ADV', 'RB', 2, 'advmod'], ['in', 'in', 'ADP', 'IN', 6, 'case'],
    ['the', 'the', 'DET', 'DT', 6, 'det'], ['office', 'office', 'NOUN', 'NN', 2, 'obl'],
    ['.', '.', 'PUNCT', '.', 2, 'punct'],
  ], ['1 She 6 nsubj', '2 was 6 cop', '3 still 6 advmod', '6 office 0 root']],
  ['How far is the station from the hotel?', [
    ['How', 'how', 'ADV', 'WRB', 2, 'advmod'], ['far', 'far', 'ADV', 'RB', 5, 'advmod'],
    ['is', 'be', 'AUX', 'VBZ', 5, 'cop'], ['the', 'the', 'DET', 'DT', 5, 'det'],
    ['station', 'station', 'NOUN', 'NN', 0, 'root'], ['from', 'from', 'ADP', 'IN', 8, 'case'],
    ['the', 'the', 'DET', 'DT', 8, 'det'], ['hotel', 'hotel', 'NOUN', 'NN', 5, 'nmod'],
    ['?', '?', 'PUNCT', '.', 5, 'punct'],
  ], ['2 far 0 root', '3 is 2 cop', '5 station 2 nsubj', '8 hotel 2 obl']],
  ['We asked how far the station was from the hotel.', [
    ['We', 'we', 'PRON', 'PRP', 2, 'nsubj'], ['asked', 'ask', 'VERB', 'VBD', 0, 'root'],
    ['how', 'how', 'ADV', 'WRB', 4, 'advmod'], ['far', 'far', 'ADV', 'RB', 10, 'advmod'],
    ['the', 'the', 'DET', 'DT', 6, 'det'], ['station', 'station', 'NOUN', 'NN', 10, 'nsubj'],
    ['was', 'be', 'AUX', 'VBD', 10, 'cop'], ['from', 'from', 'ADP', 'IN', 10, 'case'],
    ['the', 'the', 'DET', 'DT', 10, 'det'], ['hotel', 'hotel', 'NOUN', 'NN', 2, 'obl'],
    ['.', '.', 'PUNCT', '.', 2, 'punct'],
  ], ['4 far 2 ccomp', '6 station 4 nsubj', '7 was 4 cop', '10 hotel 4 obl']],
  ['How much time did it take him to write the letter?', [
    ['How', 'how', 'ADV', 'WRB', 2, 'advmod'], ['much', 'much', 'ADJ', 'JJ', 3, 'amod'],
    ['time', 'time', 'NOUN', 'NN', 6, 'obj'], ['did', 'do', 'AUX', 'VBD', 6, 'aux'],
    ['it', 'it', 'PRON', 'PRP', 6, 'nsubj'], ['take', 'take', 'VERB', 'VB', 0, 'root'],
    ['him', 'he', 'PRON', 'PRP', 6, 'obj'], ['to', 'to', 'PART', 'TO', 9, 'mark'],
    ['write', 'write', 'VERB', 'VB', 6, 'advcl'], ['the', 'the', 'DET', 'DT', 11, 'det'],
    ['letter', 'letter', 'NOUN', 'NN', 9, 'obj'], ['?', '?', 'PUNCT', '.', 6, 'punct'],
  ], ['3 time 6 obj', '5 it 6 expl', '7 him 6 iobj', '9 write 6 csubj']],
  ['Which book did you see the students reading?', [
    ['Which', 'which', 'DET', 'WDT', 2, 'det'], ['book', 'book', 'NOUN', 'NN', 5, 'obj'],
    ['did', 'do', 'AUX', 'VBD', 5, 'aux'], ['you', 'you', 'PRON', 'PRP', 5, 'nsubj'],
    ['see', 'see', 'VERB', 'VB', 0, 'root'], ['the', 'the', 'DET', 'DT', 7, 'det'],
    ['students', 'student', 'NOUN', 'NNS', 5, 'obj'], ['reading', 'reade', 'VERB', 'VBG', 7, 'acl'],
    ['?', '?', 'PUNCT', '.', 5, 'punct'],
  ], ['2 book 8 obj', '7 students 5 obj', '8 reading 5 xcomp']],
  ['Which book did you see him read?', [
    ['Which', 'which', 'DET', 'WDT', 2, 'det'], ['book', 'book', 'NOUN', 'NN', 5, 'obj'],
    ['did', 'do', 'AUX', 'VBD', 5, 'aux'], ['you', 'you', 'PRON', 'PRP', 5, 'nsubj'],
    ['see', 'see', 'VERB', 'VB', 0, 'root'], ['him', 'he', 'PRON', 'PRP', 5, 'obj'],
    ['read', 'read', 'VERB', 'VB', 5, 'ccomp'], ['?', '?', 'PUNCT', '.', 5, 'punct'],
  ], ['2 book 7 obj', '6 him 5 obj', '7 read 5 xcomp']],
  ['Which book was the student seen reading?', [
    ['Which', 'which', 'DET', 'WDT', 2, 'det'], ['book', 'book', 'NOUN', 'NN', 5, 'nsubj'],
    ['was', 'be', 'AUX', 'VBD', 5, 'cop'], ['the', 'the', 'DET', 'DT', 5, 'det'],
    ['student', 'student', 'NOUN', 'NN', 0, 'root'], ['seen', 'see', 'VERB', 'VBN', 5, 'acl'],
    ['reading', 'reade', 'VERB', 'VBG', 6, 'xcomp'], ['?', '?', 'PUNCT', '.', 5, 'punct'],
  ], ['2 book 7 obj', '5 student 6 nsubj:pass', '6 seen 0 root', '7 reading 6 xcomp']],
  ['Where did you come from before you moved here?', [
    ['Where', 'where', 'ADV', 'WRB', 4, 'advmod'], ['did', 'do', 'AUX', 'VBD', 4, 'aux'],
    ['you', 'you', 'PRON', 'PRP', 4, 'nsubj'], ['come', 'come', 'VERB', 'VB', 0, 'root'],
    ['from', 'from', 'ADP', 'IN', 4, 'obl'], ['before', 'before', 'SCONJ', 'IN', 8, 'mark'],
    ['you', 'you', 'PRON', 'PRP', 8, 'nsubj'], ['moved', 'move', 'VERB', 'VBD', 4, 'advcl'],
    ['here', 'here', 'ADV', 'RB', 8, 'advmod'], ['?', '?', 'PUNCT', '.', 4, 'punct'],
  ], ['1 Where 4 obl', '5 from 1 case', '8 moved 4 advcl']],
  ['What did the teacher work on after class?', [
    ['What', 'what', 'PRON', 'WP', 2, 'nsubj'], ['did', 'do', 'VERB', 'VBD', 0, 'root'],
    ['the', 'the', 'DET', 'DT', 5, 'det'], ['teacher', 'teacher', 'NOUN', 'NN', 5, 'compound'],
    ['work', 'work', 'NOUN', 'NN', 2, 'obj'], ['on', 'on', 'ADP', 'IN', 8, 'case'],
    ['after', 'after', 'ADP', 'IN', 6, 'case'], ['class', 'class', 'NOUN', 'NN', 2, 'obl'],
    ['?', '?', 'PUNCT', '.', 2, 'punct'],
  ], ['1 What 5 obl', '6 on 1 case', '7 after 8 case', '8 class 5 obl']],
  ['Which book did you believe that, when it was quiet, the children should read?', [
    ['Which', 'which', 'DET', 'WDT', 2, 'det'], ['book', 'book', 'NOUN', 'NN', 5, 'obj'],
    ['did', 'do', 'AUX', 'VBD', 5, 'aux'], ['you', 'you', 'PRON', 'PRP', 5, 'nsubj'],
    ['believe', 'believe', 'VERB', 'VB', 16, 'parataxis'], ['that', 'that', 'PRON', 'DT', 5, 'obj'],
    [',', ',', 'PUNCT', ',', 5, 'punct'], ['when', 'when', 'ADV', 'WRB', 11, 'mark'],
    ['it', 'it', 'PRON', 'PRP', 11, 'nsubj'], ['was', 'be', 'AUX', 'VBD', 11, 'cop'],
    ['quiet', 'quiet', 'ADJ', 'JJ', 5, 'advcl'], [',', ',', 'PUNCT', ',', 16, 'punct'],
    ['the', 'the', 'DET', 'DT', 14, 'det'], ['children', 'child', 'NOUN', 'NNS', 16, 'nsubj'],
    ['should', 'should', 'AUX', 'MD', 16, 'aux'], ['read', 'read', 'VERB', 'VB', 0, 'root'],
    ['?', '?', 'PUNCT', '.', 16, 'punct'],
  ], ['2 book 16 obj', '5 believe 0 root', '6 that 16 mark', '11 quiet 16 advcl', '16 read 5 ccomp']],
  ['The teacher, eager to help, read the book.', [
    ['The', 'the', 'DET', 'DT', 2, 'det'], ['teacher', 'teacher', 'NOUN', 'NN', 4, 'nsubj'],
    [',', ',', 'PUNCT', ',', 2, 'punct'], ['eager', 'eager', 'ADJ', 'JJ', 0, 'root'],
    ['to', 'to', 'PART', 'TO', 6, 'mark'], ['help', 'help', 'VERB', 'VB', 4, 'xcomp'],
    [',', ',', 'PUNCT', ',', 4, 'punct'], ['read', 'read', 'VERB', 'VB', 4, 'parataxis'],
    ['the', 'the', 'DET', 'DT', 10, 'det'], ['book', 'book', 'NOUN', 'NN', 8, 'obj'],
    ['.', '.', 'PUNCT', '.', 4, 'punct'],
  ], ['2 teacher 8 nsubj', '3 , 4 punct', '4 eager 8 advcl', '7 , 4 punct', '8 read 0 root']],
  ['The teacher read the, uh, book.', [
    ['The', 'the', 'DET', 'DT', 2, 'det'], ['teacher', 'teacher', 'NOUN', 'NN', 3, 'nsubj'],
    ['read', 'read', 'VERB', 'VBD', 0, 'root'], ['the', 'the', 'DET', 'DT', 8, 'det'],
    [',', ',', 'PUNCT', ',', 6, 'punct'], ['uh', 'uh', 'NOUN', 'NN', 8, 'compound'],
    [',', ',', 'PUNCT', ',', 8, 'punct'], ['book', 'book', 'NOUN', 'NN', 3, 'obj'],
    ['.', '.', 'PUNCT', '.', 3, 'punct'],
  ], ['5 , 6 punct', '6 uh 8 discourse', '7 , 6 punct', '8 book 3 obj']],
  ['The teacher read a long and difficult book.', [
    ['The', 'the', 'DET', 'DT', 2, 'det'], ['teacher', 'teacher', 'NOUN', 'NN', 3, 'nsubj'],
    ['read', 'read', 'VERB', 'VBD', 0, 'root'], ['a', 'a', 'DET', 'DT', 8, 'det'],
    ['long', 'long', 'ADJ', 'JJ', 8, 'amod'], ['and', 'and', 'CCONJ', 'CC', 8, 'cc'],
    ['difficult', 'difficult', 'ADJ', 'JJ', 8, 'amod'], ['book', 'book', 'NOUN', 'NN', 3, 'obj'],
    ['.', '.', 'PUNCT', '.', 3, 'punct'],
  ], ['5 long 8 amod', '6 and 7 cc', '7 difficult 5 conj']],
  ['The report, submitted last month, contained several errors.', [
    ['The', 'the', 'DET', 'DT', 2, 'det'], ['report', 'report', 'NOUN', 'NN', 0, 'root'],
    [',', ',', 'PUNCT', ',', 2, 'punct'], ['submitted', 'submit', 'VERB', 'VBN', 2, 'acl'],
    ['last', 'last', 'ADJ', 'JJ', 6, 'amod'], ['month', 'month', 'NOUN', 'NN', 4, 'obl:tmod'],
    [',', ',', 'PUNCT', ',', 2, 'punct'], ['contained', 'contain', 'VERB', 'VBN', 10, 'amod'],
    ['several', 'several', 'ADJ', 'JJ', 10, 'amod'], ['errors', 'error', 'NOUN', 'NNS', 2, 'appos'],
    ['.', '.', 'PUNCT', '.', 2, 'punct'],
  ], ['2 report 8 nsubj', '4 submitted 2 acl', '6 month 4 obl:unmarked', '8 contained 0 root', '10 errors 8 obj']],
  ['The students are reading books and teaching classes.', [
    ['The', 'the', 'DET', 'DT', 2, 'det'], ['students', 'student', 'NOUN', 'NNS', 4, 'nsubj'],
    ['are', 'be', 'AUX', 'VBP', 4, 'aux'], ['reading', 'read', 'VERB', 'VBG', 0, 'root'],
    ['books', 'book', 'NOUN', 'NNS', 4, 'obj'], ['and', 'and', 'CCONJ', 'CC', 8, 'cc'],
    ['teaching', 'teach', 'NOUN', 'NN', 8, 'compound'], ['classes', 'class', 'NOUN', 'NNS', 5, 'conj'],
    ['.', '.', 'PUNCT', '.', 4, 'punct'],
  ], ['5 books 4 obj', '6 and 7 cc', '7 teaching 4 conj', '8 classes 7 obj']],
  ['How many hours did it take the students to write the essay?', [
    ['How', 'how', 'ADV', 'WRB', 2, 'advmod'], ['many', 'many', 'ADJ', 'JJ', 3, 'amod'],
    ['hours', 'hour', 'NOUN', 'NNS', 6, 'obj'], ['did', 'do', 'AUX', 'VBD', 6, 'aux'],
    ['it', 'it', 'PRON', 'PRP', 6, 'nsubj'], ['take', 'take', 'VERB', 'VB', 0, 'root'],
    ['the', 'the', 'DET', 'DT', 8, 'det'], ['students', 'student', 'NOUN', 'NNS', 6, 'obj'],
    ['to', 'to', 'PART', 'TO', 10, 'mark'], ['write', 'write', 'VERB', 'VB', 6, 'advcl'],
    ['the', 'the', 'DET', 'DT', 12, 'det'], ['essay', 'essay', 'NOUN', 'NN', 10, 'obj'],
    ['?', '?', 'PUNCT', '.', 6, 'punct'],
  ], ['3 hours 6 obj', '5 it 6 expl', '8 students 6 iobj', '10 write 6 csubj']],
  ['I want something to drink.', [
    ['I', 'I', 'PRON', 'PRP', 2, 'nsubj'], ['want', 'want', 'VERB', 'VBP', 0, 'root'],
    ['something', 'something', 'PRON', 'NN', 2, 'obj'], ['to', 'to', 'PART', 'TO', 5, 'mark'],
    ['drink', 'drink', 'VERB', 'VB', 2, 'xcomp'], ['.', '.', 'PUNCT', '.', 2, 'punct'],
  ], ['3 something 2 obj', '5 drink 3 acl:relcl']],
  ['I asked someone to help us.', [
    ['I', 'I', 'PRON', 'PRP', 2, 'nsubj'], ['asked', 'ask', 'VERB', 'VBD', 0, 'root'],
    ['someone', 'someone', 'PRON', 'NN', 2, 'obj'], ['to', 'to', 'PART', 'TO', 5, 'mark'],
    ['help', 'help', 'VERB', 'VB', 3, 'acl'], ['us', 'we', 'PRON', 'PRP', 5, 'obj'],
    ['.', '.', 'PUNCT', '.', 2, 'punct'],
  ], ['3 someone 2 obj', '5 help 2 xcomp']],
  ['I have a suggestion to eat early.', [
    ['I', 'I', 'PRON', 'PRP', 2, 'nsubj'], ['have', 'have', 'VERB', 'VBP', 0, 'root'],
    ['a', 'a', 'DET', 'DT', 4, 'det'], ['suggestion', 'suggestion', 'NOUN', 'NN', 2, 'obj'],
    ['to', 'to', 'PART', 'TO', 6, 'mark'], ['eat', 'eat', 'VERB', 'VB', 4, 'acl'],
    ['early', 'early', 'ADV', 'RB', 6, 'advmod'], ['.', '.', 'PUNCT', '.', 2, 'punct'],
  ], ['4 suggestion 2 obj', '6 eat 4 acl']],
  ['We never learned how.', [
    ['We', 'we', 'PRON', 'PRP', 3, 'nsubj'], ['never', 'never', 'ADV', 'RB', 3, 'advmod'],
    ['learned', 'learn', 'VERB', 'VBD', 0, 'root'], ['how', 'how', 'ADV', 'WRB', 3, 'advmod'],
    ['.', '.', 'PUNCT', '.', 3, 'punct'],
  ], ['4 how 3 ccomp']],
  ['He didn’t tell me why.', [
    ['He', 'he', 'PRON', 'PRP', 4, 'nsubj'], ['did', 'do', 'AUX', 'VBD', 4, 'aux'],
    ['n’t', 'not', 'PART', 'RB', 4, 'advmod'], ['tell', 'tell', 'VERB', 'VB', 0, 'root'],
    ['me', 'I', 'PRON', 'PRP', 4, 'obj'], ['why', 'why', 'ADV', 'WRB', 4, 'advmod'],
    ['.', '.', 'PUNCT', '.', 4, 'punct'],
  ], ['5 me 4 iobj', '6 why 4 ccomp']],
  ['He left because she had told him to.', [
    ['He', 'he', 'PRON', 'PRP', 2, 'nsubj'], ['left', 'leave', 'VERB', 'VBD', 0, 'root'],
    ['because', 'because', 'SCONJ', 'IN', 6, 'mark'], ['she', 'she', 'PRON', 'PRP', 6, 'nsubj'],
    ['had', 'have', 'AUX', 'VBD', 6, 'aux'], ['told', 'tell', 'VERB', 'VBN', 2, 'advcl'],
    ['him', 'he', 'PRON', 'PRP', 6, 'obj'], ['to', 'to', 'ADP', 'IN', 6, 'obl'],
    ['.', '.', 'PUNCT', '.', 2, 'punct'],
  ], ['8 to 6 xcomp']],
  ['They were forced to.', [
    ['They', 'they', 'PRON', 'PRP', 3, 'nsubj:pass'], ['were', 'be', 'AUX', 'VBD', 3, 'aux:pass'],
    ['forced', 'force', 'VERB', 'VBN', 0, 'root'], ['to', 'to', 'ADP', 'IN', 3, 'obl'],
    ['.', '.', 'PUNCT', '.', 3, 'punct'],
  ], ['4 to 3 xcomp']],
  ['She is [I think] a great teacher.', [
    ['She', 'she', 'PRON', 'PRP', 5, 'nsubj'], ['is', 'be', 'AUX', 'VBZ', 5, 'cop'],
    ['[', '[', 'PUNCT', '-LRB-', 5, 'punct'], ['I', 'I', 'PRON', 'PRP', 5, 'nsubj'],
    ['think', 'think', 'VERB', 'VBP', 0, 'root'], [']', ']', 'PUNCT', '-RRB-', 5, 'punct'],
    ['a', 'a', 'DET', 'DT', 9, 'det'], ['great', 'great', 'ADJ', 'JJ', 9, 'amod'],
    ['teacher', 'teacher', 'NOUN', 'NN', 5, 'obj'], ['.', '.', 'PUNCT', '.', 5, 'punct'],
  ], ['1 She 9 nsubj', '2 is 9 cop', '3 [ 5 punct', '5 think 9 parataxis', '6 ] 5 punct', '9 teacher 0 root']],
  ['We should -- uh -- we should leave.', [
    ['We', 'we', 'PRON', 'PRP', 8, 'nsubj'], ['should', 'should', 'AUX', 'MD', 8, 'aux'],
    ['--', '--', 'PUNCT', ',', 8, 'punct'], ['uh', 'uh', 'INTJ', 'UH', 8, 'discourse'],
    ['--', '--', 'PUNCT', ',', 8, 'punct'], ['we', 'we', 'PRON', 'PRP', 8, 'nsubj'],
    ['should', 'should', 'AUX', 'MD', 8, 'aux'], ['leave', 'leave', 'VERB', 'VB', 0, 'root'],
    ['.', '.', 'PUNCT', '.', 8, 'punct'],
  ], ['1 We 2 nsubj', '2 should 8 reparandum', '3 -- 4 punct', '4 uh 2 discourse', '5 -- 4 punct', '6 we 8 nsubj', '8 leave 0 root']],
  ['I am — um — I am happy.', [
    ['I', 'I', 'PRON', 'PRP', 4, 'nsubj'], ['am', 'be', 'AUX', 'VBP', 4, 'cop'],
    ['—', '-', 'PUNCT', ':', 4, 'punct'], ['um', 'um', 'NOUN', 'NN', 0, 'root'],
    ['—', '-', 'PUNCT', ',', 4, 'punct'], ['I', 'I', 'PRON', 'PRP', 8, 'nsubj'],
    ['am', 'be', 'AUX', 'VBP', 8, 'cop'], ['happy', 'happy', 'ADJ', 'JJ', 4, 'parataxis'],
    ['.', '.', 'PUNCT', '.', 4, 'punct'],
  ], ['1 I 2 nsubj', '2 am 8 reparandum', '4 um 2 discourse', '7 am 8 cop', '8 happy 0 root']],
])('checks predicate and question attachments without changing explicit imports in %s', (source, rows, expected) => {
  const raw = conllu(rows);
  expect(treeText(drawUdpipeDependency(source, raw)).split('\n')).toEqual(expect.arrayContaining(expected));
  expect(treeText(drawConlluDependency(raw, source)).split('\n')).toEqual(
    rows.map(([word, , , , head, role], i) => `${i + 1} ${word} ${head} ${role}`),
  );
});

it('rejects an invented lexical split in each installed conversion while keeping explicit imports', () => {
  const phrase = '(S1 (S (NP (DT A) (NN part)) (VP (VBD fell)) (. .)))';
  const ccg = '(<T S[dcl] 0 2> (<T S[dcl] 1 2> (<T NP 1 2> (<L NP/N DT DT A NP/N>) (<L N NN NN part N>)) (<L S[dcl]\\NP VBD VBD fell S[dcl]\\NP>)) (<L . . . . .>))';
  const dependency = conllu([['A', 'a', 'DET', 'DT', 2, 'det'], ['part', 'part', 'NOUN', 'NN', 3, 'nsubj'], ['fell', 'fall', 'VERB', 'VBD', 0, 'root'], ['.', '.', 'PUNCT', '.', 3, 'punct']]);
  const modelPaths = [
    (source: string) => tokens(drawModelConstituency(source, phrase)),
    (source: string) => tokens(drawModelCcg(source, ccg)),
    (source: string) => drawUdpipeDependency(source, dependency).nodes.map(node => node.label),
  ];
  for (const analyze of modelPaths) {
    expect(() => analyze('Apart fell.')).toThrow('TREE_PARSE');
    expect(analyze('A part fell.')).toEqual(['A', 'part', 'fell', '.']);
  }
  expect(drawConlluDependency(dependency, 'Apart fell.').nodes.map(node => node.label)).toEqual(['A', 'part', 'fell', '.']);
});

it('keeps attested negative and colloquial model token splits', () => {
  const negative = '(S1 (S (NP (PRP We)) (VP (MD ca) (RB n\'t) (VP (VB go))) (. .)))';
  const colloquial = '(S1 (S (NP (PRP They)) (VP (VBP wan) (S (VP (TO na) (VP (VB go))))) (. .)))';
  expect(tokens(drawModelConstituency('We can’t go.', negative))).toEqual(['We', 'ca', 'n’t', 'go', '.']);
  expect(tokens(drawModelConstituency('They wanna go.', colloquial))).toEqual(['They', 'wan', 'na', 'go', '.']);
  expect(() => drawModelConstituency('They wanago.', '(S1 (S (NP (PRP They)) (VP (VBP wa) (S (VP (TO na) (VP (VB go))))) (. .)))')).toThrow('TREE_PARSE');
});

it.each([['CO₂', 'CO', '₂'], ['C₁₂', 'C₁', '₂']])('keeps the subscript digits in the installed token %s', (word, left, right) => {
  const model = (nominal: string) => `(S1 (S (NP ${nominal}) (VP (VBZ rises)) (. .)))`;
  expect(tokens(drawModelConstituency(`${word} rises.`, model(`(NN ${word})`)))).toEqual([word, 'rises', '.']);
  expect(() => drawModelConstituency(`${word} rises.`, model(`(NN ${left}) (CD ${right})`))).toThrow('TREE_PARSE');
});

it('keeps the installed boundary between a numeral and its clock marker', () => {
  const raw = conllu([['It', 'it', 'PRON', 'PRP', 2, 'nsubj'], ['opens', 'open', 'VERB', 'VBZ', 0, 'root'],
    ['at', 'at', 'ADP', 'IN', 4, 'case'], ['10', '10', 'NUM', 'CD', 2, 'obl'], ['am', 'am', 'ADV', 'RB', 4, 'advmod'], ['.', '.', 'PUNCT', '.', 2, 'punct']]);
  const diagram = drawUdpipeDependency('It opens at 10am.', raw);
  expect(diagram.nodes.map(node => node.label)).toEqual(['It', 'opens', 'at', '10', 'am', '.']);
  expect(treeText(diagram)).toContain('5 am 4 nmod:unmarked');
  expect(treeText(drawConlluDependency(raw))).toContain('5 am 4 advmod');
});

it('reattaches the preposition only when a clock marker heads the connected time expression', () => {
  const raw = conllu([['It', 'it', 'PRON', 'PRP', 2, 'nsubj'], ['ends', 'end', 'VERB', 'VBZ', 0, 'root'],
    ['at', 'at', 'ADP', 'IN', 5, 'case'], ['5', '5', 'NUM', 'CD', 5, 'nummod'], ['pm', 'pm', 'NOUN', 'NN', 2, 'obl'], ['.', '.', 'PUNCT', '.', 2, 'punct']]);
  expect(treeText(drawUdpipeDependency('It ends at 5pm.', raw)).split('\n')).toEqual(expect.arrayContaining([
    '3 at 4 case', '4 5 2 obl', '5 pm 4 nmod:unmarked',
  ]));
  expect(treeText(drawConlluDependency(raw))).toContain('3 at 5 case');
});

it('restores the exact spelling after Hol-CCG normalizes subscripts', () => {
  const auto = (subject: string) => `(<T S[dcl] 0 2> (<T S[dcl] 1 2> ${subject} (<L S[dcl]\\NP VBD VBD rose S[dcl]\\NP>)) (<L . . . . .>))`;
  const leaf = (word: string) => `(<L NP NN NN ${word} NP>)`;
  expect(tokens(drawModelCcg('C₁₂ rose.', auto(leaf('C12'))))).toEqual(['C₁₂', 'rose', '.']);
  expect(tokens(drawModelCcg('C12 rose.', auto(leaf('C12'))))).toEqual(['C12', 'rose', '.']);
  expect(() => drawModelCcg('C₁₂ rose.', auto(leaf('C13')))).toThrow('TREE_PARSE');
  expect(() => drawModelCcg('C₁₂ rose.', auto(`(<T NP 0 2> ${leaf('C1')} ${leaf('2')})`))).toThrow('TREE_PARSE');
  expect(() => drawModelCcg('C 12 rose.', auto(leaf('C12')))).toThrow('TREE_PARSE');
});
