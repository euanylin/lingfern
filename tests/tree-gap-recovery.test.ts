import { expect, test } from 'vitest';
import { drawModelConstituency, drawTree, treeText, type TreeDiagram } from '../src/shared/tree';
import { isTraceLabel, movementPairs, withoutIndex } from '../src/shared/tree-movement';
import { syntaxTerminals } from '../src/shared/tree-validation';

const chart = (source: string) => treeText(drawTree(source));
const pairs = (tree: TreeDiagram) => movementPairs(tree.nodes, tree.root, { bare: tree.form === 'bare' });
const question = (body: string, vp: string, wh = 'What') =>
  drawModelConstituency(`${wh} did she ${body}?`, `(S1 (SBARQ (WHNP (WP ${wh})) (SQ (VBD did) (NP (PRP she)) (VP ${vp})) (. ?)))`);

test.each([
  ['expect Ben to read', '(VB expect) (S (NP (NNP Ben)) (VP (TO to) (VP (VB read))))', '[VB read] t₁'],
  ['see Jo open', '(VB see) (S (NP (NNP Jo)) (VP (VB open)))', '[VB open] t₁'],
  ['imagine John reading', '(VB imagine) (S (NP (NNP John)) (VP (VBG reading)))', '[VBG reading] t₁'],
  ['finish writing', '(VB finish) (S (VP (VBG writing)))', '[VBG writing] t₁'],
  ['design to help us', '(VB design) (S (VP (TO to) (VP (VB help) (NP (PRP us)))))', '[VB design] t₁ [S'],
  ['describe as a mistake', '(VB describe) (PP (IN as) (NP (DT a) (NN mistake)))', '[VB describe] t₁ [PP'],
  ['think that he wrote yesterday', '(VB think) (SBAR (IN that) (S (NP (PRP he)) (VP (VBD wrote) (NP (NN yesterday)))))',
    '[VBD wrote] t₁ [NP-TMP [NN yesterday]]'],
])('locates the open argument in “%s”', (body, vp, slot) => {
  const tree = question(body, vp);
  expect(treeText(tree)).toContain(slot);
  expect(pairs(tree)).toHaveLength(1);
  expect(syntaxTerminals(tree)).toEqual(['What', 'did', 'she', ...body.split(' '), '?']);
});

test('distinguishes an embedded subject, a controller and an object', () => {
  const finite = '(S (VP (VBD wrote) (NP (DT the) (NN song))))';
  expect(treeText(question('think wrote the song', '(VB think) ' + finite, 'Who'))).toContain('[S t₁ [VP [VBD wrote]');
  expect(pairs(question('think that wrote the song', '(VB think) (SBAR (IN that) ' + finite + ')', 'Who'))).toHaveLength(0);
  expect(treeText(question('keep waiting', '(VB keep) (S (VP (VBG waiting)))', 'Who'))).toContain('[VB keep] t₁ [S');
  expect(chart('Which story did they ask her to read?')).toContain('[VB read] t₁');
});

// Partial model candidates need to be safe even when a WH phrase is unlicensed.
test.each([
  ['expect Ben to read it', '(VB expect) (S (NP (NNP Ben)) (VP (TO to) (VP (VB read) (NP (PRP it)))))'],
  ['see Jo open it', '(VB see) (S (NP (NNP Jo)) (VP (VB open) (NP (PRP it))))'],
  ['describe it as a mistake', '(VB describe) (NP (PRP it)) (PP (IN as) (NP (DT a) (NN mistake)))'],
  ['think that he wrote the song before Amy finished',
    '(VB think) (SBAR (IN that) (S (NP (PRP he)) (VP (VBD wrote) (NP (DT the) (NN song)) (SBAR (IN before) (S (NP (NNP Amy)) (VP (VBD finished)))))))'],
  ['say “Gus read”', "(VB say) (`` “) (S (NP (NNP Gus)) (VP (VBD read))) ('' ”)"],
  ['say “Gus read”', "(VB say) (S (`` “) (NP (NNP Gus)) (VP (VBD read)) ('' ”))"],
  ['buy and sell a book', '(VP (VB buy)) (CC and) (VP (VB sell) (NP (DT a) (NN book)))'],
  ['buy a book and sell', '(VP (VB buy) (NP (DT a) (NN book))) (CC and) (VP (VB sell))'],
  ['arrive and sell', '(VP (VB arrive)) (CC and) (VP (VB sell))'],
])('does not add an unlicensed object in “%s”', (body, vp) => {
  const tree = question(body, vp);
  expect(pairs(tree)).toHaveLength(0);
  expect(tree.nodes.some(node => isTraceLabel(node.label))).toBe(false);
});

