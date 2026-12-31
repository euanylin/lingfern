import { readFile } from 'node:fs/promises';
import { describe, expect, it, vi } from 'vitest';
import { loadBuiltin } from '../src/growth/library';
import { builtins, eastern, plants, western, wildlife } from '../src/growth/catalogue';
import { capabilities, checkWork, JsonSyntaxError, type Work } from '../src/growth/work';
import { exportPackage, importWork, parseJSON } from '../src/growth/exchange';
import { definition, productionPrompt, template } from '../src/growth/instructions';
import { applyResponse, guardPrompt } from '../src/growth/assistant';
import { bindPart, pathPainter, pose, still } from '../src/growth/motion';
import { growthAt, growthFor, previewAt, stageInfo } from '../src/growth/progress';
import { canonicalJson } from '../src/shared/sync';
import { languagePacks } from '../src/locales';
import { localWork, progressText, stageName, workName } from '../src/app/growth/copy';
import { fromHsv, toHsv } from '../src/app/growth/color';

const picture=(work:Work,time:number)=>JSON.stringify(work.parts.map(p=>[
  pose(p,still(time)),p.paths?.map(path=>path.morph?pathPainter(path,0)(time,0):path.d),
]));

it('releases the ZIP worker if an archive reply cannot be decoded',async()=>{
  const terminate=vi.fn();
  vi.stubGlobal('Worker', class extends EventTarget {
    postMessage(){queueMicrotask(()=>this.dispatchEvent(new Event('messageerror')));}
    terminate=terminate;
  });
  try {
    const damaged={field:'ZIP',code:'damaged'};
    await expect(importWork(new File(['test'],'leaf.zip'),'plant','Leaf')).rejects.toMatchObject(damaged);
    await expect(exportPackage(template)).rejects.toMatchObject(damaged);
    expect(terminate).toHaveBeenCalledTimes(2);
  } finally {vi.unstubAllGlobals();}
});

