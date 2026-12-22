import type { Appearance } from '../../growth/appearance';
import { isBuiltin, type Builtin } from '../../growth/catalogue';
import { jointChain, project, still, type Clock } from '../../growth/motion';
import type { Work } from '../../growth/work';
import { footWidth } from './Decorations';
import { supportScale, type Placement } from './placement';

// Each contact is a segment on a painted sole in JOINT coordinates. The
// ground plane is in the work's untransformed coordinates (near or far).
type Sole=[joint:string,x:number,y:number,radius:number,plane:number];
const hooves:Sole[]=[['leg-0',-10,49.4,7,162.4],['leg-1',3,49.4,7,162.4],['leg-2',-10,49.4,8,166.4],['leg-3',3,49.4,8,166.4]];
const equine:Sole[]=[['leg-0',-9,62.4,7,162.4],['leg-1',5,62.4,7,162.4],['leg-2',-9,62.4,7,166.4],['leg-3',5,62.4,8,166.4]];
const supports:Partial<Record<Builtin,Sole[]>>={
  dragon:[['leg-0',-7,48,12,162],['leg-1',-7,48,12,162],['leg-2',-7,48,13,167],['leg-3',-7,48,13,167]],
  wyvern:[['leg-0',-11,51,14,162],['leg-1',-11,53,14,167]],
  deer:hooves,unicorn:equine,pegasus:equine,
  griffin:[['leg-0',-16,50,13,163],['leg-1',0,49,12,162],['leg-2',-16,50,13,167],['leg-3',0,49,12,166]],
  cat:[['legs',142,163,21,163],['step',88,166,10,166],['paw',118,166,10,166]],
  dog:[['body',151,164,25,164],['reach',88,166,11,166],['front',120,166,11,166]],
  fox:[['tail',153,166,26,166],['foreleg',79,165,10,165],['near-paw',108,166,10,166]],
  rabbit:[['haunch',130,165,24,165],['toes',85,164,10,164]],
  squirrel:[['haunch',128,165,24,165],['toes',85,164,10,164]],
  panda:[['body',120,165,33,165],['paw-0',1,12.5,13,164],['paw-1',1,12.5,13,164]],
  penguin:[['foot-0',3,7.3,13,169],['foot-1',3,7.3,13,169]],
  wolf:[['far-paws',99,162,10,162],['far-paws',133,162,10,162],['coat',74,166,11,166],['coat',163,166,11,166]],
  hedgehog:[['far-feet',111,162,11,162],['far-feet',183,162,11,162],['feet',84,166,11,166],['feet',154,166,11,166]],
  otter:[['body',94,166,13,166],['body',139,166,13,166],['tail',143,164.5,9,164.5]],
  cerberus:[['body',120,159,45,159],['left',23,62.7,17,166.7],['right',23,62.7,17,166.7]],
  jackalope:[['haunch',139,166,26,166],['body',95,162,10,162],['foreleg',63,166,11,166]],
  kyubi:[['body',120,164,29,164],['body',104,166,10,166],['body',136,166,10,166],
    ['brush-0',183,163,20,163],['brush-1',183,163,20,163]],
};
const roots:Partial<Record<Builtin,number>>={
  'boston-fern':11,harefoot:19,staghorn:22,bamboo:12,lotus:20,echeveria:35,cactus:17,wisteria:10,
  pine:12,oak:17,maple:14,ginkgo:11,
};

// A spreading rhizome or a new plantlet has separate contact areas. They
// inherit their own joint's expansion, including within a mirrored pair.
const runners:Partial<Record<Builtin,Array<[string,number,number,number]>>>={
  bamboo:[['shoot',0,0,12],...Array.from({length:5},(_,i):[string,number,number,number]=>['cane-'+i,0,0,6]),
    ['spear-0',0,0,10],['spear-1',0,0,10],['spear-2',0,0,10]],
  lotus:[['pad-3',89,151,37],['pad-4',160,149,42]],
  oak:[['husk',105,165,15]],
  harefoot:[['rhizome',86,164,13],['rhizome',119,164,12],['rhizome',155,164,12],
    ['tip-west',57,164,9],['tip-east',176,165,9]],
  echeveria:[['offset-0',0,0,20]],
};
type Spot={x:number;y:number;rx:number;ry:number;strength:number};
const spot=(x:number,y:number,rx:number,ry:number,strength:number):Spot=>({x,y,rx,ry,strength});
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const smooth=(n:number)=>n*n*(3-2*n);
const fmt=(n:number)=>+n.toFixed(3);
const transform=(s:Spot)=>`translate(${fmt(s.x)} ${fmt(s.y)}) scale(${fmt(s.rx)} ${fmt(s.ry)})`;

