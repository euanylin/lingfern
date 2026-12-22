import { art, blade, dark, fill, grow, idle, oval, part, shade, shine, stroke, tap, unfold, white, xy } from './ink';
import { bodyMotion, coat, crestMark, fluff, glints, marking, mature, pupil, toe, waking } from './animalInk';
import type { Part } from './work';

export function woodland(id:'rabbit'|'squirrel') {
  const bushy=id==='squirrel';
  const parts:Part[]=[];
  if(bushy)parts.push(part('brush',[
    fill('M128 151C222 190 235 74 206 35Q191 13 161 23Q133 32 145 51Q150 65 167 63L161 53C196 55 182 133 138 121Z','$fur'),
    fill('M141 148C218 138 221 42 178 31C152 25 135 45 154 60Q151 44 165 46C198 53 184 125 151 127Z','$mark'),
    shine('M155 27Q187 9 205 41Q189 24 155 33Z'),
    fill('M150 44Q163 23 190 48L181 46L193 62L181 55L186 72Q176 38 150 44Z','$bib',.54),
    fill('M180 147C207 123 223 88 211 58Q229 113 197 139L199 132Z','$mark',.61),
    stroke('M165 55Q182 65 176 86M197 56Q213 99 188 114M185 97L181 106','$bib',1.7,.5),
    stroke('M204 62C217 92 198 121 182 135','$bib',2.6,.67),
  ],[147,145],{frames:[{at:0,x:-13,y:8,angle:8,sx:.56,sy:.32},{at:.25,x:-7,y:6,angle:7,sx:.69,sy:.6},
      {at:.5,x:-3,angle:6,sx:.86,sy:.82},{at:.75,x:0,angle:4,sx:.9,sy:.9},{at:1,sx:.91,sy:.96,angle:1},
      {at:1.25,sx:.93,sy:.98,angle:1},{at:1.5,sx:.99,sy:1.04,angle:1},{at:1.75,sx:.99,sy:1.085,angle:2},{at:2,x:3,sx:.98,sy:1.12,angle:3}],
    motion:[idle(-1.63,3860,438,{sx:.019}),tap(-6,0,137),grow(-2,.023)]}));
  else parts.push(part('cotton',[oval(166,135,17,16,'$bib'),oval(164,132,15,15,'$fur'),shine('M153 123Q159 110 175 121L172 130Q162 121 153 133Z')],[151,143],
    {frames:[{at:0,x:-14,y:10,sx:.6,sy:.66},{at:.51,x:-5,y:5,sx:.91,sy:.87},{at:.75,x:10,y:-6},{at:1},{at:1.5,x:7,sx:1.1,sy:1.04},{at:1.75,x:12,sx:1.33,sy:1.27},{at:2,x:13,sx:1.36,sy:1.29}],motion:[idle(5,2870,333),tap(19,-7)]}));
  parts.push(part('body',[
    fill('M84 102C84 72 141 75 153 103Q182 152 150 162L86 162Q63 143 84 102Z','$fur'),
    fill('M125 102Q153 98 161 127L150 119L150 125L142 113L140 117Z','$mark',.22),
    oval(103,128,27,32,'$bib'),
    shade('M82 100Q92 113 123 101L114 118L105 114L92 119L84 113Z',.12),
    stroke('M139 134L147 130M146 135L152 132M143 143L148 140','$bib',1.6,.55),
  ],[112,164],{frames:[
    {at:0,sx:.7,sy:.51},{at:.25,x:-4,sx:.79,sy:.62},{at:.5,x:-3,sx:.87,sy:.78},
    {at:.75,x:bushy?0:-3,sy:bushy?.89:.88,sx:bushy?.96:.953},{at:1},
    {at:1.25,sx:1.02,sy:1.04},{at:1.5,sx:1.1,sy:1.1},{at:2,sx:bushy?1.08:1.14,sy:1.15},
  ],motion:bodyMotion}),
  part('toes',[
    fill('M93 149Q88 153 80 154Q69 155 70 161Q72 166 99 164L106 156Z','$fur'),
    fill('M91 155C78 152 65 157 72 163Q79 166 98 164Z',bushy?'$mark':'$bib',.76),
    stroke('M77 159L76 163M82 159L81 164',bushy?'$fur':'$mark',1.21,.8),
  ],[85,164],{parent:'body',
    frames:[{at:0,x:3},{at:.28,x:-3},{at:.5},{at:.75,x:bushy?-2:-5},{at:1},{at:2,x:-3}],motion:[tap(0,-3)]}),
  part('haunch',[
    fill('M130 151C111 119 155 99 165 130C171 153 159 165 131 165H112C108 158 116 153 130 151Z','$fur'),
    shade('M132 121Q119 143 137 151Q148 157 163 141Q161 167 129 164L113 160L130 151Q119 134 132 121Z'),
    stroke('M129 150C115 122 143 107 156 122','$mark',1.6,.62),
    fill('M104 163Q102 157 111 154Q116 151 129 152Q141 150 149 144Q146 156 136 161Q127 167 104 163Z','$bib'),
    stroke('M112 158Q110 161 111 164M119 157Q117 160 118 164',dark,1.15,.53),
  ],[144,164],{parent:'body',frames:[{at:0,x:-8,sx:.92},{at:.5,x:-4},{at:.75,x:bushy?0:5,sy:.94},{at:1},
    {at:1.25},{at:1.5,sx:1.15,sy:1.13},{at:2,x:bushy?-3:0,sx:1.17,sy:1.13}]}),
  part('neck',[oval(99,110,18,9,'$bib')],[99,120],{parent:'body'}),
  part('paws',[
    fill('M83 103C67 105 66 132 83 139Q96 143 97 133Q98 127 87 125Q88 108 79 105Z','$fur'),
    shade('M73 117Q73 126 87 131L91 139C73 138 71 125 73 117Z'),
    stroke('M86 113Q85 124 90 126','$mark',1.5,.62),
    fill('M82 130Q91 123 96 132Q100 141 89 142Q79 140 82 130Z','$bib'),
    stroke('M90 137L90 141M86 136L85 139',dark,1.1,.42),
  ],[100,111],{parent:'body',frames:[
    {at:0,y:-7,x:6,sx:.81},{at:.23,x:1,y:1},{at:.57,x:bushy?-4:0,angle:bushy?5:1},
    {at:.75,x:bushy?-5:-2,y:bushy?0:4,angle:bushy?7:12},{at:1,x:bushy?-6:0},{at:2,x:bushy?-8:-1,y:-2}],
    motion:[idle(1.6,3240),tap(-6,-2)]}));
  if(bushy)parts.push(part('acorn',[oval(87,133,10,15,'$mark'),oval(87,125,13,6,'$ink'),stroke('M87 122Q85 116 92 115','$ink',2),
    stroke('M78 124L82 127L86 123L91 127L95 124','$fur',1.4,.79),
    stroke('M81 133L82 140',white,1.4,.57)],[87,133],{parent:'paws',frames:unfold(.39,.82,16).map(f=>({...f,x:4,y:-4})),motion:[idle(-2,3150),tap(6)]}));
  parts.push(part('near-paw',[
    fill('M121 106Q142 112 123 135Q116 146 103 143Q92 143 94 134Q94 128 105 126Q110 112 121 106Z','$fur'),
    shade('M126 114Q128 130 109 139L106 144Q131 143 126 114Z'),
    stroke('M124 132Q121 140 110 143M115 111Q107 117 105 126','$mark',1.55,.6),
    fill('M109 130Q113 136 106 143Q94 145 94 136Q93 128 103 126Z','$bib'),
    stroke('M96 135L100 134M96 139L101 138',dark,1.1,.47),
  ],[117,113],{parent:'paws',frames:[{at:0,x:-7},{at:.37,x:-5},{at:.76,x:bushy?3:1},{at:2,x:3}],motion:[tap(4,0,84)]}));
  const center=bushy?73:87;
  parts.push(part('head',[],[100,85],{frames:[{at:0,x:4,y:bushy?35:38,sx:.71,sy:.74,angle:-5},{at:.25,x:-8,y:29,angle:-11,sx:.8,sy:.83},
    {at:.5,x:-4,y:bushy?8:15,sx:.89,sy:.93,angle:5},{at:.75,x:bushy?-2:-11,y:bushy?-1:15,angle:-5},
    {at:1,x:bushy?-4:0,y:center-85},{at:1.25,x:bushy?-3:-1,y:center-89,angle:3},
    {at:1.5,x:-6,y:center-90,angle:-2},{at:1.75,x:-5,y:center-89},{at:2,x:-7,y:center-95,angle:-4,sx:1.04,sy:1.04}],
    motion:[idle(-2.5,5350,780,{y:1.2}),tap(6,-4),grow(-2,.022)]}));
  for(const [i,s] of [-1,1].entries()) {
    const x=101+s*14,y=66,angle=bushy?s*9:s*12+5;
    parts.push(part('ear-'+i,bushy?[
      fill('M-12 7Q-19 -11 -3 -27Q11 -28 12 8Z','$fur'),oval(-2,-9,6,12,'$mark'),
      fill('M-8 -6Q-10 -19 -3 -23Q2 -20 2 -11L-3 -14L-2 -7Z','$inner'),
      fill('M-11 -18L-9 -27L-4 -23L-1 -29L3 -24Z','$fur'),
    ]:[
      fill('M-6 4C-16 -21 -15 -64 -1 -65C13 -66 18 -25 7 6Z','$fur'),
      fill('M-2 3C-8 -23 -10 -53 -1 -57Q12 -43 2 2Z','$inner'),
      stroke('M-6 -49Q-8 -29 -3 -17',white,1.8,.37),
    ],[0,0],{parent:'head',frames:[{at:0,x,y,sx:.78,sy:bushy?.72:.57,angle:bushy?s*19:(i?49:14)},{at:.25,x,y,sx:.88,sy:.65,angle:bushy?s*13:(i?37:9)},
        {at:.5,x,y,sx:.94,sy:.86,angle:bushy?s*10:(i?43:-6)},{at:.75,x,y,angle:bushy?s*6:(i?55:22)},
        {at:1,x,y,angle},{at:1.25,x,y,angle:s*17,sy:1.07},{at:1.75,x,y,angle:s*16,sy:1.08},
        {at:2,x,y,angle:bushy?s*22:i?38:-9,sy:bushy?1.11:i?1.14:1.13}],
      motion:[idle(4.6*s,4160+i*1520,505+i*691),tap(s*12,0,175*i)]}));
  }
  parts.push(part('cheek',[
    fill(bushy?'M61 80Q78 46 111 50Q153 57 138 97L144 100Q121 115 83 109Q52 107 56 91Z':
      'M66 82Q71 52 101 51Q139 49 141 86C148 116 61 122 60 93Z','$fur'),
    ...(bushy?[
      fill('M64 74L81 64L74 72L85 69L80 75ZM100 55Q114 55 129 74L116 69L119 74L105 65Z','$mark',.72),
      stroke('M86 64L94 58M90 68L97 63M120 73L128 78','$bib',1.66,.68),
    ]:[
      shine('M67 77Q74 53 100 55L93 60L98 62L88 63L90 65Q81 62 67 77Z',.55),
      stroke('M102 67L111 65M72 71L77 70','$mark',1.45,.49),
    ]),
    fill('M60 84Q72 96 89 82C108 100 129 85 142 86Q139 113 94 113Q56 110 60 84Z','$bib'),
    shade('M69 101Q87 111 132 102Q93 124 69 101Z',.11),
    oval(74,90,6.5,2.7,'$inner',.64),oval(117,90,7.3,2.8,'$inner',.62),
    oval(81,94,11,8,'$bib'),oval(101,95,10,7,'$bib'),
    fill('M84 89Q91 86 97 89Q91 99 84 89Z',bushy?'$ink':'$inner'),
    stroke('M91 93Q89 99 84 97M91 94Q94 99 98 97','$ink',1.25),
    stroke('M77 93Q69 90 49 91M75 96Q62 95 53 100M108 93Q124 89 144 93M109 96Q125 95 137 102','$mark',1,.6),
  ],[100,85],{parent:'head'}),
  pupil('left','head',73,80,4.7,0),pupil('right','head',112,79,5.7,0),
  fluff(103,58,.44,'head','fringe','$bib',14),
  part('dapple',[oval(84,68,5,7,'$mark',.55),oval(126,79,6,9,'$mark',.5),oval(101,63,3,4,'$mark')],[99,78],{parent:'head',variant:'alternate'}),
  part('whorl',[stroke('M138 125Q144 119 152 125M136 129L141 126',white,1.7,.56)],[145,128],{parent:'body',frames:[{at:.45,opacity:0},{at:1}]}));
  for(const i of [0,1])parts.push(mature('tuft-'+i,'ear-'+i,1,[0,bushy?-19:-6],bushy?[
    fill('M-13 -16Q-14 -27 -10 -36L-6 -30L-2 -39Q4 -31 5 -23L9 -25L7 -14Z','$fur'),
    stroke('M-10 -22L-9 -29M1 -28L2 -35','$bib',1.4,.72),
  ]:[
    fill('M-9 -1L-16 -19L-10 -14L-10 -25L0 -7L9 -20L11 -3Z','$bib'),
    stroke('M-9 -6L-10 -11M-4 -6L-6 -12','$mark',1.36,.67),
  ],i?6:-6,121+i*37));
  if(bushy)parts.push(
    mature('plume','brush',2,[195,102],[
      fill('M201 131Q217 109 210 70L217 77L213 52Q228 65 227 104L222 100Q227 119 208 138L209 129L183 149Z','$fur'),
      shade('M200 136Q221 121 219 92L224 98L219 117L211 130L212 124Z',.3),
      stroke('M216 83Q223 107 212 117','$bib',1.75,.65),
    ],3,80),
    mature('tip','brush',3,[161,48],[
      fill('M170 29Q141 11 133 40L138 37L133 47Q141 67 161 60Q148 55 154 44Q157 39 172 42Z','$fur'),
      shine('M139 37Q149 17 164 32L154 30L156 34L146 32Z'),
      stroke('M143 45Q141 51 146 53','$mark',1.66),
    ],-4,238),
    mature('hind-ruff','haunch',4,[151,132],[
      fill('M126 132Q134 106 150 109L149 113Q162 113 164 135L156 133L160 141L143 133L135 137L139 132Z','$fur'),
      stroke('M138 118L146 115M135 124L140 121','$bib',1.9,.53),
    ],4,139));
  else parts.push(
    mature('thigh','haunch',2,[155,134],[
      fill('M146 120C150 106 170 111 173 128Q177 151 157 154L166 138Z','$fur'),
      stroke('M153 115Q169 114 170 130',white,2,.46),
    ],2),
    mature('floss','cotton',3,[167,134],[
      fill('M151 134Q148 118 164 116L161 112Q177 110 182 124Q194 133 184 142L187 143Q178 157 155 148Z','$bib'),
      shade('M154 144Q162 149 180 137L180 141L186 137L184 146Q173 154 155 147Z'),
    ],6,238),
    mature('tippet','neck',4,[99,118],[
      fill('M78 108Q73 114 76 121L83 118Q90 124 99 124Q106 121 111 117L113 120L125 109L112 104L83 107Z','$bib'),
      stroke('M82 114Q89 119 99 116','$mark',1.68,.42),
    ],3,173));
  return art(id,'animal',bushy?coat('#bb5e32','#ffe3ba','#7e3925','#643e26'):
    coat('#d5bca9','#fff5e6','#946f64','#86534b'),parts);
}

