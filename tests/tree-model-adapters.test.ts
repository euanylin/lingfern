import { expect, test } from 'vitest';
import { dependencyModelInput, drawConlluDependency, drawInstalledDependency, drawModelCcg, drawModelConstituency, drawTree, drawUdpipeDependency, projectTreeInput, treeText } from '../src/shared/tree';

test.each([
  [
    'Which students did Maya say had passed the test?',
    '(S1 (SBARQ (WHNP (WDT Which) (NNS students)) (SQ (AUX did) (NP (NNP Maya)) (VP (VB say) (SBAR (S (VP (AUX had) (VP (VBN passed) (NP (DT the) (NN test)))))))) (. ?)))',
    '[VBD had] [VP [VBN passed] [NP [DT the] [NN test]]]',
  ],
  [
    "I'd already left.",
    "(S1 (S (NP (PRP I)) (VP (AUX 'd) (ADVP (RB already)) (VP (VBN left))) (. .)))",
    "[VBD 'd] [ADVP [RB already]] [VP [VBN left]]",
  ],
  [
    'Can she dance?',
    '(S1 (SQ (MD Can) (NP (PRP she)) (VP (NN dance)) (. ?)))',
    '[MD Can] [NP [PRP she]] [VP [VB dance]]',
  ],
  [
    'What has the team chosen?',
    '(S1 (SBARQ (WHNP (WP What)) (SQ (VBZ has) (NP (DT the) (NN team)) (VP (NN chosen))) (. ?)))',
    '[VBN chosen] t₁',
  ],
  [
    'Whose sister visited us?',
    '(S1 (SBARQ (NP (DT Whose) (NN sister)) (SQ (VP (VBD visited) (NP (PRP us)))) (. ?)))',
    '[WHNP [WP$ Whose₁] [NN sister]] [SQ t₁',
  ],
] as const)('checks selected verb tags from the packaged constituent parsers in %s', (source, brackets, expected) => {
  expect(treeText(drawModelConstituency(source, brackets))).toContain(expected);
});

test.each([
  ['They’d been chosen.', "(S1 (S (NP (PRP They)) (VP (AUX 'd) (VP (AUX been) (VP (VBN chosen)))) (. .)))", '[VBD ’d]', '[VBN been]', '3 been 4 aux:pass', '4 chosen 0 root'],
  ["I'd rather stay.", "(S1 (S (NP (PRP I)) (VP (MD 'd) (ADVP (RB rather)) (VP (VB stay))) (. .)))", "[MD 'd]", '[VB stay]', '3 rather 4 advmod', '4 stay 0 root'],
] as const)('distinguishes contracted had from would in %s', (source, model, auxiliary, predicate, dependent, root) => {
  for (const diagram of [drawModelConstituency(source, model), drawTree(source)]) {
    expect(treeText(diagram)).toContain(auxiliary);
    expect(treeText(diagram)).toContain(predicate);
  }
  const dependencies = treeText(drawTree(source, 'dependency')).split('\n');
  expect(dependencies).toEqual(expect.arrayContaining([dependent, root]));
});

test('preserves an explicitly bare syncretic verb selected by would', () => {
  const model = "(S1 (S (NP (PRP She)) (VP (MD 'd) (VP (VB read) (NP (DT the) (NN note)))) (. .)))";
  expect(treeText(drawModelConstituency("She'd read the note.", model))).toContain("[MD 'd] [VP [VB read]");
});

test('returns the matrix predicate outside a pied-piped relative', () => {
  const model = '(S1 (NP (NP (DT The) (NN car)) (SBAR (WHPP (IN in) (WHNP (WDT which))) (S (NP (PRP they)) (VP (VBD traveled) (ADVP (RB broke))))) (. .)))';
  const tree = treeText(drawModelConstituency('The car in which they traveled broke.', model));
  expect(tree).toBe('[S [NP [NP [DT The] [NN car]] [SBAR [WHPP [IN in] [WHNP [WDT which₁]]] [S [NP [PRP they]] [VP [VBD traveled] [PP t₁]]]]] [VP [VBD broke]] [. .]]');
});

test('rejects a model output that treats an em dash as a verb', () => {
  const model = '(S1 (S (NP (DT The) (NN package)) (VP (VBZ —) (SBAR (IN if) (S (NP (PRP it)) (VP (VP (VBZ arrives) (NP (NN today))) (CC —) (VP (VBZ goes) (ADVP (RB upstairs))))))) (. .)))';
  expect(() => drawModelConstituency('The package—if it arrives today—goes upstairs.', model)).toThrow('TREE_PARSE');
});

test('restores source apostrophes and quotation marks in generated CCG leaves', () => {
  const model = '(<T S[dcl] 1 2> (<L S/S POS POS `` S/S>) (<T S[dcl] 0 2> (<T S[dcl] 1 2> (<L NP POS POS I NP>) (<T S[dcl]\\NP 0 2> (<T (S[dcl]\\NP)/(S[b]\\NP) 0 2> (<L (S[dcl]\\NP)/(S[b]\\NP) POS POS ca X>) (<L X\\X POS POS n\'t X>)) (<L S[b]\\NP POS POS go X>))) (<L X\\X POS POS \'\' X>)))';
  const { nodes } = drawModelCcg('“I can’t go”', model);
  expect(nodes.filter(node => !node.children.length).map(node => node.label.split('|')[0])).toEqual(['“', 'I', 'ca', 'n’t', 'go', '”']);
});

type UdToken = readonly [word: string, lemma: string, pos: string, tag: string, head: number, role: string];
const conllu = (tokens: readonly UdToken[]) => tokens.map(([word, lemma, pos, tag, head, role], index) =>
  [index + 1, word, lemma, pos, tag, '_', head, role, '_', '_'].join('\t')).join('\n');

test.each(['xcomp','case'])('restores a lower WH subject when a finite past was analysed as %s', role => {
  const source = 'Who did you think opened the door?';
  const input = conllu([
    ['Who', 'who', 'PRON', 'WP', 4, 'obj'], ['did', 'do', 'AUX', 'VBD', 4, 'aux'],
    ['you', 'you', 'PRON', 'PRP', 4, 'nsubj'], ['think', 'think', 'VERB', 'VB', 0, 'root'],
    ['opened', 'open', 'VERB', 'VBN', role === 'case' ? 7 : 4, role],
    ['the', 'the', 'DET', 'DT', 7, 'det'], ['door', 'door', 'NOUN', 'NN', role === 'case' ? 4 : 5, 'obj'],
    ['?', '?', 'PUNCT', '.', 4, 'punct'],
  ]);
  for (const engine of ['stanza','udpipe'] as const) {
    const result = treeText(drawInstalledDependency(source,input,engine));
    expect(result.split('\n')).toEqual([
      '1 Who 5 nsubj', '2 did 4 aux', '3 you 4 nsubj', '4 think 0 root',
      '5 opened 4 ccomp', '6 the 7 det', '7 door 5 obj', '8 ? 4 punct',
    ]);
  }
  expect(treeText(drawConlluDependency(input,source))).toContain('1 Who 4 obj');
});

test('keeps an object before a reduced temporal clause from licensing a new subject', () => {
  const source = 'She opened the jar when asked.';
  const model = '(S1 (S (NP (PRP She)) (VP (VBD opened) (NP (DT the) (NN jar)) (SBAR (WHADVP (WRB when)) (S (VP (VBN asked))))) (. .)))';
  expect(treeText(drawModelConstituency(source,model))).toContain('[WHADVP [WRB when]] [S [VP [VBN asked]]]');
});

test('a mistagged complementizer cannot supply an adverbial gap', () => {
  const model = '(S1 (S (NP (PRP They)) (VP (VBD said) (SBAR (WHADVP (DT that)) (S (NP (PRP he)) (VP (VBD left))))) (. .)))';
  expect(treeText(drawModelConstituency('They said that he left.',model))).not.toMatch(/t[₀-₉]/u);
});

test('keeps a manner gap with a modal verb and its object under a preposition', () => {
  const source = 'We agreed on how we can build a shelter.';
  const model = '(S1 (S (NP (PRP We)) (VP (VBD agreed) (PP (IN on) (SBAR (WHADVP (WRB how)) (S (NP (PRP we)) (VP (MD can) (VP (VB build) (NP (DT a) (NN shelter)))))))) (. .)))';
  expect(treeText(drawModelConstituency(source,model))).toContain('[MD can] [VP [VB build] [NP [DT a] [NN shelter]]] [ADVP t₁]');
});

const fronted = (marker: string, verb: string) => {
  const source = `${marker} the teacher opened the book the children would ${verb}.`;
  const model = `(S1 (SBAR (IN ${marker}) (S (NP (DT the) (NN teacher)) (VP (VBD opened) (NP (NP (DT the) (NN book)) (SBAR (S (NP (DT the) (NNS children)) (VP (MD would) (VP (VB ${verb})))))))) (. .)))`;
  return treeText(drawModelConstituency(source,model));
};

