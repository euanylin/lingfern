import type { Appearance } from '../../growth/appearance';

const brass='#d9a449',gold='#ffe39b',copper='#9f5b40',blue='#4779a7',cream='#fff2d9',white='#fff';
const sides=[-1,1];
function Rosette({paint,center=gold}:{paint:string;center?:string}){
  return <g>{[0,72,144,216,288].map(a=><ellipse key={a} cy="-5" rx="4.1" ry="5.8" fill={paint} transform={`rotate(${a})`}/>)}
    <circle r="3.6" fill={center}/><circle cx="-1" cy="-1" r="1.4" fill={white} opacity=".65"/></g>;
}

// All rims overlap the soil line at y=147. The outer silhouette and foot
// keep each vessel grounded on the same shelf when the species changes.
type Vessel=Exclude<Appearance['base'],'bare'|undefined>;
// Rim half-width, foot half-width, colour of the far lip.
const profiles:Record<Vessel,[number,number,string]>={
  bowl:[41,24,'#7095a6'],pot:[35,26,'#ae583b'],celadon:[28,19,'#536e68'],porcelain:[36,22,'#5d81ad'],
  planter:[49,47,'#a96b35'],basket:[43,33,'#bb884d'],glass:[32,24,'#81bac5'],rock:[45,42,'#626b72'],
  footed:[42,21,'#b7895f'],ceramic:[33,25,'#27525d'],bronzePot:[35,20,'#744a37'],fluted:[36,30,'#bd7984'],
  catPot:[27,24,'#c7824b'],barrel:[32,30,'#584737'],bag:[32,35,'#ac8454'],moonPot:[28,20,'#c58239'],
  terrarium:[31,32,'#978461'],teacup:[38,40,'#b77b78'],boat:[56,41,'#a46040'],
};
export function footWidth(base:Appearance['base']){
  return base && base!=='bare'?profiles[base][1]:0;
}

export function PotOpening({base}:{base:Appearance['base']}){
  if(!base || base==='bare')return null;
  const [width,,lip]=profiles[base],water=base==='glass'||base==='terrarium';
  return <g data-opening={base} transform={`translate(120 143) scale(${width/40} 1)`}>
    <ellipse rx="40" ry="7" fill={lip}/>
    <ellipse rx="37" ry="5.7" fill={water?'#78bec5':'#5d4135'}/>
    <path d="M-33 -1Q-22 -6 2 -4M27 -2L33 -1" fill="none" stroke={water?'#eafaf9':'#936a4b'} strokeWidth="1.9"/>
    {water?<path d="M-25 0L-10 -1M17 -1L23 0" fill="none" stroke={white} strokeWidth="1.5"/>:<>
      <path d="M-29 -1l4 -2m5 2l2 1m36 -3l4 1m5 1h2" stroke="#d0a06e" strokeWidth="2.3"/>
      <path d="M-22 -1q1 -6 6 -3q6 -4 10 1l-2 3M18 0q1 -7 10 -4l2 3" fill="#718247"/>
    </>}
  </g>;
}

export function Pot({base}: {base:Appearance['base']}) {
  if(!base || base==='bare')return null;
  return <g data-vessel={base}>
    <VesselBody base={base}/>
    <VesselDetail base={base}/>
  </g>;
}

