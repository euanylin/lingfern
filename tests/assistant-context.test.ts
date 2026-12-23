import { expect, it } from 'vitest';
import { assistantMessages, assistantQuestion, formatOnlyRequest, suggestionsRequested, writingReadOnly, writingPlan, writingWindow, writingMessageLimit, writingModelIdentity } from '../src/shared/writingAi';
import { treePlan } from '../src/shared/tree-agent';
import { drawTree } from '../src/shared/tree';
import { artworkAnswer, artworkDiscussion } from '../src/growth/assistant';
import { writingLimit } from '../src/shared/writing';
import { sameConversation } from '../src/data/assistantChats';
import { readApiConnection, saveAiKey } from '../src/data/aiVault';
import { credentialFor, saveApiModels } from '../src/app/api/useApiSettings';
import { assistantProtocol } from '../worker/assistant';
import { presetNames } from '../src/shared/tree-theory';

const doc = {id:crypto.randomUUID(),title:'Research notes'};
it('exposes the same tree presets in provider schemas and text fallback',()=>{
  for (const provider of ['openai','anthropic','google','custom','deepseek'] as const) {
    const protocol=assistantProtocol('/api/ai/tree',provider);
    const [tool]=JSON.parse(JSON.stringify(protocol.definitions));
    const schema=tool.function?.parameters ?? tool.input_schema ?? tool.functionDeclarations[0].parameters;
    expect(schema.properties.preset.enum).toEqual(presetNames);
    expect(protocol.fallback).toContain(presetNames.join(', '));
  }
});
const patch = (before:string,after:string) => JSON.stringify({intent:'edit',proposals:[{id:'current',patches:[{before,after}]}]});

it('preserves the end of long discussions on every assistant surface',()=>{
  const answer='长回复 📄'.repeat(40000)+' END';
  const raw=JSON.stringify({intent:'answer',answer});
  expect(writingPlan(raw,doc,true)).toMatchObject({kind:'answer',text:answer});
  expect(artworkAnswer(answer)).toBe(answer);
  expect(artworkDiscussion(JSON.stringify({answer}))).toBe(answer);
  const tree=drawTree('Birds sing.');
  expect(treePlan(raw,'ask',tree)).toMatchObject({answer});
  expect(treePlan(JSON.stringify({intent:'review',answer,items:[{node:tree.root,reason:answer,severity:'unknown'}]}),'review',tree))
    .toMatchObject({answer,items:[{reason:answer}]});
});

it('can apply a short quoted change to a local document much larger than a reply',()=>{
  const markdown = 'Preface\n' + '0123456789'.repeat(30_000) + '\nConclusion.';
  const plan = writingPlan(patch('Conclusion.','Closing remarks.'),{...doc,markdown},false,writingWindow(markdown));
  expect(plan.kind).toBe('changes');
  if (plan.kind==='changes') expect(plan.rows[0].replacement===markdown.replace('Conclusion.','Closing remarks.')).toBe(true);
  const full = 'x'.repeat(writingLimit)+'!';
  const amended = writingPlan(patch('!','!!'),{...doc,markdown:full},false,writingWindow(full));
  expect(amended.kind==='changes' && amended.rows[0].replacement===full+'!').toBe(true);
  expect(()=>writingPlan(patch('!','a'.repeat(writingLimit+1)),{...doc,markdown:full},false,writingWindow(full))).toThrow('WRITING_PATCH');
  expect(writingPlan(JSON.stringify({id:doc.id,replacement:'a'.repeat(200001)}),doc,false).kind).toBe('changes');
  expect(()=>writingPlan(JSON.stringify({id:doc.id,replacement:'a'.repeat(writingLimit+1)}),doc,false)).toThrow('WRITING_PATCH');
});

