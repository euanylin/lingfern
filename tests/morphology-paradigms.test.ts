import { zlibSync } from 'fflate';
import { expect, it } from 'vitest';
import { analyzeWrittenWord, createTreeAnalyzerSession, treeAnalyzers, wordLanguage } from '../src/data/treeAnalyzers';
import { createTreeAnalysis } from '../src/data/treeAnalysis';
import { analyzeWord } from '../src/shared/morphology';
import { createWordIndex } from '../src/shared/morphology-paradigms';
import { convertTheory } from '../src/shared/theory-conversion';
import { treeDiagramSchema, treeSource, type TreeDiagram } from '../src/shared/tree';
import { morphologyFrameworks, theoryPresets } from '../src/shared/tree-theory';
import { diagnose } from '../src/shared/tree-validation';

const standard={convention:'standard'};
const first=(language:string, word:string, context?:string, pos?:string) =>
  analyzeWord(word,{language,context,pos,...standard})[0];
const labels=(tree:TreeDiagram)=>tree.nodes.map(n=>n.label).join(' ');

function structure(tree:TreeDiagram,id=tree.root):string {
  const node=tree.nodes.find(n=>n.id===id)!;
  const parts=node.children.map(key=>tree.nodes.find(n=>n.id===key)!);
  if(node.morph?.operation==='compound') {
    const head=parts.at(-1)!;
    expect(head.morph?.roles).toContain('head');
    expect(parts[0].morph?.links).toContainEqual(expect.objectContaining({target:head.id,relation:'modifies'}));
  }else if(parts.length===2 && node.morph?.operation!=='circumfixation'){
    const [affix,stem]=parts[0].morph?.roles==='prefix'?parts:parts.toReversed();
    expect(stem.morph?.roles).toContain('base');
    expect(affix.morph?.links).toEqual([expect.objectContaining({target:stem.id,relation:'attaches'})]);
  }
  if(parts.length>1 && node.morph?.operation!=='circumfixation'){
    expect(parts.map(n=>n.morph?.surface??n.morph?.form).join('').replaceAll('∅','')).toBe(node.morph?.form);
  }
  return (parts.length?'('+parts.map(n=>structure(tree,n.id)).join(' ')+')':'')+
    node.label+(node.morph?.pos?'/'+node.morph.pos:'');
}