test('keeps a single object across equally open conjuncts, including flat model output', () => {
  for (const predicate of ['(VP (VB buy)) (CC and) (VP (VB sell))', '(VB buy) (CC and) (VB sell)']) {
    const tree = question('buy and sell', predicate);
    expect(treeText(tree)).toContain('[VP [VB buy] t₁] [CC and] [VP [VB sell] t₁]');
    expect(new Set(pairs(tree).map(pair => pair.antecedent)).size).toBe(1);
    expect(new Set(pairs(tree).map(pair => pair.trace)).size).toBe(2);
  }
  const long = chart('What did the committee say that the boy would read and discuss?');
  expect(long).toContain('[VB read] t₁');
  expect(long).toContain('[VB discuss] t₁');
  expect(long).not.toContain('[VB say] t');
});

test('represents a shared object according to the target formalism', () => {
  const source = 'What did they buy and sell?';
  for (const form of ['constituency', 'xbar', 'bare'] as const) {
    const tree = drawTree(source, form);
    const wh = tree.nodes.find(node => withoutIndex(node.label) === 'What' && !node.children.length);
    expect(pairs(tree).filter(pair => pair.antecedent === wh?.id)).toHaveLength(2);
    expect(syntaxTerminals(tree)).toEqual(['What', 'did', 'they', 'buy', 'and', 'sell', '?']);
  }
  const ccg = syntaxTerminals(drawTree(source, 'ccg'));
  expect(ccg).toEqual(expect.arrayContaining(['buy|(S\\NP)/NP', 'sell|(S\\NP)/NP']));
  expect(treeText(drawTree(source, 'dependency')).split('\n')).toEqual(expect.arrayContaining(['1 What 4 obj', '6 sell 4 conj']));
  const supplied = '[SBARQ [WHNP [WP What₇]] [SQ [VBD did] [NP [PRP they]] [VP [VP [VB buy] t₇] [CC and] [VP [VB sell]]]]]';
  expect(chart(supplied)).toBe(supplied);
});

test('keeps the cleft focus and the relative independently indexed', () => {
  const direct = chart('What was it that I read?');
  expect(direct).toContain('What₂');
  expect(direct).toContain('[NP [PRP it]] t₂ [SBAR [WHNP [WDT that₁]]');
  expect(direct).toContain('[VBD read] t₁');
  const embedded = chart('Who did the committee say it was that explained the error?');
  expect(embedded).toContain('[VBD was] t₂ [SBAR [WHNP [WDT that₁]] [S t₁');
  expect(treeText(drawTree('Who was it that wrote the book?', 'dependency')).split('\n')).toEqual(expect.arrayContaining([
    '1 Who 0 root', '2 was 1 cop', '3 it 1 expl', '4 that 5 nsubj', '5 wrote 1 advcl:relcl',
  ]));
});

test('separates content clauses from object and contact relatives', () => {
  for (const source of ['It was a surprise that she left.', 'It was a relief that she survived.', 'The news that they had won surprised her.']) {
    expect(pairs(drawTree(source)), source).toHaveLength(0);
  }
  expect(chart('It was a mistake that she made.')).toContain('[VBD made] t₁');
  expect(chart('The fact that she found was important.')).toContain('[VBD found] t₁');
  const model = '(S1 (S (NP (NP (DT The) (NN problem)) (SBAR (S (NP (PRP they)) (VP (VBD faced))))) (VP (VBD mattered)) (. .)))';
  const contact = treeText(drawModelConstituency('The problem they faced mattered.', model));
  expect(contact).toContain('[NN problem₁]');
  expect(contact).toContain('[VBD faced] t₁');
});

