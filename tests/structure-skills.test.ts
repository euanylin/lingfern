import { expect,it } from 'vitest';
import { frameworkCatalog,treeCatalog,treeSkillContext,treeSkillPack,treeSkillRun,treeSkillTask } from '../src/app/structure/skills';
import { skillPacks } from '../src/app/writing/skillPacks';
import { languagePacks } from '../src/locales';
import { resolveSkills } from '../src/shared/assistant';
import { theoryPresets } from '../src/shared/tree-theory';

it('resolves isolated, optional specialisms and exactly one active framework',()=>{
  const writing = skillPacks(languagePacks.en.writing);
  const writingIds = writing.flatMap(group=>group.skills.map(item=>item.id));
  for (const mode of ['syntax','morphology'] as const) {
    const config = mode === 'syntax' ? theoryPresets.xbar : theoryPresets.traditional;
    const pack = treeSkillPack(mode,'en');
    const frameworks = frameworkCatalog(mode);
    expect(frameworks).toHaveLength(mode==='syntax'?4:6);
    expect(()=>resolveSkills(frameworks,frameworks.slice(0,2).map(skill=>skill.id))).toThrow('SKILL_CONFLICT');
    for (const row of frameworks) expect(resolveSkills(frameworks,[row.id])[0].instructions()).toBe(row.assumptions);
    const ids = pack.skills.map(item=>item.id);
    expect(new Set(ids).size).toBe(6);
    expect(ids.every(id=>!writingIds.includes(id))).toBe(true);
    expect(treeSkillPack(mode,'zh-Hans').skills.map(item=>item.id)).toEqual(ids);
    for (const skill of treeCatalog(mode)) {
      expect(skill.instructions().length).toBeGreaterThan(150);
      expect(skill.module).toBe(mode);
      expect(skill.check).toBeTruthy();
    }
    const context = treeSkillContext(config,'review',writingIds,{disabled:[]});
    expect(context.skills.map(s=>s.name)).toEqual(['review-'+mode,'framework-'+mode,'notation-'+mode]);
    expect(treeSkillContext(config,'auto',ids,{disabled:[]}).skills).toHaveLength(3);
    const specialist = mode === 'syntax' ? 'tests-syntax' : 'formation-morphology';
    const chosen = treeSkillContext(config,'auto',[],{disabled:[],custom:'Course convention'},[specialist]);
    expect(chosen.skills.map(s=>s.name)).toContain(specialist);
    expect(chosen.skills.at(-1)?.instructions).toBe('Course convention');
    expect(()=>treeSkillContext(config,'auto',[],{disabled:[specialist]},[specialist])).toThrow();
    expect(()=>treeSkillContext(config,'auto',[],{disabled:[]},[writingIds[0]])).toThrow();
    expect(treeSkillTask(mode,[ids[1]],'Please change the root')).toBe('review');
    expect(treeSkillTask(mode,[ids[0]],'fix the root')).toBe('ask');
    expect(treeSkillTask(mode,[ids[2]],'')).toBe('fix');
    expect(skillPacks(languagePacks.en.writing,ids)).toEqual(writing);
    for(const text of ['这里应该是 DP。','What if we move it?','第二种。','检查一下，有问题直接处理。','如何修改？','太啰嗦了。','Keep the first one','请给我修改建议','Das passt nicht']) {
      for(const active of [[],[ids[2]],ids]) expect(treeSkillTask(mode,active,text),text).toBe('auto');
    }
  }
});
it('rejects missing, circular and conflicting skill dependencies',()=>{
  const [a,b] = treeCatalog('syntax');
  expect(()=>resolveSkills([{...a,requires:[b.id]}],[a.id])).toThrow('SKILL_UNAVAILABLE');
  expect(()=>resolveSkills([{...a,requires:[b.id]},{...b,requires:[a.id]}],[a.id])).toThrow('SKILL_UNAVAILABLE');
  expect(()=>resolveSkills([{...a,conflicts:[b.id]},b],[b.id,a.id])).toThrow('SKILL_CONFLICT');
});

it('can send every selected task without extra text, while empty and disabled contexts remain inert',()=>{
  for (const mode of ['syntax','morphology'] as const) {
    const pack=treeSkillPack(mode,'zh-Hans');
    const ids=pack.skills.map(skill=>skill.id);
    expect(treeSkillRun(pack,[],false)).toBeUndefined();
    expect(treeSkillRun(pack,ids,false)?.task).toBe('review');
    const theory=mode==='syntax' ? theoryPresets.xbar : theoryPresets.traditional;
    const disabled=['review-'+mode];
    const remaining=ids.filter(id=>!disabled.includes(id));
    const partial=treeSkillContext(theory,'review',remaining,{disabled});
    expect(partial.skills[0].name).toBe(remaining[0]);
    expect(partial.availableSkills).toEqual([]);
    expect(treeSkillContext(theory,'auto',remaining,{disabled}).availableSkills).toEqual(remaining.filter(id=>id!=='parse-'+mode));
    expect(treeSkillContext(theory,'review',[],{disabled}).skills.map(s=>s.name)).toEqual(['framework-'+mode,'notation-'+mode]);
    for (const {id,task,label} of pack.skills) {
      const run=treeSkillRun(pack,[id],false)!;
      expect(run.label).toBe(label);
      expect(run.task).toBe(task==='ask' || task==='tests' ? 'ask' : task==='fix'?'fix':'review');
      expect(run.instruction.length).toBeGreaterThan(20);
      expect(treeSkillRun(pack,[id],true)).toBeUndefined();
      expect(treeSkillRun(treeSkillPack(mode,'en',[id]),[id],false)).toBeUndefined();
      expect(treeSkillRun(pack,[id],false,true)?.task).toBe(task==='parse'?'auto':run.task);
      const disabled=ids.filter(value=>value!==id);
      const context=treeSkillContext(theory,run.task,[id],{disabled});
      expect(context.skills[0].name).toBe(id);
      expect(JSON.stringify([context.skills,run])).not.toMatch(/\p{Script=Han}/u);
    }
    for (const locale of Object.keys(languagePacks) as (keyof typeof languagePacks)[]) {
      expect(treeSkillPack(mode,locale).skills.map(item=>item.label)).toEqual(pack.skills.map(item=>item.label));
    }
  }
});
