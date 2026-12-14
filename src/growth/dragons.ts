import { art, blade, fill, grow, idle, oval, part, shade, shine, stroke, tap, unfold, white } from './ink';
import { bodyMotion, glints, marking, pupil } from './animalInk';
import type { Part } from './work';

const hues={scale:'#367c78',bib:'#f7dba1',mark:'#214950',ink:'#173440',wing:'#de7848',horn:'#dba955',eye:'#e59f44',light:'#f7ad68',mane:'#c35145'};

// A loong in profile has a short, foreshortened far antler and a long near
// one. Both sweep back from the brow, with the tines following the same arc.
function dragonAntler(far:boolean) {
  const x=far?51:72,y=far?47:48,scale=far?.76:1;
  const branch='M-4 3Q-4 -6 7 -14Q12 -19 10 -30Q15 -28 15 -19Q27 -25 33 -37Q36 -29 24 -19Q33 -20 39 -25Q38 -18 23 -15Q8 -12 4 3Z';
  return part(far?'antler-0':'antler-1',[
    fill(branch,'$horn'),
    shade('M0 2Q2 -12 21 -17Q32 -18 39 -25Q38 -18 23 -15Q8 -12 4 3Z',far?.24:.14),
    stroke('M0 -6Q4 -12 11 -15','$bib',1.65,.9),
  ],[0,0],{parent:'head',frames:[
    {at:0,x,y,sx:scale*.4,sy:scale*.48},{at:.45,x,y,sx:scale*.63,sy:scale*.68},
    {at:1,x,y,sx:scale,sy:scale},{at:2,x,y,sx:scale*1.06,sy:scale*1.04},
  ]});
}

function face(east:boolean){
  const output:Part[]=[
    part('head',[],[75,73],{
      parent:east?'coil':'body',
      frames:east?[{at:0,y:-4,sx:1.25,sy:1.37,angle:-7},{at:.46,y:-6,sx:1.14,sy:1.2,angle:1},{at:1,y:-7,sx:1.04,sy:1.04},{at:2,y:-8,angle:1,sx:1.05,sy:1.05}]:
        [{at:0,sx:1.29,sy:1.49,angle:-6},{at:.43,sx:1.16,sy:1.25,angle:4},{at:1,sx:1.07,sy:1.08},{at:2,y:-1,angle:1,sx:1.08,sy:1.09}],
      motion:[idle(2.4,5210,410,{y:1.07}),tap(8,-2,180),grow(2,.028)]}),
  ];
  if(east)output.push(dragonAntler(true),part('mane',[
    fill('M59 53Q64 33 83 36L80 32Q99 34 107 48L117 46Q116 57 104 61Q106 76 122 78Q108 92 87 82L95 92Q65 86 59 53Z','$mane'),
    fill('M84 45Q96 51 113 49Q103 59 94 57Q92 72 109 80Q91 79 82 61Z','$horn'),
    stroke('M93 70Q95 79 107 82M81 41Q89 40 95 44',white,1.6,.68),
  ],[80,62],{parent:'head',frames:[{at:0,sx:.54,sy:.7},{at:.88,sx:.91,sy:.92},{at:2,sx:1,sy:1.01}],motion:[idle(2,3450,421),tap(5)]}),dragonAntler(false));
  else output.push(part('horns',[
    fill('M66 51C94 47 101 28 108 19C111 37 96 57 79 62Q78 56 66 51Z','$horn'),
    shade('M76 59Q98 48 108 19Q107 48 79 62Z',.21),
    stroke('M85 45L90 52M94 37L99 42',white,1.8,.68),
    fill('M51 52Q60 41 54 24Q67 29 67 47Z','$horn'),
  ],[74,54],{parent:'head',frames:[{at:0,x:-2,y:-2,sx:.62,sy:.6},{at:.57,sx:.82,sy:.81},{at:1},{at:2,sx:1.12,sy:1.1}],motion:[grow(5)]}));
  output.push(part('face',[
    fill('M35 65C40 34 78 33 89 57Q93 65 101 70L93 73L99 81Q85 84 78 82Q62 98 31 91C12 88 11 61 35 65Z','$scale'),
    fill('M19 81Q32 86 43 81Q58 73 80 76Q70 95 43 94Q23 94 19 81Z','$bib'),
    shine('M39 58Q48 35 75 45Q50 42 39 58Z',.27),
    oval(27,72,3,2.2,'$ink'),oval(39,70,2.1,1.9,'$ink'),
    oval(71,71,6.5,3.2,east?'$mane':'$wing',.56),
    stroke('M24 81Q43 90 58 76','$mark',1.9),
    fill('M44 83Q47 93 52 80Z',white),
    stroke('M49 50Q55 46 61 48','$mark',2.1),
    ...[0,1,2].map(n=>oval(75+n*4,58+n*3,2.1-n*.3,1.7,'$mark',.62)),
  ],[64,69],{parent:'head'}),pupil('eye','head',55,62,8.9,2));
  if(east)output.push(part('whiskers',[
    stroke('M30 79C6 78 4 105 21 105Q30 105 28 99M36 79C55 77 64 95 87 100Q106 104 112 90','$horn',2.6),
    stroke('M29 77Q21 77 17 83',white,1,.68),
    fill('M42 91Q49 101 38 111C52 109 59 99 54 91L59 94L57 89Z','$mane'),
    stroke('M49 95Q52 102 46 106','$horn',1.55,.8),
  ],[41,86],{parent:'head',frames:[{at:0,sx:.57,sy:.42},{at:1},{at:2,sx:1.08,sy:1.12}],motion:[idle(2.6,3150),tap(9)]}));
  else output.push(part('ear',[
    fill('M75 54Q92 50 103 45Q101 59 81 66Z','$scale'),
    fill('M83 57L99 49Q95 58 86 60Z','$wing'),
  ],[79,59],{parent:'head',motion:[idle(4.1,3970),tap(18)]}));
  return output;
}

