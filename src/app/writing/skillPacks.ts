import { messages } from '../../locales';
import type { WritingCopy } from './copy';
import { builtInSkills } from './builtInSkills';
import { researchSkills } from './researchSkills';

export function skillPacks(t: WritingCopy, removed?: string[]) {
  const en = messages('writing').en;
  const skill = ({ id, name }: { id: string; name: string }, label: string, aliases:string[]) => ({ id, name, label, aliases, installed: !removed?.includes(id) });
  return [
    { name: 'writing', label: en.builtInSkills.title, aliases:[t.builtInSkills.title],
      skills: builtInSkills.map(item => skill(item,en.builtInSkills[item.purpose],[t.builtInSkills[item.purpose]])) },
    { name: 'apling', label: en.researchSkills, aliases:[t.researchSkills],
      skills: researchSkills.map(item => skill(item,item.title,item.aliases)) },
  ];
}
