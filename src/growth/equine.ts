import { art, fill, grow, idle, oval, part, shade, shine, stroke, tap, white } from './ink';
import { coat, glints, mature, pupil } from './animalInk';
import { featherWing } from './featherWing';
import type { Ink, Part } from './work';

// The cannon bone runs down from the carpus in front, and from the
// hock behind. Bend each foreleg through its knee before leaving the
// ground. Sock, hoof and highlight share that bend, including in flight.
function leg(i:number,flying:boolean):Part {
  const far=i<2,hind=i%2===1,x=[106,146,83,165][i],y=far?100:104;
  const fold=(ink:Ink,d:string):Ink=>far?ink:{...ink,morph:{from:.44,to:flying?.8:1,d}};
  const rear='M-10 -20Q12 -37 18 -11C22 6 10 12 13 23L16 28Q17 31 14 34L10 49L11 58H1Q-1 55 2 50L6 32Q4 27 -9 18C-25 8 -23 -7 -10 -20Z';
  const front='M-12 -10C-18 0 -7 13 -10 23Q-14 29 -11 36L-12 50Q-15 55 -12 59L-4 58Q-6 52 -4 48L-2 34Q1 29 -1 25L9 -5Q5 -17 -12 -10Z';
  const bent='M-12 -10C-13 -2 -22 7 -31 11Q-39 14 -34 23L-21 39Q-21 43 -16 45L-9 42Q-14 36 -16 32L-24 21Q-26 18 -22 17L7 5Q11 -14 -12 -10Z';
  const hoof='M-13 54Q-10 56 -4 54L-2 62Q-8 63 -17 62Z';
  const reach=flying?(far?7:10):0;
  return part('leg-'+i,hind?[
    fill(rear,'$fur'),
    shade('M-6 14Q2 19 9 16L14 27L9 32L5 51L2 51L6 32Q3 26 -7 19Z',.16),
    fill('M3 44L7 47L11 44L11 57L1 58Q-1 54 3 44Z','$bib'),
    fill('M1 55Q6 56 11 54L13 62Q7 63 -3 62Z','$ink'),
    stroke('M1 60L4 57L7 57',white,1.5,.57),
    ...(far?[]:[shine('M-14 -2Q-16 -20 2 -22Q-8 -18 -14 -2Z',.55),
      stroke('M-16 -2Q-19 9 -6 17M11 14Q10 21 15 27M6 36L3 48','$mark',1.56,.48)]),
    ...(far?[shade(rear,.25)]:[]),
  ]:[
    fold(fill(front,'$fur'),bent),
    fold(shade('M7 0L-1 25Q2 32 -2 34L-5 50L-7 48L-6 28Z',.2),'M6 4L-22 17Q-26 18 -24 21L-14 35L-16 37L-31 17Z'),
    fold(fill('M-12 43L-8 46L-4 44L-5 56Q-9 58 -14 55Z','$bib'),'M-25 34L-21 34L-17 31L-9 42Q-12 46 -17 45Z'),
    fold(fill(hoof,'$ink'),'M-17 43Q-11 43 -10 40L-4 46Q-9 51 -18 51Z'),
    fold(stroke('M-13 60L-11 57L-8 57',white,1.42,.59),'M-15 48L-14 45L-11 45'),
    ...(far?[shade(front,.25)]:[
      fold(stroke('M-10 11Q-8 18 -11 25M-10 31L-12 47','$mark',1.55,.51),'M-17 3Q-20 7 -31 12M-34 22L-24 35'),
    ]),
  ],[0,0],{parent:'body',frames:[
    {at:0,x,y,sx:.85,angle:hind?-4:0},{at:.22,x,y,angle:i===2?11:0},{at:.42,x,y},
    {at:.6,x,y:i===2?y-2:y,angle:i===2?8:0},{at:.8,x,y:i===2?y-5:i===0&&flying?y-6:y,angle:hind?0:reach},
    {at:1,x,y:i===2?y-6:i===0&&flying?y-4:y,angle:hind&&flying?(far?-8:-28):reach},
    {at:2,x,y:i===2?y-5:y,angle:hind&&flying?(far?-14:-31):!hind&&(flying||!far)?reach+3:0},
  ],...(i===2?{motion:[tap(12,-1,60,{sy:-.086})]}:flying?{motion:[tap(i===0?6:-4,0,148)]}:{})});
}

