import { z } from 'zod';
import { agentCatalogue, agentOptions, agentRequestBytes, agentResult, agentTask } from '../src/shared/agentMcp';
import { ApiError, privateJson, requireSession } from './auth';
import { boundedJson } from './body';
import { sharingLimit, type SharingEnv } from './sharing';

const live = 'SELECT c.id FROM mcp_connections c JOIN accounts a ON c.account_id=a.id WHERE c.account_id=? AND c.revoked=0 AND a.revoked=0 AND c.contexts_read=1 AND c.expires_at>unixepoch()';
// A withdrawn client can still have a final reply awaiting acknowledgement.
export const activePair = 'expires_at>unixepoch() AND ((proof IS NOT NULL AND available_until>unixepoch()) OR deadline>unixepoch())';
export function waitForAgent(ms:number,signal?:AbortSignal) {
  return new Promise<void>((resolve,reject)=>{
    const abort=()=>{clearTimeout(timer);reject(signal?.reason);};
    const timer=setTimeout(()=>{signal?.removeEventListener('abort',abort);resolve();},ms);
    signal?.addEventListener('abort',abort,{once:true});
    if (signal?.aborted) abort();
  });
}
export const webAction=z.discriminatedUnion('action',[
  z.strictObject({action:z.literal('send'),task:agentTask,job:z.uuid().optional()}),
  z.strictObject({action:z.enum(['read','peek','ack','cancel']),job:z.uuid()}),
]);
export const nextInput=z.strictObject({models:agentCatalogue.optional(),wait:z.boolean().optional(),check:z.uuid().optional(),stop:z.literal(true).optional()});

export function encodeCatalogue(models:z.infer<typeof agentCatalogue>) {
  const catalogue=JSON.stringify(models);
  if (catalogue.length>48_000) throw new ApiError('AGENT_CATALOGUE',400);
  return catalogue;
}

// These identifiers are internal constants. No query fragment comes from a client.
const queues={
  oauth:{jobs:'mcp_agents',parts:'mcp_agent_parts'},
  pair:{jobs:'mcp_agent_pairs',parts:'mcp_agent_pair_parts'},
};
type Queue=keyof typeof queues;

// Bind each payload to its recipient, job and direction. Split sealed data to fit D1 rows,
// including images.
async function cryptoParams(secret:string,id:string,job:string,reply:boolean) {
  const key=await crypto.subtle.importKey('raw',Uint8Array.from(atob(secret),c=>c.charCodeAt(0)),'AES-GCM',false,['encrypt','decrypt']);
  const additionalData=new TextEncoder().encode(JSON.stringify(['agent-v1',id,job,reply]));
  return {key,additionalData};
}
async function seal(queue:Queue,db:D1DatabaseSession,secret:string,id:string,job:string,value:unknown,reply=false) {
  const {key,additionalData}=await cryptoParams(secret,id,job,reply);
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData},key,new TextEncoder().encode(JSON.stringify(value)));
  const bytes=new Uint8Array(12+encrypted.byteLength);
  bytes.set(iv); bytes.set(new Uint8Array(encrypted),12);
  const parts=[];
  for(let i=0;i<bytes.length;i+=1_000_000) parts.push(db.prepare(
    `INSERT INTO ${queues[queue].parts}(job,part,payload) SELECT job,?,? FROM ${queues[queue].jobs} WHERE connection_id=? AND job=? AND state=?`
  ).bind(i,bytes.slice(i,i+1_000_000).buffer,id,job,reply?'done':'ready'));
  return parts;
}
async function open(queue:Queue,db:D1DatabaseSession,secret:string,id:string,job:string,reply=false) {
  const {key,additionalData}=await cryptoParams(secret,id,job,reply);
  const {results}=await db.prepare(`SELECT payload FROM ${queues[queue].parts} WHERE job=? ORDER BY part`).bind(job).all<{payload:ArrayBuffer}>();
  const parts=results.map(row=>new Uint8Array(row.payload));
  const bytes=new Uint8Array(parts.reduce((n,part)=>n+part.length,0));
  let start=0;
  for (const part of parts) {bytes.set(part,start);start+=part.length;}
  const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12),additionalData},key,bytes.slice(12));
  return JSON.parse(new TextDecoder().decode(clear));
}
const sameOptions=(value:z.infer<typeof agentOptions>)=>JSON.stringify(agentOptions.parse({
  agent:value.agent,model:value.model,effort:value.effort,fast:value.fast,
}));

