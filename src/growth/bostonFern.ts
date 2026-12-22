import { art, dark, fill, grow, idle, part, round, stroke, tap, white, xy } from './ink';
import type { Frame, Ink, Part, Point } from './work';

type Spine=[Point,Point,Point,Point];
const root:Point=[120,171];
const bud:Spine=[root,[127,141],[125,124],[139,110]];
const high:Spine=[root,[115,88],[110,18],[152,25]];
const line=([a,b,c,d]:Spine)=>`M${xy(...a)}C${xy(...b)} ${xy(...c)} ${xy(...d)}`;
function along([a,b,c,d]:Spine,t:number):Point {
  const u=1-t;
  const value=(axis:0|1)=>round(a[axis]*u**3+3*b[axis]*t*u*u+3*c[axis]*u*t*t+d[axis]*t**3);
  return [value(0),value(1)];
}

// A gently hooked, narrow leaflet. Slightly offset its insertion on either
// side of the midrib, and taper the outer third towards the frond tip.
function pinna(a:Point,b:Point,w:number,bow:number){
  const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
  const p=(u:number,v:number)=>+(a[0]+dx*u-dy*v/len).toFixed(1)+' '+ +(a[1]+dy*u+dx*v/len).toFixed(1);
  return `M${p(0,0)}Q${p(.05,-w)} ${p(.36,-w+bow)}Q${p(.84,-w*.8+bow)} ${p(1,0)}Q${p(.75,w+bow)} ${p(.39,w*.84+bow)}Q${p(.24,w+bow)} ${p(0,0)}Z`;
}

function frond(id:string,spine:Spine,n:number,r:number,paint:string,age:Frame[],offset:number):Part {
  const paths:Ink[]=[stroke(line(spine),'$stem',2.2),stroke(line(spine),'$leaf',1.45)];
  let veins='',shadow='';
  for(let i=0;i<n;i++)for(const s of [-1,1]){
    const t=.14+.81*(i+(s===1?.36:0))/n;
    const a=along(spine,t),d=along(spine,t+.01);
    const dx=d[0]-a[0],dy=d[1]-a[1],l=Math.hypot(dx,dy);
    const tangent=(u:number,v:number):Point=>[a[0]+(u*dx-v*dy)/l,a[1]+(u*dy+v*dx)/l];
    const width=r*(.31+.69*Math.sin(t*Math.PI)**.76)*(1+(i%3-1)*.048);
    const b=tangent(3+.4*width,s*width);
    const thick=Math.min(4.6,width*.32);
    paths.push(fill(pinna(a,b,thick,s*1.32),paint));
    if(s<0 || i%2)veins+=`M${xy(...a)}Q${xy(...tangent(width*.12,width*s*.47))} ${xy(...tangent(width*.32+1,width*s*.8))}`;
    if(s===1)shadow+=`M${xy(...a)}Q${xy(...tangent(width*.27-3,width*.7))} ${xy(...b)}Q${xy(...tangent(width*.19+1,width*.65))} ${xy(...a)}Z`;
  }
  paths.push(fill(pinna(along(spine,.91),along(spine,1.06),3.2,-.8),paint),fill(shadow,dark,.18),
    stroke(veins,white,.87,.32),stroke(line(spine),'$tip',1.08,.61));
  const dir=spine[3][0]<120?-1:1;
  // Low fronds lift back into the plant. An outward swing here would
  // drive the longest terminal leaflet below the soil.
  const low=spine[3][1]>=148;
  return part(id,paths,root,{frames:age,motion:[idle(dir*1.38,4620+offset*275,offset*519),
    tap(dir*(low?-4.3:3.5+offset%4),0,offset*35),grow(dir*(low?-1:1.8),.048,offset*28)]});
}

function arch(from:number,to:number,angle:number):Frame[]{
  return [{at:from,sx:.09,sy:.16,opacity:0,angle},{at:round(from+(to-from)*.37),sx:.39,sy:.62,angle:angle*.47},{at:to}];
}

// The pinna bases travel with the interpolated spine. Sampling the smooth
// curve at twelve knots keeps the joints close between named growth stages.
function ride(t:number,from:number,length:number,turn:number,scale=1){
  return Array.from({length:13},(_,i)=>{
    const at=round(i*.06),u=Math.min(1,at/.64),f=u*u*(3-2*u);
    const a=along(bud,t),b=along(high,t),k=Math.max(0,Math.min(1,(at-from)/length));
    return {at,x:round(a[0]+(b[0]-a[0])*f),y:round(a[1]+(b[1]-a[1])*f),
      angle:round((1-k)*turn),sx:round(scale*(.13+.87*k)),sy:round(scale*(.44+.56*k)),opacity:round(Math.min(1,k*2))};
  });
}

