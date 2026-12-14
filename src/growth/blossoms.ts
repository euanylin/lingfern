import { art, blade, dark, fill, grow, idle, oval, part, round, shade, shine, stroke, tap, unfold, white, xy } from './ink';
import type { Frame, Ink, Part, Point } from './work';

type Flower='sunflower'|'lavender'|'rose'|'lotus'|'tulip';
const colors={
  sunflower:['#376d45','#6e9a49','#e9aa2f','#6a402c'],
  lavender:['#457367','#6d9d89','#8470bb','#c6afea'],
  rose:['#316856','#5a9670','#ce5060','#f6988b'],
  lotus:['#317966','#65ab87','#e58aaa','#f4bf52'],
  tulip:['#3c7856','#7aa655','#dc6751','#ffbd65'],
};
function rosette(x:number,y:number,n:number,r:number,length:number,color:string,offset=0) {
  const petals:Ink[]=[];
  for (let i=0;i<n;i++) {
    const a=Math.PI*2*i/n+offset, w=length*Math.PI*.8/n;
    const p=(t:number,l:number)=>xy(x+Math.cos(a)*(r+length*t)-Math.sin(a)*l*w,y+Math.sin(a)*(r+length*t)+Math.cos(a)*l*w);
    const d=`M${p(0,0)}C${p(.63,2.1)} ${p(.88,.85)} ${p(1,0)}C${p(.88,-.85)} ${p(.63,-2.1)} ${p(0,0)}Z`;
    petals.push(fill(d,color),i%2?shine(d,.18):shade(d,.08));
  }
  return petals;
}

