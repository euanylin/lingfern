import { useEffect, useRef, useState } from 'react';
import runnerUrl from '../../../scripts/lingfern-agent.py?url';
import { setupPrompt } from './agentPrompt';
import { messages } from '../../locales';
import { agentLabel, apiFeatures, effectiveApiModel, type ApiFeature } from '../../shared/apiSettings';
import type { Locale } from '../../shared/locale';
import { CopyField } from '../CopyField';
import { McpSection, type McpLayout } from './McpSection';
import { SettingsPicker } from '../SettingsPicker';
import { FieldGroup } from './FieldGroup';
import { AgentState } from './AgentState';
import type { WritingCopy } from '../writing/copy';
import { modelLabel, modelName } from './agent';
import { mcpEndpoint } from './mcpEndpoint';
import type { useApiSettings } from './useApiSettings';

type Discovery=ReturnType<typeof useApiSettings>['discovery'];

function AgentPrompt({locale,t,discovery,feature}:{locale:Locale;t:WritingCopy;discovery:Discovery;feature?:ApiFeature}) {
  const [status,setStatus]=useState<'pending'|'copied'|'manual'|'failed'>();
  const [manual,setManual]=useState('');
  const fallback=useRef<HTMLTextAreaElement>(null);
  useEffect(()=>{
    if (status==='manual') {
      fallback.current?.focus();
      fallback.current?.select();
      const expiry=setTimeout(()=>{setStatus(undefined);setManual('');},300_000);
      return ()=>clearTimeout(expiry);
    }
    if (status!=='copied') return;
    const timer=setTimeout(()=>setStatus(undefined),1800);
    return ()=>clearTimeout(timer);
  },[status,manual]);
  async function copy() {
    setStatus('pending');
    setManual('');
    try {
      const endpoint=mcpEndpoint();
      const ticket=discovery.pairing?crypto.randomUUID():undefined;
      const target={site:endpoint.origin,endpoint:endpoint.href,locale};
      const invite=ticket?{...target,ticket,runner:new URL(runnerUrl,location.origin).href,sha256:__LINGFERN_AGENT_DIGEST__}:target;
      const text=setupPrompt(invite);
      const pending=discovery.invite(ticket,feature);
      // WebKit needs the clipboard operation to start within the click.
      // Do not commit the invitation before the server has accepted it.
      const clipboard=navigator.clipboard;
      const verified=pending.then(()=>new Blob([text],{type:'text/plain'}));
      const write=async()=>{
        if (clipboard?.write && typeof ClipboardItem==='function') {
          await clipboard.write([new ClipboardItem({'text/plain':verified})]);
        } else {
          await verified;
          await clipboard.writeText(text);
        }
      };
      const [,copied]=await Promise.all([verified,write().then(()=>true,()=>false)]);
      if (copied) setStatus('copied');
      else { setManual(text);setStatus('manual'); }
    } catch { setStatus('failed'); }
  }
  return <>
    <button className="button agent-prompt" type="button" disabled={!discovery.checked || status==='pending'} onClick={()=>void copy()}>
      <span aria-live="polite">{status==='copied'?messages('mcpSettings')[locale].copied:t.agentPrompt}</span>
    </button>
    {status==='manual' && <textarea ref={fallback} aria-label={t.agentPrompt} dir="ltr" lang="en" readOnly rows={5}
      value={manual} onFocus={event=>event.currentTarget.select()}/>}
    {status==='failed' && <p className="error" role="alert">{t.agentPairError}</p>}
  </>;
}

