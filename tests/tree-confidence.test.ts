import { expect, it } from 'vitest';
import { compareDependencies, syntaxReview } from '../src/shared/tree-confidence';
import { readingContrast, candidateChoices } from '../src/shared/tree-candidates';
import { dependencyReadings } from '../src/shared/tree-ambiguity';
import { movementPairs } from '../src/shared/tree-movement';
import { drawTree, projectTreeInput, projectTreeModel, treeDiagramSchema, treeForms, treeSource, type TreeDiagram } from '../src/shared/tree';

const model = (rows: [string,number,string][]) => rows.map(([token,head,label],i) =>
  [i+1,token,token,'_','_','_',head,label,'_','_'].join('\t')).join('\n');

it('compares the same positions, including repeated tokens, without treating adjuncts or subtypes as core changes', () => {
  const input = '1 Cats 2 nsubj\n2 chase 0 root\n3 cats 2 obj\n4 near 5 case\n5 cats 2 obl\n6 . 2 punct';
  const tree = drawTree(input,'dependency');
  const compare = (value: string) => compareDependencies(tree,drawTree(value,'dependency'))?.uncertainCore;
  expect(compare(input.replace('2 obl','3 nmod').replace('2 punct','3 punct').replace('nsubj','nsubj:pass'))).toBe(false);
  expect(compare(input.replace('2 obj','2 obl').replace('5 cats 2 obl','5 cats 2 obj'))).toBe(true);
  expect(compare(input.replace('2 chase 0 root','2 chase 3 acl').replace('3 cats 2 obj','3 cats 0 root'))).toBe(true);
  expect(compare(input.replace('near','with'))).toBeUndefined();
  expect(compare(input.split('\n').slice(0,-1).join('\n'))).toBeUndefined();
});

it('keeps the enhanced choice on unusable, differently segmented or missing first passes', () => {
  const source = 'They waited at the station near the river.';
  const output = model([['They',2,'nsubj'],['waited',0,'root'],['at',5,'case'],['the',5,'det'],['station',2,'obl'],
    ['near',8,'case'],['the',8,'det'],['river',2,'obl'],['.',2,'punct']]);
  const parse = (baseline?: string) => projectTreeModel({source,output,baseline,form:'dependency',dependencyEngine:'stanza'});
  const first = parse();
  const second = output.replace('2\tobl\t_\t_\n9','5\tnmod\t_\t_\n9');
  for (const mismatch of ['', 'not a graph',second.replace('station','cafe'),second.replace('8\tcase','5\tcase'),
    second.replace('8\tdet','5\tdet'),second.replace('2\tobl','2\tobj')]) {
    const projected = parse(mismatch);
    expect(projected.diagram).toEqual(first.diagram);
    expect(projected.readings).toEqual([]);
  }
  const {diagram,readings = [],uncertainCore} = parse(second);
  expect(uncertainCore).toBeUndefined();
  expect(diagram).toEqual(first.diagram);
  expect(readings.map(r => r.reading)).toEqual(['near the river · PP←VP (waited)','near the river · PP←NP (station)']);
  expect(treeSource(readings[1].diagram)).toBe(treeSource(diagram).replace('8 river 2 obl','8 river 5 nmod'));
  const reverse = projectTreeModel({source,output:second,baseline:output,form:'dependency',dependencyEngine:'stanza'});
  expect(reverse.readings?.map(r => treeSource(r.diagram))).toEqual(readings.map(r => treeSource(r.diagram)).reverse());
});

it('does not duplicate a reading already supported by grammar or disturb an obligatory preposition', () => {
  for (const verb of ['saw','put']) {
    const source = 'He '+verb+' the book on the desk.';
    const output = model([['He',2,'nsubj'],[verb,0,'root'],['the',4,'det'],['book',2,'obj'],
      ['on',7,'case'],['the',7,'det'],['desk',2,'obl'],['.',2,'punct']]);
    const baseline = output.replace('2\tobl','4\tnmod');
    const result = projectTreeModel({source,output,baseline,form:'dependency',dependencyEngine:'stanza'});
    expect(result.readings).toHaveLength(verb === 'saw' ? 2 : 0);
  }
});

