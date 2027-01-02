import { expect, it } from 'vitest';
import { analyzeWord } from '../src/shared/morphology';

const german=(word:string,context?:string,pos?:string)=>
  analyzeWord(word,{language:'de',convention:'standard',context,pos});
const hungarian=(word:string,context?:string)=>
  analyzeWord(word,{language:'hu',convention:'standard',context});

it('keeps German participles available alongside lexical and finite readings',()=>{
  const present=german('anfügend');
  expect(present[0].nodes[0].morph).toMatchObject({pos:'V',operation:'derivation'});
  expect(present.some(t=>t.nodes[0].morph?.features==='VerbForm=Part Tense=Pres')).toBe(true);
  expect(german('anfügend',undefined,'Verb')[0].nodes[0].morph?.features).toBe('VerbForm=Part Tense=Pres');
  expect(german('beeinflusst')[0].nodes[0].morph?.features).toContain('Person=2 Number=Sing');
  expect(german('beeinflusst','er beeinflusst die Wahl')[0].nodes[0].morph?.features).toContain('Person=3 Number=Sing');
  expect(german('beeinflusst','sie hat die Wahl beeinflusst')[0].nodes[0].morph?.features).toBe('VerbForm=Part Tense=Past');
});

it('respects German lexical stems, capitalization and explicit boundaries',()=>{
  expect(german('zusammenklang')[0].nodes[0].morph?.pos).toBe('N');
  expect(german('zusammenklang',undefined,'Verb')[0].nodes[0].morph?.pos).toBe('V');
  expect(german('vakzine')[0].nodes[0].morph?.features).toContain('Number=Plur');
  expect(german('Vakzine')[0].nodes).toHaveLength(1);
  const forms=german('unangemessenen');
  expect(forms[0].nodes[1]).toMatchObject({label:'unangemessen',children:[]});
  const explicit=german('un- + angemessen + -en')[0];
  expect(explicit.nodes[1].morph?.operation).toBe('derivation');
  expect(forms.map(t=>t.nodes)).toContainEqual(explicit.nodes);
});

it.each([
  ['ein aufregender Tag','Case=Nom Gender=Masc Number=Sing'],
  ['mit aufregender Musik','Case=Dat Gender=Fem Number=Sing'],
  ['wegen aufregender Spiele','Case=Gen Number=Plur'],
  ['noch aufregender als vorher','Degree=Cmp'],
  ['es wird aufregender. Spiele beginnen.','Degree=Cmp'],
])('distinguishes agreement and comparison in “%s”',(context,features)=>{
  expect(german('aufregender',context)[0].nodes[0].morph?.features).toBe(features);
});

it('keeps adjective ambiguity and honors a German noun override',()=>{
  const readings=german('aufregender');
  expect(readings[0].analysis?.uncertain).toBe(true);
  expect(readings.map(r=>r.nodes[0].morph?.features)).toEqual(expect.arrayContaining([
    'Case=Gen Number=Plur','Case=Nom Gender=Masc Number=Sing','Degree=Cmp',
  ]));
  expect(german('reicher','ein reicher Mann')[0].nodes[0].morph?.pos).toBe('Adj');
  expect(german('reicher','ein reicher Mann','Nomen')[0].nodes[0].morph?.pos).toBe('N');
});

it.each([
  ['epekő','epe + kő','epekövek','epe + kő + -ek'],
  ['hóvirág','hó + virág','hóvirágok','hó + virág + -ok'],
])('keeps the noun %s and its explicit compound in both numbers',(word,parts,plural,marked)=>{
  const choices=hungarian(word);
  expect(choices[0].nodes).toHaveLength(1);
  expect(choices[0].analysis?.uncertain).toBe(true);
  const compound=hungarian(parts)[0];
  expect(compound.nodes[0].morph?.operation).toBe('compound');
  expect(choices.map(t=>t.nodes)).toContainEqual(compound.nodes);
  const inflected=hungarian(marked)[0];
  expect(inflected.nodes[0].morph).toMatchObject({form:plural,features:'Case=Nom Number=Plur'});
  expect(inflected.nodes.some(n=>n.morph?.operation==='compound')).toBe(true);
  expect(hungarian(plural).map(t=>t.nodes)).toContainEqual(inflected.nodes);
});

it('retains regular Hungarian compounds, definite nouns and zero marking',()=>{
  for(const word of ['almafa','almalé','jókedv'])expect(hungarian(word)[0].nodes[0].morph?.operation).toBe('compound');
  expect(hungarian('lóhere','a lóhere')[0].nodes).toHaveLength(1);
  const zero=analyzeWord('lóhere',{language:'hu',convention:'zero'})[0];
  expect(zero.nodes[0].morph?.operation).toBe('zero inflection');
  expect(zero.nodes.some(n=>n.morph?.roles==='zero')).toBe(true);
});
