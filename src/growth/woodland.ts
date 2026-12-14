import { art, blade, dark, fill, grow, idle, oval, part, shade, shine, stroke, tap, unfold, white } from './ink';
import { late, bodyMotion, coat, crestMark, fluff, glints, marking, pupil, toe } from './animalInk';
import type { Part } from './work';

export function antlers(parent:string,x:number,y:number,scale:number,from:number) {
  return [-1,1].map((s,i)=>part('antler-'+i,[
    fill('M0 0C4 -18 27 -17 23 -50Q29 -45 28 -34Q35 -39 42 -52Q43 -37 26 -26Q21 -14 7 -7L4 1Z','$horn'),
    stroke('M10 -12Q-3 -27 3 -39M18 -19Q33 -16 42 -29','$horn',4),
    stroke('M0 -3Q20 -20 22 -23',white,1.35,.43),
  ],[0,0],{parent,frames:[{at:0,x:x+s*15,y,sx:s*scale*.4,sy:scale*.42},
    {at:from,x:x+s*14,y,sx:scale*.53*s,sy:scale*.42},{at:.83,x:x+s*16,y,sx:s*scale,sy:scale},
    {at:1.93,x:x+s*16,y,sx:s*scale*1.2,sy:scale*1.13}],motion:[grow(s*2,.04)]}));
}