// At the tip of the growing stem, a folded bud overlaps the opening
// corolla. The calyx, ribs and petals all inherit the same stem motion.
function bud(type:Flower):Ink[] {
  if(type==='sunflower')return [
    oval(0,-6,17,16,'$stem'),oval(0,-7,14,13,'$leaf'),
    fill('M-12 -7Q-14 -22 -7 -17L-3 -23L1 -17L7 -22L8 -15Q17 -19 11 -7Z','$flower'),
    fill('M-15 -11Q-7 -9 -5 -5L-5 -17L3 -8L12 -16Q13 -2 0 6Q-11 4 -15 -11','$leaf'),
    stroke('M-11 -8Q-5 2 1 3L3 -6',white,1.6,.48),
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
function flower(type:Flower, parent:string, at:number, size:number, index:number) {
  const stem=parent+'-bud';
  const parts:Part[]=[];
  const pos=(t:number,scale:number,angle=0):Frame=>({at:t,x:0,y:0,angle,sx:scale*size,sy:scale*size});
  const main=type==='sunflower' ? [
    oval(0,0,21,21,'$tip'),oval(0,0,15,15,'$tip'),oval(0,0,14,14,dark,.22),
    ...Array.from({length:index?14:28},(_,i)=>oval(Math.cos(i*2.4)*Math.sqrt(i)*3.15,Math.sin(i*2.4)*Math.sqrt(i)*3.15,1.2,1.2,'$flower',.78)),
  ] : type==='rose' ? [
    fill('M-26 0Q-38 -23 -17 -26Q-9 -40 10 -32C32 -35 38 -12 28 -3C33 17 9 27 -8 22Q-33 23 -26 0Z','$flower'),
    shade('M-27 -7Q-1 8 18 -16Q21 -24 15 -30Q32 -22 28 -5Q23 20 -12 15Z',.26),
    fill('M-15 -14C-17 -30 10 -30 14 -14Q18 0 -3 0Q-16 -2 -11 -14Q-4 -24 6 -13Q8 -6 -3 -8Q1 -14 -9 -11Q-9 -3 -1 -4Q17 -8 6 -20Q-8 -28 -15 -14Z','$tip'),
    shine('M-22 -23Q-27 5 6 9Q-32 13 -27 -11Z'),
    fill('M-27 -4Q6 15 30 -11Q25 21 4 20Q-21 25 -27 -4Z','$flower'),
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
    oval(0,-7,13,6,'$tip'),stroke('M-8 -9l-1 -5M-3 -8L-3 -16M3 -9L4 -15M9 -7L12 -12','$tip',2.3),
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
    stroke('M9 -5Q16 -11 18 -22',white,1.3,.58),
  ] : [
    stroke('M0 3Q2 -20 0 -59','$stem',1.6),
    ...Array.from({length:8},(_,j)=>[-1,1].flatMap(s=>{
      const y=-j*7-(s===1?3:0),x=round((12-j*.78)*s);
      return [fill(`M0 ${y+2}Q${x} ${y} ${x} ${y-9}C${x} ${y-17} -2 ${y-9} 0 ${y+2}Z`,'$flower'),
        oval(x*.72,y-7,2.5,3,'$tip',j%3?.76:.45)];
    })).flat(),oval(0,-60,3.3,5.4,'$flower'),
  ];
  parts.push(part(parent+'-closed',bud(type),[0,0],{parent,frames:[
    pos(0,index?.6:.82,5),pos(at+.05,.85,-5),{...pos(at+.21,.75),opacity:0},
  ]}));
  parts.push(part(stem,[],[0,0],{parent,
    frames:[{...pos(at,.28,14),opacity:0},pos(at+.15,.51,9),pos(at+.41,1),pos(2,1.03,-3)],
    motion:[idle(2.4,4120+index*311,index*430),tap(-8,-1,index*78),grow(4,.069,index*50)]}));
  if(type==='sunflower')for(let i=0;i<2;i++)parts.push(part(stem+'-corolla-'+i,
    rosette(0,0,index?9:14,13,29-i*4,'$flower',i*Math.PI/(index?9:14)),[0,0],{parent:stem,frames:unfold(at+.06+i*.07,at+.4+i*.09,18),
      motion:[idle(i?1:-1,6340+i*2300,i*1100),tap(7-i*19),grow(3)]}));
  if(type==='rose')parts.push(part(stem+'-outer',rosette(0,-2,8,4,34,'$flower',.21),[0,0],
    {parent:stem,frames:unfold(at+.19,at+.56,-11),motion:[idle(-1.7,4290),tap(10)]}));
  parts.push(part(stem+'-bloom',main,[0,0],{parent:stem,frames:[{at,sx:.45,sy:.75},{at:at+.16,sx:.58,sy:.89},{at:at+.47}],
    motion:[idle(-1.6,3530+index*290,427),tap(5,-2),grow(-4)]}));
  return parts;
}

export function flowering(id:Flower) {
  const [stem,leaf,bloom,tip]=colors[id], parts:Part[]=[];
  const loc:Record<Flower,Point[]> = {
    sunflower:[[117,53],[66,96],[169,106],[186,66],[47,136]],
    rose:[[114,55],[62,93],[167,97],[184,58],[90,116]],
    lavender:[[118,79],[89,87],[149,100],[58,116],[179,119],[132,84],[90,129]],
    lotus:[[120,79],[62,101],[167,108],[179,76],[98,123]],
    tulip:[[117,64],[72,89],[165,86],[181,126],[55,135]],
  };
  const lotus=id==='lotus',lavender=id==='lavender';
  if(lotus)for(const [i,[x,y]] of ([[93,149],[156,154],[66,124],[178,132]] as Point[]).entries()){
    const at=(a:number,b:number)=>xy(x+a,y+b);
    parts.push(part('pad-'+i,[
      stroke(`M120 158Q${x} 164 ${x} ${y}`,'$stem',2.6),
      fill(`M${at(0,0)}L${at(29,-11)}C${at(8,-23)} ${at(-52,-15)} ${at(-39,3)}C${at(-27,20)} ${at(50,15)} ${at(42,-3)}Q${at(41,-8)} ${at(35,-9)}Z`,i%2?'$leaf':'$stem'),
      stroke(`M${at(-37,1)}Q${at(-27,15)} ${at(22,10)}`,dark,2,.2),
      ...[[-31,1],[-22,-10],[0,-13],[17,-10],[30,4],[-6,10]].map(([a,b])=>stroke(`M${x} ${y}L${at(a,b)}`,white,1,.38)),
      oval(x-18,y-4,3,2,white,.64)],[120,158],{frames:i?unfold(i*.19,i*.19+.36):[{at:0,sx:.87,sy:.81},{at:.4}],motion:[idle(1.5,5800+i*460,i*390),tap(3,2)]}));
  }
  const offsets=lavender?[0,.11,.23,.42,.56,.98,1.36]:[0,.31,.52,.91,1.34];
  for (const [i,[x,y]] of loc[id].entries()) {
    const from=offsets[i],s=i%2?-1:1;
    const p='stem-'+i,top=lotus?158:165;
    const data=[stroke(`M0 0Q${s*12} ${round((top-y)*.53)} ${120-x} ${top-y}`,'$stem',lavender?2.3:i?3.1:4.7)];
    if(!lotus) {
      // The leaf joint is the midpoint of the quadratic stem above.
      const a=round((120-x)*.25+s*6),b=round((top-y)*.515);
      for(const side of i?[s]:[s,-s]){
        const joint=b+(side===s?0:5),length=i?.72:1;
        const pt=(u:number,v:number)=>xy(a+u*side*length,joint+v*length);
        if(id==='sunflower'){
          data.push(
            fill(`M${pt(0,0)}Q${pt(-2,-18)} ${pt(15,-19)}L${pt(16,-22)}Q${pt(38,-23)} ${pt(48,-7)}Q${pt(38,-10)} ${pt(27,1)}L${pt(24,0)}Q${pt(14,9)} ${pt(0,0)}Z`,'$leaf'),
            stroke(`M${pt(0,0)}Q${pt(20,-18)} ${pt(45,-8)}M${pt(15,-9)}L${pt(18,-17)}M${pt(20,-10)}L${pt(29,-5)}`,'$stem',1.4,.72),
            shine(`M${pt(2,-3)}Q${pt(15,-20)} ${pt(38,-14)}Q${pt(15,-25)} ${pt(2,-3)}`),
          );
        } else if(id==='rose'){
          data.push(stroke(`M${pt(0,0)}L${pt(28,-18)}`,'$stem',1.7),
            blade(a,joint,a+33*side*length,joint-5,9,'$leaf',3*side),
            blade(a+6*side*length,joint-4*length,a+12*side*length,joint-29*length,9,'$leaf',-3*side),
            blade(a+19*side*length,joint-12*length,a+45*side*length,joint-31*length,12,'$leaf',3*side),
            stroke(`M${pt(20,-13)}L${pt(42,-28)}M${pt(7,-4)}L${pt(11,-23)}`,white,1.1,.6));
        } else if(id==='tulip'){
          data.push(fill(`M${pt(0,0)}C${pt(6,-13)} ${pt(23,-14)} ${pt(26,-46)}C${pt(41,-17)} ${pt(15,4)} ${pt(0,0)}Z`,'$leaf'),
            shine(`M${pt(0,0)}Q${pt(29,-13)} ${pt(26,-46)}Q${pt(22,-20)} ${pt(0,0)}Z`));
        }else{
          data.push(blade(a,joint,a+30*side*length,joint-30,4.8,'$leaf',3*side),
            blade(a,joint,a+16*side*length,joint-46,4,'$leaf',-4*side),
            stroke(`M${pt(0,0)}Q${pt(13,-11)} ${pt(14,-35)}`,white,.9,.52));
        }
      }
    }
    const size=lavender?.91:i?.65:1;
    parts.unshift(part(p,data,[120-x,top-y],{
      frames:[{at:from,x,y,sx:i?.06:.64,sy:i?.03:.43,angle:i?-18*s:0,opacity:i?0:1},
        {at:from+.24,x,y,sx:.83,sy:.77,angle:3*s},{at:from+.44,x,y},{at:2,x,y,angle:2*s}],
      motion:[idle(s*1.8,4600+i*230,i*420),tap(4*s,-1,i*52),grow(1,.025)],
    }));
    parts.push(...flower(id,p,from+(i?.065:.16),size,i));
  }
  if(!lotus)for(const [i,s] of [-1,1,-1,1].entries()) {
    const x=round(120+s*(i>1?59:35)), y=round(166-(id==='tulip'||lavender?92:54)+i*8);
    parts.push(part('leaves-'+i,[blade(120,166,x,y,lavender?6:15,'$leaf',s*(i>1?18:6)),
      stroke(`M120 166Q${xy(x,147)} ${xy(x,y)}`,'$stem',1.25,.8)],[120,166],
      {frames:i>=2?unfold(i*.19,i*.19+.31):[{at:0,sx:.6,sy:.54},{at:.55},{at:1.84,angle:6*s,sy:1.16}],motion:[idle(s*2.3,4390+i*470),tap(s*9)]}));
  }
  const [x,y]=lotus?[108,148]:id==='tulip'||lavender?[101,121]:[100,136];
  parts.push(part('droplets',[oval(x,y,3.4,3.6,'#b9e6e2',.82),oval(x-1,y-1.2,1.3,1.5,white),oval(x+5,y+7,2,2.2,white,.72)],[x,y],
    {parent:lotus?'pad-0':'leaves-0',variant:'alternate'}));
  return art(id,'plant',{stem,leaf,flower:bloom,tip},parts);
}

export function wisteria() {
  const parts:Part[]=[
    part('vine',[stroke('M114 167Q138 137 105 113C45 65 130 3 173 41','$wood',9),
      stroke('M120 166C134 132 85 118 97 80Q105 58 132 44Q179 18 202 69','$stem',4),
      stroke('M119 163Q139 133 103 111C72 85 90 77 92 67',white,2,.4),
      stroke('M99 98Q68 43 31 85','$wood',4),
      stroke('M117 40Q120 51 132 55M146 35Q159 45 166 65M175 42L197 63','$stem',2.5)],[120,166],
    {frames:[{at:0,sx:.3,sy:.37},{at:.27,sx:.61,sy:.73},{at:.65},{at:2,sy:1.08}],motion:[idle(.8,6130),tap(-2,-1),grow(1,.03)]}),
  ];
  for(const [i,[x,y]] of ([[114,44],[145,33],[85,67],[176,43],[57,68],[196,62],[36,80],[132,55],[166,65]] as Point[]).entries()) {
    const from=[0,.11,.16,.32,.4,.54,.71,1.02,1.4][i];
    parts.push(part('foliage-'+i,[blade(x,y,x+24,y-18,9,'$leaf',6),blade(x,y,x-22,y-19,9,'$stem',-3),blade(x,y,x-8,y-22,7,'$tip',1),
      stroke(`M${x} ${y}l18 -15m-18 15l-17 -14`,white,1,.5)],[x,y],
    {parent:'vine',...(i && {frames:unfold(from,from+.21,-18)}),motion:[idle(2,4500+i*220,i*430),tap(7)]}));
    const paths:Ink[]=[stroke(`M${x} ${y}q-8 32 2 68`,'$stem',1.7)];
    for(let j=0;j<8;j++)for(const s of [-1,1]){
      const a=x-3+round(j*j/13),b=y+j*8;
      const r=round(s*(1-j*.078)),p=(dx:number,dy:number)=>xy(a+dx*r,b+dy*Math.abs(r));
      paths.push(fill(`M${a} ${b}C${p(8,-3)} ${p(22,3)} ${p(14,11)}Q${p(10,20)} ${p(5,14)}Q${p(-2,10)} ${p(0,0)}Z`,'$flower'),
        stroke(`M${p(2,2)}Q${p(12,3)} ${p(12,11)}`,s===1?white:dark,2.4,.35));
    }
    parts.push(part('raceme-'+i,paths,[x,y],{parent:'vine',...(i===8 && {variant:'standard' as const}),frames:unfold(from+.23,from+.59,-12,i%2?.94:.78),motion:[idle(3.2,3470+i*155,i*533),tap(9,-2,i*32),grow(-4)]}));
  }
  parts.push(part('vinelet',[stroke('M114 167Q174 157 177 123Q173 110 162 118Q156 125 164 129','$stem',3),
    blade(156,151,197,134,9,'$leaf',-4)],[115,165],{variant:'alternate',motion:[idle(2),tap(9)]}));
  return art('wisteria','plant',{leaf:'#6c9d65',wood:'#785443',stem:'#426d50',tip:'#9abe6f',flower:'#916dbc'},parts);
}

export function succulent(id:'echeveria'|'cactus') {
  const parts:Part[]=[];
  if(id==='cactus') {
    // Each daughter pad grows out of the surface of its parent, including
    // while both pads are tilting, extending or swaying.
    const pads:Point[]=[[120,165],[-23,-46],[22,-65],[-6,-42],[-4,-38],[14,-24],[-13,-18]];
    const parents=[-1,0,0,1,2,2,1];
    for(const [i,[x,y]] of pads.entries()){
      const s=i%2?-1:1,h=[99,56,53,43,38,37,32][i],w=[32,19,19,15,13,13,12][i];
      const from=[0,.18,.29,.45,.63,.96,1.34][i];
      const angle=[0,-41,33,17,-46,29,-46][i];
      const o=oval(0,-h*.51,w,h*.53,'$leaf');
      const skin:Ink[]=[o, shade(`M0 0C${xy(w,-1)} ${xy(w*1.53,-h*.85)} 0 ${-h}Q${xy(w,-h*.51)} 0 0`,.19),
        stroke(`M-4 -7Q${-w*1.07} ${-h*.51} -5 ${7-h}`,'$tip',2.3,.65)];
      for(const col of [-1,0,1])for(let j=1;j<5;j++) {
        const a=round(col*w*.52+Math.sin(i+col+j)*1.1),b=round(-j*h/5+(col===0?-2:1));
        skin.push(oval(a,b,i?1.5:2.1,i?1.7:2.5,'$stem',.73),
          stroke(`M${a} ${b}l-2 -3m2 3l3 -2m-3 2v2`,'$tip',i?1:1.35));
      }
      parts.push(part('pad-'+i,skin,[0,0],{...(i && {parent:'pad-'+parents[i]}),frames:[
        {at:from,x,y,sx:i?.05:.7,sy:i?.03:.58,angle:i?0:angle,opacity:i?0:1},
        {at:from+.34,x,y,angle},{at:1.98,x,y,angle:angle+s*3,sx:1.02,sy:1.03}],
        motion:[idle(s*1.45,5400+i*353,i*400),tap(7*s),grow(-3)]}));
      if (i===0||i===1||i===3||i===5) parts.push(part('cactus-flower-'+i,[
        ...rosette(0,-h,8,1,13,'$flower'),oval(0,-h,4,4,'$tip'),
      ],[0,-h],{parent:'pad-'+i,...(i===1 && {variant:'alternate' as const}),frames:unfold(.61+i*.18,.91+i*.18,27),motion:[idle(4),tap(16)]}));
    }
  } else {
    const rows=[{count:7,y:154,h:70,w:29,from:.39},{count:7,y:163,h:48,w:20,from:0},{count:5,y:154,h:57,w:20,from:.24},{count:5,y:168,h:39,w:19,from:.68}];
    for(const [j,{count,y,h,w,from}] of rows.entries())for(let i=0;i<count;i++){
      const mid=(count-1)/2,k=i-mid,angle=round(k*84/mid),size=1.04-Math.abs(k)*.038;
      const d=`M0 0C${xy(w,-4)} ${xy(w,-h*.63)} 0 -${h}C${xy(-w,-h*.63)} ${xy(-w,-4)} 0 0Z`;
      const at=from+Math.abs(k)*.037;
      parts.push(part(`petal-${j}-${i}`,[fill(d,j%2?'$leaf':'$stem'),
        shine(`M0 -2Q${xy(-w*1.29,-h*.36)} 0 ${-h+2}Q${xy(-5,-h*.32)} 0 -2Z`),
        stroke(`M-9 ${-h+14}Q-6 ${-h+6} 0 -${h}L8 ${-h+11}`,'$tip',2,.84)],[0,0],
      {frames:[{at,x:120,y,angle:angle*.65,sx:j===1?.66:.02,sy:j===1?.75:.03,opacity:j===1?1:0},
        {at:at+.28,x:120+k*5,y,angle,sx:size,sy:size},{at:2,x:120+k*6,y:y-3,angle:angle+3,sx:size*1.11,sy:size*1.08}],
        motion:[idle(k>0?1.2:-1.2,4500+i*240,i*330+j*310),tap(k*1.8,-2,100*j),grow(-3)]}));
    }
    for(const [i,x] of [145,78,172].entries()) {
      const y=49+22*i;
      parts.unshift(part('stalk-'+i,[stroke(`M120 153Q${x} 115 ${x} ${y}`,'$stem',3),
        ...rosette(x,y,6,0,16,'$flower'),oval(x,y,4,4,'$tip'),
        blade(x,y+32,x+24,y+11,8,'$leaf',2),blade(x,y+22,x-24,y+6,7,'$stem',-3)],[120,156],
      {frames:unfold(.59+i*.42,1.01+i*.42,10),motion:[idle(2+i,4650+i*620,i*570),tap(-5),grow(4)]}));
    }
    parts.push(part('pearl',[oval(103,142,5,6,white,.62),oval(101,140,1.6,1.4,white),oval(132,153,3,3,white,.8)],[120,148],{variant:'alternate'}));
  }
  return art(id,'plant',{leaf:id==='cactus'?'#69a366':'#83bca8',stem:'#468572',tip:id==='cactus'?'#f8e4a1':'#ce837c',flower:'#de6759'},parts);
}
