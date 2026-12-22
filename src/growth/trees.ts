import { art, blade, dark, extend, fill, grow, idle, motif, oval, part, round, shade, shine, stroke, tap, unfold, white, xy } from './ink';
import type { Frame, Ink, Part, Point } from './work';

const colors={
  pine:['#8c5d47','#246450','#69ae78'],maple:['#814735','#c74a36','#f29e43'],
  oak:['#76503e','#4d8451','#a2bc52'],ginkgo:['#846043','#e3a336','#f3d866'],
};
type Tree=keyof typeof colors;
type Broad=Exclude<Tree,'pine'>;
const origin:Point=[120,168];

// The slim seedling axis becomes the heart of the bole. It keeps the same
// top and base as it thickens. Later forks emerge at their own nodes.
function trunk(id:Tree){
  const wide=id==='oak'?1.35:id==='pine'?.71:1;
  const bark=motif(120,0,0,wide,1);
  const bole=bark('M-19 168Q-8 163 -7 152C-2 111 -10 98 -3 72L-1 43L2 43L3 75C-3 108 8 119 8 151Q10 164 21 168L5 167L1 169L-4 167Z');
  const start=motif(120,0,0,.18,1)('M-19 168Q-8 163 -7 152C-2 111 -10 98 -3 72L-5 43L6 43L8 75C-2 108 8 119 8 151Q10 164 21 168L5 167L1 169L-4 167Z');
  return [
    part('trunk',[{...fill(start,'$wood'),morph:{from:.19,to:1,d:bole}}],origin,{
      frames:[{at:0,sx:.9,sy:.295},{at:.2,sx:.94,sy:.43},{at:.4,sx:.96,sy:.59},{at:.6,sy:.78},
        {at:.8,sy:.9},{at:1},{at:2,sx:1.045,sy:1.038}],
      motion:[idle(.48,7230),tap(-1.6),grow(.7,.012)],
    }),
    part('bark',[
      shade(bark('M-1 79Q1 105 4 115L8 152Q8 161 18 167L3 164Q5 139 -2 108Z'),.25),
      shine(bark('M-15 167Q-5 161 -5 141L-6 112Q1 132 -3 154Q-5 162 -15 167Z'),.24),
      stroke(bark('M3 143L4 153L1 160M-4 139L-2 128L-4 118M8 164L11 166'),dark,1.25,.45),
    ],origin,{parent:'trunk',frames:[{at:.44,opacity:0,sx:.48},{at:1}]}),
    part('buttress',[
      fill(bark('M-22 168Q-6 164 -5 145Q-2 162 0 165Q4 154 4 137L9 155Q11 161 24 168L12 167L5 169L0 167L-6 169Z'),'$wood'),
      shade(bark('M-15 167Q-5 166 -4 155L-6 166ZM1 167L5 154L7 163L14 167Z'),.27),
      stroke(bark('M-10 166L-5 161M4 165L5 160'),white,1.6,.36),
    ],origin,{parent:'trunk',frames:extend(4)}),
  ];
}

function needles(x:number,y:number,height:number,lean:number,count=11):Ink[]{
  let deep='',pale='',shadow='';
  for(let i=0;i<count;i++){
    const a=lean-66+132*i/(count-1);
    const length=height*(1-Math.abs(lean-a)*.0041)*(1+(i*13%7-3)*.05);
    const stem=motif(x,y,a,length/24);
    const path=stem('M-1 1Q-3 -16 0 -25Q0 -14 1 0Z');
    if(i%3===1)pale+=path;
    else deep+=path;
    if(i%4===0)shadow+=path;
  }
  return [fill(deep,'$leaf'),fill(shadow,dark,.26),fill(pale,'$tip')];
}

