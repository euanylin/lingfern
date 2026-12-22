import { art, blade, fill, grow, idle, oval, part, shade, shine, stroke, tap, unfold, white } from './ink';
import { coat, fluff, marking, mature, pupil } from './animalInk';
import type { Part } from './work';

function antlers(){
  return [-1,1].flatMap((s,i)=>{
    const id='antler-'+i,x=65+s*12,y=52;
    return [
      part(id,[
        fill('M-3 1C-4 -16 20 -18 21 -43Q31 -28 13 -15Q4 -9 4 2Z','$horn'),
        stroke('M1 -3Q2 -10 13 -19',white,1.55,.39),
      ],[0,0],{parent:'head',frames:[{at:.29,x,y,sx:s*.37,sy:.09,opacity:0},
        {at:.4,x,y,sx:s*.45,sy:.25},{at:.63,x,y,sx:s*.66,sy:.61},
        {at:1,x,y,sx:s*.92,sy:.84},{at:2,x,y,sx:s*1.05,sy:1}]}),
      part('tines-'+i,[
        fill('M7 -12Q-4 -21 2 -35Q1 -20 12 -17ZM15 -21Q34 -22 37 -36Q39 -19 14 -17Z','$horn'),
        stroke('M5 -25Q6 -20 10 -17','$horn',2.7),
      ],[11,-16],{parent:id,frames:unfold(.61+i*.05,.94+i*.04)}),
      mature('beam-'+i,id,1,[21,-34],[
        fill('M18 -30Q24 -39 18 -60Q26 -55 24 -43Q32 -48 35 -57Q36 -41 22 -34Z','$horn'),
        stroke('M21 -35L23 -46',white,1.1,.41),
      ],s*2),
      mature('spur-'+i,'tines-'+i,2,[6,-18],[
        fill('M9 -14Q-8 -15 -11 -32Q-4 -23 5 -21Z','$horn'),
      ],s*2),
      mature('fork-'+i,id,4,[31,-25],[
        fill('M27 -24Q38 -26 46 -44Q49 -37 41 -29L49 -33Q44 -23 31 -22Z','$horn'),
      ],s*2),
    ];
  });
}

function leg(i:number):Part{
  const hind=i%2===1,far=i<2,x=[115,141,90,168][i],y=far?113:117;
  const outline=hind?
    'M-10 -17C-25 -6 -16 9 -9 14L4 23Q8 26 5 32L2 41H10L12 29Q17 25 12 20C6 13 24 -4 9 -18Q-2 -24 -10 -17Z':
    'M-11 -8C-12 6 -7 15 -10 21Q-11 25 -9 27L-13 42L-4 43L-2 27Q1 25 -1 22L8 -4Q2 -18 -11 -8Z';
  return part('leg-'+i,[
    fill(outline,'$fur'),
    ...(far?[shade(outline,.25)]:[
      stroke(hind?'M-16 -3Q-17 8 -6 15M5 23L8 25':'M-9 11Q-6 19 -9 22M-8 26L-10 36','$mark',1.55,.6),
      shine(hind?'M-15 -8Q-8 -22 6 -16Q-6 -17 -15 -8Z':'M-7 2L-1 1L-5 13Z',.27),
    ]),
    fill(hind?'M4 34Q8 36 11 33L10 44L0 44Z':'M-11 33Q-7 35 -3 34L-4 43H-14Z','$bib',far?.61:.9),
    fill(hind?'M0 41Q5 39 10 41L11 49Q6 50 -5 49Q-4 45 0 41Z':'M-14 41Q-9 39 -4 41L-3 49Q-10 50 -18 49Q-18 45 -14 41Z','$ink'),
    stroke(hind?'M-1 47L2 43L5 43':'M-15 47L-12 43L-9 43',white,1.3,.49),
  ],[0,0],{parent:'body',frames:[{at:0,x,y,sx:.86},{at:.2,x,y,angle:i===2?12:0},{at:.4,x,y},
    {at:.6,x,y,angle:i===2?18:0},{at:.8,x,y},{at:2,x,y}],
    ...(i===2&&{motion:[tap(16,-1,90,{sy:-.08})]})});
}

