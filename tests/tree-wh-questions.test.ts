import { describe, expect, it } from 'vitest';
import { convertTheory } from '../src/shared/theory-conversion';
import { displayMovements, movementSteps } from '../src/shared/theory-view';
import { drawTree, projectTreeInput, projectTreeModel, treeForms, treeText } from '../src/shared/tree';
import { analysisIssue } from '../src/shared/tree-conformance';
import { syntaxReview } from '../src/shared/tree-confidence';
import type { TreeDiagram } from '../src/shared/tree-diagram';
import { anchorMovements, isTraceLabel, withoutIndex } from '../src/shared/tree-movement';
import { theoryPresets } from '../src/shared/tree-theory';
import { syntaxTerminals } from '../src/shared/tree-validation';
import { whQuestions } from './fixtures/tree-wh-questions';

function english(tree: TreeDiagram, original: string) {
  return anchorMovements({ ...tree, analysis: { mode: 'syntax', language: 'en', original, convention: 'standard' } });
}

function steps(tree: TreeDiagram) {
  const nodes = new Map(tree.nodes.map(node => [node.id, node]));
  const parents = new Map(tree.nodes.flatMap(node => node.children.map(id => [id, node] as const)));
  const role = (id: string) => withoutIndex(parents.get(id)!.label);
  return movementSteps(tree, displayMovements(tree, true), new Set(nodes.keys())).map(({ trace, target, antecedent }) => {
    const upper = nodes.get(antecedent)!;
    const end = target === antecedent && upper.children.length ? withoutIndex(upper.label) : role(target);
    return role(trace) + '→' + end;
  }).sort();
}

