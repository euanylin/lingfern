import { type Builtin } from './catalogue';
import { art, blade, dark, fill, grow, idle, oval, part, round, shade, shine, stroke, tap, unfold, white, xy } from './ink';
import type { Frame, Ink, Part, Point, Work } from './work';
import { bostonFern } from './bostonFern';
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

const stems:Record<string,Ink[]> = {
  nest:[
    fill('M0 0C-4 -30 -17 -48 -12 -65C-8 -78 -18 -87 -9 -101Q-4 -109 -4 -120Q9 -115 11 -100C9 -89 18 -80 13 -65Q20 -45 0 0Z','$leaf'),
    shine('M0 0L-9 -57Q-14 -68 -8 -80L-4 -114Q-2 -94 -1 -77Z'),
    shade('M0 0Q9 -65 -3 -111Q12 -65 6 -54Z'),
    stroke('M0 0Q3 -73 -4 -117','$tip',1.6),
    ...Array.from({length:7},(_,i)=>stroke(`M0 ${-42-i*8}l-9 -9m9 9l10 -10`,'$stem',.7,.53)),
  ],
  staghorn:[
    fill('M0 0C-10 -22 -5 -47 -21 -59Q-41 -71 -36 -95Q-30 -94 -28 -84Q-21 -68 -20 -91Q-20 -108 -15 -103Q-10 -99 -13 -82C-15 -62 -8 -62 -5 -59C-3 -75 -7 -87 -9 -98Q-12 -114 -5 -111Q-2 -108 0 -97C4 -111 3 -124 10 -121C15 -111 8 -99 8 -88Q11 -76 5 -63Q17 -73 15 -88Q15 -103 21 -104Q26 -99 23 -85C37 -86 31 -104 39 -99Q45 -86 26 -72C5 -55 10 -20 0 0Z','$leaf'),
    shine('M-1 -7Q-3 -42 -10 -57Q-39 -80 -34 -91Q-27 -72 -20 -73Q-20 -64 -2 -55Q2 -70 6 -84Q1 -57 2 -45Z'),
    shade('M2 -12Q3 -51 15 -64C30 -77 36 -82 39 -94Q35 -78 21 -67Q10 -55 8 -35Z'),
    stroke('M0 -7Q1 -57 4 -95M-1 -50Q-20 -66 -17 -86M2 -58Q15 -66 23 -81','$tip',1.5,.77),
  ],
  maidenhair:[
    stroke('M0 0Q-4 -60 2 -114M-1 -45Q-6 -61 -30 -75M0 -68Q21 -76 27 -94M0 -85Q-12 -91 -19 -103M-13 -62Q-10 -72 -14 -80M17 -80Q22 -94 18 -106','$stem',1.7),
    ...([[2,-113],[-30,-75],[27,-94],[-19,-103],[-14,-80],[18,-106]] as Point[]).flatMap(([x,y],i)=>[
      fill(`M${x} ${y}q-15 -6 -15 -14q1 -5 6 -2q-1 -7 5 -4q3 -7 7 -1q4 -4 6 2q6 -3 6 4q-2 8 -15 15Z`,i%3?'$leaf':'$tip'),
      shade(`M${x} ${y}q-14 -5 -15 -14q7 9 24 8Z`,.14),
      stroke(`M${x} ${y}q0 -7 -8 -13m8 13q0 -9 1 -16m-1 16q2 -9 10 -12`,white,.82,.47),
    ]),
  ],
  harefoot:[
    stroke('M0 0Q-4 -59 2 -119','$stem',2),
    ...Array.from({length:8},(_,i)=>[-1,1].flatMap(s=>{
      const n=round((32-i*3.12)*s),h=-26-11*i+(s>0?-4:0);
      return [fill(`M-1 ${h}q${round(n*.47)} 0 ${n} -18q${round(-n*.16)} 0 ${round(-n*.26)} -2l0 -4l${round(-n*.31)} 7v-6Q-2 ${h-15} -1 ${h}Z`,i%3===0?'$tip':'$leaf'),
        stroke(`M-1 ${h}q${round(n*.35)} -11 ${round(n*.88)} -17`,dark,.94,.29)];
    })).flat(),
    blade(0,-90,1,-125,6,'$tip',2),
  ],
};

