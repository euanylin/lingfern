import { art, blade, fill, grow, idle, oval, part, shade, shine, stroke, tap, white, xy } from './ink';
import { glints, mature, watchful } from './animalInk';
import type { Ink, Part } from './work';

// Long, separated flight feathers behind the scalloped coverts. The
// foreshortened wing is pitched away from the viewer, exposing the throat.
function pinion(side:number) {
  const near=side===1,id=near?'east':'west',x=near?127:106,y=near?81:85;
  const flight:Ink[]=[];
  for(let i=0;i<7;i++){
    const bx=9+i*1.75,by=-29+i*4.8,tx=92-i*i*.96,ty=-85+i*14.5;
    const end=xy(tx,ty),barb=Math.max(3,32-i*4.4);
    flight.push(
      fill(`M${xy(bx,by)}Q${xy(tx-16,by-14)} ${end}Q${xy(tx-2,ty+barb*.68)} ${xy(tx-24,ty+barb)}L${xy(tx-19,ty+barb-1)}Q${xy(tx-31,by+9)} ${xy(bx-3,by+9)}Z`,i%2?'$wing':'$fire'),
      blade(bx,by+2,tx-5,ty+5,5.6,i%2?'$fire':'$tip',9-i*1.3),
      stroke(`M${xy(bx+15,by)}Q${xy(tx-13,by-6)} ${xy(tx-9,ty+barb*.48)}`,'$feather',1.6,.72));
  }
  const wing=part(id,flight,[0,0],{parent:'flight',
    frames:[{at:0,x,y,angle:side*40,sx:near?.39:-.28,sy:.37},
      {at:.2,x,y,angle:side*32,sx:near?.49:-.44,sy:.46},{at:.4,x,y,angle:side*26,sx:near?.635:-.57,sy:.6},
      {at:.6,x,y,angle:near?16:-27,sx:near?.79:-.72,sy:near?.8:.69},
      {at:.8,x,y,angle:near?5:-19,sx:near?.9:-.8,sy:near?.9:.78},
      {at:1,x,y,angle:near?-3:-14,sx:near?.99:-.87,sy:near?.98:.88},
      {at:1.25,x,y,angle:near?-3:-14,sx:near?.99:-.87,sy:near?.98:.88},
      {at:1.5,x,y,angle:near?-8:-10,sx:near?1.06:-.95,sy:near?1.05:.94},
      {at:2,x,y,angle:near?-9:-9,sx:near?1.1:-.98,sy:near?1.06:.98}],
    // The downstroke raises the body. Lifting both the body and the
    // primary tips at once can send the near wing outside the frame.
    motion:[idle(side*3.4,4330,near?420:315),tap(side*(near?10:12),0,near?68:40),grow(-side*3,.012,124)]});
  const cover=part(id+'-cover',[
    fill('M-5 5Q-9 -30 25 -43L24 -38Q55 -42 74 -60Q71 -48 52 -36L67 -43L52 -26L61 -28L48 -18L55 -15L42 -9L48 -5L34 -3L35 1L19 1L5 11Z','$wing'),
    fill('M-4 5Q1 -25 22 -34C36 -39 46 -33 65 -48Q54 -33 27 -27Q10 -22 -4 5Z','$tip'),
    ...Array.from({length:5},(_,i)=>blade(5+i*2,-5-i*4,32+5*i,1-i*7,6,i%2?'$feather':'$fire',-3)),
    stroke('M0 -4Q9 -24 25 -30Q36 -35 44 -35',white,1.6,.75),
    fill('M0 3Q6 -17 22 -20L17 -13L29 -13L22 -7L30 -5L18 -2L25 3L4 10Z','$fire'),
    stroke('M6 -3L12 -7M10 0L19 -3M15 3L20 2','$tip',2.2),
    ...(!near?[shade('M-5 5Q-9 -30 25 -43L24 -38Q55 -42 74 -60L32 -7L8 9Z',.11)]:[]),
  ],[0,0],{parent:id});
  return [wing,cover,
    mature(id+'-quill',id,2,[32,-36],[
      fill('M29 -34Q83 -59 94 -91Q98 -73 79 -59L83 -60Q62 -44 29 -34Z','$fire'),
      blade(35,-38,93,-88,4,'$tip',9),stroke('M58 -50Q82 -61 93 -83','$wing',1.5,.7),
    ],side*-3),
    part(id+'-tip',[blade(18,-34,60,-62,6,'$tip',13),blade(15,-27,50,-46,6,'$feather',6)],
    [18,-34],{parent:id,variant:'alternate',motion:[idle(2,3420),tap(11)]})];
}