it.each([
  ['de','Unfreundlichkeit','((un- (Freund/N -lich)freundlich/Adj)unfreundlich/Adj -keit)Unfreundlichkeit/N'],
  ['de','Unmöglichkeit','((un- möglich/Adj)unmöglich/Adj -keit)Unmöglichkeit/N'],
  ['de','unbeschreiblich','(un- ((be- schreiben/V)beschreiben/V -lich)beschreiblich/Adj)unbeschreiblich/Adj'],
  ['de','Häusern','((Haus/N -er)Häuser/N -n)Häusern/N'],
  ['de','Türen','(Tür/N -en)Türen/N'],
  ['de','Vorstellung','((vor- stellen/V)vorstellen/V -ung)Vorstellung/N'],
  ['de','Schulbuch','(Schule/N Buch/N)Schulbuch/N'],
  ['de','Schreibtisch','(schreiben/V Tisch/N)Schreibtisch/N'],
  ['de','Fahrrad','(fahren/V Rad/N)Fahrrad/N'],
  ['de','Bahnsteig','(Bahn/N Steig/N)Bahnsteig/N'],
  ['de','Blutegel','(Blut/N Egel/N)Blutegel/N'],
  ['de','Aussteller','((aus- stellen/V)ausstellen/V -er)Aussteller/N'],
  ['de','größeren','((groß/Adj -er)größer/Adj -en)größeren/Adj'],
  ['de','besseren','((gut/Adj)besser/Adj -en)besseren/Adj'],
  ['de','Lehrerinnen','(((lehren/V -er)Lehrer/N -in)Lehrerin/N -nen)Lehrerinnen/N'],
  ['ru','невозможность','((не- возможный/Adj)невозможный/Adj -ость)невозможность/N'],
  ['ru','читательницами','(((читать/V -тель)читатель/N -ница)читательница/N -ами)читательницами/N'],
  ['ru','переписали','((пере- писать/V)переписать/V -ли)переписали/V'],
  ['ru','учусь','((учить/V -у)учу/V -ся)учусь/V'],
  ['ru','водопроводами','((вода/N -о- провод/N)водопровод/N -ами)водопроводами/N'],
  ['ru','нефтепродукт','(нефть/N -е- продукт/N)нефтепродукт/N'],
  ['ru','прочитанная','(((про- читать/V)прочитать/V -нн)прочитанн/V -ая)прочитанная/V'],
  ['ru','друзьями','(друг/N -ями)друзьями/N'],
  ['ru','подводный','(под- (вода/N -ный)водный/Adj)подводный/Adj'],
  ['pl','niebezpieczeństwo','((nie- bezpieczny/Adj)niebezpieczny/Adj -stwo)niebezpieczeństwo/N'],
  ['pl','książkami','(książka/N -ami)książkami/N'],
  ['pl','czytające','((czytać/V -ąc)czytając/V -e)czytające/V'],
  ['pl','czytającymi','((czytać/V -ąc)czytając/V -ymi)czytającymi/V'],
  ['pl','przeczytanego','(((prze- czytać/V)przeczytać/V -n)przeczytan/V -ego)przeczytanego/V'],
  ['pl','napisałbym','(((na- pisać/V)napisać/V -ł)napisał/V -bym)napisałbym/V'],
  ['pl','najpiękniejszy','(naj- (piękny/Adj -iejszy)piękniejszy/Adj)najpiękniejszy/Adj'],
  ['pl','najlepszy','(naj- (dobry/Adj)lepszy/Adj)najlepszy/Adj'],
  ['hu','barátságtalanságban','((((barát/N -ság)barátság/N -talan)barátságtalan/Adj -ság)barátságtalanság/N -ban)barátságtalanságban/N'],
  ['hu','házainkban','(((ház/N -ai)házai/N -nk)házaink/N -ban)házainkban/N'],
  ['hu','kertjeinkből','(((kert/N -jei)kertjei/N -nk)kertjeink/N -ből)kertjeinkből/N'],
  ['hu','legszebb','(leg- (szép/Adj -ebb)szebb/Adj)legszebb/Adj'],
  ['hu','felolvastam','(((fel- olvas/V)felolvas/V -t)felolvast/V -am)felolvastam/V'],
  ['hu','láttam','((lát/V -t)látt/V -am)láttam/V'],
  ['hu','futottál','((fut/V -ott)futott/V -ál)futottál/V'],
  ['hu','házában','((ház/N -a)háza/N -ban)házában/N'],
  ['hu','könyvelő','((könyv/N -el)könyvel/V -ő)könyvelő/N'],
  ['hu','számítógépek','((((szám/N -ít)számít/V -ó)számító/Adj gép/N)számítógép/N -ek)számítógépek/N'],
  ['fi','onnellisuus','((onni/N -llinen)onnellinen/Adj -uus)onnellisuus/N'],
  ['fi','lukemisesta','((lukea/V -minen)lukeminen/N -sta)lukemisesta/N'],
  ['fi','taloissammekin','((((talo/N -i)taloi/N -ssa)taloissa/N -mme)taloissamme/N -kin)taloissammekin/N'],
  ['fi','kirjoissa','((kirja/N -i)kirjoi/N -ssa)kirjoissa/N'],
  ['fi','taloja','((talo/N -j)taloj/N -a)taloja/N'],
  ['fi','kirjakauppa','(kirja/N kauppa/N)kirjakauppa/N'],
  ['fi','kädenjälki','((käsi/N -n)käden/N jälki/N)kädenjälki/N'],
  ['fi','maanosat','(((maa/N -n)maan/N osa/N)maanosa/N -t)maanosat/N'],
  ['fi','kädessäni','((käsi/N -ssä)kädessä/N -ni)kädessäni/N'],
])('preserves spelling, categories and the order of attachment for %s %s',(language,word,path)=>{
  expect(structure(first(language,word))).toBe(path);
});

