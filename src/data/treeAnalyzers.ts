import type { TreeForm } from '../shared/tree-diagram';
import type { createTreeAnalysis } from './treeAnalysis';
import type { TreeEngineOptions } from './treeEngines';
import { analyzers, createTreeSession, treeAnalyzers, type WordOptions } from './treeSession';
import { english } from './treeAnalyzers/english';
import { french } from './treeAnalyzers/french';
import { romanceOrder } from './treeAnalyzers/romance';
import { paradigmOrder } from './treeAnalyzers/paradigms';
import { turkish } from './treeAnalyzers/turkish';
import { dictionaries } from './treeAnalyzers/dictionaries';
import { indonesian, malay, malindoLanguage, malindoSegments, contextHint } from './treeAnalyzers/malindo';
import { wordContextLanguage } from '../shared/morphology-context';
import { resolveLanguage } from '../shared/tree-language';
import { turkishHint } from '../shared/morphology-tr-route';
import { latinOrder, nativeOrder, nearbyLanguage } from '../shared/morphology-routes';

export { treeAnalyzers, localTreeLanguages, type SyntaxInput, type WordInput, type TreeAnalyzers } from './treeSession';
export { writtenWord } from '../shared/tree-notation';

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

// Synchronous language planning is also used by callers outside the editor.
export function createTreeAnalyzerSession(worker:ReturnType<typeof createTreeAnalysis>, registry = analyzers, options?:TreeEngineOptions) {
  const session = createTreeSession(worker,registry,options);
  return {
    ...session,
    syntax(choice:string, source:string, form:TreeForm) {
      return session.syntax(resolveLanguage(choice,source),source,form);
    },
  };
}
