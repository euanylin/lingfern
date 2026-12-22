import type { Appearance } from '../../growth/appearance';
import { isBuiltin, isPlant, type fantasy, type wildlife } from '../../growth/catalogue';
import type { Work } from '../../growth/work';
import { jointChain, project, still } from '../../growth/motion';
import { Pendant } from './Decorations';

type Animal=typeof fantasy[number] | typeof wildlife[number];
type Item=NonNullable<Appearance['accessory']>;
type Mount=[part:string,x:number,y:number,scale:number,angle?:number];
type Design={
  neck:Mount; pin:Mount; ribbon:string; lining:string;
  cut:'velvet'|'leather'|'silk'|'braid'|'wing'|'scale'|'court'|'guard';
  // The strand follows the local plane of the chest, through the clasp at (0,0).
  seam:string;
};

const designs:Record<Animal,Design>={
  cat:{neck:['neck',109,115,1.03],pin:['head',143,43,.79,22],ribbon:'#ac4252',lining:'#ffb975',cut:'velvet',seam:'M-22 -5Q-13 0 0 0Q13 0 22 -5'},
  dog:{neck:['neck',109,117,1.03],pin:['main',161,51,.84,14],ribbon:'#256e82',lining:'#73dfca',cut:'leather',seam:'M-24 -7Q-15 -1 0 0Q14 -1 24 -7'},
  rabbit:{neck:['body',102,123,.87,-7],pin:['head',119,50,.86,12],ribbon:'#b94f72',lining:'#ffccad',cut:'silk',seam:'M-20 -4Q-13 1 0 0Q8 0 23 -3'},
  fox:{neck:['neck',99,116,1],pin:['main',151,44,.87,-3],ribbon:'#137469',lining:'#b7f4ce',cut:'braid',seam:'M-24 -6Q-11 -4 0 0Q12 -4 24 -6'},
  deer:{neck:['neck',84,97,.86,-19],pin:['head',83,43,.82,-17],ribbon:'#77523d',lining:'#f2d184',cut:'braid',seam:'M-15 -4Q-9 1 0 0Q13 -2 23 -8'},
  panda:{neck:['neck',120,122,1.14],pin:['head',158,42,1.11,24],ribbon:'#398564',lining:'#cde877',cut:'velvet',seam:'M-25 -4Q-14 0 0 0Q10 0 25 -4'},
  squirrel:{neck:['body',111,121,.86,-12],pin:['head',119,50,.83,18],ribbon:'#375679',lining:'#ffcb6a',cut:'leather',seam:'M-21 -5Q-13 1 0 0Q11 -1 19 -5'},
  owl:{neck:['neck',120,118,1.06],pin:['head',154,28,.91,22],ribbon:'#7a3547',lining:'#ffe0a1',cut:'wing',seam:'M-23 -8Q-16 -2 0 0Q16 -2 23 -8'},
  penguin:{neck:['neck',120,109,1.14],pin:['head',145,33,.96,19],ribbon:'#c34638',lining:'#ffe7a4',cut:'velvet',seam:'M-26 -8Q-13 0 0 0Q13 0 26 -8'},
  wolf:{neck:['neck',80,101,.92,-25],pin:['head',82,53,.76,18],ribbon:'#34435b',lining:'#b7e8ef',cut:'leather',seam:'M-22 -6Q-12 -1 0 0Q16 1 30 -7'},
  hedgehog:{neck:['back',111,137,.86,-35],pin:['head',98,95,1.02,15],ribbon:'#9b473d',lining:'#ffcd91',cut:'velvet',seam:'M-16 -3Q-7 -1 0 0Q10 1 18 -6'},
  otter:{neck:['body',103,103,.91],pin:['head',139,33,.73,12],ribbon:'#2e81a0',lining:'#a0efe5',cut:'silk',seam:'M-21 -7Q-13 0 0 0Q10 0 21 -7'},
  dragon:{neck:['neck',79,96,.92,-20],pin:['wing-1',16,-23,.91,18],ribbon:'#873238',lining:'#fabe4e',cut:'scale',seam:'M-13 -5Q-11 1 0 0L24 -5'},
  wyvern:{neck:['neck',69,94,.79,-14],pin:['wing-1',30,-22,.84,-10],ribbon:'#20385c',lining:'#7cf3df',cut:'scale',seam:'M-14 -6Q4 7 32 -5'},
  unicorn:{neck:['neck',78,73,.85,-24],pin:['head',62,22,.65,-8],ribbon:'#754a94',lining:'#f2b5e1',cut:'court',seam:'M-15 -5Q-11 0 0 0L24 -3'},
  pegasus:{neck:['neck',78,74,.84,-19],pin:['near',12,-13,.88,-22],ribbon:'#245488',lining:'#b6e8ff',cut:'wing',seam:'M-15 -4L0 0L21 -7'},
  griffin:{neck:['neck',87,109,.97,-12],pin:['near',14,-13,.87,18],ribbon:'#743722',lining:'#ffc369',cut:'wing',seam:'M-17 -6Q-9 -1 0 0L21 -4'},
  phoenix:{neck:['neck',116,75,.87,5],pin:['breast',121,83,.97,8],ribbon:'#852251',lining:'#fff1a8',cut:'wing',seam:'M-14 -6L0 0L19 -9'},
  cerberus:{neck:['neck',120,108,1.17],pin:['neck',120,112,1.12],ribbon:'#762c39',lining:'#ffc057',cut:'guard',seam:'M-36 -11L-19 -4L0 0L19 -4L36 -11'},
  jackalope:{neck:['neck',80,112,.94,-24],pin:['head',70,52,.83,-9],ribbon:'#45663d',lining:'#ffc873',cut:'braid',seam:'M-16 -6Q-9 0 0 0L22 -2'},
  long:{neck:['neck',88,83,.89,-34],pin:['head',86,46,.99,-8],ribbon:'#9b3039',lining:'#f8da80',cut:'court',seam:'M-12 -3Q-6 2 0 0L20 -6'},
  kyubi:{neck:['neck',120,125,1.03],pin:['head',148,67,.82,14],ribbon:'#a62347',lining:'#ffda95',cut:'court',seam:'M-22 -5Q-9 -5 0 0Q8 -5 22 -5'},
};

