import { art, dark, fill, grow, idle, oval, part, shade, shine, stroke, tap, white } from './ink';
import { bodyMotion, coat, fluff, forepaw, glints, marking, pupil, toe } from './animalInk';
import type { Ink, Part } from './work';

type Canine='dog'|'fox'|'cerberus';
function face(id:Canine, name:string, side:number) {
  const tri=id==='cerberus', dog=id==='dog', fox=!tri&&!dog;
  const x=side*57, y=side?15:0, z=tri?(side?.68:.81):fox?.96:1;
  const phase=side+1;
  const head=part(name,[],[120,76],{
    frames:[{at:0,x:x*.84,y:y+36,angle:-6+side*9,sx:z*.8,sy:z*.81},
      {at:.45,x:x*.95,y:y+18,angle:6+side*10,sx:z*.9,sy:z*.94},{at:1,x,y,angle:side*11,sx:z,sy:z},{at:2,x,y:y-3,sx:z*1.03,sy:z,angle:side*14}],
    motion:[idle(2+phase*.61,4750+phase*790,phase*960,{y:1.1}),tap(side?side*12:-7,-5,phase*116),grow(-3,.04,phase*120)],
  });
  const out=[head];
  for(const s of [-1,1]){
    const xpos=120+s*(dog?33:26),ypos=dog?55:57;
    const ear=dog?[
      fill('M-8 -6C14 -19 31 8 29 33Q12 61 -2 37Z','$mark'),
      shade('M14 8Q21 26 9 43Q32 46 24 13Z'),
      stroke('M1 2Q16 0 17 18',white,1.6,.38),
    ]:tri?[
      fill('M-16 -1Q4 -21 21 -23C30 -24 26 4 14 18L4 13Z','$mark'),
      fill('M-7 2Q3 -12 17 -15Q17 -5 11 9Z','$inner'),
      shine('M2 -14Q11 -21 21 -20Q7 -15 2 -9Z',.23),
    ]:[
      fill('M-24 7Q-9 -21 16 -38C24 -44 25 -1 13 23Z','$fur'),
      fill('M-10 5Q-1 -12 14 -26Q19 -5 10 12Z','$inner'),
      fill('M6 9L3 -4L8 0L12 -11L14 9Z','$bib'),
      fill('M5 -29Q15 -39 18 -39Q22 -39 22 -18L16 -28Z','$mark'),
    ];
    out.push(part(name+'-ear'+(s===1?'r':'l'),ear,[0,0],{parent:name,
      frames:[{at:0,x:xpos,y:ypos,sx:s*.76,sy:.56,angle:13*s},{at:.57,x:xpos,y:ypos,sx:s,sy:.95},{at:1.74,x:xpos,y:ypos,sx:s,sy:1.06,angle:3*s}],
      motion:[idle(s*3.2,3400+phase*600+s*330,1360+phase*354+s*522),tap(dog?s*-26:s*14,-1,160+130*s)]}));
  }
  const muzzle:Ink[] = fox?[
    fill('M79 61Q89 32 120 35Q151 33 161 61Q163 72 175 77L167 80L173 84Q151 107 120 110Q89 107 67 84L73 80L65 77Q76 72 79 61Z','$fur'),
    fill('M70 77Q89 75 110 85Q120 79 130 85Q154 75 170 77L162 83L168 85Q139 108 120 110Q98 109 72 85L78 83Z','$bib'),
    shine('M101 42Q119 36 136 42Q125 47 120 66Q115 51 101 42Z',.18),
    oval(91,84,8,3,'$inner',.64),oval(149,84,8,3,'$inner',.64),
    fill('M113 87Q120 84 127 87Q126 92 120 93Q114 92 113 87Z','$ink'),
    oval(118,87,2,1,white,.7),
    stroke('M120 92Q118 99 113 95M120 92Q123 99 128 95','$ink',1.5),
    stroke('M91 59Q96 55 101 57M139 57Q145 54 149 59','$mark',1.9),
    stroke('M91 87L63 91M95 90L73 96M145 87L176 94M143 90L169 98','$mark',.84,.66),
  ]:[
    fill('M78 67Q80 30 119 30Q164 30 164 75Q176 110 119 111C81 112 67 96 78 67Z','$fur'),
    shade('M77 71C73 111 146 114 163 70Q176 114 117 111Q65 107 77 71Z'),
    fill(dog?'M82 51Q86 35 110 32Q123 71 95 83Q72 80 82 51Z':'M84 62C92 48 107 53 111 69C115 87 78 92 84 62ZM156 62C148 48 133 53 129 69C125 87 162 92 156 62Z','$mark'),
    fill(dog?'M114 37Q120 32 125 37L130 74C158 83 148 108 121 107Q80 108 97 80L109 74Z':
      'M115 66Q120 57 125 66L132 79C158 85 147 109 120 109Q82 109 100 83L109 78Z','$bib'),
    stroke('M93 55Q100 50 104 54M136 54Q142 51 147 55',tri?'$horn':'$bib',3.5,.86),
    oval(90,85,6.5,2.6,'$inner',.76),oval(150,85,6.5,2.6,'$inner',.76),
    ...(side===-1?[stroke('M110 94Q115 100 120 94Q125 100 130 94','$ink',1.8)]:[
      oval(120,96,12,7,'$ink'),
      fill(side?'M115 96Q121 95 126 96Q133 105 125 108Q118 110 115 96Z':'M113 96Q120 94 127 96Q129 112 120 112Q111 112 113 96Z','$inner'),
      stroke(side?'M121 98L123 103':'M120 99V105','$mark',1.1),
    ]),
    oval(110,90,11,8,'$bib'),oval(130,90,11,8,'$bib'),
    fill('M111 81Q120 76 129 81Q130 89 120 92Q110 88 111 81Z','$ink'),oval(117,82,3,1.5,white,.6),
  ];
  out.push(part(name+'-mask',muzzle,[120,76],{parent:name}),
    pupil(name+'-left',name,99,71,fox?6.5:tri?7.9:7,phase*2,fox),
    pupil(name+'-right',name,141,71,fox?6.5:tri?7.9:7,phase*2,fox));
  if (fox || tri) out.push(part(name+'-sign',[
    fill('M120 43Q121 49 125 52Q121 55 120 61Q119 55 115 52Q119 49 120 43Z',tri?'$horn':'$mark'),
    stroke('M87 81L96 84M153 81L144 84',tri?'$horn':'$mark',1.85),
  ],[120,52],{parent:name,frames:[{at:.5,opacity:0},{at:.86}],variant:'alternate'}));
  if (dog)out.push(part('patch',[oval(145,57,12,13,'$mark',.58),oval(134,45,4,4,'$mark',.7)],[145,57],{parent:name,variant:'alternate'}));
  if (tri) for(const [i,s] of [-1,1].entries()){
    const x=120+s*19;
    out.push(part(name+'-horn-'+i,[
      fill('M-7 0Q-4 -4 10 -28Q13 -10 6 0Q1 4 -7 0Z','$horn'),
      shade('M3 1Q9 -11 10 -28Q13 -10 6 0Z'),stroke('M-2 -7L6 -5',white,1.8,.53),
    ],[0,0],{parent:name,frames:[{at:.07,x,y:39,sx:s*.53,sy:.21},{at:1,x,y:39,sx:s,sy:side?.8:1},{at:2,x,y:39,sx:s,sy:1.06}]}));
  }
  return out;
}

