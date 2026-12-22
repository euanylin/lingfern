import { art, blade, dark, extend, fill, grow, idle, motif, oval, part, round, shade, shine, stroke, tap, unfold, white, xy } from './ink';
import type { Frame, Ink, Part, Point } from './work';

type Flower='sunflower'|'lavender'|'rose'|'lotus'|'tulip';
const colors={
  sunflower:['#395e3a','#77a534','#f3ab19','#6e3620'],
  lavender:['#457367','#6d9d89','#8470bb','#c6afea'],
  rose:['#225a48','#4a9167','#c73953','#ff998a'],
  lotus:['#317966','#65ab87','#e58aaa','#f4bf52'],
  tulip:['#3c7856','#7aa655','#dc6751','#ffbd65'],
};
function rosette(x:number,y:number,n:number,r:number,length:number,color:string,offset=0) {
  const petals:Ink[]=[],ribs:string[]=[];
  for (let i=0;i<n;i++) {
    const a=Math.PI*2*i/n+offset, w=length*Math.PI*.8/n;
    const p=(t:number,l:number)=>xy(x+Math.cos(a)*(r+length*t)-Math.sin(a)*l*w,y+Math.sin(a)*(r+length*t)+Math.cos(a)*l*w);
    const d=`M${p(0,0)}C${p(.63,2.1)} ${p(.88,.85)} ${p(1,0)}C${p(.88,-.85)} ${p(.63,-2.1)} ${p(0,0)}Z`;
    petals.push(fill(d,color),i%2?shine(d,.24):shade(d,.12));
    if(length>20 && i%2===0)ribs.push(`M${p(.14,0)}Q${p(.73,-1.4)} ${p(.96,0)}Q${p(.53,-.46)} ${p(.14,0)}Z`);
  }
  if(ribs.length)petals.push(shine(ribs.join(''),.48));
  return petals;
}

