import { deflateSync } from 'node:zlib';
import { expect, it } from 'vitest';
import { analyzeWrittenWord, createTreeAnalyzerSession, localTreeLanguages, treeAnalyzers, wordLanguage } from '../src/data/treeAnalyzers';
import { createTreeAnalysis } from '../src/data/treeAnalysis';
import { analyzeWord } from '../src/shared/morphology';
import { lexicalIndex } from '../src/shared/morphology-dictionary';
import { nearbyLanguage } from '../src/shared/morphology-routes';
import { convertTheory } from '../src/shared/theory-conversion';
import { treeDiagramSchema, treeSource, type TreeDiagram } from '../src/shared/tree';
import { treeViews } from '../src/shared/tree-diagram';
import { analysisLanguages } from '../src/shared/tree-language';
import { morphologyFrameworks, theoryPresets } from '../src/shared/tree-theory';
import { diagnose } from '../src/shared/tree-validation';
import { morphologyView } from '../src/shared/morphology-view';
import { layoutTree, treePdf, treeSvg } from '../src/shared/tree-render';
import { treeLatexDocument } from '../src/shared/tree-latex';

const read=(language:string,word:string,context?:string,pos?:string)=>
  analyzeWord(word,{language,convention:'standard',context,pos});
const leaves=(tree:TreeDiagram)=>tree.nodes.filter(n=>!n.children.length).map(n=>n.label).join(' ');
const info=(tree:TreeDiagram)=>tree.nodes[0].morph!;
const examples=[
  ['tl','tl-PH','sulat + ⟨um⟩','sumulat'],['sw','sw-KE','a + me + fua','amefua'],
  ['zh','zh-Hant-TW','对接 + 点','对接点'],['ja','ja-JP','書く + -ます + -た','書きました'],
  ['ko','ko-KR','먹다 + -었 + -다','먹었다'],['hi','hi-IN','किताब + -ों','किताबों'],
  ['ta','ta-IN','மரம் + -கள் + -இல்','மரங்களில்'],['ur','ur-PK','کتاب + -وں','کتابوں'],
  ['fa','fa-IR','کتاب + -ها','کتابها'],['ar','ar-SA','ال- + كتاب','الكتاب'],
  ['he','he-IL','ה- + ספר + -ים','הספרים'],['vi','vi-VN','máy + bay','máy bay'],
  ['th','th-TH','โรง + เรียน','โรงเรียน'],
];

it('registers all 26 morphology languages without adding syntax loaders',()=>{
  expect(new Set(localTreeLanguages)).toEqual(new Set(analysisLanguages));
  expect(localTreeLanguages).toHaveLength(26);
  for(const language of analysisLanguages){
    for(const convention of ['standard','zero']){
      const entry=treeAnalyzers(language,undefined,undefined,convention);
      expect(entry.morphology).toBeTypeOf('function');
      expect(entry.written).toBeTypeOf('function');
    }
    for(const form of treeViews)expect(!!treeAnalyzers(language,form).syntax).toBe(language==='en');
  }
});

it.each(examples)('%s uses the same local algorithm for the region, written and automatic paths',async(code,region,segments,word)=>{
  const [tree]=read(code,word);
  expect(tree.nodes.length).toBeGreaterThan(1);
  const session=createTreeAnalyzerSession(createTreeAnalysis());
  try{
    for(const convention of ['standard','zero'])for(const language of [code,region,'auto']){
      const plan=await session.morphology(language,word,{convention});
      expect(plan.resolved.language).toBe(language==='auto'?code:language);
      const result=await plan.run!(new AbortController().signal);
      expect(result).toEqual(analyzeWord(word,{language,convention}));
      const written=await analyzeWrittenWord(segments,{language,convention});
      expect(written[0].analysis).toMatchObject({language:plan.resolved.language,original:word});
      expect(written[0].analysis?.reading).toBeTruthy();
    }
    const copied=await analyzeWrittenWord(treeSource(tree),{language:code,convention:'standard'});
    // Brackets serialize category nodes and terminal labels. Only JSON
    // carries the complete underlying forms, features and links.
    expect(treeSource(copied[0])).toBe(treeSource(tree));
    expect(leaves(copied[0])).toBe(leaves(tree));
    for(const framework of morphologyFrameworks){
      const view=convertTheory(tree,{mode:'morphology',framework});
      const decoded=treeDiagramSchema.parse(JSON.parse(JSON.stringify(view)));
      expect(diagnose(decoded).filter(d=>d.kind!=='interpretation'||d.code==='surface-alternation')).toEqual([]);
      expect(convertTheory(decoded,theoryPresets.traditional).nodes).toEqual(tree.nodes);
    }
  }finally{session.dispose()}
},30000);

