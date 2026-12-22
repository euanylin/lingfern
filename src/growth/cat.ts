import { art, dark, fill, grow, idle, oval, part, shade, shine, stroke, tap, unfold, white } from './ink';
import { mature, bodyMotion, coat, forepaw, pupil, toe } from './animalInk';
import type { Part } from './work';

export function cat() {
  const parts: Part[] = [
    part('tail',[
      fill('M133 152C154 135 185 158 189 122C192 96 164 99 169 78C172 63 196 73 206 94C220 127 207 160 170 164Q144 168 133 152Z','$fur'),
      shade('M139 151C160 139 188 154 190 114Q200 160 139 151Z'),
      fill('M206 94Q189 93 185 103C173 94 163 84 171 74C182 64 199 79 206 94Z','$bib'),
      stroke('M175 78Q184 73 194 85',white,2,.58),
      shine('M172 79Q187 68 203 100Q190 85 183 90L186 86Q176 89 172 79Z',.49),
      stroke('M196 97Q207 111 199 127M195 136Q186 151 169 153',white,2.1,.36),
    ],[142,151],{frames:[{at:0,sx:.53,sy:.4,x:-9,y:4,angle:7},{at:.25,sx:.68,sy:.52,y:3,angle:4},{at:.5,sx:.82,sy:.79,y:2},{at:.75,sy:1.04,angle:-6},{at:1},{at:1.5,angle:-3,sy:1.02},{at:1.75,sx:1.16,sy:1.16,angle:0},{at:2,sx:1.18,sy:1.18,angle:-1}],
      motion:[idle(3.5,4250,530,{sx:.025}),tap(-10,0,190),grow(-3,.03)]}),
    part('rings',[
      fill('M189 111Q198 105 209 106L210 111Q199 110 190 117ZM188 128Q199 122 210 123L209 129Q199 127 186 134ZM180 142Q192 141 202 148L198 152Q188 146 174 146Z','$mark',.85),
    ],[188,128],{parent:'tail',frames:[{at:.22,opacity:0},{at:.76}]}),
    part('body',[
      fill('M84 81C58 109 75 122 67 143Q58 166 87 163L148 163C190 165 177 120 153 100Q148 77 130 69Z','$fur'),
      shade('M160 164Q179 144 154 111Q173 153 131 156L103 164Z'),
      fill('M82 88Q78 105 85 123L91 118L98 148L112 156L126 131L135 110L132 88Z','$bib'),
      shine('M75 108Q73 129 69 141Q78 135 79 113Z'),
      shade('M75 95Q94 118 152 93L159 105L144 107L147 111L124 109L110 118L98 113L99 116L75 107Z',.15),
    ],[110,163],{frames:[{at:0,sx:.706,sy:.503},{at:.25,sx:.79,sy:.636},{at:.5,sx:.88,sy:.78},{at:.75,sx:.93,sy:.91},{at:1},{at:1.25,sx:1.02,sy:1.02},{at:1.5,sx:1.08,sy:1.08},{at:2,sx:1.13,sy:1.13}],motion:bodyMotion}),
    part('legs',[
      fill('M140 127Q171 108 171 142Q172 159 155 161H138Q132 159 140 151Q131 136 140 127Z','$fur'),
      shade('M136 131Q141 149 153 148Q168 149 171 132Q175 159 156 161H139L137 155L144 150Q135 146 136 131Z'),
      stroke('M154 121C136 117 126 138 143 150','$mark',1.6,.65),
      shine('M136 137Q138 119 157 123L151 125L159 127Q145 125 136 137Z',.25),
      stroke('M149 134l5 -4 -1 3 7 -3M153 139l7 -2','$mark',1.4,.42),
      ...toe(144,158,'$bib'),
    ],[108,164],{parent:'body'}),
    part('step',forepaw(88,161),[88,131],{parent:'body',frames:[
      {at:0,x:-4,sx:1.16},{at:.25,x:-4,y:-8,angle:23,sx:1.13},
      {at:.5,x:-4,y:1,angle:5},{at:.75,x:1},{at:1},{at:2,x:-3}],
      motion:[tap(17,-5,130,{sy:-.18,ms:775})]}),
    part('paw',forepaw(118,161),[118,166],{parent:'body',frames:[{at:0,x:2,sx:1.14},{at:.65},{at:2,x:2}]}),
    part('stripes',[fill('M148 96L141 112L155 103M161 109L150 119L166 115M169 124L157 131L172 130','$mark')],[147,117],{parent:'body',frames:unfold(.26,.85)}),
    part('neck',[fill('M88 98Q108 104 130 98Q127 116 111 119L115 115L104 123L99 115L97 117Z','$bib')],[109,116],{parent:'body'}),
    part('head',[],[109,71],{frames:[{at:0,y:37,x:-5,sx:.73,sy:.76,angle:-8},{at:.25,y:27,x:-10,sx:.82,sy:.82,angle:-5},{at:.5,y:19,x:-3,sx:.88,sy:.9,angle:6},{at:.75,y:8,sx:.96,sy:.95,angle:-2},{at:1},{at:1.25,y:-4,angle:2},{at:1.5,y:-7,angle:4},{at:1.75,y:-8},{at:2,y:-11,angle:2,sx:1.055,sy:1.035}],
      motion:[idle(1.9,5920,826,{y:1.3}),tap(-6,-3,40),grow(2,.026)]}),
  ];
  for(const side of [-1,1]) {
    const x = 109+side*24;
    parts.push(part('ear'+(side<0?'l':'r'),[
      fill('M-17 1Q-2 -21 13 -30C21 -35 23 -3 15 20Z','$fur'),
      fill('M-5 1Q6 -16 14 -22Q19 -15 11 11Z','$inner'),
      fill('M-4 3L0 -9L2 -5L6 -12L6 -7L13 -14L9 1Z','$bib',.73),
      shine('M2 -4L15 -21L11 -9Z'),
      stroke('M4 -10L12 -16M6 -6L15 -12',white,1.2,.5),
    ],[0,0],{parent:'head',frames:[{at:0,x,y:52,sx:.7*side,sy:.74,angle:13*side},{at:.55,x,y:50,sx:side,sy:.89},{at:1,x,y:50,sx:side},{at:1.25,x:x+2*side,y:49,sx:side*1.08,sy:1.14,angle:4*side},{at:2,x:x+2*side,y:50,sx:side*1.08,sy:1.14,angle:6*side}],
      motion:[idle(3*side,3870+side*370,1340+side*750),tap(12*side,0,96+side*87)]}));
  }
  parts.push(part('mask',[
    fill('M70 55C75 28 132 26 146 53L151 73L156 78L151 81L154 87Q131 110 107 104Q77 106 62 86L67 82L62 79L67 72Z','$fur'),
    shade('M62 86Q93 107 124 94Q141 90 151 77L154 87Q118 125 62 86Z',.11),
    fill('M78 93Q86 80 99 78L107 65L116 79Q137 78 139 93Q118 116 78 93Z','$bib'),
    fill('M96 36L102 50L105 35L111 56L116 35L121 50L125 37Q111 32 96 36Z','$mark'),
    fill('M67 69L80 77L66 75M68 80L80 83L69 85M149 69L135 77L150 75M149 80L136 83L149 85','$mark'),
    shine('M72 63Q73 41 99 38L92 44L100 43Q85 48 72 63Z',.3),
    fill('M102 76L107 60L113 77L107 74Z','$bib',.5),
    stroke('M74 60L80 62M73 64L77 65M135 49L140 55M126 40L131 46','$bib',1.6,.56),
    stroke('M90 85h.2M94 88h.2M95 84h.1M119 84h.2M121 88h.2M125 85h.1','$mark',1.7,.66),
    shade('M85 92Q99 105 117 101L112 103L116 104Q95 106 85 92Z',.1),
    stroke('M82 57Q86 54 92 56M122 55Q128 54 132 58','$mark',2),
    oval(80,82,6.5,2.6,'$inner',.75),oval(136,82,6.5,2.6,'$inner',.75),
    fill('M102 82Q108 79 113 82Q112 86 107 87Z','$ink'),oval(105,82,1.55,.8,white,.6),
    stroke('M107 87Q104 93 99 89M107 87Q111 93 116 89','$ink',1.45),
  ],[108,70],{parent:'head'}), pupil('eye-l','head',88,69,6.8,1,true),pupil('eye-r','head',127,69,6.8,1,true),
  ...[-1,1].map(s=>mature('cheek-'+(s===1?'r':'l'),'head',4,[109+s*38,81],[
    fill(s===1?'M144 75Q152 75 158 71L156 79L164 78Q159 86 154 87L156 91L137 97Z':'M72 75Q64 75 58 71L60 79L52 78Q57 86 62 87L60 91L81 97Z','$fur'),
    stroke(s===1?'M146 82L158 78M140 90L151 88':'M70 82L58 78M76 90L63 88','$bib',2.4),
  ],s*4,143)),
  part('whiskers',[stroke('M90 85Q69 78 53 81M90 88Q71 86 51 94M92 90Q71 92 62 102M125 85Q142 79 162 82M124 88Q144 86 165 93M123 91Q140 92 156 102','$ink',1.25,.69)],[107,86],
    {parent:'head',frames:[{at:0,sx:.7,sy:.5},{at:1},{at:2,sx:1.16,sy:1.3}],motion:[idle(1.5,2760),tap(4)]}),
  part('spots',[oval(78,63,6,8,'$mark'),oval(132,47,9,6,'$mark'),oval(121,59,3,3,'$mark')],[107,60],{parent:'head',variant:'alternate'}),
  ...['earl','earr'].map((ear,i)=>mature(ear+'-fluff',ear,1,[12,-2],[
    fill('M12 -4L15 -17L22 -21L20 -14L26 -17L20 -9L23 -8L16 -4Z','$bib'),
    stroke('M9 1L14 -3',white,1.3,.85),
  ],6,120+i*55)),
  mature('bib','neck',2,[110,111],[
    fill('M85 104Q85 115 76 124L85 122Q84 128 80 132L91 129Q96 140 106 143Q119 139 124 128L136 132L131 123L140 125Q133 117 133 104Z','$bib'),
    shade('M84 110Q96 118 108 114Q121 117 134 108Q123 121 106 121L97 119L92 120Z'),
  ],3,109),
  mature('curl','tail',3,[177,85],[
    fill('M183 101Q151 85 161 69Q172 57 190 78L183 85L191 95Z','$bib'),
    stroke('M166 73Q172 68 180 73',white,2,.8),
  ],7,203),
  part('ruff',[fill('M91 106Q93 120 99 124L103 122Q105 130 111 134Q124 124 131 107Z','$bib'),stroke('M99 123L105 128L113 120',dark,1,.4)],[107,104],{parent:'neck',frames:unfold(.68,1.29),motion:[idle(2)]}));
  return art('cat','animal',coat('#dc8845','#fff0d0','#8d4327','#6db99b'),parts);
}