export function woodland(id:'rabbit'|'squirrel') {
  const bushy=id==='squirrel';
  const parts:Part[]=[];
  if(bushy)parts.push(part('brush',[
    fill('M137 157C229 182 239 71 203 30Q180 4 144 25Q119 39 136 70Q146 82 161 78L154 67C198 69 164 119 147 113Z','$fur'),
    fill('M141 148C218 138 222 42 179 31C146 22 125 51 146 64Q145 49 165 49C198 53 184 125 151 127Z','$mark'),
    shine('M152 21Q189 6 208 50Q190 21 152 32Z'),
    stroke('M204 62C217 92 198 121 182 135','$bib',2.6,.67),
  ],[147,145],{frames:[{at:0,x:-13,y:7,angle:19,sx:.48,sy:.36},{at:.48,angle:6,sx:.79,sy:.83},{at:1},{at:2,sx:1.08,angle:-3}],
    motion:[idle(-3.6,3860,438,{sx:.027}),tap(-12,-1,65),grow(-3,.047)]}));
  else parts.push(part('cotton',[oval(166,135,17,16,'$bib'),oval(164,132,15,15,'$fur'),shine('M153 123Q159 110 175 121L172 130Q162 121 153 133Z')],[151,143],
    {frames:[{at:0,x:-11,y:10,sx:.6,sy:.66},{at:.87},{at:2,sx:1.23,sy:1.15}],motion:[idle(5,2870,333),tap(19,-7)]}));
  parts.push(part('body',[
    fill('M84 102C84 72 141 75 153 103Q182 152 150 162L86 162Q63 143 84 102Z','$fur'),
    oval(103,128,27,32,'$bib'),
    ...toe(85,159,'$fur'),
    fill('M130 151C111 119 155 99 165 130C171 153 159 165 131 165H112C108 158 116 153 130 151Z','$fur'),
    shade('M132 121Q119 143 137 151Q148 157 163 141Q161 167 129 164L113 160L130 151Q119 134 132 121Z'),
    stroke('M129 150C115 122 143 107 156 122','$mark',1.6,.62),
    fill('M110 164Q109 153 128 153Q143 151 145 163Q138 168 110 164Z','$bib'),
    stroke('M118 159L117 164M125 159L124 164',dark,1.15,.53),
  ],[112,164],{frames:[{at:0,sx:.67,sy:.52},{at:.48,sy:.83,sx:.84},{at:1},{at:2,sx:1.06}],motion:bodyMotion}),
  part('neck',[oval(99,110,18,9,'$bib')],[99,120],{parent:'body'}),
  part('paws',[
    fill('M79 105C70 109 68 131 83 139Q96 143 97 133Q98 127 87 125Q88 108 79 105Z','$fur'),
    shade('M73 117Q73 126 87 131L91 139C73 138 71 125 73 117Z'),
    stroke('M86 113Q85 124 90 126','$mark',1.5,.62),
    fill('M82 130Q91 123 96 132Q100 141 89 142Q79 140 82 130Z','$bib'),
    stroke('M90 137L90 141M86 136L85 139',dark,1.1,.42),
  ],[100,111],{parent:'body',motion:[idle(1.6,3240),tap(-6,-1)]}));
  if(bushy)parts.push(part('acorn',[oval(87,133,10,15,'$mark'),oval(87,125,13,6,'$ink'),stroke('M87 122Q85 116 92 115','$ink',2),
    stroke('M81 133L82 140',white,1.4,.57)],[87,133],{parent:'paws',frames:unfold(.28,.78,23),motion:[idle(-6,3150),tap(23)]}));
  parts.push(part('near-paw',[
    fill('M121 106Q139 114 123 135Q116 146 103 143Q92 143 94 134Q94 128 105 126Q110 112 121 106Z','$fur'),
    shade('M126 114Q128 130 109 139L106 144Q131 143 126 114Z'),
    stroke('M124 132Q121 140 110 143M115 111Q107 117 105 126','$mark',1.55,.6),
    fill('M109 130Q113 136 106 143Q94 145 94 136Q93 128 103 126Z','$bib'),
    stroke('M96 135L100 134M96 139L101 138',dark,1.1,.47),
  ],[117,113],{parent:'paws',motion:[tap(6,-1)]}));
  const center=bushy?73:87;
  parts.push(part('head',[],[100,85],{frames:[{at:0,x:6,y:35,sx:.73,sy:.76,angle:-6},{at:.55,x:1,y:15,sx:.93,sy:.95,angle:4},{at:1,y:center-85},{at:2,y:center-86,angle:-4}],
    motion:[idle(-2.5,5350,780,{y:1.2}),tap(8,-6),grow(-4,.056)]}));
  for(const [i,s] of [-1,1].entries()) {
    const x=101+s*14,y=66,angle=bushy?s*9:s*12+5;
    parts.push(part('ear-'+i,bushy?[
      fill('M-12 7Q-19 -11 -3 -27Q11 -28 12 8Z','$fur'),oval(-2,-9,6,12,'$mark'),
      fill('M-11 -18L-9 -38L-4 -30L-1 -40L3 -24Z','$fur'),
    ]:[
      fill('M-6 4C-16 -21 -15 -64 -1 -65C13 -66 18 -25 7 6Z','$fur'),
      fill('M-2 3C-8 -23 -10 -53 -1 -57Q12 -43 2 2Z','$inner'),
      stroke('M-6 -49Q-8 -29 -3 -17',white,1.8,.37),
    ],[0,0],{parent:'head',frames:[{at:0,x,y,sx:.66,sy:.52,angle:s*30},{at:.58,x,y,sx:.96,sy:.87,angle},{at:1,x,y,angle},{at:2,x,y,angle:angle+s*6,sy:1.04}],
      motion:[idle(4.6*s,4160+i*1520,505+i*691),tap(s*18,0,260*i)]}));
  }
  parts.push(part('cheek',[
    fill(bushy?'M61 80Q78 46 111 50Q153 57 138 97L144 100Q121 115 83 109Q52 107 56 91Z':
      'M66 82Q71 52 101 51Q139 49 141 86C148 116 61 122 60 93Z','$fur'),
    fill('M60 84Q72 96 89 82C108 100 129 85 142 86Q139 113 94 113Q56 110 60 84Z','$bib'),
    oval(81,94,11,8,'$bib'),oval(101,95,10,7,'$bib'),
    fill('M84 89Q91 86 97 89Q91 99 84 89Z',bushy?'$ink':'$inner'),
    stroke('M91 93Q89 99 84 97M91 94Q94 99 98 97','$ink',1.25),
    stroke('M69 92L49 91M70 95L53 99M115 92L143 92M115 96L137 101','$mark',1,.6),
  ],[100,85],{parent:'head'}),
  pupil('left','head',73,80,4.7,0),pupil('right','head',112,79,5.7,0),
  fluff(103,58,.44,'head','fringe','$bib',14),
  part('dapple',[oval(84,68,5,7,'$mark',.55),oval(126,79,6,9,'$mark',.5),oval(101,63,3,4,'$mark')],[99,78],{parent:'head',variant:'alternate'}),
  part('whorl',[stroke('M138 125Q144 119 152 125M136 129L141 126',white,1.7,.56)],[145,128],{parent:'body',frames:[{at:.45,opacity:0},{at:1}]}));
  if(bushy)parts.push(marking('plume','brush',[191,103],[
    fill('M177 115Q204 97 201 65Q210 90 196 105L203 101Q193 117 177 120Z','$bib'),
    stroke('M187 106Q202 94 203 77','$mark',1.6,.64),
  ],1.09,1.92));
  else for(const i of [0,1])parts.push(marking('tuft-'+i,'ear-'+i,[0,-53],[
    fill('M-9 -47Q-8 -64 -1 -64Q7 -64 10 -48Q2 -58 -9 -47Z','$mark',.82),
    stroke('M-5 -55Q-4 -60 -1 -61','$bib',1.55),
  ],1+i*.12,1.78+i*.12));
  return art(id,'animal',bushy?coat('#bb5e32','#ffe3ba','#7e3925','#643e26'):
    coat('#d5bca9','#fff5e6','#946f64','#86534b'),parts);
}