it('confines a selection or partial document to its current target even if the provider sends a new draft',()=>{
  const markdown = 'Preface\n'+'a'.repeat(100000)+'\nConclusion.';
  const draft = JSON.stringify({intent:'generate',proposals:[{id:'new',title:'Extra',replacement:'Another document.'}]});
  expect(()=>writingPlan(draft,{...doc,markdown},false,writingWindow(markdown))).toThrow('SCOPE');
  expect(()=>writingPlan(draft,{...doc,markdown:'Conclusion.',selection:true},false)).toThrow('SCOPE');
  expect(writingPlan(draft,{...doc,markdown:'A complete file.'},false)).toMatchObject({intent:'generate'});
});

it('reports the exact UTF-16 index of an excerpt starting beside a surrogate pair',()=>{
  const markdown = 'x'.repeat(19999)+'📄'+'Y'.repeat(70_000);
  const view = writingWindow(markdown,28000);
  expect(view.excerpt!.markdown.isWellFormed()).toBe(true);
  expect(markdown.slice(view.excerpt!.offset).startsWith(view.excerpt!.markdown)).toBe(true);
  expect(()=>writingWindow(markdown, -1)).toThrow('SCOPE');
});

it('keeps complete dialogue pairs and ignores incomplete history when making a new request',()=>{
  const messages=assistantMessages([
    {role:'assistant',content:'orphan'},
    {role:'user',content:'first'},{role:'assistant',content:'ok'},
    {role:'user',content:'empty'},{role:'assistant',content:'  '},
    {role:'user',content:'second'},{role:'assistant',content:'answer📄'},
    {role:'user',content:'unfinished'},
  ],'now',10,7);
  expect(messages.map(item=>item.content)).toEqual(['first','ok','second','answer','now']);
});

it('bounds escaped Markdown and keeps the requested middle excerpt when the remaining budget is small',()=>{
  const markdown = '"\\'.repeat(50_000)+'Middle clause.'+'"\n'.repeat(50_000);
  for (const budget of [writingMessageLimit, 30_000, 12_000]) {
    const view=writingWindow(markdown,100_000,budget);
    expect(JSON.stringify(view).length).toBeLessThanOrEqual(budget);
    expect(view.excerpt!.markdown).toContain('Middle clause.');
    expect(view.start.length).toBeGreaterThan(0);
    expect(view.end.length).toBeGreaterThan(0);
  }
  expect(()=>writingWindow(markdown,100_000,50)).toThrow('CONTEXT');
});

it.each([
  ['不要修改原文','这份文件是什么字体？'],['請勿修改文章','這裡為什麼用 DP？'],
  ['Do not edit.','What is the current palette?'],['編集しないでください','なぜこの形ですか？'],
  ['수정하지 마세요','왜 이 색인가요?'],['Ne modifiez pas le texte','Pourquoi ce choix ?'],
  ['No edites el texto','¿Por qué esta palabra?'],['Bitte nicht ändern','Wie ist die Schriftgröße?'],
  ['Não altere o texto','Como funciona?'],['Non modificare il testo','Perché questa parola?'],
  ['Не меняй текст','Как это работает?'],['لا تعدل النص','ما هو الخط؟'],
  ['संपादन न करें','क्या यह सही है?'],['Jangan ubah teks','Apa artinya?'],
])('limits explicit prohibitions and ordinary questions such as %s', (denial,question)=>{
  expect(writingReadOnly(denial)).toBe(true);
  expect(assistantQuestion(question)).toBe(true);
});

it('keeps requests for changes separate from requests to compare alternatives',()=>{
  for (const text of ['Read my draft and fix the mistakes.','Read it and correct the spelling.','Read my draft, then polish the introduction.',
    'Could you fix the grammar?', '可以帮我修改吗？','请阅读文件并修改拼写错误','阅读后帮我纠错','阅读文档并补充一段','把标题改成“多少”']) {
    expect(assistantQuestion(text),text).toBe(false);
    expect(writingReadOnly(text),text).toBe(false);
  }
  for (const text of ['Only suggest a change','Another option?','Give me two alternatives','给我两种写法。','給我兩種不同的版本']) {
    expect(suggestionsRequested(text),text).toBe(true);
  }
});

