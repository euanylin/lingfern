import { art, blade, dark, fill, grow, idle, oval, part, shade, shine, stroke, tap, unfold, white } from './ink';
import { late, bodyMotion, coat, fluff, glints, marking, pupil, toe } from './animalInk';
import { antlers } from './woodland';
import type { Part } from './work';

type Kind='deer'|'unicorn'|'pegasus'|'griffin';
// Both wings pivot at the shoulder. Rounded primaries share a continuous
// leading edge, with a shorter scalloped layer folded over the wing root.
function shoulderWing(far:boolean,griffin:boolean):Part[] {
  const id=far?'far':'near',x=far?108:111,y=far?97:104;
  const scale=far?.79:1,angle=far?-19:4;
  const outline=griffin?
    'M-4 3C-12 -23 17 -38 34 -46Q58 -58 78 -79Q79 -63 62 -48Q83 -56 95 -66Q91 -47 68 -32Q81 -34 90 -41Q87 -26 64 -17Q76 -17 81 -20Q71 -3 47 -5Q56 0 65 -2Q51 12 27 6Q1 14 -4 3Z':
    'M-5 1C-12 -22 7 -37 26 -45C45 -53 51 -65 62 -76C69 -84 78 -80 75 -69Q73 -60 61 -48C84 -66 94 -56 84 -43Q77 -34 64 -29C83 -35 87 -24 76 -16Q67 -9 53 -8C72 -8 69 3 57 6Q40 10 28 7Q0 15 -5 1Z';
  const cover='M-5 2C-11 -17 6 -30 28 -38Q36 -41 38 -38Q41 -34 29 -25Q46 -32 46 -24Q46 -19 33 -14Q47 -16 44 -9Q42 -4 28 -3Q39 1 30 6C16 12 0 11 -5 2Z';
  return [
    part(id,[
      fill(outline,'$feather'),stroke(outline,'$wing',2.4),
      fill('M19 -19Q47 -38 62 -49Q50 -32 19 -19M25 -11Q43 -14 66 -30Q50 -12 25 -11M29 0Q42 0 55 -8Q48 1 29 2Z','$wing',.8),
      shine('M0 -18Q7 -33 34 -45Q49 -52 62 -71Q56 -54 37 -43Q17 -34 0 -18Z',.68),
      ...(far?[fill(outline,'$wing',.29)]:[]),
    ],[0,0],{parent:'body',frames:[
      {at:0,x,y,sx:scale*.59,sy:scale*.52,angle:angle+32},
      {at:.38,x,y,sx:scale*.76,sy:scale*.74,angle:angle+19},
      {at:.74,x,y,sx:scale*.92,sy:scale*.92,angle:angle+6},
      {at:1,x,y,sx:scale,sy:scale,angle},
      {at:2,x,y,sx:scale*1.025,sy:scale*1.03,angle:angle-2},
    ],motion:[idle(far?2:2.5,4230,far?120:30),tap(far?-7:-11,0,far?50:0),grow(-3,.024)]}),
    part(id+'-cover',[
      fill(cover,'$wing'),
      fill('M-4 0Q-4 -20 20 -31Q39 -41 28 -31L18 -20Q49 -34 37 -22L22 -12Q47 -17 37 -9L19 -4Q34 -3 26 3Q4 12 -4 0Z',griffin?'$horn':'$fur'),
      stroke('M2 -10Q7 -19 16 -23M5 -4L15 -10',white,2,.65),
    ],[0,0],{parent:id}),
    part(id+'-tip',[stroke('M31 -41Q49 -48 60 -64M46 -27Q63 -37 74 -47','$mark',2.8,.8)],[0,0],
      {parent:id,variant:'alternate'}),
  ];
}

