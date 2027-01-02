import { useEffectEvent, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { liveQuery } from 'dexie';
import { messages } from '../../locales';
import { isChatRemoved, removeChat, type Conversation } from '../../data/assistantChats';
import { ChatHistory, useClearChat } from '../writing/ChatHistory';
import { isImeKey, preventRepeatedEnter } from '../ime';
import { useChatScroll } from '../api/useChatScroll';
import { ChatReply } from '../writing/ChatReply';
import { ChangeReceipt, ChatFeedback, ChatProgress, ChatSubmit, ReplyActions, JumpToLatest } from '../writing/ChatControls';
import { WritingIcon } from '../writing/WritingIcon';
import { artworkDiscussion, artworkAnswer, artworkIntent, artworkQuestion, assistantInput, assistantReply, guardPrompt } from '../../growth/assistant';
import { productionPrompt, type Brief } from '../../growth/instructions';
import { newId, WorkError, type Work } from '../../growth/work';
import type { Prepared } from '../../growth/assets';
import { isBuiltin } from '../../growth/catalogue';
import type { Locale } from '../../shared/locale';
import { containsCredential } from '../../shared/assistant';
import { assistantMessages, writingConversationLimit, writingMessageLimit, type WritingMessage } from '../../shared/writingAi';
import { AssistantModelPicker, AssistantModelSettings, useAssistantModels } from '../api/AssistantModels';
import { describeReplyFailure, formatReplyFailure, resolveMcp, validatedReply, type ReplyFailure } from '../api/provider';
import { modelConnection, prepareAssistant } from '../api/agent';
import { useAssistantMcp } from '../api/AssistantMcp';
import { sameHistoryRecipient, sameRecipient, useAssistantRequests, useRecipientHistory, type HistoryRecipient } from '../api/request';
import { historyScope } from './history';
import { describeProblem, formatProblem, growthCopy, localWork, workColors, workName, type WorkProblem } from './copy';
import { previewAt } from '../../growth/progress';
import { Artwork } from './Artwork';
import type { Draft } from './Preview';
import '../viewSwitch.css';
import '../writing/panel.css';
import '../writing/assistant.css';

type Repair={raw:string;error:string};
export type ImportRepair={raw:string;issue:WorkProblem};
type RepairOffer={value:Repair;imported:boolean;brief?:Brief};
type Failure=''|'error'|'chatSaveFailed'|'copyFailed'|WorkProblem|{reply:ReplyFailure};
type Question = {owner:Work;recipient:HistoryRecipient;detail:NonNullable<Brief['clarification']>};
export type Composer = {id:string;text:string;reference:boolean;chatId?:string;question?:Question};
type Props = {
  composer:RefObject<Composer|undefined>; running:boolean; start:(active:boolean)=>void;
  draft:Draft; profileId:string; locale:Locale; revision:RefObject<number>; original?:ImportRepair;
  saved:boolean; chatId?:string; previousChat?:Conversation; onHistory:(chat:Conversation,opened?:boolean)=>void;
  change?:{line:WritingMessage;before:Draft;undo:()=>void;locked:boolean};
  onRemoved:(id:string)=>void;
  history?:WritingMessage[]; onDraft:(value:Prepared,keep:boolean,history:WritingMessage[],repaired:boolean)=>void;
};
type Task = {brief:Brief;repair?:RepairOffer;owner?:Work;base?:Work;context?:WritingMessage[];reply?:WritingMessage};
const noHistory:WritingMessage[]=[];
function conversation(detail:Brief['clarification']):WritingMessage[] {
  return detail?[{role:'user',content:detail.request},{role:'assistant',content:detail.question}]:noHistory;
}
export default function Creator({draft,change,profileId,locale,revision,original,composer,running,start,history=noHistory,onDraft,saved:stored,chatId,previousChat,onHistory,onRemoved}:Props) {
  const t=growthCopy[locale],w=messages('writing')[locale],work=draft.prepared.work;
  const [failure,setError]=useState<Failure>('');
  const error=typeof failure==='string'
    ? failure==='copyFailed'?messages('treeDiagram')[locale].copyFailed:failure && w[failure]
    : 'reply' in failure?formatReplyFailure(failure.reply,locale,w.error):formatProblem(failure,locale);
  const [status,setStatus]=useState<''|'stopped'|'copied'|'copiedReference'>('');
  const copyRequest=useRef(0);
  function show(value:typeof status){
    copyRequest.current++;
    setStatus(value);
  }
  const [checking,setChecking]=useState(false);
  const api=useAssistantModels(profileId,()=>setError('error'));
  const trigger=useRef<HTMLButtonElement>(null);
  const back=useRef<HTMLButtonElement>(null);
  const mcpTrigger=useRef<HTMLButtonElement>(null);
  const [config,setConfig]=useState<'models'|'mcp'>();
  const [browsing,browse]=useState(false);
  const scope={profileId,area:'growth' as const,target:work.id};
  useLayoutEffect(()=>{if(config)back.current?.focus();},[config]);
  function finishConfig(){
    const source=config==='mcp'?mcpTrigger:trigger;
    setConfig(undefined);
    requestAnimationFrame(()=>source.current?.focus({preventScroll:true}));
  }
  const [saved]=useState(()=>!original && composer.current?.id===work.id?composer.current:undefined);
  const [text,setText]=useState(saved?.text??'');
  const [reference,based]=useState(saved?.reference??(!isBuiltin(work.id) && !original));
  // A blank design discussion must not inherit the open artwork's conversation.
  const [ideas,setIdeas]=useState<WritingMessage[]>([]);
  const thread=reference?history:ideas;
  const threadId=reference?chatId:undefined;
  const [pending,ask]=useState(saved?.chatId===threadId?saved?.question:undefined);
  const question=pending?.owner===work && sameHistoryRecipient(pending.recipient,api.recipient)?pending.detail:undefined;
  const input=useRef<HTMLTextAreaElement>(null);
  const [last,remember]=useState<Task & {submitted?:string}>();
  const submitted=last?.owner===work ? last.submitted : undefined;
  // Keep the brief during a visit, but never credentials, attachments or
  // permission to transmit them when the user switches tools.
  useLayoutEffect(()=>{composer.current={id:work.id,text:text || (running && submitted) || '',reference,chatId:threadId,question:pending};},[composer,work.id,text,running,submitted,reference,threadId,pending]);
  const {thread:log,pinThread,jump}=useChatScroll(!config,running,question ?? thread.at(-1));
  useLayoutEffect(()=>{
    if(running || config || (!question && !thread.length))return;
    input.current?.parentElement?.scrollIntoView({block:'nearest',behavior:'instant'});
    if(question && !matchMedia('(pointer:coarse)').matches)input.current?.focus({preventScroll:true});
  },[question,running,config,thread]);
  const response=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    if(error || status || running)response.current?.scrollIntoView({block:'nearest',behavior:'instant'});
  },[error,status,running]);
  // Localize the import diagnosis until submission. A retry keeps the submitted request.
  const [offer,setRepair]=useState<RepairOffer|'original'|undefined>(()=>original && 'original');
  const repair:RepairOffer|undefined=offer==='original'
    ? original && {value:{raw:original.raw,error:formatProblem(original.issue,locale)},imported:true}
    : offer;
  const [attachmentSource,sendImages]=useState<Work>();
  const attach=attachmentSource===work;
  const requests=useAssistantRequests(profileId,api.active);
  const recipientHistory=useRecipientHistory(historyScope(work.id,chatId),history,api.recipient);
  const mcp=useAssistantMcp(locale,profileId,api,w,work.id+'/'+threadId+'/'+reference,cancel);
  const images=Object.values(work.assets??{}).some(s=>s.startsWith('data:image/'));
  const secrets=api.secrets;
  const brief:Brief={category:reference?work.category:undefined,description:text.trim(),locale,reference,clarification:question,
    ...artworkIntent(text,reference?work:undefined,question?.request),
    ...(artworkQuestion(text,thread.length > 0 && !question) && {readOnly:true}),
    decide:text.trim()===t.decide || undefined};
  const version=revision.current;
  const recipient=useRef(api.active);
  const source=useRef(work);
  useLayoutEffect(()=>{
    const prior=recipient.current;
    recipient.current=api.active;
    const switched=prior && !sameRecipient(prior,api.active);
    if(switched || source.current!==work){
      source.current=work;
      setIdeas([]);
      remember(last=>!switched && last?.owner===work?last:undefined);
      ask(undefined);sendImages(undefined);setError('');show('');
      setRepair(original && 'original');
    }
  },[api.active,original,work]);
  const activeThread=useRef(threadId);
  useLayoutEffect(()=>{
    activeThread.current=threadId;
    requests.cancel('scope');
    return ()=>{activeThread.current=undefined;};
  },[requests,version,threadId]);
  const removed=useEffectEvent((owner:string,id:string)=>{
    if(owner===work.id && id===chatId)forgetChat(id);
  });
  useLayoutEffect(()=>{
    if(!chatId)return;
    const subscription=liveQuery(()=>isChatRemoved({profileId,area:'growth',target:work.id},chatId)).subscribe({
      next:deleted=>{if(deleted)removed(work.id,chatId);},
      error:()=>setError('chatSaveFailed'),
    });
    return ()=>subscription.unsubscribe();
  },[profileId,work.id,chatId]);
  function cancel(){requests.cancel();}
  async function copy(){
    setError('');show('');
    const request=copyRequest.current;
    try{
      const content=productionPrompt(brief);
      guardPrompt(content,secrets);
      await navigator.clipboard.writeText(content);
      if(request===copyRequest.current)show(reference?'copiedReference':'copied');
    }catch(e){
      if(request===copyRequest.current)setError(e instanceof WorkError?describeProblem(e):'copyFailed');
    }
  }
  async function send(request:Task){
    const {active,recipient}=api;
    if(!active || !recipient || requests.pending() || api.switching || !api.ready || version!==revision.current)return;
    // Leave any newer draft intact when an older request stops or fails.
    const restore=()=>setText(current=>current || text);
    const op=requests.begin(reason=>{
      start(false);
      if(reason!=='scope')restore();
      if(reason==='stop')show('stopped');
    });
    if(!op)return;
    const {signal}=op;
    const current=()=>op.current() && version===revision.current;
    async function available(){
      if(!threadId)return current();
      const deleted=await isChatRemoved(scope,threadId);
      if(!current())return false;
      if(!deleted)return true;
      restore();forgetChat(threadId);
      return false;
    }
    let raw='';
    // Regeneration starts from the same input, not from its previous output.
    const base=request.base??{...localWork(work,t),colors:workColors(work,draft.look,draft.brand)};
    const prior=request.context??(request.brief.reference?history:ideas);
    const repeat={brief:request.brief,repair:request.repair,base,context:prior};
    pinThread.current=true;
    remember({...repeat,owner:work,submitted:text});setText('');start(true);setChecking(false);setError('');show('');
    try{
      if(!await available())return;
      const {item,credential}=active;
      const {content:task,attachments,canAsk}=assistantInput(request.brief,base,reference && attach && (!request.base || request.base.assets===work.assets),request.repair?.value);
      const prepare=(externalToolResult?:string)=>{
        const content=externalToolResult ? task+'\n\n'+JSON.stringify({externalToolResult}) : task;
        if(content.length>writingConversationLimit)throw new WorkError('JSON','large');
        guardPrompt(content,secrets);
        const messages=assistantMessages(request.brief.reference?recipientHistory(prior):prior,content,8,4000);
        guardPrompt(JSON.stringify(messages.slice(0,-1)),secrets);
        if(content.length>writingMessageLimit){
          const end=writingMessageLimit-Number(/[\uD800-\uDBFF]/.test(content[writingMessageLimit-1]));
          messages.splice(-1,1,{role:'user',content:content.slice(0,end)},{role:'user',content:content.slice(end)});
        }
        return prepareAssistant({...modelConnection(item,credential,api.selectedEffort,api.fast),
          messages,attachments,...(request.brief.readOnly && {intent:'ask' as const})});
      };
      const resultData=await resolveMcp(request.base ? undefined : mcp.take(),'/api/ai/growth',prepare,signal,()=>{
        if(!current())throw Error('STALE');
      });
      const result=await validatedReply('/api/ai/growth',prepare(resultData),signal,async text=>{
        if(!current())throw Error('STALE');
        setChecking(true);
        raw=text;
        guardPrompt(raw,secrets);
        const discussion=!request.repair && request.brief.reference && artworkDiscussion(raw);
        if(discussion || request.brief.readOnly)return {answer:discussion || artworkAnswer(raw)};
        return assistantReply(raw,request.brief.reference?base:undefined,request.brief,canAsk);
      },error=>error instanceof WorkError && error.code==='invalid' && ['JSON','edits','answer','question'].includes(error.field));
      if(!await available())return;
      signal.throwIfAborted();
      if('answer' in result){
        const content=result.answer;
        guardPrompt(content,secrets);
        const reply:WritingMessage={role:'assistant',content};
        remember({...repeat,owner:work,reply});
        const messages:WritingMessage[]=[...prior,...conversation(request.brief.clarification),{role:'user',content:request.brief.description},reply];
        if (request.brief.reference) onHistory({id:chatId??crypto.randomUUID(),updated:Date.now(),messages});
        else setIdeas(messages.slice(-16));
        ask(undefined);setRepair(undefined);sendImages(undefined);
        return;
      }
      if('question' in result){
        guardPrompt(result.question,secrets);
        ask({owner:work,recipient,detail:{request:request.brief.description,question:result.question}});
        remember(undefined);setRepair(undefined);sendImages(undefined);
        return;
      }
      guardPrompt(JSON.stringify(result.work),secrets);
      if(!request.brief.reference || isBuiltin(base.id))result.work={...result.work,id:newId(),revision:1};
      const reply:WritingMessage={role:'assistant',content:t.changes+' · '+result.work.name};
      remember({...repeat,owner:result.work,reply});
      setRepair(undefined);based(true);ask(undefined);show('');sendImages(undefined);
      onDraft(result,request.brief.reference,[...prior,...conversation(request.brief.clarification),{role:'user',content:request.brief.description||t.fix},
        reply],!!original && !!request.repair?.imported);
    }catch(e){
      if(!current())return;
      restore();
      if(e instanceof WorkError){
        setError(describeProblem(e));
        if(raw && !request.brief.readOnly && e.code!=='secret' && raw.length<=60_000){
          setRepair({value:{raw,error:e.message},imported:!!request.repair?.imported,brief:request.brief});
        }
      }else setError({reply:describeReplyFailure(signal.reason ?? e)});
    }finally{
      if(op.finish())start(false);
    }
  }
  const blocked=!api.active || !api.ready || api.error || api.switching;
  function forgetChat(id:string) {
    onRemoved(id);
    if(id!==activeThread.current || source.current!==work)return;
    requests.cancel('scope');
    if(running && submitted)setText(value=>value || submitted);
    remember(undefined);ask(undefined);setRepair(undefined);setError('');show('');sendImages(undefined);
  }
  async function undoReply(){
    if(!change || change.locked || version!==revision.current)return;
    try{
      const deleted=threadId && await isChatRemoved(scope,threadId);
      if(version!==revision.current || activeThread.current!==threadId || requests.pending())return;
      if(deleted && threadId)forgetChat(threadId);
      else change.undo();
    }catch{if(version===revision.current && activeThread.current===threadId)setError('chatSaveFailed');}
  }
  const retry=last?.owner===work && (!text.trim() || text.trim()===last.brief.description)?last:undefined;
  const stopped=status==='stopped';
  const repairAction=repair && (!repair.brief || retry) && <button type="button" className="button" disabled={blocked}
    onClick={()=>void send({brief:{...repair.brief??{locale,reference:false},description:text.trim()||repair.brief?.description||t.fix},repair})}>
    <WritingIcon name="rename"/>{t.textRepair}
  </button>;
  function mode(value:boolean){
    if(value===reference)return;
    pinThread.current=true;
    based(value);setIdeas([]);ask(undefined);sendImages(undefined);show('');setError('');remember(undefined);
    setRepair(!value && original?'original':undefined);
  }
  const currentChat=threadId && thread.length ? {id:threadId,updated:previousChat?.updated??0,messages:thread} : undefined;
  const clearChat=useClearChat(locale,currentChat,running,async()=>{
    if(!currentChat)return;
    await removeChat(scope,currentChat.id,previousChat);
    forgetChat(currentChat.id);
  });
  return <div key={config??'composer'} className="growth-create writing-panel" onKeyDownCapture={preventRepeatedEnter} aria-busy={!api.ready || running}>
    {mcp.panel}
    {clearChat.dialog}
    {config?<div className="writing-chat growth-models" onKeyDown={e=>{
      if(e.key==='Escape' && !e.defaultPrevented && !isImeKey(e.nativeEvent)){e.preventDefault();finishConfig();}
    }}>
      <button type="button" ref={back} className="growth-text" onClick={finishConfig} aria-label={w.back+' · '+t.create}>
        <WritingIcon name="back"/>{t.create}
      </button>
      {config==='mcp'?mcp.settings(finishConfig):<AssistantModelSettings api={api} t={w} locale={locale} visible onDone={finishConfig}/>}
    </div>:<>
      <div className="view-switch" role="group" aria-label={t.create}>
        <button type="button" aria-pressed={!reference} disabled={running} onClick={()=>mode(false)}>{t.blank}</button>
        <button type="button" aria-pressed={reference} disabled={running} onClick={()=>mode(true)}>{t.based}</button>
      </div>
      {stored && <div className="growth-actions">
        <button type="button" className="growth-text" disabled={running} aria-expanded={browsing}
          onClick={()=>browse(!browsing)}><WritingIcon name="history"/>{w.chatHistory}</button>
        {currentChat && <button type="button" className="growth-text" disabled={running} aria-haspopup="dialog" onClick={clearChat.request}>{w.reset}</button>}
      </div>}
      {stored && browsing && <ChatHistory scope={scope} locale={locale} disabled={running} onRemoved={forgetChat} onChoose={chat=>{
        pinThread.current=true;
        onHistory(chat,true); based(true); ask(undefined); remember(undefined); sendImages(undefined); browse(false);
        setRepair(undefined);setError('');show('');
      }}/>}
      <div ref={log} className="growth-chat" role="log" tabIndex={0} aria-label={t.create}>
        {[...thread,...conversation(question)].map((m,i)=>m.role==='assistant'
          ? <div key={i} className="writing-chat-message" data-role={m.role}>
              {change?.line===m ? <ChangeReceipt t={w} label={<span>{t.changes} · <bdi>{work.name}</bdi></span>}
                disabled={change.locked} undoLabel={w.undo+' · '+w.assistant} undo={()=>void undoReply()}>
                {()=><div className="writing-diff growth-diff">
                  {[change.before,draft].map(({prepared,look},i)=><div key={i} data-before={i===0 || undefined}>
                    <strong>{i===0 ? w.before : w.after}</strong>
                    <Artwork prepared={prepared} look={look} state={previewAt(1)} thumbnail paused label={workName(prepared.work,t)}/>
                    <bdi>{workName(prepared.work,t)}</bdi>
                  </div>)}
                </div>}
              </ChangeReceipt> : <div dir="auto"><ChatReply text={m.content}/></div>}
              <ReplyActions locale={locale} text={m.content} disabled={blocked || running}
                regenerate={retry?.reply===m && m===thread.at(-1) ? ()=>void send(retry) : undefined}/>
            </div>
          : <p key={i} className="writing-chat-message" dir="auto" data-role={m.role}>{m.content}</p>)}
        {submitted && (running || stopped || error) && !containsCredential(submitted,secrets) &&
          <p className="writing-chat-message" dir="auto" data-role="user">{submitted}</p>}
      </div>
      {question && !text.trim() && <button type="button" className="button growth-delegate" disabled={blocked || running} onClick={()=>{
        void send({brief:{...brief,description:t.decide,decide:true}});
      }}>{t.decide}</button>}
      <div className="writing-chat-compose">
        {mcp.chip(running)}
        <textarea ref={input} rows={4} dir="auto" aria-label={t.description} placeholder={t.description} maxLength={4000}
          value={text} onChange={e=>{
            setText(e.target.value);show('');setError('');
            if(error || stopped){remember(undefined);if(repair?.brief)setRepair(undefined);}
          }}
          onKeyDown={e=>{
            if(e.key!=='Enter' || e.shiftKey || isImeKey(e.nativeEvent) || !text.trim() || blocked || running)return;
            e.preventDefault();void send({brief});
          }}/>
        {images && reference && <label className="growth-toggle"><span>{t.attach}</span>
          <input type="checkbox" checked={attach} disabled={running} onChange={e=>sendImages(e.target.checked?work:undefined)}/>
        </label>}
        <div className="writing-compose-actions">
          <div className="writing-compose-options growth-agent-bar">
            <JumpToLatest label={w.jumpLatest} jump={jump}/>
            {api.ready && <AssistantModelPicker api={api} t={w} trigger={trigger} disabled={running} onOpen={()=>setConfig('models')}/>}
            {api.ready && !!api.available.length && <button type="button" aria-label={w.models} title={w.models} className="growth-icon growth-setup writing-icon-button"
              disabled={running} onClick={()=>setConfig('models')}><WritingIcon name="sliders"/></button>}
          </div>
          <ChatSubmit t={w} stop={running ? cancel : undefined} disabled={blocked || !text.trim()} send={()=>void send({brief})}/>
        </div>
      </div>
      {(running || api.error || error || status || repair) && <div className="growth-actions growth-response" ref={response}>
        {running ? <ChatProgress label={checking ? w.checkingReply : requests.label(w)??w.running}/>
          : error || api.error || stopped ? <ChatFeedback t={w} error={error || (api.error ? w.error : '')} status={messages('structure')[locale].stopped}
              retry={retry && !retry.reply ? ()=>void send(retry) : undefined} disabled={blocked}
              edit={retry && !retry.reply && text ? ()=>input.current?.focus() : undefined}>
              {repairAction}
            </ChatFeedback>
          : <>{status && <span role="status" className="muted">{status==='copiedReference'?t.copied+' · '+t.uploaded:t.copied}</span>}{repairAction}</>}
      </div>}
      <div className="growth-actions" data-awaiting-controls={!api.ready || undefined}>
        <button type="button" ref={mcpTrigger} className="button" disabled={running || !api.ready || api.switching} onClick={()=>setConfig('mcp')}>{w.mcp}</button>
        <button type="button" className="button" onClick={()=>void copy()} disabled={running || !api.ready}>{t.copy}</button>
      </div>
    </>}
  </div>;
}
