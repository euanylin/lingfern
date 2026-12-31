import { messages } from '../../locales';
import type { Locale } from '../../shared/locale';
import type { TreeTask } from '../../shared/tree-agent';
import { assistantQuestion, editSuggestionsOnly } from '../../shared/writingAi';
import { resolveSkills, type Skill } from '../../shared/assistant';
import { treeView, type TreeForm } from '../../shared/tree-diagram';
import { boardRules, lexicalMerge, treeNotation } from '../../shared/tree-instructions';
import { headDirection, morphologyFrameworks, syntaxForms, syntaxFrameworks, type Mode, type TreeTheory } from '../../shared/tree-theory';

const files = import.meta.glob<string>('./*-pack/skills/*/SKILL.md', { eager:true,query:'?raw',import:'default' });
const framework: Record<TreeTheory['framework'],string> = {
  traditional:'Use phrase-structure rules for constituents, including coordination and recursion. S and flat projections are available. Do not infer silent heads or binary branching from the notation alone.',
  xbar:'Distinguish X⁰, X′ and XP. A complement is sister to X, a specifier sister to X′. Adjoin recursively to the appropriate projection. Check direction by language and category.',
  gb:'Use the selected GB analysis. Check D-Structure theta positions versus surface Case positions, government and local binding domains for anaphors, pronouns and R-expressions. Distinguish PRO in control, licensed pro and movement traces. Use only relevant modules.',
  minimalist:'Specify the chosen implementation. Derive constituents by External Merge, displacement by Internal Merge. Distinguish occurrences from pronounced copies. Motivate Agree with a probe, goal, locality and feature valuation. Do not presume fixed bar levels or mandatory Voice in every version.',
  morpheme:'Build a synchronic hierarchy of meaningful units. Separate roots, bases and inflectional stems. Verify allomorphy against the surface form.',
  lexeme:'Model derivation as relations between lexemes with input/output categories and senses, distinguishing the inflected word forms of a lexeme. Do not posit a segment for every rule.',
  arrangement:'Identify the distribution and linear order of morphs and supported allomorphs. Record cumulative exponence and discontinuity instead of forcing a one-to-one sequence.',
  process:'Represent an operation on a base and its output. Distinguish productive affixation, internal change, copying, subtraction and suppletion. Use annotated unary steps or correspondence links for non-linear mappings.',
  paradigm:'Identify lexeme, whole form and paradigm cell. Compare attested forms by feature bundle. Show a small paradigm in chat if needed. Do not derive segment boundaries from spelling.',
  distributed:'Merge category-neutral roots with categorisers n, v or a. Motivate functional heads and hierarchy before Vocabulary Insertion. Separate abstract features from late realization, contextual allomorphy and zero exponents. Distinguish alternative insertion analyses.',
};
const titles = {
  syntax:{explain:'Syntax Explanation',review:'Syntax Review',fix:'Syntax Editing',parse:'Syntax Parsing',
    tests:'Constituency Tests',ambiguity:'Structural Ambiguity'},
  morphology:{explain:'Morphology Explanation',review:'Morphology Review',fix:'Morphology Editing',parse:'Morphological Parsing',
    formation:'Word Formation',ambiguity:'Morphological Ambiguity'},
} as const;
const tasks = {
  syntax:{
    explain:'Explain the selected constituent or relation',
    review:'Review the current tree against the original wording and the selected syntax framework. Report concrete issues and distinguish valid alternatives. Keep the original words unchanged.',
    fix:'Edit a constituent, attachment, projection or movement chain',
    parse:'Parse a word, phrase, embedded clause or sentence',
    tests:'Use converging constituency tests on the selected span, or a relevant constituent if the root is selected. Explain limits.',
    ambiguity:'Identify plausible readings of this syntax tree. Contrast the interpretations and propose independent variant edits only when supported.',
  },
  morphology:{
    explain:'Explain a base, process, exponent or attachment',
    review:'Review the current word structure against the surface form and selected morphology framework. Check attachment order and category changes. Keep the original form unchanged.',
    fix:'Edit morphological structure and references',
    parse:'Analyse an inflected or derived word',
    formation:'Trace the formation of the current word, including each supported base, process and category change.',
    ambiguity:'Check the current word for competing bases, attachment orders and scope. Propose only independently justified variant analyses.',
  },
};
const specialist:Record<string,string> = {
  'parse-syntax':'Identify category and distribution before grouping words. Establish the head and its selected arguments, adjuncts and specifier. Work outward through coordinated, subordinate and main clauses. Check auxiliaries, interrogatives, relative gaps, raising vs control, particles, unaccusatives and external arguments. Compare the local parse against source order. Generate one connected editable graph with lexical terminals, supported silent positions and consistent chains.',
  'tests-syntax':'Apply converging tests to the same reading and exact span. Use category-matched substitution and question–answer fragments, movement with island restrictions, clefting with focus constraints, coordination allowing apparent nonconstituents, ellipsis with a suitable antecedent. In English one-replacement probes nominal material and do-so replacement targets suitable eventive predicates. Failure alone is inconclusive. Explain confounds only where relevant.',
  'ambiguity-syntax':'Hold words constant. Contrast attachments, coordination boundaries, modifier scope and particle vs preposition. Use selection, particle mobility, prosody and paraphrases to establish real readings. Offer independent variant edits on the same snapshot. Keep the alternatives when choosing one.',
  'parse-morphology':'Identify the synchronic root and free or bound status, successive bases, affixes and inflectional stem. Derive each intermediate category and sense. Check input selection, scope, head and orthographic alternations. Use linked form/surface fields for allomorphs. Distinguish productive structure from a historical etymology.',
  'formation-morphology':'Determine prefixation, suffixation, infixation or circumfixation by distribution. For compounding check internal constituency and headedness. Distinguish conversion and zero derivation from zero inflection. Represent reduplication with copies plus range, infixation with inside, circumfixation with around, root-and-pattern morphology with interleaves. Use whole-form steps for suppletion or internal change. Treat clipping, blending and back-formation as source relations unless independent synchronic evidence supports segmentation. State any limits of a tree.',
  'ambiguity-morphology':'Compare scope by deriving both intermediate bases. Test the input category and sense each affix requires. For unlockable contrast negative un- outside lockable and reversative un- inside -able. Do not assume every prefix–suffix sequence is ambiguous. Supply independently applicable variants only with evidence.',
};
function notation(config: TreeTheory,language?:string) {
  if (config.mode === 'morphology') return [treeNotation.morphology,{
    morpheme:'Use successive attachment bases. Give roots and affixes their roles.',
    arrangement:'Order the attested morphs under the word. Preserve discontinuities through links.',
    process:'Record the process in morph.operation on the output with the input base as its child.',
    lexeme:'Represent input lexemes and the operation yielding the output, without separate affix children.',
    paradigm:'Use children with roles "lexeme" and "paradigm cell". Link the cell to its lexeme using realises.',
    distributed:'Give each category-neutral √root a categoriser with roles "categoriser". Omit pos on the root itself.',
  }[config.framework]].join(' ');
  const directions = ['VP','PP','NP','DP','AP','AdvP','TP','IP','CP'].flatMap(label=>{
    const direction=headDirection(config,label,language ?? '');
    return direction ? [label+' '+direction] : [];
  });
  const direction = 'Preserve source order. Respect language-specific heads and complements.'+
    (directions.length ? ' Head directions for this analysis (including silent heads) — '+directions.join(', ')+'.' : '');
  if (config.lexical) return [lexicalMerge,direction].join(' ');
  return [
    treeNotation[syntaxForms[config.framework]],direction,
    config.dp ? 'D heads DP over NP. Account for pronouns, names, bare nominals, overt determiners and possessors separately. '+(config.nullD ? 'Use D ∅ for bare nominal arguments where needed.' : 'Do not insert empty D.') : 'Use NP, never DP. Keep determiners inside NP.',
    'Treat wh as a feature. In treebank notation distinguish WHNP, WHPP, WHADJP and WHADVP. In projections use the phrase category (NP or DP, PP, AP, AdvP) and coindex the full displaced phrase. Respect explicit course conventions.',
    config.clause === 'S' ? 'Use S for clauses.' : 'Build '+config.clause+' with a '+config.clause[0]+' head and predicate. Use ∅ for an unpronounced head.',
    {off:'No CP layer.',root:'Wrap main clauses in CP headed by C.',embedded:'Use CP for embedded clauses or independently licensed matrix interrogatives, not ordinary root declaratives.'}[config.cp],
    config.vpSubject ? 'Link the overt subject to its lower occurrence inside the predicate.' : 'Do not add an automatic lower subject.',
    config.littleV ? 'Project little v above an applicable lexical VP.' : 'Omit little v.',
    config.functional.length && 'Add supported additional projections only from '+config.functional.join(', ')+'.',
    config.branching==='binary' && 'Use binary branching except for punctuation.',
    'Coindex the displaced constituent and its '+(config.movement==='trace' ? 'trace t₁.' : 'lower copy ⟨…⟩₁.'),
  ].filter(Boolean).join(' ');
}
function skill(mode: Mode, key:string, description:string, instructions:()=>string, layer:Skill['layer']='task'):Skill {
  const id = key+'-'+mode;
  const write = ['fix','parse','ambiguity','formation'].includes(key);
  return {id,name:id,description,layer,module:mode,tasks:[key],activation:layer === 'custom' ? 'selected' : layer === 'task' ? 'on-demand' : 'context',
    tools:write ? ['tree_action'] : [],requires:[],conflicts:[],
    assumptions:mode === 'syntax' ? 'Current language and projection settings' : 'Synchronic analysis unless otherwise requested',
    input:'Current graph, original and selected IDs',output:write ? 'Scoped changes or analysis' : 'Analysis and evidence',
    check:mode === 'syntax' ? 'Surface yield, selection, projections and chains' : 'Surface realization, category and attachment links',instructions};
}
export function frameworkCatalog(mode:Mode):Skill[] {
  const ids = mode === 'syntax' ? syntaxFrameworks : morphologyFrameworks;
  const id = (key: string)=>mode+'-framework-'+key;
  return ids.map(key=>({
    ...skill(mode,'framework',key,()=>framework[key],'framework'),
    id:id(key),tasks:['parse','review','fix','explain','ambiguity'],assumptions:framework[key],
    conflicts:ids.filter(other=>other!==key).map(id),
  }));
}
export function treeCatalog(mode: Mode) {
  return Object.entries(tasks[mode]).map(([key,text]) => skill(mode,key,text,() => {
    const id = key+'-'+mode;
    const file = files['./'+mode+'-pack/skills/'+id+'/SKILL.md'];
    const body = file?.replace(/^---\n[\s\S]*?\n---\s*/,'').trim() ?? specialist[id];
    if (!body) throw Error('TREE_SKILL');
    return body;
  }));
}
export type TreeGuidance = {disabled:string[]; custom?:string};
export function treeSkillPack(mode: Mode, locale: Locale, disabled: string[] = []) {
  const t = messages('structure')[locale];
  const labels:Record<string,string> = titles[mode];
  const skills = treeCatalog(mode).map(({id,name,tasks,description}) => {
    const task = tasks[0] === 'explain' ? 'ask' : tasks[0] as 'review'|'fix'|'parse'|'tests'|'ambiguity'|'formation';
    return {id,name,task,label:labels[tasks[0]],aliases:[t[task]],description,installed:!disabled.includes(id)};
  });
  return { name:mode, label:messages('structure').en[mode], aliases:[t[mode]], skills };
}