export function contactPlan(work:Work,look:Appearance,view:Placement){
  const {size,base,floor,side,pot,design}=view;
  const id=work.id,water=look.ground==='pond'||look.ground==='water';
  const level=168+floor;
  const fixed=(spots:Spot[])=>({moves:false,water,draw:()=>spots});
  if(look.ground==='none')return fixed([]);
  if(pot){
    const r=footWidth(look.base);
    // Include the painted bottom edge of the saucers and the bowed barrel.
    const y=look.base==='planter'?172:look.base==='terrarium'?173:look.base==='barrel'||look.base==='teacup'?176:
      look.base==='bowl'||look.base==='rock'?174:175;
    return fixed([spot(120,y-1,r+13,5,.21),spot(120,y,r*1.07,2.5,.57)]);
  }
  if(!isBuiltin(id))return fixed([spot(120,level,43,5,.2)]);
  if(view.plant){
    const bases=design==='twins'?[[120-side,.58],[120+side,-.58]]:
      design==='cluster'?[[68,-.51],[120,1],[172,.49]]:
      design==='sprouts'?[[78,-.46],[120,1],[162,.38]]:[[120,design==='breeze'?.76:1]];
    const parts=new Map(work.parts.map(p=>[p.id,p]));
    const spread=(runners[id]??[]).filter(([name])=>{
      const joint=parts.get(name);
      return joint && (!joint.variant || joint.variant===design);
    }).map(([name,u,v,radius])=>({chain:jointChain(parts,name),u,v,radius}));
    const pads=id==='lotus';
    return {moves:pads,water,draw:(clock:Clock)=>bases.flatMap(([x,s])=>{
      const k=Math.abs(s),young=design==='sprouts' && k<1;
      const frame=young?still(0):clock,age=frame.time;
      const r=(roots[id]??10)*size*k*(.46+.54*clamp(age)+.15*clamp(age-1));
      const width=design==='bonsai'?54:id==='harefoot'?52:id==='bamboo'?32:20;
      const spots=[spot(x,base,Math.min(70*k,r+(.46+.54*clamp(age))*width*k),4.65*k,.25)];
      if(!spread.length||id==='echeveria'||id==='oak')spots.push(spot(x,base,r+2,2.4*k,.54));
      for(const {chain,u,v,radius} of spread){
        const p=project(chain,pads?frame:still(age),u,v,radius);
        const tilt=design==='breeze'?-.16:design==='twins'?Math.sign(s)*.1:0;
        spots.push(spot(x+(s*(p.x-120)+tilt*(p.y-(pads?158:165)))*size,base,Math.abs(p.dx)*size*k+1.5,
          (pads?3.95:2.3)*k,p.opacity*(pads?.34:.47)));
      }
      if(design==='arch'||design==='trellis'||design==='ivy'||design==='bouquet'){
        const k=supportScale(design,base,false,age);
        const post=(design==='arch'?79:design==='trellis'?50:design==='ivy'?16:13)*k;
        for(const side of [-1,1])spots.push(spot(x+side*post,base,8*k,2.2*k,.43));
      }
      return spots;
    })};
  }
  // A perch receives the talons directly. Airborne animals never stamp the
  // ground. A travelling shadow gets wider and softer with altitude.
  const parts=new Map(work.parts.map(part=>[part.id,part]));
  const soles=(supports[id]??[]).map(([joint,x,y,r,h])=>({chain:jointChain(parts,joint),x,y,r,h}));
  if(!soles.length){
    const perch=id==='owl';
    const chain=jointChain(parts,perch?'perch':id==='long'?'coil':'flight');
    return {moves:true,water:false,draw:(clock:Clock)=>{
      const p=project(chain,clock,120,perch?166:94,perch?67:52);
      const elevation=perch?0:clamp((135-p.y)/70);
      return [spot(120+(p.x-view.cx)*size,perch?view.cy+(p.y-view.baseline)*size:level,
        Math.min(65,Math.abs(p.dx)*size+9),perch?4:5+elevation*2,perch?.23:.21-elevation*.11)];
    }};
  }
  // Keep the broad shadow under the resting stance at this age. A paw
  // that waves or leaves the floor must not drag the entire shadow with it.
  let at=-1,center=120,width=0;
  return {moves:true,water,draw:(clock:Clock)=>{
    if(at!==clock.time){
      const rest=still(clock.time);
      let min=Infinity,max=-Infinity;
      for(const {chain,x,y,r} of soles){
        const p=project(chain,rest,x,y,r);
        const offset=(p.x-view.cx)*size*p.opacity,radius=Math.abs(p.dx)*size*p.opacity;
        min=Math.min(min,offset-radius);
        max=Math.max(max,offset+radius);
      }
      center=120+(min+max)*.35;
      width=Math.min(77,12+(max-min)*.55);
      at=clock.time;
    }
    let clearance=Infinity;
    const feet=soles.map(({chain,x,y,r,h})=>{
      const p=project(chain,clock,x,y,r);
      const cx=120+(p.x-view.cx)*size,cy=view.cy+(p.y-view.baseline)*size;
      const radius=Math.max(2,Math.abs(p.dx)*size);
      // A lifted heel transfers load to the toes, then releases it. A
      // rotated sole cannot keep its full weight on one extended corner.
      const gap=h-p.y-Math.abs(p.dy)*.42;
      const pressure=smooth(clamp(1-(gap-.64)/2.35))*p.opacity;
      if(p.opacity>.02)clearance=Math.min(clearance,gap);
      return spot(cx,cy+Math.abs(p.dy)*size,radius*1.24,Math.min(3,.98+radius*.12),pressure*(h<164?.37:.57));
    });
    // Airborne silhouettes broaden gradually with height, even after the
    // last point of contact has disappeared.
    const lift=smooth(clamp((clearance-.4)/14));
    feet.unshift(spot(center,level-1,width+lift*4,5.6+lift*1.9,.26-.14*lift));
    return feet;
  }};
}
type Plan=ReturnType<typeof contactPlan>;

