import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { messages } from '../../locales';
import { removeChat, type Conversation } from '../../data/assistantChats';
import { ChatHistory } from '../writing/ChatHistory';
import { WritingIcon } from '../writing/WritingIcon';
import { assistantInput, assistantReply, guardPrompt } from '../../growth/assistant';
import { productionPrompt, type Brief } from '../../growth/instructions';
import { newId, WorkError, type Work } from '../../growth/work';
import type { Prepared } from '../../growth/assets';
import { isBuiltin } from '../../growth/catalogue';
import type { Locale } from '../../shared/locale';
import { writingAiRequest, writingConversationLimit, writingMessageLimit, type WritingMessage } from '../../shared/writingAi';
import { AssistantModelPicker, AssistantModelSettings, useAssistantModels } from '../api/AssistantModels';
import { providerFailureText, streamProvider } from '../api/provider';
import { growthCopy, localWork, problem, workColors } from './copy';
import type { Draft } from './Preview';
import '../viewSwitch.css';
import '../writing/panel.css';
import '../writing/assistant.css';

type Repair={raw:string;error:string};
type Question = {id:string;model:string;detail:NonNullable<Brief['clarification']>};
export type Composer = {id:string;text:string;reference:boolean;question?:Question};
type Props = {
  composer:RefObject<Composer|undefined>; running:boolean; start:(active:boolean)=>void;
  draft:Draft; profileId:string; locale:Locale; revision:RefObject<number>; original?:Repair;
  saved:boolean; chatId?:string; onHistory:(chat?:Conversation)=>void;
  history?:WritingMessage[]; onDraft:(value:Prepared,keep:boolean,history:WritingMessage[],repaired:boolean)=>void;
};
type Task = {brief:Brief;repair?:Repair;owner?:Work;base?:Work;context?:WritingMessage[]};
const noHistory:WritingMessage[]=[];
function conversation(detail:Brief['clarification']):WritingMessage[] {
  return detail?[{role:'user',content:detail.request},{role:'assistant',content:detail.question}]:noHistory;
}
export default function Creator({draft,profileId,locale,revision,original,composer,running,start,history=noHistory,onDraft,saved:stored,chatId,onHistory}:Props) {
  const t=growthCopy[locale],w=messages('writing')[locale],work=draft.prepared.work;
  const [error,setError]=useState(''),[status,show]=useState('');
  const api=useAssistantModels(profileId,()=>setError(w.error));
  const trigger=useRef<HTMLButtonElement>(null);
  const back=useRef<HTMLButtonElement>(null);
  const [config,setConfig]=useState(false);
  const [browsing,browse]=useState(false);
  const scope={profileId,area:'growth' as const,target:work.id};
  useLayoutEffect(()=>{if(config)back.current?.focus();},[config]);
  function finishConfig(){setConfig(false);requestAnimationFrame(()=>trigger.current?.focus());}
  const [saved]=useState(()=>!original && composer.current?.id===work.id?composer.current:undefined);
  const [text,setText]=useState(saved?.text??'');
  const [reference,based]=useState(saved?.reference??(!isBuiltin(work.id) && !original));
  const [pending,ask]=useState(saved?.question);
  const question=pending?.id===work.id && pending.model===api.selectedModel?pending.detail:undefined;
  const input=useRef<HTMLTextAreaElement>(null);
  // Keep the brief during a visit, but never credentials, attachments or
  // permission to transmit them when the user switches tools.
  useLayoutEffect(()=>{composer.current={id:work.id,text,reference,question:pending};},[composer,work.id,text,reference,pending]);
  const log=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    if(running || config || (!question && !history.length))return;
    input.current?.parentElement?.scrollIntoView({block:'nearest',behavior:'instant'});
    if(question && !matchMedia('(pointer:coarse)').matches)input.current?.focus({preventScroll:true});
  },[question,running,config,history]);
  const response=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{if(log.current)log.current.scrollTop=log.current.scrollHeight;},[history,config,question,reference]);
  useLayoutEffect(()=>{
    if(error || status || running)response.current?.scrollIntoView({block:'nearest',behavior:'instant'});
  },[error,status,running]);
  const [repair,setRepair]=useState<Repair|undefined>(original);
  const [attachmentSource,sendImages]=useState<Work>();
  const attach=attachmentSource===work;
  const [last,remember]=useState<Task>();
  const task=useRef<AbortController|undefined>(undefined);
  const images=Object.values(work.assets??{}).some(s=>s.startsWith('data:image/'));
  const secrets=api.credentials.map(c=>c.key);
  const brief:Brief={category:reference?work.category:undefined,description:text.trim(),locale,reference,clarification:question,
    decide:text.trim()===t.decide || undefined};
  const version=revision.current;
  useLayoutEffect(()=>()=>{task.current?.abort();task.current=undefined;},[version,api.selectedModel]);
  useEffect(()=>{start(false);},[version,api.selectedModel,start]);
  function cancel(){task.current?.abort();task.current=undefined;start(false);show(messages('structure')[locale].stopped);}
  async function copy(){
    setError('');show('');
    try{
      const content=productionPrompt(brief);
      guardPrompt(content,secrets);
      await navigator.clipboard.writeText(content);
      show(reference?t.copied+' · '+t.uploaded:t.copied);
    }catch(e){setError(e instanceof WorkError?problem(e,locale):messages('treeDiagram')[locale].copyFailed);}
  }
  async function send(request:Task){
    const active=api.active;
    if(!active || task.current || api.switching || !api.ready || version!==revision.current)return;
    const op=new AbortController();
    task.current=op;
    const signal=AbortSignal.any([op.signal,AbortSignal.timeout(115000)]);
    const current=()=>op===task.current && !op.signal.aborted && version===revision.current;
    let raw='';
    // Regeneration starts from the same input, not from its previous output.
    const base=request.base??{...localWork(work,t),colors:workColors(work,draft.look,draft.brand)};
    const prior=request.context??history;
    const repeat={...request,base,context:prior};
    remember({...repeat,owner:work});start(true);setError('');show('');
    try{
      const {item,credential}=active;
      const {content,attachments,canAsk}=assistantInput(request.brief,base,reference && attach,request.repair);
      if(content.length>writingConversationLimit)throw new WorkError('JSON','large');
      guardPrompt(content,secrets);
      const context=request.brief.reference?prior.slice(-8).map(m=>({...m,content:m.content.slice(0,4000)})):[];
      while(context.length && context.reduce((n,m)=>n+m.content.length,content.length)>writingConversationLimit)context.splice(0,2);
      const messages:WritingMessage[]=[...context];
      for(let offset=0;offset<content.length;offset+=writingMessageLimit)
        messages.push({role:'user',content:content.slice(offset,offset+writingMessageLimit)});
      guardPrompt(JSON.stringify(context),secrets);
      const body=writingAiRequest.parse({provider:item.provider,model:item.model,baseUrl:item.baseUrl,key:credential.key,
        messages,attachments,
        ...(api.selectedEffort && {effort:api.selectedEffort,adaptive:item.effort?.adaptive})});
      raw=await streamProvider('/api/ai/growth',body,signal);
      if(!current())return;
      signal.throwIfAborted();
      guardPrompt(raw,secrets);
      const result=await assistantReply(raw,request.brief.reference?base:undefined,request.brief.scope,canAsk);
      if(!current())return;
      if('question' in result){
        ask({id:work.id,model:api.selectedModel,detail:{request:request.brief.description,question:result.question}});
        remember(undefined);setRepair(undefined);setText('');sendImages(undefined);
        return;
      }
      guardPrompt(JSON.stringify(result.work),secrets);
      if(!request.brief.reference || isBuiltin(base.id))result.work={...result.work,id:newId(),revision:1};
      remember({...repeat,owner:result.work});
      setRepair(undefined);setText('');based(true);ask(undefined);show('');sendImages(undefined);
      const transcript=request.brief.reference?prior:[];
      onDraft(result,request.brief.reference,[...transcript,...conversation(request.brief.clarification),{role:'user',content:request.brief.description||t.fix},
        {role:'assistant',content:t.changes+' · '+result.work.name}],!!original && request.repair===original);
    }catch(e){
      if(!current())return;
      if(e instanceof WorkError){
        setError(problem(e,locale));
        if(raw && e.code!=='secret' && raw.length<=60_000)setRepair({raw,error:e.message});
      }else setError(providerFailureText(e,w,w.error));
    }finally{
      if(task.current===op){task.current=undefined;start(false);}
    }
  }
  const blocked=!api.active || !api.ready || api.error || api.switching;
  const retry=last?.owner===work && (!text.trim() || text.trim()===last.brief.description)?last:undefined;
  function mode(value:boolean){
    if(value===reference)return;
    based(value);ask(undefined);sendImages(undefined);show('');setError('');remember(undefined);setRepair(value?undefined:original);
  }
  return <div key={config?'models':'composer'} className="growth-create writing-panel" aria-busy={!api.ready || running}>
    {config?<div className="writing-chat growth-models" onKeyDown={e=>{
      if(e.key==='Escape' && !e.defaultPrevented)finishConfig();
    }}>
      <button type="button" ref={back} className="growth-text" onClick={finishConfig} aria-label={w.back+' · '+t.create}>
        <WritingIcon name="back"/>{t.create}
      </button>
      <AssistantModelSettings api={api} t={w} locale={locale} visible onDone={finishConfig}/>
    </div>:<>
      <div className="view-switch" role="group" aria-label={t.create}>
        <button type="button" aria-pressed={!reference} disabled={running} onClick={()=>mode(false)}>{t.blank}</button>
        <button type="button" aria-pressed={reference} disabled={running} onClick={()=>mode(true)}>{t.based}</button>
      </div>
      {stored && <div className="growth-actions">
        <button type="button" className="growth-text" disabled={running} aria-expanded={browsing}
          onClick={()=>browse(!browsing)}><WritingIcon name="history"/>{w.chatHistory}</button>
        {chatId && <button type="button" className="growth-text" disabled={running} onClick={async()=>{
          try { await removeChat(scope,chatId); onHistory(); remember(undefined); ask(undefined); }
          catch { setError(w.chatSaveFailed); }
        }}>{w.reset}</button>}
      </div>}
      {stored && browsing && <ChatHistory scope={scope} locale={locale} disabled={running} onChoose={chat=>{
        onHistory(chat); based(true); ask(undefined); remember(undefined); sendImages(undefined); browse(false);
      }}/>}
      <div ref={log} className="growth-chat" role="log" aria-label={t.create}>
        {[...(reference?history:[]),...conversation(question)].map((m,i)=><p key={i} className="writing-chat-message" dir="auto" data-role={m.role}>{m.content}</p>)}
      </div>
      {question && !text.trim() && <button type="button" className="button growth-delegate" disabled={blocked || running} onClick={()=>{
        setText(t.decide);void send({brief:{...brief,description:t.decide,decide:true}});
      }}>{t.decide}</button>}
      <div className="writing-chat-compose">
        <textarea ref={input} rows={4} dir="auto" aria-label={t.description} placeholder={t.description} maxLength={4000}
          value={text} disabled={running} onChange={e=>{setText(e.target.value);show('');setError('');}}
          onKeyDown={e=>{
            if(e.key!=='Enter' || e.shiftKey || e.nativeEvent.isComposing || e.keyCode===229 || !text.trim() || blocked || running)return;
            e.preventDefault();void send({brief});
          }}/>
        {images && reference && <label className="growth-toggle"><span>{t.attach}</span>
          <input type="checkbox" checked={attach} disabled={running} onChange={e=>sendImages(e.target.checked?work:undefined)}/>
        </label>}
        <div className="writing-compose-actions">
          <div className="writing-compose-options growth-agent-bar">
            {api.ready && <AssistantModelPicker api={api} t={w} trigger={trigger} disabled={running} onOpen={()=>setConfig(true)}/>}
            {!!api.available.length && <button type="button" aria-label={w.models} title={w.models} className="growth-icon growth-setup"
              disabled={running} onClick={()=>setConfig(true)}><WritingIcon name="sliders"/></button>}
          </div>
          {running?<button key="stop" type="button" className="primary writing-icon-button growth-stop" aria-label={w.stop} title={w.stop} onClick={cancel}>
            <WritingIcon name="stop"/>
          </button>:<button key="send" type="button" className="primary writing-icon-button" aria-label={w.send} title={w.send}
              disabled={blocked || !text.trim()} onClick={()=>void send({brief})}><WritingIcon name="send"/></button>}
        </div>
      </div>
      {api.error && !error && <div className="growth-alert" role="alert">{w.error}</div>}
      {(running || error || status || retry || repair) && <div className="growth-actions growth-response" ref={response}>
        {(running || status) && <span role="status" className="muted">{running?w.running:status}</span>}
        {error && <div className="growth-alert" role="alert">{error}</div>}
        {!running && retry && <button type="button" className="button growth-retry" disabled={blocked} onClick={()=>void send(retry)}>{error?w.retry:w.regenerate}</button>}
        {!running && repair && <button type="button" className="button" disabled={blocked}
          onClick={()=>void send({brief:{...(repair===original?{locale,reference:false}:brief),description:text.trim()||t.fix},repair})}>{t.textRepair}</button>}
      </div>}
      <div className="growth-actions">
        <button type="button" className="button" onClick={()=>void copy()} disabled={running || !api.ready}>{t.copy}</button>
      </div>
    </>}
  </div>;
}
