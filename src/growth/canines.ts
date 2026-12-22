import { art, fill, grow, idle, oval, part, shade, shine, stroke, tap, white } from './ink';
import { bodyMotion, coat, fluff, forepaw, mature, pupil, toe } from './animalInk';
import type { Ink, Part } from './work';

type Canine='dog'|'fox';
function face(id:Canine) {
  const dog=id==='dog',fox=!dog,name='main';
  const z=fox?.96:1;
  const head=part(name,[],[120,76],{
    frames:dog?[
      {at:0,x:-8,y:37,angle:-8,sx:.665,sy:.716},{at:.25,x:-11,y:28,angle:7,sx:.76,sy:.81},
      {at:.5,x:-12,y:19,angle:-6,sx:.89,sy:.9},{at:.75,x:-16,y:9,angle:-11,sx:.94,sy:.97},
      {at:1,x:-9,angle:6},{at:1.25,x:-8,y:-2,angle:9},{at:1.5,x:-8,y:-5,angle:4},
      {at:1.75,x:-9,y:-6,angle:3},{at:2,x:-12,y:-11,angle:-4,sx:1.04,sy:1.04},
    ]:[
      {at:0,x:-5,y:41,sx:.61,sy:.68,angle:4},{at:.25,x:-15,y:31,sx:.72,sy:.8,angle:-8},
      {at:.5,x:-24,y:18,sx:.86,sy:.9,angle:3},{at:.75,x:-23,y:10,sx:.89,sy:.96,angle:-4},
      {at:1,x:-24,y:1,sx:z,sy:z,angle:5},{at:1.25,x:-26,y:-3,sx:z,sy:z,angle:3},
      {at:1.5,x:-26,y:-5,sx:z,sy:z,angle:-3},{at:1.75,x:-22,y:-5,sx:z,sy:z,angle:-1},
      {at:2,x:-24,y:-8,sx:1,sy:1.01,angle:2},
    ],
    motion:[idle(2.61,5540,960,{y:1.1}),tap(-5,-3,116),grow(-3,.04,120)],
  });
  const out=[head];
  for(const s of [-1,1]){
    const xpos=120+s*(dog?33:26),ypos=dog?55:57;
    const ear=dog?[
      fill('M-8 -6C14 -19 31 8 29 33Q12 61 -2 37Z','$mark'),
      fill('M10 -3Q22 3 22 24L19 19L20 29Q13 23 10 -3Z','$fur',.38),
      fill('M19 34L22 25Q27 26 25 32L20 40L21 34Z','$inner',.77),
      stroke('M6 0Q14 8 13 21M10 31L6 36','$bib',1.45,.42),
      shade('M14 8Q21 26 9 43Q32 46 24 13Z'),
      stroke('M1 2Q16 0 17 18',white,1.6,.38),
    ]:[
      fill('M-24 7Q-9 -21 16 -38C24 -44 25 -1 13 23Z','$fur'),
      fill('M-10 5Q-1 -12 14 -26Q19 -5 10 12Z','$inner'),
      fill('M6 9L3 -4L8 0L12 -11L14 9Z','$bib'),
      fill('M5 -29Q15 -39 18 -39Q22 -39 22 -18L16 -28Z','$mark'),
    ];
    out.push(part(name+'-ear'+(s===1?'r':'l'),ear,[0,0],{parent:name,
      frames:[{at:0,x:xpos,y:ypos,sx:s*.89,sy:dog?.88:.72,angle:dog?-s*13:10*s},{at:.54,x:xpos,y:ypos,sx:s,sy:.94,angle:dog?-8*s:4*s},
        {at:1,x:xpos,y:ypos,sx:s},{at:1.25,x:xpos,y:ypos,sx:1.12*s,sy:dog?1.2:1.07,angle:5*s},
        {at:2,x:xpos,y:ypos,sx:1.15*s,sy:dog?1.25:1.12,angle:s*6}],
      motion:[idle(s*3.2,4000+s*330,1714+s*522),tap(dog?s*-17:s*10,0,160+120*s)]}));
  }
  const muzzle:Ink[] = fox?[
    fill('M79 61Q89 32 120 35Q151 33 161 61Q163 72 175 77L167 80L173 84Q151 107 120 110Q89 107 67 84L73 80L65 77Q76 72 79 61Z','$fur'),
    fill('M70 77Q89 75 110 85Q120 79 130 85Q154 75 170 77L162 83L168 85Q139 108 120 110Q98 109 72 85L78 83Z','$bib'),
    shine('M101 42Q119 36 136 42Q125 47 120 66Q115 51 101 42Z',.18),
    fill('M84 68L101 73L85 73L90 76L74 74L85 72ZM156 68L139 73L155 73L150 76L166 74L155 72Z','$mark'),
    stroke('M104 58L98 50M136 58L142 50M110 67L116 73M130 67L124 73','$bib',1.65,.62),
    shade('M80 89L96 93L90 89L114 105Q92 101 80 89Z',.13),
    oval(91,84,8,3,'$inner',.64),oval(149,84,8,3,'$inner',.64),
    fill('M113 87Q120 84 127 87Q126 92 120 93Q114 92 113 87Z','$ink'),
    oval(118,87,2,1,white,.7),
    stroke('M120 92Q118 99 113 95M120 92Q123 99 128 95','$ink',1.5),
    stroke('M91 59Q96 55 101 57M139 57Q145 54 149 59','$mark',1.9),
    stroke('M91 87Q75 86 63 91M95 90Q80 90 73 96M145 87Q165 86 176 94M143 90Q159 89 169 98','$mark',.84,.66),
  ]:[
    fill('M78 67Q80 30 119 30Q164 30 164 75Q176 110 119 111C81 112 67 96 78 67Z','$fur'),
    shade('M77 71C73 111 146 114 163 70Q176 114 117 111Q65 107 77 71Z'),
    fill('M82 51Q86 35 110 32Q123 71 95 83Q72 80 82 51Z','$mark'),
    fill('M114 37Q120 32 125 37L130 74C158 83 148 108 121 107Q80 108 97 80L109 74Z','$bib'),
    stroke('M93 55Q100 50 104 54M136 54Q142 51 147 55','$bib',3.5,.86),
    oval(90,85,6.5,2.6,'$inner',.76),oval(150,85,6.5,2.6,'$inner',.76),
    shine('M84 53Q89 39 109 36Q95 42 94 49L93 45ZM127 38Q146 40 153 55L142 48L144 52Z',.29),
    stroke('M112 96Q118 100 120 94Q123 100 130 96','$ink',2.14),
    oval(110,90,11,8,'$bib'),oval(130,90,11,8,'$bib'),
    stroke('M103 88h.1M109 86h.1M108 90h.1M137 88h.1M131 86h.1M132 90h.1','$mark',1.8,.7),
    fill('M111 81Q120 76 129 81Q130 89 120 92Q110 88 111 81Z','$ink'),oval(117,82,3,1.5,white,.6),
  ];
  out.push(part(name+'-mask',muzzle,[120,76],{parent:name}),
    pupil(name+'-left',name,99,71,fox?6.5:7,2,fox),
    pupil(name+'-right',name,141,71,fox?6.5:7,2,fox));
  if(dog)out.push(part('pant',[
    oval(120,98,10,4.5,'$ink'),
    fill('M113 98Q120 96 127 98Q129 112 120 112Q111 112 113 98Z','$inner'),
    stroke('M120 99V105','$mark',1.12),
  ],[120,98],{parent:name,frames:[{at:.28,sy:.06,opacity:0},{at:.56,sy:.66},{at:.75,sy:1.07},
    {at:1,sy:.76},{at:2,sy:.71}],motion:[idle(0,3100,50,{sy:.08}),tap(0,0,115,{sy:.31})]}));
  if (fox) out.push(part(name+'-sign',[
    fill('M120 43Q121 49 125 52Q121 55 120 61Q119 55 115 52Q119 49 120 43Z','$mark'),
    stroke('M87 81L96 84M153 81L144 84','$mark',1.85),
  ],[120,52],{parent:name,frames:[{at:.5,opacity:0},{at:.86}],variant:'alternate'}));
  if (dog)out.push(part('patch',[oval(145,57,12,13,'$mark',.58),oval(134,45,4,4,'$mark',.7)],[145,57],{parent:name,variant:'alternate'}));
  return out;
}

