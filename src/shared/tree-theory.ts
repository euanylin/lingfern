import { z } from 'zod';
import type { TreeDiagram } from './tree-diagram';

export const syntaxFrameworks = ['traditional','xbar','gb','minimalist'] as const;
export const morphologyFrameworks = ['morpheme','lexeme','arrangement','process','paradigm','distributed'] as const;
export const projections = ['VoiceP','NegP','AspP','ModP','AgrP','NumP','DegP','PossP','PredP'] as const;
const direction = z.enum(['initial','final']);
export const languageTag = z.string().trim().regex(/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8}){0,2}$/);
const syntax = z.strictObject({
  mode:z.literal('syntax'), framework:z.enum(syntaxFrameworks),
  dp:z.boolean(), nullD:z.boolean(), clause:z.enum(['S','IP','TP']), cp:z.enum(['off','embedded','root']),
  vpSubject:z.boolean(), littleV:z.boolean(),
  functional:z.array(z.enum(projections)).max(projections.length).refine(parts => new Set(parts).size === parts.length),
  movement:z.enum(['trace','copy']), projection:z.enum(['simple','full','bare']),
  branching:z.enum(['binary','nary']), head:z.enum(['auto','initial','final']),
  heads:z.partialRecord(z.enum(['NP','DP','VP','PP','AP','AdvP','CP','TP','IP']),direction).optional(),
});
const morphology = z.strictObject({mode:z.literal('morphology'), framework:z.enum(morphologyFrameworks)});
export const theorySchema = z.discriminatedUnion('mode',[syntax,morphology]);
export type TreeTheory = z.infer<typeof theorySchema>;
export type SyntaxTheory = z.infer<typeof syntax>;
export type MorphologyTheory = z.infer<typeof morphology>;
export type Mode = TreeTheory['mode'];
export const theoryPatch = syntax.omit({mode:true,framework:true}).partial().extend({
  framework:z.enum([...syntaxFrameworks,...morphologyFrameworks]).optional(),
});
export const displaySchema = z.strictObject({
  indices:z.boolean(), arrows:z.boolean(), copies:z.boolean(), empty:z.boolean(),
  unary:z.boolean(), intermediate:z.boolean(), heads:z.boolean(), prime:z.enum(['ascii','prime']),
});
export type TreeDisplay = z.infer<typeof displaySchema>;
export const initialDisplay: TreeDisplay = {
  indices:true, arrows:false, copies:true, empty:true, unary:true, intermediate:true, heads:false, prime:'prime',
};
const basic: SyntaxTheory = {
  mode:'syntax',framework:'traditional',dp:false,nullD:false,clause:'S',cp:'off',vpSubject:false,littleV:false,
  functional:[],movement:'trace',projection:'simple',branching:'nary',head:'auto',
};
const intro: SyntaxTheory = {...basic,cp:'embedded'};
const xbar: SyntaxTheory = {...intro,framework:'xbar',clause:'TP',projection:'full',branching:'binary'};
const dp: SyntaxTheory = {...xbar,dp:true,nullD:true};
export const theoryPresets = {
  basic, intro, xbar, 'xbar-dp':dp, 'xbar-full':{...dp,cp:'root'},
  gb:{...xbar,framework:'gb',clause:'IP',cp:'root',vpSubject:true},
  minimalist:{...dp,framework:'minimalist',cp:'root',littleV:true,vpSubject:true,projection:'bare',movement:'copy'},
  traditional:{mode:'morphology',framework:'morpheme'},
  distributed:{mode:'morphology',framework:'distributed'},
} satisfies Record<string,TreeTheory>;
export type Preset = keyof typeof theoryPresets;
export const presetNames = Object.keys(theoryPresets) as Preset[];
export function frameworkDefaults(current:SyntaxTheory, framework:SyntaxTheory['framework']):SyntaxTheory {
  if (current.framework === framework) return current;
  const preset = theoryPresets[framework === 'traditional' ? 'basic' : framework];
  return {...preset,head:current.head,heads:current.heads,functional:current.functional,
    ...(framework==='xbar' && current.dp && {dp:true,nullD:current.nullD})};
}
export function presetOf(theory: TreeTheory) {
  return presetNames.find(id => {
    const preset = theoryPresets[id];
    return (Object.keys(theory) as (keyof TreeTheory)[]).every(key => JSON.stringify(theory[key]) === JSON.stringify(preset[key]));
  });
}
export function theoryConflict(config: TreeTheory) {
  if (config.mode !== 'syntax') return;
  if (config.projection === 'bare' && config.framework === 'xbar') return 'X-bar ↔ Bare Phrase Structure';
  if (config.projection !== 'simple' && config.branching !== 'binary') return config.projection === 'bare' ? 'Bare Phrase Structure → Binary' : 'X′ → Binary';
  if (config.nullD && !config.dp) return '∅D → DP';
  if (config.vpSubject && config.clause === 'S') return 'VP-internal subject → IP / TP';
}
export function inferTheory(tree: TreeDiagram): TreeTheory {
  if (tree.analysis?.theory) return tree.analysis.theory;
  if (tree.analysis?.mode === 'morphology') return theoryPresets.traditional;
  const labels = new Set(tree.nodes.filter(node => node.children.length).map(node => node.label.split('|')[0]));
  const bar = tree.form === 'xbar' || [...labels].some(label => /^[A-Za-z]+['′]$/u.test(label));
  const bare = tree.form === 'bare';
  const root = tree.nodes.find(n => n.id === tree.root)?.label;
  return {...(bar ? xbar : basic), ...(bare && {framework:'minimalist',projection:'bare',branching:'binary'}),
    dp:labels.has('DP'), littleV:labels.has('vP'), clause:labels.has('IP') ? 'IP' : labels.has('TP') || bar ? 'TP' : 'S',
    cp:root === 'CP' ? 'root' : labels.has('CP') || labels.has('SBAR') ? 'embedded' : 'off',
    functional:projections.filter(tag => labels.has(tag)), movement:tree.nodes.some(n => /^⟨.+⟩[₀-₉]+$/u.test(n.label)) ? 'copy' : 'trace',
  };
}
export function configureTheory(current: TreeTheory, preset?: Preset, patch: z.infer<typeof theoryPatch> = {}): TreeTheory {
  const base = preset ? theoryPresets[preset] : current.mode==='syntax' && patch.framework && syntaxFrameworks.some(id=>id===patch.framework)
    ? frameworkDefaults(current,patch.framework as SyntaxTheory['framework']) : current;
  if (!base || base.mode !== current.mode) throw Error('TREE_MODE');
  const next = {...base,...theoryPatch.parse(patch)};
  if (next.mode === 'syntax') {
    if (patch.dp === false && patch.nullD === undefined) next.nullD = false;
    if (patch.framework === 'xbar' && !patch.projection) next.projection = 'full';
    if (next.projection !== 'simple' && !patch.branching) next.branching = 'binary';
    if (patch.vpSubject && !patch.clause && next.clause === 'S') next.clause = 'TP';
    if (patch.clause === 'S' && patch.vpSubject === undefined) next.vpSubject = false;
  }
  const parsed = theorySchema.parse(next);
  if (theoryConflict(parsed)) throw Error('TREE_RULE');
  return parsed;
}

export function headDirection(config: SyntaxTheory, phrase: string, language: string) {
  const local = config.heads?.[phrase as keyof NonNullable<SyntaxTheory['heads']>];
  if (local) return local;
  if (config.head !== 'auto') return config.head;
  const base = language.split('-')[0];
  if (['ja','ko','tr'].includes(base) || ['hi','ur','fa'].includes(base) && ['VP','TP','IP'].includes(phrase)) return 'final';
  if (['en','fr','es','it','pt','id'].includes(base) || base === 'zh' && ['VP','PP'].includes(phrase)) return 'initial';
}