it.each([
  ['gegangen','gehen','|gang','ge-…-en'],['gearbeitet','arbeiten','|arbeit','ge-…-et'],
  ['geschrieben','schreiben','|schrieb','ge-…-en'],['gekauft','kaufen','|kauf','ge-…-t'],
  ['aufgestanden','aufstehen','auf|stand','ge-…-en'],['angekommen','ankommen','an|komm','ge-…-en'],
  ['ausgegangen','ausgehen','aus|gang','ge-…-en'],
])('joins both halves of the participle around its actual stem in %s',(word,lemma,range,form)=>{
  const {nodes}=first('de',word);
  const [stem,ge]=nodes[0].children.map(id=>nodes.find(n=>n.id===id)!);
  expect(stem.label).toBe(lemma);
  expect(stem.morph?.surface).toBe(range.replace('|',''));
  expect(ge.morph).toMatchObject({roles:'circumfix',form,links:[{relation:'around',target:stem.id,range}]});
  const [particle,body]=range.split('|');
  expect(particle+form.replace('-…-',body)).toBe(word);
});

it('separates the linker and gives the compound a nominal head, even when nested',()=>{
  for(const [word,left,link,right] of [
    ['Arbeitszimmer','Arbeit','-s-','Zimmer'],['Bücherregal','Buch','-er-','Regal'],
    ['Bundesverfassungsgericht','Bund','-es-','Verfassungsgericht'],
    ['Donaudampfschifffahrtsgesellschaft','Donaudampfschifffahrt','-s-','Gesellschaft'],
  ]){
    const tree=first('de',word);
    structure(tree);
    const [a,b,c]=tree.nodes[0].children.map(id=>tree.nodes.find(n=>n.id===id)!);
    expect([a.label,b.label,c.label]).toEqual([left,link,right]);
    expect(a.morph?.links).toContainEqual(expect.objectContaining({target:c.id,relation:'modifies'}));
    expect(b.morph?.links?.map(l=>l.target)).toEqual([a.id,c.id]);
    expect(c.morph?.roles).toContain('head');
    if(left==='Buch')expect(a.morph?.surface).toBe('Büch');
  }
});

it.each([
  ['de','Häuser','Haus','Häus'],['ru','идет','-ёт','ет'],['ru','друзьями','друг','друзь'],
  ['de','Schreibtisch','schreiben','Schreib'],['de','Schulbuch','Schule','Schul'],['ru','учусь','-ся','сь'],
  ['ru','водопровод','вода','вод'],['ru','нефтепродукт','нефть','нефт'],
  ['fi','opiskelijoille','opiskelija','opiskelijo'],
  ['pl','psami','pies','ps'],['pl','książkami','książka','książk'],['hu','könyvekkel','-vel','kel'],
  ['hu','házakkal','-val','kal'],['hu','iskolában','iskola','iskolá'],['fi','kirjoissani','kirja','kirjo'],
  ['hu','dolgozó','dolgozik','dolgoz'],
  ['fi','kädessä','käsi','käde'],['fi','taloihimme','taloihin','taloihi'],['fi','talojeni','talojen','taloje'],
])('distinguishes the canonical and surface spelling in %s %s',(language,word,lemma,surface)=>{
  const t=first(language,word);
  structure(t);
  expect(t.nodes.find(n=>n.label===lemma)?.morph).toMatchObject({surface});
});