it('moves only the time clause when the two models agree on the infinitive and the clause boundaries', () => {
  const source = 'They decided to leave before it rained.';
  const output = model([['They',2,'nsubj'],['decided',0,'root'],['to',4,'mark'],['leave',2,'xcomp'],
    ['before',7,'mark'],['it',7,'nsubj'],['rained',4,'advcl'],['.',2,'punct']]);
  const parse = (baseline: string) => projectTreeModel({source,output,baseline,form:'dependency',dependencyEngine:'stanza'});
  const other = output.replace('4\tadvcl','2\tadvcl');
  const {diagram,readings=[]} = parse(other);
  expect(readings.map(r => r.reading)).toEqual(['before it rained · SBAR←VP (leave)','before it rained · SBAR←VP (decided)']);
  expect(treeSource(readings[1].diagram)).toBe(treeSource(diagram).replace('7 rained 4 advcl','7 rained 2 advcl'));
  expect(parse(other.replace('7\tnsubj','4\tobj')).readings).toEqual([]);
  expect(parse(other.replace('2\txcomp','2\tadvcl')).readings).toEqual([]);
  expect(parse(output).readings).toEqual([]);
});

it('names a concrete review target and does not use length or ambiguity alone', () => {
  const core = drawTree('1 They 3 nsubj\n2 we 3 nsubj\n3 left 0 root','dependency');
  expect(syntaxReview(core)).toBe('reviewCore');
  const coordinated = 'The captain, the pilots and the crew arrived and started working while the passengers who had waited at the gate were boarding.';
  expect(syntaxReview(drawTree(coordinated,'dependency'))).toBe('reviewCoordination');
  const long = '1 She 2 nsubj\n2 left 0 root\n' + Array.from({length:42},(_,i) => (i+3)+' quickly 2 advmod').join('\n');
  expect(syntaxReview(drawTree(long,'dependency'))).toBeUndefined();
  for (const source of ['They slept.', 'I saw the man with a telescope.', 'The students who worked hard passed the test.']) {
    for (const form of treeForms) expect(syntaxReview(projectTreeInput(source,form).diagram)).toBeUndefined();
  }
});

it.each(treeForms.filter(form => form !== 'ccg'))('finds nested clauses underneath the %s display', form => {
  const text = 'The student said that the teacher thought that the principal knew that the class was ready.';
  const {diagram,basis} = projectTreeInput(text,form);
  expect(syntaxReview({...diagram,basis})).toBe('reviewClauses');
});

const source = 'I met the sister of the teacher who lives nearby.';
const keys = ['who lives nearby · SBAR←NP (sister)','who lives nearby · SBAR←NP (teacher)'];
it.each(treeForms)('compares two possible antecedents without changing words or the preferred %s tree', form => {
  const { diagram,readings=[] } = projectTreeInput(source,form);
  expect(readings.map(item => item.reading)).toEqual(keys);
  expect(diagram).toEqual(drawTree(source,form));
  expect(readings[0].diagram).toEqual(diagram);
  const [high,low] = readings.map(item => treeDiagramSchema.parse(structuredClone(item.diagram)));
  expect(treeSource(low)).not.toEqual(treeSource(high));
  const words = (tree:TreeDiagram) => tree.nodes.filter(n => !n.children.length).map(n => n.label);
  expect(words(high)).toEqual(words(low));
  const details = candidateChoices(readings.map(({diagram,reading}) => ({
    diagram:{ ...diagram,analysis:{mode:'syntax',language:'en',original:source,convention:'standard',reading} },
  }))).map(c => c.detail);
  if (form === 'dependency') {
    expect(treeSource(low)).toBe(treeSource(high).replace('9 lives 4 acl:relcl','9 lives 7 acl:relcl'));
    expect(details[1]).toBe('who lives nearby · acl:relcl← (teacher)');
    for (const current of [low,high]) {
      expect(dependencyReadings(current).map(item => treeSource(item.diagram)).sort()).toEqual([treeSource(low),treeSource(high)].sort());
    }
  }
  if (form === 'xbar') expect(details[1]).toBe("who lives nearby · CP←N' (teacher)");
  if (form === 'constituency' || form === 'xbar') {
    for (const tree of [high,low]) expect(movementPairs(tree.nodes,tree.root)).toHaveLength(1);
  }
});

it('accepts both installed phrase attachments and retains the parser preference', () => {
  const outer = '(NP (DT the) (NN sister))', inner = '(NP (DT the) (NN teacher))';
  const rc = '(SBAR (WHNP (WP who)) (S (VP (VBZ lives) (ADVP (RB nearby)))))';
  const p = (x:string) => '(NP '+outer+' (PP (IN of) '+x+'))';
  for (const low of [true,false]) {
    const object = low ? p('(NP '+inner+' '+rc+')') : '(NP '+p(inner)+' '+rc+')';
    const output = '(S1 (S (NP (PRP I)) (VP (VBD met) '+object+') (. .)))';
    const { readings=[] } = projectTreeModel({source,output,form:'constituency'});
    expect(readings.map(r => r.reading)).toEqual(low ? [...keys].reverse() : keys);
  }
});

