import { zlibSync } from 'fflate';
import { expect, it } from 'vitest';
import { analyzeWord } from '../src/shared/morphology';
import { createWordIndex } from '../src/shared/morphology-paradigms';
import type { TreeDiagram } from '../src/shared/tree-diagram';

const de=(word:string,context?:string,pos?:string)=>
  analyzeWord(word,{language:'de',convention:'standard',context,pos});
const hu=(word:string,context?:string,pos?:string)=>
  analyzeWord(word,{language:'hu',convention:'standard',context,pos});
const leaves=(tree:TreeDiagram)=>tree.nodes.filter(n=>!n.children.length).map(n=>n.label);

it('keeps a German nominal stem alongside a particle verb in a full picker',()=>{
  const choices=de('abbilden');
  expect(choices[0].nodes[0].morph?.pos).toBe('V');
  const nominal=de('ab- + bild + -en')[0];
  expect(nominal.nodes[0].morph).toMatchObject({pos:'N',operation:'derivation'});
  expect(choices.map(t=>t.nodes)).toContainEqual(nominal.nodes);
  expect(leaves(de('Ab- + Bild + -en')[0])).toEqual(['ab-','Bild','-en']);
  for(const convention of ['standard','zero'] as const){
    const nouns=analyzeWord('abbilden',{language:'de',convention,pos:'Nomen'});
    expect(nouns.map(t=>t.nodes)).toContainEqual(nominal.nodes);
    expect(nouns[0].nodes[0].morph?.pos).toBe('N');
    const verbs=analyzeWord('abbilden',{language:'de',convention,pos:'Verb'});
    expect(verbs.every(t=>t.nodes[0].morph?.pos==='V')).toBe(true);
  }
  const zero=analyzeWord('abbilden',{language:'de',convention:'zero'});
  expect(zero.map(t=>t.nodes)).toContainEqual(nominal.nodes);
  expect(zero[0].nodes.some(n=>n.morph?.roles==='zero')).toBe(true);
});

it('restores inseparable prefixes without adding a second participle marker',()=>{
  for(const [lemma,word,invalid] of [
    ['erhärten','erhärtet','ergehärtet'],['verweben','verwebt','vergewebt'],['erlöschen','erloschen','ergelöscht'],
  ]){
    const tree=de(word,'es ist '+word)[0];
    expect(tree.nodes[0].morph).toMatchObject({features:'VerbForm=Part Tense=Past',operation:'inflection'});
    expect(tree.nodes[1].label).toBe(lemma);
    expect(de(invalid)[0].analysis?.reading).toBeUndefined();
  }
  expect(de('abgebildet')[0].nodes[0].morph?.operation).toBe('circumfixation');
});

it('distinguishes strong dative endings and respects agreement and verb cues',()=>{
  const dat=(context?:string)=>de('handlichem',context)[0].nodes[0].morph?.features;
  expect(dat()).toBe('Case=Dat Gender=Neut Number=Sing');
  expect(dat('mit handlichem Gerät')).toBe('Case=Dat Gender=Neut Number=Sing');
  expect(dat('mit handlichem Koffer')).toBe('Case=Dat Gender=Masc Number=Sing');
  expect(de('wässern')[0].nodes[0].morph?.features).toContain('Case=Dat');
  expect(de('wässern','wir wässern')[0].nodes[0].morph?.pos).toBe('V');
  expect(de('wässern',undefined,'Verb')[0].nodes[0].morph?.pos).toBe('V');
  const context='ein schlichter Mann';
  expect(de('schlichter',context)[0].nodes[0].morph).toMatchObject({
    pos:'Adj',features:'Case=Nom Gender=Masc Number=Sing',
  });
  expect(de('schlichter',context,'Nomen')[0].nodes[0].morph?.pos).toBe('N');
});

it.each([
  ['gombászik','gomba + -ász + -ik','gomba → gombász → gombászik'],
  ['tünékenység','tűnik + -ékeny + -ség','tűnik → tünékeny → tünékenység'],
  ['megnevez','meg- + név + -ez','név → nevez → megnevez'],
])('accepts the attested boundaries and intermediate forms of %s',(word,marked,steps)=>{
  const explicit=hu(marked)[0];
  expect(explicit.analysis?.original).toBe(word);
  expect(explicit.nodes[0].morph?.operation).toBe('derivation');
  expect(hu(word).map(t=>t.nodes)).toContainEqual(explicit.nodes);
  expect(leaves(hu(steps)[0])).toEqual(leaves(explicit));
});

it('keeps the modifier in both the full compound and the source head relation',()=>{
  const choices=hu('munkavállalókkal');
  const marked=hu('munka + vállal + -ó + -k + -val')[0];
  expect(choices[0].nodes).toEqual(marked.nodes);
  expect(leaves(marked)).toEqual(['munka','vállal','-ó','-k','-val']);
  expect(marked.nodes[0].morph?.features).toBe('Case=Ins Number=Plur');
  const head=choices.find(t=>t.analysis?.reading?.startsWith('MorphyNet · '));
  expect(head?.nodes.find(n=>n.label==='munkavállaló')?.morph).toMatchObject({
    operation:'derivation',sources:'MorphyNet',note:'munka + (vállal + -ó)',
  });
  expect(head?.nodes.find(n=>n.label==='vállal')?.morph?.surface).toBe('munkavállal');
  expect(hu('vállal + -ó')[0].analysis?.original).toBe('vállaló');
  expect(hu('vállal + -ó + -k + -val').some(t=>t.analysis?.original==='munkavállalókkal')).toBe(false);
});

it('preserves alternative Hungarian stems and explicit grammatical cues',()=>{
  expect(leaves(hu('meg- + név + -ez + -nének')[0])).toEqual(['meg-','név','-ez','-nének']);
  expect(leaves(hu('megvitattam')[0])).toContain('vita');
  expect(hu('várunk')[0].nodes[0].morph?.pos).toBe('V');
  expect(hu('várunk','a várunk')[0].nodes[0].morph?.pos).toBe('N');
  expect(hu('várunk',undefined,'főnév')[0].nodes[0].morph?.pos).toBe('N');
});

it('requires a recorded stem change for a short privative after a consonant',()=>{
  expect(hu('név + -tlen')[0].analysis?.reading).toBeUndefined();
  expect(hu('név + -telen')[0].analysis?.original).toBe('névtelen');
  expect(hu('tét + -tlen')[0].analysis?.original).toBe('tétlen');
  expect(hu('tapasztalat + -tlan')[0].analysis?.original).toBe('tapasztalatlan');
  expect(hu('gombá + -szik')[0].analysis?.reading).toBeUndefined();
});

it('reads older inventories and rejects inconsistent secondary stems',()=>{
  const pack=(stems?:unknown)=>{
    const raw=new TextEncoder().encode(JSON.stringify({cells:['Number=Plur'],rules:['\te\t0'],
      patterns:['N 0\tpark','N\tparken parkchen'],derivations:['NN\t\tchen\t-chen\tpark'],compounds:[],stems}));
    return {language:'de',size:raw.length,packed:btoa(String.fromCharCode(...zlibSync(raw)))};
  };
  const valid='NN park parken en';
  expect(createWordIndex('de',pack()).stems.size).toBe(0);
  expect(createWordIndex('de',pack([valid])).stems.get('parken')).toHaveLength(1);
  for(const stems of [null,{},[null],[valid,valid],['VN park parken en'],['NN par parken en'],
    ['NN park parken n'],['NN park parkchen chen'],['NN park parken en park']]){
    expect(()=>createWordIndex('de',pack(stems))).toThrow('MORPH_DATA');
  }
});