function acceptsTask(models:z.infer<typeof agentCatalogue>, task:z.infer<typeof agentTask>) {
  const selected=models.find(m=>m.agent===task.agent && m.model===task.model);
  return !!selected && (!task.fast || !!selected.fast) && (!task.effort || !!selected.effort?.levels.includes(task.effort));
}

// Each route authenticates its own recipient before entering this shared queue.
export async function nextAgentTask(env:SharingEnv,id:string,input:z.infer<typeof nextInput>,signal?:AbortSignal,queue:Queue='oauth') {
  const db=env.AUTH_DB!.withSession('first-primary');
  const {jobs}=queues[queue];
  const paired=queue==='pair';
  const valid=paired ? `proof IS NOT NULL AND ${activePair}` :
    'EXISTS (SELECT 1 FROM sessions s JOIN mcp_connections c ON c.account_id=s.account_id WHERE c.id=mcp_agents.connection_id AND c.revoked=0 AND c.contexts_read=1 AND c.expires_at>unixepoch() AND s.hash=mcp_agents.owner AND s.expires_at>unixepoch() AND s.absolute_expires_at>unixepoch())';
  if (input.stop) {
    if (input.check || input.models || input.wait!==undefined) throw new ApiError('AGENT_INPUT',400);
    await db.batch([
      db.prepare(`UPDATE ${jobs} SET available_until=0${paired?',proof=NULL':''} WHERE connection_id=?`).bind(id),
      db.prepare(`UPDATE ${jobs} SET job=NULL,owner=NULL,state=NULL,deadline=NULL WHERE connection_id=? AND state IN ('ready','claimed')`).bind(id),
    ]);
    return {stopped:true};
  }
  if (input.check) {
    if (input.models || input.wait!==undefined) throw new ApiError('AGENT_INPUT',400);
    const where=`WHERE connection_id=? AND job=? AND state='claimed' AND deadline>unixepoch() AND ${valid}`;
    const active=await db.prepare(`SELECT available_until<=unixepoch()+30 AS renew FROM ${jobs} ${where}`).bind(id,input.check).first<{renew:number}>();
    // Cancellation clears the job deadline. Keep a polling client connected without writing on every check.
    if (paired && active?.renew) {
      const result=await db.prepare(`UPDATE ${jobs} SET available_until=unixepoch()+90 ${where}`).bind(id,input.check).run();
      return {active:result.meta.changes>0};
    }
    return {active:!!active};
  }
  const catalogue=input.models ? encodeCatalogue(input.models) : null;
  await db.prepare(`UPDATE ${jobs} SET job=NULL,owner=NULL,state=NULL,deadline=NULL WHERE connection_id=? AND deadline<=unixepoch()`).bind(id).run();
  if (paired) {
    const row=await db.prepare(`UPDATE mcp_agent_pairs SET catalogue=coalesce(?,catalogue),available_until=unixepoch()+90 WHERE connection_id=? AND ${valid} AND (catalogue IS NOT NULL OR ?=1) RETURNING connection_id`).bind(catalogue,id,Number(!!catalogue)).first();
    if (!row) throw new ApiError('AGENT_INACTIVE',409);
  } else if (catalogue) {
    await db.prepare('INSERT INTO mcp_agents(connection_id,catalogue,available_until) VALUES(?,?,unixepoch()+90) ON CONFLICT(connection_id) DO UPDATE SET catalogue=excluded.catalogue,available_until=excluded.available_until').bind(id,catalogue).run();
  } else await db.prepare('UPDATE mcp_agents SET available_until=unixepoch()+90 WHERE connection_id=? AND available_until>0').bind(id).run();
  for (let i=0;i<(input.wait?11:1);i++) {
    if (i) await waitForAgent(1600,signal);
    signal?.throwIfAborted();
    const status=await db.prepare(`SELECT state FROM ${jobs} WHERE connection_id=? AND available_until>unixepoch()${paired?' AND expires_at>unixepoch() AND proof IS NOT NULL':''}`).bind(id).first<{state:string|null}>();
    if (!status) {
      if (paired) throw new ApiError('AGENT_INACTIVE',409);
      break;
    }
    if (status.state!=='ready') continue;
    const row=await db.prepare(`UPDATE ${jobs} SET state='claimed' WHERE connection_id=? AND state='ready' AND available_until>unixepoch() AND deadline>unixepoch() AND ${valid} RETURNING job`).bind(id).first<{job:string}>();
    if (row) {
      try {
        signal?.throwIfAborted();
        const task=agentTask.parse(await open(queue,db,env.SHARE_ENCRYPTION_KEY!,id,row.job));
        signal?.throwIfAborted();
        return {job:row.job,...task};
      } catch (error) {
        // Release only the undelivered claim. A cancellation or replacement takes precedence.
        await db.prepare(`UPDATE ${jobs} SET state='ready' WHERE connection_id=? AND job=? AND state='claimed' AND deadline>unixepoch()`).bind(id,row.job).run();
        throw error;
      }
    }
  }
  return {job:null};
}
export async function finishAgentTask(env:SharingEnv,id:string,result:z.infer<typeof agentResult>,queue:Queue='oauth') {
  const db=env.AUTH_DB!.withSession('first-primary');
  const {jobs}=queues[queue];
  const job=result.job;
  const active=`connection_id=? AND job=? AND state='claimed' AND deadline>unixepoch()`+
    (queue==='pair'?' AND proof IS NOT NULL AND expires_at>unixepoch()':'');
  const claimed=await db.prepare(`SELECT 1 FROM ${jobs} WHERE ${active}`).bind(id,job).first();
  if (!claimed) throw new ApiError('AGENT_INACTIVE',409);
  const task=agentTask.parse(await open(queue,db,env.SHARE_ENCRYPTION_KEY!,id,job));
  if (sameOptions(task)!==sameOptions(result)) throw new ApiError('AGENT_MODEL_MISMATCH',409);
  const parts=await seal(queue,db,env.SHARE_ENCRYPTION_KEY!,id,job,result.text,true);
  const [changed]=await db.batch([
    db.prepare(`UPDATE ${jobs} SET state='done',available_until=unixepoch()+90 WHERE ${active}`).bind(id,job),
    ...parts,
  ]);
  return {accepted:changed.meta.changes>0};
}

