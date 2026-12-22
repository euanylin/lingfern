import type { ProjectedTree } from '../shared/tree';
import { dependencyIssue } from '../shared/tree-conformance';
import { treeDiagramSchema, type Analysis, type TreeDiagram, type TreeForm } from '../shared/tree-diagram';
import { wordContextLanguage } from '../shared/morphology-context';
import { resolveLanguage } from '../shared/tree-language';
import { checkLocalSyntax, matchesWordForm } from '../shared/tree-validation';
import type { createTreeAnalysis } from './treeAnalysis';
import { english } from './treeAnalyzers/english';
import type { TreeEngineOptions } from './treeEngines';
import { french } from './treeAnalyzers/french';
import { italian, portuguese, romanceOrder, spanish } from './treeAnalyzers/romance';
import { finnish, german, hungarian, paradigmOrder, polish, russian } from './treeAnalyzers/paradigms';
import { turkish } from './treeAnalyzers/turkish';
import { turkishHint } from '../shared/morphology-tr-route';
import { latinOrder, nativeOrder, nearbyLanguage } from '../shared/morphology-routes';
import { dictionaries } from './treeAnalyzers/dictionaries';
import { indonesian, malay, malindoLanguage, malindoSegments, contextHint } from './treeAnalyzers/malindo';

type Input = { source:string; language:string; signal:AbortSignal };
export type SyntaxInput = Input & { form:TreeForm };
type WordOptions = Pick<Analysis,'convention'|'context'|'pos'>;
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

