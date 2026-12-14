import { art, blade, dark, fill, grow, idle, oval, part, shade, shine, stroke, tap, unfold, white, xy } from './ink';
import { late, bodyMotion, coat, crestMark, glints, marking, pupil } from './animalInk';
import type { Ink, Part } from './work';

function pinion(id:string,x:number,y:number,sign:number,scale:number,angle:number) {
  const long:Ink[]=[];
  for(let i=0;i<7;i++){
    const tx=96-i*6,ty=-79+i*12,base=24-i*1.7;
    long.push(blade(base,-24+i*3,tx,ty,10.7,i%2?'$wing':'$feather',8),
      stroke(`M${xy(base,-24+i*3)}Q${xy(66-i*4,-26+i*5)} ${xy(tx-4,ty+5)}`,white,1,.47));
  }
  const wing=part(id,long,[0,0],{
    frames:[{at:0,x,y,angle:angle+sign*36,sx:sign*scale*.26,sy:scale*.26},{at:.38,x,y,angle:angle+sign*18,sx:sign*scale*.56,sy:scale*.64},
      {at:.9,x,y,angle,sx:sign*scale,sy:scale},{at:2,x,y,angle:angle-sign*1,sx:sign*scale*1.065,sy:scale*1.08}],
    motion:[idle(sign*2.6,4010+sign*410,1450+sign*285),tap(-sign*8,-2,83),grow(-sign*4,.03)],
  });
  const cover=part(id+'-cover',[
    fill('M0 0Q-4 -36 25 -42Q59 -47 77 -65Q65 -39 48 -35L56 -32Q48 -25 40 -26L48 -22L26 -17L34 -15Q23 3 0 0Z','$wing'),
    shine('M1 -5Q-3 -37 26 -40L61 -52Q53 -43 26 -36Q11 -32 1 -5Z'),
    ...Array.from({length:5},(_,i)=>blade(5+i*5,-7-i*6,48+i*6,-9-i*13,6,'$feather',-4)),
    stroke('M5 -12Q23 -24 32 -36',dark,1,.22),
  ],[0,0],{parent:id,frames:[{at:0,sx:.66,sy:.64},{at:.68},{at:1.82,sy:1.12}],motion:[idle(-2,2910,180),tap(7)]});
  const plume=part(id+'-tip',[blade(26,-35,85,-68,11,'$fire',13),
    blade(16,-31,76,-53,8,'$tip',8)],[26,-30],
    {parent:id,variant:'alternate',motion:[idle(2.6,3420),tap(11)]});
  return [wing,cover,plume];
}