// At the tip of the growing stem, a folded bud overlaps the opening
// corolla. The calyx, ribs and petals all inherit the same stem motion.
function bud(type:Flower):Ink[] {
  if(type==='sunflower')return [
    // Interlock two rows of pointed bracts around the folded ray florets.
    fill('M-3 4Q-14 2 -19 -10L-15 -9Q-17 -15 -15 -20L-10 -16L-8 -24L-3 -19L1 -26L6 -20L12 -23L13 -15L17 -17Q20 -8 13 -4L16 -4Q8 5 -3 4Z','$stem'),
    fill('M-14 -12L-12 -20L-6 -17L-6 -23L-1 -19L3 -24L6 -18L11 -20L13 -12L6 -5L-12 -7Z','$flower'),
    shine('M-11 -18L-7 -14L-7 -10L-10 -12ZM-5 -21L-1 -17L-1 -12ZM3 -21L4 -12L1 -16Z',.56),
    fill('M-1 4Q-16 0 -17 -16L-7 -10L-9 -19L0 -12L8 -19L7 -11L16 -15Q16 1 -1 4Z','$leaf'),
    shade('M-15 -12L-5 -5L-5 -13L0 -6L5 -13L5 -5L14 -12Q11 1 -1 4Q-9 1 -15 -12Z',.32),
    fill('M0 6Q-9 6 -16 -5Q-9 -6 -4 -2Q-6 -11 0 -16Q5 -11 4 -4L14 -9Q10 2 0 6Z','$leaf'),
    stroke('M0 3L0 -10M-3 3L-11 -3M3 2L9 -4',white,1.12,.54),
    shine('M-15 -14L-9 -10L-8 -7ZM-8 -17L-2 -12L-2 -9ZM-4 -5L0 -14L-1 -5Z',.34),
  ];
  if(type==='lavender')return [
    stroke('M0 3Q2 -23 -1 -48','$stem',2.6),
    ...Array.from({length:7},(_,i)=>oval(i%2?2.9:-2.9,-5-i*6.4,4.6-i*.28,6.5,i%3?'$flower':'$tip')),
    oval(0,-46,3.7,6.4,'$flower'),
  ];
  if(type==='lotus')return [
    fill('M0 5Q-27 -4 0 -44Q26 -16 0 5Z','$flower'),
    shade('M0 4Q10 -8 0 -44Q24 -12 0 4Z'),shine('M-2 -34Q-11 -19 -6 -7Q-14 -19 -2 -34'),
    fill('M0 4Q-13 -1 -15 -14L0 -3L14 -16Q11 -1 0 4Z','$leaf'),
  ];
  if(type==='tulip')return [
    fill('M0 4Q-18 -1 -14 -31Q-8 -40 0 -44Q18 -39 15 -16Q13 3 0 4Z','$flower'),
    shade('M0 4Q0 -29 11 -35Q21 -12 0 4Z'),
    stroke('M-9 -33Q-2 -28 0 -8Q1 -23 10 -33','$tip',2),
    shine('M-10 -30Q-16 -14 -5 -6Q-10 -16 -10 -30'),
  ];
  return [
    fill('M-13 -7Q-22 -24 -10 -32Q-2 -41 8 -34C19 -32 21 -9 0 1Z','$flower'),
    shade('M-8 -6Q19 -23 8 -34Q21 -29 13 -14L0 1Z'),
    stroke('M-11 -30Q2 -27 6 -17M-5 -31Q4 -36 10 -29Q16 -21 -7 -13','$tip',2.8),
    fill('M0 5Q-17 -1 -18 -23L-8 -12L-4 -16L2 -4L17 -18Q16 -2 0 5Z','$stem'),
    stroke('M-12 -12Q-8 -4 -1 0',white,1.8,.48),
  ];
}
type Bloom=[x:number,y:number,from:number,budAt:number,open:number,full:number,size:number,tilt:number];
function flower(type:Flower,index:number,[, ,from,start,at,full,size,tilt]:Bloom) {
  const parent='stem-'+index;
  const stem=parent+'-bud';
  const parts:Part[]=[];
  const pos=(t:number,scale:number,angle=0):Frame=>({at:t,angle:tilt+angle,sx:scale*size,sy:scale*size});
  const when=(t:number)=>round(at+t*(full-at));
  const main=type==='sunflower' ? [
    oval(0,0,21,21,'$tip'),oval(0,0,15,15,'$tip'),oval(0,0,14,14,dark,.22),
    stroke('M-17 -1Q-14 -19 5 -17M11 14Q19 7 17 -4','$flower',2,.55),
    stroke('M-12 -7L-10 -9M-8 -12L-5 -13M9 10L11 8',white,1.6,.44),
    ...Array.from({length:index?7:15},(_,i)=>oval(Math.cos(i*2.4)*Math.sqrt(i)*3.7,Math.sin(i*2.4)*Math.sqrt(i)*3.7,1.44,1.44,'$flower',.78)),
  ] : type==='rose' ? [
    fill('M-26 0Q-38 -23 -17 -26Q-9 -40 10 -32C32 -35 38 -12 28 -3C33 17 9 27 -8 22Q-33 23 -26 0Z','$flower'),
    shade('M-27 -7Q-1 8 18 -16Q21 -24 15 -30Q32 -22 28 -5Q23 20 -12 15Z',.26),
    fill('M-15 -14C-17 -30 10 -30 14 -14Q18 0 -3 0Q-16 -2 -11 -14Q-4 -24 6 -13Q8 -6 -3 -8Q1 -14 -9 -11Q-9 -3 -1 -4Q17 -8 6 -20Q-8 -28 -15 -14Z','$tip'),
    shine('M-22 -23Q-27 5 6 9Q-32 13 -27 -11Z'),
    fill('M-27 -4Q6 15 30 -11Q25 21 4 20Q-21 25 -27 -4Z','$flower'),
    shade('M-28 -6Q-12 8 11 4L18 1Q7 12 -6 12L-2 15Q-18 14 -28 -6Z',.28),
    shade('M-26 -8Q-24 -20 -15 -25Q-19 -12 -10 -8Q-25 -11 -20 0Z',.29),
    shine('M-15 -24Q-7 -37 13 -29L9 -25Q-3 -31 -15 -24M-20 12Q-6 22 10 15Q5 24 -11 19Z',.49),
    fill('M0 4Q26 -9 16 -22Q33 -12 25 -5Q18 4 0 4Z','$tip',.8),
    stroke('M-12 -16Q-5 -24 6 -17M-23 -16Q-29 -12 -22 -4M-19 3Q-14 9 -8 10M2 13Q17 10 22 4',white,1.45,.53),
    stroke('M-24 0Q7 18 26 -6M-20 -17Q-18 -26 -12 -26','$tip',2),
  ] : type==='lotus' ? [
    ...[-1,1].flatMap(s=>[
      fill(`M0 4Q${s*15} -16 ${s*47} -12Q${s*37} 6 0 4Z`,'$flower'),
      fill(`M0 3Q${s*3} -25 ${s*29} -39Q${s*38} -9 0 3Z`,'$flower'),
      shade(`M0 3Q${s*16} -10 ${s*29} -39Q${s*34} -8 0 3Z`,.12),
      stroke(`M0 1Q${s*8} -20 ${s*26} -35`,white,1.7,.46),
    ]),
    fill('M0 4Q-26 -10 0 -48Q24 -11 0 4Z','$flower'),
    shine('M0 0Q-20 -16 0 -48Q-9 -23 0 0Z'),
    fill('M-2 -7Q-19 -11 -23 -31Q-6 -27 0 -13Q3 -26 22 -32Q21 -14 2 -6Z','$flower'),
    stroke('M-22 -30Q-12 -14 0 -8Q9 -12 21 -30M0 -23L-1 -39',white,1.55,.66),
    oval(0,-7,13,6,'$tip'),stroke('M-8 -9l-1 -5M-3 -8L-3 -16M3 -9L4 -15M9 -7L12 -12','$tip',2.3),
    ...[-11,-6,0,6,11].map((x,i)=>oval(x,-13-i%2*3,2.1,2.8,'$tip')),
    stroke('M-11 -14L-10 -16M-6 -17L-5 -18M0 -14L1 -15M6 -17L7 -18',white,1.6,.87),
    fill('M-42 -16Q-18 -17 0 -4Q18 -17 42 -16Q26 10 0 9Q-19 11 -42 -16','$flower'),
    stroke('M-38 -14Q-9 5 0 4Q17 3 38 -14',white,1.8,.56),
    fill('M-19 5Q-13 -4 0 -9Q16 -4 19 4Q0 16 -19 5Z','$flower'),
    shine('M-17 4Q-8 -2 0 -9Q0 3 11 7Q-3 11 -17 4Z'),
  ] : type==='tulip' ? [
    fill('M-23 -34Q-14 -40 0 -43Q19 -43 23 -34L20 -8Q-2 22 -21 -8Z','$flower'),
    shade('M-16 -32Q-8 -43 0 -43Q20 -36 17 -25L0 4Z',.23),
    fill('M-25 -40C-9 -36 7 -16 8 6C-17 12 -29 -12 -25 -40Z','$flower'),
    shine('M-23 -36Q-18 -17 -6 0Q-17 -5 -23 -36Z',.39),
    fill('M-12 4C-2 -6 3 -30 24 -39Q30 -9 9 5Q-2 10 -12 4Z','$flower'),
    stroke('M-9 4Q0 -4 6 -18Q9 -25 20 -34','$tip',2.4),
    shade('M5 5Q18 -6 22 -25Q23 -1 5 5'),
    shine('M-24 -40Q-12 -33 -6 -19Q-15 -28 -23 -30ZM7 -18Q14 -34 25 -39L23 -31Z',.38),
    stroke('M-6 0Q-8 -12 -17 -22M-3 -7L-9 -25M1 -1L9 -13M-18 -36L-10 -29','$tip',1.55,.69),
    stroke('M9 -5Q16 -11 18 -22',white,1.3,.58),
  ] : [
    stroke('M0 3Q2 -20 0 -60','$stem',2.2),
    ...Array.from({length:6},(_,j)=>[-1,1].flatMap(s=>{
      const y=-j*10-(s===1?2:0),x=round((13-j*1.26)*s);
      return [fill(`M0 ${y+2}Q${x} ${y} ${x} ${y-6}C${x} ${y-12} -2 ${y-7} 0 ${y+2}Z`,'$flower'),
        oval(x*.82,y-6,2.65,2.41,'$tip',j%3?.76:.45),
        ...(j%2?[]:[stroke(`M${x*.48} ${y-6}l${x*.33} -3`,white,1.35,.76)])];
    })).flat(),oval(0,-60,3.3,5.4,'$flower'),
  ];
  const folded=at===full;
  const sprout=!index && (type==='rose'||type==='sunflower');
  const first:Frame=sprout?{...pos(round(start-.05),.11),opacity:0}:pos(from,.34);
  const ready=pos(round(start+Math.min(.18,.79*(at-start))),index?.84:.95,5);
  const closed:Frame[]=[first,pos(start,sprout?.34:.48,7),ready];
  if(type==='tulip' && !folded){
    // The same cup opens from the base outwards. Keep each petal, edge
    // and highlight on the flower while its two lips separate.
    const foldedCup=[
      'M-12 -31Q-8 -40 0 -44Q9 -41 12 -30L10 -8Q-2 18 -11 -8Z',
      'M-9 -32Q-5 -41 0 -44Q10 -36 10 -24L0 4Z',
      'M-7 -40C1 -33 6 -15 5 4C-14 5 -20 -28 -7 -40Z',
      'M-8 -37Q-12 -19 -5 0Q-17 -9 -8 -37Z',
      'M-7 3C-1 -13 -5 -28 6 -41Q21 -17 6 3Q-1 7 -7 3Z',
      'M-4 3Q-3 -13 -1 -20Q0 -31 5 -38',
      'M4 4Q11 -10 10 -27Q15 -5 4 4',
      'M-7 -40Q-4 -34 -3 -22Q-7 -30 -10 -33ZM-1 -20Q1 -35 6 -41L6 -33Z',
      'M-5 0Q-6 -11 -10 -22M-3 -7L-5 -25M1 -1L5 -13M-8 -36L-6 -29',
      'M7 -5Q11 -11 10 -22',
    ];
    const petals=main.map(({d,...ink},i)=>({...ink,d:foldedCup[i],morph:{from:at,to:full,d}}));
    return [part(stem,petals,[0,0],{parent,frames:[...closed,pos(at,.96,2),pos(full,1)],
      motion:[idle(1.87,4120+index*311,index*430),tap(-6,0,index*69),grow(2,.03,index*50)]})];
  }
  // Hold the folded calyx until the new petals cover it. Fading both
  // layers at the same time makes a hole in the middle of the blossom.
  if(!folded)closed.push(pos(at,.98),pos(when(.21),.98),{...pos(when(.52),.77),opacity:0});
  else closed.push(pos(full,1));
  parts.push(part(parent+'-closed',bud(type),[0,0],{parent,frames:closed,motion:[idle(1.7,4740+index*180),tap(-4)]}));
  if(folded)return parts;

  const side=index>0,disc=type==='sunflower',rose=type==='rose';
  const lift=(rose?-17:disc?-8:0)*size;
  const rise=round(lift*Math.cos(tilt*Math.PI/180)),x=round(-lift*Math.sin(tilt*Math.PI/180));
  const show:Frame[]=[
    {...pos(at,.74,6),x,y:rise*.9,opacity:0},
    {...pos(when(.18),.88,3),x,y:rise},
    {...pos(full,1),x,y:rise,sx:size*(side&&disc?.76:1)},
  ];
  if(disc && !index)show.push({...pos(1.5,1.02),x,y:rise},{...pos(1.75,1.11,17),x:1.3,y:rise+4,sx:1.04},{...pos(2,1.13,19),x:1.6,y:rise+5,sx:1.05});
  else if(rose && side && full<1)show.push({...pos(1.64,1.04,11),x,y:rise});
  parts.push(part(stem,[],[0,0],{parent,frames:show,
    motion:[idle(1.87,4120+index*311,index*430),tap(-6,0,index*69),grow(2,.03,index*50)]}));
  if(disc)for(let i=0;i<2;i++)parts.push(part(stem+'-corolla-'+i,
    rosette(0,0,index?9:14,13,29-i*4,'$flower',i*Math.PI/(index?9:14)),[0,0],{parent:stem,
      frames:[{at:when(i*.08),sx:.53,sy:.48},{at:when(.69+i*.17)}],
      motion:[idle(i?1:-1,6340+i*2300,i*990),tap(6-i*15)]}));
  if(rose)parts.push(part(stem+'-outer',rosette(0,-2,8,4,34,'$flower',.21),[0,0],
    {parent:stem,frames:unfold(when(.38),full,-11),motion:[idle(-1.7,4290),tap(8)]}));
  if(type==='lavender'){
    // Open the lower pairs first, leaving a small space between whorls.
    const levels=main.slice(1,-1);
    parts.push(part(stem+'-axis',[main[0],main.at(-1)!],[0,0],{parent:stem}));
    for(let j=0;j<6;j++){
      const y=j?-10*j:0;
      parts.push(part(`floret-${index}-${j}`,levels.splice(0,j%2?4:6),[0,y],
        {parent:stem,frames:[{at:when(.112*j),sx:.4,sy:.59},{at:when(.112*j+.34)}]}));
    }
  }else parts.push(part(stem+'-bloom',main,[0,0],{parent:stem,
    frames:[{at,sx:.57,sy:.92},{at:when(.51),sx:disc?.89:.83,sy:.99},
      {at:full,sx:rose&&index?.85:1}],motion:[idle(-1.2,3530+index*290,427),tap(3)]}));
  return parts;
}