export function panda(){
  const parts:Part[]=[
    part('body',[oval(120,123,50,42,'$ink'),oval(120,133,38,32,'$fur'),
      shade('M83 138Q119 166 156 138Q154 169 120 164Q86 162 83 138Z'),
    ],[120,165],{frames:[{at:0,sx:.67,sy:.58},{at:.56,sx:.91,sy:.86},{at:1},{at:2,sx:1.1}],motion:bodyMotion}),
    part('neck',[oval(120,107,22,12,'$mark')],[120,120],{parent:'body'}),
    part('head',[
      oval(80,41,20,19,'$ink'),oval(160,41,20,19,'$ink'),oval(80,42,11,11,'$mark'),oval(160,42,11,11,'$mark'),
      oval(120,70,56,44,'$fur'),shade('M64 70Q70 104 126 104Q167 98 175 67Q168 116 120 114Q72 114 64 70Z',.13),
      fill('M81 71C94 48 118 54 108 76Q85 107 81 71M159 71C146 48 122 54 132 76Q155 107 159 71Z','$ink'),
      oval(120,87,16,11,'$bib'),oval(120,82,7,4.5,'$ink'),
      stroke('M113 90Q120 98 127 90M120 84V93','$ink',1.8),
    ],[120,76],{frames:[{at:0,y:33,sx:.73,sy:.75,angle:-9},{at:.5,y:14,sx:.92,sy:.92,angle:5},{at:1},{at:2,angle:5}],
      motion:[idle(2.6,6130,818,{y:1.3}),tap(-12,-5),grow(4,.058)]}),
    pupil('left','head',97,70,6,2),pupil('right','head',143,70,6,2),
    part('bamboo',[stroke('M143 157L188 62','$leaf',6),stroke('M151 136L160 141M171 94L181 99','$tip',3),
      blade(178,85,169,50,7,'$leaf',-7),blade(178,85,206,70,7,'$tip',-4),
      blade(168,105,196,106,6,'$leaf',-4)],[151,148],{parent:'body',frames:unfold(.15,.82,42),motion:[idle(2.5,3210),tap(-12),grow(-6)]}),
  ];
  for(const [i,s] of [-1,1].entries()) {
    const x=120+s*39;
    parts.push(part('arm-'+i,[
      fill('M-6 -6C6 -14 20 3 14 15Q11 24 -3 30Q-15 34 -19 25Q-22 15 -11 10Z','$ink'),
      fill('M-16 25Q-18 16 -6 13Q4 10 11 4Q10 19 -8 23Z','$mark',.86),
      stroke('M-12 23L-16 26M-8 26L-11 30',white,1.3,.44),
    ],[0,0],{parent:'body',frames:[{at:0,x,y:111,sx:s,angle:s*8},{at:1,x,y:111,sx:s,angle:i?9:-3}],
      motion:[idle(2*s,4190+i*460),tap(s*8,-2)]}),
    part('paw-'+i,[
      fill('M-18 2C-23 -13 -16 -24 -3 -23Q16 -21 20 -4Q23 13 4 14Q-13 16 -18 2Z','$ink'),
      oval(1,3,9,7,'$mark'),...[-7,0,7].map(n=>oval(n,-7-Math.cos(n/4)*2,2.8,3,'$mark')),
      shade('M-17 2Q-8 17 12 9Q-4 23 -17 2Z',.3),
    ],[0,0],{parent:'body',frames:[{at:0,x,y:151,sx:s*.78,sy:.81,angle:s*18},{at:.71,x,y:152,sx:s,angle:s*14},{at:2,x,y:152,sx:s,angle:s*17}]}));
  }
  parts.push(late('spray','bamboo',[186,67],[
    blade(186,68,188,31,6,'$tip',4),blade(186,65,211,38,8,'$leaf',-7),
    stroke('M187 66L207 42',white,1.2,.6),
  ],-14,190));
  parts.push(crestMark([151,47],'head'),fluff(123,31,.49,'head','hair','$fur',-7));
  return art('panda','animal',coat('#e6e3dc','#fffbef','#565665','#998359',{leaf:'#699655',tip:'#b8c85b'}),parts);
}

