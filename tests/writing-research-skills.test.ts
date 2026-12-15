import { globSync } from 'node:fs';
import { expect, it } from 'vitest';
import { writingPlan, writingReadOnly } from '../src/shared/writingAi';
import { researchAllowsEdits, researchReferences, researchSkills, selectResearchSkills } from '../src/app/writing/researchSkills';
import { builtInSkills } from '../src/app/writing/builtInSkills';
import { writingExtension } from '../src/shared/writing';

const examples = {
  apling: 'Help with my academic manuscript',
  'research-framing': '帮我明确研究问题',
  'literature-synthesis': 'Compare these studies in a literature matrix',
  'manuscript-architect': '帮我列论文提纲',
  'section-writer': 'Draft the Discussion section',
  'structural-editor': '审查论文结构',
  'language-editor': '请润色论文',
  'citation-auditor': 'Check whether these citations support the claims',
  'methodology-reviewer': '審查混合方法的整合',
  'manuscript-reviewer': 'Review this manuscript',
  'submission-checker': '按官方投稿要求检查',
  'rebuttal-assistant': '整理逐条审稿回复',
  'journal-adapter': '请比较期刊风格',
};

it('loads and routes every upstream skill without colliding with the writing skills', () => {
  expect(researchSkills).toHaveLength(13);
  const all = [...researchSkills, ...builtInSkills];
  expect(new Set(all.map(skill => skill.id)).size).toBe(all.length);
  for (const skill of researchSkills) {
    expect(skill.content).toContain('# ' + skill.description);
    expect(skill.content).toContain(skill.name === 'apling' ? 'Available tasks' : 'Review dimensions');
    expect(skill.content).not.toMatch(/python3|scripts\/tasks|\.agents\//);
    expect(writingExtension.parse({
      id: skill.id, name: skill.name, kind: skill.kind, enabled: skill.enabled,
      description: skill.description, content: skill.content, files: skill.files,
    }).enabled).toBe(true);
    const name = skill.name as keyof typeof examples;
    expect(selectResearchSkills(examples[name], []).map(item => item.name)).toEqual([name]);
    for (const label of [skill.title,...skill.aliases]) expect(selectResearchSkills(label, []).map(item => item.name)).toContain(name);
    expect(selectResearchSkills('Please help with this', [skill.id])).toEqual([skill]);
    expect(researchReferences([skill], '').every(file => file.text.length > 100 && file.text.length <= 8000)).toBe(true);
  }
  expect(selectResearchSkills('Check my grammar and spelling', [])).toEqual([]);
});

it('routes from apling, sends only applicable public references, and guards report-only requests', () => {
  const instruction = 'apling 核对引文，审查混合方法和效应量报告';
  const selected = selectResearchSkills(instruction, []);
  expect(selected.map(skill => skill.name)).toEqual(['apling', 'citation-auditor', 'methodology-reviewer']);
  const paths = researchReferences(selected, instruction).map(file => file.path);
  expect(paths).toContain('references/protocol.md');
  expect(paths).toContain('references/methods/mixed-methods.md');
  expect(paths).toContain('references/methods/quantitative.md');
  expect(paths).not.toContain('references/reviewer-response.md');
  expect(new Set(paths).size).toBe(paths.length);
  const language = selectResearchSkills('润色论文', []);
  expect(researchAllowsEdits(language, '请润色当前段落')).toBe(true);
  expect(researchAllowsEdits(language, '请润色当前段落，不修改原意')).toBe(true);
  expect(researchAllowsEdits(language, 'Please revise the language without changing the meaning.')).toBe(true);
  expect(researchAllowsEdits(language, 'Give suggestions. Do not rewrite the manuscript.')).toBe(false);
  expect(researchAllowsEdits(language, '只给建议，不修改稿件')).toBe(false);
  expect(researchAllowsEdits(selected.filter(skill => skill.name !== 'apling'), 'Rewrite unsupported claims')).toBe(false);
});

it('registers every bundled skill and reaches each reference without attaching the whole pack to a single audit', () => {
  const root = 'src/app/writing/';
  const files = (pattern: string) => globSync(pattern, { cwd: root }).sort();
  expect(files('**/SKILL.md')).toEqual([
    ...builtInSkills.map(skill => `skills/${skill.purpose}/SKILL.md`),
    ...researchSkills.map(skill => `research-pack/skills/${skill.name}/SKILL.md`),
  ].sort());
  const topics = 'paired abstracts, SLA, language testing, TESOL, L2 writing, CALL, corpus-based, pragmatics, language policy, psycholinguistics, EAP, quantitative, qualitative, mixed methods, registered reports, replication';
  const refs = researchReferences(researchSkills, topics);
  const journals = [
    ['Check submission rules for System', 'system', 6],
    ['Check submission requirements for Language Testing', 'language-testing', 12],
    ['Applied Linguistics author guidelines', 'applied-linguistics', 11],
    ['检查《现代外语》的投稿要求', 'modern-foreign-languages', 12],
    ['按外語教育研究前沿的投稿要求檢查', 'foreign-language-education-in-china', 15],
  ] as const;
  for (const [instruction, name, count] of journals) {
    const selected = selectResearchSkills(instruction, []);
    const records = researchReferences(selected, instruction).filter(ref => ref.path.includes('/journals/'));
    expect(records.map(ref => ref.path)).toEqual(['references/journals/' + name + '.md']);
    expect(records[0].text.match(/^## /gm)).toHaveLength(count);
    if (name === 'foreign-language-education-in-china') expect(records[0].text).toContain('unverified');
    refs.push(...records);
  }
  expect(refs.map(ref => 'research-pack/' + ref.path).sort()).toEqual(files('research-pack/references/**/*.md'));
  for (const ref of refs) {
    expect(ref.text.length, ref.path).toBeGreaterThan(100);
    expect(ref.text.length, ref.path).toBeLessThanOrEqual(8000);
    expect(ref.text).not.toMatch(/578c2c74|python3|<pack-root>/);
  }
  const audit = selectResearchSkills('citation audit', []);
  expect(researchReferences(audit, '').map(ref => ref.path)).toEqual(['references/protocol.md']);
});

it('compares bilingual abstracts and excludes declined tasks and ambiguous journal targets', () => {
  for (const request of ['核对中英文摘要', '比較雙語摘要', 'Compare both abstracts with the data note']) {
    const selected = selectResearchSkills(request, []);
    expect(selected.map(skill => skill.name)).toEqual(['language-editor']);
    expect(researchReferences(selected, request).at(-1)?.text).toContain('counting units, durations and denominators');
    expect(writingPlan('{"intent":"compare","answer":"Two versions."}',undefined,!researchAllowsEdits(selected,request)).kind).toBe('answer');
  }
  expect(selectResearchSkills('不要润色论文，只核对引文', []).map(skill => skill.name)).toEqual(['citation-auditor']);
  expect(selectResearchSkills('起草审稿回复，讨论结果', []).map(skill => skill.name)).toEqual(['rebuttal-assistant']);
  expect(selectResearchSkills('Adapt this manuscript for System', []).map(skill => skill.name)).toEqual(['journal-adapter']);
  const submission = selectResearchSkills('submission-checker', []);
  for (const request of ['Check the submission system', 'Check submission rules for System or Language Testing',
    '不要按《现代外语》检查', 'Our study concerns applied linguistics', 'Review language testing methods']) {
    expect(researchReferences(submission, request).some(ref => ref.path.includes('/journals/')), request).toBe(false);
  }
});

it('enforces explicit refusals even when an editing skill is selected', () => {
  const editor = selectResearchSkills('language-editor', []);
  for (const request of [
    'Please suggest how to revise this section, but don’t rewrite it', "Don't edit my draft.",
    'Do NOT polish this text.', 'Please do not revise this manuscript.', 'Do not edit or rewrite this section.',
    'Please revise my draft, but do not make any edits.', "Please revise this, but don’t change the original text.",
    'Revise my essay, suggestions only.', 'Please revise this paragraph, but leave the text unchanged.',
    "Revise this without changing my argument and don't edit the text directly.",
    '请润色这段，先别改原文。', '請修改文章，但只給建議。',
    'Report only. Apply no changes.', 'Review only: revise the abstract?', 'No edits, please. Could you explain how to revise?',
    '只需建议如何润色论文，不要改写这段', '不要润色我的论文。', '請勿修改這一段。', '请别改写文章。',
    '請不要潤色，僅需審查。',
    '只出报告，说明如何润色。', '只審查，討論如何修改。', '只给建议，不要直接修改。',
  ]) {
    expect(writingReadOnly(request),request).toBe(true);
    expect(researchAllowsEdits(editor,request),request).toBe(false);
    const change=JSON.stringify({intent:'generate',proposals:[{id:'new',replacement:'Unrequested.'}]});
    expect(()=>writingPlan(change,undefined,writingReadOnly(request))).toThrow('SCOPE');
    expect(()=>writingPlan('{"intent":"undo"}',undefined,writingReadOnly(request))).toThrow('SCOPE');
  }
});

it('keeps quoted commands and discussions outside the executable envelope',()=>{
  const editor = selectResearchSkills('language-editor', []);
  for(const request of [
    'How should I revise my introduction?', 'Suggest how to rewrite the conclusion.',
    'Can you explain how to polish my abstract?', 'What does “rewrite” mean?',
    'Explain what my reviewer means by: revise the introduction', 'Please apply the rubric to assess this draft.',
    '修改这句话是什么意思？','我该如何修改论文？','請提供潤色建議。','請說明如何進行修改',
  ]) {
    const text=request+' “Please revise”';
    const review=writingPlan(JSON.stringify({intent:'explain',answer:text}),undefined,!researchAllowsEdits(editor,request));
    expect(review).toEqual({kind:'answer',text});
  }
});

it('permits explicit proposals with preservation constraints only for edit-capable skills', () => {
  const editor = selectResearchSkills('language-editor', []);
  const audit = selectResearchSkills('citation-auditor', []);
  for (const request of [
    'Edit this section.', 'Could you revise my manuscript?', 'Please gently revise this paragraph without changing its meaning.',
    'Could you please help me revise my paper?', 'Please help me polish this text without changing the meaning.',
    '在不改变原意的前提下，请帮我润色论文。', '請在不改變原意的情況下，修訂這段文字。',
    'Please restructure the discussion.', 'Please adapt this paper to the target journal.', 'Apply these edits.',
    'Polish my text, but do not change the numbers.', 'Rewrite this paragraph without changing the citations.',
    '请根据审稿人的建议修改摘要', '请润色摘要，不要改变原意', '请润色摘要，不要改动原文的语气',
    '请你修改这段',
    '請潤色，但不要改變原意。', '請修訂這一段。', '幫我改寫這一段。', '能否幫我潤色這段？', '请问能否润色这段？',
  ]) {
    expect(researchAllowsEdits([...audit, ...editor], request), request).toBe(true);
    expect(researchAllowsEdits(audit, request), request).toBe(false);
    expect(researchAllowsEdits([], request), request).toBe(false);
  }
});
