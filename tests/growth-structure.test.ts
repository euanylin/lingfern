import { expect, it } from 'vitest';
import { builtins, type Builtin } from '../src/growth/catalogue';
import { loadBuiltin } from '../src/growth/library';
import { jointChain, pose, project, still } from '../src/growth/motion';
import { growthAt, previewAt } from '../src/growth/progress';
import type { Appearance } from '../src/growth/appearance';
import { inspectFrame, stageTransition, timelinePosition } from '../src/app/growth/Preview';
import { contactPlan } from '../src/app/growth/Contact';
import { placement, supportScale } from '../src/app/growth/placement';

// Check the actual growing part in local coordinates. Neither a camera zoom
// nor a translated root or an extra weather layer can satisfy these checks.
const changes:Record<Builtin,[string,string,string,string]>={
  'boston-fern':['fiddlehead','sunward','low','high'],
  maidenhair:['frond-6','frond-7','frond-8','frond-9'],
  nest:['frond-8','frond-8','frond-9','frond-10'],
  staghorn:['shield-edge','frond-5','antler-tip','frond-6'],
  harefoot:['tip-west','frond-5','tip-east','frond-6'],
  pine:['leader','bough-11','cone-6','bough-12'],
  maple:['cluster-9','cluster-10','fruit-2','cluster-11'],
  oak:['cluster-9','cluster-10','fruit-2','cluster-11'],
  bamboo:['spear-0','cane-4','sprig-4-2','spear-1'],
  sunflower:['stem-2-leaves-0','stem-2-bud-corolla-0','stem-0-bud','stem-3-leaves-0'],
  rose:['stem-3-leaves-0','stem-3-closed','stem-2-bud-outer','stem-4-closed'],
  lavender:['stem-5','stem-5-bud','stem-6','leaves-8'],
  tulip:['leaves-5','stem-2','stem-2-bud','leaves-6'],
  cactus:['pad-4','calyx-2','calyx-1','pad-5'],
  echeveria:['offset-0','rosette-0-0','flower-branch','offset-1'],
  lotus:['reed-west','pad-2','seed-cup','stem-2'],
  wisteria:['tendril','vine-2','florets-5-1','vine-3'],
  ginkgo:['cluster-9','cluster-10','cluster-11','cluster-12'],
  cat:['earl-fluff','bib','curl','cheek-l'],
  dog:['fringe-0','collar','feathering','haunch'],
  rabbit:['tuft-0','thigh','floss','tippet'],
  fox:['ruff','mantle','tail-edge','ruff-l'],
  deer:['beam-0','spur-0','haunch','ruff'],
  panda:['new-node','shoulders','digits-0','spray'],
  squirrel:['tuft-0','plume','tip','hind-ruff'],
  owl:['crest-0','shoulder-0','primaries-0','breast-ruff'],
  penguin:['shoulder-0','wing-0','rudder','wing-0'],
  wolf:['hackles','ruff','ridge','tail-fringe'],
  hedgehog:['collar','crest','flank','down'],
  otter:['moustache','flank','tail-edge','web-0'],
  dragon:['horns','wing-1','breastplates','tail-sail'],
  wyvern:['elbow-0','wing-1','tail-fin','trailing-0'],
  unicorn:['spiral','forelock-curl','tail-lock','breast'],
  pegasus:['shoulder','primary','tail-lock','flight-cover'],
  griffin:['ruff','primary','tassel','flight-cover'],
  phoenix:['coronet','west-quill','arc','flame'],
  cerberus:['mane','west-outer','west-spike','shoulder-0'],
  jackalope:['crown','brow-tine','hock','ruff'],
  long:['silk','crest','return','tail-fin'],
  kyubi:['brush-0','brush-7','brush-3','brush-4'],
};

