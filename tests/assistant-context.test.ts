import { expect, it } from 'vitest';
import { assistantMessages, assistantQuestion, formatOnlyRequest, writingFormatIntent, suggestionsRequested, writingReadOnly, writingPlan, writingWindow, writingMessageLimit, writingModelIdentity } from '../src/shared/writingAi';
import { treePlan } from '../src/shared/tree-agent';
import { drawTree } from '../src/shared/tree';
import { artworkAnswer, artworkDiscussion, artworkIntent } from '../src/growth/assistant';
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

it('keeps whole graphemes and source offsets in all three document excerpts',()=>{
  const markdown = ('x'.repeat(14999)+'e\u0301').padEnd(21999,'a')+'👩‍💻';
  const full = (markdown.padEnd(37998,'b')+'कि').padEnd(54999,'c')+'e\u0301'+'d'.repeat(14999);
  const {start,excerpt,end}=writingWindow(full,30002);
  expect(start.length).toBe(14999);
  expect(end.length).toBe(14999);
  expect(end.startsWith('d')).toBe(true);
  expect(full.endsWith(end)).toBe(true);
  expect(excerpt!.offset).toBe(21999);
  expect(excerpt!.markdown.startsWith('👩‍💻')).toBe(true);
  expect(excerpt!.markdown.endsWith('क')).toBe(false);
  expect(full.slice(excerpt!.offset).startsWith(excerpt!.markdown)).toBe(true);
});

it('keeps the requested position in view after a long combining sequence',()=>{
  const markdown='a'+'\u0301'.repeat(20_000)+' Selected sentence.';
  const offset=markdown.indexOf('Selected');
  const {excerpt}=writingWindow(markdown,offset);
  expect(excerpt!.offset).toBe(offset);
  expect(excerpt!.markdown).toBe('Selected sentence.');
  expect(()=>writingWindow(markdown,10_000)).toThrow('CONTEXT');
});

