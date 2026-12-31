import type { WritingCopy } from '../writing/copy';
import { createContext, useContext, useLayoutEffect, useRef, useState } from 'react';
import type { AgentCredential } from './agent';
import type { Credential } from './useApiSettings';

// Check the entire request before upload. The three-byte UTF-8 bound per UTF-16 unit avoids
// copying small messages.
export function assistantBody(input: unknown, maxBytes: number) {
  const body = JSON.stringify(input);
  if (body.length > maxBytes || (body.length * 3 > maxBytes && new Blob([body]).size > maxBytes)) throw Error('CONTEXT');
  return body;
}

type RequestEnd = 'stop' | 'recipient' | 'scope';
export type AssistantRequest = {
  signal: AbortSignal;
  current: () => boolean;
  finish: () => boolean;
};

export type AgentPhase='ready'|'claimed';
export const agentProgress=new WeakMap<AbortSignal,(phase?:AgentPhase)=>void>();
// Release the slot before callbacks can start another request.
export function requestSlot(changed?:()=>void,client?:()=>string|undefined) {
  let phase:AgentPhase|undefined;
  const label=(t:WritingCopy)=>phase && [phase==='ready'?t.agentQueued:t.agentWorking,client?.()].filter(Boolean).join(' · ');
  let active: { request: AssistantRequest; abort: AbortController; stopped:(reason:RequestEnd)=>void } | undefined;
  function begin(stopped:(reason:RequestEnd)=>void) {
    if (active) return;
    const abort = new AbortController();
    const request:AssistantRequest = {
      signal: abort.signal,
      current: () => active?.request === request,
      finish() {
        if (!request.current()) return false;
        agentProgress.delete(request.signal);
        active = undefined;
        phase=undefined;
        return true;
      },
    };
    active = {request,abort,stopped};
    phase=undefined;
    agentProgress.set(request.signal,value=>{
      if (!request.current() || phase===value) return;
      phase=value;
      changed?.();
    });
    return request;
  }
  function cancel(reason:RequestEnd | 'unmount' = 'stop') {
    const prior = active;
    if (!prior) return;
    prior.request.finish();
    prior.abort.abort();
    if (reason !== 'unmount') prior.stopped(reason);
  }
  return { begin, cancel, label, pending: () => !!active };
}

type Recipient = { id: string; credential: Credential | AgentCredential };

// Label changes are cosmetic. A new endpoint, key or pairing group changes the recipient.
export function sameRecipient(prior: Recipient, next?: Recipient) {
  if (prior.id !== next?.id) return false;
  const a = prior.credential, b = next.credential;
  return a.id === b.id && a.provider === b.provider && a.key === b.key && a.baseUrl === b.baseUrl &&
    a.apiMode === b.apiMode && a.authHeader === b.authHeader &&
    (a.provider !== 'mcp' || b.provider === 'mcp' && a.group === b.group);
}

export type HistoryRecipient = {model:string; connection:string | symbol};
export type HistoryBoundaries = Map<string, HistoryRecipient & {count:number}>;
export const RecipientHistories = createContext<HistoryBoundaries>(new Map());

export function sameHistoryRecipient(prior:HistoryRecipient, next?:HistoryRecipient) {
  return prior.model===next?.model && prior.connection===next.connection;
}

// Keep boundaries during navigation without saving credentials or changing chat records.
export function useRecipientHistory<T>(scope:string, history:readonly T[], recipient?:HistoryRecipient) {
  const boundaries=useContext(RecipientHistories);
  useLayoutEffect(()=>{
    if (!history.length) { boundaries.delete(scope); return; }
    if (!recipient) return;
    const old=boundaries.get(scope);
    if (!old || !sameHistoryRecipient(old,recipient)) {
      boundaries.set(scope,{...recipient,count:old ? history.length : 0});
    } else if (old.count>history.length) {
      old.count=history.length;
    }
  },[boundaries,scope,history,recipient]);
  return (messages:readonly T[])=>{
    const entry=boundaries.get(scope);
    return entry && sameHistoryRecipient(entry,recipient) ? messages.slice(entry.count) : [];
  };
}

// Ignore new object identities from liveQuery and harmless label changes.
// Invalidate the operation on a model switch or replacement of the same key.
export function useAssistantRequests(profileId:string, recipient?:Recipient) {
  const [,refresh]=useState(0);
  const key = recipient?.credential;
  const group = key?.provider === 'mcp' ? key.group : undefined;
  const client=useRef<string|undefined>(undefined);
  useLayoutEffect(()=>{client.current=key?.provider==='mcp'?key.client:undefined;},[key]);
  const [requests]=useState(()=>requestSlot(()=>refresh(n=>n+1),()=>client.current));
  useLayoutEffect(() => () => requests.cancel('unmount'),[requests]);
  useLayoutEffect(() => { requests.cancel('recipient'); },
    [requests,profileId,recipient?.id,key?.id,key?.provider,key?.baseUrl,key?.apiMode,key?.authHeader,key?.key,group]);
  return requests;
}