function streamers(){
  const ribbons:Ink[][]=[
    [
      fill('M114 90C142 138 102 136 97 146Q82 166 57 149C84 154 76 131 95 127L89 122Q119 123 114 90Z','$wing'),
      fill('M116 98C124 129 92 119 83 143Q75 152 65 151Q90 166 102 137Q118 135 116 98Z','$fire'),
      stroke('M115 112Q110 127 96 130Q81 133 80 145','$tip',3),
    ],[
      fill('M129 89Q165 104 177 112Q204 116 198 150L191 138Q184 151 178 150C185 132 146 159 121 102Z','$wing'),
      fill('M126 96Q156 109 174 115Q200 116 194 143C188 125 158 145 143 117Z','$feather'),
      stroke('M137 106C162 130 187 112 192 133','$tip',3.4),
      blade(143,111,184,137,5,'$fire',-5),
    ],[
      fill('M113 99Q130 106 135 122L137 115C146 143 181 144 161 169Q165 159 139 156L144 162Q115 151 119 125L115 131Q120 114 113 99Z','$fire'),
      fill('M120 106Q130 117 132 132L133 122Q136 133 147 143Q161 150 163 157C145 144 122 160 120 106Z','$tip'),
      stroke('M124 115Q126 141 142 145',white,1.8,.75),
    ],
  ];
  return ribbons.map((paths,i)=>{
    const x=[109,127,120][i],s=i===1?-1:1;
    const frame=(at:number,size:number,angle=0,opacity=1)=>({at,sx:size,sy:size,angle,opacity});
    return part('trail-'+i,paths,[x,99],{parent:'flight',frames:[
      frame([0,0,.35][i],i?.48:.45,i?-14:-22,i===2?0:1),
      frame([.36,.45,.78][i],i?.73:.75,i===1?-8:3),frame(1,.9),frame(1.5,.93),frame(1.75,1.01,-1*s),
      frame(2,1.04,4*s)],
      motion:[idle(s*4,4320,440+i*330,{bend:3}),tap(6*s,-2,136+i*69),grow(-2*s,.025,190+i*76)]});
  });
}