it('distinguishes the Tagalog copy range from the actual site of infixation',()=>{
  const [tree]=read('tl','lumiliban');
  expect(leaves(tree)).toBe('li liban ⟨um⟩');
  expect(info(tree).features).toBe('Voice=Act Aspect=Imp');
  const [,host,copy,stem,infix]=tree.nodes;
  expect(copy.morph?.links).toEqual([{target:stem.id,relation:'copies',range:'initial li'}]);
  expect(infix.morph?.links).toEqual([{target:host.id,relation:'inside',range:'l|iliban'}]);
  expect(info(read('tl','kinakain')[0]).features).toBe('Focus=Patient Aspect=Imp');
  expect(info(read('tl','susulat')[0]).features).toContain('Aspect=Prosp');
});

it.each([
  ['sw','nitakuona','ni- ta- ku- ona','Person[obj]=2 Number[obj]=Sing Tense=Fut Person=1'],
  ['sw','hakusoma','ha- ku- soma','Polarity=Neg'],['sw','vitabu','vi- tabu','NounClass=Bantu8 Number=Plur'],
  ['ja','読んでいました','読む -て -いる -ます -た','Aspect=Prog Polite=Form Tense=Past'],
  ['ja','使っていませんでした','使う -て -いる -ます -ん -でした','Polarity=Neg Tense=Past'],
  ['ja','書きたくなかった','書く -たい -ない -た','Mood=Des Polarity=Neg Tense=Past'],
  ['ja','待ってください','待つ -て -ください','Mood=Imp'],
  ['ja','会わない','会う -ない','Polarity=Neg'],['ja','高くなかった','高い -ない -た','Polarity=Neg Tense=Past'],
  ['ja','食べさせられました','食べる -させる -られる -ます -た','Polite=Form Tense=Past'],
  ['ko','간다','가다 -ㄴ다','Tense=Pres Mood=Ind'],['ko','읽는다','읽다 -는다','Tense=Pres Mood=Ind'],
  ['ko','주셨어요','주다 -시 -었 -어요','Honorific=Yes Tense=Past Polite=Form'],
  ['ko','가시겠습니까','가다 -시 -겠 -습니까','Honorific=Yes Mood=Pot Polite=Form SentenceType=Int'],
  ['ko','학생들에게도','학생 -들 -에게 -도','Number=Plur Case=Dat Focus=Add'],
  ['ko','무너졌다','무너지다 -었 -다','Tense=Past'],['ko','읽으셨다','읽다 -으시 -었 -다','Honorific=Yes'],
  ['ko','학생들이','학생 -들 -이','Number=Plur Case=Nom'],
  ['hi','किताबों','किताब -ों','Gender=Fem Number=Plur Case=Obl'],['hi','चलती','चलना -त -ी','Aspect=Hab Gender=Fem'],
  ['ta','மரங்களில்','மரம் -கள் -இல்','Number=Plur Case=Loc'],['ta','கொடுத்தேன்','கொடு -த்த் -ஏன்','Tense=Past Person=1'],
  ['ur','کتابوں','کتاب -وں','Number=Plur Case=Obl'],['ur','کتابیں','کتاب -یں','Number=Plur Case=Dir'],
  ['fa','رفته‌ام','رفتن -ه -ام','Aspect=Perf Tense=Pres Person=1'],
  ['fa','نرفته‌ایم','ن- رفتن -ه -ایم','VerbForm=Fin Polarity=Neg Aspect=Perf Tense=Pres Person=1 Number=Plur'],
  ['fa','کتاب‌هایم','کتاب -ها -م','Number=Plur Person[psor]=1'],['fa','نمی‌رفتم','ن- می- رفتن -م','Polarity=Neg Tense=Past'],
  ['ar','قَالَ','ق·و·ل فَال','Tense=Past'],['ar','مدّ','م·د·د فَعّ','Voice=Act'],
  ['ar','وَبِالْكِتَابِ','و- ب- ال- ك·ت·ب فِعَال','Case=Gen Definite=Def'],
  ['ar','يكتبون','ي- ك·ت·ب فْعُل -ون','Number=Plur'],['ar','سأكتبها','س- أ- ك·ت·ب فْعُل -ها','Tense=Fut'],
  ['he','הספרים','ה- ספר -ים','Definite=Def'],['he','אָבְדָה',"א·ב·ד Pa'al -ה","Binyan=Pa'al"],
  ['vi','nho nhỏ','nho nhỏ','Redup=Partial'],['th','เด็ก ๆ','เด็ก ๆ','Redup=Marked'],
])('retains the sequence and cumulative features of %s %s',(language,word,parts,features)=>{
  const [tree]=read(language,word);
  expect(leaves(tree)).toBe(parts);
  expect(info(tree).features).toContain(features);
  expect(tree.analysis?.original).toBe(word);
  expect(diagnose(tree).some(issue=>issue.code==='surface-alternation')).toBe(false);
});

