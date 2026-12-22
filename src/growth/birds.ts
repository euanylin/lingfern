import { art, blade, dark, fill, grow, idle, oval, part, shade, shine, stroke, tap, unfold, white } from './ink';
import { bodyMotion, coat, crestMark, marking, mature, pupil, waking } from './animalInk';
import type { Part } from './work';

// A flipper moves as a single paddle. Its leading edge rolls out of
// the shoulder, while the narrower trailing edge follows the belly.
function flipper(i:number,s:number):Part[]{
  const id='wing-'+i,x=120+s*33;
  const blade='M-6 -2C3 -12 15 -1 19 15C25 34 21 58 15 67Q12 71 9 66C2 53 -4 39 -6 25Q-9 5 -6 -2Z';
  return [
    part(id,[
      fill(blade,'$wing'),
      fill('M-6 1Q-3 42 13 68Q5 64 -4 37Q-9 14 -6 1Z','$mark'),
      fill('M-3 0C7 -8 17 7 19 24Q13 12 7 13Q2 36 13 60Q-1 45 -3 0Z','$feather'),
      shine('M-2 -2C8 -10 19 9 20 23Q12 0 -2 -2Z',.28),
      stroke('M17 50Q16 58 13 63','$mark',1.65,.54),
    ],[0,0],{parent:'body',frames:[
      {at:0,x,y:101,sx:s*.93,sy:.67,angle:s*(i?-21:-9)},
      {at:.2,x,y:94,sx:s*.99,sy:.79,angle:s*(i?-34:-6)},
      {at:.4,x,y:91,sx:s,sy:.85,angle:s*(i?-4:-13)},
      {at:.6,x,y:87,sx:s,sy:.94,angle:s*(i?-13:-38)},
      {at:.8,x,y:88,sx:s,sy:.96,angle:s*(i?-26:-18)},
      {at:1,x,y:86,sx:s,angle:s*(i?-3:2)},
      {at:1.25,x,y:85,sx:s*1.05,angle:s*(i?-7:-3)},
      {at:1.5,x,y:83,sx:s*1.09,sy:1.06,angle:s*(i?-12:1)},
      {at:1.75,x,y:83,sx:s*1.09,sy:1.07,angle:s*(i?-3:-10)},
      {at:2,x,y:82,sx:s*1.13,sy:1.12,angle:s*(i?-8:-2)},
    ],motion:[idle(s*2.1,4470,320+i*790),tap(i?-45:14,0,i?67:8,{ms:i?930:730}),grow(-7*s,.024,80*i)]}),
    part('fluff-'+i,[
      fill('M-7 -2Q7 -16 18 10Q27 32 19 50L17 47Q16 64 12 67Q-2 55 -6 24L-9 26Z','$mark'),
      shade('M-5 8Q3 42 15 61Q13 69 11 66Q-3 50 -5 8Z',.34),
      stroke('M4 1Q13 5 16 21',white,2.6,.31),
    ],[0,0],{parent:id,frames:[{at:0},{at:.28},{at:.59,opacity:0}]}),
    mature('shoulder-'+i,id,1,[5,10],[
      fill('M-7 12C-10 -11 5 -17 16 1Q22 12 21 28Q16 9 4 11L-4 19Z','$feather'),
      shine('M-6 6Q-3 -15 12 0Q2 -5 -6 6Z',.24),
    ],2*s,65*i),
  ];
}

