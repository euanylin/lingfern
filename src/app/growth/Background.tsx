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
    <g data-air={low?'haze':'cloud'} data-phase={low?.53:0}>
    <path d="M17 68Q16 52 34 54C37 33 66 27 74 52Q99 48 98 66ZM138 54Q142 42 154 44C164 25 190 29 195 46Q212 42 224 57Z"/>
    <path d="M78 82H105M147 65H187M22 76H61" fill="none" stroke="#fff" strokeWidth="3"/>
    <path d="M26 64Q47 53 62 61Q71 66 93 62M148 52Q169 45 185 50L213 54" fill="none" opacity=".5" stroke="#c7dae3" strokeWidth="4"/>
    </g>
  </g>;
}
function Stars(){return <g fill="#fff3ce">
  {series(3).map(n=><g key={n} data-air="glint" data-phase={n*.34}>
    {series(9).map(i=><circle key={i} cx={20+((i+9*n)*47)%200} cy={15+((i+9*n)*37)%104} r={i%4?.92:1.74}/>)}
  </g>)}
  {[59,113,172].map((x,i)=><path key={x} transform={`translate(${x} ${i===1?20:42})`} d="M0 -6L1 0L5 1L1 2L0 8L-1 2L-5 1L-1 0Z"/>)}
</g>;}
// Stagger clusters, not individual particles. Each field keeps the
// same distribution while switching palettes and seeking through stages.
function Falling({kind}:{kind:'rain'|'snow'|'petal'|'dust'}){
  const count=kind==='rain'?12:kind==='snow'?10:5;
  return series(4).map(n=><g data-air={kind} data-phase={.12+n*.25} key={n}>
    {series(count).map(j=>{
      const i=n*count+j,x=23+(i*73+13*j)%194,y=14+(i*43+j*17)%137;
      if(kind==='rain')return <path key={i} d={`M${x} ${y}l-4 10`} stroke={frost} strokeWidth={n%2?1.1:1.9} opacity={n%2?.57:.89}/>;
      if(kind==='petal')return <path key={i} transform={`translate(${x} ${y}) rotate(${i*97})`}
        d="M-4 -2Q0 -5 4 -2L3 0L4 2Q-1 4 -4 -2Z" fill={i%3?'#fff4e8':'#e983a0'}/>;
      return <circle key={i} cx={x} cy={y} r={kind==='dust'?i%3?1.3:2:i%3?1.75:2.9} fill={kind==='dust'?sun:'#fff'}/>;
    })}
  </g>);
}