it('protects the wording when only a formatting change was requested',()=>{
  for (const text of ['只改格式','仅调整排版，不要改正文','只加粗','只改字體','Formatting only.','Only change the font size.',
    '按照最最标准的格式调整一下','格式哪里可以优化的，处理一下','優化排版','Improve the layout',
    'Change the font without changing the text.']) {
    expect(formatOnlyRequest(text),text).toBe(true);
    expect(writingReadOnly(text),text).toBe(false);
    expect(assistantQuestion(text),text).toBe(false);
  }
  for(const question of ['格式哪里可以优化？','这段文字通顺吗','這句話有沒有語病','帮我看看这段','Can you compare these ideas?']) {
    expect(assistantQuestion(question),question).toBe(true);
  }
  for(const instruction of ['看看这句话，然后帮我修改','Can you review it and fix the grammar?']) {
    expect(assistantQuestion(instruction),instruction).toBe(false);
  }
  for (const denial of ['不要调整格式','不要修改，看看排版哪里可以优化','Do not change the formatting.'])
    expect(writingReadOnly(denial),denial).toBe(true);
  for (const text of ['Format the text and correct the grammar','重写段落并保留格式','What font is this?']) {
    expect(formatOnlyRequest(text),text).toBe(false);
  }
});

it('limits Word formatting and anchored changes to the exact layout supplied for this request',()=>{
  const file={...doc,markdown:'# Title\n\nWord word\n\nWord word'};
  const layout={count:3,styles:['Heading1'],page:{left:2},paragraphs:[
    {n:1,text:'Title'},{n:2,text:'Word word',target:'p2'},{n:3,text:'Word word',target:'p3'},
  ],parts:[{target:'header1.1',text:'Header'}]};
  const plan=(row:object,selection=false)=>writingPlan(JSON.stringify({intent:'edit',proposals:[{id:'current',...row}]}),
    {...file,selection},false,undefined,layout);
  const format={paragraphs:[
    {from:1,styleId:'Heading1',textAlign:'centre',fontSize:'小五',color:'#ff00aa'},
    {from:2,to:3,firstLineIndent:'18pt',spacingAfter:'6磅',lineSpacing:{rule:'multiple',value:1.5}},
    {from:2,quote:'Word',italic:true},
  ]};
  expect(plan({format,patches:[],replacement:file.markdown})).toMatchObject({rows:[{format:{paragraphs:[
    {style:'Heading1',align:'center',size:9,color:'FF00AA'},
    {firstLineIndent:18,spaceAfter:6,lineSpacing:1.5,lineRule:'multiple'},{quote:'Word',italic:true},
  ]}}]});
  for (const row of [{from:0,bold:true},{from:1,to:4,italic:true},{from:2,quote:'ord',bold:true},
    {from:2,quote:'word',align:'center'},{from:1,style:'Unknown'},{from:3,to:1,size:10},{from:2,lineSpacing:'2pt'},
    {from:1,lineSpacing:240},{from:1,align:'right',textAlign:'left'},{from:2,quote:'absent',italic:true}]) {
    expect(()=>plan({format:{paragraphs:[row]}}),JSON.stringify(row)).toThrow();
  }
  const wordPatches=[{target:'p3',before:'Word',after:'Revised'},{target:'header1.1',before:'Header',after:'Title'}];
  expect(plan({wordPatches})).toMatchObject({rows:[{wordPatches}]});
  const another={target:'p3',before:'word',after:'Word'};
  expect(plan({wordPatches:[...wordPatches,another]})).toMatchObject({rows:[{wordPatches:[...wordPatches,another]}]});
  expect(()=>plan({wordPatches:[...wordPatches,{...another,before:'Word wo'}]})).toThrow('WRITING_PATCH');
  expect(()=>plan({wordPatches:[{...another,after:'\u0000'}]})).toThrow('WRITING_PATCH');
  expect(plan({format:{page:{top:'25mm',left:'2.54 cm'},paragraphs:[{startParagraph:1,endParagraph:2,firstLineIndent:'0.5 in'}]}}))
    .toMatchObject({rows:[{format:{page:{top:2.5,left:2.54},paragraphs:[{from:1,to:2,firstLineIndent:36}]}}]});
  expect(()=>plan({wordPatches},true)).toThrow('SCOPE');
  expect(()=>plan({format:{page:{top:2}}},true)).toThrow('SCOPE');
  expect(()=>plan({wordPatches,format})).toThrow();
  for (const target of ['footer1.1','p1','p4','../../document.xml']) {
    expect(()=>plan({wordPatches:[{...wordPatches[0],target}]})).toThrow('WRITING_PATCH');
  }
});

