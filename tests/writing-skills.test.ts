import { expect, it } from 'vitest';
import { builtInSkills, selectBuiltInSkills } from '../src/app/writing/builtInSkills';
import { languagePacks } from '../src/locales';
import { writingExtension } from '../src/shared/writing';
import { skillPacks } from '../src/app/writing/skillPacks';
import { researchSkills } from '../src/app/writing/researchSkills';
import { writingSkillRun, writingSkills } from '../src/app/writing/skillContext';

it('loads six valid Agent Skills with stable identities and localized search aliases', () => {
  expect(builtInSkills.map(skill => skill.name)).toEqual([
    'english-proofreading', 'english-writing-suggestions', 'english-text-revision',
    'english-writing-guidance', 'english-writing-assessment', 'english-learning-feedback',
  ]);
  expect(new Set(builtInSkills.map(item => item.id)).size).toBe(6);
  for (const { purpose, ...skill } of builtInSkills) {
    expect(writingExtension.parse(skill)).toEqual(skill);
    expect(skill).toMatchObject({ kind: 'skill', enabled: true });
    expect(skill.content.length).toBeGreaterThan(100);
    for (const { writing: { builtInSkills: labels } } of Object.values(languagePacks)) {
      expect(labels[purpose]).toBeTruthy();
      expect(selectBuiltInSkills(labels[purpose], [], labels)).toContainEqual({ purpose, ...skill });
    }
  }
});

it.each([
  ['Check the punctuation', 'proofread'],
  ['Give me suggestions about coherence', 'suggestions'],
  ['请缩短这一段', 'revision'],
  ['改一下这一段', 'revision'],
  ['幫我擬一份提綱', 'guidance'],
  ['Rate my essay using CEFR', 'assessment'],
  ['给我一些针对性练习', 'feedback'],
] as const)('picks the intended writing skill for %s', (prompt, purpose) => {
  expect(selectBuiltInSkills(prompt, [], languagePacks.en.writing.builtInSkills).map(item => item.purpose)).toEqual([purpose]);
});

it('leaves neutral messages alone and lets explicit choices override automatic matches', () => {
  const labels = languagePacks.en.writing.builtInSkills;
  expect(selectBuiltInSkills('Thanks for the help', [], labels)).toEqual([]);
  const explicit = builtInSkills.filter(item => item.purpose === 'feedback' || item.purpose === 'assessment');
  expect(selectBuiltInSkills('Rewrite my text', explicit.map(item => item.id), labels)).toEqual(explicit);
  for (const prompt of ['Correct the spelling','Fix the punctuation','直接修改拼写错误','纠正语法错误','請改正標點']) {
    expect(selectBuiltInSkills(prompt, ['some-user-skill'], labels).map(item => item.purpose),prompt).toEqual(['proofread', 'revision']);
  }
});

it('keeps English task labels in every locale, with translated search aliases and scoped defaults',()=>{
  const installed=()=>true;
  const full=skillPacks(languagePacks.en.writing);
  const names=(packs:typeof full)=>packs.flatMap(p=>[p.label,...p.skills.map(s=>s.label)]);
  for (const {writing} of Object.values(languagePacks)) {
    const packs=skillPacks(writing);
    expect(names(packs)).toEqual(names(full));
    expect(packs[0].skills[0].aliases).toContain(writing.builtInSkills.proofread);
  }
  expect(names(full)).toHaveLength(21);
  for (const skill of [...builtInSkills,...researchSkills]) {
    const selected={builtIn:builtInSkills.filter(s=>s.id===skill.id),research:researchSkills.filter(s=>s.id===skill.id),custom:[]};
    const run=writingSkillRun(selected,installed,true,false)!;
    expect(run.readOnly).toBe(!['english-text-revision','language-editor'].includes(skill.name));
    expect(JSON.stringify([run.instruction,run.label,skill.description,skill.content])).not.toMatch(/\p{Script=Han}/u);
    expect(writingSkillRun(selected,installed,false,true)?.readOnly).toBe(true);
    expect(writingSkillRun(selected,installed,false,false)).toBeUndefined();
  }
  expect(writingSkillRun({builtIn:[],research:[],custom:[]},installed,true,true)).toBeUndefined();
  const combo=writingSkillRun({builtIn:builtInSkills,research:researchSkills,custom:[]},installed,true,false)!;
  expect(combo.readOnly).toBe(true);
  expect(combo.skills.research.map(s=>s.name)).toEqual(['apling']);
  expect(combo.skills.builtIn.map(s=>s.purpose)).toEqual(['proofread']);
});

it('loads only relevant guidance for whole packs and can resolve more installed tasks by name',()=>{
  const installed=(item:{id:string})=>item.id!==researchSkills.at(-1)!.id;
  const all={builtIn:builtInSkills,research:researchSkills.filter(installed),custom:[]};
  const load=writingSkills(all,installed,'Proofread and check the citations.');
  const first=load([]);
  expect(first.packs).toEqual(['writing','apling']);
  expect(first.requestedSkills.map(s=>s.name)).toEqual(['english-proofreading','citation-auditor']);
  expect(first.availableSkills).toHaveLength(16);
  expect(first.availableSkills).toContain('language-editor');
  expect(first.availableSkills).not.toContain('journal-adapter');
  const expanded=load(['language-editor']);
  expect(expanded.requestedSkills.map(s=>s.name)).toEqual(['english-proofreading','citation-auditor','language-editor']);
  expect(expanded.availableSkills).toBeUndefined();
  expect(()=>load(['journal-adapter'])).toThrow('SKILL_UNAVAILABLE');
});