it('extends one visible anatomical feature in each quarter after maturity',async()=>{
  for(const id of builtins){
    const {work}=await loadBuiltin(id);
    const parts=new Map(work.parts.map(p=>[p.id,p]));
    changes[id].forEach((joint,i)=>{
      const chain=jointChain(parts,joint);
      const label=id+' '+joint+' '+(i+1);
      expect(chain.length,label).toBeGreaterThan(1);
      expect(chain.every(p=>!p.effect && !p.variant),label).toBe(true);
      const before=still(1+i/4),after=still(before.time+.25);
      const a=pose(chain[0],before),b=pose(chain[0],after);
      expect(Math.max(Math.abs(b.sx)-Math.abs(a.sx),Math.abs(b.sy)-Math.abs(a.sy)),label).toBeGreaterThan(.001);
      expect(project(chain,after,0,0).opacity,label).toBeGreaterThan(0);
    });
  }
});

it('keeps the full body across later years, including manual season selection',()=>{
  for(const [units,value] of [[32,1],[44,1.2],[56,1.4],[68,1.6],[80,1.8],[86,1.8],[91.99,1.8],
    [92,1.2],[98,1.3],[104,1.4],[116,1.6],[128,1.8],[140,1.2]]){
    const current=growthAt(units);
    expect(timelinePosition(current),String(units)).toBeCloseTo(value,6);
    for(const t of [2,1.5,1.25,1.75]){
      const inspected=inspectFrame(t,current);
      expect(inspected.time).toBe(units>=80?2:t);
      expect(inspected.season).toBe((t-1)*4);
    }
    expect(inspectFrame(.4,current).time).toBeCloseTo(.4,7);
    expect(current).toEqual(growthAt(units));
  }
});

async function contacts(id:Builtin,look:Appearance={}){
  const {work}=await loadBuiltin(id);
  return contactPlan(work,look,placement(work,look)).draw;
}

it('releases raised feet while keeping the diffuse shadow and the wyvern grounded',async()=>{
  const legs=async(id:Builtin)=>{
    const sample=await contacts(id);
    return (time:number,tap=Infinity)=>{
      const [soft,...points]=sample({...still(time),tap,intensity:1.5});
      expect(soft.strength).toBeGreaterThan(0);
      return points.filter(p=>p.strength>.05).length;
    };
  };
  const dragon=await legs('dragon'),wyvern=await legs('wyvern');
  for(const time of [0,.5,1,2]){
    expect(dragon(time)).toBe(4);
    expect(dragon(time,285)).toBe(0);
    expect(dragon(time,920)).toBe(4);
    for(const t of [0,285,570,920])expect(wyvern(time,t)).toBe(2);
  }
  expect(dragon(.8)).toBe(3);
  const pegasus=await legs('pegasus'),penguin=await legs('penguin');
  expect([0,.6,.8,1,2].map(t=>pegasus(t))).toEqual([4,3,2,0,0]);
  expect([0,.2,.4,.6,1].map(t=>penguin(t))).toEqual([2,1,2,1,2]);
  expect((await legs('unicorn'))(1)).toBe(3);
  for(const id of ['long','phoenix','owl'] as const)expect((await legs(id))(1)).toBe(0);
  expect((await contacts('wyvern',{ground:'none'}))(still(1))).toEqual([]);
});

it('aligns root pressure with the separate instances or the base of a shared pot',async()=>{
  for(const [variant,locations] of [['twins',[87,153]],['cluster',[68,120,172]],['sprouts',[78,120,162]]] as const){
    const bare=await contacts('ginkgo',{variant});
    const pot=await contacts('ginkgo',{variant,base:'pot'});
    for(const time of [0,.5,1,2]){
      const roots=bare(still(time)).filter(p=>p.strength>.4);
      expect(roots.map(p=>p.x)).toEqual(locations);
      expect(new Set(roots.map(p=>p.y)).size).toBe(1);
      const base=pot(still(time));
      expect(base).toEqual(pot(still(0)));
      expect(base.every(p=>p.x===120 && p.y>171)).toBe(true);
    }
  }
});