it('infers Tamil number and case only for nouns without a recorded paradigm',async()=>{
  const [singular]=read('ta','அரசாங்கத்தை');
  expect(leaves(singular)).toBe('அரசாங்கம் -ஐ');
  expect(info(singular).features).toBe('Number=Sing Case=Acc');
  const [plural]=read('ta','அரசாங்கங்களில்');
  expect(leaves(plural)).toBe('அரசாங்கம் -கள் -இல்');
  expect(info(plural).features).toBe('Number=Plur Case=Loc');
  for(const tree of [singular,plural]){
    expect(tree.analysis?.uncertain).toBe(true);
    expect(diagnose(tree).some(d=>d.code==='surface-alternation')).toBe(false);
  }
  const [written]=await analyzeWrittenWord('அரசாங்கம் + -கள் + -இல்',{language:'ta-IN',convention:'standard'});
  expect(written.nodes).toEqual(plural.nodes);
  expect(written.analysis).toMatchObject({language:'ta-IN',original:'அரசாங்கங்களில்',uncertain:true});
  // A singular-only table, a competing table, a spurious join, and a made-up base.
  for(const word of ['அகங்காரங்கள்','குறுக்கங்களை','அரசாங்கம்களில்','கசடபறங்களால்']){
    expect(read('ta',word)[0].nodes).toHaveLength(1);
  }
  expect(read('ta','அகங்காரத்தில்')[0].analysis?.uncertain).toBe(false);
  expect(leaves(read('ta','குறுக்கம்களை')[0])).toBe('குறுக்கம் -கள் -ஐ');
});

it('keeps internal constituents and coordination apart from opaque or foreign words',()=>{
  for(const word of ['对接点','對接點']){
    const [tree]=read('zh',word);
    expect(tree.nodes[1]).toMatchObject({label:word.slice(0,2),morph:{pos:'V',operation:'compound'}});
    expect(tree.nodes[1].morph?.links).toEqual([{target:tree.nodes[4].id,relation:'modifies'}]);
  }
  expect(read('zh','买卖')[0].nodes[1].morph?.links?.[0].relation).toBe('coordinates');
  expect(leaves(read('zh','读者')[0])).toBe('读 -者');
  expect(leaves(read('zh','读者们')[0])).toBe('读 -者 -们');
  expect(read('zh','看书')[0].nodes[2].morph?.links?.[0]).toMatchObject({relation:'object',target:'n2'});
  expect(leaves(read('zh','现代化')[0])).toBe('现 代 -化');
  expect(leaves(read('zh','可能性')[0])).toBe('可 能 -性');
  expect(info(read('zh','人人')[0])).toMatchObject({pos:'Pron',features:'Redup=Full'});
  for(const [language,word] of [['zh','阿拉伯'],['zh','葡萄'],['zh','沙发'],['zh','乒乓'],['vi','cà phê'],['th','กาแฟ']])
    expect(read(language,word)[0].nodes).toHaveLength(1);
  expect(leaves(read('th','โรงเรียน')[0])).toBe('โรง เรียน');
  expect(read('th','เด็กๆ')[0].nodes[2].morph?.links?.[0]).toMatchObject({relation:'copies',range:'เด็ก'});
  expect(read('th','ฉันไปโรงเรียน')[0].analysis).toMatchObject({uncertain:true});
  expect(read('th','ฉันไปโรงเรียน')[0].nodes).toHaveLength(1);
});

