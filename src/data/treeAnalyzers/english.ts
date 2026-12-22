import type { TreeAnalyzers } from '../treeAnalyzers';
import type { EnglishParser } from '../../shared/tree';
import { offlineGroupReady } from '../offline';
import { localWords } from './words';

export const english:TreeAnalyzers = {
  async syntax(worker, _signal, options) {
    const {createTreeParser} = await import('../treeParser');
    const parser = createTreeParser((input,signal)=>worker.run('model',input,signal), options);
    return {
      dispose:parser.dispose,
      async analyze({source,form,signal}) {
        let preferredParser: EnglishParser | undefined;
        const parsed = await parser.parseWithReadings(source,signal,form, choice => { preferredParser = choice; });
        if (parsed) return { ...parsed, preferredParser };
        signal.throwIfAborted();
        const dictionary = navigator.onLine || await offlineGroupReady('dictionary').catch(()=>false);
        const result = await worker.run('draw',{source,form,dictionary},signal);
        return { ...result, parser:'rules', preferredParser };
      },
    };
  },
  defaultForWords:true,
  ...localWords(/^[a-z'’-]+$/i,async()=>{
    const {analyzeEnglishWord,englishEvidence}=await import('../../shared/morphology-en');
    return {analyze:analyzeEnglishWord,recognizes:englishEvidence};
  }),
};
