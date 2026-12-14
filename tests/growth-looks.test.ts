import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { template } from '../src/growth/instructions';
import { builtins } from '../src/growth/catalogue';
import { appearanceSchema, choices, type Appearance } from '../src/growth/appearance';
import { previewAt } from '../src/growth/progress';
import { loadBuiltin } from '../src/growth/library';
import { Artwork } from '../src/app/growth/Artwork';
import { stylesFor } from '../src/app/growth/Style';
import { languagePacks } from '../src/locales';

it('provides distinct, localised presentations for every built-in with no generic alternate option',async()=>{
  const all=new Set<string>();
  for(const id of builtins){
    const prepared=await loadBuiltin(id),{work}=prepared;
    const styles=stylesFor(work);
    expect(styles,id).not.toContain('alternate');
    expect(styles,id).toHaveLength(16);
    if(work.category==='animal')expect(work.parts.some(p=>p.id==='neck'),id).toBe(true);
    const render=(look:Appearance)=>renderToStaticMarkup(createElement(Artwork,{prepared,thumbnail:true,label:'',look,state:previewAt(1)}));
    const drawings=styles.map(variant=>{
      all.add(variant);
      return render(appearanceSchema.parse({variant}));
    });
    expect(new Set(drawings).size,id).toBe(styles.length);
    if(id!=='boston-fern' && id!=='wyvern')continue;
    const groups=work.category==='plant'?['base','scene','ground'] as const:['accessory'] as const;
    for(const group of groups){
      const options=choices[group];
      expect(options.length).toBeGreaterThanOrEqual(20);
      expect(new Set(options.map(option=>{
        all.add(option);
        return render(appearanceSchema.parse({[group]:option}));
      })).size,group).toBe(options.length);
    }
  }
  for(const lang of Object.values(languagePacks)){
    for(const key of all)expect(lang.growth[key as keyof typeof lang.growth],key).toBeTruthy();
  }
},15000);

it('offers line and wash styles only for paths they can change',()=>{
  const base={...template,category:'animal' as const};
  const d='M0 0L20 0L10 20Z';
  const solid=stylesFor({...base,colors:{},parts:[{id:'shape',paths:[{d,fill:'#336644'}]}]});
  expect(solid).toEqual(['standard','outline','stitch','gilded']);
  const strokes=stylesFor({...base,colors:{stem:'#336644'},parts:[{id:'shape',paths:[{d,fill:'none',stroke:'$stem'}]}]});
  expect(strokes).toEqual(['standard','inkWash']);
});