export function deer(){
  const parts:Part[]=[
    part('body',[],[119,166],{frames:[
      {at:0,sx:.62,sy:.683},{at:.4,sx:.8,sy:.8},{at:.6,sx:.89,sy:.88},{at:.8,sx:.95,sy:.95},
      {at:1},{at:1.5,sx:1.02,sy:1.02},{at:1.75,sx:1.04,sy:1.045},{at:2,sx:1.045,sy:1.08}],
      motion:[idle(0,3880,0,{sy:.01}),tap(0,0,30,{sy:-.039}),grow(0,.013)]}),
    part('tail',[
      fill('M163 98Q179 96 194 74Q202 107 176 111Z','$fur'),
      fill('M169 103Q182 102 193 83Q195 107 175 111Z','$bib'),
    ],[167,103],{parent:'body',frames:[{at:0,sx:.73,sy:.72,angle:12},{at:.7},{at:2,sx:1.05,sy:1.07,angle:-9}],
      motion:[idle(5,3980,430),tap(-17),grow(-4,.04)]}),
    leg(0),leg(1),
    part('barrel',[
      fill('M75 77C92 64 98 85 112 90Q132 96 150 88C177 78 197 102 183 123Q179 132 165 132C144 129 129 143 98 132Q67 128 75 77Z','$fur'),
      fill('M77 106Q98 135 148 121L156 128Q87 154 77 106Z','$bib'),
      shade('M76 110Q105 133 156 117Q142 138 111 136Q83 136 76 110Z',.1),
      shine('M143 94Q171 79 179 102Q166 89 143 94Z',.22),
    ],[120,104],{parent:'body'}),leg(2),leg(3),
    part('neck',[
      fill('M63 65Q86 48 96 68C103 84 106 93 120 98L90 116Q69 112 63 65Z','$fur'),
      fill('M70 69Q76 99 98 112Q94 118 88 117Q69 107 64 73Z','$bib'),
      shade('M69 77L90 66Q72 80 97 106Q85 107 69 77Z',.12),
    ],[86,96],{parent:'body'}),
    part('head',[],[76,73],{parent:'body',frames:[{at:0,sx:1.13,sy:1.24,angle:-7},{at:.48,sx:1.01,sy:1.09,y:-2},{at:1,sx:.93,sy:.93,angle:3,y:-4},{at:2,sx:.93,sy:.93,angle:6,y:-4}],
      motion:[idle(-2.8,5070,400,{y:1.3}),tap(5,1,115),grow(-3,.008)]}),
    part('far-ear',[blade(51,54,32,34,10,'$mark',-2),blade(51,54,35,38,6,'$inner',-2)],[51,54],{parent:'head',motion:[idle(-3),tap(-12)]}),
    ...antlers(),
    part('face',[
      fill('M32 69C41 39 80 35 91 58Q99 83 67 91Q26 96 26 77Z','$fur'),
      fill('M27 76Q49 81 69 72Q81 88 58 92Q27 96 27 76Z','$bib'),
      oval(31,74,6.3,4.7,'$ink'),oval(70,76,7,3,'$inner',.6),
      stroke('M34 82Q44 89 52 81M49 51Q54 47 61 49','$mark',1.97),
      oval(79,56,2,2,'$bib'),oval(83,61,2,2,'$bib'),
    ],[65,66],{parent:'head'}),
    pupil('eye','head',55,62,6.2,2),
    marking('bridle-mark','head',[58,57],[
      stroke('M42 66L48 69M73 57L80 51M72 61L85 57','$bib',2.4),
      shade('M53 77L64 72L72 71L60 80Z'),
    ],.16,.81),
    part('ear',[blade(77,57,115,36,15,'$fur',-1),blade(79,56,109,39,8,'$inner',1)],[78,53],
      {parent:'head',frames:[{at:0,sx:.75,sy:.79},{at:.63},{at:2,sy:1.1}],motion:[idle(5,3850,410),tap(19)]}),
    fluff(73,51,.6,'head','forelock','$fur',-31),
    part('variant',[blade(77,49,102,22,8,'$horn',-4),blade(77,45,73,22,4,'$mark',4)],[77,47],{parent:'head',variant:'alternate',motion:[idle(4),tap(15)]}),
    mature('haunch','body',3,[154,112],[
      fill('M145 90Q186 71 189 109Q190 122 180 133Q181 112 155 108Z','$fur'),
      stroke('M158 91Q177 89 183 104',white,2.1,.36),oval(168,100,3.3,2.1,'$bib'),
    ],2),
    mature('ruff','neck',4,[76,89],[
      fill('M66 76Q64 109 77 127L79 119L89 129L88 113L95 114Z','$bib'),
      stroke('M72 91L76 108M77 103L82 111','$fur',1.5,.72),
    ],5),
  ];
  for(const [i,x] of [116,133,151,164].entries())parts.push(part('spot-'+i,[oval(x,106-i%2*7,4,3,'$bib'),oval(x+5,114-i%2*8,2.6,2,'$bib')],[x,108],
    {parent:'body',frames:[{at:0,sx:.79,sy:.84},{at:1},{at:2,sx:.85,sy:.85}]}));
  return art('deer','animal',coat('#c88650','#ffe2b5','#985439','#6d4534',{horn:'#7f5437'}),parts);
}
