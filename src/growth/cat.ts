import { art, dark, fill, grow, idle, oval, part, shade, shine, stroke, tap, unfold, white } from './ink';
import { late, bodyMotion, coat, forepaw, pupil, toe } from './animalInk';
import type { Part } from './work';

export function cat() {
  const parts: Part[] = [
    part('tail',[
      fill('M133 152C154 135 185 158 189 122C192 96 164 99 169 78C172 63 196 73 206 94C220 127 207 160 170 164Q144 168 133 152Z','$fur'),
      shade('M139 151C160 139 188 154 190 114Q200 160 139 151Z'),
      fill('M206 94Q189 93 185 103C173 94 163 84 171 74C182 64 199 79 206 94Z','$bib'),
      stroke('M175 78Q184 73 194 85',white,2,.58),
    ],[142,151],{frames:[{at:0,sx:.52,sy:.31,x:-6,y:6,angle:12},{at:.48,sx:.79,sy:.68,y:2},{at:1},{at:2,angle:-7,sy:1.07}],
      motion:[idle(6,4250,530,{sx:.04}),tap(-16,-1,190),grow(-7)]}),
    part('rings',[
      fill('M189 111Q198 105 209 106L210 111Q199 110 190 117ZM188 128Q199 122 210 123L209 129Q199 127 186 134ZM180 142Q192 141 202 148L198 152Q188 146 174 146Z','$mark',.85),
    ],[188,128],{parent:'tail',frames:[{at:.22,opacity:0},{at:.76}]}),
    part('body',[
      fill('M84 81C58 109 75 122 67 143Q58 166 87 163L148 163C190 165 177 120 153 100Q148 77 130 69Z','$fur'),
      shade('M160 164Q179 144 154 111Q173 153 131 156L103 164Z'),
      fill('M82 88Q78 105 85 123L91 118L98 148L112 156L126 131L135 110L132 88Z','$bib'),
      shine('M75 108Q73 129 69 141Q78 135 79 113Z'),
    ],[110,163],{frames:[{at:0,sx:.73,sy:.42},{at:.3,sx:.83,sy:.62},{at:.75,sx:.93,sy:.9},{at:1},{at:2,sx:1.055}],motion:bodyMotion}),
    part('legs',[
      fill('M140 127Q171 108 171 142Q172 159 155 161H138Q132 159 140 151Q131 136 140 127Z','$fur'),
      shade('M136 131Q141 149 153 148Q168 149 171 132Q175 159 156 161H139L137 155L144 150Q135 146 136 131Z'),
      stroke('M154 121C136 117 126 138 143 150','$mark',1.6,.65),
      ...toe(144,158,'$bib'),...forepaw(88,161),...forepaw(118,161),
    ],[108,164],{parent:'body'}),
    part('stripes',[fill('M148 96L141 112L155 103M161 109L150 119L166 115M169 124L157 131L172 130','$mark')],[147,117],{parent:'body',frames:unfold(.26,.85)}),
    part('neck',[fill('M88 98Q108 104 130 98Q127 116 111 119L115 115L104 123L99 115L97 117Z','$bib')],[109,116],{parent:'body'}),
    part('head',[],[109,71],{frames:[{at:0,y:38,x:-2,sx:.74,sy:.78,angle:-8},{at:.32,y:24,sx:.84,sy:.85,angle:4},{at:.7,y:10,sx:.96,sy:.95,angle:0},{at:1},{at:2,angle:3}],
      motion:[idle(1.9,5920,826,{y:1.3}),tap(-10,-7,40),grow(4,.046)]}),
  ];
  for(const side of [-1,1]) {
    const x = 109+side*24;
    parts.push(part('ear'+(side<0?'l':'r'),[
      fill('M-17 1Q-2 -21 13 -30C21 -35 23 -3 15 20Z','$fur'),
      fill('M-5 1Q6 -16 14 -22Q19 -15 11 11Z','$inner'),
      shine('M2 -4L15 -21L11 -9Z'),
      stroke('M4 -10L12 -16M6 -6L15 -12',white,1.2,.5),
    ],[0,0],{parent:'head',frames:[{at:0,x,y:52,sx:.7*side,sy:.61,angle:19*side},{at:.55,x,y:50,sx:side,sy:.89},{at:1,x,y:50,sx:side}],
      motion:[idle(3*side,3870+side*370,1340+side*750),tap(17*side,0,130+side*87)]}));
  }
  parts.push(part('mask',[
    fill('M70 55C75 28 132 26 146 53L151 73L156 78L151 81L154 87Q131 110 107 104Q77 106 62 86L67 82L62 79L67 72Z','$fur'),
    shade('M62 86Q93 107 124 94Q141 90 151 77L154 87Q118 125 62 86Z',.11),
    fill('M78 93Q86 80 99 78L107 65L116 79Q137 78 139 93Q118 116 78 93Z','$bib'),
    fill('M96 36L102 50L105 35L111 56L116 35L121 50L125 37Q111 32 96 36Z','$mark'),
    fill('M67 69L80 77L66 75M68 80L80 83L69 85M149 69L135 77L150 75M149 80L136 83L149 85','$mark'),
    stroke('M82 57Q86 54 92 56M122 55Q128 54 132 58','$mark',2),
    oval(80,82,6.5,2.6,'$inner',.75),oval(136,82,6.5,2.6,'$inner',.75),
    fill('M102 82Q108 79 113 82Q112 86 107 87Z','$ink'),oval(105,82,1.55,.8,white,.6),
    stroke('M107 87Q104 93 99 89M107 87Q111 93 116 89','$ink',1.45),
  ],[108,70],{parent:'head'}), pupil('eye-l','head',88,69,6.8,1,true),pupil('eye-r','head',127,69,6.8,1,true),
  part('whiskers',[stroke('M87 84L54 80M86 88L51 91M89 91L59 101M127 84L158 80M128 88L163 91M124 91L156 100','$ink',1.25,.69)],[107,86],
    {parent:'head',frames:[{at:0,sx:.7,sy:.5},{at:1},{at:2,sx:1.16,sy:1.3}],motion:[idle(1.5,2760),tap(4)]}),
  part('spots',[oval(78,63,6,8,'$mark'),oval(132,47,9,6,'$mark'),oval(121,59,3,3,'$mark')],[107,60],{parent:'head',variant:'alternate'}),
  ...['earl','earr'].map((ear,i)=>late(ear+'-fluff',ear,[12,-2],[
    fill('M4 3Q9 2 9 -8L12 -5L16 -13L16 -6L19 -9Q18 1 13 4Z','$bib'),
    stroke('M9 1L14 -3',white,1.3,.85),
  ],6,120+i*55)),
  part('ruff',[fill('M91 106L86 124L93 120L98 132L103 127L111 136L119 120L124 126L131 107Z','$bib'),stroke('M99 123L105 128L113 120',dark,1,.4)],[107,104],{parent:'neck',frames:unfold(.68,1.29),motion:[idle(2)]}));
  return art('cat','animal',coat('#d89056','#fff1d8','#864a32','#8cb582'),parts);
}