function brooch(item:Item){
  return item==='camellia'||item==='clover'||item==='leafPin'||item==='featherPin'||item==='orange'||item==='bow';
}

export function fitting(id:string,item:Appearance['accessory']){
  if(!item || item==='none' || !isBuiltin(id) || isPlant(id))return;
  const animal=id as Animal,design=designs[animal];
  const pin=brooch(item);
  const [joint,x,y,scale,angle=0]=pin?design.pin:design.neck;
  return {id:animal,item,design,pin,joint,x,y,scale,angle};
}
type Fit=NonNullable<ReturnType<typeof fitting>>;

// Map the selected local joint through its ancestors for a true close-up
// in the menu. This is evaluated on the still thumbnail only.
export function accessoryBox(work:Work,item:Item){
  const fit=fitting(work.id,item);
  if(!fit)return;
  const {joint,scale}=fit;
  const byId=new Map(work.parts.map(p=>[p.id,p]));
  const {x,y}=project(jointChain(byId,joint),still(work.thumbnail),fit.x,fit.y);
  const [left,top,w,h]=work.viewBox,k=Math.min(224/w,172/h);
  const width=(fit.pin?74:fit.id==='cerberus'?110:91)*scale*k;
  return [120+(x-left-w/2)*k-width/2,174+(y-top-h+4)*k-width*.375,width,width*.75].join(' ');
}

const gilt='#e7ad52',glare='#fff1c5',edge='#653d34';

