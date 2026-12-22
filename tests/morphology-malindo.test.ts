import { zlibSync } from 'fflate';
import { expect, it } from 'vitest';
import { analyzeWrittenWord, createTreeAnalyzerSession, treeAnalyzers, wordLanguage } from '../src/data/treeAnalyzers';
import { createTreeAnalysis } from '../src/data/treeAnalysis';
import { analyzeWord } from '../src/shared/morphology';
import { createMalindoIndex } from '../src/shared/morphology-malindo-index';
import { convertTheory } from '../src/shared/theory-conversion';
import { treeDiagramSchema, treeSource, type TreeDiagram } from '../src/shared/tree';
import { morphologyFrameworks, theoryPresets } from '../src/shared/tree-theory';
import { diagnose } from '../src/shared/tree-validation';

const read=(language:string,word:string,context?:string,pos?:string)=>
  analyzeWord(word,{language,convention:'standard',context,pos});
const labels=(tree:TreeDiagram)=>tree.nodes.map(n=>n.label).join(' ');

// Structural fixtures are independent of the input lexicon. In particular,
// do not confuse a displayed family name with its surface spelling.
it.each([
  ['id','menulis','meN-','men','tulis','ulis'],
  ['id','memukul','meN-','mem','pukul','ukul'],
  ['ms','menyapu','meN-','meny','sapu','apu'],
  ['ms','mengirim','meN-','meng','kirim','irim'],
  ['id','membaca','meN-','mem','baca','baca'],
  ['ms','mengambil','meN-','meng','ambil','ambil'],
  ['id','menyanyi','meN-','me','nyanyi','nyanyi'],
  ['id','mengecat','meN-','menge','cat','cat'],
  ['ms','belajar','ber-','bel','ajar','ajar'],
  ['ms','bekerja','ber-','be','kerja','kerja'],
  ['id','pelajar','pe-','pel','ajar','ajar'],
  ['ms','penulis','peN-','pen','tulis','ulis'],
])('uses the recorded alternation in %s %s',(language,word,affix,exponent,base,body)=>{
  const [tree]=read(language,word);
  const [top,left,right]=tree.nodes;
  expect(top.children).toEqual([left.id,right.id]);
  expect(left.label).toBe(affix);
  expect(left.morph).toMatchObject({roles:'prefix',surface:exponent,links:[{relation:'attaches',target:right.id}]});
  expect(right.morph?.form).toBe(base);
  expect(right.morph?.surface??right.label).toBe(body);
  expect(exponent+body).toBe(word);
});

it.each([
  ['id','membacakan','membacakan meN- bacakan baca -kan','Voice=Act'],
  ['id','mengadakan','mengadakan meN- adakan ada -kan','Voice=Act'],
  ['ms','dibacakan','dibacakan di- bacakan baca -kan','Voice=Pass'],
  ['ms','dipertanggungjawabkan','dipertanggungjawabkan di- pertanggungjawabkan tanggungjawab per-…-kan','Voice=Pass'],
  ['id','mempelajari','mempelajari meN- pelajari ajar per-…-i','Voice=Act'],
  ['id','memperbaiki','memperbaiki meN- perbaiki baik per-…-i','Voice=Act'],
  ['ms','tertinggi','tertinggi ter- tinggi','Degree=Sup'],
  ['ms','mengajarkannya','mengajarkannya mengajarkan meN- ajarkan ajar -kan -nya','Voice=Act Person[obj]=3'],
  ['id','buku-bukuku','buku-bukuku buku-buku buku buku -ku','Number=Plur Person[psor]=1 Number[psor]=Sing'],
])('keeps host formation inside features in %s %s',(language,word,expected,features)=>{
  const [tree]=read(language,word);
  expect(labels(tree)).toBe(expected);
  expect(tree.nodes[0].morph?.features).toBe(features);
  expect(diagnose(tree).filter(x=>['constraint','data','variant'].includes(x.kind))).toEqual([]);
});

it.each([
  ['id','kebaikan','baik','ke-…-an','ke-…-an','baik'],
  ['ms','pembacaan','baca','peN-…-an','pem-…-an','baca'],
  ['id','penulisan','tulis','peN-…-an','pen-…-an','ulis'],
  ['ms','pekerjaan','kerja','per-…-an','pe-…-an','kerja'],
  ['ms','pembelajaran','belajar','peN-…-an','pem-…-an','belajar'],
  ['id','pengambilan','ambil','peN-…-an','peng-…-an','ambil'],
  ['ms','pelajaran','ajar','per-…-an','pel-…-an','ajar'],
  ['id','ketidakadilan','tidak adil','ke-…-an','ke-…-an','tidakadil'],
])('treats both halves as one exponent in %s %s',(language,word,base,affix,surface,stem)=>{
  const [tree]=read(language,word);
  const [top,host]=tree.nodes;
  const tail=tree.nodes.at(-1)!;
  expect(top.morph).toMatchObject({operation:'circumfixation',pos:'N'});
  expect(top.children).toEqual([host.id,tail.id]);
  expect(host.label).toBe(base);
  expect(host.morph?.surface).toBe(stem);
  expect(tail.morph).toMatchObject({roles:'circumfix',form:affix,surface,links:[{target:host.id,relation:'around',range:'|'+stem}]});
  expect(surface.replace('-…-',stem)).toBe(word);
});