it('distinguishes Chinese transliteration metadata from borrowing and keeps uncertain readings secondary',()=>{
  for(const word of ['语言','語言','研究','知识']){
    expect(leaves(read('zh',word)[0])).toBe([...word].join(' '));
  }
  for(const word of ['马路','馬路','汽车','汽車']){
    const [whole,possible]=read('zh',word);
    expect(whole.nodes).toHaveLength(1);
    expect(leaves(possible)).toBe([...word].join(' '));
    expect(possible.analysis?.uncertain).toBe(true);
  }
  for(const word of ['沙發','沙发','咖啡','盧布','玻璃','蝴蝶','麒麟']){
    expect(read('zh',word).every(t=>t.nodes.length===1)).toBe(true);
  }
});

it('filters by the supplied points while keeping genuine ambiguity and explicit POS hints',()=>{
  const arabic=read('ar','كتب');
  expect(arabic.map(t=>info(t).pos)).toContain('N');
  expect(arabic.some(t=>info(t).features?.includes('Voice=Pass'))).toBe(true);
  expect(info(read('ar','كتب',undefined,'N')[0]).pos).toBe('N');
  expect(info(read('ar','كتب','هذه كتب جديدة')[0]).pos).toBe('N');
  for(const [word,feature] of [['كَتَبَ','Voice=Act'],['كُتِبَ','Voice=Pass'],['كُتُب','Number=Plur']]){
    const set=read('ar',word);
    expect(set).toHaveLength(1);
    expect(info(set[0]).features).toContain(feature);
    const [,root,template]=set[0].nodes;
    expect(template.morph?.links?.[0]).toMatchObject({relation:'interleaves',target:root.id});
  }
  expect(read('ar','كُتِب').every(t=>info(t).features?.includes('Voice=Pass'))).toBe(true);
  expect(read('he','אבדה').map(t=>info(t).pos)).toEqual(expect.arrayContaining(['V','N']));
  expect(read('he','אָבְדָה').map(t=>info(t).pos)).toEqual(['V']);
  expect(read('he','אֲבֵדָה').map(t=>info(t).pos)).toEqual(['N']);
});

it('uses local complements to choose between homographs without discarding alternatives',()=>{
  expect(leaves(read('ja','行った','私は学校に行った。')[0])).toBe('行く -た');
  expect(leaves(read('ja','行った','実験を行った。')[0])).toBe('行う -た');
  for(const [language,word,context] of [['hi','लड़के','लड़के को बुलाओ'],['ur','لڑکے','لڑکے کو بلاؤ']]){
    const normal=read(language,word),hinted=read(language,word,context);
    expect(info(normal[0]).features).toContain('Number=Plur Case=Dir');
    expect(info(hinted[0]).features).toContain('Number=Sing Case=Obl');
    expect(hinted).toHaveLength(normal.length);
  }
});

it.each([
  ['zh','学校','学校在这里。'],['ja','学校','私は学校に行きます。'],['zh','学校','日本語を話します。'],
  ['tl','sulat','Ito ang sulat ko.'],['sw','kitabu','Mimi nina kitabu.'],['vi','máy bay','Tôi đi máy bay.'],
  ['fa','کتاب','این کتاب من است.'],['ur','کتاب','یہ کتاب ہے۔'],['ar','كتب','هذه كتب مفيدة.'],
  ['id','membaca','Kami sedang membaca buku di kantor.'],['fr','avions','nous avions'],['tr','evleri','Onların evleri güzel.'],
])('requires a matching word for automatic %s selection of %s',async(language,word,context)=>{
  expect((await wordLanguage('auto',word,'standard',undefined,context)).language).toBe(language);
  expect(read('auto',word,context)[0].analysis?.language).toBe(language);
  expect(read('auto',word,context)[0].nodes).toEqual(read(language,word,context)[0].nodes);
},30000);

it('does not infer an unrelated language from a substring or a shared pronoun',()=>{
  expect(nearbyLanguage('an','Tôi đang làm')).toBeUndefined();
  expect(nearbyLanguage('کتاب','یہ کتابوں کی دکان ہے')).toBeUndefined();
  expect(nearbyLanguage('makan','Kami makan')).toBeUndefined();
  expect(nearbyLanguage('hän','sana hän')).toBeUndefined();
});

it('only exposes a zero exponent where the paradigm licenses it',()=>{
  const analyze=(word:string,convention:string)=>analyzeWord(word,{language:'sw',convention});
  expect(analyze('nyumba','zero').some(t=>t.nodes.some(n=>n.morph?.roles==='zero'))).toBe(true);
  expect(analyze('nyumba','standard').every(t=>!leaves(t).includes('∅'))).toBe(true);
  expect(analyze('vitabu','zero').every(t=>!leaves(t).includes('∅'))).toBe(true);
});

