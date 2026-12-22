import { art, blade, dark, extend, fill, grow, idle, motif, oval, part, round, shade, shine, stroke, tap, unfold, white } from './ink';
import type { Frame, Ink, Part, Point } from './work';

const hues={
  nest:['#387954','#70ad52','#d0df79'],staghorn:['#24594b','#539b82','#abcfac'],
  maidenhair:['#506356','#469663','#86be66'],harefoot:['#87613f','#347c59','#72af71'],
};
type Fern=keyof typeof hues;
const crown:Point=[120,165];
type Shoot=[from:number,to:number,tilt:number,width:number,length:number,initial?:number];
function frond(i:number,paths:Ink[],[from,to,angle,w,h,initial=0]:Shoot,base=crown):Part {
  const [x,y]=base,dir=angle<0?-1:1;
  const stage=(at:number,r:number,k:number,opacity=1):Frame=>({
    at,x,y,sx:round(w*r),sy:round(h*r),angle:round(angle*k),opacity,
  });
  const frames=[stage(from,initial||.034,initial?1.2:.28,initial?1:0),
    stage(round(from+(to-from)*.43),initial*.56+.5,initial?1.1:.67),stage(to,1,1)];
  if(to<=1)frames.push(stage(2,1.045,1.07));
  return part('frond-'+i,paths,[0,0],{frames,
    motion:[idle(dir*1.44,4270+i*187,i*279),tap(dir*(2.5+i%3),0,36*i),grow(dir*1.5,.04,i*39)]});
}

function fan(x:number,y:number,a:number,k:number,c:string):Ink[]{
  const m=motif(x,y,a,k);
  return [
    fill(m('M0 1Q-19 -7 -17 -15Q-17 -20 -10 -18Q-11 -24 -4 -23L-1 -19L0 -24Q5 -28 8 -21L8 -16L11 -20Q18 -20 18 -14Q19 -7 0 1Z'),c),
    shade(m('M0 0Q-15 -7 -17 -14Q-12 -8 -7 -9L-8 -15L0 -6L7 -13L8 -10L17 -15Q16 -8 0 0Z'),.18),
    shine(m('M-16 -13Q-19 -19 -11 -18L-7 -13L-10 -21L-5 -22L-3 -16L-4 -13Z'),.36),
    stroke(m('M0 0L-4 -16M0 0L5 -19M0 -1L12 -13M0 0L-11 -13'),white,1.17*k,.56),
  ];
}
function maidenhair():Part[] {
  const parts:Part[]=[];
  const shoots:Shoot[]=[
    [0,.47,-19,.96,.78,.72],[0,.65,25,.83,.73,.6],[.08,.65,-6,1,1.04],
    [.3,.78,46,.82,.76],[.41,.89,-54,.71,.72],[.62,1,10,.6,.46],
    [1,1.25,-29,.72,.43],[1.25,1.5,17,.94,1.07],[1.5,1.75,-42,.87,.91],[1.75,2,51,.71,.55],
  ];
  for(const [i,spec] of shoots.entries()){
    const s=spec[2]<0?-1:1,slim=i<2;
    const shaft=`M0 0C${s*7} -42 ${-s*19} -85 ${s*9} -118`;
    // Start at the shaft's x coordinate for each fork. The short stems
    // open about their common junction and travel with the whole frond.
    const forks=`M${-s*3.8} -67Q${s*7} -78 ${s*32} -80M${-s*4.2} -82Q${-s*9} -94 ${-s*27} -96M${-s*1.45} -99Q${s*7} -105 ${s*27} -104`;
    const paths=[stroke(shaft,'$stem',3.15),stroke(shaft,white,1.04,.62),
      ...fan(s*9,-118,s*14,1,i%2?'$leaf':'$tip')];
    const main=frond(i,paths,spec);
    if(!slim){
      const [from,to]=spec;
      // Opaque stems appear first. A translucent, hairline shaft used to
      // disappear under the leaflets at small sizes.
      main.frames!.splice(1,0,{at:round(from+(to-from)*.11),x:120,y:165,sx:round(spec[3]*.16),
        sy:round(spec[4]*.16),angle:round(spec[2]*.38),opacity:.87});
    }
    parts.push(main);
    const detail:Ink[]=[stroke(forks,'$stem',2.32),stroke(forks,white,.88,.54),
      ...fan(s*32,-80,s*73,.89,'$leaf'),...fan(-s*27,-96,-s*52,.81,'$leaf'),
      ...fan(s*27,-104,s*46,.9,i%3?'$tip':'$leaf')];
    if(slim){
      detail.push(stroke(`M${-s*2} -52Q${-s*7} -58 ${-s*22} -57`,'$stem',2.48),
        ...fan(-s*22,-57,-s*67,.68,'$tip'));
    }else{
      const lower=`M${-s*3} -59Q${-s*6} -67 ${-s*22} -69M${s*15} -77L${s*15} -87`;
      detail.push(stroke(lower,'$stem',2.4),stroke(lower,white,.93,.56),
        ...fan(-s*22,-69,-s*72,.76,'$tip'),...fan(s*15,-87,s*14,.68,'$tip'));
    }
    const end=round(spec[1]-.045);
    const forksOpen:Frame[]=slim?[{at:0,sx:.8}]:[
      {at:round(spec[0]+.05),opacity:0,sx:.28},
      {at:round(spec[0]+(spec[1]-spec[0])*.34),sx:.53},
    ];
    parts.push(part('forks-'+i,detail,[-s*3.8,-74],{parent:main.id,
      frames:[...forksOpen,{at:end}],
      motion:[idle(.65*s,4710+i*131,i*271),tap(1.35*s,0,64+i*21)]}));
  }
  parts.push(part('leaflet',[
    stroke('M120 165Q114 143 124 124','$stem',3),
    ...fan(124,124,21,.79,'$tip'),
  ],crown,{frames:[{at:0,sx:.69,sy:.62},{at:.28},{at:.69,sx:.89,sy:.87,opacity:0}],
    motion:[idle(1.75,4350),tap(-4.8,0,83)]}));
  parts.push(part('mini-fan',[stroke('M120 165Q134 130 173 139','$stem',2.4),
    ...fan(173,139,87,.93,'$tip')],crown,{variant:'alternate',frames:unfold(.2,.68)}));
  return parts;
}

