import { art, extend, fill, grow, idle, oval, part, shade, shine, stroke, tap, unfold, white } from './ink';
import { glints, marking, muzzle, watchful } from './animalInk';
import type { Frame, Ink, Part } from './work';

const hues={scale:'#226163',bib:'#f4cf87',mark:'#163543',ink:'#112132',wing:'#da6037',horn:'#df9d4d',eye:'#ffb844',light:'#f7ad68'};

function face():Part[]{
  return [
    part('neck',[
      fill('M68 67L77 52L100 58L92 69L110 72L98 82L113 87L95 97Z','$mark'),
      fill('M74 55L95 52L87 65L101 69L92 78L106 83L95 91L100 98Z','$wing'),
      fill('M49 84C72 62 71 53 81 59Q90 84 114 93L108 130Q75 139 69 111Q65 93 49 84Z','$scale'),
      fill('M48 83Q62 76 73 78Q74 96 95 112Q109 126 121 131L109 138Q84 140 72 119Q67 93 48 83Z','$bib'),
      stroke('M62 93L77 89M67 103L81 98M70 112L87 105M75 122L95 113M84 131L104 120','$scale',2.1,.71),
      shade('M58 88L72 65L88 73Q77 91 64 94Z',.36),
      stroke('M84 83L91 88M90 93L95 96',white,1.6,.26),
    ],[97,115],{parent:'body',frames:[{at:0,angle:-13,sy:.85,sx:.95},{at:.2,angle:-12,sy:.89},{at:.4,angle:-10,sy:.98},
      {at:.6,angle:-3},{at:.8,angle:1,sy:1.05},{at:1,angle:3,sy:1.12},{at:2,angle:1.5,sy:1.12}],
      motion:[idle(1.3,5010,440),tap(2,0,40),grow(1,.019)]}),
    part('breastplates',[
      fill('M66 97Q73 99 83 94Q80 103 68 107Q78 111 89 101Q87 113 72 118Q88 122 96 111L114 128L102 140L83 135Q69 124 66 97Z','$horn'),
      fill('M64 98Q74 101 81 96Q80 102 68 107ZM67 109Q82 110 88 103Q87 113 73 119ZM72 121Q88 119 93 114Q91 126 82 131ZM83 132Q100 128 106 121L114 131L103 139Z','$bib'),
      stroke('M69 103L77 102M74 115L83 113M81 125L88 124M92 134L99 133',white,1.8,.67),
    ],[86,110],{parent:'neck',frames:extend(3,11),motion:[tap(2)]}),
    part('head',[],[69,71],{parent:'neck',frames:[
      {at:0,sx:1.15,sy:1.57,angle:9},{at:.2,sx:1.11,sy:1.39,angle:10},
      {at:.5,sx:1.05,sy:1.07,angle:9},{at:1,sy:.97,angle:4},{at:2,sx:1.025,sy:.97,angle:2}],
      motion:[idle(1.7,5140,930),tap(1.9,0,202),grow(1,.014)]}),
    part('horns',[
      fill('M45 46Q51 37 49 19Q65 34 61 45ZM59 47C85 40 82 28 94 14Q89 42 75 51Z','$horn'),
      shade('M45 46Q51 37 49 19L56 40L54 46ZM66 46Q86 35 94 14Q88 43 75 51Z',.31),
      stroke('M53 30L57 40M72 43Q84 36 87 30',white,1.94,.59),
    ],[61,45],{parent:'head',frames:[{at:0,sx:.32,sy:.16},{at:.2,sx:.56,sy:.38},
      {at:.7,sx:.9,sy:.72},{at:1,sx:.96,sy:.95},{at:1.25,sx:1.085,sy:1.32},{at:2,sx:1.13,sy:1.36}],
      motion:[grow(-2,.026)]}),
    marking('horn-bands','horns',[81,36],[stroke('M79 35L84 39M82 32L86 36M50 33L55 31','$bib',2,.83)],.39,.94),
    part('cheek',[
      fill('M45 52C49 34 75 33 84 50L95 47Q93 56 86 61Q91 75 67 83Q49 93 33 83Z','$mark'),
      fill('M30 68C32 42 48 35 62 38Q83 38 84 58Q83 74 66 78L39 81Q29 77 30 68Z','$scale'),
      shade('M60 73Q79 64 81 47Q90 71 64 79Z',.34),
      shine('M34 60Q36 40 57 38Q46 41 45 49L43 47Z',.35),
      fill('M65 61Q71 46 99 45Q89 52 85 59L98 59Q90 70 73 71L84 73Q77 80 62 76Z','$mark'),
      fill('M68 63Q76 51 93 48L82 60L94 61Q79 72 74 67L79 73L66 71Z','$wing'),
      stroke('M69 66L83 55M70 68L84 64','$horn',1.9),
      muzzle('M25 61Q31 55 47 57L62 71Q50 89 29 84Q20 77 25 61Z',
        'M13 63Q18 57 43 54L64 70Q48 89 18 83Q10 78 13 60Z','$mark'),
      muzzle('M24 61Q31 53 43 55L66 70Q53 83 26 78Q18 72 24 61Z',
        'M13 64Q17 57 41 54L65 70Q52 81 16 77Q9 69 13 61Z','$scale'),
      muzzle('M24 75Q35 81 56 72Q50 85 30 83Q24 80 24 75Z',
        'M14 74Q29 78 59 71Q51 84 22 82Q15 80 14 74Z','$bib'),
      muzzle('M24 72Q36 79 53 72Q42 80 24 75Z','M13 71Q26 75 57 70Q37 79 14 74Z','$ink'),
      fill('M46 49Q60 42 80 46L68 52L67 63Q54 71 43 61Z','$mark'),
      stroke('M47 49Q57 43 71 46','$bib',2.36,.83),
      fill('M38 53L42 46L47 50L43 54Z','$horn'),
      oval(62,69,2.17,1.37,'$horn'),oval(67,66,1.5,1.3,'$horn'),
    ],[66,63],{parent:'head'}),
    part('snout',[
      oval(22,65,3,2.1,'$ink'),shine('M15 64Q17 60 30 60L26 62Z',.51),
      stroke('M28 67L32 66',white,1.4,.32),
    ],[22,66],{parent:'head',frames:[{at:.1,x:11},{at:.92}]}),
    watchful('eye','head',56,57,8.1,-1,-9),
    part('crest',[
      fill('M38 50L32 30L54 41L62 26L71 43Z','$wing'),
      stroke('M40 44L36 36L49 42M59 40L62 33','$bib',1.9),
    ],[54,42],{parent:'head',variant:'alternate',frames:unfold(.08,.75),motion:[idle(2),tap(-9)]}),
    part('embers',[oval(8,68,2,1.55,'$light'),oval(0,64,1.5,1.5,'$light'),oval(4,60,1,1,'$light')],[12,68],{
      parent:'head',effect:true,frames:[{at:.48,opacity:0,sx:.5},{at:.6},{at:.72,opacity:0}],
      motion:[idle(0,3600,0,{y:1.4}),tap(-6,-2,183)]}),
  ];
}