it.each([
  ['vi','ma\u0301y bay'],['vi','Máy bay'],['ur','كتابوں'],['fa','کتاب‌ها'],['ko','무너졌다'.normalize('NFD')],
  ['he','אָבְדָה'],['ar','وَبِالْكِتَابِ'],['th','เด็ก ๆ'],['tl','Sumulat'],['tl','sumúlat'],
])('preserves the exact original %s spelling of %s in all views',async(language,source)=>{
  const session=createTreeAnalyzerSession(createTreeAnalysis());
  try{
    const plan=await session.morphology(language,source,{convention:'standard'});
    const [tree]=await plan.run!(new AbortController().signal);
    expect(tree.nodes.length).toBeGreaterThan(1);
    expect(info(tree).form).toBe(source.normalize('NFC'));
    for(const framework of morphologyFrameworks){
      const view=convertTheory(tree,{mode:'morphology',framework});
      const restored=convertTheory(treeDiagramSchema.parse(JSON.parse(JSON.stringify(view))),theoryPresets.traditional);
      expect(restored.analysis?.original).toBe(source);
      expect(restored.nodes).toEqual(tree.nodes);
    }
  }finally{session.dispose()}
});

it.each([
  ['vi','máy  bay'],['vi','tôi đi học'],['vi','máy\tbay'],['vi','máy\u00a0bay'],
  ['th','โรง เรียน'],['th','เด็ก  ๆ'],['th',' ๆ'],['th','เด็กๆๆ'],['ta','மரம் வீடு'],
  ['fa','کتاب ها'],['fa','کتاب‌‌ها'],['fa','‌کتابها'],['fa','کتاب‌'],['fa','ک‌تاب'],
  ['en','máy bay'],['ur','کتاب‌ها'],['hi','किताब में'],['ja','学'.repeat(201)],
])('rejects invalid word separators and lengths for %s / %s',(language,source)=>{
  expect(()=>read(language,source)).toThrow('MORPH_INPUT');
});

it('rejects lost internal spaces from an analyzer before replacing the current diagram',async()=>{
  const bad=read('vi','máy bay')[0];
  info(bad).form='máybay';
  const registry=new Map([['vi',{morphology:async()=>({analyze:()=>[bad]})}]]);
  const session=createTreeAnalyzerSession(createTreeAnalysis(),registry);
  try{
    const plan=await session.morphology('vi-VN','máy bay',{convention:'standard'});
    await expect(plan.run!(new AbortController().signal)).rejects.toThrow('MORPH_INPUT');
  }finally{session.dispose()}
});

it('looks up exact sorted keys without mixing prefixes or losing empty fields',()=>{
  const rows=[
    ['a\tN V','ab\tAdj','語\tN','語言\tN','𠀀\tV'],
    ['a\tform\tfirst','a\tform\tlast','a\tformal\talias','ab\tform\tother','語\tform\t\tLoc','𠀀\tz\tend'],
  ];
  const text=Buffer.from(JSON.stringify(rows));
  const index=lexicalIndex('zh',{language:'zh',size:text.length,packed:deflateSync(text).toString('base64')});
  expect([...index.words.keys()]).toEqual(['a','ab','語','語言','𠀀']);
  expect([...index.records.keys()]).toEqual(['a','ab','語','𠀀']);
  expect(index.tags('a')).toEqual(['N','V']);
  expect(index.has('a','V')).toBe(true);
  expect(index.has('ab','V')).toBe(false);
  expect(index.facts('a','form')).toEqual([['first'],['last']]);
  expect(index.facts('a','for')).toEqual([]);
  expect(index.facts('語','form')).toEqual([['','Loc']]);
  expect(index.facts('𠀀','z')).toEqual([['end']]);
  for(const word of ['', 'aa','語言學','𠀁']){
    expect(index.has(word)).toBe(false);
    expect(index.records.get(word)).toEqual([]);
  }
});