it.each([
  ['id','buku-buku','buku','-buku','full'],
  ['id','orang-orang','orang','-orang','full'],
  ['ms','orang-orang','orang','-orang','full'],
  ['ms','pekerja-pekerja','pekerja','-pekerja','full'],
  ['id','lelaki','laki','le','initial consonant + e'],
  ['ms','tetamu','tamu','te','initial consonant + e'],
  ['ms','dedaun','daun','de','initial consonant + e'],
  ['id','warna-warni','warna','-warni','rhyming'],
  ['ms','bolak-balik','balik','bolak-','rhyming'],
])('keeps a copy link in %s %s',(lang,word,base,surface,range)=>{
  const [tree]=read(lang,word);
  const copied=tree.nodes.find(n=>n.morph?.roles==='copy')!;
  const host=tree.nodes.find(n=>n.label===base && n.morph?.roles?.includes('base'))!;
  expect(copied.morph).toMatchObject({surface,links:[{relation:'copies',target:host.id,range}]});
});
it('distinguishes plural nouns, lexical repetition, repeated verbs and rhyming compounds',()=>{
  expect(read('id','buku-buku')[0].nodes[0].morph?.features).toBe('Number=Plur');
  expect(read('ms','kanak-kanak')[0].nodes[0].morph?.features).toBeUndefined();
  expect(labels(read('id','berlari-lari')[0])).toBe('berlari-lari ber- lari-lari lari lari');
  expect(labels(read('ms','sebaik-baiknya')[0])).toBe('sebaik-baiknya baik-baik baik baik se-…-nya');
  expect(read('id','sayur-mayur')[0].nodes[2].morph?.links?.[0].relation).toBe('coordinates');
  expect(read('ms','menari-nari')[0].nodes[2].morph).toMatchObject({form:'tari-tari',surface:'ari-nari',pos:'V'});
});

it.each([
  ['id','pendidikan','didik','V'],['ms','pelabuhan','labuh','V'],
  ['id','kerajaan','raja','N'],['ms','merumahkan','rumah','N'],
  ['id','perbaikan','baik','Adj'],['ms','terpukul','pukul','V'],
])('uses other same-language forms to resolve the stem of %s %s',(language,word,base,pos)=>{
  const [tree]=read(language,word);
  expect(tree.nodes.find(n=>n.label===base)?.morph?.pos).toBe(pos);
});

it.each(['id','ms'])('checks intermediate hosts for the attachment order in %s',language=>{
  const choices=read(language,'terlupakan');
  expect(labels(choices[0])).toBe('terlupakan ter- lupakan lupa -kan');
  expect(choices.map(labels)).toContain('terlupakan terlupa ter- lupa -kan');
  expect(choices[0].analysis?.uncertain).toBe(true);
  // teratas is a superlative. Only atasi has the required verbal stem.
  const forms=read(language,'teratasi');
  expect(forms.map(labels)).toEqual(['teratasi ter- atasi atas -i']);
});

it.each(['id','ms'])('keeps clitics distinct and candidates independent in %s',language=>{
  const trees=read(language,'buku-bukunyalah');
  expect(trees).toHaveLength(2);
  expect(trees.map(t=>t.nodes[0].morph?.features)).toEqual([
    'Number=Plur Person[psor]=3 PartType=Emp','Number=Plur Definite=Def PartType=Emp',
  ]);
  expect(new Set(trees.map(t=>t.analysis?.reading)).size).toBe(2);
  trees[0].nodes[2].label='changed';
  expect(trees[1].nodes[2].label).toBe('buku-buku');
  expect(read(language,'buku-bukunyalah')[0].nodes[2].label).toBe('buku-buku');
  expect(read(language,'mereka')[0].nodes[0].morph?.pos).toBe('Pron');
  expect(labels(read(language,'mereka',undefined,'verb')[0])).toBe('mereka meN- reka');
  expect(read(language,'beruang','seekor beruang')[0].nodes[0].morph?.pos).toBe('N');
  expect(read(language,'beruang',undefined,'V')[0].nodes[0].morph?.pos).toBe('V');
});

