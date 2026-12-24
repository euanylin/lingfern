import { numberPattern, type Ink, type Motion, type Part } from './work';

const clamp = (n:number) => Math.max(0, Math.min(1,n));
const smooth = (n:number) => n*n*(3-2*n);
const lerp = (a:number,b:number,t:number) => a+(b-a)*t;
const fmt = (n:number) => +n.toFixed(4);
const radians = Math.PI*2;
export type Clock = { time: number; idle: number; tap: number; grow: number; intensity: number; season: number };
export function still(time: number): Clock {
  return {time,idle:0,tap:Infinity,grow:Infinity,intensity:0,season:0};
}

function wave(m: Motion, clock: Clock) {
  if (!Number.isFinite(clock[m.trigger])) return 0;
  const delay = m.delay ?? 0;
  const t = (clock[m.trigger] + (m.trigger==='idle'?delay:-delay))/m.ms;
  if (m.trigger!=='idle') {
    if (t<0 || t>=1) return 0;
    const strength = clock.intensity<=1 ? clock.intensity : 1+(clock.intensity-1)*.4;
    return (m.easing==='blink'?Math.pow(Math.sin(t*Math.PI),8):m.easing==='soft'?
      Math.sin(Math.PI*(1-(1-t)**2))*(1-t*.42):Math.sin(t*Math.PI))
      * strength * (1+.025*Math.min(4,clock.season));
  }
  if (m.easing==='blink') {
    const phase = t%1;
    return phase>.935 ? Math.sin((phase-.935)/.065*Math.PI)**2*clock.intensity : 0;
  }
  const breeze = .76*Math.sin(t*radians)+.24*Math.sin(t*.427*radians);
  return (m.easing==='soft'?breeze*Math.abs(breeze):breeze)*clock.intensity;
}

function values(p: Part, clock: Clock) {
  let x=0,y=0,sx=1,sy=1,angle=0,opacity=1,bend=0;
  const frames = p.frames;
  if (frames) {
    const i = frames.findIndex(f=>f.at>=clock.time);
    const end = i<0 ? frames.at(-1)! : frames[i];
    const start = i<=0 ? end : frames[i-1];
    const t = start===end ? 1 : (clock.time-start.at)/(end.at-start.at);
    x=lerp(start.x??0,end.x??0,t); y=lerp(start.y??0,end.y??0,t);
    sx=lerp(start.sx??1,end.sx??1,t); sy=lerp(start.sy??1,end.sy??1,t);
    opacity=lerp(start.opacity??1,end.opacity??1,t);
    angle=lerp(start.angle??0,end.angle??0,t);
  }
  if (clock.intensity && p.motion && opacity>0) for (const m of p.motion) {
    const amount = wave(m,clock);
    if (!amount) continue;
    x+=(m.x??0)*amount; y+=(m.y??0)*amount;
    sx*=Math.max(.025,1+(m.sx??0)*amount); sy*=Math.max(.025,1+(m.sy??0)*amount);
    angle+=(m.angle??0)*amount; bend+=(m.bend??0)*amount;
  }
  return {opacity:fmt(opacity),bend,x,y,sx,sy,angle};
}

export function pose(p: Part,clock: Clock) {
  const state=values(p,clock),{x,y,sx,sy,angle}=state;
  const [a,b] = p.pivot ?? [0,0];
  const transform = `translate(${fmt(a+x)} ${fmt(b+y)}) rotate(${fmt(angle)}) scale(${fmt(sx)} ${fmt(sy)}) translate(${-a} ${-b})`;
  return {transform,...state};
}

// Precompute the SVG pivot chain to project local segments without reading layout on every
// frame.
export function jointChain(parts:Map<string,Part>,joint:string){
  const chain:Part[]=[];
  for(let p:Part|undefined=parts.get(joint);p;p=p.parent?parts.get(p.parent):undefined)chain.push(p);
  return chain;
}
export function project(chain:Part[],clock:Clock,x:number,y:number,halfWidth=0) {
  let dx=halfWidth,dy=0,opacity=1;
  for(const p of chain){
    const t=values(p,clock);
    const [a,b]=p.pivot??[0,0],u=(x-a)*t.sx,v=(y-b)*t.sy;
    const turn=t.angle*Math.PI/180,c=Math.cos(turn),s=Math.sin(turn);
    x=a+t.x+u*c-v*s;
    y=b+t.y+v*c+u*s;
    const w=dx*t.sx;
    dx=w*c-dy*t.sy*s;
    dy=w*s+dy*t.sy*c;
    opacity*=t.opacity;
  }
  return {x,y,dx,dy,opacity};
}

