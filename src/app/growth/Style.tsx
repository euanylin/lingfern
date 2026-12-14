import { expressions, lineStyles, plantStyles, type Appearance } from '../../growth/appearance';
import type { Part, Work } from '../../growth/work';
import { rgb } from './color';

type Style=Exclude<Appearance['variant'],undefined|'alternate'>;

// A portable work can opt into expressions with an articulated iris. Avoid
// replacing freeform face paths, imported images and morphing geometry.
function eye(p:Part) {
  return !!p.pivot && p.motion?.some(m=>m.easing==='blink') && p.paths?.some(path=>path.fill==='$eye')
    && !p.motion.some(m=>m.bend) && !p.paths.some(path=>path.morph);
}
function radius(p:Part) {
  const left=Number(p.paths![0].d.match(/^M(-?[\d.]+)/)?.[1]);
  return Number.isFinite(left)?Math.max(4,Math.min(13,p.pivot![0]-left)):7;
}

// Children of an omitted legacy layer are also absent from the SVG.
export function layerParts(work:Work,alternate=false) {
  const visible=new Set<string>(),layer=alternate?'alternate':'standard';
  return work.parts.filter(p=>{
    if((p.variant && p.variant!==layer) || (p.parent && !visible.has(p.parent)))return false;
    visible.add(p.id);
    return true;
  });
}

export function stylesFor(work:Work) {
  const variants:Style[]=['standard'];
  const parts=layerParts(work);
  if(work.category==='plant')variants.push(...plantStyles);
  else if(parts.some(eye))variants.push(...expressions);
  if(parts.some(p=>p.paths?.some(path=>path.fill!=='none' && !path.stroke)))variants.push(...lineStyles);
  if(parts.some(p=>p.paths?.some(path=>path.fill.startsWith('$') || path.stroke?.startsWith('$'))))variants.push('inkWash');
  return variants;
}

export function expression(p:Part,style:Appearance['variant'],ink:string,iris:string,siblings:Part[]) {
  if(!style || !expressions.some(v=>v===style) || !eye(p))return;
  const [x,y]=p.pivot!,scale=radius(p)/8;
  if(style==='glasses' || style==='sunglasses' || style==='freckles')return;
  if(style==='wink' && siblings.find(eye)!==p)return;
  const transform=`translate(${x} ${y}) scale(${scale})`;
  if(style==='smile' || style==='dream' || style==='wink'){
    // The panda's eye patches and the lids share the ink channel. Give the
    // line a contrasting edge, including on recoloured and imported faces.
    const d=style==='smile'?'M-8 2Q0 -9 8 2':style==='wink'?'M-7 -5L6 1L-7 4':'M-8 -1Q0 6 8 -1';
    const [r,g,b]=rgb(ink);
    const edge=r*.299+g*.587+b*.114>150?'#102433':'#fffaf0';
    return <g transform={transform} fill="none">
      <path d={d} stroke={edge} strokeWidth="5.6" opacity=".86"/>
      <path d={d} stroke={ink} strokeWidth="3.3"/>
      <ellipse cy="7" rx="6" ry="2.6" fill="#e48677" opacity=".56"/>
    </g>;
  }
  return <g transform={transform}>
    {style==='heartEyes'?<>
      <path fill="#d85064" stroke="#9e344b" d="M0 8C-20 -4 -5 -14 0 -6C6 -15 20 -4 0 8Z"/>
      <path stroke="#ffded7" d="M-6 -3Q-6 -6 -3 -6" fill="none" strokeWidth="2"/>
    </>:<g transform={style==='brightEyes'?'scale(1.18)':''}>
      <ellipse rx="8.3" ry="8.9" fill={ink}/>
      <ellipse cy="2" rx="6.8" ry="6.2" fill={iris}/>
      {style==='starEyes'?<path d="M0 -7Q1 -1 6 0Q1 1 0 7Q-1 1 -6 0Q-1 -1 0 -7Z" fill="#ffefb5"/>:
        <><ellipse cy="-1" rx="5.2" ry="6.1" fill="#102433"/><circle cx="-3" cy="-4" r="2.7" fill="#fff"/>
          <circle cx="4" cy="4" r="1.4" fill="#fff9df"/></>}
      <circle cx="4" cy="-4.8" r="1.5" fill="#fff"/>
      {style==='tears' && <><path fill="#9bd9ed" d="M-7 3Q0 5 7 3Q6 9 0 9Q-8 9 -7 3Z"/>
        <path d="M5 6C0 14 11 15 5 6" fill="#8cc6dc" stroke="#d1f1fa"/></>}
      {style==='lashes' && <path d="M-7 -4L-10 -8M-3 -7L-4 -11M2 -7L4 -11M6 -4L10 -8" fill="none" stroke={ink} strokeWidth="2"/>}
    </g>}
  </g>;
}

