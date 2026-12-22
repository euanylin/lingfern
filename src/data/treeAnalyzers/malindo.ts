import type { WordOptions } from '../../shared/morphology-engine';
import { localWords } from './words';

const alphabet=/^[a-z]+(?:-[a-z]+)*$/i;
async function dictionary(){
  try {return await import('../../shared/morphology-malindo')}
  catch(cause){throw Error('MORPH_DATA',{cause})}
}

export const indonesian=localWords(alphabet,async()=>(await dictionary()).id);
export const malay=localWords(alphabet,async()=>(await dictionary()).ms);

export async function contextHint(source:string,context:string,hint:string){
  if(hint!=='id' && hint!=='ms')return hint;
  return (await dictionary()).contextHint(source,context,hint);
}

export async function malindoLanguage(source:string,hint?:string) {
  const word=source.trim();
  if(word.length>64 || !alphabet.test(word))return;
  // All accepted complex paths have an affix, a hyphen or a partial
  // copy. Skip the pack for other unknown Latin words unless hinted.
  if(hint!=='id' && hint!=='ms' &&
    !/^(?:[bkmpst]e|di|pra|pasca|tak|tidak|([a-z])e\1)|-|(?:an|i|lah|kah|ku|mu|nya)$/i.test(word))return;
  return (await dictionary()).malindoLanguage(word,hint);
}

export async function malindoSegments(source:string,options:WordOptions) {
  if(!/^[a-z+\s-]+$/i.test(source))return;
  return (await dictionary()).malindoSegments(source,options);
}