function ferns(id:'nest'|'staghorn'|'maidenhair'|'harefoot') {
  const parts:Part[]=[];
  const hues={nest:['#387954','#70ad52','#d0df79'],staghorn:['#24594b','#539b82','#abcfac'],maidenhair:['#506356','#469663','#86be66'],harefoot:['#87613f','#347c59','#72af71']}[id];
  const angles=id==='nest'?[0,-23,25,-49,49,67,-70,86,-85,12,-33,36]:[0,-32,31,-54,52,66,-64,12,-19];
  // A shorter second frond emerges beside the first from the crown. The
  // alternate form adds a frond of the same species, rooted at the same base.
  const alternate=angles.length;
  angles.push(-40);
  const order=[...angles.keys()].sort((a,b)=>Math.abs(angles[a])-Math.abs(angles[b]));
  for(const i of order) {
    const a=angles[i], h=i===alternate?.55:round((i<3?1.09:.97)-Math.abs(a)*.0035);
    const from=i===alternate?.12:[0,.07,.18,.3,.4,.54,.68,.79,1.25,1.5,1.66,1.7][i];
    const scale=(at:number,k:number,tilt:number,opacity=1):Frame=>({at,x:120+round(a*.035*k*k),y:164,angle:a*tilt*(id==='nest'?.88:.82),sy:h*k,sx:(i%2?-1:1)*k*(id==='staghorn'?.75:1),opacity});
    const paths=stems[id].map(s=>i%3===2 && s.fill==='$leaf'?{...s,fill:'$tip'}:s);
    const start=i===0?scale(0,.42,0):i===1?scale(0,.24,1.35):scale(from,.035,.35,0);
    parts.push(part('frond-'+i,paths,[0,0],{
      ...(i===alternate && {variant:'alternate'}),
      frames:[start,scale(round(from+.15),i===0?.74:.5,i===1?1.08:.65),scale(round(from+.30),1,1),
        ...(from<1.5?[scale(1.93,1.025,1.055)]:[])],
      motion:[idle((i%2?-1:1)*1.75,4280+i*157,i*312),tap(a>0?4:-4,-1,i*25),grow(2,.07,i*20)],
    }));
  }
  if(id==='staghorn') parts.push(part('shield',[fill('M120 170C95 169 76 148 80 119Q90 130 94 107Q110 111 112 123Q117 109 120 104Q130 107 132 118Q139 110 151 108Q160 156 120 170Z','$stem'),
    stroke('M121 167Q126 135 120 112M120 163Q100 149 97 122M122 162Q140 149 144 122','$tip',1.2,.66)],[120,169],{frames:unfold(.21,.74)}));
  if(id==='harefoot') parts.push(part('rhizome',[
    fill('M119 164Q96 151 78 156C64 159 61 173 70 171Q78 165 87 165Q98 167 110 165Q119 172 131 165Q142 164 151 168C159 173 171 170 167 165Q155 154 140 156Q132 155 119 164Z','$stem'),
    shine('M65 168Q75 145 118 164Q100 158 87 161Q74 161 65 168M123 163Q146 146 166 165Q145 156 123 163Z',.34),
    stroke('M68 164l-3 -1M72 162l-1 -4M77 160l-2 -4M81 160l1 -5M88 158l-1 -3M94 159l1 -3M101 159l2 -2M106 161l3 -3M133 161l-2 -4M138 160v-5M144 158l1 -3M150 160l2 -4M155 161l3 -2M161 164l3 -2',white,1.6,.52),
    stroke('M73 167l3 -3M80 165l3 -4M89 163l2 -2M97 164l3 -3M141 162l3 2M153 163l3 4M160 166l2 3',white,1.4,.32),
  ],[120,164],{frames:unfold(.16,.85)}));
  return art(id,'plant',{stem:hues[0],leaf:hues[1],tip:hues[2]},parts);
}