function VesselDetail({base}:{base:Vessel}){
  const [width]=profiles[base];
  const gloss=<g transform={`translate(120 143) scale(${width/40} 1)`}>
    <path d="M-36 3Q-25 6 26 4Q5 10 -34 6Z" fill="#3c2631" opacity=".21"/>
    <path d="M-31 1Q-18 3 5 2M23 1L29 .5" fill="none" stroke={white} strokeWidth="1.65" opacity=".71"/>
  </g>;
  switch(base){
    case 'bowl':return <>{gloss}
      <path d="M85 152Q90 169 125 174Q153 170 157 151Q126 176 85 152Z" fill="#42576d"/>
      <path d="M96 156Q114 164 146 156M105 164Q119 170 138 164" fill="none" stroke="#d6ecda" strokeWidth="1.65"/>
    </>;
    case 'pot':return <>{gloss}
      <path d="M127 174Q142 164 141 151L151 150L144 172Z" fill="#a3553c"/>
      <path d="M98 160Q119 166 142 160M102 167L109 168M112 169H121" stroke="#ffc491" strokeWidth="1.75" fill="none"/>
      <path d="M101 151L105 172L99 170L94 151Z" fill="#ffc08a" opacity=".66"/>
    </>;
    case 'celadon':return <>{gloss}
      <path d="M98 167Q112 173 140 168M108 151L112 160L118 165L120 155L125 164L135 155" fill="none" stroke="#c2e8cb" strokeWidth="1.55"/>
      <path d="M91 151Q108 146 146 149" stroke="#346861" strokeWidth="1.65" fill="none"/>
    </>;
    case 'porcelain':return <>{gloss}
      <path d="M148 146Q145 165 131 171L141 171Q151 166 154 146Z" fill="#466f9e" opacity=".23"/>
      <path d="M106 156L110 152L113 154M127 154L130 152L134 156M101 166L111 168" stroke={blue} fill="none" strokeWidth="1.55"/>
    </>;
    case 'planter':case 'barrel':return <>
      <path d="M105 151L104 161Q110 156 106 153M129 154Q133 146 134 163M117 149L117 162M143 153L142 160" stroke="#f4c487" strokeWidth="1.4" fill="none"/>
      {[0,1].map(i=><g key={i} transform={`translate(${120+(i?1:-1)*(base==='barrel'?24:39)} 166)`}>
        <circle r="2.6" fill="#533c32"/><circle r="1.5" fill="#ffd5a2" cy="-.6"/>
      </g>)}
      <path d={base==='barrel'?'M95 145Q120 149 145 145':'M77 142H162'} stroke="#ffe6b2" strokeWidth="1.5" fill="none"/>
    </>;
    case 'basket':return <path d="M79 146H161M85 155Q122 164 154 155M90 164Q119 174 150 164" fill="none" stroke="#81462d" strokeWidth="1.5" strokeDasharray="4 5"/>;
    case 'glass':return <>
      <path d="M102 145Q111 151 106 165L116 160M118 146L122 158L119 169M135 144L130 158L134 162" stroke="#d9f5cc" strokeWidth="1.5" fill="none"/>
      <path d="M95 155Q111 153 122 156M104 170Q130 174 143 166M146 147L149 154" fill="none" stroke="#efffff" strokeWidth="2.3"/>
      <circle cx="111" cy="163" r="2.3" fill="#e1f8ff"/>
    </>;
    case 'rock':return <>
      <path d="M92 154L105 169L121 150L136 161L148 152L126 173H101Z" fill="#65737e"/>
      <path d="M71 151Q74 141 86 145Q90 139 101 144L97 151L89 148L88 153ZM142 148Q145 141 154 145Q167 139 172 149L158 146L154 151Z" fill="#69854c"/>
      <path d="M78 145L85 146M149 145L154 146M162 144L165 145" stroke="#b7cc71" strokeWidth="2.4"/>
    </>;
    case 'footed':return <>{gloss}
      <path d="M95 151Q119 164 145 151M114 163H126M108 173H131" stroke="#f9ce86" strokeWidth="2" fill="none"/>
      <path d="M110 166L120 162L129 166L120 171Z" fill="#955334"/>
    </>;
    case 'ceramic':return <>{gloss}
      {[100,120,140].map(x=><path key={x} transform={`translate(${x} 155)`} d="M0 -4L4 0L0 3L-4 0Z" fill="#214755" stroke={gold}/>)}
    </>;
    case 'bronzePot':return <>{gloss}
      <path d="M92 150Q119 154 149 150M98 165Q119 174 143 165" fill="none" stroke="#744836" strokeWidth="2"/>
      <path d="M113 157L120 153L127 157L120 166Z" fill="#457467" stroke={gold} strokeWidth="1.45"/>
      <path d="M117 158L120 156L119 161Z" fill={cream}/>
    </>;
    case 'fluted':return <>{[-3,-2,-1,0,1,2,3].map(i=>
      <path key={i} d="M-4 0L-3 16M2 21L3 17" stroke="#ffe7ca" strokeWidth="1.75" transform={`translate(${120+i*11} ${149-Math.abs(i)*1.5}) rotate(${i*8})`}/>)}</>;
    case 'catPot':return <>
      <path d="M103 146L109 153L110 146L116 147L120 156L124 147L130 146L131 153L137 146M86 151L96 154L86 155M154 151L144 154L154 155" fill="#b66a49"/>
      <path d="M100 163H105M135 163H140" stroke="#cd6855" strokeWidth="3"/>
    </>;
    case 'bag':return <>
      <path d="M89 160Q77 177 114 172H141Q163 171 151 156" fill="none" stroke="#fff0b7" strokeDasharray="3 3" strokeWidth="2.1"/>
      <path d="M100 144L104 149M140 144L136 149M103 157L98 167M135 157L143 169" stroke="#967044" strokeWidth="1.5"/>
    </>;
    case 'moonPot':return <>
      <path d="M67 134Q88 168 120 168Q159 169 176 138Q162 172 120 173Q84 171 67 134Z" fill="#aa643a"/>
      <path d="M91 153L92 157L97 158L92 159L91 163L89 159L85 158L90 157ZM148 150L150 154L154 155L150 156L148 160L147 156L143 155L147 154Z" fill={cream}/>
    </>;
    case 'terrarium':return <>
      <path d="M85 164L95 151L99 159L107 150L116 169L133 158L143 151L152 166Z" fill="#50886e"/>
      <path d="M89 150L106 148L101 158L90 160ZM126 146L143 149L135 158Z" fill="#f7ffdf" opacity=".73"/>
      <path d="M79 158L114 171M158 151L145 169" stroke={white} strokeWidth="1.5"/>
    </>;
    case 'teacup':return <>{gloss}
      <path d="M95 149Q87 158 106 165M142 150L135 164M82 174L103 175" stroke={cream} strokeWidth="2" fill="none"/>
      <path d="M106 162Q92 156 104 155L110 162M131 160L143 152Q141 161 131 160Z" fill="#77916e"/>
    </>;
    case 'boat':return <>
      <path d="M68 148Q119 162 174 147M82 162Q120 174 157 163M96 165L99 157M124 168L125 160M151 164L151 158" fill="none" stroke="#773c2d" strokeWidth="1.75"/>
      {[80,106,133,161].map((x,i)=><circle key={x} cx={x} cy={i===0||i===3?149:152} r="2.3" fill={gold} stroke="#84442d"/>)}
    </>;
  }
}

