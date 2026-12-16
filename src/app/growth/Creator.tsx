import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { messages } from '../../locales';
import { removeChat, type Conversation } from '../../data/assistantChats';
import { ChatHistory } from '../writing/ChatHistory';
import { useChatScroll } from '../api/useChatScroll';
import { ChatReply } from '../writing/ChatReply';
import { ChatProgress, ReplyActions, JumpToLatest } from '../writing/ChatControls';
import { WritingIcon } from '../writing/WritingIcon';
import { artworkDiscussion, artworkAnswer, artworkIntent, assistantInput, assistantReply, guardPrompt } from '../../growth/assistant';
import { productionPrompt, type Brief } from '../../growth/instructions';
import { newId, WorkError, type Work } from '../../growth/work';
import type { Prepared } from '../../growth/assets';
import { isBuiltin } from '../../growth/catalogue';
import type { Locale } from '../../shared/locale';
import { assistantMessages, assistantQuestion, writingAiRequest, writingConversationLimit, writingMessageLimit, type WritingMessage } from '../../shared/writingAi';
import { AssistantModelPicker, AssistantModelSettings, useAssistantModels } from '../api/AssistantModels';
import { replyFailureText, validatedReply } from '../api/provider';
import { useAssistantRequests } from '../api/request';
import { growthCopy, localWork, problem, workColors } from './copy';
import type { Draft } from './Preview';
import '../viewSwitch.css';
import '../writing/panel.css';
import '../writing/assistant.css';

