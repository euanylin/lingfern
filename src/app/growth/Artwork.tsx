import { memo, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { isBuiltin } from '../../growth/catalogue';
import { growthSpring } from '../../core/fern';
import { placement } from './placement';
import { Contact, bindContact, contactPlan } from './Contact';
import { defaultLook, type Appearance } from '../../growth/appearance';
import type { Asset, Prepared, VectorNode } from '../../growth/assets';
import { bindPart, pathPainter, pose, still, type Clock } from '../../growth/motion';
import { growthAt, type Growth } from '../../growth/progress';
import type { Part } from '../../growth/work';
import { Adornment, fitting, trim } from './Wardrobe';
import { Accessory, Pot, PotOpening } from './Decorations';
import { NearGround, Setting } from './Setting';
import { animatedSetting, bindAtmosphere } from './atmosphere';
import { expression, faceDetail, layerParts, lineStyle, PlantStyle, withEyelid } from './Style';

export type PreviewFrame=Growth & {sky?:number[]};

type Props = {
  prepared: Prepared; look: Appearance; state: Growth; label: string; tapLabel?: string; profile?: string;
  illustration?: (dt:number, visible:boolean) => Growth;
  paused?: boolean; reducedMotion?:boolean; thumbnail?: boolean; thumbnailBox?: string; interactive?: boolean; advance?:(dt:number)=>PreviewFrame;
};
const attrNames: Record<string,string> = {
  'fill-rule':'fillRule', 'clip-rule':'clipRule', 'clip-path':'clipPath', 'stroke-width':'strokeWidth',
  'stroke-linecap':'strokeLinecap','stroke-linejoin':'strokeLinejoin','stroke-miterlimit':'strokeMiterlimit',
  'fill-opacity':'fillOpacity','stroke-opacity':'strokeOpacity','stop-color':'stopColor','stop-opacity':'stopOpacity',
};
function Vector({node,prefix}: {node:VectorNode;prefix:string}) {
  const Tag = node.tag as 'g';
  const attributes = Object.fromEntries(Object.entries(node.attrs).map(([k,v])=>[attrNames[k]??k,
    k==='id' ? prefix+v : v.replace(/^url\(#/,'url(#'+prefix)]));
  return <Tag {...attributes}>{node.children.map((child,i)=><Vector key={i} node={child} prefix={prefix}/>)}</Tag>;
}
function Resource({asset,rect}: {asset:Asset;rect:number[]}) {
  const prefix = useId().replace(/\W/g,'')+'-';
  const [x,y,width,height]=rect;
  if (!asset.vector) return <image x={x} y={y} width={width} height={height} href={asset.src} preserveAspectRatio="xMidYMid meet"/>;
  const {attrs,children}=asset.vector;
  return <svg x={x} y={y} width={width} height={height} viewBox={attrs.viewBox} preserveAspectRatio="xMidYMid meet">
    <Vector node={{tag:'g',attrs:Object.fromEntries(Object.entries(attrs).filter(([k])=>!['viewBox','width','height','x','y'].includes(k))),children}} prefix={prefix}/>
  </svg>;
}

type Playhead = { units: number; speed: number; idle: number; tap: number; grow: number; goal: number; queued?: boolean };
// Retain only the last subject per profile. Re-selecting a different subject
// must never replay progress acquired while another was active.
const resume = new Map<string,{id:string;head:Playhead}>();
function initial(units:number): Playhead {
  return {units,goal:units,speed:0,idle:0,tap:Infinity,grow:Infinity,queued:false};
}
function useMotion({profile,prepared,state,look,paused,thumbnail,interactive,advance,illustration,reducedMotion}: Props,plan:ReturnType<typeof contactPlan>,parts:Part[]) {
  const {work} = prepared;
  const svg=useRef<SVGSVGElement>(null);
  const priorHead = profile ? resume.get(profile) : undefined;
  const head = useRef(priorHead?.id===work.id ? priorHead.head : initial(state.units));
  // Keep the prerendered illustration still until the first visibility report.
  const waitForView=!!illustration;
  const [systemReduced,setReduced] = useState(()=>!waitForView && reducedMotion===undefined && !thumbnail && typeof matchMedia!=='undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [visible,setVisible] = useState(!waitForView);
  const play = useRef<() => void>(()=>{});
  const intensity = (reducedMotion??systemReduced) || thumbnail ? 0 : look.intensity ?? 1;
  const active = !paused && visible && !thumbnail;
  const effectsHidden=look.effects===0;
  const seasonal=work.stages.length>1 && !effectsHidden && (state.time>1 || !!advance || !!illustration);
  const tracks=useMemo(()=>{
    const ends={idle:0,tap:0,grow:0};
    for(const part of parts)for(const {trigger,ms,delay} of part.motion??[]) {
      ends[trigger]=Math.max(ends[trigger],ms+(delay??0));
    }
    return ends;
  },[parts]);
  const idle = !thumbnail && look.idle!==false && (seasonal || animatedSetting(look) || tracks.idle>0);
  const continuous=!!(advance || illustration || idle);
  const button=!!interactive && !!intensity && tracks.tap>0;
  const sync=useRef<(next:Growth)=>void>(()=>{});
  const environment=useRef<ReturnType<typeof bindAtmosphere>>(()=>{});
  const start=useRef(state);
  const initialFrame=thumbnail?state:start.current;
  useLayoutEffect(()=>{
    if (thumbnail) return;
    let shown=!waitForView;
    const media=reducedMotion===undefined?matchMedia('(prefers-reduced-motion: reduce)'):null;
    const update=()=>{setVisible(shown && !document.hidden);if(media)setReduced(media.matches);};
    const observer=new IntersectionObserver(([entry])=>{shown=entry.isIntersecting;update();});
    observer.observe(svg.current!);
    document.addEventListener('visibilitychange',update);media?.addEventListener('change',update);update();
    return ()=>{observer.disconnect();document.removeEventListener('visibilitychange',update);media?.removeEventListener('change',update);};
  },[thumbnail,button,reducedMotion,waitForView]);
  // Rebind only changed decorative layers. The playhead, timestamp and
  // painted body survive changing a pot, scene or accessory during playback.
  useLayoutEffect(()=>{
    if(thumbnail)return;
    const sky=bindAtmosphere(svg.current!),shadow=bindContact(svg.current!,plan);
    environment.current=(clock,layers)=>{sky(clock,layers);shadow(clock);};
  },[plan,thumbnail,look.accessory,look.scene,effectsHidden,button]);
  useLayoutEffect(()=>{
    if (thumbnail) return;
    const element=svg.current!;
    const h=head.current;
    if(profile){
      if(resume.size>64)resume.clear();
      resume.set(profile,{id:work.id,head:h});
    }
    const byId=new Map(parts.map(p=>[p.id,p]));
    const groups=[...element.querySelectorAll<SVGGElement>('[data-piece]')].map(g=>bindPart(g,byId.get(g.dataset.piece!)!));
    const {tap:tapEnd,grow:growEnd}=tracks;
    let raf=0,last=0;
    let inspected:PreviewFrame|undefined;
    const paint=(force:boolean,growing:boolean,reacting:boolean,dt=0,sample?:PreviewFrame)=>{
      const frame:PreviewFrame=sample ?? inspected ?? (illustration && intensity ? illustration(dt,active) : growthAt(h.units));
      const clock:Clock={time:frame.time,idle:idle?h.idle:Infinity,tap:h.tap,grow:h.grow,intensity,
        season:frame.season+frame.fraction};
      const value=String(frame.stem);
      if(element.dataset.growth!==value) element.dataset.growth=value;
      const action=clock.grow<growEnd||h.units!==h.goal?'grow':clock.tap<tapEnd?'tap':'idle';
      if(element.dataset.action!==action)element.dataset.action=action;
      for(const draw of groups)draw(clock,growing,reacting,force);
      environment.current(clock,frame.sky);
    };
    const tick=(now:number)=>{
      raf=0;
      const dt=Math.max(0,Math.min(64,now-last));
      last=now;
      const change=h.units!==h.goal, reacting=h.tap<tapEnd || h.grow<growEnd;
      if (change) {
        // Critically damped spring. Preserve momentum when another answer lands.
        const step=growthSpring(h.units,h.speed,h.goal,dt/1000);
        h.units=Math.min(h.goal,step.value);
        h.speed=step.speed;
        if (Math.abs(h.units-h.goal)<.0001 && Math.abs(h.speed)<.0005) {h.units=h.goal;h.speed=0;}
      }
      if(idle) h.idle+=dt;
      h.grow+=dt;h.tap+=dt;
      if(h.queued && h.tap>=tapEnd){h.tap=0;h.queued=false;}
      if(advance)sample(advance(dt),true);
      else paint(false,change || !!illustration,reacting,dt);
      if(continuous || h.units!==h.goal || h.tap<tapEnd || h.grow<growEnd)raf=requestAnimationFrame(tick);
    };
    const run=()=>{
      if(!raf && active && intensity){last=performance.now();raf=requestAnimationFrame(tick);}
    };
    play.current=()=>{
      if(!active || !intensity)return;
      // Coalesce a burst without snapping a wing or cancelling growth.
      if(h.tap>=tapEnd)h.tap=0;
      else if(h.tap>tapEnd*.5)h.queued=true;
      run();
    };
    const sample=(next:PreviewFrame,playing=false)=>{
      const prior=h.goal,changingStage=next.sky || inspected?.sky;
      if(!profile && !illustration)inspected=next;
      h.goal=next.units;
      if(!intensity || (profile && next.units<prior)){
        Object.assign(h,initial(next.units),{idle:h.idle});
      }else if(!profile){
        // Sampling the timeline is independent of transient reactions. Never
        // restart a gesture before the last delayed track has come to rest.
        h.units=next.units;
        if(advance && !changingStage && next.units>prior && h.grow>=growEnd && h.tap>=tapEnd){
          const before=growthAt(prior);
          if(next.season>before.season || work.stages.some(s=>s.at>before.progress && s.at<=next.progress))h.grow=0;
        }
      }else if(next.units>prior && h.grow>=growEnd && h.tap>=tapEnd)h.grow=0;
      paint(!playing,playing,false,0,advance?next:undefined);
    };
    sync.current=next=>{
      sample(next);
      if(continuous || h.units!==h.goal || h.grow<growEnd || h.tap<tapEnd)run();
    };
    if(advance)sync.current(advance(0));
    return ()=>{cancelAnimationFrame(raf);play.current=()=>{};sync.current=()=>{};};
  },[work,parts,tracks,profile,thumbnail,intensity,active,look.variant,button,idle,advance,illustration,continuous]);
  // A timeline update only changes the sampled pose. It must not recreate
  // the animation clock, reset its timestamp or rebind hundreds of paths.
  useLayoutEffect(()=>{
    if(!thumbnail && !advance)sync.current(state);
  },[state,work,profile,thumbnail,intensity,active,look.variant,look.accessory,look.base,look.scene,look.ground,effectsHidden,button,idle,advance,illustration,continuous]);
  return {svg,play,button,time:initialFrame.time,season:initialFrame.season+initialFrame.fraction,motion:!intensity?'reduced':active && continuous?'active':'paused'};
}

// The live renderer binds the paths once. Keep the SVG tree stable across
// timeline ticks. Only a work, thumbnail or appearance change redraws it.
const Subject=memo(function Subject({prepared:{work,resources},parts,look,thumbnail,time}:Pick<Props,'prepared'|'look'|'thumbnail'> & {parts:Part[];time:number}){
  const clock=still(time);
  const edge=lineStyle(look.variant);
  const color = (paint?:string) => {
    if (!paint?.startsWith('$')) return paint;
    const id=paint.slice(1);
    const pigment=look.colors?.[id]??(work.id==='boston-fern' && id==='stem'?'currentColor':work.colors[id]);
    if(look.variant!=='inkWash' || !pigment)return pigment;
    const wash=['ink','mark','wood','stem'].includes(id)?'#192d3b':
      ['bib','tip','inner','light','horn'].includes(id)?'#e7eef1':'#647d89';
    return `color-mix(in srgb, ${pigment} 18%, ${wash})`;
  };
  const groups = new Map<string | undefined,Part[]>();
  for(const p of parts) {
    if(!groups.has(p.parent)) groups.set(p.parent,[]);
    groups.get(p.parent)!.push(p);
  }
  const animal=work.category==='animal';
  const blink=animal && !thumbnail && isBuiltin(work.id);
  const fit=animal?fitting(work.id,look.accessory):undefined;
  const render=(p:Part): ReactNode=>{
    const {transform,opacity,bend}=pose(p,clock);
    if (thumbnail && !opacity) return null;
    const siblings=groups.get(p.parent)!;
    const ink=color('$ink')??'#283141';
    const marks=(animal?expression(p,look.variant,ink,color('$eye')??'#8ab599',siblings):undefined)??
      p.paths?.map((path,i)=><path key={i} d={path.morph || bend?pathPainter(path,p.pivot?.[1]??0)(clock.time,bend):path.d}
        className={work.id==='boston-fern' && !i && !thumbnail ? (p.id==='rachis'?'fern-stem':p.id==='first'?'fern-pinna':undefined):undefined}
        fill={color(path.fill)} stroke={color(path.stroke)} strokeWidth={path.width}
        {...(edge && !path.stroke && path.fill!=='none' && (path.opacity??1)>.74 && !p.effect &&
          (i===0 || (!animal && path.fill.startsWith('$') && !path.d.includes('M',1)))?edge:{})} opacity={path.opacity}/>);
    const group=<g key={p.id} data-piece={thumbnail?undefined:p.id} transform={transform} opacity={opacity}>
      {blink?withEyelid(p,look.variant,ink,siblings,marks):marks}
      {p.asset && <Resource asset={resources[p.asset]} rect={work.viewBox}/>}
      {groups.get(p.id)?.map(render)}
      {animal && groups.has(p.id) && faceDetail(groups.get(p.id)!,look.variant)}
      {fit && trim(fit,p.id)}
      {fit?.joint===p.id && <Adornment fit={fit}/>}
      {animal && !fit && p.id==='neck' && <Accessory item={look.accessory} x={p.pivot?.[0]??120} y={p.pivot?.[1]??100}/>}
    </g>;
    return p.effect ? <g key={p.id} opacity={look.effects??defaultLook.effects}>{group}</g> : group;
  };
  return <>{groups.get(undefined)?.map(render)}</>;
});
const Scenery=memo(Setting);

export const Artwork = memo(function Artwork(props: Props) {
  const {prepared:{work},state,thumbnail,profile,look}=props;
  const prefix = useId().replace(/\W/g,'')+'-';
  const layout=useMemo(()=>placement(work,{base:look.base,variant:look.variant}),[work,look.base,look.variant]);
  const plan=useMemo(()=>contactPlan(work,{base:look.base,ground:look.ground},layout),[work,look.base,look.ground,layout]);
  const alternate=look.variant==='alternate',effectsHidden=look.effects===0;
  const parts=useMemo(()=>layerParts(work,alternate,effectsHidden),[work,alternate,effectsHidden]);
  const {svg,play,button,time,season,motion}=useMotion(props,plan,parts);
  const label=button && props.tapLabel || props.label;
  const {plant,pot,base,view,design,tilt,floor}=layout;
  const phase=work.stages.length>1 && (!thumbnail || season>0) && look.effects!==0 ? season : undefined;
  // Colour drags keep the animation bindings, and slider/scene changes
  // leave the subject's paths intact.
  const subject=useMemo(()=>({colors:look.colors,variant:look.variant,accessory:look.accessory,effects:look.effects}),
    [look.colors,look.variant,look.accessory,look.effects]);
  const scene=useMemo(()=>({scene:look.scene,ground:look.ground,effects:look.effects}),[look.scene,look.ground,look.effects]);
  const drawing=<svg ref={svg} className={profile || props.illustration?'fern fern-space growth-art':'growth-art'} viewBox={props.thumbnailBox??'0 0 240 180'} role={label?'img':undefined}
    aria-hidden={label?undefined:true} aria-label={label||undefined} aria-busy="false" data-art={work.id}
    data-growth={state.stem} data-motion={motion} strokeLinecap="round" strokeLinejoin="round">
    <Scenery look={scene} subject={work.id} plant={plant} aerial={work.id==='long' || work.id==='phoenix'} prefix={prefix} floor={floor} phase={phase}/>
    <Contact prefix={prefix} plan={plan} time={time} id={work.id} surface={look.ground}/>
    {pot && <PotOpening base={look.base}/>}
    {design==='sprouts' && <defs>
      <g id={prefix+'young'} transform={view}><Subject prepared={props.prepared} parts={parts} look={subject} thumbnail time={0}/></g>
    </defs>}
    {plant && <PlantStyle id={design==='sprouts'?prefix+'young':prefix+'subject'} style={look.variant} base={base} potted={!!pot} time={time}/>}
    <g data-subject="" id={prefix+'subject'} transform={tilt}>
      <g fill="currentColor" transform={view}><Subject prepared={props.prepared} parts={parts} look={subject} thumbnail={thumbnail} time={time}/></g>
    </g>
    {design==='ribbon' && !pot && <g transform={`translate(120 ${base-14}) scale(.74)`}><Accessory item="bow" x={0} y={0}/></g>}
    {plant && <Pot base={look.base}/>}
    {design==='ribbon' && pot && <g transform="translate(120 149) scale(.91)"><Accessory item="bow" x={0} y={0}/></g>}
    <NearGround item={look.ground} floor={floor} phase={phase} effects={look.effects??defaultLook.effects}/>
  </svg>;
  return button ? <button type="button" className="growth-touch" aria-label={label} onClick={()=>play.current()}>{drawing}</button>:drawing;
});