function pine(parts:Part[]){
  // Boughs have an arched secondary axis and several uneven sprays of
  // needles. Offset the near and far rows to leave slivers of sky between.
  const rows=[
    [-1,100,63,6,.22],[1,96,59,10,.28],[-1,82,43,7,.39],[1,76,42,0,.43],
    [-1,60,24,-1,.52],[1,59,21,-7,.57],[1,123,78,7,.61],[-1,121,81,9,.72],
    [-1,97,22,10,.79],[1,112,38,12,.84],[1,50,25,-11,1.24],[-1,47,18,-8,1.27],
    [1,108,82,8,1.75],
  ];
  for(const [i,[s,h,w,rise,from]] of rows.entries()){
    const base=120+(h>100?0:-1);
    const arc=(t:number):Point=>[round(w*t),round(rise*t+Math.sin(Math.PI*t)*8)];
    const end=from>=1?from+.21:Math.min(1,from+.39);
    const at=(amount:number,scale:number,angle:number):Frame=>({at:amount,x:base,y:h,
      sx:s*scale,sy:scale,opacity:Math.min(1,Math.max(0,(scale-.06)*8)),angle:angle?s*angle:0});
    const paths:Ink[]=[
      fill(`M-2 -4Q${xy(w*.38,rise*.5-15)} ${xy(w,rise-7)}Q${xy(w*.66,rise+15)} ${xy(w*.45,rise+12)}L${xy(w*.54,rise+8)}Q0 16 -2 -4Z`,'$leaf'),
      stroke(`M0 0Q${xy(w*.46,rise*.5+12)} ${xy(w,rise)}`,'$wood',w>48?3.2:2.2),
      stroke(`M0 -1Q${xy(w*.45,rise*.5+10)} ${xy(w,rise-1)}`,white,.86,.29),
    ];
    const n=w>60?5:w>33?4:2;
    for(let j=0;j<n;j++){
      const t=.08+.92*j/(n-1),[x,y]=arc(t);
      const turn=(i*19+j*37)%29+15+t*45;
      const scale=(.48+.55*Math.sin(t*Math.PI))*(.76+w/259);
      const fan=motif(x,y,turn,scale*.87,scale*1.15);
      const spread=fan('M-8 5Q-17 -6 -17 -19L-11 -12L-12 -24L-6 -14L-3 -28L0 -20L6 -26L6 -15L14 -22L13 -13L23 -16Q12 5 0 7Z');
      paths.push(fill(spread,'$leaf'),shade(fan('M-12 -7L-7 -5L-5 -13L2 -6L8 -12L6 -6L14 -9Q9 0 0 4Z'),.19),
        fill(fan('M-14 -15L-8 -9L-9 -21L-4 -11L-3 -25L1 -14L6 -24L5 -10L14 -18L6 -5L0 -8L-5 -6Z'),'$tip',j%2?.68:.41));
      paths.push(...needles(x,y,round(27*scale),turn-16,7).slice(0,2).map(p=>({...p,opacity:.62})));
      if(j<n-1)paths.push(shade(fan('M-7 -2Q2 1 13 -9L9 -4L16 -6Q11 3 -5 4Z'),.19));
    }
    const frames=[at(from,.06,-41),at(round(from+(end-from)*.49),.55,-25),at(round(end),1,0)];
    if(end<1.6)frames.push(at(2,w>70?1.025:1.07,i%2?6:3));
    parts.push(part('bough-'+i,paths,[0,0],{parent:'trunk',frames,
      motion:[idle(s*1.16,5620+i*173,i*269),tap(s*4.5,0,45+i*23),grow(-s*2,.058,i*19)]}));
    if(i===6 || i===7){
      const [x,y]=arc(i===6?.77:.62);
      parts.push(part('cone-'+i,[
        stroke(`M${x} ${y}l-2 7`,'$wood',2),oval(x-2,y+11,5.4,8.2,'$wood'),
        stroke(`M${x-6} ${y+8}l4 3l4 -3m-8 4l4 3l4 -3`,'#f2be7e',1.4,.92),
      ],[x,y],{parent:'bough-'+i,frames:i===6?extend(3,14):unfold(1.59,1.8,10),motion:[idle(3.5,4620),tap(13)]}));
    }
  }
  // Preserve the seedling's needle whorl as the first side shoots unfold.
  parts.push(part('whorl',[
    ...needles(120,44,27,2,14),...needles(120,41,15,-6,7),
    fill('M119 45Q115 34 121 28Q125 39 119 45Z','$tip'),
    stroke('M119 47L120 35M112 38L119 44M125 39L121 45','$leaf',1.6),
  ],[120,44],{
    parent:'trunk',frames:[{at:0,sx:1.1,sy:2.74},{at:.2,sx:1.29,sy:1.91},{at:.5,sx:1.3,sy:1.25},
      {at:1,sx:1.07,sy:1.05},{at:2,sx:1,sy:1.01}],motion:[idle(1.5,4710),tap(5)]}));
  parts.push(part('young-shoots',[
    ...needles(120,76,28,-58,9),...needles(120,76,24,42,8),
    ...needles(120,96,18,-72,8),...needles(120,91,17,59,7),
    stroke('M119 44L120 98','$leaf',2.2,.86),
  ],[120,76],{parent:'trunk',frames:[{at:0,sx:.48,sy:.96},{at:.17,sx:1.04,sy:1.47},
    {at:.49,sx:1.21,sy:1.16},{at:1,sx:.76,sy:.82,opacity:.7}],motion:[idle(-2.1,4700),tap(-4)]}));
  parts.push(part('leader',[
    stroke('M120 45L119 12','$wood',2.3),
    fill('M119 41L112 36L116 34L110 24L116 26L116 16L120 11L124 24L130 23L125 33L129 32Z','$leaf'),
    ...needles(119,17,14,4,8),...needles(120,30,17,-33,8),...needles(120,35,19,42,8),
  ],[120,42],{parent:'trunk',frames:[{at:.045,sx:.16,sy:.31,opacity:0},{at:.21,sx:.55,sy:1.93},{at:.55,sx:.74,sy:1.32},
    {at:1,sx:.77,sy:.84},{at:1.25,sx:1.26,sy:1.22},{at:2,sx:1.35,sy:1.24}],motion:[idle(2.2,4310),tap(-5)]}));
  parts.push(part('side-bud',needles(120,65,29,-24),[120,65],{parent:'trunk',variant:'alternate',frames:unfold(.26,.76)}));
}