export function panda(){
  const parts:Part[]=[
    part('body',[oval(120,123,50,42,'$ink'),oval(120,133,38,32,'$fur'),
      stroke('M97 125L107 131L107 127L115 134L120 131L129 135L137 128M106 140L112 144M123 144L129 141','$mark',1.5,.29),
      shade('M83 138Q119 166 156 138Q154 169 120 164Q86 162 83 138Z'),
    ],[120,165],{frames:[{at:0,sx:.71,sy:.64},{at:.25,sx:.78,sy:.74},{at:.5,sx:.88,sy:.83,x:4},{at:.75,sx:.94,sy:.91,x:2},
      {at:1},{at:1.25,sx:1.025,sy:1.02},{at:1.5,sx:1.125,sy:1.12},{at:1.75,sx:1.135,sy:1.13},{at:2,sx:1.2,sy:1.15}],motion:bodyMotion}),
    part('neck',[oval(120,107,22,12,'$mark')],[120,120],{parent:'body'}),
    part('head',[
      oval(80,41,20,19,'$ink'),oval(160,41,20,19,'$ink'),oval(80,42,11,11,'$mark'),oval(160,42,11,11,'$mark'),
      oval(120,70,56,44,'$fur'),shade('M64 70Q70 104 126 104Q167 98 175 67Q168 116 120 114Q72 114 64 70Z',.13),
      shine('M74 58Q90 20 137 31L121 34L128 38Q97 35 74 58Z',.72),
      stroke('M75 37Q77 31 85 34M153 32Q163 27 168 37',white,2,.39),
      fill('M81 71C94 48 118 54 108 76Q85 107 81 71M159 71C146 48 122 54 132 76Q155 107 159 71Z','$ink'),
      stroke('M84 72Q90 55 102 60M156 72Q150 55 138 60','$mark',2.15),
      oval(83,88,9,3,'#e69686',.62),oval(157,88,9,3,'#e69686',.62),
      oval(120,87,16,11,'$bib'),oval(120,82,7,4.5,'$ink'),
      oval(118,81,2.1,1.1,white,.7),
      stroke('M113 90Q120 98 127 90M120 84V93','$ink',1.8),
    ],[120,76],{frames:[{at:0,y:44,sx:.73,sy:.69,angle:-9},{at:.25,x:-5,y:28,sx:.79,sy:.82,angle:-2},
      {at:.5,x:8,y:20,sx:.88,sy:.91,angle:6},{at:.75,x:6,y:6,sx:.96,sy:.97,angle:9},
      {at:1},{at:1.25,y:-3,x:-4,angle:-4},{at:1.5,y:-6,angle:1},{at:2,y:-9,sx:1.1,sy:1.04,angle:6}],
      motion:[idle(2.6,6130,818,{y:1.3}),tap(-7,-3),grow(3,.035)]}),
    ...waking(pupil('left','head',97,70,6,2),8),...waking(pupil('right','head',143,70,6,2),8),
    part('shoulders',[
      fill('M70 139Q62 107 85 98L155 100Q175 109 170 140L153 131L148 116L96 117L82 133Z','$ink'),
      shine('M69 130Q65 108 84 102L75 115L76 119Z',.18),
    ],[120,135],{parent:'body',frames:unfold(1.25,1.5)}),
    // Rotate the cane and both gripping paws together. The shaft passes
    // behind the fingertips, in front of the belly, below the chin.
    part('hold',[],[121,123],{parent:'body',frames:[
      {at:0,angle:0,y:-3},{at:.25,angle:4},{at:.5,angle:-5,y:2},{at:.75,angle:6},
      {at:1},{at:1.25,angle:-4},{at:1.5,angle:1},{at:1.75,angle:6,y:-3},{at:2,angle:1,y:-1}],
      motion:[idle(1.8,4330),tap(-9,-4,101),grow(3,.02)]}),
    part('bamboo',[
      stroke('M73 146L182 104','$leaf',7.2),
      stroke('M85 137L174 103',white,1.42,.39),
      stroke('M87 135L90 144M113 125L116 134M139 115L143 125M165 105L169 114','$tip',3.9),
      blade(166,111,178,81,7,'$leaf',-7),blade(165,111,200,102,7,'$tip',-6),
    ],[99,136],{parent:'hold',frames:unfold(.275,.52,-2)}),
    mature('new-node','bamboo',1,[178,105],[
      stroke('M180 105L205 94','$leaf',6.67),stroke('M190 96L194 105','$tip',3.2),
      blade(192,101,198,73,6.9,'$tip',-4),
    ],2,173),
    mature('spray','bamboo',4,[192,100],[
      blade(193,99,185,65,8,'$leaf',-6),blade(192,99,207,58,8,'$tip',4),
      blade(192,99,219,85,7.4,'$leaf',-4),
    ],4,196),
  ];
  for(const [i,s] of [-1,1].entries()){
    const x=120+s*39,y=i?112:119;
    parts.push(part('arm-'+i,[
      fill('M-5 -13C16 -21 27 8 9 19C-4 28 -22 29 -25 20Q-29 16 -25 13Q-27 10 -21 7Q-23 0 -17 0Q-7 3 -5 -13Z','$ink'),
      shine('M-21 16Q-12 19 0 11L9 9Q5 19 -17 21Z',.16),
      stroke('M-25 13Q-20 12 -16 15M-21 7Q-16 7 -12 10M-24 19Q-20 18 -17 20','$mark',2.4),
    ],[0,0],{parent:'hold',frames:[{at:0,x:120+s*27,y:119,sx:s*.69,angle:s*37},
      {at:.25,x:120+s*34,y:i?103:116,sx:s*.87,angle:i?-47:13},
      {at:.39,x:120+s*36,y:i?109:120,sx:s*.97,angle:i?-14:1},{at:.5,x,y,sx:s,angle:s*3},
      {at:1,x,y,sx:s,angle:i?12:0},{at:1.5,x,y,sx:s},{at:1.75,x:x+s*6,y:i?108:121,sx:s*1.12},
      {at:2,x:x+s*6,y:i?108:121,sx:s*1.13}]}),
    mature('digits-'+i,'arm-'+i,3,[-18,15],[
      fill('M-17 6Q-29 -2 -29 9Q-34 14 -29 18Q-27 28 -15 23Z','$ink'),
      stroke('M-28 11Q-23 10 -20 14M-28 17Q-23 16 -20 19','$mark',2.15),
    ],3,50+i*91),
    part('paw-'+i,[
      fill('M-18 2C-23 -13 -16 -24 -3 -23Q16 -21 20 -4Q23 13 4 14Q-13 16 -18 2Z','$ink'),
      fill('M-9 3Q-10 -1 -4 -2Q0 0 4 -2Q12 -3 11 3Q8 13 -4 10Q-9 9 -9 3Z','$mark'),
      ...[-12,-6,0,6,12].map(n=>oval(n,-7-Math.cos(n/5)*4,2.3,3.25,'$mark')),
      shade('M-17 2Q-8 17 12 9Q-4 23 -17 2Z',.3),
    ],[0,0],{parent:'body',frames:[{at:0,x:120+s*23,y:151,sx:s*.89,sy:.91,angle:s*13},
      {at:.25,x:120+s*32,y:151,sx:s*.9,angle:s*15},{at:.71,x,y:152,sx:s,angle:s*10},{at:2,x,y:151,sx:s,angle:s*14}]}));
  }
  parts.push(crestMark([151,47],'head'),fluff(123,31,.49,'head','hair','$fur',-7));
  return art('panda','animal',coat('#e6e3dc','#fffbef','#565665','#998359',{leaf:'#699655',tip:'#b8c85b'}),parts);
}

