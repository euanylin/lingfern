import { memo, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { growthSpring } from '../../core/fern';
import { isBuiltin } from '../../growth/catalogue';
import { defaultLook, type Appearance } from '../../growth/appearance';
import type { Asset, Prepared, VectorNode } from '../../growth/assets';
import { bindPart, pathPainter, pose, still, type Clock } from '../../growth/motion';
import { growthAt, type Growth } from '../../growth/progress';
import type { Part } from '../../growth/work';
import { Accessory, Pot } from './Decorations';
import { Seasons, Setting } from './Setting';
import { expression, faceDetail, lineStyle, PlantStyle } from './Style';

type Props = {
  prepared: Prepared; look: Appearance; state: Growth; label: string; profile?: string;
  illustration?: (dt:number, visible:boolean) => Growth;
  paused?: boolean; reducedMotion?:boolean; thumbnail?: boolean; thumbnailBox?: string; interactive?: boolean; advance?:(dt:number)=>void;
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

type Playhead = { units: number; speed: number; idle: number; tap: number; grow: number; goal: number };
// Retain only the last subject per profile. Re-selecting a different subject
// must never replay progress acquired while another was active.
const resume = new Map<string,{id:string;head:Playhead}>();
function initial(units:number): Playhead {
  return {units,goal:units,speed:0,idle:0,tap:Infinity,grow:Infinity};
}
function useMotion({profile,prepared,state,look,paused,thumbnail,interactive,advance,illustration,reducedMotion}: Props) {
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
  const idle = !thumbnail && look.idle!==false && work.parts.some(p=>p.motion?.some(m=>m.trigger==='idle'));
  const continuous=!!(advance || illustration || idle);
  const button=!!interactive && !!intensity;
  const sync=useRef<(next:Growth)=>void>(()=>{});
  const [seasonFrame,displaySeason]=useState<Growth>();
  const start=useRef(state.time);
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
  useLayoutEffect(()=>{
    if (thumbnail) return;
    const element=svg.current!;
    const h=head.current;
    if(profile){
      if(resume.size>64)resume.clear();
      resume.set(profile,{id:work.id,head:h});
    }
    const byId=new Map(work.parts.map(p=>[p.id,p]));
    const groups=[...element.querySelectorAll<SVGGElement>('[data-piece]')].map(g=>bindPart(g,byId.get(g.dataset.piece!)!));
    const motions = work.parts.flatMap(p=>p.motion??[]);
    const end = (type:'tap'|'grow')=>Math.max(0,...motions.map(m=>m.trigger===type?m.ms+(m.delay??0):0));
    const tapEnd=end('tap'),growEnd=end('grow');
    let raf=0,last=0;
    const paint=(force:boolean,growing:boolean,reacting:boolean,dt=0)=>{
      const frame=illustration && intensity ? illustration(dt,active) : growthAt(h.units);
      const clock:Clock={time:frame.time,idle:idle?h.idle:Infinity,tap:h.tap,grow:h.grow,intensity,
        season:frame.season+frame.fraction};
      const value=String(frame.stem);
      if(element.dataset.growth!==value) element.dataset.growth=value;
      const action=clock.grow<growEnd||h.units!==h.goal?'grow':clock.tap<tapEnd?'tap':'idle';
      if(element.dataset.action!==action)element.dataset.action=action;
      for(const draw of groups)draw(clock,growing,reacting,force);
      // A real increase uses a spring. The season must follow its current
      // pose, not jump straight to the last state of the incoming records.
      if(profile && (growing || force))displaySeason(frame.time>1 && h.units!==h.goal?frame:undefined);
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
      if(advance)advance(dt);
      else paint(false,change || !!illustration,reacting,dt);
      if(continuous || h.units!==h.goal || h.tap<tapEnd || h.grow<growEnd)raf=requestAnimationFrame(tick);
    };
    const run=()=>{
      if(!raf && active && intensity){last=performance.now();raf=requestAnimationFrame(tick);}
    };
    play.current=()=>{
      if(!active || !intensity)return;
      h.tap=0;h.grow=Infinity;run();
    };
    sync.current=next=>{
      const prior=h.goal;
      h.goal=next.units;
      if(!intensity || next.units<prior){
        Object.assign(h,initial(next.units),{idle:h.idle});
      }else if(!profile){
        // Sampling the timeline is independent of transient reactions. Never
        // restart a gesture before the last delayed track has come to rest.
        h.units=next.units;
        if(advance && next.units>prior && h.grow>=growEnd && h.tap>=tapEnd){
          const before=growthAt(prior);
          if(next.season>before.season || work.stages.some(s=>s.at>before.progress && s.at<=next.progress))h.grow=0;
        }else if(!advance && next.units!==prior)h.grow=Infinity;
      }else if(next.units>prior && h.grow>=growEnd && h.tap>=tapEnd)h.grow=0;
      paint(true,false,false);
      if(continuous || h.units!==h.goal || h.grow<growEnd || h.tap<tapEnd)run();
    };
    return ()=>{cancelAnimationFrame(raf);play.current=()=>{};sync.current=()=>{};};
  },[work,profile,thumbnail,intensity,active,look.variant,effectsHidden,button,idle,advance,illustration,continuous]);
  // A timeline update only changes the sampled pose. It must not recreate
  // the animation clock, reset its timestamp or rebind hundreds of paths.
  useLayoutEffect(()=>{
    if(!thumbnail)sync.current(state);
  },[state,work,profile,thumbnail,intensity,active,look.variant,effectsHidden,button,idle,advance,illustration,continuous]);
  const season=profile && intensity && head.current.units<state.units?seasonFrame??growthAt(head.current.units):state;
  return {svg,play,time:thumbnail?state.time:start.current,season,motion:!intensity?'reduced':active && continuous?'active':'paused'};
}

// The live renderer binds the paths once. Keep the SVG tree stable across
// timeline ticks. Only a work, thumbnail or appearance change redraws it.
const Subject=memo(function Subject({prepared:{work,resources},look,thumbnail,time}:Pick<Props,'prepared'|'look'|'thumbnail'> & {time:number}){
  const clock=still(time);
  const edge=lineStyle(look.variant);
  const layer=look.variant==='alternate'?'alternate':'standard';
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
  for(const p of work.parts) {
    if(p.variant && p.variant!==layer)continue;
    if(p.effect && look.effects===0)continue;
    if(!groups.has(p.parent)) groups.set(p.parent,[]);
    groups.get(p.parent)!.push(p);
  }
  const animal=work.category==='animal';
  const render=(p:Part): ReactNode=>{
    const {transform,opacity,bend}=pose(p,clock);
    if (thumbnail && !opacity) return null;
    const group=<g key={p.id} data-piece={thumbnail?undefined:p.id} transform={transform} opacity={opacity}>
      {(animal?expression(p,look.variant,color('$ink')??'#283141',color('$eye')??'#8ab599',groups.get(p.parent)!):undefined)??p.paths?.map((path,i)=><path key={i} d={path.morph || bend?pathPainter(path,p.pivot?.[1]??0)(clock.time,bend):path.d}
        className={work.id==='boston-fern' && !i ? (p.id==='rachis'?'fern-stem':p.id==='first'?'fern-pinna':undefined):undefined}
        fill={color(path.fill)} stroke={color(path.stroke)} strokeWidth={path.width}
        {...(edge && !path.stroke && path.fill!=='none'?edge:{})} opacity={path.opacity}/>)}
      {p.asset && <Resource asset={resources[p.asset]} rect={work.viewBox}/>}
      {groups.get(p.id)?.map(render)}
      {animal && groups.has(p.id) && faceDetail(groups.get(p.id)!,look.variant)}
      {animal && p.id==='neck' && look.accessory && look.accessory!=='none' && <Accessory item={look.accessory} x={p.pivot?.[0]??120} y={p.pivot?.[1]??100} scale={work.id==='phoenix' || work.id==='long'?.69:1}/>}
    </g>;
    return p.effect ? <g key={p.id} opacity={look.effects??defaultLook.effects}>{group}</g> : group;
  };
  return <>{groups.get(undefined)?.map(render)}</>;
});
const Scenery=memo(Setting);

export const Artwork = memo(function Artwork(props: Props) {
  const {prepared:{work},state,thumbnail,profile,label,look,interactive}=props;
  const prefix = useId().replace(/\W/g,'')+'-';
  const {svg,play,time,season,motion}=useMotion(props);
  const plant = work.category==='plant', pot = plant && look.base && look.base!=='bare';
  // Colour drags keep the animation bindings, and slider/scene changes
  // leave the subject's paths intact.
  const subject=useMemo(()=>({colors:look.colors,variant:look.variant,accessory:look.accessory,effects:look.effects}),
    [look.colors,look.variant,look.accessory,look.effects]);
  const scene=useMemo(()=>({scene:look.scene,ground:look.ground}),[look.scene,look.ground]);
  const [x,y,w,h]=work.viewBox;
  // A plant's canopy pivots at the soil line. Fit that line into the rim,
  // not the lower edge of the space reserved for swaying branches.
  const root=plant?work.parts.find(p=>p.id==='canopy' && !p.parent)?.pivot?.[1]:undefined;
  const soil=root!==undefined && root>y+h*.6 && root<=y+h?root:y+h;
  const baseline=pot?soil:y+h;
  const size = Math.min(224/w,(pot?139:172)/(baseline-y));
  const floor=!pot && isBuiltin(work.id)?Math.min(0,5+(167-y-h)*size):0;
  const view = `translate(120 ${pot?147:174}) scale(${size}) translate(${-x-w/2} ${-baseline})`;
  const base=(pot?147:174)+(soil-baseline)*size;
  const design=plant?look.variant:undefined;
  const frame=design==='breeze'?'matrix(.76 0 -.16 1 0 0)':design==='bonsai'?'scale(1 .66)':
    design==='twins'?`translate(${pot?-19:-33} 0) matrix(.58 0 .1 .8 0 0)`:undefined;
  const tilt=frame?`translate(120 ${base}) ${frame} translate(-120 ${-base})`:undefined;
  const drawing=<svg ref={svg} className={profile || props.illustration?'fern fern-space growth-art':'growth-art'} viewBox={props.thumbnailBox??'0 0 240 180'} role={label?'img':undefined}
    aria-hidden={label?undefined:true} aria-label={label||undefined} aria-busy="false" data-art={work.id}
    data-growth={state.stem} data-motion={motion} strokeLinecap="round" strokeLinejoin="round">
    <Scenery look={scene} plant={plant} prefix={prefix} floor={floor}/>
    {season.time>1 && <g transform={'translate(0 '+floor+')'}><Seasons plant={plant} state={season}/></g>}
    {plant && <PlantStyle id={prefix+'subject'} style={look.variant} base={base} potted={!!pot}/>}
    <g id={prefix+'subject'} transform={tilt}>
      <g fill="currentColor" transform={view}><Subject prepared={props.prepared} look={subject} thumbnail={thumbnail} time={time}/></g>
    </g>
    {design==='ribbon' && <g transform={`translate(120 ${base-22}) scale(1.5)`}><Accessory item="bow" x={0} y={0}/></g>}
    {plant && <Pot base={look.base}/>}
  </svg>;
  return interactive && motion!=='reduced' ? <button type="button" className="growth-touch" aria-label={label} onClick={()=>play.current()}>{drawing}</button>:drawing;
});