// Compile once per changing stroke. Do not parse every path on an idle frame.
export function pathPainter(path: Ink, origin: number) {
  const start = path.d.match(numberPattern)!.map(Number);
  const target = path.morph?.d.match(numberPattern)?.map(Number);
  const literals = path.d.split(numberPattern);
  const values = start.slice();
  // Fixed geometry has a fixed bending weight. Morphing strokes must use
  // their interpolated coordinates instead.
  const weight = (y:number) => Math.min(1,Math.abs(origin-y)/134)**1.35;
  const weights = target ? undefined : start.map((n,i)=>i%2 ? weight(n) : 0);
  return (time: number,bend: number) => {
    const t = path.morph ? smooth(clamp((time-path.morph.from)/(path.morph.to-path.morph.from))) : 0;
    if (!t && !bend) return path.d;
    if (t===1 && !bend) return path.morph!.d;
    if (target) for (let i=0;i<start.length;i++) values[i]=lerp(start[i],target[i],t);
    let d = '';
    for (let i=0;i<values.length;i++) {
      const offset = !bend || i%2 || i+1===values.length ? 0 : bend * (weights?.[i+1] ?? weight(values[i+1]));
      d += (literals[i] || ' ') + fmt(values[i]+offset);
    }
    return d+literals.at(-1);
  };
}

export function bindPart(group: SVGGElement,p: Part) {
  const flexible = p.motion?.some(m=>m.bend);
  const paths = (p.paths ?? []).flatMap((line,i) => flexible || line.morph ?
    [{element:group.children[i],value:pathPainter(line,p.pivot?.[1] ?? 0)}] : []);
  const put = (element: Element, key: string, value: string) => {
    if (element.getAttribute(key)!==value) element.setAttribute(key,value);
  };
  // Only live eyes with a matching aperture opt in. Imported drawings,
  // static thumbnails and other scale tracks keep their original geometry.
  const eye=group.firstElementChild?.getAttribute('data-eyelid');
  const fixed=eye==='closed';
  const blink=eye ? p.motion?.filter(m=>m.sy && (m.easing==='blink'||m.trigger==='tap')) : undefined;
  const piece=blink ? {...p,motion:p.motion!.filter(m=>!blink.includes(m))} : p;
  const bindLid=()=>{
    const [clip,iris,lid]=group.firstElementChild!.children;
    const [x,y]=p.pivot!,radius=Number(eye);
    const mask=`url(#${clip.id})`;
    let last=-1;
    return (clock:Clock)=>{
      let open=1;
      for(const m of blink!)open*=1-clamp(-m.sy!*wave(m,clock));
      open=fmt(open);
      if(last===open)return;
      last=open;
      if(open<1){
        const middle=fmt(y+radius*.15*(1-open));
        put(clip.firstElementChild!,'transform',`translate(${x} ${middle}) scale(${radius} ${fmt(radius*Math.max(.01,open))})`);
        put(iris,'clip-path',mask);
      }else iris.removeAttribute('clip-path');
      const closed=smooth(clamp((.26-open)/.19));
      put(iris,'opacity',String(fmt(1-closed)));
      put(lid,'opacity',String(fmt(closed)));
    };
  };
  const eyelid=blink && !fixed?bindLid():undefined;
  const idle = p.motion?.some(m=>m.trigger==='idle');
  const reaction = p.motion?.some(m=>m.trigger!=='idle');
  // Motion never changes opacity. Once invisible, a part can sleep until
  // its growth track reaches the next visible interval, in either direction.
  const frames=p.frames;
  const first=frames?.findIndex(f=>(f.opacity??1)>0) ?? -1;
  const last=frames?.findLastIndex(f=>(f.opacity??1)>0) ?? -1;
  const before=frames?.[first-1]?.at ?? -Infinity;
  const after=last<0 ? Infinity : frames?.[last+1]?.at ?? Infinity;
  let hiddenAt:number|undefined;
  return (clock: Clock, growing: boolean, reacting: boolean, force: boolean) => {
    if (!force) {
      if (hiddenAt!==undefined && (clock.time===hiddenAt || clock.time<=before || clock.time>=after)) return;
      if (!growing && !idle && !(reacting && reaction)) return;
    }
    const state=pose(piece,clock);
    hiddenAt=state.opacity ? undefined : clock.time;
    eyelid?.(clock);
    put(group,'opacity',String(state.opacity));
    if (!state.opacity && !force) return;
    put(group,'transform',state.transform);
    for (const path of paths) put(path.element,'d',path.value(clock.time,state.bend));
  };
}