export function tree(id:Tree){
  const [wood,leaf,tip]=colors[id],parts=trunk(id);
  if(id==='pine')pine(parts);
  else broadleaf(id,parts);
  return art(id,'plant',{wood,tip,leaf},parts);
}

function leaf(id:Broad,x:number,y:number,angle:number,size:number,paint:string):Ink[]{
  // A full crown has dozens of small lobes. Tenths of a canvas unit
  // keep the reference request compact, including the mature acorns.
  const p=motif(x,y,angle,size,size,1);
  if(id==='maple')return [
    stroke(p('M0 0Q1 -5 0 -12'),'$wood',1.85*size),
    fill(p('M0 -9L-10 -5L-9 -9L-17 -10L-13 -14L-24 -22L-17 -22L-17 -27L-7 -20L-9 -31L-5 -28L0 -40L4 -29L9 -32L7 -20L18 -28L17 -22L24 -23L14 -14L18 -11L10 -9L11 -5Z'),paint),
    shade(p('M0 -9L0 -40L4 -29L9 -32L7 -20L18 -28L10 -17L14 -18Z'),.18),
    shine(p('M-14 -19L-22 -22L-16 -22L-17 -27L-6 -16L-9 -31L-4 -25L0 -38L-2 -19L-4 -15Z'),.23),
    stroke(p('M0 -8L0 -32M-14 -21L0 -11L14 -21'),'$wood',1.15*size,.57),
  ];
  if(id==='ginkgo')return [
    stroke(p('M0 0Q-2 -6 0 -14'),'$wood',1.96*size),
    fill(p('M0 -9Q-6 -17 -24 -22Q-27 -29 -18 -33Q-16 -37 -9 -36L-5 -38L0 -29L2 -38L7 -37Q13 -38 17 -34Q26 -33 25 -23Q9 -17 0 -9Z'),paint),
    shade(p('M0 -9Q6 -20 19 -31L17 -24L24 -26L25 -23Q9 -17 0 -9Z'),.15),
    shine(p('M-24 -22Q-27 -29 -18 -33Q-16 -37 -9 -36L-10 -33L-5 -36L-2 -28Q-15 -34 -24 -22Z'),.38),
    stroke(p('M0 -10Q-6 -23 -17 -30M-1 -13L-7 -32M0 -12L5 -34M1 -12Q6 -22 16 -29'),'$wood',1.04*size,.48),
  ];
  return [
    stroke(p('M0 0L0 -13'),'$wood',2.25*size),
    fill(p('M0 -7C-14 -6 -16 -16 -9 -16C-7 -19 -22 -17 -18 -25Q-16 -30 -10 -25C-7 -28 -21 -31 -14 -37Q-9 -39 -5 -34C-9 -51 8 -49 6 -35C17 -45 21 -34 10 -28Q7 -24 13 -26C26 -30 20 -17 11 -18Q5 -17 10 -15C19 -9 6 -6 0 -7Z'),paint),
    shade(p('M0 -7Q5 -26 2 -43L5 -34Q13 -39 15 -33L9 -31L5 -21Q11 -24 18 -23Q16 -19 7 -19L7 -13L12 -12Q11 -8 0 -7Z'),.18),
    stroke(p('M0 -6Q2 -22 0 -38M-11 -24L0 -18L13 -23M-8 -33L1 -26L10 -34'),'$wood',1.24*size,.53),
  ];
}