export function hedgehog() {
  // A single serrated mantle turns with the back. The short quills follow
  // its curve from the brow to the rump, preserving their spacing on a tap.
  const mantle='M57 98Q53 83 56 71Q63 73 67 77Q65 62 70 53Q78 56 82 62Q83 50 92 41Q99 45 102 51Q108 39 120 34Q124 39 124 45Q135 34 148 34Q149 42 145 48Q159 39 174 42Q173 49 167 55Q185 51 196 58Q194 64 186 68Q203 69 212 80Q208 85 201 87Q214 91 218 104Q213 108 205 108Q216 115 214 125Q208 128 201 126Q206 134 202 140Q185 155 141 151Q69 148 57 98Z';
  // Round the outer tips onto a dome for the tightly curled infant.
  // The matching path commands gradually expose the longer adult quills.
  const down=mantle.replace(/(\d+) (\d+)/g,(_,a,b)=>{
    const x=(Number(a)-136)/81,y=(Number(b)-99)/60;
    const k=1/(.11+Math.hypot(x,y));
    return xy(136+x*k*80,97+y*k*63);
  });
  const coatLine={from:.12,to:.82,d:mantle};
  const parts:Part[]=[
    part('back',[],[126,166],{frames:[{at:0,sx:.58,sy:.634},{at:.25,sx:.67,sy:.72},{at:.5,sx:.8,sy:.81},{at:.75,sx:.94,sy:.9},
      {at:1},{at:1.25,sx:1.02,sy:1.02},{at:1.5,sx:1.04,sy:1.09},{at:1.75,sx:1.08,sy:1.1},{at:2,sx:1.1,sy:1.13}],
      motion:[idle(0,3260,180,{sy:.021}),tap(0,0,0,{sy:-.043,sx:.02}),grow(-1,.04)]}),
    part('far-feet',[
      fill('M110 142L109 152C98 153 98 162 106 162H118Q125 160 124 145ZM181 135L181 151Q171 154 173 159Q174 162 181 162H188Q193 161 194 153L195 139Z','$mark'),
      stroke('M107 158L106 161M113 158L112 161M180 157L179 161M186 158L185 161','$bib',1.1,.47),
    ],[138,151],{parent:'back',frames:[{at:.12,y:2,opacity:0},{at:.41}]}),
    part('quills-0',[
      {...fill(down,'$fur'),morph:coatLine},{...stroke(down,'$mark',2.1),morph:coatLine},
      shade('M61 92Q68 54 113 74Q136 83 138 120Q180 143 206 113L200 126Q205 136 201 140Q166 157 104 138Z',.17),
      fill('M71 73Q72 61 72 58L82 70Q86 55 92 48L103 59Q110 45 119 39Q121 45 122 54C98 57 98 70 71 73Z','$tip',.78),
      fill('M105 73L119 58L115 73L133 61L126 81L150 59L139 94L135 84L126 96L119 81L111 90Z','$mark',.35),
      stroke('M110 68L119 56M127 82L142 65M143 99L158 81M155 94L170 81M174 116L190 105M185 130L196 126','$tip',3,.82),
      stroke('M129 51Q135 42 143 40M157 53L166 48M177 63L187 61M197 84L204 81','$bib',2.5,.65),
    ],[131,142],{parent:'back',frames:[{at:0,sy:1.09,x:-6,y:8},{at:.25,sy:.96,y:4},{at:.6,sy:.93},
      {at:1},{at:1.25},{at:1.5,sy:1.08},{at:2,sy:1.08}],
      motion:[idle(.6,4420,160),tap(2,0,40,{sy:.068}),grow(1,.018)]}),
    part('belly',[
      fill('M67 112Q94 94 112 117Q137 138 190 135C180 155 118 163 78 148Z','$bib'),
      shade('M87 136Q130 158 178 142Q144 163 97 149Z',.12),
    ],[132,145],{parent:'back'}),
    part('feet',[
      fill('M79 141Q89 146 101 141Q97 147 95 160H81ZM149 143C146 132 167 126 173 136Q177 143 167 152L164 160H150Q156 153 149 143Z','$fur'),
      stroke('M151 136Q146 141 152 149M172 143Q172 147 167 151','$mark',1.6,.62),
      ...[86,156].flatMap(x=>[
        fill(`M${x-14} 164q-1 -6 8 -7q5 -1 3 -6l11 2q5 14 -5 13q-14 1 -17 -2Z`,'$mark'),
        stroke(`M${x-9} 161l-2 4m8 -4l-2 4m8 -4l-2 4`,'$bib',1.26,.68),
      ]),
    ],[128,159],{parent:'back',frames:[{at:0,x:11,y:2,sx:.78,sy:.7},{at:.25,x:4,sx:.92,sy:.86},{at:.5},{at:1.75,sx:1.02}]}),
    part('neck',[stroke('M109 128Q106 143 91 147','$tip',2.2,.82)],[103,138],{parent:'back'}),
  ];
  const rows=[
    [[106,74,112,58],[126,74,135,55],[149,78,161,60],[171,87,187,75],[185,103,202,98],[188,121,205,119]],
    [[119,96,127,79],[143,98,154,82],[163,106,179,94],[171,125,187,115]],
    [[132,116,139,102],[151,126,162,113]],
  ];
  rows.forEach((row,i)=>parts.push(part('quills-'+(i+1),row.flatMap(([x,y,u,v],j)=>[
    blade(x,y,u,v,5.1,'$mark',-1.3),blade(x+1,y-3,u,v,2.2,(i+j)%3?'$tip':'$bib',-1),
  ]),[140,103],{parent:'quills-0',frames:[{at:i*.2,opacity:i?0:.48},{at:.5+i*.22}]})));
  parts.push(part('head',[
    fill('M24 116C43 116 43 85 71 76C100 67 111 91 115 110Q116 120 127 124L116 128Q109 151 82 152Q37 152 24 116Z','$bib'),
    shine('M28 120Q49 126 64 118Q78 111 84 114Q96 119 113 114Q110 148 76 150Q38 148 28 120Z',.48),
    stroke('M47 127L27 131M51 130L32 138M86 135L92 137M92 132L100 134','$mark',1.2,.67),
    stroke('M39 118Q47 115 51 110','$tip',2,.84),
    fill('M18 114Q22 107 34 110Q44 114 33 124Q29 127 24 124Q17 120 18 114Z','$ink'),
    oval(24,114,3.1,2,white,.83),oval(83,123,9,4.3,'$inner',.78),
    stroke('M44 133Q51 139 58 131M59 93Q65 88 72 91','$mark',2.1),
    oval(72,125,1.3,1.3,'$tip'),oval(66,128,1,1,'$tip'),
  ],[99,129],{parent:'back',frames:[{at:0,x:9,y:-1,sx:.99,sy:.94,angle:-17},{at:.25,x:4,y:0,sx:.94,sy:1.01,angle:-13},
      {at:.5,x:-1,y:3,angle:-3},{at:.75,x:-6,y:2,angle:3},{at:1},{at:1.5,y:-3,angle:4},{at:2,x:-1,y:-5,angle:7,sx:1.035,sy:1.06}],
    motion:[idle(1.9,3280,200),tap(-4,-1,100,{sx:-.084,x:5}),grow(3,.028)]}),
  part('ear',[
    fill('M90 98C77 88 88 70 101 73C116 76 115 96 100 102Z','$fur'),
    fill('M92 96C84 86 92 76 100 79Q114 86 99 98Z','$inner'),
    stroke('M92 88Q91 81 99 81',white,1.7,.65),
  ],[97,99],{parent:'head',frames:[{at:0,sx:.76,sy:.72},{at:.87}],motion:[idle(2,4810),tap(11)]}),
  ...waking(pupil('eye','head',66,107,8.2,2),9),
  mature('collar','quills-0',1,[90,74],[
    fill('M61 94Q51 72 62 58L73 67Q70 51 85 43L93 68L104 72L94 94Z','$fur'),
    stroke('M63 72L61 63M77 68L82 52M88 60L92 72','$tip',2.66),
  ],3,63),
  mature('crest','quills-0',2,[139,55],[
    fill('M103 62Q110 47 110 32Q118 33 122 39Q127 27 142 21Q143 33 142 37Q149 29 163 26Q162 39 156 44L168 43L150 63Z','$fur'),
    stroke('M116 43L124 48L136 32M141 42L155 34','$tip',2.51),
    stroke('M131 39L136 32M144 43L151 37','$bib',1.7,.65),
  ],4,114),
  mature('flank','quills-0',3,[188,111],[
    fill('M178 95Q190 77 212 82Q208 89 202 92Q215 92 222 102L211 107Q222 112 221 123L206 121Q214 127 211 135L180 134Z','$fur'),
    stroke('M198 86L189 96M199 107L212 102M198 119L211 117','$tip',2.77),
  ],-4,170),
  mature('down','head',4,[106,110],[
    fill('M98 88Q114 85 123 98L116 98L134 111L124 113L133 122L113 134L101 128Z','$bib'),
    stroke('M105 99L114 101M112 112L123 116M108 120L114 121','$tip',1.86),
  ],4,182),
  marking('forelock','quills-0',[134,67],[
    blade(88,68,91,56,3.4,'$bib',-.5),blade(99,63,100,56,2.7,'$bib',1),
    blade(144,65,153,52,3,'$bib',1),blade(164,75,176,66,3.3,'$bib',-1),
  ],1.05,1.9),crestMark([99,95],'head'));
  return art('hedgehog','animal',coat('#996244','#f4dcb7','#603a31','#785644',{tip:'#c99160'}),parts);
}