function leg(i:number):Part{
  const near=i>1,rear=i%2===1,x=[74,135,99,164][i],y=near?119:116;
  const c=near?'$scale':'$mark';
  const arm=rear?
    'M-11 -13C10 -36 26 -3 13 12Q10 17 18 20Q18 27 7 40L-11 41L3 24C-18 20 -25 3 -11 -13Z':
    near?'M-13 -8Q-7 -19 10 -10Q15 -1 9 13L2 36L-12 41L-8 17Q-16 8 -13 -8Z':
      'M6 -16Q17 -13 11 7L2 36L-12 41L-8 17Q-9 -2 6 -16Z';
  const parts:Ink[]=[
    fill(arm,c),shade(rear?'M10 1Q12 13 -7 14L10 21L2 34L-6 37L4 25Q-17 20 -15 8Z':
      'M9 -2Q15 5 3 27L1 36L-9 39L-1 10Z',.33),
    shine(!i?'M-5 16L4 0L-1 16Z':rear?'M-14 12Q-22 -5 -2 -15Q-12 -5 -8 0L-12 -2Z':'M-11 6Q-15 -2 -8 -10L-4 -9L-7 0L-4 -2Z',.24),
    stroke(rear?'M-8 4Q-3 -3 5 1M1 6Q5 3 11 7':'M-8 13L-4 16L4 11M-8 18L-4 20L2 17',
      near?'$mark':'$scale',2,.9),
    fill('M-11 33Q-3 30 5 34Q12 43 5 47L-17 47Q-25 46 -20 40Q-17 35 -11 33Z',c),
    shade('M-18 43Q-8 47 8 41L6 47L-18 47Z',.36),
    stroke('M-16 39Q-12 34 -9 38M-8 38Q-3 34 2 37',white,1.7,.32),
  ];
  for(const k of [-18,-10,-2]){
    parts.push(fill(`M${k-5} 48q1 -7 7 -8q4 0 3 5q-6 0 -10 3Z`,near?'$horn':'$bib'));
  }
  const frame=(at:number,offset:number,k:number):Frame=>({at,x:x+offset,y,sx:k,sy:near?1:.958});
  return part('leg-'+i,parts,[0,0],{parent:'body',frames:[
    frame(0,rear?-4:-5,1.04),frame(.2,rear?-3:-1,1),frame(.58,rear?2:1,.96),
    i===2?{...frame(.8,-4,1),y:y-5,angle:6}:frame(.8,near?-4:1,1),
    frame(1,0,1),frame(2,rear?2:-2,1.09)],
    motion:[{...tap(rear?-6:7,-2,rear?209:169,{sy:-.12}),ms:451}]});
}


