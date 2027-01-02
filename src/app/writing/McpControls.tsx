import { useLayoutEffect, useRef, useState } from 'react';
import { AnimatedDetails } from '../AnimatedDetails';
import { containsCredential } from '../../shared/assistant';
import type { McpTool } from '../../shared/writingMcp';
import { readMcpEndpoint } from './mcpClient';
import { asTool, discoverServer, mcpParameters, mcpResult, validateMcp, type Connection, type Entry } from './mcpData';
import type { TextKey } from '../useMessageKey';
import type { WritingCopy } from './copy';
import { checkMcpServer } from './extensionRecords';
import { secretFieldProps } from './secretField';

export type ToolChoice = { endpoint:string; tool:McpTool; connection:Connection; keys:string[] };
export type McpCallbacks = {
  onContext?:(value:string,args:string)=>void;
  onTool?:(value:ToolChoice,tools?:McpTool[])=>void;
  panelSignal?:AbortSignal;
  offered?:readonly {endpoint?:string;tool:McpTool}[];
};

function useOperation(t:WritingCopy, panelSignal?:AbortSignal) {
  const [result,setStatus]=useState<TextKey<WritingCopy> | { protocol:string } | ''>('');
  const status=typeof result==='string' ? result && t[result] : t.connected+' · '+result.protocol;
  const [busy,setBusy]=useState(false);
  const operation=useRef<AbortController | undefined>(undefined);
  useLayoutEffect(()=>()=>{operation.current?.abort();},[]);
  async function run(action:(signal:AbortSignal)=>Promise<'mcpRan'|'mcpPartial'|{ protocol:string }>) {
    if (operation.current || panelSignal?.aborted) return;
    const next=new AbortController();
    operation.current=next;
    setBusy(true); setStatus('running');
    const signal=panelSignal?AbortSignal.any([next.signal,panelSignal]):next.signal;
    try {
      const message=await action(signal);
      signal.throwIfAborted();
      setStatus(message);
    } catch (error) {
      const code=error instanceof Error && error.message;
      setStatus(code==='MCP_ENDPOINT_DISABLED'?'mcpDisabled':code==='SECRET'?'mcpSecret'
        :code==='CONTEXT'?'contextLimit':code==='MCP_AUTH'?'mcpAuth':code==='MCP_RATE'?'errorRate'
        :code==='MCP_ARGUMENTS'?'mcpArguments':code==='MCP_BUSINESS'?'mcpBusiness'
        :code==='MCP_OUTPUT' || code==='MCP_RESPONSE'?'mcpOutput':code==='MCP_UNSUPPORTED'?'mcpUnsupported'
        :code==='MCP_TIMEOUT' || error instanceof Error && error.name==='TimeoutError'?'mcpTimeout'
        :code==='INVALID_TOOL'?'mcpDuplicate':code==='MCP_RPC'?'mcpProtocolError':'mcpReconnect');
    } finally {
      operation.current=undefined;
      if (signal.aborted) setStatus('');
      setBusy(false);
    }
  }
  const stop=()=>operation.current?.abort();
  const feedback=<>{busy && <button type="button" className="button" onClick={stop}>{t.stop}</button>}
    {status && <p role="status">{status}</p>}</>;
  return {run,busy,feedback,reset:()=>{stop();setStatus('');}};
}

export function McpAction({connection,chosen,keys,t,onContext,onTool,endpoint,review,panelSignal}:McpCallbacks & {
  connection:Connection;chosen:Entry;keys:string[];t:WritingCopy;endpoint:string;
  review?:{args:string;signal:AbortSignal;check:()=>void;unique?:(args:string)=>void};
}) {
  const [args,setArgs]=useState(review?.args??'{}');
  const [result,setResult]=useState('');
  const {run,busy,feedback,reset}=useOperation(t,panelSignal);
  const tool=asTool(chosen);
  const spec=chosen.inputSchema??chosen.arguments;
  return <div className="writing-form mcp-action">
    <strong dir="auto">{chosen.name}</strong>
    {chosen.description && <p dir="auto">{chosen.description}</p>}
    {chosen.uri && <bdi>{chosen.uri}</bdi>}
    {spec && <AnimatedDetails><summary>{t.arguments}</summary><pre dir="ltr">{JSON.stringify(spec,null,2)}</pre></AnimatedDetails>}
    {tool && onTool && <><small className="muted">{t.mcpPlanHint}</small>
      <button type="button" className="button" disabled={busy}
        onClick={()=>onTool({endpoint,connection,keys,tool})}>{t.mcpPlan}</button></>}
    {onContext && <form autoComplete="off" className="writing-form" onSubmit={event=>{
      event.preventDefault(); event.stopPropagation();
      if (review && result) return;
      void run(async signal=>{
        setResult('');
        const active=review?AbortSignal.any([signal,review.signal]):signal;
        const parameters=mcpParameters(chosen,args);
        if (containsCredential(JSON.stringify(parameters),keys)) throw Error('SECRET');
        review?.unique?.(args);
        await validateMcp(chosen.inputSchema,parameters.arguments,active);
        await connection.checkServer?.();
        active.throwIfAborted();
        review?.check();
        if (connection.changed.has(chosen.kind)) throw Error('MCP_CHANGED');
        const method=chosen.kind==='resources'?'resources/read':chosen.kind==='prompts'?'prompts/get':'tools/call';
        const value=await connection.call(method,parameters,active);
        const text=await mcpResult(chosen,value,keys,active);
        active.throwIfAborted();
        review?.check();
        setResult(text);
        return 'mcpRan';
      });
    }}>
      {chosen.kind!=='resources' && <label>{t.arguments}<textarea dir="ltr" disabled={busy || !!(review && result)}
        autoComplete="off" maxLength={8000} value={args} onChange={event=>{reset();setArgs(event.target.value);setResult('');}}/></label>}
      {!(review && result) && <button type="submit" className="primary" disabled={busy}>{t.runTool}</button>}
    </form>}
    {feedback}
    {result && onContext && <><pre dir="auto">{result}</pre><button type="button" className="button"
      onClick={()=>onContext(result,args)}>{review?t.send:t.attachResult}</button></>}
  </div>;
}