export function phoenix(){
  const parts:Part[]=[
    glints(194,19),
    part('flight',[],[120,91],{frames:[{at:0,y:16,sx:.86,sy:.85},{at:.56,y:3},{at:1,y:-2},{at:2,y:-4}],
      motion:[idle(-1.6,4330,2010,{y:3}),tap(-1,-6,114,{ms:950}),grow(-1,.011)]}),
    ...streamers(),
    mature('arc','trail-0',3,[99,122],[
      fill('M116 105C106 139 52 102 39 130Q31 140 36 144Q43 122 70 132Q116 144 116 105Z','$fire'),
      stroke('M104 123C78 134 51 111 37 136','$tip',3.1),
    ],4,201),
    mature('flame','trail-1',4,[181,122],[
      fill('M158 117Q207 123 212 99Q223 135 188 134L195 140Q174 141 158 117Z','$fire'),
      blade(177,128,213,111,4,'$tip',9),
    ],-3,221),
    ...pinion(-1),...pinion(1),
    part('breast',[
      {...fill('M88 69C85 43 111 40 130 59Q168 83 141 111C120 132 77 113 88 69Z','$wing'),
        morph:{from:0,to:.82,d:'M87 37C127 24 106 65 142 74Q158 101 126 112C77 112 101 53 87 37Z'}},
      {...fill('M90 68C86 52 112 44 126 63Q157 86 134 110C99 123 79 103 90 68Z','$fire'),
        morph:{from:0,to:.82,d:'M91 39C120 29 104 68 135 76Q144 93 125 107C86 100 104 60 91 39Z'}},
      {...fill('M90 66C87 48 125 64 118 79Q109 99 132 106C102 127 78 98 90 66Z','$tip'),
        morph:{from:0,to:.82,d:'M91 40C125 34 99 69 114 83Q117 98 128 104C87 99 108 63 91 40Z'}},
      shine('M99 80Q108 97 117 99Q108 100 99 91Z',.61),
      stroke('M115 68Q117 75 122 77M121 83L126 86M113 86L115 89',white,1.8,.72),
      blade(127,101,155,75,7,'$feather',6),blade(128,99,150,88,4,'$wing',3),
    ],[117,99],{parent:'flight',motion:[idle(1.2,4600),tap(-3)]}),
    mature('bib','breast',4,[105,69],[
      fill('M98 55Q87 76 100 97L99 91Q106 104 121 110L114 97Q121 102 129 101L113 86Z','$feather'),
      blade(97,65,110,98,6,'$tip',5),blade(106,80,121,104,3,'$tip',4),
    ],2),
    part('coverts',[
      fill('M113 72C127 57 139 77 149 75Q155 76 149 82L144 84L154 85Q148 104 125 96L128 94Q106 90 113 72Z','$feather'),
      blade(120,78,147,88,6,'$fire',6),blade(118,76,139,81,3.7,'$tip',-6),
    ],[122,78],{parent:'breast',frames:[{at:0},{at:.52,sy:.83,sx:.86},{at:1,sx:.72,sy:.79}],motion:[idle(5,4350),tap(-15)]}),
    part('neck',[stroke('M105 73L117 77L129 73','$tip',1.55)],[117,75],{parent:'breast'}),
    part('head',[],[108,44],{parent:'breast',frames:[{at:0,x:-1,y:16,sx:1.31,sy:1.38,angle:-4},{at:.43,y:6,sx:1.16,sy:1.21},{at:1,angle:4},{at:2,angle:6}],
      motion:[idle(-3,3460),tap(11,-1,170),grow(2,.025)]}),
    part('crest',[
      fill('M94 30C111 -8 135 17 155 -8Q148 16 122 15L130 18Q114 19 105 32Z','$fire'),
      fill('M99 29Q106 10 133 11Q112 14 102 30Z','$tip'),
      blade(103,33,154,11,9,'$wing',-6),blade(105,35,148,25,5,'$tip',-8),
      stroke('M113 24Q122 18 138 16',white,1.3,.63),
    ],[103,34],{parent:'head',frames:[{at:0,sx:.47,sy:.38},{at:.58,sx:.55,sy:.52},{at:.8,sx:.81,sy:.86},{at:1},{at:1.25,sx:1.16,sy:1.16}],
      motion:[idle(6,3140),tap(13)]}),
    part('face',[
      fill('M83 35Q86 17 107 22Q120 26 124 33L119 38L133 44L124 45L127 52L115 47L113 53Q100 48 96 51Q82 47 83 35Z','$feather'),
      fill('M87 36L107 28L102 33L120 34L99 42L88 40Z','$wing'),
      fill('M84 39Q93 47 111 41L105 50Q87 51 84 39Z','$tip'),
      fill('M87 33L96 26L93 30L103 26L92 35Z','$tip'),
    ],[104,39],{parent:'head'}),
    part('beak',[
      fill('M87 35Q71 33 65 47Q76 43 89 42Z','$tip'),
      stroke('M66 46L82 40L88 39','$wing',1.5),shine('M76 38L83 36L85 38L80 39Z',.84),
    ],[85,40],{parent:'head',frames:[{at:0,sx:.48,sy:.69},{at:.55,sx:.8,sy:.94},{at:1}]}),
    watchful('eye','head',96,35,5.2,-1,12,2),
    mature('coronet','head',1,[114,31],[blade(109,30,161,14,5,'$tip',-7),blade(111,32,167,28,4,'$fire',2)],9,240),
    part('sparks',[oval(67,90,1.8,3,'$fire'),oval(178,104,2.2,3,'$tip'),oval(52,115,2,2,'$tip'),blade(154,139,158,131,3,'$fire',-2)],
      [121,80],{parent:'flight',effect:true,frames:[{at:0,sx:.52,sy:.4,opacity:.3},{at:.9}],motion:[idle(4,2910,0,{y:6}),tap(13,-13)]}),
  ];
  return art('phoenix','animal',{fire:'#e64a26',wing:'#9a2342',feather:'#fc8725',eye:'#ffb934',tip:'#ffce49',ink:'#321e38',light:'#f69928'},parts);
}