export function bird(id:'owl'|'penguin'){
  const owl=id==='owl';
  const parts:Part[]=[];
  if(owl)parts.push(part('perch',[stroke('M45 166Q109 158 194 166','#886149',8),blade(62,164,44,150,6,'#638155',4),blade(174,165,199,151,7,'#7b995d',-5)],
    [120,166],{frames:[{at:0,sx:.63},{at:1},{at:2,sx:1.2}]}));
  parts.push(part('body',[
    oval(120,111,owl?45:42,owl?50:54,'$feather'),
    oval(120,116,owl?36:34,owl?41:46,'$bib'),
    shade('M84 125Q118 163 155 123Q149 162 120 164Q89 160 84 125Z',.11),
  ],[120,163],{frames:[{at:0,sx:.7,sy:.42},{at:.52,sx:.92,sy:.81},{at:1},{at:2,sx:1.06}],motion:bodyMotion}));
  for(const [i,s] of [-1,1].entries()){
    const x=120+34*s;
    parts.push(part('wing-'+i,owl?[
      fill('M0 -4Q32 4 12 64Q-15 50 -13 20Q-12 -6 0 -4Z','$wing'),
      ...[0,1,2].map(n=>stroke(`M-7 ${13+n*9}q12 12 21 0`,'$tip',3,.73)),
      fill('M-5 35Q13 49 16 31L11 61Z','$mark'),
    ]:[fill('M-8 -10Q14 -6 29 60Q0 57 -9 1Z','$wing'),shine('M0 -4Q15 14 23 43Q11 16 0 11Z')],
    [0,0],{parent:'body',frames:[{at:0,x,y:83,sx:s*.58,sy:.45,angle:-13*s},{at:.58,x,y:83,sx:s*.94,sy:.87},{at:1,x,y:83,sx:s},{at:2,x,y:83,sx:s,sy:1.09,angle:s*-7}],
      motion:[idle(s*3.3,4140+i*370,300+i*750),tap((owl?-32:-43)*s,-4,90*i),grow(3*s)]}),
    part('foot-'+i,owl?[
      fill('M-6 -8Q0 -11 7 -7L8 0L-7 2Z','$tip'),
      ...[-6,0,6].flatMap(x=>[
        fill(`M${x-3} 0q0 -9 5 -5q4 5 -2 11q-3 0 -3 -6Z`,'$tip'),
        stroke(`M${x+2} -2q2 3 -2 7`,'$mark',1.25,.68),
      ]),
    ]:[
      fill('M-8 -6Q-4 -11 5 -8Q13 -6 18 2Q19 6 13 5Q10 9 4 6Q-3 9 -10 5Q-13 2 -8 -6Z','$tip'),
      shade('M-10 3Q4 6 18 2Q19 6 13 5Q10 9 4 6Q-3 9 -10 5Z',.13),
      stroke('M-1 -2Q3 1 4 6M6 -3L13 5',dark,1.2,.38),
    ],[0,0],{parent:'body',frames:[{at:0,x:120+s*16,y:162,sx:s*.78},{at:1,x:120+s*17,y:162,sx:s}]}));
  }
  for(let i=0;i<4;i++){
    const y=100+i*10;
    parts.push(part('breast-'+i,owl?[-1,0,1].map(s=>stroke(`M${112+s*14} ${y}q6 7 12 0`,'$mark',2.4,.82)):
      [stroke(`M${94+i*3} ${y}q4 6 7 6M${146-i*3} ${y}q-4 6 -7 6`,'$mark',1.6,.29)],
    [120,y],{parent:'body',frames:unfold(.15+i*.2,.46+i*.22)}));
  }
  parts.push(part('neck',[oval(120,94,22,9,'$bib')],[120,owl?115:107],{parent:'body'}),
    part('head',owl?[
      fill('M73 23Q86 35 98 30Q120 22 142 30Q157 34 167 23Q168 35 163 43C195 123 47 124 76 45Q70 33 73 23Z','$feather'),
      shade('M70 68Q77 92 119 93Q161 92 170 68C164 111 76 111 70 68Z',.15),
      fill('M120 52C99 24 68 44 77 74Q83 97 112 89L120 94L128 89C159 100 174 63 157 46Q136 31 120 52Z','$bib'),
      oval(99,63,18,19,white,.55),oval(141,63,18,19,white,.55),
      stroke('M88 42Q101 34 112 42M128 42Q139 34 152 42','$mark',2.6,.8),
      fill('M115 30L120 39L125 30Q120 34 115 30Z','$tip',.8),
      oval(91,79,7.5,2.8,'$inner'),oval(149,79,7.5,2.8,'$inner'),
      fill('M113 73Q120 64 127 73Q124 81 120 83Q116 81 113 73Z','$tip'),
      shade('M120 71Q124 70 127 73Q124 81 120 83Z'),
      stroke('M102 88Q106 91 109 88M131 88Q134 91 138 88','$mark',1.3,.42),
    ]:[
      oval(120,59,40,43,'$feather'),
      fill('M120 51C145 20 169 73 141 91Q119 112 97 91C68 62 97 23 120 51Z','$bib'),
      oval(98,73,6,2.9,'$inner',.66),oval(142,73,6,2.9,'$inner',.66),
      shine('M89 39C92 25 117 13 133 23Q107 22 89 39Z',.15),
      fill('M108 67Q120 57 132 67Q121 81 108 67Z','$tip'),
      stroke('M111 67H129',dark,1.4,.61),
    ],[120,70],{frames:[{at:0,y:46,angle:8,sx:.69,sy:.71},{at:.38,y:29,angle:-5,sx:.83,sy:.84},{at:.77,y:11,sx:.97,sy:.95},{at:1},{at:2,y:-4,angle:-4}],
      motion:[idle(owl?4.5:2.1,5970,410,{y:1.2}),tap(owl?13:-8,-3),grow(5,.04)]}),
    pupil('left','head',owl?99:104,owl?63:61,owl?12:5.1,3),pupil('right','head',owl?141:136,owl?63:61,owl?12:5.1,3),
    crestMark([146,42],'head'));
  if(!owl)parts.push(part('crest',[blade(120,24,104,13,5,'$mark',2),blade(115,23,131,12,5,'$feather',-2)],
    [120,22],{parent:'head',frames:unfold(.47,1.69,4),motion:[idle(3),tap(12)]}));
  for(const [i,s] of [-1,1].entries()){
    const x=120+s*(owl?27:31);
    if(owl)parts.push(part('crest-'+i,[
      blade(x+11*s,39,x+25*s,14,7,'$wing',s*2),blade(x+9*s,37,x+17*s,18,4,'$feather',s*2),
    ],[x+11*s,38],{parent:'head',frames:unfold(.34,1.41,4*s),motion:[idle(3*s),tap(12*s)]}));
    parts.push(marking('facial-plume-'+i,'head',[x,owl?43:68],owl?[
      blade(x,43,x+s*17,31,4,'$tip',-3*s),blade(x,46,x+s*21,36,4,'$mark',2*s),
    ]:[
      blade(x,75,x+s*5,48,5.6,'$tip',s*2),blade(x,70,x+s*7,57,3.5,'$tip',-s),
    ],1+i*.11,1.84+i*.11));
  }
  return art(id,'animal',owl?coat('#ad7849','#ffe7b8','#683e30','#dda12c',{feather:'#99633e',wing:'#79503d',tip:'#eda842'}):
    coat('#203c4a','#f6f2e2','#657f91','#355f7b',{feather:'#253f50',wing:'#122d42',tip:'#e79d36'}),parts);
}