it('ignores unused compatible API fields but keeps ambiguous answers for review',()=>{
  const file={...doc,markdown:'Example'};
  const proposal={id:'current',format:{lineSpacing:'1.5倍'},title:'',wordPatches:[],patches:[],replacement:null};
  const change=(answer:string)=>JSON.stringify({intent:'edit',answer,proposals:[proposal]});
  expect(writingPlan(change(''),file,false)).toMatchObject({intent:'edit',rows:[{format:{lineSpacing:1.5}}]});
  expect(writingPlan(change('Already applied.'),file,false)).toMatchObject({intent:'suggest'});
  expect(()=>writingPlan(change('Done.'),file,true)).toThrow('SCOPE');
  expect(writingPlan('{"intent":"answer","answer":"Read only.","proposals":[]}',file,true)).toEqual({kind:'answer',text:'Read only.'});
  for (const instruction of ['标题居中，正文设置为 1.5 倍行距','设置段落缩进','Change the font to Arial','請統一字體'])
    expect(formatOnlyRequest(instruction),instruction).toBe(true);
  expect(formatOnlyRequest('Change the font, then create another file')).toBe(false);
});

it('only addresses the paragraph numbers present in the current long document excerpts',()=>{
  const file={...doc,markdown:'Opening\n'+'x'.repeat(100000)+'\nLast'};
  const partial=writingWindow(file.markdown);
  const layout={count:3,paragraphs:[{n:1,text:'Opening'},{n:3,text:'Last'}]};
  const change=(from:number,to?:number)=>writingPlan(JSON.stringify({intent:'edit',proposals:[
    {id:'current',format:{paragraphs:[{from,to,italic:true}]}}]}),file,false,partial,layout);
  expect(change(3)).toMatchObject({intent:'edit'});
  expect(()=>change(2)).toThrow('WRITING_STYLE');
  expect(()=>change(1,3)).toThrow('WRITING_STYLE');
});

it('advertises scoped paragraph rules across providers without authorizing text, page or story edits in selections',()=>{
  const content=JSON.stringify({module:'writing',documentScope:'selection',documents:[{...doc,markdown:'Title'}],
    wordLayout:{count:1,paragraphs:[{n:1,text:'Title'}]},formatOnly:true,formatRequest:true});
  for (const provider of ['openai','anthropic','google','custom','deepseek'] as const) {
    const protocol=assistantProtocol('/api/writing/generate',provider,content);
    const [tool]=JSON.parse(JSON.stringify(protocol.definitions));
    const schema=tool.function?.parameters ?? tool.input_schema ?? tool.functionDeclarations[0].parameters;
    const proposal=schema.properties.proposals.items.properties;
    expect(Object.keys(proposal).sort()).toEqual(['format','id']);
    expect(proposal.format.properties).not.toHaveProperty('page');
    expect(proposal.format.properties.paragraphs.items.properties).toMatchObject({lineSpacing:{type:'number'},quote:{type:'string'}});
    expect(protocol.system).toContain('format.paragraphs');
  }
});