export function otter() {
  return art('otter','animal',coat('#9a6544','#f6d3a4','#603e32','#84542e',{tip:'#91aca2'}),[
    part('tail',[fill('M120 131Q151 141 181 141Q208 138 224 123C224 155 174 173 122 162Z','$fur'),
      stroke('M150 146Q181 155 212 136M182 147L191 144M208 141L214 136','$bib',1.85,.67),
      shade('M122 150Q180 170 223 126Q213 165 122 162Z')],[143,165],
    {frames:[{at:0,sx:.55,sy:.61},{at:.25,sx:.67,sy:.8},{at:.5,sx:.82,sy:.95,angle:1},
      {at:.75,sx:.86,sy:.98,angle:-8},{at:1,sx:.88},{at:1.5,sx:.94},{at:1.75,sx:1.09,sy:1.17,angle:-5},{at:2,sx:1.12,sy:1.24,angle:-4}],
      motion:[idle(1.24,4830),tap(-3.8),grow(-1,.018)]}),
    part('body',[fill('M73 78Q100 63 134 76C151 89 166 119 165 150Q158 171 94 163Q59 144 73 78Z','$fur'),
      fill('M79 79Q98 86 126 72C131 103 142 144 121 162Q61 160 72 105Z','$bib'),
      fill('M128 107Q132 127 154 124L148 129L152 134L141 132Q127 130 128 107Z','$mark',.66),
      stroke('M91 143L100 147M108 145L115 143M141 138L146 134M142 143L148 138','$mark',1.28,.56),
      shade('M149 120Q156 142 134 152Q135 166 161 155Z'),
      fill('M155 131Q167 156 148 162L135 161C133 152 149 146 155 131ZM83 141L94 151L100 163Q83 165 83 141Z','$fur'),
      stroke('M153 124Q133 124 135 147L141 153','$mark',1.7,.6),
      ...toe(139,161,'$mark'),...toe(94,161,'$mark')],[115,164],
    {frames:[{at:0,sx:.73,sy:.56},{at:.25,sx:.79,sy:.65},{at:.5,sx:.9,sy:.75,x:5},{at:.75,sx:.94,sy:.93,x:2},
      {at:1},{at:1.25,sx:1.03,sy:1.03},{at:1.5,sx:1.08,sy:1.15},{at:1.75,sx:1.11,sy:1.16},{at:2,sx:1.21,sy:1.2}],motion:bodyMotion}),
    part('neck',[oval(103,91,15,8,'$bib')],[103,99],{parent:'body'}),
    part('head',[oval(62,48,10,10,'$fur'),oval(146,48,10,10,'$fur'),oval(62,48,6,6,'$mark'),oval(146,48,6,6,'$mark'),oval(104,56,42,34,'$fur'),
      shine('M73 43Q88 19 120 29L108 32L112 34L95 36L99 39Z',.28),
      stroke('M77 45L84 42M121 43L128 46M92 32L97 31M100 31L104 31','$bib',1.6,.73),
      fill('M63 60Q80 67 103 56Q132 69 145 57Q141 87 105 88Q69 88 63 60Z','$bib'),
      oval(93,67,15,11,'$bib'),oval(114,67,15,11,'$bib'),oval(104,60,10,6,'$ink'),
      oval(101,59,3.3,1.55,white,.67),
      stroke('M89 67h.1M93 65h.1M93 69h.1M116 65h.1M114 69h.1M119 67h.1','$mark',1.85,.79),
      stroke('M104 64Q105 75 93 71M104 66Q106 74 115 71','$mark',1.55),
    ],[102,67],{frames:[{at:0,x:-1,y:51,sx:.77,sy:.82,angle:7},{at:.25,x:-4,y:39,sx:.86,sy:.89,angle:-5},
      {at:.5,x:16,y:29,sx:.95,sy:1.03,angle:13},{at:.75,x:-4,y:15,sx:1.01,sy:1.06,angle:-8},
      {at:1,y:10,sx:1.08,sy:1.09},{at:1.25,x:-2,y:5,sx:1.12,sy:1.1,angle:-4},{at:1.5,y:-2,sx:1.14,sy:1.12,angle:3},
      {at:1.75,x:2,y:-3,sx:1.16,sy:1.14,angle:-2},{at:2,y:-5,sx:1.2,sy:1.16,angle:6}],
      motion:[idle(2.6,4010,900,{y:1.5}),tap(-8,-4),grow(3,.027)]}),
    pupil('left','head',83,54,5.4,2),pupil('right','head',125,54,5.4,2),
    part('whiskers',[stroke('M87 67Q71 60 53 65M87 70Q70 68 56 76M90 73Q75 74 66 83M121 67Q139 61 155 65M121 70Q139 68 153 76M119 73Q133 74 142 83','$ink',1.3,.73)],[103,72],
      {parent:'head',frames:[{at:0,sx:.71,sy:.72},{at:.93},{at:1.25,sx:1.025,sy:1.03},{at:2,sx:1.06,sy:1.09}],motion:[idle(2.7,2810),tap(8)]}),
    part('stone',[
      fill('M85 124C79 107 107 101 118 112Q135 134 104 138Q88 137 85 124Z','$tip'),
      shade('M87 129Q109 136 121 117Q127 137 104 138Q94 137 87 129Z'),
      stroke('M91 117Q96 111 106 112',white,2.23,.69)],[103,130],{parent:'body',frames:[{at:.47,x:16,y:-8,opacity:0,sx:.18,sy:.23},{at:.75,x:10,y:-5,sx:.8,sy:.85},{at:1},{at:2}],motion:[idle(.97),tap(-3,-2)]}),
    part('paw-l',[
      fill('M81 98C68 95 61 121 73 128Q88 138 95 130Q101 122 84 117Q89 101 81 98Z','$fur'),
      shade('M76 100Q65 123 88 128Q79 135 70 125Q63 109 76 100Z'),
      fill('M76 125Q76 116 85 117Q99 120 96 128Q94 137 76 130Z','$mark'),
      stroke('M94 124L90 125M93 129L89 129',white,1.1,.49),
    ],[80,102],{parent:'body',frames:[
      {at:0,x:5},{at:.25,x:8,y:-6,angle:-8},{at:.5,x:4},{at:.75,x:1,angle:7},{at:1},{at:2,x:-2}],
      motion:[idle(1.43,4100),tap(5,-2)]}),
    part('paw-r',[
      fill('M125 99C140 93 152 126 128 132Q112 136 112 124Q111 118 125 114Q121 106 125 99Z','$fur'),
      shade('M138 107Q143 125 119 126Q124 137 134 130Q147 121 138 107Z'),
      fill('M132 124Q129 114 121 116Q105 122 113 131Q124 138 132 124Z','$mark'),
      stroke('M113 123L117 124M114 128L118 128',white,1.1,.49),
    ],[129,103],{parent:'body',frames:[
      {at:0,x:-2},{at:.25,x:-8,y:-6,angle:8},{at:.5,x:-6},{at:.75,x:-2,y:-3},{at:1},{at:2,x:1}],
      motion:[idle(-1.5,4280),tap(-5,-2,140)]}),
    mature('moustache','head',1,[105,70],[
      stroke('M83 66Q68 56 54 59M83 74Q67 75 58 83M125 66Q139 56 155 59M124 74Q142 75 152 83','$mark',1.51,.76),
    ],4,156),
    mature('flank','body',2,[149,122],[
      fill('M133 83C156 91 174 136 163 152L149 143Q164 125 133 83Z','$fur'),
      shine('M145 96L152 101L153 108Z'),
    ],2),
    mature('tail-edge','tail',3,[177,144],[
      fill('M154 150Q201 143 223 123Q199 153 164 156Z','$fur'),
      stroke('M180 148Q199 146 213 136','$bib',1.43,.76),
    ],3,230),
    ...[-1,1].map((s,i)=>mature('web-'+i,'body',4,[s<0?94:139,160],[
      fill(s<0?'M79 162Q81 155 89 154Q99 147 106 160L106 165Q82 168 79 162Z':'M130 159Q134 148 148 154Q157 156 157 163Q151 167 129 165Z','$mark'),
      stroke(s<0?'M81 165L84 159M88 165L90 158M95 166L97 159':'M141 165L139 158M148 165L146 159M154 164L152 158','$bib',1.66,.57),
    ],s*2,138)),
    crestMark([129,37],'head'),fluff(105,27,.41,'head','forehead','$mark'),
  ]);
}

