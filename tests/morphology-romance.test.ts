import { expect, it } from 'vitest';
import { analyzeWrittenWord, createTreeAnalyzerSession, treeAnalyzers, wordLanguage } from '../src/data/treeAnalyzers';
import { createTreeAnalysis } from '../src/data/treeAnalysis';
import { analyzeWord } from '../src/shared/morphology';
import { createParadigms } from '../src/shared/morphology-romance-lexicon';
import { convertTheory } from '../src/shared/theory-conversion';
import { treeDiagramSchema, treeSource, type TreeDiagram } from '../src/shared/tree';
import { morphologyFrameworks, theoryPresets } from '../src/shared/tree-theory';
import { diagnose } from '../src/shared/tree-validation';

const options = {convention:'standard'};
const first = (language:string, word:string, context?:string, pos?:string) =>
  analyzeWord(word,{...options,language,context,pos})[0];
const labels = (tree:TreeDiagram) => tree.nodes.map(n=>n.label).join(' ');

function structure(tree:TreeDiagram,id=tree.root):string {
  const node=tree.nodes.find(n=>n.id===id)!;
  const children=node.children.map(key=>tree.nodes.find(n=>n.id===key)!);
  if (children.length===2) {
    expect(children.map(n=>n.morph?.surface ?? n.morph?.form).join('')).toBe(node.morph?.form);
    const [affix,base]=children[0].morph?.roles==='prefix'?children:children.toReversed();
    expect(affix.morph?.links).toContainEqual(expect.objectContaining({target:base.id,relation:'attaches'}));
    expect(base.morph?.roles).toContain('base');
  }
  const branch=children.length?'('+children.map(n=>structure(tree,n.id)).join(' ')+')':'';
  return branch+node.label+(node.morph?.pos?'/'+node.morph.pos:'');
}

it.each([
  ['it','internazionale','(inter- (nazione/N -ale)nazionale/Adj)internazionale/Adj'],
  ['it','impossibilità','((im- possibile/Adj)impossibile/Adj -ità)impossibilità/N'],
  ['it','bellissime','((bello/Adj -issimo)bellissimo/Adj -e)bellissime/Adj'],
  ['it','riscritte','(((ri- scrivere/V)riscrivere/V)riscritto/V -e)riscritte/V'],
  ['it','amiche','(amica/N -e)amiche/N'],
  ['es','increíblemente','((in- (creer/V -íble)creíble/Adj)increíble/Adj -mente)increíblemente/Adv'],
  ['es','rápidamente','(rápido/Adj -mente)rápidamente/Adv'],
  ['es','canciones','((cantar/V -ción)canción/N -es)canciones/N'],
  ['es','lápices','(lápiz/N -es)lápices/N'],
  ['es','niñas','((niño/N -a)niña/N -s)niñas/N'],
  ['pt','impossibilidade','((im- possível/Adj)impossível/Adj -idade)impossibilidade/N'],
  ['pt','infelizmente','((in- feliz/Adj)infeliz/Adj -mente)infelizmente/Adv'],
  ['pt','escritas','(((escrever/V)escrito/V -a)escrita/V -s)escritas/V'],
])('builds typed %s constituents with reversible spelling and attachment for %s',(language,word,path)=>{
  expect(structure(first(language,word))).toBe(path);
});

it('retains each citation form under accent shifts and prefix assimilation',()=>{
  for(const [language,word,base,surface] of [
    ['it','impossibilità','impossibile','impossibil'],['pt','impossibilidade','impossível','impossibil'],
  ]){
    const tree=first(language,word);
    expect(tree.nodes[1].morph).toMatchObject({form:base,surface});
    expect(tree.nodes[2].morph).toMatchObject({form:'in',surface:'im'});
  }
  expect(first('it','amiche').nodes[1].morph).toMatchObject({form:'amica',surface:'amich'});
  expect(first('es','canciones').nodes[1].morph).toMatchObject({form:'canción',surface:'cancion'});
  expect(first('es','rápidamente').nodes[1].morph).toMatchObject({form:'rápido',surface:'rápida'});
});