export function hedgehog() {
  // A single serrated mantle turns with the back. The short quills follow
  // its curve from the brow to the rump, preserving their spacing on a tap.
  const mantle='M57 98Q53 83 56 71Q63 73 67 77Q65 62 70 53Q78 56 82 62Q83 50 92 41Q99 45 102 51Q108 39 120 34Q124 39 124 45Q135 34 148 34Q149 42 145 48Q159 39 174 42Q173 49 167 55Q185 51 196 58Q194 64 186 68Q203 69 212 80Q208 85 201 87Q214 91 218 104Q213 108 205 108Q216 115 214 125Q208 128 201 126Q206 134 202 140Q185 155 141 151Q69 148 57 98Z';
  const parts:Part[]=[
    part('back',[],[126,166],{frames:[{at:0,sx:.62,sy:.58},{at:.45,sx:.84,sy:.8},{at:1},{at:2,sx:1.025,sy:1.035}],
      motion:[idle(0,3260,180,{sy:.021}),tap(0,0,0,{sy:-.043,sx:.02}),grow(-1,.04)]}),
    part('far-feet',[
      fill('M110 142L109 152C98 153 98 162 106 162H118Q125 160 124 145ZM181 135L181 151Q171 154 173 159Q174 162 181 162H188Q193 161 194 153L195 139Z','$mark'),
      stroke('M107 158L106 161M113 158L112 161M180 157L179 161M186 158L185 161','$bib',1.1,.47),
    ],[138,151],{parent:'back'}),
    part('quills-0',[
      fill(mantle,'$fur'),stroke(mantle,'$mark',2.1),
      shade('M61 92Q68 54 113 74Q136 83 138 120Q180 143 206 113L200 126Q205 136 201 140Q166 157 104 138Z',.17),
      fill('M71 73Q72 61 72 58L82 70Q86 55 92 48L103 59Q110 45 119 39Q121 45 122 54C98 57 98 70 71 73Z','$tip',.78),
      stroke('M129 51Q135 42 143 40M157 53L166 48M177 63L187 61M197 84L204 81','$bib',2.5,.65),
    ],[131,142],{parent:'back',frames:[{at:0,sy:.8},{at:.55,sy:.92},{at:1},{at:2,sy:1.025}],
      motion:[idle(.6,4420,160),tap(2,0,40,{sy:.086}),grow(1,.035)]}),
    part('belly',[
      fill('M67 112Q94 94 112 117Q137 138 190 135C180 155 118 163 78 148Z','$bib'),
      shade('M87 136Q130 158 178 142Q144 163 97 149Z',.12),
    ],[132,145],{parent:'back'}),
    part('feet',[
      fill('M79 141Q89 146 101 141Q97 147 95 160H81ZM149 143C146 132 167 126 173 136Q177 143 167 152L164 160H150Q156 153 149 143Z','$fur'),
      stroke('M151 136Q146 141 152 149M172 143Q172 147 167 151','$mark',1.6,.62),
      ...toe(86,161,'$mark'),...toe(156,161,'$mark'),
      stroke('M80 161L80 164M86 161L86 164M150 161L150 164M156 161L156 164','$bib',1.2,.64),
    ],[128,159],{parent:'back'}),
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
    stroke('M39 118Q47 115 51 110','$tip',2,.84),
    fill('M18 114Q22 107 34 110Q44 114 33 124Q29 127 24 124Q17 120 18 114Z','$ink'),
    oval(24,114,3.1,2,white,.83),oval(83,123,9,4.3,'$inner',.78),
    stroke('M44 133Q51 139 58 131M59 93Q65 88 72 91','$mark',2.1),
    oval(72,125,1.3,1.3,'$tip'),oval(66,128,1,1,'$tip'),
  ],[99,129],{parent:'back',frames:[{at:0,x:3,y:2,sx:1.01,sy:1.1,angle:-4},{at:.58,angle:2},{at:1},{at:2,angle:1}],
    motion:[idle(1.9,3280,200),tap(-7,1,100,{sx:-.055}),grow(3,.028)]}),
  part('ear',[
    fill('M90 98C77 88 88 70 101 73C116 76 115 96 100 102Z','$fur'),
    fill('M92 96C84 86 92 76 100 79Q114 86 99 98Z','$inner'),
    stroke('M92 88Q91 81 99 81',white,1.7,.65),
  ],[97,99],{parent:'head',frames:[{at:0,sx:.76,sy:.72},{at:.87}],motion:[idle(2,4810),tap(11)]}),
  pupil('eye','head',66,107,8.2,2),
  marking('forelock','quills-0',[134,67],[
    blade(88,68,91,56,3.4,'$bib',-.5),blade(99,63,100,56,2.7,'$bib',1),
    blade(144,65,153,52,3,'$bib',1),blade(164,75,176,66,3.3,'$bib',-1),
  ],1.05,1.9),crestMark([99,95],'head'));
  return art('hedgehog','animal',coat('#996244','#f4dcb7','#603a31','#785644',{tip:'#c99160'}),parts);
}