// Leave a clear centre for the chosen jewel. The tips of the mounting
// remain visible around a large camellia as well as a narrow feather.
const mounts:Record<Animal,[outline:string,inlay:string]>={
  cat:['M-16 -12L-4 -7L6 -8L16 -13L13 3Q9 14 0 13Q-14 11 -14 4Z',
    'M-12 -7L-8 -5L-12 -1ZM12 -7L9 -5L12 -1ZM-20 6L-11 4M-17 10L-9 7M12 5L19 7'],
  dog:['M-16 -4Q-21 -16 -10 -13L-6 -8L10 -8Q15 -12 18 -7Q21 -3 16 2L8 11L-8 11Z',
    'M-15 -8L-12 -10M-13 -4L-11 -5M13 -3L16 -5M-7 9L6 9'],
  rabbit:['M-7 9Q-26 -11 -20 -15Q-14 -18 0 -3Q8 -24 15 -18Q22 -13 8 6L1 12Z',
    'M-17 -12Q-11 -10 -5 -2M12 -14Q9 -12 6 -6M-11 2L-15 6'],
  fox:['M-2 6Q-17 16 -22 -3Q-14 1 -12 -7L-13 -14Q-4 -13 0 -6Q6 -14 16 -11L12 -6Q14 0 20 -2Q18 7 6 10Z',
    'M-17 1L-12 3L-13 0L-6 3M16 1L11 3L12 0L6 3'],
  deer:['M0 8Q-9 4 -15 6L-11 2Q-21 -1 -18 -12L-12 -5L-10 -13L0 -5Q20 -17 19 -8L13 -1L20 3Z',
    'M-15 -8L-12 -1L-9 -3L-6 1M10 -4L16 -7M11 2L14 3'],
  panda:['M0 8Q-12 11 -19 -6Q-7 -7 -2 -2Q-9 -12 -2 -17Q7 -13 6 -6Q15 -16 19 -12Q17 3 7 7Z',
    'M-15 -4L-7 2M-2 -13L-1 -7M15 -9L8 1M11 1L16 5'],
  squirrel:['M-15 1L-21 -4L-12 -6L-13 -14L-5 -9Q-1 -17 9 -15L8 -9L19 -9L16 3L7 10L-6 8Z',
    'M-14 -4L-6 0M14 -4L11 -2M-3 -8L4 -12M7 8L13 2'],
  owl:['M-20 -10L-4 -4L0 -13L4 -4L20 -10L15 -1L19 2L10 6L10 11L0 7L-10 11L-10 6L-19 2L-14 -1Z',
    'M-14 -5L-8 0M-14 2L-9 4M14 -5L8 0M14 2L9 4'],
  penguin:['M-18 -7L-1 -2L18 -8L15 4L0 12L-16 4Z','M-16 -3L0 5L16 -4M-14 2L0 9L14 1'],
  wolf:['M-21 -7L-5 -5L0 -14L6 -6L19 -10L16 3L7 5L0 12L-5 5L-16 4Z',
    'M-16 -4L-12 1L-9 -2M15 -5L12 0L9 -3M0 -10V-5'],
  hedgehog:['M-18 1L-13 -4L-16 -10L-6 -8L-4 -16L3 -10L12 -15L11 -7L20 -7L14 1L17 6L2 8L-9 12Z',
    'M-10 -6L-6 -3M-1 -10L0 -5M9 -10L6 -6M15 -5L9 -1'],
  otter:['M-13 6Q-21 0 -16 -9Q-13 -14 -7 -10Q0 -21 7 -10Q17 -13 17 -4L12 6L4 11L-4 11Z',
    'M-14 -6L-9 2M-8 -7L-5 -3M9 -7L6 -2M14 -5L9 2'],
  dragon:['M-19 -5L-10 -11L0 -7L12 -13L19 -5L15 4L9 2L9 8L0 14L-9 8L-9 2L-15 4Z',
    'M-14 -4L-11 0L-6 -5M15 -5L12 0L6 -5M-6 7L0 11L6 7'],
  wyvern:['M-2 5Q-12 -1 -19 5L-16 -4L-21 -13Q-9 -8 -4 -11L0 -18L6 -11L20 -14L15 -4L19 4Q12 -2 3 6L0 12Z',
    'M-16 -9L-7 -5L-10 1M16 -10L7 -6L11 0M0 -13V-7'],
  unicorn:['M-18 -2L-5 -6L0 -15L5 -6L19 -2L10 3Q4 12 -3 8L-10 3Z',
    'M-15 -1L-8 0L0 6L9 0L14 -2M-2 -8L0 -11L2 -8'],
  pegasus:['M0 3Q-16 9 -21 -11L-10 -5L-14 -13L0 -6L14 -14L11 -6L21 -12Q20 5 0 7Z',
    'M-16 -5Q-13 0 -6 0M16 -6Q13 0 7 0M7 -7L10 -9'],
  griffin:['M0 -9L8 -4L22 -12L17 -3L21 -3L15 3L18 5L5 8L0 14L-5 8L-18 5L-15 3L-21 -3L-17 -3L-22 -12L-8 -4Z',
    'M-16 -5L-7 0M-15 1L-7 4M16 -5L8 0M15 1L7 4M-4 8L0 11L4 8'],
  phoenix:['M-2 14C-6 6 -18 9 -20 -9Q-15 -3 -10 -4L-12 -14L-4 -7L1 -20L6 -7L15 -14L11 -4Q17 -6 21 -10Q14 5 6 7L8 10Z',
    'M-16 -3L-9 2L-11 -2M16 -3L9 2L11 -2M0 -11L1 -14'],
  cerberus:['M-20 -8L-10 -6L0 -12L10 -6L20 -8L14 6L8 7L0 15L-8 7L-14 6Z',
    'M-15 -4L-12 2L-8 -1M15 -4L12 2L8 -1M-6 5L0 11L6 5'],
  jackalope:['M-11 6Q-19 0 -17 -12Q-4 -11 -2 -5Q3 -13 13 -15L10 -7Q18 -10 22 -5Q14 6 4 5L-2 10Z',
    'M-13 -8L-6 0M4 -5L10 -10M9 1L17 -4'],
  long:['M-15 -4Q-20 -10 -11 -11Q-4 -10 -4 -6Q-3 -13 7 -11Q13 -10 13 -5C22 -10 23 5 13 4L7 11L-10 9C-24 15 -22 -4 -15 -4Z',
    'M-9 4Q-18 11 -17 3Q-16 -1 -13 1M11 -1Q16 -6 18 -2Q19 1 15 1M-13 -7Q-11 -10 -8 -6'],
  kyubi:['M-15 5L-20 -9L-12 -5L-10 -14L-3 -8L1 -18L5 -7L13 -13L12 -3L20 -7L14 6L0 12Z',
    'M-14 -3L-9 2L-9 -4M13 -2L9 2L9 -4M0 -9L1 -13'],
};

