import { messages } from '../../locales';
import type { Locale } from '../../shared/locale';
import type { Analysis } from '../../shared/tree-diagram';
import { readOnlyQuestion, requestedTask, type TreeTask } from '../../shared/tree-agent';

// A closed catalog. Never enumerate Writing extensions or apply its removal list.
const files = import.meta.glob<string>('./*-pack/skills/*/SKILL.md', { eager: true, query: '?raw', import: 'default' });
type Mode = Analysis['mode'];
const tasks = ['ask', 'review', 'fix'] as const;
const skillName = (mode: Mode, task: TreeTask) => (task === 'ask' ? 'explain' : task) + '-' + mode;
export function treeSkillPack(mode: Mode, locale: Locale) {
  const t = messages('structure')[locale];
  const skills = tasks.map(task => {
    const name = skillName(mode, task);
    return { id: name, name, task, label: t[task], installed: true };
  });
  return { name: mode, label: t[mode], skills };
}

export function treeSkillTask(mode: Mode, active: string[], prompt: string): TreeTask {
  const intent = requestedTask(prompt);
  if (active.includes(skillName(mode,'ask')) && active.length === 1) return 'ask';
  if (active.includes(skillName(mode,'review')) && !active.includes(skillName(mode,'fix'))) return 'review';
  // A pack, or a combination of skills, cannot authorize a write by itself.
  if (active.length === 1 && active[0] === skillName(mode,'fix') && intent !== 'review' && !readOnlyQuestion(prompt)) return 'fix';
  return intent;
}

export function treeSkillContext(mode: Mode, task: TreeTask, active: string[] = []) {
  const chosen = tasks.filter(key => key === task || active.includes(skillName(mode,key)));
  return { pack: mode, skills: chosen.map(key => {
    const name = skillName(mode,key);
    const instructions = files['./' + mode + '-pack/skills/' + name + '/SKILL.md'];
    if (!instructions) throw Error('TREE_SKILL');
    return { name, instructions: instructions.replace(/^---\n[\s\S]*?\n---\s*/, '').trim() };
  }) };
}