export function otter() {
  return art('otter','animal',coat('#9a6544','#f6d3a4','#603e32','#84542e',{tip:'#91aca2'}),[
    part('tail',[fill('M123 141Q166 167 193 126Q203 105 226 102C193 120 227 182 126 161Z','$fur'),
      shade('M146 155Q192 168 209 115Q202 169 146 161Z')],[130,151],
    {frames:[{at:0,sx:.56,sy:.55,y:6},{at:.66,sx:.94,sy:.87},{at:1},{at:2,sy:1.21}],motion:[idle(3,4830),tap(-16),grow(1)]}),
    part('body',[fill('M84 70Q96 56 129 74C118 108 166 113 163 150Q158 171 94 163Q62 144 83 107Z','$fur'),
      fill('M89 75Q97 86 118 72C109 103 141 144 121 162Q67 160 84 109Z','$bib'),
      shade('M149 120Q156 142 134 152Q135 166 161 155Z'),
      fill('M155 131Q167 156 148 162L135 161C133 152 149 146 155 131ZM83 141L94 151L100 163Q83 165 83 141Z','$fur'),
      stroke('M153 124Q133 124 135 147L141 153','$mark',1.7,.6),
      ...toe(139,161,'$mark'),...toe(94,161,'$mark')],[115,164],
    {frames:[{at:0,sx:.8,sy:.46},{at:.41,sy:.73,sx:.91},{at:1},{at:2,sx:1.08,sy:1.07}],motion:bodyMotion}),
    part('neck',[oval(103,91,15,8,'$bib')],[103,99],{parent:'body'}),
    part('head',[oval(69,47,11,11,'$mark'),oval(139,47,11,11,'$mark'),oval(104,56,42,32,'$fur'),
      fill('M63 60Q80 67 103 56Q132 69 145 57Q141 87 105 88Q69 88 63 60Z','$bib'),
      oval(93,67,14,9,'$bib'),oval(114,67,14,9,'$bib'),oval(104,60,9,5,'$ink'),
      stroke('M104 64Q105 75 93 71M104 66Q106 74 115 71','$mark',1.55),
    ],[102,67],{frames:[{at:0,y:53,sx:.78,sy:.81,angle:9},{at:.5,y:24,sx:.87,sy:.93,angle:-7},{at:1},{at:2,y:-4,angle:6}],
      motion:[idle(2.6,4010,900,{y:1.5}),tap(-13,-5),grow(4)]}),
    pupil('left','head',83,54,5.4,2),pupil('right','head',125,54,5.4,2),
    part('whiskers',[stroke('M86 67L53 63M86 71L52 74M88 74L63 83M121 67L157 63M123 71L154 74M121 75L143 84','$ink',1.3,.73)],[103,72],
      {parent:'head',frames:[{at:0,sx:.53,sy:.5},{at:.93},{at:2,sx:1.19}],motion:[idle(2.7,2810),tap(8)]}),
    part('shell',[fill('M103 137Q74 117 92 110Q96 101 104 107Q119 98 120 115Q128 123 103 137Z','$tip'),
      stroke('M103 136L95 114M103 136V109M103 136L114 112',white,1.5,.66)],[103,130],{parent:'body',frames:unfold(.34,.81),motion:[idle(2),tap(-7,-3)]}),
    part('paw-l',[
      fill('M81 98C68 95 61 121 73 128Q88 138 95 130Q101 122 84 117Q89 101 81 98Z','$fur'),
      shade('M76 100Q65 123 88 128Q79 135 70 125Q63 109 76 100Z'),
      fill('M76 125Q76 116 85 117Q99 120 96 128Q94 137 76 130Z','$mark'),
      stroke('M94 124L90 125M93 129L89 129',white,1.1,.49),
    ],[80,102],{parent:'body',motion:[idle(2,4100),tap(10,-2)]}),
    part('paw-r',[
      fill('M125 99C140 93 152 126 128 132Q112 136 112 124Q111 118 125 114Q121 106 125 99Z','$fur'),
      shade('M138 107Q143 125 119 126Q124 137 134 130Q147 121 138 107Z'),
      fill('M132 124Q129 114 121 116Q105 122 113 131Q124 138 132 124Z','$mark'),
      stroke('M113 123L117 124M114 128L118 128',white,1.1,.49),
    ],[129,103],{parent:'body',motion:[idle(-2,4280),tap(-11,-1,160)]}),
    late('pearl','shell',[104,116],[
      oval(104,109,8,8,'$bib'),oval(102,106,3,3,white),stroke('M99 113Q105 118 109 113','$mark',1.4,.5),
    ],-17,210),
    crestMark([129,37],'head'),fluff(105,27,.41,'head','forehead','$mark'),
  ]);
}

