import { art, fill, grow, idle, oval, part, shade, shine, stroke, tap } from './ink';
import { bodyMotion, coat, glints, mature, watchful } from './animalInk';
import { featherWing } from './featherWing';
import type { Part } from './work';

// Lion hindquarters carry the weight on padded toes. The feathered
// front legs narrow to scaled tarsi and hooked, splayed eagle toes.
function leg(i:number):Part{
  const far=i<2,hind=i%2===1,x=[114,139,84,171][i],y=far?113:117;
  const body=hind?'M-20 -14C-7 -32 15 -26 16 -6Q16 3 11 17Q17 24 13 29Q11 36 13 42L-5 43Q0 35 -2 28L-15 17Q-27 6 -20 -14Z':
    'M-12 -5Q-16 6 -12 18L-15 32Q-17 37 -21 40L-2 44Q2 40 -1 36L3 23L8 -6Z';
  return part('leg-'+i,[
    fill(body,hind?'$fur':'$horn'),
    ...(hind?[
      shade('M-13 8Q-3 15 9 14Q4 21 9 28L6 41H-5Q0 35 -2 28L-15 17Z',.18),
      fill('M-1 37C-8 35 -14 39 -14 45Q-13 51 11 49Q16 48 12 39Q10 35 8 34L4 38Z','$bib'),
      stroke('M-8 43Q-11 46 -9 49M-2 43Q-5 47 -2 49M-16 -11Q-27 6 -13 17M-11 20L-4 25','$mark',1.5,.78),
      shine('M-18 -9Q-6 -27 9 -15Q-4 -19 -18 -9Z',.27),
    ]:[
      fill('M-13 -10Q-25 6 -15 18L-12 14L-7 22L-3 17L1 20Q8 12 11 1L9 -15Z','$feather'),
      fill('M-15 -4L-13 10L-8 6L-5 16Q3 12 5 1Z','$bib'),
      stroke('M-11 23Q-6 26 1 24M-13 28L-1 30M-13 33L-5 35','$mark',1.42,.61),
      fill('M-15 36Q-9 38 -4 36Q4 39 2 45L-5 45L-10 48H-25Q-26 40 -15 36Z','$horn'),
      ...[-22,-14,-6].flatMap(x=>[
        fill(`M${x-2} 45q-1 -5 6 -4q3 3 1 6l-7 1Z`,'$horn'),
        fill(`M${x} 44q-6 0 -7 6q3 -2 8 -2q1 -2 -1 -4Z`,'$ink'),
      ]),
      stroke('M-12 40L-16 44M-5 41L-8 45','$mark',1.53,.75),
    ]),
    ...(far?[shade(body,.24)]:[]),
  ],[0,0],{parent:'body',frames:[{at:0,x,y,sx:.91},{at:.5,x,y},{at:2,x,y}],
    ...(i===2&&{motion:[tap(12,-2,70,{sy:-.1})]})});
}