function BroochBack({fit:{id,design:{ribbon,lining}}}:{fit:Fit}){
  const [outline,inlay]=mounts[id];
  const metal=id==='unicorn'||id==='pegasus'?'#ecf6ff':id==='long'?'#8de3cb':lining;
  return <g>
    <path d={outline} fill={edge} opacity=".45" transform="translate(0 1.4)"/>
    <path d={outline} fill={ribbon} stroke={metal} strokeWidth="1.35"/>
    <path d={inlay} stroke={metal} strokeWidth="1.55" fill="none"/>
    {id==='jackalope' && <circle cx="12" cy="3" r="3.5" fill={gilt} stroke={edge}/>}
    {id==='phoenix' && <path d="M-6 -6L1 -16L6 -5L2 7Z" fill={gilt}/>}
  </g>;
}

function Band({fit}:{fit:Fit}){
  const {design:{cut,ribbon,lining,seam},item,id}=fit;
  const heavy=cut==='leather'||cut==='scale'||cut==='guard';
  const cloth=item==='scarf'||item==='bandana';
  const weight=item==='scarf'?12:cloth?9:heavy?7:cut==='braid'||cut==='court'?3.6:5;
  const blue=item==='bandana'?'#306181':ribbon;
  return <>
    <g fill="none">
      <path d={seam} stroke="#231b33" opacity=".29" strokeWidth={weight+2} transform="translate(0 1.2)"/>
      <path d={seam} stroke={blue} strokeWidth={weight}/>
      {cloth && <path d={seam} stroke="#201328" opacity=".24" strokeWidth="3.6" transform="translate(0 3.5)"/>}
      <path d={seam} stroke={lining} strokeWidth="1.35" transform={'translate(0 '+(-weight*.31)+')'}/>
      <path d={seam} stroke={lining} strokeWidth={heavy?2:1.15} strokeDasharray={cloth?'5 2 1 2':heavy?'.5 5':'2 3'} transform={'translate(0 '+weight*.21+')'}/>
    </g>
    {cut==='guard' && <g fill={gilt} stroke={edge} strokeWidth="1">
      <path d="M-20 -7L-11 0L-22 2L-28 -8ZM20 -7L11 0L22 2L28 -8Z"/>
      <path d="M-12 -5L0 -7L12 -5L10 9L0 17L-10 9Z" fill="#432d46" stroke={lining} strokeWidth="2"/>
    </g>}
    {cut==='scale' && <g fill={lining} stroke={edge} strokeWidth=".8">
      <path d="M5 -4L17 -7L12 2L15 1L10 8L3 4Z"/>
      <path d="M9 -2L15 -5L10 1Z" fill={glare}/><circle cx="-10" cy="-.4" r="2"/>
    </g>}
    {cut==='wing' && [-1,1].map(s=><g key={s} transform={'scale('+s+' 1)'}>
      <path d="M1 -1L20 -12L17 -6L22 -7L15 -1L19 -1L10 5L4 4Z" fill={lining} stroke={edge} strokeWidth=".85"/>
      <path d="M5 2L15 -5L11 1Z" fill={blue}/>
    </g>)}
    {cut==='braid' && <path d="M-14 -2Q-25 -11 -16 -12Q-10 -10 -14 -2M12 -3Q20 -14 22 -10Q23 -4 12 -3" fill={ribbon} stroke={lining}/>}
    {cut==='court' && <>
      <path d="M-14 -3Q-13 11 0 6Q13 12 17 -5" stroke={gilt} strokeWidth="1.8" fill="none"/>
      <g data-swing="6">
        <path d="M-11 3L-9 16L-13 12L-15 15L-13 3ZM11 3L10 16L14 12L16 15L13 3Z" fill={ribbon}/>
        {[-12,12].map(x=><circle key={x} cx={x} cy="4" r="2.9" fill={id==='long'?'#54cebc':lining} stroke={edge}/>)}
      </g>
    </>}
  </>;
}