function tail():Part[]{
  return [
    part('tail',[
      fill('M159 75C203 51 203 102 204 121Q205 144 226 141Q209 159 193 141Q195 148 205 155C169 146 191 98 163 90Z','$mane'),
      fill('M168 74C205 70 187 139 217 144Q193 152 187 113Q184 86 168 74Z','$mark',.83),
      fill('M168 74C204 52 200 126 223 117Q206 137 197 107Q192 73 168 74Z','$mane'),
      shine('M177 71C204 69 194 110 214 118Q200 115 194 96Q191 73 177 71Z',.43),
      stroke('M179 82C191 95 181 122 197 139M200 132Q206 144 213 143','$bib',1.76,.82),
    ],[167,78],{parent:'body',frames:[{at:0,sx:.68,sy:.46,angle:-12},{at:.52,sx:.85,sy:.79},{at:1},{at:1.75,sx:1.025,sy:1.065,angle:-4},{at:2,sx:1.08,sy:1.08,angle:-6}],
      motion:[idle(4.4,4160,330),tap(-12,0,60,{ms:1000}),grow(-4,.018)]}),
    mature('tail-lock','tail',3,[184,79],[
      fill('M176 74C215 69 195 125 227 110Q216 133 199 112C192 101 199 83 176 74Z','$mane'),
      fill('M183 77Q200 76 202 98Q205 117 220 116Q203 124 198 101Q197 85 183 77Z','$mark'),
      stroke('M193 80C207 90 201 115 217 113','$bib',1.62,.74),
    ],-4,140),
  ];
}

function mane(magic:boolean):Part[]{
  return [
    part('mane',[
      fill('M57 24Q83 2 106 28C128 55 136 32 150 41Q137 39 132 49Q124 62 107 54Q111 72 130 70Q107 84 93 61Q99 76 85 86C94 56 62 57 57 24Z','$mane'),
      fill('M73 26C102 19 113 58 135 44Q125 62 104 46Q117 64 102 70Q107 56 84 40L93 54Z','$mark',.86),
      shine('M71 21Q90 7 109 33Q128 49 140 41Q125 54 105 36Q88 19 71 21Z',.53),
      stroke('M99 50Q107 70 118 70M88 25Q93 24 103 34','$bib',1.6,.83),
    ],[65,30],{parent:'body',frames:[{at:0,x:1,y:6,sx:.53,sy:.58,angle:16},{at:.5,sx:.74,sy:.77,angle:8},{at:1,sx:magic?1:.76},{at:1.5,sx:magic?1.1:.87,sy:1.06},{at:2,sx:magic?1.13:.88,sy:1.11}],
      motion:[idle(3.8,4270,140,{bend:3}),tap(-8),grow(-4,.018)]}),
    ...(magic?[mature('forelock-curl','mane',2,[89,44],[
      fill('M76 39C115 33 104 81 149 63C131 85 112 64 110 60Q125 79 111 94C122 69 84 62 76 39Z','$mane'),
      fill('M91 43Q104 48 110 64Q117 77 134 70Q117 86 103 61Z','$mark'),
      stroke('M96 45Q110 69 132 68','$bib',1.47,.76),
    ],-5,140)]:[]),
  ];
}