function spaniel():Part[]{
  return [
    part('tail',[
      fill('M143 148Q165 146 171 121Q184 76 202 83Q219 90 196 111Q181 128 180 141Q168 157 145 159Z','$fur'),
      shade('M148 156Q175 144 178 119Q178 95 199 89L200 105L184 127Q181 152 148 156Z'),
      fill('M177 104Q188 79 202 83Q216 91 200 106L198 101L194 108L186 100L189 107Z','$bib'),
      stroke('M189 96L195 89M182 112L184 106M180 133L186 118',white,1.75,.54),
    ],[148,153],{frames:[{at:0,x:-9,y:2,sx:.69,sy:.59,angle:-11},{at:.25,x:-6,y:1,sx:.73,sy:.66,angle:-2},
      {at:.5,sx:.84,sy:.79},{at:.75,angle:-14},{at:1,angle:-3},{at:1.5,angle:-6},
      {at:1.75,sx:1.09,sy:1.21,angle:-12},{at:2,sx:1.16,sy:1.24,angle:-9}],
      motion:[idle(6.35,2470,450),tap(13,0,159,{ms:596}),grow(-4,.04)]}),
    part('body',[
      fill('M77 143Q79 116 83 96L142 84C154 120 179 111 183 139Q189 165 155 163L103 163Q74 166 77 143Z','$fur'),
      shade('M86 126Q97 153 145 151Q185 146 173 122Q193 142 175 158Q153 168 99 162Z',.26),
      fill('M112 111Q118 131 120 153Q97 152 86 134L84 129L82 110ZM133 137Q134 116 154 118Q181 116 181 143Q177 154 164 158L145 158Z','$fur'),
      stroke('M132 147Q126 111 161 120M138 143Q141 150 155 151','$mark',2.1,.76),
      shine('M143 135L148 124L157 123L154 126L161 127Z'),
      fill('M88 95L124 95L139 114L116 144L108 139L96 146L95 138L89 140Z','$bib'),
      ...toe(150,157,'$fur'),
    ],[120,164],{frames:[{at:0,sx:.70,sy:.552},{at:.25,x:-3,sx:.81,sy:.67},{at:.5,sx:.92,sy:.81},
      {at:.75,x:-3,sy:.9},{at:1},{at:1.25,sx:1.025,sy:1.03},{at:1.5,sx:1.1,sy:1.075},
      {at:2,sx:1.18,sy:1.17}],motion:bodyMotion}),
    part('reach',forepaw(88,161),[88,128],{parent:'body',frames:[
      {at:0,x:-4,y:1,sx:1.17,sy:.98,angle:4},{at:.25,x:-10,y:-5,angle:19},
      {at:.5,x:-3,y:-1},{at:.75,x:-3,y:-9,sy:.84,angle:25},{at:1,x:-4},{at:2,x:-7}],
      motion:[tap(11,-3,188,{sy:-.15})]}),
    part('front',forepaw(120,161),[120,166],{parent:'body',frames:[{at:0,x:5,sx:1.32},{at:.3,x:6},{at:.75,x:-3},{at:1},{at:2,x:3}]}),
    part('neck',[fill('M84 101Q106 108 139 98L131 119L121 116L110 132L98 123L95 126Z','$bib'),
      shade('M85 97Q110 110 140 97L137 111L128 116L100 110L92 118Z')],[109,117],{parent:'body'}),
    ...face('dog'),
    fluff(120,41,.47,'main','crest','$fur',14),
    ...['main-earl','main-earr'].map((id,i)=>mature('fringe-'+i,id,1,[16,31],[
      fill('M8 21Q13 31 20 23L26 12Q35 36 27 44L25 39L16 50L15 45L6 48L4 35Z','$mark'),
      stroke('M10 39L13 36M18 42L22 35M24 35L27 27','$fur',1.96,.79),
    ],7,222)),
    mature('collar','neck',2,[113,112],[
      fill('M87 108Q85 118 78 124L86 123Q88 135 100 136Q101 141 110 145L114 140Q124 142 132 130L139 132L134 123L142 125Q136 119 135 108Z','$bib'),
      shade('M85 111Q102 120 133 108L127 115L130 116L116 119L110 124L99 120L94 122Z'),
    ],3,153),
    mature('feathering','tail',3,[185,110],[
      fill('M164 146Q182 137 182 113L194 104L197 94Q210 100 200 115L205 113Q204 125 193 129L196 131L186 134L187 138Z','$fur'),
      fill('M187 107L193 99L202 92Q206 106 198 114L197 108L189 114Z','$bib'),
      stroke('M183 127L190 120M178 135L187 131','$mark',1.8,.69),
    ],5,181),
    mature('haunch','body',4,[151,131],[
      fill('M137 126Q151 107 175 123Q196 143 174 155L162 155Q180 143 168 130Z','$fur'),
      stroke('M160 121Q178 125 178 140',white,2,.58),
      shade('M169 125Q197 146 171 157L163 154Q182 142 169 125Z'),
    ],2,124),
  ];
}