function bamboo() {
  const parts:Part[]=[];
  for (const [i,angle] of [3,-13,18,-24,29,-6,11].entries()) {
    const height=[144,127,109,90,85,147,127][i],origin=104+[14,8,18,0,34,29,0][i];
    const h=height/5,from=[0,.16,.34,.59,.75,1,1.48][i];
    const paths:Ink[]=[
      fill(`M-5 0L-3 -${height}L4 -${height}L6 0Z`,'$stem'),
      shine(`M0 0L-2 -${height}L1 -${height}L3 0Z`),
    ];
    for (let j=1;j<=5;j++) {
      const y=round(-j*h);
      paths.push(stroke(`M-5 ${y}q5 -2 10 0`,'$tip',2.5),stroke(`M-5 ${y+2}q5 -2 10 0`,dark,1,.4));
    }
    parts.push(part('cane-'+i,paths,[0,0],{frames:[{at:from,x:origin,y:167,angle:angle*.4,sx:i?.22:.81,sy:i?.02:.43,opacity:i?0:1},
      {at:from+.39,x:origin,y:167,angle},{at:1.99,x:origin,y:167,angle:angle+2,sy:1.014}],motion:[idle(1.55,5350+i*480,i*490),tap(i%2?-2:2),grow(0,.022)]}));
    for(const j of [2,4]){
      const y=round(-j*h),s=(j===2?1:-1)*(i%2?1:-1);
      const foliage=[stroke(`M0 ${y}q${20*s} -21 ${42*s} -16`,'$stem',1.6),
        blade(9*s,y-9,29*s,y-37,5,'$leaf',-4),blade(19*s,y-14,44*s,y-32,5,'$tip',-2),
        blade(27*s,y-16,56*s,y,5,'$leaf',-5),blade(39*s,y-16,62*s,y-11,4,'$leaf',-4),
        blade(16*s,y-13,31*s,y+9,4,'$leaf',-4)];
      parts.push(part(`sprig-${i}-${j}`,foliage,[0,y],{parent:'cane-'+i,frames:i?unfold(from+.07,from+.45,-s*35,i>2?.66:.84):[{at:0,sx:.46,sy:.67},{at:.45,sx:.84,sy:.84}],motion:[idle(3*s,3300+i*132+j*65,i*250+j*130),tap(8*s)]}));
    }
  }
  parts.push(part('shoot',[fill('M120 167Q110 144 134 127Q141 157 132 167Z','$tip'),stroke('M122 156L135 149M124 146L134 143','$stem',1.5)],[122,167],{variant:'alternate'}));
  return art('bamboo','plant',{leaf:'#416a43',stem:'#739449',tip:'#a4bc5f'},parts);
}

