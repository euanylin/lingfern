import { expect, it } from 'vitest';
import { drawTree, projectTreeInput, projectTreeModel, treeDiagramSchema, treeForms, treeSource } from '../src/shared/tree';
import { candidateChoices } from '../src/shared/tree-candidates';
import { analyzeWord } from '../src/shared/morphology';

const sentence = 'He killed the girl with the gun';
const pp = '(PP (IN with) (NP (DT the) (NN gun)))';

it('distinguishes a modifier of a coordinated object from one of its last member',()=>{
  const source = 'We met the dancers and the actors from Rome.';
  const {readings=[]} = projectTreeInput(source,'dependency');
  expect(readings.map(r=>r.reading)).toEqual([
    'from Rome · PP←VP (met)', 'from Rome · PP←NP (the dancers and the actors)', 'from Rome · PP←NP (actors)',
  ]);
  expect(readings.map(r=>treeSource(r.diagram).split('\n')[8])).toEqual(['9 Rome 2 obl','9 Rome 4 nmod','9 Rome 7 nmod']);
  for(const [head,role] of [[2,'obl'],[4,'nmod'],[7,'nmod']] as const) {
    const rows = [
      ['We',2,'nsubj'],['met',0,'root'],['the',4,'det'],['dancers',2,'obj'],['and',7,'cc'],
      ['the',7,'det'],['actors',4,'conj'],['from',9,'case'],['Rome',head,role],['.',2,'punct'],
    ];
    const output = rows.map(([w,h,r],i)=>[i+1,w,w,'_','_','_',h,r,'_','_'].join('\t')).join('\n');
    const {readings:choices=[]} = projectTreeModel({source,output,form:'dependency',dependencyEngine:'stanza'});
    const actual = choices.map(r=>treeSource(r.diagram).split('\n')[8]);
    expect(actual[0]).toEqual(`9 Rome ${head} ${role}`);
    expect(actual.sort()).toEqual(['9 Rome 2 obl','9 Rome 4 nmod','9 Rome 7 nmod']);
  }
});

it.each(['We put the keys and the bags on the table.', 'I saw the dancer and the poet on Tuesday.'])(
  'does not offer three attachments for a selected or temporal PP in %s', source=>{
    expect(projectTreeInput(source,'dependency').readings ?? []).toEqual([]);
  },
);

it.each(treeForms)('projects both attachment sites in %s without changing the default', form=>{
  const {diagram,readings=[]} = projectTreeInput(sentence,form);
  expect(diagram).toEqual(drawTree(sentence,form));
  expect(readings.map(r=>r.reading)).toEqual(['with the gun · PP←VP (killed)','with the gun · PP←NP (girl)']);
  const source = readings.map(r=>treeSource(treeDiagramSchema.parse(r.diagram)));
  expect(source[0]).not.toEqual(source[1]);
  if (form === 'dependency') {
    expect(source[0]).toContain('7 gun 2 obl');
    expect(source[1]).toContain('7 gun 4 nmod');
  }
  if (form === 'xbar') {
    expect(source[0]).toContain("[V' [V' [V killed]");
    expect(source[1]).toContain("[N' [N' [N girl]] [PP ");
  }
  readings[1].diagram.nodes[0].label = 'Edited';
  expect(readings[0].diagram.nodes[0].label).not.toBe('Edited');
});

it('respects the installed parser’s preferred attachment and also offers the other host',()=>{
  for (const nominal of [true,false]) {
    const object = '(NP (DT the) (NN girl))';
    const output = '(S1 (S (NP (PRP He)) (VP (VBD killed) '+(nominal?'(NP '+object+' '+pp+')':object+' '+pp)+')))';
    const {readings=[]} = projectTreeModel({source:sentence,form:'xbar',output});
    expect(readings).toHaveLength(2);
    expect(readings[Number(!nominal)].reading).toContain('NP (girl)');
    expect(readings[Number(nominal)].reading).toContain('VP (killed)');
    const choices = candidateChoices(readings.map(({diagram,reading})=>({diagram:{...diagram,
      analysis:{mode:'syntax',language:'en',convention:'standard',original:sentence,reading}}})));
    expect(choices.map(item=>item.label)).toEqual([sentence,sentence]);
    expect(choices[Number(!nominal)].detail).toBe("with the gun · PP←N' (girl)");
    expect(choices[Number(nominal)].detail).toBe("with the gun · PP←V' (killed)");
  }
});

it('keeps the model categories when moving a CCG modifier between NP and predicate',()=>{
  const output = '(<T S[dcl] 1 2> (<L NP POS POS He NP>) (<T S[dcl]\\NP 0 2> '+
    '(<L (S[dcl]\\NP)/NP POS POS killed (S[dcl]\\NP)/NP>) (<T NP 0 2> '+
    '(<T NP 1 2> (<L NP[nb]/N POS POS the NP[nb]/N>) (<L N POS POS girl N>)) '+
    '(<T NP\\NP 0 2> (<L (NP\\NP)/NP POS POS with (NP\\NP)/NP>) '+
    '(<T NP 1 2> (<L NP[nb]/N POS POS the NP[nb]/N>) (<L N POS POS gun N>))))))';
  const {readings=[]} = projectTreeModel({source:sentence,form:'ccg',output});
  expect(readings.map(r=>r.reading)).toEqual(['with the gun · PP←NP (girl)','with the gun · PP←VP (killed)']);
  expect(treeSource(readings[0].diagram)).toContain('with|(NP\\NP)/NP');
  expect(treeSource(readings[1].diagram)).toContain('with|((S\\NP)\\(S\\NP))/NP');
  expect(treeSource(readings[1].diagram)).toContain('killed|(S[dcl]\\NP)/NP');
  expect(projectTreeInput(output,'ccg').readings).toBeUndefined();
});