it('clips earlier turns at complete accents and joined emoji without changing the prompt',()=>{
  const messages=assistantMessages([
    {role:'user',content:'name e\u0301'},{role:'assistant',content:'ok 👩‍💻'},
  ],'now',10,6);
  expect(messages.map(m=>m.content)).toEqual(['name ','ok ','now']);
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

it.each([
  ['请只给我一些建议。', '请不要修改原文的任何内容。'],
  ['請僅提供建議。', '不要改動原文的任何文字。'],
  ['Please only give me feedback.', 'Please do not edit this essay.'],
  ['アドバイスだけください。', '本文を書き換えないでください。'],
  ['조언만 해 주세요.', '원문을 바꾸지 말아 주세요.'],
  ['Donne-moi seulement des conseils.', 'Ne modifiez rien.'],
  ['Dame solo sugerencias.', 'No hagas ningún cambio.'],
  ['Bitte nur Feedback geben.', 'Bitte ändere nichts.'],
  ['Dê apenas sugestões.', 'Não faça nenhuma alteração.'],
  ['Dammi solo dei consigli.', 'Non apportare modifiche.'],
  ['Только рекомендации, пожалуйста.', 'Ничего не исправляйте.'],
  ['أعطني نصائح فقط.', 'لا تقم بتعديل النص.'],
  ['कृपया केवल सुझाव दें।', 'कोई परिवर्तन न करें।'],
  ['Berikan saran saja.', 'Jangan lakukan perubahan apa pun.'],
])('keeps advice and an explicit refusal in chat for %s', (advice, denial)=>{
  const file={...doc,markdown:'She go.'};
  const tree=drawTree('Birds sing.');
  for (const text of [advice,denial]) {
    const readOnly=writingReadOnly(text);
    expect(readOnly,text).toBe(true);
    expect(writingPlan('{"intent":"answer","answer":"Check the verb."}',file,readOnly)).toEqual({kind:'answer',text:'Check the verb.'});
    for (const reply of [patch('She go','She goes'),'{"intent":"undo"}','{"intent":"accept","choice":1}']) {
      expect(()=>writingPlan(reply,file,readOnly)).toThrow('SCOPE');
    }
    expect(()=>treePlan('{"intent":"undo"}',readOnly?'ask':'auto',tree)).toThrow('TREE_SCOPE');
    expect(artworkIntent(text,undefined)).toEqual({readOnly:true});
  }
});

it('protects the whole selection, file, tree or artwork when the user rules out changes',()=>{
  for (const text of [
    'Please don’t change anything.', 'Keep this file unchanged.', 'Don’t edit anything, just explain.',
    'Please do not make any changes to my essay.', 'Do not alter any part of my draft.',
    '请只给我建议', '不要修改原文的内容。', '请勿删改正文。', '不要改动原文的任何文字。',
    '请不要对论文正文做任何修改。', '不要修改原文的任意一个字。', 'No hagas cambios en mi ensayo.', 'Bitte ändere nichts am Text.',
    'Do not modify this design.', 'Do not edit the current artwork.', 'Do not change the selected text.',
    'Please do not make changes to this work.', '不要更改这棵树。', '请勿变更内容。', '請勿更改文件。',
    'Bitte nichts ändern.', 'Ne change rien.', 'Ne faites aucune modification.', 'Não mude nada.',
    'Non cambiare nulla.', '何も変えないでください。', '아무것도 바꾸지 마세요.', 'Jangan mengedit teks ini.',
  ]) {
    expect(writingReadOnly(text),text).toBe(true);
    expect(()=>writingPlan('{"intent":"undo"}',undefined,writingReadOnly(text))).toThrow('SCOPE');
  }
  for (const text of ['Make the leaves larger. Do not change anything else.', 'Change the title without changing the facts.',
    '只改颜色，不要更改动作。', '請潤色，但不要變更原意。', 'Do not change the text, just make it bold.']) {
    expect(writingReadOnly(text),text).toBe(false);
  }
});

it('protects a standalone request to keep the work as is without blocking a separate task',()=>{
  const file={...doc,markdown:'She go.'};
  const edit=patch('She go','She goes');
  for (const text of ['请保持原文不变。','原文保持不变。','請維持原稿不變。','原文請維持原樣。',
    '请让原文保持不变。','请保持这棵树不变。','请保持这份作品原样。',
    'Keep the original intact.','Leave this document as is.','Please keep my original draft exactly as it is.']) {
    const readOnly=writingReadOnly(text);
    expect(readOnly,text).toBe(true);
    expect(()=>writingPlan(edit,file,readOnly),text).toThrow('SCOPE');
    expect(artworkIntent(text,undefined),text).toEqual({readOnly:true});
  }
  for (const text of ['保持原文不变，另起一段补充。','請維持原稿不變，另寫一份對照稿。','原文保持不变，只调整字号。',
    '保持原文的语气不变，修改错字。','把标题改为“请保持原文不变”。',
    'Leave this document as is and create another version.', 'Keep the original intact. Add a paragraph.',
    'Keep the title as is, fix the verb.', 'Replace the title with "Keep the original intact."']) {
    expect(writingReadOnly(text),text).toBe(false);
  }
});

it('keeps review-only requests in chat with or without follow-up criteria',()=>{
  const file={...doc,markdown:'She go.'};
  const edit=patch('She go','She goes');
  for (const text of [
    '请只做评审，重点检查逻辑。', '只做评审。重点评价引言。', '請僅做評審，檢查邏輯。',
    '仅作评审。', '只需要评审。', '请只给出评审意见。', '仅限评审。', 'I just need a review.', 'No direct edits.',
    'Please only review the draft.', 'Just review the argument.', 'I only want a review.',
    'レビューだけお願いします。', '검토만 해 주세요.', 'Uniquement un avis.', 'Bitte nur eine Einschätzung.',
    'Solo una revisión.', 'Apenas uma análise.', 'Soltanto un parere.', 'Только отзыв.',
    'مراجعة فقط', 'सिर्फ़ समीक्षा करें।', 'Ulasan saja.',
  ]) {
    const readOnly=writingReadOnly(text);
    expect(readOnly,text).toBe(true);
    expect(()=>writingPlan(edit,file,readOnly)).toThrow('SCOPE');
    expect(()=>writingPlan('{"intent":"undo"}',file,readOnly)).toThrow('SCOPE');
  }
  for (const text of ['不要只做评审，请改正语法。', 'Don’t just review it. Fix the verb.',
    '我不是只需要评审，请直接改。', 'I do not just need a review. Fix it.',
    '把标题改成“只做评审，检查逻辑”', 'Replace the title with "Only review the text".']) {
    expect(writingReadOnly(text),text).toBe(false);
  }
});

it('blocks an unexpected patch or undo after an explicit prohibition followed by another clause',()=>{
  const file={...doc,markdown:'She go.'};
  const tree=drawTree('Birds sing.');
  const edit=patch('She go','She goes');
  const undo='{"intent":"undo"}';
  const relabel=JSON.stringify({intent:'edit',edits:[{op:'set',id:tree.root,label:'XP'}]});
  expect(treePlan(relabel,'auto',tree).kind).toBe('change');
  for (const text of [
    '先别动当前文档，列出语法错误。', '请不要对当前文档进行任何修改。', '不用帮我改，告诉我哪里不通顺就可以。',
    'Do not edit the open document.', 'Please do not make changes to the active document.',
    '请不要对这份文稿进行任何修改。', '先别动正在编辑的文稿，检查有没有错别字。',
    'Do not modify the currently open Word document.', 'Leave the active Word file unchanged.',
    '请别动原文，给我修改建议。','請勿動我的文章。','先别动我的文稿。','不需要修改原文。',
    '給我建議，不需要修改這份文件。','别动我的作品。','请勿动这棵树。','请不要动原文，说明如何调整字号。',
    '请勿对本文作任何修改。','請勿對我的稿件作任何改動。','请不要对原稿作任何修改。','只校对，不要给我改原文。',
    'Never modify the original.', 'Do not edit the draft in place.', 'Please leave this text intact.',
    'Please review without editing the source.', 'I do not want you to edit my draft.', 'Do not change a single word.',
    'Do not edit the draft yet.', 'Don’t touch this file for now, explain the problem.', 'Do not apply the changes yet.',
    'Please don’t change anything yet.', 'Please don’t make any edits right now.', 'Do not change the tree at this stage.',
    'Do not edit the text for the time being.', 'Do not ever change this document.', 'Do not modify it at the moment.',
    'No editing, just explain.', '先别动正文，只说明怎样调整排版。',
    '先别动正文。', '先別動。', '暂时不要动，先提提意见。', '请不要动任何内容。', '不要动我的文字。', '先别动任何东西。',
    '暂时不要动内容，先指出问题。', '先不修改，给点建议。', '先不改，看看问题。', '暫時不修改這棵樹。',
    'Do not edit; just explain.', 'Don’t change the text — describe the issue.',
    'Do not edit anything in this document.', 'Do not apply any changes to the tree: explain it.',
    'Do not change the text; just explain the font.', 'Do not change anything. Only change the font.',
    'Do not edit the text. Explain how to change the font.', '不要修改原文，只说明如何调整格式。',
    '不要做任何修改，指出语法错误即可。', '请不要对原文做任何修改。', '请勿作任何改动。',
    '不要更改；只解释原因。','不要改正文，请说明排版。', '不要做任何修改，只改字体。',
    '請勿對這棵樹進行任何修改。', '请不要对这份作品做出任何更改。',
  ]) {
    const readOnly=writingReadOnly(text);
    expect(readOnly,text).toBe(true);
    expect(()=>writingPlan(edit,file,readOnly)).toThrow('SCOPE');
    expect(()=>writingPlan(undo,file,readOnly)).toThrow('SCOPE');
    expect(()=>treePlan(undo,readOnly?'ask':'auto',tree)).toThrow('TREE_SCOPE');
    expect(()=>treePlan(relabel,readOnly?'ask':'auto',tree)).toThrow('TREE_SCOPE');
  }
  for (const text of ['Fix the verb; do not make any changes to the numbers.',
    'Fix the verb. Do not change the original title.', 'Revise the text without changing the source code.',
    '请润色，不要改变原文意思。','请润色，不要改变这段话的意思。','請潤色，別動原文的語氣。',
    '先别动当前文档的标题，只改正文。', 'Do not edit the open document title. Fix the verb.',
    '请修改文字，不需要修改原文的标题。','别动原文中的数字，只修改语法。','把标题改成“别动原文”。',
    '请修正错字，勿对本文标题做任何修改。','请润色，不要对我的原意做任何改动。',
    'Correct the verb. Don’t change anything else for now.', 'Fix the verb. Do not change the draft title yet.',
    'Do not edit yet another example. Fix the verb.', 'Change the title to “Do not edit yet.”',
    '先不改原文的数字，请修改动词。', '请修正动词，先别动正文中的数字。', '把标题改成“先别动正文”。',
    '先别动标题，只润色正文。', '只改正文，暂时别动标题。', 'No editing the title yet. Fix the verb.',
    'Do not change the title for now. Please edit the body.', 'Edit the verb without editing the text around it.',
    'Correct the verb. Don’t change anything else.', '请修正动词，不要对数字做任何修改。',
    'Revise my essay but do not change the essay title.', '请润色，别改动原文的意思。',
    '請修改動詞，不要改動原文的語氣。', '本文を修正してください。意味は変えないでください。',
    '不要只给我建议，请修改作文。', 'Don’t just give me feedback, revise it.',
    'No hagas cambios al significado, corrige la gramática.', 'Non apportare modifiche al significato. Correggi la grammatica.',
    'Bitte ändere nichts am Titel, korrigiere das Verb.', 'Jangan lakukan perubahan pada angka, perbaiki kata kerja.']) {
    expect(writingPlan(edit,file,writingReadOnly(text)),text).toMatchObject({kind:'changes',rows:[{replacement:'She goes.'}]});
  }
});

it('keeps requests for changes separate from requests to compare alternatives',()=>{
  for (const text of ['Read my draft and fix the mistakes.','Read it and correct the spelling.','Read my draft, then polish the introduction.',
    'Could you fix the grammar?', '可以帮我修改吗？','请阅读文件并修改拼写错误','阅读后帮我纠错','阅读文档并补充一段','把标题改成“多少”']) {
    expect(assistantQuestion(text),text).toBe(false);
    expect(writingReadOnly(text),text).toBe(false);
  }
  for (const text of ['Only suggest a change','Another option?','Give me two alternatives','给我两种写法。','給我兩種不同的版本',
    '请仅提供修改建议','只给我一些修改建议。','只給我排版意見。']) {
    expect(suggestionsRequested(text),text).toBe(true);
    expect(writingReadOnly(text),text).toBe(false);
  }
});

it('protects the wording when only a formatting change was requested',()=>{
  for (const text of ['只改格式','仅调整排版，不要改正文','只加粗','只改字體','Formatting only.','Only change the font size.',
    '按照最最标准的格式调整一下','格式哪里可以优化的，处理一下','優化排版','Improve the layout',
    '请不要动原文，调整字号。','只改格式，不需要修改原文。','只调整排版，别动正文。',
    'Change the font without changing the text.', '不要对原文做任何修改，只改字体。', 'Do not change the text, just make it bold.',
    '不要修改原文的内容，只改字体。', 'Do not change the essay text. Only change the font.']) {
    expect(formatOnlyRequest(text),text).toBe(true);
    expect(writingReadOnly(text),text).toBe(false);
    expect(assistantQuestion(text),text).toBe(false);
  }
  for(const question of ['格式哪里可以优化？','这段文字通顺吗','這句話有沒有語病','帮我看看这段','Can you compare these ideas?', 'Any suggestions?', 'Any feedback on this?']) {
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

it('limits explicit layout requests in all interface languages to formatting', () => {
  for (const text of [
    '标题居中，正文使用 1.5 倍行距。', '標題居中，正文使用 1.5 倍行距。',
    'Center the title and set the body to 1.5 line spacing.',
    'タイトルを中央揃えにして、本文の行間を1.5行に設定してください。',
    '제목을 가운데 정렬하고 본문 줄 간격을 1.5로 설정해 주세요.',
    'Centre le titre et règle l’interligne du corps du texte sur 1,5.',
    'Centra el título y establece el interlineado del cuerpo en 1,5.',
    'Zentriere den Titel und setze den Zeilenabstand des Textkörpers auf 1,5.',
    'Centralize o título e ajuste o espaçamento entre linhas do corpo do texto para 1,5.',
    'Centra il titolo e imposta l’interlinea del corpo del testo a 1,5.',
    'Выровняй заголовок по центру и установи межстрочный интервал 1,5 в основном тексте.',
    'وسّط العنوان واضبط تباعد الأسطر في المتن على 1.5.',
    'शीर्षक को केंद्र में रखें और मुख्य पाठ का पंक्ति अंतराल 1.5 सेट करें।',
    'Tengahkan judul dan atur spasi baris isi menjadi 1,5.',
    '请把第二段改为 1.5 倍行距。', '請把標題設置為 12 磅宋體。',
    'Format the document.', 'Set the text to 12 pt Times New Roman.', 'Format my draft.',
    'タイトルを中央寄せし、本文を1.5ライン間隔に設定してください。',
    '제목을 가운데 정렬하고 본문을 1.5 줄 간격으로 설정해 주세요.',
    'Make “rewrite” bold.', '把“修改文字”加粗。',
    '正文行距设为两倍。', 'Use double spacing.', 'Set the second paragraph to 1.25 line spacing.',
    '제목을 가운데 정렬하고 본문 줄 간격을 1.5배로 설정해 주세요.',
    'शीर्षक को बीच में रखें और मुख्य पाठ की लाइन स्पेसिंग 1.5 करें।',
    'Ratakan judul ke tengah dan atur spasi baris teks utama menjadi 1,5.',
    'Выровняйте заголовок по центру и установите в основном тексте межстрочный интервал 1,5.',
    'Centrez le titre. Réglez l’interligne sur 2.', 'Zentriere die Überschrift und stelle den Zeilenabstand auf 2 ein.',
    'Centre el título y ajuste el interlineado a 1,5.', 'Centralize o título e defina o espaçamento entre linhas como 1,5.',
    'Centra il titolo e imposta l’interlinea a 2.', 'وسّط العنوان واضبط تباعد الأسطر على ١٫٥.',
  ]) {
    expect(writingReadOnly(text) || assistantQuestion(text), text).toBe(false);
    expect(writingFormatIntent(text), text).toBe('format');
    expect(formatOnlyRequest(text), text).toBe(true);
  }
});

it('keeps editing requests, quoted wording and layout questions distinct', () => {
  for (const text of [
    '标题居中，并润色正文。', '改写标题，再把正文改为 1.5 倍行距。',
    '把标题改成“新标题”，然后居中。', 'Change the title to "Introduction" and center it.',
    'Center the title and improve the wording.', '标题居中，then polish the introduction.',
    'Center the title，并润色正文。',
    'Format the document and correct the grammar.', 'Center the title and polish the introduction.',
    'Set the text to 12 pt and rewrite the last paragraph.', 'Rephrase the title, then make it bold.',
    'Set the text to 12pt then rewrite it.', '把标题改成「前言」，随后居中。',
    'Centra el título y traduce el primer párrafo.', 'Zentriere den Titel und übersetze den Text.',
    '把标题改成“只修改格式”', '请把正文中的“标题居中”改成“标题靠左”。',
    'Replace “A” with “Only change the font”.', 'Replace "A" with "Center the title".',
  ]) {
    expect(formatOnlyRequest(text), text).toBe(false);
    expect(writingReadOnly(text) || assistantQuestion(text), text).toBe(false);
  }
  for (const text of ['把标题改成“只修改格式”', '请把正文中的“标题居中”替换成“标题靠左”。',
    "Replace 'A' with 'Only change the font'.", 'Replace "A" with "Center the title".',
    '「タイトルを中央揃えにしてください」を削除してください。', 'Ersetze „A“ durch „Centre le titre“.'])
    expect(writingFormatIntent(text), text).toBeUndefined();
  for (const text of ['标题如何居中？', 'How do I center the title?', 'Comment centrer le titre ?', 'タイトルを中央揃えにするにはどうすればよいですか？'])
    expect(writingReadOnly(text) || assistantQuestion(text), text).toBe(true);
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
