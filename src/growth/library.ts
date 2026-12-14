import { defaultId, isPlant, type Builtin } from './catalogue';
import { bostonFern } from './bostonFern';
import type { Prepared } from './assets';
import type { Work } from './work';

export const defaultArt: Prepared = {work:bostonFern(),resources:{}};
const art = new Map<Builtin,Prepared>([[defaultId,defaultArt]]);
export function cached(id:Builtin) {return art.get(id);}

const loading=new Map<Builtin,Promise<Prepared>>();
export function loadBuiltin(id:Builtin): Promise<Prepared> {
  const found=cached(id);
  if(found)return Promise.resolve(found);
  const pending=loading.get(id);
  if(pending)return pending;
  const request=prepareBuiltin(id).finally(()=>loading.delete(id));
  loading.set(id,request);
  return request;
}

async function prepareBuiltin(id:Builtin): Promise<Prepared> {
  let work:Work;
  if (id==='cat') work=(await import('./cat')).cat();
  else if(isPlant(id)) work=(await import('./plants')).plant(id);
  else work=(await import('./animals')).animal(id);
  const value={work,resources:{}};
  art.set(id,value);
  return value;
}