export function wolf() {
  // A three-quarter face and a heavy winter ruff, with all four feet planted.
  // The far pair is drawn first and the brush pivots at the hip.
  const parts:Part[]=[
    part('body',[],[121,163],{frames:[{at:0,sx:.67,sy:.52},{at:.42,sx:.85,sy:.75},{at:1},{at:2,sx:1.025,sy:1.03}],motion:bodyMotion}),
    part('tail',[
      fill('M154 107C174 86 190 103 204 112Q220 125 229 113Q229 142 203 150C175 159 156 137 154 107Z','$fur'),
      fill('M168 104C188 91 207 136 229 113Q224 139 202 140L206 136Q184 137 168 104Z','$mark'),
      fill('M166 121Q182 156 218 139Q187 170 166 121Z','$bib'),
      shine('M178 104Q193 106 203 121L195 117L197 121Z'),
    ],[161,112],{parent:'body',frames:[{at:0,sx:.57,sy:.69,angle:17},{at:.58,sx:.89,sy:.94,angle:4},{at:1},{at:2,angle:-15}],
      motion:[idle(6,4220),tap(-19),grow(-8)]}),
    part('far-paws',[
      fill('M101 114Q121 115 119 136L113 156Q107 162 101 156L104 142L99 125ZM137 110Q159 112 153 132L147 144L145 158H132L135 143Q124 130 137 110Z','$mark'),
      ...toe(107,157,'$fur'),...toe(138,157,'$fur'),
    ],[119,158],{parent:'body'}),
    part('coat',[
      fill('M63 101C64 68 97 65 118 84C142 97 173 79 183 109C188 120 176 132 177 139Q180 144 175 150L173 161Q165 164 159 161Q163 148 155 141L146 134Q131 141 111 139L96 136Q89 146 90 161H76L76 135Q59 127 63 101Z','$fur'),
      fill('M84 84Q105 74 126 87C145 94 166 84 179 103Q159 96 147 108L152 103Q127 115 110 107L113 112Q96 105 84 84Z','$mark'),
      fill('M100 126Q131 137 145 119Q146 131 163 138Q141 132 110 141L92 138Z','$bib'),
      shade('M150 110Q138 130 162 137Q172 143 167 158L160 159Q162 148 154 141Q132 125 150 110Z'),
      stroke('M98 127Q91 138 90 152M151 111Q141 123 155 136M174 142L171 153','$mark',1.7,.65),
      ...toe(81,161,'$bib'),...toe(166,161,'$bib'),
    ],[121,130],{parent:'body'}),
    part('neck',[
      fill('M66 78Q69 103 61 106L68 107Q69 125 87 133L85 126Q93 134 105 135L102 125Q113 127 124 120Q112 117 113 89Z','$bib'),
      shade('M68 93Q82 118 113 103Q90 124 68 93Z',.12),
    ],[91,119],{parent:'body'}),
    part('ruff',[fill('M95 99Q118 99 132 119L119 116L124 125L107 120Q110 129 100 136Q105 121 92 116Z','$bib')],
      [96,104],{parent:'neck',frames:unfold(.24,1.12),motion:[idle(-3),tap(-8)]}),
    part('silver',[stroke('M126 95Q134 103 145 99M147 95Q157 94 165 97','$bib',2.8,.83)],[144,96],{parent:'body',variant:'alternate'}),
    part('head',[],[85,79],{frames:[{at:0,x:14,y:36,sx:.78,sy:.8,angle:-7},{at:.46,x:6,y:18,sx:.9,sy:.93,angle:5},{at:1},{at:2,angle:4,y:-4}],
      motion:[idle(2.4,5520,180,{y:1.5}),tap(13,-4),grow(3)]}),
  ];
  for(const [i,s] of [-1,1].entries()){
    const x=81+s*24,y=i?46:49;
    parts.push(part('ear-'+i,[
      fill('M-14 0Q-1 -22 16 -29C23 -31 25 -1 15 14Z','$mark'),
      fill('M-4 0Q3 -15 15 -22Q19 -11 10 6Z','$inner'),
      fill('M-3 3L3 -9L7 -6L13 -12L11 4Z','$bib'),
    ],[0,0],{parent:'head',frames:[{at:0,x,y,sx:s*.78,sy:.69,angle:16*s},{at:.6,x,y,sx:s,sy:.96},{at:1.55,x,y,sx:s,sy:1.1}],
      motion:[idle(s*3,3600+i*680,641*i),tap(17*s,0,i*105)]}));
  }
  parts.push(part('mask',[
    fill('M39 68C39 25 109 22 122 56Q125 67 136 74L129 75L138 83Q127 94 115 94Q107 107 81 108C56 109 35 98 29 84L36 83L31 80Z','$fur'),
    fill('M43 53C53 26 105 28 117 53Q97 41 83 57L75 69L66 58Q58 48 43 53Z','$mark'),
    fill('M33 84Q43 78 53 83Q60 72 75 72Q87 72 91 82Q104 85 124 75L119 81L132 82C117 111 50 123 33 84Z','$bib'),
    oval(65,86,18,12,'$bib'),
    oval(47,78,6.4,2.7,'$inner',.67),oval(106,77,7.5,3,'$inner',.67),
    fill('M57 81Q65 77 73 81Q73 89 65 90Q58 89 57 81Z','$ink'),
    oval(62,82,2.3,1.1,white,.7),
    stroke('M65 89Q64 95 59 92M65 89Q70 98 79 90','$ink',1.7),
    stroke('M49 56Q54 53 58 55M87 54Q94 50 99 54','$bib',2.6),
    stroke('M110 64Q116 70 124 71M107 69L115 73','$mark',2.1,.67),
  ],[84,75],{parent:'head'}),
  pupil('left','head',53,68,6.5,1),pupil('right','head',92,67,7.6,1),
  late('hackles','body',[113,99],[
    fill('M103 82Q120 79 137 97L130 96Q141 107 142 118Q128 110 124 104L126 111Q109 107 103 82Z','$fur'),
    fill('M109 84Q127 93 130 100L121 97L121 100Z','$bib'),
  ],-8,180));
  return art('wolf','animal',coat('#8d9fae','#fcf3df','#495d74','#db9d4c'),parts);
}