it('never requests an impossible formatting action without editable text',()=>{
  for (const [documentScope,documents] of [['none',[]],['current',[{...doc,markdown:''}]],['current',[{...doc,partial:true,start:'a',end:'b'}]]]){
    const protocol = assistantProtocol('/api/writing/generate','openai',JSON.stringify({
      module:'writing',documentScope,documents,formatOnly:true,formatRequest:true,
    }));
    expect(protocol.direct).toBe(true);
    expect(protocol.system).toContain('read-only');
  }
});

it('advertises only relevant writing actions for each scope',()=>{
  const schema = (options:object) => {
    const snapshot={module:'writing',documentScope:'current',documents:[{...doc,markdown:'Example'}],...options};
    const protocol=assistantProtocol('/api/writing/generate','openai',JSON.stringify(snapshot));
    const tool=JSON.parse(JSON.stringify(protocol.definitions))[0].function;
    return tool.parameters.properties;
  };
  const range = schema({documentScope:'selection',canUndo:true});
  expect(range.intent.enum).toEqual(['answer','edit','suggest']);
  expect(range.proposals.items.properties.id.enum).toEqual(['current']);
  const format = schema({formatOnly:true,pending:[{choice:1}],canUndo:true});
  expect(Object.keys(format.proposals.items.properties).sort()).toEqual(['format','id']);
  expect(format.intent.enum).not.toContain('accept');
  const suggest = schema({suggestionsOnly:true});
  expect(suggest.intent.enum).toEqual(['answer','suggest']);
  const fragment = schema({documents:[{...doc,partial:true,start:'start',end:'end'}]});
  expect(fragment.intent.enum).toContain('read');
  expect(fragment.proposals.items.properties).not.toHaveProperty('replacement');
  expect(schema({documents:[{...doc,partial:true,excerpt:{offset:100,markdown:'more'}}]}).intent.enum).not.toContain('read');
  expect(schema({pending:[{choice:1}],canUndo:true}).intent.enum).toEqual(expect.arrayContaining(['accept','reject','undo']));
  expect(schema({responseMode:'chat only',availableSkills:['wording']}).intent.enum).toEqual(['answer','skills']);
});

it('requires identical message data and revision before restoring a local action',()=>{
  const chat = {id:crypto.randomUUID(),updated:42,messages:[{role:'assistant' as const,content:'Proposal',proposalCount:1}]};
  expect(sameConversation(chat,structuredClone(chat))).toBe(true);
  expect(sameConversation(chat,{...chat,updated:43})).toBe(false);
  expect(sameConversation(chat,{...chat,messages:[{...chat.messages[0],proposalCount:0}]})).toBe(false);
  expect(sameConversation(chat,{...chat,messages:[{...chat.messages[0],content:'Different'}]})).toBe(false);
  expect(sameConversation(chat)).toBe(false);
});

it('never matches two invalid custom endpoint URLs',()=>{
  const provider = 'custom' as const;
  const credential = {id:crypto.randomUUID(),key:'fixture-only',label:'Fixture',provider,baseUrl:'bad-address'};
  expect(credentialFor([credential],{model:'a',provider,baseUrl:'other-bad-address'})).toBeUndefined();
});

it('reads a replacement key together with its remapped endpoint and model selection',async()=>{
  const profileId=crypto.randomUUID();
  const key = {id:crypto.randomUUID(),label:'Fixture',provider:'custom' as const,baseUrl:'https://one.example.org/v1',key:'local-one'};
  const model = {provider:key.provider,credentialId:key.id,baseUrl:key.baseUrl,model:'test'};
  await saveAiKey(profileId,key);
  await saveApiModels(profileId,[],[model],writingModelIdentity(model));
  const updated = {...key,baseUrl:'https://two.example.org/v2',key:'local-two'};
  await saveAiKey(profileId,updated);
  const {value,credentials} = await readApiConnection(profileId);
  expect(value?.models[0].baseUrl).toBe(updated.baseUrl);
  expect(credentialFor(credentials,value?.models[0])?.key).toBe(updated.key);
  expect(credentialFor(credentials,model)).toBeUndefined();
});