export function canine(id:Canine) {
  const dog=id==='dog',tri=id==='cerberus';
  const parts:Part[]=[];
  if(tri)parts.push(glints(188,48));
  parts.push(part('tail',dog?[
    stroke('M149 151C191 147 169 91 198 89','$fur',17),
    stroke('M184 103Q191 90 198 89','$bib',17),
    stroke('M169 147Q182 139 182 119',dark,3,.23),
  ]:[
    fill('M139 160C195 147 154 89 210 74C187 100 234 153 181 163Q154 168 139 160Z','$fur'),
    shade('M139 160Q205 155 196 110Q213 171 139 160Z'),
    fill('M183 97Q188 81 210 74Q201 90 210 113L200 105L198 114Z','$bib'),
  ],[145,155],{frames:[{at:0,y:3,sx:.52,sy:.44,angle:12},{at:.53,sx:.94,sy:.79},{at:1},{at:2,angle:-3,sy:1.08}],
    motion:[idle(dog?9:4,dog?2430:4910,450),tap(dog?19:-16,-1,55),grow(-4)]}));
  parts.push(part('body',[
    fill(tri?'M62 133C59 98 91 92 103 78Q120 68 151 90C190 94 201 162 166 161H78Q54 158 62 133Z':
      'M93 80C92 116 46 136 73 160Q119 167 166 160C188 135 145 113 144 84Z','$fur'),
    fill('M85 116C60 115 55 146 70 156L98 159ZM154 116C180 115 184 146 168 156L141 159Z','$fur'),
    shade('M65 137Q78 151 92 143Q119 164 144 142Q165 153 175 134Q175 162 153 161H84Q63 158 65 137Z'),
    stroke('M66 147Q58 127 76 122Q89 119 92 140M147 140C149 113 179 118 174 144','$mark',1.8,.64),
    ...toe(74,157,'$fur'),...toe(165,157,'$fur'),
    ...forepaw(96,161),...forepaw(143,161),
    fill('M92 93L99 126L104 121Q107 137 119 147L129 133L132 137Q133 127 141 122L149 91Z','$bib'),
  ],[120,164],{frames:[{at:0,sx:.72,sy:.5},{at:.44,sx:.9,sy:.76},{at:1},{at:2,sx:1.08}],motion:bodyMotion}),
  part('neck',[fill('M99 103L111 120L112 116L122 125L137 105Z','$bib')],[120,tri?121:119],{parent:'body'}));
  if(tri)for(const s of [-1,1])parts.push(...face(id,s===1?'east':'west',s));
  parts.push(...face(id,'main',0),fluff(120,41,dog?.46:.55,'main','crest',dog?'$fur':'$bib',14));
  if(dog)parts.push(marking('feathering','tail',[186,104],[
    fill('M178 110Q187 108 190 98Q186 102 182 100Z','$bib'),
    stroke('M178 113Q181 116 186 116M178 119L184 121','$mark',2.35,.72),
  ],1.05,1.8));
  if(id==='fox')parts.push(marking('winter-tip','tail',[193,109],[
    fill('M181 101L177 116L186 111L191 124L200 111L207 116L204 94L196 89Z','$bib'),
    stroke('M182 123L190 132L201 124','$mark',1.8,.65),
  ],1.05,1.8));
  if(tri)for(const [i,head] of ['west','main','east'].entries())parts.push(marking(head+'-ridge',head,[120,50],[
    fill('M114 51L120 41L126 51L120 59Z','$horn'),shine('M116 50L120 44L120 54Z'),
  ],1+i*.14,1.7+i*.14));
  if(tri)parts.push(part('medallion',[
    stroke('M91 117Q117 141 149 117','$horn',2.8),oval(120,131,7,7,'$horn'),oval(120,131,4.5,4.5,'$mark'),oval(118,129,1.4,1.4,white,.75),
  ],[120,124],{parent:'body',frames:[{at:.71,opacity:0},{at:1.08}],motion:[idle(2),tap(-7)]}));
  return art(id,'animal',dog?coat('#c48348','#fff0cc','#704431','#8d5732'):tri?coat('#62657e','#efe0d6','#383750','#ed9250',{light:'#ee8453',horn:'#f2bb71'}):
    coat('#db6c35','#fff0d3','#6c3b31','#986d33'),parts);
}