// Four weight-bearing legs. The far pair appears through the gap beneath
// the chest, and the near hock folds forward before the heel turns back.
function dragonLeg(index:number):Part {
  const hind=index%2===1, far=index<2;
  const x=[113,136,88,164][index];
  const color=far?'$mark':'$scale';
  const leg=hind
    ?'M-16 -7C-29 -1 -26 16 -17 23L-7 30Q-5 33 -9 38L-17 41Q-22 43 -21 49L-2 49Q4 49 3 43L6 28Q7 25 2 18C17 2 5 -15 -16 -7Z'
    :'M-5 -4C-12 2 -7 10 -8 19L-13 38Q-24 40 -22 49H-3Q3 49 1 40L5 24C5 19 14 1 6 -4Q1 -8 -5 -4Z';
  return part('leg-'+index,[
    fill(leg,color),
    shade(hind?'M-21 3Q-24 18 -6 20L2 27L-1 41L-8 39Q-4 34 -7 30L-17 23Q-27 16 -21 3Z':
      'M7 5Q2 18 -1 23L-6 41L1 43L5 24Q9 17 7 5Z',.17),
    ...(far?[]:[stroke(hind?'M-23 9Q-22 -4 -11 -7M-17 23L-8 29':'M-7 10Q-5 18 -10 28M-2 37L3 26','$mark',1.7,.8),
      stroke(hind?'M-17 1Q-10 -4 -4 0':'M-3 24L-6 34',white,1.9,.31)]),
    fill('M-17 40Q-3 36 0 42Q4 49 -4 50L-20 50Q-24 44 -17 40Z',color),
    ...[-18,-11,-4].map(n=>fill(`M${n} 44q-5 0 -7 6q5 1 9 -1q1 -3 -2 -5Z`,'$horn',far?.8:1)),
  ],[0,0],{parent:'body',frames:[{at:0,x,y:far?112:116,sx:far?.82:1}]});
}

