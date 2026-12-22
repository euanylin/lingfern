import { art, extend, fill, grow, idle, oval, part, shade, shine, stroke, tap, white } from './ink';
import { glints, marking, muzzle, watchful } from './animalInk';
import type { Frame, Part } from './work';

const colors={
  scale:'#4b79ac',mark:'#213858',wing:'#40bbbc',bib:'#fff0d5',horn:'#efb264',
  inner:'#d77368',eye:'#ffc34d',ink:'#12243c',light:'#dfa849',
};

// Shoulder at (0,0), elbow at (25,-14), wrist at (48,-77). The near
// sail sweeps back past the hip. The foreshortened far sail sits higher.
function wing(near:boolean):Part[]{
  const side=near?1:0,id='wing-'+side;
  const pose=(at:number,angle:number,sx:number,sy:number):Frame=>({
    at,x:near?96:104,y:near?94:96,angle,sx,sy,
  });
  const frames=near?[
    pose(0,16,.45,.36),pose(.2,13,.54,.48),pose(.4,10,.7,.71),pose(.6,1,.85,.9),
    pose(.8,9,.94,.94),pose(1,6,1,1),pose(1.25,7,1.02,1.03),
    pose(1.5,5,1.07,1.14),pose(1.75,7,1.08,1.14),pose(2,5,1.08,1.15),
  ]:[
    pose(0,-5,.33,.46),pose(.2,-8,.39,.63),pose(.4,-11,.49,.83),pose(.6,-14,.55,1),
    pose(.8,-11,.61,1.04),pose(1,-13,.63,1.08),pose(1.25,-13,.65,1.1),
    pose(1.5,-13,.67,1.15),pose(1.75,-13,.68,1.15),pose(2,-13,.69,1.16),
  ];
  const outline='M-7 0C-6 -14 11 -9 18 -21C28 -39 22 -72 45 -81C56 -88 102 -89 148 -46C128 -51 114 -31 112 -4C100 -20 82 -13 76 8Q55 -6 40 12Q31 4 13 9Q-6 14 -7 0Z';
  const sail=part(id,[
    fill(outline,'$mark'),
    fill('M46 -74C71 -85 110 -71 138 -50C117 -48 111 -29 109 -13Q88 -26 75 1Q54 -10 41 8L24 -2Z','$wing'),
    shade('M46 -74Q77 -52 75 1Q54 -10 41 8L24 -2ZM46 -74C70 -77 117 -68 138 -50Q90 -68 46 -74Z',.29),
    shine('M52 -73C86 -66 110 -54 126 -49Q112 -40 109 -21Q90 -59 52 -73Z',.29),
    shine('M53 -70Q97 -43 101 -24Q89 -26 81 -15Q78 -47 53 -70Z',.19),
    shade('M47 -72Q72 -36 65 -9Q49 -14 43 -2L31 -4Z',.14),
    fill('M46 -77Q103 -59 112 -5Q100 -55 46 -73Q79 -50 76 6Q74 -44 46 -72Q58 -31 40 10Q53 -42 42 -74Z','$mark'),
    stroke('M57 -67Q91 -49 102 -29M53 -64Q69 -44 70 -25M42 -49Q43 -31 39 -19',white,1.4,.62),
    shine('M69 -69Q118 -60 136 -50Q113 -47 111 -31Q114 -47 124 -50Q91 -63 69 -69Z',.41),
    // The forearm flares at the wrist and covers the base of each spar.
    fill('M-4 -2C-2 -14 16 -6 22 -24C30 -48 26 -73 48 -78Q85 -90 136 -54C103 -71 70 -78 52 -70C40 -58 48 -9 20 1Q5 12 -4 -2Z','$scale'),
    shade('M48 -70Q41 -57 42 -39Q41 -21 30 -9L14 0Q26 -13 30 -25Q35 -64 48 -70Z',.31),
    fill('M0 -8Q22 -6 27 -28Q33 -71 48 -78Q38 -68 34 -37Q29 -7 15 -5L4 -2Z','$wing'),
    shine('M29 -37C32 -53 30 -69 47 -77Q70 -87 109 -69Q71 -81 53 -75Q37 -72 29 -37Z',.65),
    fill('M39 -70Q39 -84 56 -88Q48 -82 48 -75L43 -72Z','$horn'),
    stroke('M45 -76Q47 -82 53 -86','$bib',1.4,.86),
    ...(near?[]:[shade(outline,.36)]),
  ],[0,0],{parent:'body',frames,motion:[
    idle(near?1.85:1.2,4960,near?520:860,{sy:.009}),
    tap(near?-11:4,0,near?148:72,{sx:near?.045:.055,sy:near?.014:.042,ms:near?804:657}),
    grow(near?-2:1,.018,near?215:150),
  ]});
  const band=marking('wing-band-'+side,id,[87,-41],[
    fill('M117 -43Q110 -37 108 -25L105 -36Q110 -36 117 -43ZM95 -29Q86 -30 80 -19L80 -29Q84 -26 95 -29ZM67 -23Q63 -17 63 -12Q59 -17 52 -16Q61 -20 67 -23Z','$bib',.82),
    oval(86,-35,1.76,2.2,'$bib',.94),oval(82,-40,1.17,1.35,'$bib',.82),
    oval(108,-42,1.41,1.6,'$bib',.94),oval(60,-25,1.36,1.42,'$bib',.81),
  ],.35,.91);
  // Keep the legacy elbow ID for the spur on the leading edge.
  const hook=part('elbow-'+side,[
    fill('M40 -74C39 -84 47 -96 64 -98Q53 -92 52 -78Z','$mark'),
    fill('M42 -76Q43 -91 63 -97Q51 -88 50 -79Z','$horn'),
    shine('M43 -78Q44 -90 62 -97Q50 -90 47 -81Z',.58),
  ],[46,-78],{parent:id,frames:extend(1,-14),motion:[tap(6,0,200)]});
  const streamer=part('trailing-'+side,[
    fill('M78 -6Q91 -26 108 -14Q107 -21 114 -29C107 -11 109 1 115 15C105 -6 89 -9 76 4Z','$mark'),
    fill('M83 -8Q95 -20 106 -13Q106 -6 109 2Q99 -11 83 -8Z','$wing'),
    stroke('M96 -12Q100 -11 104 -8','$bib',1.4),
  ],[103,-13],{parent:id,frames:extend(4,-15),motion:[idle(2.6),tap(-9,0,244)]});
  return [sail,band,hook,streamer];
}

