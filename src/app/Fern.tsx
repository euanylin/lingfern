import { liveQuery } from 'dexie';
import { useEffect, useMemo, useState } from 'react';
import { messages } from '../locales';
import { readLookupHistory } from '../data/lookupHistory';
import { fernActivity, type ProgressEntry } from '../data/progress';
import { activeGarden, emptyGarden, type Garden } from '../data/garden';
import { isBuiltin } from '../growth/catalogue';
import { growthFor } from '../growth/progress';
import { cached, defaultArt, loadBuiltin } from '../growth/library';
import { Artwork } from './growth/Artwork';
import { growthCopy, progressText, workName } from './growth/copy';
import type { Locale } from '../shared/locale';

// A decoded custom work can be large. Keep only the current profile's preview.
type Preview={profileId:string;count?:number;garden?:Garden;loading?:Promise<void>};
let initial:Preview|undefined;
function previewFor(profileId:string) {
  if(initial?.profileId!==profileId)initial={profileId};
  return initial;
}
async function selection(id:string) {
  const garden=await activeGarden(id);
  if(isBuiltin(garden.selected))await loadBuiltin(garden.selected);
  return garden;
}
// Preload the selected artwork and progress before Today's first paint.
export function preloadLookupCount(profileId:string) {
  const preview=previewFor(profileId);
  return preview.loading??=Promise.allSettled([
    readLookupHistory(profileId).then(rows=>{preview.count=rows.length;}),
    selection(profileId).then(garden=>{preview.garden=garden;}),
  ]).then(()=>{preview.loading=undefined;});
}

type FernProps={profileId:string;entries:ProgressEntry[];locale:Locale};
export function Fern({profileId,entries,locale}:FernProps) {
  const preview=initial?.profileId===profileId?initial:undefined;
  const [lookups,setLookups]=useState(()=>preview?.count??0);
  const [failed,setFailed]=useState(false);
  const [garden,setGarden]=useState(()=>preview?.garden??emptyGarden());
  useEffect(()=>{
    const snapshot=previewFor(profileId);
    const history=liveQuery(()=>readLookupHistory(profileId)).subscribe({
      next(rows){setLookups(rows.length);snapshot.count=rows.length;setFailed(false);},
      error(){setFailed(true);},
    });
    const works=liveQuery(()=>selection(profileId)).subscribe({
      next(value){setGarden(value);snapshot.garden=value;},
      error(){setGarden(previous=>({...previous,damaged:true}));},
    });
    return ()=>{history.unsubscribe();works.unsubscribe();};
  },[profileId]);
  const {reading,listening,activity}=useMemo(()=>({
    reading:new Set(entries.filter(e=>e.session.lesson.skill==='reading').map(e=>e.session.id)).size,
    listening:new Set(entries.filter(e=>e.session.lesson.skill==='listening').map(e=>e.session.id)).size,
    activity:fernActivity(entries),
  }),[entries]);
  const state=useMemo(()=>growthFor(activity,lookups),[activity,lookups]);
  const t=growthCopy[locale];
  const art=(isBuiltin(garden.selected)?cached(garden.selected):garden.works.get(garden.selected))??defaultArt;
  const name=workName(art.work,t), info=progressText(art.work,state,t);
  const description=messages('additional',{reading,listening,lookups,tests:activity.tests})[locale].activity;
  const look=garden.looks.get(art.work.id)??{};
  return <div className="today-growth">
    <Artwork key={art.work.id} profile={profileId} prepared={art} state={state} look={look}
      label={name+' · '+info.title+' · '+description} interactive={art.work.parts.some(p=>p.motion?.some(m=>m.trigger==='tap'))}/>
    {failed && <p role="alert" className="error">{messages('lookupHistory_lookupHistoryCopy')[locale].failed}</p>}
    {garden.damaged && <p className="muted" role="status">{t.errors.damaged}</p>}
  </div>;
}
