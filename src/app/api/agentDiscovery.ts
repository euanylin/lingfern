import { useCallback, useEffect, useLayoutEffect, useSyncExternalStore } from 'react';
import { z } from 'zod';
import { jsonRequest } from '../../data/syncClient';
import { writeApiSettings } from '../../data/apiSettings';
import { agentChannel, type AgentChannel } from '../../shared/agentMcp';
import { apiFeatures, type ApiFeature } from '../../shared/apiSettings';
import { agentDefault, assignAgent } from './agent';

const result=z.object({authorized:z.boolean(),pairing:z.literal(true).optional(),channels:z.array(agentChannel).max(20)});
const invitation=z.object({
  id:z.uuid().optional(),known:z.array(z.uuid()).max(20),until:z.number(),feature:z.enum(apiFeatures).optional(),
});
type Invitation=z.infer<typeof invitation>;
type Directory = z.infer<typeof result> & {session?:AgentChannel; initialModel?:string; paused?:boolean; failed?:boolean; checked?:boolean; group?:string; waiting?:boolean; joined?:boolean};
const empty:Directory={authorized:false,channels:[]};
const inviteLifetime=300_000;

// Spend the polling budget early. A visible, unused invitation makes fewer
// checks over five minutes than polling every two seconds. Focus always wakes it.
export function invitationDelay(remaining:number) {
  const age=inviteLifetime-remaining;
  const delay=age<3000 ? 200 : age<15_000 ? 500 : age<45_000 ? 1000 : age<90_000 ? 2000 : 4000;
  return Math.min(delay,Math.max(0,remaining));
}

// Remember a recipient, never a model catalogue. A disconnected tab stays
// disconnected and an expired recipient is never replaced by another client.
export function selectChannel(channels:AgentChannel[],preferred?:string,savedAgent=false) {
  if (preferred!==undefined) return channels.find(channel=>channel.id===preferred);
  return !savedAgent && channels.length===1 ? channels[0] : undefined;
}

export function invitedChannel(channels:AgentChannel[],invite:Invitation,allowNative=false) {
  if (invite.id) {
    // A tab can be asleep for longer than the redemption period. The Worker
    // still knows whether this exact invitation was claimed in time.
    const exact=channels.find(row=>row.paired && row.id===invite.id);
    if (exact) return exact;
    // A native OAuth connector can follow the same prompt without claiming
    // the ticket. Only recognize it when it is the sole, new connection.
    if (!allowNative || channels.length!==1 || channels[0].paired || invite.known.length) return;
  }
  if (invite.until<=Date.now()) return;
  // Older Workers and native OAuth have no invitation ID. Only accept an
  // unambiguous new arrival, never the first entry in a sorted directory.
  const added=channels.filter(row=>!invite.known.includes(row.id));
  return added.length===1 ? added[0] : undefined;
}