// Lay the flight feathers behind the coverts, with the primaries
// folding down against the flank and fanning out below the wrist.
function foldedWing(i:number,s:number):Part[]{
  const id='wing-'+i,x=120+s*35;
  return [
    part(id,[],[0,0],{parent:'body',frames:[
      {at:0,x,y:94,sx:s*.84,sy:.85,angle:-7*s},
      {at:.2,x,y:91,sx:s*.9,sy:.93,angle:-4*s},
      {at:.4,x,y:86,sx:s,sy:.94,angle:s*(i?-16:-9)},
      {at:.6,x,y:86,sx:s,sy:.99,angle:-5*s},
      {at:.8,x,y:84,sx:s,sy:.98,angle:-25*s},
      {at:1,x,y:85,sx:s,angle:-2*s},
      {at:1.25,x,y:84,sx:1.04*s,sy:1.03,angle:-5*s},
      {at:1.5,x,y:83,sx:1.06*s,sy:1.05,angle:-2*s},
      {at:1.75,x,y:82,sx:1.08*s,sy:1.07,angle:-9*s},
      {at:2,x,y:82,sx:1.11*s,sy:1.08,angle:-2*s},
    ],motion:[idle(s*1.65,4190,i*340),tap(-34*s,0,80+i*37,{ms:850}),grow(-9*s,.023)]}),
    part('primaries-'+i,[
      fill('M-11 20Q11 11 17 24C24 39 19 60 12 65Q9 67 7 62Q1 65 -2 58Q-12 56 -13 35Z','$mark'),
      fill('M-9 24Q-1 34 -1 55Q-12 51 -11 32ZM-2 24Q10 28 6 59Q-2 56 -2 24ZM8 21Q26 29 13 60Q8 67 9 50Z','$wing'),
      fill('M-10 40Q1 49 18 42L17 47Q2 52 -9 44ZM-6 50Q3 56 16 52L15 55Q6 59 -4 53Z','$feather'),
      stroke('M8 40Q11 50 8 60M-2 43L0 55','$mark',1.45,.8),
    ],[2,28],{parent:id,frames:[{at:0,sy:.37,sx:.74},{at:.4,sy:.61,sx:.85},
      {at:.8,sy:.96,sx:1.06,angle:-15},{at:1,sy:.89},{at:1.5,sy:.91},{at:1.75,sy:1.1,sx:1.09,angle:-5},{at:2,sy:1.13,sx:1.1}],
      motion:[idle(.9),tap(-18,0,175+i*38,{ms:680,sx:.15})]}),
    part('coverts-'+i,[
      fill('M-13 20C-11 -12 14 -10 20 16Q24 33 16 40Q13 43 10 40Q4 48 -2 41Q-12 43 -13 20Z','$wing'),
      fill('M-12 17C-9 -6 8 -10 16 8Q23 22 18 29Q15 34 11 30Q6 38 0 32Q-7 36 -12 23Z','$feather'),
      shine('M-10 9Q2 -12 13 6Q3 -2 -10 15Z',.24),
      stroke('M-8 20Q-6 26 0 24Q6 29 10 24Q14 26 16 22','$bib',2.35,.7),
      stroke('M-6 32Q-2 38 2 35M8 36Q11 36 14 33','$tip',2,.66),
      oval(-2,14,2.6,3.4,'$bib',.68),oval(8,13,2.2,2.9,'$bib',.68),
    ],[0,0],{parent:id}),
    mature('shoulder-'+i,id,2,[3,9],[
      fill('M-15 14Q-16 -7 1 -11Q19 -9 21 12Q19 18 13 15Q10 21 3 17Q-3 22 -7 16Z','$feather'),
      stroke('M-7 7Q-4 13 2 9Q9 14 14 6','$bib',2.6,.82),
      shine('M-10 4Q-2 -13 12 -3Q1 -6 -10 4Z',.27),
    ],3*s,65*i),
  ];
}

