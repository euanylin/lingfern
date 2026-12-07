import { expect, it } from 'vitest';
import { researchAllowsEdits, researchReferences, researchSkills, researchTitle, selectResearchSkills } from '../src/app/writing/researchSkills';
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
    expect(writingExtension.parse({
      id: skill.id, name: skill.name, kind: skill.kind, enabled: skill.enabled,
      description: skill.description, content: skill.content, files: skill.files,
    }).enabled).toBe(true);
    const name = skill.name as keyof typeof examples;
    expect(selectResearchSkills(examples[name], []).map(item => item.name)).toEqual([name]);
    expect(selectResearchSkills(researchTitle(skill, 'zh-Hant'), []).map(item => item.name)).toContain(name);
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
