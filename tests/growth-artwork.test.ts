import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { builtins, fantasy, plants, wildlife, type Builtin } from '../src/growth/catalogue';
import { choices, type Appearance } from '../src/growth/appearance';
import { growthAt, previewAt } from '../src/growth/progress';
import { loadBuiltin } from '../src/growth/library';
import { checkWork, format } from '../src/growth/work';
import { Artwork } from '../src/app/growth/Artwork';
import { accessoryBox, fitting } from '../src/app/growth/Wardrobe';
import { colourPresets } from '../src/app/growth/presets';
import { seasonLayers } from '../src/app/growth/Seasons';
import { animatedSetting } from '../src/app/growth/atmosphere';

async function drawing(id:Builtin){
  const prepared=await loadBuiltin(id);
  return (time:number,look:Appearance={})=>renderToStaticMarkup(createElement(Artwork,{
    prepared,look,state:previewAt(time),thumbnail:true,label:'',
  }));
}

it.each([
  [{effect:true},{effects:0},{}],
  [{variant:'alternate'},{},{variant:'alternate'}],
] as const)('suspends motion and taps beneath a hidden layer %o',(layer,hidden,shown)=>{
  const paths=[{d:'M60 40L130 65L90 90Z',fill:'#497345'}];
  const work=checkWork({
    format,version:1,id:'still',revision:1,name:'Leaf',category:'plant',
    viewBox:[0,0,240,180],stages:[{at:0,name:'Leaf'}],thumbnail:0,colors:{},
    parts:[{id:'leaf',paths},{id:'decoration',...layer},{id:'star',parent:'decoration',paths,
      motion:[{trigger:'idle',ms:1500,x:2},{trigger:'tap',ms:500,y:4}]}],
  });
  const render=(look:Appearance)=>renderToStaticMarkup(createElement(Artwork,{
    prepared:{work,resources:{}},look,state:previewAt(0),label:'Leaf',interactive:true,
  }));
  const still=render(hidden);
  expect(still).not.toContain('data-piece="star"');
  expect(still).not.toContain('growth-touch');
  expect(still).toContain('data-motion="paused"');
  const moving=render(shown);
  expect(moving).toContain('data-piece="star"');
  expect(moving).toContain('growth-touch');
  expect(moving).toContain('data-motion="active"');
});

it('fits the entire wardrobe at three ages and keeps pin joints separate from necklines',async()=>{
  const plates=new Set<string>();
  for(const id of [...wildlife,...fantasy]){
    const draw=await drawing(id);
    const feather=draw(1,{accessory:'featherPin'});
    const plate=feather.split('data-wear="featherPin"')[1].match(/<path d="([^"]+)"/);
    expect(plate,id).toBeTruthy();
    plates.add(plate![1]);
    const {work}=await loadBuiltin(id);
    const joints=work.parts.map(p=>p.id);
    expect(fitting(id,'none')).toBeUndefined();
    // Cerberus carries both styles on its shared breast shield.
    if(id!=='cerberus')expect(fitting(id,'scarf')?.joint).not.toBe(fitting(id,'camellia')?.joint);
    for(const item of choices.accessory.slice(1)){
      const fit=fitting(id,item)!;
      expect(joints,id+' '+item).toContain(fit.joint);
      const box=accessoryBox(work,item)!.split(' ').map(Number);
      expect(box.every(Number.isFinite)).toBe(true);
      expect(box[2]).toBeGreaterThan(30);
      for(const t of [0,.5,1]){
        const html=draw(t,{accessory:item});
        expect(html.match(/data-wear=/g)?.length,id+' '+item+' at '+t).toBe(1);
        expect(html.includes('NaN')||html.includes('Infinity')).toBe(false);
      }
    }
  }
  expect(plates.size).toBe(wildlife.length+fantasy.length);
  expect(fitting('my-otter','bell')).toBeUndefined();
  expect(fitting('pine','scarf')).toBeUndefined();
},30000);

it('places the soil behind every plant, then the pot in front of its roots',async()=>{
  for(const id of plants){
    const draw=await drawing(id);
    expect(draw(1)).not.toContain('data-opening');
    for(const base of choices.base.slice(1)){
      const html=draw(1,{base});
      const root=html.indexOf('-subject"');
      expect(html.indexOf('data-opening="'+base+'"')).toBeGreaterThan(0);
      expect(root).toBeGreaterThan(html.indexOf('data-opening'));
      expect(html.indexOf('data-vessel="'+base+'"')).toBeGreaterThan(root);
    }
  }
},20000);