test('places clausal modifiers above the predicate and selected arguments in their own position', () => {
  expect(chart('She wondered why the student left.')).toContain('[VP [ADVP t₁] [VBD left]]');
  expect(chart('They asked where the birds slept.')).toContain('[VP [ADVP t₁] [VBD slept]]');
  expect(chart('The family asked where she put the bag.')).toContain('[VBD put] [NP [DT the] [NN bag]] [ADVP t₁]');
  expect(chart('They asked what the book was like.')).toContain('[PP [IN like] t₁]');
  expect(chart('I remember when they arrived.')).toContain('[VBD arrived] [ADVP t₁]');
  expect(pairs(drawTree('We sat when she left.'))).toHaveLength(0);
  expect(chart('Who did you speak to?')).toContain('[PP [IN to] t₁]');
  expect(pairs(drawTree('Who did he speak to them?'))).toHaveLength(0);
});

test('distinguishes manner within a transitive event from a question about the whole clause', () => {
  expect(chart('They asked how Maya folded the map.')).toContain('[VBD folded] [NP [DT the] [NN map]] [ADVP t₁]');
  expect(chart('They asked why Maya folded the map.')).toContain('[VP [ADVP t₁] [VBD folded]');
  expect(chart('They asked where Maya folded the map.')).toContain('[VP [ADVP t₁] [VBD folded]');
  expect(chart('We asked how Sam could solve it.')).toContain('[VP [ADVP t₁] [MD could]');
});

test('keeps the location of an occurrence or passive event with the predicate', () => {
  const ask = (subject: string, vp: string) =>
    `(S1 (S (NP (NNP Alex)) (VP (VBD asked) (SBAR (WHADVP (WRB where)) (S (NP ${subject}) (VP ${vp})))) (. .)))`;
  const event = drawModelConstituency('Alex asked where trouble occurred.', ask('(NN trouble)', '(VBD occurred)'));
  expect(treeText(event)).toContain('[VBD occurred] [ADVP t₁]');
  const passive = drawModelConstituency('Alex asked where it was hidden.', ask('(PRP it)', '(VBD was) (VP (VBN hidden))'));
  expect(treeText(passive)).toContain('[VP [VBN hidden] t₁] [ADVP t₂]');
  expect(pairs(passive)).toHaveLength(2);
});

test('distinguishes a passive manner from a reason without consuming the patient slot', () => {
  for (const marker of ['how', 'why']) {
    const model = `(S1 (S (NP (NNP Alex)) (VP (VBD asked) (SBAR (WHADVP (WRB ${marker})) (S (NP (PRP it)) (VP (VBD was) (VP (VBN transported)))))) (. .)))`;
    const tree = drawModelConstituency(`Alex asked ${marker} it was transported.`, model);
    expect(pairs(tree)).toHaveLength(2);
    expect(treeText(tree)).toContain(marker === 'how'
      ? '[VP [VBD was] [VP [VBN transported] t₁] [ADVP t₂]]'
      : '[VP [ADVP t₂] [VBD was] [VP [VBN transported] t₁]]');
  }
});

test.each([['ran', 'into'], ['stepped', 'onto'], ['waited', 'beside']])('distinguishes a directional goal in “%s %s”', (verb, prep) => {
  const model = `(S1 (S (NP (NNP Alex)) (VP (VBD asked) (SBAR (WHADVP (WRB where)) (S (NP (NNP Jo)) (VP (VBD ${verb}) (PP (IN ${prep}) (NP (DT the) (NN train))))))) (. .)))`;
  const tree = drawModelConstituency(`Alex asked where Jo ${verb} ${prep} the train.`, model);
  expect(treeText(tree)).toContain(prep === 'beside' ? '[VP [ADVP t₁] [VBD waited]' : '[NN train]]] [ADVP t₁]');
  expect(pairs(tree)).toHaveLength(1);
});

test.each([
  ['Who', 'confused', 'with'], ['Who', 'mistaken', 'for'], ['What', 'described', 'as'], ['Who', 'admired', 'by'],
])('preserves the passive patient independently of the %s ... %s ... %s gap', (wh, verb, prep) => {
  const tree = drawModelConstituency(`${wh} was the driver ${verb} ${prep}?`,
    `(S1 (SBARQ (WHNP (WP ${wh})) (SQ (VBD was) (NP (DT the) (NN driver)) (VP (VBN ${verb}) (PP (IN ${prep})))) (. ?)))`);
  expect(treeText(tree)).toContain(`[VBN ${verb}] t₁ [PP [IN ${prep}] t₂]`);
  expect(treeText(tree)).toContain('driver₁');
  expect(treeText(tree)).toContain(wh + '₂');
});