// Sending an explicit selection runs its default task. Selecting it alone never starts a request.
export function treeSkillRun(pack:ReturnType<typeof treeSkillPack>,active:string[],blank:boolean,sourceOnly=false) {
  if (blank || !active.length) return;
  const enabled = pack.skills.filter(s=>s.installed);
  const chosen = enabled.filter(s=>active.includes(s.id));
  if (chosen.length!==active.length) return;
  const one = chosen.length===1 ? chosen[0] : undefined;
  const all = !one && chosen.length===enabled.length;
  const task:TreeTask = one?.task==='fix' ? 'fix' : one?.task==='parse' && sourceOnly ? 'auto'
    : chosen.every(s=>s.task==='ask' || s.task==='tests') ? 'ask' : 'review';
  const instruction = task==='fix' ? 'Correct clear errors within the authorized scope. Preserve valid alternatives.'
    : task==='auto' ? 'Generate an editable analysis of the supplied input using the current configuration.'
    : all ? 'Review the current analysis. Prioritize supported findings and plausible alternative readings.'
    : chosen.map(s=>s.description).join(' ');
  return {task,instruction,label:all ? pack.label : chosen.map(s=>s.label).join(' · ')};
}
export function treeSkillTask(mode: Mode, active: string[], prompt: string): TreeTask {
  if (active.length === 1) {
    if (active[0] === 'review-'+mode) return 'review';
    if (active[0] === 'fix-'+mode && !prompt.trim()) return 'fix';
    if (['explain','tests'].some(id => active[0] === id+'-'+mode)) return 'ask';
  }
  return editSuggestionsOnly(prompt) && !assistantQuestion(prompt) ? 'review' : 'auto';
}