type Branch=[node:number,dx:number,dy:number,size:number,from:number,lean:number];
const branches:Record<Broad,Branch[]>={
  maple:[
    [107,-39,-34,.95,.25,-31],[107,36,-28,.87,.28,37],[124,-68,-24,.88,.48,-36],
    [121,71,-37,.96,.55,42],[78,38,-28,.93,.48,29],[77,-22,-29,.87,.41,-6],
    [114,6,-26,.96,.66,15],[90,-61,-25,.85,.75,-29],[116,42,-9,.77,.77,49],
    [70,-37,-39,.8,1,-12],[94,70,-27,.92,1.25,33],[125,-78,-13,.88,1.75,-42],
  ],
  oak:[
    [109,35,-25,.84,.24,29],[128,-55,-25,1,.3,-29],[126,62,-22,.91,.43,31],
    [105,-35,-39,1,.46,-26],[105,47,-33,.97,.49,28],[87,9,-29,1,.52,21],
    [127,-6,-19,1,.66,-8],[132,39,-20,.86,.76,32],[92,-69,-12,.75,.8,-46],
    [127,-72,-13,.79,1,-61],[96,73,-18,.82,1.25,43],[82,-29,-52,.87,1.75,-23],
  ],
  ginkgo:[
    [107,-30,-28,.88,.26,-29],[124,51,-30,.97,.35,36],[89,29,-23,.92,.41,32],
    [123,-59,-25,.83,.5,-47],[87,-25,-41,.88,.62,-14],[73,28,-27,.72,.68,15],
    [129,13,-28,.8,.78,10],[113,-8,-17,.78,.81,-5],[108,-55,-39,.69,.88,-18],
    [64,12,-38,.81,1,6],[100,64,-40,.8,1.25,32],[126,-74,-16,.86,1.5,-52],
    [133,57,-11,.91,1.75,55],
  ],
};