const blossoms:Record<Flower,Bloom[]>={
  sunflower:[
    [114,62,0,.25,.43,.83,1,-7],[57,99,.52,.6,.86,1.06,.59,-28],
    [182,116,.97,1.04,1.25,1.5,.61,24],[182,57,1.74,1.85,2,2,.91,24],
  ],
  rose:[
    [121,69,0,.23,.45,.91,1,-8],[58,111,.45,.56,.9,1.16,.75,-26],
    [180,112,.67,.8,1.5,1.75,.72,29],[65,46,1,1.25,1.5,1.5,.79,-21],
    [176,54,1.7,1.85,2,2,.71,17],
  ],
  lavender:[
    [115,78,.075,.28,.43,.8,1,1],[87,98,.22,.36,.52,.86,.83,-9],
    [151,88,.32,.47,.6,.88,.9,9],[59,118,.47,.55,.78,1,.78,-16],
    [171,125,.56,.63,.82,1,.78,16],[61,89,1,1.21,1.32,1.5,.82,-16],
    [139,128,1.45,1.52,1.62,1.75,.84,19],[110,137,1.75,1.8,1.89,2,.72,-7],
  ],
  tulip:[
    [118,68,.18,.28,.45,.86,1.13,-8],[180,87,.58,.7,.83,1.05,.82,20],
    [60,91,1.24,1.34,1.5,1.75,.86,-17],[147,118,1.72,1.79,2,2,.72,12],
  ],
  lotus:[
    [124,68,.37,.456,.635,1,1.03,6],[63,102,.72,.78,.92,1,.66,-9],
    [165,44,1.73,1.81,2,2,.73,12],
  ],
};

