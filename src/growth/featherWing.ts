import { fill, grow, idle, part, shade, shine, stroke, tap, white } from './ink';
import { mature } from './animalInk';
import type { Part } from './work';

// In profile the wrist rises above the back. The long outer feathers
// turn about it, below the shorter rounded coverts on the upper arm.
// Keep the two shoulders in the ribcage even during the first wing beats.
export function featherWing(far:boolean,eagle:boolean):Part[]{
  const id=far?'far':'near',x=far?104:99,y=(eagle?103:90)-(far?10:0);
  const size=far?.812:.951,accent=eagle?'$horn':'$fur',edge=eagle?'$mark':'$wing';
  const flight=eagle?'$wing':'$feather';
  const pose=(at:number,sx:number,sy:number,open:number)=>{
    const fold=far?Math.min(1,Math.max(0,(.74-at)/.52)):0;
    return {at,x,y:y+13*fold,sx:sx*size,sy:sy*size*(1-.15*fold),
      angle:open-(far?26:0)+22*fold+(eagle?6:0)};
  };
  const outer='M9 -13C16 -57 55 -49 92 -89C99 -96 101 -85 95 -74Q90 -64 77 -56C111 -77 106 -61 92 -48Q84 -40 73 -36C105 -46 99 -31 70 -21C89 -24 86 -16 73 -11Q56 -4 40 -6Q20 -5 9 -13Z';
  return [
    part(id,[],[0,0],{parent:'body',frames:[
      pose(0,.73,.715,24),pose(.2,.77,.75,21),pose(.4,.793,.8,18),pose(.6,.852,.855,12),
      pose(.8,.9,.91,eagle?7:-4),pose(1,.96,.96,eagle?4:-8),
      pose(1.25,.98,1,eagle?3:-8),pose(1.5,1,1.02,eagle?2:-10),
      pose(1.75,1,1.045,eagle?-2:-9),pose(2,1.035,1.07,eagle?-4:-11),
    ],motion:[idle(far?2.8:3,3970,far?440:360),tap(far?-6:-9,0,far?22:70,{ms:970}),grow(-2,.012)]}),
    part(id+'-fan',[
      fill(outer,flight),stroke(outer,edge,2.6),
      fill('M22 -16Q61 -30 78 -57Q57 -37 31 -35L17 -33ZM32 -21Q68 -30 74 -37Q62 -23 41 -19L63 -20Q52 -13 33 -13Z',edge,.78),
      fill('M25 -36Q65 -60 92 -83Q74 -55 40 -43Q69 -49 95 -62Q80 -44 50 -39Z',accent,.68),
      fill('M33 -29Q59 -35 80 -49Q60 -29 33 -26ZM43 -19Q67 -24 88 -34Q68 -19 43 -17Z',eagle?'$horn':white,.8),
      shine('M47 -54Q73 -65 94 -87Q84 -66 47 -54Z',.42),
      ...(far?[shade(outer,.23)]:[]),
    ],[28,-30],{parent:id,frames:[{at:0,sx:.46,sy:.36,angle:11},{at:.33,sx:.69,sy:.55,angle:8},
      {at:.63,sx:.94,sy:.83,angle:6},{at:1},{at:2,angle:-1}],motion:[tap(-4,0,170,{ms:850}),idle(1.8,3970,700)]}),
    ...(!far?[mature('primary',id+'-fan',2,[39,-45],[
      fill('M33 -42C70 -65 75 -80 85 -99Q90 -107 91 -95Q90 -59 33 -42Z',edge),
      fill('M43 -48Q72 -66 87 -96Q85 -68 43 -48Z',flight),
      shine('M66 -67L85 -91Q79 -75 66 -67Z',.46),
    ],-2)]:[]),
    part(id+'-cover',[
      fill('M-9 -3Q-10 -27 10 -39C24 -49 40 -47 63 -60Q69 -49 50 -38C73 -44 71 -31 54 -26Q73 -24 58 -14Q68 -11 60 -4C47 9 -7 22 -9 -3Z',edge),
      fill('M0 -10C7 -38 29 -34 60 -55Q53 -42 34 -32L61 -38Q62 -30 38 -22Q61 -25 58 -20Q52 -13 34 -10Q62 -14 56 -7Q47 3 14 7Z',eagle?'$horn':'$feather'),
      fill('M-8 0C-14 -27 14 -47 37 -46Q49 -46 40 -36L30 -29Q54 -38 44 -23L33 -17C50 -18 47 -6 30 -3Q40 4 26 9Q-4 19 -8 0Z','$wing'),
      fill('M-5 -8C-1 -27 16 -40 37 -42Q35 -35 19 -22Q44 -33 39 -25Q34 -17 19 -11Q46 -17 36 -8L17 0Q35 -2 24 5Q-6 16 -5 -8Z','$fur'),
      fill('M-7 -4C-6 -18 8 -33 21 -32Q28 -30 15 -18C33 -27 23 -11 12 -9Q28 -10 18 -3Q-3 8 -7 -4Z','$feather'),
      shine('M-6 -10Q3 -34 25 -39Q5 -29 -6 -10Z',.74),
      stroke('M-1 -7Q7 -18 12 -20M5 -4L12 -10',accent,2.35,.89),
      ...(far?[shade('M-6 -3C-10 -28 20 -45 38 -45L57 -55Q27 -14 57 -10Q32 10 12 9Z',.21)]:[]),
    ],[0,0],{parent:id,frames:[{at:0,sx:1.22,sy:1.11},{at:.3,sx:1.16,sy:1.06},{at:.69}]}),
    part(id+'-down',[
      fill('M-8 -4Q-8 -32 24 -44Q50 -52 72 -61Q87 -61 72 -43Q86 -44 76 -30Q79 -23 68 -15Q73 -6 50 3Q-5 25 -8 -4Z',edge),
      fill('M-5 -5Q-4 -30 29 -42Q57 -49 74 -59Q80 -50 60 -38Q86 -44 59 -23Q75 -25 53 -13Q68 -10 48 -2Q-3 17 -5 -5Z',eagle?'$horn':'$feather'),
      fill('M-6 -6Q-3 -40 47 -44Q47 -37 37 -30Q56 -32 38 -18Q53 -17 38 -8Q21 5 9 4Q-7 5 -6 -6Z','$fur'),
      fill('M-4 -7Q-2 -26 28 -35Q30 -31 19 -22Q36 -28 24 -15Q39 -15 16 -5Q-1 3 -4 -7Z','$feather'),
      stroke('M2 -13Q8 -25 25 -32M17 -3Q36 -7 41 -16',white,2.7,.63),
    ],[0,0],{parent:id,frames:[{at:0},{at:.26},{at:.56,opacity:0}]}),
    part(id+'-tip',[stroke('M10 -30L14 -24L19 -27M27 -31L31 -25M36 -31L40 -26',eagle?'$bib':'$mark',2.7,.86)],[0,0],{parent:id,variant:'alternate'}),
    ...(!far?[
      ...(!eagle?[mature('shoulder',id,1,[0,-5],[
        fill('M4 8C-25 2 -12 -32 13 -35Q1 -26 2 -16L12 -23Q2 -9 4 8Z','$wing'),
        fill('M0 4Q-18 -6 5 -30Q-5 -13 0 4Z','$feather'),
      ],3)]:[]),
      mature('flight-cover',id,4,[7,-21],[
        fill('M-7 -6C-7 -39 16 -51 52 -59Q42 -47 29 -44L35 -42Q11 -38 -7 -6Z',edge),
        fill('M-5 -13Q3 -44 44 -55Q31 -45 18 -42L23 -41Q6 -34 -5 -13Z','$feather'),
      ],3),
    ]:[]),
  ];
}