function VesselBody({base}:{base:Vessel}) {
  switch(base){
    case 'bowl':return <g>
      <path d="M79 145Q84 174 120 174Q156 174 161 145Z" fill="#6e899b"/>
      <path d="M83 151Q110 158 141 152Q99 173 83 151" fill="#90a9b5"/>
      <rect x="77" y="142" rx="4" width="86" height="9" fill="#a2c0c6"/>
      <path d="M87 145H110" stroke={white} strokeWidth="2" opacity=".5"/>
    </g>;
    case 'pot':return <g>
      <path d="M88 145L96 172Q119 178 144 172L152 145Z" fill="#cb8058"/>
      <path d="M89 150Q117 157 150 149L147 157Q127 163 93 157Z" fill={copper}/>
      <rect x="84" y="142" rx="4" width="72" height="9" fill="#e09e71"/>
      <path d="M95 145H119" stroke={white} strokeWidth="2" opacity=".5"/>
    </g>;
    case 'celadon':return <g>
      <path d="M92 143Q98 148 89 155Q80 163 101 171L102 175H138L139 171Q160 163 151 155Q142 148 148 143Z" fill="#79b5a1"/>
      <path d="M96 151Q128 156 145 147Q161 164 137 171H103Q141 168 133 154Z" fill="#498981"/>
      <path d="M92 144H148M104 173H136" stroke="#b2debc" strokeWidth="4"/>
      <path d="M104 151Q94 156 98 163" stroke={white} strokeWidth="4" opacity=".55" fill="none"/>
    </g>;
    case 'porcelain':return <g>
      <path d="M84 144Q87 165 99 172L140 173Q153 168 156 144Z" fill="#eef3ec" stroke={blue}/>
      <path d="M83 144H157M99 173H141" stroke={blue} strokeWidth="4"/>
      <path d="M87 149H153M96 167Q120 171 144 167" fill="none" stroke={blue} strokeWidth="1.3"/>
      {[99,120,141].map((x,i)=><g key={x} transform={`translate(${x} ${i===1?159:157}) scale(${i===1?.86:.56})`}><Rosette paint={blue} center={cream}/></g>)}
      <path d="M107 164Q104 153 99 158Q100 165 107 164M133 164Q136 153 141 158Q140 165 133 164" fill={blue}/>
    </g>;
    case 'planter':case 'barrel': {
      const box=base==='planter';
      return <g>
        <path d={box?'M69 143H171L167 172H73Z':'M88 143Q81 155 89 173Q120 179 151 173Q159 155 152 143Z'} fill="#ad7045"/>
        {Array.from({length:box?8:5},(_,i)=><path key={i} d={`M${(box?78:97)+12*i} 146v24m3 -20q-3 7 0 11`} fill="none" stroke="#754c3e" strokeWidth="1.6"/>)}
        <path d={box?'M70 144H170M75 169H165':'M89 146Q120 151 151 146M88 165Q120 171 152 165'} fill="none" stroke={box?'#dea064':'#59636a'} strokeWidth={box?6:5}/>
        {sides.map(side=><circle key={side} cx={120+side*(box?41:25)} cy="147" r="1.6" fill="#ffdb9c"/>)}
      </g>;
    }
    case 'basket':return <g>
      <path d="M77 144L86 168Q117 181 154 168L163 144Z" fill="#cd9159"/>
      <path d="M85 152Q120 158 155 152M87 158Q120 165 153 158M90 165Q120 172 150 165" fill="none" stroke="#ffe4a1" strokeWidth="3.4"/>
      {Array.from({length:8},(_,i)=><path key={i} d={`M${86+9.7*i} 148l${(3.5-i)*1.3} 20`} fill="none" stroke="#a8714c" strokeWidth="2.4" strokeDasharray="5 3"/>)}
      <rect x="75" y="141" width="90" height="8" rx="4" fill="#e7b775" stroke="#a86c42" strokeWidth="2" strokeDasharray="4 4"/>
    </g>;
    case 'glass':return <g>
      <path d="M88 144Q74 157 96 172Q120 178 144 172Q166 157 152 144Z" fill="#a6d9e4" fillOpacity=".62" stroke="#79b0c6" strokeWidth="2"/>
      <path d="M85 157Q97 152 119 156Q143 159 155 153Q152 172 120 173Q90 172 85 157" fill="#64afc2" opacity=".75"/>
      <path d="M88 144H152M93 151Q88 158 98 165" fill="none" stroke="#effffe" strokeWidth="3"/>
      <circle cx="138" cy="163" r="2" fill={white}/><circle cx="143" cy="158" r="1.5" fill={white}/>
    </g>;
    case 'rock':return <g>
      <path d="M60 152L69 143L107 140L145 144L166 141L180 152L166 169L148 174H84L70 169Z" fill="#848f94"/>
      <path d="M60 152L84 150L101 172L76 171ZM147 152L180 152L166 169L148 174L123 173Z" fill="#606d75"/>
      <path d="M60 152L69 143L107 140L145 144L166 141L180 152L119 149L92 155Z" fill="#b3bab7"/>
      <path d="M88 158l5 3m26 -5l-6 2m45 2l4 -3" stroke="#e1ddc4" strokeWidth="2"/>
    </g>;
    case 'footed':return <g>
      <path d="M77 143H163Q157 159 129 163Q124 168 141 171V175H99V171Q116 167 111 163Q83 160 77 143" fill="#cca577"/>
      <path d="M76 145H164M102 172H138" stroke="#eed3a1" strokeWidth="5"/>
      <path d="M86 150Q123 163 155 149Q148 164 120 165Q95 162 86 150" fill="#996646"/>
    </g>;
    case 'ceramic':return <g>
      <path d="M86 142H154L150 167Q147 178 99 174Q89 173 86 142Z" fill="#dc8256"/>
      <path d="M88 146H152M93 166Q120 172 147 166" fill="none" stroke="#3c7076" strokeWidth="6"/>
      <path d="M91 153L100 161L110 153L120 162L130 153L140 161L149 153" fill="none" stroke={cream} strokeWidth="3"/>
    </g>;
    case 'bronzePot':return <g>
      <path d="M90 153Q69 137 75 156Q79 166 95 162M150 153Q171 137 165 156Q161 166 145 162" stroke="#a56e47" strokeWidth="4" fill="none"/>
      <path d="M85 143H155Q154 177 120 175Q86 177 85 143" fill="#a77054"/>
      <path d="M92 150Q96 174 128 171L139 149" fill="#d7925e"/>
      <path d="M84 144H156M100 153L106 165" stroke="#f3c58f" strokeWidth="4"/>
    </g>;
    case 'fluted':return <g>
      {[-3,-2,-1,0,1,2,3].map(i=><path key={i} d="M-7 0C-13 -9 13 -9 7 0L5 22Q0 29 -5 22Z" fill={i%2?'#ce8390':'#f1adb0'} transform={`translate(${120+i*11} ${145+4-Math.abs(i)*1.5}) rotate(${i*8})`}/>)}
    </g>;
    case 'catPot':return <g>
      <path d="M86 139L99 146H141L154 139V157Q154 178 120 175Q86 178 86 157Z" fill="#edad76"/>
      <path d="M89 145L96 149H89ZM151 145L144 149H151Z" fill="#cd7667"/>
      <ellipse cx="120" cy="165" rx="17" ry="9" fill={cream}/>
      <path d="M98 157Q103 162 108 157M132 157Q137 162 142 157M115 165Q118 168 120 164Q122 168 125 165M97 163L89 161M97 167H90M143 163L151 161M143 167H150" fill="none" stroke="#693e36" strokeWidth="2"/>
      <path d="M116 161H124L120 165Z" fill="#9e4e51"/>
    </g>;
    case 'bag':return <g>
      <path d="M84 144Q120 136 156 144L148 152Q171 176 139 175H101Q69 176 92 152Z" fill="#d2b587"/>
      <path d="M88 150Q121 154 152 150M96 156L92 166M144 156L149 167" fill="none" stroke="#987651" strokeWidth="3"/>
      <path d="M120 153Q104 144 107 155Q109 159 120 153Q133 142 133 152Q132 157 120 153L114 168M120 153L128 164" fill="none" stroke="#9d5142" strokeWidth="2.6"/>
    </g>;
    case 'moonPot':return <g>
      <path d="M63 120C66 173 162 186 180 128Q151 154 139 144H95Q75 149 63 120Z" fill="#e1af54"/>
      <path d="M70 132Q109 176 171 139Q130 185 70 132" fill="#ffdc87"/>
      <path d="M101 173H141" stroke="#b97c42" strokeWidth="5"/>
      <path d="M125 148l2 6l5 2l-5 2l-2 6l-2 -6l-6 -2l6 -2Z" fill="#fff1c1"/>
    </g>;
    case 'terrarium':return <g stroke="#b28a53" strokeWidth="1.7">
      <path d="M70 154L90 141H150L170 154L151 173H89Z" fill="#84c9b8" fillOpacity=".6"/>
      <path d="M70 154L102 156L120 142L139 156L170 154M102 156L110 173M139 156L130 173" stroke="#ccaa64" fill="none"/>
      <path d="M83 160L105 170L139 170L159 159Z" fill="#669f93" stroke="none"/>
    </g>;
    case 'teacup':return <g>
      <path d="M151 148C178 132 175 167 146 161" stroke="#bc8d8d" fill="none" strokeWidth="5"/>
      <path d="M82 143H158Q155 173 121 173Q87 173 82 143Z" fill="#efc8bd"/>
      <path d="M80 144H160M78 172Q119 177 162 172" stroke="#c08478" strokeWidth="4" fill="none"/>
      <g transform="translate(120 158) scale(.8)"><Rosette paint="#c96879"/></g>
    </g>;
    case 'boat':return <g>
      <path d="M48 137Q120 151 192 137L164 167Q125 181 76 167Z" fill="#ad6645"/>
      <path d="M49 138Q120 152 191 138M64 151Q120 165 176 151" fill="none" stroke="#eeb374" strokeWidth="4"/>
      <path d="M81 169Q120 178 159 169" stroke="#564a50" strokeWidth="4" fill="none"/>
    </g>;
    default:return null;
  }
}


