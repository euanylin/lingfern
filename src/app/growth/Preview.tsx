import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { messages } from '../../locales';
import { SettingsPicker } from '../SettingsPicker';
import { PlaybackIcon } from '../PlaybackIcon';
import { RefreshIcon } from '../RefreshIcon';
import { previewAt, stageInfo, type Growth } from '../../growth/progress';
import { capabilities } from '../../growth/work';
import type { Appearance } from '../../growth/appearance';
import type { Prepared } from '../../growth/assets';
import type { Locale } from '../../shared/locale';
import { growthCopy, progressText, stageName, workName } from './copy';
import { Artwork } from './Artwork';

export function useReduced() {
  const [value,set]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(()=>{
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    const update=()=>set(media.matches);
    media.addEventListener('change',update);
    return ()=>media.removeEventListener('change',update);
  },[]);
  return value;
}

export function rangeStyle(value:number,max:number){
  return {'--growth-fraction':Math.max(0,Math.min(1,value/max))} as CSSProperties;
}

// Nine equally spaced intervals. Use the same mapping for automatic
// playback, the range and the stage picker, with no change to learning units.
const end=1.8, msPerUnit=8000;
const position=(time:number)=>time>1?1+(time-1)*.8:time;
const timeAt=(value:number)=>value>1?1+(value-1)*1.25:value;
export type Draft = {prepared: Prepared; look: Appearance; brand?: string};
export const Preview=memo(function Preview({draft,state,locale,reducedMotion}: {draft:Draft;state:Growth;locale:Locale;reducedMotion:boolean}) {
  const {prepared,look}=draft,{work}=prepared;
  const t=growthCopy[locale],name=workName(work,t).trim()||t.untitled;
  const reduced=reducedMotion || look.intensity===0;
  const [value,set]=useState<number>(),[play,setPlay]=useState(false);
  const elapsed=useRef(0);
  const info=useMemo(()=>capabilities(work),[work]);
  const frame=useMemo(()=>value===undefined || !info.growth?state:previewAt(value),[state,value,info.growth]);
  const {title}=progressText(work,frame,t);
  const step=stageInfo(work,frame);
  const percent=Math.floor(frame.progress*100+1e-7)+'%';
  const point=position(frame.time);
  const seasons=useMemo(()=>t.seasons.map((label,i)=>({value:String(1+(i+1)/t.seasons.length),label})),[t]);
  const choices=useMemo(()=>[...work.stages.map(({at},i)=>({value:String(at),label:stageName(work,i,t)})),...seasons],[work,t,seasons]);
  const active=frame.season?seasons[(frame.season-1)%seasons.length].value:String(step.stage.at);
  function seek(time?:number){setPlay(false);set(time);}
  useEffect(()=>{if(reduced || !info.growth)setPlay(false);},[reduced,info.growth]);
  // Artwork owns the only frame clock. Pausing or leaving the viewport
  // suspends both the subject and this timeline, including the four seasons.
  const advance=useCallback((dt:number)=>{
    // Sample the final crossing before stopping, so winter gets the same
    // full gesture as earlier seasons and any delayed motion can settle.
    if(elapsed.current>=end*msPerUnit){setPlay(false);return;}
    elapsed.current=Math.min(end*msPerUnit,elapsed.current+dt);
    set(timeAt(elapsed.current/msPerUnit));
  },[]);
  return <section className="growth-preview" data-picker-head="" aria-label={t.preview} aria-description={t.results}>
    <div className="growth-preview-picture">
      <Artwork key={work.id} reducedMotion={reducedMotion} prepared={prepared} state={frame} look={look} label={info.tap && !reduced?t.interaction+' · '+name:name} interactive={info.tap} advance={play && info.growth && !reduced?advance:undefined}/>
    </div>
    <div className="growth-preview-body">
      <h3 className="growth-title" title={name}><bdi>{name}</bdi></h3>
      {info.growth?<>
        <div className="growth-slider">
          {!reduced && <button type="button" className="growth-icon" aria-label={play?messages('app')[locale].pause:t.play} onClick={()=>{
            if(!play){
              const start=value!==undefined && value<2?value:0;
              elapsed.current=position(start)*msPerUnit;
              set(start);
            }
            setPlay(!play);
          }}>
            <PlaybackIcon state={play?'pause':'play'}/>
          </button>}
          <input className="growth-range" style={rangeStyle(point,end)} aria-label={t.preview} aria-valuetext={frame.time>1?title:title+' · '+percent} type="range" min="0" max={end} step=".001" value={point} onChange={e=>seek(timeAt(e.target.valueAsNumber))}/>
          <button type="button" className="growth-icon" aria-label={t.current} title={t.current} disabled={value===undefined} onClick={()=>seek()}>
            <RefreshIcon/>
          </button>
        </div>
        <div className="growth-stage">
          <SettingsPicker floating label={t.stages} value={active} display={title}
            options={choices}
            onOpen={()=>setPlay(false)} onChange={key=>seek(Number(key))}/>
        </div>
      </>:name!==t.static && <span className="muted">{t.static}</span>}
    </div>
  </section>;
});
