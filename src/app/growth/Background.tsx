import type { Appearance } from '../../growth/appearance';
type Sky=Exclude<Appearance['scene'],'clear'|undefined>;

const tints: Record<Sky,[string,string]>={
  dawn:['#edb079','#ffe7c7'],night:['#283456','#6780a7'],glade:['#8dc7a9','#e5eeb6'],
  mist:['#b8d1d1','#f6eccb'],drizzle:['#7794aa','#d2e5eb'],sunset:['#be7892','#ffbe78'],
  aurora:['#232f56','#438f90'],snowfall:['#9fb5d8','#eeeef7'],coast:['#73bfde','#ffdfa9'],
  dunes:['#f9cf99','#ffdbb2'],clouds:['#7cb3ce','#deedf6'],forest:['#83abb4','#e8e9c3'],
  lake:['#a1c5da','#ffeece'],cherry:['#f1b9c7','#ffe2c6'],bambooGrove:['#9fbf8e','#dce5ad'],
  lanterns:['#544269','#b3666a'],meadow:['#a1d4db','#f9e9b5'],cosmos:['#28264e','#815b9c'],
  rainbow:['#9bc9e4','#f9e4cf'],waterfall:['#87c0c2','#ebdcbf'],city:['#505579','#ef9d8b'],
};
const frost='#eaf4ff',sun='#fff1bd';
const series=(n:number)=>Array.from({length:n},(_,i)=>i);
function Pines({y,color,scale=1}:{y:number;color:string;scale?:number}){
  return <g fill={color}>{series(10).map(i=><path key={i} d="M-21 0L-10 -16L-16 -14L-6 -31L-11 -29L0 -54L11 -29L6 -31L16 -14L10 -16L21 0Z"
    transform={`translate(${10+24*i} ${y+i%3*4}) scale(${scale*(.48+(i*13%7)/10)})`}/>)}</g>;
}
function Clouds({low=false}:{low?:boolean}){
  return <g fill={frost} opacity=".86" transform={low?'translate(0 62)':undefined}>
    <path d="M17 68Q16 52 34 54C37 33 66 27 74 52Q99 48 98 66ZM138 54Q142 42 154 44C164 25 190 29 195 46Q212 42 224 57Z"/>
    <path d="M78 82H105M147 65H187M22 76H61" fill="none" stroke="#fff" strokeWidth="3"/>
  </g>;
}
function Stars(){return <g fill="#fff3ce">
  {series(25).map(i=><circle key={i} cx={20+(i*47)%200} cy={15+(i*37)%104} r={i%4?.85:1.6}/>)}
  {[59,113,172].map((x,i)=><path key={x} transform={`translate(${x} ${i===1?20:42})`} d="M0 -6L1 0L5 1L1 2L0 8L-1 2L-5 1L-1 0Z"/>)}
</g>;}
function Land({scene}:{scene:Sky}){
  switch(scene){
    case 'dawn':case 'sunset':return <>
      <circle cx={scene==='dawn'?173:65} cy={scene==='dawn'?53:81} r={scene==='dawn'?18:27} fill={sun}/>
      <path d="M0 123Q18 81 87 105Q144 111 224 77L247 184H0Z" fill={scene==='dawn'?'#dc9d66':'#9f6474'} opacity=".63"/>
      <path d="M0 89Q93 107 142 136Q190 103 240 119V180H0Z" fill={scene==='dawn'?'#9f9873':'#6b5471'} opacity=".77"/>
      <path d="M35 70H83M149 85H204M77 40H121" fill="none" stroke={sun} strokeWidth="3" opacity=".7"/>
    </>;
    case 'night':return <><Stars/><path d="M184 27A21 21 0 1 0 200 64Q170 65 184 27" fill={sun}/><Pines y={152} color="#304767"/></>;
    case 'cosmos':return <><path d="M-9 104Q94 17 233 6Q114 53 4 149" opacity=".56" fill="#ac93d0"/>
      <Stars/><circle cx="58" cy="64" r="17" fill="#cf946e"/>
      <path stroke="#ffe5b9" d="M69 51C100 33 79 63 40 77Q20 82 41 65" fill="none" strokeWidth="3"/>
      <path d="M142 50L184 27M169 82L207 61" stroke="#f9dde5" strokeWidth="2"/></>;
    case 'aurora':return <><Stars/>
      <path d="M-5 39C101 111 121 -53 252 65C103 -20 103 139 3 84Z" fill="#65dbbf" opacity=".56"/>
      <path d="M0 47C103 126 162 -12 245 57Q193 1 130 52Q44 80 0 47" fill="#bc9dda" opacity=".69"/>
      <path d="M0 144L46 80L85 127L139 98L172 134L204 78L240 112V175H0Z" fill="#34536d"/></>;
    case 'clouds':return <><Clouds/><Clouds low/></>;
    case 'rainbow':return <>
      {['#de838e','#edb365','#f8dd88','#79b77c','#629aca','#a890ce'].map((color,i)=>
        <path key={color} d="M27 126C28 -4 212 -4 213 126" stroke={color} strokeWidth="8" fill="none" transform={`translate(0 ${i*7-10})`}/>)}
      <Clouds low/>
    </>;
    case 'drizzle':return <><Clouds/>
      {series(48).map(i=><path key={i} transform={`translate(${20+i*43%202} ${34+i*29%105})`} d="M0 0l-5 11" stroke="#fff" strokeWidth="1.9" opacity=".68"/>)}
    </>;
    case 'forest':case 'snowfall':return <>
      <Pines y={92} color="#719698" scale={1.39}/><Pines y={139} color="#356961" scale={1.72}/>
      <path d="M0 117Q60 95 124 136Q167 99 240 116V180H0Z" fill={scene==='forest'?'#4a8167':frost}/>
      {scene==='snowfall'&&series(38).map(i=><circle key={i} fill="#fff" cx={25+i*79%194} cy={13+i*53%118} r={i%3?2:3.6}/>)}
    </>;
    case 'mist':case 'lake':return <>
      <path d="M0 104L69 27L116 79L166 44L234 101V180H0Z" fill="#7c9d9d"/>
      <path d="M37 63L69 27L92 54L72 48L62 57L59 51M145 66L166 44L192 65L170 60L166 64L160 57" fill={frost}/>
      <path d="M0 80Q83 136 156 93L229 69V171H0Z" fill="#42777a" opacity=".77"/>
      {scene==='lake'?<><path d="M0 106H240V180H0Z" fill="#73b7c6"/><path d="M30 112H78M60 120H107M153 123H213M147 140H192" stroke={frost} strokeWidth="3"/></>:<Clouds low/>}
    </>;
    case 'coast':return <>
      <circle cx="173" cy="41" r="15" fill={sun}/>
      <path d="M0 85H240V174H0Z" fill="#379cbd"/>
      <path d="M0 108Q48 81 106 117T240 105V180H0Z" fill="#79cec8"/>
      <path d="M20 128Q83 101 149 139T238 104V177H0Z" fill="#efd098" stroke={frost} strokeWidth="6"/>
      <path d="M39 62q8 -7 16 0q5 -9 14 -5M69 38q7 -4 11 2q6 -7 13 -4" fill="none" stroke="#456d87" strokeWidth="2"/>
    </>;
    case 'dunes':return <>
      <circle cx="88" cy="57" r="24" fill="#fff0be"/>
      <path d="M0 109L83 71L187 122L227 85V178H0Z" fill="#dfa56f"/>
      <path d="M0 131Q108 118 178 65L240 112V180H0Z" fill="#edbe85"/>
      <path d="M0 91Q131 107 176 156Q201 129 237 147V180H0Z" fill="#c7865b"/>
    </>;
    case 'glade':case 'cherry':return <>
      <path d="M0 151Q55 115 46 54L56 48L58 77Q83 72 102 35Q84 84 57 91L43 163M231 159L209 52L195 56L191 88L150 69L192 100L202 165" fill={scene==='cherry'?'#95625f':'#6f8052'}/>
      {series(24).map(i=><circle key={i} cx={i%2?17+i*17%82:149+i*19%80} cy={12+i*19%55}
        r={12+i%4*5} fill={(scene==='cherry'?['#df94a5','#efacb6','#ffd2d8']:['#60956a','#7dab66','#afcb81'])[i%3]}/>)}
      <path d="M-7 123Q120 178 249 107V180H0Z" fill={scene==='cherry'?'#dda1af':'#629567'} opacity=".7"/>
    </>;
    case 'bambooGrove':return <>{series(8).map(i=><g key={i} transform={`translate(${21+i*29} 170) rotate(${i%2?6:-5})`} opacity={i%3?.67:.39}>
      <path d="M0 0V-178" stroke="#58875a" strokeWidth="7"/>
      <path d="M-4 -48H4M-4 -105H4M-4 -152H4" stroke="#ced584" strokeWidth="3"/>
      <path d="M0 -106Q-6 -129 -29 -129Q-19 -113 0 -106Q12 -132 32 -118Q19 -116 0 -106M0 -48Q17 -69 29 -64Q16 -52 0 -48" fill="#396c51"/>
    </g>)}</>;
    case 'lanterns':return <>
      <path d="M8 13Q119 74 232 13" stroke="#4d3344" strokeWidth="2" fill="none"/>
      {[51,86,124,163,197].map((x,i)=><g key={x} transform={`translate(${x} ${i===0||i===4?31:41})`}>
        <path d="M0 0V47" stroke={sun} strokeWidth="2"/>
        <rect x="-11" width="22" y="9" height="30" rx="9" fill={i%2?'#e88c68':'#e55d4b'}/>
        <ellipse cy="24" rx="6" ry="12" fill="#ffbd67"/><path d="M-6 9H6M-6 40H6" stroke="#764549" strokeWidth="3"/>
      </g>)}
      <path d="M-2 109L34 86L48 101L111 68L138 113L214 81L238 106V182H0Z" fill="#4b3f61"/>
    </>;
    case 'meadow':return <><Clouds/>
      <path d="M0 89Q52 71 135 105Q196 73 240 87V180H0Z" fill="#9fbb6b"/>
      {series(46).map(i=><circle key={i} cx={17+i*67%213} cy={90+i*41%67} r={1.5+i%4} fill={['#ed9271',sun,'#ffeeed','#b482a4'][i%4]}/>)}
    </>;
    case 'waterfall':return <>
      <path d="M0 42L72 55L81 116H143L156 51L225 29L234 174H0Z" fill="#608d7a"/>
      <path d="M66 55H167L185 136L120 169L52 138Z" fill="#d7f3f1"/>
      <path d="M74 55L69 122M152 55L162 134M88 55L85 99M143 55L149 87" stroke="#8ad0d7" strokeWidth="7"/>
      <path d="M0 143Q120 114 240 139V180H0Z" fill="#408a94"/>
    </>;
    case 'city':return <>
      <circle cx="184" cy="45" r="17" fill="#ffe7cb"/>
      {series(10).map(i=><g key={i} transform={`translate(${i*24} ${47+i*41%55})`}>
        <rect width="25" height="130" fill={['#614e68','#47465f','#7e6076'][i%3]}/>
        {series(5).map(j=><rect key={j} x={5+(j+i)%2*10} y={7+j*12} width="6" height="7" rx="1" fill={sun} opacity={j%2?.52:.92}/>)}
      </g>)}
    </>;
  }
}

export function Background({scene,prefix}:{scene:Appearance['scene'];prefix:string}){
  if(!scene || scene==='clear')return null;
  const [top,bottom]=tints[scene];
  return <g>
    <defs>
      <linearGradient id={prefix+'sky'} x2="0" y2="1"><stop stopColor={top}/><stop offset="1" stopColor={bottom}/></linearGradient>
      <clipPath id={prefix+'window'}><path d="M15 115C2 73 41 16 101 9C176 -2 235 45 227 101C215 170 172 173 102 172C53 172 24 153 15 115Z"/></clipPath>
    </defs>
    <g clipPath={'url(#'+prefix+'window)'} opacity=".84">
      <rect width="240" height="180" fill={'url(#'+prefix+'sky)'}/><Land scene={scene}/>
    </g>
  </g>;
}