function Scarf({fit:{design:{ribbon,lining,cut},id}}:{fit:Fit}){
  const flowing=cut==='silk'||cut==='court'||cut==='wing';
  const left=id==='owl'||id==='wolf'||id==='pegasus'||id==='griffin';
  return <g transform={left?'scale(-1 1)':undefined}>
    <g transform="translate(10 -2)">
      <g data-swing={flowing?-6:-4}>
        <path d={flowing?'M-6 3Q7 9 19 20L10 19L12 24Q-3 18 -6 3Z':'M-5 2Q4 4 5 24L0 20L-6 23Q-3 12 -5 2Z'}
          fill={ribbon} stroke="#321d38" strokeOpacity=".55" strokeWidth="1.3"/>
        <path d={flowing?'M-2 8L11 18L6 19Z':'M-3 6L3 11L-3 16Z'} fill="#2c1835" opacity=".4"/>
        <path d={flowing?'M6 20L9 16M3 18L5 15':'M-4 16L3 15M-4 19L3 18'} fill="none" stroke={lining} strokeWidth="1.7"/>
      </g>
      <g data-swing={flowing?10:6}>
        <path d={flowing?'M-5 2C12 -3 15 13 35 6Q27 20 11 12L14 16Q2 16 -5 2Z':
          'M-5 2Q10 -3 16 14L13 12L14 19L6 15Q1 14 -5 2Z'} fill={ribbon} stroke="#361e32" strokeOpacity=".46" strokeWidth="1.2"/>
        <path d={flowing?'M0 2Q17 16 29 10M14 12L17 9':'M6 12L13 9M8 15L14 12'} fill="none" stroke={lining} strokeWidth="1.9"/>
      </g>
      <path d="M-7 -3Q3 -10 7 -2L4 4Q-4 8 -7 3Z" fill={ribbon} stroke={lining} strokeWidth="1.3"/>
      <path d="M-4 -1L2 0" stroke={glare} strokeWidth="1.6"/>
    </g>
    <path d="M-16 0L-10 2L-5 -1L-9 4Z" fill={lining}/>
  </g>;
}

function StringOfBeads({fit:{item,design:{ribbon,lining,cut}}}:{fit:Fit}){
  const half=cut==='guard'?6:cut==='silk'||cut==='court'||cut==='wing'?3:4;
  const fall=cut==='guard'||cut==='braid'?11:7;
  return <>{Array.from({length:2*half+1},(_,i)=>{
    const x=i-half;
    return <g key={x} transform={`translate(${x*4.9} ${4-fall*(x/half)**2})`}>
      <circle r={x?2.85:4.65} fill={item==='pearls'?'#fff5df':[lining,'#388b81',ribbon][i%3]} stroke={edge} strokeWidth=".89"/>
      <path d="M-2 1Q0 2 2 0Q1 4 -2 1" fill="#8c5944" opacity=".48"/>
      <circle cx="-1" cy="-1" r="1.05" fill="white"/>
    </g>;
  })}</>;
}