describe.each(['rules', 'Stanza', 'Charniak'] as const)('English questions from %s', engine => {
  it.each(whQuestions)('%s', (source, stanza, charniak) => {
    const result = engine === 'rules' ? projectTreeInput(source, 'xbar') :
      projectTreeModel({ source, form: 'xbar', output: engine === 'Stanza' ? stanza : charniak });
    const basis = english(result.basis!, source);
    const native = english(result.diagram, source);
    const raw = treeText(basis);
    const subject = /^Who (?:likes|is (?:happy|a doctor|here|running))/u.test(source);
    const embedded = source.startsWith('I wonder');
    const polar = source.startsWith('Are ');
    const prep = / (?:for|to|like)\?$/u.test(source);
    const verb = / (?:doing|see)\?$/u.test(source);
    const adjunct = /^(?:How|Where)/u.test(source);
    const predicate = !(subject || polar || embedded || prep || verb || adjunct);
    const whCount = basis.nodes.filter(node => isTraceLabel(node.label)).length;
    expect(whCount, raw).toBe(polar ? 0 : 1);
    if (predicate) expect(raw).toMatch(/\[SQ \[VB[DZP] [^\]]+\] \[NP .*?\] \[NP t[₀-₉]+\]/u);
    if (subject) expect(raw).toMatch(/\[SQ? t[₀-₉]+ \[VP /u);
    if (prep) expect(raw).toMatch(/\[PP \[IN (?:for|to|like)\] t[₀-₉]+\]/u);
    if (verb) expect(raw).toMatch(/\[VB[G]? (?:doing|see)\] t[₀-₉]+/u);
    if (adjunct) expect(raw).toContain(source.startsWith('How') ? '[ADJP t' : '[PP t');
    for (const tree of [native, convertTheory(basis, theoryPresets.xbar)]) {
      const text = treeText(tree);
      expect(syntaxTerminals(tree).join(''), text).toBe(source.replaceAll(' ', ''));
      expect(analysisIssue(tree, theoryPresets.xbar), text).toBeUndefined();
      if (predicate) {
        expect(text).toMatch(/\[C (?:am|is|are|were)[₀-₉]+\] \[TP \[NP /u);
        expect(steps(tree), text).toEqual(['NP→NP', 'T→C', 'V→T']);
      }
      if (subject || embedded) expect(text).not.toMatch(/\[C (?:is|are)/u);
      if (polar) expect(steps(tree)).toEqual(['T→C','V→T']);
      if (verb || prep || adjunct) expect(steps(tree), text).toHaveLength(source.includes('did') ? 2 : 3);
    }
    for (const [name, config] of Object.entries(theoryPresets)) {
      if (config.mode !== 'syntax') continue;
      const tree = convertTheory(basis, config);
      const text = treeText(tree);
      expect(syntaxTerminals(tree).join(''), name).toBe(source.replaceAll(' ', ''));
      expect(analysisIssue(tree, config), text).toBeUndefined();
      if (!predicate) continue;
      expect(displayMovements(tree, true), text).toHaveLength(config.clause === 'S' ? 1 : config.vpSubject ? 4 : 3);
      if (name === 'gb') expect(steps(tree)).toEqual(['I→C', 'NP→NP', 'VP→NP', 'V→I'].sort());
      if (name === 'minimalist' && source === 'Who are you') {
        expect(text).toContain('⟨Who⟩');
        expect(text.match(/⟨are⟩/gu)).toHaveLength(2);
        expect(text).toContain('⟨you⟩');
      }
      if (name === 'xbar-dp') expect(steps(tree)).toEqual(['DP→DP','T→C','V→T']);
    }
  });
});

it.each(treeForms)('uses the movement convention of %s', form => {
  const source = 'Who are you';
  const tree = english(drawTree(source, form), source);
  const expected = form === 'dependency' || form === 'ccg' ? 0 : form === 'xbar' || form === 'bare' ? 3 : 1;
  expect(displayMovements(tree, true)).toHaveLength(expected);
  expect(analysisIssue(tree, form === 'bare' ? theoryPresets.bare : form === 'xbar' ? theoryPresets.xbar : theoryPresets.basic)).toBeUndefined();
  if (form === 'dependency') expect(treeText(tree)).toBe('1 Who 0 root\n2 are 1 cop\n3 you 1 nsubj');
  if (form === 'ccg') expect(treeText(tree)).toContain('are|(S/NP)/NP');
});

it('checks the installed CCG question including its modifier and punctuation without rewriting AUTO input', () => {
  const output = String.raw`(<T S[wq] 0 2> (<T S[wq] 0 2> (<L S[wq]/(S[dcl]\NP) POS POS Who S[wq]/(S[dcl]\NP)>)
    (<T S[dcl]\NP 1 2> (<L (S\NP)/(S\NP) POS POS exactly (S\NP)/(S\NP)>)
    (<T S[dcl]\NP 0 2> (<L (S[dcl]\NP)/NP POS POS are (S[dcl]\NP)/NP>) (<L NP POS POS you NP>) ) ) ) (<L . POS POS ? .>) )`;
  const { diagram } = projectTreeModel({ source:'Who exactly are you?', form:'ccg', output });
  expect(analysisIssue(diagram,theoryPresets.basic)).toBeUndefined();
  expect(treeText(diagram)).toContain('exactly|(S[q]/NP)/(S[q]/NP)');
  expect(treeText(drawTree(output))).toContain(String.raw`Who|S[wq]/(S[dcl]\NP)`);
  const mismatched = { ...diagram, nodes:diagram.nodes.map(node => node.id === diagram.root ? { ...node, label:'NP' } : node) };
  expect(analysisIssue(mismatched,theoryPresets.basic)).toContain('CCG');
});

it.each([
  'WHO ARE YOU?', 'who was she', 'Who were they?', 'What are those?', 'What is that?', 'Who exactly are you?',
  'What kind of person are you?', 'Whose book is this?', 'Which one is it?', 'Who’s he?', "What's your name?",
  "Who're you?", "Who isn't he?", 'Who aren’t you?', 'Who are you really?', 'What day is it today?',
])('preserves the subject and both chains in %s', source => {
  const { diagram, basis } = projectTreeInput(source, 'xbar');
  for (const tree of [english(diagram,source), convertTheory(english(basis!,source),theoryPresets.xbar)]) {
    expect(analysisIssue(tree,theoryPresets.xbar),treeText(tree)).toBeUndefined();
    expect(syntaxTerminals(tree).join('')).toBe(source.replaceAll(' ',''));
    expect(steps(tree)).toEqual(['NP→NP','T→C','V→T']);
  }
});

it.each([
  ['Who can swim?', '(S1 (SBARQ (WHNP (WP Who)) (SQ (MD can) (VP (VB swim))) (. ?)))'],
  ['Who did this?', '(S1 (SBARQ (WHNP (WP Who)) (SQ (SQ (VBD did) (NP (DT this)))) (. ?)))'],
  ["Who's coming?", "(S1 (SQ (VBZ Who's) (VP (VBG coming)) (. ?)))"],
  ['Who is not happy?', '(S1 (SBARQ (WHNP (WP Who)) (VP (VBZ is) (RB not) (ADJP (JJ happy))) (. ?)))'],
  ['Who has a dog?', '(S1 (SBARQ (WHNP (WP Who)) (SQ (VBZ has) (NP (DT a) (NN dog))) (. ?)))'],
])('keeps the operator in the clause of %s', (source, output) => {
  for (const result of [projectTreeInput(source,'xbar'), projectTreeModel({ source, form:'xbar', output })]) {
    expect(treeText(result.basis!)).toMatch(/\[SQ? t₁ \[VP /u);
    for (const tree of [result.diagram, convertTheory(english(result.basis!,source),theoryPresets.xbar)]) {
      expect(treeText(tree)).toContain('[C ∅]');
      expect(analysisIssue(tree,theoryPresets.xbar),treeText(tree)).toBeUndefined();
    }
  }
});

it('keeps the relative, subject, and predicate positions in separate chains', () => {
  const source = 'Who is the author who wrote the book?';
  const tree = english(drawTree(source,'xbar'),source);
  expect(steps(tree)).toEqual(['NP→NP','NP→NP','T→C','V→T']);
  expect(treeText(tree)).toMatch(/NP₂ .*Who.*is₃.*NP₁ .*who.*NP t₁.*wrote.*V t₃.*NP t₂/u);
  const relative = 'Who is the man they both know?';
  const anchored = english(projectTreeInput(relative, 'xbar').basis!, relative);
  for (const config of [theoryPresets['xbar-dp'],theoryPresets.minimalist]) {
    const converted = convertTheory(anchored,config);
    expect(analysisIssue(converted,config)).toBeUndefined();
    expect(treeText(converted)).toContain('DP₁');
    expect(treeText(converted)).toContain('DP₂');
    expect(syntaxTerminals(converted)).toEqual(syntaxTerminals(anchored));
  }
});

it('separates a passive patient from the object of a stranded preposition', () => {
  const source = 'What are they made of?';
  const output = '(S1 (SBARQ (WHNP (WP What)) (SQ (VBP are) (NP (PRP they)) (VP (VBN made) (PP (RP of)))) (. ?)))';
  for (const result of [projectTreeInput(source,'xbar'),projectTreeModel({source,output,form:'xbar'})]) {
    const tree = english(result.diagram,source);
    expect(treeText(tree)).toMatch(/NP₂ .*What.*NP₁ .*they.*made.*NP t₁.*P of.*NP t₂/u);
    expect(analysisIssue(tree,theoryPresets.xbar)).toBeUndefined();
  }
});

it('reports a fragment for review and keeps in-situ and embedded WH out of inverted C', () => {
  const result = projectTreeInput('Who are','xbar');
  expect(result.uncertainCore).toBe(true);
  expect(displayMovements(result.diagram,true)).toHaveLength(0);
  const tree = english(result.diagram,'Who are');
  expect(syntaxReview({...tree,analysis:{...tree.analysis!,uncertain:true}})).toBe('reviewCore');
  for (const source of ['I wonder who you are.', 'Tell me who you are.', 'You are who?', 'He is what?']) {
    const text = treeText(drawTree(source,'xbar'));
    expect(text).not.toMatch(/\[C (?:is|are)/u);
  }
});

it('uses the configured head positions and links lower subject copies through the intermediate position', () => {
  const basis = english(projectTreeInput('Who are you','xbar').basis!, 'Who are you');
  const { xbar, gb, minimalist } = theoryPresets;
  const noCP = { ...xbar, cp:'off' as const };
  const tree = convertTheory(basis,noCP);
  expect(treeText(tree)).not.toMatch(/\[CP? /u);
  expect(analysisIssue(tree,noCP)).toBeUndefined();
  expect(steps(tree)).toEqual(['NP→NP','T→Aux','V→T']);
  const final = { ...xbar, heads:{ VP:'final' as const, TP:'final' as const }, movement:'copy' as const };
  const reversed = convertTheory(basis,final);
  expect(syntaxTerminals(reversed)).toEqual(['Who','are','you']);
  expect(analysisIssue(reversed,final)).toBeUndefined();
  expect(steps(reversed)).toEqual(['NP→NP','T→C','V→T']);
  expect(() => convertTheory(basis,{ ...xbar, heads:{ CP:'final' } })).toThrow('TREE_RULE');
  expect(syntaxTerminals(basis)).toEqual(['Who','are','you']);
  const number = { ...theoryPresets['xbar-dp'], functional:['NumP' as const] };
  const plural = 'Who are the students?';
  const counted = convertTheory(english(projectTreeInput(plural,'xbar').basis!,plural),number);
  expect(treeText(counted)).toContain('[NumP [Num′ [Num ∅] [NP');
  expect(analysisIssue(counted,number)).toBeUndefined();
  expect(steps(counted)).toEqual(['DP→DP','T→C','V→T']);
  const subject = english(projectTreeInput('Who is running?','xbar').basis!, 'Who is running?');
  expect(steps(convertTheory(subject,gb))).toEqual(['IP→NP','VP→IP','V→I'].sort());
  const copies = convertTheory(subject,minimalist);
  expect(steps(copies)).toEqual(['TP→DP','vP→TP','V→T'].sort());
  expect(treeText(copies).match(/⟨Who⟩/gu)).toHaveLength(2);
  const passive = english(projectTreeInput('Who was invited?','xbar').basis!, 'Who was invited?');
  expect(treeText(convertTheory(passive,minimalist))).toContain('[V invited] ⟨Who⟩₁');
});

it.each([
  ['Who was invited?', 'invited'], ['Who has been invited?', 'invited'], ['Who was being chased?', 'chased'],
  ['Who will be invited?', 'invited'], ['Who was seen yesterday?', 'seen'], ['Who was given a prize?', 'given'],
  ['Who was elected president?', 'elected'], ['Who was chosen?', 'chosen'], ['Who was taught English?', 'taught'],
  ['What was put on the table?', 'put'],
  ['I wonder who was invited.', 'invited'], ['The man who was invited arrived.', 'invited'],
  ['Who did Mary say was arrested?', 'arrested'], ['Which book was read by Mary?', 'read'],
])('links the passive argument through the extracted subject in %s', (source, verb) => {
  const result = projectTreeInput(source,'xbar');
  const basis = english(result.basis!,source);
  expect(treeText(basis)).toContain('[VBN ' + verb + '] t₁');
  expect(steps(basis)).toEqual(['S→WHNP','VP→S']);
  for (const tree of [english(result.diagram,source), ...[theoryPresets.gb,theoryPresets.minimalist].map(config=>convertTheory(basis,config))]) {
    expect(analysisIssue(tree,tree.analysis?.theory ?? theoryPresets.xbar),treeText(tree)).toBeUndefined();
    const pairs = displayMovements(tree,true).filter(pair=>pair.index===1);
    const sites = movementSteps(tree,pairs,new Set(tree.nodes.map(node=>node.id)));
    expect(sites,treeText(tree)).toHaveLength(2);
    const upper = sites.find(site=>site.target===site.antecedent)!;
    const lower = sites.find(site=>site.target===upper.trace)!;
    const gap = tree.nodes.find(node=>node.id===lower.trace)!;
    expect(tree.nodes.find(node=>node.id===upper.trace)?.label).toBe(gap.label);
    const leaves=tree.nodes.filter(node=>!node.children.length);
    expect(leaves[leaves.indexOf(gap)-1]?.label).toBe(verb);
    expect(syntaxTerminals(tree)).toEqual(syntaxTerminals(basis));
  }
});

it.each(['What did John buy and Mary sell?', 'Which book did John buy and Mary read?', 'What paper did John write and Mary review?'])(
  'keeps both subjects and parallel object positions under one question in %s', source => {
    const result=projectTreeInput(source,'xbar');
    const basis=english(result.basis!,source);
    expect(steps(basis)).toEqual(['VP→WHNP','VP→WHNP']);
    for (const tree of [english(result.diagram,source), ...[theoryPresets.gb,theoryPresets.minimalist].map(config=>convertTheory(basis,config))]) {
      expect(analysisIssue(tree,tree.analysis?.theory ?? theoryPresets.xbar),treeText(tree)).toBeUndefined();
      expect(syntaxTerminals(tree)).toEqual(syntaxTerminals(basis));
      const sites=movementSteps(tree,displayMovements(tree,true),new Set(tree.nodes.map(node=>node.id)));
      for (const index of [1,2]) {
        const gaps=sites.filter(site=>site.index===index);
        expect(gaps,treeText(tree)).toHaveLength(2);
        expect(gaps.every(site=>site.target===site.antecedent && site.target===gaps[0].target)).toBe(true);
      }
    }
  });

it('does not extend an object chain through a complete or separately questioned conjunct',()=>{
  for (const ending of ['left', 'sleep', 'eat lunch']) {
    const source='What did John buy and Mary '+ending+'?';
    expect(steps(english(drawTree(source),source))).toEqual(['VP→WHNP']);
  }
  const two='What did John buy and what did Mary sell?';
  const pairs=displayMovements(english(drawTree(two),two),true);
  expect(pairs.map(pair=>pair.index)).toEqual([1,2]);
});

it.each(['Who was invited and praised?', 'Who was invited and then promoted?'])('connects parallel passive arguments through the common subject in %s', source => {
  const result = projectTreeInput(source,'xbar');
  const basis = english(result.basis!,source);
  expect(steps(basis)).toEqual(['S→WHNP','VP→S','VP→S']);
  for (const tree of [english(result.diagram,source), convertTheory(basis,theoryPresets.gb), convertTheory(basis,theoryPresets.minimalist)]) {
    expect(analysisIssue(tree,tree.analysis?.theory ?? theoryPresets.xbar),treeText(tree)).toBeUndefined();
    const pairs = displayMovements(tree,true).filter(pair=>pair.index===1);
    const sites = movementSteps(tree,pairs,new Set(tree.nodes.map(node=>node.id)));
    const upper = sites.find(site=>site.target===site.antecedent)!;
    expect(sites.filter(site=>site.target===upper.trace),treeText(tree)).toHaveLength(2);
  }
});

it('keeps passive subjects distinct from an active continuation and a cleft focus',()=>{
  const overt='Mary was invited and praised.';
  expect(steps(english(drawTree(overt),overt))).toEqual(['VP→NP','VP→NP']);
  const active='Who was invited and then left?';
  expect(steps(english(drawTree(active),active))).toEqual(['S→WHNP','VP→S']);
  for (const source of [overt,active,'Who was it that won?']) {
    const basis=english(drawTree(source),source);
    for (const config of [theoryPresets.xbar,theoryPresets.gb,theoryPresets.minimalist]) {
      const tree=config===theoryPresets.xbar ? english(drawTree(source,'xbar'),source) : convertTheory(basis,config);
      expect(analysisIssue(tree,config),treeText(tree)).toBeUndefined();
    }
  }
});

it('completes a passive in the projected model analysis without adding gaps to written input', () => {
  const source='Who was invited?';
  const output='(S1 (SBARQ (WHNP (WP Who)) (SQ (VBD was) (VP (VBN invited))) (. ?)))';
  const basis=projectTreeModel({source,form:'xbar',output}).basis!;
  expect(steps(english(basis,source))).toEqual(['S→WHNP','VP→S']);
  const manual='[SBARQ [WHNP_i Who] [S t_i [VP [VBD was] [VP [VBN invited]]]]]';
  expect(treeText(drawTree(manual))).toBe(manual);
});

it('keeps a stranded P distinct from a separate passive argument', () => {
  const source='Who was talked to?';
  const tree=english(drawTree(source),source);
  expect(treeText(tree)).toContain('[VBN talked] [PP [IN to] t₁]');
  expect(steps(tree)).toEqual(['PP→S','S→WHNP']);
  expect(treeText(convertTheory(tree,theoryPresets.minimalist))).toContain('[P to] ⟨Who⟩₁');
  for (const two of ['Who was the book given to?', 'Who was the present given to?']) {
    const separate=english(drawTree(two),two);
    expect(treeText(separate)).toContain('[VBN given] t₁ [PP [IN to] t₂]');
    expect(steps(separate)).toEqual(['PP→WHNP','VP→NP']);
  }
});

it.each(['Who has sung?', 'Who has been singing?', 'Who has been happy?', 'Who was happy?'])(
  'does not put the subject in a passive object position in %s', source => {
    const basis=english(drawTree(source),source);
    expect(steps(basis)).toEqual(['S→WHNP']);
    const projected=convertTheory(basis,theoryPresets.minimalist);
    expect(steps(projected)).toContain(source==='Who was happy?' ? 'VP→TP' : 'vP→TP');
    expect(treeText(projected)).not.toMatch(/\[V (?:sung|been|singing)\] ⟨Who⟩/u);
  });

it.each(['Who is behind you?', 'Who is above me?', 'Who is in the room?', 'Who is that tall?'])(
  'keeps an overt predicate with a WH subject in %s', source => {
    const tree = english(drawTree(source,'xbar'),source);
    expect(steps(tree)).toEqual(['NP→NP','V→T']);
    expect(treeText(tree)).toContain('[C ∅]');
  });

it.each(['Who exactly are you?', 'Who are you guys?', 'Who are you, John?', 'What’s he doing?', 'What is it called?'])(
  'preserves the CCG derivation without drawing a movement arrow in %s', source => {
    const tree = drawTree(source,'ccg');
    expect(analysisIssue(tree,theoryPresets.basic),treeText(tree)).toBeUndefined();
    expect(displayMovements(tree,true)).toEqual([]);
  });

it('separates the patient and predicative complement of a naming passive', () => {
  const source = 'What is it called?';
  expect(treeText(drawTree(source))).toMatch(/What₂.*it₁.*VBN called\] t₁ t₂/u);
  expect(treeText(drawTree(source,'dependency'))).toContain('1 What 4 xcomp');
});

it.each([
  ['“Who are you?” said the man.', 3], ['He asked, “Who are you?”', 3],
  ['Who are you and what do you want?', 5], ['Who is the man they both know?', 4],
  ['Tell me who you are.', 3], ['Who do you think is here?', 3],
] as const)('respects the clause boundaries of %s', (source, links) => {
  const result = projectTreeInput(source,'xbar');
  for (const tree of [english(result.diagram,source), convertTheory(english(result.basis!,source),theoryPresets.xbar)]) {
    expect(analysisIssue(tree,theoryPresets.xbar),treeText(tree)).toBeUndefined();
    expect(displayMovements(tree,true)).toHaveLength(links);
    expect(syntaxTerminals(tree).join('')).toBe(source.replaceAll(' ',''));
  }
});

it.each(['Who is John?', 'Who is the teacher?'])('keeps the two roles distinct for %s', source => {
  const result = projectTreeInput(source, 'xbar');
  expect(result.readings).toHaveLength(2);
  const [predicate, subject] = result.readings!;
  expect(treeText(predicate.basis!)).toContain('[NP t');
  expect(treeText(subject.basis!)).toContain('[S t');
  expect(treeText(subject.diagram)).toContain('[C ∅]');
  for (const { basis } of result.readings!) {
    const tree = convertTheory(english(basis!,source), theoryPresets.minimalist);
    expect(syntaxTerminals(tree).join('')).toBe(source.replaceAll(' ', ''));
    expect(analysisIssue(tree,theoryPresets.minimalist)).toBeUndefined();
  }
});

it('does not rewrite a supplied tree or guess an alternative subject for a personal pronoun', () => {
  const input = '[SBARQ [WHNP [WP Who]] [VP [VBP are] [NP [PRP you]]]]';
  expect(treeText(drawTree(input))).toBe(input);
  expect(projectTreeInput('Who are you?', 'xbar').readings).toEqual([]);
});
