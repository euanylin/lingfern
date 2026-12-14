import { art, blade, fill, grow, idle, oval, part, shade, shine, stroke, tap, unfold, white } from './ink';
import { bodyMotion, glints, marking, pupil } from './animalInk';
import type { Part } from './work';

// Facing left in three-quarter view. The far wing and far foot tuck behind
// the breast. The larger near wing opens from the visible shoulder.
export function wyvern() {
  const parts:Part[]=[
    glints(39,25),
    part('body',[],[120,166],{
      frames:[{at:0,sx:.72,sy:.56},{at:.33,sx:.86,sy:.73},{at:.67,sx:.95,sy:.88},{at:1},{at:2,sx:1.015,sy:1.02}],
      motion:bodyMotion,
    }),
    part('tail',[
      fill('M130 107C172 97 178 152 203 137Q216 130 211 113C236 143 192 175 148 140Z','$mark'),
      fill('M133 110C169 98 175 154 206 136Q217 130 213 120C227 143 192 161 148 137Z','$scale'),
      stroke('M188 148Q204 148 211 136',white,1.5,.48),
    ],[149,128],{parent:'body',frames:[{at:0,angle:8,sx:.7,sy:.69},{at:.5,sx:.86,sy:.88},{at:1},{at:2,angle:-3,sy:1.06}],
      motion:[idle(-2.7,3890,443),tap(-6,-1,90),grow(-3)]}),
    part('spade',[
      fill('M214 123C208 115 196 118 194 101Q204 101 209 107L215 99Q221 112 214 123Z','$wing'),
      fill('M214 123Q209 112 198 104Q209 107 212 114L216 108Q218 115 214 123Z','$mark'),
      stroke('M200 105L206 108',white,1.5,.71),
    ],[214,120],{parent:'tail',frames:[{at:0,sx:.63,sy:.69},{at:.84},{at:2,sx:1.03,sy:1.05}],
      motion:[idle(5,3770,1470),tap(13,0,260)]}),
  ];
  function wingParts(i:0|1):Part[]{
    const s=i?1:-1,x=i?129:99,y=i?96:97;
    const wing='wing-'+i;
    const membrane='M-1 0C20 -28 28 -68 85 -60C66 -43 82 -31 86 -26Q63 -30 66 -6Q44 -17 38 9Q23 -2 11 12Z';
    return [part(wing,[
      fill(membrane,'$wing'),stroke(membrane,'$mark',2.2),
      shade('M5 3Q32 -6 38 -42L38 9Q23 -2 11 12Z'),
      ...(i?[]:[shade(membrane,.2)]),
      shine('M45 -47Q62 -56 80 -58Q61 -46 75 -34Q57 -39 45 -47Z'),
      stroke('M2 3Q14 -11 26 -34Q39 -68 85 -60','$scale',6.4),
      fill('M-7 -1Q8 -6 24 -36Q24 -10 14 6Q9 19 -6 10Z','$scale'),
      stroke('M-4 10Q8 18 15 5L22 -13','$mark',1.8,.77),
      stroke('M4 2Q18 -13 29 -38Q44 -62 82 -60',white,1.5,.43),
      stroke('M38 -46Q62 -29 84 -26M38 -46Q49 -21 66 -6M38 -46Q44 -24 38 9','$mark',2.5,.88),
      fill('M32 -46Q38 -50 35 -67Q51 -61 44 -49Z','$horn'),
    ],[0,0],{parent:'body',frames:[
      {at:0,x,y:i?y:105,sx:i?.6:-.8,sy:i?.57:.69,angle:i?26:-32},{at:.3,x,y:i?96:102,sx:i?.73:-.84,sy:.73,angle:s*20},
      {at:.61,x,y,sx:s*.88,sy:.85,angle:s*8},
      {at:1,x,y,sx:i?1:-.92,sy:i?.96:.86,angle:i?0:-5},
      {at:2,x,y,sx:i?1.02:-.94,sy:i?.99:.9,angle:i?-2:-4}],
      motion:[idle(-s*2.5,4390,640+i*130,{sy:.017}),tap(-s*11,0,i*38),grow(-s*4,.019,80*i)]}),
    part('wing-scales-'+i,[
      oval(36,-43,5,4,'$mark'),oval(29,-35,4,3,'$mark'),oval(23,-28,3,2.2,'$mark'),
      stroke('M17 -19L14 -15','$horn',2.5),
    ],[29,-35],{parent:wing,frames:unfold(.32,.89,9)}),
    part('wing-fin-'+i,[
      blade(40,-48,52,-69,6,'$horn',3),blade(49,-54,63,-66,6,'$horn',2),
    ],[43,-49],{parent:wing,variant:'alternate',frames:unfold(.18,.81),motion:[idle(4,2910),tap(14)]}),
    marking('wing-band-'+i,wing,[47,-36],[
      fill('M45 -44Q60 -56 74 -56Q65 -52 61 -42Q54 -45 45 -44Z','$bib',.58),
      fill('M46 -35Q55 -26 60 -16Q55 -19 52 -17Q49 -27 46 -35Z','$bib',.54),
      oval(31,-21,2.2,3,'$bib',.73),oval(27,-14,1.5,2,'$bib',.73),
    ],1.06,1.87)];
  }
  parts.push(...wingParts(0),
    part('leg-0',[
      fill('M99 105Q77 102 72 121Q69 130 80 142L75 150Q54 151 56 161Q59 164 82 163C94 163 87 155 91 148Q97 137 100 126Z','$mark'),
      fill('M84 110C65 125 80 135 84 140Q86 142 83 148Q92 145 88 138Q76 126 91 112Z','$scale',.72),
      fill('M60 157Q77 146 85 159H62Z','$scale'),
      ...[60,69,78].map(x=>fill(`M${x} 156q-5 2 -7 7q8 1 11 -3q1 -5 -4 -4Z`,'$horn',.88)),
    ],[93,118],{parent:'body'}),
    part('trunk',[
      fill('M79 70C115 60 134 77 148 103C159 117 172 142 144 150C122 158 92 151 87 131Q80 111 85 99Z','$scale'),
      shade('M88 126Q127 157 157 120Q165 146 141 151Q96 163 88 126Z'),
      fill('M84 84Q95 90 112 84C110 104 136 126 121 151C92 149 83 132 86 103Z','$bib'),
      stroke('M88 106Q100 112 116 104M87 117Q103 124 121 115M90 130Q105 137 124 127M100 142Q112 146 124 138','$horn',1.8,.82),
    ],[114,126],{parent:'body'}),
    part('leg-1',[
      fill('M145 110C117 112 116 135 132 144L129 152Q103 151 102 163Q104 168 137 166Q151 166 147 155Q145 149 154 141C172 126 160 107 145 110Z','$scale'),
      shade('M152 114C170 122 153 141 137 140Q146 144 139 154L148 157Q145 150 155 140Q172 123 152 114Z',.2),
      stroke('M145 111C121 109 113 134 132 144L129 151M131 143Q138 146 143 142M154 140Q144 150 148 157','$mark',2,.86),
      shine('M128 128Q130 112 147 115Q136 116 128 128Z',.34),
      fill('M104 158C110 148 139 146 146 156Q150 161 145 165Q137 167 102 166Q98 164 104 158Z','$mark'),
      fill('M106 159Q123 144 142 156Q146 160 141 163H105Z','$scale'),
      ...[109,121,133].map(x=>fill(`M${x} 157q-5 1 -9 9q9 1 13 -3q2 -6 -4 -6Z`,'$horn')),
    ],[148,120],{parent:'body'}),
    ...wingParts(1),
    part('neck',[stroke('M89 100Q100 105 114 98','$horn',1.25,.64)],[102,103],{parent:'body'}),
    part('head',[],[98,74],{parent:'body',frames:[
      {at:0,x:4,y:3,sx:1.18,sy:1.34,angle:-6},{at:.43,x:2,sx:1.09,sy:1.18,angle:2},{at:.75,sy:1.07,angle:-2},{at:1},{at:2,y:-1,angle:1}],
      motion:[idle(-2.2,4710,511,{y:1}),tap(-6,-2,110),grow(2,.024)]}));
  for(const [i,s] of [-1,1].entries()) {
    const x=i?106:65,y=i?42:41;
    parts.push(part('horn-'+i,[
      fill(i?'M-9 2C-1 -13 18 -12 24 -36Q29 -7 9 6Z':'M-8 4Q-9 -12 1 -30Q1 -14 9 2Z','$horn'),
      shade(i?'M-2 3Q19 -9 24 -36Q28 -8 9 6Z':'M-6 1Q-4 -16 1 -30Q1 -14 9 2Z',.2),
      stroke(i?'M7 -11L15 -5M15 -17L21 -13':'M-6 -9L2 -10',white,1.8,.65),
    ],[0,0],{parent:'head',frames:[
      {at:0,x,y:y-3,sx:.55,sy:.5},{at:.65,x,y,sx:.9,sy:.8},{at:1,x,y},{at:2,x,y,sx:1.05,sy:1.04}],
    motion:[grow(2,.018)]}),
    part('ear-'+i,[
      fill('M-5 -5Q13 -24 30 -18Q24 -9 25 -5L30 -3Q15 11 -2 7Z','$mark'),
      fill('M0 0Q16 -13 22 -14Q16 -1 20 -2Q12 4 0 5Z','$wing'),
    ],[0,0],{parent:'head',frames:[
      {at:0,x:i?120:57,y:i?64:56,sx:s*.55,sy:.68,angle:14*s},
      {at:.83,x:i?123:55,y:i?59:55,sx:i?.9:-.62,sy:i?.92:.72}],
    motion:[idle(4*s,3940+1020*i,i*1560),tap(-s*12,0,230*i)]}));
  }
  parts.push(part('mask',[
    fill('M46 60C48 38 67 28 91 30C120 32 138 51 130 77Q125 98 90 99Q66 101 48 83Q41 73 46 60Z','$scale'),
    shade('M59 85Q101 104 129 63Q134 101 82 99Z',.11),
    shine('M54 50Q67 29 94 34Q66 36 54 50Z'),
    oval(50,68,5,3,'$inner',.75),oval(111,76,8,4,'$inner',.81),
    stroke('M51 49Q56 45 62 48M90 49Q98 44 105 50','$mark',2.3),
    fill('M39 75C38 61 58 60 71 68Q76 71 88 72C111 75 92 101 72 99Q36 98 39 75Z','$bib'),
    oval(48,73,2.1,1.65,'$mark'),oval(65,74,2.65,1.9,'$mark'),
    fill('M47 80Q62 86 86 79Q72 104 47 80Z','$ink'),
    fill('M61 88Q72 84 77 88Q70 93 61 88Z','$inner'),
    fill('M51 81L57 82L56 86ZM76 81L83 80L79 86Z',white),
  ],[89,65],{parent:'head'}),pupil('eye-left','head',57,58,6.1,1),pupil('eye-right','head',96,62,9.1,1),
  part('crest',[
    blade(77,39,70,21,7,'$wing',-2),blade(78,40,91,15,9,'$wing',3),
    oval(77,43,5,3.1,'$mark'),oval(76,51,3.3,2.1,'$mark'),
  ],[78,39],{parent:'head',frames:unfold(.16,.89,9),motion:[idle(4,3170),tap(8),grow(-4)]}));
  return art('wyvern','animal',{scale:'#877db5',mark:'#534d80',wing:'#7bbfac',bib:'#f9ebca',horn:'#edba66',inner:'#f1aa90',eye:'#72bba5',ink:'#2c3042',light:'#d1ae61'},parts);
}
