import { zlibSync } from 'fflate';
import { expect, it } from 'vitest';
import { analyzeWrittenWord, createTreeAnalyzerSession, treeAnalyzers, wordLanguage } from '../src/data/treeAnalyzers';
import { createTreeAnalysis } from '../src/data/treeAnalysis';
import { analyzeWord } from '../src/shared/morphology';
import { createTurkishIndex } from '../src/shared/morphology-tr-index';
import { convertTheory } from '../src/shared/theory-conversion';
import { treeDiagramSchema, treeSource, type TreeDiagram } from '../src/shared/tree';
import { morphologyFrameworks, theoryPresets } from '../src/shared/tree-theory';
import { diagnose } from '../src/shared/tree-validation';

const read=(word:string,context?:string,pos?:string)=>analyzeWord(word,{language:'tr',convention:'standard',context,pos});
const labels=(tree:TreeDiagram)=>tree.nodes.map(n=>n.label).join(' ');
const leaves=(tree:TreeDiagram)=>tree.nodes.filter(n=>!n.children.length).map(n=>n.label).join(' ');
const features=(tree:TreeDiagram)=>tree.nodes[0].morph?.features;

it('attaches plural, possessor and case successively to the complete preceding form',()=>{
  const [tree]=read('işlevlerimizden');
  expect(labels(tree)).toBe('işlevlerimizden işlevlerimiz işlevler işlev -ler -imiz -den');
  const [abl,poss,plural,root,ler,imiz,den]=tree.nodes;
  expect(root.morph?.sources).toContain('TRmorph');
  expect(ler.morph?.features).toBe('Number=Plur');
  expect(imiz.morph?.features).toBe('Person[psor]=1 Number[psor]=Plur');
  expect(den.morph?.features).toBe('Case=Abl');
  expect(abl.morph?.features).toBe('Number=Plur Person[psor]=1 Number[psor]=Plur Case=Abl');
  for(const [parent,base,suffix] of [[abl,poss,den],[poss,plural,imiz],[plural,root,ler]]){
    expect(parent.children).toEqual([base.id,suffix.id]);
    expect(suffix.morph).toMatchObject({roles:'suffix',links:[{relation:'attaches',target:base.id}]});
    expect(base.morph?.roles).toContain('stem');
  }
});

it.each([
  ['rengi','renk','reng'],['burnu','burun','burn'],['hakkım','hak','hakk'],
  ['kâğıdımız','kâğıt','kâğıd'],['kitabım','kitap','kitab'],['ağzından','ağız','ağz'],
  ['gidiyorum','git','gid'],['anlıyorum','anla','anl'],['okuyoruz','oku','ok'],
  ['çevrildi','çevir','çevr'],['geleceğiz','gelecek','geleceğ'],['görmüyoruz','görme','görm'],
  ['bana','ben','ban'],['sana','sen','san'],['diyebilirim','de','di'],
])('preserves the lexical host and the licensed realization of %s',(word,base,surface)=>{
  const [tree]=read(word);
  expect(tree.nodes.find(n=>n.label===base)?.morph).toMatchObject({form:base,surface});
  expect(diagnose(tree).some(d=>d.code==='surface-alternation')).toBe(false);
});

