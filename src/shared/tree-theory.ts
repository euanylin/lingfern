import { z } from 'zod';
import type { TreeDiagram, TreeForm } from './tree-diagram';
import { withoutIndex, writtenGapSuffix } from './tree-movement';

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
  lexical:z.literal(true).optional(),
  branching:z.enum(['binary','nary']), head:z.enum(['auto','initial','final']),
  heads:z.partialRecord(z.enum(['NP','DP','VP','PP','AP','AdvP','CP','TP','IP']),direction).optional(),
});
const morphology = z.strictObject({mode:z.literal('morphology'), framework:z.enum(morphologyFrameworks)});
export const theorySchema = z.discriminatedUnion('mode',[syntax,morphology]);
export type TreeTheory = z.infer<typeof theorySchema>;
export type SyntaxTheory = z.infer<typeof syntax>;
export type MorphologyTheory = z.infer<typeof morphology>;
export type Mode = TreeTheory['mode'];
export const theoryPatch = syntax.omit({mode:true,framework:true,lexical:true}).partial().extend({
  framework:z.enum([...syntaxFrameworks,...morphologyFrameworks]).optional(),
});
export const treeFontSizes = [12,14,16,18,20,24,36] as const;
export const treeStyleSchema = z.strictObject({
  color:z.boolean(), numbering:z.boolean(), triangles:z.boolean(), terminals:z.boolean(),
  align:z.enum(['top','leaves','bottom']), font:z.enum(['sans-serif','serif','monospace']),
  size:z.literal(treeFontSizes),
  spacing:z.number().int().min(75).max(150),
  highlight:z.boolean(), live:z.boolean(), phrases:z.boolean(),
});
export type TreeStyle = z.infer<typeof treeStyleSchema>;
export const defaultTreeStyle: TreeStyle = {
  color:false, numbering:false, triangles:false, terminals:true, align:'top', font:'sans-serif',
  size:16, spacing:100, highlight:true, live:false, phrases:false,
};
export const displaySchema = z.strictObject({
  indices:z.boolean(), arrows:z.boolean(), copies:z.boolean(), empty:z.boolean(),
  style:treeStyleSchema.optional(),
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
  bare:{...xbar,framework:'minimalist',projection:'bare',lexical:true},
  minimalist:{...dp,framework:'minimalist',cp:'root',littleV:true,vpSubject:true,projection:'bare',movement:'copy'},
  traditional:{mode:'morphology',framework:'morpheme'},
  distributed:{mode:'morphology',framework:'distributed'},
} satisfies Record<string,TreeTheory>;
export type Preset = keyof typeof theoryPresets;
export const presetNames = Object.keys(theoryPresets) as Preset[];
// The editor groups frameworks by the projection used by their built-in presets.
export const syntaxForms = {
  traditional:'constituency', xbar:'xbar', gb:'xbar', minimalist:'bare',
} as const satisfies Record<SyntaxTheory['framework'],TreeForm>;
const formProjections = {constituency:'simple',xbar:'full',bare:'bare'} as const;
export function fitsTreeForm(theory:TreeTheory, mode:Mode, form:TreeForm) {
  if (theory.mode !== mode) return false;
  if (theory.mode === 'morphology') return true;
  const view = form === 'tag' || form === 'cst' ? 'constituency' : form;
  const expected = syntaxForms[theory.framework];
  return expected === view && theory.projection === formProjections[expected];
}
export function formDefault(mode:Mode, form:TreeForm):Preset {
  if (mode === 'morphology') return 'traditional';
  return form === 'bare' ? 'bare' : form === 'xbar' ? 'xbar' : 'basic';
}
export function frameworkDefaults(current:SyntaxTheory, framework:SyntaxTheory['framework']):SyntaxTheory {
  if (current.framework === framework) return current;
  const preset = theoryPresets[framework === 'traditional' ? 'basic' : framework];
  return {...preset,head:current.head,heads:current.heads,functional:current.functional,
    ...(framework==='xbar' && current.dp && {dp:true,nullD:current.nullD})};
}
export function presetOf(theory: TreeTheory) {
  return presetNames.find(id => {
    const preset = theoryPresets[id];
    return (Object.keys({...preset,...theory}) as (keyof TreeTheory)[]).every(key => JSON.stringify(theory[key]) === JSON.stringify(preset[key]));
  });
}
export function theoryConflict(config: TreeTheory) {
  if (config.mode !== 'syntax') return;
  if (config.lexical && presetOf(config) !== 'bare') return 'Bare Phrase Structure';
  if (config.projection === 'bare' && config.framework === 'xbar') return 'X-bar ↔ Bare Phrase Structure';
  if (config.projection !== 'simple' && config.branching !== 'binary') return config.projection === 'bare' ? 'Bare Phrase Structure → Binary' : 'X′ → Binary';
  if (config.nullD && !config.dp) return '∅D → DP';
  if (config.vpSubject && config.clause === 'S') return 'VP-internal subject → IP / TP';
}
// The nearest explicit subtree setting applies until another boundary.
// A local DP, for example, cannot select DP for the rest of a PSG tree.
export function localTheories(tree:TreeDiagram) {
  const result=new Map<string,TreeTheory>();
  if (!tree.nodes.some(n=>n.localTheory)) return result;
  const byId=new Map(tree.nodes.map(n=>[n.id,n]));
  function visit(id:string, inherited?:TreeTheory) {
    const node=byId.get(id)!;
    const current=node.localTheory ?? inherited;
    if (current) result.set(id,current);
    for (const child of node.children) visit(child,current);
  }
  visit(tree.root);
  return result;
}
export function inferTheory(tree: TreeDiagram): TreeTheory {
  if (tree.analysis?.theory) return tree.analysis.theory;
  if (tree.analysis?.mode === 'morphology') return theoryPresets.traditional;
  // Lexical Merge labels are words, so category-based inference cannot recover this preset.
  if (tree.form === 'bare') return theoryPresets.bare;
  // A generated X-bar tree may have no CP, an embedded CP or a question CP
  // under the same preset. Only infer settings from labels for untyped input.
  if (tree.form === 'xbar' && (tree.basis || tree.nodes.length === 1)) return theoryPresets.xbar;
  const category = (label:string)=>withoutIndex(label).split('|')[0].replace(/(?:⁰|\^0|_[\da-z]+)$/u,'');
  const local=localTheories(tree);
  const labels = new Set(tree.nodes.filter(node => node.children.length && !local.has(node.id)).map(node => category(node.label)));
  const bar = tree.form === 'xbar' || [...labels].some(label => /^[A-Za-z]+['′]$/u.test(label));
  const root = category(tree.nodes.find(n => n.id === tree.root)?.label ?? '');
  return {...(bar ? xbar : basic),
    dp:labels.has('DP'), littleV:labels.has('vP'), clause:labels.has('IP') ? 'IP' : labels.has('TP') || bar && !labels.has('S') ? 'TP' : 'S',
    cp:root === 'CP' ? 'root' : labels.has('CP') ? 'embedded' : 'off',
    functional:projections.filter(tag => labels.has(tag)), movement:tree.nodes.some(n => !local.has(n.id) &&
      n.label.startsWith('⟨') && (/⟩[₀-₉]+$/u.test(n.label) || writtenGapSuffix(n.label))) ? 'copy' : 'trace',
  };
}
export function configureTheory(current: TreeTheory, preset?: Preset, patch: z.infer<typeof theoryPatch> = {}): TreeTheory {
  const base = preset ? theoryPresets[preset] : current.mode==='syntax' && patch.framework && syntaxFrameworks.some(id=>id===patch.framework)
    ? frameworkDefaults(current,patch.framework as SyntaxTheory['framework']) : current;
  if (!base || base.mode !== current.mode) throw Error('TREE_MODE');
  const next = {...base,...theoryPatch.parse(patch)};
  if (next.mode === 'syntax') {
    if (Object.keys(patch).length) delete next.lexical;
    if (patch.dp === false && patch.nullD === undefined) next.nullD = false;
    if (next.projection !== 'simple' && !patch.branching) next.branching = 'binary';
    if (patch.vpSubject && !patch.clause && next.clause === 'S') next.clause = 'TP';
    if (patch.clause === 'S' && patch.vpSubject === undefined) next.vpSubject = false;
  }
  const parsed = theorySchema.parse(next);
  if (parsed.mode === 'syntax' && parsed.projection !== formProjections[syntaxForms[parsed.framework]]) throw Error('TREE_RULE');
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

// For an existing TP/IP complement with an overt subject. The automatic
// English analysis permits a bare finite complement without overt C.
export function needsEmbeddedCP(config:SyntaxTheory, language:string, tense:string) {
  if (config.cp==='off' || tense==='inf') return false;
  return language.split('-')[0]!=='en' || config.cp==='root' && tense!=='to';
}
