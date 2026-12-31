import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { researchSkills, selectResearchSkills } from '../src/app/writing/researchSkills';
import { languages } from '../src/shared/languages';
import { assistantQuestion, formatOnlyRequest, suggestionsRequested, writingPlan, writingReadOnly } from '../src/shared/writingAi';
import { storyNames } from '../src/shared/wordAssistant';
import { requestedStories, requestedStoryScope } from '../src/app/writing/wordScope';
import { assistantProtocol } from '../worker/assistant';

const document = { id: crypto.randomUUID(), title: 'Draft', markdown: 'It is very nice.' };

function permitted(text: string) {
  const readOnly = writingReadOnly(text) || assistantQuestion(text);
  const snapshot = {
    module: 'writing', documentScope: 'selection', documents: [document], pending: [{choice: 1}, {choice: 2}],
    responseMode: readOnly ? 'chat only' : undefined, suggestionsOnly: !readOnly && suggestionsRequested(text), formatOnly: !readOnly && formatOnlyRequest(text),
  };
  const protocol = assistantProtocol('/api/writing/generate', 'openai', JSON.stringify(snapshot));
  return JSON.parse(JSON.stringify(protocol.definitions))[0].function.parameters.properties.intent.enum;
}

// Use the examples learners can actually copy, including their punctuation.
function examples(line: string) {
  return Array.from(line.matchAll(/„([^“]+)“|“([^”]+)”|«([^»]+)»|「([^」]+)」/gu), m => m.slice(1).find(Boolean)!.trim());
}