describe('growth catalogue',()=>{
  it('skips hidden parts and restores the sampled pose when seeking from either end',async()=>{
    const {work}=await loadBuiltin('boston-fern');
    const part=work.parts.find(p=>p.id==='fiddlehead')!;
    const attrs=new Map<string,string>();
    let reads=0;
    const group={
      getAttribute(key:string){reads++;return attrs.get(key);},
      setAttribute(key:string,value:string){attrs.set(key,value);},
    } as unknown as SVGGElement;
    const draw=bindPart(group,part);
    for(const time of [0,.8,1.16,1.5,2,1.21,.95,.65]){
      const previous=reads;
      const clock={...still(time),intensity:1,idle:time*1000,tap:120};
      draw(clock,true,true,time===0);
      const expected=pose(part,clock);
      expect(attrs.get('opacity')).toBe(String(expected.opacity));
      if(expected.opacity)expect(attrs.get('transform')).toBe(expected.transform);
      if([.8,2,.65].includes(time))expect(reads).toBe(previous);
    }
  });
  it('keeps downloadable examples in sync with the artwork learners can import',async()=>{
    for (const id of ['cat','boston-fern'] as const) {
      const {work}=await loadBuiltin(id);
      const example=await readFile(`docs/growth/example-${id}.json`,'utf8');
      expect(checkWork(parseJSON(example))).toEqual(checkWork({...localWork(work,languagePacks.en.growth),id:'example-'+id}));
    }
  });
  it('reports JSON locations without displaying rejected input or matching punctuation inside strings',()=>{
    const text='{\r\n  "name": "private :,",\r\n  "value": ,\r\n}';
    const error=new JsonSyntaxError(text,new SyntaxError('Unexpected token'));
    expect(error.location).toEqual({line:3,column:12});
    expect(error.message).not.toContain('private');
    expect(()=>parseJSON(text)).toThrow(JsonSyntaxError);
    expect(parseJSON('{"name":"private :,"}')).toEqual({name:'private :,'});
  });
  it('includes distinct plant and animal silhouettes, complete masks and names',async()=>{
    expect([plants.length,wildlife.length,western.length,eastern.length]).toEqual([18,12,8,2]);
    const silhouettes = new Set<string>();
    for(const id of builtins){
      const {work}=await loadBuiltin(id);
      silhouettes.add(JSON.stringify(work.parts.map(p=>p.paths?.map(path=>path.d))));
      for(const pack of Object.values(languagePacks)){
        const t=pack.growth;
        expect(workName(work,t)).toBeTruthy();
        for(let i=0;i<work.stages.length;i++)expect(stageName(work,i,t)).toBeTruthy();
        for(const color of Object.keys(work.colors))expect(Object.hasOwn(t.channels,color),color).toBe(true);
      }
    }
    expect(silhouettes.size).toBe(builtins.length);
  });
  it('keeps short stage names and the season boundary consistent for every species',async()=>{
    for(const id of builtins){
      const {work}=await loadBuiltin(id);
      for(const locale of ['zh-Hans','zh-Hant'] as const){
        const t=languagePacks[locale].growth;
        const stages=[...work.stages.map(stage=>stage.at),1.25,1.5,1.75,2];
        const titles=stages.map(at=>progressText(work,previewAt(at),t));
        for(const [i,step] of titles.entries()){
          expect(step.title).toMatch(/^\p{Script=Han}{2}$/u);
          expect(step.upcoming).toEqual(titles[i+1]?.title??t.seasons[0]);
        }
        expect(progressText(work,growthAt(92),t).title).toBe(t.seasons[0]);
      }
    }
  });
  it('attaches fox markings to the face without sliding over the eyes or scaling',async()=>{
    const fox=(await loadBuiltin('kyubi')).work;
    expect(fox.parts.filter(p=>/^brush-\d$/.test(p.id))).toHaveLength(9);
    for(const id of ['forehead','cheek-stripe-0','cheek-stripe-1']){
      const mark=fox.parts.find(p=>p.id===id)!;
      expect(mark.parent).toBe('head');
      const samples=Array.from({length:201},(_,i)=>pose(mark,still(i/100)));
      expect(new Set(samples.map(s=>s.transform)).size).toBe(1);
      expect(samples[0].opacity).toBe(0);
      expect(samples.at(-1)!.opacity).toBe(1);
      expect(samples.every((s,i)=>!i || s.opacity>=samples[i-1].opacity && s.opacity-samples[i-1].opacity<.04)).toBe(true);
    }
  });
  it('unfurls fern tips and keeps the emerging fronds together at the crown',async()=>{
    const {work}=await loadBuiltin('boston-fern');
    const tip=work.parts.find(part=>part.id==='crozier')!;
    expect(pose(tip,still(0)).opacity).toBe(1);
    for(const time of [.6,1,1.25,1.5,1.75,2])expect(pose(tip,still(time)).opacity).toBe(0);
    for(const species of ['maidenhair','nest','staghorn','harefoot'] as const){
      const {work}=await loadBuiltin(species);
      const fronds=work.parts.filter(p=>p.id.startsWith('frond-') && !p.variant);
      const emerging=fronds.filter(p=>pose(p,still(0)).opacity);
      expect(emerging.length,species).toBe(species==='staghorn'?0:species==='harefoot'?1:2);
      if(species==='staghorn'){
        expect(pose(work.parts.find(p=>p.id==='shield')!,still(0)).opacity).toBe(1);
        const tongue=fronds.find(p=>p.id==='frond-0')!;
        expect(pose(tongue,still(.2)).opacity).toBe(1);
        expect(tongue.paths?.[0].morph?.from).toBeGreaterThan(.2);
      }
      if(species==='harefoot'){
        expect(pose(work.parts.find(p=>p.id==='rhizome')!,still(0)).opacity).toBe(1);
        expect(new Set(fronds.map(p=>p.frames![0].x)).size).toBeGreaterThan(1);
      }else for(const p of fronds)for(const f of p.frames!){
        expect(f.x).toBe(120);
        expect(f.y).toBe(165);
      }
      expect(work.parts.some(p=>p.id==='scroll'||p.id==='side-curl')).toBe(false);
    }
  });
  it('keeps the anatomy and markings attached through all four seasons',async()=>{
    for(const species of ['dragon','wyvern','long','pegasus','unicorn','deer','griffin'] as const){
      const {work}=await loadBuiltin(species);
      const legs=work.parts.filter(p=>/^leg-\d$/.test(p.id));
      expect(legs,species).toHaveLength(species==='wyvern'?2:4);
      for(const leg of legs)expect(leg.parent).toBe(species==='long'?'coil':'body');
    }
    for(const [species,id,parent] of [
      ['dragon','wing-amber','wing-1'],['dragon','horn-bands','horns'],
      ['wyvern','wing-band-0','wing-0'],['wyvern','wing-band-1','wing-1'],
      ['pegasus','near-cover','near'],['pegasus','far-cover','far'],
      ['hedgehog','quills-2','quills-0'],['long','gold-scales','coil'],
    ] as const){
      const part=(await loadBuiltin(species)).work.parts.find(p=>p.id===id)!;
      expect(part.parent).toBe(parent);
      const samples=[1,1.25,1.5,1.75,2].map(time=>pose(part,still(time)));
      expect(new Set(samples.map(s=>s.transform)).size,id).toBe(1);
      expect(samples.at(-1)?.opacity).toBe(1);
    }
    for(const id of [...eastern,...western])expect((await loadBuiltin(id)).work.parts.some(p=>p.id==='aura')).toBe(false);
  });
  it('roundtrips exact RGB values, preserving hue along the neutral axis',async()=>{
    const inks=new Set(['#000000','#feffff','#ffffff','#ff0000','#00ff00','#0000ff','#7e7e7e']);
    for(const id of builtins)for(const color of Object.values((await loadBuiltin(id)).work.colors))inks.add(color);
    for(const color of inks)expect(fromHsv(toHsv(color))).toBe(color.toLowerCase());
    expect(toHsv('#454545',132)).toMatchObject({h:132,s:0});
  });
  it.each(builtins)('%s is a reproducible v1 work with local motion, growth and maturity details',async id=>{
    const {work}=await loadBuiltin(id);
    expect(checkWork(JSON.parse(canonicalJson(work)))).toEqual(work);
    const info=capabilities(work);
    expect(info).toMatchObject({growth:true,idle:true,grow:true,tap:true,variant:true});
    expect(info.colors.length).toBeGreaterThanOrEqual(3);
    if ([...western,...eastern].some(v=>v===id))expect(info.effects).toBe(true);
    const states=work.stages.map(s=>picture(work,s.at));
    expect(new Set(states).size).toBe(states.length);
    expect(picture(work,.25)).not.toBe(picture(work,.33));
    expect(picture(work,1)).not.toBe(picture(work,2));
    const newParts=work.parts.filter(p=>!p.effect && p.variant!=='alternate' && !pose(p,still(1)).opacity && pose(p,still(2)).opacity);
    expect(newParts.length).toBeGreaterThan(0);
    if(work.category==='animal')expect(newParts.some(p=>p.motion?.some(m=>m.trigger==='tap'))).toBe(true);
    expect(picture(work,.55)).toBe(picture((await loadBuiltin(id)).work,.55));
    expect(work.parts.filter(part=>part.motion?.some(track=>track.trigger==='idle')).length).toBeGreaterThan(1);
  });
  it('derives thresholds and a preview from the legacy activity, without spending or granting progress',async()=>{
    const {work}=await loadBuiltin('boston-fern');
    for(const [i,units] of [0,1,3,8,16,32].entries()){
      expect(stageInfo(work,growthAt(units)).index).toBe(i);
      expect(previewAt(i*.2).units).toBeCloseTo(units);
    }
    expect(growthFor({reading:.25,listening:3},100)).toMatchObject({units:4.25});
    expect(growthFor({reading:0,listening:0},500).progress).toBe(.2);
    expect(growthAt(80)).toMatchObject({season:4,time:2,fraction:0});
    expect(growthAt(150)).toMatchObject({season:9,time:2});
  });
});
describe('declarative work protocol',()=>{
  it.each([
    {version:99},{bonus:55},{id:'constructor'},{colors:{raw:'url(https://invalid.example)'}},
    {parts:[{id:'x',parent:'x',paths:[]}]},{stages:[{at:0,name:'a'},{at:0,name:'b'}]},
    {parts:[{id:'x',paths:[{d:'M2 2L0',fill:'#000000'}]}]},
    {parts:[{id:'x',paths:[{d:'M1e999 6L0 2',fill:'#000000'}]}]},
    {parts:[{id:'x',asset:'none'}]},{assets:{extra:'unused'}},
    {parts:template.parts.map(p=>({...p,motion:[{trigger:'idle',ms:1,x:20}]}))},
  ])('rejects unsafe, excessive and unresolved declarations %j',change=>{
    expect(()=>checkWork({...template,...change})).toThrow();
  });
  it('ships the same schema and example in every self-contained prompt',()=>{
    const prompt=productionPrompt({description:'a lily',locale:'en',reference:true,colors:'coral'});
    expect(prompt).toContain(JSON.stringify(definition()));
    expect(prompt).toContain(JSON.stringify(template));
    expect(prompt).toContain('a lily');
    expect(prompt).not.toContain('localhost');
    expect(()=>guardPrompt('A synthetic-key', ['synthetic-key'])).toThrow('secret');
    expect(()=>guardPrompt('sk-proj-abcdefgh', [])).toThrow('secret');
  });
  it('applies only scoped assistant edits and rejects stale references or active content',async()=>{
    const edits=(path:(string|number)[],value:unknown)=>JSON.stringify({edits:[{path,value}]});
    const raw=edits(['parts',1,'pivot'],[12,46]);
    const next=await applyResponse(raw,template,'left');
    expect(next.work.parts[0]).toEqual(template.parts[0]);
    expect(next.work.parts[1].pivot).toEqual([12,46]);
    expect(template.parts[1].pivot).not.toEqual([12,46]);
    await expect(applyResponse(raw,template,'right')).rejects.toThrow('scope');
    await expect(applyResponse(edits(['colors','__proto__'],'bad'),template)).rejects.toThrow();
    await expect(applyResponse(edits(['parts',0,'paths',0,'fill'],'javascript:bad'),template)).rejects.toThrow();
    await expect(applyResponse(JSON.stringify(template),undefined)).resolves.toMatchObject({work:template});
  });
});
