import type { Appearance } from '../../growth/appearance';
import { Background } from './Background';
import { Seasons, Waterline } from './Seasons';

type SettingProps = { look: Appearance; plant: boolean; aerial: boolean; subject?:string; prefix: string; floor:number; phase?:number };
export function Setting({ look, plant, aerial, subject, prefix, floor, phase }: SettingProps) {
  const woodland=plant && ['bambooGrove','forest','glade','meadow'].includes(look.scene??'');
  return <>
    <g opacity={woodland?.56:1}><Background scene={look.scene} prefix={prefix}/></g>
    {phase!==undefined && <Seasons phase={phase} look={look} plant={plant} prefix={prefix} aerial={aerial} subject={subject}/>}
    <g transform={'translate(0 '+floor+')'}>
      <Ground item={look.ground} rain={look.scene==='drizzle'}/>
    </g>
  </>;
}

type GroundKind = Appearance['ground'];
function Border({item,right=false}:{item:GroundKind;right?:boolean}) {
  const phase=right?.63:.08;
  switch(item){
    case 'stones':return <g fill="#818d97">
      <path d="M20 168Q32 148 45 168ZM44 169Q53 146 66 169Z"/>
      <path d="M25 163Q30 156 37 164L29 167ZM48 164L57 155L61 161Z" fill="#b6bfb9"/>
      <path d="M14 169L51 168M56 170L65 169" stroke="#46576a" strokeWidth="2.6"/>
      <ellipse cx="71" cy="170" rx="6" ry="3"/><path d="M28 162L34 160M51 162L56 159" stroke="#d7ddd9" strokeWidth="2"/>
    </g>;
    case 'grass':return <>{(right?[24,45,59,71]:[33,53,67]).map((x,i)=><g key={x} transform={`translate(${x} 169) scale(${.62+i%2*.38})`}>
      <g data-air="grass" data-phase={phase+i*.13}>
      <path d="M0 0Q-6 -2 -10 -14Q-3 -10 0 -3Q-4 -20 3 -23Q4 -8 2 -5Q7 -16 13 -14L3 0Z" fill="#72a675"/>
      <path d="M-4 -8L1 -1L2 -16M4 -4L8 -11" fill="none" stroke="#478364" strokeWidth="1.5"/>
      <circle cx="3" cy="-19" r="2.5" fill="#d19a53"/></g></g>)}</>;
    case 'moss':return <>
      <path d="M16 169Q15 156 31 158Q44 139 59 156Q79 152 88 169Z" fill="#628655"/>
      <path d="M23 161Q42 149 57 156Q71 151 79 162Q59 155 47 165Q37 158 23 161" fill="#a2bb64"/>
      <g transform="translate(43 156)"><g data-air="grass" data-phase={phase}>
        <path stroke="#6b7352" strokeWidth="2" d="M-5 0l-5 -13M4 0l4 -19"/>
        <circle cx="-10" cy="-13" r="3" fill="#edc35e"/><circle cx="8" cy="-19" r="3" fill="#df9362"/>
      </g></g>
      <path d="M32 164L38 161M48 163L50 160M57 163L60 160M66 165L71 163" stroke="#d1d973" strokeWidth="2"/>
    </>;
    case 'petals':case 'autumn':return <>{(right?[23,32,46,61,80,112]:[20,37,52,65,84,93,104]).map((x,i)=>
      <g key={x} transform={`translate(${x} ${158+(i*11+(right?4:0))%12}) rotate(${(i*49)%84-54})`}>
        <g data-air="glide" data-phase={phase+i*.21}>
        {item==='petals'?<path d="M-6 0Q0 -9 7 -4L5 -1L9 1Q3 7 -6 0" fill={i%2?'#f5b6b7':'#d886a3'}/>:
          <><path d="M-10 0Q-4 -10 12 -4Q5 7 -10 0" fill={i%2?'#db8143':'#ddb442'}/>
          <path d="M-12 2L6 -3" stroke="#aa6543"/></>}</g>
      </g>)}</>;
    case 'cloverPatch':return <>{[30,47,62].map((x,i)=>
      <g key={x} transform={`translate(${x} ${151+i*9%10}) rotate(${i*21-25})`}>
        <g data-air="grass" data-phase={phase+i*.12}>
        <path d="M0 0V15" stroke="#669459" strokeWidth="2"/>
        {[0,120,240].map(angle=><path key={angle} d="M0 0C-12 -9 -4 -14 0 -10C5 -14 11 -8 0 0" transform={`rotate(${angle})`} fill={i===2?'#478967':'#75a755'}/>)}
        <path d="M0 0L0 -8M0 0L-7 4M0 0L7 4" fill="none" stroke="#bbd174" strokeWidth="1.3"/></g>
      </g>)}</>;
    case 'mushrooms':return <>{[35,57].map((x,i)=>
      <g key={x} transform={`translate(${x} 169) scale(${i?.7:1}) rotate(${i?12:-9})`}>
        <path d="M-4 -13Q-11 5 6 0L3 -13Z" fill="#f4d69b" stroke="#b08358"/>
        <path d="M-13 -10Q0 -40 14 -10Q1 -6 -13 -10Z" fill={i?'#eea053':'#bf5b4e'}/>
        <path d="M-10 -12Q-10 -19 -3 -20L-7 -13Z" fill="#ffa686"/>
        <path data-air="dust" data-phase={phase+i*.38} stroke="#f1c363" strokeWidth="2.6" d="M-9 -27h.1M4 -33h.1M13 -21h.1"/>
        <path stroke="#fff0cb"  strokeWidth="4" d="M-5 -14h.1M1 -19h.1M6 -12h.1"/>
      </g>)}</>;
    case 'daisies':return <>{[29,45,59,76].map((x,i)=>
      <g key={x} transform={`translate(${x} ${143+i*11%17})`}>
        <path stroke="#619572" strokeWidth="2" d={`M0 0L3 ${26-i*11%17}`}/>
        <g data-air="glide" data-phase={phase+.18*i}>
        {[0,60,120,180,240,300].map(n=><ellipse key={n} cy="-5.5" rx="2.6" ry="5.2" transform={`rotate(${n})`} fill="#fff8dc" stroke="#c6a773" strokeWidth=".5"/>)}
        <circle r="4.5" fill="#eda735"/></g>
      </g>)}</>;
    case 'crystals':return <>{[29,47,68].map((x,i)=>
      <g key={x} transform={`translate(${x} 169) rotate(${i*16-16}) scale(${i===1?1:.64})`}>
        <path d="M-10 0L-11 -26L0 -39L10 -24L10 0Z" fill={i?'#80b7c2':'#9691cc'}/>
        <path data-air="glint" data-phase={phase+i*.27} d="M3 -33L4 -27L10 -26L4 -25L3 -19L2 -25L-4 -26L2 -27Z" fill="white"/>
        <path d="M-11 -26L0 -39L2 -21L10 -24L10 0L3 0L2 -21Z" fill="#e0edff" opacity=".65"/>
      </g>)}</>;
  }
}