export function phoenix(){
  const parts:Part[]=[glints(198,41)];
  for(const [i,a] of [0,-22,22,-44,44,-67,67].entries()){
    const from=i*.127;
    const flames=[fill('M120 96C93 130 146 141 109 168Q140 156 129 137Q118 124 132 98Z',i%2?'$fire':'$wing'),
      fill('M124 99C101 130 138 136 118 162Q131 147 121 125Z','$tip'),
      stroke('M108 118Q108 144 118 147','$fire',1.6)];
    parts.push(part('trail-'+i,flames,[120,95],{frames:[{at:from,angle:a*.59,sx:.43,sy:.38,opacity:i?0:1},
      {at:from+.22,angle:a,sx:.78,sy:.8},{at:from+.48,angle:a,sy:i?.93:1},{at:2,angle:a+5,sy:1.05}],
      motion:[idle(i%2?5:-6,2530+i*217,i*475,{bend:6}),tap(a>0?14:-14,-1,i*49),grow(-4)]}));
  }
  parts.push(...pinion('west',110,88,-1,.92,1),...pinion('east',130,88,1,.92,-1),
    part('breast',[
      fill('M120 105C78 72 137 59 109 46Q137 31 134 59Q147 89 120 105Z','$fire'),
      fill('M119 98Q97 79 117 66Q128 59 123 51Q141 73 119 98Z','$tip'),
      blade(119,102,141,70,9,'$feather',4),blade(118,100,95,72,8,'$feather',-6),
    ],[120,100],{frames:[{at:0,sx:.78,sy:.53},{at:.6},{at:2,sy:1.09}],motion:bodyMotion}),
    part('neck',[stroke('M115 65Q121 68 129 65','$tip',1.3)],[122,69],{parent:'breast'}),
    part('head',[
      fill('M101 54Q93 40 112 37Q130 36 136 57L124 54L129 63L110 55Z','$feather'),
      fill('M100 47Q91 47 90 55L103 51Z','$tip'),
    ],[116,53],{frames:[{at:0,y:23},{at:.56},{at:1.78,y:-6}],motion:[idle(-4,3570),tap(13,-5),grow(6)]}),
    pupil('eye','head',108,46,3.5,2),
    part('crest',[blade(111,40,154,15,11,'$fire',-13),blade(111,40,134,16,7,'$tip',-7),blade(121,42,161,32,7,'$wing',-9)],[111,41],
      {parent:'head',frames:[{at:0,sx:.33,sy:.28},{at:.92},{at:2,sx:1.28,sy:.98}],motion:[idle(6,2410),tap(12)]}),
    late('sweep','trail-1',[122,106],[
      fill('M114 99Q89 109 110 132Q123 151 95 161Q108 146 97 132Q76 107 114 99Z','$fire'),
      blade(98,115,105,134,5,'$tip',5),
    ],-12,130),
    late('coronet','head',[114,39],[blade(113,39,159,13,8,'$tip',-5),blade(112,38,172,25,6,'$fire',4)],11,240),
    part('sparks',[oval(98,36,2,3,'$fire'),oval(155,90,2.2,3,'$tip'),oval(74,99,2,2,'$tip')],[121,80],{effect:true,motion:[idle(3,2270,0,{y:6}),tap(15,-13)]}));
  return art('phoenix','animal',{fire:'#e84d2b',wing:'#b13431',feather:'#ed822c',eye:'#ad4932',tip:'#ffca46',ink:'#221b33',light:'#ff993a'},parts);
}