export function equine(id:'unicorn'|'pegasus'){
  const flight=id==='pegasus',magic=!flight;
  const parts:Part[]=[
    glints(202,flight?0:38),
    part('body',[],[120,166],{frames:[
      {at:0,sx:.673,sy:.715},{at:.2,sx:.72,sy:.744},{at:.4,sx:.793,sy:.82},
      {at:.6,sx:.87,sy:.9},{at:.8,sx:.95,sy:.96},
      {at:1,angle:flight?4:0,x:flight?-6:0,y:flight?-14:0},
      {at:1.5,sx:1.025,sy:1.03,angle:flight?5:0,x:flight?-7:0,y:flight?-17:0},
      {at:2,sx:1.052,sy:1.064,angle:flight?5:0,x:flight?-7:0,y:flight?-18:0}],
      motion:[idle(0,3970,0,{sy:.011}),tap(0,0,30,{sy:-.037}),grow(0,.017)]}),
    ...(flight?featherWing(true,false):[]),...tail(),leg(0,flight),leg(1,flight),
    part('barrel',[
      fill('M71 74Q83 56 112 68C133 75 145 61 165 67C193 75 188 116 166 115C138 107 125 129 89 118C69 113 61 98 71 74Z','$fur'),
      shade('M70 95C82 114 105 114 129 107L165 99L166 115C140 107 105 136 76 111Z',.16),
      shine('M101 66Q129 75 145 68Q168 61 176 76Q158 67 145 74L135 80Z',.58),
      stroke('M100 118Q118 123 141 113M144 69Q160 63 171 71','$mark',1.48,.52),
      oval(131,91,3.4,3.1,'$bib'),oval(141,85,3.2,2.4,'$bib'),oval(138,99,2.6,2,'$bib'),
    ],[120,88],{parent:'body'}),
    leg(2,flight),leg(3,flight),
    part('neck',[
      fill('M48 45Q52 7 79 21C102 30 92 59 118 71L101 103Q90 118 77 110C64 102 69 73 48 45Z','$fur'),
      fill('M56 49C74 65 66 90 91 108Q78 110 73 102Q69 83 56 49Z','$bib'),
      shade('M56 52Q76 50 80 31Q89 47 74 60Q69 69 80 85Q65 75 56 52Z',.15),
      shine('M78 57Q96 37 93 56L104 74Q95 66 91 65Z',.5),
      stroke('M62 65C68 76 65 97 76 108M83 111Q92 112 96 101','$mark',1.77,.66),
    ],[82,82],{parent:'body'}),
    ...mane(magic),
    ...(flight?featherWing(false,false):[]),
    part('head',[],[61,39],{parent:'body',frames:[
      {at:0,y:7,x:3,sx:1.08,sy:1.13,angle:-10},{at:.36,y:4,sx:1.06,sy:1.07,angle:-6},
      {at:.8,y:1,angle:flight?0:-2},{at:1,angle:flight?6:0},{at:2,angle:flight?9:4}],
      motion:[idle(-2.7,4640,395,{y:1}),tap(magic?-10:6,1,52),grow(2,.013)]}),
    part('far-ear',[fill('M49 31Q38 15 46 -1Q57 8 59 23Z','$mark'),
      fill('M49 26Q43 10 46 5Q55 16 54 25Z','$fur')],[53,24],{parent:'head',motion:[tap(-12)]}),
    part('face',[
      fill('M46 20C30 28 35 39 18 51C6 58 15 78 27 76Q32 81 41 72L53 59C70 61 80 40 71 26Q60 14 46 20Z','$fur'),
      shade('M18 67Q26 74 38 64L51 52Q63 56 72 40Q70 58 54 59L41 72Q33 81 27 76Q20 76 18 67Z',.18),
      fill('M43 25L49 27C36 39 42 46 30 56Q35 62 30 69Q18 76 14 64Q10 56 23 49C34 40 30 32 43 25Z','$bib'),
      fill('M15 55C22 47 38 54 38 67Q30 78 22 75C14 73 9 62 15 55Z','$mark',.27),
      stroke('M46 20C30 28 35 39 18 51C6 58 15 78 27 76Q32 81 41 72L53 59M57 58Q68 55 70 46','$mark',1.85,.82),
      fill('M17 62Q17 55 23 56Q28 59 23 61Q20 63 17 62Z','$ink'),
      stroke('M17 69Q22 73 32 67M39 34Q45 28 52 31','$mark',1.85),
      stroke('M50 49Q59 51 63 43',white,2.34,.55),
      oval(54,46,5.6,2.8,'$inner',.68),
    ],[52,39],{parent:'head'}),
    {...pupil('eye','head',46,39,5.8,1),frames:[{at:0,sx:1.07,sy:1.11},{at:1,sy:.87,angle:-12}]},
    part('lash',[fill('M39 38Q42 29 52 34L57 32Q55 36 51 37Q46 31 39 38Z','$ink')],[46,38],{parent:'head'}),
    part('ear',[
      fill('M58 25Q60 4 78 -6Q80 12 66 27Z','$fur'),
      fill('M61 21Q64 9 75 0Q73 13 65 22Z','$inner'),
      stroke('M58 25Q60 4 78 -6Q80 12 68 23','$mark',1.7,.88),
    ],[62,22],{parent:'head',frames:[{at:0,sx:.87,sy:.87},{at:.83},{at:2,sy:1.06}],motion:[idle(4.1,4630,730),tap(18,-1,85)]}),
    part('forelock',[
      fill('M67 22Q50 6 34 18Q26 24 24 37Q30 30 40 30Q47 29 51 24L49 30Q61 31 67 22Z','$mane'),
      fill('M35 24Q48 14 64 22Q51 20 43 25L28 32Z','$mark'),
      stroke('M35 21Q45 13 55 19','$bib',1.93,.81),
    ],[59,20],{parent:'head',motion:[idle(3),tap(-10)]}),
  ];
  if(magic)parts.push(
    part('horn',[
      fill('M37 24Q30 5 19 -22L49 19Q46 25 37 24Z','$horn'),
      shade('M19 -22L49 19Q46 24 42 23Z',.2),
      stroke('M28 -3L31 -5M32 5L36 2M35 13L41 9M38 20L46 15','$bib',1.96,.95),
    ],[42,20],{parent:'head',frames:[{at:0,sx:.38,sy:.24},{at:.25,sx:.58,sy:.44},{at:.78,sx:.91,sy:.85},{at:1},{at:2,sx:1.08,sy:1.07}]}),
    mature('spiral','horn',1,[25,-10],[
      fill('M23 -10L14 -32Q20 -24 29 -10Z','$horn'),
      stroke('M22 -16L24 -17',white,1.53,.91),
    ],1),
    mature('breast','neck',4,[74,88],[
      fill('M66 76Q61 106 83 117L80 110L92 111Q73 104 66 76Z','$fur'),
      stroke('M66 85Q65 104 77 112','$mark',1.67,.61),
    ],2),
    part('variant',[fill('M58 18Q77 2 83 21L94 25Q77 31 58 18Z','$mane'),
      stroke('M65 17Q75 22 83 21','$bib',2)],[63,19],{parent:'head',variant:'alternate',motion:[tap(13)]}));
  return art(id,'animal',coat(magic?'#ecdae4':'#b4d5e6','#fffaf0',magic?'#765278':'#345879','#7663a7',
    {mane:magic?'#cf709a':'#486ca4',horn:'#dfad37',wing:'#5078aa',feather:'#fff9e9',light:'#e5a965'}),parts);
}
