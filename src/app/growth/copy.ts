import { messages } from '../../locales';
import { isBuiltin } from '../../growth/catalogue';
import type { Work } from '../../growth/work';
import { JsonSyntaxError, WorkError } from '../../growth/work';
import { stageInfo, type Growth } from '../../growth/progress';
import type { Appearance } from '../../growth/appearance';
import type { Locale } from '../../shared/locale';

export const growthCopy = messages('growth');
export type Copy = typeof growthCopy.en;
export function workName(work:Work,t:Copy) {
  return isBuiltin(work.id)?t.names[work.id]:work.name;
}
export function stageName(work:Work,i:number,t:Copy) {
  return isBuiltin(work.id)?t.steps[work.id][i]:work.stages[i].name;
}
export function localWork(work:Work,t:Copy):Work {
  return {...work,name:workName(work,t),stages:work.stages.map((stage,i)=>({...stage,name:stageName(work,i,t)}))};
}
// Only the stem of the default fern inherits the live brand colour. Resolve
// it before copying so a portable work does not depend on the site's CSS.
export function workColors(work:Work,look:Appearance,brand?:string) {
  return Object.fromEntries(Object.entries(work.colors).map(([id,color])=>[id,
    look.colors?.[id]??(brand && work.id==='boston-fern' && id==='stem'?brand:color)]));
}
export function progressText(work:Work,state:Growth,t:Copy) {
  const {index,next,fraction}=stageInfo(work,state);
  if(work.stages.length===1)return {title:t.static,upcoming:'',fraction:0};
  const seasons=t.seasons;
  const season=state.season%seasons.length;
  return {
    title:state.season?seasons[(season+seasons.length-1)%seasons.length]:stageName(work,index,t),
    upcoming:next?stageName(work,index+1,t):seasons[season],fraction,
  };
}
export function problem(e: unknown,locale:Locale) {
  if(e instanceof JsonSyntaxError){
    const t=messages('growth',e.location)[locale];
    return e.location?t.invalidJson+' · '+t.location:t.invalidJson;
  }
  return e instanceof WorkError ? e.field+' · '+growthCopy[locale].errors[e.code] : messages('app')[locale].saveError;
}