it('keeps preset pigments stable when an editor changes field order',async()=>{
  for(const id of builtins){
    const keys=Object.keys((await loadBuiltin(id)).work.colors);
    const presets=colourPresets(id,keys);
    expect(presets).toEqual(colourPresets(id,[...keys].reverse()));
    expect(new Set(presets.map(p=>JSON.stringify(p))).size).toBe(4);
    for(const p of presets){
      if(p.eye)expect(p.eye).not.toBe(p.ink);
      if(p.leaf)expect(p.leaf).not.toBe(p.stem);
      if(p.bib)expect(p.bib).not.toBe(p.fur);
    }
  }
});

it('keeps saved ear colours visible on crests and folded ears',async()=>{
  for(const id of ['griffin','squirrel','dog','wyvern'] as const){
    const draw=await drawing(id);
    expect(draw(1,{colors:{inner:'#6227b4'}})).toContain('fill="#6227b4"');
  }
  expect((await loadBuiltin('pegasus')).work.colors).not.toHaveProperty('horn');
});

it('changes the sky independently of the mature body and blends through year boundaries',async()=>{
  for(const id of builtins){
    const draw=await drawing(id);
    expect(draw(1)).not.toContain('data-seasonal');
    const winter=draw(2);
    expect(winter.match(/data-seasonal="sky"/g)?.length,id).toBe(1);
    expect(winter.indexOf('data-seasonal="sky"')).toBeLessThan(winter.indexOf('data-subject'));
    expect(winter).not.toMatch(/data-seasonal="(coat|echo)"/);
    expect(draw(2,{effects:0,ground:'water'})).not.toContain('data-seasonal');
    const prepared=await loadBuiltin(id);
    const cycle=[80,92,104,116,128].map(units=>renderToStaticMarkup(createElement(Artwork,{
      prepared,look:{ground:'none',colors:{[Object.keys(prepared.work.colors)[0]]:'#774433'}},
      state:growthAt(units),thumbnail:true,label:'',
    })).split('data-subject'));
    expect(new Set(cycle.map(frame=>frame[0].split('data-seasonal="sky"')[1])).size,id).toBe(4);
    expect(new Set(cycle.map(frame=>frame[1])).size,id).toBe(1);
    expect(cycle[0][1]).not.toContain('data-seasonal');
    expect(cycle[0][1]).toContain('#774433');
    const still=[1,1.25,1.5,1.75,2].map(time=>draw(time,{ground:'none',effects:0}).split('data-subject')[1]);
    expect(new Set(still).size,id).toBe(5);
  }
  const owl=await drawing('owl');
  const winter=owl(2,{ground:'water'});
  expect(winter).toContain('data-seasonal="sky"');
  expect(winter).toContain('data-seasonal="water"');
  expect(owl(2,{ground:'deck'})).not.toContain('data-seasonal="water"');
  expect(seasonLayers(0)).toEqual([0,0,0,0]);
  expect(seasonLayers(1)).toEqual(seasonLayers(5));
  for(let i=1;i<13;i++){
    expect(seasonLayers(i).reduce((a,b)=>a+b,0)).toBe(1);
    expect(Math.max(...seasonLayers(i-.0001))).toBeGreaterThan(.9999);
    expect(seasonLayers(i-.0001)[(i-1)%4]).toBeCloseTo(1,5);
  }
});

it('gives each sky and living surface a motion layer, keeping hard surfaces still',async()=>{
  const draw=await drawing('cat');
  for(const scene of choices.scene){
    const html=draw(1,{scene,ground:'none'});
    expect(html.includes('data-air='),scene).toBe(scene!=='clear');
  }
  for(const ground of choices.ground){
    const html=draw(1,{ground});
    expect(html.includes('data-air='),ground).toBe(animatedSetting({ground}));
  }
  const rainy=draw(1,{scene:'drizzle',ground:'water'});
  expect(rainy.match(/data-air="drop"/g)?.length).toBe(3);
  expect(rainy.match(/data-air="ring"/g)?.length).toBe(3);
  expect(draw(1,{scene:'night',ground:'water'})).not.toContain('data-air="drop"');
});

