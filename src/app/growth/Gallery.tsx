import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SettingsPicker } from '../SettingsPicker';
import { WritingIcon } from '../writing/WritingIcon';
import { builtins, isBuiltin, isPlant } from '../../growth/catalogue';
import { cached, loadBuiltin } from '../../growth/library';
import type { Prepared } from '../../growth/assets';
import type { Appearance } from '../../growth/appearance';
import { previewAt } from '../../growth/progress';
import type { Garden } from '../../data/garden';
import type { Locale } from '../../shared/locale';
import { Artwork } from './Artwork';
import { growthCopy } from './copy';

// Some low, wide subjects need less sky than the live animation canvas.
// Keep the original frame when a custom setting extends beyond the subject.
const framing:Record<string,string>={
  hedgehog:'16 33 208 156',echeveria:'10 20 220 165',dog:'18 19 216 162',
  fox:'21 12 224 168',squirrel:'13 6 232 174',otter:'17 8 232 174',
};
const Thumbnail=memo(function Thumbnail({art,look}:{art:Prepared;look?:Appearance}) {
  const {work}=art;
  const simple=isBuiltin(work.id) && (!look?.scene || look.scene==='clear') && (!look?.base || look.base==='bare') &&
    (!look?.accessory || look.accessory==='none') && (!look?.variant || look.variant==='standard') &&
    (!look?.ground || look.ground==='none' || look.ground==='shadow');
  return <Artwork prepared={art} look={look??{}} state={previewAt(work.thumbnail)}
    thumbnailBox={simple?framing[work.id]:undefined} label="" thumbnail/>;
});

export type Filters={category:string;source:string;query:string};
export const allWorks:Filters={category:'all',source:'all',query:''};

export function Gallery({library,current,locale,onSelect,filters,setFilters,front,onReady}:{
  library:Garden;current:string;locale:Locale;onSelect:(id:string)=>void;
  filters:Filters;setFilters:(filters:Filters)=>void;front:number;onReady:(count:number)=>void;
}) {
  const t=growthCopy[locale];
  const {category,source,query}=filters;
  const matches=useMemo(()=>{
    const normalize=(s:string)=>s.normalize('NFKC').toLocaleLowerCase(locale).trim();
    const match=normalize(query);
    return [...builtins,...library.works.keys()].flatMap(id=>{
      const native=isBuiltin(id),work=library.works.get(id)?.work;
      const kind=native?(isPlant(id)?'plant':'animal'):work?.category;
      const name=native?t.names[id]:work!.name;
      if(source!=='all' && (source==='mine')===native ||
        !normalize(name+(native?' '+growthCopy.en.names[id]:'')).includes(match))return [];
      return [{id,name,kind}];
    });
  },[library,t,locale,source,query]);
  const group=useCallback((key:string)=>key==='all'?matches:matches.filter(item=>item.kind===key),[matches]);
  const [loading,setLoading]=useState<{filters:Filters;previous:string}>();
  const shown=loading?.filters===filters?loading.previous:category;
  const entries=useMemo(()=>group(shown),[group,shown]);
  function choose(next:string){
    if(next===category)return;
    const target={...filters,category:next};
    // Select immediately. Keep the old grid until the first
    // visible thumbnails are ready, without delaying search or later clicks.
    const loads=group(next).slice(0,front).flatMap(({id})=>isBuiltin(id) && !cached(id)?[loadBuiltin(id)]:[]);
    if(loads.length){
      const request={filters:target,previous:shown};
      setLoading(request);
      void Promise.allSettled(loads).then(()=>setLoading(active=>active===request?undefined:active));
    }
    setFilters(target);
  }

  const grid=useRef<HTMLDivElement>(null);
  const [visible,reveal]=useState(()=>new Set([current]));
  useEffect(()=>{
    if(!grid.current)return;
    let active=true,first=true;
    // Measure with the final layout. Only the first viewport holds the reveal.
    // Overscan, scrolling and later searches keep loading independently.
    const ready=(batch:string[])=>{
      if(!active || !batch.length)return;
      reveal(ids=>batch.every(id=>ids.has(id))?ids:new Set([...ids,...batch]));
    };
    const observer=new IntersectionObserver(changes=>{
      const initial:Promise<void>[]=[],available:string[]=[];
      let count=0;
      for(const {isIntersecting,target,boundingClientRect:rect} of changes){
        if(!isIntersecting)continue;
        observer.unobserve(target);
        const inView=first && rect.top<innerHeight && rect.bottom>0;
        if(inView)count++;
        const id=(target as HTMLElement).dataset.work!;
        if(isBuiltin(id) && !cached(id)){
          const load=loadBuiltin(id).then(()=>ready([id])).catch(()=>{ /* Selecting retries. */ });
          if(inView)initial.push(load);
        }else available.push(id);
      }
      ready(available);
      if(first){
        first=false;
        void Promise.all(initial).then(()=>{if(active)onReady(count);});
      }
    },{rootMargin:'120px'});
    for(const tile of grid.current.querySelectorAll('[data-work]'))observer.observe(tile);
    return ()=>{active=false;observer.disconnect();};
  },[entries,onReady]);
  return <>
    <div className="growth-filters">
      <label className="growth-search">
        <WritingIcon name="search"/>
        <input type="search" value={query} aria-label={t.search} placeholder={t.search} onChange={e=>setFilters({...filters,query:e.target.value})}/>
      </label>
      <div className="growth-segment" role="group" aria-label={t.gallery}>
        {(['all','plant','animal'] as const).map(k=><button type="button" key={k} aria-pressed={k===category}
          onClick={()=>choose(k)}>{t[k]}</button>)}
      </div>
      <SettingsPicker floating label={t.source} value={source} display={source==='all'?t.source:undefined}
        options={(['all','builtIn','mine'] as const).map(k=>({value:k,label:t[k]}))} onChange={source=>setFilters({...filters,source})}/>
    </div>
    {entries.length?<div ref={grid} className="growth-grid" aria-busy={shown!==category} inert={shown!==category}>{entries.map(({id,name},index)=>{
      const pressed=current===id,custom=!isBuiltin(id);
      const description=custom && source==='all'?t.mine:undefined;
      const art=(index<front || visible.has(id) || pressed) && (isBuiltin(id)?cached(id):library.works.get(id));
      return <button key={id} className="growth-tile" type="button" data-work={id} data-user={custom||undefined}
        title={description?name+' · '+description:name} aria-description={description}
        aria-pressed={pressed} onClick={()=>onSelect(id)}>
        <span className="growth-thumb" aria-busy={!art}>{art && <Thumbnail art={art} look={library.looks.get(id)}/>}</span>
        <bdi>{name}</bdi>
        {pressed && <span className="growth-check" aria-hidden="true"><WritingIcon name="check"/></span>}
      </button>;
    })}</div>:<p className="muted growth-empty" role="status">
      {source==='mine' && !library.works.size?t.noWorks:t.empty}
    </p>}
  </>;
}