// The far foot steps forward from the same pelvis. Keep the bottom
// edge of the talons on the two planes used for ground contact.
function leg(near:boolean):Part{
  const y=near?114:111,sole=near?53:51;
  const coat=near?'$scale':'$mark';
  const x=near?150:98;
  const stance=(at:number,spread:number,sx:number):Frame=>({at,x:x+(near?spread:-spread),y,sx});
  return part(near?'leg-1':'leg-0',[
    ...(near?[
      fill('M-24 -13C-11 -26 13 -22 14 -9Q16 3 -4 13Q-4 19 11 21L15 18Q16 27 9 33Q3 40 1 47L-15 47Q-13 42 -7 33C-34 27 -43 9 -24 -13Z','$mark'),
      fill('M-26 -6Q-11 -25 9 -13C18 1 -14 8 -7 17Q-3 23 10 25Q4 34 -3 31Q-37 26 -26 -6Z',coat),
      shade('M11 -9C15 3 -10 9 -9 13Q-13 20 -2 24Q-29 21 -27 4Q-22 16 -12 6Z',.24),
      shine('M-24 18Q-35 -9 -5 -15Q-29 -8 -24 18Z',.33),
      fill('M-21 2Q-14 -6 -2 -7Q-8 -2 -21 2ZM-17 6Q-10 1 -5 2Q-10 6 -17 6Z','$wing',.85),
      stroke('M-25 18Q-18 27 -4 28','$bib',1.9,.68),
    ]:[
      fill('M14 -16L44 0Q35 9 7 16Q5 20 10 26L10 31Q5 35 3 38L0 47L-14 46L-8 35C-29 25 -15 3 14 -16Z',coat),
      fill('M10 -5L25 5Q4 11 1 19Q-3 24 5 29Q-22 32 -11 15Z','$scale',.6),
      shade('M-14 24L14 10Q-2 17 7 28Q-4 37 -14 24Z',.37),
    ]),
    fill('M-7 35Q3 34 8 29L-4 45L-13 45Z','$scale',near?1:.46),
    stroke('M-4 33Q0 35 3 34M-6 37Q-4 39 0 38','$bib',1.34,near?.72:.38),
    fill(`M-6 ${sole-12}Q-1 ${sole-12} 1 ${sole-9}Q4 ${sole-8} 8 ${sole-11}Q7 ${sole-6} 3 ${sole-4}Q3 ${sole} -6 ${sole}L-27 ${sole}Q-24 ${sole-11} -15 ${sole-10}Z`,'$mark'),
    fill(`M-5 ${sole-12}Q2 ${sole-8} -3 ${sole-3}L-23 ${sole-3}Q-20 ${sole-11} -14 ${sole-8}Z`,coat),
    ...[-25,-17,-9].map((n,i)=>fill(`M${n-3} ${sole}q2 -7 8 -7q2 0 2 4q-6 0 -10 3Z`,near?'$horn':'$bib',i===2?1:.89)),
    stroke(`M-18 ${sole-6}q1 -4 4 -4M-10 ${sole-6}q1 -4 4 -4`,'$mark',1.45),
  ],[0,0],{parent:'body',frames:[stance(0,-3,1.04),stance(.4,-1,1.02),stance(1,0,1),stance(2,1,1.08)]});
}