it.each([
  ['de','spielen','wir spielen','Mood=Ind Person=1 Number=Plur'],
  ['de','spielen','sie spielen','Mood=Ind Person=3 Number=Plur'],
  ['de','Häuser','für Häuser','Case=Acc Number=Plur'],
  ['de','Haus','mit dem Haus','Case=Dat Number=Sing'],
  ['de','Schultaschen','für die Schultaschen','Case=Acc Number=Plur'],
  ['de','Schultaschen','mit den neuen Schultaschen','Case=Dat Number=Plur'],
  ['de','Schultaschen','wegen der neuen Schultaschen','Case=Gen Number=Plur'],
  ['de','Sonnenblumen','die Farbe der Sonnenblumen','Case=Gen Number=Plur'],
  ['de','Sonnenblumen','für die gelben ...','Case=Acc Number=Plur'],
  ['de','studiert','ihr studiert','Mood=Ind Person=2 Number=Plur'],
  ['de','studiert','er hat studiert','VerbForm=Part Tense=Past'],
  ['de','studiert','sie hat in Berlin studiert','VerbForm=Part Tense=Past'],
  ['de','studiert','weil er studiert hat','VerbForm=Part Tense=Past'],
  ['de','studiert','er hat gesagt, sie studiert heute','Mood=Ind Person=3 Number=Sing'],
  ['ru','книги','без книги','Case=Gen Number=Sing'],
  ['ru','книги','эти книги','Case=Nom Number=Plur'],
  ['ru','стали','они стали','Tense=Past Number=Plur'],
  ['ru','поёшь','ты поёшь','Tense=Pres Person=2 Number=Sing'],
  ['pl','domu','w domu','Case=Loc Number=Sing'],
  ['pl','kraje','te kraje','Case=Nom Number=Plur'],
  ['pl','czytasz','ty czytasz','Tense=Pres Person=2 Number=Sing'],
  ['pl','czytacie','wy czytacie','Tense=Pres Person=2 Number=Plur'],
  ['pl','zrobię','ja zrobię','Tense=Fut Aspect=Perf Person=1 Number=Sing'],
  ['pl','czytającymi','','VerbForm=Part Case=Ins Voice=Act Number=Plur'],
  ['pl','przeczytanych','','VerbForm=Part Voice=Pass Number=Plur'],
  ['hu','olvastam','én olvastam a könyvet','Person=1 Tense=Past Definite=Def'],
  ['hu','olvastam','én olvastam','Definite=Ind Number=Sing'],
  ['hu','olvastam','A múlt héten én','Definite=Ind Number=Sing'],
  ['hu','házainkban','','Case=Ine Number=Plur Person[psor]=1 Number[psor]=Plur'],
  ['fi','puhumme','me puhumme','Tense=Pres Person=1 Number=Plur'],
  ['fi','taloissani','','Case=Ine Number=Plur Person[psor]=1 Number[psor]=Sing'],
  ['fi','talostaan','','Case=Ela Number=Sing Person[psor]=3'],
  ['fi','suurin','','Degree=Sup'],
  ['fi','opiskelijoissani','','Case=Ine Number=Plur Person[psor]=1'],
  ['fi','liikennevaloissa','','Case=Ine Number=Plur'],
])('ranks %s %s using the cue “%s” and retains its full bundle',(language,word,context,features)=>{
  const t=first(language,word,context);
  expect(t.nodes[0].morph?.features?.split(' ')).toEqual(expect.arrayContaining(features.split(' ')));
});

it('preserves grammatical ambiguity, explicit lexical category and separate candidate trees',()=>{
  for(const [language,word,feature1,feature2] of [
    ['de','Häuser','Case=Nom','Case=Acc'],['ru','книги','Number=Plur','Number=Sing'],
    ['pl','domy','Case=Nom','Case=Acc'],['hu','írtam','Definite=Def','Definite=Ind'],['fi','talot','Case=Nom','Case=Acc'],
  ]){
    const choices=analyzeWord(word,{language,...standard});
    expect(choices[0].analysis?.uncertain).toBe(true);
    const all=choices.map(t=>t.nodes[0].morph?.features?.split(' ')).flat();
    expect(all).toEqual(expect.arrayContaining([feature1,feature2]));
    expect(new Set(choices.map(t=>t.analysis?.reading)).size).toBe(choices.length);
    choices[0].nodes[1].label='modified';
    expect(choices[1].nodes[1].label).not.toBe('modified');
    expect(first(language,word).nodes[1].label).not.toBe('modified');
  }
  expect(first('de','Spiele','ich spiele','Substantiv').nodes[0].morph?.pos).toBe('N');
  expect(first('ru','стали','они стали','существительное').nodes[0].morph?.pos).toBe('N');
  expect(first('pl','kraje','','czasownik').nodes[0].morph?.pos).toBe('V');
});