function broadleaf(id:Broad,parts:Part[]){
  const oak=id==='oak',maple=id==='maple';
  // Keep the first real leaves on their own petioles while the crown fills.
  const initial=maple?[-32,64]:oak?[-28,57]:[-21,58];
  for(const [i,angle] of initial.entries()){
    const node=i?(maple?98:91):46;
    const age=(at:number,scale:number,factor:number,opacity=1):Frame=>({
      at,x:120,y:node,sx:scale,sy:factor,angle:at?(i?6:-6)*at:0,opacity,
    });
    const opening=i?age(.015,.14,.28,0):age(0,.89,2.59);
    parts.push(part('seed-leaf-'+i,leaf(id,0,0,angle,i?.89:1,i?'$leaf':'$tip'),[0,0],{
      parent:'trunk',frames:[opening,age(.2,i?.77:.93,i?1.64:2.06),age(.4,.89,1.61),age(.68,.8,1.02),age(1,.74,.72)],
      motion:[idle(i?1.63:-2.1,4260+i*685),tap(i?-6:6)],
    }));
  }
  parts.push(part('bud',[blade(120,46,124,7,5.1,'$leaf',2),blade(119,44,134,21,4,'$tip',-.7)],[120,46],{
    parent:'trunk',frames:[{at:0,sx:.6,sy:1.23},{at:.2,sx:1,sy:1.6},{at:.4,sx:.51,sy:.61,opacity:0}],
  }));
  parts.push(part('leader',leaf(id,120,47,8,.9,'$leaf'),[120,47],{parent:'trunk',
    frames:unfold(.23,.47,18),motion:[idle(2.3,4540),tap(-7)]}));
  // A young lateral leaf opens at its own node, below the leader.
  parts.push(part('axillary',leaf(id,120,112,-68,.67,'$leaf'),[120,112],{
    parent:'trunk',frames:[{at:.096,sx:.09,sy:.12,opacity:0},{at:.24,sx:.54,sy:1.21,angle:-14},
      {at:.45,sx:.87,sy:1.25,angle:-8},{at:.88,sx:.55,sy:.78,opacity:0}],
    motion:[idle(-1.46,3930,420),tap(-6,0,78)],
  }));
  if(oak)parts.push(part('husk',[
    fill('M122 164Q100 147 90 158Q94 176 122 164Z','$wood'),
    stroke('M108 158L104 167M111 161L107 166',white,1.5,.41),
    shade('M104 157Q93 153 90 158Q89 164 98 167Z',.45),
  ],[120,166],{frames:[{at:0},{at:.22,angle:-12},{at:.47,sy:.6,opacity:0}]}));

  // Sibling joints share the branch transform. This keeps every timber
  // behind the whole crown and every seed in front of the foliage.
  const crown:Part[]=[],seeds:Part[]=[];
  for(const [i,[node,x,y,size,from,angle]] of branches[id].entries()){
    const side=x<0?-1:1;
    const fork:Point=[round(x*.62),round(y*.28)];
    const end=round(Math.min(from+(from>=1?.25:.31),from>=1?2:1.11));
    const start=[0,.5,1].map((t,j)=>({
      at:round(from+(end-from)*t),x:120+(node>115?1:node>87?-2:0),y:node,
      opacity:j?1:0,sx:[.13,.65,1][j],sy:[.1,.69,1][j],angle:[-side*28,-side*11,0][j],
    }));
    const arm=`M0 0Q${xy(fork[0],fork[1])} ${xy(x,y)}`;
    const joint={parent:'trunk',frames:start,motion:[idle(side*(oak?.74:1.2),4900+i*128,i*267),tap(side*3.6,0,i*28)]};
    const u=round(fork[0]*.5+x*.25),v=round(fork[1]*.5+y*.25);
    const twig=motif(u+x*.17,v-15,side*18,.52);
    const limb=part('branch-'+i,[stroke(arm,'$wood',oak?7:maple?4.4:3.6),
      stroke(arm,white,1.18,.24),stroke(`M${xy(u,v)}l${xy(x*.17,-15)}`,'$wood',2.6),
      fill(twig('M0 1Q-16 -1 -15 -14Q-2 -13 0 1M0 0Q-3 -17 9 -20Q15 -7 0 0Z'),i%2?'$tip':'$leaf')],
    [0,0],joint);
    parts.push(limb);
    const paint=i%3===1?'$tip':'$leaf';
    const group:Ink[]=[];
    const angles=oak?[-71,-33,32,75,1]:[-69,58,-17,29];
    for(const [j,turn] of angles.entries()){
      const a=turn+angle*.62;
      const r=size*(.71+(7*i+5*j)%9*.035);
      group.push(...leaf(id,0,0,a,r,j===0||j===3?paint:j===1?'$leaf':'$tip'));
    }
    if(oak)group.push(...leaf(id,-side*6,3,side*120,.59,'$leaf'));
    if(i%2===0)group.push(...leaf(id,-side*9,6,-side*70,.68,'$leaf'));
    const frames=unfold(round(from+.035),end,side*16).map(f=>({...f,x,y}));
    if(end<1.1)frames.push({at:2,x,y,sx:1.07,sy:1.085,angle:side*5});
    const canopy=part('twigs-'+i,[],[0,0],joint);
    crown.push(canopy,part('cluster-'+i,group,[0,0],{parent:canopy.id,frames,
      motion:[idle(side*1.83,3960+i*275,675+i*204),tap(side*5,0,80+i*18)]}));

    if(i===2 || i===3 && oak){
      const fruit:Ink[]=oak?[
        stroke('M0 -13Q2 -1 -5 10M0 -13Q-3 -1 5 13','$wood',2.2),
        ...[-1,1].flatMap((s,n)=>[oval(s*6,15+n*4,5.8,8,'$wood'),oval(s*6,11+n*4,6.4,3.8,'$tip'),
          stroke(`M${s*6-2} ${15+n*4}l1 4`,white,1.65,.61)]),
      ]:[
        stroke('M0 -6L0 2L-4 8L4 5L0 2','$wood',1.6),
        fill('M-3 6Q-22 12 -19 25Q-6 27 -3 6M2 6Q24 8 24 18Q9 21 2 6Z','$tip'),
        stroke('M-3 6Q-6 17 -16 22M3 7Q13 10 19 16','$wood',1.3,.68),
        oval(-3,7,3.4,3.3,'$wood'),oval(3,6,3,3,'$wood'),
      ];
      if(oak||maple){
        const spur=part('spur-'+i,[],[0,0],joint);
        seeds.push(spur,part('fruit-'+i,fruit,[0,oak?-13:-6],{parent:spur.id,
          frames:extend(3,18).map(f=>({...f,x,y:y+(oak?13:6)})),motion:[idle(3.6,4620),tap(10)]}));
      }
    }
  }
  parts.push(...crown,...seeds);
  parts.push(part('sucker',leaf(id,117,138,-62,.72,'$tip'),[117,138],{
    parent:'trunk',variant:'alternate',frames:unfold(.49,.83,11)}));
}
