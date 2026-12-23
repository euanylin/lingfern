import { createMcpHandler, McpServer, type CallToolResult } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { version } from '../package.json';
import { agentCatalogue } from '../src/shared/agentMcp';
import { agentRoute, browserTask, encodeCatalogue, finishAgentTask, nextAgentTask, waitForAgent, webAction } from './agents';
import { ApiError, boundedBody, digest, privateJson, randomSecret } from './auth';
import { agentToolNames, registerAgentTools } from './mcp';
import type { SharingEnv } from './sharing';
import schema from './migrations/0010_agent_pairs.sql';

// Pairing tokens grant no account or snapshot access. Redeeming an invitation never reveals the
// browser's HttpOnly cookie or tab/profile nonce.
const pairPath='/api/ai/agents/pair';
const pairToken='lf_agent_';
const invite=z.strictObject({action:z.literal('invite'),ticket:z.uuid()});
const claim=z.strictObject({action:z.literal('claim'),ticket:z.uuid(),client:z.enum(['Codex','Claude Code','Cursor','External']),models:agentCatalogue.optional()});
const disconnect=z.strictObject({action:z.literal('disconnect'),id:z.uuid()});
const pairing=z.discriminatedUnion('action',[invite,claim,disconnect]);
const valid=(value?:string|null)=>value && /^[\w-]{43}$/.test(value)?value:undefined;
const preview='http://127.0.0.1:8787';
let previewKey:string|undefined;
let previewReady=false;

function ok(value:Record<string,unknown>):CallToolResult {
  return {structuredContent:value,content:[{type:'text',text:JSON.stringify(value)}]};
}
async function call(operation:()=>Promise<Record<string,unknown>>):Promise<CallToolResult> {
  try { return ok(await operation()); }
  catch (error) {
    return {isError:true,content:[{type:'text',text:error instanceof ApiError?error.code:'AGENT_FAILED'}]};
  }
}

async function serve(request:Request,env:SharingEnv,db:D1DatabaseSession) {
  const bearer=request.headers.get('Authorization')?.replace(/^Bearer +/i,'');
  if (!bearer?.startsWith(pairToken) || !valid(bearer.slice(pairToken.length))) throw new ApiError('AGENT_CONNECTION',401);
  const link=await db.prepare(`SELECT connection_id AS id FROM mcp_agent_pairs
    WHERE proof=? AND expires_at>unixepoch() AND (available_until>unixepoch() OR deadline>unixepoch())`)
    .bind(await digest(bearer)).first<{id:string}>();
  if (!link) throw new ApiError('AGENT_CONNECTION',401);
  const handler=createMcpHandler(()=>{
    const server=new McpServer({name:'Lingfern',version},{maxToolInputElements:10_000});
    registerAgentTools(server,
      input=>call(()=>nextAgentTask(env,link.id,input,request.signal,'pair')),
      result=>call(()=>finishAgentTask(env,link.id,result,'pair')));
    return server;
  },{legacy:'stateless',maxRequestBodySize:4_100_000,maxSubscriptions:0,keepAliveMs:0});
  try {
    const response=await handler.fetch(request);
    const headers=new Headers(response.headers);
    headers.set('Cache-Control','private, no-store');
    headers.set('X-Content-Type-Options','nosniff');
    headers.set('Referrer-Policy','no-referrer');
    return new Response(response.body,{status:response.status,headers});
  } finally { await handler.close(); }
}

async function join(db:D1DatabaseSession,body:z.infer<typeof claim>) {
  // Validate before redeeming. A fresh invitation cannot have a queued job.
  // Older clients can still claim first and register later with agent_next.
  const catalogue=body.models ? encodeCatalogue(body.models) : null;
  const token=pairToken+randomSecret();
  const row=await db.prepare(`UPDATE mcp_agent_pairs SET ticket=NULL,proof=?,name=? || ' · ' || substr(connection_id,1,8),
    catalogue=?,expires_at=unixepoch()+3600,available_until=unixepoch()+90
    WHERE ticket=? AND expires_at>unixepoch() AND proof IS NULL RETURNING name`)
    .bind(await digest(token),body.client,catalogue,await digest(body.ticket)).first<{name:string}>();
  if (!row) throw new ApiError('AGENT_CONNECTION',403);
  return privateJson({token,name:row.name,...(catalogue && {registered:true,tools:agentToolNames})});
}
async function createInvite(request:Request,db:D1DatabaseSession,ticket:string,browser:string,secret:string) {
  const id=crypto.randomUUID();
  // The short window and rotating bucket limit anonymous invitations without storing addresses.
  const bucket=await digest([secret,Math.floor(Date.now()/3600000),request.headers.get('CF-Connecting-IP')].join('/'));
  const code=await digest(ticket);
  const result=await db.batch([
    db.prepare('DELETE FROM mcp_agent_pairs WHERE expires_at<=unixepoch()'),
    db.prepare('DELETE FROM mcp_agent_pairs WHERE browser=? AND ticket IS NOT NULL').bind(browser),
    db.prepare(`INSERT INTO mcp_agent_pairs(connection_id,browser,bucket,ticket,expires_at)
      SELECT ?,?,?,?,unixepoch()+300
      WHERE (SELECT count(*) FROM mcp_agent_pairs WHERE browser=?)<8
      AND (SELECT count(*) FROM mcp_agent_pairs WHERE bucket=?)<60`).bind(id,browser,bucket,code,browser,bucket),
  ]);
  if (!result[2].meta.changes) throw new ApiError('AGENT_BUSY',429);
  // The inviting tab can recognize its own connection when the client
  // publishes a catalogue, even if other clients come online first.
  return privateJson({created:true,id});
}

