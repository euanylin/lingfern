import { art, blade, fill, grow, idle, oval, part, shade, shine, stroke, tap, white } from './ink';
import { bodyMotion, coat, forepaw, glints, marking, pupil } from './animalInk';
import type { Frame, Part } from './work';

// Lay out the fan from the ground upwards. Each plume owns one fixed sector.
// A new tail unrolls out of the rump, never over an ear or across the face.
const plumes=[
  {
    shape:'M119 146C144 127 165 134 185 135C205 136 213 122 227 116C225 147 209 162 184 163Q146 164 119 146Z',
    shadow:'M124 146Q194 165 220 141Q209 162 184 163Q151 166 124 146Z',
    tip:'M186 135C205 136 213 122 227 116C225 139 215 151 198 158L201 149L188 155L195 143L182 143Z',
    line:'M154 141Q174 141 183 148',x:184,y:144,
  },
  {
    shape:'M120 148C145 130 154 110 181 102C205 95 219 94 230 72C232 107 213 126 190 132Q149 137 120 148Z',
    shadow:'M127 146Q162 124 189 123Q215 121 227 95Q218 128 190 132Z',
    tip:'M193 99C211 95 221 90 230 72C232 102 217 119 202 127L203 116L191 124L196 109L185 112Z',
    line:'M156 129Q170 116 183 115',x:183,y:116,
  },
  {
    shape:'M121 148C145 115 137 80 171 63C191 53 196 58 210 29C218 64 201 90 175 102Q148 115 121 148Z',
    shadow:'M124 144Q156 102 176 94Q201 77 212 51Q211 86 175 102Z',
    tip:'M173 62C191 53 196 58 210 29C217 56 209 73 197 85L195 76L181 88L184 74L169 83Z',
    line:'M148 109Q154 92 169 84',x:170,y:83,
  },
  {
    shape:'M121 148C130 104 113 72 138 46Q162 25 162 6C188 33 176 65 155 82Q135 101 121 148Z',
    shadow:'M127 124Q132 89 151 73Q175 49 171 19Q186 50 155 82Q136 101 127 124Z',
    tip:'M138 46Q162 25 162 6Q181 27 174 53L168 43L158 60L154 47L142 59Z',
    line:'M135 81L145 63',x:148,y:62,
  },
  {
    shape:'M120 137C117 100 93 81 100 51C105 29 124 27 117 0C149 21 147 51 136 72Q124 98 120 137Z',
    shadow:'M120 120Q114 92 104 72Q100 59 102 43Q103 66 126 87Z',
    tip:'M100 51C105 29 124 27 117 0C140 14 144 34 141 52L131 43L127 58L118 46L110 59L108 46Z',
    line:'M116 74Q109 68 107 57',x:119,y:60,
  },
];

function fan() {
  const parts:Part[]=[];
  const order=[[0,1],[0,-1],[1,-1],[1,1],[2,1],[2,-1],[3,-1],[3,1],[4,1]];
  // Paint the high plumes first. Lower tails cover the shared root.
  for(let i=8;i>=0;i--){
    const [tier,s]=order[i],p=plumes[tier],from=Math.max(0,.105*i-.073);
    const frame=(at:number,size:number,opacity=1):Frame=>({
      at,sx:s*size,sy:size*(s===1?1:.98),angle:tier===0?-2*s:0,opacity,
    });
    const frames=i?[frame(from,.08,0),frame(from+.08,.42,.9),frame(from+.225,.97),frame(2,1.02)]:
      [frame(0,.65),frame(.37,.88),frame(1,.98),frame(2,1.02)];
    const name='brush-'+i;
    parts.push(part(name,[
      fill(p.shape,'$tail'),shade(p.shadow,.19),fill(p.tip,'$bib'),
      stroke(p.shape,'$mark',1.28,.73),stroke(p.line,'$mark',2.6,.54),
      stroke(p.line,white,1.1,.5),
    ],[120,148],{frames,motion:[
      idle(s*(tier===0?1.5:1.95),3900+i*279,39+i*573,{bend:s*1.6}),
      tap(s*(tier<1?-4:3.2),0,i*57,{bend:s*2.5}),grow(-s*1.65,.023,i*59),
    ]}));
    const {x,y}=p;
    parts.push(marking('seal-'+i,name,[x,y],[
      fill(`M${x} ${y-6}l4 6l-4 6l-4 -6Z`,'$tip'),oval(x,y,1.5,1.6,white),
    ],1+i*.049,1.56+i*.05));
  }
  return parts;
}

