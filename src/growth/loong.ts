import { art, blade, fill, grow, idle, oval, part, shade, shine, stroke, tap, white, xy } from './ink';
import { glints, marking, mature, watchful } from './animalInk';
import type { Ink, Part } from './work';

// Compress the crests into a shallow curl. Apply the same mapping to
// scales, belly, ridge and limb sockets, then uncurl the back as one unit.
const curl=(x:number,y:number)=>[122+(x-122)*.78,44+y*.67+Math.max(0,x-120)*.08] as const;
const curled=(line:Ink):Ink=>({
  ...line,d:line.d.replace(/(-?[\d.]+) (-?[\d.]+)/g,(_,x,y)=>xy(...curl(Number(x),Number(y)))),
  morph:{from:.14,to:.87,d:line.d},
});
function dragonAntler(far:boolean) {
  const x=far?52:71,y=far?37:38,scale=far?.84:1.13;
  const branch='M-4 3Q-4 -6 7 -14Q12 -19 10 -30Q15 -28 15 -19Q27 -25 33 -37Q36 -29 24 -19Q33 -20 39 -25Q38 -18 23 -15Q8 -12 4 3Z';
  return part(far?'antler-0':'antler-1',[
    fill(branch,'$horn'),
    shade('M0 2Q2 -12 21 -17Q32 -18 39 -25Q38 -18 23 -15Q8 -12 4 3Z',far?.24:.14),
    stroke('M0 -6Q4 -12 11 -15','$bib',1.65,.9),
  ],[0,0],{parent:'head',frames:[
    {at:.26,x,y,sx:scale*.14,sy:scale*.09,opacity:0},{at:.4,x,y,sx:scale*.46,sy:scale*.43},
    {at:1,x,y,sx:scale,sy:scale},{at:2,x,y,sx:scale*1.06,sy:scale*1.04},
  ]});
}

function loongLeg(i:number):Part {
  const far=i>=2, hind=i%2===1;
  const [x,y]=[[92,103],[149,75],[80,78],[183,63]][i];
  const [u,v]=curl(x,y);
  const color=far?'$mark':'$scale';
  // Crouched thigh, backward hock and flexed wrist. The two feet on the
  // far side reach forward and back to leave clear gaps in the silhouette.
  const limb=hind
    ?'M-7 -4C-16 4 -19 19 -12 24L-1 32Q-3 38 -14 43L-10 50Q4 48 10 34Q12 30 2 20C10 8 11 -6 2 -8Z'
    :'M-7 -1Q-9 11 1 18L-20 29L-16 36Q1 34 13 23Q17 19 10 14Q6 11 7 1Z';
  const cx=hind?-12:-18,cy=hind?46:32;
  return part('leg-'+i,[
    fill(limb,color),
    ...(far?[fill(limb,'$scale',.38)]:[]),
    shade(hind?'M-14 8Q-15 19 2 27L4 32Q-1 44 -12 46L-14 43Q-3 38 -1 32L-12 24Q-18 19 -14 8Z':
      'M-19 31Q-2 30 13 18Q16 22 4 28Q-4 34 -16 36Z',.17),
    ...(far?[]:[
      stroke(hind?'M-10 0Q-20 19 -10 25L-1 32M9 32Q5 43 -9 48':'M-7 5Q-6 13 0 18L-15 26M-14 35Q1 33 11 24','$mark',1.7,.85),
      stroke(hind?'M-10 9Q-9 3 -4 1M-5 43L-2 46':'M-9 26L-6 30M-13 28L-11 32','$bib',1.8,.9),
    ]),
    fill(`M${cx+4} ${cy-3}q-9 -8 -15 -4l-3 5q-2 8 10 8l8 -2Z`,'$horn'),
    fill(`M${cx-4} ${cy-3}q-4 -10 -13 -7q4 0 5 6q-7 -3 -10 4q5 -2 10 1q-7 0 -8 7q4 -4 11 -2l6 -3Z`,'$horn'),
    stroke(`M${cx-6} ${cy-3}l-5 -3m3 6l-6 -1m6 4l-5 1`,'$bib',1.35),
  ],[0,0],{parent:'coil',frames:[
    {at:0,x:u,y:v,angle:far?(hind?-48:24):hind?12:-10,sx:hind?.45:.56,sy:hind?.51:.6},
    {at:hind?.53:.31,x:hind?(u+x)/2:u,y:hind?(v+y)/2:v,angle:far?(hind?-59:18):hind?4:-7,sx:.68,sy:.64},
    {at:.85,x,y,angle:far?(hind?-34:23):hind?-4:-7,sx:far&&!hind?.72:.92,sy:far&&!hind?.7:.94},
    {at:1,x,y,angle:far?(hind?-31:29):hind?-3:4,sx:far&&!hind?.77:1,sy:far&&!hind?.77:1.05},
    {at:1.5,x,y,angle:far?(hind?-31:29):hind?-3:4,sx:far&&!hind?.77:1,sy:far&&!hind?.77:1.05},
    {at:1.75,x,y,angle:far?(hind?-35:37):hind?-2:5,sx:far&&!hind?.81:1.04,sy:far&&!hind?.86:1.1},
  ],motion:[idle(hind?-2.6:3,4410+i*250,320*i),tap(far?-7:9,0,i*80),grow(hind?3:-4,.025)]});
}