export function wolf(){
  const parts:Part[]=[
    part('body',[],[121,166],{frames:[{at:0,sx:.64,sy:.635},{at:.25,sx:.759,sy:.718},{at:.5,sx:.848,sy:.804},
      {at:.75,sx:.96,sy:.89},{at:1},{at:1.25,sx:1.02,sy:1.02},{at:1.5,sx:1.035,sy:1.07},
      {at:1.75,sx:1.065,sy:1.09},{at:2,sx:1.068,sy:1.115}],motion:bodyMotion}),
    part('tail',[
      fill('M150 89C176 77 188 94 199 112Q207 133 226 139L217 140L223 145Q187 161 168 136L157 116Z','$fur'),
      fill('M159 91Q184 84 200 116L195 110Q203 131 221 137Q199 142 182 127L185 135Z','$mark'),
      fill('M172 122Q190 139 204 137L200 134L226 139L217 140L223 145Q183 157 172 122Z','$bib'),
      shine('M173 92Q185 93 196 112L186 104L187 108Z',.38),
    ],[159,107],{parent:'body',frames:[{at:0,sx:.78,sy:.67,angle:17},{at:.25,sx:.8,sy:.8,angle:9},
      {at:.5,sx:.9,sy:.94,angle:-16},{at:.75,angle:-21},{at:1,angle:7},{at:1.75,angle:4},{at:2,angle:5,sy:1.08}],
      motion:[idle(2.67,4220),tap(-11,0,145),grow(-2,.034)]}),
    mature('tail-fringe','tail',4,[177,130],[
      fill('M164 118L183 125Q194 140 213 143Q201 152 181 144L184 145Q166 141 164 118Z','$bib'),
      shade('M166 127Q186 141 197 141L184 142L185 143L173 138Z'),
    ],4,228),
    part('far-paws',[
      fill('M95 108L116 111Q119 124 110 137L105 159L94 159Q99 143 96 136L97 127ZM132 100Q163 97 153 121Q145 134 147 140L142 158L129 159L136 141Q123 131 122 121Z','$mark'),
      ...toe(99,157,'$fur'),...toe(133,157,'$fur'),
    ],[119,162],{parent:'body',frames:[{at:0,x:-4},{at:.28,x:3},{at:.5,x:-3},{at:.75,x:6},{at:1}]}),
    part('coat',[
      fill('M62 93Q70 66 96 73C130 93 163 72 179 98Q190 110 176 130Q176 135 181 139L171 163H158L166 142Q149 136 142 119Q128 125 99 130Q93 134 89 142L83 162L68 162Q76 148 74 140L73 126Q58 115 62 93Z','$fur'),
      shade('M135 102Q144 126 166 133L177 142L169 159L158 160L166 142Q151 138 142 119Q122 126 93 130L98 113Z',.31),
      fill('M81 87Q96 71 116 81C136 89 162 78 177 98Q159 91 151 101L156 100Q124 113 114 104L120 110Q99 107 81 87Z','$mark'),
      fill('M117 91L153 94L141 99L150 103L137 104L144 108L127 105L128 113L110 101Z','$fur'),
      stroke('M124 90L132 96M130 91L135 96M160 94L170 97M162 99L168 102','$bib',1.76,.73),
      fill('M92 121Q122 121 141 111L143 120Q121 128 98 131L90 140L81 155L72 156Z','$bib'),
      stroke('M94 129L86 144M153 104Q135 112 153 131M176 141L170 154','$mark',2.1,.69),
      ...toe(74,161,'$bib'),...toe(163,161,'$bib'),
    ],[121,166],{parent:'body',frames:[{at:0,sx:.91},{at:.51,sx:.98},{at:.75,sx:.995},{at:1},{at:1.5},{at:1.75,sx:1.06,sy:1.06}]}),
    mature('ridge','coat',3,[132,94],[
      fill('M95 88C124 78 161 68 177 97Q158 85 143 91L146 95L129 90L125 94Z','$mark'),
      shine('M115 83L143 79L135 85L125 86Z'),
    ],2,211),
    part('neck',[
      fill('M50 76L69 46Q98 54 106 75L118 81L109 84L127 96Q115 99 107 108L96 136L81 127L77 133L66 117L60 121Q58 95 50 76Z','$fur'),
      fill('M51 73Q78 71 85 82Q74 87 82 100L96 103L90 106L101 118L88 114L96 134L81 125L77 133L66 117L60 121Z','$bib'),
      shade('M54 79Q74 74 82 60L97 67Q87 81 77 83Q66 93 57 92Z',.26),
      stroke('M92 65L104 78M88 64L93 76M97 83L108 93','$mark',2.76,.68),
    ],[88,103],{parent:'body',frames:[{at:0,angle:-8,sy:.81},{at:.25,angle:-4},{at:.5,angle:-11},{at:.75,angle:-7},
      {at:1},{at:1.5,sy:1.05},{at:2,angle:3,sy:1.09}],motion:[idle(.95),tap(3,0,55)]}),
    mature('hackles','neck',1,[98,72],[
      fill('M81 60L91 52L110 66L109 60L125 82L116 79L123 89L104 84Z','$fur'),
      stroke('M93 62L106 71M114 74L118 80','$mark',2.16),
    ],6,95),
    mature('ruff','neck',2,[80,100],[
      fill('M61 78Q55 89 53 102L57 99Q54 114 62 121L64 116Q67 129 77 136L76 128L86 133L89 111L81 122L66 108Z','$bib'),
      shade('M57 109L65 103Q67 116 74 112L78 127L67 114L64 116Z'),
    ],4,210),
    part('silver',[stroke('M126 95Q134 103 145 99M147 95Q157 94 165 97','$bib',2.8,.83)],[144,96],{parent:'body',variant:'alternate'}),
    part('head',[],[65,67],{parent:'body',frames:[
      {at:0,x:5,y:12,sx:1.17,sy:1.2,angle:-5},{at:.25,x:2,y:6,sx:1.11,sy:1.15,angle:3},
      {at:.5,x:-6,y:16,sx:1.04,sy:1.13,angle:-9},{at:.75,x:-3,y:5,angle:4},
      {at:1,angle:27},{at:1.25,x:1,y:-3,angle:31},{at:1.5,x:1,y:-4,angle:29},
      {at:1.75,x:2,y:-5,angle:32},{at:2,x:3,y:-6,angle:35}],
      motion:[idle(1.93,5520,180,{y:1.36}),tap(9,-2,147),grow(2,.014)]}),
  ];
  for(const [i,x] of [47,72].entries()){
    parts.push(part('ear-'+i,[
      fill('M-14 3Q-13 -18 8 -35Q13 -18 12 11Z','$mark'),
      fill('M-6 1L5 -24Q9 -6 6 8Z','$inner'),
      fill('M-9 1L-2 -12L2 -9L6 -14L7 5Z','$bib'),
    ],[0,0],{parent:'head',frames:[{at:0,x,y:50,sx:.73,sy:.57,angle:i?16:-21},
      {at:.5,x,y:50,angle:i?-7:-17},{at:1,x,y:50,angle:i?8:-16},{at:2,x,y:50,angle:i?9:-15,sy:1.12}],
      motion:[idle(i?2:-2,3600+i*680,641*i),tap(i?12:8,0,i*52)]}));
  }
  parts.push(part('mask',[
    fill('M37 58C41 31 76 30 86 53L105 59L96 63L109 72L91 76L98 82Q55 105 41 86L38 70Z','$fur'),
    fill('M33 62L46 42L65 38L88 47L76 51L82 53Q56 49 50 66Z','$mark'),
    fill('M40 73Q46 62 64 74L87 63L82 71L99 70Q82 92 61 90Q39 89 37 84Z','$bib'),
    stroke('M42 58Q49 51 64 53M67 70L77 62M71 72L80 68','$bib',2.4),
    fill('M41 51L65 46L76 49L65 50L71 52L55 53Z','$fur'),
  ],[65,70],{parent:'head'}),
  part('muzzle',[
    fill('M14 65L45 56L62 71L47 78Q27 78 15 74Z','$bib'),
    fill('M14 65L44 55L60 70L43 66L45 70L21 74Z','$fur'),
    fill('M10 66Q14 60 23 64Q26 68 19 74Q12 74 10 66Z','$ink'),
    oval(16,65,2.65,1.37,white,.7),
    stroke('M27 69h.1M33 70h.1M35 66h.1M40 68h.1','$mark',1.6,.74),
    {...fill('M19 74Q34 80 51 74Q45 80 27 79Z','$ink'),morph:{from:.7,to:1,d:'M19 74Q34 80 51 74Q46 88 27 86Z'}},
    {...fill('M30 78Q36 76 43 77Q38 78 32 78Z','$inner'),morph:{from:.7,to:1,d:'M30 85Q37 80 44 83Q38 87 32 87Z'}},
    {...fill('M19 74Q32 81 51 76L57 86Q28 89 19 74Z','$bib'),morph:{from:.7,to:1,d:'M21 84Q36 88 51 79L57 86Q29 99 21 84Z'}},
    stroke('M20 74Q35 79 50 74','$ink',1.9),
  ],[54,70],{parent:'head',frames:[{at:0,sx:.63,sy:.81},{at:.32,sx:.72,sy:.92},{at:.77,sx:.94},{at:1},{at:2,sx:1.03}]}),
  {...pupil('eye','head',54,61,6.5,1),frames:[{at:.11},{at:.75,sy:.9,angle:-7},{at:1,sy:.82,angle:-4},{at:2,sy:.79,angle:-4}]});
  return art('wolf','animal',coat('#8d9fae','#fcf3df','#495d74','#db9d4c'),parts);
}