export async function browserTask(env:SharingEnv,id:string,action:z.infer<typeof webAction>,signal:AbortSignal,
  sender:{browser:string}|{id:number;hash:string}) {
  const db=env.AUTH_DB!.withSession('first-primary');
  const paired='browser' in sender;
  const queue=paired?'pair':'oauth';
  const {jobs}=queues[queue];
  const owner=paired?sender.browser:sender.hash;
  const subject=paired?owner:sender.id;
  const permitted=paired?'browser=? AND expires_at>unixepoch()':'connection_id IN ('+live+')';
  if (action.action==='send') {
    if (!paired) await sharingLimit(db,sender.id);
    const row=await db.prepare(`SELECT catalogue FROM ${jobs} WHERE connection_id=? AND ${permitted} AND available_until>unixepoch()`).bind(id,subject).first<{catalogue:string}>();
    const task=action.task;
    if (!row?.catalogue || !acceptsTask(agentCatalogue.parse(JSON.parse(row.catalogue)),task)) throw new ApiError('AGENT_CONNECTION',409);
    const job=action.job??crypto.randomUUID();
    const parts=await seal(queue,db,env.SHARE_ENCRYPTION_KEY!,id,job,task);
    signal.throwIfAborted();
    const [changed]=await db.batch([
      db.prepare(`UPDATE ${jobs} SET job=?,owner=?,state='ready',deadline=unixepoch()+300${paired?',sends=sends+1':''}
        WHERE connection_id=? AND catalogue=? AND available_until>unixepoch() AND (job IS NULL OR deadline<=unixepoch()) AND ${permitted}
        ${paired?'AND sends<120 AND proof IS NOT NULL':''}`).bind(job,owner,id,row.catalogue,subject),
      ...parts,
    ]);
    if (!changed.meta.changes) throw new ApiError('AGENT_BUSY',409);
    if (signal.aborted) {
      await db.prepare(`UPDATE ${jobs} SET job=NULL,owner=NULL,state=NULL,deadline=NULL WHERE connection_id=? AND job=? AND owner=?`).bind(id,job,owner).run();
      signal.throwIfAborted();
    }
    return privateJson({job});
  }
  const where=' WHERE connection_id=? AND job=? AND owner=? AND '+permitted;
  const params=[id,action.job,owner,subject];
  const clear=()=>db.prepare(`UPDATE ${jobs} SET job=NULL,owner=NULL,state=NULL,deadline=NULL`+where).bind(...params).run();
  if (action.action==='cancel') {await clear();return privateJson({cancelled:true});}
  const state=await db.prepare(`SELECT state,available_until>unixepoch() AS online FROM ${jobs}`+where+' AND deadline>unixepoch()').bind(...params).first<{state:string;online:number}>();
  if (action.action==='ack') {
    // Retrying an acknowledgement can never clear a newer job.
    if (!state && !await db.prepare(paired?'SELECT 1 FROM mcp_agent_pairs WHERE browser=? AND expires_at>unixepoch() AND connection_id=?':live+' AND c.id=?').bind(subject,id).first()) throw new ApiError('AGENT_CONNECTION',404);
    if (state && state.state!=='done') throw new ApiError('AGENT_INACTIVE',409);
    if (state) await clear();
    return privateJson({acknowledged:true});
  }
  if (!state || state.state==='ready' && !state.online) throw new ApiError('AGENT_CONNECTION',404);
  if (state.state!=='done') return privateJson({pending:true,...(action.action==='peek' && {phase:state.state})});
  const text=await open(queue,db,env.SHARE_ENCRYPTION_KEY!,id,action.job,true);
  if (action.action==='read' && !(await clear()).meta.changes) throw new ApiError('AGENT_CONNECTION',404);
  return privateJson({text});
}