it.each([
  ['oyuncaklarınızla','oyuncak -lar -ınız -la','Case=Ins'],
  ['evlerimizdekilerden','ev -ler -imiz -de -ki -ler -den','Case=Abl'],
  ['kapımız','kapı -mız','Number[psor]=Plur'],['suyumuz','su -yumuz','Person[psor]=1'],
  ['saatler','saat -ler','Number=Plur'],['ağaçtan','ağaç -tan','Case=Abl'],
  ['gidiyorduk','git -iyor -du -k','Aspect=Prog Tense=Past Person=1 Number=Plur'],
  ['işsizleştirildi','iş -siz -leş -tir -il -di','Voice=Pass Tense=Past'],
  ['duymayacaklardı','duy -ma -yacak -lar -dı','Polarity=Neg'],
  ['gelmemeliyiz','gel -me -meli -yiz','Mood=Nec'],
  ['yapılabilecek','yap -ıl -abil -ecek','Voice=Pass Mood=Pot Tense=Fut'],
  ['olsaydım','ol -sa -ydı -m','Mood=Cnd Tense=Past'],
  ['okuyamazdım','oku -yama -z -dı -m','Polarity=Neg Aspect=Hab'],
  ['gelmeliydik','gel -meli -ydi -k','Mood=Nec Tense=Past'],
  ['gidebilecekmişim','git -ebil -ecek -miş -im','Evident=Nfh'],
  ['okuyuverdim','oku -yuver -di -m','Tense=Past'],
  ['düşündüğümüz','düşün -dük -ümüz','VerbForm=Part'],
  ['çalıştırılırken','çalış -tır -ıl -ır -ken','VerbForm=Conv'],
  ['evdeydik','ev -de -ydi -k','Case=Loc Cop=Yes'],
  ['gitmişlerdi','git -miş -ler -di','Evident=Nfh Person=3 Number=Plur'],
  ['seninle','sen -inle','Case=Ins'],['kimlerden','kim -ler -den','Case=Abl'],
])('keeps ordered morphemes and cumulative features on %s',(word,segments,feature)=>{
  const [tree]=read(word);
  expect(leaves(tree)).toBe(segments);
  expect(features(tree)).toContain(feature);
});

it('keeps attested adverbs independent of competing nominal or derived readings',()=>{
  expect(read('büsbütün')[0].nodes[0].morph).toMatchObject({pos:'Adv',sources:'Turkish Morphology Lexicon'});
  expect(read('bugün')[0].nodes[0].morph?.pos).toBe('N');
  expect(read('bugün',undefined,'adv')[0].nodes[0].morph?.pos).toBe('Adv');
  expect(read('genellikle',undefined,'adv')[0].nodes).toHaveLength(1);
  expect(read('genellikle').some(t=>t.nodes.length>1)).toBe(true);
});

it.each([
  ['gelemeyebilirsiniz','gel -eme -yebil -ir -siniz'],
  ['yapamayabilirdim','yap -ama -yabil -ir -di -m'],
  ['anlayamayabilirim','anla -yama -yabil -ir -im'],
])('distinguishes inability from the outer possibility on %s',(word,parts)=>{
  const [tree]=read(word);
  expect(leaves(tree)).toBe(parts);
  const endings=tree.nodes.filter(n=>n.morph?.roles==='suffix');
  expect(endings[0].morph?.features).toBe('Mood=Pot Polarity=Neg');
  expect(endings[1].morph?.features).toBe('Mood=Pot');
  expect(features(tree)).toContain('Polarity=Neg');
});

it('distinguishes derived categories, lexical roots and inflected stems',()=>{
  const tree=read('boyacılık')[0];
  expect(leaves(tree)).toBe('boya -cı -lık');
  expect(tree.nodes.slice(0,2).map(n=>n.morph?.operation)).toEqual(['derivation','derivation']);
  expect(leaves(read('dostluklarımızı')[0])).toBe('dost -luk -lar -ımız -ı');
  expect(leaves(read('hızlıca')[0])).toBe('hız -lı -ca');
  expect(leaves(read('dünkü')[0])).toBe('dün -kü');
  expect(leaves(read('dinlemek')[0])).toBe('dinle -mek');
  expect(leaves(read('üzümler')[0])).toBe('üzüm -ler');
  expect(leaves(read('Türkiye')[0])).toBe('Türkiye');
  expect(features(read('geleceklerdi')[0])).toContain('Aspect=Prosp');
  for(const tree of read('görebil')){
    const keys=(features(tree)??'').split(' ').map(x=>x.split('=')[0]);
    expect(new Set(keys).size).toBe(keys.length);
  }
});