function tail():Part[]{
  return [
    part('tail',[
      fill('M121 88C159 79 174 130 205 130Q223 130 236 110C234 134 216 149 191 145C163 141 143 112 124 126Z','$mark'),
      fill('M130 91C165 95 173 130 203 132Q222 134 233 118C221 152 189 146 164 125Q146 110 131 112Z','$scale'),
      fill('M150 111C172 119 194 163 228 125C204 160 178 132 150 117Z','$bib'),
      shine('M154 101C182 120 196 149 229 124Q202 147 154 101Z',.3),
      fill('M148 98C158 100 165 109 177 104Q175 110 170 111Q177 117 189 115L184 120Q193 126 202 124L198 129C174 124 161 108 148 98Z','$wing'),
      stroke('M165 110L169 112M173 119L178 121M185 128L189 129','$bib',1.6,.8),
      fill('M215 133C226 123 223 114 241 103Q237 110 236 119Q231 130 215 133Z','$mark'),
      fill('M221 130Q229 115 238 107Q234 123 221 130Z','$wing'),
    ],[143,106],{parent:'body',frames:[
      {at:0,sx:.64,sy:.8,angle:8},{at:.4,sx:.83,sy:.97,angle:4},{at:.8,sx:.96,angle:-3},{at:1},
      {at:1.5,sx:1.02,angle:3},{at:1.75,sx:1.09,sy:1.07,angle:0},{at:2,sx:1.09,sy:1.08,angle:1},
    ],motion:[idle(-3,4370,815),tap(-8,0,196,{ms:792}),grow(2,.01,95)]}),
    part('tail-fin',[
      fill('M222 131C229 112 225 102 245 84Q238 96 241 110Q249 108 255 100C254 112 244 130 222 131Z','$mark'),
      fill('M226 127Q231 98 242 92Q235 107 238 115L252 105Q246 122 226 127Z','$wing'),
      fill('M226 128Q237 118 248 113Q238 124 226 128Z','$horn'),
      stroke('M229 122Q230 112 235 106','$bib',1.6),
    ],[227,126],{parent:'tail',frames:extend(3,-17),motion:[idle(3,3910),tap(8,0,288)]}),
  ];
}

