import { art, blade, dark, fill, grow, idle, part, round, shade, shine, stroke, tap, unfold, white, xy } from './ink';
import type { Ink, Part, Point } from './work';

// The first frond uncoils along a cubic spine. Sample the same knots for
// petioles so the bases stay on the moving stem, including between stages.
const coil:Point[]=[[120,171],[114,141],[88,106],[101,76]];
const upright:Point[]=[[120,171],[117,124],[109,51],[129,9]];
const path=([first,...rest]:Point[])=>'M'+xy(...first)+'C'+rest.map(p=>xy(...p)).join(' ');
const unroll=.64;
function anchor(u:number,at:number) {
  const v=1-u;
  const coord=(p:Point[],axis:0|1)=>v*v*v*p[0][axis]+3*v*v*u*p[1][axis]+3*v*u*u*p[2][axis]+u*u*u*p[3][axis];
  const f=Math.min(1,at/unroll),mix=f*f*(3-2*f);
  const value=(axis:0|1)=>round(coord(coil,axis)*(1-mix)+coord(upright,axis)*mix);
  return {at,x:value(0),y:value(1)};
}

// Slightly scalloped, blunt-ended pinnae following each frond's local tangent.
function pinna(x:number,y:number,tx:number,ty:number,r:number,color:string,bow:number) {
  const dx=tx-x,dy=ty-y,len=Math.hypot(dx,dy)||1;
  const p=(t:number,n:number)=>xy(x+dx*t-dy*n/len,y+dy*t+dx*n/len);
  return fill(`M${p(0,0)}C${p(.12,r*.83+bow)} ${p(.32,r+bow)} ${p(.53,r*.67+bow)}
    Q${p(.67,r*.76+bow)} ${p(.88,r*.32)}Q${p(1.17,0)} ${p(.87,-r*.38)}
    C${p(.62,-r*.7+bow)} ${p(.28,-r+bow)} ${p(0,0)}Z`.replace(/\s+/g,' '),color);
}

function feather(id:string,x:number,y:number,tx:number,ty:number,width:number,pairs:number,from:number,to:number,color:string,curve:number,phase:number):Part {
  const dx=tx-x,dy=ty-y,length=Math.hypot(dx,dy);
  const point=(t:number,n=0):Point=>{
    const offset=curve*4*t*(1-t)+n;
    return [round(x+dx*t-dy*offset/length),round(y+dy*t+dx*offset/length)];
  };
  const paths:Ink[]=[stroke(`M${x} ${y}Q${xy(...point(.5,curve))} ${tx} ${ty}`,'$stem',2.5)];
  for(let i=0;i<pairs;i++)for(const s of [-1,1]){
    const t=.15+.76*(i+(s+1)*.14)/pairs;
    const w=width*Math.sin((t+.04)*Math.PI)**.74;
    const a=point(t), d=point(t+.04),vx=d[0]-a[0],vy=d[1]-a[1],len=Math.hypot(vx,vy);
    const end=(l:number,n:number):Point=>[a[0]+(vx*l-vy*n)/len,a[1]+(vy*l+vx*n)/len];
    const b=end(w*.54+4,w*s);
    paths.push(pinna(...a,...b,Math.min(w*.53,length/pairs*.52),color,-s*1.5));
    if(i%2===0)paths.push(stroke(`M${xy(...a)}Q${xy(...end(w*.29+3,w*s*.4))} ${xy(...b)}`,s===1?white:dark,.9,.32));
  }
  paths.push(pinna(...point(.88),tx,ty,4.7,color,1.2));
  return part(id,paths,[x,y],{frames:unfold(from,to,tx<x?22:-22),motion:[
    idle(tx<x?1.7:-2,4850+phase*301,phase*357),tap(tx<x?-6:6,-1,phase*43),grow(3,.09,phase*50),
  ]});
}