it.each([
  ['it','internazionalizzazione','internazionalizzazione internazionalizzare internazionale inter- nazionale nazione -ale -izzare -zione'],
  ['es','internacionalización','internacionalización internacionalizar internacional inter- nacional nación -al -izar -ción'],
  ['pt','internacionalização','internacionalização internacionalizar internacional inter- nacional nação -al -izar -ção'],
])('forms the %s adjective before verbalization and nominalization in %s',(language,word,expected)=>{
  const tree=first(language,word);
  expect(labels(tree)).toBe(expected);
  expect(tree.nodes.slice(0,3).map(n=>n.morph?.pos)).toEqual(['N','V','Adj']);
  structure(tree);
});

it.each([
  ['it','cerchi','tu cerchi','cercare','cerch','-i'],
  ['it','paghiamo','noi paghiamo','pagare','pagh','-iamo'],
  ['it','mangi','tu mangi','mangiare','mang','-i'],
  ['it','studiate','voi studiate','studiare','studi','-ate'],
  ['it','mangerò','','mangiare','mang','-erò'],
  ['es','busqué','','buscar','busqu','-é'],
  ['pt','morreu','','morrer','morr','-eu'],
])('distinguishes the %s verb stem and the cumulative ending of %s',(language,word,context,form,surface,ending)=>{
  const tree=first(language,word,context);
  expect(tree.nodes[1].morph).toMatchObject({form,surface});
  expect(tree.nodes[2].label).toBe(ending);
  structure(tree);
});

it('keeps a distinct nominal and alternative personal readings when competing Italian lemmas fill the picker',()=>{
  const choices=analyzeWord('torni',{...options,language:'it'});
  expect(choices.length).toBeLessThanOrEqual(6);
  expect(choices.some(t=>t.nodes[0].morph?.pos==='N')).toBe(true);
  const verbs=choices.filter(t=>t.nodes[1].label==='tornare');
  for(const person of [1,3])expect(verbs.some(t=>t.nodes[0].morph?.features===
    'Mood=Sub Tense=Pres Person='+person+' Number=Sing')).toBe(true);
});

it('allows a Portuguese stem to lose its accent with a prefix, and recovers the pronoun behind -lo',()=>{
  const tree=first('pt','reposto');
  expect(structure(tree)).toBe('((re- pôr/V)repor/V)reposto/V');
  expect(tree.nodes[3].morph).toMatchObject({form:'pôr',surface:'por'});
  expect(first('pt','ouvi-lo').nodes[1].morph).toMatchObject({form:'ouvir',surface:'ouvi'});
  expect(first('pt','amá-lo').nodes[2].morph).toMatchObject({form:'o',surface:'-lo',roles:'clitic'});
  expect(first('pt','compraram-no').nodes.at(-1)?.morph).toMatchObject({form:'o',surface:'-no',roles:'clitic'});
  expect(labels(first('pt','inativo'))).toBe('inativo in- ativo');
});

it('recovers Spanish masculine plural lemmas from incomplete paradigms without reversing the gender change',()=>{
  for (const word of ['estancieros','pupileros','sanitarios','osetios','agregados']){
    const choices=analyzeWord(word,{...options,language:'es'});
    const noun=choices.find(tree=>tree.nodes[0].morph?.pos==='N');
    expect(noun?.analysis?.uncertain).toBe(true);
    expect(noun?.nodes[0].morph?.features).toBe('Gender=Masc Number=Plur');
    expect(noun?.nodes[1].morph?.form).toBe(word.slice(0,-1));
    expect(noun?.nodes.at(-1)?.label).toBe('-s');
  }
  expect(first('es','infectólogos').nodes[1].label).toBe('infectólogo');
  expect(first('es','infectólgos').nodes).toHaveLength(1);
});

it.each([
  ['corações','coração','coraç','ões'],['pães','pão','p','ães'],['mãos','mão','mão','s'],
  ['ações','ação','aç','ões'],['cães','cão','c','ães'],['homens','homem','home','ns'],
  ['papéis','papel','pap','éis'],['animais','animal','anim','ais'],['sóis','sol','s','óis'],
  ['répteis','réptil','répt','eis'],['países','país','país','es'],['flores','flor','flor','es'],
])('checks both the Portuguese plural stem and the overt ending in %s',(word,base,stem,ending)=>{
  const tree=first('pt',word);
  expect(tree.nodes[0].morph?.features).toContain('Number=Plur');
  expect(structure(tree)).toBe('('+base+'/N -'+ending+')'+word+'/N');
  expect(tree.nodes[1].morph?.surface??tree.nodes[1].morph?.form).toBe(stem);
});