function Floor({item}:{item:GroundKind}){
  switch(item){
    case 'water':case 'pond':return <>
      <ellipse cx="120" cy="166" rx="106" ry="10" fill="#6db4bd" opacity=".52"/>
      <path d="M27 163Q54 159 78 162M127 172H167M182 167H209" stroke="#397989" strokeWidth="1.8" opacity=".47" fill="none"/>
      <path data-air="wave" d="M29 165Q37 171 86 171M166 172Q220 170 207 165M31 159H60M153 159H199" fill="none" stroke="#a9e8e5" strokeWidth="2.2"/>
      {item==='pond' && <g data-air="pond">{[32,61,196].map(x=><path key={x} d="M0 0L14 -6C-32 -13 -29 12 10 7Q23 5 19 0Z"
        transform={`translate(${x} ${x===61?167:160})`} fill="#54926e"/>)}
        <path d="M31 161Q19 160 16 150L27 155L30 141L36 154L45 149Q43 162 31 161" fill="#ee94a1"/></g>}
    </>;
    case 'cloudBank':case 'snow':return <>
      <path d="M14 168Q20 156 35 158Q44 135 60 157Q110 149 152 155Q166 144 191 158Q212 141 225 168Q130 183 14 168" fill="#b1cfe3"/>
      <path d="M16 166Q26 154 36 159Q44 138 61 157Q101 150 150 156Q178 147 195 157Q214 144 224 166Q118 173 16 166" fill="#edf8ff"/>
      {item==='snow'&&<path data-air="glint" d="M58 149L60 155L66 157L60 158L58 165L56 158L50 157L56 155ZM188 141L189 147L195 149L189 150L188 155L186 150L181 149L186 147Z" fill="#89b7ce"/>}
      {item==='cloudBank' && <path data-air="cloud"  d="M18 163C17 128 45 139 45 149Q65 126 86 158M152 158Q159 139 178 146Q184 115 215 142Q224 150 219 165" fill="#e2eff5" stroke="#9fc5df" strokeWidth="2"/>}
    </>;
    case 'beach':return <>
      <path d="M13 168Q73 142 219 161L226 169Q113 183 13 168" fill="#e8c584"/>
      <path data-air="wave" d="M56 169Q69 172 85 169T145 169T195 167" stroke="#fff4cf" strokeWidth="2.7" fill="none"/>
      <path d="M31 168L22 157Q29 141 46 156L37 168Z" fill="#efaa8a" stroke="#b66b5c"/>
      <path d="M27 157L33 165L32 154M38 155L35 165" stroke="#fff0d7" strokeWidth="2" fill="none"/>
      <path d="M192 165L184 156L195 158L201 147L202 159L214 161L203 165L201 173L195 166L186 169Z" fill="#d97853"/>
    </>;
    case 'path':return <>{[13,55,97,139,181].map((x,i)=><g key={x} transform={`translate(${x} ${158+i%2*3})`}>
      <path d="M0 8L7 1L32 0L41 7L34 14H5Z" stroke="#899597" strokeWidth="2" fill={i%2?'#b2b9b4':'#c6c1b3'}/>
      <path d="M3 8L9 3L25 2M30 10L35 8" fill="none" stroke="#e4e2c9" strokeWidth="1.6"/>
      <path d="M14 9L18 7L23 11" fill="none" stroke="#918979" strokeWidth="1.2"/>
    </g>)}</>;
    case 'deck':return <>
      <path d="M35 154H204L230 170L223 176H16L10 170Z" fill="#976748"/>
      <path d="M35 154H204L230 170H10Z" fill="#d09b66"/>
      <path d="M65 165Q77 157 89 164M112 159Q97 164 89 164M155 160L174 159M175 164H202M47 157L63 158" stroke="#aa6942" fill="none" strokeWidth="1.35"/>
      <path d="M43 165H59M109 165H139M194 160H203" stroke="#f6c98e" strokeWidth="1.65"/>
      <path d="M52 155L35 169M88 155L79 170M120 155V170M148 155L157 169M186 155L204 169" stroke="#ac754e" strokeWidth="2.4"/>
    </>;
    case 'blanket':return <>
      <path d="M27 151H209L227 174H13Z" fill="#bc6a67"/>
      <path d="M30 158L41 169M52 156L63 169M176 154L188 171M198 154L215 173" stroke="#924249" strokeWidth="4"/>
      <path d="M32 155H208M25 168H216" stroke="#f5c48b" strokeWidth="2.4"/>
      <path d="M12 176H228" stroke="#c88f5e" strokeDasharray="2 4" strokeWidth="4"/>
      {[38,65,92,119,146,173,200].map(x=><path key={x} transform={`translate(${x} 161)`} d="M-7 0L0 -4L7 0L0 4Z" fill="#ffe3bb"/>)}
    </>;
    case 'bricks':return <>{[0,1].flatMap(i=>Array.from({length:6},(_,j)=>
      <g key={i+'-'+j} transform={`translate(${16+i*8+j*34} ${155+i*10})`}>
        <rect width="32" height="9" rx="2" fill={(i+j)%2?'#c9846b':'#a46354'}/>
        <path d="M2 2H19M23 2H26" fill="none" stroke="#f2c091" strokeWidth="1.4" opacity=".73"/>
        <path d="M2 8H29L31 5" fill="none" stroke="#773f38" strokeWidth="1.6" opacity=".69"/>
      </g>))}</>;
  }
}