type Repair={raw:string;error:string};
type RepairOffer={value:Repair;imported:boolean;brief?:Brief};
type Question = {owner:Work;model:string;detail:NonNullable<Brief['clarification']>};
export type Composer = {id:string;text:string;reference:boolean;question?:Question};
type Props = {
  composer:RefObject<Composer|undefined>; running:boolean; start:(active:boolean)=>void;
  draft:Draft; profileId:string; locale:Locale; revision:RefObject<number>; original?:Repair;
  saved:boolean; chatId?:string; onHistory:(chat?:Conversation)=>void;
  onRemoved:(id:string)=>void;
  history?:WritingMessage[]; onDraft:(value:Prepared,keep:boolean,history:WritingMessage[],repaired:boolean)=>void;
};
type Task = {brief:Brief;repair?:RepairOffer;owner?:Work;base?:Work;context?:WritingMessage[]};
const noHistory:WritingMessage[]=[];
function conversation(detail:Brief['clarification']):WritingMessage[] {
  return detail?[{role:'user',content:detail.request},{role:'assistant',content:detail.question}]:noHistory;
}
export default function Creator({draft,profileId,locale,revision,original,composer,running,start,history=noHistory,onDraft,saved:stored,chatId,onHistory,onRemoved}:Props) {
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
  const question=pending?.owner===work && pending.model===api.selectedModel?pending.detail:undefined;
  const input=useRef<HTMLTextAreaElement>(null);
  // Keep the brief during a visit, but never credentials, attachments or
  // permission to transmit them when the user switches tools.
  useLayoutEffect(()=>{composer.current={id:work.id,text,reference,question:pending};},[composer,work.id,text,reference,pending]);
  const {thread:log,pinThread,jump}=useChatScroll(!config,running,question ?? history.at(-1));
  useLayoutEffect(()=>{
    if(running || config || (!question && !history.length))return;
    input.current?.parentElement?.scrollIntoView({block:'nearest',behavior:'instant'});
    if(question && !matchMedia('(pointer:coarse)').matches)input.current?.focus({preventScroll:true});
  },[question,running,config,history]);
  const response=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    if(error || status || running)response.current?.scrollIntoView({block:'nearest',behavior:'instant'});
  },[error,status,running]);
  const [repair,setRepair]=useState<RepairOffer|undefined>(()=>original && {value:original,imported:true});
  const [attachmentSource,sendImages]=useState<Work>();
  const attach=attachmentSource===work;
  const [last,remember]=useState<Task>();
  const requests=useAssistantRequests(profileId,api.active);
  const images=Object.values(work.assets??{}).some(s=>s.startsWith('data:image/'));
  const secrets=api.credentials.map(c=>c.key);
  const brief:Brief={category:reference?work.category:undefined,description:text.trim(),locale,reference,clarification:question,
    ...(reference && artworkIntent(question?.request??text,work)),
    ...(reference && !question && assistantQuestion(text) && {readOnly:true}),
    decide:text.trim()===t.decide || undefined};
  const version=revision.current;
  const credential=api.active?.credential;
  const recipient=useRef(credential);
  const source=useRef(work);
  useLayoutEffect(()=>{
    const prior=recipient.current;
    recipient.current=credential;
    const switched=prior && (prior.id!==credential?.id || prior.key!==credential.key || prior.baseUrl!==credential.baseUrl);
    if(switched || source.current!==work){
      source.current=work;
      remember(last=>!switched && last?.owner===work?last:undefined);
      ask(undefined);sendImages(undefined);setError('');show('');
      setRepair(original && {value:original,imported:true});
    }
  },[credential,original,work]);
  useLayoutEffect(()=>{requests.cancel('scope');},[requests,version,chatId]);
  function cancel(){requests.cancel();}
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
    if(!active || requests.pending() || api.switching || !api.ready || version!==revision.current)return;
    const op=requests.begin(reason=>{
      start(false);
      if(reason==='stop')show(messages('structure')[locale].stopped);
    });
    if(!op)return;
    const {signal}=op;
    const current=()=>op.current() && version===revision.current;
    let raw='';
    // Regeneration starts from the same input, not from its previous output.
    const base=request.base??{...localWork(work,t),colors:workColors(work,draft.look,draft.brand)};
    const prior=request.context??history;
    const repeat={...request,base,context:prior};
    pinThread.current=true;
    remember({...repeat,owner:work});start(true);setError('');show('');
    try{
      const {item,credential}=active;
      const {content,attachments,canAsk}=assistantInput(request.brief,base,reference && attach && (!request.base || request.base.assets===work.assets),request.repair?.value);
      if(content.length>writingConversationLimit)throw new WorkError('JSON','large');
      guardPrompt(content,secrets);
      const messages=assistantMessages(request.brief.reference?prior:[],content,8,4000);
      guardPrompt(JSON.stringify(messages.slice(0,-1)),secrets);
      if(content.length>writingMessageLimit){
        const end=writingMessageLimit-Number(/[\uD800-\uDBFF]/.test(content[writingMessageLimit-1]));
        messages.splice(-1,1,{role:'user',content:content.slice(0,end)},{role:'user',content:content.slice(end)});
      }
      const body=writingAiRequest.parse({provider:item.provider,model:item.model,anthropicMaxTokens:item.anthropicMaxTokens,baseUrl:item.baseUrl,key:credential.key,
        messages,attachments,...(request.brief.readOnly && !request.repair && {intent:'ask'}),
        ...(api.selectedEffort && {effort:api.selectedEffort,adaptive:item.effort?.adaptive})});
      const result=await validatedReply('/api/ai/growth',body,signal,async text=>{
        if(!current())throw Error('STALE');
        raw=text;
        guardPrompt(raw,secrets);
        const discussion=!request.repair && request.brief.reference && artworkDiscussion(raw);
        if(discussion || request.brief.readOnly && !request.repair)return {answer:discussion || artworkAnswer(raw)};
        return assistantReply(raw,request.brief.reference?base:undefined,request.brief.scope,canAsk);
      },error=>error instanceof WorkError && error.code==='invalid' && ['JSON','edits','answer','question'].includes(error.field));
      if(!current())return;
      signal.throwIfAborted();
      if('answer' in result){
        const content=result.answer;
        guardPrompt(content,secrets);
        onHistory({id:chatId??crypto.randomUUID(),updated:Date.now(),messages:[
          ...prior,{role:'user',content:request.brief.description},{role:'assistant',content},
        ]});
        setText('');ask(undefined);setRepair(undefined);sendImages(undefined);
        return;
      }
      if('question' in result){
        guardPrompt(result.question,secrets);
        ask({owner:work,model:api.selectedModel,detail:{request:request.brief.description,question:result.question}});
        remember(undefined);setRepair(undefined);setText('');sendImages(undefined);
        return;
      }
      guardPrompt(JSON.stringify(result.work),secrets);
      if(!request.brief.reference || isBuiltin(base.id))result.work={...result.work,id:newId(),revision:1};
      remember({...repeat,owner:result.work});
      setRepair(undefined);setText('');based(true);ask(undefined);show('');sendImages(undefined);
      const transcript=request.brief.reference?prior:[];
      onDraft(result,request.brief.reference,[...transcript,...conversation(request.brief.clarification),{role:'user',content:request.brief.description||t.fix},
        {role:'assistant',content:t.changes+' · '+result.work.name}],!!original && !!request.repair?.imported);
    }catch(e){
      if(!current())return;
      if(e instanceof WorkError){
        setError(problem(e,locale));
        if(raw && !request.brief.readOnly && e.code!=='secret' && raw.length<=60_000){
          setRepair({value:{raw,error:e.message},imported:!!request.repair?.imported,brief:request.brief});
        }
      }else setError(replyFailureText(signal.reason ?? e,locale,w.error));
    }finally{
      if(op.finish())start(false);
    }
  }
  const blocked=!api.active || !api.ready || api.error || api.switching;
  function forgetChat(id:string) {
    onRemoved(id);
    if(id===chatId){remember(undefined);ask(undefined);setRepair(undefined);}
  }
  const retry=last?.owner===work && (!text.trim() || text.trim()===last.brief.description)?last:undefined;
  function mode(value:boolean){
    if(value===reference)return;
    pinThread.current=true;
    based(value);ask(undefined);sendImages(undefined);show('');setError('');remember(undefined);
    setRepair(!value && original?{value:original,imported:true}:undefined);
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
          try { await removeChat(scope,chatId); forgetChat(chatId); }
          catch { setError(w.chatSaveFailed); }
        }}>{w.reset}</button>}
      </div>}
      {stored && browsing && <ChatHistory scope={scope} locale={locale} disabled={running} onRemoved={forgetChat} onChoose={chat=>{
        pinThread.current=true;
        onHistory(chat); based(true); ask(undefined); remember(undefined); sendImages(undefined); browse(false);
      }}/>}
      <div ref={log} className="growth-chat" role="log" tabIndex={0} aria-label={t.create}>
        {[...(reference?history:[]),...conversation(question)].map((m,i)=>m.role==='assistant'
          ? <div key={i} className="writing-chat-message" dir="auto" data-role={m.role}><ChatReply text={m.content}/><ReplyActions locale={locale} text={m.content}/></div>
          : <p key={i} className="writing-chat-message" dir="auto" data-role={m.role}>{m.content}</p>)}
      </div>
      <JumpToLatest label={w.jumpLatest} jump={jump}/>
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
        {running ? <ChatProgress label={w.running}/>
          : status && <span role="status" className="muted">{status}</span>}
        {error && <div className="growth-alert" role="alert">{error}</div>}
        {!running && retry && <button type="button" className="button growth-retry" disabled={blocked} onClick={()=>void send(retry)}>{error?w.retry:w.regenerate}</button>}
        {!running && repair && <button type="button" className="button" disabled={blocked}
          onClick={()=>void send({brief:{...repair.brief??{locale,reference:false},description:text.trim()||repair.brief?.description||t.fix},repair})}>{t.textRepair}</button>}
      </div>}
      <div className="growth-actions">
        <button type="button" className="button" onClick={()=>void copy()} disabled={running || !api.ready}>{t.copy}</button>
      </div>
    </>}
  </div>;
}