const analyzers:ReadonlyMap<string,TreeAnalyzers> = new Map([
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

export const writtenWord = (text:string) => /^[[(]|[+→]|->/u.test(text.trim());

export async function analyzeWrittenWord(text:string, options:WordOptions & {language:string}, registry = analyzers) {
  const {wordSample,readWrittenBrackets,analyzeMorphology} = await import('../shared/morphology-input');
  if (/^[[(]/.test(text.trim())) return readWrittenBrackets(text.trim(),options);
  const choice = options.language;
  if (choice === 'auto' && text.includes('+')) {
    const sample=text.replace(/[+\s⟨⟩-]/gu,'');
    const native=registry===analyzers?nativeOrder(sample,resolveLanguage('auto',sample).language,options.context):[];
    for(const code of native){
      const result=await dictionaries[code].written(text,options);
      if(result?.[0].analysis?.reading)return result;
    }
    if(native.length)return analyzeMorphology(text,options);
    // The literal join may not be a word in any language. Only accept a
    // reconstruction that respects every user-supplied boundary.
    const entries = registry===analyzers ? [english,french] :
      [...registry.values()].sort((a,b)=>Number(!!b.defaultForWords)-Number(!!a.defaultForWords));
    for (const entry of entries) {
      if (!entry.written || entry.conventions && !entry.conventions.includes(options.convention)) continue;
      const result = await entry.written(text,options);
      if (result?.[0].analysis?.reading) return result;
    }
    if (registry===analyzers && /^[\p{Script=Latin}\p{M}+'’\s⟨⟩-]+$/u.test(text)) {
      for(const code of await romanceOrder(text,undefined,true)) {
        const result=await analyzers.get(code)!.written!(text,options);
        if(result?.[0].analysis?.reading)return result;
      }
    }
    if(registry===analyzers)for(const code of await paradigmOrder(text,undefined,true)){
      const result=await analyzers.get(code)!.written!(text,options);
      if(result?.[0].analysis?.reading)return result;
    }
    if(registry===analyzers){
      const result=await malindoSegments(text,options);
      if(result)return result;
      const tr=await turkish.written(text,options);
      if(tr?.[0].analysis?.reading)return tr;
      for(const code of latinOrder(text,resolveLanguage('auto',sample).language,true)){
        const result=await dictionaries[code].written(text,options);
        if(result?.[0].analysis?.reading)return result;
      }
    }
    return analyzeMorphology(text,options);
  }
  const {language} = await wordLanguage(choice,wordSample(text),options.convention,registry,options.context);
  const {written} = treeAnalyzers(language,undefined,registry,options.convention);
  return await written?.(text,options) ?? analyzeMorphology(text,options);
}

export async function wordLanguage(choice:string, source:string, convention:string, registry = analyzers, context?:string) {
  const resolved = resolveLanguage(choice,source);
  if (!resolved.autoLanguage) return resolved;
  if(registry===analyzers){
    const hint=nearbyLanguage(source,context);
    if(hint && await dictionaries[hint].recognizesWord(source.normalize('NFC'),convention))return {...resolved,language:hint};
    const native=nativeOrder(source,resolved.language,context);
    if(native.length===1)return {...resolved,language:native[0]};
    for(const code of native)if(await dictionaries[code].recognizesWord(source.normalize('NFC'),convention))return {...resolved,language:code};
    if(native.length)return {...resolved,language:native[0]};
  }
  // Single Latin words often fall back to English. Protect known English
  // readings first, then allow another lexicon to disambiguate that fallback.
  const available = [...registry].filter(([,entry])=>entry.morphology && entry.recognizesWord &&
    (!entry.conventions || entry.conventions.includes(convention)));
  // Context may settle a homograph, but it cannot trigger a remote analysis.
  if (context && /\p{L}\s+\p{L}/u.test(context)) {
    const language = registry===analyzers ? await contextHint(source,context,wordContextLanguage(source,context))
      : resolveLanguage('auto',context).language;
    const hint = available.find(([code])=>code===language);
    if (hint && (registry!==analyzers || !Object.hasOwn(dictionaries,language)) &&
      await hint[1].recognizesWord!(source,convention) === true) return {...resolved,language};
  }
  const primary = available.find(([,entry])=>entry.defaultForWords);
  if (primary) {
    const evidence = await primary[1].recognizesWord!(source,convention);
    if (evidence === true) return {...resolved,language:primary[0]};
    if (evidence === 'inferred') resolved.language = primary[0];
    if (registry===analyzers) {
      // The existing English/French decision takes precedence over a
      // character profile. Do not allow a guessed language to mask a hit.
      if (await french.recognizesWord!(source,convention)) return {...resolved,language:'fr'};
      if (evidence==='inferred') return resolved;
      if (/^[\p{Script=Latin}\p{M}'’-]{1,64}$/u.test(source.trim())) for (const language of await romanceOrder(source,resolved.language)) {
        if (await analyzers.get(language)!.recognizesWord!(source,convention)) return {...resolved,language};
      }
      for (const language of await paradigmOrder(source,resolved.language)) {
        if (await analyzers.get(language)!.recognizesWord!(source,convention)) return {...resolved,language};
      }
      const language=await malindoLanguage(source,resolved.language);
      if(language)return {...resolved,language};
      if(turkishHint(source,resolved.language) && await turkish.recognizesWord(source,convention)){
        // Malay/Indonesian simplexes deliberately keep their former
        // fallback. Check them only on a competing ASCII Turkish hit.
        if(/^[a-z]+$/i.test(source.trim()) && (await indonesian.recognizesWord(source,convention) ||
          await malay.recognizesWord(source,convention)))return resolved;
        return {...resolved,language:'tr'};
      }
      for(const code of latinOrder(source,resolved.language)){
        if(!await dictionaries[code].recognizesWord(source.normalize('NFC'),convention))continue;
        // Unmarked single stems in the older dictionaries keep their
        // historical fallback, even when a new productive reading exists.
        if(/^[a-z]+$/i.test(source.trim()) && (await indonesian.recognizesWord(source,convention) ||
          await malay.recognizesWord(source,convention) || await turkish.recognizesWord(source,convention)))return resolved;
        return {...resolved,language:code};
      }
      return resolved;
    }
  }
  if (resolved.language!==primary?.[0] && treeAnalyzers(resolved.language,undefined,registry,convention).morphology) return resolved;
  // A dictionary can rescue an ambiguous single word. Do not choose between
  // conflicting dictionaries by registration order.
  let match:string | undefined;
  for (const [language,entry] of available) {
    if (entry.defaultForWords || !await entry.recognizesWord!(source,convention)) continue;
    if (match) return resolved;
    match = language;
  }
  return match ? {...resolved,language:match} : resolved;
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

// Planning is also used for the focused input hint. Only run() loads an
// engine. An absent run is the sole unsupported case; errors stay local.
export function createTreeAnalyzerSession(worker:AnalysisWorker, registry = analyzers, options?:TreeEngineOptions) {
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
    syntax(choice:string, source:string, form:TreeForm) {
      const resolved = resolveLanguage(choice,source);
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
      const resolved = await wordLanguage(choice,source,convention,registry,context);
      const load = treeAnalyzers(resolved.language,undefined,registry,convention).morphology;
      const run = load && (async (caller:AbortSignal) => {
        const signal = begin(caller);
        syntax.dispose();
        const trees = await morphology.run(load,{source,language:resolved.language,convention,pos,context,signal});
        if (!trees.length) throw Error('MORPH_INPUT');
        return trees.map(tree=>{
          const original = source.trim();
          if (tree.analysis && (tree.analysis.mode!=='morphology' || tree.analysis.original!==original)) throw Error('MORPH_INPUT');
          const diagram = treeDiagramSchema.parse({...tree,analysis:{
            ...tree.analysis,mode:'morphology',original,...resolved,convention,pos,context,
          }});
          const root = diagram.nodes.find(node=>node.id===diagram.root)!;
          // An internal space or half-space can be contrastive in a single
          // dictionary entry. The generic matcher deliberately folds spaces.
          const language=resolved.language.split('-')[0].toLowerCase();
          if (Object.hasOwn(dictionaries,language) &&
              (root.morph?.form??root.label).normalize('NFC')!==original.normalize('NFC')) throw Error('MORPH_INPUT');
          if (!matchesWordForm(root,original)) throw Error('MORPH_INPUT');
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
