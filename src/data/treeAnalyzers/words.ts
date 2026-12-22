import type { WordOptions } from '../../shared/morphology-engine';
import type { TreeDiagram } from '../../shared/tree-diagram';
import type { TreeAnalyzers } from '../treeAnalyzers';

type LocalWords = {
  analyze:(text:string,options:WordOptions)=>TreeDiagram[];
  recognizes:(source:string,convention:string)=>boolean | 'inferred';
};

// Keep the dictionary, explicit construction and ordinary word paths on the
// same module. Reject unrelated scripts before loading a language pack.
export function localWords(alphabet:RegExp, load:()=>Promise<LocalWords>) {
  async function open() {
    try { return await load(); }
    catch (cause) { throw Error('MORPH_DATA',{cause}); }
  }
  return {
    async morphology() {
      const {analyze}=await open();
      return {analyze:({source,language,convention,pos,context})=>analyze(source,{language,convention,pos,context})};
    },
    async written(source,options) {
      if (options.language==='auto' && source.includes('+') && !alphabet.test(source.replace(/[+\s⟨⟩-]/gu,''))) return;
      return (await open()).analyze(source,options);
    },
    async recognizesWord(source,convention) {
      if (!alphabet.test(source.trim())) return false;
      return (await open()).recognizes(source,convention);
    },
  } satisfies TreeAnalyzers;
}