function createDirectory(profileId:string) {
  const key='lingfern-mcp-agent:'+profileId;
  let preferred:string|undefined,group:string|undefined;
  let clientToken=Symbol();
  let waiting:Invitation|undefined;
  let resuming:{feature?:ApiFeature}|undefined;
  let initialModel:string|undefined;
  try { waiting=invitation.safeParse(JSON.parse(sessionStorage.getItem(key+':invite')??'null')).data; } catch { /* tab memory only */ }
  try { group=z.uuid().safeParse(sessionStorage.getItem(key+':group')).data; } catch { /* tab memory only */ }
  try {
    const value=sessionStorage.getItem(key);
    if (value!==null) preferred=value==='' ? '' : z.uuid().parse(JSON.parse(value).id);
  } catch { /* no preference */ }
  let state:Directory=preferred==='' ? {...empty,paused:true} : empty;
  const listeners=new Set<()=>void>();
  let pending:AbortController|undefined;
  let timer:ReturnType<typeof setTimeout>|undefined;
  let users=0;
  let overviews=0;
  let hasAuthorization=false;
  let savedAgent=false;
  let retryDelay=1000;

  function waitFor(next?:Invitation) {
    waiting=next;
    try {
      if (next) sessionStorage.setItem(key+':invite',JSON.stringify(next));
      else sessionStorage.removeItem(key+':invite');
    } catch { /* tab memory only */ }
  }
  function remember(id:string) {
    if (id!==preferred) {
      initialModel=undefined;
      clientToken=Symbol();
    }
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
      // Keep initial discovery, focus after a reload and native OAuth immediate.
      const probe=waiting && state.checked && (!state.authorized || state.session) &&
        waiting.until-Date.now()>inviteLifetime-15_000 ? waiting.id : undefined;
      const request=group ? {headers:{'X-Lingfern-Group':group,...(probe && {'X-Lingfern-Invite':probe})}} : {};
      const reply=result.parse(await jsonRequest('/api/ai/agents?discover=1',signal,request,2_000_000));
      if (controller.signal.aborted) return;
      const joined=waiting && invitedChannel(reply.channels,waiting,reply.authorized && preferred===undefined && !savedAgent);
      if (!joined && waiting && waiting.until<=Date.now()) {
        // Expiry must not turn a different channel into an automatic choice.
        if (waiting.id && !preferred) remember(waiting.id);
        waitFor();
      }
      const session=joined ?? selectChannel(reply.channels,preferred,!!waiting || (savedAgent && !resuming));
      hasAuthorization=reply.authorized;
      if (session && (joined || resuming)) {
        const feature=joined ? waiting?.feature : resuming?.feature;
        await writeApiSettings(profileId,prior=>assignAgent(prior,session,feature));
        if (controller.signal.aborted) return;
        waitFor();
      }
      if (reply.channels.length) resuming=undefined;
      if (session) {
        if (session.id!==preferred) remember(session.id);
        initialModel??=agentDefault(session);
      }
      retryDelay=1000;
      publish({...reply,session,initialModel,group,checked:true,waiting:!!waiting,joined:!!joined});
    } catch {
      // Preserve the selected recipient through one failed refresh. The
      // Worker rechecks the lease, identity and options on every submission.
      if (!controller.signal.aborted) publish(state.session && !state.failed?{...state,failed:true}:{...empty,failed:true});
    } finally {
      if (controller===pending) {
        pending=undefined;
        if (state.failed && waiting) {
          timer=setTimeout(refresh,retryDelay);
          retryDelay=Math.min(10_000,retryDelay*2);
        } else if (state.authorized || state.failed || waiting || state.pairing && group)
          timer=setTimeout(refresh,state.failed?10_000:waiting?invitationDelay(waiting.until-Date.now()):overviews?8000:30_000);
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
    known:()=>preferred!==undefined || !!group || !!waiting || hasAuthorization,
    get clientToken(){return clientToken;},
    snapshot:()=>state,
    subscribe(notify:()=>void) {
      listeners.add(notify);
      return ()=>{ listeners.delete(notify); };
    },
    watch,refresh,
    // Synced model names do not identify the OAuth client that served them.
    requireChoice(saved:boolean) { savedAgent=saved; },
    async choose(id:string,feature?:ApiFeature) {
      const session=state.channels.find(row=>row.id===id);
      if (!session) return;
      stop();
      waitFor();
      remember(id);
      initialModel=agentDefault(session);
      resuming=undefined;
      publish({...state,session,initialModel,waiting:false,joined:false});
      try { await writeApiSettings(profileId,prior=>assignAgent(prior,session,feature)); }
      finally { void refresh(); }
    },
    async invite(ticket?:string,feature?:ApiFeature) {
      const known=state.channels.map(row=>row.id);
      let id:string|undefined;
      if (ticket) {
        if (!state.pairing) throw Error('AGENT_CONNECTION');
        group??=crypto.randomUUID();
        try { sessionStorage.setItem(key+':group',group); } catch { /* tab memory only */ }
        const created=await jsonRequest('/api/ai/agents/pair',AbortSignal.timeout(8000),{
          method:'POST',headers:{'Content-Type':'application/json','X-Lingfern-Group':group},body:JSON.stringify({action:'invite',ticket}),
        });
        id=z.object({created:z.literal(true),id:z.uuid().optional()}).parse(created).id;
      }
      if (state.paused) return;
      resuming=undefined;
      waitFor({id,known,feature,until:Date.now()+inviteLifetime});
      stop();
      retryDelay=1000;
      publish({...state,waiting:true,joined:false});
      // The clipboard has not been populated yet. Give the client time to
      // redeem the invitation instead of immediately querying the old list.
      if (users) timer=setTimeout(refresh,invitationDelay(inviteLifetime));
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
      waitFor();
      resuming=undefined;
      stop();
      remember('');
      publish({...empty,paused:true});
    },
    reconnect(feature?:ApiFeature) {
      resuming={feature};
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
  return {...(watching?state:empty),clientToken:store.clientToken,watching,check,choose:store.choose,invite:store.invite,disconnect:store.disconnect,reconnect:store.reconnect};
}