function nest():Part[] {
  const parts:Part[]=[];
  const shoots:Shoot[]=[
    [0,.59,-33,.92,.86,.51],[0,.69,38,-1,.78,.38],[.09,.63,-3,-1,1.14],
    [.27,.69,18,.89,.93],[.39,.8,-59,-.89,.74],[.47,.93,65,.96,.76],
    [.64,1,-14,.86,.62],[.74,1,31,-.8,.54],
    [1,1.25,-25,-.89,.86],[1.5,1.75,-68,1,.78],[1.75,2,26,1.13,1.27],
  ];
  // Draw the far blades before the low outer ones, leaving a dark cup
  // at the junction instead of a fan of exposed veins.
  for(const i of [10,2,3,0,1,4,5,6,7,8,9]){
    // The final blade opens into the gap above the right shoulder of the rosette.
    const spec=shoots[i];
    const blade=frond(i,[
      fill('M0 0C-2 -27 -23 -42 -15 -72C-9 -88 -26 -106 -9 -120Q-6 -123 1 -130Q19 -128 14 -101C9 -86 26 -79 16 -54Q10 -31 0 0Z',i===3||i===7||i===8||i===9?'$tip':'$leaf'),
      shade('M0 -3Q3 -49 -2 -75Q-5 -109 2 -125C2 -89 22 -75 14 -55Q6 -32 0 -3Z',i%3?.26:.19),
      fill('M-16 -56Q-19 -61 -13 -78Q-8 -86 -14 -99Q1 -78 -10 -64L-7 -60L-12 -50Z','$tip',.66),
      shine('M-14 -104Q-16 -116 -7 -120L1 -130Q16 -127 14 -110Q6 -121 -6 -116Q-12 -113 -14 -104Z',.4),
      stroke('M-1 -5C13 -57 -12 -93 2 -124','$stem',2.1,.84),
      stroke('M-1 -21Q1 -30 -8 -40M1 -42L-13 -56M1 -58L-11 -70M-3 -83L-9 -92M-3 -102L-9 -110M-3 -92L10 -104M1 -64L12 -80M2 -52L13 -65M2 -37L11 -49',white,1.05,.42),
      stroke('M-2 -9C8 -54 -13 -91 -2 -119','$tip',1.4,.77),
    ],spec);
    if(i===8)blade.frames!.push({at:1.5,x:120,y:165,angle:-18,sx:-1.19,sy:1.23},{at:2,x:120,y:165,angle:-19,sx:-1.21,sy:1.24});
    parts.push(blade);
  }
  parts.push(part('heart',[
    fill('M120 165Q93 164 78 141Q100 146 111 135Q125 128 148 142L162 137Q149 161 120 165Z','$stem'),
    oval(120,144,20,7,dark,.56),
    fill('M118 151C98 118 120 107 132 125Q119 124 126 150Z','$tip'),
    stroke('M118 149Q107 114 129 123','$stem',2.2),
    stroke('M115 142Q108 124 119 119',white,1.48,.67),
    fill('M120 165Q81 161 70 133Q81 145 102 142Q132 164 161 138Q153 157 120 165Z','$leaf'),
    shine('M76 139L103 141Q127 159 157 140Q145 156 121 154Q102 145 97 147Z',.32),
  ],crown,{frames:[{at:0,sx:.37,sy:.56},{at:.42,sx:.74,sy:.8},{at:1},{at:2,sx:1.1,sy:1.04}],
    motion:[idle(.6),tap(1,0,0,{sx:.09})]}),
    part('offset',[fill('M120 164Q178 119 196 144Q166 170 120 164Z','$tip'),
      stroke('M120 164Q157 159 188 144','$stem',2)],crown,{variant:'alternate',frames:unfold(.52,.91)}));
  return parts;
}