function face():Part[]{
  return [
    part('head',[],[59,52],{parent:'neck',frames:[
      {at:0,sx:1.33,sy:1.93,angle:10},{at:.2,sx:1.24,sy:1.695,angle:7},
      {at:.4,sx:1.16,sy:1.45,angle:11},{at:.6,sx:1.1,sy:1.3,angle:6},
      {at:.8,sx:1.06,sy:1.17,angle:13},{at:1,sx:1.05,sy:1.08,angle:8},{at:2,sx:1.05,sy:1.06,angle:8},
    ],motion:[idle(-2.1,4940,690),tap(4,0,205,{ms:630}),grow(2,.018)]}),
    part('horn',[
      fill('M35 30C47 14 63 22 77 1Q76 13 65 22Q83 19 95 5C94 23 73 33 58 39Z','$mark'),
      fill('M39 30Q46 21 59 18Q67 15 74 7Q71 17 54 27Z','$horn'),
      shade('M39 30Q46 21 59 18Q67 15 74 7Q71 17 54 27Z',.28),
      fill('M48 29C61 21 80 26 93 10Q85 30 58 34Z','$horn'),
      shine('M56 26Q81 23 92 11Q85 24 56 29Z',.7),
      stroke('M66 25L70 31M75 23L78 28','$mark',1.4,.56),
      fill('M46 25Q53 22 61 22L58 25L66 31Q56 29 46 25Z','$scale'),
    ],[53,29],{parent:'head',frames:[
      {at:0,sx:.39,sy:.56,angle:-24,y:-1},{at:.2,sx:.49,sy:.66,angle:-16},{at:.6,sx:.78,sy:.8},{at:1},
      {at:1.5,sx:1.04,sy:1.04},{at:1.75,sx:1.05,sy:1.12},{at:2,sx:1.12,sy:1.27,angle:-4},
    ],motion:[grow(-2,.02)]}),
    part('jaw',[
      // The hinge stays in shadow while the jaw opens. Its upper edge
      // tucks under the cheek when the mouth is closed.
      muzzle('M28 57L28 46L54 46L54 61L31 63Z','M24 58L24 46L54 46L54 61L28 63Z','$ink'),
      {...muzzle('M31 57L31 48L48 48L48 58L32 60Z','M27 57L27 49L48 49L48 58L27 60Z','$inner'),opacity:.64},
      muzzle('M21 55Q37 53 55 52L55 62Q40 73 25 66Q19 64 21 55Z',
        'M8 55Q29 53 55 52L55 62Q35 74 13 65Q6 61 8 55Z','$ink'),
      muzzle('M23 59Q35 50 48 60Q32 68 23 59Z','M12 59Q23 49 48 60Q27 65 12 59Z','$inner'),
      muzzle('M23 59Q35 64 52 54L51 62Q32 71 23 59Z','M9 59Q28 64 52 54L51 62Q26 72 9 59Z','$bib'),
    ],[51,56],{parent:'head',frames:[{at:0},{at:.2,angle:-15},{at:.4},{at:.6,angle:-6},{at:.8}],
      motion:[tap(-15,0,195,{ms:506})]}),
    part('mask',[
      muzzle('M18 55Q16 48 23 46C24 17 59 12 71 34Q80 53 64 66Q54 71 45 58Q17 67 18 55Z',
        'M4 55Q-1 43 18 43C31 40 29 8 71 31Q80 53 64 66Q54 71 45 58Q4 66 4 55Z','$mark'),
      muzzle('M20 54Q19 50 25 49C28 20 58 17 69 35Q75 52 59 62L48 54Q20 62 20 54Z',
        'M6 54Q3 45 19 46C34 41 30 13 69 34Q75 52 59 62L48 54Q6 62 6 54Z','$scale'),
      muzzle('M24 50Q27 23 48 25L42 29Q29 35 24 50Z',
        'M14 46Q23 47 36 31L43 29Q26 49 14 46Z','$wing'),
      muzzle('M20 55Q30 61 43 55Q56 53 68 43Q62 70 45 57Q22 65 20 55Z',
        'M6 55Q19 62 43 55Q56 53 68 43Q62 70 45 57Q11 65 6 55Z','$bib'),
      {...muzzle('M27 59Q27 62 30 63L32 59','M16 59Q16 62 19 63L22 59',white),stroke:'$mark',width:.86},
      fill('M30 46Q34 30 68 31Q55 33 55 43Q49 57 34 50Z','$mark'),
      fill('M29 44Q32 27 59 29Q43 30 40 36Z','$wing'),
      shine('M31 35Q41 21 56 26L46 26Q37 28 31 35Z',.46),
      stroke('M36 36Q41 32 49 31','$bib',1.7,.87),
      shine('M23 48Q26 42 30 42L28 46L32 44Z',.43),
      oval(32,53,2.6,1.35,'$inner',.79),oval(37,53,.96,.86,'$bib',.93),
      shade('M61 37L69 40L54 52L49 51Q57 46 61 37Z',.25),
    ],[50,43],{parent:'head'}),
    part('snout',[
      fill('M10 54Q10 50 15 51L14 54Q10 56 10 54Z','$ink'),
      stroke('M8 50Q11 47 16 48',white,1.35,.74),
    ],[13,53],{parent:'head',frames:[{at:.11,x:11,y:0,sx:.68},{at:.87}]}),
    {...watchful('eye','head',43,43,8.8,-1,-8,1),frames:[
      {at:0,sx:1.04,sy:1.24},{at:.4,sy:1.11,angle:-3},{at:1,sy:.89,angle:-9},{at:2,sy:.85,angle:-10},
    ]},
    part('ear-fan',[
      fill('M54 36Q70 26 93 29Q84 43 67 46Q78 48 86 44Q74 58 55 54Q63 47 54 36Z','$mark'),
      fill('M55 37Q71 29 89 30Q75 44 56 44Q61 40 55 37Z','$wing'),
      fill('M58 40Q67 33 81 33Q70 40 58 40Z','$inner'),
      fill('M54 51L61 44Q68 49 80 47Q67 55 54 51Z','$wing'),
      stroke('M57 42Q68 41 75 37M56 50L65 49','$bib',1.6,.85),
    ],[56,41],{parent:'head',frames:[
      {at:0,sx:.62,sy:.78,angle:-21},{at:.43,sx:.76,sy:.93,angle:-4},{at:1},
      {at:1.25,sx:1.09,sy:1.11,angle:-5},{at:2,sx:1.11,sy:1.15,angle:-7},
    ],motion:[idle(2.3,3850,350),tap(-14,0,36,{ms:540})]}),
    part('crown',[
      fill('M38 29Q45 20 55 20Q51 29 38 29Z','$wing'),
      stroke('M40 28L50 23','$bib',1.5),
    ],[38,29],{parent:'head',variant:'alternate',motion:[tap(-8)]}),
  ];
}

