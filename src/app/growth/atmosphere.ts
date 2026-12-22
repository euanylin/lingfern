import type { Appearance } from '../../growth/appearance';
import { seasonLayers } from './Seasons';
import type { Clock } from '../../growth/motion';
import { supportTransform } from './placement';

// Motion is scoped to the SVG. The gallery, visual menus and any hidden
// preview use the still drawing, without creating another animation clock.
export function animatedSetting(look:Appearance){
  return look.variant==='butterflies' || look.variant==='sprouts' || look.variant==='bouquet' ||
    (!!look.scene && look.scene!=='clear') ||
    (!!look.ground && !['none','shadow','stones','path','deck','blanket','bricks'].includes(look.ground));
}

const tau=2*Math.PI;
const round=(x:number)=>Math.round(x*1000)/1000;
const unit=(x:number)=>Math.min(1,Math.max(0,x));
const fade=(v:number)=>Math.min(1,6*v,6*(1-v));
const translate=(x:number,y:number)=>`translate(${round(x)} ${round(y)})`;
function put(node:Element,name:string,value:string){
  if(node.getAttribute(name)!==value)node.setAttribute(name,value);
}

function bindLayer(element:SVGElement){
  const {air,phase,swing}=element.dataset;
  const kind=swing?'swing':air;
  const offset=Number(phase??0);
  const amount=Number(swing??0);
  const alpha=Number(element.getAttribute('data-alpha')??1);
  return (time:number,strength:number,gust:number,kick:number)=>{
    const wave=(period:number)=>strength*Math.sin(tau*(time/period+offset));
    const cycle=(period:number)=>(time/period+offset)%1;
    const move=(value:string)=>put(element,'transform',value);
    const opacity=(value:number)=>put(element,'opacity',String(round(unit(alpha*value))));
    switch(kind){
      case 'drift':{
        const t=cycle(6100),p=(t-.5)*strength;
        move(`${translate(13*p+2*wave(3050),24*p)} rotate(${round(27*wave(6100))})`);
        opacity(strength?fade(t):1);break;
      }
      case 'crystal':{
        const t=cycle(11400);
        move(`${translate(3*wave(11400),18*(t-.5)*strength)} rotate(${round(14*wave(11400))})`);
        opacity(strength?fade(t):1);break;
      }
      case 'swing': {
        // A pendant trails the neck turn before settling, even with idle off.
        move(`rotate(${round(amount*(.21*wave(3580)+kick))})`);
        break;
      }
      case 'flutter':
        move(translate(4.4*wave(7300)+4*kick,3.1*wave(3850)-6*kick));break;
      case 'flap':
        move(`scale(${round(1-Math.min(1,strength)*.32*(1-Math.cos(tau*cycle(890))))} 1)`);break;
      case 'grass': move(`rotate(${round(2.4*gust+.85*wave(3950)+3*kick)})`);break;
      case 'lantern':move(`rotate(${round(4*gust+wave(5900))})`);break;
      case 'cloud':move(translate(5*wave(18000),.85*wave(9600)));break;
      case 'haze':move(translate(9*wave(21600),2*wave(13700)));break;
      case 'aurora':
        move(translate(7*wave(15600),4*wave(11400)));
        opacity(.86+.09*wave(12000));break;
      case 'glint':opacity(.72+.22*wave(5100));break;
      case 'firefly':
        move(translate(4.5*wave(7300),5*wave(4900)));
        opacity(.73+.23*wave(3600));break;
      case 'light':opacity(.84+.091*wave(7800));break;
      case 'bird':move(translate(7*wave(16400),2.4*wave(4910)));break;
      case 'wave':move(translate(4*wave(4900),1.55*wave(3910)));break;
      case 'pond':move(translate(2.2*wave(6300),1.2*wave(4100)));break;
      case 'waterfall': {
        const t=cycle(1450);
        move(translate(0,(t-.5)*28*strength));opacity(strength?fade(t):1);break;
      }
      case 'rain':case 'snow':case 'petal':case 'dust': {
        const rain=kind==='rain',snow=kind==='snow',dust=kind==='dust';
        const t=cycle(rain?1600:snow?7000:dust?10400:8700);
        const distance=(t-.5)*strength;
        move(translate(rain?-10*distance:(dust?6:3)*wave(5600)+5*distance,
          distance*(rain?24:snow?22:dust?-15:31)));
        // Even at low intensity a field must be invisible on its return
        // frame. A paused or reduced-motion drawing keeps all of its detail.
        opacity(strength?fade(t):1);
        break;
      }
      case 'drop':case 'ring': {
        // A drop travels for 1.32 s. The ring begins at the exact landing
        // point and occupies the remaining 280 ms of that same 1.6 s cycle.
        const t=cycle(1600);
        if(kind==='drop'){
          const p=unit(t/.825);
          move(translate((1-p)*13,(p-1)*32));
          opacity(p===1?0:strength*unit(p*6));
        }else{
          const p=unit((t-.825)/.175);
          move(`scale(${round(.65+.7*(1-(1-p)**3))} 1)`);
          opacity(strength*.36*(1-p)*unit(p*9));
        }
        break;
      }
      case 'glide':move(translate(1.8*gust+2*kick,.72*wave(5050)-2.35*kick));break;
    }
  };
}

function impulse(ms:number){
  const t=unit((ms-90)/710);
  return Math.sin(tau*t)*(1-t);
}

export function bindAtmosphere(root:SVGSVGElement){
  const layers=Array.from(root.querySelectorAll<SVGElement>('[data-air],[data-swing]'),node=>{
    const sky=node.closest('[data-seasonal="sky"]');
    if(!sky)return {season:-1,draw:bindLayer(node)};
    const season=Array.from(sky.children).findIndex(layer=>layer.contains(node));
    return {season,draw:bindLayer(node)};
  });
  const seasons=Array.from(root.querySelectorAll<SVGGElement>('[data-seasonal]'));
  const frame=root.querySelector<SVGGElement>('[data-support]');
  const style=frame?.dataset.support as Appearance['variant'];
  const base=Number(frame?.dataset.soil),potted=frame?.dataset.potted==='yes';
  let age=-1;
  let elapsed=-1,alpha:number[]=[];
  return (clock:Clock,blend?:number[])=>{
    if(frame && style && age!==clock.time){
      age=clock.time;
      put(frame,'transform',supportTransform(style,base,potted,age));
    }
    if(seasons.length && (blend || elapsed!==clock.season)){
      // A direct stage change may skip seasons. Resume the normal cycle
      // even when the last blend and the next clock share a timestamp.
      elapsed=blend?-1:clock.season;
      alpha=blend??seasonLayers(elapsed);
      const display=alpha.some(a=>a>0)?'inline':'none';
      for(const row of seasons){
        put(row,'display',display);
        alpha.forEach((a,i)=>put(row.children[i],'opacity',String(round(a))));
      }
    }
    if(!layers.length)return;
    const moving=clock.intensity>0 && Number.isFinite(clock.idle);
    const time=moving?clock.idle:0;
    const strength=moving?clock.intensity:0;
    const gust=strength*(.76*Math.sin(tau*time/4800)+.24*Math.sin(tau*time/7130));
    // A tap can arrive mid-growth. Start it from the current deflection
    // of the pendant or stem and damp the overlap.
    const tap=impulse(clock.tap),grow=impulse(clock.grow);
    const kick=clock.intensity*(tap+grow)/(1+Math.abs(tap*grow));
    for(const {draw,season} of layers)if(season<0 || alpha[season])draw(time,strength,gust,kick);
  };
}