it('rejects incorrect identity, size, checksum and malformed dictionary rows',()=>{
  const pack=(rows:unknown)=>{
    const text=Buffer.from(JSON.stringify(rows));
    return {language:'sw',size:text.length,packed:deflateSync(text).toString('base64')};
  };
  const good=pack([['soma\tV'],['foo\tclass\tx']]);
  expect(lexicalIndex('sw',good).has('soma','V')).toBe(true);
  const data=Buffer.from(good.packed,'base64');
  data[data.length-1]^=1;
  for(const invalid of [{...good,language:'tl'},{...good,size:good.size+1},{...good,size:17*1024*1024},
    {...good,packed:data.toString('base64')},pack(null),pack([[],[]]),pack([['x\tV','x\tN'],['x\tword\ta']]),
    pack([['z\tV','a\tV'],['z\tv\ta']]),pack([['a\tN','a\tV'],['a\tv\tb']]),
    pack([['a\tN'],['z\tv\tx','a\tv\ty']]),pack([['a\tN'],['a\tv\tx','a\tv\tx']]),
    pack([['x\t???'],['x\tword\t1']]),pack([['x\tN'],['broken']])]){
    expect(()=>lexicalIndex('sw',invalid)).toThrow('MORPH_DATA');
  }
});

it('discards a late load when a new dictionary is selected and honours cancellation',async()=>{
  const session=createTreeAnalyzerSession(createTreeAnalysis());
  const ctrl=new AbortController();
  try{
    const first=await session.morphology('ja','書いた',{convention:'standard'});
    const next=await session.morphology('vi','máy bay',{convention:'standard'});
    const late=first.run!(ctrl.signal);
    const current=next.run!(ctrl.signal);
    await expect(late).rejects.toMatchObject({name:'AbortError'});
    expect((await current)[0].analysis?.original).toBe('máy bay');
    ctrl.abort();
    await expect(first.run!(ctrl.signal)).rejects.toMatchObject({name:'AbortError'});
  }finally{session.dispose()}
});

it('shows isolated vowel marks on a dotted circle while retaining the original morpheme',()=>{
  const tree=read('hi-IN','किताबों')[0];
  const before=JSON.stringify(tree);
  expect(morphologyView(tree,false).nodes.at(-1)?.label).toBe('-◌ों');
  expect(treeLatexDocument(tree)).toContain('{Shobhika-Regular.otf}◌ों');
  expect(treeSvg(layoutTree(morphologyView(tree,true)),{line:'#111'})).toContain('-◌ों');
  expect(JSON.stringify(tree)).toBe(before);
  expect(tree.nodes.at(-1)?.morph?.form).toBe('ों');
});

it.each([
  ['ta','மரங்களில்','Tamil','மரங்களில்'],
  ['th','โรงเรียน','Thai','โรงเรียน'],
  ['he','אָבְדָה','Hebrew','א·ב·ד'],
  ['ar','وَبِالْكِتَابِ','Arabic','ك·ت·ب'],
  ['fa','کتاب‌هایم','Arabic','کتاب‌هایم'],
])('%s keeps complex scripts together in the exported tree', (language,word,script,match)=>{
  const t=read(language,word)[0];
  for(const detailed of [true,false]){
    const tex=treeLatexDocument(t,{detailed});
    expect(tex).toContain('[Script='+script+']');
    const native = match.replaceAll('·', '\\char"00B7{}');
    expect(tex).toContain(native);
    if(script==='Arabic'||script==='Hebrew'){
      expect(tex).toContain('\\beginR '+native+'\\endR');
      expect(tex).not.toContain('\\endR}\u200c');
      const runs:string[]=[];
      const layout=layoutTree(morphologyView(t,detailed));
      treePdf(layout,{glyphs:{},compressed:'',length:0,bbox:[0,0,1,1],ascent:10,descent:1,capHeight:9},
        value=>{runs.push(value);return {width:500,path:''}});
      expect(runs).toContain(match);
    }
  }
});

it('wraps long feature sets only on new word labels and never splits a feature',()=>{
  const word=read('ar','وَبِالْكِتَابِ')[0],features=info(word).features!;
  const lines=morphologyView(word,false).nodes[0].label.split('|').slice(3);
  expect(lines.length).toBeGreaterThan(1);
  expect(lines.join(' ')).toBe(features);
  for(const mode of ['syntax','morphology'] as const){
    const old={...word,analysis:{...word.analysis!,mode,language:mode==='syntax'?'ar':'en'}};
    const view=morphologyView(old,false);
    if(mode==='syntax')expect(view).toBe(old);
    else expect(view.nodes[0].label.endsWith(features)).toBe(true);
    expect(layoutTree(view).morphologyLanguage).toBeUndefined();
  }
});