function redFox():Part[]{
  return [
    part('body',[
      fill('M73 134L81 84L126 80C132 107 178 96 183 137Q185 161 151 163L99 163Q73 166 73 134Z','$fur'),
      shade('M76 118Q104 148 134 121Q163 98 180 136L164 161L96 162Z',.27),
      fill('M124 147Q114 126 135 117Q155 109 171 130L157 154L131 158Z','$fur'),
      stroke('M127 149Q109 118 149 115','$mark',2,.72),
      fill('M72 90L86 129L80 125Q95 145 101 143L121 114L133 120L127 91Z','$bib'),
      ...toe(138,156,'$mark'),
    ],[118,164],{frames:[{at:0,sx:.61,sy:.46,x:7},{at:.25,sx:.75,sy:.62,x:3},{at:.5,sx:.85,sy:.79,x:-3},
      {at:.75,sx:.93,sy:.91},{at:1},{at:1.25,sx:1.035,sy:1.055},{at:1.5,sx:1.11,sy:1.12},{at:2,sx:1.13,sy:1.15}],
      motion:bodyMotion}),
    part('foreleg',[
      fill('M72 117Q84 104 92 115Q97 129 86 151L89 161H71Q78 141 72 117Z','$fur'),
      fill('M74 134Q79 140 85 135L85 139L91 135Q86 150 88 160H71Q76 143 74 134Z','$mark'),
      shine('M76 140L80 145L78 155L75 153Z',.24),...toe(79,160,'$mark'),
    ],[84,129],{parent:'body',frames:[{at:0,x:4},{at:.25,x:-13,y:-4,angle:11},{at:.5,x:-3},{at:1},{at:2,x:-2}],
      motion:[tap(4,-5,129)]}),
    part('near-paw',[
      fill('M97 115Q111 104 119 112Q124 133 115 154L118 161H100Q105 139 97 115Z','$fur'),
      fill('M101 135Q108 142 114 135L114 140L120 134Q115 146 117 161H100Q104 148 101 135Z','$mark'),
      ...toe(108,161,'$mark'),
    ],[110,166],{parent:'body',frames:[{at:0,x:4},{at:1},{at:2,x:2}]}),
    part('neck',[fill('M70 97L125 95L132 113L122 112Q117 128 99 139Q92 136 86 124L84 127Q77 113 70 97Z','$bib'),
      shade('M70 96L126 95L122 110L117 107L98 119L76 110Z')],[99,115],{parent:'body'}),
    mature('ruff','neck',1,[101,112],[
      fill('M80 101Q79 111 68 120L78 118L74 126L88 121L99 137L120 120L132 124L127 115L136 116Q127 111 123 103Z','$bib'),
      shade('M77 124L89 121L99 132L124 117L113 119L108 116L100 121L93 118Z'),
    ],3,134),
    mature('mantle','neck',2,[104,106],[
      fill('M80 106Q78 119 68 130L81 124L80 131L88 126Q91 133 102 139Q113 134 119 125L126 129L124 122L136 126Q132 111 122 104Z','$bib'),
      stroke('M81 118Q84 123 91 123L90 119Q93 126 102 130Q111 126 113 119L114 123L123 117','$mark',1.66,.29),
    ],2,106),
    ...face('fox'),fluff(120,41,.47,'main','crest','$bib',14),
    ...[-1,1].map(s=>mature('ruff-'+(s===1?'r':'l'),'main',4,[120+s*39,83],[
      fill(s===1?'M149 84L170 76L166 83L177 81Q173 89 157 95L161 97Q147 104 136 102Z':
        'M91 84L70 76L74 83L63 81Q67 89 83 95L79 97Q93 104 104 102Z','$bib'),
      shade(s===1?'M161 89L172 84L166 90L153 95Z':'M79 89L68 84L74 90L87 95Z',.19),
    ],s*4,132)),
    // The bushy brush curls forwards around the seated hip. Its planted
    // underside is the pivot; the pale tip sweeps over the hocks.
    part('tail',[
      fill('M160 156C175 127 149 118 167 93Q184 83 203 111C223 144 189 174 136 164Q115 159 111 145Q139 134 160 137Z','$fur'),
      shade('M111 145Q138 161 175 145C210 127 185 101 171 98Q196 92 208 123Q210 166 153 165Q125 165 111 145Z',.29),
      fill('M111 145Q131 129 156 139L146 144L162 153L155 153L161 166Q124 168 111 145Z','$bib'),
      stroke('M196 133Q194 149 173 154M181 101L187 110M184 107L189 115','$bib',2.3,.6),
      shine('M163 114Q163 99 173 95Q185 91 195 109Q181 98 175 103L178 99Z'),
    ],[137,164],{frames:[
      {at:0,x:-8,y:0,sx:.52,sy:.46},{at:.25,x:0,sy:.72,sx:.66},{at:.5,x:7,sx:.93,sy:.62},
      {at:.75,x:6,sx:.95,sy:.85},{at:1},{at:1.5,x:1,sy:1.07},{at:1.75,sx:1.16,sy:1.21},{at:2,sx:1.18,sy:1.25}],
      motion:[idle(0,4870,720,{sy:.048}),tap(-2,0,277,{sy:.08}),grow(0,.026)]}),
    mature('tail-edge','tail',3,[178,117],[
      fill('M161 128Q147 111 162 98L157 96Q168 78 190 89L188 84Q207 94 206 118L195 110L195 116L178 106L170 120L166 114Z','$fur'),
      shine('M164 96Q173 84 191 94L183 93L193 101L180 96L177 101L175 94Z',.35),
    ],4,210),
    mature('tail-tip','tail',4,[149,151],[
      fill('M151 142Q144 133 127 140L128 136L119 142L102 141Q108 156 122 159L144 163L133 152Z','$bib'),
      shade('M102 141L122 148L118 148L142 154L144 163Q109 156 102 141Z',.16),
    ],3,293),
  ];
}

export function canine(id:Canine){
  return id==='dog'?art('dog','animal',coat('#c48348','#fff0cc','#704431','#8d5732'),spaniel()):
    art('fox','animal',coat('#db6c35','#fff0d3','#6c3b31','#986d33'),redFox());
}