function meadowLeg(i:number,griffin:boolean):Part {
  const hind=i%2===1,far=i<2,x=[113,148,90,171][i],y=far?113:117;
  // Fold the stifle forward and the hock back. The far pair stands just
  // above the near pair, so the four feet remain distinct at every age.
  const shape=hind?
    'M-13 -13C-24 -1 -19 11 -10 16Q1 22 2 28L-1 43L10 43Q8 33 12 27Q12 24 8 19C3 12 20 -5 8 -16Q-3 -24 -13 -13Z':
    'M-9 -7Q-13 4 -8 15Q-5 20 -8 24Q-10 27 -9 30L-13 43L-2 43Q-1 35 2 30Q4 27 3 24L10 -3Q6 -15 -9 -7Z';
  const shadePath=hind?'M-7 15Q6 18 7 27L4 41L10 43Q8 33 12 27Q12 24 8 19L6 8Q1 15 -7 15Z':
    'M8 1L3 24Q4 27 2 30L-2 42L-6 41L-2 26Z';
  const sock=hind?'M1 34Q6 36 10 33L10 44L-2 44Z':'M-10 33Q-6 36 0 34L-2 44L-14 43Z';
  const hoof=hind?'M-2 41Q4 39 10 41L12 48Q7 50 -6 49Q-7 45 -2 41Z':'M-13 40Q-8 39 -2 41L0 48Q-8 50 -18 49Q-18 45 -13 40Z';
  return part('leg-'+i,[
    fill(shape,griffin&&!hind?'$horn':'$fur'),shade(shadePath,.12),
    ...(far?[]:[
      stroke(hind?'M-17 -4Q-22 8 -11 15M0 23L3 27':'M-8 10Q-5 19 -7 23M-8 26Q-5 24 -2 26','$mark',1.55,.6),
      shine(hind?'M-15 -9Q-7 -23 6 -15Q-6 -17 -15 -9Z':'M-7 2L-1 1L-5 13Z',.25),
    ]),
    ...(!griffin?[
      fill(sock,'$bib',.82),fill(hoof,'$ink',.9),
      stroke(hind?'M-3 46L0 43L5 43':'M-15 46L-12 43L-7 43',white,1.25,.44),
    ]:hind?toe(4,44,'$bib'):[
      fill('M-14 38Q-1 37 0 43Q1 49 -8 49L-21 47Q-21 41 -14 38Z','$horn'),
      stroke('M-10 29L-1 30M-11 34L-3 35M-11 39L-4 40','$mark',1.35,.57),
      ...[-18,-11,-4].map(n=>fill(`M${n} 44q-5 1 -6 6q3 -2 8 -2q1 -3 -2 -4Z`,'$ink')),
    ]),
    ...(far?[shade(shape,.22),...(!griffin?[shade(sock,.21)]:[])]:[]),
  ],[0,0],{parent:'body',frames:[{at:0,x,y,sx:1.08},{at:1,x,y}],
    ...(i===2 && {motion:[tap(14,-2,90)]})});
}