// The rack grows from two single tines and stays attached to the turning skull.
export function jackalope(){
  const parts:Part[]=[
    glints(183,57),
    part('body',[
      // The far forepaw is tucked under the chest. The curved wrist and
      // toe share one contour so the foot stays thin even on a small kit.
      fill('M88 121Q102 119 106 134L107 150C109 161 103 163 87 162Q80 161 85 156L94 152Z','$mark'),
      fill('M94 150Q99 154 106 150Q109 163 90 162Q78 162 87 155Z','$bib'),
      shade('M92 151Q99 155 106 150Q109 163 90 162Q78 162 87 155Z',.24),
      stroke('M90 157L88 161M95 158L94 161','$mark',1.2,.6),
      fill('M67 85Q82 91 112 81C161 59 194 93 180 138Q175 157 148 153C101 137 70 159 62 111Z','$fur'),
      fill('M65 90Q85 132 130 134L147 149C82 140 67 151 62 101Z','$bib'),
      shade('M147 93C116 94 112 122 135 145C90 131 114 90 147 93Z',.19),
      shine('M98 88C131 67 170 74 178 101Q154 72 98 88Z',.27),
    ],[119,166],{frames:[{at:0,sx:.63,sy:.622},{at:.47,sx:.83,sy:.8},{at:.82,sx:.95,sy:.93},{at:1,sy:.98},{at:1.5,sy:1.01,sx:1.045},{at:1.75,sy:1.045,sx:1.085},{at:2,sy:1.065,sx:1.1}].map(f=>({...f,x:6})),
      motion:bodyMotion}),
    part('tail',[fill('M163 111C166 92 198 88 200 102Q207 119 174 127Z','$bib'),
      shade('M173 120Q193 119 201 104Q201 126 176 126Z',.1)],[171,113],{parent:'body',
      frames:[{at:0,sx:.63,sy:.63,angle:29},{at:.8},{at:1.75,angle:-10},{at:2,sx:1.12,sy:1.16,angle:-14}],motion:[idle(5,3260,380),tap(-22,0,160)]}),
    part('haunch',[
      fill('M139 145C95 116 137 75 164 95Q186 107 179 136Q174 156 170 161Q166 168 125 165C109 165 110 155 120 153Z','$fur'),
      fill('M135 147Q148 153 168 149Q163 154 167 162Q159 166 134 165Z','$mark',.48),
      fill('M121 153Q136 148 153 152Q132 153 127 159Q138 165 164 164Q161 167 119 165C107 164 109 155 121 153Z','$bib'),
      stroke('M130 97C108 117 127 142 148 144M159 156Q151 150 140 150','$mark',1.8,.68),
      shine('M128 109Q139 82 165 99Q145 92 128 109Z',.29),
      stroke('M119 158Q116 160 118 165M125 158Q122 162 124 165','$mark',1.24,.79),
    ],[152,166],{parent:'body',frames:[{at:0,sx:.9,sy:.94},{at:.75},{at:1.5},{at:1.75,sx:1.09,sy:1.08}],motion:[tap(0,0,94,{sy:-.048}),grow(0,.023)]}),
    part('foreleg',[
      fill('M66 108C78 99 98 112 89 129Q80 139 78 154Q77 166 70 166L54 166Q46 165 53 158L63 153Q70 135 66 108Z','$fur'),
      shade('M89 116Q93 123 83 137L77 158Q72 163 68 161Q76 147 77 131Z',.16),
      fill('M63 150Q67 154 72 151L70 156L77 154Q78 164 71 166H53Q45 164 53 158L62 154Z','$bib'),
      stroke('M58 159Q55 161 56 165M64 160Q61 162 62 165M90 124Q81 136 80 143','$mark',1.37,.72),
      shine('M67 118L73 124L68 141Z',.24),
    ],[78,121],{parent:'body',frames:[{at:0},{at:.2},{at:.4,angle:7,y:-1},{at:.6},{at:.8,angle:6},{at:1},{at:2}],motion:[tap(18,-1,75,{sy:-.09})]}),
    part('neck',[fill('M62 80L92 75Q87 91 101 97L94 97Q94 109 102 114L91 110Q89 122 82 126L80 120L73 128Q57 116 62 80Z','$bib'),
      fill('M62 96Q72 107 85 102Q75 110 69 108L74 118Z','$mark',.23)],[77,103],{parent:'body'}),
    part('head',[],[75,85],{parent:'body',frames:[
      {at:0,x:3,y:18,sx:1.19,sy:1.39,angle:-7},{at:.2,x:3,y:7,sx:1.14,sy:1.39,angle:-4},
      {at:.47,x:1,y:3,sx:1.1,sy:1.24,angle:4},{at:1,x:-1,y:1,angle:2,sy:1.12},{at:2,x:-2,y:0,angle:3,sy:1.12}],
      motion:[idle(2.6,5420,724,{y:1.3}),tap(7,-2,120),grow(2,.017)]}),
  ];
  for(const i of [0,1]) {
    const x=77+i*9,y=66+i*4;
    parts.push(part('ear-'+i,[
      fill('M-7 6C-24 -31 -3 -64 15 -69Q32 -44 7 6Z',i?'$fur':'$mark'),
      fill('M-2 3Q-16 -36 12 -60Q18 -31 1 2Z','$inner'),
      fill('M3 -59L15 -69L18 -50L10 -54Z','$mark'),
      stroke('M-6 -19Q-7 -34 5 -51',white,1.45,.45),
    ],[0,0],{parent:'head',frames:[{at:0,x,y,angle:27+i*22,sx:.68,sy:.51},{at:.21,x,y,angle:18+i*23,sx:.8,sy:.78},{at:.56,x,y,angle:14+i*24,sy:.89},
      {at:1,x,y,angle:i?41:12},{at:2,x,y,angle:i?43:15,sy:1.08}],motion:[idle(5-i*9,3730+i*1310,770*i),tap(15-32*i,-1,110*i)]}));
  }
  for(const [i,x] of [51,66].entries()){
    const s=i?1:-1;
    parts.push(part('beam-'+i,[
      fill('M-4 0C-9 -25 7 -38 1 -62Q16 -42 4 -22Q1 -13 3 0Z','$horn'),
      fill('M-2 -24L2 -47L5 -42L4 -28Z','$light'),
      stroke('M-2 -4Q-5 -17 2 -31',white,1.4,.58),
    ],[0,0],{parent:'head',frames:[{at:.28,x,y:64,sx:s*.46,sy:.09,opacity:0},
      {at:.4,x,y:64,sx:s*.62,sy:.26,angle:s*10},{at:.6,x,y:64,sx:s*.76,sy:.52,angle:s*9},
      {at:1,x,y:64,sx:s*.88,sy:.85,angle:s*12-8},{at:1.25,x,y:64,sx:s*.94,sy:1,angle:s*14-8},
      {at:1.5,x,y:64,sx:s*1.09,sy:1.03,angle:s*16-9},{at:2,x,y:64,sx:s*1.09,sy:1.06,angle:s*16-9}],motion:[grow(3*s,.034)]}),
      part('tines-'+i,[fill('M1 -21Q19 -30 17 -48Q27 -29 0 -16Z','$horn'),
        blade(3,-36,-9,-54,3,'$horn',-3)],[1,-24],{parent:'beam-'+i,frames:unfold(.59+i*.02,.82+i*.14,8),motion:[grow(7)]}),
      part('fork-'+i,[blade(2,-37,18,-65,4,'$horn',9),blade(2,-23,-10,-43,3,'$horn',3)],[2,-37],
        {parent:'beam-'+i,variant:'alternate',frames:unfold(.21,.83,8)}));
  }
  parts.push(part('mask',[
    fill('M34 78Q42 48 74 53Q98 57 95 79L101 81L95 84L98 88C87 105 56 111 37 99Q21 91 34 78Z','$fur'),
    fill('M30 83Q38 88 49 87Q58 83 69 85Q79 84 86 80Q78 94 69 96L78 96Q62 108 39 101Q27 96 30 83Z','$bib'),
    fill('M28 84Q34 80 40 85Q38 89 32 90Z','$mark'),
    stroke('M33 89Q36 96 45 92M47 91Q32 89 20 91M49 94L25 99','$mark',1.23,.8),
    stroke('M79 66L75 73M85 70L80 77',white,1.7,.67),
    fill('M42 77Q51 57 73 68L78 65Q74 82 54 83Z','$bib',.81),
    stroke('M51 72Q60 63 70 72L73 70','$mark',2.32),
    shine('M38 75Q42 60 58 57L44 73Z',.26),oval(51,87,2,1.2,'$mark',.5),
  ],[65,78],{parent:'head'}),...waking(pupil('eye','head',60,75,6.9,1),7),
  mature('crown','beam-1',1,[3,-47],[
    fill('M3 -42Q8 -51 2 -73Q16 -59 6 -42Z','$horn'),
  ],2),
  mature('brow-tine','beam-0',2,[0,-18],[
    fill('M3 -17Q20 -20 30 -39Q33 -28 19 -22L34 -24Q26 -15 0 -13Z','$horn'),
  ],3,110),
  mature('hock','haunch',3,[164,138],[
    fill('M153 125Q176 120 180 101C190 140 173 160 166 163L155 161Q169 148 160 141L155 143Z','$fur'),
    stroke('M169 153Q176 147 177 132M172 141L174 132','$bib',1.7,.8),
  ],1),
  mature('ruff','neck',4,[93,86],[
    fill('M80 86Q93 64 126 68L112 77L132 79L112 93L96 96Z','$fur'),
    blade(93,90,116,72,4,'$bib',-3),
  ],5),
  part('dapple',[oval(110,102,6,3.6,'$bib'),oval(126,96,4,3,'$bib'),oval(145,91,5,3,'$bib'),
    oval(120,111,4,3,'$bib'),oval(137,104,3,2,'$bib')],[129,99],{parent:'body',frames:unfold(.52,1.67)}));
  return art('jackalope','animal',coat('#bf7343','#ffedd0','#723a2d','#43958b',{horn:'#63312c',light:'#eda73f'}),parts);
}