it.each(['id','ms'])('does not split unsupported roots, opaque spellings or other languages in %s',language=>{
  for(const word of ['sekolah','kereta','merah','mentega','kupu-kupu','kura-kura','berqzxyz','kezzzqan',
    'unhappiness','internationalisation','teachers','qzyx-qzyx','rumah-zzz','zyxnyalah','buku-bukunyalahnya']){
    expect(read(language,word)[0].nodes,word).toHaveLength(1);
  }
  for(const word of ['','saya baca','buku--buku','rumah/rumah','a'.repeat(201),'peN- + + -an']){
    expect(()=>read(language,word)).toThrow('MORPH_INPUT');
  }
});

it.each([
  ['id','kesehatan','sehat'],['ms','kesihatan','sihat'],['id','bersepeda','sepeda'],['ms','berbasikal','basikal'],
  ['id','berkualitas','kualitas'],['ms','berkualiti','kualiti'],['ms','tetamu','tamu'],
  ['id','menerjemahkan','terjemah'],['ms','menterjemahkan','terjemah'],
])('requires language-specific evidence for %s %s',async(language,word,base)=>{
  const other=language==='id'?'ms':'id';
  expect(read(language,word)[0].nodes.some(n=>n.label===base)).toBe(true);
  const [unsupported]=read(other,word);
  expect(unsupported.nodes).toHaveLength(1);
  expect(unsupported.analysis).toMatchObject({uncertain:true,language:other});
  expect((await wordLanguage('auto',word,'standard')).language).toBe(language);
  expect(read('auto',word)[0].analysis?.language).toBe(language);
});

it.each([
  ['id','membaca','Saya sedang membaca buku.'],['ms','membaca','Saya membaca sebuah buku.'],
  ['id','menulis','Dia menulis karena ingin belajar.'],['ms','menulis','Dia menulis kerana mahu belajar.'],
  ['id','bermain','Anak-anak bermain di kota itu.'],['ms','bermain','Kanak-kanak itu sedang bermain di taman.'],
])('uses local context for a shared %s word %s',async(language,word,context)=>{
  const resolved=await wordLanguage('auto',word,'standard',undefined,context);
  expect(resolved).toEqual({language,autoLanguage:true});
  expect(read('auto',word,context)[0].analysis).toMatchObject(resolved);
  const other=language==='id'?'ms':'id';
  expect(read(other,word,context)[0].analysis).toMatchObject({language:other,autoLanguage:false});
});

it.each(['air','main','data','bank','hotel'])('ignores an unrelated example when routing %s',async word=>{
  const context='Dia menulis kerana mahu belajar.';
  const normal=await wordLanguage('auto',word,'standard');
  expect(normal.language).toBe('en');
  expect(await wordLanguage('auto',word,'standard',undefined,context)).toEqual(normal);
  expect(read('auto',word,context)[0].analysis).toMatchObject(normal);
});

it.each([
  ['id-ID','MENULIS'],['ms-MY','KEBAIKAN'],['ms-Latn-MY','Buku-Buku'],['id','membacanya'],['ms','lelaki'],
])('registers only morphology in %s and respects cancellation for %s',async(language,source)=>{
  const session=createTreeAnalyzerSession(createTreeAnalysis());
  try{
    expect(treeAnalyzers(language,'dependency').syntax).toBeUndefined();
    expect(session.syntax(language,'Uji.','constituency').run).toBeUndefined();
    for(const convention of ['standard','zero']){
      const plan=await session.morphology(language,source,{convention});
      expect(plan.resolved).toEqual({language,autoLanguage:false});
      const results=await plan.run!(new AbortController().signal);
      expect(results).toEqual(analyzeWord(source,{language,convention}));
      expect(results[0].analysis).toMatchObject({language,original:source,convention});
      expect(results[0].nodes.length).toBeGreaterThan(1);
      const controller=new AbortController();
      const pending=plan.run!(controller.signal);
      controller.abort();
      await expect(pending).rejects.toMatchObject({name:'AbortError'});
    }
  }finally{session.dispose()}
});

it.each([
  ['id','meN- + tulis','menulis'],['ms','peN- + baca + -an','pembacaan'],
  ['id','ke- + baik + -an','kebaikan'],['ms','buku + buku','buku-buku'],
  ['id','meN- + baca + -kan','membacakan'],['ms','ber- + ajar','belajar'],
  ['id','mem- + pukul','memukul'],['ms','meny- + sapu','menyapu'],['auto','meng- + kirim','mengirim'],
  ['id','pem- + pukul','pemukul'],['ms','peny- + sapu','penyapu'],
  ['id','peng- + kirim + -an','pengiriman'],['ms','mem- + pukul + -kan','memukulkan'],
  ['id','peN- + tulis + -an','penulisan'],['ms','buku-buku + -nya','buku-bukunya'],
  ['id','baca → bacakan → membacakan','membacakan'],['ms','laki → lelaki','lelaki'],
  ['auto','buku → buku-buku','buku-buku'],['auto','men- + tulis','menulis'],
  ['auto','ke- + sihat + -an','kesihatan'],['auto','peN- + baca + -an','pembacaan'],
])('honors %s boundaries in %s',async(language,text,form)=>{
  const options={language,convention:'standard'};
  const result=await analyzeWrittenWord(text,options);
  expect(result[0].analysis?.original).toBe(form);
  if(text.includes('+'))expect(result[0].analysis?.reading).toBeTruthy();
  expect(result[0].nodes.length).toBeGreaterThan(1);
  expect(result[0].nodes).toEqual(analyzeWord(text,options)[0].nodes);
  expect(result[0].nodes).toEqual(read(result[0].analysis!.language,form)[0].nodes);
});