function TailoredKnot({fit:{item,design:{ribbon,lining,cut}}}:{fit:Fit}){
  const formal=cut==='court'||cut==='guard';
  if(item==='bow')return <>
    <g data-swing="7">
      <path d={formal?'M-4 1L-16 17L-8 14L-6 20L0 6L10 22L10 14L19 15L5 0Z':
        'M-5 1L-13 12L-8 11L-6 15L0 6L6 15L8 11L14 12L4 0Z'} fill={ribbon} stroke={edge}/>
    </g>
    {[-1,1].map(s=><g key={s} transform={'scale('+s+' 1)'}>
      <path d={cut==='wing'?'M0 0L23 -10L17 -3L20 -2L14 5L16 8Q6 10 0 4Z':
        cut==='leather'?'M0 0L18 -9L17 9L0 4Z':'M0 0C19 -20 27 20 0 4Z'} fill={ribbon} stroke={lining} strokeWidth="1.5"/>
      <path d="M2 1L14 -4L12 0L15 4Z" fill={lining} opacity=".66"/>
    </g>)}
    <path d={formal?'M0 -6L6 1L0 9L-6 1Z':'M-4 -3Q0 -6 4 -3L5 5Q0 9 -5 5Z'} fill={lining} stroke={edge}/>
    <circle cx="-1" r="1.65" fill="white"/>
  </>;
  if(item==='tie')return <>
    <path d="M-19 -7L0 0L20 -7L12 9L0 3L-9 9Z" fill={glare} stroke={edge} strokeWidth=".85"/>
    <g data-swing="7">
      <path d="M-5 -1H5L2 6L6 18L0 23L-6 18L-2 6Z" fill={ribbon} stroke={edge} strokeWidth="1.3"/>
      <path d="M-3 11L3 8M-4 17L4 13" stroke={lining} strokeWidth="2.3"/>
    </g>
    <rect x="-4" y="-.5" width="8" height="5" rx="2" fill={lining}/>
  </>;
  return <g data-swing="4">
    <path d="M-20 -3Q2 3 21 -4Q6 15 1 19Z" fill={ribbon} stroke={edge} strokeWidth=".9"/>
    <path d="M-16 0L1 15L16 1M-11 0L-6 4M11 0L7 4" stroke={lining} fill="none" strokeWidth="1.7"/>
    <path d={formal?'M0 0L5 5L0 11L-5 5Z':'M0 2Q11 -1 0 11Q-11 -1 0 2Z'} fill={lining}/>
  </g>;
}

export function Adornment({fit}:{fit:Fit}){
  const {x,y,angle,scale,item,pin,design:{ribbon}}=fit;
  return <g data-wear={item} transform={`translate(${x} ${y}) rotate(${angle}) scale(${scale})`}>
    {!pin && <Band fit={fit}/>}
    {pin && <BroochBack fit={fit}/>}
    {item==='scarf'?<Scarf fit={fit}/>:item==='pearls'||item==='beads'?<StringOfBeads fit={fit}/>:
      item==='bow'||item==='bandana'||item==='tie'?<TailoredKnot fit={fit}/>:<g transform={pin?'scale(1.18)':'translate(0 1)'}>
        {!pin && <circle r="3.1" fill={ribbon} stroke={gilt} strokeWidth="1.6"/>}
        <g data-swing={pin?undefined:9}><Pendant item={item}/></g>
      </g>}
  </g>;
}

// Secondary pieces belong to the moving side heads, tail or wing joints.
export function trim(fit:Fit,joint:string){
  const {id,design:{ribbon,lining},pin}=fit;
  if(id==='cerberus' && (joint==='east'||joint==='west'))return <g>
    <path d="M-31 31L-19 34L-3 22" stroke={ribbon} fill="none" strokeWidth="6.5"/>
    <path d="M-31 31L-19 34L-3 22" stroke={lining} fill="none" strokeWidth="2" strokeDasharray="4 3"/>
    <circle cx="-11" cy="28" r="4" fill={gilt} stroke={edge}/>
  </g>;
  if(id==='kyubi' && joint==='brush-0')return <g transform="translate(181 148) rotate(7)">
    <path d="M-5 -12Q-12 -2 -6 14L0 14Q-6 -2 1 -12Z" fill={ribbon} stroke={lining} strokeWidth="1.8"/>
    <path d="M-4 -1L2 4L-4 10L-10 4Z" fill={lining} stroke={edge}/>
  </g>;
  if(pin && id==='unicorn' && joint==='head')return <g fill="none">
    <path d="M35 34Q43 19 67 23" stroke="#776183" strokeWidth="3.5"/>
    <path d="M35 34Q43 19 67 23" stroke="#e8faff" strokeWidth="2" strokeDasharray="2 2"/>
    <path d="M44 25L47 20L51 23L48 28Z" fill={ribbon} stroke="#eff7ff"/>
  </g>;
  if(pin && id==='jackalope' && joint==='head')return <path d="M46 57Q63 43 83 53" stroke={ribbon} fill="none" strokeWidth="2.6"/>;
  if(!pin && id==='wyvern' && joint==='wing-1')return <path d="M26 -48Q33 -44 43 -45L42 -39Q32 -38 25 -42Z" fill={ribbon} stroke={lining} strokeWidth="1.7"/>;
  return null;
}