function branch(type:'sunflower'|'rose',s:number,x:number,y:number,k:number):Ink[]{
  const m=motif(x,y,0,k*s,k);
  if(type==='sunflower')return [
    stroke(m('M0 0Q9 -9 18 -8'),'$stem',3.35),
    fill(m('M12 -7C5 -25 39 -33 62 -1Q55 -3 48 3L45 2Q26 18 17 7L14 8Q6 4 12 -7Z'),'$leaf'),
    shade(m('M11 -7Q41 -19 61 -1Q42 -5 35 -7L19 3L22 -5Z'),.22),
    stroke(m('M10 -7Q37 -15 55 -3M27 -9L22 -18M28 -9L22 3M41 -7L35 -16M42 -8L36 4'),'$stem',1.64,.79),
    shine(m('M12 -10Q15 -31 45 -15Q22 -20 12 -10Z'),.36),
  ];
  return [
    stroke(m('M0 0Q17 -7 38 -21'),'$stem',2.4),
    ...[[8,-4,22],[16,-8,110],[29,-16,24],[31,-17,108],[38,-21,56]].flatMap(([dx,dy,a],i)=>{
      const p=motif(x+s*k*dx,y+k*dy,a*s,k*(i===4?1.16:.94));
      return [fill(p('M0 0Q-13 -5 -9 -17L-7 -16L-5 -22L-3 -21L1 -27L4 -21L6 -22L7 -16L9 -17Q11 -6 0 0Z'),i%3?'$leaf':'$stem'),
        stroke(p('M0 -1L1 -22M0 -8L-5 -13M0 -12L5 -16'),white,1.04,.57)];
    }),
  ];
}

function stem(type:Flower,index:number,spec:Bloom):Part[]{
  const [tx,ty,from,budAt]=spec,rose=type==='rose',sun=type==='sunflower',lav=type==='lavender';
  const s=index%2?-1:1;
  // A side branch grows out of a node on the curved main stem. Work in
  // the parent's local space so the junction survives every sway.
  const lateral=(sun||rose) && index>0;
  const [mx,my]=blossoms[type][0];
  const t=[0,.78,.66,.58,.82][index]??0;
  const x=lateral?tx-mx:tx,y=lateral?ty-my:ty;
  const dx=lateral?round(t*t*(120-mx)+2*t*(1-t)*10)-x:120-x;
  const dy=lateral?round(t*(165-my))-y:(type==='lotus'?158:165)-y;
  const control=lateral?dx*.16:index?dx*.25:s*(type==='lotus'?15:10);
  const d=`M${xy(dx,dy)}Q${xy(control,dy*.5)} 0 0`;
  const data=[stroke(d,'$stem',lav?2.78:index?3.33:sun?5.46:4.3),stroke(d,white,lav?.77:1.1,.29)];
  const id='stem-'+index;
  const f=(at:number,sx:number,sy:number,angle=0,opacity=1):Frame=>({at,x,y,sx,sy,opacity,angle});
  const ready=round(Math.min(2,budAt+.08));
  const frames=[f(from,.16,.09,-6*s,0),f(round(from+.46*(ready-from)),.61,.54,-2*s),f(ready,1,1)];
  if((sun||rose)&&!index)frames.splice(0,3,f(0,.54,.27),f(.2,.88,.62),f(.41,.96,.83),f(.73,1,1));
  if(!index && sun)frames.push(f(1.5,1,1),f(1.75,1,.99,6),f(2,1,.98,7));
  else if(lav&&index===4)frames.push(f(1.5,1,1),f(1.75,1.16,1.2,8),f(2,1.17,1.19,9));
  else if(index && ready<1)frames.push(f(1.01,1,1),f(2,1.06,1.08,2*s));
  const items=[part(id,data,[dx,dy],{...(lateral && {parent:'stem-0'}),frames,motion:[idle(s*1.52,4690+index*271,index*410),tap(3.6*s,0,index*44),grow(1.1,.018)]})];
  if(sun||rose){
    for(const [i,side] of (index?[s]:[-1,1,1]).entries()){
      const t=index?.48:(sun?[.4,.31,.57]:[.56,.46,.79])[i],node:Point=[round(t*t*dx+2*t*(1-t)*control),round(t*dy)];
      const first=index?from:(sun?[.008,.062,.31]:[.04,.082,.33])[i];
      items.push(part(id+'-leaves-'+i,branch(rose?'rose':'sunflower',side,...node,index?.6:i===2?.71:.92),node,{
        parent:id,frames:unfold(first,round(Math.min(first+(index?.21:.25),2)),side*22),motion:[idle(side*2.35),tap(side*6)]}));
    }
    if(sun&&!index)items.push(part('apex',[
      blade(0,4,-13,-13,5.1,'$leaf',1.1),blade(0,4,11,-15,6.3,'$stem',-1.2),
      stroke('M0 3L-9 -8M1 1L7 -10',white,1.15,.55),
    ],[0,0],{parent:id,frames:[{at:0,sx:.69,sy:1.38},{at:.2},{at:.32,sx:.76,sy:.52,opacity:0}],
      motion:[idle(-2),tap(5)]}));
    if(!index)items.push(part('seedling',rose?[
      stroke('M0 4Q-8 -8 -16 -17M0 2Q9 -7 17 -12M0 2Q3 -15 1 -24','$stem',3.8),
      fill('M-10 -10Q-31 -11 -33 -27L-30 -25L-33 -34L-22 -31L-23 -34Q-5 -31 -10 -10Z','$leaf'),
      fill('M12 -9Q9 -26 31 -28L29 -25L36 -26L34 -18L37 -19Q30 -5 12 -9Z','$leaf'),
      fill('M1 -16Q-14 -24 -4 -43L-2 -40L2 -48L7 -38L9 -41Q14 -21 1 -16Z','$stem'),
      stroke('M1 -19L1 -38M-10 -10L-27 -28M14 -10L30 -22M-16 -16L-23 -16M-19 -20L-19 -26M20 -15L21 -20',white,1.5,.59),
    ]:[blade(0,6,-47,-16,19,'$leaf',11),blade(0,6,45,-24,17,'$leaf',-8),
      stroke('M0 6Q-21 -10 -41 -14M0 6Q23 -11 41 -18','$stem',1.55)],
    // Cotyledons remain on a lower node as the true leaves develop above.
    rose?[0,0]:[0,6],{parent:id,frames:rose?[
      {at:0,sy:2.36,sx:1.16},{at:.16,sy:1.52,sx:.98},{at:.23,sy:1.14,sx:.81,opacity:.74},
      {at:.35,sx:.36,sy:.44,opacity:0},
    ]:[
      {at:0,x:6.9,y:55.8,sy:2.84,sx:1.24},{at:.18,x:6.9,y:55.8,sy:1.26,sx:1.02},
      {at:.3,x:6.9,y:55.8,sx:.86,sy:.82,angle:-7},{at:.49,x:6.9,y:55.8,sx:.66,sy:.47,angle:-10,opacity:0},
    ],motion:[idle(-1.8,4240),tap(-5.2,0,115)]}));
  }
  return [...items,...flower(type,index,spec)];
}