export function Ground({item,rain,sample}:{item:GroundKind;rain?:boolean;sample?:boolean}){
  if(item==='none')return null;
  return <g data-ground={item??'shadow'}>
    <Floor item={item}/>
    {item && item!=='shadow' && <>
      <Border item={item}/>
      <g transform="translate(240 169) scale(-.85 .83) translate(-4 -169)"><Border item={item} right/></g>
    </>}
    {sample && <path d="M70 168Q99 159 164 166Q182 172 129 173Q81 174 70 168Z" fill="#100f15" opacity=".22"/>}
    {rain && (item==='water'||item==='pond') && [[55,164,.17],[176,167,.54],[93,171,.84]].map(([x,y,phase])=>
      <g key={x} transform={`translate(${x} ${y})`} fill="none" stroke="#efffff">
        <path data-air="drop" data-phase={phase} opacity="0" d="M0 0L3 -7" strokeWidth="1.9"/>
        <ellipse data-air="ring" data-phase={phase} opacity="0" rx="13" ry="3" strokeWidth="2.1"/>
      </g>)}
  </g>;
}

// Only the shallow front edge overlaps feet. Raised bodies and vessels
// stay unobscured; the selected sky is always behind the silhouette.
export function NearGround({item,floor,phase,effects}:{item:GroundKind;floor:number;phase?:number;effects:number}){
  const water=item==='pond'||item==='water';
  const leaves=item==='grass'||item==='daisies'||item==='moss'||item==='cloverPatch';
  if(!water && !leaves && item!=='snow' && item!=='beach')return null;
  return <g transform={'translate(0 '+floor+')'} data-front={item}>
    {water && <>
      {phase!==undefined && <g opacity={effects}><Waterline phase={phase}/></g>}
      <path data-air="pond" d="M37 170Q48 173 63 171M170 170Q185 175 209 168" fill="none" stroke="#d3fbf0" strokeWidth="1.8"/>
    </>}
    {leaves && [26,54,204].map((x,i)=><g key={x} transform={`translate(${x} 171) scale(${i===1?.65:1})`}>
      <path data-air="grass" data-phase={i*.32} d="M-1 0Q-5 -8 -12 -9L-4 -1L-6 -6L0 -2Q0 -11 5 -15L3 -4L13 -11L5 0Z" fill={i===1?'#97b766':'#558464'}/>
    </g>)}
    {item==='snow'&&<path d="M48 170Q62 161 77 169L91 172L43 172ZM150 171Q175 164 188 170L195 172H150Z" fill="#f3fbff"/>}
    {item==='beach'&&<path d="M63 169l4 1M74 165h1M85 171h6M152 168h3M163 172h1M174 168h4" stroke="#ad764b" strokeWidth="2.5"/>}
  </g>;
}