it('keeps model word order and dependency labels when an object modifier becomes an oblique',()=>{
  const output = [
    '1 He he PRON PRP _ 2 nsubj _ _',
    '2 killed kill VERB VBD _ 0 root _ _',
    '3 the the DET DT _ 4 det _ _',
    '4 girl girl NOUN NN _ 2 obj _ _',
    '5 with with ADP IN _ 7 case _ _',
    '6 the the DET DT _ 7 det _ _',
    '7 gun gun NOUN NN _ 4 nmod _ _',
  ].join('\n').replaceAll(' ','\t');
  const {readings=[]} = projectTreeModel({source:sentence,form:'dependency',output});
  expect(readings.map(r=>r.reading)).toEqual(['with the gun · PP←NP (girl)','with the gun · PP←VP (killed)']);
  expect(treeSource(readings[1].diagram)).toBe(treeSource(readings[0].diagram).replace('7 gun 4 nmod','7 gun 2 obl'));
});

it('sends only serializable data back to the editor for an interrupted question',()=>{
  const input = '“Where,” she asked him, “are you going?”';
  const result = structuredClone(projectTreeInput(input,'ccg'));
  expect(result.diagram.nodes[0].label).toBe('S[wq]');
  expect(result.readings).toBeUndefined();
});

it('considers successive adjuncts separately without moving a selected complement',()=>{
  const {readings=[]} = projectTreeInput('I saw the man on the hill with a telescope.');
  expect(readings.slice(1).map(r=>r.reading)).toEqual(['on the hill · PP←NP (man)','with a telescope · PP←NP (hill)']);
  const picture = projectTreeInput('She took a picture of the boy with a camera.');
  expect(picture.readings?.map(r=>r.reading)).toEqual(['with a camera · PP←VP (took)','with a camera · PP←NP (picture)']);
});

it.each([
  ['I saw the man with a telescope.', 'PP←VP','PP←NP'],
  ['She watched the boy with binoculars.', 'PP←VP','PP←NP'],
  ['The boy saw a woman in the park.', 'PP←VP','PP←NP'],
  ['Visiting relatives can be boring.', 'VBG + NP','· NP'],
  ['Flying planes can be dangerous.', 'VBG + NP','· NP'],
  ['They are cooking apples.', 'VBG + NP','· NP'],
  ['I saw her duck.', 'PRP$ + NN','PRP + VB'],
  ['They watched her dance.', 'PRP$ + NN','PRP + VB'],
  ['old men and women', 'old · men','old · men and women'],
  ['The young boys and girls arrived.', 'young · boys','young · boys and girls'],
])('keeps independently editable local readings for %s',(text,first,second)=>{
  const {readings=[]} = projectTreeInput(text);
  expect(readings).toHaveLength(2);
  expect(readings[0].reading).toContain(first);
  expect(readings[1].reading).toContain(second);
  expect(readings[0].diagram.nodes.filter(n=>!n.children.length).map(n=>n.label))
    .toEqual(readings[1].diagram.nodes.filter(n=>!n.children.length).map(n=>n.label));
});

it.each(treeForms)('offers a lexicalized object and an observed event in %s', form => {
  const { diagram, readings = [] } = projectTreeInput('I saw the bus stop.', form);
  expect(readings.map(r => r.reading)).toEqual(['the bus stop · NP', 'the bus stop · NP + VB']);
  expect(readings[0].diagram).toEqual(diagram);
  const [place, event] = readings.map(r => treeSource(treeDiagramSchema.parse(r.diagram)));
  expect(place).not.toEqual(event);
  if (form === 'dependency') {
    expect(place).toContain('4 bus 5 compound\n5 stop 2 obj');
    expect(event).toContain('4 bus 2 obj\n5 stop 2 xcomp');
    for (const text of [place, event]) expect(text).toContain('6 . 2 punct');
  }
});

it.each(['The cat sleeps.', 'The man with the hat smiled.', 'She put the book on the table.',
  'I saw my friend in 1998.', 'She met her teacher on Monday.',
  'I saw the office building.', 'They repaired the bus stop.', 'They heard the children laugh.',
  'I saw her sister.', 'The boy opened the door.', 'I saw the picture of the girl.',
  '[S [NP [PRP I]] [VP [VBD saw] [NP [NN birds]] [PP [IN with] [NP [NNS binoculars]]]]]'])
('does not add readings to unambiguous or explicitly bracketed input %s',text=>{
  expect(projectTreeInput(text).readings ?? []).toEqual([]);
});

it('keeps supported alternatives for affix scope and independent words that look like inflections',()=>{
  for (const input of ['untieable','un + tie + able','unbendable','unpackable','unbuttonable']) {
    const choices = analyzeWord(input);
    expect(choices,input).toHaveLength(2);
    expect(choices.map(d=>d.nodes[1].morph?.roles?.split(',')[0]).sort()).toEqual(['base','prefix']);
  }
  expect(analyzeWord('saw').map(d=>d.nodes[0].morph?.pos)).toContain('N');
  expect(analyzeWord('rose').map(d=>d.nodes[0].morph?.pos)).toContain('N');
  const details = candidateChoices(analyzeWord('unionized').map(diagram=>({diagram}))).map(item=>item.detail);
  expect(details.some(detail=>detail?.includes('VerbForm=Part'))).toBe(true);
  expect(new Set(details).size).toBe(details.length);
  for (const text of ['unreadable','unbelievable','unhappiness','unthinkable','unzip','unknownxyzable','un- + lockable','unlock + -able']) {
    expect(analyzeWord(text),text).toHaveLength(1);
  }
});