it('keeps competing possessive and case readings independent and ranks them by context',()=>{
  const trees=read('evleri');
  expect(trees.map(features)).toEqual(expect.arrayContaining([
    'Number=Plur Case=Acc','Number=Plur Person[psor]=3 Number[psor]=Sing','Person[psor]=3 Number[psor]=Plur',
  ]));
  expect(trees[0].analysis?.uncertain).toBe(true);
  const saved=structuredClone(trees[1]);
  trees[0].nodes[1].label='edit';
  trees[0].nodes.at(-1)!.morph!.links![0].target='n99';
  expect(trees[1]).toEqual(saved);
  expect(read('evleri')[0]).not.toEqual(trees[0]);
  expect(features(read('evleri','Onların evleri güzel.')[0])).toContain('Number[psor]=Plur');
  expect(features(read('evin','Senin evin güzel.')[0])).toContain('Person[psor]=2');
  expect(read('gelir','O gelir.')[0].nodes[0].morph?.pos).toBe('V');
  expect(read('gelir','O gelir.','noun')[0].nodes[0].morph?.pos).toBe('N');
});

it.each([
  ['tr-TR','İŞLEVLERİMİZDEN'],['tr-Latn-TR','IŞIĞI'],['tr','I\u0307şlevlerimizden'],['tr','İstanbul’da'],
  ['tr','Ankara\'dan'],['tr','Türkiye’nin'],['tr','IĞDIR’DA'],['tr','İzmir’e'],
])('keeps the original %s spelling and supplies no syntax engine for %s',async(language,source)=>{
  const session=createTreeAnalyzerSession(createTreeAnalysis());
  try{
    expect(treeAnalyzers(language,'dependency').syntax).toBeUndefined();
    expect(session.syntax(language,'Bu bir cümle.','constituency').run).toBeUndefined();
    for(const convention of ['standard','zero']){
      const plan=await session.morphology(language,source,{convention});
      expect(plan.resolved).toEqual({language,autoLanguage:false});
      const results=await plan.run!(new AbortController().signal);
      expect(results).toEqual(analyzeWord(source,{language,convention}));
      expect(results[0].analysis).toMatchObject({language,original:source,convention});
      expect(results[0].nodes[0].label).toBe(source.normalize('NFC'));
      expect(results[0].nodes.length).toBeGreaterThan(1);
      expect(diagnose(results[0]).filter(i=>i.code==='surface-alternation'||i.kind==='constraint')).toEqual([]);
      const controller=new AbortController();
      const pending=plan.run!(controller.signal);
      controller.abort();
      await expect(pending).rejects.toMatchObject({name:'AbortError'});
    }
  }finally{session.dispose()}
});

it.each([
  ['tr','git + -iyor','gidiyor'],['tr','IŞIK + -I','IŞIĞI'],['tr','Kitap + -ım','Kitabım'],
  ['tr',"Ankara + -'dan","Ankara'dan"],['tr','İstanbul’ + -da','İstanbul’da'],
  ['auto','kitap + -ım','kitabım'],['tr','kitab + -ım','kitabım'],
  ['tr','gel + -ecek + -im','geleceğim'],['tr','gel + -eceğ + -im','geleceğim'],
  ['tr','gör + -me + -üyor + -uz','görmüyoruz'],['tr','oku + -uyor + -uz','okuyoruz'],
  ['tr','oku + -yor + -uz','okuyoruz'],['tr','dost + -luk + -um','dostluğum'],
  ['auto','işlev + -ler + -imiz + -den','işlevlerimizden'],['tr','ben + -a','bana'],
  ['tr','IŞIK → IŞIĞI','IŞIĞI'],['tr-TR','kitap → kitabım','kitabım'],
  ['auto','kitap → kitaplar → kitaplarımız','kitaplarımız'],
])('preserves written boundaries and the resulting form for %s %s',async(language,text,word)=>{
  const options={language,convention:'standard'};
  const [tree]=await analyzeWrittenWord(text,options);
  expect(tree.analysis?.original).toBe(word);
  if(text.includes('+'))expect(tree.analysis?.reading).toBeTruthy();
  expect(tree.nodes).toEqual(analyzeWord(text,options)[0].nodes);
  expect(tree.nodes.length).toBeGreaterThan(1);
  expect(diagnose(tree).filter(d=>d.kind==='constraint'||d.code==='surface-alternation')).toEqual([]);
});