it('starts each sapling with its own leaf or needle outline before any crown appears',async()=>{
  const leaves=new Set<string>();
  for(const id of ['pine','maple','oak','ginkgo'] as const){
    const {work}=await loadBuiltin(id);
    const parts=new Map(work.parts.map(p=>[p.id,p]));
    const young=parts.get(id==='pine'?'whorl':'seed-leaf-0')!;
    const live=(at:number)=>work.parts.filter(p=>!p.variant && p.paths &&
      project(jointChain(parts,p.id),still(at),0,0).opacity>.05);
    for(const at of [0,.2]){
      const shown=live(at);
      expect(shown.map(p=>p.id),id).toContain(young.id);
      expect(shown.some(p=>/^(first-leaves|cluster-|bough-)/.test(p.id)),id).toBe(false);
    }
    leaves.add(young.paths!.map(p=>p.d).join(''));
  }
  expect(leaves.size).toBe(4);
  const {work}=await loadBuiltin('boston-fern');
  const parts=new Map(work.parts.map(p=>[p.id,p]));
  for(const id of ['young','front']){
    const leaf=parts.get(id)!;
    expect(project(jointChain(parts,id),still(0),0,0).opacity).toBeGreaterThan(0);
    expect(leaf.paths!.filter(p=>p.fill==='$leaf'||p.fill==='$tip').length).toBeGreaterThanOrEqual(8);
    expect(leaf.pivot).toEqual(parts.get('rachis')!.pivot);
  }
});

it('animates visible strokes for every built-in stage, including the first bud',async()=>{
  for(const id of builtins){
    const {work}=await loadBuiltin(id);
    const parts=new Map(work.parts.map(p=>[p.id,p]));
    const paths=work.parts.filter(p=>p.paths?.length).map(p=>jointChain(parts,p.id))
      .filter(chain=>!chain.some(p=>p.effect||p.variant==='alternate'));
    const ages=[...work.stages.map(s=>s.at),1.25,1.5,1.75,2];
    for(const t of ages){
      const visible=paths.filter(chain=>project(chain,still(t),0,0).opacity>.15);
      for(const trigger of ['idle','tap','grow'] as const){
        const reacts=visible.some(chain=>chain.some(p=>p.motion?.some(m=>m.trigger===trigger)));
        expect(reacts,id+' at '+t+' '+trigger).toBe(true);
      }
    }
  }
});

it('waves one flipper, fans both folded wings and keeps the feet on their supports',async()=>{
  for(const id of ['penguin','owl'] as const){
    const {work}=await loadBuiltin(id);
    const parts=new Map(work.parts.map(p=>[p.id,p]));
    const before=still(1),wave={...before,idle:Infinity,tap:405,intensity:1};
    const owl=id==='owl';
    const lift=[0,1].map(i=>{
      const wing=jointChain(parts,(owl?'primaries-':'wing-')+i);
      const tip=(clock:typeof before)=>project(wing,clock,owl?12:13,owl?65:67);
      const rest=tip(before),raised=tip(wave);
      expect(Math.abs(rest.x-120)).toBeLessThan(56);
      const foot=jointChain(parts,'foot-'+i);
      const ground=(clock:typeof before)=>project(foot,clock,0,owl?0:7).y;
      expect(Math.abs(ground(wave)-ground(before))).toBeLessThan(1.5);
      return rest.y-raised.y;
    });
    expect(lift[1]).toBeGreaterThan(14);
    if(owl)expect(lift[0]).toBeGreaterThan(14);
    else expect(Math.abs(lift[0])).toBeLessThan(6);
  }
});

it('unfolds the primary feathers above the back from a short tucked wing',async()=>{
  for(const id of ['pegasus','griffin'] as const){
    const {work}=await loadBuiltin(id);
    const parts=new Map(work.parts.map(p=>[p.id,p]));
    const shoulder=jointChain(parts,'near'),feathers=jointChain(parts,'near-fan');
    expect(feathers[0].parent).toBe('near');
    const rise=(time:number)=>{
      const clock=still(time);
      return project(shoulder,clock,0,0).y-project(feathers,clock,95,-86).y;
    };
    expect(rise(0)).toBeLessThan(20);
    expect(rise(.6)).toBeGreaterThan(rise(.2));
    expect(rise(1)).toBeGreaterThan(50);
    expect(rise(2)).toBeGreaterThan(rise(1));
  }
});