it.each([
  ['it','dimmelo','(((dire/V)dì/V -mi/Pron)dimmi/V -lo/Pron)dimmelo/V','dimme'],
  ['it','dammelo','(((dare/V)dà/V -mi/Pron)dammi/V -lo/Pron)dammelo/V','damme'],
  ['it','diglielo','(((dire/V)dì/V -gli/Pron)digli/V -lo/Pron)diglielo/V','diglie'],
  ['es','dámelo','(((dar/V)da/V -me/Pron)dame/V -lo/Pron)dámelo/V','dáme'],
  ['es','leyéndolo','((leer/V -yendo)leyendo/V -lo/Pron)leyéndolo/V','leyéndo'],
  ['pt','amá-lo','(amar/V -lo/Pron)amá-lo/V','amá'],
  ['pt','compraram-no','((comprar/V -aram)compraram/V -no/Pron)compraram-no/V','compraram'],
  ['pt','escreveu-nos','((escrever/V -eu)escreveu/V -nos/Pron)escreveu-nos/V','escreveu'],
])('attaches %s clitics to the licensed host of %s',(language,word,path,surface)=>{
  const tree=first(language,word);
  expect(structure(tree)).toBe(path);
  expect(tree.nodes[0].morph?.operation).toBe('cliticisation');
  expect(tree.nodes[1].morph?.surface??tree.nodes[1].label).toBe(surface);
  expect(tree.nodes.at(-1)?.morph?.roles).toBe('clitic');
});

it.each([
  ['it','portafoglio','portare','porta','foglio'],['es','sacacorchos','sacar','saca','corchos'],
  ['pt','guarda-chuva','guardar','guarda-','chuva'],
])('licenses %s compounds without assuming a hyphen in %s',(language,word,base,surface,right)=>{
  const {nodes}=first(language,word);
  expect(nodes[0].morph?.operation).toBe('compound');
  expect(nodes[1].morph).toMatchObject({form:base,surface,pos:'V',links:[{target:nodes[2].id,relation:'combines with'}]});
  expect(nodes[2].label).toBe(right);
  expect(surface+right).toBe(word);
});

it.each([
  ['it','è','','essere','Mood=Ind Tense=Pres Person=3 Number=Sing'],
  ['it','sarei','','essere','Mood=Cnd Tense=Pres Person=1 Number=Sing'],
  ['it','sono','Io sono','essere','Mood=Ind Tense=Pres Person=1 Number=Sing'],
  ['it','sono','Loro sono','essere','Mood=Ind Tense=Pres Person=3 Number=Plur'],
  ['it','canti','che io canti','cantare','Mood=Sub Tense=Pres Person=1 Number=Sing'],
  ['it','canti','che lei canti','cantare','Mood=Sub Tense=Pres Person=3 Number=Sing'],
  ['es','fui','Yo fui a Madrid','ir','Mood=Ind Tense=Past Person=1 Number=Sing'],
  ['es','hablamos','Ayer hablamos','hablar','Mood=Ind Tense=Past Person=1 Number=Plur'],
  ['es','hablábamos','','hablar','Mood=Ind Tense=Imp Person=1 Number=Plur'],
  ['pt','fui','Eu fui ao Brasil','ir','Mood=Ind Tense=Past Person=1 Number=Sing'],
  ['pt','fui','Eu fui feliz','ser','Mood=Ind Tense=Past Person=1 Number=Sing'],
  ['pt','fui','A meu ver eu','ser','Mood=Ind Tense=Past Person=1 Number=Sing'],
  ['pt','falámos','','falar','Mood=Ind Tense=Past Person=1 Number=Plur'],
  ['pt','falarmos','para nós falarmos','falar','VerbForm=Inf Person=1 Number=Plur'],
  ['pt','falarmos','quando nós falarmos','falar','Mood=Sub Tense=Fut Person=1 Number=Plur'],
])('ranks %s inflection %s with the cue “%s”',(language,word,context,lemma,features)=>{
  const {nodes}=first(language,word,context);
  expect(nodes[1].morph?.form).toBe(lemma);
  expect(nodes[0].morph?.features).toBe(features);
  if (nodes.length===3)expect(nodes[2].morph?.features).toBe(features);
});

