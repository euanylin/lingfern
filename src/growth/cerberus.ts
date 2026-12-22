import { art, blade, fill, grow, idle, oval, part, shade, shine, stroke, tap, white } from './ink';
import { bodyMotion, glints, marking, mature, watchful } from './animalInk';
import type { Part } from './work';

// Three necks rise from the same shoulder mass. The profiles have their
// own gaze, but both eyes in the central face share a blink phase.
function profile(s:number):Part[] {
  const id=s<0?'west':'east';
  const lift=s<0?0:-6;
  const skull='M-28 14C-36 -13 -18 -31 1 -24Q13 -20 19 -9L36 -4Q42 6 31 14Q21 24 3 22Q-2 28 -12 30L-11 26L-32 32L-27 23L-35 24Z';
  return [
    part(id,[],[0,0],{parent:'body',frames:[
      {at:0,x:120+s*55,y:81+lift,sx:s*.77,sy:1.14,angle:-s*11},
      {at:.25,x:120+s*55,y:84+lift,sx:s*.82,sy:1.05,angle:s*6},
      {at:.5,x:120+s*60,y:77+lift,sx:s*.91,sy:1.04,angle:s*3},
      {at:.75,x:120+s*65,y:73+lift,sx:s*.94,angle:s===1?-6:2},
      {at:1,x:120+s*68,y:70+lift,sx:s*.95,angle:s===1?-8:4},
      {at:1.25,x:120+s*68,y:70+lift,sx:s*.95,angle:s===1?-8:4},
      {at:1.5,x:120+s*74,y:64+lift,sx:s*.96,sy:1.04,angle:s===1?-8:4},
      {at:1.75,x:120+s*76,y:61+lift,sx:s*.97,sy:1.05,angle:s===1?-10:1},
      {at:2,x:120+s*76,y:60+lift,sx:s*.97,sy:1.08,angle:s===1?-11:1}],
      motion:[idle(s*2.6,5370+s*670,2150+s*1580,{y:1.2}),tap(-s*10,-3,s<0?130:265),grow(s*3,.03)]}),
    part(id+'-neck',[
      fill('M-5 6Q-7 39 -35 73L-35 59L-55 72L-46 50L-57 51L-31 16Z','$fur'),
      fill('M9 8Q-9 49 -33 59L-29 51L-48 53L-16 22Z','$mark'),
      stroke('M-21 36L-29 45M-17 43L-22 49','$bib',2.5,.53),
    ],[-12,19],{parent:id}),
    mature(id+'-outer',id,2,[5,-19],[
      fill('M-6 -12Q-4 -40 7 -44L12 -28L10 -17Z','$fur'),
      blade(4,-19,7,-37,4,'$inner',2),
    ],s*4),
    part(id+'-ear',[
      fill('M-3 -12Q-6 -38 -25 -49L-27 -29L-31 -35Q-35 -16 -22 -3Z','$mark'),
      fill('M-13 -14Q-10 -27 -22 -39L-24 -16Z','$inner'),shine('M-15 -14L-22 -37L-18 -24Z'),
    ],[-16,-14],{parent:id,frames:[{at:0,sx:.65,sy:.46,angle:19},{at:.76,angle:8},{at:2,angle:3}],motion:[idle(3),tap(16)]}),
    part(id+'-face',[
      fill(skull,'$fur'),stroke(skull,'$ink',1.55),shine('M-25 -11Q-14 -27 3 -20L-8 -17L-2 -17L-12 -12Z',.23),
      fill('M-29 -8Q-6 -10 8 -17L17 -7L36 -4L29 5L4 12Q-15 13 -26 3L-13 4Z','$mark'),
      fill('M10 -2Q16 -4 32 1L31 10L16 19L-2 22L-19 30L-15 19L-29 21L-9 9L2 11Z','$bib'),
      fill('M29 -5Q36 -9 40 -5Q44 3 34 6Q28 5 29 -5Z','$ink'),
      stroke('M32 -4L36 -3',white,1.4,.64),
      fill('M-1 12Q14 16 35 7Q24 18 15 17Z','$ink'),
      fill('M17 11L22 11L19 18Z',white),
      stroke('M-20 8L-11 6M-18 12L-13 10','$bib',1.8,.62),
      shade('M-28 11L-10 5L-27 21L-24 20L-32 22ZM-10 23L1 20L16 19L2 23L-11 31Z',.48),
      shine('M-20 -14Q-7 -20 5 -18L-9 -14L-7 -12L-16 -10Z',.19),
    ],[0,0],{parent:id}),
    watchful(id+'-eye',id,3,0,5.6,1,22,s+2),
    marking(id+'-brow',id,[3,-5],[
      fill('M-19 -10Q-2 -11 11 0L-5 -5L-3 -3Z','$horn'),fill('M-29 -5L-12 -4L-21 1Z','$light'),
    ],.23,.87),
    part(id+'-horn',[
      fill('M-8 -14Q-9 -31 -21 -44Q-3 -38 3 -19L0 -13Z','$horn'),
      shade('M-19 -42Q-1 -33 3 -19L-1 -15Q-6 -31 -19 -42Z',.38),
      stroke('M-12 -29L-6 -31M-9 -23L-3 -26','$bib',1.5),
    ],[-4,-15],{parent:id,frames:[{at:.46,sx:.46,sy:.22,opacity:0},{at:1,sx:.7,sy:.68},{at:1.5,sx:.7,sy:.68},{at:1.75,sy:1.06},{at:2,sy:1.07}]}),
    mature(id+'-spike',id+'-horn',3,[-9,-29],[
      fill('M-4 -27Q-5 -39 -30 -54Q-17 -38 -11 -26Z','$horn'),
      stroke('M-16 -37L-12 -39','$bib',1.45),
    ],s*4),
    marking(id+'-ridge',id,[-5,-6],[stroke('M-17 3L-25 6M-16 6L-21 9','$horn',1.8)],1.05,1.79),
  ];
}