// A long-legged hare in profile. The hindquarters carry the leap. The rack
// grows from two single tines and stays attached to the turning skull.
export function jackalope(){
  const parts:Part[]=[
    glints(183,57),
    part('body',[
      fill('M72 89Q96 92 119 83C167 62 192 110 173 140Q152 154 115 143C91 152 59 134 72 89Z','$fur'),
      fill('M73 88Q72 128 125 132L143 143Q65 163 73 88Z','$bib'),
      shade('M134 95Q115 117 136 139Q92 117 134 95Z'),
      stroke('M116 88Q143 72 163 91',white,2.4,.34),
      fill('M91 137Q85 141 95 152L91 160H106Q109 155 104 148L101 140Z','$mark'),
      ...toe(98,157,'$bib'),
    ],[119,164],{frames:[{at:0,sx:.64,sy:.49},{at:.47,sx:.85,sy:.68},{at:.82,sy:.97},{at:1},{at:2,sy:1.08}],
      motion:[idle(-.9,3780,0,{sy:.021}),tap(-3,-8,55,{sy:.05}),grow(1,.073)]}),
    part('tail',[fill('M167 104Q178 84 198 87L194 93L202 92Q193 118 170 122Z','$bib'),
      shade('M170 114Q187 111 198 97Q193 118 170 122Z')],[171,113],{parent:'body',
      frames:[{at:0,sx:.6,sy:.46,angle:39},{at:.8},{at:2,angle:-11}],motion:[idle(6,3260,380),tap(-27,-1,160)]}),
    part('haunch',[
      fill('M132 143C104 115 131 84 157 94Q189 102 178 139Q175 148 162 154C164 162 153 166 127 165Q116 156 143 150Z','$fur'),
      shade('M136 99C113 123 143 141 156 147L148 153C101 135 114 106 136 99Z'),
      stroke('M152 98C126 91 112 125 143 144L153 150M176 139Q172 147 161 152','$mark',1.9,.65),
      fill('M118 160Q122 151 147 151Q161 151 162 160Q161 167 132 166Q116 166 118 160Z','$bib'),
      stroke('M127 159Q124 161 126 165M134 159Q133 162 134 165','$mark',1.45),
    ],[156,126],{parent:'body',motion:[tap(5,0,94),grow(-2,.023)]}),
    part('foreleg',[
      fill('M70 111C80 101 92 115 85 128Q79 139 80 151C84 166 63 166 56 161Q56 154 66 151L68 125Z','$fur'),
      fill('M65 148Q72 152 80 148C84 166 73 167 54 165C42 163 50 151 65 152Z','$bib'),
      stroke('M58 159Q56 161 57 164M64 159L64 164M85 127L80 140','$mark',1.45,.8),
    ],[78,121],{parent:'body',frames:[{at:0,angle:-4},{at:.65,angle:4},{at:1}],motion:[tap(17,-2)]}),
    part('neck',[fill('M62 80L92 75L112 98L87 118L84 110L73 124L65 102L61 108Z','$bib'),
      blade(85,112,81,79,8,'$fur',6)],[77,103],{parent:'body'}),
    part('head',[],[75,85],{frames:[{at:0,x:16,y:40,sx:.76,sy:.77,angle:-11},{at:.47,x:4,y:22,sx:.93,sy:.94,angle:4},{at:1},{at:2,y:-4,angle:3}],
      motion:[idle(2.6,5420,724,{y:1.3}),tap(8,-4,120),grow(3,.036)]}),
  ];
  for(const i of [0,1]) {
    const x=77+i*9,y=66+i*4;
    parts.push(part('ear-'+i,[
      fill('M-7 6C-24 -31 -3 -64 15 -69Q32 -44 7 6Z',i?'$fur':'$mark'),
      fill('M-2 3Q-16 -36 12 -60Q18 -31 1 2Z','$inner'),
      fill('M3 -59L15 -69L18 -50L10 -54Z','$mark'),
      stroke('M-6 -19Q-7 -34 5 -51',white,1.45,.45),
    ],[0,0],{parent:'head',frames:[{at:0,x,y,angle:35+i*18,sx:.78,sy:.6},{at:.56,x,y,angle:8+i*22,sy:.89},
      {at:1,x,y,angle:15+i*24},{at:2,x,y,angle:26+i*26,sy:1.08}],motion:[idle(5-i*9,3730+i*1310,770*i),tap(15-32*i,-1,110*i)]}));
  }
  for(const [i,x] of [59,71].entries()){
    const s=i?1:-1;
    parts.push(part('beam-'+i,[
      fill('M-4 0C-9 -25 7 -38 1 -62Q16 -42 4 -22Q1 -13 3 0Z','$horn'),
      stroke('M-1 -12Q-8 -21 -18 -21Q-25 -23 -24 -37','$horn',4),
      stroke('M-2 -4Q-5 -17 2 -31',white,1.4,.58),
    ],[0,0],{parent:'head',frames:[{at:0,x,y:65,sx:s*.6,sy:.51,angle:s*25},{at:.4,x,y:65,sx:s*.75,sy:.68,angle:s*19},
      {at:1,x,y:65,sx:s,sy:.98,angle:s*16},{at:2,x,y:65,sx:s*1.07,sy:1.04,angle:s*19}],motion:[grow(5*s,.06)]}),
      part('tines-'+i,[fill('M1 -36Q-20 -40 -11 -60Q-13 -44 5 -43ZM-17 -20Q-35 -22 -36 -37Q-32 -28 -16 -24Z','$horn'),
        stroke('M2 -26Q19 -24 21 -43','$horn',3)],[1,-29],{parent:'beam-'+i,frames:unfold(.34+i*.12,1.15+i*.21,8),motion:[grow(7)]}),
      part('fork-'+i,[blade(2,-37,18,-65,4,'$horn',9),blade(-19,-22,-13,-40,3,'$horn',3)],[2,-37],
        {parent:'beam-'+i,variant:'alternate',frames:unfold(.21,.83,8)}));
  }
  parts.push(part('mask',[
    fill('M36 78Q46 52 74 55Q101 59 96 82L104 88L94 90L99 95Q72 110 37 96Q21 88 36 78Z','$fur'),
    fill('M32 84Q54 91 75 78L71 86L87 81Q80 105 44 100Q26 97 32 84Z','$bib'),
    fill('M31 82Q34 78 41 83L35 89Z','$ink'),
    stroke('M35 87Q38 95 48 90M49 89L22 87M50 91L27 95','$mark',1.2),
    stroke('M49 70Q54 64 62 66','$bib',2.2),
  ],[65,78],{parent:'head'}),pupil('eye','head',60,75,6.5,1),
  late('brow-tine','beam-0',[0,-31],[
    blade(0,-29,-24,-52,3,'$horn',-8),blade(-9,-38,-15,-57,2.5,'$horn',-4),
  ],8,140),
  part('dapple',[oval(110,102,6,3.6,'$bib'),oval(126,96,4,3,'$bib'),oval(145,91,5,3,'$bib'),
    oval(120,111,4,3,'$bib'),oval(137,104,3,2,'$bib')],[129,99],{parent:'body',frames:unfold(.52,1.67)}));
  return art('jackalope','animal',coat('#bb7f4d','#ffecd3','#6d412e','#357369',{horn:'#704837',light:'#e6b462'}),parts);
}