export function bostonFern() {
  const parts:Part[]=[
    frond('rear',[root,[124,82],[72,22],[49,60]],13,15,'$leaf',arch(.35,.87,14),4),
    frond('spire',[root,[115,76],[176,26],[199,76]],14,16,'$leaf',[...arch(.48,.97,-14),{at:1.25,sx:1.08,sy:1.07,angle:4},{at:2,sx:1.1,sy:1.08,angle:5}],5),
    frond('high',[root,[105,80],[88,25],[108,12]],15,15,'$tip',arch(1.66,2,-4),7),
    frond('left',[root,[112,93],[46,61],[19,122]],14,16,'$tip',arch(.35,.77,27),1),
    frond('right',[root,[136,72],[211,59],[218,125]],14,16,'$leaf',arch(.23,.7,-24),2),
    frond('low',[root,[95,109],[40,104],[23,155]],11,15,'$leaf',arch(1.43,1.75,21),6),
    {...frond('lace',[root,[121,90],[64,19],[90,20]],12,14,'$tip',arch(.39,.92,15),7),variant:'alternate'},
    frond('young',[root,[93,116],[72,110],[47,127]],8,13,'$leaf',[
      {at:0,sx:.73,sy:1.11,angle:4},{at:.4,sy:1.15,angle:4},{at:.85,sx:1.04,sy:1.12,angle:1},
      {at:1.5,sx:1.08,sy:1.1,angle:1},{at:2,sx:1.12,sy:1.08,angle:-.5}],3),
  ];
  const stem=(width:number,color:string,opacity=1)=>({
    ...stroke(line(bud),color,width,opacity),morph:{d:line(high),from:0,to:.64},
  });
  parts.push(part('rachis',[stem(3.8,'$stem'),stem(2,'$leaf'),stem(.75,white,.53)],root,{
    motion:[idle(1.38,5740,20,{bend:1.4}),tap(-4,0,0,{sy:.027}),grow(-1.3,.032)]}));
  const spiral='M0 0C10 -9 22 2 15 10C10 16 2 11 5 5C7 2 11 3 10 6';
  parts.push(part('crozier',[
    stroke(spiral,'$leaf',5.7),stroke(spiral,'$tip',3.6),
    stroke('M1 0C9 -8 19 0 16 8',white,1.1,.66),
    fill('M-6 8Q-9 2 -6 -3L-4 3Q-3 -1 -1 -4L0 2L6 -5Q5 0 -6 8Z','$tip'),
  ],[0,0],{parent:'rachis',frames:ride(1,0,1,0).map(f=>{
    const scale=Math.max(.025,1-(f.at/.59)**1.52);
    return {...f,opacity:round(Math.min(1,Math.max(0,(.56-f.at)/.1))),sx:scale,sy:scale,angle:f.at?-f.at*86:0};
  }),motion:[idle(.6,5740,20,{x:1.14}),tap(-7)]}));
  for(let i=0;i<15;i++){
    const knot=.16+i*.054, w=round(5+Math.sin((i+1)/16*Math.PI)**.8*13);
    const paths:Ink[]=[];
    for(const s of [-1,1]){
      const a:Point=[0,s<0?0:-2.7],tip:Point=[s*w*(1+(i%3-1)*s*.044),-5-w*.24-(s>0?2:0)];
      const paint=i>=11?'$tip':'$leaf';
      paths.push(fill(pinna(a,tip,Math.min(4.5,w*.3),s*1.1),paint),
        stroke(`M${xy(...a)}Q${xy(tip[0]*.42,tip[1]*.65)} ${xy(tip[0]*.81,tip[1]*.88)}`,s===1?dark:white,.94,.32));
    }
    const frames=ride(knot,.04+i*.031,.17,10);
    // Turn each pair with the local tangent as the curled tip opens.
    const tangent=(spine:Spine)=>{
      const [x,y]=along(spine,knot-.012),[u,v]=along(spine,knot+.012);
      return Math.atan2(u-x,y-v)*180/Math.PI;
    };
    const young=tangent(bud),open=tangent(high);
    for(const f of frames){
      const u=Math.min(1,f.at/.64);
      f.angle=round(f.angle+young+(open-young)*u*u*(3-2*u));
    }
    parts.push(part(i?'pair-'+i:'first',paths,[0,0],{parent:'rachis',frames,
      motion:[idle(i%2?1.5:-1.6,4220+i*161,125+i*135,i?{}:{bend:4.8}),tap(5,0,i*19)]}));
  }
  parts.push(part('tip',[fill(pinna([0,0],[16,2],3.4,.4),'$tip')],[0,0],{
    parent:'rachis',frames:ride(.945,.47,.16,12),motion:[idle(1.5,4450),tap(9)]}));
  const hook='M120 171C137 141 129 44 158 29C181 14 187 45 170 44Q159 40 169 34';
  parts.push(part('fiddlehead',[stroke(hook,'$leaf',5.9),stroke(hook,'$tip',3.5),
    fill('M140 62L134 49L141 54L142 40L146 44L151 34L157 31L155 41L148 49L153 48Z','$tip')],root,{
    frames:[{at:1,sx:.14,sy:.14,opacity:0},{at:1.18,sx:.77,sy:.76},{at:1.25},{at:1.43,sy:1.02,opacity:0}],
    motion:[idle(1.3,4320),tap(4)]}));
  parts.push(frond('sunward',[root,[139,105],[130,11],[186,25]],15,17,'$tip',arch(1.07,1.5,4),5),
    frond('front',[root,[134,94],[195,121],[202,154]],10,13,'$tip',[
      {at:0,sx:.41,sy:.63,angle:-13},{at:.25,sx:.6,sy:.71,angle:-9},{at:.64,sx:.79,sy:.81,angle:-7},{at:1}],3),
    frond('arching',[root,[112,108],[63,117],[54,148]],9,13,'$tip',arch(.47,.94,17),2));
  return art('boston-fern','plant',{stem:'#27634d',leaf:'#348760',tip:'#8bc964'},parts);
}