it('keeps incompatible segmentations and manual trees even when the flat spelling is known',async()=>{
  const options={language:'tr',convention:'standard'};
  for(const text of ['evl + -er','ev- + ler','kitap + -i','ki + -tap + -lar']){
    const [tree]=await analyzeWrittenWord(text,options);
    expect(tree.analysis?.reading).toBeUndefined();
    expect(tree.analysis?.uncertain).toBe(true);
    expect(tree.nodes[0].children.length).toBe(text.split('+').length);
  }
  const [manual]=await analyzeWrittenWord('[N [N zıp] [X mur]]',options);
  expect(labels(manual)).toContain('mur');
});

it.each(['evlar','arabaler','evımız','kitapı','çocukdan','kitablar','evimizler','evdelerimiz',
  'çocuğlar','yazzım','geliyordularlar','gelemeyebilebiliriz','gelebilebilirim','zuvpazlarınızdan','Zuvpaz’dan','abc'.repeat(50),'kitap-defter',
])('retains a single uncertain node for unsupported %s',word=>{
  const [tree]=read(word);
  expect(tree.nodes).toHaveLength(1);
  expect(tree.nodes[0].label).toBe(word);
  expect(tree.analysis?.reading).toBeUndefined();
  expect(tree.analysis?.uncertain).toBe(true);
});

it('retains the shared input limits',()=>{
  for(const text of ['','gönderir miyim','kitap!!','kitap++lar','x'.repeat(201)])expect(()=>read(text)).toThrow('MORPH_INPUT');
});

it.each([
  ['işlevlerimizden','tr'],['gidiyorum','tr'],['evlerimizden','tr'],['İstanbul’da','tr'],['geleceğim','tr'],
  ['rodan','en'],['metabolik','en'],['unlockable','en'],['inutilement','fr'],['menulis','id'],
])('keeps the same browser and synchronous priority for %s',async(word,language)=>{
  for(const convention of ['standard','zero']){
    expect((await wordLanguage('auto',word,convention)).language).toBe(language);
    expect(analyzeWord(word,{language:'auto',convention})[0].analysis?.language).toBe(language);
  }
});

it('uses a lexical hit in Turkish context and honors a manual language override',async()=>{
  const context='Senin evin çok güzel.';
  expect((await wordLanguage('auto','evin','standard',undefined,context)).language).toBe('tr');
  expect(features(analyzeWord('evin',{language:'auto',convention:'standard',context})[0])).toContain('Person[psor]=2');
  expect((await wordLanguage('fi','evin','standard',undefined,context)).language).toBe('fi');
  expect((await wordLanguage('auto','araba','standard')).language).toBe('es');
  expect(read('araba')[0].analysis?.language).toBe('tr');
  for(const unrelated of [context,'O arabaları çok sever.']){
    expect((await wordLanguage('auto','araba','standard',undefined,unrelated)).language).toBe('es');
    expect(analyzeWord('araba',{language:'auto',convention:'standard',context:unrelated})[0].analysis?.language).toBe('es');
  }
  expect((await wordLanguage('auto','araba','standard',undefined,'Bir araba geldi.')).language).toBe('tr');
});

it('retains nominal number, possessor and copular agreement on the same form',()=>{
  for(const convention of ['standard','zero']){
    const [tree]=analyzeWord('evlerimizdeydi',{language:'tr',convention});
    expect(features(tree)).toBe('Number=Plur Person[psor]=1 Number[psor]=Plur Case=Loc Cop=Yes Tense=Past Person[cop]=3 Number[cop]=Sing');
    const paradigm=convertTheory(tree,{mode:'morphology',framework:'paradigm'});
    expect(labels(paradigm)).toContain(features(tree)!);
  }
  expect(features(read('evlerimizdeydim')[0])).toContain('Person[cop]=1 Number[cop]=Sing');
});

