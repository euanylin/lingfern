import { liveQuery } from 'dexie';
import { useMemo, useState, useSyncExternalStore } from 'react';
import { messages } from '../locales';
import { readLookupCount } from '../data/lookupHistory';
import { fernActivity, type ActivityEntry } from '../data/progress';
import { activeGarden, emptyGarden, type Garden } from '../data/garden';
import { isBuiltin } from '../growth/catalogue';
import { growthFor } from '../growth/progress';
import { cached, defaultArt, loadBuiltin } from '../growth/library';
import { Artwork } from './growth/Artwork';
import { growthCopy, progressText, workName } from './growth/copy';
import type { Locale } from '../shared/locale';

async function selection(id:string) {
  const garden=await activeGarden(id);
  if(isBuiltin(garden.selected))await loadBuiltin(garden.selected);
  return garden;
}
// Share the first live result with the mounted view, including changes during navigation.
type Snapshot={lookups:number;failed:boolean;garden:Garden};
function createPreview(profileId:string) {
  let snapshot:Snapshot={lookups:0,failed:false,garden:emptyGarden()};
  const listeners=new Set<()=>void>(), stops:(()=>void)[]=[];
  let ready:Promise<void>|undefined;
  function watch<T>(read:()=>Promise<T>, result:(value:T)=>Partial<Snapshot>, failure:()=>Partial<Snapshot>) {
    return new Promise<void>(resolve=>{
      const update=(values:Partial<Snapshot>)=>{
        snapshot={...snapshot,...values};
        resolve();
        for(const notify of listeners)notify();
      };
      const subscription=liveQuery(read).subscribe({
        next(value){update(result(value));},
        error(){update(failure());},
      });
      stops.push(()=>{subscription.unsubscribe();resolve();});
    });
  }
  function subscribe(notify:()=>void) {
    listeners.add(notify);
    ready??=Promise.all([
      watch(()=>readLookupCount(profileId),lookups=>({lookups,failed:false}),()=>({failed:true})),
      watch(()=>selection(profileId),garden=>({garden}),()=>({garden:{...snapshot.garden,damaged:true}})),
    ]).then(()=>{});
    return ()=>{
      listeners.delete(notify);
      if(listeners.size)return;
      for(const stop of stops.splice(0))stop();
      ready=undefined;
    };
  }
  return {profileId,subscribe,current:()=>snapshot,preload(signal?:AbortSignal) {
    const release=subscribe(()=>{});
    if(!signal)return ready!.finally(release);
    signal.addEventListener('abort',release,{once:true});
    return ready;
  }};
}

// A decoded custom work can be large. Keep only the current profile's preview.
let initial:ReturnType<typeof createPreview>|undefined;
function previewFor(profileId:string) {
  if(initial?.profileId!==profileId)initial=createPreview(profileId);
  return initial;
}
export function preloadTodayArt(profileId:string, signal?:AbortSignal) {
  if(!signal?.aborted)return previewFor(profileId).preload(signal);
}

type FernProps={profileId:string;entries:ActivityEntry[];locale:Locale};
export function Fern({profileId,entries,locale}:FernProps) {
  const [preview]=useState(()=>previewFor(profileId));
  const {lookups,failed,garden}=useSyncExternalStore(preview.subscribe,preview.current,preview.current);
  const {reading,listening,activity}=useMemo(()=>({
    reading:new Set(entries.filter(e=>!e.skipActivity && e.session.lesson.skill==='reading').map(e=>e.session.id)).size,
    listening:new Set(entries.filter(e=>!e.skipActivity && e.session.lesson.skill==='listening').map(e=>e.session.id)).size,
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