function lotusPads():Part[]{
  const base:Point=[120,158],parts:Part[]=[];
  const lily=(x:number,y:number,w:number,h:number,turn:number,from:number,to:number,near:boolean)=>{
    const m=motif(x,y,turn,w,h);
    const outline=m('M-42 0Q-38 -24 1 -20Q46 -21 43 1Q42 19 3 20Q-46 19 -42 0Z');
    const d=`M120 158Q${xy(120+(x-120)*.86,Math.min(158,y+31))} ${xy(x,y)}`;
    const age=from===0?[{at:0,sx:.36,sy:.49},{at:.19,sx:.97,sy:1},{at:.48},{at:1,sx:1.11,sy:1.04}]:unfold(from,to,turn);
    parts.push(part('pad-'+parts.length,[stroke(d,'$stem',3.2),stroke(d,white,.82,.46),
      fill(outline,near?'$leaf':'$stem'),
      shade(m('M-37 6Q-10 21 43 0Q38 19 5 20Q-28 19 -37 6Z'),.26),
      shine(m('M-37 -3Q-34 -22 25 -17Q-17 -17 -37 -3Z'),.35),
      stroke(m('M-38 -3L0 1L29 12M-21 11L0 1L35 -8M-21 -13L0 1L10 -18M0 1L39 2M0 1L2 16'),white,1.22,.44),
      oval(x,y,3.9,2.25,'$leaf'),oval(x-17*w,y-3,3.5,1.95,white,.76),oval(x-12*w,y+1,1.64,1.2,white,.69),
    ],base,{frames:age,motion:[idle(near?.51:1.1,5320+x*5,x*4),tap(near?1:3.2),grow(1,.028)]}));
  };
  lily(176,111,.95,1.16,15,.22,.52,false);
  lily(61,125,.83,.71,-9,.41,.83,false);
  lily(58,72,.9,1.01,-19,1.25,1.5,true);
  const far=parts.length;
  lily(89,151,.97,.5,-3,0,.24,true);
  lily(160,149,1.14,.55,2,.52,.88,true);
  lily(70,139,.86,.63,4,1.75,2,false);
  const rolled=[
    stroke('M120 158Q93 132 106 94','$stem',3.6),
    fill('M106 107Q84 79 110 58Q124 86 106 107Z','$leaf'),
    shine('M106 107Q97 79 110 58Q105 85 106 107Z',.48),
    stroke('M105 105Q116 84 110 61','$stem',2),
    oval(110,61,4.5,2.4,'$stem'),
  ];
  const initial=part('reed',rolled,base,{frames:[{at:0,sx:.9,sy:.61},{at:.21,sx:1.09,sy:.76,angle:6},{at:.49,angle:-8,sy:.94},{at:.76,sx:.33,sy:.8,angle:-12,opacity:0}],
    motion:[idle(2.1),tap(4)]});
  const newLeaf=part('reed-west',rolled,base,{frames:[{at:1,sx:.11,sy:.13,opacity:0,angle:-19},{at:1.25,sx:1.18,sy:1.46,angle:-36},{at:1.39,sy:1.24,angle:-33},{at:1.53,sy:1.11,angle:-33,opacity:0}],
    motion:[idle(2.46),tap(-6)]});
  const pod=part('seed-cup',[
    stroke('M120 158Q163 135 185 87','$stem',3.6),
    fill('M168 78Q188 69 202 85L189 95L181 94Z','$stem'),
    oval(185,79,19,7,'$leaf'),oval(185,78,15,5,white,.17),
    ...[[-9,0],[0,-2],[2,2],[9,1]].map(([a,b])=>oval(185+a,79+b,2.85,1.88,'$stem')),
  ],base,{frames:extend(3,5).map(f=>({...f,sx:(f.sx??1)*1.18,sy:(f.sy??1)*1.27})),motion:[idle(1.8),tap(4)]});
  return [initial,...parts.slice(0,far),newLeaf,pod,...parts.slice(far)];
}

function foliage(id:'tulip'|'lavender'){
  const tulip=id==='tulip';
  const offsets=tulip?[0,0,.16,.36,.62,1,1.75]:[0,0,0,.16,.32,.4,.55,.78,1.75];
  return offsets.map((from,i)=>{
    const s=tulip&&i===5||i%2===0?-1:1,side=tulip && i===5?107:120;
    const h=tulip?[84,73,89,66,38,53,113][i]:[69,65,59,78,79,62,78,55,52][i];
    const w=s*(tulip?[36,31,45,53,56,78,30][i]:[24,22,12,40,53,62,68,81,78][i]);
    const m=motif(side,165,0,w/53,h/96);
    const paths=tulip?[
      fill(m('M0 0C-3 -40 28 -35 53 -96C57 -60 54 -11 0 0Z'),i===2||i===6?'$stem':'$leaf'),
      shade(m('M0 0Q33 -23 53 -95Q60 -21 0 0Z'),.23),
      shine(m('M1 -3Q8 -28 24 -44Q46 -71 53 -96Q42 -38 1 -3Z'),.26),
      stroke(m('M1 -2Q39 -42 51 -86'),white,1.54,.43),
    ]:[
      blade(side,165,side+w,165-h,7,'$leaf',s*9),
      blade(side,164,side+w*1.2,166-h*.71,5.5,'$stem',s*6),
      stroke(m('M2 -6Q26 -28 51 -91'),white,1,.46),
    ];
    const first=tulip?.41:.54;
    return part('leaves-'+i,paths,[side,165],{frames:from?unfold(from,round(Math.min(2,from+.31)),-s*13):[
      {at:0,sx:tulip?.48:.78,sy:first,angle:-s*6},{at:.2,sx:.84,sy:.78},{at:.65},{at:2,angle:s*8,sy:1.08}],
      motion:[idle(s*1.47,4250+i*370,i*310),tap(s*4,0,32*i),...(from?[]:[grow(-s*3,.047,35*i)])]});
  });
}
export function flowering(id:Flower){
  const [stemColor,leaf,paint,tip]=colors[id];
  const stems=blossoms[id].map((s,i)=>stem(id,i,s));
  // Draw the long rear shoots behind the first leaves, after their parent.
  const stalks=id==='rose'||id==='sunflower'?
    [stems[0][0],...stems.slice(3).flat(),...stems[0].slice(1),...stems.slice(1,3).flat()]:stems.flat();
  const parts:Part[]=[];
  if(id==='lotus'){
    const [initial,...pads]=lotusPads();
    parts.push(initial,...pads.slice(0,4),...stalks,...pads.slice(4));
  }else if(id==='tulip'||id==='lavender'){
    const [first,second,...back]=foliage(id);
    parts.push(...back,...stalks,first,second);
  }else parts.push(...stalks);
  parts.push(part('droplets',[oval(0,0,3.24,3.15,'#b9e6e2',.82),oval(-1,-1.2,1.33,1.46,white),
    oval(5,4,2.14,1.96,white,.78)],[0,0],{variant:'alternate',parent:id==='lotus'?'pad-3':
      id==='rose'||id==='sunflower'?'stem-0-leaves-0':'leaves-0',
    frames:[{at:0,x:id==='lotus'?87:id==='rose'?-14:id==='sunflower'?-31:101,y:id==='lotus'?149:id==='rose'?40:id==='sunflower'?51:121}]}));
  return art(id,'plant',{stem:stemColor,leaf,flower:paint,tip},parts);
}

