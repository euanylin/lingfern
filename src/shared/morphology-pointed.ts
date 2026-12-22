import {combine,part,root,type Part} from './morphology-engine';

// Dictionary lookup may ignore vowel points. Surface realization and
// candidate filtering always use the actual letter and all of its marks.
export const bare=(word:string)=>word.replace(/\p{M}/gu,'');
export const clusters=(word:string)=>word.match(/\P{M}\p{M}*/gu)??[];
export function compatible(actual:string,spelling:string){
  if(!/\p{M}/u.test(actual))return true;
  const supplied=clusters(actual),expected=clusters(spelling);
  return supplied.length===expected.length && supplied.every((unit,i)=>
    unit[0]===expected[i][0] && [...unit.slice(1)].every(mark=>expected[i].includes(mark)));
}
export function patternTree(form:string,pos:string,radicals:string,pattern:string,lemma:string,local?:string):Part {
  const base=root(radicals,'Root',true);
  base.label=[...radicals].join('·');
  const template=part(pattern,{form:pattern,roles:'pattern'});
  return combine(form,{form,pos,operation:'root and pattern',features:local,note:lemma},
    base,template,'interleaves',pattern+' ↔ '+form,true);
}