it.each([
  ['de','Haus + -er + -n','Häusern'],['de','Arbeit + -s- + Zimmer','Arbeitszimmer'],
  ['de','Buch + er + Regal','Bücherregal'],['ru','книга + -ами','книгами'],['ru','не- + возможный + -ость','невозможность'],
  ['pl','książka + -ami','książkami'],['pl','z- + robić + -liśmy','zrobiliśmy'],
  ['hu','ház + -ak + -val','házakkal'],['hu','könyv + -ek + -vel','könyvekkel'],
  ['fi','kirja + -i + -ssa','kirjoissa'],['fi','talo + -i + -ssa + -mme + -kin','taloissammekin'],
])('accepts only matching written boundaries in %s %s',async(language,text,word)=>{
  const [tree]=await analyzeWrittenWord(text,{language,...standard});
  expect(tree.analysis).toMatchObject({language,original:word,autoLanguage:false});
  expect(tree.nodes).toEqual(first(language,word).nodes);
  expect(tree).toEqual(first(language,text));
  const [automatic]=await analyzeWrittenWord(text,{language:'auto',...standard});
  expect(automatic.analysis).toMatchObject({language,original:word,autoLanguage:true});
  expect(automatic.nodes).toEqual(tree.nodes);
  expect(automatic.nodes).toEqual(first('auto',text).nodes);
  const source=treeSource(tree);
  const [restored]=await analyzeWrittenWord(source,{language,...standard});
  expect(treeSource(restored)).toBe(source);
});

it('respects explicit steps and leaves unsupported boundaries flat',async()=>{
  for(const [language,input,word] of [
    ['de','Haus → Häuser → Häusern','Häusern'],['ru','учить → учитель → учительница','учительница'],
    ['pl','pisać → napisać → napisaliśmy','napisaliśmy'],['hu','ház → házak → házakban','házakban'],
    ['fi','talo → talossa → talossani','talossani'],
  ]){
    const [t]=await analyzeWrittenWord(input,{language,...standard});
    expect(t.analysis?.original).toBe(word);
    expect(t.nodes.map(n=>n.label)).toEqual(expect.arrayContaining(input.split(' → ')));
    expect(t.nodes).toEqual(first(language,input).nodes);
    const [raw]=await analyzeWrittenWord('abc + -xy + -zz',{language,...standard});
    expect(raw.nodes[0].children).toHaveLength(3);
    expect(raw.analysis?.uncertain).toBe(true);
  }
});

it('keeps earlier dictionary precedence on isolated words and uses short context only with a lexical hit',async()=>{
  for(const [code,word,context] of [
    ['en','ungrammatically',''],['fr','impossibilité',''],['it','infelicità',''],['es','hablábamos',''],
    ['pt','corações',''],['en','Kinder',''],['it','domami',''],['en','hat',''],['en','on',''],
    ['de','Kinder','die Kinder'],['de','hat','er hat'],['de','Häusern',''],['de','Unfreundlichkeit',''],
    ['ru','друзьями',''],['ru','переписывали',''],['pl','domami','z domami'],['pl','książkami',''],
    ['hu','házainkban',''],['hu','voltam','én voltam'],['fi','on','hän on'],['fi','taloissammekin',''],
  ]){
    expect((await wordLanguage('auto',word,'standard',undefined,context)).language,word).toBe(code);
    expect(first('auto',word,context).analysis?.language,word).toBe(code);
  }
  expect(first('en','Kinder','die Kinder').analysis?.language).toBe('en');
  expect(first('de','Kinder').nodes[1].label).toBe('Kind');
  expect(first('pl','domami').nodes[1].label).toBe('dom');
});

it.each([
  ['de-DE','Häusern'],['de-AT','Bücherregal'],['ru-RU','поёшь'],['pl-PL','książkami'],
  ['de-CH','Arbeitszimmer'],
  ['hu-HU','kertjeinkből'],['fi-FI','ystävällisyys'],
])('normalizes only lookup keys in %s, supports cancellation and leaves syntax unregistered',async(language,word)=>{
  const session=createTreeAnalyzerSession(createTreeAnalysis());
  try {
    expect(treeAnalyzers(language,'dependency').syntax).toBeUndefined();
    expect(session.syntax(language,'Test.','constituency').run).toBeUndefined();
    const original=word.toUpperCase().normalize('NFD');
    const plan=await session.morphology(language,original,standard);
    expect(plan.resolved).toEqual({language,autoLanguage:false});
    const [t]=await plan.run!(new AbortController().signal);
    expect(t.analysis).toMatchObject({language,original,autoLanguage:false});
    expect(t.nodes).toEqual(first(language,word).nodes);
    const controller=new AbortController();
    const pending=plan.run!(controller.signal);
    controller.abort();
    await expect(pending).rejects.toMatchObject({name:'AbortError'});
  } finally {session.dispose()}
});

