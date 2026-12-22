import { type Builtin } from './catalogue';
import { art, blade, dark, extend, fill, grow, idle, part, round, shade, shine, stroke, tap, unfold, white } from './ink';
import type { Frame, Ink, Part, Work } from './work';
import { ferns } from './ferns';
import { bostonFern } from './bostonFern';
import { tree } from './trees';
import { flowering, succulent, wisteria } from './blossoms';

export function plant(id:Builtin):Work {
  switch(id){
    case 'boston-fern': return bostonFern();
    case 'nest': case 'staghorn': case 'maidenhair': case 'harefoot':return ferns(id);
    case 'oak': case 'ginkgo': case 'maple': case 'pine': return tree(id);
    case 'bamboo': return bamboo();
    case 'cactus': case 'echeveria':return succulent(id);
    case 'rose': case 'sunflower': case 'lavender': case 'tulip': case 'lotus': return flowering(id);
    case 'wisteria':return wisteria();
    default:throw new Error('Unknown plant');
  }
}

function bamboo() {
  const parts:Part[]=[];
  // The first sheathed spear opens from the base. Its point stays on
  // the terminal node until the first branches are long enough to read.
  const sheaths=[
    fill('M-11 -1Q-21 -10 -9 -40Q-5 -54 -2 -62Q15 -42 15 -10Q14 2 -11 -1Z','$stem'),
    fill('M-2 -43Q-8 -53 -4 -67Q-1 -58 4 -54L6 -60Q9 -51 3 -42Z','$leaf'),
    fill('M-11 -33Q-7 -38 -13 -51Q-6 -43 7 -42Q8 -33 -10 -24Z','$tip'),
    fill('M-13 -18Q-16 -32 -12 -40Q-7 -35 3 -33Q14 -31 15 -22Q4 -13 -13 -18Z','$leaf'),
    fill('M-12 -9C-11 -21 7 -25 10 -43Q13 -32 11 -25Q1 -13 -12 -9Z','$tip'),
    fill('M-12 -2Q-15 -23 -19 -29C-9 -17 7 -22 14 -10Q12 1 -12 -2Z','$stem'),
    fill('M-11 -2C-9 -15 13 -14 17 -26Q18 -13 13 -5Q8 1 -11 -2Z','$leaf'),
    shade('M-1 -57Q7 -42 8 -30L12 -31L10 -18L16 -22Q15 -2 5 -2Q9 -23 -1 -57Z',.29),
    shine('M-9 -6Q-1 -14 12 -17Q-1 -11 -9 -6M-11 -13Q-13 -20 -14 -22L-6 -18ZM-6 -31L-10 -38L1 -33Z',.43),
    stroke('M-12 -3Q-6 -11 4 -12M-9 -17Q3 -21 10 -35M-6 -38L2 -41M-3 -45L-2 -53',white,1.22,.69),
  ];
  const tip=[
    fill('M-9 2C-8 -19 -12 -24 -17 -44Q-2 -34 2 -20L5 -55Q16 -35 7 3Q0 7 -9 2Z','$leaf'),
    blade(-3,-12,6,-67,5.6,'$tip',-3),blade(2,-7,19,-40,4.8,'$leaf',4),
    stroke('M-6 0L3 -30M2 -3Q2 -13 -8 -29',white,1.44,.64),
  ];
  const canes=[
    [120,3,139,.062,.65],[109,-15,114,.29,.92],[136,19,99,.52,1],
    [97,-29,79,.73,1],[143,32,82,1.21,1.5],
  ];
  for(const [i,[origin,angle,height,from,to]] of canes.entries()){
    const paths:Ink[]=[
      fill(`M-6 -2L-4 -${height}L4 -${height}L6 -2Q1 2 -6 -2Z`,'$stem'),
      shade(`M1 -.3L1 -${height}L4 -${height}L6 -2Q4 0 1 -.3Z`,.37),
      shine(`M-4 -2L-3 -${height}L0 -${height}L-1 -1Z`,.36),
    ];
    const count=i>2?4:5;
    for(let j=1;j<=count;j++){
      const y=round(-height*j/count);
      paths.push(fill(`M-6 ${y}q6 -4 12 0l-1 4h-10Z`,'$leaf'),
        stroke(`M-6 ${y}q6 -3 12 0`,'$tip',2.8),
        stroke(`M-5 ${y+3}q6 -2 10 0`,dark,1.24,.53));
    }
    const root={x:origin,y:165};
    const name='cane-'+i;
    const frames:Frame[]=[{at:from,...root,angle:angle*.65,sx:.65,sy:.12,opacity:0},
      {at:round(from+.09),...root,angle:angle*.68,sx:.9,sy:.38},
      {at:to,...root,angle}];
    if(!i)frames.push({at:1.75,...root,angle:3},{at:2,...root,sy:1.09,angle:6});
    parts.push(part(name,paths,[0,0],{frames,motion:[idle(1.34,5750+i*409,i*470),tap(i%2?-3:3),grow(0,.027)]}));
    const top=round(from+(to-from)*.36);
    parts.push(part('sheath-'+i,tip,[0,0],{parent:name,
      frames:[{at:from,y:-height,sx:.56,sy:1.08},{at:top,y:-height,sx:.54,sy:.66},
        {at:to,y:-height,sx:.66,sy:.38}],motion:[idle(1.57),tap(6)]}));
    for(const j of [2,count-1]){
      const y=round(-height*j/count),s=(j===2?1:-1)*(i%2?1:-1);
      const foliage=[stroke(`M0 ${y}q${25*s} -28 ${48*s} -17`,'$stem',2.4),
        blade(8*s,y-8,20*s,y-39,5.4,'$leaf',-s*4),blade(19*s,y-15,48*s,y-39,5.3,'$tip',-s*2),
        blade(28*s,y-18,51*s,y+4,5.4,'$leaf',-s*5),blade(39*s,y-19,68*s,y-11,4.2,'$leaf',-s*4),
        blade(17*s,y-14,24*s,y+12,4.8,'$leaf',-s*4),
        stroke(`M${9*s} ${y-9}l${10*s} -23M${30*s} ${y-17}l${16*s} 14`,white,1.1,.63)];
      const begin=round(i===4?1.5:i?top:j===2?.21:.34);
      const close=round(i===4?1.75:Math.min(1,begin+.29));
      parts.push(part(`sprig-${i}-${j}`,foliage,[0,y],{parent:name,frames:unfold(begin,close,-s*41,i===4?.84:i>2?.61:i?.77:.94),
        motion:[idle(3*s,3340+i*132+j*164,i*273+j*140),tap(9*s,0,i*35+j*22)]}));
    }
  }
  // Leave the first sheaths curled around the lower node as it rises.
  // The cane carries only the smaller, moving tip.
  parts.push(part('shoot',sheaths,[0,0],{frames:[
    {at:0,x:120,y:165,sx:.88,sy:.77},{at:.21,x:120,y:165,sx:.96,sy:.82},
    {at:.34,x:120,y:165,sx:.91,sy:.71},{at:.56,x:120,y:165,sx:.68,sy:.37,opacity:0}],
    motion:[idle(.88,4250),tap(-3.7,0,53),grow(1,.055)]}));
  for(const [i,[x,a]] of [[143,19],[128,-6],[100,-24]].entries())parts.push(part('spear-'+i,sheaths,[0,0],{
    frames:extend(i===0?1:4).map(f=>({...f,x,y:165,angle:a,sy:round((f.sy??1)*(i?.73:.86)),sx:round((f.sx??1)*.74)})),
    ...(i===2 && {variant:'alternate'}),motion:[idle(.8),tap(2)]}));
  return art('bamboo','plant',{leaf:'#416a43',stem:'#739449',tip:'#a4bc5f'},parts);
}