test('follows a stranded agent only through an accessible passive predicate', () => {
  const source = 'Who did she say the book was written by?';
  expect(chart(source)).toContain('[VBN written] t₁ [PP [IN by] t₂]');
  expect(treeText(drawTree(source, 'dependency')).split('\n')).toEqual(expect.arrayContaining([
    '1 Who 8 obl:agent', '6 book 8 nsubj:pass', '9 by 1 case',
  ]));
  expect(treeText(drawTree('Who did the agent walk by?', 'dependency'))).toContain('1 Who 5 obl\n');
  expect(treeText(drawTree('What day was the paper required by?', 'dependency'))).toContain('2 day 6 obl\n');
  expect(chart('The boy was smiled at.')).toContain('[VBN smiled] [PP [IN at] t₁]');
  const adjunct = chart('What did she read after the book was written by the professor?');
  expect(adjunct).toContain('[VB read] t₂ [SBAR [IN after]');
  expect(adjunct).toContain('[VBN written] t₁ [PP [IN by] [NP [DT the] [NN professor]]]');
});

test.each([
  ['What', 'think they repaired', '(VB think) (S (NP (PRP they)) (VP (VBN repaired)))', '[VBD repaired] t₁'],
  ['What', 'say Jo thought they built', '(VB say) (SBAR (S (NP (NNP Jo)) (VP (VBD thought) (SBAR (S (NP (PRP they)) (VP (VBN built)))))))', '[VBD built] t₁'],
  ['Who', 'say inspected the roof', '(VB say) (SBAR (S (VP (VBN inspected) (NP (DT the) (NN roof)))))', '[S t₁ [VP [VBD inspected]'],
  ['Who', 'think they sent it to', '(VB think) (S (NP (PRP they)) (VP (VBN sent) (NP (PRP it)) (PP (IN to))))', '[NP [PRP it]] [PP [IN to] t₁]'],
])('recovers a finite reading along the selected complement in “%s did she %s?”', (wh, body, vp, slot) => {
  const tree = question(body, vp, wh);
  expect(treeText(tree)).toContain(slot);
  expect(pairs(tree)).toHaveLength(1);
  expect(syntaxTerminals(tree)).toEqual([wh, 'did', 'she', ...body.split(' '), '?']);
});

test.each([
  ['think they repaired it', '(VB think) (S (NP (PRP they)) (VP (VBN repaired) (NP (PRP it))))'],
  ['think they sent it', '(VB think) (S (NP (PRP they)) (VP (VBN sent) (NP (PRP it))))'],
  ['say they arrived', '(VB say) (SBAR (S (NP (PRP they)) (VP (VBN arrived))))'],
  ['say they written', '(VB say) (SBAR (S (NP (PRP they)) (VP (VBN written))))'],
  ['see him injured', '(VB see) (S (NP (PRP him)) (VP (VBN injured)))'],
  ['ask whether they repaired', '(VB ask) (SBAR (IN whether) (S (NP (PRP they)) (VP (VBN repaired))))'],
])('does not infer an open argument from a participle in “%s”', (body, vp) => {
  expect(pairs(question(body, vp))).toHaveLength(0);
});

test('retains the passive patient instead of licensing a second long-distance object', () => {
  const tree = question('think the ship was repaired', '(VB think) (S (NP (DT the) (NN ship)) (VP (VBD was) (VP (VBN repaired))))');
  expect(treeText(tree)).toContain('[NN ship₁]');
  expect(treeText(tree)).toContain('[VP [VBN repaired] t₁]');
  expect(pairs(tree)).toHaveLength(1);
});