export function wisteria(){
  const root:Point=[120,165];
  const leaves=(x:number,y:number,angle:number,k=1):Ink[]=>{
    const m=motif(x,y,angle,k);
    return [stroke(m('M0 0Q8 -18 37 -25'),'$stem',2.3),
      fill(m('M6 -10Q-5 -13 -2 -31Q12 -24 6 -10M20 -20Q14 -31 23 -40Q29 -26 20 -20M29 -23Q45 -36 55 -28Q47 -17 29 -23Z'),'$leaf'),
      fill(m('M11 -13Q30 -16 35 -2Q23 2 11 -13M21 -19Q38 -24 45 -13Q34 -9 21 -19Z'),'$tip'),
      stroke(m('M2 -24L6 -11M12 -13L29 -5M21 -19L35 -15M24 -21L46 -27'),white,1.13,.5)];
  };
  const parts:Part[]=[
    part('vine',[
      // Keep the lower node and leading shoot fixed as the trunk twists.
      {...stroke('M120 165C121 138 102 125 98 95Q96 88 98 78Q99 55 117 42','$wood',6.7),
        morph:{from:.08,to:.78,d:'M120 165C146 131 98 126 98 95Q96 88 98 78Q105 56 117 42'}},
      {...stroke('M118 164C119 138 100 123 96 95Q94 88 96 78Q97 55 115 42',white,1.5,.39),
        morph:{from:.08,to:.78,d:'M118 164C144 131 96 126 96 95Q94 88 96 78Q103 56 115 42'}},
    ],root,{frames:[{at:0,sx:.54,sy:.34},{at:.2,sx:.71,sy:.56},{at:.4,sx:.84,sy:.76},{at:.79},{at:2,sy:1.04}],
      motion:[idle(.81,6380),tap(-2.2),grow(1,.025)]}),
    part('twine',[
      {...stroke('M120 165Q120 134 106 118C101 108 99 100 98 91Q97 72 107 57L117 43','$stem',3.9),
        morph:{from:.16,to:.83,d:'M120 165Q143 114 108 111C88 110 87 94 99 90Q115 84 105 65L117 43'}},
      shade('M118 159Q129 148 122 133Q134 139 118 159Z',.38),
      fill('M107 116Q96 115 88 107L95 108L91 101Q107 104 107 116Z','$leaf'),
      stroke('M96 106L106 114',white,1.21,.51),
    ],root,{parent:'vine',frames:[{at:.17,opacity:0},{at:.52}]}),
    part('sprig',leaves(117,42,-28,.89),[117,42],{parent:'vine',frames:[
      {at:0,sx:1.39,sy:2.33,angle:24},{at:.2,sx:1.22,sy:1.52,angle:14},{at:.62,sx:.84,sy:.73,angle:22}],
      motion:[idle(2),tap(7)]}),
    part('shoot-west',leaves(98,78,-88,.81),[98,78],{parent:'vine',frames:[{at:0,sx:.79,sy:1.21,angle:12},
        {at:.27,sx:1.05,sy:1.24,angle:-6},{at:.59}],motion:[idle(-2),tap(-5)]}),
    part('vinelet',[stroke('M121 165Q168 158 175 123Q173 110 162 118Q156 125 164 129','$stem',3),
      blade(156,151,197,134,9,'$leaf',-4)],root,{variant:'alternate',frames:unfold(.39,.87),motion:[idle(2),tap(9)]}),
  ];
  const branches=[
    [117,42,156,21,180,49,.07,.4],[98,95,66,62,40,79,.16,.59],
    [177,46,195,53,209,72,1.24,1.5],[123,40,81,16,55,43,1.75,1.94],
  ];
  for(const [i,[a,b,c,d,e,f,from,to]] of branches.entries()){
    const line=`M${a} ${b}Q${c} ${d} ${e} ${f}`;
    parts.push(part('vine-'+i,[stroke(line,i<2?'$wood':'$stem',i<2?5.7:3.8),stroke(line,white,1.51,.36)],[a,b],
      {parent:i>1?'vine-0':'vine',frames:unfold(from,to,i%2?-32:27),motion:[idle(i%2?-1:1),tap(i%2?-3:3)]}));
    parts.push(part('foliage-'+i,leaves(e,f,i%2?-75:19,i===2?.56:.78),[e,f],{
      parent:'vine-'+i,frames:unfold(from,round(to+.04)),motion:[idle(i%2?2:-2),tap(6)]}));
  }
  const curl='M175 44C188 50 215 50 217 29Q216 17 207 21Q198 27 205 31Q210 33 210 27';
  parts.push(part('tendril',[stroke(curl,'$stem',3),...leaves(192,45,-56,.74)],[175,44],
    {parent:'vine-0',frames:extend(1,26),motion:[idle(3.3),tap(-6)]}));
  // Resolve the exact pedicel on each quadratic bough. Short buds at the
  // bottom lengthen last, the open flowers follow the weight of the stem.
  const blooms=[
    [0,.43,.28,.72,9,4],[1,.33,.41,.86,6,-8],[0,.89,.47,.89,8,3],
    [1,.95,.56,.93,7,11],[0,.01,.62,1,6,7],[2,.78,1.34,1.75,7,-3],[3,.79,1.81,2,5,4],
  ];
  for(const [i,[arm,t,from,to,n,angle]] of blooms.entries()){
    const [a,b,c,d,e,f]=branches[arm];
    const x=round(a*(1-t)**2+2*c*t*(1-t)+e*t*t),y=round(b*(1-t)**2+2*d*t*(1-t)+f*t*t);
    const parent='vine-'+arm,axis='raceme-'+i;
    const paths:Ink[]=[stroke(`M0 0Q-5 ${5*n} 2 ${9*n}`,'$stem',1.8)];
    const open:Ink[]=[];
    let buds='';
    for(let j=0;j<n;j++){
      const left=j%2===0?-1:1;
      for(const s of [left,-left]){
        const r=round(1.04-.61*j/n+((i*5+j*3+s+2)%5-2)*.042);
        const m=motif(round(-1.9+j*j/(n*2.1)),8+j*8+(s===left?0:3),s*(3+(j*5+i*9)%11),s*r,r);
        buds+=m('M0 0Q12 -3 10 9Q6 18 1 11Z');
        open.push(fill(m('M0 1C5 -4 21 -1 17 7Q16 11 10 10Q9 17 4 13Q-1 10 0 1Z'),'$flower'),
          shine(m('M2 1Q10 -3 17 4Q10 1 7 8Q6 5 2 1Z'),.46),
          shade(m('M3 6Q8 12 16 7Q13 11 9 10Q7 16 3 6Z'),.29));
      }
    }
    paths.push(fill(buds,'$flower'));
    const width=i===6?.66:i%2?.72:.89;
    const span=to-from;
    parts.push(part(axis,paths,[0,0],{parent,frames:[
      {at:from,x,y,opacity:0,sx:.21,sy:.12,angle:angle*1.4},{at:round(from+.31*span),x,y,angle,sx:.7*width,sy:.48},
      {at:to,x,y,angle,sx:width,sy:i%3===0?1.13:.93}],
      motion:[idle(i%2?2.4:-2.9,3570+i*228,i*459),tap(i%2?-7:8,0,i*39),grow(1.5,.03)]}));
    const mid=Math.floor(n*.55);
    for(const j of [0,1])parts.push(part(`florets-${i}-${j}`,j?open.slice(6*mid):open.slice(0,6*mid),[0,j?mid*8:4],{
      parent:axis,frames:[{at:round(from+span*(j?.62:.28)),sx:.37,opacity:0},{at:round(from+span*(j?1:.7))}]}));
  }
  return art('wisteria','plant',{leaf:'#6c9d65',wood:'#785443',stem:'#426d50',tip:'#9abe6f',flower:'#916dbc'},parts);
}

