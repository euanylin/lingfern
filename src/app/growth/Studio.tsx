import { lazy, Suspense, useCallback, useContext, useDeferredValue, useImperativeHandle, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { commitGarden, readGarden, type Garden } from '../../data/garden';
import type { Conversation } from '../../data/assistantChats';
import type { WritingMessage } from '../../shared/writingAi';
import type { Locale } from '../../shared/locale';
import { messages } from '../../locales';
import type { Growth } from '../../growth/progress';
import type { Prepared } from '../../growth/assets';
import { defaultLook } from '../../growth/appearance';
import { isBuiltin, restoredId } from '../../growth/catalogue';
import { cached, defaultArt, loadBuiltin } from '../../growth/library';
import { newId, WorkError, type Work } from '../../growth/work';
import { SettingsPicker } from '../SettingsPicker';
import { SettingsHeading } from '../SettingsNavigation';
import { keyboardClick } from '../cardInteraction';
import { preventRepeatedEnter } from '../ime';
import { preloadTodayArt } from '../Fern';
import { WritingIcon } from '../writing/WritingIcon';
import { RecipientHistories } from '../api/request';
import { describeProblem, formatProblem, growthCopy, localWork, workColors, type WorkProblem } from './copy';
import { inheritHistory } from './history';
import { allWorks, Gallery } from './Gallery';
import { AppearancePanel } from './Appearance';
import { Preview, useReduced, type Draft } from './Preview';
import type { Composer, ImportRepair } from './Creator';
import { Exchange } from './Exchange';
import { useStudioLayout } from './useStudioLayout';
import './studio.css';

const Creator=lazy(()=>import('./Creator'));
type Tab='gallery'|'appearance'|'importTab'|'create';
type Edit=Draft & {incoming?:boolean; history?:WritingMessage[]; chatId?:string; previousChat?:Conversation; receipt?:WritingMessage};
export type ReplaceCheck=RefObject<(() => boolean) | null>;
type Props={initial:Garden;profileId:string;locale:Locale;state:Growth;readFailed:boolean;onApply:(keyboard:boolean)=>void;canReplace:ReplaceCheck;profileChanged:boolean};

export default function Studio({initial,profileId,locale,state,onApply,readFailed,canReplace,profileChanged}:Props) {
  const root=useRef<HTMLElement>(null);
  useStudioLayout(root);
  const reduced=useReduced();
  const revision=useRef(0);
  const composer=useRef<Composer|undefined>(undefined);
  const histories=useContext(RecipientHistories);
  const [generating,setGenerating]=useState(false);
  const t=growthCopy[locale],w=messages('writing')[locale];
  const [library,refresh]=useState(initial);
  const [brand,setBrand]=useState<string>();
  const [pending,selecting]=useState<string>();
  const [tool,setTool]=useState<Exclude<Tab,'create'>>('gallery');
  const [creating,setCreating]=useState(false);
  // Only the lazy editor needs a deferred render. Keep the current tool
  // visible while its module or the selected artwork is still loading.
  const editorReady=useDeferredValue(creating && !pending);
  const requested=creating?'create':tool;
  const tab=creating && editorReady?'create':tool;
  // Reuse only the measured first viewport. Returning from another tool
  // must not wait a frame for IntersectionObserver to rediscover cached art.
  const [front,setFront]=useState<number>();
  const ready=front!==undefined;
  const reveal=useCallback((count:number)=>setFront(size=>Math.max(count,size??0)),[]);
  const [filters,setFilters]=useState(allWorks);
  const [draft,set]=useState<Edit>(()=>({
    prepared:(isBuiltin(initial.selected)?cached(initial.selected):initial.works.get(initial.selected))??defaultArt,
    look:initial.looks.get(initial.selected)??{},
  }));
  // Another tab may clear the old chat while a separate creation is running.
  const displayed=useRef(draft);
  useLayoutEffect(()=>{displayed.current=draft;},[draft]);
  const undo=useRef<Edit[]>([]);
  const [input,change]=useState('');
  const editing=useRef<{id:string;look:Edit['look']}|undefined>(undefined);
  const renaming=useRef(false);
  const [failure,fail]=useState<WorkProblem|''|'conflict'>(''),[status,message]=useState<''|'changes'|'saved'>('');
  const error=failure==='conflict'?t.errors.conflict:failure && formatProblem(failure,locale);
  const [confirm,ask]=useState(false),[busy,wait]=useState(false);
  const removeButton=useRef<HTMLButtonElement>(null);
  const cancelRemoval=useRef<HTMLButtonElement>(null);
  const [repair,offer]=useState<ImportRepair>();
  const [stale,conflict]=useState(false);
  const {prepared,look}=draft, work=prepared.work, built=isBuiltin(work.id);
  const previous=library.works.get(work.id)?.work;
  const duplicateId=previous && draft.incoming;
  const older=!!(duplicateId && previous.revision>work.revision);
  const nameOk=work.name.trim().length>0;
  const dirtyText=!!input.trim();
  const canDuplicate=(built || !!previous) && !duplicateId && !stale;
  function updateInput(value:string,id?:string){
    if(id)editing.current={id,look};
    else if(!value.trim())editing.current=undefined;
    resetStatus();change(value);offer(undefined);
  }
  useLayoutEffect(()=>{
    const el=root.current!;
    const scheme=matchMedia('(prefers-color-scheme: dark)');
    const syncColor=()=>{
      const art=el.querySelector('.growth-preview .growth-art');
      const rgb=art && getComputedStyle(art).color.match(/^rgb\((\d+), (\d+), (\d+)\)$/);
      if(rgb)setBrand('#'+rgb.slice(1).map(n=>Number(n).toString(16).padStart(2,'0')).join(''));
    };
    const observer=new MutationObserver(syncColor);
    observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme','data-palette']});
    scheme.addEventListener('change',syncColor);syncColor();
    return ()=>{revision.current++;scheme.removeEventListener('change',syncColor);observer.disconnect();};
  },[]);
  function reportProblem(e:unknown){
    const issue=describeProblem(e);
    if(issue.kind==='work' && issue.code==='conflict'){conflict(true);fail('conflict');}
    else fail(issue);
    return issue;
  }
  useLayoutEffect(()=>{
    if(confirm){
      cancelRemoval.current?.focus({preventScroll:true});
      if(!root.current?.hasAttribute('data-sticky-footer'))cancelRemoval.current?.closest('.growth-bottom')?.scrollIntoView({block:'nearest'});
    }else if(error){
      root.current?.querySelector<HTMLElement>('.growth-exchange .growth-response,.growth-bottom .growth-alert')?.scrollIntoView({block:'nearest'});
    }
  },[confirm,error]);
  function keepWork(){
    ask(false);
    removeButton.current?.focus();
  }
  function resetStatus(){fail('');message('');ask(false);}
  function show(value:Tab) {
    setCreating(value==='create');
    if(value!=='create')setTool(value);
  }
  function selectTab(value:Tab) {
    if(requested===value)return;
    // Keep art imports pending across tool changes. Lock edits until selection resolves and
    // cancel AI requests on exit.
    if(!pending)revision.current++;
    setGenerating(false);resetStatus();show(value);
    // A sticky tab can be activated well down the gallery. Start each tool
    // at its first control without scrolling an already visible heading.
    const workspace=root.current?.querySelector('.growth-workspace');
    const header=document.querySelector('#root > header')?.getBoundingClientRect().bottom??0;
    if(workspace && workspace.getBoundingClientRect().top<header)workspace.scrollIntoView({block:'start',behavior:'instant'});
  }
  function edit(next:Edit,history=true) {
    revision.current++;resetStatus();
    if(history)undo.current=[...undo.current.slice(-19),displayed.current];
    set(next);
  }
  function undoEdit(){
    const back=undo.current.pop();
    if(back)edit(back,false);
  }
  async function select(id:string) {
    if(busy)return;
    const request=++revision.current;
    if(work.id===id && !draft.incoming){selecting(undefined);return;}
    resetStatus();
    try {
      let item=isBuiltin(id)?cached(id):library.works.get(id);
      if(!item && isBuiltin(id)){
        selecting(id);
        item=await loadBuiltin(id);
      }
      if(revision.current!==request)return;
      selecting(undefined);
      if(!item)throw new WorkError('id','damaged');
      edit({prepared:item,look:library.looks.get(id)??{}});
      offer(undefined);
    }catch(e){
      if(request===revision.current){selecting(undefined);reportProblem(e);}
    }
  }
  function replace(work:Work,record=true){
    edit({...draft,prepared:{...prepared,work},receipt:undefined},record);
  }
  function newCopy(){
    const source=localWork(work,t);
    return {...source,name:source.name.trim(),colors:workColors(work,look,brand),id:newId(),revision:1};
  }
  function copy(){
    edit({prepared:{...prepared,work:newCopy()},look});updateInput('');
  }
  async function run(parse:()=>Promise<Prepared>,keep:boolean,source?:File|string) {
    const request=++revision.current;
    wait(true);resetStatus();offer(undefined);
    try{
      let item=await parse();
      if(request!==revision.current)return;
      if(isBuiltin(restoredId(item.work.id)))item={...item,work:{...item.work,id:newId(),revision:1}};
      const localEdit=typeof source==='string' && item.work.id===editing.current?.id;
      const same=(keep || localEdit) && item.work.id===work.id;
      // A complete import supplies its own colours. Adding a stage keeps the current palette.
      const inherited=localEdit?editing.current?.look:library.looks.get(item.work.id);
      const nextLook=keep?look:{...inherited,colors:{}};
      edit({...(same?draft:{incoming:true}),prepared:item,look:nextLook,receipt:undefined});
      updateInput('');message('changes');
    }catch(e){
      if(request!==revision.current)return;
      const issue=reportProblem(e);
      if(!keep && source){
        const raw=typeof source==='string'?source:source.size<=60_000 && /\.(json|svg)$/i.test(source.name)?await source.text().catch(()=>''):'';
        if(request===revision.current && raw && raw.length<=60_000)offer({raw,issue});
      }
    }finally{wait(false);}
  }
  async function save(kind:'store'|'apply'|'delete'|'copy',keyboard=false){
    if(busy)return;
    const request=++revision.current;
    wait(true);resetStatus();
    try{
      const removing=kind==='delete';
      if(older && kind!=='copy' && !removing)throw new WorkError('revision','older');
      const fresh=kind==='copy';
      const value:Work|undefined=fresh?newCopy():built?undefined:{
        ...work,name:work.name.trim(),revision:previous && previous!==work?Math.max(work.revision,previous.revision+1):work.revision,
      };
      const expected=stale && fresh?(await readGarden(profileId)).stamp:library.stamp;
      if(request!==revision.current)return;
      const nextLook=look.colors?{...look,colors:Object.fromEntries(Object.entries(look.colors).filter(([k])=>Object.hasOwn(work.colors,k)))}:look;
      await commitGarden(profileId,expected,removing?{id:work.id,remove:true}:
        {id:value?.id??work.id,work:value,apply:kind==='apply',look:nextLook,chatTarget:work.id,
          previousChat:draft.previousChat,chat:draft.history?.length?{id:draft.chatId??crypto.randomUUID(),messages:draft.history,
            updated:draft.previousChat?.messages===draft.history?draft.previousChat.updated:Date.now()}:undefined});
      if(fresh && value)inheritHistory(histories,work.id,value.id,draft.chatId);
      if(request!==revision.current)return;
      if(kind==='apply'){
        await preloadTodayArt(profileId);
        if(request===revision.current)onApply(keyboard);
        return;
      }
      const next=await readGarden(profileId);
      refresh(next);conflict(false);undo.current=[];updateInput('');
      const id=removing?next.selected:value!.id;
      edit({prepared:isBuiltin(id)?await loadBuiltin(id):next.works.get(id)??defaultArt,look:next.looks.get(id)??{}},false);
      setFilters(removing?allWorks:{...allWorks,source:'mine'});
      message('saved');show('gallery');
    }catch(e){reportProblem(e);}
    finally{wait(false);}
  }
  const locked=busy || !!pending || generating;
  // Browsing another tile is safe. Only an explicit save can commit artwork or its conversation.
  useImperativeHandle(canReplace,()=>()=>{
    if(locked || dirtyText || draft.incoming)return false;
    if(!built && work!==previous && (!previous || Object.entries(work).some(([key,value])=>value!==previous[key as keyof Work])))return false;
    if(draft.history?.length && draft.history!==draft.previousChat?.messages)return false;
    const brief=composer.current;
    if(brief?.id===work.id && (brief.text.trim() || brief.question?.owner===work))return false;
    const appearance=(value:Edit['look']={})=>JSON.stringify({...defaultLook,...value,colors:workColors(work,value,brand)}).toLowerCase();
    return appearance(look)===appearance(library.looks.get(work.id));
  });
  const prior=undo.current.at(-1);
  const saveBlocked=!nameOk || older || stale || dirtyText;
  const warning=!nameOk?t.needsName:older?t.errors.older:stale?t.errors.conflict:'';
  const footerError=tab==='importTab' && error?'':error||warning;
  return <section ref={root} className="settings-page growth-studio" onKeyDownCapture={preventRepeatedEnter} data-picker-region="" aria-busy={locked || !ready} inert={!ready}>
      <SettingsHeading title={t.setting} locale={locale}>
        <button type="button" className="growth-icon" aria-label={w.undo} title={w.undo} disabled={!undo.current.length || locked} onClick={undoEdit}>
          <WritingIcon name="undo"/>
        </button>
      </SettingsHeading>
      {profileChanged && <p role="status" className="muted growth-profile-notice">{t.profileChanged}</p>}
      {(library.damaged || readFailed) && <p role="alert" className="error">{t.errors.damaged}</p>}
      <div className="growth-workspace">
        <Preview reducedMotion={reduced} draft={draft} state={state} locale={locale}/>
        <section className="growth-tools" data-picker-tools="" aria-label={t[tab]}>
          <div className="growth-tabs" role="group" aria-label={t.setting}>
            {(['gallery','appearance','importTab','create'] as const).map(key=><button type="button" key={key} data-tab={key}
              aria-pressed={key===requested} disabled={busy} onClick={()=>selectTab(key)}><span>{t[key]}</span></button>)}
          </div>
          <Suspense fallback={null}>
            <div className="growth-section" key={tab} aria-busy={tab!==requested} inert={busy || tab!==requested || (!!pending && tab!=='gallery')}>
              {!built && tab!=='create' && <div className="growth-manage" inert={!!pending}>
                <input dir="auto" aria-label={w.rename} value={work.name} maxLength={64} aria-invalid={!nameOk}
                  placeholder={t.untitled} onFocus={()=>{renaming.current=false;}} onChange={e=>{
                    replace({...work,name:e.target.value},!renaming.current);renaming.current=true;
                  }}/>
                <SettingsPicker floating label={t.category} value={work.category} onChange={value=>replace({...work,category:value as Work['category']})}
                  options={[{value:'plant',label:t.plant},{value:'animal',label:t.animal}]}/>
                {tab!=='importTab' && canDuplicate && <button type="button" className="button" disabled={dirtyText} onClick={copy}>{w.duplicate}</button>}
                {previous && !draft.incoming && !stale && <button type="button" ref={removeButton} className="button service-danger" disabled={dirtyText} onClick={()=>ask(true)}>{t.delete}</button>}
              </div>}
              {tab==='gallery' && <Gallery filters={filters} setFilters={setFilters} locale={locale} library={library}
                front={front??0} onReady={reveal} current={pending??work.id} onSelect={id=>void select(id)}/>}
              {tab==='appearance' && <AppearancePanel reduced={reduced} t={t} confirm={w.confirm} draft={{...draft,brand}} edit={(look,record)=>edit({...draft,look,receipt:undefined},record)}/>}
              {tab==='importTab' && <Exchange draft={{...draft,brand}} locale={locale} input={input} change={updateInput}
                run={(fn,keep,source)=>void run(fn,keep,source)} fail={reportProblem} duplicate={canDuplicate?copy:undefined}
                error={error} repair={repair && <button className="button" type="button" disabled={busy} onClick={()=>selectTab('create')}>{t.create} · {t.fix}</button>}/>}
              {tab==='create' && <Creator composer={composer} running={generating} start={setGenerating} history={draft.history} locale={locale} draft={{...draft,brand}} revision={revision} profileId={profileId} original={repair}
                  saved={!!previous && !draft.incoming} chatId={draft.chatId} previousChat={draft.previousChat}
                  change={draft.receipt && prior ? {line:draft.receipt,before:prior,undo:undoEdit,locked} : undefined}
                  onHistory={(chat,opened)=>set({...draft,history:chat.messages,chatId:chat.id,previousChat:opened?chat:draft.previousChat,
                    receipt:draft.receipt && chat.messages.includes(draft.receipt) ? draft.receipt : undefined})}
                  onRemoved={id=>{
                    // Undo restores artwork, never a deleted conversation.
                    const forget=(item:Edit)=>item.prepared.work.id===work.id && item.chatId===id
                      ? {...item,history:undefined,chatId:undefined,previousChat:undefined,receipt:undefined} : item;
                    undo.current=undo.current.map(forget);
                    set(forget);
                  }}
                  onDraft={(result,keep,history,repaired)=>{
                    const chatId=keep && draft.chatId?draft.chatId:crypto.randomUUID();
                    if(keep)inheritHistory(histories,work.id,result.work.id,draft.chatId);
                    edit({prepared:result,history,receipt:history.at(-1),chatId,previousChat:keep?draft.previousChat:undefined,
                      look:keep?{...look,colors:{}}:{},incoming:keep && draft.incoming});
                    if(repaired)updateInput('');
                  }}/>}
            </div>
          </Suspense>
          <div className="growth-bottom" data-picker-foot="">
            {footerError && <div className="growth-alert" role="alert">{footerError}</div>}
            {dirtyText && tab!=='importTab' && <div className="growth-review">
              {t.unchecked}<button type="button" className="growth-text" onClick={()=>selectTab('importTab')}>{t.review}</button>
            </div>}
            {status && <span role="status" className={status==='changes'?'sr-only':'muted'}>{status==='changes'?t.changes:w.saved}</span>}
            {confirm?<><div className="growth-confirm" role="alert">{t.confirm} {t.removeNote}</div>
              <div className="growth-commands" onKeyDown={e=>{if(e.key==='Escape')keepWork();}}>
                <button type="button" ref={cancelRemoval} className="button" onClick={keepWork}>{w.cancel}</button>
                <button type="button" className="button service-danger growth-danger" disabled={busy} onClick={()=>void save('delete')}>{t.delete}</button>
              </div></>:
              <div className="growth-commands"><a className="button" href="/settings">{w.cancel}</a>
                {(!built || stale) && <button type="button" className="button" disabled={locked || !nameOk || dirtyText} onClick={()=>void save(duplicateId||stale?'copy':'store')}>
                  {duplicateId||stale?t.newCopy:previous?w.save:t.saveOnly}
                </button>}
                <button type="button" className="primary" disabled={locked || saveBlocked} onClick={event=>void save('apply',keyboardClick(event.nativeEvent))}>{duplicateId?t.update+' · ':''}{t.apply}</button>
              </div>}
          </div>
        </section>
      </div>
  </section>;
}