// The returning curve passes behind the chest. The narrow, shaded flight
// of scales at the back continues into the lighter belly of the near coil.
export function easternDragon(){
  const back='M189 50C233 81 107 112 184 136C219 147 244 112 222 72C233 115 200 139 173 116C166 102 247 77 189 50Z';
  const front='M66 41C97 45 90 95 111 85C138 72 145 27 187 37C217 44 217 75 187 94C199 67 185 52 166 74C138 103 116 147 82 119C64 105 77 79 53 67Z';
  const parts:Part[]=[
    glints(23,20),
    part('coil',[],[122,121],{frames:[{at:0,sx:.63,sy:.69,y:-2,angle:-5},{at:.38,sx:.8,sy:.81,y:-3},{at:.8,sx:.92,sy:.93,x:2,y:-7},{at:1,sx:.96,x:3,y:-9},{at:1.5,sx:.97,sy:1.02,x:3,y:-9},{at:1.75,x:4,y:-12,sy:1.06,angle:-2},{at:2,x:4,y:-12,sy:1.06,angle:-2}],
      motion:[idle(1.5,6600,240,{sx:.006,sy:.013,y:4}),tap(-1,-2,0,{x:2,sy:-.01}),grow(-2,.018)]}),
    loongLeg(2),
    part('return',[
      fill(back,'$mark'),stroke(back,'$ink',1.2),
      fill('M193 87C158 108 165 121 183 126C204 134 222 116 225 99C224 135 177 147 161 119C155 106 175 94 193 87Z','$scale'),
      stroke('M168 127Q192 145 215 125M184 92Q156 111 170 121','$horn',1.8),
      stroke('M177 129L181 125M189 133L190 127M200 132L199 126M213 124L209 121','$bib',1.4,.78),
    ].map(curled),[191,72],{parent:'coil',frames:[{at:0,angle:6},{at:1,angle:3},{at:1.5,angle:3},{at:1.75,angle:-6,sx:1.1,sy:1.06}],
      motion:[idle(3,6600,4100),tap(-6,0,265)]}),
    part('tail',[
      fill('M223 93C217 74 199 71 208 55Q210 65 220 66Q203 44 232 19Q223 37 233 46L239 33Q246 60 232 76L241 72Q239 83 223 93Z','$mane'),
      fill('M223 87Q223 75 214 68L226 72Q216 50 225 40Q224 58 232 55L235 48Q234 65 227 76L235 73Z','$horn'),
      stroke('M227 84Q231 68 226 59M226 33L228 29','$bib',1.7,.85),
    ],[224,87],{parent:'return',frames:[{at:0,x:-22,y:23,sx:.52,sy:.31,angle:24},{at:.14,x:-22,y:23,sx:.62,sy:.42,angle:21},{at:.51,x:-11,y:12,sx:.78,sy:.71,angle:12},{at:.87,sx:.83,sy:.81},{at:1,sx:.91,sy:.9},{at:1.75,sx:.96,sy:.97,angle:-3},{at:2,angle:-6,sy:1.1}],
      motion:[idle(-5,6600,4870),tap(-10,0,310),grow(-2,.05,280)]}),
    loongLeg(3),
    part('ridge',[
      fill('M81 89Q90 75 86 61L103 72Q114 70 110 53L123 61Q132 46 128 35L140 42Q156 31 157 13L164 26Q188 29 194 16L193 32L211 28L204 41L221 46L212 55L217 71L201 67L184 51L154 63L119 96Z','$mane'),
      fill('M101 86L111 72L112 80Q129 65 131 53L135 62L155 31L154 46Q178 29 187 31L184 39L203 38L198 49Z','$horn'),
      shine('M133 55L141 48L138 56ZM162 30L178 29L159 38Z',.55),
    ].map(curled),[154,57],{parent:'coil',frames:[{at:.13,opacity:0},{at:.72},{at:1.25},{at:1.5,sy:1.2},{at:2,sy:1.22}],motion:[idle(1.75,4720),tap(4)]}),
    part('spine',[
      fill(front,'$scale'),stroke(front,'$mark',1.9),
      fill('M62 63C84 67 78 123 105 115C142 102 155 48 183 54Q204 58 194 85Q198 47 167 73C140 100 115 146 83 118C67 104 78 81 54 66Z','$bib'),
      shade('M66 45L85 61Q89 86 100 89Q103 102 127 80Q116 104 98 100Q87 98 85 83ZM167 53Q195 36 205 65Q204 77 188 93Q198 69 184 61Z',.23),
      stroke('M99 90C127 96 158 18 192 44Q205 51 205 63',white,2.6,.46),
      stroke('M79 89L85 87M80 100L88 97M84 110L91 106M93 119L98 113M105 125L105 116M116 121L112 112M127 115L121 106M136 106L129 99M145 97L137 90M153 87L145 80M161 78L154 71M170 69L164 62M178 64L176 56M187 64L189 58','$horn',1.9),
    ].map(curled),[125,130],{parent:'coil'}),
    part('scales',[
      stroke('M112 93q5 4 9 -2m1 -5q6 3 10 -2m-2 -6q8 4 11 -3m-3 -5q8 5 12 -1m-4 -5q6 4 11 -1m-3 -6q5 5 11 -1m-3 -5q3 6 9 0m0 -6q0 7 8 5m2 -7q0 7 7 7m2 -4q-2 8 6 9','$mark',1.55,.77),
      stroke('M93 93q-2 6 4 9m0 -3q3 7 9 3m3 -3q4 5 9 0m1 -4q6 4 10 -2m5 -7q6 3 8 -3m1 -5q4 3 9 -2','$mark',1.6,.65),
      stroke('M139 69L143 70M152 57L156 58M168 46L172 46M114 88L118 87','$bib',1.6),
    ],[159,62],{parent:'coil',frames:[{at:.68,opacity:0},{at:.9}]}),
    loongLeg(0),loongLeg(1),
    marking('gold-scales','coil',[157,49],[
      stroke('M124 88q5 1 7 -3m14 -16q4 3 9 -1m3 -10q6 3 9 -2m17 -12q1 5 6 6M104 104l5 -2','$horn',2.4),
    ],1.01,1.67),
    part('neck',[stroke('M76 81Q86 86 94 76','$horn',1.8)],[86,82],{parent:'coil',frames:[{at:.14,x:8,y:17},{at:.51,x:4,y:8},{at:.87}]}),
    part('head',[],[73,55],{parent:'coil',frames:[
      {at:0,x:11,y:25,sx:1.12,sy:1.19,angle:-8},{at:.2,x:11,y:22,sx:1.06,sy:1.33,angle:-3},{at:.54,x:4,y:8,sx:1.06,sy:1.17,angle:2},{at:1,angle:3},{at:2,angle:4}],
      motion:[idle(2.7,6600,1300,{y:1.6}),tap(5,-1,18),grow(2,.025)]}),
    dragonAntler(true),
    part('mane',[
      fill('M53 42Q64 19 89 26L85 21C102 20 106 40 133 19Q130 33 113 38L129 39Q121 49 104 50Q119 64 139 51Q128 71 102 63L113 72Q91 77 72 63Z','$mane'),
      fill('M66 41C78 21 99 44 120 30L105 42L117 42Q100 54 84 46Q99 62 121 60Q99 69 82 55L85 64L66 53Z','$horn'),
      stroke('M84 36Q102 43 111 37M83 50L93 56M113 56L122 58',white,1.6,.66),
    ],[74,48],{parent:'head',frames:[{at:0,sx:.49,sy:.54},{at:1,sx:.87,sy:.95},{at:1.25,sx:.88,sy:.96},{at:1.5,sx:1.13,sy:1.03}],motion:[idle(-3.7,4120,1270),tap(-7)]}),
    dragonAntler(false),
    part('face',[
      fill('M16 51Q9 41 23 40L34 43Q43 27 61 30L75 34L83 43L93 41L84 51L100 54L84 60L87 68L71 64L61 69L45 63L28 66L17 62Z','$scale'),
      fill('M19 48L36 45L48 53L60 54L53 64L36 68L25 68L15 62L26 59Z','$mark'),
      fill('M17 52Q31 57 49 54Q32 65 20 61Z','$ink'),
      fill('M21 62L40 61L53 57Q40 70 22 67L15 62Z','$bib'),
      fill('M11 43Q16 35 28 41Q27 47 15 47Z','$ink'),shine('M14 42Q17 38 22 41Z',.72),
      stroke('M30 42L33 45M15 51Q27 56 41 52','$ink',1.8),
      fill('M34 45L41 33L62 29L77 33L65 35L72 38L55 40L49 48Z','$mark'),
      shine('M17 48L32 46L39 50L27 49L26 51Z',.46),
      fill('M63 46L92 35L83 46L72 49L79 52L64 54L60 59L54 52Z','$horn'),
      fill('M70 45L86 39L79 45L72 47Z','$mane'),
      stroke('M67 58L72 56M75 60L81 58','$mark',1.9),
    ].map(line=>({
      ...line,d:line.d.replace(/(-?[\d.]+) (-?[\d.]+)/g,(_,x,y)=>xy(x<43?43+(x-43)*.71:Number(x),Number(y))),
      morph:{from:.05,to:.59,d:line.d},
    })),[62,50],{parent:'head'}),
    marking('teeth','head',[30,55],[fill('M18 52L31 54L29 61L25 56L21 59ZM39 55L45 55L41 61Z',white)],.46,.74),
    watchful('eye','head',50,42,6.3,-1,17,1),
    marking('brow','head',[48,39],[
      fill('M37 45C47 27 66 36 71 18L69 32L80 27Q75 38 57 36L60 33Z','$horn'),
      stroke('M44 38Q49 34 57 33','$bib',2),
    ],.15,.77),
    part('whiskers',[
      stroke('M23 50C-4 44 -9 76 6 80Q17 82 17 72Q16 69 13 70M25 49C49 42 65 98 99 74C116 61 124 87 135 71','$horn',2.7),
      stroke('M59 68Q84 91 97 74M112 73Q127 83 135 71',white,1.05,.81),
      stroke('M24 48Q40 43 55 58M10 51Q3 56 2 62',white,1,.83),
      fill('M42 63Q47 77 29 84L39 83Q33 94 26 95Q51 96 57 69L62 74L57 61Z','$mane'),
      blade(51,65,40,88,4,'$horn',-5),
    ],[24,50],{parent:'head',frames:[{at:0,x:9,sx:.25,sy:.26},{at:.2,x:7,sx:.38,sy:.41},{at:.59,sx:.61,sy:.62},{at:1,sx:.83,sy:.84},{at:1.25},{at:2,sx:1.06,sy:1.1}],motion:[idle(3.1,3580),tap(7)]}),
    mature('silk','whiskers',1,[44,53],[
      stroke('M33 48C53 51 59 91 88 94Q107 97 119 88','$horn',2.2),
      stroke('M6 76Q-10 67 0 50Q3 44 9 42','$horn',1.8),
    ],5,93),
    mature('crest','mane',2,[96,51],[
      fill('M86 47Q117 57 135 38L124 53L145 45Q132 65 101 60Z','$mane'),
      blade(96,53,126,49,3,'$horn',6),
    ],-4,100),
    mature('tail-fin','tail',4,[225,81],[
      fill('M220 79C232 64 246 68 249 39Q260 71 225 88Z','$mane'),
      blade(225,83,248,58,4,'$horn',4),
    ],-3,240),
    mature('prong','antler-1',4,[20,-19],[
      fill('M16 -17Q24 -33 20 -47Q30 -42 24 -30L40 -45Q35 -27 16 -17Z','$horn'),
    ],2),
    marking('tassel','tail',[217,53],[fill('M224 65Q226 51 223 49Q234 55 224 69Z','$bib')],1.2,1.92),
    part('bead',[oval(25,118,9,9,'$horn'),oval(22,115,3,3,white),stroke('M13 121Q25 136 36 121','$horn',1.6,.57)],
      [25,118],{variant:'alternate',motion:[idle(3,4270,740,{y:5}),tap(7,-10)]}),
  ];
  return art('long','animal',{scale:'#21877c',mark:'#144e53',bib:'#ffe5aa',horn:'#e99f35',mane:'#c94b37',
    ink:'#15303a',eye:'#ffbe43',light:'#ffad49'},parts);
}