export function Contact({plan,time,prefix,id,surface}:{plan:Plan;time:number;prefix:string;id:string;surface:Appearance['ground']}){
  const points=plan.draw(still(time));
  if(!points.length)return null;
  const tint=plan.water?'#15465d':surface==='snow'||surface==='cloudBank'?'#394c6c':'#06080d';
  const key=prefix+'shade';
  return <g data-contact={id} opacity={plan.water?.54:surface==='cloudBank'?.55:1}>
    <defs><radialGradient id={key}>
      <stop stopColor={tint}/><stop offset=".4" stopColor={tint} stopOpacity=".74"/>
      <stop offset=".78" stopColor={tint} stopOpacity=".21"/><stop offset="1" stopColor={tint} stopOpacity="0"/>
    </radialGradient></defs>
    {points.map((s,i)=><g data-pressure={i} key={i} transform={transform(s)} opacity={fmt(s.strength)}>
      <path d="M-1 .04Q-.93-.82-.36-.94Q.42-1.17.93-.32C1.27.62.28 1.24-.45.85Q-1 .63-1 .04Z" fill={`url(#${key})`}/>
      {plan.water && i>0 && <path d="M-1.3 .18Q-.9 1.15 .3 1.02M.54 .96Q1.13 .8 1.24 .2" stroke="#bcf7fb" strokeWidth="1.3" vectorEffect="non-scaling-stroke" fill="none"/>}
    </g>)}
  </g>;
}

// Bind once per change of surface, vessel, style or companion.
export function bindContact(root:SVGSVGElement,plan:Plan){
  const targets=Array.from(root.querySelectorAll('[data-pressure]'));
  let last=-1;
  return (clock:Clock)=>{
    if(!targets.length || (!plan.moves && clock.time===last))return;
    last=clock.time;
    plan.draw(clock).forEach((s,i)=>{
      const node=targets[i],matrix=transform(s),strength=String(fmt(s.strength));
      if(node.getAttribute('transform')!==matrix)node.setAttribute('transform',matrix);
      if(node.getAttribute('opacity')!==strength)node.setAttribute('opacity',strength);
    });
  };
}
