import type { TreeAnalyzers } from '../treeAnalyzers';
import { localWords } from './words';

const latin=/^[\p{Script=Latin}\p{M}'’-]{1,64}$/u;

// Leave syntax unregistered. Keep each dynamic import independent so an
// explicit language selection never has to load the other dictionaries.
export const italian:TreeAnalyzers=localWords(latin,()=>import('../../shared/morphology-it'));
export const spanish:TreeAnalyzers=localWords(latin,()=>import('../../shared/morphology-es'));
export const portuguese:TreeAnalyzers=localWords(latin,()=>import('../../shared/morphology-pt'));

export async function romanceOrder(source:string,hint?:string,written=false) {
  try {
    const {dictionaryOrder}=await import('../../shared/morphology-profiles');
    return dictionaryOrder(source,hint,written);
  } catch (cause) {
    throw Error('MORPH_DATA',{cause});
  }
}