it('keeps competing cells editable, distinguishes parts of speech and licenses explicit zero only when available',()=>{
  for(const [language,word] of [['es','hablamos'],['pt','falamos']]){
    const choices=analyzeWord(word,{...options,language});
    expect(choices.map(t=>t.nodes[0].morph?.features)).toEqual([
      'Mood=Ind Tense=Pres Person=1 Number=Plur','Mood=Ind Tense=Past Person=1 Number=Plur',
    ]);
    expect(choices.every(t=>t.analysis?.uncertain)).toBe(true);
    const original=structuredClone(choices[1]);
    choices[0].nodes[1].label='edited';
    expect(choices[1]).toEqual(original);
  }
  expect(first('it','canti','','nome').nodes[0].morph?.pos).toBe('N');
  expect(first('it','canti','','verbo').nodes[0].morph?.pos).toBe('V');
  const [tree]=analyzeWord('città',{language:'it',convention:'zero',context:'le città'});
  expect(tree.nodes[0].morph?.operation).toBe('zero inflection');
  expect(tree.nodes[2].morph).toMatchObject({form:'∅',roles:'zero',features:'Number=Plur'});
  expect(first('it','città','le città').nodes).toHaveLength(2);
});

it.each([
  ['it','inter- + nazione + -ale','internazionale'],['it','amica + -e','amiche'],
  ['it','mangiare + -avamo','mangiavamo'],['es','in- + creíble + -mente','increíblemente'],
  ['es','rápido + -mente','rápidamente'],['es','hablar + -ábamos','hablábamos'],
  ['es','niño + -a + -s','niñas'],['pt','nação + -al','nacional'],
  ['pt','coração + -ões','corações'],['pt','falar + -ávamos','falávamos'],
])('rebuilds marked %s input %s with licensed spelling changes',async(language,text,word)=>{
  const [tree]=await analyzeWrittenWord(text,{...options,language});
  expect(tree.analysis).toMatchObject({language,original:word,autoLanguage:false});
  expect(tree.nodes).toEqual(first(language,word).nodes);
  expect(tree).toEqual(first(language,text));
});

it('auto routes explicit spelling changes and respects the first step of a supplied derivation',async()=>{
  for(const [language,text,expected] of [
    ['it','inter- + nazione + -ale','internazionale inter- nazionale nazione -ale'],
    ['it','nazione → nazionale → internazionale','internazionale inter- nazionale nazione -ale'],
    ['es','creíble → increíble → increíblemente','increíblemente increíble in- creíble -mente'],
    ['pt','coração + -ões','corações coração -ões'],
  ]){
    const [tree]=await analyzeWrittenWord(text,{...options,language:'auto'});
    expect(tree.analysis).toMatchObject({language,autoLanguage:true});
    expect(labels(tree)).toBe(expected);
    expect(tree.nodes).toEqual(analyzeWord(text)[0].nodes);
    const source=treeSource(tree);
    expect(treeSource((await analyzeWrittenWord(source,{...options,language}))[0])).toBe(source);
  }
  expect(labels(first('pt','feliz → infeliz → infelizmente'))).toBe('infelizmente infeliz in- feliz -mente');
  expect(first('es','-in + creíble + -mente').nodes[0].children).toHaveLength(3);
});

it('preserves earlier language decisions and lets explicit language and short subject cues resolve homographs',async()=>{
  for(const [language,word,context] of [
    ['en','unlockable',''],['en','internationalisation',''],['fr','impossibilité',''],['fr','fui',''],['fr','sono',''],
    ['it','sono','Loro sono'],['es','fui','Yo fui a Madrid'],['pt','fui','Eu fui ao Brasil'],
    ['it','internazionale',''],['es','increíblemente',''],['pt','corações',''],
  ]){
    expect((await wordLanguage('auto',word,'standard',undefined,context)).language).toBe(language);
    expect(first('auto',word,context).analysis?.language).toBe(language);
  }
  expect((await wordLanguage('pt','fui','standard',undefined,'Yo fui a Madrid')).language).toBe('pt');
  expect(first('es','fui','Eu fui ao Brasil').analysis?.language).toBe('es');
  for(const language of ['es','pt']){
    const choices=analyzeWord('fui',{...options,language});
    expect(choices.map(t=>t.nodes[1].label)).toEqual(['ser','ir']);
  }
});