function Land({scene}:{scene:Sky}){
  switch(scene){
    case 'dawn':case 'sunset':return <>
      <circle data-air="light" cx={scene==='dawn'?173:65} cy={scene==='dawn'?53:81} r={scene==='dawn'?28:39} fill={sun} fillOpacity=".28"/>
      <circle cx={scene==='dawn'?173:65} cy={scene==='dawn'?53:81} r={scene==='dawn'?18:27} fill={sun}/>
      <path d="M0 123Q18 81 87 105Q144 111 224 77L247 184H0Z" fill={scene==='dawn'?'#dc9d66':'#9f6474'} opacity=".63"/>
      <path d="M0 89Q93 107 142 136Q190 103 240 119V180H0Z" fill={scene==='dawn'?'#9f9873':'#6b5471'} opacity=".77"/>
      <path d="M5 129Q32 98 90 119T217 120L239 178H0Z" fill="#442d52" opacity=".23"/>
      <path data-air="bird" d="M92 55q5 -5 10 -1q3 -5 8 -6M115 64q5 -5 8 -2q3 -4 8 -4" fill="none" opacity=".76" stroke="#77545e" strokeWidth="1.6"/>
      <path data-air="haze" d="M35 70H83M149 85H204M77 40H121" fill="none" stroke={sun} strokeWidth="3" opacity=".7"/>
    </>;
    case 'night':return <>
      <circle cx="179" cy="46" r="30" fill={sun} opacity=".085"/>
      <circle cx="179" cy="46" r="23" fill={sun} opacity=".12"/>
      <Stars/><path d="M184 27A21 21 0 1 0 200 64Q170 65 184 27" fill={sun}/><Pines y={137} color="#5d7297" scale={1.37}/><Pines y={152} color="#304767"/>
      <path d="M10 134Q83 148 120 140Q169 130 238 141V178H0Z" fill="#293951"/>
      <path data-air="haze" d="M15 132H76M64 141H97M175 127H222" stroke="#afc9df" strokeWidth="2" opacity=".43"/>
    </>;
    case 'cosmos':return <><path d="M-9 104Q94 17 233 6Q114 53 4 149" opacity=".56" fill="#ac93d0"/>
      <Stars/><circle cx="58" cy="64" r="17" fill="#cf946e"/>
      <path d="M49 52Q67 54 74 68Q71 84 48 78Q70 75 49 52Z" fill="#b34e5b"/>
      <path d="M44 57L65 51M57 79L70 74" stroke="#f7b37d" strokeWidth="2.25"/>
      <path stroke="#ffe5b9" d="M69 51C100 33 79 63 40 77Q20 82 41 65" fill="none" strokeWidth="3"/>
      <path d="M142 50L184 27M169 82L207 61" stroke="#f9dde5" strokeWidth="2"/></>;
    case 'aurora':return <><Stars/>
      <path data-air="aurora" d="M-5 39C101 111 121 -53 252 65C103 -20 103 139 3 84Z" fill="#65dbbf" fillOpacity=".62"/>
      <path data-air="aurora" data-phase=".46" d="M0 47C103 126 162 -12 245 57Q193 1 130 52Q44 80 0 47" fill="#bc9dda" fillOpacity=".75"/>
      <g data-air="aurora" data-phase=".25">
        <path d="M60 74Q104 93 158 32L201 23Q184 21 164 55L163 43Q147 71 120 81L124 66Q83 88 60 74" fill="#a6ffe3" opacity=".45"/>
        <path d="M49 68Q103 101 155 38T235 30" fill="none" stroke="#cdffe9" strokeWidth="1.5"/>
      </g>
      <path d="M0 144L46 80L85 127L139 98L172 134L204 78L240 112V175H0Z" fill="#34536d"/></>;
    case 'clouds':return <>
      <circle cx="108" cy="48" r="19" fill={sun}/>
      <Clouds/><Clouds low/>
      <path data-air="bird" d="M49 77q5 -8 12 -1q4 -8 12 -5M80 92q3 -5 8 -2q3 -6 8 -5" fill="none" stroke="#507486" strokeWidth="2"/>
    </>;
    case 'rainbow':return <>
      {['#de838e','#edb365','#f8dd88','#79b77c','#629aca','#a890ce'].map((color,i)=>
        <path key={color} d="M27 126C28 -4 212 -4 213 126" stroke={color} strokeWidth="8" fill="none" transform={`translate(0 ${i*7-10})`}/>)}
      <Clouds low/>
    </>;
    case 'drizzle':return <><Clouds/>
      <path d="M-10 92Q43 66 90 98T250 69L250 176H0Z" fill="#809aaa" opacity=".54"/>
      <Pines y={154} scale={.85} color="#809da1"/>
      <Falling kind="rain"/>
    </>;
    case 'forest':case 'snowfall':return <>
      <Pines y={92} color="#719698" scale={1.39}/><Pines y={139} color="#356961" scale={1.72}/>
      <path d="M0 116Q43 92 89 122T242 106L245 180H0Z" fill="#305e58" opacity=".45"/>
      <path d="M0 117Q60 95 124 136Q167 99 240 116V180H0Z" fill={scene==='forest'?'#4a8167':frost}/>
      {scene==='snowfall'?<>
        <path d="M10 135Q77 92 148 135Q173 105 243 120L239 152Q185 125 139 146Q47 131 4 146Z" fill="#b2cfde" opacity=".7"/>
        <Falling kind="snow"/>
      </>:<>
        <path data-air="haze" d="M65 8L86 11L42 138L22 133ZM99 12L111 11L57 147L47 144Z" fill="#fff8cc" opacity=".28"/>
        <Falling kind="dust"/>
      </>}
    </>;
    case 'mist':case 'lake':return <>
      <path d="M0 104L69 27L116 79L166 44L234 101V180H0Z" fill="#7c9d9d"/>
      <path d="M37 63L69 27L92 54L72 48L62 57L59 51M145 66L166 44L192 65L170 60L166 64L160 57" fill={frost}/>
      <path d="M69 29L88 89L48 111L30 76ZM166 46L183 97L210 102Z" fill="#36516b" opacity=".24"/>
      <path d="M0 80Q83 136 156 93L229 69V171H0Z" fill="#42777a" opacity=".77"/>
      {scene==='lake'?<><path d="M0 106H240V180H0Z" fill="#73b7c6"/><path data-air="wave" d="M30 112H78M60 120H107M153 123H213M147 140H192" stroke={frost} strokeWidth="3"/></>:<Clouds low/>}
    </>;
    case 'coast':return <>
      <circle data-air="light" cx="173" cy="41" r="22" fill={sun} fillOpacity=".37"/>
      <circle cx="173" cy="41" r="15" fill={sun}/>
      <path d="M0 85H240V174H0Z" fill="#379cbd"/>
      <path d="M0 108Q48 81 106 117T240 105V180H0Z" fill="#79cec8"/>
      <path data-air="wave" data-phase=".51" d="M44 96H81M14 103H34M139 91H186M174 102H211M155 111H187M32 116H49" stroke={frost} strokeWidth="1.85"/>
      <path d="M184 91L184 76L199 91Z" fill="#fff4da"/>
      <path d="M181 76L181 91H173Z" fill="#d67656"/>
      <path d="M170 93H202L198 97H176Z" fill="#835151"/>
      <path data-air="wave" d="M20 128Q83 101 149 139T238 104V177H0Z" fill="#efd098" stroke={frost} strokeWidth="6"/>
      <path data-air="bird" d="M39 62q8 -7 16 0q5 -9 14 -5M69 38q7 -4 11 2q6 -7 13 -4" fill="none" stroke="#456d87" strokeWidth="2"/>
    </>;
    case 'dunes':return <>
      <circle cx="88" cy="57" r="24" fill="#fff0be"/>
      <path d="M0 109L83 71L187 122L227 85V178H0Z" fill="#dfa56f"/>
      <path d="M0 131Q108 118 178 65L240 112V180H0Z" fill="#edbe85"/>
      <path d="M174 67Q164 96 125 118L148 128L199 100L222 104Z" fill="#c98255" opacity=".77"/>
      <path d="M44 112Q72 111 101 121M40 117Q68 116 103 128M163 124Q181 112 212 114" fill="none" stroke="#ffdc98" strokeWidth="2" opacity=".78"/>
      <path data-air="haze" d="M30 99L49 94M59 98L87 92M146 97L180 83M176 96L203 89" stroke="#fff4cf" strokeWidth="1.7" opacity=".75"/>
      <path d="M0 91Q131 107 176 156Q201 129 237 147V180H0Z" fill="#c7865b"/>
    </>;
    case 'glade':case 'cherry':return <>
      <path d="M0 151Q55 115 46 54L56 48L58 77Q83 72 102 35Q84 84 57 91L43 163M231 159L209 52L195 56L191 88L150 69L192 100L202 165" fill={scene==='cherry'?'#95625f':'#6f8052'}/>
      {series(24).map(i=><circle key={i} cx={i%2?17+i*17%82:149+i*19%80} cy={12+i*19%55}
        r={12+i%4*5} fill={(scene==='cherry'?['#df94a5','#efacb6','#ffd2d8']:['#60956a','#7dab66','#afcb81'])[i%3]}/>)}
      {series(8).map(i=><g key={i} fill={scene==='cherry'?'#fff0df':'#cadd78'} transform={`translate(${i%2?30+i*7:200-i*6} ${32+i*37%44}) rotate(${i*42})`}>
        <path d="M0 0Q-13 0 -8 -7Q-4 -7 0 0Q-6 -12 2 -10Q7 -8 0 0Q11 -7 11 -1Q8 5 0 0" opacity=".81"/>
        <circle r="1.95" fill="#f8c15e"/>
      </g>)}
      <Falling kind={scene==='cherry'?'petal':'dust'}/>
      <path d="M-7 123Q120 178 249 107V180H0Z" fill={scene==='cherry'?'#dda1af':'#629567'} opacity=".7"/>
    </>;
    case 'bambooGrove':return <>{series(8).map(i=><g key={i} transform={`translate(${21+i*29} 170) rotate(${i%2?6:-5})`} opacity={i%3?.67:.39}>
      <g data-air="grass" data-phase={i*.11}>
      <path d="M0 0V-178" stroke="#58875a" strokeWidth="7"/>
      <path d="M-2 -12V-176" stroke="#e0e9a2" strokeWidth="1.6"/>
      <path d="M-4 -48H4M-4 -105H4M-4 -152H4" stroke="#ced584" strokeWidth="3"/>
      <path d="M0 -106Q-6 -129 -29 -129Q-19 -113 0 -106Q12 -132 32 -118Q19 -116 0 -106M0 -48Q17 -69 29 -64Q16 -52 0 -48" fill="#396c51"/></g>
    </g>)}</>;
    case 'lanterns':return <>
      <path d="M8 13Q119 74 232 13" stroke="#4d3344" strokeWidth="2" fill="none"/>
      {[51,86,124,163,197].map((x,i)=><g key={x} transform={`translate(${x} ${i===0||i===4?31:41})`}>
        <g data-air="lantern" data-phase={i*.21}>
        <ellipse cy="23" rx="17" ry="21" fill={sun} opacity=".13"/>
        <path d="M0 0V47" stroke={sun} strokeWidth="2"/>
        <rect x="-11" width="22" y="9" height="30" rx="9" fill={i%2?'#e88c68':'#e55d4b'}/>
        <ellipse data-air="light" data-phase={i*.23} cy="24" rx="6" ry="12" fill="#ffbd67"/><path d="M-6 9H6M-6 40H6" stroke="#764549" strokeWidth="3"/>
        <path d="M-6 13V34M6 13V34M-1 42L-3 53M1 42L3 53" stroke="#f8c265" strokeWidth="1.3"/>
        </g>
      </g>)}
      <path d="M-2 109L34 86L48 101L111 68L138 113L214 81L238 106V182H0Z" fill="#4b3f61"/>
    </>;
    case 'meadow':return <><Clouds/>
      <path d="M0 95Q41 63 112 86T240 73L243 122H0Z" fill="#749c7e"/>
      <path d="M0 89Q52 71 135 105Q196 73 240 87V180H0Z" fill="#9fbb6b"/>
      <g data-air="glide">
      {series(46).map(i=><circle key={i} cx={17+i*67%213} cy={90+i*41%67} r={1.5+i%4} fill={['#ed9271',sun,'#ffeeed','#b482a4'][i%4]}/>)}</g>
    </>;
    case 'waterfall':return <>
      <path d="M0 42L72 55L81 116H143L156 51L225 29L234 174H0Z" fill="#608d7a"/>
      <path d="M0 71L40 63L67 74L57 83L62 89L29 78L26 103L2 99ZM168 62L197 40L191 52L230 42L218 68L184 69L175 96Z" fill="#397968"/>
      <path d="M66 55H167L185 136L120 169L52 138Z" fill="#d7f3f1"/>
      <path d="M74 55L69 122M152 55L162 134M88 55L85 99M143 55L149 87" stroke="#8ad0d7" strokeWidth="7"/>
      {[0,.48].map((phase,i)=><g key={i} data-air="waterfall" data-phase={phase}>
        <path d={i?'M99 74L96 91M124 78L126 115M159 96L163 115':'M74 89L70 118M140 73L144 94M86 100L82 111'} stroke="white" strokeWidth="3.2" opacity=".91"/>
      </g>)}
      <path d="M0 143Q120 114 240 139V180H0Z" fill="#408a94"/>
      <path d="M32 131Q47 92 68 131L48 137ZM172 132L178 117L195 121L207 131Z" fill="#567264"/>
      <path data-air="wave" d="M43 134Q60 119 76 129Q98 114 128 129Q155 115 183 134Q130 146 43 134Z" fill={frost} opacity=".76"/>
    </>;
    case 'city':return <>
      <circle cx="184" cy="45" r="17" fill="#ffe7cb"/>
      <path data-air="cloud" d="M29 44H71M39 38H93M103 20H142" stroke={sun} opacity=".38" strokeWidth="2"/>
      {series(10).map(i=><g key={i} transform={`translate(${i*24} ${47+i*41%55})`}>
        <path d="M6 0V-6H17V0" fill="#47465f"/>
        <rect width="25" height="130" fill={['#614e68','#47465f','#7e6076'][i%3]}/>
        <path d="M0 0H5V118H0Z" fill="#f6a796" opacity=".4"/>
        <g data-air="glint" data-phase={i*.31}>
        {series(5).map(j=><rect key={j} x={5+(j+i)%2*10} y={7+j*12} width="6" height="7" rx="1" fill={sun} opacity={j%2?.52:.92}/>)}</g>
      </g>)}
    </>;
  }
}

export function Background({scene,prefix}:{scene:Appearance['scene'];prefix:string}){
  if(!scene || scene==='clear')return null;
  const [top,bottom]=tints[scene];
  return <g data-scene={scene}>
    <defs>
      <linearGradient id={prefix+'sky'} x2="0" y2="1"><stop stopColor={top}/><stop offset="1" stopColor={bottom}/></linearGradient>
      <radialGradient id={prefix+'mist'} cx=".49" cy=".48" r=".57">
        <stop stopColor="#fffce5" stopOpacity=".44"/><stop offset=".62" stopColor="#fffada" stopOpacity=".17"/>
        <stop offset="1" stopColor="#fffae0" stopOpacity="0"/>
      </radialGradient>
      <clipPath id={prefix+'window'}><path d="M15 115C2 73 41 16 101 9C176 -2 235 45 227 101C215 170 172 173 102 172C53 172 24 153 15 115Z"/></clipPath>
    </defs>
    <g clipPath={'url(#'+prefix+'window)'} opacity=".84">
      <rect width="240" height="180" fill={'url(#'+prefix+'sky)'}/><Land scene={scene}/>
      <rect width="240" height="180" fill={'url(#'+prefix+'mist)'}/>
    </g>
  </g>;
}