export function drake(){
  const parts:Part[]=[
    glints(29,28),
    part('body',[],[119,166],{frames:[{at:0,sx:.7,sy:.59},{at:.54,sx:.9,sy:.86},{at:1},{at:2,sx:1.02,sy:1.025}],motion:bodyMotion}),
    part('tail',[
      fill('M143 98C176 97 178 146 201 129Q211 123 211 109C232 136 205 167 169 144Q156 135 143 135Z','$scale'),
      shade('M155 120C174 125 193 163 212 125Q208 162 169 144L152 135Z'),
      fill('M210 116C207 104 191 112 194 89Q201 96 208 96Q221 101 215 118Z','$horn'),
      fill('M212 112Q206 102 200 101Q208 107 207 100Q216 104 212 112Z','$wing'),
      stroke('M197 97Q198 102 204 104',white,1.45,.77),
    ],[152,116],{parent:'body',frames:[{at:0,sx:.72,sy:.8,angle:7},{at:1},{at:2,angle:-3,sy:1.04}],
      motion:[idle(4,4370,730),tap(-13,-1,50),grow(-4)]}),
    dragonLeg(0),dragonLeg(1),
    part('trunk',[
      fill('M62 68Q94 49 114 85Q119 94 134 92C158 86 176 103 165 125Q159 137 149 137C131 135 121 147 98 140Q78 137 78 112Q80 90 62 68Z','$scale'),
      fill('M67 75C89 83 92 96 95 106Q100 130 137 137Q106 150 87 134Q75 125 78 109Q78 90 67 75Z','$bib'),
      stroke('M78 101Q86 105 94 102M79 112Q90 116 98 112M100 125Q106 129 114 128','$mark',1.65,.56),
      shade('M115 129Q147 138 162 112Q160 139 141 137L120 141Z',.13),
    ],[118,111],{parent:'body'}),
    dragonLeg(2),dragonLeg(3),
    part('neck',[stroke('M76 92Q84 97 93 93','$mark',1.45,.5)],[88,100],{parent:'body'}),
  ];
  for(const [i,x] of [105,113].entries()){
    // The last web scallops back to the elbow. Carry the leading spar all
    // the way into the shoulder with the same pivot as the membrane.
    const membrane='M5 -5C10 -41 21 -65 53 -83Q51 -69 85 -59Q67 -47 78 -28Q52 -41 54 -9C42 -23 30 -21 21 -12Q13 -4 5 -5Z';
    const wing=part('wing-'+i,[
      fill(membrane,i?'$wing':'$mark'),shade(membrane,i?.08:.22),
      shine('M14 -30Q20 -61 49 -77L31 -45Z',.32),
      stroke('M53 -83Q51 -69 85 -59M53 -80Q58 -49 78 -28M52 -80Q45 -37 54 -9','$scale',3.5),
      fill('M51 -81C40 -59 27 -36 18 -14L9 -5Q20 -38 51 -81Z','$scale'),
      fill('M-12 -3C2 -11 -7 -61 51 -85Q58 -88 55 -78C30 -65 19 -46 15 -23Q13 -12 24 -15Q15 3 3 4Q-6 6 -12 -3Z','$scale'),
      shade('M-7 1Q8 5 18 -10Q15 -2 7 3Q-1 8 -7 1Z',.25),
      stroke('M-7 -7C1 -12 -2 -60 50 -83','$mark',2.3,.9),
      stroke('M1 -10Q7 -17 8 -30M22 -58Q31 -69 42 -74',white,1.9,.38),
      stroke('M-5 0Q4 5 12 -3','$mark',1.45,.66),
    ],[0,0],{parent:'body',frames:[{at:0,x,y:101,sx:.52,sy:.61,angle:i?2:-13},{at:.43,x,y:101,sx:i?.77:.62,sy:i?.82:.72,angle:i?7:-14},
      {at:1,x,y:101,sx:i?1:.78,sy:i?.9:.78,angle:i?6:-13},{at:2,x,y:101,sx:i?1.025:.8,sy:i?.94:.8,angle:i?4:-14}],
      motion:[idle(i?2.6:2.2,4760,420*i),tap(i?-8:-6,0,i*55),grow(-3,.025)]});
    // Fold the far wing behind the trunk, never across the neck.
    if(i)parts.push(wing);else parts.splice(2,0,wing);
    parts.push(part('ridges-'+i,[blade(14,-46,62,-87,8,'$horn',4),blade(21,-36,71,-68,7,'$horn',-4)],[15,-40],
      {parent:'wing-'+i,variant:'alternate',motion:[idle(2.1),tap(-7)]}));
  }
  parts.push(...face(false),
    marking('wing-amber','wing-1',[47,-36],[
      fill('M29 -20Q36 -36 46 -58Q41 -37 44 -21Q37 -24 29 -20Z','$horn',.65),
      fill('M57 -55Q60 -46 66 -36L58 -37Z','$horn',.72),
    ],1.08,1.86),
    marking('horn-bands','horns',[92,43],[stroke('M79 48L83 55M100 32L104 36','$bib',2,.93)],1.25,2));
  for(const [i,x] of [102,111,120].entries())parts.push(part('scales-'+i,[
    stroke(`M${x} ${109+i*4}q4 7 8 0m-8 7q4 7 8 0`,'$mark',1.9,.65),
  ],[x+4,117+i*4],{parent:'body',frames:unfold(.18+i*.17,.56+i*.19)}));
  return art('dragon','animal',hues,parts);
}

function loongLeg(i:number):Part {
  const far=i>=2, hind=i%2===1;
  const [x,y]=[[98,111],[178,96],[85,100],[180,104]][i];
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
    {at:0,x,y,angle:far?(hind?-33:24):hind?12:-10,sx:.62,sy:.59},
    {at:.6,x,y,angle:far?(hind?-34:18):hind?6:-7,sx:far?.74:.86,sy:far?.75:.85},
    {at:1,x,y,angle:far?(hind?-36:15):hind?4:-6,sx:far?.86:1,sy:far?.99:1},
  ],motion:[idle(hind?-2.6:3,4410+i*250,320*i),tap(far?-7:9,0,i*80),grow(hind?3:-4,.025)]});
}