export function bostonFern() {
  const parts:Part[]=[
    feather('rear',120,169,56,48,17,10,.52,.91,'$stem',10,3),
    feather('spire',119,169,174,38,17,11,.66,.96,'$leaf',-8,5),
    feather('left',120,170,27,100,17,10,.32,.68,'$leaf',29,1),
    feather('right',120,170,213,94,17,10,.4,.79,'$leaf',-29,4),
    feather('arching',119,170,19,145,13,8,.8,1.16,'$tip',27,2),
    feather('high',121,169,202,58,15,10,1.06,1.59,'$tip',-24,8),
    feather('low',121,169,220,135,14,8,1.36,1.95,'$leaf',-26,7),
    {...feather('lace',119,168,178,101,13,9,.21,.88,'$tip',-16,5),variant:'alternate'},
  ];
  const curl=(width:number,color:string,opacity=1)=>({
    ...stroke(path(coil),color,width,opacity),morph:{d:path(upright),from:0,to:unroll},
  });
  parts.push(part('rachis',[curl(5.6,'$stem'),curl(2.4,'$leaf',.82),curl(1,white,.42)],[120,171],{
    motion:[idle(1.25,6240,12,{bend:1.34}),tap(-4,0,0,{sy:.035}),grow(-2,.038)],
  }));
  // A shrinking spiral travels with the growing tip. Morphing its inner
  // loops into a straight line would create a knot midway through opening.
  const spiral='M0 0C10 -27 46 -27 53 -2C60 23 27 33 20 13C16 0 31 -6 37 4C40 10 34 14 31 10';
  parts.push(part('crozier',[
    stroke(spiral,'$leaf',9),stroke(spiral,'$tip',5.7),
    stroke('M1 -1C12 -25 46 -25 52 -2C57 15 39 25 28 20',white,1.5,.58),
    stroke('M24 6C32 -5 42 10 32 10','$stem',3.5,.7),
    fill('M-2 1Q-9 -7 2 -15Q7 -9 2 2Q6 -8 12 -11C10 -17 5 -24 19 -26Q19 -19 14 -15Q28 -30 36 -24Q37 -20 32 -17Z','$leaf',.76),
    shine('M0 -3Q-3 -8 1 -12L0 -3M14 -17L17 -23L18 -19Z',.47),
  ],[0,0],{parent:'rachis',frames:Array.from({length:11},(_,i)=>{
    const at=i*.056,k=1-.976*(i/10)**1.35;
    return {...anchor(1,round(at*1000)/1000),sx:k,sy:k,angle:i?-i*3.7:0,opacity:i===10?0:1};
  }),motion:[idle(0,6240,12,{x:.98}),tap(-6)]}));
  const base=(at:number,scale:number)=>({...anchor(.34-.13*Math.min(1,at/unroll),at),sx:scale,sy:scale});
  parts.push(part('first',[
    pinna(0,0,-48,-29,14,'$leaf',-4),
    shade('M0 0Q-26 4 -47 -29Q-20 -7 0 0',.14),
    stroke('M0 0Q-16 -16 -44 -27',white,1.45,.54),
    pinna(0,1,40,-22,12,'$tip',1),stroke('M0 1Q17 -11 36 -20',white,1.35,.58),
  ],[0,0],{parent:'rachis',frames:[base(0,.79),base(.14,.93),base(.26,1.02),base(.38,1),base(.51,.89),base(.64,.76)],
    motion:[idle(2.5,4380,80,{bend:4.3}),tap(-8),grow(2)]}));
  for(let i=0;i<11;i++){
    const knot=.278+i*.056, w=round(12+Math.sin((i+1)/12*Math.PI)*21),from=.135+i*.038;
    const paths:Ink[]=[];
    for(const s of [-1,1]){
      const b=-12-i*.38-(s===1?3:0);
      paths.push(pinna(0,0,w*s,b,6.65,i>7?'$tip':'$leaf',s*-1.2),
        stroke(`M0 0Q${xy(w*.58*s,b*.36)} ${xy(w*.9*s,b*.91)}`,s===1?white:dark,1.05,.36));
    }
    const frames=Array.from({length:9},(_,j)=>{
      const at=from+j*.073,k=Math.min(1,(at-from)/.22);
      return {...anchor(knot,round(at*1000)/1000),sx:.04+k*.96,sy:.04+k*.96,opacity:Math.min(1,k*2.4),angle:16*(k-1)};
    });
    parts.push(part('pair-'+i,paths,[0,0],{parent:'rachis',frames,
      motion:[idle(i%2?2.8:-2.5,4030+i*170,210+i*150),tap(6,0,i*37)]}));
  }
  parts.push(part('tip',[pinna(0,0,9,-33,6.6,'$tip',-1),shine('M0 0Q-3 -20 8 -32Q2 -17 0 0Z')],[0,0],{
    parent:'rachis',frames:unfold(.47,.67,-15).map(f=>({...f,...anchor(.836,f.at)})),motion:[idle(-4,3860),tap(12)],
  }));
  parts.push(feather('young',119,169,166,120,10,5,.12,.56,'$tip',-10,3));
  parts.push(part('crown',[blade(120,170,90,145,7,'$leaf',4),blade(120,170,146,141,8,'$tip',-3),
    blade(120,170,107,137,6,'$stem',0)],[120,170],{frames:unfold(.45,.98,7),motion:[idle(2.3,3270),tap(-9)]}));
  return art('boston-fern','plant',{stem:'#285745',leaf:'#44896c',tip:'#8cb56d'},parts);
}