export function nineTailedFox(){
  const parts:Part[]=[glints(164,36),...fan(),
    part('body',[
      fill('M105 96Q119 87 135 96L156 138Q174 166 142 163L99 163Q68 165 85 136Z','$fur'),
      shade('M83 142Q97 159 119 152Q146 166 157 140Q171 164 145 164H96Q75 167 83 142Z'),
      stroke('M86 142Q90 133 100 140M154 142Q149 133 140 140','$mark',1.6,.45),
      ...forepaw(104,161,true),...forepaw(136,161,true),
      fill('M94 112L100 135L105 132L117 152L120 148L124 152L134 130L140 135L147 111Z','$bib'),
    ],[120,166],{frames:[{at:0,sx:.76,sy:.55},{at:.51,sx:.93,sy:.8},{at:1},{at:2,sx:1.03,sy:1.05}],motion:bodyMotion}),
    part('neck',[fill('M97 113Q116 119 143 112L124 136L120 132L115 138Z','$bib')],[120,122],{parent:'body'}),
    part('head',[],[120,101],{frames:[
      {at:0,y:25,sx:.83,sy:.83,angle:-5},{at:.35,y:16,sx:.9,sy:.94,angle:3},
      {at:.82,y:4,sx:.97,sy:.98},{at:1},{at:2,y:-1,angle:-2}],
      motion:[idle(1.8,5710,560,{y:1.1}),tap(6,-4,112),grow(-2,.034)]}),
  ];
  for(const [i,s] of [-1,1].entries()){
    const x=120+s*18,y=88;
    parts.push(part('ear-'+i,[
      fill('M-12 -5Q-2 -25 14 -34Q21 -13 11 7Z','$fur'),
      fill('M-7 -6L12 -26Q12 -12 7 0Z','$inner'),
      fill('M2 -23L14 -34L17 -19L12 -26Z','$mark'),
      fill('M-1 -5L3 -15L6 -9L9 -16L9 -4Z','$bib'),
    ],[0,0],{parent:'head',frames:[{at:0,x,y,sx:s*.8,sy:.6,angle:15*s},{at:.64,x,y,sx:s,sy:.91},{at:1.7,x,y,sx:s}],
      motion:[idle(s*4,3710+i*1730,381+i*893),tap(s*12,0,i*133)]}));
  }
  parts.push(part('mask',[
    fill('M86 96Q86 70 120 70Q154 70 154 96L162 101L155 104L160 108Q154 113 139 115Q120 134 101 115Q85 114 80 108L78 101Z','$fur'),
    fill('M80 102Q99 96 120 110Q141 96 160 102L153 105L158 108Q151 113 138 115Q120 135 102 115Q88 114 82 108L87 105Z','$bib'),
    shade('M93 77Q119 69 147 78Q117 63 93 77Z',.095),
    stroke('M94 90Q99 87 104 89M136 89Q141 87 146 90','$mark',1.6,.7),
    fill('M115 113Q120 111 125 113Q121 119 120 118Q118 119 115 113Z','$ink'),
    stroke('M120 117Q117 121 114 118M120 117Q123 121 126 118','$mark',1.15,.84),
    oval(97,106,6,3,'$inner',.38),oval(143,106,6,3,'$inner',.38),
  ],[120,100],{parent:'head'}),
  pupil('eye-l','head',103,98,5.5,1),pupil('eye-r','head',137,98,5.5,1));
  // All facial markings remain in local face coordinates. Fade them in where
  // they belong. Scaling a single combined mask drags stripes across the eyes.
  parts.push(part('forehead',[
    fill('M120 76C120 79 125 81 124 85L120 91L116 85C115 81 120 79 120 76Z','$mark'),
    shine('M120 78L120 87L117 84Z',.45),
  ],[120,83],{parent:'head',frames:[{at:.16,opacity:0},{at:.44,opacity:1}]}));
  for(const [i,s] of [-1,1].entries()){
    const x=120+s*23;
    parts.push(part('cheek-stripe-'+i,[
      stroke(`M${x} 103l${s*9} -2M${x-3*s} 107l${s*7} -1`,'$mark',1.7),
    ],[x,104],{parent:'head',frames:[{at:.35,opacity:0},{at:.64,opacity:1}]}));
  }
  parts.push(part('crest',[blade(120,73,107,61,4,'$tip',-3),blade(120,73,133,61,4,'$tip',3),
    oval(120,72,2.9,3.6,'$mark')],[120,73],{parent:'head',variant:'alternate',motion:[idle(4,3820),tap(-8)]}));
  return art('kyubi','animal',coat('#f6d1a2','#fff4da','#ab3441','#db881f',{
    tail:'#d57856',ink:'#4a2e39',light:'#efbd73',tip:'#ecb045',inner:'#c76252',
  }),parts);
}
