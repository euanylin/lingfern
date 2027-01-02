import { localWords } from './words';

export const german=localWords(/^[a-zäöüß\p{M}]{1,64}$/iu,()=>import('../../shared/morphology-de').then(m=>m.picker));
export const russian=localWords(/^[а-яё\p{M}]{1,64}$/iu,()=>import('../../shared/morphology-ru'));
export const polish=localWords(/^[a-ząćęłńóśźż\p{M}]{1,64}$/iu,()=>import('../../shared/morphology-pl'));
export const hungarian=localWords(/^[a-záéíóöőúüű\p{M}]{1,64}$/iu,()=>import('../../shared/morphology-hu'));
export const finnish=localWords(/^[a-zåäöšž\p{M}]{1,64}$/iu,()=>import('../../shared/morphology-fi'));

export async function paradigmOrder(source:string,hint?:string,written=false){
  const letters=written?source.replace(/[+\s⟨⟩-]/gu,''):source.trim();
  if(/^[а-яё\p{M}]{1,64}$/iu.test(letters))return ['ru'];
  if(!/^[\p{Script=Latin}\p{M}]{1,64}$/u.test(letters))return [];
  try {
    const module=await import('../../shared/morphology-paradigm-profiles');
    return module.paradigmOrder(source,hint,written);
  }catch(cause){throw Error('MORPH_DATA',{cause})}
}