function cactus():Part[]{
  const parts:Part[]=[];
  // Use actual points on each parent pad. A lower lateral pad grows out
  // of the near side in spring, never as a second unattached plant.
  const pads=[
    [-1,120,165,73,32,0,.56,-3],[0,16,-62,55,20,.077,.45,31],
    [0,-21,-39,51,20,.27,.68,-54],[1,6,-43,42,16,.69,1,-22],
    [0,-23,-18,52,19,1,1.5,-74],[2,-3,-41,39,16,1.75,2,34],
  ];
  for(const [i,[parent,x,y,h,w,from,to,angle]] of pads.entries()){
    const skin:Ink[]=[
      oval(0,-h*.498,w,h*.502,'$leaf'),
      shine(`M${xy(-w*.48,-h*.17)}Q${xy(-w*1.3,-h*.54)} ${xy(-w*.28,-h*.98)}Q${xy(-w*.67,-h*.48)} ${xy(-w*.48,-h*.17)}Z`,.39),
      stroke(`M0 -3Q${xy(-w*.55,-h*.5)} 0 ${5-h}`,'$stem',1.54,.59),
      shade(`M0 0C${xy(w*.93,-1)} ${xy(w*1.6,-h*.8)} 0 ${-h}Q${xy(w,-h*.51)} 0 0`,.23),
    ];
    for(const col of [-1,0,1])for(let j=1;j<=(i?2:3);j++){
      const a=round(col*w*.52),b=round(-j*h/(i?3:4)+(col===0?-4:3));
      skin.push(oval(a,b,2.18,2.19,'$stem',.78),
        stroke(`M${a} ${b}l-2 -3m2 3l3 -2m-3 2v2`,'$tip',i?1.29:1.53));
    }
    const f=(at:number,sx:number,sy:number,turn:number,opacity=1):Frame=>({at,x,y,sx,sy,angle:turn,opacity});
    const frames=i?[f(from,.07,.08,angle*.48,0),f(round((from+to)/2),i===4?.73:.65,i===4?.65:.51,angle*(i===4?.95:.75)),f(to,1,1,angle)]:
      [f(0,.87,.57,0),f(.2,.91,.81,-2),f(.55,1,1,-3)];
    if(to<=1)frames.push(f(2,i?1.08:1.05,i?1.04:1.03,angle));
    parts.push(part('pad-'+i,skin,[0,0],{...(i && {parent:'pad-'+parent}),frames,
      motion:i?[idle(i%2?.93:-.94,5440+i*370,i*426),tap(i%2?3:-3),grow(1,.03)]:
        [idle(.64,5940),tap(-3,0,0,{sx:.046,sy:-.052}),grow(1,.04)]}));
  }
  for(const [i,[parent,x,y,from,at,to,angle]] of [
    [0,-9,-69,.46,.65,.805,-14],[3,4,-40,1.51,1.77,2,7],[4,-5,-45,1.44,1.59,1.83,42],
  ].entries()){
    const f=(time:number,k:number,opacity=1):Frame=>({at:time,x,y,sx:k,sy:k,angle,opacity});
    const joint='pad-'+parent;
    parts.push(part('calyx-'+i,[fill('M0 1Q-14 -7 -2 -18Q12 -10 0 1Z','$flower'),fill('M0 3Q-7 -1 -8 -9L0 -4L6 -9Q7 0 0 3Z','$stem'),
      shine('M-4 -6L-3 -13L-1 -15Z')],[0,0],{parent:joint,frames:[f(from,.17,0),f(at,.98),f(to,.68)]}));
    parts.push(part('cactus-flower-'+i,[
      fill('M-1 2Q-17 0 -18 -12L-12 -11Q-15 -18 -10 -20L-6 -17Q-1 -28 5 -19Q12 -24 13 -13L17 -14Q18 -3 -1 2Z','$flower'),
      shade('M-13 -10L-8 -13L-11 -18L-2 -12L-1 -20L3 -12L9 -19L7 -10L15 -12L9 -3L-10 -4Z',.31),
      fill('M0 -5Q-12 -9 -8 -17Q-4 -19 -2 -14Q2 -22 5 -15Q12 -19 12 -11L6 -5Z','$flower'),
      shine('M-14 -12Q-17 -20 -9 -19L-8 -17L-10 -14ZM-5 -18Q-1 -26 5 -19L0 -20L-2 -17ZM6 -17Q11 -24 13 -14L11 -16L8 -15Z',.44),
      oval(0,-9,6.5,4.1,'$tip'),
      stroke('M-2 -9L-5 -13M0 -8L0 -15M2 -10L5 -13','$tip',1.65),
      fill('M-16 -9Q-10 -13 -5 -7Q-3 -10 1 -7Q7 -11 10 -7L15 -9Q10 4 0 3Q-11 0 -16 -9Z','$flower'),
      shine('M-13 -8Q-9 -12 -4 -6L-6 -2ZM-3 -6Q3 -11 7 -5Q3 0 -2 0Z',.36),
      shade('M-16 -9Q0 6 14 -7Q10 2 0 3Q-11 0 -16 -9Z'),
    ],
    [0,0],{parent:joint,frames:[f(at,.18,0),f(to,1)],motion:[idle(2.1),tap(9),grow(3,.036)]}));
  }
  parts.push(part('new-pad',[oval(-5,-42,10,15,'$leaf'),stroke('M-5 -29L-6 -40','$tip',1.6)],[-5,-28],{
    parent:'pad-2',frames:unfold(.72,1.22),variant:'alternate'}));
  return parts;
}