function foreleg(s:number) {
  return part(s<0?'left':'right',[
    fill('M-13 2Q-6 -14 14 -8Q28 0 28 20L24 18L31 43Q46 47 41 59Q36 64 10 62Q0 60 8 46Q0 30 -6 17Z','$mark'),
    fill('M-10 -2L11 -8L22 10L16 8L24 26L19 23L26 43L11 47L0 26L4 29Z','$fur'),
    fill('M7 48Q10 41 19 43Q24 39 30 44Q39 44 40 56Q22 61 7 56Z','$fur'),
    stroke('M13 50Q10 53 11 57M21 48Q24 53 22 57M31 48Q34 51 33 57','$ink',1.65),
    fill('M10 9L18 15L15 15L21 27L11 18L13 18ZM9 32L23 27L24 31L11 37Z','$horn'),
    shine('M10 1L18 8L11 6L15 14L3 5ZM12 45L17 41L22 41L17 45Z',.28),
    ...[9,20,31].map(x=>fill(`M${x} 55q7 -1 8 8q-2 -3 -9 -3Z`,'$bib')),
  ],[0,0],{parent:'body',frames:[
    {at:0,x:120+s*22,y:110,sx:s*.78,sy:.9},
    {at:.5,x:120+s*26,y:104,sx:s*.92},{at:1,x:120+s*31,y:104,sx:s},{at:2,x:120+s*34,y:104,sx:s*1.08},
  ],motion:[tap(0,0,s===1?110:250,{sx:.045})]});
}

