import type { Appearance } from '../../growth/appearance';
import type { Growth } from '../../growth/progress';
import { Background } from './Background';

type SettingProps = { look: Appearance; plant: boolean; prefix: string; floor:number };
export function Setting({ look, plant, prefix, floor }: SettingProps) {
  return <>
    <Background scene={look.scene} prefix={prefix}/>
    <g transform={'translate(0 '+floor+')'}><Ground plant={plant} item={look.ground}/></g>
  </>;
}

type GroundKind = Appearance['ground'];
function Border({item}:{item:GroundKind}) {
  switch(item){
    case 'stones':return <g fill="#818d97">
      <path d="M20 168Q32 148 45 168ZM44 169Q53 146 66 169Z"/>
      <ellipse cx="71" cy="170" rx="6" ry="3"/><path d="M28 162L34 160M51 162L56 159" stroke="#d7ddd9" strokeWidth="2"/>
    </g>;
    case 'grass':return <>{[33,53,67].map((x,i)=><g key={x} transform={`translate(${x} 169) scale(${.62+i%2*.38})`}>
      <path d="M0 0Q-6 -2 -10 -14Q-3 -10 0 -3Q-4 -20 3 -23Q4 -8 2 -5Q7 -16 13 -14L3 0Z" fill="#72a675"/>
      <circle cx="3" cy="-19" r="2.5" fill="#d19a53"/></g>)}</>;
    case 'moss':return <>
      <path d="M16 169Q15 156 31 158Q44 139 59 156Q79 152 88 169Z" fill="#628655"/>
      <path d="M23 161Q42 149 57 156Q71 151 79 162Q59 155 47 165Q37 158 23 161" fill="#a2bb64"/>
      <path stroke="#6b7352" strokeWidth="2" d="M38 156l-5 -13M47 156l4 -19"/>
      <circle cx="33" cy="143" r="3" fill="#edc35e"/><circle cx="51" cy="137" r="3" fill="#df9362"/>
    </>;
    case 'petals':case 'autumn':return <>{[20,37,52,65,84,93,104].map((x,i)=>
      <g key={x} transform={`translate(${x} ${160+i*11%14}) rotate(${(i*49)%84-54})`}>
        {item==='petals'?<path d="M-6 0Q0 -9 7 -4L5 -1L9 1Q3 7 -6 0" fill={i%2?'#f5b6b7':'#d886a3'}/>:
          <><path d="M-10 0Q-4 -10 12 -4Q5 7 -10 0" fill={i%2?'#db8143':'#ddb442'}/>
          <path d="M-12 2L6 -3" stroke="#aa6543"/></>}
      </g>)}</>;
    case 'cloverPatch':return <>{[30,47,62].map((x,i)=>
      <g key={x} transform={`translate(${x} ${153+i*9%16}) rotate(${i*21-25})`}>
        <path d="M0 0V15" stroke="#669459" strokeWidth="2"/>
        {[0,120,240].map(angle=><path key={angle} d="M0 0C-12 -9 -4 -14 0 -10C5 -14 11 -8 0 0" transform={`rotate(${angle})`} fill={i===2?'#478967':'#75a755'}/>)}
      </g>)}</>;
    case 'mushrooms':return <>{[35,57].map((x,i)=>
      <g key={x} transform={`translate(${x} 169) scale(${i?.7:1}) rotate(${i?12:-9})`}>
        <path d="M-4 -13Q-11 5 6 0L3 -13Z" fill="#f4d69b" stroke="#b08358"/>
        <path d="M-13 -10Q0 -40 14 -10Q1 -6 -13 -10Z" fill={i?'#eea053':'#bf5b4e'}/>
        <path stroke="#fff0cb" strokeWidth="4" d="M-5 -14h.1M1 -19h.1M6 -12h.1"/>
      </g>)}</>;
    case 'daisies':return <>{[29,45,59,76].map((x,i)=>
      <g key={x} transform={`translate(${x} ${143+i*11%17})`}>
        <path stroke="#619572" strokeWidth="2" d={`M0 0L3 ${26-i*11%17}`}/>
        {[0,60,120,180,240,300].map(n=><ellipse key={n} cy="-5.5" rx="2.6" ry="5.2" transform={`rotate(${n})`} fill="#fff8dc" stroke="#c6a773" strokeWidth=".5"/>)}
        <circle r="4.5" fill="#eda735"/>
      </g>)}</>;
    case 'crystals':return <>{[29,47,68].map((x,i)=>
      <g key={x} transform={`translate(${x} 169) rotate(${i*16-16}) scale(${i===1?1:.64})`}>
        <path d="M-10 0L-11 -26L0 -39L10 -24L10 0Z" fill={i?'#80b7c2':'#9691cc'}/>
        <path d="M-11 -26L0 -39L2 -21L10 -24L10 0L3 0L2 -21Z" fill="#e0edff" opacity=".65"/>
      </g>)}</>;
  }
}

