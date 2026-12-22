import data from '../../content/morphology-th.json';
import {compoundLanguage} from './morphology-compounds';
import type {WordOptions} from './morphology-engine';
import {alphabets} from './morphology-routes';

const thai=compoundLanguage('th',data);
export const {recognizes}=thai;
export function analyze(input:string,options?:WordOptions){
  // U+0E46 is a modifier letter. In an ordinary word it needs a base,
  // even though the shared Unicode letter check accepts the mark alone.
  const word=input.trim();
  if(word.includes('ๆ')&&!/^[[(]|[+→]|->/u.test(word)&&!alphabets.th.test(word))throw Error('MORPH_INPUT');
  return thai.analyze(input,options);
}