const trees = {
  maple:['#874d3c','#c94e37','#ed9b47'],
  oak:['#765340','#498358','#94b755'],
  ginkgo:['#876644','#d99c32','#edd55a'],
  pine:['#79523f','#286553','#559478'],
};
function cluster(id:'maple'|'oak'|'ginkgo'|'pine',x:number,y:number,size:number,color:string) {
  const at=(dx:number,dy:number)=>xy(x+size*dx,y+size*dy);
  if (id==='maple') return [
    fill(`M${at(0,2)}L${at(-15,5)}L${at(-13,0)}L${at(-26,-13)}L${at(-19,-14)}L${at(-19,-23)}L${at(-8,-16)}L${at(-12,-36)}L${at(-6,-33)}L${at(0,-45)}L${at(6,-33)}L${at(12,-36)}L${at(8,-16)}L${at(21,-25)}L${at(19,-14)}L${at(26,-13)}L${at(13,0)}L${at(15,5)}Z`,color),
    shade(`M${at(0,2)}L${at(0,-45)}L${at(6,-33)}L${at(12,-36)}L${at(8,-16)}Z`,.13),
    stroke(`M${at(0,9)}L${at(0,-35)}M${at(0,2)}L${at(-17,-14)}M${at(0,2)}L${at(17,-14)}`,'$wood',1.05,.56),
  ];
  if(id==='ginkgo')return [
    fill(`M${at(0,4)}Q${at(-6,-8)} ${at(-26,-14)}Q${at(-30,-29)} ${at(-12,-33)}L${at(-3,-32)}L${at(0,-20)}L${at(3,-33)}Q${at(29,-34)} ${at(28,-14)}Q${at(7,-8)} ${at(0,4)}Z`,color),
    ...[-21,-12,-5,6,12,21].map(n=>stroke(`M${at(0,3)}Q${at(n*.19,-11)} ${at(n,-31+Math.abs(n)*.4)}`,n>0?white:'$wood',1,.47)),
  ];
  if(id==='oak')return [
    fill(`M${at(-23,3)}C${at(-42,0)} ${at(-42,-20)} ${at(-29,-23)}Q${at(-32,-35)} ${at(-13,-35)}Q${at(-2,-53)} ${at(15,-38)}Q${at(35,-42)} ${at(32,-21)}C${at(51,-12)} ${at(31,10)} ${at(20,4)}Q${at(7,19)} ${at(-7,7)}Q${at(-17,14)} ${at(-23,3)}Z`,color),
    shade(`M${at(-38,-12)}Q${at(-10,6)} ${at(35,-12)}Q${at(31,9)} ${at(20,4)}Q${at(7,19)} ${at(-7,7)}Q${at(-31,12)} ${at(-38,-12)}Z`,.13),
    ...[[-23,-16],[-10,-21],[10,-26],[19,-14],[2,-10]].map(([a,b],i)=>blade(x+a*size,y+b*size,x+(a+(i%2?9:-7))*size,y+(b-7)*size,4.5*size,i%2?'$leaf':'$tip',1)),
  ];
  const bough:Ink[]=[];
  for(const s of [-1,1]){
    const a=(u:number,v:number)=>at(u*s,v);
    bough.push(fill(`M${a(0,-48)}Q${a(7,-32)} ${a(17,-26)}Q${a(15,-24)} ${a(11,-25)}Q${a(21,-13)} ${a(30,-12)}Q${a(28,-9)} ${a(23,-10)}Q${a(31,0)} ${a(45,1)}Q${a(35,7)} ${a(24,2)}Q${a(25,5)} ${a(29,6)}Q${a(20,9)} ${a(13,3)}Q${a(6,9)} ${a(-1,6)}Z`,color),
      shade(`M${a(0,-34)}Q${a(3,-12)} ${a(27,3)}Q${a(19,4)} ${a(10,-3)}L${a(12,3)}Q${a(1,0)} ${a(0,-7)}Z`,.14),
      ...[0,1,2].map(i=>stroke(`M${a(2,-33+10*i)}Q${a(4,-24+10*i)} ${a(11+5*i,-24+10*i)}`,'$tip',1.6,.85)),
      ...[0,1,2].map(i=>stroke(`M${a(16+5*i,-5+i)}q${xy(s*4*size,3*size)} ${xy(s*8*size,3*size)}`,white,1.2,.36)),
    );
  }
  return bough;
}