type Item=Appearance['accessory'];
export function Pendant({item}:{item:Item}) {
  switch(item) {
    case 'star':return <g><path d="M0 -4L2 2L9 3L4 7L5 13L0 10L-5 13L-4 7L-9 3L-2 2Z" fill="#f6bd50" stroke="#a0663b"/>
      <path d="M0 -3L0 6L-7 4L-2 3ZM0 6L5 12L0 10Z" fill={cream}/><circle cy="6" r="1.9" fill="#c87c32"/></g>;
    case 'bell':return <>
      <circle r="3" stroke="#97532d" fill={gold}/><circle cy="7" r="8.5"  fill="#f6bd50" stroke="#9a5934"/>
      <path d="M-8 5Q0 3 8 5M0 12V15" stroke="#925733" strokeWidth="2" fill="none"/>
      <path d="M5 1Q11 11 1 14Q8 13 8 7Z" fill="#9c5537"/>
      <path d="M-7 6Q0 5 7 6" fill="none" stroke={cream} strokeWidth="1.2"/>
      <circle cy="10" r="2.6" fill="#734236"/><circle cx="-3" cy="1" r="1.5" fill={gold}/>
    </>;
    case 'camellia':return <g transform="translate(0 3)"><path d="M0 4Q-17 5 -17 -8Q-7 -8 0 4M0 1Q18 -9 18 6Q10 10 0 1" fill="#438465"/>
      <Rosette paint="#c94c61"/><g transform="scale(.64) rotate(36)"><Rosette paint="#ff997e"/></g></g>;
    case 'pendant':return <g stroke={brass} strokeWidth="1.5"><path d="M0 -3L9 5L0 16L-9 5Z" fill="#407da2"/>
      <path d="M0 -3L4 5L0 16L-4 5Z" fill="#8be2df"/>
      <path d="M0 -2L-3 5H-7Z" fill={white} stroke="none"/><path d="M0 15L8 5H4Z" fill="#344074" stroke="none"/></g>;
    case 'leafPin':return <g transform="rotate(-22)"><path d="M-9 9Q-12 -7 11 -6Q12 9 -9 9" fill="#80b675" stroke="#416f57"/>
      <path d="M-12 11L7 -3M-4 5L-4 -1M0 2H6" stroke="#f8e7a9" strokeWidth="1.7" fill="none"/></g>;
    case 'key':return <g transform="rotate(24)" fill="none">
      <path d="M-1 8V20H6V16H3V15H5V12H2V8Z" fill={brass} stroke="#854426"/>
      <circle cy="3" r="5.1" stroke="#94562d" strokeWidth="4"/>
      <circle cy="3" r="5" stroke={gold} strokeWidth="2.3"/>
      <path d="M-4 2Q-2 -2 1 -1M0 9V17" stroke={white} strokeWidth="1.3"/>
      <circle cy="3" r="1.75" fill={blue}/></g>;
    case 'clover':return <g transform="translate(0 3) rotate(24)">
      <path d="M0 0L2 13" stroke="#3c7153" strokeWidth="2"/>
      {[0,90,180,270].map(a=><path key={a} d="M0 0C-12 -7 -3 -14 0 -9C3 -14 12 -7 0 0" transform={`rotate(${a})`} fill={a%180?'#60af6f':'#408463'}/>)}
      <circle r="2.8" fill={gold}/></g>;
    case 'heart':return <>
      <path d="M0 15C-21 0 -6 -8 0 0C6 -8 21 0 0 15" fill="#d45569" stroke="#aa4256"/>
      <path d="M-7 3Q-7 0 -5 0" fill="none" stroke="#ffd5cd" strokeWidth="2.5"/>
    </>;
    case 'moon':return <g><path d="M6 -4A10 10 0 1 0 10 10Q-3 11 6 -4Z" fill="#ffcf6e" stroke="#b7863c"/>
      <path d="M7 -4L8 0L12 1L8 2L7 6L6 2L2 1L6 0Z" fill="#f6a63c"/>
      <path d="M-2 1Q-6 5 -3 9" fill="none" stroke={white} strokeWidth="1.6"/></g>;
    case 'medal':return <>
      <path d="M-11 -5H-3L3 7L-4 11M11 -5H3L-3 7L4 11" fill="#c25750"/>
      <circle cy="10" r="8" fill="#88492d" stroke="#784429"/>
      <circle cy="9" r="7.4" fill={brass} stroke={gold} strokeWidth="1.8"/>
      <circle cy="9" r="5.7" stroke="#b66e32" fill="none" strokeDasharray=".5 2.3"/>
      <path d="M-2 8L0 5V12M-2 12H2" fill="none" stroke={cream} strokeWidth="2"/>
    </>;
    case 'ribbonKnot':return <>
      <path d="M0 -3Q-4 9 6 5Q17 -2 4 -2Q-6 1 0 9Q-5 14 0 18Q5 14 0 9C13 -11 -23 0 -6 5Q2 8 0 -3" stroke="#bf3e38" strokeWidth="3.3" fill="none"/>
      <circle cy="6" r="2.6" fill={gold}/>
    </>;
    case 'orange':return <>
      <circle cy="7" r="9" fill="#ed9137" stroke="#bf652c"/><path d="M0 0Q-10 -1 -8 -8Q-1 -8 0 0M0 0Q7 -9 13 -4Q9 2 0 0" fill="#589551"/>
      <path stroke="#ffe3a4" strokeWidth="2.1" d="M-5 5l1 -2"/>
    </>;
    case 'featherPin':return <g transform="rotate(25)">
      <path fill="#578fc3" stroke="#244877" d="M-4 15Q-10 3 4 -11L8 -3L4 -1L8 1Q7 7 3 10L0 10L1 12L-4 15Z"/>
      <path d="M-5 12Q-7 1 4 -10L2 -2L0 -4L0 1Z" fill="#9ce0e6"/>
      <path d="M-7 18Q-2 9 3 -5M-2 10L4 7M0 5L-3 2" fill="none" stroke={cream} strokeWidth="1.4"/>
      <circle cx="-5" cy="14" r="2.15" stroke="#9e522b" fill={gold}/></g>;
    default:return null;
  }
}