export function meadow(id:Kind){
  const deer=id==='deer', lion=id==='griffin', magic=id==='unicorn', wings=id==='pegasus'||lion;
  const parts:Part[]=[];
  if(!deer)parts.push(glints(wings?216:201,wings?42:59));
  parts.push(part('body',[],[119,166],{frames:[{at:0,sx:.68,sy:.54},{at:.54,sx:.89,sy:.83},{at:1},{at:2,sx:1.03,sy:1.03}],motion:bodyMotion}));
  if(wings)parts.push(...shoulderWing(true,lion));
  parts.push(part('tail',deer?[
    blade(166,105,194,74,14,'$fur',5),blade(173,105,195,82,8,'$bib',4),
  ]:lion?[
    stroke('M164 111Q201 134 201 93Q197 72 211 70','$fur',6),
    blade(204,79,222,54,13,'$mark',4),
  ]:[
    fill('M162 94C218 67 188 144 220 147C188 160 167 130 162 94Z','$mane'),
    fill('M174 94C203 109 177 143 216 155C170 155 193 117 174 94Z','$mark'),
    shine('M175 96Q198 98 196 131Q191 109 175 96Z'),
    stroke('M180 127Q188 149 200 149',white,1.7,.67),
  ],[167,103],{parent:'body',frames:[{at:0,sx:.82,sy:.91,angle:1},{at:.56,sx:.91,sy:.96},{at:1,angle:lion?7:-3},{at:2,angle:lion?5:-8,sx:1.01,sy:1.02}],
    motion:[idle(5,3980,430),tap(-21,-3),grow(-4)]}));
  parts.push(meadowLeg(0,lion),meadowLeg(1,lion),
    part('barrel',[
      fill('M75 77C92 64 98 85 112 90Q132 96 150 88C177 78 197 102 183 123Q179 132 165 132C144 129 129 143 98 132Q67 128 75 77Z','$fur'),
      shade('M76 110Q105 133 156 117Q142 138 111 136Q83 136 76 110Z',.12),
      fill('M75 71Q78 100 101 128Q66 120 75 71Z','$bib'),
      shine('M143 94Q171 79 179 102Q166 89 143 94Z',.22),
    ],[120,104],{parent:'body'}),meadowLeg(2,lion),meadowLeg(3,lion));
  parts.push(part('neck',[fill('M63 65Q86 48 96 68C103 84 106 93 120 98L90 116Q72 112 63 65Z','$fur'),
    fill('M70 69Q76 99 98 112Q94 118 88 117Q69 107 64 73Z','$bib')],[86,96],{parent:'body'}));
  if(!deer && !lion) parts.push(part('mane',[
    fill('M78 48Q112 31 113 66Q119 80 134 83Q122 91 104 82L109 91Q96 89 94 69Z','$mane'),
    fill('M87 48Q107 45 110 63Q109 74 123 82Q99 76 98 59Z','$mark'),
    stroke('M96 48Q104 51 106 63',white,1.75,.62),
  ],[84,57],{parent:'body',frames:[{at:0,sx:.52,sy:.62},{at:.72},{at:2,sx:1.15,sy:1.17}],
    motion:[idle(4,3250,30,{bend:5}),tap(-12),grow(-4)]}));
  if(wings)parts.push(...shoulderWing(false,lion));
  if(deer)for(const [i,x] of [119,135,155,165].entries())parts.push(part('spot-'+i,[oval(x,107-i%2*7,4,3,'$bib'),oval(x+5,115-i%2*8,2.6,2,'$bib')],[x,108],
    {parent:'body',frames:unfold(i*.21,.44+i*.3)}));
  parts.push(part('head',[],[76,73],{parent:'body',frames:[{at:0,sx:1.14,sy:1.42,angle:-7},{at:.48,sx:1.05,sy:1.16,angle:2},{at:1},{at:2,angle:2}],
    motion:[idle(-2.8,5070,400,{y:1.3}),tap(deer||magic?7:12,-1),grow(-3,.022)]}));
  if(deer)parts.push(...antlers('head',70,54,.71,.29));
  if(magic)parts.push(part('horn',[fill('M54 58L29 9L68 50Z','$horn'),
    shade('M61 53L29 9L68 50Z'),stroke('M44 29L48 26M49 38L54 33M53 46L61 41',white,1.7,.78)],[60,54],
    {parent:'head',frames:[{at:0,sx:.32,sy:.32},{at:.56,sx:.75,sy:.81},{at:1},{at:2,sx:1.08,sy:1.02}],motion:[grow(1,.018)]}));
  parts.push(part('face',lion?[
    fill('M35 59C39 29 88 26 99 52Q104 59 112 57L105 65L113 74L102 73L108 87L98 83L97 95L86 87L82 99Q48 94 42 71Z','$feather'),
    fill('M43 55C51 39 70 43 73 55Q76 65 91 71L82 72L89 80Q65 88 47 75Z','$bib'),
    fill('M49 60Q22 58 26 85Q32 76 48 77L55 74Z','$horn'),
    shade('M29 76Q44 65 55 73L48 77Q33 75 26 85Z'),
    stroke('M29 76Q42 69 51 73',dark,1.6,.66),oval(36,66,2.1,1.4,'$mark'),
    stroke('M51 49Q58 44 65 47','$mark',2.25),
    oval(71,70,6.5,3.3,'$inner',.75),
    stroke('M83 58Q87 63 95 63M81 64L88 69','$mark',1.4,.61),
  ]:[
    fill(deer?'M36 67C41 39 80 35 91 58Q99 83 67 91Q30 96 31 78Z':
      'M39 62C51 32 91 34 94 58Q98 79 76 86Q62 86 50 95C25 107 12 86 27 74Z','$fur'),
    fill(deer?'M33 76Q49 81 69 72Q81 88 58 92Q30 96 33 76Z':'M33 71Q45 73 48 85Q53 95 36 99Q20 99 21 85Q21 75 33 71Z','$bib'),
    oval(deer?36:30,deer?76:81,deer?6:3.1,deer?4.5:2.4,'$ink'),oval(70,76,7.2,3.6,'$inner',.66),
    stroke(deer?'M40 83Q48 89 55 81':'M30 92Q40 96 46 87','$mark',1.7),
    stroke('M51 50Q57 46 64 49','$mark',2.05),
    ...(deer?[oval(79,56,2,2,'$bib'),oval(83,61,2,2,'$bib')]:[shine('M42 62Q48 48 55 46L48 62Z',.61)]),
  ],[65,66],{parent:'head'}),pupil('eye','head',lion?59:57,lion?60:62,lion?8.1:7.9,2));
  if(!lion)parts.push(part('ear',[blade(78,55,deer?111:96,deer?39:25,11,'$fur',-2),blade(79,52,deer?105:93,deer?40:31,5,'$inner',1)],[78,53],
    {parent:'head',frames:[{at:0,sx:.65,sy:.7},{at:.63},{at:2,sy:1.1}],motion:[idle(5,3850,410),tap(19)]}));
  parts.push(fluff(73,51,lion?.67:.6,'head','forelock',lion?'$feather':deer?'$fur':'$mane',lion?56:-31));
  if(!wings)parts.push(part('variant',[blade(77,49,102,22,8,deer?'$horn':'$mane',-4),blade(77,45,73,22,4,'$mark',4)],[77,47],{parent:'head',variant:'alternate',motion:[idle(4),tap(15)]}));
  if(deer)for(const i of [0,1])parts.push(marking('tine-'+i,'antler-'+i,[20,-25],[
    blade(21,-23,4,-50,3,'$horn',7),blade(19,-27,37,-58,3.1,'$horn',-6),
  ],1+i*.1,1.85+i*.1));
  if(magic)parts.push(late('forelock-curl','mane',[102,67],[
    fill('M97 50Q125 51 122 71Q125 82 146 80Q107 97 111 65Z','$mane'),
    fill('M103 53Q120 65 116 85Q121 95 135 95Q110 99 106 76Z','$mark'),
    stroke('M112 60Q117 83 133 83',white,1.3,.63),
  ],-13,150));
  if(lion)parts.push(marking('beard','head',[79,84],[
    stroke('M63 84Q72 88 76 92M74 82Q82 84 87 89M86 78L94 83','$mark',1.7,.72),
  ],1.16,1.95));
  if(id==='pegasus')parts.push(marking('streamers','near',[46,-27],[
    stroke('M39 -39Q59 -55 65 -66M48 -26Q66 -33 74 -46M46 -11Q60 -13 70 -20','$wing',2,.68),
  ],1.08,1.94));
  const hues=deer?coat('#c88650','#ffe2b5','#985439','#6d4534',{horn:'#7f5437'}):lion?
    coat('#be8537','#fff1cf','#835030','#cf9634',{horn:'#dc8e22',wing:'#916139',feather:'#f7e0ad',light:'#f2ca67'}):
    coat(magic?'#eee3d7':'#c6dae7','#fdf9ed',magic?'#9873aa':'#637191','#615384',
      {mane:magic?'#d58fae':'#6689a7',horn:'#dfad37',wing:'#7a9ec2',feather:'#f6efdc',light:'#e5a965'});
  return art(id,'animal',hues,parts);
}