test('returns the detached event to an incomplete temporal clause in a model question', () => {
  const body = 'say that Jo painted before the show began';
  const vp = '(VB say) (SBAR (IN that) (S (NP (NP (NNP Jo)) (VP (VBN painted) (SBAR (IN before) (NP (DT the) (NN show))))) (VP (VBD began))))';
  const tree = question(body, vp);
  expect(treeText(tree)).toContain('[VBD painted] t₁ [SBAR [IN before] [S [NP [DT the] [NN show]] [VP [VBD began]]');
  expect(pairs(tree)).toHaveLength(1);
  expect(syntaxTerminals(tree)).toEqual(['What', 'did', 'she', ...body.split(' '), '?']);
  const reduced = question('say that the guide hired before the conference opened',
    '(VB say) (SBAR (IN that) (S (NP (NP (DT the) (NN guide)) (VP (VBN hired) (PP (IN before) (NP (DT the) (NN conference))))) (VP (VBD opened))))');
  expect(treeText(reduced)).toContain('[VBN hired] [PP [IN before]');
  expect(treeText(reduced)).toContain('[VBD opened] t₁');
});

test('recovers both model chains with a subject relative and a mandative clause', () => {
  const subject = '(NP (NP (DT the) (NN teacher)) (SBAR (WHNP (WP who)) (S (VP (VBZ teaches) (NP (NN art))))))';
  const time = '(SBAR (IN before) (S (NP (PRP they)) (VP (VBN submitted) (NP (PRP$ their) (NNS notes)))))';
  for (const object of ['', ' it']) {
    const source = 'Which novel did the teacher who teaches art recommend that the students read' + object + ' before they submitted their notes';
    const clause = '(SBAR (IN that) (S (NP (DT the) (NNS students)) (VP (VBN read) ' + (object ? '(NP (PRP it)) ' : '') + time + ')))';
    const model = '(S1 (SBARQ (WHNP (WDT Which) (VBZ novel)) (SQ (VBD did) ' + subject + ' (VP (VB recommend) ' + clause + '))))';
    const tree = drawModelConstituency(source, model);
    expect(treeText(tree)).toContain('[WHNP [WDT Which' + (object ? '' : '₂') + '] [NN novel]]');
    expect(treeText(tree)).toContain('[WP who₁]] [S t₁');
    expect(treeText(tree)).toContain(object ? '[VB read] [NP [PRP it]] [SBAR [IN before]' : '[VB read] t₂ [SBAR [IN before]');
    expect(pairs(tree)).toHaveLength(object ? 1 : 2);
    expect(syntaxTerminals(tree)).toEqual(source.split(' '));
  }
});

test('reunites a split fronted PP only across an inverted question', () => {
  const wh = '(WHPP (IN With) (WHNP (WDT which)))';
  const noun = '(NP (NN architect))';
  const clause = '(SQ (VBD did) (NP (PRP they)) (VP (VB work)))';
  for (const fragments of ['(FRAG ' + noun + ') ' + clause, '(FRAG ' + noun + ' ' + clause + ')']) {
    const tree = drawModelConstituency('With which architect did they work?', '(S1 (SBAR ' + wh + ' ' + fragments + ' (. ?)))');
    expect(treeText(tree)).toContain('[WHPP [IN With] [WHNP [WDT which₁] [NN architect]]]');
    expect(treeText(tree)).toContain('[VB work] [PP t₁]');
    expect(pairs(tree)).toHaveLength(1);
  }
  const partial = drawModelConstituency('With which architect?', '(S1 (SBAR ' + wh + ' (FRAG ' + noun + ') (. ?)))');
  expect(pairs(partial)).toHaveLength(0);
});

test('uses parallel bare verbs only under an overt auxiliary with two open slots', () => {
  const tree = question('repair and paint', '(VB repair) (CC and) (NN paint)');
  expect(treeText(tree)).toContain('[VP [VB repair] t₁] [CC and] [VP [VB paint] t₁]');
  expect(pairs(question('repair and paint it', '(VB repair) (CC and) (NN paint) (NP (PRP it))'))).toHaveLength(0);
  const lexical = drawModelConstituency('Who did the research and design?',
    '(S1 (SBARQ (WHNP (WP Who)) (S (VP (VBD did) (NP (DT the) (NN research) (CC and) (NN design)))) (. ?)))');
  expect(treeText(lexical)).toContain('[S t₁ [VP [VBD did] [NP');
  expect(pairs(lexical)).toHaveLength(1);
});