test.each([['If','wait'], ['While','laugh'], ['Unless','cheer']])(
  'recovers the main clause after a fronted %s clause with no closing comma (%s)', (marker, verb) => {
    const result = fronted(marker,verb);
    expect(result).toMatch(/^\[S \[SBAR /u);
    expect(result).toContain('[S [NP [DT the] [NNS children]] [VP [MD would]');
    expect(result).not.toContain('t₁');
  },
);

test.each(['need','borrow','read'])('protects a plausible contact relative with %s inside a fragment', verb => {
  const result = fronted('If',verb);
  expect(result).toMatch(/^\[SBAR /u);
  expect(result).toContain(`[VB ${verb}] t₁`);
});

test.each(['RT @museum:', 'MT @local.test :'])('keeps a repost header on the main predicate for %s', prefix => {
  const source = prefix + ' Birds sing.';
  const body = conllu([
    ['Birds', 'bird', 'NOUN', 'NNS', 2, 'nsubj'], ['sing', 'sing', 'VERB', 'VBP', 0, 'root'],
    ['.', '.', 'PUNCT', '.', 2, 'punct'],
  ]);
  expect(dependencyModelInput(source)).toBe('Birds sing.');
  const [flag,account] = prefix.replace(':','').split(' ');
  for (const tree of [drawInstalledDependency(source,body),drawInstalledDependency(source,body,'stanza'),drawTree(source,'dependency')]) {
    expect(treeText(tree).split('\n')).toEqual([
      `1 ${flag} 5 discourse`, `2 ${account} 1 discourse`, '3 : 1 punct',
      '4 Birds 5 nsubj', '5 sing 0 root', '6 . 5 punct',
    ]);
  }
  expect(() => drawInstalledDependency(source,body.replace('Birds','Cats'))).toThrow();
});

test('keeps the header and complete modifier in every generated reading', () => {
  const {diagram,readings=[]} = projectTreeInput('RT @north_wind: I saw the dog with binoculars.', 'dependency');
  expect(readings).toHaveLength(2);
  expect(readings[0].diagram).toBe(diagram);
  for (const reading of readings) {
    expect(reading.diagram.nodes.map(n=>n.label)).toEqual(['RT','@north_wind',':','I','saw','the','dog','with','binoculars','.']);
    expect(reading.diagram.nodes.find(n=>n.id===reading.diagram.root)?.children).toContain('m0');
  }
});

test('attaches each addressed account to a clause with its own subject, including the comma on the last one', () => {
  const source = '@Sam @Mina.liu, I agree.';
  const body = conllu([
    ['I', 'I', 'PRON', 'PRP', 2, 'nsubj'], ['agree', 'agree', 'VERB', 'VBP', 0, 'root'],
    ['.', '.', 'PUNCT', '.', 2, 'punct'],
  ]);
  expect(dependencyModelInput(source)).toBe('I agree.');
  for (const tree of [drawInstalledDependency(source,body),drawInstalledDependency(source,body,'stanza'),drawTree(source,'dependency')]) {
    expect(treeText(tree).split('\n')).toEqual([
      '1 @Sam 5 vocative', '2 @Mina.liu 5 vocative', '3 , 2 punct',
      '4 I 5 nsubj', '5 agree 0 root', '6 . 5 punct',
    ]);
  }
});

test.each(["I'm home.", 'Can you check this?', 'Where did Helen go?', 'Please wait.', 'Hello there!'])(
  'distinguishes an addressee before %s', source => {
    expect(dependencyModelInput('@Mina_9 '+source)).toBe(dependencyModelInput(source));
  },
);

test.each(['RT aired the debate.', '@Mina replied.', 'Please RT @Mina: I agree.', 'RT @Mina asked us.', 'RT @Mina:',
  '@Mina and Sam left.', '@Mina can swim.', '@Mina, who knows me, smiled.', '@Mina likes it.', '@Mina, @Sam and I left.',
  'I asked @Mina where she went.', 'Email hello@example.org', '@Mina', '@Mina is my friend.'])(
  'does not strip an argument or an incomplete attribution from %s', source => {
    expect(dependencyModelInput(source)).toBe(source);
  },
);

test.each([[',', ','], ['—', '—'], ['(', ')']])('rejoins an auxiliary interrupted by %s ... %s', (open, close) => {
  const source = `The students have ${open} we believe ${close} finished the work.`;
  const input = conllu([
    ['The', 'the', 'DET', 'DT', 2, 'det'], ['students', 'student', 'NOUN', 'NNS', 3, 'nsubj'],
    ['have', 'have', 'VERB', 'VBP', 0, 'root'], [open, open, 'PUNCT', ',', 6, 'punct'],
    ['we', 'we', 'PRON', 'PRP', 6, 'nsubj'], ['believe', 'believe', 'VERB', 'VBP', 3, 'parataxis'],
    [close, close, 'PUNCT', ',', 8, 'punct'], ['finished', 'finish', 'VERB', 'VBD', 3, 'parataxis'],
    ['the', 'the', 'DET', 'DT', 10, 'det'], ['work', 'work', 'NOUN', 'NN', 8, 'obj'],
    ['.', '.', 'PUNCT', '.', 3, 'punct'],
  ]);
  expect(treeText(drawUdpipeDependency(source, input)).split('\n')).toEqual(expect.arrayContaining([
    '2 students 8 nsubj', '3 have 8 aux', `4 ${open} 6 punct`, '5 we 6 nsubj', '6 believe 8 parataxis',
    `7 ${close} 6 punct`, '8 finished 0 root', '10 work 8 obj', '11 . 8 punct',
  ]));
  expect(treeText(drawConlluDependency(input, source))).toContain('3 have 0 root');
});

test('preserves an elided auxiliary alongside a second, independent clause', () => {
  const source = 'She can, I think, but he cannot.';
  const input = conllu([
    ['She', 'she', 'PRON', 'PRP', 2, 'nsubj'], ['can', 'can', 'AUX', 'MD', 0, 'root'],
    [',', ',', 'PUNCT', ',', 5, 'punct'], ['I', 'I', 'PRON', 'PRP', 5, 'nsubj'],
    ['think', 'think', 'VERB', 'VBP', 2, 'parataxis'], [',', ',', 'PUNCT', ',', 5, 'punct'],
    ['but', 'but', 'CCONJ', 'CC', 9, 'cc'], ['he', 'he', 'PRON', 'PRP', 9, 'nsubj'],
    ['cannot', 'can', 'AUX', 'MD', 2, 'conj'], ['.', '.', 'PUNCT', '.', 2, 'punct'],
  ]);
  expect(treeText(drawUdpipeDependency(source, input)).split('\n')).toEqual(expect.arrayContaining([
    '1 She 2 nsubj', '2 can 0 root', '4 I 5 nsubj', '8 he 9 nsubj', '9 cannot 2 conj',
  ]));
});

test.each(['.', '?', '!'])('attaches a quoted utterance’s %s to the quoted predicate only in automatic output', mark => {
  const source = 'Mary asked, “Who came' + mark + '”';
  const input = conllu([
    ['Mary', 'Mary', 'PROPN', 'NNP', 2, 'nsubj'], ['asked', 'ask', 'VERB', 'VBD', 0, 'root'],
    [',', ',', 'PUNCT', ',', 2, 'punct'], ['“', '“', 'PUNCT', '“', 6, 'punct'],
    ['Who', 'who', 'PRON', 'WP', 6, 'nsubj'], ['came', 'come', 'VERB', 'VBD', 2, 'ccomp'],
    [mark, mark, 'PUNCT', '.', 2, 'punct'], ['”', '”', 'PUNCT', '”', 2, 'punct'],
  ]);
  expect(treeText(drawUdpipeDependency(source, input)).split('\n')).toEqual(expect.arrayContaining([
    '4 “ 6 punct', '7 ' + mark + ' 6 punct', '8 ” 6 punct',
  ]));
  expect(treeText(drawConlluDependency(input, source))).toContain('7 ' + mark + ' 2 punct');
});

test('does not treat the final period inside a quoted title as a separate utterance', () => {
  const source = 'She read “Dune.”';
  const input = conllu([
    ['She', 'she', 'PRON', 'PRP', 2, 'nsubj'], ['read', 'read', 'VERB', 'VBD', 0, 'root'],
    ['“', '“', 'PUNCT', '“', 4, 'punct'], ['Dune', 'Dune', 'PROPN', 'NNP', 2, 'obj'],
    ['.', '.', 'PUNCT', '.', 2, 'punct'], ['”', '”', 'PUNCT', '”', 2, 'punct'],
  ]);
  expect(treeText(drawUdpipeDependency(source, input))).toContain('5 . 2 punct');
});

test.each([
  [
    '“Can I go?” asked my sister.',
    [
      ['“', '“', 'PUNCT', '“', 4, 'punct'], ['Can', 'can', 'AUX', 'MD', 4, 'aux'],
      ['I', 'I', 'PRON', 'PRP', 4, 'nsubj'], ['go', 'go', 'VERB', 'VB', 0, 'root'],
      ['?', '?', 'PUNCT', '.', 4, 'punct'], ['”', '”', 'PUNCT', '”', 4, 'punct'],
      ['asked', 'ask', 'VERB', 'VBD', 4, 'parataxis'], ['my', 'my', 'PRON', 'PRP$', 9, 'nmod:poss'],
      ['sister', 'sister', 'NOUN', 'NN', 7, 'obj'], ['.', '.', 'PUNCT', '.', 4, 'punct'],
    ],
    ['3 I 4 nsubj', '4 go 7 ccomp', '5 ? 4 punct', '7 asked 0 root', '9 sister 7 nsubj', '10 . 7 punct'],
  ],
  [
    'He’s — he’s been working all day.',
    [
      ['He', 'he', 'PRON', 'PRP', 2, 'nmod:poss'], ['’s', 'be', 'NOUN', 'NNS', 0, 'root'],
      ['—', '-', 'PUNCT', ',', 2, 'punct'], ['he', 'he', 'PRON', 'PRP', 7, 'nsubj'],
      ['’s', 'be', 'AUX', 'VBZ', 7, 'aux'], ['been', 'be', 'AUX', 'VBN', 7, 'aux'],
      ['working', 'work', 'VERB', 'VBG', 2, 'acl:relcl'], ['all', 'all', 'DET', 'DT', 9, 'det'],
      ['day', 'day', 'NOUN', 'NN', 7, 'obl:tmod'], ['.', '.', 'PUNCT', '.', 2, 'punct'],
    ],
    ['1 He 2 nsubj', '2 ’s 7 reparandum', '3 — 2 punct', '4 he 7 nsubj', '7 working 0 root', '10 . 7 punct'],
  ],
  [
    'In the -- in the morning, we went home.',
    [
      ['In', 'in', 'ADP', 'IN', 2, 'case'], ['the', 'the', 'DET', 'DT', 9, 'obl'],
      ['--', '--', 'PUNCT', ',', 9, 'punct'], ['in', 'in', 'ADP', 'IN', 6, 'case'],
      ['the', 'the', 'DET', 'DT', 6, 'det'], ['morning', 'morning', 'NOUN', 'NN', 9, 'obl'],
      [',', ',', 'PUNCT', ',', 9, 'punct'], ['we', 'we', 'PRON', 'PRP', 9, 'nsubj'],
      ['went', 'go', 'VERB', 'VBD', 0, 'root'], ['home', 'home', 'ADV', 'RB', 9, 'advmod'],
      ['.', '.', 'PUNCT', '.', 9, 'punct'],
    ],
    ['1 In 2 case', '2 the 6 reparandum', '3 -- 2 punct', '4 in 6 case', '6 morning 9 obl'],
  ],
  [
    'What did -- what did the teacher say?',
    [
      ['What', 'what', 'PRON', 'WP', 2, 'nsubj'], ['did', 'do', 'VERB', 'VBD', 0, 'root'],
      ['--', '--', 'PUNCT', ',', 2, 'punct'], ['what', 'what', 'PRON', 'WP', 8, 'obj'],
      ['did', 'do', 'VERB', 'VBD', 8, 'aux'], ['the', 'the', 'DET', 'DT', 7, 'det'],
      ['teacher', 'teacher', 'NOUN', 'NN', 5, 'obj'], ['say', 'say', 'VERB', 'VB', 2, 'parataxis'],
      ['?', '?', 'PUNCT', '.', 2, 'punct'],
    ],
    ['2 did 8 reparandum', '3 -- 2 punct', '4 what 8 obj', '7 teacher 8 nsubj', '8 say 0 root'],
  ],
  [
    'He left -- I stayed.',
    [
      ['He', 'he', 'PRON', 'PRP', 2, 'nsubj'], ['left', 'leave', 'VERB', 'VBD', 0, 'root'],
      ['--', '--', 'PUNCT', ',', 2, 'punct'], ['I', 'I', 'PRON', 'PRP', 5, 'nsubj'],
      ['stayed', 'stay', 'VERB', 'VBD', 2, 'parataxis'], ['.', '.', 'PUNCT', '.', 2, 'punct'],
    ],
    ['2 left 0 root', '3 -- 5 punct', '5 stayed 2 parataxis'],
  ],
  [
    '“He left,” he told the doctor.',
    [
      ['“', '“', 'PUNCT', '“', 3, 'punct'], ['He', 'he', 'PRON', 'PRP', 3, 'nsubj'],
      ['left', 'leave', 'VERB', 'VBD', 0, 'root'], [',', ',', 'PUNCT', ',', 3, 'punct'],
      ['”', '”', 'PUNCT', '”', 3, 'punct'], ['he', 'he', 'PRON', 'PRP', 7, 'nsubj'],
      ['told', 'tell', 'VERB', 'VBD', 3, 'parataxis'], ['the', 'the', 'DET', 'DT', 9, 'det'],
      ['doctor', 'doctor', 'NOUN', 'NN', 7, 'obj'], ['.', '.', 'PUNCT', '.', 3, 'punct'],
    ],
    ['3 left 7 ccomp', '6 he 7 nsubj', '7 told 0 root', '9 doctor 7 obj', '10 . 7 punct'],
  ],
  [
    'I know what it is.',
    [
      ['I', 'I', 'PRON', 'PRP', 2, 'nsubj'], ['know', 'know', 'VERB', 'VBP', 0, 'root'],
      ['what', 'what', 'PRON', 'WP', 5, 'obj'], ['it', 'it', 'PRON', 'PRP', 5, 'nsubj'],
      ['is', 'be', 'AUX', 'VBZ', 2, 'ccomp'], ['.', '.', 'PUNCT', '.', 2, 'punct'],
    ],
    ['3 what 2 ccomp', '4 it 3 nsubj', '5 is 3 cop', '6 . 2 punct'],
  ],
  [
    'Who is the teacher?',
    [
      ['Who', 'who', 'PRON', 'WP', 4, 'nsubj'], ['is', 'be', 'AUX', 'VBZ', 4, 'cop'],
      ['the', 'the', 'DET', 'DT', 4, 'det'], ['teacher', 'teacher', 'NOUN', 'NN', 0, 'root'],
      ['?', '?', 'PUNCT', '.', 4, 'punct'],
    ],
    ['1 Who 0 root', '2 is 1 cop', '4 teacher 1 nsubj', '5 ? 1 punct'],
  ],
  [
    'What was the teacher who read the paper doing before the bell rang?',
    [
      ['What', 'what', 'PRON', 'WP', 4, 'nsubj'], ['was', 'be', 'AUX', 'VBD', 4, 'cop'],
      ['the', 'the', 'DET', 'DT', 4, 'det'], ['teacher', 'teacher', 'NOUN', 'NN', 0, 'root'],
      ['who', 'who', 'PRON', 'WP', 6, 'nsubj'], ['read', 'read', 'VERB', 'VBD', 4, 'acl:relcl'],
      ['the', 'the', 'DET', 'DT', 8, 'det'], ['paper', 'paper', 'NOUN', 'NN', 6, 'obj'],
      ['doing', 'do', 'VERB', 'VBG', 6, 'advcl'], ['before', 'before', 'ADP', 'IN', 13, 'case'],
      ['the', 'the', 'DET', 'DT', 13, 'det'], ['bell', 'bell', 'NOUN', 'NN', 13, 'amod'],
      ['rang', 'ring', 'NOUN', 'NN', 9, 'obl'], ['?', '?', 'PUNCT', '.', 4, 'punct'],
    ],
    ['1 What 9 obj', '2 was 9 aux', '4 teacher 9 nsubj', '6 read 4 acl:relcl', '8 paper 6 obj',
      '9 doing 0 root', '10 before 13 mark', '11 the 12 det', '12 bell 13 nsubj', '13 rang 9 advcl', '14 ? 9 punct'],
  ],
  [
    'What is the paper he read before the class started?',
    [
      ['What', 'what', 'PRON', 'WP', 10, 'nsubj'], ['is', 'be', 'AUX', 'VBZ', 1, 'cop'],
      ['the', 'the', 'DET', 'DT', 4, 'det'], ['paper', 'paper', 'NOUN', 'NN', 1, 'nsubj'],
      ['he', 'he', 'PRON', 'PRP', 6, 'nsubj'], ['read', 'read', 'VERB', 'VBD', 4, 'acl:relcl'],
      ['before', 'before', 'ADP', 'IN', 9, 'case'], ['the', 'the', 'DET', 'DT', 9, 'det'],
      ['class', 'class', 'NOUN', 'NN', 6, 'obl'], ['started', 'start', 'VERB', 'VBD', 0, 'root'],
      ['?', '?', 'PUNCT', '.', 10, 'punct'],
    ],
    ['1 What 0 root', '2 is 1 cop', '4 paper 1 nsubj', '5 he 6 nsubj', '6 read 4 acl:relcl',
      '7 before 10 mark', '9 class 10 nsubj', '10 started 6 advcl', '11 ? 1 punct'],
  ],
  [
    "Aren't these the books you wanted?",
    [
      ['Are', 'be', 'AUX', 'VBP', 0, 'root'], ["n't", 'not', 'PART', 'RB', 5, 'advmod'],
      ['these', 'these', 'DET', 'DT', 5, 'det'], ['the', 'the', 'DET', 'DT', 5, 'det'],
      ['books', 'book', 'NOUN', 'NNS', 1, 'nsubj'], ['you', 'you', 'PRON', 'PRP', 7, 'nsubj'],
      ['wanted', 'want', 'VERB', 'VBD', 5, 'acl:relcl'], ['?', '?', 'PUNCT', '.', 1, 'punct'],
    ],
    ['1 Are 5 cop', '3 these 5 nsubj', '5 books 0 root', '7 wanted 5 acl:relcl', '8 ? 5 punct'],
  ],
  [
    "Weren't there ten students?",
    [
      ['Were', 'be', 'AUX', 'VBD', 3, 'cop'], ["n't", 'not', 'PART', 'RB', 3, 'advmod'],
      ['there', 'there', 'ADV', 'RB', 0, 'root'], ['ten', 'ten', 'NUM', 'CD', 5, 'nummod'],
      ['students', 'student', 'NOUN', 'NNS', 3, 'nsubj'], ['?', '?', 'PUNCT', '.', 3, 'punct'],
    ],
    ['1 Were 0 root', '3 there 1 expl', '5 students 1 nsubj', '6 ? 1 punct'],
  ],
  [
    'Is it raining?',
    [
      ['Is', 'be', 'AUX', 'VBZ', 3, 'aux'], ['it', 'it', 'PRON', 'PRP', 3, 'nsubj'],
      ['raining', 'raine', 'VERB', 'VBG', 0, 'root'], ['?', '?', 'PUNCT', '.', 3, 'punct'],
    ],
    ['1 Is 3 aux', '2 it 3 nsubj', '3 raining 0 root'],
  ],
  [
    'They will, I think, arrive early.',
    [
      ['They', 'they', 'PRON', 'PRP', 5, 'nsubj'], ['will', 'will', 'AUX', 'MD', 5, 'aux'],
      [',', ',', 'PUNCT', ',', 5, 'punct'], ['I', 'I', 'PRON', 'PRP', 5, 'nsubj'],
      ['think', 'think', 'VERB', 'VBP', 0, 'root'], [',', ',', 'PUNCT', ',', 5, 'punct'],
      ['arrive', 'arrive', 'VERB', 'VB', 5, 'ccomp'], ['early', 'early', 'ADV', 'RB', 7, 'advmod'],
      ['.', '.', 'PUNCT', '.', 5, 'punct'],
    ],
    ['1 They 7 nsubj', '2 will 7 aux', '3 , 5 punct', '4 I 5 nsubj', '5 think 7 parataxis',
      '6 , 5 punct', '7 arrive 0 root', '8 early 7 advmod', '9 . 7 punct'],
  ],
  [
    'His friend (whose brother lives here) came too.',
    [
      ['His', 'he', 'PRON', 'PRP$', 2, 'nmod:poss'], ['friend', 'friend', 'NOUN', 'NN', 9, 'nsubj'],
      ['(', '(', 'PUNCT', '-LRB-', 2, 'punct'], ['whose', 'whose', 'PRON', 'WP$', 6, 'nmod:poss'],
      ['brother', 'brother', 'NOUN', 'NN', 6, 'compound'], ['lives', 'life', 'NOUN', 'NNS', 2, 'appos'],
      ['here', 'here', 'ADV', 'RB', 6, 'advmod'], [')', ')', 'PUNCT', '-RRB-', 2, 'punct'],
      ['came', 'come', 'VERB', 'VBD', 0, 'root'], ['too', 'too', 'ADV', 'RB', 9, 'advmod'],
      ['.', '.', 'PUNCT', '.', 9, 'punct'],
    ],
    ['4 whose 5 nmod:poss', '5 brother 6 nsubj', '6 lives 2 acl:relcl', '8 ) 6 punct'],
  ],
  [
    'The house (where did she live?) is empty.',
    [
      ['The', 'the', 'DET', 'DT', 2, 'det'], ['house', 'house', 'NOUN', 'NN', 11, 'nsubj'],
      ['(', '(', 'PUNCT', '-LRB-', 2, 'punct'], ['where', 'where', 'ADV', 'WRB', 7, 'advmod'],
      ['did', 'do', 'AUX', 'VBD', 7, 'aux'], ['she', 'she', 'PRON', 'PRP', 7, 'nsubj'],
      ['live', 'live', 'VERB', 'VB', 2, 'parataxis'], ['?', '?', 'PUNCT', '.', 2, 'punct'],
      [')', ')', 'PUNCT', '-RRB-', 2, 'punct'], ['is', 'be', 'AUX', 'VBZ', 11, 'cop'],
      ['empty', 'empty', 'ADJ', 'JJ', 0, 'root'], ['.', '.', 'PUNCT', '.', 11, 'punct'],
    ],
    ['3 ( 7 punct', '7 live 11 parataxis', '8 ? 7 punct', '9 ) 7 punct', '11 empty 0 root'],
  ],
  [
    'The teacher was — I think — a doctor.',
    [
      ['The', 'the', 'DET', 'DT', 2, 'det'], ['teacher', 'teacher', 'NOUN', 'NN', 3, 'nsubj'],
      ['was', 'be', 'VERB', 'VBD', 0, 'root'], ['—', '—', 'PUNCT', ',', 3, 'punct'],
      ['I', 'I', 'PRON', 'PRP', 6, 'nsubj'], ['think', 'think', 'VERB', 'VBP', 3, 'ccomp'],
      ['—', '-', 'PUNCT', ',', 6, 'punct'], ['a', 'a', 'DET', 'DT', 9, 'det'],
      ['doctor', 'doctor', 'NOUN', 'NN', 6, 'obj'], ['.', '.', 'PUNCT', '.', 3, 'punct'],
    ],
    ['2 teacher 9 nsubj', '3 was 9 cop', '4 — 6 punct', '6 think 9 parataxis', '7 — 6 punct', '9 doctor 0 root'],
  ],
  [
    'The problem is that the server crashed.',
    [
      ['The', 'the', 'DET', 'DT', 2, 'det'], ['problem', 'problem', 'NOUN', 'NN', 3, 'nsubj'],
      ['is', 'be', 'AUX', 'VBZ', 0, 'root'], ['that', 'that', 'SCONJ', 'IN', 7, 'mark'],
      ['the', 'the', 'DET', 'DT', 6, 'det'], ['server', 'server', 'NOUN', 'NN', 7, 'nsubj'],
      ['crashed', 'crash', 'VERB', 'VBD', 3, 'ccomp'], ['.', '.', 'PUNCT', '.', 3, 'punct'],
    ],
    ['2 problem 7 nsubj:outer', '3 is 7 cop', '6 server 7 nsubj', '7 crashed 0 root', '8 . 7 punct'],
  ],
  [
    'It is clear that they left.',
    [
      ['It', 'it', 'PRON', 'PRP', 3, 'nsubj'], ['is', 'be', 'AUX', 'VBZ', 3, 'cop'],
      ['clear', 'clear', 'ADJ', 'JJ', 0, 'root'], ['that', 'that', 'SCONJ', 'IN', 6, 'mark'],
      ['they', 'they', 'PRON', 'PRP', 6, 'nsubj'], ['left', 'leave', 'VERB', 'VBD', 3, 'ccomp'],
      ['.', '.', 'PUNCT', '.', 3, 'punct'],
    ],
    ['1 It 3 expl', '3 clear 0 root', '6 left 3 csubj'],
  ],
  [
    'His sister (a violinist) arrived.',
    [
      ['His', 'his', 'PRON', 'PRP$', 2, 'nmod:poss'], ['sister', 'sister', 'NOUN', 'NN', 7, 'nsubj'],
      ['(', '(', 'PUNCT', '-LRB-', 2, 'punct'], ['a', 'a', 'DET', 'DT', 5, 'det'],
      ['violinist', 'violinist', 'NOUN', 'NN', 6, 'appos'], [')', ')', 'PUNCT', '-RRB-', 2, 'punct'],
      ['arrived', 'arrive', 'VERB', 'VBD', 0, 'root'], ['.', '.', 'PUNCT', '.', 7, 'punct'],
    ],
    ['2 sister 7 nsubj', '3 ( 5 punct', '5 violinist 2 appos', '6 ) 5 punct', '7 arrived 0 root'],
  ],
  [
    'The plan, however, worked.',
    [
      ['The', 'the', 'DET', 'DT', 2, 'det'], ['plan', 'plan', 'NOUN', 'NN', 6, 'nsubj'],
      [',', ',', 'PUNCT', ',', 5, 'punct'], ['however', 'however', 'ADV', 'RB', 3, 'advmod'],
      [',', ',', 'PUNCT', ',', 6, 'punct'], ['worked', 'work', 'VERB', 'VBD', 0, 'root'],
      ['.', '.', 'PUNCT', '.', 6, 'punct'],
    ],
    ['2 plan 6 nsubj', '4 however 6 advmod', '6 worked 0 root'],
  ],
  [
    'They told us that she left.',
    [
      ['They', 'they', 'PRON', 'PRP', 2, 'nsubj'], ['told', 'tell', 'VERB', 'VBD', 0, 'root'],
      ['us', 'we', 'PRON', 'PRP', 2, 'obj'], ['that', 'that', 'SCONJ', 'IN', 6, 'mark'],
      ['she', 'she', 'PRON', 'PRP', 6, 'nsubj'], ['left', 'leave', 'VERB', 'VBD', 2, 'ccomp'],
      ['.', '.', 'PUNCT', '.', 2, 'punct'],
    ],
    ['3 us 2 iobj', '6 left 2 ccomp'],
  ],
  [
    'The National Archives opened.',
    [
      ['The', 'the', 'DET', 'DT', 3, 'det'], ['National', 'National', 'PROPN', 'NNP', 3, 'compound'],
      ['Archives', 'Archives', 'PROPN', 'NNPS', 4, 'nsubj'], ['opened', 'open', 'VERB', 'VBD', 0, 'root'],
      ['.', '.', 'PUNCT', '.', 4, 'punct'],
    ],
    ['2 National 3 amod', '3 Archives 4 nsubj'],
  ],
  [
    "John will be coming, won't he?",
    [
      ['John', 'John', 'PROPN', 'NNP', 4, 'nsubj'], ['will', 'will', 'AUX', 'MD', 4, 'aux'],
      ['be', 'be', 'AUX', 'VB', 4, 'aux'], ['coming', 'come', 'VERB', 'VBG', 0, 'root'],
      [',', ',', 'PUNCT', ',', 4, 'punct'], ['wo', 'will', 'AUX', 'MD', 8, 'aux'],
      ["n't", 'not', 'PART', 'RB', 8, 'advmod'], ['he', 'he', 'PRON', 'PRP', 4, 'parataxis'],
      ['?', '?', 'PUNCT', '.', 4, 'punct'],
    ],
    ['4 coming 0 root', '5 , 6 punct', '6 wo 4 parataxis', "7 n't 6 advmod", '8 he 6 nsubj', '9 ? 4 punct'],
  ],
  [
    'It worked, did it not?',
    [
      ['It', 'it', 'PRON', 'PRP', 2, 'nsubj'], ['worked', 'work', 'VERB', 'VBD', 0, 'root'],
      [',', ',', 'PUNCT', ',', 2, 'punct'], ['did', 'do', 'VERB', 'VBD', 2, 'advcl'],
      ['it', 'it', 'PRON', 'PRP', 4, 'obj'], ['not', 'not', 'PART', 'RB', 2, 'advmod'],
      ['?', '?', 'PUNCT', '.', 2, 'punct'],
    ],
    ['3 , 4 punct', '4 did 2 parataxis', '5 it 4 nsubj', '6 not 4 advmod', '7 ? 2 punct'],
  ],
  [
    "There is another way, isn't there?",
    [
      ['There', 'there', 'PRON', 'EX', 2, 'expl'], ['is', 'be', 'VERB', 'VBZ', 0, 'root'],
      ['another', 'another', 'DET', 'DT', 4, 'det'], ['way', 'way', 'NOUN', 'NN', 2, 'nsubj'],
      [',', ',', 'PUNCT', ',', 8, 'punct'], ['is', 'be', 'AUX', 'VBZ', 8, 'cop'],
      ["n't", 'not', 'PART', 'RB', 8, 'advmod'], ['there', 'there', 'ADV', 'RB', 2, 'conj'],
      ['?', '?', 'PUNCT', '.', 2, 'punct'],
    ],
    ['1 There 2 expl', '5 , 6 punct', '6 is 2 parataxis', '8 there 6 expl', '9 ? 2 punct'],
  ],
  [
    "“The book was good, wasn't it?”",
    [
      ['“', '"', 'PUNCT', '``', 5, 'punct'], ['The', 'the', 'DET', 'DT', 3, 'det'],
      ['book', 'book', 'NOUN', 'NN', 5, 'nsubj'], ['was', 'be', 'AUX', 'VBD', 5, 'cop'],
      ['good', 'good', 'ADJ', 'JJ', 9, 'advcl'], [',', ',', 'PUNCT', ',', 9, 'punct'],
      ['was', 'be', 'AUX', 'VBD', 9, 'aux'], ["n't", 'not', 'PART', 'RB', 9, 'advmod'],
      ['it', 'it', 'VERB', 'VB', 0, 'root'], ['?', '?', 'PUNCT', '.', 9, 'punct'],
      ['”', '"', 'PUNCT', "''", 9, 'punct'],
    ],
    ['1 “ 5 punct', '5 good 0 root', '6 , 7 punct', '7 was 5 parataxis', '9 it 7 nsubj', '10 ? 5 punct', '11 ” 5 punct'],
  ],
  [
    'If she asks, will you answer?',
    [
      ['If', 'if', 'SCONJ', 'IN', 3, 'mark'], ['she', 'she', 'PRON', 'PRP', 3, 'nsubj'],
      ['asks', 'ask', 'VERB', 'VBZ', 7, 'advcl'], [',', ',', 'PUNCT', ',', 7, 'punct'],
      ['will', 'will', 'AUX', 'MD', 7, 'aux'], ['you', 'you', 'PRON', 'PRP', 7, 'nsubj'],
      ['answer', 'answer', 'VERB', 'VB', 0, 'root'], ['?', '?', 'PUNCT', '.', 7, 'punct'],
    ],
    ['3 asks 7 advcl', '5 will 7 aux', '6 you 7 nsubj', '7 answer 0 root', '8 ? 7 punct'],
  ],
  [
    'They say that reading books helps children.',
    [
      ['They', 'they', 'PRON', 'PRP', 2, 'nsubj'], ['say', 'say', 'VERB', 'VBP', 0, 'root'],
      ['that', 'that', 'SCONJ', 'IN', 6, 'mark'], ['reading', 'read', 'VERB', 'VBG', 5, 'amod'],
      ['books', 'book', 'NOUN', 'NNS', 6, 'nsubj'], ['helps', 'help', 'VERB', 'VBZ', 2, 'ccomp'],
      ['children', 'child', 'NOUN', 'NNS', 6, 'obj'], ['.', '.', 'PUNCT', '.', 2, 'punct'],
    ],
    ['3 that 6 mark', '4 reading 6 csubj', '5 books 4 obj', '6 helps 2 ccomp', '7 children 6 obj'],
  ],
  [
    'I think that washing machines save time.',
    [
      ['I', 'I', 'PRON', 'PRP', 2, 'nsubj'], ['think', 'think', 'VERB', 'VBP', 0, 'root'],
      ['that', 'that', 'SCONJ', 'IN', 4, 'mark'], ['washing', 'wash', 'VERB', 'VBG', 2, 'ccomp'],
      ['machines', 'machine', 'NOUN', 'NNS', 4, 'obj'], ['save', 'save', 'ADP', 'IN', 7, 'case'],
      ['time', 'time', 'NOUN', 'NN', 4, 'obl'], ['.', '.', 'PUNCT', '.', 2, 'punct'],
    ],
    ['3 that 6 mark', '4 washing 5 compound', '5 machines 6 nsubj', '6 save 2 ccomp', '7 time 6 obj'],
  ],
  [
    'I bought that drawing.',
    [
      ['I', 'I', 'PRON', 'PRP', 2, 'nsubj'], ['bought', 'buy', 'VERB', 'VBD', 0, 'root'],
      ['that', 'that', 'SCONJ', 'IN', 4, 'mark'], ['drawing', 'draw', 'VERB', 'VBG', 2, 'ccomp'],
      ['.', '.', 'PUNCT', '.', 2, 'punct'],
    ],
    ['3 that 4 det', '4 drawing 2 obj'],
  ],
  [
    'She said that swimming pool is expensive.',
    [
      ['She', 'she', 'PRON', 'PRP', 2, 'nsubj'], ['said', 'say', 'VERB', 'VBD', 0, 'root'],
      ['that', 'that', 'SCONJ', 'IN', 4, 'mark'], ['swimming', 'swimm', 'VERB', 'VBG', 7, 'csubj'],
      ['pool', 'pool', 'NOUN', 'NN', 4, 'obj'], ['is', 'be', 'AUX', 'VBZ', 7, 'cop'],
      ['expensive', 'expensive', 'ADJ', 'JJ', 2, 'ccomp'], ['.', '.', 'PUNCT', '.', 2, 'punct'],
    ],
    ['3 that 5 det', '4 swimming 5 compound', '5 pool 7 nsubj', '6 is 7 cop', '7 expensive 2 ccomp'],
  ],
  [
    'The students enjoy reading books and grading papers.',
    [
      ['The', 'the', 'DET', 'DT', 2, 'det'], ['students', 'student', 'NOUN', 'NNS', 3, 'nsubj'],
      ['enjoy', 'enjoy', 'VERB', 'VBP', 0, 'root'], ['reading', 'read', 'VERB', 'VBG', 5, 'amod'],
      ['books', 'book', 'NOUN', 'NNS', 3, 'obj'], ['and', 'and', 'CCONJ', 'CC', 8, 'cc'],
      ['grading', 'grade', 'NOUN', 'NN', 8, 'compound'], ['papers', 'papers', 'NOUN', 'NNS', 5, 'conj'],
      ['.', '.', 'PUNCT', '.', 3, 'punct'],
    ],
    ['4 reading 3 xcomp', '5 books 4 obj', '6 and 7 cc', '7 grading 4 conj', '8 papers 7 obj'],
  ],
  [
    'The students own sleeping bags and walking shoes.',
    [
      ['The', 'the', 'DET', 'DT', 5, 'det'], ['students', 'student', 'NOUN', 'NNS', 5, 'compound'],
      ['own', 'own', 'ADJ', 'JJ', 5, 'amod'], ['sleeping', 'sleeping', 'NOUN', 'NN', 5, 'compound'],
      ['bags', 'bag', 'NOUN', 'NNS', 0, 'root'], ['and', 'and', 'CCONJ', 'CC', 8, 'cc'],
      ['walking', 'walk', 'NOUN', 'NN', 8, 'compound'], ['shoes', 'shoe', 'NOUN', 'NNS', 5, 'conj'],
      ['.', '.', 'PUNCT', '.', 5, 'punct'],
    ],
    ['1 The 2 det', '2 students 3 nsubj', '3 own 0 root', '4 sleeping 5 compound', '5 bags 3 obj', '8 shoes 5 conj', '9 . 3 punct'],
  ],
  [
    'The students like watching movies and grading papers.',
    [
      ['The', 'the', 'DET', 'DT', 2, 'det'], ['students', 'student', 'NOUN', 'NNS', 0, 'root'],
      ['like', 'like', 'SCONJ', 'IN', 4, 'mark'], ['watching', 'watch', 'VERB', 'VBG', 2, 'acl'],
      ['movies', 'movie', 'NOUN', 'NNS', 4, 'obj'], ['and', 'and', 'CCONJ', 'CC', 8, 'cc'],
      ['grading', 'grade', 'NOUN', 'NN', 8, 'compound'], ['papers', 'papers', 'NOUN', 'NNS', 5, 'conj'],
      ['.', '.', 'PUNCT', '.', 2, 'punct'],
    ],
    ['2 students 3 nsubj', '3 like 0 root', '4 watching 3 xcomp', '5 movies 4 obj', '7 grading 4 conj', '8 papers 7 obj'],
  ],
  [
    'Dogs barked, and children smiled.',
    [
      ['Dogs', 'dog', 'NOUN', 'NNS', 2, 'nsubj'], ['barked', 'bark', 'VERB', 'VBD', 0, 'root'],
      [',', ',', 'PUNCT', ',', 2, 'punct'], ['and', 'and', 'CCONJ', 'CC', 6, 'cc'],
      ['children', 'child', 'NOUN', 'NNS', 6, 'nsubj'], ['smiled', 'smile', 'VERB', 'VBD', 2, 'conj'],
      ['.', '.', 'PUNCT', '.', 6, 'punct'],
    ],
    ['3 , 6 punct', '6 smiled 2 conj', '7 . 2 punct'],
  ],
] as const)('modernizes the installed analysis while preserving explicit CoNLL-U for %s', (source, input, expected) => {
  const original = input.map(([word, , , , head, role], index) => [index + 1, word, head, role].join(' '));
  expect(treeText(drawConlluDependency(conllu(input), source)).split('\n')).toEqual(original);
  expect(treeText(drawUdpipeDependency(source, conllu(input))).split('\n')).toEqual(expect.arrayContaining([...expected]));
});

test.each([
  ['Sarah', 'PROPN', 'obl:agent'], ['Friday', 'PROPN', 'obl'], ['hand', 'NOUN', 'obl'],
])('checks the meaning of by %s before suggesting a passive agent', (word, pos, expected) => {
  const input = conllu([
    ['The', 'the', 'DET', 'DT', 2, 'det'], ['work', 'work', 'NOUN', 'NN', 4, 'nsubj:pass'],
    ['was', 'be', 'AUX', 'VBD', 4, 'aux:pass'], ['completed', 'complete', 'VERB', 'VBN', 0, 'root'],
    ['by', 'by', 'ADP', 'IN', 6, 'case'], [word, word, pos, pos === 'PROPN' ? 'NNP' : 'NN', 4, 'obl'],
    ['.', '.', 'PUNCT', '.', 4, 'punct'],
  ]);
  const tree = drawUdpipeDependency('The work was completed by ' + word + '.', input);
  expect(treeText(tree).split('\n')[5]).toBe('6 ' + word + ' 4 ' + expected);
});

test('distinguishes an internal hyphen from a separate dash and explicit punctuation edges', () => {
  const input = conllu([
    ['A', 'a', 'DET', 'DT', 5, 'det'], ['well', 'well', 'ADV', 'RB', 4, 'advmod'],
    ['-', '-', 'PUNCT', 'HYPH', 4, 'punct'], ['known', 'known', 'ADJ', 'JJ', 5, 'amod'],
    ['artist', 'artist', 'NOUN', 'NN', 6, 'nsubj'], ['smiled', 'smile', 'VERB', 'VBD', 0, 'root'],
    ['.', '.', 'PUNCT', '.', 6, 'punct'],
  ]);
  const source = 'A well-known artist smiled.';
  expect(treeText(drawUdpipeDependency(source, input))).toContain('3 - 2 punct');
  expect(treeText(drawConlluDependency(input, source))).toContain('3 - 4 punct');
  expect(treeText(drawUdpipeDependency('A well - known artist smiled.', input))).toContain('3 - 4 punct');
});

test.each(['', '?'])('repairs a doubled subject in a long UDPipe question ending in "%s"', stop => {
  const source = 'Which novel did she say that Mary bought after she graduated' + stop;
  const rows: UdToken[] = [
    ['Which', 'which', 'DET', 'WDT', 2, 'det'], ['novel', 'novel', 'NOUN', 'NN', 5, 'nsubj'],
    ['did', 'do', 'AUX', 'VBD', 5, 'aux'], ['she', 'she', 'PRON', 'PRP', 5, 'nsubj'],
    ['say', 'say', 'VERB', 'VB', 0, 'root'], ['that', 'that', 'SCONJ', 'IN', 8, 'mark'],
    ['Mary', 'Mary', 'PROPN', 'NNP', 8, 'nsubj'], ['bought', 'buy', 'VERB', 'VBD', 5, 'ccomp'],
    ['after', 'after', 'SCONJ', 'IN', 11, 'mark'], ['she', 'she', 'PRON', 'PRP', 11, 'nsubj'],
    ['graduated', 'graduate', 'VERB', 'VBD', 8, 'advcl'],
  ];
  if (stop) rows.push([stop, stop, 'PUNCT', '.', 11, 'punct']);
  const model = conllu(rows);
  const result = treeText(drawUdpipeDependency(source, model));
  expect(result).toContain('2 novel 8 obj');
  expect(result).toContain('4 she 5 nsubj');
  expect(result).toContain('11 graduated 8 advcl');
  if (stop) expect(result).toContain('12 ? 5 punct');
  const written = treeText(drawConlluDependency(model));
  expect(written).toContain('2 novel 5 nsubj');
  if (stop) expect(written).toContain('12 ? 11 punct');
});

test('pairs quotation marks around one complement without rewriting imported edges', () => {
  const model = conllu([
    ['She', 'she', 'PRON', 'PRP', 2, 'nsubj'], ['said', 'say', 'VERB', 'VBD', 0, 'root'],
    ['“', '“', 'PUNCT', '``', 5, 'punct'], ['I', 'I', 'PRON', 'PRP', 5, 'nsubj'],
    ['agree', 'agree', 'VERB', 'VBP', 2, 'ccomp'], ['.', '.', 'PUNCT', '.', 5, 'punct'],
    ['”', '”', 'PUNCT', "''", 2, 'punct'],
  ]);
  const source = 'She said “I agree.”';
  expect(treeText(drawUdpipeDependency(source, model))).toContain('6 . 5 punct\n7 ” 5 punct');
  expect(treeText(drawConlluDependency(model))).toContain('7 ” 2 punct');
});

test('preserves a valid inverted existential from UDPipe', () => {
  const source = 'Is there any kind of public transport available between noida and greater noida?';
  const model = conllu([
    ['Is', 'be', 'VERB', 'VBZ', 0, 'root'], ['there', 'there', 'PRON', 'EX', 1, 'expl'],
    ['any', 'any', 'DET', 'DT', 4, 'det'], ['kind', 'kind', 'NOUN', 'NN', 1, 'nsubj'],
    ['of', 'of', 'ADP', 'IN', 7, 'case'], ['public', 'public', 'ADJ', 'JJ', 7, 'amod'],
    ['transport', 'transport', 'NOUN', 'NN', 4, 'nmod'], ['available', 'available', 'ADJ', 'JJ', 4, 'amod'],
    ['between', 'between', 'ADP', 'IN', 10, 'case'], ['noida', 'noida', 'PROPN', 'NNP', 8, 'obl'],
    ['and', 'and', 'CCONJ', 'CC', 13, 'cc'], ['greater', 'great', 'ADJ', 'JJR', 13, 'amod'],
    ['noida', 'noida', 'PROPN', 'NNP', 10, 'conj'], ['?', '?', 'PUNCT', '.', 1, 'punct'],
  ]);
  expect(treeText(drawUdpipeDependency(source, model)).split('\n')).toEqual([
    '1 Is 0 root', '2 there 1 expl', '3 any 4 det', '4 kind 1 nsubj', '5 of 7 case', '6 public 7 amod',
    '7 transport 4 nmod', '8 available 4 amod', '9 between 10 case', '10 noida 8 obl', '11 and 13 cc',
    '12 greater 13 amod', '13 noida 10 conj', '14 ? 1 punct',
  ]);
});

test('recovers an overt relative subject misread as the relative head by UDPipe', () => {
  const model = conllu([
    ['The', 'the', 'DET', 'DT', 2, 'det'],
    ['stage', 'stage', 'NOUN', 'NN', 0, 'root'],
    ['on', 'on', 'ADP', 'IN', 4, 'case'],
    ['which', 'which', 'PRON', 'WDT', 6, 'nsubj'],
    ['the', 'the', 'DET', 'DT', 6, 'det'],
    ['children', 'child', 'NOUN', 'NNS', 2, 'acl:relcl'],
    ['danced', 'dance', 'VERB', 'VBN', 6, 'acl'],
    ['collapsed', 'collapse', 'VERB', 'VBN', 7, 'xcomp'],
    ['.', '.', 'PUNCT', '.', 2, 'punct'],
  ]);
  expect(treeText(drawUdpipeDependency('The stage on which the children danced collapsed.', model)).split('\n')).toEqual([
    '1 The 2 det', '2 stage 8 nsubj', '3 on 4 case', '4 which 7 obl', '5 the 6 det',
    '6 children 7 nsubj', '7 danced 2 acl:relcl', '8 collapsed 0 root', '9 . 8 punct',
  ]);
});

test.each([
  [
    'Had the guests already left?',
    [
      ['Had', 'have', 'VERB', 'VBD', 0, 'root'],
      ['the', 'the', 'DET', 'DT', 3, 'det'],
      ['guests', 'guest', 'NOUN', 'NNS', 1, 'obj'],
      ['already', 'already', 'ADV', 'RB', 5, 'advmod'],
      ['left', 'leave', 'VERB', 'VBN', 3, 'acl'],
      ['?', '?', 'PUNCT', '.', 1, 'punct'],
    ],
    ['1 Had 5 aux', '2 the 3 det', '3 guests 5 nsubj', '4 already 5 advmod', '5 left 0 root', '6 ? 5 punct'],
  ],
  [
    'Who has the doctor called?',
    [
      ['Who', 'who', 'PRON', 'WP', 2, 'nsubj'],
      ['has', 'have', 'VERB', 'VBZ', 0, 'root'],
      ['the', 'the', 'DET', 'DT', 4, 'det'],
      ['doctor', 'doctor', 'NOUN', 'NN', 2, 'obj'],
      ['called', 'call', 'VERB', 'VBN', 4, 'acl'],
      ['?', '?', 'PUNCT', '.', 2, 'punct'],
    ],
    ['1 Who 5 obj', '2 has 5 aux', '3 the 4 det', '4 doctor 5 nsubj', '5 called 0 root', '6 ? 5 punct'],
  ],
  [
    'What were the children given?',
    [
      ['What', 'what', 'PRON', 'WP', 0, 'root'],
      ['were', 'be', 'AUX', 'VBD', 1, 'cop'],
      ['the', 'the', 'DET', 'DT', 4, 'det'],
      ['children', 'child', 'NOUN', 'NNS', 1, 'nsubj'],
      ['given', 'give', 'VERB', 'VBN', 4, 'acl'],
      ['?', '?', 'PUNCT', '.', 1, 'punct'],
    ],
    ['1 What 5 obj', '2 were 5 aux:pass', '3 the 4 det', '4 children 5 nsubj:pass', '5 given 0 root', '6 ? 5 punct'],
  ],
  [
    'Which tools were the apprentices given?',
    [
      ['Which', 'which', 'PRON', 'WDT', 2, 'nmod:poss'],
      ['tools', 'tool', 'NOUN', 'NNS', 5, 'nsubj'],
      ['were', 'be', 'AUX', 'VBD', 5, 'cop'],
      ['the', 'the', 'DET', 'DT', 5, 'det'],
      ['apprentices', 'apprentice', 'NOUN', 'NNS', 0, 'root'],
      ['given', 'give', 'VERB', 'VBN', 5, 'acl'],
      ['?', '?', 'PUNCT', '.', 5, 'punct'],
    ],
    ['1 Which 2 det', '2 tools 6 obj', '3 were 6 aux:pass', '4 the 5 det', '5 apprentices 6 nsubj:pass', '6 given 0 root', '7 ? 6 punct'],
  ],
  [
    'Who has the key found yesterday?',
    [
      ['Who', 'who', 'PRON', 'WP', 2, 'nsubj'],
      ['has', 'have', 'VERB', 'VBZ', 0, 'root'],
      ['the', 'the', 'DET', 'DT', 4, 'det'],
      ['key', 'key', 'NOUN', 'NN', 2, 'obj'],
      ['found', 'find', 'VERB', 'VBN', 4, 'acl'],
      ['yesterday', 'yesterday', 'ADV', 'RB', 5, 'advmod'],
      ['?', '?', 'PUNCT', '.', 2, 'punct'],
    ],
    ['1 Who 2 nsubj', '2 has 0 root', '3 the 4 det', '4 key 2 obj', '5 found 4 acl', '6 yesterday 5 advmod', '7 ? 2 punct'],
  ],
] as const)('keeps the licensed analysis of the participle in %s', (source, input, expected) => {
  expect(treeText(drawUdpipeDependency(source, conllu(input))).split('\n')).toEqual(expected);
});

test.each([
  [
    "I'd already left.",
    [
      ['I', 'I', 'PRON', 'PRP', 4, 'nsubj:pass'],
      ["'d", 'would', 'AUX', 'VBD', 4, 'aux:pass'],
      ['already', 'already', 'ADV', 'RB', 4, 'advmod'],
      ['left', 'leave', 'VERB', 'VBN', 0, 'root'],
      ['.', '.', 'PUNCT', '.', 4, 'punct'],
    ],
    ["1 I 4 nsubj", "2 'd 4 aux", '3 already 4 advmod', '4 left 0 root', '5 . 4 punct'],
  ],
  [
    "They'd been warned.",
    [
      ['They', 'they', 'PRON', 'PRP', 4, 'nsubj:pass'],
      ["'d", 'have', 'AUX', 'VBD', 4, 'aux:pass'],
      ['been', 'be', 'AUX', 'VBN', 4, 'aux:pass'],
      ['warned', 'warn', 'VERB', 'VBN', 0, 'root'],
      ['.', '.', 'PUNCT', '.', 4, 'punct'],
    ],
    ["1 They 4 nsubj:pass", "2 'd 4 aux", '3 been 4 aux:pass', '4 warned 0 root', '5 . 4 punct'],
  ],
] as const)('distinguishes contracted had/would from a passive auxiliary in %s', (source, input, expected) => {
  expect(treeText(drawUdpipeDependency(source, conllu(input))).split('\n')).toEqual(expected);
});

// Compare both automatic engines with an unchanged explicit import.
// Full expected trees must match in order. Smaller lists test selected edges.
function checkInferredRoles(source: string, input: readonly UdToken[], expected: readonly string[]) {
  const data = conllu(input);
  const original = input.map(([word, , , , head, role], index) => [index + 1, word, head, role].join(' '));
  expect(treeText(drawConlluDependency(data, source)).split('\n')).toEqual(original);
  for (const engine of ['stanza', 'udpipe'] as const) {
    const actual = treeText(drawInstalledDependency(source, data, engine)).split('\n');
    expect(actual).toHaveLength(input.length);
    expect(actual).toEqual(expected.length === input.length ? expected : expect.arrayContaining([...expected]));
  }
}

test.each([
  [
    'There may be two delays.',
    [
      ['There', 'there', 'PRON', 'EX', 5, 'nsubj'], ['may', 'may', 'AUX', 'MD', 5, 'aux'],
      ['be', 'be', 'AUX', 'VB', 5, 'cop'], ['two', 'two', 'NUM', 'CD', 5, 'nummod'],
      ['delays', 'delay', 'NOUN', 'NNS', 0, 'root'], ['.', '.', 'PUNCT', '.', 5, 'punct'],
    ], ['1 There 3 expl', '2 may 3 aux', '3 be 0 root', '4 two 5 nummod', '5 delays 3 nsubj', '6 . 3 punct'],
  ],
  [
    'I heard there was a delay.',
    [
      ['I', 'I', 'PRON', 'PRP', 2, 'nsubj'], ['heard', 'hear', 'VERB', 'VBD', 0, 'root'],
      ['there', 'there', 'PRON', 'EX', 6, 'expl'], ['was', 'be', 'AUX', 'VBD', 6, 'cop'],
      ['a', 'a', 'DET', 'DT', 6, 'det'], ['delay', 'delay', 'NOUN', 'NN', 2, 'ccomp'],
      ['.', '.', 'PUNCT', '.', 2, 'punct'],
    ], ['2 heard 0 root', '3 there 4 expl', '4 was 2 ccomp', '5 a 6 det', '6 delay 4 nsubj'],
  ],
  [
    'She has not a penny.',
    [
      ['She', 'she', 'PRON', 'PRP', 5, 'nsubj'], ['has', 'have', 'AUX', 'VBZ', 5, 'aux'],
      ['not', 'not', 'PART', 'RB', 5, 'advmod'], ['a', 'a', 'DET', 'DT', 5, 'det'],
      ['penny', 'penny', 'NOUN', 'NN', 0, 'root'], ['.', '.', 'PUNCT', '.', 5, 'punct'],
    ], ['1 She 2 nsubj', '2 has 0 root', '3 not 2 advmod', '4 a 5 det', '5 penny 2 obj', '6 . 2 punct'],
  ],
  [
    'She has been a captain.',
    [
      ['She', 'she', 'PRON', 'PRP', 5, 'nsubj'], ['has', 'have', 'AUX', 'VBZ', 5, 'aux'],
      ['been', 'be', 'AUX', 'VBN', 5, 'cop'], ['a', 'a', 'DET', 'DT', 5, 'det'],
      ['captain', 'captain', 'NOUN', 'NN', 0, 'root'], ['.', '.', 'PUNCT', '.', 5, 'punct'],
    ], ['1 She 5 nsubj', '2 has 5 aux', '3 been 5 cop', '5 captain 0 root'],
  ],
  [
    'When we returned, they cheered.',
    [
      ['When', 'when', 'ADV', 'WRB', 3, 'advmod'], ['we', 'we', 'PRON', 'PRP', 3, 'nsubj'],
      ['returned', 'return', 'VERB', 'VBD', 0, 'root'], [',', ',', 'PUNCT', ',', 6, 'punct'],
      ['they', 'they', 'PRON', 'PRP', 6, 'nsubj'], ['cheered', 'cheer', 'VERB', 'VBD', 3, 'parataxis'],
      ['.', '.', 'PUNCT', '.', 3, 'punct'],
    ], ['1 When 3 advmod', '2 we 3 nsubj', '3 returned 6 advcl', '4 , 3 punct', '5 they 6 nsubj', '6 cheered 0 root', '7 . 6 punct'],
  ],
  [
    'Although we rested they worked.',
    [
      ['Although', 'although', 'SCONJ', 'IN', 3, 'mark'], ['we', 'we', 'PRON', 'PRP', 3, 'nsubj'],
      ['rested', 'rest', 'VERB', 'VBD', 0, 'root'], ['they', 'they', 'PRON', 'PRP', 5, 'nsubj'],
      ['worked', 'work', 'VERB', 'VBD', 3, 'conj'], ['.', '.', 'PUNCT', '.', 3, 'punct'],
    ], ['1 Although 3 mark', '3 rested 5 advcl', '5 worked 0 root'],
  ],
  [
    'That she returned amazed us.',
    [
      ['That', 'that', 'SCONJ', 'IN', 3, 'mark'], ['she', 'she', 'PRON', 'PRP', 3, 'nsubj'],
      ['returned', 'return', 'VERB', 'VBD', 0, 'root'], ['amazed', 'amaze', 'VERB', 'VBD', 3, 'ccomp'],
      ['us', 'we', 'PRON', 'PRP', 4, 'obj'], ['.', '.', 'PUNCT', '.', 3, 'punct'],
    ], ['1 That 3 mark', '2 she 3 nsubj', '3 returned 4 csubj', '4 amazed 0 root', '5 us 4 obj', '6 . 4 punct'],
  ],
  [
    'That she expected, I knew.',
    [
      ['That', 'that', 'PRON', 'DT', 3, 'obj'], ['she', 'she', 'PRON', 'PRP', 3, 'nsubj'],
      ['expected', 'expect', 'VERB', 'VBD', 0, 'root'], [',', ',', 'PUNCT', ',', 6, 'punct'],
      ['I', 'I', 'PRON', 'PRP', 6, 'nsubj'], ['knew', 'know', 'VERB', 'VBD', 3, 'parataxis'],
      ['.', '.', 'PUNCT', '.', 3, 'punct'],
    ], ['1 That 3 obj', '3 expected 0 root', '6 knew 3 parataxis'],
  ],
  [
    'When did they leave and we arrive?',
    [
      ['When', 'when', 'ADV', 'WRB', 4, 'advmod'], ['did', 'do', 'AUX', 'VBD', 4, 'aux'],
      ['they', 'they', 'PRON', 'PRP', 4, 'nsubj'], ['leave', 'leave', 'VERB', 'VB', 0, 'root'],
      ['and', 'and', 'CCONJ', 'CC', 7, 'cc'], ['we', 'we', 'PRON', 'PRP', 7, 'nsubj'],
      ['arrive', 'arrive', 'VERB', 'VB', 4, 'conj'], ['?', '?', 'PUNCT', '.', 4, 'punct'],
    ], ['2 did 4 aux', '4 leave 0 root', '5 and 7 cc', '7 arrive 4 conj'],
  ],
] as const)('checks model predicate boundaries without rewriting an explicit tree for %s', checkInferredRoles);

test.each([
  ['The floor shook, you know, the lamp broke.', [
    ['The', 'the', 'DET', 'DT', 2, 'det'], ['floor', 'floor', 'NOUN', 'NN', 3, 'nsubj'],
    ['shook', 'shake', 'VERB', 'VBD', 0, 'root'], [',', ',', 'PUNCT', ',', 6, 'punct'],
    ['you', 'you', 'PRON', 'PRP', 6, 'nsubj'], ['know', 'know', 'VERB', 'VBP', 3, 'parataxis'],
    [',', ',', 'PUNCT', ',', 10, 'punct'], ['the', 'the', 'DET', 'DT', 9, 'det'],
    ['lamp', 'lamp', 'NOUN', 'NN', 10, 'nsubj'], ['broke', 'break', 'VERB', 'VBD', 3, 'parataxis'],
    ['.', '.', 'PUNCT', '.', 3, 'punct'],
  ], ['4 , 6 punct', '7 , 6 punct']],
  ['Later, after lunch, we returned.', [
    ['Later', 'later', 'ADV', 'RB', 7, 'advmod'], [',', ',', 'PUNCT', ',', 1, 'punct'],
    ['after', 'after', 'ADP', 'IN', 4, 'case'], ['lunch', 'lunch', 'NOUN', 'NN', 7, 'obl'],
    [',', ',', 'PUNCT', ',', 4, 'punct'], ['we', 'we', 'PRON', 'PRP', 7, 'nsubj'],
    ['returned', 'return', 'VERB', 'VBD', 0, 'root'], ['.', '.', 'PUNCT', '.', 7, 'punct'],
  ], ['2 , 1 punct', '5 , 4 punct']],
  ['Ana spoke, Ben listened, and Eva nodded.', [
    ['Ana', 'Ana', 'PROPN', 'NNP', 2, 'nsubj'], ['spoke', 'speak', 'VERB', 'VBD', 0, 'root'],
    [',', ',', 'PUNCT', ',', 5, 'punct'], ['Ben', 'Ben', 'PROPN', 'NNP', 5, 'nsubj'],
    ['listened', 'listen', 'VERB', 'VBD', 2, 'parataxis'], [',', ',', 'PUNCT', ',', 9, 'punct'],
    ['and', 'and', 'CCONJ', 'CC', 9, 'cc'], ['Eva', 'Eva', 'PROPN', 'NNP', 9, 'nsubj'],
    ['nodded', 'nod', 'VERB', 'VBD', 2, 'conj'], ['.', '.', 'PUNCT', '.', 2, 'punct'],
  ], ['3 , 5 punct', '6 , 9 punct']],
  ['I came, I saw, I conquered.', [
    ['I', 'I', 'PRON', 'PRP', 2, 'nsubj'], ['came', 'come', 'VERB', 'VBD', 0, 'root'],
    [',', ',', 'PUNCT', ',', 5, 'punct'], ['I', 'I', 'PRON', 'PRP', 5, 'nsubj'],
    ['saw', 'see', 'VERB', 'VBD', 2, 'parataxis'], [',', ',', 'PUNCT', ',', 8, 'punct'],
    ['I', 'I', 'PRON', 'PRP', 8, 'nsubj'], ['conquered', 'conquer', 'VERB', 'VBD', 2, 'parataxis'],
    ['.', '.', 'PUNCT', '.', 2, 'punct'],
  ], ['3 , 5 punct', '6 , 8 punct']],
  ['We should go, she said, and they agreed.', [
    ['We', 'we', 'PRON', 'PRP', 3, 'nsubj'], ['should', 'should', 'AUX', 'MD', 3, 'aux'],
    ['go', 'go', 'VERB', 'VB', 0, 'root'], [',', ',', 'PUNCT', ',', 6, 'punct'],
    ['she', 'she', 'PRON', 'PRP', 6, 'nsubj'], ['said', 'say', 'VERB', 'VBD', 3, 'parataxis'],
    [',', ',', 'PUNCT', ',', 10, 'punct'], ['and', 'and', 'CCONJ', 'CC', 10, 'cc'],
    ['they', 'they', 'PRON', 'PRP', 10, 'nsubj'], ['agreed', 'agree', 'VERB', 'VBD', 3, 'conj'],
    ['.', '.', 'PUNCT', '.', 3, 'punct'],
  ], ['4 , 6 punct', '7 , 6 punct']],
  ['Jo, our pilot, and Sam left.', [
    ['Jo', 'Jo', 'PROPN', 'NNP', 8, 'nsubj'], [',', ',', 'PUNCT', ',', 4, 'punct'],
    ['our', 'we', 'PRON', 'PRP$', 4, 'nmod:poss'], ['pilot', 'pilot', 'NOUN', 'NN', 1, 'appos'],
    [',', ',', 'PUNCT', ',', 7, 'punct'], ['and', 'and', 'CCONJ', 'CC', 7, 'cc'],
    ['Sam', 'Sam', 'PROPN', 'NNP', 1, 'conj'], ['left', 'leave', 'VERB', 'VBD', 0, 'root'],
    ['.', '.', 'PUNCT', '.', 8, 'punct'],
  ], ['2 , 4 punct', '5 , 4 punct']],
] as const)('distinguishes clause and modifier boundaries from an aside in %s', (source, rows, expected) => {
  const output = conllu(rows);
  const original = rows.map(([word, , , , head, role], index) => [index + 1, word, head, role].join(' '));
  expect(treeText(drawConlluDependency(output, source)).split('\n')).toEqual(original);
  expect(treeText(drawInstalledDependency(source, output, 'stanza')).split('\n')).toEqual(expect.arrayContaining([...expected]));
});

test.each([
  ['They named her Alice', [
    ['They', 'they', 'PRON', 'PRP', 2, 'nsubj'], ['named', 'name', 'VERB', 'VBD', 0, 'root'],
    ['her', 'she', 'PRON', 'PRP', 2, 'obj'], ['Alice', 'Alice', 'PROPN', 'NNP', 2, 'obj'],
  ], ['1 They 2 nsubj', '2 named 0 root', '3 her 2 obj', '4 Alice 2 xcomp']],
  ['What did we call them', [
    ['What', 'what', 'PRON', 'WP', 4, 'obj'], ['did', 'do', 'AUX', 'VBD', 4, 'aux'],
    ['we', 'we', 'PRON', 'PRP', 4, 'nsubj'], ['call', 'call', 'VERB', 'VB', 0, 'root'],
    ['them', 'they', 'PRON', 'PRP', 4, 'obj'],
  ], ['1 What 4 xcomp', '2 did 4 aux', '3 we 4 nsubj', '4 call 0 root', '5 them 4 obj']],
  ['The ship which they called Hope sank', [
    ['The', 'the', 'DET', 'DT', 2, 'det'], ['ship', 'ship', 'NOUN', 'NN', 7, 'nsubj'],
    ['which', 'which', 'PRON', 'WDT', 5, 'obj'], ['they', 'they', 'PRON', 'PRP', 5, 'nsubj'],
    ['called', 'call', 'VERB', 'VBD', 2, 'acl:relcl'], ['Hope', 'Hope', 'PROPN', 'NNP', 5, 'obj'],
    ['sank', 'sink', 'VERB', 'VBD', 0, 'root'],
  ], ['1 The 2 det', '2 ship 7 nsubj', '3 which 5 obj', '4 they 5 nsubj', '5 called 2 acl:relcl', '6 Hope 5 xcomp', '7 sank 0 root']],
  ['I saw what they call proof', [
    ['I', 'i', 'PRON', 'PRP', 2, 'nsubj'], ['saw', 'see', 'VERB', 'VBD', 0, 'root'],
    ['what', 'what', 'PRON', 'WP', 5, 'obj'], ['they', 'they', 'PRON', 'PRP', 5, 'nsubj'],
    ['call', 'call', 'VERB', 'VB', 2, 'ccomp'], ['proof', 'proof', 'NOUN', 'NN', 5, 'obj'],
  ], ['1 I 2 nsubj', '2 saw 0 root', '3 what 5 obj', '4 they 5 nsubj', '5 call 2 ccomp', '6 proof 5 obj']],
  ['They called her a cab', [
    ['They', 'they', 'PRON', 'PRP', 2, 'nsubj'], ['called', 'call', 'VERB', 'VBD', 0, 'root'],
    ['her', 'she', 'PRON', 'PRP', 2, 'iobj'], ['a', 'a', 'DET', 'DT', 5, 'det'],
    ['cab', 'cab', 'NOUN', 'NN', 2, 'obj'],
  ], ['1 They 2 nsubj', '2 called 0 root', '3 her 2 iobj', '4 a 5 det', '5 cab 2 obj']],
  ['We called “mistake” the project that failed', [
    ['We', 'we', 'PRON', 'PRP', 2, 'nsubj'], ['called', 'call', 'VERB', 'VBD', 0, 'root'],
    ['“', '“', 'PUNCT', '``', 4, 'punct'], ['mistake', 'mistake', 'NOUN', 'NN', 2, 'obj'],
    ['”', '”', 'PUNCT', "''", 4, 'punct'], ['the', 'the', 'DET', 'DT', 7, 'det'],
    ['project', 'project', 'NOUN', 'NN', 2, 'obj'], ['that', 'that', 'PRON', 'WDT', 9, 'nsubj'],
    ['failed', 'fail', 'VERB', 'VBD', 7, 'acl:relcl'],
  ], ['1 We 2 nsubj', '2 called 0 root', '3 “ 4 punct', '4 mistake 2 xcomp', '5 ” 4 punct', '6 the 7 det', '7 project 2 obj', '8 that 9 nsubj', '9 failed 7 acl:relcl']],
  ['I call upon them to respond', [
    ['I', 'i', 'PRON', 'PRP', 2, 'nsubj'], ['call', 'call', 'VERB', 'VBP', 0, 'root'],
    ['upon', 'upon', 'ADP', 'IN', 4, 'case'], ['them', 'they', 'PRON', 'PRP', 2, 'obl'],
    ['to', 'to', 'PART', 'TO', 6, 'mark'], ['respond', 'respond', 'VERB', 'VB', 2, 'advcl'],
  ], ['1 I 2 nsubj', '2 call 0 root', '3 upon 4 case', '4 them 2 obl', '5 to 6 mark', '6 respond 2 xcomp']],
  ['They persuaded us to leave', [
    ['They', 'they', 'PRON', 'PRP', 2, 'nsubj'], ['persuaded', 'persuade', 'VERB', 'VBD', 0, 'root'],
    ['us', 'we', 'PRON', 'PRP', 2, 'obj'], ['to', 'to', 'PART', 'TO', 5, 'mark'],
    ['leave', 'leave', 'VERB', 'VB', 2, 'advcl'],
  ], ['1 They 2 nsubj', '2 persuaded 0 root', '3 us 2 obj', '4 to 5 mark', '5 leave 2 xcomp']],
  ['They directed us to leave', [
    ['They', 'they', 'PRON', 'PRP', 2, 'nsubj'], ['directed', 'direct', 'VERB', 'VBD', 0, 'root'],
    ['us', 'we', 'PRON', 'PRP', 2, 'obj'], ['to', 'to', 'PART', 'TO', 5, 'mark'],
    ['leave', 'leave', 'VERB', 'VB', 2, 'advcl'],
  ], ['1 They 2 nsubj', '2 directed 0 root', '3 us 2 obj', '4 to 5 mark', '5 leave 2 xcomp']],
  ['They directed her to her desk to work', [
    ['They', 'they', 'PRON', 'PRP', 2, 'nsubj'], ['directed', 'direct', 'VERB', 'VBD', 0, 'root'],
    ['her', 'she', 'PRON', 'PRP', 2, 'obj'], ['to', 'to', 'ADP', 'IN', 6, 'case'],
    ['her', 'she', 'PRON', 'PRP$', 6, 'nmod:poss'], ['desk', 'desk', 'NOUN', 'NN', 2, 'obl'],
    ['to', 'to', 'PART', 'TO', 8, 'mark'], ['work', 'work', 'VERB', 'VB', 2, 'advcl'],
  ], ['1 They 2 nsubj', '2 directed 0 root', '3 her 2 obj', '4 to 6 case', '5 her 6 nmod:poss', '6 desk 2 obl', '7 to 8 mark', '8 work 2 advcl']],
  ['We used chalk to mark the path', [
    ['We', 'we', 'PRON', 'PRP', 2, 'nsubj'], ['used', 'use', 'VERB', 'VBD', 0, 'root'],
    ['chalk', 'chalk', 'NOUN', 'NN', 2, 'obj'], ['to', 'to', 'PART', 'TO', 5, 'mark'],
    ['mark', 'mark', 'VERB', 'VB', 2, 'advcl'], ['the', 'the', 'DET', 'DT', 7, 'det'],
    ['path', 'path', 'NOUN', 'NN', 5, 'obj'],
  ], ['1 We 2 nsubj', '2 used 0 root', '3 chalk 2 obj', '4 to 5 mark', '5 mark 2 advcl', '6 the 7 det', '7 path 5 obj']],
  ['They called to apologize', [
    ['They', 'they', 'PRON', 'PRP', 2, 'nsubj'], ['called', 'call', 'VERB', 'VBD', 0, 'root'],
    ['to', 'to', 'PART', 'TO', 4, 'mark'], ['apologize', 'apologize', 'VERB', 'VB', 2, 'advcl'],
  ], ['1 They 2 nsubj', '2 called 0 root', '3 to 4 mark', '4 apologize 2 advcl']],
  ['We hope to travel', [
    ['We', 'we', 'PRON', 'PRP', 2, 'nsubj'], ['hope', 'hope', 'VERB', 'VBP', 0, 'root'],
    ['to', 'to', 'PART', 'TO', 4, 'mark'], ['travel', 'travel', 'VERB', 'VB', 2, 'advcl'],
  ], ['1 We 2 nsubj', '2 hope 0 root', '3 to 4 mark', '4 travel 2 xcomp']],
  ['This is the book that students read', [
    ['This', 'this', 'PRON', 'PRP', 4, 'nsubj'], ['is', 'be', 'AUX', 'VBZ', 4, 'cop'],
    ['the', 'the', 'DET', 'DT', 4, 'det'], ['book', 'book', 'NOUN', 'NN', 0, 'root'],
    ['that', 'that', 'SCONJ', 'IN', 7, 'mark'], ['students', 'student', 'NOUN', 'NNS', 7, 'nsubj'],
    ['read', 'read', 'VERB', 'VBP', 4, 'csubj'],
  ], ['1 This 4 nsubj', '2 is 4 cop', '3 the 4 det', '4 book 0 root', '5 that 7 obj', '6 students 7 nsubj', '7 read 4 acl:relcl']],
  ['This is the claim that birds migrate', [
    ['This', 'this', 'PRON', 'PRP', 4, 'nsubj'], ['is', 'be', 'AUX', 'VBZ', 4, 'cop'],
    ['the', 'the', 'DET', 'DT', 4, 'det'], ['claim', 'claim', 'NOUN', 'NN', 0, 'root'],
    ['that', 'that', 'SCONJ', 'IN', 7, 'mark'], ['birds', 'birds', 'NOUN', 'NNS', 7, 'nsubj'],
    ['migrate', 'migrate', 'VERB', 'VBP', 4, 'csubj'],
  ], ['1 This 4 nsubj', '2 is 4 cop', '3 the 4 det', '4 claim 0 root', '5 that 7 mark', '6 birds 7 nsubj', '7 migrate 4 csubj']],
  ['It is a pity that birds left', [
    ['It', 'it', 'PRON', 'PRP', 4, 'expl'], ['is', 'be', 'AUX', 'VBZ', 4, 'cop'],
    ['a', 'a', 'DET', 'DT', 4, 'det'], ['pity', 'pity', 'NOUN', 'NN', 0, 'root'],
    ['that', 'that', 'SCONJ', 'IN', 7, 'mark'], ['birds', 'birds', 'NOUN', 'NNS', 7, 'nsubj'],
    ['left', 'leave', 'VERB', 'VBD', 4, 'csubj'],
  ], ['1 It 4 expl', '2 is 4 cop', '3 a 4 det', '4 pity 0 root', '5 that 7 mark', '6 birds 7 nsubj', '7 left 4 csubj']],
  ['It is time for adults to act', [
    ['It', 'it', 'PRON', 'PRP', 3, 'nsubj'], ['is', 'be', 'AUX', 'VBZ', 3, 'cop'],
    ['time', 'time', 'NOUN', 'NN', 0, 'root'], ['for', 'for', 'ADP', 'IN', 5, 'case'],
    ['adults', 'adult', 'NOUN', 'NNS', 3, 'nmod'], ['to', 'to', 'PART', 'TO', 7, 'mark'],
    ['act', 'act', 'VERB', 'VB', 3, 'csubj'],
  ], ['1 It 3 nsubj', '2 is 3 cop', '3 time 0 root', '4 for 5 case', '5 adults 3 nmod', '6 to 7 mark', '7 act 3 acl']],
  ['The result shocked them: the plane disappeared', [
    ['The', 'the', 'DET', 'DT', 2, 'det'], ['result', 'result', 'NOUN', 'NN', 3, 'nsubj'],
    ['shocked', 'shock', 'VERB', 'VBD', 0, 'root'], ['them', 'they', 'PRON', 'PRP', 3, 'obj'],
    [':', ':', 'PUNCT', ':', 8, 'punct'], ['the', 'the', 'DET', 'DT', 7, 'det'],
    ['plane', 'plane', 'NOUN', 'NN', 8, 'nsubj'], ['disappeared', 'disappear', 'VERB', 'VBD', 3, 'ccomp'],
  ], ['1 The 2 det', '2 result 3 nsubj', '3 shocked 0 root', '4 them 3 obj', '5 : 8 punct', '6 the 7 det', '7 plane 8 nsubj', '8 disappeared 3 parataxis']],
  ['I told her: the plane disappeared', [
    ['I', 'i', 'PRON', 'PRP', 2, 'nsubj'], ['told', 'tell', 'VERB', 'VBD', 0, 'root'],
    ['her', 'she', 'PRON', 'PRP', 2, 'iobj'], [':', ':', 'PUNCT', ':', 7, 'punct'],
    ['the', 'the', 'DET', 'DT', 6, 'det'], ['plane', 'plane', 'NOUN', 'NN', 7, 'nsubj'],
    ['disappeared', 'disappear', 'VERB', 'VBD', 2, 'ccomp'],
  ], ['1 I 2 nsubj', '2 told 0 root', '3 her 2 iobj', '4 : 7 punct', '5 the 6 det', '6 plane 7 nsubj', '7 disappeared 2 ccomp']],
  ['It is green: the paint dried', [
    ['It', 'it', 'PRON', 'PRP', 3, 'expl'], ['is', 'be', 'AUX', 'VBZ', 3, 'cop'],
    ['green', 'green', 'ADJ', 'JJ', 0, 'root'], [':', ':', 'PUNCT', ':', 7, 'punct'],
    ['the', 'the', 'DET', 'DT', 6, 'det'], ['paint', 'paint', 'NOUN', 'NN', 7, 'nsubj'],
    ['dried', 'dry', 'VERB', 'VBD', 3, 'csubj'],
  ], ['1 It 3 nsubj', '2 is 3 cop', '3 green 0 root', '4 : 7 punct', '5 the 6 det', '6 paint 7 nsubj', '7 dried 3 parataxis']],
  ['It is clear that she left', [
    ['It', 'it', 'PRON', 'PRP', 3, 'expl'], ['is', 'be', 'AUX', 'VBZ', 3, 'cop'],
    ['clear', 'clear', 'ADJ', 'JJ', 0, 'root'], ['that', 'that', 'SCONJ', 'IN', 6, 'mark'],
    ['she', 'she', 'PRON', 'PRP', 6, 'nsubj'], ['left', 'leave', 'VERB', 'VBD', 3, 'advcl'],
  ], ['1 It 3 expl', '2 is 3 cop', '3 clear 0 root', '4 that 6 mark', '5 she 6 nsubj', '6 left 3 csubj']],
  ['It is so clear that she left', [
    ['It', 'it', 'PRON', 'PRP', 4, 'expl'], ['is', 'be', 'AUX', 'VBZ', 4, 'cop'],
    ['so', 'so', 'ADV', 'RB', 4, 'advmod'], ['clear', 'clear', 'ADJ', 'JJ', 0, 'root'],
    ['that', 'that', 'SCONJ', 'IN', 7, 'mark'], ['she', 'she', 'PRON', 'PRP', 7, 'nsubj'],
    ['left', 'leave', 'VERB', 'VBD', 4, 'advcl'],
  ], ['1 It 4 expl', '2 is 4 cop', '3 so 4 advmod', '4 clear 0 root', '5 that 7 mark', '6 she 7 nsubj', '7 left 4 advcl']],
  ['Reading books helps children', [
    ['Reading', 'read', 'VERB', 'VBG', 3, 'advcl'], ['books', 'book', 'NOUN', 'NNS', 1, 'obj'],
    ['helps', 'help', 'VERB', 'VBZ', 0, 'root'], ['children', 'children', 'NOUN', 'NNS', 3, 'obj'],
  ], ['1 Reading 3 csubj', '2 books 1 obj', '3 helps 0 root', '4 children 3 obj']],
  ['Reading books, she relaxed', [
    ['Reading', 'read', 'VERB', 'VBG', 5, 'advcl'], ['books', 'book', 'NOUN', 'NNS', 1, 'obj'],
    [',', ',', 'PUNCT', ',', 1, 'punct'], ['she', 'she', 'PRON', 'PRP', 5, 'nsubj'],
    ['relaxed', 'relax', 'VERB', 'VBD', 0, 'root'],
  ], ['1 Reading 5 advcl', '2 books 1 obj', '3 , 1 punct', '4 she 5 nsubj', '5 relaxed 0 root']],
  ['Writing and sharing stories takes courage', [
    ['Writing', 'writing', 'NOUN', 'NN', 5, 'nsubj'], ['and', 'and', 'CCONJ', 'CC', 3, 'cc'],
    ['sharing', 'share', 'VERB', 'VBG', 1, 'conj'], ['stories', 'story', 'NOUN', 'NNS', 3, 'obj'],
    ['takes', 'take', 'VERB', 'VBZ', 0, 'root'], ['courage', 'courage', 'NOUN', 'NN', 5, 'obj'],
  ], ['1 Writing 5 csubj', '2 and 3 cc', '3 sharing 1 conj', '4 stories 3 obj', '5 takes 0 root', '6 courage 5 obj']],
  ['Keep the boxes sealed', [
    ['Keep', 'keep', 'VERB', 'VB', 0, 'root'], ['the', 'the', 'DET', 'DT', 3, 'det'],
    ['boxes', 'box', 'NOUN', 'NNS', 1, 'obj'], ['sealed', 'seal', 'VERB', 'VBN', 3, 'acl'],
  ], ['1 Keep 0 root', '2 the 3 det', '3 boxes 1 obj', '4 sealed 1 xcomp']],
  ['Keep the boxes packed by Sam', [
    ['Keep', 'keep', 'VERB', 'VB', 0, 'root'], ['the', 'the', 'DET', 'DT', 3, 'det'],
    ['boxes', 'box', 'NOUN', 'NNS', 1, 'obj'], ['packed', 'pack', 'VERB', 'VBN', 3, 'acl'],
    ['by', 'by', 'ADP', 'IN', 6, 'case'], ['Sam', 'Sam', 'PROPN', 'NNP', 4, 'obl:agent'],
  ], ['1 Keep 0 root', '2 the 3 det', '3 boxes 1 obj', '4 packed 3 acl', '5 by 6 case', '6 Sam 4 obl:agent']],
  ['I kept the books published last month', [
    ['I', 'i', 'PRON', 'PRP', 2, 'nsubj'], ['kept', 'keep', 'VERB', 'VBD', 0, 'root'],
    ['the', 'the', 'DET', 'DT', 4, 'det'], ['books', 'book', 'NOUN', 'NNS', 2, 'obj'],
    ['published', 'publish', 'VERB', 'VBN', 4, 'acl'], ['last', 'last', 'ADJ', 'JJ', 7, 'amod'],
    ['month', 'month', 'NOUN', 'NN', 5, 'obl:unmarked'],
  ], ['1 I 2 nsubj', '2 kept 0 root', '3 the 4 det', '4 books 2 obj', '5 published 4 acl', '6 last 7 amod', '7 month 5 obl:unmarked']],
] as const)('recovers selected arguments while preserving explicit input in %s', checkInferredRoles);

test.each([
  ['They climbed to reach shelter', [
    ['They', 'they', 'PRON', 'PRP', 2, 'nsubj'], ['climbed', 'climb', 'VERB', 'VBD', 0, 'root'],
    ['to', 'to', 'PART', 'TO', 4, 'mark'], ['reach', 'reach', 'VERB', 'VB', 2, 'xcomp'],
    ['shelter', 'shelter', 'NOUN', 'NN', 4, 'obj'],
  ], ['1 They 2 nsubj', '2 climbed 0 root', '3 to 4 mark', '4 reach 2 advcl', '5 shelter 4 obj']],
  ['They were contacted to explain delays', [
    ['They', 'they', 'PRON', 'PRP', 3, 'nsubj:pass'], ['were', 'be', 'AUX', 'VBD', 3, 'aux:pass'],
    ['contacted', 'contact', 'VERB', 'VBN', 0, 'root'], ['to', 'to', 'PART', 'TO', 5, 'mark'],
    ['explain', 'explain', 'VERB', 'VB', 3, 'xcomp'], ['delays', 'delay', 'NOUN', 'NNS', 5, 'obj'],
  ], ['1 They 3 nsubj:pass', '2 were 3 aux:pass', '3 contacted 0 root', '4 to 5 mark', '5 explain 3 advcl', '6 delays 5 obj']],
  ['She tried to reach shelter', [
    ['She', 'she', 'PRON', 'PRP', 2, 'nsubj'], ['tried', 'try', 'VERB', 'VBD', 0, 'root'],
    ['to', 'to', 'PART', 'TO', 4, 'mark'], ['reach', 'reach', 'VERB', 'VB', 2, 'xcomp'],
    ['shelter', 'shelter', 'NOUN', 'NN', 4, 'obj'],
  ], ['1 She 2 nsubj', '2 tried 0 root', '3 to 4 mark', '4 reach 2 xcomp', '5 shelter 4 obj']],
  ['She was driven to seek advice', [
    ['She', 'she', 'PRON', 'PRP', 3, 'nsubj:pass'], ['was', 'be', 'AUX', 'VBD', 3, 'aux:pass'],
    ['driven', 'drive', 'VERB', 'VBN', 0, 'root'], ['to', 'to', 'PART', 'TO', 5, 'mark'],
    ['seek', 'seek', 'VERB', 'VB', 3, 'xcomp'], ['advice', 'advice', 'NOUN', 'NN', 5, 'obj'],
  ], ['1 She 3 nsubj:pass', '2 was 3 aux:pass', '3 driven 0 root', '4 to 5 mark', '5 seek 3 xcomp', '6 advice 5 obj']],
  ['They drove him to seek advice', [
    ['They', 'they', 'PRON', 'PRP', 2, 'nsubj'], ['drove', 'drive', 'VERB', 'VBD', 0, 'root'],
    ['him', 'he', 'PRON', 'PRP', 2, 'obj'], ['to', 'to', 'PART', 'TO', 5, 'mark'],
    ['seek', 'seek', 'VERB', 'VB', 2, 'xcomp'], ['advice', 'advice', 'NOUN', 'NN', 5, 'obj'],
  ], ['1 They 2 nsubj', '2 drove 0 root', '3 him 2 obj', '4 to 5 mark', '5 seek 2 xcomp', '6 advice 5 obj']],
  ['They came in carrying books', [
    ['They', 'they', 'PRON', 'PRP', 2, 'nsubj'], ['came', 'come', 'VERB', 'VBD', 0, 'root'],
    ['in', 'in', 'ADP', 'RP', 2, 'compound:prt'], ['carrying', 'carry', 'VERB', 'VBG', 2, 'xcomp'],
    ['books', 'book', 'NOUN', 'NNS', 4, 'obj'],
  ], ['1 They 2 nsubj', '2 came 0 root', '3 in 2 compound:prt', '4 carrying 2 advcl', '5 books 4 obj']],
  ['They went on reading books', [
    ['They', 'they', 'PRON', 'PRP', 2, 'nsubj'], ['went', 'go', 'VERB', 'VBD', 0, 'root'],
    ['on', 'on', 'ADP', 'RP', 2, 'compound:prt'], ['reading', 'read', 'VERB', 'VBG', 2, 'xcomp'],
    ['books', 'book', 'NOUN', 'NNS', 4, 'obj'],
  ], ['1 They 2 nsubj', '2 went 0 root', '3 on 2 compound:prt', '4 reading 2 xcomp', '5 books 4 obj']],
] as const)('distinguishes purpose and accompanying action from selected complements in %s', checkInferredRoles);

test.each([
  ['The coach encouraged players to rest', [
    ['The', 'the', 'DET', 'DT', 2, 'det'], ['coach', 'coach', 'NOUN', 'NN', 3, 'nsubj'],
    ['encouraged', 'encourage', 'VERB', 'VBD', 0, 'root'], ['players', 'player', 'NOUN', 'NNS', 3, 'iobj'],
    ['to', 'to', 'PART', 'TO', 6, 'mark'], ['rest', 'rest', 'VERB', 'VB', 3, 'xcomp'],
  ], ['1 The 2 det', '2 coach 3 nsubj', '3 encouraged 0 root', '4 players 3 obj', '5 to 6 mark', '6 rest 3 xcomp']],
  ['The grant allows Finn to travel', [
    ['The', 'the', 'DET', 'DT', 2, 'det'], ['grant', 'grant', 'NOUN', 'NN', 3, 'nsubj'],
    ['allows', 'allow', 'VERB', 'VBZ', 0, 'root'], ['Finn', 'Finn', 'PROPN', 'NNP', 3, 'iobj'],
    ['to', 'to', 'PART', 'TO', 6, 'mark'], ['travel', 'travel', 'VERB', 'VB', 3, 'xcomp'],
  ], ['1 The 2 det', '2 grant 3 nsubj', '3 allows 0 root', '4 Finn 3 obj', '5 to 6 mark', '6 travel 3 xcomp']],
  ['She told them to go', [
    ['She', 'she', 'PRON', 'PRP', 2, 'nsubj'], ['told', 'tell', 'VERB', 'VBD', 0, 'root'],
    ['them', 'they', 'PRON', 'PRP', 2, 'iobj'], ['to', 'to', 'PART', 'TO', 5, 'mark'],
    ['go', 'go', 'VERB', 'VB', 2, 'xcomp'],
  ], ['1 She 2 nsubj', '2 told 0 root', '3 them 2 iobj', '4 to 5 mark', '5 go 2 xcomp']],
  ['They asked us whether he left', [
    ['They', 'they', 'PRON', 'PRP', 2, 'nsubj'], ['asked', 'ask', 'VERB', 'VBD', 0, 'root'],
    ['us', 'we', 'PRON', 'PRP', 2, 'iobj'], ['whether', 'whether', 'SCONJ', 'IN', 6, 'mark'],
    ['he', 'he', 'PRON', 'PRP', 6, 'nsubj'], ['left', 'leave', 'VERB', 'VBD', 2, 'ccomp'],
  ], ['1 They 2 nsubj', '2 asked 0 root', '3 us 2 iobj', '4 whether 6 mark', '5 he 6 nsubj', '6 left 2 ccomp']],
  ['They gave me a book', [
    ['They', 'they', 'PRON', 'PRP', 2, 'nsubj'], ['gave', 'give', 'VERB', 'VBD', 0, 'root'],
    ['me', 'I', 'PRON', 'PRP', 2, 'iobj'], ['a', 'a', 'DET', 'DT', 5, 'det'],
    ['book', 'book', 'NOUN', 'NN', 2, 'obj'],
  ], ['1 They 2 nsubj', '2 gave 0 root', '3 me 2 iobj', '4 a 5 det', '5 book 2 obj']],
  ['I saw the plan that allows them to swim', [
    ['I', 'i', 'PRON', 'PRP', 2, 'nsubj'], ['saw', 'see', 'VERB', 'VBD', 0, 'root'],
    ['the', 'the', 'DET', 'DT', 4, 'det'], ['plan', 'plan', 'NOUN', 'NN', 2, 'obj'],
    ['that', 'that', 'PRON', 'WDT', 6, 'nsubj'], ['allows', 'allow', 'VERB', 'VBZ', 4, 'acl:relcl'],
    ['them', 'they', 'PRON', 'PRP', 6, 'iobj'], ['to', 'to', 'PART', 'TO', 9, 'mark'],
    ['swim', 'swim', 'VERB', 'VB', 6, 'xcomp'],
  ], ['1 I 2 nsubj', '2 saw 0 root', '3 the 4 det', '4 plan 2 obj', '5 that 6 nsubj', '6 allows 4 acl:relcl', '7 them 6 iobj', '8 to 9 mark', '9 swim 6 xcomp']],
  ['They decided to urge us to act', [
    ['They', 'they', 'PRON', 'PRP', 2, 'nsubj'], ['decided', 'decide', 'VERB', 'VBD', 0, 'root'],
    ['to', 'to', 'PART', 'TO', 4, 'mark'], ['urge', 'urge', 'VERB', 'VB', 2, 'xcomp'],
    ['us', 'we', 'PRON', 'PRP', 4, 'iobj'], ['to', 'to', 'PART', 'TO', 7, 'mark'],
    ['act', 'act', 'VERB', 'VB', 4, 'xcomp'],
  ], ['1 They 2 nsubj', '2 decided 0 root', '3 to 4 mark', '4 urge 2 xcomp', '5 us 4 iobj', '6 to 7 mark', '7 act 4 xcomp']],
] as const)('checks direct controllers and intact recipients in %s', checkInferredRoles);

test.each([
  ['Prices rise weekly', [
    ['Prices', 'price', 'NOUN', 'NNS', 2, 'nsubj'], ['rise', 'rise', 'VERB', 'VBP', 0, 'root'],
    ['weekly', 'weekly', 'ADJ', 'JJ', 2, 'obj'],
  ], ['1 Prices 2 nsubj', '2 rise 0 root', '3 weekly 2 advmod']],
  ['Sales change yearly', [
    ['Sales', 'sale', 'NOUN', 'NNS', 2, 'nsubj'], ['change', 'change', 'VERB', 'VBP', 0, 'root'],
    ['yearly', 'yearly', 'ADJ', 'JJ', 2, 'obj'],
  ], ['1 Sales 2 nsubj', '2 change 0 root', '3 yearly 2 advmod']],
  ['We bought the weekly', [
    ['We', 'we', 'PRON', 'PRP', 2, 'nsubj'], ['bought', 'buy', 'VERB', 'VBD', 0, 'root'],
    ['the', 'the', 'DET', 'DT', 4, 'det'], ['weekly', 'weekly', 'ADJ', 'JJ', 2, 'obj'],
  ], ['1 We 2 nsubj', '2 bought 0 root', '3 the 4 det', '4 weekly 2 obj']],
  ['She used us three times', [
    ['She', 'she', 'PRON', 'PRP', 2, 'nsubj'], ['used', 'use', 'VERB', 'VBD', 0, 'root'],
    ['us', 'we', 'PRON', 'PRP', 2, 'iobj'], ['three', 'three', 'NUM', 'CD', 5, 'nummod'],
    ['times', 'time', 'NOUN', 'NNS', 2, 'obl:unmarked'],
  ], ['1 She 2 nsubj', '2 used 0 root', '3 us 2 obj', '4 three 5 nummod', '5 times 2 obl:unmarked']],
  ['We checked them last time', [
    ['We', 'we', 'PRON', 'PRP', 2, 'nsubj'], ['checked', 'check', 'VERB', 'VBD', 0, 'root'],
    ['them', 'they', 'PRON', 'PRP', 2, 'iobj'], ['last', 'last', 'ADJ', 'JJ', 5, 'amod'],
    ['time', 'time', 'NOUN', 'NN', 2, 'obl:unmarked'],
  ], ['1 We 2 nsubj', '2 checked 0 root', '3 them 2 obj', '4 last 5 amod', '5 time 2 obl:unmarked']],
  ['They told us three times', [
    ['They', 'they', 'PRON', 'PRP', 2, 'nsubj'], ['told', 'tell', 'VERB', 'VBD', 0, 'root'],
    ['us', 'we', 'PRON', 'PRP', 2, 'iobj'], ['three', 'three', 'NUM', 'CD', 5, 'nummod'],
    ['times', 'time', 'NOUN', 'NNS', 2, 'obl:unmarked'],
  ], ['1 They 2 nsubj', '2 told 0 root', '3 us 2 iobj', '4 three 5 nummod', '5 times 2 obl:unmarked']],
  ['She gave him three days', [
    ['She', 'she', 'PRON', 'PRP', 2, 'nsubj'], ['gave', 'give', 'VERB', 'VBD', 0, 'root'],
    ['him', 'he', 'PRON', 'PRP', 2, 'iobj'], ['three', 'three', 'NUM', 'CD', 5, 'nummod'],
    ['days', 'day', 'NOUN', 'NNS', 2, 'obj'],
  ], ['1 She 2 nsubj', '2 gave 0 root', '3 him 2 iobj', '4 three 5 nummod', '5 days 2 obj']],
] as const)('keeps temporal adjuncts and argument slots distinct in %s', checkInferredRoles);

test.each([
  ['It aims to help', [
    ['It', 'it', 'PRON', 'PRP', 2, 'expl'], ['aims', 'aim', 'VERB', 'VBZ', 0, 'root'],
    ['to', 'to', 'PART', 'TO', 4, 'mark'], ['help', 'help', 'VERB', 'VB', 2, 'xcomp'],
  ], ['1 It 2 nsubj', '4 help 2 xcomp']],
  ['It began to rain', [
    ['It', 'it', 'PRON', 'PRP', 2, 'expl'], ['began', 'begin', 'VERB', 'VBD', 0, 'root'],
    ['to', 'to', 'PART', 'TO', 4, 'mark'], ['rain', 'rain', 'VERB', 'VB', 2, 'xcomp'],
  ], ['1 It 2 expl', '4 rain 2 xcomp']],
  ['It looks like a kite', [
    ['It', 'it', 'PRON', 'PRP', 2, 'expl'], ['looks', 'look', 'VERB', 'VBZ', 0, 'root'],
    ['like', 'like', 'ADP', 'IN', 5, 'case'], ['a', 'a', 'DET', 'DT', 5, 'det'],
    ['kite', 'kite', 'NOUN', 'NN', 2, 'obl'],
  ], ['1 It 2 nsubj']],
  ['It was a parcel sent yesterday', [
    ['It', 'it', 'PRON', 'PRP', 4, 'expl'], ['was', 'be', 'AUX', 'VBD', 4, 'cop'],
    ['a', 'a', 'DET', 'DT', 4, 'det'], ['parcel', 'parcel', 'NOUN', 'NN', 0, 'root'],
    ['sent', 'send', 'VERB', 'VBN', 4, 'acl'], ['yesterday', 'yesterday', 'NOUN', 'NN', 5, 'obl:unmarked'],
  ], ['1 It 4 nsubj', '5 sent 4 acl']],
  ['It was Kim who spoke', [
    ['It', 'it', 'PRON', 'PRP', 3, 'expl'], ['was', 'be', 'AUX', 'VBD', 3, 'cop'],
    ['Kim', 'Kim', 'PROPN', 'NNP', 0, 'root'], ['who', 'who', 'PRON', 'WP', 5, 'nsubj'],
    ['spoke', 'speak', 'VERB', 'VBD', 3, 'advcl:relcl'],
  ], ['1 It 3 expl', '5 spoke 3 advcl:relcl']],
  ['Ada, a pilot, left', [
    ['Ada', 'Ada', 'PROPN', 'NNP', 6, 'nsubj'], [',', ',', 'PUNCT', ',', 4, 'punct'],
    ['a', 'a', 'DET', 'DT', 4, 'det'], ['pilot', 'pilot', 'NOUN', 'NN', 6, 'nsubj'],
    [',', ',', 'PUNCT', ',', 4, 'punct'], ['left', 'leave', 'VERB', 'VBD', 0, 'root'],
  ], ['1 Ada 6 nsubj', '4 pilot 1 appos']],
  ['The bell, it rang', [
    ['The', 'the', 'DET', 'DT', 2, 'det'], ['bell', 'bell', 'NOUN', 'NN', 5, 'nsubj'],
    [',', ',', 'PUNCT', ',', 2, 'punct'], ['it', 'it', 'PRON', 'PRP', 5, 'nsubj'],
    ['rang', 'ring', 'VERB', 'VBD', 0, 'root'],
  ], ['2 bell 5 dislocated', '4 it 5 nsubj']],
  ['Kim and I, we stayed', [
    ['Kim', 'Kim', 'PROPN', 'NNP', 6, 'nsubj'], ['and', 'and', 'CCONJ', 'CC', 3, 'cc'],
    ['I', 'I', 'PRON', 'PRP', 1, 'conj'], [',', ',', 'PUNCT', ',', 1, 'punct'],
    ['we', 'we', 'PRON', 'PRP', 6, 'nsubj'], ['stayed', 'stay', 'VERB', 'VBD', 0, 'root'],
  ], ['1 Kim 6 dislocated', '5 we 6 nsubj']],
  ['Doctor, I agree', [
    ['Doctor', 'doctor', 'NOUN', 'NN', 4, 'nsubj'], [',', ',', 'PUNCT', ',', 1, 'punct'],
    ['I', 'I', 'PRON', 'PRP', 4, 'nsubj'], ['agree', 'agree', 'VERB', 'VBP', 0, 'root'],
  ], ['1 Doctor 4 vocative', '3 I 4 nsubj']],
  ['The doctor, I agree', [
    ['The', 'the', 'DET', 'DT', 2, 'det'], ['doctor', 'doctor', 'NOUN', 'NN', 5, 'nsubj:outer'],
    [',', ',', 'PUNCT', ',', 2, 'punct'], ['I', 'I', 'PRON', 'PRP', 5, 'nsubj'],
    ['agree', 'agree', 'VERB', 'VBP', 0, 'root'],
  ], ['2 doctor 5 nsubj:outer', '4 I 5 nsubj']],
] as const)('separates referential, displaced and dummy subjects in %s', checkInferredRoles);

test.each([
  ['signed', 'Mia', 'PROPN', 'nsubj:pass', 'aux:pass', 'obl:agent'],
  ['painted', 'him', 'PRON', 'nsubj:pass', 'aux:pass', 'obl:agent'],
  ['closed', 'noon', 'NOUN', 'nsubj', 'cop', 'obl'],
  ['closed', 'Friday', 'PROPN', 'nsubj', 'cop', 'obl'],
  ['red', 'design', 'NOUN', 'nsubj', 'cop', 'obl'],
] as const)('checks agent and participle evidence for %s by %s', (word, agent, pos, subject, aux, oblique) => {
  checkInferredRoles('It was ' + word + ' by ' + agent, [
    ['It', 'it', 'PRON', 'PRP', 3, 'nsubj'], ['was', 'be', 'AUX', 'VBD', 3, 'cop'],
    [word, word, 'ADJ', 'JJ', 0, 'root'], ['by', 'by', 'ADP', 'IN', 5, 'case'],
    [agent, agent, pos, pos === 'PROPN' ? 'NNP' : pos === 'PRON' ? 'PRP' : 'NN', 3, 'obl'],
  ], ['1 It 3 ' + subject, '2 was 3 ' + aux, '5 ' + agent + ' 3 ' + oblique]);
});

test.each([
  ['found', 'find', 'open', 'xcomp'], ['declared', 'declare', 'safe', 'xcomp'],
  ['found', 'find', 'late', 'advmod'], ['found', 'find', 'easily', 'advmod'],
  ['moved', 'move', 'quickly', 'advmod'],
] as const)('distinguishes secondary predicates from adverbs after passive %s %s', (word, lemma, manner, role) => {
  checkInferredRoles('It was ' + word + ' ' + manner, [
    ['It', 'it', 'PRON', 'PRP', 3, 'nsubj:pass'], ['was', 'be', 'AUX', 'VBD', 3, 'aux:pass'],
    [word, lemma, 'VERB', 'VBN', 0, 'root'], [manner, manner, 'ADV', 'RB', 3, 'advmod'],
  ], ['4 ' + manner + ' 3 ' + role]);
});

test.each([
  ['She told us, “They stayed.”', [
    ['She', 'she', 'PRON', 'PRP', 2, 'nsubj'], ['told', 'tell', 'VERB', 'VBD', 0, 'root'],
    ['us', 'we', 'PRON', 'PRP', 2, 'iobj'], [',', ',', 'PUNCT', ',', 7, 'punct'],
    ['“', '“', 'PUNCT', '\x60\x60', 7, 'punct'], ['They', 'they', 'PRON', 'PRP', 7, 'nsubj'],
    ['stayed', 'stay', 'VERB', 'VBD', 2, 'parataxis'], ['.', '.', 'PUNCT', '.', 7, 'punct'],
    ['”', '”', 'PUNCT', "''", 7, 'punct'],
  ], ['3 us 2 iobj', '7 stayed 2 ccomp', '8 . 7 punct']],
  ['We were thinking, this seems fair', [
    ['We', 'we', 'PRON', 'PRP', 3, 'nsubj'], ['were', 'be', 'AUX', 'VBD', 3, 'aux'],
    ['thinking', 'think', 'VERB', 'VBG', 0, 'root'], [',', ',', 'PUNCT', ',', 6, 'punct'],
    ['this', 'this', 'PRON', 'DT', 6, 'nsubj'], ['seems', 'seem', 'VERB', 'VBZ', 3, 'parataxis'],
    ['fair', 'fair', 'ADJ', 'JJ', 6, 'xcomp'],
  ], ['6 seems 3 ccomp']],
  ['We were reading, they were writing', [
    ['We', 'we', 'PRON', 'PRP', 3, 'nsubj'], ['were', 'be', 'AUX', 'VBD', 3, 'aux'],
    ['reading', 'read', 'VERB', 'VBG', 0, 'root'], [',', ',', 'PUNCT', ',', 7, 'punct'],
    ['they', 'they', 'PRON', 'PRP', 7, 'nsubj'], ['were', 'be', 'AUX', 'VBD', 7, 'aux'],
    ['writing', 'write', 'VERB', 'VBG', 3, 'parataxis'],
  ], ['7 writing 3 parataxis']],
  ['It is certain: they will return', [
    ['It', 'it', 'PRON', 'PRP', 3, 'expl'], ['is', 'be', 'AUX', 'VBZ', 3, 'cop'],
    ['certain', 'certain', 'ADJ', 'JJ', 0, 'root'], [':', ':', 'PUNCT', ':', 7, 'punct'],
    ['they', 'they', 'PRON', 'PRP', 7, 'nsubj'], ['will', 'will', 'AUX', 'MD', 7, 'aux'],
    ['return', 'return', 'VERB', 'VB', 3, 'csubj'],
  ], ['1 It 3 nsubj', '7 return 3 parataxis']],
  ['It is certain that they will return', [
    ['It', 'it', 'PRON', 'PRP', 3, 'expl'], ['is', 'be', 'AUX', 'VBZ', 3, 'cop'],
    ['certain', 'certain', 'ADJ', 'JJ', 0, 'root'], ['that', 'that', 'SCONJ', 'IN', 7, 'mark'],
    ['they', 'they', 'PRON', 'PRP', 7, 'nsubj'], ['will', 'will', 'AUX', 'MD', 7, 'aux'],
    ['return', 'return', 'VERB', 'VB', 3, 'csubj'],
  ], ['1 It 3 expl', '7 return 3 csubj']],
  ['He said they left; I stayed', [
    ['He', 'he', 'PRON', 'PRP', 2, 'nsubj'], ['said', 'say', 'VERB', 'VBD', 0, 'root'],
    ['they', 'they', 'PRON', 'PRP', 4, 'nsubj'], ['left', 'leave', 'VERB', 'VBD', 2, 'ccomp'],
    [';', ';', 'PUNCT', ':', 7, 'punct'], ['I', 'I', 'PRON', 'PRP', 7, 'nsubj'],
    ['stayed', 'stay', 'VERB', 'VBD', 2, 'ccomp'],
  ], ['4 left 2 ccomp', '7 stayed 2 parataxis']],
] as const)('protects independent clauses and reported content in %s', checkInferredRoles);

test.each(['\x60', 'ʼ'])('retains the supplied negative suffix spelling with %s', mark => {
  const suffix = 'n' + mark + 't';
  const input: UdToken[] = [
    ['We', 'we', 'PRON', 'PRP', 4, 'nsubj'], ['do', 'do', 'AUX', 'VBP', 4, 'aux'],
    [suffix, 'not', 'PART', 'RB', 4, 'advmod'], ['leave', 'leave', 'VERB', 'VB', 0, 'root'],
  ];
  const source = 'We do' + suffix + ' leave';
  checkInferredRoles(source, input, ['2 do 4 aux', '3 ' + suffix + ' 4 advmod']);
  const falseStem = conllu([input[0], ['go', 'go', 'VERB', 'VBP', 4, 'aux'], ...input.slice(2)]);
  expect(() => drawInstalledDependency(source.replace('do', 'go'), falseStem, 'stanza')).toThrow('TREE_PARSE');
});

test.each([
  ['Rain is no excuse, and we agreed', [
    ['Rain', 'rain', 'NOUN', 'NN', 2, 'nsubj'], ['is', 'be', 'VERB', 'VBZ', 0, 'root'],
    ['no', 'no', 'DET', 'DT', 4, 'det'], ['excuse', 'excuse', 'NOUN', 'NN', 2, 'nsubj'],
    [',', ',', 'PUNCT', ',', 8, 'punct'], ['and', 'and', 'CCONJ', 'CC', 8, 'cc'],
    ['we', 'we', 'PRON', 'PRP', 8, 'nsubj'], ['agreed', 'agree', 'VERB', 'VBD', 2, 'conj'],
  ], ['1 Rain 4 nsubj', '2 is 4 cop', '4 excuse 0 root', '8 agreed 4 conj']],
  ['There is a storm', [
    ['There', 'there', 'PRON', 'EX', 2, 'expl'], ['is', 'be', 'VERB', 'VBZ', 0, 'root'],
    ['a', 'a', 'DET', 'DT', 4, 'det'], ['storm', 'storm', 'NOUN', 'NN', 2, 'nsubj'],
  ], ['1 There 2 expl', '2 is 0 root', '4 storm 2 nsubj']],
  ['“I tried; she succeeded,” Sam said.', [
    ['“', '“', 'PUNCT', '\x60\x60', 10, 'punct'], ['I', 'I', 'PRON', 'PRP', 3, 'nsubj'],
    ['tried', 'try', 'VERB', 'VBD', 10, 'ccomp'], [';', ';', 'PUNCT', ':', 6, 'punct'],
    ['she', 'she', 'PRON', 'PRP', 6, 'nsubj'], ['succeeded', 'succeed', 'VERB', 'VBD', 10, 'ccomp'],
    [',', ',', 'PUNCT', ',', 3, 'punct'], ['”', '”', 'PUNCT', "''", 3, 'punct'],
    ['Sam', 'Sam', 'PROPN', 'NNP', 10, 'nsubj'], ['said', 'say', 'VERB', 'VBD', 0, 'root'],
    ['.', '.', 'PUNCT', '.', 10, 'punct'],
  ], ['1 “ 3 punct', '3 tried 10 ccomp', '6 succeeded 3 parataxis', '8 ” 3 punct', '10 said 0 root']],
  ['“I tried,” Sam said, “she succeeded.”', [
    ['“', '“', 'PUNCT', '\x60\x60', 3, 'punct'], ['I', 'I', 'PRON', 'PRP', 3, 'nsubj'],
    ['tried', 'try', 'VERB', 'VBD', 7, 'ccomp'], [',', ',', 'PUNCT', ',', 3, 'punct'],
    ['”', '”', 'PUNCT', "''", 3, 'punct'], ['Sam', 'Sam', 'PROPN', 'NNP', 7, 'nsubj'],
    ['said', 'say', 'VERB', 'VBD', 0, 'root'], [',', ',', 'PUNCT', ',', 11, 'punct'],
    ['“', '“', 'PUNCT', '\x60\x60', 11, 'punct'], ['she', 'she', 'PRON', 'PRP', 11, 'nsubj'],
    ['succeeded', 'succeed', 'VERB', 'VBD', 7, 'ccomp'], ['.', '.', 'PUNCT', '.', 11, 'punct'],
    ['”', '”', 'PUNCT', "''", 11, 'punct'],
  ], ['3 tried 7 ccomp', '7 said 0 root', '11 succeeded 7 ccomp']],
] as const)('preserves the main predicate and distinguishable clause boundaries in %s', checkInferredRoles);

test('keeps a list marker outside its quoted sentence and retains the opening mark', () => {
  const content = '“Birds sing.”';
  const data = conllu([
    ['“', '“', 'PUNCT', '\x60\x60', 3, 'punct'], ['Birds', 'bird', 'NOUN', 'NNS', 3, 'nsubj'],
    ['sing', 'sing', 'VERB', 'VBP', 0, 'root'], ['.', '.', 'PUNCT', '.', 3, 'punct'],
    ['”', '”', 'PUNCT', "''", 3, 'punct'],
  ]);
  for (const marker of ['9.', '(b)', '[4]']) {
    const source = marker + ' ' + content;
    expect(dependencyModelInput(source)).toBe(content);
    for (const engine of ['stanza', 'udpipe'] as const) {
      const tree = drawInstalledDependency(source, data, engine);
      expect(tree.nodes.find(node => node.id === tree.root)?.label).toBe('sing');
      expect(tree.nodes.map(node => node.label).join('')).toBe(marker + '“Birdssing.”');
      expect(tree.nodes.filter(node => node.role === 'discourse')).toHaveLength(1);
    }
  }
});

test.each([
  ['“At noon,” she answered.', [
    ['“', '“', 'PUNCT', '\x60\x60', 7, 'punct'], ['At', 'at', 'ADP', 'IN', 3, 'case'],
    ['noon', 'noon', 'NOUN', 'NN', 7, 'obl'], [',', ',', 'PUNCT', ',', 7, 'punct'],
    ['”', '”', 'PUNCT', "''", 7, 'punct'], ['she', 'she', 'PRON', 'PRP', 7, 'nsubj'],
    ['answered', 'answer', 'VERB', 'VBD', 0, 'root'], ['.', '.', 'PUNCT', '.', 7, 'punct'],
  ], ['1 “ 3 punct', '3 noon 7 ccomp', '4 , 3 punct', '5 ” 3 punct', '7 answered 0 root']],
  ['At noon, she answered.', [
    ['At', 'at', 'ADP', 'IN', 2, 'case'], ['noon', 'noon', 'NOUN', 'NN', 5, 'obl'],
    [',', ',', 'PUNCT', ',', 2, 'punct'], ['she', 'she', 'PRON', 'PRP', 5, 'nsubj'],
    ['answered', 'answer', 'VERB', 'VBD', 0, 'root'], ['.', '.', 'PUNCT', '.', 5, 'punct'],
  ], ['2 noon 5 obl', '5 answered 0 root']],
  ['“Where?” asked Jo.', [
    ['“', '“', 'PUNCT', '\x60\x60', 2, 'punct'], ['Where', 'where', 'ADV', 'WRB', 5, 'advmod'],
    ['?', '?', 'PUNCT', '.', 2, 'punct'], ['”', '”', 'PUNCT', "''", 2, 'punct'],
    ['asked', 'ask', 'VERB', 'VBD', 0, 'root'], ['Jo', 'Jo', 'PROPN', 'NNP', 5, 'nsubj'],
    ['.', '.', 'PUNCT', '.', 5, 'punct'],
  ], ['2 Where 5 ccomp', '3 ? 2 punct', '6 Jo 5 nsubj', '7 . 5 punct']],
  ['“Ah, we agree!” said Jo.', [
    ['“', '“', 'PUNCT', '\x60\x60', 8, 'punct'], ['Ah', 'ah', 'INTJ', 'UH', 8, 'ccomp'],
    [',', ',', 'PUNCT', ',', 2, 'punct'], ['we', 'we', 'PRON', 'PRP', 5, 'nsubj'],
    ['agree', 'agree', 'VERB', 'VBP', 8, 'ccomp'], ['!', '!', 'PUNCT', '.', 5, 'punct'],
    ['”', '”', 'PUNCT', "''", 5, 'punct'], ['said', 'say', 'VERB', 'VBD', 0, 'root'],
    ['Jo', 'Jo', 'PROPN', 'NNP', 8, 'nsubj'], ['.', '.', 'PUNCT', '.', 8, 'punct'],
  ], ['2 Ah 5 discourse', '5 agree 8 ccomp', '7 ” 5 punct', '8 said 0 root']],
] as const)('distinguishes quoted fragments from ordinary modifiers in %s', checkInferredRoles);

test('attaches adjacent numerical references after a full stop without disturbing the body of a sentence', () => {
  checkInferredRoles('Birds migrate. [6][12]', [
    ['Birds', 'bird', 'NOUN', 'NNS', 2, 'nsubj'], ['migrate', 'migrate', 'VERB', 'VBP', 0, 'root'],
    ['.', '.', 'PUNCT', '.', 5, 'punct'], ['[', '[', 'PUNCT', '-LRB-', 5, 'punct'],
    ['6', '6', 'NUM', 'CD', 2, 'discourse'], [']', ']', 'PUNCT', '-RRB-', 5, 'punct'],
    ['[', '[', 'PUNCT', '-LRB-', 8, 'punct'], ['12', '12', 'NUM', 'CD', 5, 'flat'],
    [']', ']', 'PUNCT', '-RRB-', 8, 'punct'],
  ], ['1 Birds 2 nsubj', '2 migrate 0 root', '3 . 2 punct', '4 [ 5 punct', '5 6 2 parataxis',
    '6 ] 5 punct', '7 [ 8 punct', '8 12 5 conj', '9 ] 8 punct']);
  checkInferredRoles('Select [2]', [
    ['Select', 'select', 'VERB', 'VB', 0, 'root'], ['[', '[', 'PUNCT', '-LRB-', 3, 'punct'],
    ['2', '2', 'NUM', 'CD', 1, 'obj'], [']', ']', 'PUNCT', '-RRB-', 3, 'punct'],
  ], ['1 Select 0 root', '2 [ 3 punct', '3 2 1 obj', '4 ] 3 punct']);
});
