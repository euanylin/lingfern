import { art, blade, fill, grow, idle, oval, part, shade, shine, stroke, tap, white } from './ink';
import { bodyMotion, coat, forepaw, glints, marking, mature, watchful } from './animalInk';
import type { Frame, Part } from './work';

// Long upper brushes lean away from the ears. The two lowest brushes
// curl along the floor, turning back inwards at their tips.
const plumes=[
  {
    shape:'M119 146C142 126 166 132 184 137C208 145 217 140 224 125C234 145 215 164 184 163Q146 164 119 146Z',
    shadow:'M124 146Q194 165 220 141Q209 162 184 163Q151 166 124 146Z',
    tip:'M198 141Q218 143 224 125Q235 149 202 161L209 154L193 156L204 149L192 146Z',
    line:'M154 141Q174 141 183 148',x:184,y:144,
  },
  {
    shape:'M120 148C145 130 154 110 181 102C205 95 219 94 230 72C232 107 213 126 190 132Q149 137 120 148Z',
    shadow:'M127 146Q162 124 189 123Q215 121 227 95Q218 128 190 132Z',
    tip:'M204 96Q222 90 230 72Q232 104 210 120L211 112L200 117L204 107L194 109Z',
    line:'M156 129Q170 116 183 115',x:183,y:116,
  },
  {
    shape:'M121 148C145 115 137 80 171 63C191 53 196 58 210 29C218 64 201 90 175 102Q148 115 121 148Z',
    shadow:'M124 144Q156 102 176 94Q201 77 212 51Q211 86 175 102Z',
    tip:'M187 57Q201 51 210 29Q218 64 195 84L196 72L185 82L188 71L177 75Z',
    line:'M148 109Q154 92 169 84',x:170,y:83,
  },
  {
    shape:'M121 148C130 104 113 72 138 46Q162 25 162 6C188 33 176 65 155 82Q135 101 121 148Z',
    shadow:'M127 124Q132 89 151 73Q175 49 171 19Q186 50 155 82Q136 101 127 124Z',
    tip:'M149 35Q161 22 162 6Q181 27 174 53L167 42L161 53L158 42L149 47Z',
    line:'M135 81L145 63',x:148,y:62,
  },
  {
    shape:'M120 137C117 100 93 81 100 51C105 29 124 27 117 0C149 21 147 51 136 72Q124 98 120 137Z',
    shadow:'M120 120Q114 92 104 72Q100 59 102 43Q103 66 126 87Z',
    tip:'M105 40Q123 19 117 0Q144 18 141 39L131 32L127 44L118 36L110 49L112 39Z',
    line:'M116 74Q109 68 107 57',x:119,y:60,
  },
];

