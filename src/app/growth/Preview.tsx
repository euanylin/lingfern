import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { messages } from '../../locales';
import { SettingsPicker } from '../SettingsPicker';
import { RangeInput } from '../RangeInput';
import { PlaybackIcon } from '../PlaybackIcon';
import { RefreshIcon } from '../RefreshIcon';
import { previewAt, stageInfo, type Growth } from '../../growth/progress';
import { capabilities } from '../../growth/work';
import type { Appearance } from '../../growth/appearance';
import type { Prepared } from '../../growth/assets';
import type { Locale } from '../../shared/locale';
import { growthCopy, progressText, stageName, workName } from './copy';
import { Artwork, type PreviewFrame } from './Artwork';
import { seasonLayers } from './Seasons';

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

// Nine equally spaced intervals. Use the same mapping for automatic
// playback, the range and the stage picker, with no change to learning units.
const end=1.8, msPerUnit=8000;
const position=(time:number)=>time>1?1+(time-1)*.8:time;
const timeAt=(value:number)=>value>1?1+(value-1)*1.25:value;
// Time holds the last fully grown body. The slider still shows which season
// is active in subsequent cycles, without inventing any new learning units.
export function timelinePosition(frame:Growth){
  if(frame.season<=4)return position(frame.time);
  const current=1+(frame.season-1)%4;
  return Math.min(end,1+(current+frame.fraction)*.2);
}