it('replaces zero agreement when later written steps supply an overt person marker',async()=>{
  const options={language:'tr',convention:'zero'};
  for(const text of ['git + -iyor','git → gidiyor']){
    const [base]=await analyzeWrittenWord(text,options);
    expect(leaves(base)).toBe('git -iyor ∅');
    expect(base.nodes.find(n=>n.label==='git')?.morph?.surface).toBe('gid');
  }
  for(const text of ['git + -iyor + -um','git → gidiyor → gidiyorum']){
    const [overt]=await analyzeWrittenWord(text,options);
    expect(leaves(overt)).toBe('git -iyor -um');
    expect(features(overt)).toBe('Aspect=Prog Tense=Pres Person=1 Number=Sing');
  }
});

it('exposes agreement overtly only in the explicit zero convention',()=>{
  const zero=analyzeWord('gelmedi',{language:'tr',convention:'zero'})[0];
  const standard=read('gelmedi')[0];
  expect(leaves(standard)).toBe('gel -me -di');
  expect(leaves(zero)).toBe('gel -me -di ∅');
  expect(features(zero)).toBe(features(standard));
  expect(zero.nodes.at(-1)?.morph).toMatchObject({roles:'zero',features:'Person=3 Number=Sing'});
  expect(leaves(analyzeWord('gidiyorduk',{language:'tr',convention:'zero'})[0])).toBe('git -iyor -du -k');
});

it.each(['işlevlerimizden','İŞLEVLERİMİZDEN','Türkiye’nin','geleceğiz','evleri','gidiyorduk','gelmedi','işsizleştirildi'])
('round-trips all local attachments, views and JSON for %s',word=>{
  for(const convention of ['standard','zero'])for(const tree of analyzeWord(word,{language:'tr-TR',convention})){
    for(const framework of morphologyFrameworks){
      const view=convertTheory(tree,{mode:'morphology',framework});
      expect(diagnose(view).filter(i=>i.kind!=='interpretation'||i.code==='surface-alternation')).toEqual([]);
      const copy=treeDiagramSchema.parse(JSON.parse(JSON.stringify(view)));
      const original=convertTheory(copy,theoryPresets.traditional);
      expect(original.nodes).toEqual(tree.nodes);
      expect(treeSource(original)).toBe(treeSource(tree));
      expect(view.analysis?.original).toBe(word);
    }
  }
});
it('projects local feature heads instead of repeating cumulative features',()=>{
  const tree=read('işlevlerimizden')[0];
  expect(labels(convertTheory(tree,theoryPresets.distributed))).toContain('CaseP PossP NumP nP √İŞLEV');
  expect(labels(convertTheory(tree,{mode:'morphology',framework:'paradigm'}))).toContain('İŞLEV Number=Plur');
  expect(labels(convertTheory(read('gidiyorduk')[0],theoryPresets.distributed))).toContain('AgrP TP AspP vP √GİT');
});

it('rejects damaged, mislabeled and malformed packs before publishing the index',()=>{
  const pack=(rows:unknown)=>{
    const raw=new TextEncoder().encode(JSON.stringify(rows));
    return {language:'tr',size:raw.length,packed:btoa(String.fromCharCode(...zlibSync(raw)))};
  };
  const data=pack(['N 1  elma','Prop 2  izmir']);
  expect(createTurkishIndex(data).names.has('izmir')).toBe(true);
  for(const bad of [{...data,language:'en'},{...data,packed:'AA=='},{...data,size:2},pack([]),
    pack(['N 4  elma']),pack(['N 1  elma elma','Prop 2  izmir']),pack(['N 1 bad elma','Prop 2  izmir']),
    pack(['N 1  elma?','Prop 2  izmir']),pack(['XXX 1  elma','Prop 2  izmir'])]){
    expect(()=>createTurkishIndex(bad)).toThrow('MORPH_DATA');
  }
});