export function bird(id:'owl'|'penguin'){
  const owl=id==='owl';
  const parts:Part[]=[];
  if(owl)parts.push(part('perch',[stroke('M45 166Q109 158 194 166','#886149',8),
    stroke('M57 166L88 163M105 164L137 164M156 164L180 166','#603d30',1.9),
    stroke('M62 164L84 163M158 162L169 163','#ffdfa3',1.55,.75),blade(62,164,44,150,6,'#638155',4),blade(174,165,199,151,7,'#7b995d',-5)],
    [120,166],{frames:[{at:0,sx:.63},{at:1},{at:2,sx:1.2}]}));
  if(owl)parts.push(part('train',[
    blade(115,123,100,173,10,'$wing',4),blade(128,121,138,173,10,'$feather',-2),
    blade(120,122,119,176,11,'$wing',2),stroke('M111 164L127 164','$tip',2),
  ],[120,140],{frames:[{at:1.75,sx:.26,sy:.19,opacity:0},{at:2}],motion:[idle(1.7),tap(7)]}));
  else parts.push(part('rudder',[
    fill('M120 151Q146 138 174 149L169 151Q180 152 183 157Q168 163 155 163L127 163Z','$wing'),
    stroke('M148 155L167 151M156 158L174 156','$mark',2.32),
  ],[142,154],{frames:unfold(1.5,1.75,-12),motion:[idle(1.13),tap(-7)]}));
  parts.push(part('body',[
    oval(120,111,owl?45:42,owl?50:54,'$feather'),
    oval(120,116,owl?36:34,owl?41:46,'$bib'),
    ...(owl?[
      fill('M84 77L120 95L156 77Q151 107 120 114Q88 107 84 77Z','$wing',.35),
      stroke('M99 139L104 144L108 140M114 144L120 148L126 144M132 140L136 144L141 139','$feather',2.4),
    ]:[
      fill('M86 92Q120 129 154 92Q143 111 136 111L142 105L121 118L98 105L103 111Z','$tip',.79),
      fill('M95 108Q82 131 112 152Q93 129 95 108Z','$mark',.18),
      stroke('M110 137L115 142M116 134L120 139M124 141L128 137','$mark',1.5,.36),
    ]),
    shade('M84 125Q118 163 155 123Q149 162 120 164Q89 160 84 125Z',.11),
  // The perch crosses the talons. A penguin balances on the bottom of
  // the webbed feet, even when its chick body is very short.
  ],[120,owl?163:169],{frames:[{at:0,sx:owl?.7:.77,sy:owl?.43:.54},{at:.2,angle:owl?0:-4,x:owl?0:-5,sx:.79,sy:.61},
    {at:.4,x:owl?0:4,sx:.85,sy:.72},{at:.6,angle:owl?0:4,sx:.9,sy:.81},{at:.8,sx:owl?.948:.97,sy:owl?.909:.94},{at:1},
    {at:1.25,sx:1.07,sy:1.03},{at:1.5,sx:1.09,sy:1.05},{at:1.75,sx:1.11,sy:1.06},
    {at:2,sx:1.17,sy:1.15}],motion:owl?bodyMotion:[bodyMotion[0],tap(-2.7,0,0,{sy:-.043}),bodyMotion[2]]}));
  parts.push(part('down',[
    fill('M77 103Q70 122 76 131L72 132L87 149L86 154Q123 172 157 151L154 146L167 132L163 130Q169 97 147 79L119 96L95 79Z','$mark'),
    fill('M97 100L119 113L136 101L148 124L146 122L152 140L146 138Q134 164 100 152L88 143L91 142L85 126L90 130Z','$bib'),
    stroke('M82 133L86 139M145 112L153 128M102 127L110 132M132 141L138 135',white,2.2,.49),
  ],[120,128],{parent:'body',frames:[{at:0},{at:.35},{at:owl?.46:.61,opacity:0}]}));
  for(const [i,s] of [-1,1].entries()){
    parts.push(...(owl?foldedWing(i,s):flipper(i,s)),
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
    ],[0,0],{parent:'body',frames:[{at:0,x:120+s*16,y:162,sx:s*.84},{at:.2,x:120+s*(i?25:18),y:!owl&&i?148:162,sx:s,angle:!owl&&i?16:0},
      {at:.4,x:120+s*18,y:162,sx:s},{at:.6,x:120+s*18,y:!owl&&!i?153:162,sx:s},{at:.8,x:120+s*20,y:162,sx:s},
      {at:1,x:120+s*17,y:162,sx:s},{at:2,x:120+s*17,y:162,sx:s*1.1}]}));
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
      stroke('M85 50Q67 71 89 85M155 50Q173 71 151 85','$tip',2.15),
      stroke('M85 54L79 51M83 62L76 61M83 68L77 70M155 54L161 51M157 62L164 61M157 68L163 70','$feather',1.5),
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
      fill('M82 63Q81 79 94 88L89 77L94 80L88 68Z','$tip',.97),
      fill('M158 63Q159 79 146 88L151 77L146 80L152 68Z','$tip',.97),
      stroke('M90 46L96 41L103 40M150 46L144 41L137 40','$mark',2),
      stroke('M113 29L108 33M119 29L115 33M124 30L120 33',white,1.5,.32),
      oval(98,73,6,2.9,'$inner',.66),oval(142,73,6,2.9,'$inner',.66),
      shine('M89 39C92 25 117 13 133 23Q107 22 89 39Z',.15),
    ],[120,70],{frames:[{at:0,y:50,angle:8,sx:.72,sy:owl?.76:.67},{at:.2,y:36,x:owl?0:-6,angle:owl?-11:-6,sx:.79,sy:.78},
      {at:.4,y:24,angle:owl?5:10,sx:.84,sy:.89},{at:.6,y:15,angle:owl?-4:-6,sx:.92,sy:.95},
      {at:.8,y:8,angle:4,sx:.96,sy:1},{at:1},{at:1.25,y:-3,angle:owl?5:-4},
      {at:1.5,y:-5,angle:-3},{at:1.75,y:-6,angle:2},{at:2,y:-12,sx:1.055,sy:1.06,angle:-3}],
      motion:[idle(owl?4.5:2.1,5970,410,{y:1.2}),tap(owl?8:-6,-2),grow(2,.018)]}),
    part('chick',owl?[
      fill('M71 59C65 19 162 11 170 62L166 81L171 82Q153 105 122 99Q87 106 67 81L73 79Z','$bib'),
      fill('M85 40Q90 23 110 26L108 19L123 25L145 23L142 30L156 38L131 35Z','$feather'),
      oval(99,62,15,15,white,.54),oval(141,62,15,15,white,.54),
      oval(89,76,7,3,'$inner',.65),oval(149,76,7,3,'$inner',.65),
      fill('M113 73Q120 64 127 73Q124 81 120 83Q116 81 113 73Z','$tip'),
    ]:[
      fill('M79 53Q74 16 112 14L110 10L127 13L134 9L137 16Q164 22 162 62L165 70L159 69Q144 107 120 102Q87 101 81 75L77 77Z','$mark'),
      fill('M86 63C89 32 110 33 120 49C142 26 159 54 153 70Q141 101 121 95Q94 98 86 63Z','$bib'),
      stroke('M97 26L107 22M118 24L121 18M127 25L132 20',white,1.73,.55),
    ],[120,66],{parent:'head',frames:[{at:owl?.16:.35},{at:owl?.38:.62,opacity:0}]}),
    ...(owl?[...waking(pupil('left','head',99,63,12,3),11,.18),...waking(pupil('right','head',141,63,12,3),11,.18)]:
      [pupil('left','head',104,61,5.1,3),pupil('right','head',136,61,5.1,3),
        part('beak',[fill('M108 67Q120 57 132 67Q121 81 108 67Z','$tip'),
          stroke('M111 67H129',dark,1.4,.61)],[120,68],{parent:'head',frames:[{at:0,sx:.67,sy:.61},{at:.61},{at:2,sx:1.09}]})]),
    crestMark([146,42],'head'));
  if(owl)parts.push(mature('breast-ruff','neck',4,[120,108],[
    fill('M87 96L153 96L158 120L148 115L145 127L138 121L124 132L119 126L109 132L98 119L96 124L86 118Z','$bib'),
    stroke('M96 108Q102 116 109 108Q119 120 129 108Q138 117 144 107M110 119Q120 128 128 118','$feather',2.56),
  ],4,122));
  if(!owl)parts.push(part('crest',[blade(120,24,104,13,5,'$mark',2),blade(115,23,131,12,5,'$feather',-2)],
    [120,22],{parent:'head',frames:unfold(.47,1.69,4),motion:[idle(3),tap(12)]}));
  for(const [i,s] of [-1,1].entries()){
    const x=120+s*(owl?27:31);
    if(owl)parts.push(part('crest-'+i,[
      blade(x+11*s,39,x+24*s,19,10,'$wing',s*1.2),blade(x+9*s,37,x+12*s,16,6,'$feather',s*2),blade(x+9*s,38,x+28*s,25,5,'$feather',s*3),
    ],[x+11*s,38],{parent:'head',frames:[{at:.35,sx:.08,sy:.08,opacity:0},{at:1,sx:.7,sy:.68},{at:1.25,sx:1.3,sy:1.42,angle:6*s},{at:2,sx:1.36,sy:1.47,angle:6*s}],motion:[idle(3*s),tap(12*s)]}));
    parts.push(marking('facial-plume-'+i,'head',[x,owl?43:68],owl?[
      blade(x,43,x+s*17,31,4,'$tip',-3*s),blade(x,46,x+s*21,36,4,'$mark',2*s),
    ]:[
      blade(x,75,x+s*5,48,5.6,'$tip',s*2),blade(x,70,x+s*7,57,3.5,'$tip',-s),
    ],1+i*.11,1.84+i*.11));
  }
  return art(id,'animal',owl?coat('#ad7849','#ffe7b8','#683e30','#dda12c',{feather:'#99633e',wing:'#79503d',tip:'#eda842'}):
    coat('#203c4a','#f6f2e2','#657f91','#355f7b',{feather:'#253f50',wing:'#122d42',tip:'#e79d36'}),parts);
}