// Frames and cheek markings follow the face, so blinks only move the eyelids.
export function faceDetail(siblings:Part[],style:Appearance['variant']){
  if(style!=='glasses' && style!=='sunglasses' && style!=='freckles')return null;
  const eyes=siblings.filter(eye);
  if(!eyes.length)return null;
  if(style==='freckles')return eyes.map(p=>{
    const [x,y]=p.pivot!;
    return <g key={p.id} transform={`translate(${x} ${y+radius(p)+4})`}>
      <ellipse rx="8" ry="4" fill="#e48a80" opacity=".62"/>
      <path stroke="#95544a" strokeWidth="2.4" d="M-4 0h.1M0 2h.1M4 -1h.1"/>
    </g>;
  });
  const sun=style==='sunglasses',frame=sun?'#332e39':'#915842';
  const [left,right]=[...eyes].sort((a,b)=>a.pivot![0]-b.pivot![0]);
  const [lx,ly]=left.pivot!, [rx,ry]=right?.pivot??left.pivot!;
  const maxRadius=right?(rx-lx)*.43:16;
  const lens=(p:Part)=>Math.min(radius(p)+4,maxRadius);
  const start=lx+lens(left), end=right?rx-lens(right):start;
  return <g fill="none" stroke={frame} strokeWidth="2">
    {eyes.length===2 && <path d={`M${start} ${ly}Q${(start+end)/2} ${(ly+ry)/2-5} ${end} ${ry}`}/>}
    {eyes.map(p=><g key={p.id} transform={`translate(${p.pivot!.join(' ')}) scale(${lens(p)/12})`}>
      {sun?<path d="M-12 -9Q-4 -12 12 -9Q12 12 0 11Q-14 11 -12 -9Z" fill="#39465d"/>:<circle r="12" fill="#bde4eb" fillOpacity=".16"/>}
      <path d="M-8 0L-3 -6M-4 1L0 -4" stroke="#fff" opacity=".71" strokeWidth="1.6"/>
    </g>)}
  </g>;
}

export function lineStyle(style:Appearance['variant']){
  if(style==='stitch')return {stroke:'#fff2d8',strokeWidth:1.55,strokeDasharray:'2.2 3.15'};
  if(style==='gilded')return {stroke:'#d69d38',strokeWidth:1.8};
  if(style==='outline')return {stroke:'#293842',strokeWidth:1.45};
}