it.each([
  ['de','Kind'],['ru','дом'],['pl','dom'],['hu','ház'],['fi','talo'],
])('shows an explicit %s zero only in the requested convention',(language,word)=>{
  const t=analyzeWord(word,{language,convention:'zero'})[0];
  expect(t.nodes[0].morph?.operation).toBe('zero inflection');
  expect(t.nodes.find(n=>n.morph?.roles==='zero')?.morph?.form).toBe('∅');
  expect(t.nodes[0].morph?.features).toContain('Number=Sing');
  structure(t);
  expect(first(language,word).nodes).toHaveLength(1);
});

it.each([
  ['de','Häusern','CaseP'],['de','aufgestanden','PartP'],['de','Arbeitszimmer','nP'],
  ['ru','учусь','VoiceP'],['fi','kädenjälki','nP'],['hu','láttam','InflP'],
  ['ru','водопровод','nP'],['pl','czytającymi','CaseP'],['fi','opiskelijoille','CaseP'],
  ['ru','прочитали','InflP'],['ru','друзьями','CaseP'],['ru','шёл','InflP'],
  ['pl','pisaliśmy','InflP'],['pl','najlepszy','DegP'],['hu','házaink','PossP'],
  ['hu','házainkban','CaseP'],['hu','legszebb','DegP'],['fi','kirjoitimme','InflP'],
  ['fi','taloissani','PossP'],['fi','taloissammekin','ClP'],
])('restores %s %s and all original links after all six projections and JSON',(language,word,head)=>{
  const t=first(language,word);
  for(const framework of morphologyFrameworks){
    const view=convertTheory(t,{mode:'morphology',framework});
    expect(diagnose(view).filter(x=>x.kind==='constraint'||x.kind==='data')).toEqual([]);
    expect(view.nodes[0].morph?.form).toBe(word);
    if(framework==='distributed')expect(view.nodes[0].label).toBe(head);
    const restored=convertTheory(treeDiagramSchema.parse(JSON.parse(JSON.stringify(view))),theoryPresets.traditional);
    expect(restored.nodes).toEqual(t.nodes);
  }
});

it('prefers a known simple noun to accidental inflections and declines unsupported extrapolation',()=>{
  for(const [language,words] of [
    ['de','Wasser Garten Magen Sonne Schriftsteller Uniform Aktion Diskussion Kontakt Metall Kartoffel Ostern'],
    ['ru','папа лиса рот'],['pl','dzień krew las'],
    ['hu','alma föld erdő villamos hajó kalapács'],['fi','leipä vuosi jää palaveri mediaani'],
  ])for(const word of words.split(' '))expect(labels(first(language,word)),word).toBe(word);
  for(const [language,words] of [
    ['de','xzyqqkeit xzyqqungen'],['ru','цжшщость цжшщями'],['pl','xzyqqami pzżqach'],
    ['hu','házokban házakben házaimben házaimmál qzxztalan'],['fi','taloissänikin taloissanikö vuodessä talokäan qzxztön'],
  ]){
    for(const word of words.split(' ')){
      const t=first(language,word);
      expect(t.nodes,word).toHaveLength(1);
      expect(t.analysis?.reading,word).toBeUndefined();
      expect(t.analysis).toMatchObject({language,original:word,uncertain:true});
    }
    for(const source of ['a + + b','a → → b','a!','foo bar','a'.repeat(201)]){
      expect(()=>first(language,source)).toThrow('MORPH_INPUT');
    }
  }
});

