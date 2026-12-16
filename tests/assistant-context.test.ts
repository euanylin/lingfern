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

const doc = {id:crypto.randomUUID(),title:'Research notes'};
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
  const full = 'x'.repeat(writingLimit - 1)+'!';
  expect(()=>writingPlan(patch('!','!!'),{...doc,markdown:full},false,writingWindow(full))).toThrow('WRITING_PATCH');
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
    'Change the font without changing the text.']) {
    expect(formatOnlyRequest(text),text).toBe(true);
    expect(writingReadOnly(text),text).toBe(false);
  }
  for (const text of ['Format the text and correct the grammar','重写段落并保留格式','What font is this?']) {
    expect(formatOnlyRequest(text),text).toBe(false);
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
