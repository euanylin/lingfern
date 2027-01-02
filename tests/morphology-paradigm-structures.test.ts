import { zlibSync } from 'fflate';
import { expect, it } from 'vitest';
import { analyzeWord } from '../src/shared/morphology';
import { analyze } from '../src/shared/morphology-de';
import { combine, diagram, part, root } from '../src/shared/morphology-engine';
import { paradigmAnalyzer } from '../src/shared/morphology-paradigm-analyzer';
import { createWordIndex } from '../src/shared/morphology-paradigms';
import { addedWordReadings, candidateChoices } from '../src/shared/tree-candidates';
import { maxNodes, treeDiagramSchema, validTreeText, type Analysis } from '../src/shared/tree-diagram';

const options = { language:'de', convention:'standard' };
const metadata: Analysis = { ...options, mode:'morphology', original:'vorpalen' };
const pack = (language:string, data:object) => {
  const raw = new TextEncoder().encode(JSON.stringify({compounds:[],...data}));
  return { language, size:raw.length, packed:btoa(String.fromCharCode(...zlibSync(raw))) };
};

it('retains an unexpanded verb stem when a nominal derivation fills the last slot',()=>{
  const dict = pack('de',{
    cells:['Mood=Ind Tense=Pres Person=1 Number=Plur','Mood=Ind Tense=Pres Person=3 Number=Plur','VerbForm=Inf'],
    rules:['\t\t0','\t\t1','\t\t2'], patterns:['V 0 1 2\tvorpalen palen','N\tvorpal vorpalen'],
    derivations:['VV\t\tvor\tvor-\tpalen'], stems:['NN vorpal vorpalen en'],
  });
  const german = paradigmAnalyzer('de',dict);
  for (const convention of ['standard','zero']) {
    const opts = {...options,convention};
    const six = german.analyze('vorpalen',opts);
    const choices = german.analyze('vorpalen',opts,true);
    expect(six).toHaveLength(6);
    expect(choices.slice(0,6)).toEqual(six);
    expect(choices).toHaveLength(7);
    expect(six[5].nodes[0].morph).toMatchObject({pos:'N',operation:'derivation'});
    const expanded = six[convention === 'zero' ? 0 : 3];
    expect(choices[6].nodes[0].morph).toEqual(expanded.nodes[0].morph);
    expect(choices[6].nodes[1].children).toEqual([]);
    expect(expanded.nodes[1].children).toHaveLength(2);
  }
});

it('lists distinct finite structures after the ranked readings of a participle',()=>{
  const ranked = analyze('begriffen',options);
  const full = analyzeWord('begriffen',options);
  expect(ranked).toHaveLength(6);
  expect(full.slice(0,6)).toEqual(ranked);
  expect(full).toHaveLength(8);
  const details = candidateChoices(full.map(diagram=>({diagram}))).map(item=>item.detail);
  expect(new Set(details).size).toBe(full.length);
  for (const tree of full.slice(6)) {
    expect(treeDiagramSchema.parse(tree)).toEqual(tree);
    expect(ranked.some(t=>t.nodes[0].morph?.features === tree.nodes[0].morph?.features)).toBe(true);
    expect(ranked.map(t=>t.nodes)).not.toContainEqual(tree.nodes);
  }
  full[0].nodes[0].morph!.note = 'Edited';
  expect(analyzeWord('begriffen',options).slice(0,6)).toEqual(ranked);
});

it('only appends new structures if every saved reading still matches',()=>{
  const incoming = analyzeWord('begriffen',options).map(diagram=>({diagram}));
  const saved = structuredClone(incoming.slice(0,6).reverse());
  saved[0].diagram.nodes[1].label = 'Edited';
  expect(addedWordReadings(saved,incoming)).toEqual(incoming.slice(6));
  expect(addedWordReadings(incoming,incoming)).toBeUndefined();
  expect(addedWordReadings(saved.slice(1),incoming)).toBeUndefined();
  expect(addedWordReadings([...saved.slice(1),saved[1]],incoming)).toBeUndefined();
  expect(addedWordReadings(saved,[...incoming,incoming[0]])).toBeUndefined();
  saved[0].diagram.analysis!.original = 'other';
  expect(addedWordReadings(saved,incoming)).toBeUndefined();
});

it('keeps reverse edits in dictionary order and separates features by category',()=>{
  const dict = createWordIndex('hu',pack('hu',{
    cells:['Case=Nom','Degree=Cmp','Mood=Ind'], rules:['\te\t0','\te\t1','\te\t2'],
    patterns:['V 2\tpon','J 1\tpon','N 0\tpon','N\tponka'], derivations:['NN\t\tka\t-ka\tpon'],
  }));
  expect([...dict.cells('pone')].map(c=>[c.pos,c.features])).toEqual([
    ['N','Case=Nom'],['Adj','Degree=Cmp'],['V','Mood=Ind'],
  ]);
  expect([...dict.cells('pone','Adj')]).toEqual([{base:'pon',pos:'Adj',features:'Degree=Cmp'}]);
  expect(dict.hasForms('pon','V')).toBe(true);
  expect(dict.hasForms('ponka','N')).toBe(false);
});

it('produces independent nodes and preserves schema output for indexed parts',()=>{
  const base = root('palen','V');
  const pair = combine('vorpalen',{operation:'derivation'},root('vor'),base,'attaches');
  const tree = part('vorpalen',{note:'a'.repeat(1500)},pair,base);
  const fast = diagram(tree,metadata,true);
  expect(JSON.stringify(fast)).toBe(JSON.stringify(diagram(tree,metadata)));
  expect(fast.nodes[2].morph?.links?.[0].target).toBe(fast.nodes[3].id);
  fast.nodes[3].morph!.form = 'changed';
  expect(fast.nodes[4].morph?.form).toBe('palen');
  expect(base.info.form).toBe('palen');
  const ranged = combine(' a ',{},base,base,' inside ','a|b');
  expect(diagram(ranged,metadata,true)).toEqual(diagram(ranged,metadata));
});

it('rejects malformed labels, links, metadata and excessive indexed trees',()=>{
  const pair = combine('ab',{},root('a'),root('b'),'attaches');
  const link = pair.references[0];
  for (const tree of [
    part('a',{form:'a'.repeat(201)}),part('a',{note:'a'.repeat(1501)}),part('x'.repeat(201),{}),
    part('a',{links:[{target:'n2',relation:'invalid'}]}),part(' ',{}),part('a\u0000b',{}),
    {...pair,references:[link,link]}, {...pair,references:[{...link,to:0}]},
    {...pair,references:[{...link,to:2}]}, {...pair,references:[{...link,relation:' '}]},
    part('x',{},...Array(maxNodes).fill(root('x'))),
  ]) expect(()=>diagram(tree,metadata,true)).toThrow();
  expect(()=>diagram(pair,{...metadata,language:'!'},true)).toThrow();
  expect(()=>diagram(pair,{...metadata,mode:'syntax'},true)).toThrow();
  expect(validTreeText('می\u200cروم')).toBe(true);
  for (const text of ['\u200d','a\u200c','a\u200db\u0001','\u0000']) expect(validTreeText(text)).toBe(false);
});