export function griffin(){
  const parts:Part[]=[
    glints(190,35),
    part('body',[],[120,166],{frames:[{at:0,sx:.616,sy:.628},{at:.4,sx:.786,sy:.78},
      {at:.6,sx:.865,sy:.874},{at:.8,sx:.951,sy:.932},{at:1},{at:1.5,sx:1.035,sy:1.04},{at:2,sx:1.07,sy:1.08}],motion:bodyMotion}),
    ...featherWing(true,true),
    part('tail',[
      stroke('M165 109C190 111 178 145 201 143C219 141 222 115 212 102','$mark',8.65),
      stroke('M165 108C190 110 178 144 201 142C219 140 222 114 212 101','$fur',6.85),
      fill('M216 108C197 106 211 91 201 80Q224 88 216 108Z','$wing'),
      fill('M214 104Q207 102 210 90Q217 98 214 104Z','$horn'),
    ],[171,108],{parent:'body',frames:[{at:0,sx:.62,sy:.58,angle:22},{at:.5,sx:.83,sy:.84,angle:10},{at:1},{at:1.75,sx:1.05,sy:1.05,angle:-4},{at:2,sx:1.05,sy:1.1,angle:-4}],
      motion:[idle(4,3840,750),tap(-13,0,110),grow(-4,.027)]}),
    leg(0),leg(1),
    part('barrel',[
      fill('M65 87Q77 71 101 82C130 102 156 71 177 93Q191 105 179 130L142 130C117 134 91 148 73 127Q59 111 65 87Z','$fur'),
      shade('M73 107Q97 137 149 114L170 127Q143 127 117 139Q74 149 73 107Z',.18),
      fill('M84 123Q105 139 146 121L158 128Q142 127 121 136Q94 146 84 123Z','$bib'),
      shine('M133 92Q161 75 179 95Q160 84 133 92Z',.41),
    ],[119,107],{parent:'body'}),
    leg(2),leg(3),
    part('neck',[
      fill('M60 59Q94 52 105 72L119 99Q119 125 105 130L101 125L94 141L86 134L81 137L72 120L68 125Q49 105 60 59Z','$feather'),
      fill('M60 81Q75 95 100 82Q100 108 91 117L89 112L80 129L76 117L68 119Q54 102 60 81Z','$bib'),
      stroke('M69 105L75 111M84 111L87 104M92 124L96 115','$fur',1.73,.71),
    ],[79,95],{parent:'body'}),
    ...featherWing(false,true),
    part('head',[],[75,73],{parent:'body',frames:[{at:0,y:8,sx:1.15,sy:1.17,angle:-6},{at:.55,y:2,sx:1.06,sy:1.09},{at:1},{at:2,y:-3,angle:4}],
      motion:[idle(-2.6,4170,120,{y:1.4}),tap(9,-1,23),grow(-2,.019)]}),
    part('ear',[
      fill('M64 42Q69 21 96 12Q99 33 84 48Z','$wing'),
      fill('M71 40Q75 27 92 18Q88 37 76 44Z','$inner'),
      fill('M77 47Q88 34 104 31Q98 47 83 51Z','$fur'),
    ],[76,46],{parent:'head',frames:[{at:0,sx:.68,sy:.51},{at:.68},{at:2,sx:1.12,sy:1.14}],motion:[idle(4),tap(16)]}),
    part('face',[
      fill('M29 62C30 29 68 21 89 43Q93 50 105 50L97 57L107 63L98 66L106 78L96 76L99 90L90 87L88 96Q63 94 41 81Z','$feather'),
      fill('M33 61Q43 42 61 51Q70 62 90 65L81 69L94 76L81 75L86 86Q52 91 35 72Z','$bib'),
      fill('M30 58Q39 39 63 46L79 43Q78 49 71 52L83 56Q74 63 64 62L68 67Q50 72 34 62Z','$wing'),
      fill('M29 53Q42 35 67 40L79 34Q75 45 58 46L53 49Q38 45 29 53Z','$bib'),
      stroke('M42 43Q53 44 65 39M75 78L83 82M75 70L80 72','$fur',1.84,.74),
      shine('M36 44Q55 23 74 35Q51 32 36 44Z',.57),
    ],[69,62],{parent:'head'}),
    part('bill',[
      fill('M46 57Q55 66 42 73Q29 75 31 82Q24 79 23 65Z','$mark'),
      fill('M47 60C31 47 4 55 20 86C21 70 32 68 43 68Z','$horn'),
      fill('M17 70Q25 59 45 65L43 68Q23 67 20 86Z','$fur'),
      stroke('M47 60C31 47 4 55 20 86Q20 67 43 68','$mark',1.66,.85),
      oval(32,59,2.67,1.78,'$mark'),shine('M18 66Q20 56 31 56Q23 59 18 66Z',.75),
    ],[45,62],{parent:'head',frames:[{at:0,sx:.75,sy:.68},{at:.44,sx:.87,sy:.88},{at:1}]}),
    watchful('eye','head',53,56,7.6,-1,14,2),
    mature('ruff','head',1,[78,79],[
      fill('M50 82Q75 84 87 75L98 81L93 84L103 94L92 92L94 103Q61 97 50 82Z','$feather'),
      fill('M58 84Q68 87 82 83L90 90L81 89L86 94Z','$bib'),
    ],2),
    mature('tassel','tail',3,[213,105],[
      fill('M216 108C188 100 214 86 197 70Q217 75 215 90Q219 86 218 76Q231 93 216 108Z','$wing'),
      fill('M213 103Q206 98 210 87Q211 96 215 96L219 87Q220 98 213 103Z','$horn'),
    ],3),
  ];
  return art('griffin','animal',coat('#be773e','#fff3d7','#613629','#ffbd3e',
    {horn:'#eba33d',wing:'#794534',feather:'#ffdda2',light:'#f2ca67'}),parts);
}
