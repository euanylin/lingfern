import { graphemePrefix } from '../../shared/graphemes';
import { resolveSkills, type Skill } from '../../shared/assistant';
import { messages } from '../../locales';
import { isWritingGuidance, type WritingExtension } from '../../shared/writing';
import { builtInSkills, selectBuiltInSkills } from './builtInSkills';
import { researchReferences, researchSkills, researchWorkspace, selectResearchSkills } from './researchSkills';

type Selected = {
  builtIn: typeof builtInSkills;
  research: typeof researchSkills;
  custom: WritingExtension[];
};

export function sameWritingSkills(before: Selected, after: Selected) {
  const same = (a: readonly unknown[], b: readonly unknown[]) => a.length === b.length && a.every((item, i) => item === b[i]);
  return same(before.builtIn, after.builtIn) && same(before.research, after.research) &&
    before.custom.length === after.custom.length && before.custom.every((item, i) => {
      const current = after.custom[i];
      return item === current || item.id === current.id && item.kind === current.kind && item.name === current.name &&
        item.content === current.content && item.description === current.description && item.files.length === current.files.length &&
        item.files.every(({ path, text }, j) => path === current.files[j].path && text === current.files[j].text);
    });
}

// An extension can change kind without changing its ID.
export function retainedGuidance(previous: WritingExtension[], items: WritingExtension[]) {
  return previous.flatMap(({ id, kind }) => items.filter(item =>
    item.id === id && item.kind === kind && isWritingGuidance(item)));
}

export function writingSkillLabels(selected:Selected) {
  const labels = messages('writing').en.builtInSkills;
  return [...selected.builtIn.map(item=>labels[item.purpose]),...selected.research.map(item=>item.title),
    ...selected.custom.map(item=>item.name)];
}

type Installed = (item:{id:string})=>boolean;

// Whole packs expose a task index. Load specific instructions on demand.
function initialSkills({builtIn,research,custom}:Selected, installed:Installed, instruction='') {
  const wholeWriting = builtIn.length>1 && builtIn.length===builtInSkills.filter(installed).length;
  const wholeResearch = research.length>1 && research.length===researchSkills.filter(installed).length;
  const writingMatches = wholeWriting ? selectBuiltInSkills(instruction,[],messages('writing').en.builtInSkills).filter(installed) : builtIn;
  const researchMatches = wholeResearch ? selectResearchSkills(instruction,[]).filter(installed) : research;
  const skills = {
    builtIn:writingMatches.length ? writingMatches : builtIn.slice(0,1),
    research:researchMatches.length ? researchMatches : research.slice(0,1),
    custom,
  };
  return {skills,wholeWriting,wholeResearch};
}

// Only explicitly chosen tasks have a default action. Imported rules and
// automatic recommendations cannot initiate a request.
export function writingSkillRun(chosen:Selected, installed:Installed, hasText:boolean, hasEvidence:boolean) {
  if (!hasText && !hasEvidence || !chosen.custom.every(isWritingGuidance)) return;
  const {builtIn,research,custom} = chosen;
  if (!builtIn.length && !research.length && !custom.some(item=>item.kind==='skill')) return;
  const {skills,wholeWriting,wholeResearch}=initialSkills(chosen,installed);
  const en = messages('writing').en;
  const labels = writingSkillLabels({...chosen,builtIn:wholeWriting?[]:builtIn,research:wholeResearch?[]:research});
  if (wholeWriting) labels.push(en.builtInSkills.title);
  if (wholeResearch) labels.push(en.researchSkills);
  const tasks = [...skills.builtIn,...skills.research];
  const revise = hasText && !hasEvidence && !custom.length && !wholeWriting && !wholeResearch && tasks.length===1 &&
    (builtIn[0]?.purpose==='revision' || research[0]?.name==='language-editor');
  const instruction = revise ? 'Edit the current text for clarity and naturalness. Preserve meaning, evidence, formatting and voice.'
    : ['Use the supplied material. Answer in chat without changing files.',
      ...tasks.map(item=>item.name==='apling' ? 'Identify the most useful evidence-based research task and perform it.' : item.description),
      ...(custom.length ? ['Apply the selected guidance within this scope.'] : [])].join(' ');
  return {skills, label:labels.join(' · '), instruction, readOnly:!revise, repeatable:!hasEvidence};
}

function descriptor(item: WritingExtension, custom: boolean): Skill {
  const research = researchSkills.find(skill => skill.id === item.id);
  const advice = research ? !research.edits : builtInSkills.some(skill=>skill.id===item.id && skill.purpose!=='revision');
  return {
    id:item.id, name:item.name, description:item.description, module:'writing', layer:custom ? 'custom' : 'task',
    activation:custom ? 'selected' : 'on-demand', tasks:[item.name], tools:advice ? [] : ['writing_action'],
    requires:[], conflicts:[], assumptions:research ? researchWorkspace : 'Preserve the authorized excerpt and voice.',
    input:'Current document or excerpt, user-supplied evidence', output:advice ? 'Discussion' : 'Discussion or scoped proposals',
    check:'Preserve citations, images and scope. Verify each patch against its original passage.',
    instructions:() => item.content,
  };
}

export function writingSkills(chosen: Selected, installed: Installed, instruction: string) {
  // Only expose explicitly selected or previously opted-in custom material.
  const custom = chosen.custom.filter(isWritingGuidance);
  const pool = [...builtInSkills.filter(installed), ...researchSkills.filter(installed), ...custom];
  const catalog = pool.map(item => descriptor(item,custom.includes(item)));
  const {skills,wholeWriting,wholeResearch}=initialSkills({...chosen,custom},installed,instruction);
  const packs=[wholeWriting && 'writing',wholeResearch && 'apling'].filter(Boolean);
  const selected = [...skills.builtIn,...skills.custom,...skills.research];
  const ids = selected.map(item => item.id);
  const availableSkills = catalog.filter(item => !ids.includes(item.id)).map(item => item.name);
  return (requested: string[]) => {
    const more = requested.map(name => {
      const entry = catalog.find(item => item.name === name && item.layer !== 'custom');
      if (!entry) throw Error('SKILL_UNAVAILABLE');
      return entry.id;
    });
    const loaded = resolveSkills(catalog,[...ids,...more]);
    const research = researchSkills.filter(item => loaded.some(skill => skill.id === item.id));
    const requestedSkills = loaded.map(skill => {
      const item = pool.find(item => item.id === skill.id)!;
      const specialist = research.find(row => row.id === item.id);
      const references = specialist ? specialist === research[0] ? researchReferences(research,instruction) : []
        : item.files.filter(file => /\.(md|txt|csv)$/i.test(file.path)).map(file => ({...file,text:graphemePrefix(file.text, 8000)}));
      return { name:skill.name, content:skill.instructions(), references };
    });
    return { requestedSkills, ...(packs.length && {packs}), ...(!requested.length && {availableSkills}), ...(research.length && {researchWorkspace}) };
  };
}