function fan() {
  const parts:Part[]=[];
  const order=[[0,1],[0,-1],[1,-1],[1,1],[2,1],[2,-1],[3,-1],[3,1],[4,1]];
  // Paint the high plumes first. Lower tails cover the shared root.
  for(let i=8;i>=0;i--){
    const [tier,s]=order[i],p=plumes[tier];
    // With the six growth stops the visible count is 1,3,5,7,8,9.
    const from=[0,.01,.065,.21,.26,.415,.46,.635,.804][i];
    const ax=[.765,.785,.84,.91,.91,.83,1,.98,.92][i];
    const ay=[.92,.9,.75,.78,.82,.79,.82,.84,.92][i];
    const turn=[1,-1,1,2,5,1,-1,3,1][i];
    const frame=(at:number,size:number,opacity=1,x=1,y=1,a=0):Frame=>({
      at,sx:s*size*ax*x,sy:size*ay*y,angle:turn+a*s,opacity,
    });
    const frames=i?[frame(from,.08,0),frame(from+.06,.55,.93),frame(from+.134,1)]:
      [frame(0,.67),frame(.37,.84),frame(1,1)];
    const low=tier===0,high=tier>=3;
    const reach=low?1.3:1, length=high?1.14:1;
    frames.push(frame(1.25,1,1,reach,low?1.1:1,low?-2:0),
      frame(1.5,1,1,reach,low?1.1:length,low?-2:high && tier!==4?2:0),
      frame(1.75,1,1,reach,low?1.1:tier===1?1.12:length,low?-2:tier===1?-2:tier===3?2:0),
      frame(2,1,1,tier===2?1.1:reach,[1.1,1.12,1.19,1.2,1.22][tier],[-2,-3,0,1,1][tier]));
    const name='brush-'+i;
    parts.push(part(name,[
      fill(p.shape,'$tail'),
      shade(p.shape,tier*.058),shade(p.shadow,.25),fill(p.tip,'$bib'),
      fill(p.tip,'$tip',tier*.083),
      blade(p.x+12-tier*2,p.y,p.x+26-tier*6,p.y-(tier?7+tier*3:1),3.4,'$tip',2),
      blade(p.x+7-tier*2,p.y+1,p.x+21-tier*6,p.y-(tier?6+tier*6:1),1.5,white,3),
      stroke(p.line,'$tip',4,.58),
      blade(p.x-3,p.y+3,p.x+11-tier*3,p.y-5-tier*2,2.75,'$mark',2),
      blade(p.x+7,p.y+5,p.x+17-tier*4,p.y-4-tier*2,2,'$tip',2),
      stroke(p.shape,'$mark',1.28,.73),stroke(p.line,'$mark',2.6,.54),
      stroke(p.line,white,1.1,.5),
    ],[120,148],{frames,motion:[
      idle(s*(tier===0?.53:2.15),3900+i*279,39+i*573,tier>2?{bend:s*1.6}:{sy:.014}),
      tap(s*(tier<1?-4:3.2),0,i*57,tier>2?{bend:s*2.5}:{sy:.047}),grow(-s*1.65,.023,i*59),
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
      fill('M102 102L90 131L101 126L100 135L117 124L130 129L137 124L151 130L138 104Z','$mark',.68),
      ...forepaw(104,161,true),...forepaw(136,161,true),
      fill('M94 112Q94 125 99 132L104 129Q107 145 119 151L122 146L127 149L135 128L140 134Q147 120 147 111Z','$bib'),
    ],[120,166],{frames:[{at:0,sx:.76,sy:.55},{at:.51,sx:.93,sy:.8},{at:1,sx:1.07,sy:1.04},{at:2,sx:1.14,sy:1.13}],motion:bodyMotion}),
    part('neck',[fill('M97 113Q116 119 143 112L124 136L120 132L115 138Z','$bib')],[120,122],{parent:'body'}),
    mature('chest','neck',3,[120,119],[
      fill('M87 108Q120 116 151 108Q150 117 158 126L147 124L149 132L140 125L134 134L119 130L103 133L98 127L89 132L91 124L81 126Z','$fur'),
      fill('M90 112Q93 127 104 131L103 124Q110 136 119 142L134 126L137 130Q145 124 148 112Z','$bib'),
      stroke('M91 119L97 124M143 120L139 124','$tip',1.6),
    ],4),
    part('head',[],[120,101],{frames:[
      {at:0,y:25,sx:.83,sy:.83,angle:-5},{at:.35,y:16,sx:.9,sy:.94,angle:3},
      {at:.82,y:-2,x:-4,sx:1.05,sy:1.01,angle:-4},{at:1,x:-5,y:-6,sx:1.085,sy:1.11,angle:-4},{at:2,x:-3,y:-11,angle:-3,sx:1.13,sy:1.18}],
      motion:[idle(1.8,5710,560,{y:1.1}),tap(6,-4,112),grow(-2,.034)]}),
  ];
  for(const [i,s] of [-1,1].entries()){
    const x=120+s*20,y=86;
    parts.push(part('ear-'+i,[
      fill('M-12 -5Q-2 -25 14 -34Q21 -13 11 7Z','$fur'),
      fill('M-7 -6L12 -26Q12 -12 7 0Z','$inner'),
      fill('M2 -23L14 -34L17 -19L12 -26Z','$mark'),
      fill('M-1 -5L3 -15L6 -9L9 -16L9 -4Z','$bib'),
    ],[0,0],{parent:'head',frames:[{at:0,x,y,sx:s*.83,sy:.78,angle:15*s},{at:.64,x,y,sx:s,sy:1},{at:1.7,x,y,sx:s,sy:1.14}],
      motion:[idle(s*4,3710+i*1730,381+i*893),tap(s*12,0,i*133)]}));
  }
  parts.push(part('mask',[
    fill('M86 96C88 57 152 57 154 96L162 101L155 104L160 108Q154 113 139 115Q120 134 101 115Q85 114 80 108L78 101Z','$fur'),
    fill('M80 102Q99 96 120 110Q141 96 160 102L153 105L158 108Q151 113 138 115Q120 135 102 115Q88 114 82 108L87 105Z','$bib'),
    fill('M88 95Q96 93 102 99L94 98L96 97ZM152 95Q144 93 138 99L146 98L144 97Z','$mark'),
    shine('M96 87Q103 76 116 75L112 81L106 81L106 84Z',.63),
    fill('M91 111L108 111L116 121L112 120ZM149 111L132 111L124 121L128 120Z','$tip',.56),
    shade('M93 77Q119 69 147 78Q117 63 93 77Z',.095),
    stroke('M94 90Q99 87 104 89M136 89Q141 87 146 90','$mark',1.6,.7),
    fill('M115 113Q120 111 125 113Q121 119 120 118Q118 119 115 113Z','$ink'),
    stroke('M120 117Q117 121 114 118M120 117Q123 121 126 118','$mark',1.15,.84),
    oval(97,106,6,3,'$inner',.38),oval(143,106,6,3,'$inner',.38),
  ],[120,100],{parent:'head'}),
  ...[-1,1].map(s=>({
    ...watchful(s<0?'eye-l':'eye-r','head',120+s*17,98,6.63,-s,12,1),
    frames:[{at:0,sy:1.24},{at:.6,sy:1.05,angle:s*6},{at:1,sy:.96,angle:-s*9},{at:2,sy:.93,angle:-s*12}],
  })));
  // All facial markings remain in local face coordinates. Fade them in where
  // they belong. Scaling a single combined mask drags stripes across the eyes.
  parts.push(part('forehead',[
    fill('M120 76C120 79 125 81 124 85L120 91L116 85C115 81 120 79 120 76Z','$mark'),
    fill('M116 91L105 80L111 82ZM124 91L135 80L129 82Z','$mark'),
    stroke('M106 87L111 90M134 87L129 90','$tip',1.55),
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
  return art('kyubi','animal',coat('#ffddba','#fff6dd','#9a2147','#e68e25',{
    tail:'#dc6238',ink:'#40172f',light:'#efbd73',tip:'#eaaa46',inner:'#bc4151',
  }),parts);
}