function wing(near:boolean){
  const id=near?'wing-1':'wing-0';
  const joint=(at:number,angle:number,sx:number,sy:number):Frame=>({at,angle,sx,sy,x:near?112:103,y:near?107:102});
  const membrane='M2 0Q10 -36 40 -66Q52 -76 58 -71C80 -67 90 -41 106 -31Q85 -30 83 -4Q60 -17 52 10Q42 -5 28 2Z';
  return part(id,[
    fill(membrane,'$mark'),
    fill('M9 -5Q15 -34 48 -66L58 -68Q80 -60 99 -34Q81 -26 80 -10Q60 -19 51 3Q44 -9 28 -3Z','$wing'),
    shade('M53 -67Q44 -42 52 4Q39 -9 28 -3Q28 -37 53 -67Z',.32),
    shine('M57 -66Q79 -61 94 -38Q76 -53 67 -44Z',.24),
    fill('M23 -7Q28 -35 49 -60Q36 -34 31 -6ZM55 -61Q50 -44 58 -8L52 5Q45 -49 55 -61Z','$horn'),
    stroke('M52 -66Q44 -48 52 6M53 -69Q75 -54 82 -7M52 -66Q26 -40 28 -2','$mark',2.94),
    fill('M-6 -10Q4 -10 11 -32Q20 -59 43 -68L52 -80L61 -64C49 -66 31 -44 20 -15Q13 9 -1 6Z','$scale'),
    shade('M-2 3Q11 -5 15 -26Q30 -53 53 -68Q31 -38 22 -17Q15 7 -2 6Z',.38),
    shine('M1 -10L12 -31Q21 -59 44 -67Q24 -49 20 -39L19 -42L16 -31L14 -33Q12 -17 1 -10Z',.34),
    stroke('M-5 -6Q2 -6 10 -30Q16 -51 41 -67','$mark',2.5),
    fill('M46 -68L56 -84Q55 -73 60 -70L53 -65Z','$horn'),
    ...(near?[]:[shade(membrane,.44)]),
  ],[0,0],{parent:'body',frames:near?[
    joint(0,21,.485,.56),joint(.2,18,.56,.63),joint(.4,17,.67,.69),joint(.6,8,.78,.86),
    joint(.8,9,.86,.88),joint(1,0,.95,.99),joint(1.25,-1,.97,1),joint(1.5,-3,1.08,1.16),joint(2,-5,1.06,1.2),
  ]:[
    joint(0,-3,.385,.54),joint(.2,-5,.46,.625),joint(.4,-8,.51,.75),joint(.6,-14,.56,.84),
    joint(.8,-8,.66,.94),joint(1,-11,.71,1.08),joint(1.25,-10,.71,1.12),joint(1.5,-9,.78,1.22),joint(2,-9,.79,1.25),
  ],motion:[idle(near?2.08:1.65,5170,near?680:70),tap(near?-7:-4,0,near?56:10,{sy:.019,sx:near?.044:.027,ms:710}),grow(-3,.03)]});
}