it('releases only the reaching jackalope paw and plants it again after the tap',async()=>{
  const draw=await contacts('jackalope');
  for(const t of [0,.2,.6,1,1.25,1.5,1.75,2]){
    const onGround=(tap:number)=>draw({...still(t),tap,intensity:1.5}).slice(1).map(p=>p.strength>.08);
    expect(onGround(0)).toEqual([true,true,true]);
    expect(onGround(405)).toEqual([true,true,false]);
    expect(onGround(970)).toEqual([true,true,true]);
  }
});

it('clears the top edge when a deer stretches at the height of a breath without a simultaneous tap',async()=>{
  const {work}=await loadBuiltin('deer');
  const view=placement(work,{}),parts=new Map(work.parts.map(p=>[p.id,p]));
  for(const side of [0,1]){
    const beam=jointChain(parts,'beam-'+side);
    for(const [x,y] of [[18,-60],[35,-57]]){
      let min=Infinity;
      for(let idle=0;idle<30000;idle+=90)for(const grow of [260,360,460,605]){
        const tip=project(beam,{...still(2),season:4,idle,grow,intensity:1.5},x,y);
        min=Math.min(min,view.cy+(tip.y-view.baseline)*view.size);
      }
      expect(min).toBeGreaterThan(2);
    }
  }
});

it('separates the folded wyvern wrists and keeps the tips in frame through a full wing beat',async()=>{
  const {work}=await loadBuiltin('wyvern');
  const view=placement(work,{}),parts=new Map(work.parts.map(p=>[p.id,p]));
  const far=jointChain(parts,'wing-0'),near=jointChain(parts,'wing-1');
  for(const t of [0,.2,.4,.6,.8,1,1.25,1.5,1.75,2]){
    const a=project(far,still(t),48,-77),b=project(near,still(t),48,-77);
    expect(b.x-a.x,t+' wrist spacing').toBeGreaterThan(3);
    expect(a.y,t+' far wrist').toBeLessThan(b.y);
  }
  // Include a stretch in isolation. The crouch during a tap briefly
  // lowers the head and would otherwise mask clipping of the horns.
  const tips:[string,number,number][]=[
    ['horn',77,1],['horn',95,5],['elbow-0',64,-98],['elbow-1',64,-98],
    ['wing-1',148,-46],['tail-fin',255,100],
  ];
  for(const [name,x,y] of tips){
    const chain=jointChain(parts,name);
    expect(chain.length,name).toBeGreaterThan(1);
    let gap=Infinity;
    for(const time of [1.75,2])for(let idle=0;idle<30000;idle+=450){
      for(const tap of [Infinity,195,375,500])for(const grow of [Infinity,320,525]){
        const p=project(chain,{time,idle,tap,grow,intensity:1.5,season:4},x,y);
        gap=Math.min(gap,view.cy+(p.y-view.baseline)*view.size,120-Math.abs(p.x-view.cx)*view.size);
      }
    }
    expect(gap,name).toBeGreaterThan(3);
  }
});

it('anchors the diffuse shadow under the body when a paw moves and softens it through a jump',async()=>{
  for(const id of ['dragon','wyvern','griffin','deer','jackalope','cat','dog','wolf'] as const){
    const draw=await contacts(id);
    for(const time of [0,.2,.4,.6,.8,1,1.5,2]){
      const [base]=draw(still(time));
      for(const tap of [80,150,270,400,540,710,920]){
        const [soft]=draw({...still(time),intensity:1.5,tap});
        expect(soft.x,id).toBeCloseTo(base.x,4);
        expect(soft.y,id).toBe(base.y);
        if(id!=='dragon')expect(soft.rx,id).toBeCloseTo(base.rx,2);
      }
    }
  }
  const dragon=await contacts('dragon');
  const soft=(tap:number)=>dragon({...still(1),tap,intensity:1})[0];
  expect(soft(380).strength).toBeLessThan(soft(205).strength);
  expect(soft(380).ry).toBeGreaterThan(soft(205).ry);
  expect(soft(920)).toEqual(soft(0));
});