export function easternDragon(){
  // The chest dips, then the back rises and narrows into one upturned tail.
  // All four limb roots stay in the two broad sections of the spine.
  const spine='M62 54C102 43 97 100 113 94C128 89 126 31 160 32C201 32 183 103 200 110C214 116 223 91 211 65C240 93 218 143 190 125C164 109 177 62 160 62C144 62 147 126 111 130C70 135 79 86 57 79Z';
  const parts:Part[]=[
    glints(36,25),
    part('coil',[],[124,156],{frames:[{at:0,sx:.66,sy:.61},{at:.38,sx:.8,sy:.77},{at:.8,sx:.95,sy:.93},{at:1},{at:2,sy:1.02}],
      motion:[idle(-1.1,6390,240,{sx:.009,sy:.018,y:1.6}),tap(2,-4,0,{sy:.019}),grow(-1.5,.023)]}),
    loongLeg(2),loongLeg(3),
    part('ridge',[
      fill('M108 101Q124 97 119 77L127 81Q128 66 122 55L134 59Q139 43 137 30L147 38Q151 27 165 19L163 31Q177 23 187 24L180 36Q189 36 197 40L188 47Q196 49 201 57L192 59Q199 67 201 75L181 71Q155 4 127 105Z','$mane'),
      fill('M131 65Q145 27 160 27L157 36Q164 30 178 30L174 37Q186 39 190 43L177 47Z','$horn',.85),
    ],[159,54],{parent:'coil',frames:[{at:0,sy:.71},{at:1},{at:2,sy:1.08}],motion:[idle(1.2,4010),tap(2)]}),
    part('spine',[
      fill(spine,'$scale'),stroke(spine,'$mark',1.8),
      fill('M62 73C92 73 80 127 110 121C140 115 134 56 156 54C185 50 172 102 194 118Q211 131 222 99C217 123 204 133 190 124C165 107 177 61 160 61C143 61 146 125 111 129C72 134 79 87 62 78Z','$bib'),
      shade('M101 103Q118 118 131 79C125 117 107 121 101 103M171 43C191 53 181 96 199 114C173 95 189 63 171 43Z',.14),
      stroke('M128 80C134 59 138 36 161 37Q171 38 177 45M197 115Q212 123 219 101',white,2,.42),
      stroke('M82 105L88 102M95 119L91 125M106 122L106 129M118 118L122 125M128 106L135 111M134 93L140 97M139 80L145 83M145 65L150 69M155 55L157 61M167 57L164 62M174 69L170 71M178 83L174 85','$horn',1.45,.86),
    ],[125,155],{parent:'coil'}),
    part('tail',[
      fill('M212 79C211 63 191 59 202 36Q204 46 211 48Q207 31 222 20Q217 38 224 44L231 36Q235 60 218 78Z','$mane'),
      fill('M215 73Q213 60 205 50L216 56Q211 46 218 36Q220 55 226 52Q224 65 215 73Z','$horn'),
      stroke('M214 64L212 59M224 54L221 60',white,1.35,.66),
    ],[215,73],{parent:'coil',frames:[{at:0,sx:.58,sy:.57},{at:.91},{at:2,sy:1.06}],motion:[idle(-4,3720),tap(7),grow(-3)]}),
    loongLeg(0),loongLeg(1),
    part('scales',[
      stroke('M137 61q3 6 8 2m-5 -9q3 6 8 2m-3 -9q2 6 7 4m1 -8q1 6 6 5m2 -7q-1 6 5 7m4 1q-2 5 4 7','$mark',1.45,.63),
      stroke('M105 111q4 7 9 1m0 -3q6 4 9 -3m-2 -2q6 1 7 -5','$mark',1.5,.65),
    ],[159,62],{parent:'coil',frames:[{at:.12,opacity:0},{at:.9}]}),
    ...face(true),
    part('neck',[stroke('M88 85Q92 90 101 86','$horn',1.7)],[93,87],{parent:'coil'}),
    marking('gold-scales','coil',[157,49],[
      stroke('M146 47q2 5 6 4m10 -10q-1 5 4 7M112 110q3 3 7 0','$horn',2.1),
    ],1.04,1.8),
    marking('tassel','tail',[217,53],[fill('M216 59Q217 50 215 49Q223 55 216 64Z','$bib')],1.25,2),
    part('bead',[oval(34,147,9,9,'$horn'),oval(31,144,3,3,white),stroke('M22 150Q34 165 45 150','$horn',1.6,.57)],
      [34,147],{variant:'alternate',motion:[idle(3,4270,740,{y:5}),tap(7,-10)]}),
  ];
  return art('long','animal',{...hues,scale:'#468e86',horn:'#df9b43',mane:'#ce6250'},parts);
}
