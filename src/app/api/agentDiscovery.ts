import { useCallback, useEffect, useLayoutEffect, useSyncExternalStore } from 'react';
import { z } from 'zod';
import { jsonRequest } from '../../data/syncClient';
import { agentChannel, type AgentChannel } from '../../shared/agentMcp';

const result=z.object({authorized:z.boolean(),pairing:z.literal(true).optional(),channels:z.array(agentChannel).max(20)});
type Directory = z.infer<typeof result> & {session?:AgentChannel; paused?:boolean; failed?:boolean; checked?:boolean; group?:string; waiting?:boolean};
const empty:Directory={authorized:false,channels:[]};

// Remember a recipient, never a model catalogue. A disconnected tab stays
// disconnected and an expired recipient is never replaced by another client.
export function selectChannel(channels:AgentChannel[],preferred?:string,savedAgent=false) {
  if (preferred!==undefined) return channels.find(channel=>channel.id===preferred);
  return !savedAgent && channels.length===1 ? channels[0] : undefined;
}

function createDirectory(profileId:string) {
  const key='lingfern-mcp-agent:'+profileId;
  let preferred:string|undefined,group:string|undefined;
  try { group=z.uuid().safeParse(sessionStorage.getItem(key+':group')).data; } catch { /* tab memory only */ }
  try {
    const value=sessionStorage.getItem(key);
    if (value!==null) preferred=value==='' ? '' : z.uuid().parse(JSON.parse(value).id);
  } catch { /* no preference */ }
  let state:Directory=preferred==='' ? {...empty,paused:true} : empty;
  const listeners=new Set<()=>void>();
  let pending:AbortController|undefined;
  let timer:ReturnType<typeof setTimeout>|undefined;
  let waitingUntil=0;
  let users=0;
  let overviews=0;
  let hasAuthorization=false;
  let savedAgent=false;
  let known=new Set<string>();

  function remember(id:string) {
    preferred=id;
    try { sessionStorage.setItem(key,id ? JSON.stringify({id}) : ''); } catch { /* tab memory only */ }
  }
  function publish(next:Directory) {
    if (JSON.stringify(next)===JSON.stringify(state)) return;
    state=next;
    for (const notify of listeners) notify();
  }
  function stop() {
    clearTimeout(timer);
    pending?.abort();
    pending=undefined;
  }
  async function refresh() {
    if (!users || pending || state.paused || document.hidden || !navigator.onLine) return;
    clearTimeout(timer);
    const controller=new AbortController();
    pending=controller;
    try {
      const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(10000)]);
      const request=group ? {headers:{'X-Lingfern-Group':group}} : {};
      const reply=result.parse(await jsonRequest('/api/ai/agents?discover=1',signal,request,2_000_000));
      if (controller.signal.aborted) return;
      const session=selectChannel(reply.channels,preferred,savedAgent);
      hasAuthorization=reply.authorized;
      if (session && !preferred) remember(session.id);
      if (reply.channels.some(row=>!known.has(row.id))) waitingUntil=0;
      publish({...reply,session,group,checked:true,waiting:waitingUntil>Date.now()});
    } catch {
      // Preserve the selected recipient through one failed refresh. The
      // Worker rechecks the lease, identity and options on every submission.
      if (!controller.signal.aborted) publish(state.session && !state.failed?{...state,failed:true}:{...empty,failed:true});
    } finally {
      if (controller===pending) {
        pending=undefined;
        if ((state.authorized || state.failed || state.pairing && group) && !state.paused)
          timer=setTimeout(refresh,state.failed?10_000:state.waiting?2000:overviews?8000:30_000);
      }
    }
  }
  function wake() {
    if (!navigator.onLine) {
      stop();
      if (!state.paused) publish({...empty,failed:true});
    } else if (document.hidden) stop();
    else void refresh();
  }
  function restore(event:PageTransitionEvent) {
    if (event.persisted) wake();
  }
  function watch(overview:boolean) {
    if (overview) overviews++;
    if (++users===1) {
      window.addEventListener('focus',wake);
      window.addEventListener('pagehide',stop);
      window.addEventListener('pageshow',restore);
      window.addEventListener('online',wake);
      window.addEventListener('offline',wake);
      document.addEventListener('visibilitychange',wake);
      wake();
    }
    return ()=>{
      if (overview) overviews--;
      if (--users) return;
      stop();
      window.removeEventListener('focus',wake);
      window.removeEventListener('pagehide',stop);
      window.removeEventListener('pageshow',restore);
      window.removeEventListener('online',wake);
      window.removeEventListener('offline',wake);
      document.removeEventListener('visibilitychange',wake);
      if (!state.paused) publish(empty);
    };
  }
  return {
    // A fresh settings visit should not query permissions or initiate pairing.
    known:()=>preferred!==undefined || !!group || hasAuthorization,
    snapshot:()=>state,
    subscribe(notify:()=>void) {
      listeners.add(notify);
      return ()=>{ listeners.delete(notify); };
    },
    watch,refresh,
    // Synced model names do not identify the OAuth client that served them.
    requireChoice(saved:boolean) { savedAgent=saved; },
    choose(id:string) {
      const session=state.channels.find(row=>row.id===id);
      if (!session) return;
      remember(id);
      publish({...state,session});
    },
    async invite(ticket:string) {
      if (!state.pairing) throw Error('AGENT_CONNECTION');
      group??=crypto.randomUUID();
      try { sessionStorage.setItem(key+':group',group); } catch { /* tab memory only */ }
      known=new Set(state.channels.map(row=>row.id));
      const created=await jsonRequest('/api/ai/agents/pair',AbortSignal.timeout(8000),{
        method:'POST',headers:{'Content-Type':'application/json','X-Lingfern-Group':group},body:JSON.stringify({action:'invite',ticket}),
      });
      z.object({created:z.literal(true)}).parse(created);
      waitingUntil=Date.now()+300_000;
      stop();
      void refresh();
    },
    async disconnect() {
      const id=state.session?.id;
      if (id && state.session?.paired && group) {
        const closed=await jsonRequest('/api/ai/agents/pair',AbortSignal.timeout(5000),{
          method:'POST',headers:{'Content-Type':'application/json','X-Lingfern-Group':group},body:JSON.stringify({action:'disconnect',id}),
        });
        z.object({disconnected:z.literal(true)}).parse(closed);
        if (id!==state.session?.id) return;
      }
      waitingUntil=0;
      stop();
      remember('');
      publish({...empty,paused:true});
    },
    reconnect() {
      preferred=undefined;
      try {sessionStorage.removeItem(key);} catch { /* tab memory only */ }
      publish(empty);
      void refresh();
    },
  };
}
const directories=new Map<string,ReturnType<typeof createDirectory>>();
export function useAgentDiscovery(profileId:string,enabled:boolean,savedAgent:boolean,overview=false) {
  let store=directories.get(profileId);
  if (!store) {
    store=createDirectory(profileId);
    directories.set(profileId,store);
  }
  const state=useSyncExternalStore(store.subscribe,store.snapshot,()=>empty);
  const watching=enabled && (!overview || savedAgent || store.known());
  const subscribe=store.watch;
  const requireChoice=store.requireChoice;
  useLayoutEffect(()=>{ if (watching) requireChoice(savedAgent); },[watching,requireChoice,savedAgent]);
  useEffect(()=>watching ? subscribe(overview) : undefined,[watching,subscribe,overview]);
  const refresh=store.refresh;
  const check=useCallback(()=>{void refresh();},[refresh]);
  return {...(watching?state:empty),watching,check,choose:store.choose,invite:store.invite,disconnect:store.disconnect,reconnect:store.reconnect};
}
