import { expect, it } from 'vitest';
import { treeSkillContext, treeSkillPack, treeSkillTask } from '../src/app/structure/skills';
import { skillPacks } from '../src/app/writing/skillPacks';
import { languagePacks } from '../src/locales';
import { requestedTask } from '../src/shared/tree-agent';

it('keeps both fixed tree packs isolated from installed, disabled and custom Writing skills', () => {
  const writing = skillPacks(languagePacks.en.writing,'en');
  const writingIds = writing.flatMap(group => group.skills.map(s => s.id));
  for (const mode of ['syntax','morphology'] as const) {
    const pack = treeSkillPack(mode,'en');
    expect(pack.skills).toHaveLength(3);
    const ids = pack.skills.map(item => item.id);
    expect(ids.every(id => !writingIds.includes(id))).toBe(true);
    const other = mode === 'syntax' ? 'morphology' : 'syntax';
    const foreign = [...writingIds,...treeSkillPack(other,'en').skills.map(item => item.id),'custom'];
    const context = treeSkillContext(mode,'review',foreign);
    expect(context.skills).toHaveLength(1);
    expect(context.skills[0].name).toBe('review-' + mode);
    expect(context.skills[0].instructions.length).toBeGreaterThan(200);
    expect(treeSkillContext(mode,'ask',ids).skills.map(skill => skill.name)).toEqual(ids);
    expect(treeSkillTask(mode,ids,'Why?')).toBe('ask');
    expect(treeSkillTask(mode,ids,'')).toBe('ask');
    expect(treeSkillTask(mode,[ids[1]],'直接修正')).toBe('review');
    expect(treeSkillTask(mode,[ids[0]],'fix the root')).toBe('ask');
    expect(treeSkillTask(mode,[ids[2]],'')).toBe('fix');
    expect(treeSkillTask(mode,[ids[2]],'如何修改？')).toBe('ask');
    expect(treeSkillTask(mode,[ids[2]],'检查现在的结构')).toBe('review');
    expect(treeSkillTask(mode,[ids[2]],'解释一下怎么改')).toBe('ask');
    expect(treeSkillTask(mode,[ids[2]],'解释这个节点')).toBe('ask');
    expect(treeSkillPack(mode,'zh-Hans').skills.map(item => item.id)).toEqual(ids);
    expect(skillPacks(languagePacks.en.writing,'en',ids)).toEqual(writing);
  }
});
it.each([
  ['请帮我检查一下选中的部分','review'],['复查现在的树','review'],['review this tree','review'],
  ['把 VP 移到第二个 S 下','fix'],['请帮我直接把 n4 改为 Adj','fix'],['在 n2 上方增加一层','fix'],
  ['Move n2 under n5','fix'],['Please insert an NP layer','fix'],['如何修改？','ask'],
  ['不要修改，解释之前的改动','ask'],['请给我修改建议','ask'],['What if we move it?','ask'],['Should I fix the root?','ask'],
  ['修正后的树是否合适','ask'],['检查并修正所有明确错误','fix'],['检查并修正可以吗','review'],
  ['review the tree and correct the label','fix'],['Fix the root and explain the change','fix'],
  ['Explain how to fix the tree','ask'],['检查树，但不必修改','review'],
  ['请把 -s 附加到 blackboard 上','fix'],['将 n3 的词类设置为形容词','fix'],
])('routes %s to %s', (prompt,task) => expect(requestedTask(prompt)).toBe(task));
