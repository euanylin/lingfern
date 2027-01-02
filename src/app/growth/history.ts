import type { HistoryBoundaries } from '../api/request';

export const historyScope=(work:string,chat?:string)=>'growth/'+work+'/'+(chat??'');

// Copies retain the recipient cutoff. Undo can shorten the source conversation independently.
export function inheritHistory(boundaries:HistoryBoundaries,source:string,target:string,chat?:string) {
  if(!chat || source===target)return;
  const prior=boundaries.get(historyScope(source,chat));
  if(prior)boundaries.set(historyScope(target,chat),{...prior});
}