it('keeps runners and stakes on their own planting lines as they expand',async()=>{
  for(const [variant,radius] of [['arch',79],['trellis',50],['ivy',16],['bouquet',13]] as const){
    const draw=await contacts('pine',{variant});
    for(const time of [0,.32,.55,1,2]){
      const [base,...points]=draw(still(time));
      const [left,right]=points.slice(-2);
      expect(right.x-120).toBeCloseTo(radius*supportScale(variant,base.y,false,time),3);
      expect(120-left.x).toBeCloseTo(right.x-120,4);
      expect(left.y).toBe(base.y);
      expect(right.y).toBe(base.y);
    }
  }
  const bamboo=await contacts('bamboo'),alternate=await contacts('bamboo',{variant:'alternate'});
  expect(alternate(still(2))).toHaveLength(bamboo(still(2)).length+1);
  const lotus=await contacts('lotus',{ground:'pond'});
  const [,west,east]=lotus(still(1));
  expect(west.x).toBeLessThan(120);
  expect(east.x).toBeGreaterThan(120);
  expect(east.strength).toBeGreaterThan(0);
  expect(lotus(still(0))[2].strength).toBe(0);
});

it('uses intermediate poses when changing stages and keeps all later-year structures',()=>{
  for(const [a,b] of [[0,2],[.6,.4],[1,1.25],[1.75,2],[2,0]]){
    let done=0;
    const from=previewAt(a),to=previewAt(b),step=stageTransition(from,to,()=>done++);
    expect(step(0)).toBe(from);
    const middle=step(100);
    expect(middle.time).toBeGreaterThan(Math.min(a,b));
    expect(middle.time).toBeLessThan(Math.max(a,b));
    expect(step(0)).toEqual(middle);
    const reverse=stageTransition(middle,from,()=>{});
    expect(reverse(0)).toEqual(middle);
    expect(reverse(1500)).toBe(from);
    expect(step(1500)).toBe(to);
    expect(step(50)).toBe(to);
    expect(done).toBe(1);
  }
  const mature=growthAt(32+12*40);
  const spring=inspectFrame(1.25,mature);
  const year=stageTransition(mature,spring,()=>{});
  for(let i=0;i<22;i++)expect(year(16).time).toBe(2);
  const back=stageTransition(mature,previewAt(0),()=>{});
  expect(back(200).season).toBeLessThan(5);
});

it('crossfades only the selected skies and preserves their relative opacity on interruption',()=>{
  const winter=previewAt(2),early=previewAt(.2),summer=previewAt(1.5);
  const direct=stageTransition(early,winter,()=>{});
  let visible=0;
  for(let i=0;i<64;i++){
    const frame=direct(15);
    if(!frame.sky)break;
    expect(frame.sky.slice(0,3)).toEqual([0,0,0]);
    if(frame.time<=1)expect(frame.sky[3]).toBe(0);
    if(frame.sky[3]>0)visible++;
  }
  expect(visible).toBeGreaterThan(5);
  const back=stageTransition(winter,summer,()=>{});
  const mid=back(210);
  expect(mid.sky![0]+mid.sky![2]).toBe(0);
  expect(mid.sky![1]).toBeGreaterThan(.2);
  expect(mid.sky![1]+mid.sky![3]).toBeCloseTo(1);
  const again=stageTransition(mid,winter,()=>{});
  expect(again(0).sky).toEqual(mid.sky);
  const next=again(16);
  expect(next.sky![3]).toBeGreaterThan(mid.sky![3]);
  expect(next.sky![3]-mid.sky![3]).toBeLessThan(.02);
});
