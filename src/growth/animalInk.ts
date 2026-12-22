import { dark, extend, fill, grow, idle, motif, oval, part, shade, shine, stroke, tap, white } from './ink';
import type { Ink, Part, Point } from './work';

export function coat(fur: string, bib: string, mark: string, eye = '#487368', extra: Record<string,string> = {}) {
  return {fur,bib,mark,eye,ink:'#293142',inner:'#e59a89',...extra};
}
export function pupil(id:string,parent:string,x:number,y:number,r:number,offset:number,cat=false): Part {
  const size = r<=5.4?r*1.21:r<8?r*1.08:r;
  return part(id,[
    oval(x,y,size,size*1.08,'$ink'),oval(x,y+size*.16,size*.79,size*.84,'$eye'),
    oval(x-size*.055,y-size*.095,size*(cat?.54:.67),size*.81,dark),
    stroke(`M${x-size*.5} ${y+size*.6}q${size*.45} ${size*.42} ${size*.98} 0`,white,size*.12,.54),
    oval(x-size*.33,y-size*.43,size*.276,size*.276,white),
    oval(x+size*.36,y+size*.32,size*.145,size*.145,white,.91),
  ],[x,y],{parent,motion:[idle(0,3970+offset*311,offset*461%4500,{sy:-.996,easing:'blink'}),tap(0,0,0,{sy:-.36})]});
}
// A round hatchling eye gradually narrows along its outer corner. Keep
// the iris, glints and blink on one pivot for the expression controls.
export function watchful(id:string,parent:string,x:number,y:number,r:number,side=-1,tilt=15,phase=0):Part {
  const at=(u:number,v:number)=>(x+u*r).toFixed(2)+' '+(y+v*r).toFixed(2);
  return part(id,[
    fill(`M${at(-1.28,0)}Q${at(-.35,-1.92)} ${at(1.28,0)}Q${at(0,2.08)} ${at(-1.28,0)}Z`,'$ink'),
    oval(x,y,r*.8,r*.83,'$eye'),oval(x+r*side*.1,y-r*.12,r*.41,r*.76,dark),
    fill(`M${at(-1.38,-.4)}Q${at(0,-1.48)} ${at(1.38,-.4)}Q${at(.1,-.83)} ${at(-1.38,-.4)}Z`,'$ink'),
    oval(x-r*.32,y-r*.35,r*.237,r*.234,white),oval(x+r*.34,y+r*.36,r*.17,r*.12,white,.84),
  ],[x,y],{parent,frames:[
    {at:0,sx:1.12,sy:1.42},{at:.38,sx:1.04,sy:1.2,angle:-side*tilt*.21},
    {at:1,sy:.76,angle:-side*tilt},{at:2,sy:.73,angle:-side*tilt},
  ],motion:[idle(0,4510+phase*393,phase*680,{sy:-.985,easing:'blink'}),tap(0,0,60,{sy:-.4})]});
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
// Keep seated companions on their support. The chest breathes about the
// ground and the head, ears, tail and reaching paws carry the gesture.
export const bodyMotion = [idle(0,3880,0,{sy:.014}),tap(0,0,30,{sy:-.048}),grow(0,.027)];
export function mature(id:string,parent:string,quarter:1|2|3|4,pivot:Point,paths:Ink[],angle:number,delay=0):Part{
  return part(id,paths,pivot,{parent,frames:extend(quarter,-angle*1.8),
    motion:[idle(angle*.15,3750+delay*5,400+delay),tap(angle,0,delay)]});
}

// A resting animal has a curved lid. Suppress the whole iris, including
// expression overrides, until the face has actually started to wake.
export function waking(eye:Part,r:number,until=.22):Part[]{
  const [x,y]=eye.pivot!;
  const d=`M${x-r} ${y-1}q${r} ${r*.9} ${2*r} 0`;
  return [{...eye,frames:[{at:.04,opacity:0,sy:.065},{at:until*.64,sy:.42},{at:until}]},
    part(eye.id+'-lid',[stroke(d,'$bib',3.64,.88),stroke(d,'$ink',1.9)],[x,y],{parent:eye.parent,
      frames:[{at:.06},{at:until*.65,opacity:0,sy:.36}]})];
}
// A few glints to one side. Keep the space around the silhouette transparent.
export function glints(x:number,y:number) {
  return part('glints',[
    fill('M0 -4Q.4 -.6 3.6 0Q.4 .6 0 4Q-.4 .6 -3.6 0Q-.4 -.6 0 -4Z','$light',.8),
    oval(-11,7,1.4,1.4,'$light',.73),oval(6,13,1.05,1.05,'$light',.68),
  ],[0,0],{effect:true,frames:[
      {at:0,x:120+(x-120)*.68,y:166+(y-166)*.61,sx:.64,sy:.64,opacity:.71},
      {at:.4,x:120+(x-120)*.81,y:166+(y-166)*.78,sx:.83,sy:.83,opacity:.86},{at:1,x,y}],
    motion:[idle(4,5390,740,{y:2.3}),tap(7,-7,0,{sx:.35,sy:.35})]});
}
// A planted paw has a broad, nearly flat underside, a soft instep and
// short toe creases. Its ground line is five units below the centre.
export function toe(x:number,y:number,color:string):Ink[]{
  const d=motif(x,y,0);
  return [
    fill(d('M-11 1Q-11 -4 -6 -5Q-2 -10 3 -6Q10 -6 11 1Q12 5 6 5L-6 5Q-11 5 -11 1Z'),color),
    shade(d('M-11 1Q-7 4 -4 2Q0 4 4 2Q9 4 11 1Q11 5 6 5L-6 5Q-11 5 -11 1Z'),.15),
    stroke(d('M-4 4Q-6 1 -3 -2M3 4Q5 1 3 -2'),dark,1.12,.48),
  ];
}

// A curved shoulder tapers to the wrist. Let the inside edge turn
// toward the chest, keeping a small gap between the two forelegs.
export function forepaw(x:number,y:number,short=false):Ink[] {
  const d=motif(x,y,0,x<115?1:-1,short?.695:1);
  return [
    fill(d('M-10 -32C-11 -22 -4 -15 -9 -2Q-1 4 8 -2C5 -16 17 -25 12 -36Q3 -48 -10 -32Z'),'$fur'),
    shade(d('M11 -33Q16 -23 8 -15L7 -3L3 -5Q7 -18 11 -33Z'),.22),
    shine(d('M-8 -32Q-5 -38 3 -36Q-3 -31 -3 -16Z'),.32),
    stroke(d('M-10 -32Q-9 -23 -8 -18M12 -31Q13 -24 8 -15L7 -6'),'$mark',1.54,.69),
    fill(d('M-8 -10Q-5 -6 0 -10L1 -7L6 -10L8 -3L-8 -3Z'),'$bib'),
    ...toe(x,y,'$bib'),
  ];
}

// Pigment follows the surface it is drawn on. Scaling a new marking around
// its own centre makes it slide across a moving wing or a growing coat.
export function marking(id:string,parent:string,pivot:Point,paths:Ink[],from:number,to:number):Part {
  return part(id,paths,pivot,{parent,frames:[{at:from,opacity:0},{at:to}],motion:[tap(0,0,60,{sx:.045,sy:.05})]});
}

// The domed hatchling muzzle lengthens independently of the brow, jaw
// hinge and throat. The nostrils and both contours share this timing.
export function muzzle(young:string,adult:string,color:string):Ink {
  return {...fill(young,color),morph:{from:.11,to:.87,d:adult}};
}
