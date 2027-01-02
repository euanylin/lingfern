import type { ProjectedTree } from '../shared/tree';
import { treeDiagramSchema, type Analysis, type TreeDiagram, type TreeForm } from '../shared/tree-diagram';
import { dependencyIssue, checkLocalSyntax, matchesWordForm } from '../shared/tree-validation';
import type { createTreeAnalysis } from './treeAnalysis';
import { english } from './treeAnalyzers/english';
import type { TreeEngineOptions } from './treeEngines';
import { french } from './treeAnalyzers/french';
import { italian, portuguese, spanish } from './treeAnalyzers/romance';
import { finnish, german, hungarian, polish, russian } from './treeAnalyzers/paradigms';
import { turkish } from './treeAnalyzers/turkish';
import { dictionaries } from './treeAnalyzers/dictionaries';
import { indonesian, malay } from './treeAnalyzers/malindo';

type Input = { source:string; language:string; signal:AbortSignal };
export type SyntaxInput = Input & { form:TreeForm };
export type WordOptions = Pick<Analysis,'convention'|'context'|'pos'>;
export type WordInput = Input & WordOptions;
type AnalysisWorker = ReturnType<typeof createTreeAnalysis>;
type Engine<I,O> = {
  analyze:(input:I)=>Promise<O> | O;
  dispose?:(keep?:TreeForm)=>void;
};
type Loader<I,O> = (worker:AnalysisWorker, signal:AbortSignal, options?:TreeEngineOptions)=>Promise<Engine<I,O>>;
export type TreeAnalyzers = {
  syntax?:Loader<SyntaxInput,ProjectedTree>;
  forms?:readonly TreeForm[];
  morphology?:Loader<WordInput,TreeDiagram[]>;
  written?:(text:string,options:WordOptions & {language:string})=>Promise<TreeDiagram[] | undefined>;
  conventions?:readonly string[];
  recognizesWord?:(source:string,convention:string)=>Promise<boolean | 'inferred'>;
  defaultForWords?:boolean;
};

export const analyzers:ReadonlyMap<string,TreeAnalyzers> = new Map([
  ['en',english],
  ['fr',french],
  ['it',italian],
  ['es',spanish],
  ['pt',portuguese],
  ['de',german],
  ['ru',russian],
  ['pl',polish],
  ['hu',hungarian],
  ['fi',finnish],
  ['id',indonesian],
  ['ms',malay],
  ['tr',turkish],
  ...Object.entries(dictionaries),
]);
export const localTreeLanguages = [...analyzers.keys()];

// Resolve each capability separately. A regional word analyzer must not
// shadow a parent syntax analyzer, or a more general form of the same mode.
export function treeAnalyzers(language:string, form?:TreeForm, registry = analyzers, convention='standard') {
  const result:Pick<TreeAnalyzers,'syntax'|'morphology'|'written'> = {};
  const parts = language.split('-');
  while (parts.length) {
    const tag = parts.join('-');
    const key = registry.has(tag) ? tag : [...registry.keys()].find(code=>code.toLowerCase()===tag.toLowerCase());
    const entry = key && registry.get(key);
    if (entry) {
      if (form && entry.syntax && (!entry.forms || entry.forms.includes(form))) result.syntax ??= entry.syntax;
      if (!result.morphology && entry.morphology && (!entry.conventions || entry.conventions.includes(convention))) {
        result.morphology = entry.morphology;
        if (entry.written) result.written = entry.written;
      }
    }
    if ((!form || result.syntax) && result.morphology) break;
    parts.pop();
  }
  return result;
}

function createRunner<I extends Input,O>(worker:AnalysisWorker, options?:TreeEngineOptions) {
  let active:{load:Loader<I,O>; language:string; engine:Engine<I,O>} | undefined;
  const dispose = (keep?:TreeForm) => {
    active?.engine.dispose?.(keep);
    if (!keep) active = undefined;
  };
  async function run(load:Loader<I,O>, input:I) {
    const {signal,language} = input;
    signal.throwIfAborted();
    if (active?.load!==load || active.language!==language) {
      dispose();
      const engine = await load(worker,signal,options);
      if (signal.aborted) {
        engine.dispose?.();
        signal.throwIfAborted();
      }
      active = {load,language,engine};
    }
    const result = await active.engine.analyze(input);
    signal.throwIfAborted();
    return result;
  }
  return {run,dispose};
}