export function inspectFrame(value:number,current:Growth){
  const frame=previewAt(value);
  return current.season>=4 && value>1 ? {...frame,time:2} : frame;
}
// A menu choice travels through the same poses as the slider. This runs
// on Artwork's clock, so a hidden preview or a suspended tab loses no time.
export function stageTransition(from:PreviewFrame,to:Growth,done:()=>void){
  let elapsed=0;
  const season=(q:Growth)=>q.season?1+(q.season-1)%4+q.fraction:q.fraction;
  const start=season(from),end=season(to);
  const source=from.sky??seasonLayers(start),target=seasonLayers(end);
  const mature=from.time===2 && to.time===2;
  // On later years the fully grown body stays put. Take the shortest path
  // across the weather cycle, including winter back to spring.
  const span=mature?((end-start)%4+6)%4-2:end-start;
  const distance=mature?Math.abs(span)*.25:Math.abs(to.time-from.time);
  const duration=245+390*distance;
  return (dt:number):PreviewFrame=>{
    if(elapsed>=duration)return to;
    elapsed+=dt;
    if(elapsed>=duration){done();return to;}
    if(!elapsed)return from;
    const t=elapsed/duration,f=t*t*(3-2*t);
    const time=from.time+(to.time-from.time)*f;
    const frame=previewAt(time);
    // Grow through the intermediate poses, but crossfade only the two
    // chosen skies. Delay the first petals until the body is mature.
    if(time<=1)return {...frame,sky:[0,0,0,0]};
    const mix=from.time<=1?(time-1)/(to.time-1):
      to.time<=1?1-(time-1)/(from.time-1):f;
    const phase=start+(end-start)*mix;
    return {...frame,season:Math.floor(phase),fraction:phase%1,
      sky:source.map((a,i)=>a+(target[i]-a)*mix)};
  };
}
const percentAt=(frame:Growth)=>Math.floor(frame.progress*100+1e-7);
export type Draft = {prepared: Prepared; look: Appearance; brand?: string};
export const Preview=memo(function Preview({draft,state,locale,reducedMotion}: {draft:Draft;state:Growth;locale:Locale;reducedMotion:boolean}) {
  const {prepared,look}=draft,{work}=prepared;
  const t=growthCopy[locale],name=workName(work,t).trim()||t.untitled;
  const reduced=reducedMotion || look.intensity===0;
  const [value,set]=useState<number>(),[play,setPlay]=useState(false);
  const elapsed=useRef(0),range=useRef<HTMLInputElement>(null);
  const info=useMemo(()=>capabilities(work),[work]);
  const [replay,setReplay]=useState(false);
  const frame=useMemo(()=>value===undefined || !info.growth?state:replay?previewAt(value):inspectFrame(value,state),[state,value,info.growth,replay]);
  const lastFrame=useRef(frame);
  const [travel,setTravel]=useState<{work:typeof work;read:(dt:number)=>PreviewFrame}>();
  const transition=travel?.work===work && !reduced?travel.read:undefined;
  useEffect(()=>{
    if(travel && !transition)setTravel(undefined);
  },[travel,transition]);
  const {title}=progressText(work,frame,t);
  const step=stageInfo(work,frame);
  const percent=percentAt(frame)+'%';
  const point=value===undefined?timelinePosition(state):position(value);
  const seasons=useMemo(()=>t.seasons.map((label,i)=>({value:String(1+(i+1)/t.seasons.length),label})),[t]);
  const choices=useMemo(()=>[...work.stages.map(({at},i)=>({value:String(at),label:stageName(work,i,t)})),...seasons],[work,t,seasons]);
  const active=frame.season?seasons[(frame.season-1)%seasons.length].value:String(step.stage.at);
  function seek(time?:number){setTravel(undefined);setPlay(false);setReplay(false);set(time);}
  function select(time:number){
    const from:PreviewFrame=transition?.(0)??frame,to=inspectFrame(time,state);
    seek(time);
    if(reduced || (!from.sky && from.time===to.time && from.season===to.season && from.fraction===to.fraction))return;
    setTravel({work,read:stageTransition(from,to,()=>setTravel(undefined))});
  }
  function pause(){if(play){setPlay(false);set(timeAt(elapsed.current/msPerUnit));}}
  useEffect(()=>{
    if(play && (reduced || !info.growth)){setPlay(false);set(timeAt(elapsed.current/msPerUnit));}
  },[play,reduced,info.growth]);
  // Artwork owns the only frame clock. Pausing or leaving the viewport
  // suspends both the subject and this timeline, including the four seasons.
  const advance=useCallback((dt:number)=>{
    elapsed.current=Math.min(end*msPerUnit,elapsed.current+dt);
    const point=elapsed.current/msPerUnit,time=timeAt(point);
    const previous=lastFrame.current,next=previewAt(time);
    lastFrame.current=next;
    if(!dt)return next;
    // The thumb and the SVG share the same frame. Only commit the surrounding
    // controls when their accessible percentage or stage actually changes.
    if(range.current){
      range.current.valueAsNumber=point;
      range.current.style.setProperty('--range-fraction',String(point/end));
    }
    if(point===end){set(time);setPlay(false);}
    else if(percentAt(previous)!==percentAt(next) || previous.season!==next.season ||
      (previous.time<=1 && next.time>1) ||
      work.stages.some(stage=>stage.at>previous.progress && stage.at<=next.progress))set(time);
    return next;
  },[work]);
  return <section className="growth-preview" data-picker-head="" aria-label={t.preview} aria-description={t.results}>
    <div className="growth-preview-picture">
      <Artwork key={work.id} reducedMotion={reducedMotion} prepared={prepared} state={frame} look={look} label={info.tap && !reduced?t.interaction+' · '+name:name} interactive={info.tap} advance={play && info.growth && !reduced?advance:transition}/>
    </div>
    <div className="growth-preview-body">
      <h3 className="growth-title" title={name}><bdi>{name}</bdi></h3>
      {info.growth?<>
        <div className="growth-slider">
          {!reduced && <button type="button" className="growth-icon" aria-label={play?messages('app')[locale].pause:t.play} onClick={()=>{
            if(play){pause();return;}
            const start=value!==undefined && value<2 && (replay || state.season<4)?value:0;
            setTravel(undefined);
            setReplay(true);
            elapsed.current=position(start)*msPerUnit;
            set(start);
            setPlay(true);
          }}>
            <PlaybackIcon state={play?'pause':'play'}/>
          </button>}
          <RangeInput ref={range} className="growth-range" aria-label={t.preview} aria-valuetext={frame.time>1?title:title+' · '+percent} max={end} step=".001" value={point} onChange={e=>seek(timeAt(e.target.valueAsNumber))}/>
          <button type="button" className="growth-icon" aria-label={t.current} title={t.current} disabled={value===undefined} onClick={()=>seek()}>
            <RefreshIcon/>
          </button>
        </div>
        <div className="growth-stage">
          <SettingsPicker floating label={t.stages} value={active} display={title}
            options={choices}
            onOpen={pause} onChange={key=>select(Number(key))}/>
        </div>
      </>:name!==t.static && <span className="muted">{t.static}</span>}
    </div>
  </section>;
});