it.each(['id','ms'])('preserves explicit contradictory boundaries, brackets and manual steps in %s',async language=>{
  const options={language,convention:'standard'};
  for(const text of ['ke- + bai + kan','ke- + baik + an-','me- + nu + lis']){
    const [t]=await analyzeWrittenWord(text,options);
    expect(t.nodes[0].children).toHaveLength(3);
    expect(t.analysis?.reading).toBeUndefined();
    expect(t.nodes.some(node=>node.morph?.links?.length)).toBe(false);
  }
  for(const text of ['mem- + tulis','pem- + tulis + -an','meny- + pukul']){
    const [manual]=await analyzeWrittenWord(text,options);
    expect(manual.analysis?.reading).toBeUndefined();
    expect(manual.nodes[0].children).toHaveLength(text.split('+').length);
  }
  const [bracket]=await analyzeWrittenWord('[N [Adj baik] [X unik]]',options);
  expect(labels(bracket)).toContain('unik');
  const [manual]=await analyzeWrittenWord('florp → florp-florp',options);
  expect(manual.nodes.at(-1)?.morph?.links?.[0].relation).toBe('copies');
});

it.each([
  ['id','penulisan'],['id','menuliskannya'],['id','kebaikan'],['ms','buku-bukunya'],
  ['ms','pembelajaran'],['ms','lelaki'],['id','mengadakan'],['ms','diberikan'],
  ['ms','pekerja-pekerja'],['id','ketidakadilan'],['ms','keberkesanan'],
])('round-trips every framework and the original links in %s %s',(language,word)=>{
  for(const tree of read(language,word)){
    for(const framework of morphologyFrameworks){
      const view=convertTheory(tree,{mode:'morphology',framework});
      expect(diagnose(view).filter(i=>i.kind==='data'||i.kind==='constraint')).toEqual([]);
      const copy=treeDiagramSchema.parse(JSON.parse(JSON.stringify(view)));
      expect(convertTheory(copy,theoryPresets.traditional).nodes).toEqual(tree.nodes);
      expect(view.analysis?.original).toBe(word);
      expect(view.nodes[0].morph?.form).toBe(word);
      expect(treeSource(convertTheory(copy,theoryPresets.traditional))).toBe(treeSource(tree));
    }
  }
});
it('projects a voice or number layer inside clitics',()=>{
  const tree=read('ms','buku-bukunya')[0];
  expect(labels(convertTheory(tree,{mode:'morphology',framework:'distributed'}))).toContain('ClP NumP');
  expect(labels(convertTheory(tree,{mode:'morphology',framework:'paradigm'}))).toContain('BUKU Number=Plur');
  expect(labels(convertTheory(read('id','membacakannya')[0],{mode:'morphology',framework:'distributed'}))).toContain('ClP VoiceP');
});

it('rejects damaged data, wrong scopes and invalid edit paths before loading either language',()=>{
  const pack=(rows:unknown)=>{
    const bytes=new TextEncoder().encode(JSON.stringify(rows));
    return {language:'malindo',size:bytes.length,packed:btoa(String.fromCharCode(...zlibSync(bytes)))};
  };
  const good=pack(['3 3 cc-80987 tulis/V Act menulis/V']);
  expect(createMalindoIndex(good).has('menulis')).toBe(true);
  const broken=atob(good.packed);
  for(const data of [{...good,language:'fi'},{...good,size:0},{...good,size:good.size-1},
    {...good,packed:btoa(broken.slice(0,-1)+String.fromCharCode(broken.charCodeAt(broken.length-1)^1))},
    pack([]),pack([null]),pack(['0 3 cc-1 baca/V']),pack(['3 3 cc-1 tulis/V Act menulis/V','3 3 cc-2 baca/V Act membaca/X']),
    pack(['1 3 cc-1 tulis/V Act menulisq/V']),pack(['1 2 ec-1 baik/Adj fake kebaikan/N'])]){
    expect(()=>createMalindoIndex(data)).toThrow('MORPH_DATA');
  }
});
