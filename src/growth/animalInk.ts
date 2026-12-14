import { dark, fill, grow, idle, oval, part, shade, shine, stroke, tap, white } from './ink';
import type { Ink, Part, Point } from './work';

export function coat(fur: string, bib: string, mark: string, eye = '#487368', extra: Record<string,string> = {}) {
  return {fur,bib,mark,eye,ink:'#293142',inner:'#e59a89',...extra};
}
export function pupil(id:string,parent:string,x:number,y:number,r:number,offset:number,cat=false): Part {
  const size = r<=5.4?r*1.21:r<8?r*1.08:r;
  return part(id,[
    oval(x,y,size,size*1.08,'$ink'),oval(x,y+size*.16,size*.79,size*.84,'$eye'),
    oval(x-size*.055,y-size*.095,size*(cat?.54:.67),size*.81,dark),
    oval(x-size*.33,y-size*.43,size*.276,size*.276,white),
    oval(x+size*.36,y+size*.32,size*.145,size*.145,white,.91),
  ],[x,y],{parent,motion:[idle(0,3970+offset*311,offset*461%4500,{sy:-.996,easing:'blink'}),tap(0,0,0,{sy:-.36})]});
}
export function fluff(x:number,y:number,size:number, parent:string, id:string,color:string,angle=0): Part {
  const strands: Ink[]=[
    fill('M-10 1Q-15 -3 -18 -14Q-12 -9 -6 -9Q-10 -18 -4 -26Q-4 -19 1 -17L9 -29Q7 -18 8 -15L16 -20Q17 -7 10 0Z',color),
    shine('M-6 -8L-4 -20L0 -11L7 -20Q4 -8 7 -5L0 -7L-5 -4Z'),
    stroke('M-16 -9L-10 -6',dark,1,.35),
  ];
  return part(id,strands,[0,0],{parent,frames:[{at:.08,x,y,sx:.04,sy:.06,opacity:0,angle},
    {at:.73,x,y,sx:size*.72,sy:size*.66,angle},{at:1.86,x,y,sx:size,sy:size,angle:angle+6}],
    motion:[idle(4,3420,730),tap(-12)]});
}
export function crestMark(pivot: Point, parent: string, id='tuft'): Part {
  return part(id,[fill('M0 0Q5 -12 17 -12Q10 -3 0 0M0 -1Q-5 -12 -1 -20Q4 -15 0 -1','$mark'),
    stroke('M1 -1L13 -9',white,1,.66),oval(0,0,3,3,'$inner')],[0,0],
  {parent,variant:'alternate',frames:[{at:0,x:pivot[0],y:pivot[1],sx:.65,sy:.65},{at:1,x:pivot[0],y:pivot[1]}],motion:[idle(5,3240,400),tap(16)]});
}
export const bodyMotion = [idle(0,3880,0,{sy:.019,sx:-.008}),tap(-1,-4,30,{sy:.04}),grow(-1,.04)];
// A few glints to one side. Keep the space around the silhouette transparent.
export function glints(x:number,y:number) {
  return part('glints',[
    fill('M0 -4Q.4 -.6 3.6 0Q.4 .6 0 4Q-.4 .6 -3.6 0Q-.4 -.6 0 -4Z','$light',.8),
    oval(-11,7,1.4,1.4,'$light',.73),oval(6,13,1.05,1.05,'$light',.68),
  ],[0,0],{effect:true,frames:[{at:0,x,y:y+28,sx:.72,sy:.72},{at:1,x,y}],
    motion:[idle(4,5390,740,{y:2.3}),tap(7,-7,0,{sx:.35,sy:.35})]});
}
// A planted paw has a broad, nearly flat underside, a soft instep and
// short toe creases. Its ground line is five units below the centre.
export const toe = (x:number,y:number,color:string) => [
  fill(`M${x-11} ${y+2}c0 -5 5 -9 11 -9q10 0 11 9q0 3 -5 3h-12q-5 0 -5 -3Z`,color),
  shade(`M${x-11} ${y+1}q9 4 22 0q0 4 -5 4h-12q-5 0 -5 -4Z`,.12),
  stroke(`M${x-4} ${y+4}q-1 -3 1 -5m6 5q1 -3 -1 -5`,dark,1.1,.49),
];

// The shoulder narrows into the wrist and overlaps the top of the paw.
// Seated cats, dogs and foxes share this front view.
export function forepaw(x:number,y:number,short=false):Ink[] {
  const h=short?24:36;
  return [
    fill(`M${x-10} ${y-h}c-3 12 2 ${h-10} 1 ${h}h18c-1 -9 4 ${10-h} 1 -${h}q-9 -8 -20 0Z`,'$fur'),
    shade(`M${x+7} ${y-h+3}q-2 12 -5 ${h-7}l7 2q0 -12 -2 ${5-h}Z`,.14),
    stroke(`M${x-10} ${y-h+2}q-1 9 1 ${h-7}M${x+10} ${y-h+6}q1 5 -1 ${h-11}`,'$mark',1.45,.57),
    ...toe(x,y,'$bib'),
  ];
}

// Pigment follows the surface it is drawn on. Scaling a new marking around
// its own centre makes it slide across a moving wing or a growing coat.
export function marking(id:string,parent:string,pivot:Point,paths:Ink[],from:number,to:number):Part {
  return part(id,paths,pivot,{parent,frames:[{at:from,opacity:0},{at:to}],motion:[tap(0,0,60,{sx:.045,sy:.05})]});
}

// A late feature is an ordinary child part. Before maturity it cannot be
// triggered by a tap. After emerging it moves with its anatomical parent.
export function late(id:string,parent:string,pivot:Point,paths:Ink[],turn:number,delay=0):Part {
  const at=1+delay/1000;
  return part(id,paths,pivot,{parent,
    frames:[{at,opacity:0,sx:.1,sy:.18,angle:-turn},{at:at+.32,sx:.73,sy:.7},{at:2}],
    motion:[idle(turn*.12,3320+delay*7,300+delay),tap(turn,-1,delay),grow(-turn*.36,.09,delay)]});
}
