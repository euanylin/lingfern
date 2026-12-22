import type { WritingCopy } from '../writing/copy';
import { useLayoutEffect, useRef, useState } from 'react';
import type { AgentCredential } from './agent';
import type { Credential } from './useApiSettings';

export type RequestEnd = 'stop' | 'recipient' | 'scope';
export type AssistantRequest = {
  signal: AbortSignal;
  current: () => boolean;
  finish: () => boolean;
};

// One owner per mounted surface. Stopping releases the slot synchronously.
// Neither an old finally block nor a late validator can finish its successor.
export type AgentPhase='ready'|'claimed';
export const agentProgress=new WeakMap<AbortSignal,(phase?:AgentPhase)=>void>();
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
    active = undefined;
    phase=undefined;
    prior.abort.abort();
    if (reason !== 'unmount') prior.stopped(reason);
  }
  return { begin, cancel, label, pending: () => !!active };
}

type Recipient = { id: string; credential: Credential | AgentCredential };

// Keep the visible transcript, but never forward the preceding recipient's
// part of it after a live switch. Opening a different chat starts a new scope.
export function useRecipientHistory<T>(scope:string,history:readonly T[],recipient?:Recipient) {
  const prior=useRef(recipient);
  const boundary=useRef({scope,count:0});
  useLayoutEffect(()=>{
    const old=prior.current;
    if (scope!==boundary.current.scope) boundary.current={scope,count:0};
    if (!recipient) return;
    const key=recipient.credential;
    if (old && (old.id!==recipient.id || old.credential.key!==key.key || old.credential.id!==key.id ||
      old.credential.baseUrl!==key.baseUrl || old.credential.apiMode!==key.apiMode || old.credential.authHeader!==key.authHeader)) {
      boundary.current={scope,count:history.length};
    }
    prior.current=recipient;
  },[scope,history,recipient]);
  return (messages:readonly T[])=>messages.slice(boundary.current.count);
}

// Ignore new object identities from liveQuery and harmless label changes.
// Invalidate the operation on a model switch or replacement of the same key.
export function useAssistantRequests(profileId:string, recipient?:Recipient) {
  const [,refresh]=useState(0);
  const key = recipient?.credential;
  const client=useRef<string|undefined>(undefined);
  useLayoutEffect(()=>{client.current=key?.provider==='mcp'?key.client:undefined;},[key]);
  const [requests]=useState(()=>requestSlot(()=>refresh(n=>n+1),()=>client.current));
  useLayoutEffect(() => () => requests.cancel('unmount'),[requests]);
  useLayoutEffect(() => { requests.cancel('recipient'); },
    [requests,profileId,recipient?.id,key?.id,key?.provider,key?.baseUrl,key?.apiMode,key?.authHeader,key?.key]);
  return requests;
}
