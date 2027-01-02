import { liveQuery } from 'dexie';
import { useEffect, useMemo, useState } from 'react';
import { readGarden, type Garden } from '../../data/garden';
import { readLookupCount } from '../../data/lookupHistory';
import { fernActivity, type ActivityEntry } from '../../data/progress';
import { isBuiltin } from '../../growth/catalogue';
import { loadBuiltin } from '../../growth/library';
import { growthFor } from '../../growth/progress';
import type { Locale } from '../../shared/locale';
import { SettingsHeading } from '../SettingsNavigation';
import { copy } from '../i18n';
import { growthCopy } from './copy';
import Studio, { type ReplaceCheck } from './Studio';

type Props = {profileId:string;locale:Locale;entries:()=>ActivityEntry[];onApply:(keyboard:boolean)=>void;canReplace:ReplaceCheck;profileChanged:boolean};

// Keep the visit's initial artwork revision. Resolve cross-tab edits on save while learning
// data stays live.
export function GrowthSettings({profileId,locale,entries,onApply,canReplace,profileChanged}:Props){
  const [initial,setInitial]=useState<Garden>();
  const [lookups,setLookups]=useState<number>();
  const [failed,setFailed]=useState(false);
  const [attempt,retry]=useState(0);
  const activity=useMemo(()=>fernActivity(entries()),[entries]);
  const state=useMemo(()=>growthFor(activity,lookups??0),[activity,lookups]);
  useEffect(()=>{
    let current=true;
    const observer=liveQuery(()=>readLookupCount(profileId)).subscribe({
      next(count){setLookups(count);},error(){if(current)setFailed(true);},
    });
    void readGarden(profileId).then(async library=>{
      if(isBuiltin(library.selected))await loadBuiltin(library.selected);
      if(current)setInitial(library);
    }).catch(()=>{if(current)setFailed(true);});
    return ()=>{current=false;observer.unsubscribe();};
  },[profileId,attempt]);
  const t=growthCopy[locale];
  if(!initial || lookups===undefined)return failed ? <section className="settings-page">
    <SettingsHeading locale={locale} title={t.setting}/>
    <p className="error" role="alert">{t.errors.damaged}{' '}
      <button type="button" onClick={()=>{setFailed(false);retry(n=>n+1);}}>{copy[locale].retry}</button>
    </p>
  </section> : <p className="sr-only" role="status">{copy[locale].loadingPage}</p>;
  return <Studio initial={initial} profileId={profileId} locale={locale} state={state} onApply={onApply} readFailed={failed} canReplace={canReplace} profileChanged={profileChanged}/>;
}

