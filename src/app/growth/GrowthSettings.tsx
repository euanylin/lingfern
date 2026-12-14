import { liveQuery } from 'dexie';
import { useEffect, useMemo, useState } from 'react';
import { readGarden, type Garden } from '../../data/garden';
import { readLookupHistory } from '../../data/lookupHistory';
import { fernActivity, type ProgressEntry } from '../../data/progress';
import { isBuiltin } from '../../growth/catalogue';
import { loadBuiltin } from '../../growth/library';
import { growthFor } from '../../growth/progress';
import type { Locale } from '../../shared/locale';
import { SettingsHeading } from '../SettingsNavigation';
import { copy } from '../i18n';
import { growthCopy } from './copy';
import Studio from './Studio';

type Props = {profileId:string;locale:Locale;entries:()=>ProgressEntry[];onApply:(keyboard:boolean)=>void};

// A visit owns one immutable starting revision. Only the learning data is live.
// New artwork from another tab is resolved at commit, never over an open draft.
export function GrowthSettings({profileId,locale,entries,onApply}:Props){
  const [initial,setInitial]=useState<Garden>();
  const [lookups,setLookups]=useState<number>();
  const [failed,setFailed]=useState(false);
  const [attempt,retry]=useState(0);
  const activity=useMemo(()=>fernActivity(entries()),[entries]);
  const state=useMemo(()=>growthFor(activity,lookups??0),[activity,lookups]);
  useEffect(()=>{
    let current=true;
    const observer=liveQuery(()=>readLookupHistory(profileId)).subscribe({
      next(items){setLookups(items.length);},error(){if(current)setFailed(true);},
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
  return <Studio initial={initial} profileId={profileId} locale={locale} state={state} onApply={onApply} readFailed={failed}/>;
}

