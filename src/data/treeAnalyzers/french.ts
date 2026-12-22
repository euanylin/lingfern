import type { TreeAnalyzers } from '../treeAnalyzers';
import { localWords } from './words';

export const french: TreeAnalyzers = localWords(/^[\p{Script=Latin}\p{M}'’-]{1,64}$/u,async()=>{
  const {analyzeFrenchWord,isFrenchWord}=await import('../../shared/morphology-fr');
  return {analyze:analyzeFrenchWord,recognizes:isFrenchWord};
});