it('keeps the typed reflexive verb as an alternative and filters truncated Russian past-tense tags',()=>{
  const choices=analyzeWord('учусь',{language:'ru',...standard});
  expect(choices.some(t=>t.nodes.some(n=>n.label==='учиться' && n.morph?.operation==='derivation'))).toBe(true);
  const part=analyzeWord('клонированный',{language:'ru',...standard});
  expect(part[0].nodes[0].morph?.features).toContain('VerbForm=Part');
  expect(part.every(t=>!t.nodes[0].morph?.features?.startsWith('Mood=Ind Tense=Past'))).toBe(true);
});

it('keeps the original spelling apart from German noun labels',()=>{
  for(const original of ['HÄUSERN','Häusern'.normalize('NFD'),'HÄUSERN'.normalize('NFD')]){
    const t=first('de',original);
    expect(t.analysis?.original).toBe(original);
    expect(t.analysis?.reading).toContain('Häuser');
    expect(t.nodes[0].label).toBe('Häusern');
  }
});

it('distinguishes Polish lexical nie from incomplete negative labels and keeps verbal nouns',()=>{
  expect(first('pl','niebieszczejące').nodes[0].morph?.features).toContain('VerbForm=Part');
  expect(analyzeWord('nieczytające',{language:'pl',...standard}).some(t=>
    t.nodes[0].morph?.features?.includes('VerbForm=Part') && t.nodes.some(n=>n.label==='czytać'))).toBe(false);
  const verbal=analyzeWord('czytaniem',{language:'pl',...standard}).find(t=>t.nodes[0].morph?.features?.includes('VerbForm=Vnoun'));
  expect(verbal?.nodes[0].morph?.features).toContain('Case=Ins');
  expect(verbal?.nodes.some(n=>n.label==='czytanie')).toBe(true);
});

it.each([['pl','pracujący'],['pl','piszący'],['hu','olvasó'],['hu','író']])(
  'keeps the participle and its lexical alternatives in %s %s',(language,word)=>{
  const options=analyzeWord(word,{language,...standard});
  expect(options[0].nodes[0].morph?.features).toContain('VerbForm=Part');
  expect(options.some(t=>t.nodes[0].morph?.pos==='N')).toBe(true);
  expect(options.some(t=>t.nodes[0].morph?.pos==='Adj')).toBe(true);
  for(const pos of ['N','Adj'])expect(first(language,word,undefined,pos).nodes[0].morph?.pos).toBe(pos);
});

it.each([['de','Eisbär'],['hu','számítógép'],['fi','kirjakauppa']])(
  'retains the whole noun beside a proposed compound in %s %s',(language,word)=>{
  const options=analyzeWord(word,{language,...standard});
  expect(options[0].nodes[0].morph?.operation).toBe('compound');
  expect(options[0].analysis?.uncertain).toBe(true);
  expect(options.some(t=>t.nodes.length===1 && t.nodes[0].label===word)).toBe(true);
});

it.each([
  ['de','Sonnenblumen','Sonnenblume','Sonne','Blume'],
  ['fi','sanakirjoissa','sanakirja','sana','kirja'],
  ['hu','zsebkendők','zsebkendő','zseb','kendő'],
])('ranks the attested %s stem in %s before an inferred compound',(language,word,stem,left,right)=>{
  const choices=analyzeWord(word,{language,...standard});
  expect(choices[0].nodes.find(node=>node.label===stem)?.children).toEqual([]);
  const compound=choices.find(tree=>tree.nodes.some(node=>node.label===stem && node.morph?.operation==='compound'));
  expect(compound?.nodes.map(n=>n.label)).toEqual(expect.arrayContaining([left,right]));
  choices.forEach(tree=>structure(tree));
});

it.each([
  ['de','Bauch + Fleck + -e + -n','Bauchflecken'],
  ['de','Sonne + -n- + Blume + -n','Sonnenblumen'],
  ['fi','maa + -n + viljely + -s + neuvo + -s + -t','maanviljelysneuvokset'],
  ['hu','zseb + kendő + -k','zsebkendők'],
])('respects explicit compound boundaries in %s %s',(language,text,word)=>{
  const tree=first(language,text);
  expect(tree.analysis?.original).toBe(word);
  expect(tree.nodes[0].morph?.features).toContain('Number=Plur');
  expect(tree.nodes.some(n=>n.morph?.operation==='compound')).toBe(true);
  expect(tree.nodes.filter(n=>!n.children.length).map(n=>n.label)).toEqual(text.split(' + '));
  structure(tree);
});