function checkedProjection(result:ProjectedTree, source:string, form:TreeForm) {
  const names = new Set<string>();
  const check = (tree:TreeDiagram, expected:TreeForm) => {
    const diagram = treeDiagramSchema.parse(tree);
    if (diagram.analysis?.mode==='morphology' || diagram.basis || diagram.phraseSource || (diagram.form ?? 'constituency')!==expected ||
        (diagram.kind==='dependency')!==(expected==='dependency')) throw Error('TREE_MODE');
    if (diagram.kind==='dependency' ? dependencyIssue(diagram) : diagram.nodes.some(node=>node.order!==undefined)) throw Error('TREE_RULE');
    checkLocalSyntax(diagram,source);
    return diagram;
  };
  const projection = ({diagram,basis}:ProjectedTree) => ({
    diagram:check(diagram,form), ...(basis && {basis:check(basis,'constituency')}),
  });
  const readings = result.readings?.map(({reading,...item})=>{
    if (!reading.trim() || reading.length>200 || names.has(reading)) throw Error('TREE_RULE');
    names.add(reading);
    return {...projection(item),reading};
  });
  return {...result,...projection(result),readings};
}

// Input hints use planning. Only run() loads engines, and only its absence signals unsupported
// input.
export function createTreeSession(worker:AnalysisWorker, registry = analyzers, options?:TreeEngineOptions) {
  const syntax = createRunner<SyntaxInput,ProjectedTree>(worker,options);
  const morphology = createRunner<WordInput,TreeDiagram[]>(worker);
  let current:AbortController | undefined;
  function begin(signal:AbortSignal) {
    signal.throwIfAborted();
    current?.abort();
    current = new AbortController();
    return AbortSignal.any([signal,current.signal]);
  }
  return {
    syntax(resolved:Required<Pick<Analysis,'language'|'autoLanguage'>>, source:string, form:TreeForm) {
      const load = treeAnalyzers(resolved.language,form,registry).syntax;
      const run = load && (async (caller:AbortSignal) => {
        const signal = begin(caller);
        morphology.dispose();
        const result = await syntax.run(load,{source,language:resolved.language,form,signal});
        return checkedProjection(result,source,form);
      });
      return {resolved,run};
    },
    async morphology(choice:string, source:string, options:WordOptions) {
      const {convention,pos,context} = options;
      const {wordLanguage} = await import('./treeAnalyzers');
      const resolved = await wordLanguage(choice,source,convention,registry,context);
      const load = treeAnalyzers(resolved.language,undefined,registry,convention).morphology;
      const run = load && (async (caller:AbortSignal) => {
        const signal = begin(caller);
        syntax.dispose();
        const trees = await morphology.run(load,{source,language:resolved.language,convention,pos,context,signal});
        if (!trees.length) throw Error('MORPH_INPUT');
        const original = source.trim();
        const language = resolved.language.split('-')[0].toLowerCase();
        const dictionary = Object.hasOwn(dictionaries,language);
        return trees.map(tree=>{
          if (tree.analysis && (tree.analysis.mode!=='morphology' || tree.analysis.original!==original)) throw Error('MORPH_INPUT');
          const diagram = treeDiagramSchema.parse({...tree,analysis:{
            ...tree.analysis,mode:'morphology',original,...resolved,convention,pos,context,
          }});
          const root = diagram.nodes.find(node=>node.id===diagram.root)!;
          // An internal space or half-space can be contrastive in a single
          // dictionary entry. The generic matcher deliberately folds spaces.
          if (root.morph?.form !== original) {
            if (dictionary && (root.morph?.form??root.label).normalize('NFC')!==original.normalize('NFC')) throw Error('MORPH_INPUT');
            if (!matchesWordForm(root,original)) throw Error('MORPH_INPUT');
          }
          return diagram;
        });
      });
      return {resolved,run};
    },
    dispose(keep?:TreeForm) {
      syntax.dispose(keep);
      if (!keep) {
        current?.abort();
        morphology.dispose();
      }
    },
  };
}
