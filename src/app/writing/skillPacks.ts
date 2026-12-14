import type { Locale } from '../../shared/locale';
import type { WritingCopy } from './copy';
import { builtInSkills } from './builtInSkills';
import { researchSkills, researchTitle } from './researchSkills';

export function skillPacks(t: WritingCopy, locale: Locale, removed?: string[]) {
  const skill = ({ id, name }: { id: string; name: string }, label: string) => ({ id, name, label, installed: !removed?.includes(id) });
  return [
    { name: 'writing', label: t.builtInSkills.title, skills: builtInSkills.map(item => skill(item, t.builtInSkills[item.purpose])) },
    { name: 'apling', label: t.researchSkills, skills: researchSkills.map(item => skill(item, researchTitle(item, locale))) },
  ];
}
