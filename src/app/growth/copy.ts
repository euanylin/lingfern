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
// Resolve the default fern stem's brand colour before export to remove its CSS dependency.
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
export type WorkProblem =
  | {kind:'json';location:JsonSyntaxError['location']}
  | {kind:'work';field:string;code:WorkError['code']}
  | {kind:'save'};

export function describeProblem(e:unknown):WorkProblem {
  if(e instanceof JsonSyntaxError)return {kind:'json',location:e.location};
  if(e instanceof WorkError)return {kind:'work',field:e.field,code:e.code};
  return {kind:'save'};
}
export function formatProblem(issue:WorkProblem,locale:Locale) {
  if(issue.kind==='json'){
    const t=messages('growth',issue.location)[locale];
    return issue.location?t.invalidJson+' · '+t.location:t.invalidJson;
  }
  return issue.kind==='work' ? issue.field+' · '+growthCopy[locale].errors[issue.code] : messages('app')[locale].saveError;
}
