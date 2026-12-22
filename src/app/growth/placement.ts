import type { Appearance } from '../../growth/appearance';
import { isBuiltin } from '../../growth/catalogue';
import type { Work } from '../../growth/work';

// All views, including mirrored plant instances, share a physical soil line.
export function placement(work:Work,look:Appearance){
  const plant=work.category==='plant',pot=!!(plant && look.base && look.base!=='bare');
  const [x,y,w,h]=work.viewBox;
  const root=plant?work.parts.find(p=>p.id==='canopy' && !p.parent)?.pivot?.[1]:undefined;
  const soil=root!==undefined && root>y+h*.6 && root<=y+h?root:y+h;
  const baseline=pot?soil:y+h;
  const size=Math.min(224/w,(pot?139:172)/(baseline-y));
  const footing=plant?soil:167;
  const floor=!pot && isBuiltin(work.id)?Math.min(0,6+(footing-y-h)*size):0;
  const cx=x+w/2,cy=pot?147:174;
  const view=`translate(120 ${cy}) scale(${size}) translate(${-cx} ${-baseline})`;
  const base=cy+(soil-baseline)*size;
  const design=plant?look.variant:undefined;
  const side=pot?18:33;
  const frame=design==='breeze'?'matrix(.76 0 -.16 1 0 0)':design==='bonsai'?'scale(1 .66)':
    design==='twins'?`translate(${-side} 0) matrix(.58 0 .1 .8 0 0)`:undefined;
  const tilt=frame?`translate(120 ${base}) ${frame} translate(-120 ${-base})`:undefined;
  return {size,cx,cy,baseline,base,floor,view,tilt,design,pot,plant,side};
}
export type Placement=ReturnType<typeof placement>;

type Support=NonNullable<Appearance['variant']>;

// A small trellis frames a new shoot. As the plant fills out, grow the
// support about the soil line. The shadow uses exactly the same scale.
export function supportScale(style:Support,base:number,potted:boolean,time:number){
  const t=Math.min(1,Math.max(0,time/.92));
  const start=style==='ivy'||style==='bouquet'?.5:style==='arch'||style==='trellis'?.66:.73;
  const full=style==='bonsai'?(potted?.47:.9):style==='bouquet'?1:Math.min(1,base/(style==='ivy'?162:152));
  return full*(start+(1-start)*t*t*(3-2*t));
}

export function supportTransform(style:Support,base:number,potted:boolean,time:number){
  return `translate(120 ${base}) scale(${+supportScale(style,base,potted,time).toFixed(4)})`;
}