// During the initial burst, hold one directory request for up to 1.5s.
// Probe only the inviting browser's indexed row, never the full catalogues
// or account session. A missing, redeemed or old ticket ends the wait.
async function waitForClaim(db:D1DatabaseSession,browser:string,id:string,signal:AbortSignal) {
  const probe=db.prepare(`SELECT expires_at-unixepoch() AS ttl FROM mcp_agent_pairs
    WHERE connection_id=? AND browser=? AND ticket IS NOT NULL AND expires_at>unixepoch()+285`).bind(id,browser);
  const end=Date.now()+1500;
  for (let i=0;i<8;i++) {
    signal.throwIfAborted();
    const pending=await probe.first<{ttl:number}>();
    if (!pending) return;
    const delay=pending.ttl>297 ? 200 : 500;
    if (Date.now()+delay>end) return;
    await waitForAgent(delay,signal);
  }
}

export async function agentPairRoute(request:Request,env:SharingEnv) {
  const url=new URL(request.url),path=url.pathname;
  const directory=path==='/api/ai/agents' && url.searchParams.get('discover')==='1' && request.method==='GET';
  const paired=path==='/mcp' && request.headers.get('Authorization')?.match(/^Bearer +(.+)$/i)?.[1].startsWith(pairToken);
  if (!directory && !paired && path!==pairPath && !path.startsWith(pairPath+'/')) return;
  if (url.search && !directory) return privateJson({error:'INPUT'},400);
  const local=env.LOCAL_AUTH==='true' && url.origin===preview;
  if (!local && url.origin!=='https://lingfern.com') return privateJson({error:'ORIGIN'},403);
  const origin=request.headers.get('Origin');
  const native=!request.headers.has('Origin') && !request.headers.has('Sec-Fetch-Site');
  const web=(origin===url.origin || local && origin==='http://127.0.0.1:5173' || directory && !origin)
    && request.headers.get('Sec-Fetch-Site')!=='cross-site';
  if (!web && !native) return privateJson({error:'ORIGIN'},403);
  if (!env.AUTH_DB || !local && !env.SHARE_ENCRYPTION_KEY)
    return directory?undefined:privateJson({error:'SHARING_NOT_CONFIGURED'},503);
  try {
    // Hosted deployments require the configured key and migrated database. Bare local previews
    // lack both.
    if (local && !env.SHARE_ENCRYPTION_KEY && !previewReady) {
      await env.AUTH_DB.batch(schema.split('-- statement').map(sql=>env.AUTH_DB!.prepare(sql.trim())));
      previewReady=true;
    }
    const secret=env.SHARE_ENCRYPTION_KEY ?? (previewKey??=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))));
    const pairEnv={...env,SHARE_ENCRYPTION_KEY:secret};
    const db=env.AUTH_DB.withSession('first-primary');
    const cookie=local?'lingfern_local_agent':'__Host-lingfern_agent';
    const values=(request.headers.get('Cookie')??'').split(';').map(row=>row.trim()).filter(row=>row.startsWith(cookie+'='));
    const owner=values.length===1?valid(values[0].slice(cookie.length+1)):undefined;
    const group=z.uuid().safeParse(request.headers.get('X-Lingfern-Group')).data;
    const browser=owner && group && await digest(owner+':'+group);
    if (directory) {
      const pending=request.headers.get('X-Lingfern-Invite');
      if (browser && pending && z.uuid().safeParse(pending).success) await waitForClaim(db,browser,pending,request.signal);
      const rows=browser?await db.prepare(`SELECT connection_id AS id,name,catalogue FROM mcp_agent_pairs
        WHERE browser=? AND catalogue IS NOT NULL AND expires_at>unixepoch()
        AND ((proof IS NOT NULL AND available_until>unixepoch()) OR deadline>unixepoch()) ORDER BY expires_at DESC LIMIT 8`)
        .bind(browser).all<{id:string;name:string;catalogue:string}>():undefined;
      const clients=rows?.results.map(({id,name,catalogue})=>({id,name,models:JSON.parse(catalogue),paired:true}))??[];
      return await agentRoute(request,env,{pairing:true,clients});
    }
    if (request.method!=='POST') return privateJson({error:'METHOD'},405);
    if (request.headers.get('Content-Type')?.split(';',1)[0].trim().toLowerCase()!=='application/json') throw new ApiError('INPUT',415);
    if (paired) {
      if (!native) throw new ApiError('ORIGIN',403);
      return await serve(request,pairEnv,db);
    }
    const limit=path!==pairPath ? 6_000_000 : native ? 64_000 : 1024;
    const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await boundedBody(request.body,limit)));
    if (path===pairPath) {
      const body=pairing.parse(data);
      if (body.action==='claim') {
        if (!native) throw new ApiError('ORIGIN',403);
        return await join(db,body);
      }
      if (!web || !group) throw new ApiError('ORIGIN',403);
      if (body.action==='disconnect') {
        if (!browser) throw new ApiError('AGENT_CONNECTION',403);
        await db.prepare('DELETE FROM mcp_agent_pairs WHERE connection_id=? AND browser=?').bind(body.id,browser).run();
        return privateJson({disconnected:true});
      }
      const key=owner??randomSecret();
      const response=await createInvite(request,db,body.ticket,browser??await digest(key+':'+group),secret);
      response.headers.set('Set-Cookie',cookie+'='+key+'; Path=/; SameSite=Strict; HttpOnly'+(local?'':'; Secure'));
      return response;
    }
    if (!web || !browser) throw new ApiError('AGENT_CONNECTION',403);
    const id=z.uuid().parse(path.slice(pairPath.length+1));
    return await browserTask(pairEnv,id,webAction.parse(data),request.signal,{browser});
  } catch(error) {
    return error instanceof ApiError?privateJson({error:error.code},error.status):privateJson({error:'AGENT_FAILED'},400);
  }
}