// Reuse one animated group for small companion shoots. They share the same
// clock, with no duplicate part IDs, observers or requestAnimationFrame loops.
export function PlantStyle({id,style,base,potted}:{id:string;style:Appearance['variant'];base:number;potted:boolean}){
  if(style==='cluster')return <g opacity=".91">
    {[-1,1].map((s,i)=><use key={s} href={'#'+id} transform={`translate(${120+s*(potted?24:52)} ${base}) scale(${i?.49:-.51} ${i?.59:.72}) translate(-120 ${-base})`}/>)}
  </g>;
  if(style==='twins')return <use href={'#'+id} transform="translate(240 0) scale(-1 1)"/>;
  // The soil sits higher in a pot and on short, wide plants.
  const support=`translate(120 ${base}) scale(${Math.min(1,base/152)})`;
  if(style==='trellis')return <g transform={support}>
    <path d="M-50 -3L-65 -117M50 -3L65 -117M0 -3V-129M-72 -102H72M-66 -66H66M-61 -33H61" stroke="#bd8553" strokeWidth="5.7" fill="none"/>
    {[-1,1].map(s=><path key={s} d="M47 -29L59 -36M52 -62L64 -70M57 -98L69 -105" transform={`scale(${s} 1)`} stroke="#84603a" strokeWidth="3"/>)}
  </g>;
  if(style==='arch')return <g transform={support}>
    <path d="M-79 0V-62C-79 -155 79 -155 79 -62V0" fill="none" stroke="#819d68" strokeWidth="5"/>
    {Array.from({length:13},(_,i)=><g key={i} transform={`translate(0 -54) rotate(${i*15-90}) translate(0 -79)`}>
      <path d="M-2 0Q-13 -14 -17 -8Q-14 -1 -2 0M4 0Q11 10 15 6Q10 -1 4 0" fill="#58815f"/>
      {[0,90,180,270].map(n=><ellipse key={n} cy="-4.5" rx="4.2" ry="5.8" transform={`rotate(${n})`} fill={i%3?'#e1a0ad':'#f7d49a'}/>)}
      <circle r="3.1" fill="#bd8343"/>
    </g>)}
  </g>;
  if(style==='butterflies')return <g transform={support}>
    {[[67,-86,.93],[-58,-115,.73],[-77,-44,.56]].map(([x,y,k],i)=><g key={i} transform={`translate(${x} ${y}) rotate(${i%2?-28:19}) scale(${k})`}>
      {[-1,1].map(s=><g key={s} transform={`scale(${s} 1)`}>
        <path d="M0 1C10 -27 31 -13 12 1C23 11 5 18 0 1Z" stroke="#854d58" strokeWidth="1.4" fill={i?'#e5988c':'#edb64e'}/>
        <ellipse cx="11" cy="-6" rx="4.6" ry="3.8" fill="#ffebc3"/>
        <path d="M0 7V-3Q0 -9 5 -11" stroke="#563652" fill="none" strokeWidth="1.8"/>
      </g>)}
    </g>)}
  </g>;
  if(style==='ivy' || style==='sprouts')return <g transform={support}>
    {[-1,1].map(s=><g key={s} transform={`scale(${s} ${s===1?1:.78})`}>
      {style==='ivy'?<>
        <path d="M16 -2C130 -81 19 -58 66 -126" fill="none" stroke="#608858" strokeWidth="2.5"/>
        {[[28,-12],[53,-34],[64,-56],[54,-82],[52,-104],[66,-125]].map(([x,y],i)=>
          <g key={i} transform={`translate(${x} ${y}) rotate(${i%2?32:-41})`}>
            <path d="M0 0Q-15 1 -12 -12L-6 -10L0 -24L6 -10L13 -12Q14 0 0 0" fill={i%2?'#558961':'#82a862'}/>
            <path stroke="#d9e2a7" d="M0 0V-19M-8 -9L0 -4L8 -9" fill="none"/>
          </g>)}
      </>:<>
        {[0,1,2].map(i=><g key={i} transform={`translate(${10+i*6} 0) rotate(${18+18*i}) scale(${1-i*.14})`}>
          <path d="M0 0Q8 -41 0 -67" stroke="#608557" fill="none" strokeWidth="3"/>
          <path d="M4 -29Q-24 -42 -16 -61Q3 -61 4 -29M4 -44Q7 -69 27 -65Q23 -46 4 -44M2 -55Q-16 -81 1 -87Q14 -71 2 -55Z" fill={i%2?'#699a62':'#a3c26d'}/>
        </g>)}
      </>}
    </g>)}
  </g>;
  if(style==='bonsai')return <g transform={`translate(120 ${base})`}>
    <path d="M-65 -2Q-55 -21 -42 -13Q-28 -52 -11 -9Q9 -21 28 -11Q48 -27 62 -3Z" fill="#848f98"/>
    <path d="M-53 -9Q-40 -25 -32 -27L-27 -14Q-24 -8 -13 -7Z" fill="#afb7b0"/>
    <path d="M-56 -5Q-50 -19 -38 -13Q-22 -28 7 -7Q34 -22 49 -6Z" fill="#799752"/>
  </g>;
  if(style!=='bouquet')return null;
  return <g transform={`translate(120 ${base})`}>
    {[-1,1].map((s,i)=><g key={s} transform={`scale(${s} ${i?1:.82})`}>
      <path d="M13 0Q17 -24 65 -51M35 -28Q32 -51 47 -72M24 -14Q44 -26 73 -21" fill="none" stroke="#4e8467" strokeWidth="2"/>
      <path d="M42 -33Q53 -50 43 -55Q39 -49 42 -33M34 -20Q62 -9 67 -15Q57 -23 34 -20M24 -12Q18 -28 8 -33Q9 -16 24 -12" fill="#87ad70"/>
      {[[47,-72,.83],[65,-51,1],[73,-21,.73],[35,-45,.59]].map(([x,y,k],j)=><g key={j} transform={`translate(${x} ${y}) scale(${k})`}>
        {[0,72,144,216,288].map(angle=><ellipse key={angle} cy="-6" rx="4.2" ry="6.4" transform={`rotate(${angle})`} fill={j%2?'#df8892':'#efd4ad'}/>)}
        <circle r="4" fill="#c8873f"/><circle r="1.5" cx="-1" cy="-1" fill="#ffe499"/>
      </g>)}
    </g>)}
  </g>;
}