function tree(id:keyof typeof trees){
  const [wood,leaf,tip]=trees[id];
  const parts:Part[]=[part('trunk',[
    fill(id==='pine'?'M103 168L113 159L118 49L123 49L128 160L137 168Z':'M88 168C124 152 101 120 111 91Q118 70 111 42L124 53Q121 111 132 149L151 168L125 165L121 169L112 165Z','$wood'),
    shade('M111 162Q123 129 119 79L129 153L142 165L123 161L121 167Z'),
    stroke('M109 160Q119 145 115 120',white,1.8,.35),
  ],[120,168],{frames:[{at:0,sx:.35,sy:.34},{at:.2,sx:.54,sy:.54},{at:.65,sx:.79,sy:.87},{at:1},{at:2,sx:1.16,sy:1.03}],motion:[idle(.72,7200),tap(-2),grow(1,.018)]})];
  const top=id==='pine' ? [[120,61,1],[120,79,1.23],[120,97,1.45],[120,116,1.64],[120,136,1.79],[120,150,1.95]] :
    [[119,57,.94],[86,88,.87],[155,85,.93],[62,116,.92],[176,116,1.04],[118,108,.94],[84,66,.77],[152,62,.71],[108,88,.8],[140,115,.59]];
  const branches:Part[]=[];
  const seedling=id==='pine'?
    [blade(118,98,69,57,10,'$leaf',-3),blade(118,98,165,51,11,'$tip',3),
      blade(118,115,78,92,9,'$tip',3),blade(118,115,158,88,10,'$leaf',-4)]:
    [blade(118,94,73,65,17,'$leaf',-8),blade(118,107,162,74,15,'$tip',5),
      stroke('M118 94L80 71M118 107L156 79',white,1.8,.52)];
  branches.push(part('first-leaves',seedling,[118,98],{parent:'trunk',
    frames:[{at:0,sx:1.35,sy:1.17},{at:.22},{at:.53,sy:.54,opacity:0}],motion:[idle(3.8,4100),tap(-6)]}));
  for(const [i,[x,y,size]] of top.entries()){
    const from=[0,.12,.22,.36,.5,.62,.68,.8,.91,1.16][i];
    if(i && id!=='pine') {
      const start=round(y+32*(y<90?1:.68));
      branches.push(part('branch-'+i,[
        stroke(`M118 ${start}Q${x} ${start-12} ${x} ${y-11}`,'$wood',i<5?5:3.3),
        stroke(`M${x+(x>120?-5:5)} ${y+8}l${x>120?15:-15} -11`,'$wood',2.5),
      ],[118,start],{parent:'trunk',frames:unfold(from,from+.26)}));
    }
    const blades=cluster(id,x,y,size,id!=='pine' && i%3===1?'$tip':'$leaf');
    if(id==='maple'||id==='ginkgo') for(const s of [-1,1])blades.unshift(...cluster(id,x+18*size*s,y+8,size*.7,s===1?'$tip':'$leaf'));
    // Every tuft, including its fruit, shares the moving branch tip.
    const branch=i && id!=='pine';
    const clusterPart=part('cluster-'+i,blades,[x,y],{parent:branch?'branch-'+i:'trunk',
      frames:!i?[{at:0,sx:.89,sy:.87},{at:.37}]:unfold(from+(branch?.04:0),from+.34,id==='pine'?0:i%2?-13:17),
      motion:[idle(i%2?-2.5:2.7,4100+i*185,i*389),tap(i%2?5:-5,0,i*45),grow(2)]});
    // Layer the short upper boughs in front of the lower tiers.
    if(id==='pine')parts.splice(1,0,clusterPart);
    else parts.push(clusterPart);
  }
  parts.splice(1,0,...branches);
  for (const [i,branch] of (id==='pine'?[2,3,1,4,0,5]:[3,4,1,2,6,7]).entries()) {
    const [cx,cy,size]=top[branch];
    const x=cx+round((i%2?1:-1)*size*(id==='pine'?23:11)),y=cy+(id==='pine'?6:5);
    const paths=id==='pine'?[
      stroke(`M${x} ${y-6}l2 7`,'$wood',2),oval(x+2,y+4,5.3,8.6,'$wood'),
      stroke(`M${x-2} ${y}l4 3l4 -3m-8 5l4 3l4 -3`,'#eab67e',1.25,.88),
    ]:id==='oak' ? [
      stroke(`M${x} ${y-8}l3 8`,'$wood',1.6),
      oval(x+3,y+5,4.5,7,'$wood'),oval(x+3,y,5,3,'$tip'),
      stroke(`M${x+2} ${y+2}l1 6`,white,1.4,.46),
    ] : cluster(id,x,y,.45,'$tip');
    parts.push(part('late-'+i,paths,[x,y],{parent:'cluster-'+branch,...(i===0?{variant:'alternate' as const}:{}),
      frames:unfold(.55+i*.215,.86+i*.215,27),motion:[idle(4,3300+i*400),tap(15)]}));
  }
  return art(id,'plant',{wood,tip,leaf},parts);
}