export function cerberus(){
  const parts:Part[]=[
    glints(205,28),
    part('body',[
      fill('M120 65L156 52L183 79L173 88L197 110L183 107L195 122L174 120Q205 153 193 160L157 159L131 144L120 152L108 144L83 159H47Q35 153 66 120L45 122L57 107L43 110L67 88L57 79L84 52Z','$ink'),
      fill('M51 149Q52 125 81 121L93 149L78 157H44ZM189 149Q188 125 159 121L147 149L162 157H196Z','$mark'),
      fill('M87 66L57 95L75 92L60 119L83 110L101 139L120 158L139 139L157 110L180 119L165 92L183 95L153 66Z','$fur'),
      fill('M68 82L73 100L86 96L80 108L102 123L97 120L120 148L143 120L138 123L160 108L154 96L167 100L172 82Z','$mark'),
      fill('M63 139Q72 126 87 130L89 145L95 141L92 151L73 156L78 147L66 150ZM177 139Q168 126 153 130L151 145L145 141L148 151L167 156L162 147L174 150Z','$mark'),
      stroke('M52 152L60 150M184 149L192 152M93 134L99 140M147 134L141 140','$fur',2),
      fill('M86 81L91 111L101 106L106 129L111 124L120 140L129 124L134 129L139 106L149 111L154 81Z','$bib'),
      shade('M86 85L91 113L98 110L120 121L143 110L149 113L154 85Z',.28),
    ],[120,166],{frames:[{at:0,sx:.68,sy:.634},{at:.48,sx:.86,sy:.81},{at:1,sx:.94},{at:1.75,sx:.97,sy:1.03},{at:2,sx:1.01,sy:1.08}],motion:bodyMotion}),
    ...[-1,1].map((s,i)=>mature('shoulder-'+i,'body',4,[120+s*54,124],[
      fill(s<0?'M75 94Q41 90 33 129L41 127Q25 147 28 157L61 157L80 119Z':'M165 94Q199 90 207 129L199 127Q215 147 212 157L179 157L160 119Z','$fur'),
      blade(120+s*56,97,120+s*79,145,10,'$mark',s*6),
      blade(120+s*61,96,120+s*83,122,5,'$fur',s*6),
    ],s*2)),
    foreleg(-1),foreleg(1),
    part('neck',[
      fill('M85 52Q120 48 155 52L167 108L150 101L156 120L138 113L120 138L102 113L84 120L90 101L73 108Z','$fur'),
      fill('M83 75L120 93L157 75Q153 101 120 124Q87 101 83 75Z','$bib'),
      fill('M81 86Q120 115 159 86L154 96Q120 123 86 96Z','$mark'),
      fill('M120 96L131 107L120 122L109 107Z','$horn'),
      oval(120,107,4.8,6,'$mark'),shine('M118 104L122 103L117 108Z',.78),
    ],[120,107],{parent:'body'}),
    mature('mane','neck',1,[120,79],[
      fill('M88 60Q78 78 65 88L81 85L67 114L87 101L91 119L104 90L136 90L149 119L153 101L173 114L159 85L175 88L152 60Z','$fur'),
      stroke('M79 99L89 88M161 99L151 88','$horn',2),
      fill('M83 80L98 93L92 107L89 100L74 110L81 88ZM157 80L142 93L148 107L151 100L166 110L159 88Z','$bib'),
    ],2),
    ...profile(-1),...profile(1),
    part('main',[],[120,80],{parent:'body',
      frames:[{at:0,y:-7,sx:.80,sy:1.145,angle:-5},{at:.45,sx:.8,sy:.94,angle:5,y:-7},{at:.75,sx:.81,sy:.91,y:-12},{at:1,sx:.85,sy:.96,y:-11},{at:1.25,sx:.9,sy:.96,y:-14},{at:2,sx:.92,sy:1.01,y:-14,angle:-2}],
      motion:[idle(1.8,4960,1600,{y:1}),tap(-5,-1,0),grow(2,.018)]}),
  ];
  for(const s of [-1,1]){
    parts.push(part('ear'+(s<0?'l':'r'),[
      fill('M-4 4Q5 -18 26 -28L22 -12L28 -17L23 3L10 17Z','$ink'),
      fill('M5 1L20 -19L16 8Z','$inner'),shine('M9 0L19 -14L13 -1Z'),
    ],[0,0],{parent:'main',frames:[{at:0,x:120+s*24,y:41,sx:s*.64,sy:.41,angle:s*27},{at:1,x:120+s*24,y:41,sx:s}],
      motion:[idle(-s*4,4800+s*275,110),tap(s*18,0,140)]}));
  }
  parts.push(part('mask',[
    fill('M120 23L130 26L140 21L139 28Q154 32 155 55L169 68L159 68L168 82L151 78L157 91L136 86L120 100L104 86L83 91L89 78L72 82L81 68L71 68L85 55Q86 32 101 28L100 21L110 26Z','$fur'),
    fill('M86 46L101 42L111 50L120 67L129 50L139 42L154 46L151 59L161 68L141 69L138 77H102L99 69L79 68L89 59Z','$mark'),
    fill('M85 69L103 64L110 62L120 50L130 62L137 64L155 69L145 70L153 77L138 75Q135 94 120 93Q105 94 102 75L87 77L95 70Z','$bib'),
    shade('M119 71L134 77L143 71L138 78Q134 95 116 93L103 81L120 84Z',.28),
    fill('M108 71C109 66 131 66 132 71Q134 76 120 81Q106 76 108 71Z','$ink'),
    stroke('M115 71L121 70',white,1.7,.63),
    stroke('M120 79Q118 86 110 83M120 79Q122 86 130 83','$ink',1.8),
    fill('M90 58L83 64L95 62ZM150 58L157 64L145 62Z','$light'),
    shine('M100 37Q113 25 124 30L111 34L115 36L105 42Z',.21),
  ],[120,52],{parent:'main'}),
  watchful('main-left','main',102,55,6.6,1,21),watchful('main-right','main',138,55,6.6,-1,21),
  marking('brow','main',[120,50],[
    fill('M83 38Q99 39 114 57L99 48L101 52L89 46ZM157 38Q141 39 126 57L141 48L139 52L151 46Z','$horn'),
    fill('M120 25L126 37L120 52L114 37Z','$horn'),shine('M120 28L120 45L116 37Z',.68),
    fill('M90 81L99 76L96 83L106 80L93 91ZM150 81L141 76L144 83L134 80L147 91Z','$light'),
  ],.21,.88),
  part('horns',[
    fill('M107 35Q82 29 90 -9Q93 11 111 23ZM133 35Q158 29 150 -9Q147 11 129 23Z','$horn'),
    shade('M107 35Q89 31 89 4Q94 25 108 26ZM133 35Q151 31 151 4Q146 25 132 26Z',.43),
    stroke('M95 23L101 18M92 17L97 13M145 23L139 18M148 17L143 13','$bib',1.8),
  ],[120,32],{parent:'main',frames:[{at:.22,sx:.75,sy:.06,opacity:0},{at:.56,sx:.91,sy:.55},{at:1},{at:2,sy:1.07}]}),
  part('star',[oval(120,38,4,6,'$light'),oval(119,36,1.5,2,white)],[120,38],{parent:'main',variant:'alternate'}),
  marking('main-ridge','main',[120,37],[fill('M120 29L123 37L120 44L117 37Z','$inner'),shine('M118 37L120 32L120 39Z',.86)],1,1.9));
  return art('cerberus','animal',{fur:'#545b7a',mark:'#30324c',ink:'#17182b',eye:'#ffb640',horn:'#e19b4d',
    bib:'#e3d5bb',inner:'#c64837',light:'#ff7539'},parts);
}