it('supports regional tags, decomposed accents, cancellation and morphology-only registration',async()=>{
  const session=createTreeAnalyzerSession(createTreeAnalysis());
  try {
    for(const [language,word] of [['it-IT','infelicità'],['es-MX','hablábamos'],['pt-BR','ações'],['pt-PT','falámos']]){
      expect(treeAnalyzers(language,'dependency').syntax).toBeUndefined();
      expect(session.syntax(language,'Test.','constituency').run).toBeUndefined();
      const original=word.toUpperCase().normalize('NFD');
      const plan=await session.morphology(language,original,options);
      expect(plan.resolved).toEqual({language,autoLanguage:false});
      const [tree]=await plan.run!(new AbortController().signal);
      expect(tree.analysis).toMatchObject({language,original,autoLanguage:false});
      expect(tree.nodes).toEqual(first(language,word).nodes);
      const controller=new AbortController();
      const stale=plan.run!(controller.signal);
      controller.abort();
      await expect(stale).rejects.toMatchObject({name:'AbortError'});
    }
  }finally{session.dispose();}
});

it('rejects malformed data, unlicensed spelling changes and unrelated words',()=>{
  const data={language:'es',patterns:['N 0\tx'],rules:['NN\t\ts\t-s\tNumber=Plur'],compounds:[]};
  expect(createParadigms('es',data).has('xs')).toBe(true);
  expect(()=>createParadigms('it',data)).toThrow('MORPH_DATA');
  for(const patch of [{rules:[]},{patterns:['N 7\tx']},{patterns:['N 0!\tx']},{patterns:['N 0\tx x']},
    {patterns:['Z 0\tx']},{rules:['NN\t\ts\t-s']},{compounds:['foo bar']}]) {
    expect(()=>createParadigms('es',{...data,...patch})).toThrow('MORPH_DATA');
  }
  for(const [language,word] of [['it','inpossibile'],['es','inposible'],['pt','inpossível'],
    ['pt','amar-lo'],['it','xyzqqmente'],['es','xyzqqlo'],['pt','xyzqq-lo']]){
    const tree=first(language,word);
    expect(tree.nodes).toHaveLength(1);
    expect(tree.analysis).toMatchObject({language,original:word,uncertain:true});
    expect(()=>first(language,'a + + b')).toThrow('MORPH_INPUT');
    expect(()=>first(language,word+'!')).toThrow('MORPH_INPUT');
  }
});

it.each([
  ['it','internazionale'],['it','riscritte'],['it','dimmelo'],['es','hablábamos'],['es','dámelo'],
  ['es','niñas'],['pt','guarda-chuva'],['pt','amá-lo'],['pt','falarmos'],['pt','escritas'],
])('round-trips all six %s projections for %s through JSON',(language,word)=>{
  const tree=first(language,word);
  for (const framework of morphologyFrameworks) {
    const view=convertTheory(tree,{mode:'morphology',framework});
    expect(diagnose(view).filter(x=>x.kind==='constraint'||x.kind==='data')).toEqual([]);
    expect(view.nodes[0].morph?.form).toBe(word);
    if (framework==='distributed' && ['hablábamos','falarmos'].includes(word))expect(view.nodes[0].label).toBe('InflP');
    if (framework==='distributed' && ['dimmelo','dámelo','amá-lo'].includes(word))expect(view.nodes[0].label).toBe('ClP');
    if (framework==='paradigm' && word==='dámelo')expect(view.nodes.slice(1).map(n=>n.label)).toEqual([
      'DAR','Mood=Imp Tense=Pres Person=2 Number=Sing · -me · -lo',
    ]);
    if (framework==='paradigm' && word==='escritas')expect(view.nodes[1].label).toBe('ESCREVER');
    const restored=convertTheory(treeDiagramSchema.parse(JSON.parse(JSON.stringify(view))),theoryPresets.traditional);
    expect(restored.nodes).toEqual(tree.nodes);
  }
});