export function AgentSettings({ locale, api, t, onDone, layout }: {
  locale:Locale; api:ReturnType<typeof useApiSettings>; t:WritingCopy; onDone?:()=>void; layout?:McpLayout;
}) {
  const [error,setError]=useState(false);
  const {session,modelId,switching,discovery}=api;
  const selected=api.active?.item.provider==='mcp'?api.active.id:undefined;
  const shared=selected && apiFeatures.every(feature=>(effectiveApiModel(api.value,feature) ?? api.automatic)===selected);
  const initialOpen=useRef(layout==='rail' || !!agentLabel(modelId) && !api.active);
  const [open,setOpen]=useState(initialOpen.current);
  const {channels,paused,failed,check,pairing,waiting,joined}=discovery;
  const prompt = !paused && !failed && <AgentPrompt key={locale+(session?.id??'')} t={t} locale={locale} discovery={discovery} feature={api.feature}/>;
  const awaitingPair=useRef(false);
  useEffect(()=>{
    if (waiting) awaitingPair.current=true;
    else if (!joined && !failed) awaitingPair.current=false;
    else if (joined && awaitingPair.current && selected) {
      awaitingPair.current=false;
      onDone?.();
    }
  },[waiting,joined,failed,selected,onDone]);
  // OAuth may finish in another device without a window focus event.
  useEffect(()=>{
    if (!open || paused || session || waiting || failed) return;
    check();
    let checks=0;
    const poll=()=>{
      check();
      timer=setTimeout(poll,++checks<10 ? 1000 : 8000);
    };
    let timer=setTimeout(poll,1000);
    return ()=>clearTimeout(timer);
  },[open,paused,session,waiting,failed,check]);

  return <McpSection layout={layout} className="agent-settings" title={t.agentTitle} open={initialOpen.current} onExpandedChange={setOpen}
    pendingContent={discovery.watching && !discovery.checked && !paused && !failed && navigator.onLine}
    status={<AgentState discovery={discovery} locale={locale} online={navigator.onLine}/>}>
    <FieldGroup><div className="agent-fields">
      {!session && <>
        {!paused && <p className="muted">{pairing?t.agentPairGuide:t.agentGuide}</p>}
        {discovery.checked && <CopyField text={mcpEndpoint().href} labels={messages('mcpSettings')[locale]}/>}
        {(paused || failed) && <button type="button" className="button" onClick={paused?()=>discovery.reconnect(api.feature):check}>{t.connect}</button>}
        {failed && <p className="error" role="alert">{t.agentConnection}</p>}
        {prompt}
      </>}
      {waiting && session && <p className="muted" role="status">{t.agentWaiting}</p>}
      {(channels.length>1 || !session && channels.length>0) && <SettingsPicker variant="field" floating menuAlign="end"
        label={t.agentTitle} value={session?.id??''} display={session?.name??t.agentTitle} disabled={switching}
        options={channels.map(row=>({value:row.id,label:row.paired?row.name:row.name+' · '+row.id.slice(0,8)}))}
        onChange={id=>{
          setError(false);
          void discovery.choose(id,api.feature).catch(()=>setError(true));
        }}/>}
      {session && <>
        {failed && <p className="error" role="alert">{t.agentConnection}</p>}
        {channels.length === 1 && <bdi className="agent-client">{session.name}</bdi>}
        {failed && <button type="button" className="button" onClick={check}>{t.connect}</button>}
        <SettingsPicker variant="field" floating menuAlign="end" label={t.chooseModel} menuTitle={t.chooseModel}
          value={selected ?? ''} display={api.active?.item.provider==='mcp'?modelName(api.active.item):t.chooseModel} pending={switching}
          options={api.available.filter(({item})=>item.provider==='mcp').map(({item,id})=>({value:id,label:modelLabel(item,api.available)}))}
          onChange={id=>{
            setError(false);
            void api.persistModel(id).then(onDone).catch(()=>setError(true));
          }}/>
        {selected && (shared?<p className="muted" role="status">{t.agentShared}</p>:
          <button type="button" className="button" disabled={switching} onClick={()=>{
            setError(false);
            void api.persistModel(selected,undefined,true).catch(()=>setError(true));
          }}>{t.agentUseAll}</button>)}
        <div className="agent-actions">
        {prompt}
        <button type="button" className="button agent-disconnect" disabled={switching} onClick={()=>{
          setError(false);
          void discovery.disconnect().catch(()=>setError(true));
        }}>{t.agentDisconnect}</button>
        </div>
      </>}
      {error && <p className="error" role="alert">{t.error}</p>}
    </div></FieldGroup>
  </McpSection>;
}