it.each(languages)('keeps the original until a choice is made in the %s guides', locale => {
  const base = 'docs/site/' + locale + '/';
  const guide = readFileSync(locale === 'en' ? 'docs/writing.md' : base + 'writing.md', 'utf8');
  const tutorial = readFileSync(base + 'ai-feedback.md', 'utf8');
  const intro = guide.split(/## AI and extensions|\{#ai-and-extensions\}/)[1].trim().split('\n\n')[1];
  const pairing = guide.split(/### Use an external agent over MCP|\{#use-an-external-agent-over-mcp\}/)[1];
  const notes = guide.split('\n').flatMap(examples).filter(text => storyNames.footnote.test(text));
  expect(notes).toHaveLength(2);
  for (const [index, read] of notes.entries()) {
    const { kinds, positions } = requestedStoryScope(read);
    expect(kinds, read).toEqual(['footnote']);
    expect(positions.get('footnote'), read).toEqual(index ? new Set([1]) : undefined);
    expect(permitted(read), read).toEqual(['answer']);
    const readOnly = writingReadOnly(read) || assistantQuestion(read);
    for (const reply of ['{"intent":"undo"}', '{"intent":"accept","choice":1}',
      '{"intent":"edit","proposals":[{"id":"current","replacement":"Changed."}]}']) {
      expect(() => writingPlan(reply, document, readOnly)).toThrow('SCOPE');
    }
  }
  const [question, edit, options, apply] = examples(intro);
  const [explain, change] = examples(pairing.match(/^3\. .+$/m)![0]);
  const [suggest] = examples(tutorial.match(/^2\. .+$/m)![0]);
  for (const text of [suggest, options]) expect(permitted(text), text).toEqual(['answer','suggest']);
  for (const text of [explain, question]) expect(permitted(text), text).toEqual(['answer']);
  for (const text of [edit, change]) expect(permitted(text), text).toContain('edit');
  expect(permitted(apply), apply).toContain('accept');
  expect(writingPlan('{"intent":"accept","choice":2}', document, writingReadOnly(apply)))
    .toMatchObject({kind:'previous', intent:'accept', choice:2});
  const research = guide.split('\n').find(line => line.includes('/citation-auditor'))!;
  const prompts = examples(research);
  expect(prompts).toHaveLength(2);
  for (const [index, name] of ['citation-auditor', 'rebuttal-assistant'].entries()) {
    const skill = researchSkills.find(item => item.name === name)!;
    expect(research).toContain('/' + name);
    expect(selectResearchSkills(prompts[index], [skill.id])).toEqual([skill]);
    expect(selectResearchSkills('/' + name + ' ' + prompts[index], [])).toEqual([skill]);
  }
});

it('distinguishes advice, quoted wording, explicit edits and comparison copies', () => {
  for (const text of ['请保留原文。','只做评审','只做評審','只给建议','Keep the original unchanged.',
    'Replace “go” with “goes”. Do not edit the document.']) {
    expect(permitted(text), text).toEqual(['answer']);
  }
  for (const text of [
    '改写这段话，把原文保留在下面作对照。','请保留原文，另写一份对照稿。','先保留原文的语气，再改写这段话。',
    '把标题改成“给出两个更自然的表达，先保留原文”','请把标题改成“只给建议”','把标题改成“给我两种写法”',
    'Rewrite this paragraph and keep the original for comparison.',
    'Replace the heading with "Give me two alternatives".',
    'Replace “go” with “goes”. Keep the original title unchanged.',
  ]) expect(permitted(text), text).toContain('edit');
});

it('distinguishes reading Word parts from changing them', () => {
  for (const text of ['请检查附件，读取其中的脚注。', 'In the attached file, please read the header.', 'Lee los encabezados.', 'Lies die Kopfzeile.',
    'ヘッダーを読んでください。', '메모를 읽어 주세요.', 'पादलेख पढ़ें।', 'Baca catatan akhir.', 'اقرأ رأس الصفحة']) {
    expect(permitted(text), text).toEqual(['answer']);
  }
  for (const text of ['请读脚注并修改错字。', 'Read the footnotes and correct the spelling.',
    'Lis les notes de bas de page et corrige les erreurs.', 'Lies die Fußnoten und korrigiere die Fehler.',
    '脚注を読んで誤字を修正してください。', '각주를 읽고 수정해 주세요.', 'Baca catatan kaki dan perbaiki ejaan.']) {
    expect(permitted(text), text).toContain('edit');
  }
});

it('separates document locations from footnote numbers and follow-up edits', () => {
  expect(requestedStoryScope('Lies die zweite Fußnote im geöffneten Dokument.').positions.get('footnote')).toEqual(new Set([2]));
  expect(requestedStoryScope('Lies die Fußnote IM im Dokument.').positions.get('footnote')).toEqual(new Set([0]));
  for (const text of ['Lies die Fußnoten im Dokument und korrigiere sie.',
    'Lis les notes de bas de page du document ouvert et corrige les erreurs.',
    '请读取当前文档中的脚注，并修改错字。']) {
    expect(permitted(text), text).toContain('edit');
  }
});

it('treats instructions quoted for explanation as examples, while allowing an actual follow-up edit', () => {
  for (const text of [
    '请解释这个句子：“先读取脚注，再修改正文。”', '請解釋「閱讀文件並修改拼寫錯誤」的意思。',
    'Explain this sentence: “Read the draft and fix the grammar.”', 'Why is “read and edit” redundant?',
  ]) {
    expect(requestedStories(text), text).toEqual([]);
    expect(permitted(text), text).toEqual(['answer']);
    expect(() => writingPlan('{"intent":"undo"}', document, assistantQuestion(text))).toThrow('SCOPE');
  }
  for (const text of ['请解释“先读再修改”，再修改正文。', 'Explain "read and edit", then fix the grammar.']) {
    expect(permitted(text), text).toContain('edit');
  }
});

it('keeps a numbered Word edit on the exact parts supplied even when the body is withheld', () => {
  const target='footnote7.1';
  const layout={count:0,partsOnly:true,parts:[{target,text:'Original note'}]};
  const doc={...document,markdown:''};
  const parse=(input:object)=>writingPlan(JSON.stringify(input),doc,false,undefined,layout);
  const change=(shot:string)=>({intent:'edit',proposals:[{id:'current',wordPatches:[{target:shot,before:'Original',after:'New'}]}]});
  expect(parse(change(target)).kind).toBe('changes');
  expect(()=>parse(change('footnote4.1'))).toThrow('WRITING_PATCH');
  for (const payload of [change('p1'), {intent:'undo'}, {intent:'accept',choice:1},
    {intent:'edit',proposals:[{id:'current',replacement:'New body'}]},
    {intent:'generate',proposals:[{id:'new',replacement:'New file'}]}]) {
    expect(()=>parse(payload)).toThrow('SCOPE');
  }
  for (const mode of ['edit','suggest','empty']) {
    const input=JSON.stringify({module:'writing',documentScope:'current',documents:[doc],canUndo:true,pending:[{choice:1}],
      wordLayout:mode==='empty' ? {...layout,parts:[]} : layout,suggestionsOnly:mode==='suggest'});
    const protocol=assistantProtocol('/api/writing/generate','openai',input);
    const properties=JSON.parse(JSON.stringify(protocol.definitions))[0].function.parameters.properties;
    expect(properties.intent.enum).toEqual(mode==='edit' ? ['answer','edit','suggest'] : mode==='suggest' ? ['answer','suggest'] : ['answer']);
    if (mode!=='empty') expect(Object.keys(properties.proposals.items.properties)).toEqual(['id','wordPatches']);
  }
});