function Collar({item}:{item:Item}){
  if(item==='scarf')return <>
    <path d="M-19 -7Q0 -1 19 -7L17 2Q0 9 -18 1Z" fill="#bd5c48"/>
    <path d="M8 0Q22 2 24 18Q11 16 8 0" fill="#d97c61"/><path d="M19 10L14 12M-14 -2Q-7 1 -4 0" fill="none" stroke="#ffe1a9" strokeWidth="2"/>
  </>;
  if(item==='bow')return <>
    <path d="M-4 3L-16 16L-10 14L-8 18L0 4L9 18L10 13L17 15L4 1" fill="#a63c4a"/>
    <path d="M0 0C-22 -20 -24 19 0 5C24 19 22 -20 0 0Z" fill="#e0646a" stroke="#913c4a"/>
    <path d="M-16 -4Q-11 -3 -8 1L-14 3L-7 6L-4 1ZM16 -4Q11 -3 8 1L14 3L7 6L4 1Z" fill="#a33b56"/>
    <path d="M-12 0L-4 2M12 0L4 2" stroke="#ffc2b0" strokeWidth="2"/><circle cy="2" r="4.7" fill="#f8b07e" stroke="#a23f4c" strokeWidth="1.25"/><circle cy="1" cx="-1" r="1.55" fill={cream}/>
  </>;
  if(item==='bandana')return <>
    <path d="M-21 -6Q3 1 21 -5L1 17Z" fill="#3b7089"/>
    <path d="M-16 -3L1 13L15 0" stroke="#bddbd4" fill="none" strokeWidth="2"/>
    <path d="M-12 -1L-7 0L-8 4ZM12 0L7 0L8 4Z" fill="#91c8d4"/>
    <path d="M0 1L4 4L0 8L-4 4Z" fill={cream}/>
  </>;
  if(item==='tie')return <>
    <path d="M-15 -4L0 4L16 -5L8 6L0 3L-7 6Z" fill={cream}/>
    <path d="M-5 0H5L2 6L5 16L0 21L-5 16L-2 6Z" fill="#314d7a"/>
    <path d="M-2 11L2 8M-3 17L3 13" stroke="#f1ad66" strokeWidth="2"/>
  </>;
  if(item==='pearls'||item==='beads')return <>
    {Array.from({length:9},(_,i)=><g key={i} transform={`translate(${(i-4)*4.7} ${4-(i-4)**2*.53})`}>
      <circle r={i===4?4.3:3} fill={item==='pearls'?cream:['#d26444','#5d9293','#eab549'][i%3]} stroke="#926244" strokeWidth=".85"/>
      <circle cx="-1" cy="-1" r="1.1" fill={white}/>
    </g>)}
  </>;
  return <>
    <path d="M-18 -5Q0 5 18 -5" fill="none" stroke={brass} strokeWidth="2.6"/>
    <Pendant item={item}/>
  </>;
}

export function Accessory({item,x,y,scale=1}:{item:Item;x:number;y:number;scale?:number}){
  if(!item || item==='none')return null;
  return <g transform={`translate(${x} ${y}) scale(${scale})`}><Collar item={item}/></g>;
}