function Floor({item}:{item:GroundKind}){
  switch(item){
    case 'water':case 'pond':return <>
      <ellipse cx="120" cy="166" rx="106" ry="10" fill="#6db4bd" opacity=".52"/>
      <path d="M29 165Q37 171 86 171M166 172Q220 170 207 165M31 159H60M153 159H199" fill="none" stroke="#a9e8e5" strokeWidth="2.2"/>
      {item==='pond' && <>{[32,61,196].map(x=><path key={x} d="M0 0L14 -6C-32 -13 -29 12 10 7Q23 5 19 0Z"
        transform={`translate(${x} ${x===61?167:160})`} fill="#54926e"/>)}
        <path d="M31 161Q19 160 16 150L27 155L30 141L36 154L45 149Q43 162 31 161" fill="#ee94a1"/></>}
    </>;
    case 'cloudBank':case 'snow':return <>
      <path d="M14 168Q20 156 35 158Q44 135 60 157Q110 149 152 155Q166 144 191 158Q212 141 225 168Q130 183 14 168" fill="#b1cfe3"/>
      <path d="M16 166Q26 154 36 159Q44 138 61 157Q101 150 150 156Q178 147 195 157Q214 144 224 166Q118 173 16 166" fill="#edf8ff"/>
      {item==='cloudBank' && <path d="M18 163C17 128 45 139 45 149Q65 126 86 158M152 158Q159 139 178 146Q184 115 215 142Q224 150 219 165" fill="#e2eff5" stroke="#9fc5df" strokeWidth="2"/>}
    </>;
    case 'beach':return <>
      <path d="M13 168Q73 142 219 161L226 169Q113 183 13 168" fill="#e8c584"/>
      <path d="M31 168L22 157Q29 141 46 156L37 168Z" fill="#efaa8a" stroke="#b66b5c"/>
      <path d="M27 157L33 165L32 154M38 155L35 165" stroke="#fff0d7" strokeWidth="2" fill="none"/>
      <path d="M192 165L184 156L195 158L201 147L202 159L214 161L203 165L201 173L195 166L186 169Z" fill="#d97853"/>
    </>;
    case 'path':return <>{[13,55,97,139,181].map((x,i)=><path key={x} transform={`translate(${x} ${158+i%2*3})`} d="M0 8L7 1L32 0L41 7L34 14H5Z" stroke="#899597" strokeWidth="2" fill={i%2?'#b2b9b4':'#c6c1b3'}/>)}</>;
    case 'deck':return <>
      <path d="M35 154H204L230 170L223 176H16L10 170Z" fill="#976748"/>
      <path d="M35 154H204L230 170H10Z" fill="#d09b66"/>
      <path d="M52 155L35 169M88 155L79 170M120 155V170M148 155L157 169M186 155L204 169" stroke="#ac754e" strokeWidth="2.4"/>
    </>;
    case 'blanket':return <>
      <path d="M27 151H209L227 174H13Z" fill="#bc6a67"/>
      <path d="M32 155H208M25 168H216" stroke="#f5c48b" strokeWidth="2.4"/>
      <path d="M12 176H228" stroke="#c88f5e" strokeDasharray="2 4" strokeWidth="4"/>
      {[38,65,92,119,146,173,200].map(x=><path key={x} transform={`translate(${x} 161)`} d="M-7 0L0 -4L7 0L0 4Z" fill="#ffe3bb"/>)}
    </>;
    case 'bricks':return <>{[0,1].flatMap(i=>Array.from({length:6},(_,j)=>
      <rect key={i+'-'+j} x={16+i*8+j*34} y={155+i*10} width="32" height="9" rx="2" fill={(i+j)%2?'#c9846b':'#a46354'}/>))}</>;
  }
}

export function Ground({item,plant}:{item:GroundKind;plant:boolean}){
  if(item==='none')return null;
  return <>
    <Floor item={item}/>
    <ellipse cx="120" cy="169" rx={plant?54:76} ry="6" fill="currentColor" opacity=".13"/>
    {item && item!=='shadow' && <><Border item={item}/><g transform="translate(240 0) scale(-1 1)"><Border item={item}/></g></>}
  </>;
}

// Crossfade at the end of each season so a fractional preview and a real
// lesson cross the same boundary without replanting the row of flowers.
const seasons=['#ed9797','#87b982','#e6a145','#a9cde9'];
export function Seasons({plant,state}: {plant:boolean;state:Growth}) {
  if(state.time<=1)return null;
  const elapsed=state.season+state.fraction;
  const index=Math.max(0,state.season-1)%seasons.length;
  const alpha=state.season?Math.max(0,(state.fraction-.65)/.35):0;
  const next=(index+1)%seasons.length;
  const color=alpha?`color-mix(in srgb,${seasons[index]},${seasons[next]} ${alpha*100}%)`:seasons[index];
  const frost=(index===3?1-alpha:next===3?alpha:0);
  return <g fill={color}>
    {[-1,1].map(s=><g key={s} transform={`translate(${120+s*(plant?61:76)} 168) scale(${s} 1)`}>
      {Array.from({length:4},(_,i)=>{
        const scale=Math.min(1,Math.max(0,elapsed-i));
        if(!scale)return null;
        const petals=4+i;
        return <g key={i} transform={`translate(${i*8} ${i%2*-3}) scale(${scale})`}>
          <path d="M0 0Q2 -9 9 -9Q6 1 0 0M0 0Q-6 -5 -3 -12Q2 -8 0 0" fill="currentColor" opacity=".62"/>
          <g transform={`translate(0 ${-8-i%2*3}) rotate(${elapsed*12+i*34}) scale(${.74+Math.sin((elapsed-i)*1.5)*.17})`}>
            {Array.from({length:petals},(_,k)=><ellipse key={k} cy="-3" ry="3.7" rx={2.2-.85*frost} transform={`rotate(${360*k/petals})`}/>)}
            <circle r="2" fill="#fff1ba"/>
          </g>
        </g>;
      })}
    </g>)}
  </g>;
}