export function treeSkillContext(theory:TreeTheory,task:TreeTask,active:string[],guidance:TreeGuidance,requested:string[]=[],
  target?:{form:TreeForm;language?:string;existing?:boolean}) {
  const {mode} = theory;
  const available = treeCatalog(mode).filter(s => !guidance.disabled.includes(s.id));
  if (requested.some(id=>!available.some(item=>item.id===id))) throw Error('SKILL_UNAVAILABLE');
  const view = mode==='syntax' && target && treeView(target.form);
  const independent = view && (view==='ast' || view==='dependency' || view==='feature' || view==='ccg');
  const notationSkill = skill(mode,'notation','Notation',()=>{
    const rules=independent ? treeNotation[view] : notation(theory,target?.language);
    return task==='auto' && !target?.existing ? rules : rules+' '+boardRules;
  },'notation');
  if (!independent) notationSkill.requires = [mode+'-framework-'+theory.framework];
  else {
    const parse = available.find(s=>s.id==='parse-syntax');
    if (parse) parse.instructions=()=> 'Segment the input in its own language. Establish heads, arguments and modifiers, then check the selected notation, token order and graph connectivity.';
    for (const item of available) {
      if (item.id==='review-syntax') item.instructions=()=> 'Audit this representation on its own terms. Check every affected step and justify findings by node ID. A different notation is not a correction.';
      if (item.id==='fix-syntax') item.instructions=()=> 'Make minimal changes in this notation. Keep token order and affected head relations consistent. Only use fields that belong to the current form.';
    }
  }
  const catalog = [...available,
    ...frameworkCatalog(mode),notationSkill,
  ];
  const custom = guidance.custom?.trim();
  if (custom) catalog.push(skill(mode,'custom','Custom',()=>custom,'custom'));
  const selected = active.filter(id => available.some(item => item.id === id));
  const standard = (task === 'ask' ? 'explain' : task === 'auto' ? 'parse' : task)+'-'+mode;
  // Selecting the entire pack advertises its tasks without injecting every lesson.
  const wholePack = selected.length>1 && selected.length===available.length;
  const use = selected.length && !wholePack ? selected
    : available.some(item=>item.id===standard) ? [standard] : selected.slice(0,1);
  const chosen = resolveSkills(catalog,[...use,...requested,'notation-'+mode,...(custom ? ['custom-'+mode] : [])],guidance.disabled);
  return {
    pack:mode, skills:chosen.map(item => ({name:item.name,instructions:item.instructions()})),
    availableSkills:requested.length || task==='review' || task==='ask' ? [] : available.filter(item => !chosen.includes(item)).map(item => item.id),
  };
}