function staghorn():Part[]{
  const parts:Part[]=[];
  // The upper lobes open from a single tongue. There are no miniature
  // antlers hiding under the shield in the first frame.
  const start='M0 0C-3 -23 -11 -36 -13 -64Q-12 -77 -11 -97Q-10 -118 -4 -115Q-2 -114 0 -112Q1 -114 3 -115Q11 -116 12 -97Q15 -81 12 -65Q7 -21 0 0Z';
  const fork='M0 0C-4 -28 -8 -37 -26 -64Q-41 -87 -31 -104Q-26 -108 -23 -97Q-15 -65 -3 -66Q8 -78 14 -108Q24 -141 32 -116Q33 -81 16 -62Q8 -41 0 0Z';
  const shoots:Shoot[]=[
    [.022,.63,-3,.94,1.13],[.32,.84,31,.77,.87],[.4,.95,-41,-.87,.96],[.58,1,56,-.71,.73],
    [.71,1,-56,.73,.79],[1.25,1.5,36,.92,1.03],[1.75,2,-21,.82,1.16],
  ];
  for(const i of [6,2,1,4,5,3,0]){
    const spec=shoots[i],from=round(i?spec[0]+.055:.23),to=round(i?spec[1]:.46);
    const stalk=frond(i,[
      {...fill(start,i===1||i===4?'$tip':'$leaf'),morph:{d:fork,from,to}},
      {...shade('M0 -1Q-5 -60 -6 -95Q-3 -82 0 -112Q9 -64 0 -1Z',.23),morph:{
        d:'M0 -1Q-5 -63 -26 -86Q-17 -65 -2 -64Q12 -58 0 -1Z',from,to}},
      {...shine('M0 -13Q6 -66 3 -110Q13 -70 6 -58Q2 -41 0 -13Z',.3),morph:{
        d:'M0 -13Q-3 -61 24 -115Q22 -82 10 -65Q4 -54 0 -13Z',from,to}},
      {...stroke('M0 -10Q-6 -52 2 -100','$tip',1.6,.68),morph:{d:'M0 -10Q1 -62 22 -100',from,to}},
      {...stroke('M-2 -41Q-8 -64 -5 -98M-4 -69L-10 -80M3 -70L8 -87',white,1.4,.48),morph:{
        d:'M-2 -41Q-23 -68 -25 -99M-17 -73L-25 -79M12 -79L15 -97',from,to}},
      {...shine('M-6 -102Q-8 -116 -3 -109L-5 -103L-6 -88Z',.32),morph:{
        d:'M-28 -97Q-29 -106 -24 -100L-26 -96L-25 -84Z',from,to}},
    ],spec);
    if(!i)stalk.frames!.splice(1,0,{at:.2,x:120,y:165,angle:-7,sx:.64,sy:.58});
    parts.push(stalk);
    if(i===2)parts.push(part('antler-tip',[
      fill('M20 -86Q17 -116 4 -129Q14 -133 25 -120Q35 -111 25 -91Z','$tip'),
      stroke('M22 -91Q27 -114 12 -124',white,1.6,.61),
    ],[22,-98],{parent:stalk.id,frames:extend(3,44),motion:[idle(-1.6),tap(4)]}));
    if(!i||i===2||i===3||i===6)parts.push(part('branch-'+i,[
      fill('M-13 -65Q-33 -88 -29 -111Q-25 -127 -21 -116Q-17 -90 -10 -87Q-8 -113 -1 -115Q7 -114 0 -92Q-5 -75 -13 -65Z',i===3?'$tip':'$leaf'),
      stroke('M-14 -70L-23 -99M-13 -74Q-6 -81 -5 -99',white,1.31,.57),
    ],[-16,-73],{parent:stalk.id,frames:i===2?extend(3,-14):unfold(i?round(to-.11):.52,i?to:.86,19),
      motion:[idle(-1.9),tap(6)]}));
  }
  parts.push(part('shield-edge',[
    fill('M120 165Q63 161 74 112Q86 120 93 97Q113 113 119 125Q117 104 134 93Q149 115 159 108Q177 154 120 165Z','$tip'),
    stroke('M86 126L109 155M127 133L134 106M144 143L152 120','$stem',2.2,.74),
  ],crown,{frames:extend(1)}),
  part('shield',[
    fill('M120 165Q76 162 81 119Q91 129 99 109Q117 115 120 134Q131 109 146 112Q145 128 157 117Q162 154 120 165Z','$stem'),
    fill('M119 162Q109 152 102 125Q122 136 119 162M122 157Q125 134 143 123Q140 146 122 157Z','$leaf'),
    stroke('M120 164L120 134M120 162Q95 145 91 131M120 161Q143 144 149 130M102 147L99 135M136 148L143 145','$tip',1.8,.84),
    shine('M82 124Q91 132 100 112Q109 119 111 123Q104 119 101 120Q93 134 85 130Z'),
  ],crown,{frames:[{at:0,sx:.65,sy:.71},{at:.45,sx:.8,sy:.79},{at:1},{at:2,sx:1.06,sy:1.05}],
    motion:[idle(.82,5630,140,{sy:.017}),tap(-3.5,0,0,{sx:.067,sy:-.044}),grow(.8,.056)]}),
  part('second-shield',[fill('M120 165Q90 167 82 139Q116 140 120 165Z','$leaf')],crown,{variant:'alternate',frames:unfold(.22,.63)}));
  return parts;
}

