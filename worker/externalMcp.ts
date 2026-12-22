import { CLIENT_CAPABILITIES_META_KEY, CLIENT_INFO_META_KEY, PROTOCOL_VERSION_META_KEY, ProtocolErrorCode } from '@modelcontextprotocol/server';
import { eventStreamLines } from '../src/shared/eventStream';
import { closeMcpRequest, mcpClientInfo, modernMcp, mcpKinds, mcpRpc, sessionId, writingMcpRequest, type McpKind } from '../src/shared/writingMcp';
import { boundedBody, privateJson } from './auth';

const limit = 384_000;
const headerValue = (value:string) => /^[!-~][ -~]*$/.test(value) && !value.endsWith(' ') && !value.startsWith('=?base64?')
  ? value : '=?base64?' + btoa(Array.from(new TextEncoder().encode(value),byte=>String.fromCharCode(byte)).join('')) + '?=';

async function readEvents(body:ReadableStream<Uint8Array>, id:number, changed:Set<McpKind>) {
  const reader=body.getReader(), decoder=new TextDecoder('utf-8',{fatal:true}), lines=eventStreamLines();
  let event:string[]=[], size=0;
  try {
    for (;;) {
      const {value,done}=await reader.read();
      if (done) throw Error('MCP_INCOMPLETE');
      size+=value.length;
      if (size>limit) throw Error('MCP_CAPACITY');
      for (const line of lines(decoder.decode(value,{stream:true}))) {
        if (line.startsWith('data:')) event.push(line.slice(5).replace(/^ /,''));
        if (line || !event.length) continue;
        const data=event.join('\n');
        event=[];
        if (!data) continue; // SSE priming event
        const row=JSON.parse(data);
        if (row?.jsonrpc!=='2.0') throw Error('MCP_RESPONSE');
        if (row.id===id && !row.method) return row;
        if (row.id!==undefined || typeof row.method!=='string') throw Error('MCP_RESPONSE');
        for (const kind of mcpKinds) if (row.method==='notifications/'+kind+'/list_changed') changed.add(kind);
      }
    }
  } finally {
    await reader.cancel().catch(()=>{});
    reader.releaseLock();
  }
}

// Browser credentials, cookies and arbitrary headers never cross the gateway.
export async function proxyMcp(request:Request, approved='') {
  let input;
  try {
    const raw=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await boundedBody(request.body,96_000)));
    input=raw?.close ? closeMcpRequest.parse(raw) : writingMcpRequest.parse(raw);
  } catch { return privateJson({error:'INPUT'},400); }
  const {endpoint,token,session,protocol}=input;
  if (!approved.split(',').some(url=>url.trim()===endpoint)) return privateJson({error:'MCP_ENDPOINT_DISABLED'},403);
  const headers=new Headers({Accept:'application/json, text/event-stream'});
  if (token) headers.set('Authorization','Bearer '+token);
  if (session) headers.set('Mcp-Session-Id',session);
  const modern=protocol===modernMcp;
  const message='message' in input ? input.message : undefined;
  if (message?.method!=='initialize') headers.set('MCP-Protocol-Version',protocol);
  if (message) headers.set('Content-Type','application/json');
  if (message?.params) delete message.params._meta;
  if (message?.method==='initialize') message.params={protocolVersion:protocol,capabilities:{},clientInfo:mcpClientInfo};
  if (message && modern) {
    headers.set('Mcp-Method',message.method);
    const name=message.method==='resources/read' ? message.params?.uri :
      ['tools/call','prompts/get'].includes(message.method) ? message.params?.name : undefined;
    if (typeof name==='string') headers.set('Mcp-Name',headerValue(name));
    message.params={...message.params,_meta:{
      [PROTOCOL_VERSION_META_KEY]:protocol,[CLIENT_CAPABILITIES_META_KEY]:{},[CLIENT_INFO_META_KEY]:mcpClientInfo,
    }};
  }
  const signal=AbortSignal.any([request.signal,AbortSignal.timeout(message?.method==='tools/call'?120_000:35_000)]);
  const probe=message?.method==='server/discover';
  try {
    const upstream=await fetch(endpoint,{method:message?'POST':'DELETE',body:JSON.stringify(message),headers,redirect:'manual',signal});
    const status=upstream.status;
    if (probe && [400,404,405].includes(status)) {
      // A modern version, capability or header error is not a legacy handshake.
      const bytes=upstream.body?await boundedBody(upstream.body,limit):undefined;
      let rpc;
      try { rpc=bytes && JSON.parse(new TextDecoder().decode(bytes)); } catch { /* legacy text response */ }
      if (rpc?.jsonrpc==='2.0' && [-32020,ProtocolErrorCode.MissingRequiredClientCapability,
        ProtocolErrorCode.UnsupportedProtocolVersion,ProtocolErrorCode.MethodNotFound].includes(rpc.error?.code)) {
        return privateJson({error:'MCP_UNSUPPORTED'},409);
      }
      return privateJson({error:'MCP_LEGACY'},409);
    }
    if (!upstream.ok || !message || status===202) {
      await upstream.body?.cancel().catch(()=>{});
      if (!message && (upstream.ok || status===405 || status===404)) return privateJson({closed:true});
      if (status===202 && message && !message.id) return privateJson({session:session??null,message:null});
      if (status===401 || status===403) return privateJson({error:'MCP_AUTH'},401);
      if (status===404 && session) return privateJson({error:'MCP_SESSION'},409);
      return privateJson({error:'MCP_UPSTREAM'},status===429?429:502);
    }
    if (!upstream.body || !message.id) throw Error('MCP_RESPONSE');
    const type=upstream.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase();
    const changed=new Set<McpKind>();
    if (type!=='text/event-stream' && type!=='application/json') {
      await upstream.body.cancel().catch(()=>{});
      throw Error('MCP_RESPONSE');
    }
    const raw=type==='text/event-stream' ? await readEvents(upstream.body,message.id,changed) :
      JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await boundedBody(upstream.body,limit)));
    const payload=mcpRpc.parse(raw);
    if (payload.id!==message.id) throw Error('MCP_RESPONSE');
    if (probe && payload.error?.code===ProtocolErrorCode.MethodNotFound) return privateJson({error:'MCP_LEGACY'},409);
    const received=upstream.headers.get('Mcp-Session-Id');
    if (received && (modern || message.method!=='initialize' && received!==session)) throw Error('MCP_SESSION');
    return privateJson({session:received===null ? session??null : sessionId.parse(received),message:payload,
      ...(changed.size && {changed:[...changed]})});
  } catch { return privateJson({error:signal.aborted?'MCP_TIMEOUT':'MCP_UPSTREAM'},signal.aborted?504:502); }
}