export async function agentRoute(request:Request,env:SharingEnv,pairs?:{pairing:true;clients:unknown[]}) {
  const path=new URL(request.url).pathname;
  if (!/^\/api\/ai\/agents(?:\/[\da-f-]+)?$/.test(path)) return;
  const listing=path==='/api/ai/agents';
  const discovery=listing && new URL(request.url).searchParams.get('discover')==='1';
  const directory=(authorized=false,channels:unknown[]=[])=>privateJson({
    authorized,channels:pairs?[...pairs.clients,...channels].slice(0,20):channels,pairing:pairs?.pairing,
  });
  try {
    if (request.method!==(listing?'GET':'POST')) throw new ApiError('METHOD',405);
    const session=await requireSession(request,env,!listing);
    if (!env.SHARE_ENCRYPTION_KEY) throw new ApiError('SHARING_NOT_CONFIGURED',503);
    const db=env.AUTH_DB!.withSession('first-primary');
    if (listing) {
      // Keep claimed jobs visible to their sender after the client's idle lease expires.
      // Authorization alone cannot establish model availability.
      const rows=await db.prepare(`SELECT c.id,c.name,g.catalogue FROM mcp_agents g
        JOIN mcp_connections c ON g.connection_id=c.id WHERE c.id IN (${live})
        AND (g.available_until>unixepoch() OR (g.owner=? AND g.deadline>unixepoch()))
        ORDER BY c.created_at DESC,c.id LIMIT 20`).bind(session.id,session.hash).all<{id:string;name:string;catalogue:string}>();
      const channels=rows.results.map(({id,name,catalogue})=>({id,name,models:JSON.parse(catalogue)}));
      if (!discovery) return privateJson(channels);
      const authorized=channels.length>0 || !!await db.prepare(
        'SELECT 1 FROM mcp_connections WHERE account_id=? AND contexts_read=1 AND revoked=0 AND expires_at>unixepoch() LIMIT 1'
      ).bind(session.id).first();
      return directory(authorized,channels);
    }
    const id=z.uuid().parse(path.split('/').at(-1));
    const action=webAction.parse(await boundedJson(request, agentRequestBytes));
    return await browserTask(env,id,action,request.signal,session);
  } catch(error) {
    if (discovery && error instanceof ApiError && ['UNAUTHENTICATED','AUTH_NOT_CONFIGURED','SHARING_NOT_CONFIGURED'].includes(error.code)) {
      return directory();
    }
    return error instanceof ApiError ? privateJson({error:error.code},error.status) : privateJson({error:'AGENT_FAILED'},400);
  }
}