export function drake(){
  const parts:Part[]=[
    glints(35,29),
    // Anticipate the leap at the soles, then absorb the landing after the
    // legs extend. The two short compressions carry the entire rig.
    part('brace',[],[120,167],{motion:[tap(0,0,0,{sy:-.051,ms:250})]}),
    part('settle',[],[120,167],{parent:'brace',motion:[tap(0,0,636,{sy:-.034,ms:282})]}),
    part('body',[],[120,167],{parent:'settle',
      frames:[{at:0,sx:.704,sy:.667},{at:.2,sx:.76,sy:.714},{at:.4,sx:.81,sy:.79},
        {at:.6,sx:.88,sy:.84},{at:.8,sx:.94,sy:.9},{at:1},{at:2,sx:1.03,sy:1.025}],
      motion:[idle(0,4380,40,{sy:.014}),tap(-1,-10,113,{ms:620,easing:'sine'}),grow(0,.022)],
    }),
    part('tail',[
      fill('M134 97Q173 89 188 127C204 158 229 141 219 113Q239 139 217 153Q193 167 168 141L132 126Z','$mark'),
      fill('M132 100Q166 88 186 128Q211 171 224 123Q232 152 204 153C179 153 175 131 147 133Z','$scale'),
      fill('M217 134Q223 125 217 112L225 118L226 127Z','$mark'),
      fill('M172 124C194 156 211 166 226 132Q217 170 182 146Z','$bib'),
      shine('M168 110Q180 111 184 126L179 121L180 126Z',.34),
      stroke('M186 137L180 140M192 142L187 146M199 147L196 151M207 148L206 154','$mark',1.9,.79),
    ],[154,120],{parent:'body',frames:[{at:0,sx:.77,sy:.69,angle:8},{at:.39,sx:.86,sy:.82},
      {at:.8,sx:.94,sy:.9,angle:1},{at:1},{at:1.75},{at:2,sx:1.09,sy:1.09,angle:1}],
      motion:[idle(3.08,4340,1050),tap(-9,0,120),grow(-3,.01)]}),
    part('tail-sail',[
      fill('M177 117Q177 114 179 103L187 120Q189 120 194 114L191 130Q201 132 205 127Q206 135 201 139Q187 135 177 117Z','$wing'),
      stroke('M181 113L184 120M190 123L189 128','$horn',2.3),
    ],[186,124],{parent:'tail',frames:extend(4,20),motion:[tap(-7)]}),
    part('tail-tip',[
      fill('M222 122Q199 117 201 95L209 100Q205 87 214 75Q216 91 224 95L228 87Q237 107 222 122Z','$wing'),
      fill('M222 121Q209 108 214 92L222 104L226 100Z','$horn'),
      stroke('M221 115L217 102','$bib',1.7),
    ],[222,119],{parent:'tail',frames:[{at:.14,sx:.12,sy:.12,opacity:0},{at:.58,sx:.56,sy:.57},
      {at:1.75,sx:.63,sy:.64},{at:2,sx:.89,sy:.84,angle:12}],motion:[idle(2.45),tap(5)]}),
    leg(0),leg(1),wing(false),
    part('trunk',[
      fill('M69 98Q87 81 112 87Q167 84 171 110Q174 136 138 138Q81 151 69 122Z','$scale'),
      shade('M93 122Q135 130 165 99Q174 127 152 136Q90 151 77 127Z',.26),
      fill('M93 129Q120 143 157 124Q153 141 119 141Z','$bib'),
      stroke('M103 113Q108 118 114 112M115 116Q120 122 124 115M127 113Q133 116 136 110M111 123Q117 128 121 122','$mark',2.3,.8),
      shine('M95 97Q101 86 118 89L108 93L108 96L102 95Z'),
    ],[111,112],{parent:'body'}),
    ...face(),leg(2),leg(3),wing(true),
    marking('wing-amber','wing-1',[60,-31],[
      fill('M59 -50L68 -32L64 -26ZM66 -23L70 -28L74 -18Z','$bib',.77),
      oval(38,-15,2.1,2.4,'$bib',.71),
    ],.37,.89),
  ];
  return art('dragon','animal',hues,parts);
}