export function wyvern(){
  const parts:Part[]=[
    glints(6,-4),
    part('body',[],[120,167],{
      frames:[{at:0,sx:.6,sy:.56},{at:.2,sx:.68,sy:.66},{at:.4,sx:.79,sy:.75},
        {at:.6,sx:.86,sy:.83},{at:.8,sx:.94,sy:.93},{at:1},{at:2,sx:1.012,sy:1.021}],
      motion:[idle(0,4960,0,{sy:.014}),tap(0,0,0,{sy:-.078,ms:473}),grow(0,.016)],
    }),
    ...tail(),leg(false),...wing(false),
    part('trunk',[
      fill('M74 89C87 74 103 85 120 85Q143 80 158 99Q167 122 141 129C118 129 104 133 88 125Q65 117 74 89Z','$mark'),
      fill('M76 87C87 83 98 89 128 86Q148 85 158 104Q154 130 132 126Q104 130 87 121Q72 115 76 87Z','$scale'),
      shade('M80 107Q114 116 153 93Q128 106 131 125Q85 128 80 107Z',.32),
    ],[112,102],{parent:'body'}),
    part('neck',[
      fill('M40 58Q54 42 68 43C82 56 73 71 109 87L139 120C113 145 58 142 56 103C55 84 62 76 40 58Z','$mark'),
      fill('M47 57Q60 46 68 47C79 57 73 78 105 87L136 110Q132 122 115 128C87 141 55 124 59 97Q64 68 47 57Z','$scale'),
      fill('M44 57Q57 49 63 59C80 81 53 110 121 125C84 145 54 124 59 94Q63 69 44 57Z','$bib'),
      stroke('M59 73Q63 73 66 71M61 82Q66 82 68 79M60 91Q65 92 69 89M59 101Q65 103 71 100M61 111Q69 114 77 108M68 121Q78 123 84 115M81 129Q91 129 96 121M97 132Q107 130 109 124','$scale',1.43,.61),
      shade('M46 61Q62 49 69 47Q76 57 77 63Q68 67 61 72L57 70Z',.33),
      fill('M68 57Q79 62 90 56Q86 65 74 65Q83 70 97 65Q88 77 72 71Q83 80 100 76Q89 87 75 76Z','$wing'),
      fill('M72 80Q76 84 85 84Q77 89 72 80ZM73 88Q77 92 84 92Q77 96 73 88ZM75 97L82 100Q77 103 75 97Z','$wing',.85),
      stroke('M71 59Q77 62 86 59M77 68Q84 70 91 68','$bib',1.3,.8),
      shine('M66 76C72 108 61 116 111 126Q77 112 73 94Q71 80 66 76Z',.19),
      shade('M87 90Q89 109 119 114Q118 121 112 123Q81 111 87 90Z',.21),
    ],[86,103],{parent:'body',frames:[
      {at:0,sx:1.1,sy:.66,angle:-6},{at:.2,sx:1.08,sy:.74,angle:-3},{at:.4,sx:1.05,sy:.81,angle:-11,x:-2},
      {at:.6,sx:1.03,sy:.89,angle:-9,x:-2},{at:.8,sy:.96,angle:-14,x:-3},{at:1,angle:-11,x:-3},{at:1.25,sy:1.06,angle:-10,x:-3},
      {at:1.5,sy:1.06,angle:-11,x:-3},{at:1.75,sy:1.09,angle:-13,x:-3},{at:2,sy:1.11,angle:-12,x:-3},
    ],motion:[idle(1.45,4960,260),tap(3,0,115,{x:-3.6,ms:681}),{...grow(1.4,.014,95),x:-3}]}),
    leg(true),...face(),...wing(true),
    // Short coverts ride the chest while the forelimb pivots behind them.
    part('shoulder',[
      fill('M85 87Q96 94 108 87Q106 91 100 93Q109 93 114 89Q109 102 94 100Z','$mark'),
      fill('M85 86Q96 93 108 87Q104 93 96 94L109 93Q95 107 85 86Z','$scale'),
      fill('M87 88Q96 93 103 90Q94 98 87 88Z','$wing'),
      stroke('M97 96L101 95','$bib',1.3,.81),
    ],[92,94],{parent:'body',frames:[{at:0,sx:.53,sy:.5,x:3},{at:1}],motion:[idle(1.5,4960,600),tap(-7,0,105)]}),
  ];
  return art('wyvern','animal',colors,parts);
}