function succulentLeaf(w:number,h:number,front:boolean):Ink[]{
  const p=motif(0,0,0,w/24,h/62);
  return [
    fill(p('M0 0Q-21 -13 -19 -28Q-20 -43 -5 -55L0 -63L5 -54Q23 -42 17 -23Q14 -11 0 0Z'),front?'$leaf':'$stem'),
    shade(p('M0 -1Q13 -23 2 -56L7 -51Q32 -26 0 -1Z'),.25),
    shine(p('M0 -2Q-22 -22 -12 -40Q-10 -47 -1 -54Q-13 -28 0 -2Z'),front?.41:.29),
    stroke(p('M-12 -45L-4 -55L0 -63L5 -54L11 -48'),'$tip',1.76,.92),
    shine(p('M-8 -43L-3 -51L-5 -40Z'),.68),
  ];
}
function echeveria(){
  const parts:Part[]=[];
  const stalk=part('stalk',[
    stroke('M120 159C113 102 138 27 166 48Q176 52 175 65','$stem',4.3),
    stroke('M120 153Q118 102 138 61',white,1,.53),
    blade(126,86,158,67,9,'$leaf',6),blade(131,72,118,50,8,'$stem',-4),
    blade(140,55,157,29,6,'$leaf',-3),
  ],[120,160],{frames:[{at:.61,opacity:0,sx:.23,sy:.07},{at:.8,sx:.61,sy:.77},{at:1},{at:2,sy:1.1,angle:4}],
    motion:[idle(2.46),tap(-4),grow(1,.036)]});
  parts.push(stalk);
  const bell=[
    fill('M0 -4Q14 -3 13 15L9 11L7 18L0 14L-6 18L-8 12L-13 14Q-13 -1 0 -4Z','$flower'),
    shade('M1 -3Q9 3 7 18L12 11L13 15Q14 0 1 -3Z',.3),
    shine('M-9 9Q-9 1 -1 -2L-5 9Z',.43),
    stroke('M-3 16L-2 19M2 17L4 19','$tip',2.58),
  ];
  parts.push(part('flower',bell,[0,0],{parent:'stalk',frames:[{at:.78,x:175,y:63,sx:.16,sy:.18,opacity:0},{at:1,x:175,y:64,angle:-18}],motion:[idle(3),tap(8)]}),
    part('flower-branch',[stroke('M145 49Q118 14 101 47','$stem',2.7),
      blade(133,37,108,18,7,'$leaf',-5),...bell.map(path=>({...path,d:motif(101,45,17,.84)(path.d)}))],
    [145,49],{parent:'stalk',frames:extend(3,24),motion:[idle(2.77),tap(7)]}));
  const rows=[
    // Offset the centre on alternate rows, including the front lip.
    [7,155,79,35,.14,65],[6,158,57,26,.29,73],[5,165,51,21,0,58],[4,163,39,22,.48,65],
  ];
  for(const [j,[n,y,h,w,from,spread]] of rows.entries())for(let i=0;i<n;i++){
    const m=(n-1)/2,k=(i-m)/m,tilt=k*spread;
    const t=round(from+.068*Math.abs(k));
    const f=(at:number,r:number,s:number):Frame=>({at,x:120+round(14*k*r),y,
      angle:round(tilt*s),sx:round(r*(1-.09*Math.abs(k))),sy:round(r*(1-.08*Math.abs(k)))});
    const first=j===2?f(0,.76,.78):{...f(t,.09,.23),opacity:0};
    const age=[first,f(round(t+.22),j===2?.94:.6,.74),f(round(t+.43),1,.96)];
    if(j===0)age.push(f(1.25,1,1),f(1.5,1.15,1.13),f(2,1.17,1.15));
    else age.push(f(2,1.08,1.02));
    parts.push(part(`rosette-${j}-${i}`,succulentLeaf(w,h,j===3||j===2||j===1&&i%3===0),[0,0],{frames:age,
      motion:[idle(k*.56||.41,4960+i*232,j*261+i*416),tap(k*4.2||1.58,0,36*j),
        ...(j===2?[grow(k*2.7||1,.055,38*i)]:[])]}));
  }
  for(const [j,angles] of [[-72,-41,0,35,71],[-43,-14,21,58]].entries()){
    const fan:Ink[]=[];
    for(const a of angles)fan.push(...succulentLeaf(j?13:18,j?27:46,j===1).map(p=>({...p,d:motif(0,0,a)(p.d)})));
    parts.push(part('offset-'+j,fan,[0,0],{frames:j?
      [{at:1.75,x:64,y:163,sx:.09,sy:.08,opacity:0},{at:2,x:64,y:163,sy:1.23}]:
      [{at:1,x:103,y:160,sx:.12,sy:.12,opacity:0},{at:1.25,x:86,y:162,sx:.68,sy:.72},{at:1.5,x:78,y:162,sx:.75,sy:.82},
        {at:1.75,x:65,y:161,sx:.93,sy:.97},{at:2,x:64,y:161,sy:1.22}],
      motion:[idle(.84),tap(-3)]}));
  }
  parts.push(part('pearl',[oval(103,142,5,6,white,.62),oval(101,140,1.4,1.6,white),oval(132,153,3,3,white,.8)],[120,148],{variant:'alternate'}));
  return parts;
}

export function succulent(id:'echeveria'|'cactus'){
  return art(id,'plant',{leaf:id==='cactus'?'#69a366':'#83bca8',stem:'#468572',tip:id==='cactus'?'#f8e4a1':'#ce837c',flower:'#de6759'},
    id==='cactus'?cactus():echeveria());
}