it('keeps both the dictionary noun and its recorded Hungarian compound analysis',()=>{
  for(const word of ['tűzfal','jéghegy']){
    const choices=analyzeWord(word,{language:'hu',...standard});
    expect(choices[0].nodes[0].morph?.operation).toBe('compound');
    const whole=choices.find(tree=>tree.nodes.length===1);
    expect(whole?.nodes[0].morph).toMatchObject({form:word,pos:'N'});
    expect(whole?.analysis?.uncertain).toBe(true);
  }
});

it('retains homographic German inflections alongside internal stem analyses',()=>{
  const forms=(word:string)=>analyzeWord(word,{language:'de',...standard}).map(t=>t.nodes[0].morph?.features);
  expect(forms('Schultaschen')).toEqual(expect.arrayContaining(['Nom','Acc','Dat','Gen'].map(c=>'Case='+c+' Number=Plur')));
  expect(forms('durstiger')).toEqual(expect.arrayContaining(['Degree=Cmp','Case=Gen Number=Plur','Case=Nom Gender=Masc Number=Sing']));
  const adjective=analyzeWord('strahlend',{language:'de',...standard});
  expect(adjective[0].nodes[0].morph?.pos).toBe('Adj');
  expect(adjective.some(t=>t.nodes[0].morph?.features==='VerbForm=Part Tense=Pres')).toBe(true);
});

it('allows a determiner to select the noun on a participial homograph',()=>{
  for(const word of ['háló','hordó','folyó']){
    const options=analyzeWord(word,{language:'hu',context:'a '+word,...standard});
    expect(options[0].nodes[0].morph?.pos).toBe('N');
    expect(options.some(t=>t.nodes.length===1 && t.nodes[0].label===word)).toBe(true);
    expect(options.some(t=>t.nodes[0].morph?.features?.includes('VerbForm=Part'))).toBe(true);
  }
});

it('does not transfer the Finnish -aja plural to a noun ending in -ija',()=>{
  const form=first('fi','opiskelijoille');
  expect(form.nodes.find(n=>n.label==='opiskella')?.morph?.pos).toBe('V');
  expect(form.nodes.find(n=>n.label==='oppia')?.morph?.pos).toBe('V');
  expect(first('fi','opiskelijille').analysis?.reading).toBeUndefined();
});

it('rejects damaged packs before returning a partial analysis and reverses edits only in the right paradigm',()=>{
  const data={cells:['Number=Plur'],rules:['\te\t0'],patterns:['N 0\thund','N\thundchen katze'],
    derivations:['NN\t\tchen\t-chen\thund'],compounds:[]};
  function pack(patch:Record<string,unknown>={}){
    const raw=new TextEncoder().encode(JSON.stringify({...data,...patch}));
    const packed=btoa(String.fromCharCode(...zlibSync(raw)));
    return {language:'de',size:raw.length,packed};
  }
  const example=pack();
  const index=createWordIndex('de',example);
  expect([...index.cells('hunde')]).toEqual([{base:'hund',pos:'N',features:'Number=Plur'}]);
  expect([...index.cells('katzee')]).toEqual([]);
  expect(()=>createWordIndex('pl',example)).toThrow('MORPH_DATA');
  for(const patch of [{size:0},{size:example.size-1},{size:1e9},{packed:'%%%'},
    {packed:btoa(atob(example.packed).slice(0,-1)+String.fromCharCode(atob(example.packed).at(-1)!.charCodeAt(0)^1))}]){
    expect(()=>createWordIndex('de',{...example,...patch})).toThrow('MORPH_DATA');
  }
  for(const patch of [{rules:[]},{patterns:['N 7\tx']},{patterns:['N 0!\tx']},{patterns:['N 0\tx x']},
    {cells:[null]},{patterns:['Z 0\tx']},{rules:['\te\t0!']},{rules:['\te\t9']},
    {derivations:['NN\t\tchen\t-en\tmissing']},{compounds:['foo bar']}]){
    expect(()=>createWordIndex('de',pack(patch))).toThrow('MORPH_DATA');
  }
});