// Each compound frond is a pair of rows of smaller divided blades.
function lace(k:number,paint:string):Ink[]{
  const line='M0 0Q-4 -64 1 -115';
  const rows:Ink[]=[stroke(line,'$stem',2.66)];
  let veins='',lit='',shadow='';
  for(let i=0;i<k;i++)for(const s of [-1,1]){
    const t=i/k,x=-1.3+t,y=-29-t*78+(s===1?-4:0);
    const w=(.9-.53*t)*s;
    const m=motif(x,y,-s*(9+t*25),w,1-t*.5);
    rows.push(fill(m('M-1 1Q3 -10 8 -14L8 -8Q11 -16 17 -18L16 -11Q24 -19 27 -19L26 -14L39 -16L34 -10L39 -8L26 -5L29 -2L19 -3L22 1L12 -1L14 3Z'),i%3?paint:'$tip'));
    veins+=m('M0 0Q19 -10 33 -12M8 -4L9 -9M17 -7L21 -12M16 -6L23 -5');
    lit+=m('M2 -2L8 -13L6 -6L15 -15L13 -9Z');
    shadow+=m('M2 1L26 -10L16 -4L27 -2L16 -2L18 0L11 -1L13 2Z');
  }
  rows.push(fill('M1 -97L-9 -112L-5 -112L-6 -121L-2 -119L1 -129L5 -117L8 -120L5 -109L9 -111Z','$tip'),
    shade(shadow,.23),shine(lit,.27),stroke(veins,dark,1.06,.49),stroke(line,'$tip',1.4));
  return rows;
}
function harefoot():Part[]{
  const parts:Part[]=[];
  const shoots:Shoot[]=[
    [0,.58,-19,.82,.82,.59],[.14,.63,23,.75,.74],[.34,.79,-39,.82,.8],
    [.54,.91,3,.78,1.12],[.67,1,45,.67,.68],[1.25,1.5,-42,.52,.71],[1.75,2,19,.72,.58],
  ];
  for(const i of [3,2,1,4,5,0,6]){
    const x=[119,121,102,116,145,78,130][i];
    parts.push(frond(i,lace(i===0||i===6?5:7,i===4||i===5||i===6?'$tip':'$leaf'),shoots[i],[x,i>1?157:164]));
  }
  parts.push(part('rhizome',[
    fill('M113 157C106 145 82 143 74 155Q70 162 79 165Q93 164 99 161Q111 168 126 164C144 155 146 167 163 165Q177 158 155 150Q135 142 113 157Z','$stem'),
    shade('M76 162Q98 155 111 161Q128 150 153 157L162 165Q142 155 126 164Q115 167 99 161L84 164Z',.27),
    shine('M74 158Q82 141 103 154L94 154L98 157Q78 154 74 158M121 158Q145 136 166 157Q144 150 121 158Z',.49),
    stroke('M76 157L74 153M81 155L78 149M83 156L83 150M89 154L90 147M95 153L97 149M101 158L105 153M111 162L114 157M118 161L117 157M128 157L124 152M134 156L133 150M140 154L141 147M146 153L148 148M152 156L151 150M158 157L161 154M162 161L167 158',white,1.92,.68),
    stroke('M79 163L82 159M91 162L94 158M105 162L109 160M123 163L128 159M142 158L148 161M155 163L159 160',white,1.41,.49),
  ],crown,{frames:[{at:0,sx:.54,sy:.8},{at:.27,sx:.65,sy:.86},{at:.57,sx:.88,sy:.92},{at:.88}]}),
  part('sprig',[
    stroke('M0 1C-6 -9 17 -25 19 -14Q20 -9 15 -10Q11 -11 14 -14','$stem',3.7),
    blade(2,-6,1,-17,3.2,'$leaf',-2),blade(4,-9,14,-10,3.4,'$tip',1),
    stroke('M8 -16L10 -20M12 -17L13 -21','$tip',1.63),
  ],[0,0],{parent:'rhizome',frames:[{at:0,x:132,y:156},{at:.21,x:132,y:156,sy:1.46},
    {at:.43,x:132,y:156,sy:1.53,opacity:0}],motion:[idle(1.9),tap(9)]}),
  part('tip-west',[
    fill('M85 153Q49 143 47 164Q59 170 67 160Q80 164 85 153Z','$stem'),
    stroke('M52 161L47 156M55 159L51 152M59 157L57 149M64 158L64 151M70 157L74 151',white,2.15,.65),
    shine('M49 161Q55 143 81 152Q59 152 49 161Z',.4),
  ],[81,156],{frames:extend(1,-12)}),
  part('tip-east',[
    fill('M150 151Q170 146 186 161Q187 170 172 166Q163 155 150 161Z','$stem'),
    stroke('M154 153L153 148M160 155L162 147M167 155L169 149M171 159L176 152M175 163L180 156M180 164L186 160',white,1.94,.65),
  ],[154,155],{frames:extend(3,-26)}),
  part('baby',lace(5,'$leaf'),[0,0],{frames:unfold(.49,.88,12,.41).map(f=>({...f,x:146,y:157})),variant:'alternate'}));
  return parts;
}

export function ferns(id:Fern){
  const [stem,leaf,tip]=hues[id];
  return art(id,'plant',{stem,leaf,tip},{maidenhair,nest,staghorn,harefoot}[id]());
}