const completeStatement = '(SBAR (IN that) (S (NP (NNP Jo)) (VP (VBD signed) (NP (DT the) (NN form)))))';
const report = '(VP (VBD reported) ' + completeStatement + ')';

test.each([
  ['Which operator', '(SBAR (NP (WDT Which) (PRP operator)) (SQ ' + report + ') (. ?))', '[WDT Which₁] [NN operator]'],
  ['Whose assistant from Rome', '(S (NP (NP (DT Whose) (NN assistant)) (PP (IN from) (NP (NNP Rome)))) ' + report + ' (. ?))', '[WP$ Whose₁]'],
  ['Which of the witnesses', '(S (WHNP (WHNP (WDT Which)) (PP (IN of) (NP (DT the) (NNS witnesses)))) ' + report + ' (. ?))', '[WDT Which₁]'],
  ['Which analyst', '(SBARQ (WHNP (WDT Which) (NN analyst)) ' + report + ' (. ?))', '[WDT Which₁]'],
])('restores the matrix subject “%s” without opening the embedded object', (subject, model, marker) => {
  const text = subject + ' reported that Jo signed the form';
  const tree = drawModelConstituency(text + '?', '(S1 ' + model + ')');
  expect(treeText(tree)).toContain(marker);
  expect(treeText(tree)).toContain('[S t₁ [VP [VBD reported]');
  expect(treeText(tree)).toContain('[VBD signed] [NP [DT the] [NN form]]');
  expect(pairs(tree)).toHaveLength(1);
  expect(syntaxTerminals(tree)).toEqual([...text.split(' '), '?']);
});

test('preserves the relative chain inside a separately projected matrix subject', () => {
  const relative = '(SBAR (WHNP (WP who)) (S (VP (VBD saw) (NP (PRP him)))))';
  const model = '(S1 (SBAR (NP (WDT Which) (NN guard)) ' + relative + ' (SQ ' + report + ') (. ?)))';
  const tree = drawModelConstituency('Which guard who saw him reported that Jo signed the form?', model);
  expect(treeText(tree)).toContain('[WP who₁]] [S t₁ [VP [VBD saw]');
  expect(treeText(tree)).toContain('[WDT Which₂]');
  expect(treeText(tree)).toContain('[S t₂ [VP [VBD reported]');
  expect(pairs(tree)).toHaveLength(2);
});

test.each([
  ['Which analyst reported that Jo signed the form!', '(S (NP (WDT Which) (NN analyst)) ' + report + ' (. !))'],
  ['Whatever analyst reported that Jo signed the form?', '(S (NP (WDT Whatever) (NN analyst)) ' + report + ' (. ?))'],
  ['Can the analyst report that Jo signed the form?', '(SQ (MD Can) (NP (DT the) (NN analyst)) (VP (VB report) ' + completeStatement + ') (. ?))'],
  ['Do we know which analyst reported that Jo signed the form?',
    '(SQ (VBP Do) (NP (PRP we)) (VP (VB know) (SBAR (NP (WDT which) (NN analyst)) (S ' + report + '))) (. ?))'],
  ['Which analyst reported whether Jo signed the form?', '(S (NP (WDT Which) (NN analyst)) ' + report.replace('(IN that)', '(IN whether)') + ' (. ?))'],
])('leaves a different operator or clause boundary alone in “%s”', (text, model) => {
  expect(pairs(drawModelConstituency(text, '(S1 ' + model + ')'))).toHaveLength(0);
});

test('does not rewrite a supplied matrix subject or a fronted modifier', () => {
  const supplied = '[S [NP [WDT Which] [NN analyst]] [VP [VBD reported] [SBAR [IN that] [S [NP [NNP Jo]] [VP [VBD left]]]]] [. ?]]';
  expect(chart(supplied)).toBe(supplied);
  const model = '(S1 (SBARQ (WHADVP (WRB Why)) (SQ (VBD did) (NP (PRP she)) (VP (VB report) ' + completeStatement + ')) (. ?)))';
  const tree = drawModelConstituency('Why did she report that Jo signed the form?', model);
  expect(treeText(tree)).toContain('[WHADVP [WRB Why₁]] [SQ [VBD did] [NP [PRP she]] [VP [ADVP t₁]');
});