export function McpControls({content,t,keys,profileId,serverId,...callbacks}:McpCallbacks & {
  content:string;t:WritingCopy;keys:string[];profileId:string;serverId?:string;
}) {
  const [token,setToken]=useState('');
  const [entries,setEntries]=useState<Entry[]>([]);
  const [selection,select]=useState<string[]>([]);
  const [chosen,setChosen]=useState<Entry>();
  const [connection,setConnection]=useState<Connection>();
  const held=useRef<Connection|undefined>(undefined);
  useLayoutEffect(()=>()=>held.current?.close(),[]);
  const {run,busy,feedback,reset}=useOperation(t,callbacks.panelSignal);
  const clear=()=>{
    held.current?.close(); held.current=undefined;
    setConnection(undefined);select([]); setEntries([]); setChosen(undefined);
  };
  const priorKeys=useRef(keys);
  useLayoutEffect(()=>{
    if (keys.length!==priorKeys.current.length || keys.some((key,index)=>key!==priorKeys.current[index])) {
      reset();clear();setToken('');
    }
    priorKeys.current=keys;
  },[keys]);
  const endpoint=readMcpEndpoint(content);
  const tools=entries.flatMap(item=>asTool(item)??[]);
  const other=callbacks.offered?.filter(row=>row.endpoint!==endpoint).map(row=>row.tool)??[];
  const available=tools.filter(tool=>tools.length===1 || selection.includes(tool.name));
  const size=[...other,...available];
  const full=size.length>12 || JSON.stringify(size).length>47_000;
  const credentials=[...keys,token,...(connection?.privateValues??[])];
  const offer: McpCallbacks['onTool']=callbacks.onTool && ((choice,tools)=>{
    held.current=undefined;
    callbacks.onTool?.(choice,tools);
    clear();
  });
  return <div className="writing-form mcp-controls">
    <label>{t.mcpToken}<input {...secretFieldProps()} maxLength={4096} value={token} onChange={event=>{
      reset();setToken(event.target.value);clear();
    }}/></label>
    <button type="button" className="button" disabled={busy} onClick={()=>void run(async signal=>{
      clear();
      if (containsCredential(endpoint,credentials) || keys.some(key=>!!key && token===key)) throw Error('SECRET');
      const checkServer=serverId?()=>checkMcpServer(profileId,serverId,endpoint):undefined;
      const {connection,rows,partial}=await discoverServer(endpoint,token,signal,[...keys,token],checkServer);
      if (signal.aborted) {connection.close();signal.throwIfAborted();}
      held.current=connection;
      setConnection(connection);
      setEntries(rows);
      const names=rows.filter(item=>item.kind==='tools').map(item=>item.name);
      select(names.length+other.length<=12?names:[]);
      return partial ? 'mcpPartial' : { protocol:connection.protocol };
    })}>{t.connect}</button>
    {connection && <button type="button" className="button" disabled={busy} onClick={()=>{
      reset();clear();setToken('');
    }}>{t.agentDisconnect}</button>}
    {feedback}
    {!!entries.length && <div className="mcp-list">{entries.map((item,index)=><div key={index} className="mcp-entry">
      {offer && item.kind==='tools' && tools.length>1 && <input type="checkbox" aria-label={t.mcpOffer+' · '+item.name}
        checked={selection.includes(item.name)} disabled={busy}
        onChange={event=>select(event.target.checked?[...selection,item.name]:selection.filter(name=>name!==item.name))}/>}
      <button type="button" className="button" key={index}
      disabled={busy} aria-pressed={chosen===item} onClick={()=>setChosen(item)}>{item.kind} · <bdi>{item.name}</bdi></button></div>)}</div>}
    {connection && offer && !!tools.length && <>
      <small className="muted">{t.mcpOfferHint}</small>
      <button type="button" className="button" disabled={busy || full || !available.length}
        onClick={()=>offer({endpoint,connection,keys:credentials,tool:available[0]},available)}>{t.mcpOffer} · {available.length}</button>
      {full && <small role="status">{t.contextLimit}</small>}
    </>}
    {chosen && connection && <McpAction key={entries.indexOf(chosen)} connection={connection} chosen={chosen}
      keys={credentials} endpoint={endpoint} t={t} {...callbacks} onTool={offer}/>}
  </div>;
}