it.each(['I met the students of the professor who lives nearby.', 'I saw the photo of the teacher who lives nearby.',
  'I met the sister of the teacher, who lives nearby.', 'I met the mother of the mother who lives nearby.',
  'The news of the accident that we heard yesterday was shocking.'])('avoids unsupported relative alternatives in %s', text => {
  const {diagram,readings} = projectTreeInput(text,'dependency');
  for (const list of [readings ?? [],dependencyReadings(diagram)]) expect(list.some(r => r.reading.includes('SBAR←NP'))).toBe(false);
});

it('summarises a shared contrast, excluding unrelated, identical and multi-site readings', () => {
  expect(readingContrast(keys[0],keys[1])).toEqual({modifier:'who lives nearby',first:'sister',second:'teacher'});
  expect(readingContrast('before they submitted their f… · SBAR←VP (read)','before they submitted their f… · SBAR←VP (recommend)'))
    .toEqual({modifier:'before …',first:'read',second:'recommend'});
  expect(readingContrast(keys[0],keys[0])).toBeUndefined();
  expect(readingContrast(keys[0],keys[1].replace('lives','works'))).toBeUndefined();
  expect(readingContrast(keys.join(' · '),keys[1])).toBeUndefined();
  expect(readingContrast('her duck · PRP$ + NN','her duck · PRP + VB')).toEqual({word:'duck'});
  expect(readingContrast('the bus stop · NP + VB','the bus stop · NP')).toEqual({word:'stop'});
  expect(readingContrast('young · boys and girls','young · boys')).toEqual({modifier:'young',first:'boys and girls',second:'boys'});
});

it('reserves room for both heads in the picker without shortening the saved keys', () => {
  const original = 'She said that the teacher left before the children finished their science project.';
  const diagram = drawTree(original,'dependency');
  const items = ['said','left'].map(head => ({diagram:{...diagram,analysis:{
    mode:'syntax' as const, language:'en', convention:'standard', original,
    reading:'before the children finished … · SBAR←VP ('+head+')',
  }}}));
  const choices = candidateChoices(items);
  expect(choices.map(item => item.detail)).toEqual(['before … · advcl← (said)','before … · advcl← (left)']);
  expect(items[0].diagram.analysis.reading).toContain('the children finished');
});

it('retains stable and distinct choices for repeated modifiers after the menu order changes', () => {
  const input = 'I saw the man with a telescope and she saw the man with a telescope.';
  const { diagram,readings=[] } = projectTreeInput(input,'dependency');
  expect(readings).toHaveLength(3);
  const keys = readings.map(r => r.reading);
  expect(new Set(keys).size).toBe(3);
  expect(dependencyReadings(diagram).map(r => r.reading)).toEqual(keys);
  expect(projectTreeInput(input,'xbar').readings?.map(r => r.reading)).toEqual(keys);
});

it.each(['I saw her duck.', 'They watched her dance.', 'I saw the bus stop.'])(
  'reconstructs the same nominal and event alternatives from either dependency reading of %s', text => {
    const {readings=[]} = projectTreeInput(text,'dependency');
    expect(readings).toHaveLength(2);
    const encode = ({diagram,reading}:typeof readings[number]) => reading + '\n' + treeSource(diagram);
    for (const choice of readings) {
      const options = dependencyReadings(choice.diagram);
      expect(options.map(encode).sort()).toEqual(readings.map(encode).sort());
      expect(options[0].diagram).toEqual(choice.diagram);
    }
  },
);

it('retains a model’s preferred clausal complement and only offers a possessive when its subject permits one', () => {
  const diagram = drawTree('1 We 2 nsubj\n2 saw 0 root\n3 her 4 nsubj\n4 duck 2 ccomp\n5 . 2 punct','dependency');
  const readings = dependencyReadings(diagram);
  expect(readings.map(r => r.reading)).toEqual(['her duck · PRP + VB','her duck · PRP$ + NN']);
  expect(treeSource(readings[0].diagram)).toBe(treeSource(diagram));
  expect(treeSource(readings[1].diagram)).toContain('3 her 4 nmod:poss\n4 duck 2 obj');
  expect(dependencyReadings(drawTree(treeSource(diagram).replace('her','him'),'dependency'))).toEqual([]);
});

it.each(['I saw her face.', 'She heard her voice.', 'He saw her hand.', 'I saw her duck the question.',
  'I saw the new bus stop.', 'I saw the bus stop suddenly.'])('does not invent bare intransitive readings in %s', text => {
  const {diagram,readings} = projectTreeInput(text,'dependency');
  expect(readings ?? []).toEqual([]);
  expect(dependencyReadings(diagram)).toEqual([]);
});
