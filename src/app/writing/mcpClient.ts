import { z } from 'zod';
import { portableMcpConfig } from '../../shared/writing';
import { mcpClientInfo, legacyProtocol, modernMcp, mcpCapabilities, mcpKinds, mcpRpc, sessionId, writingMcpRequest, type McpKind, type WritingMcpMethod } from '../../shared/writingMcp';

export function readMcpEndpoint(config: string) {
  const writingMcpEndpoint=portableMcpConfig.shape.url;
  const value = z.object({ url: writingMcpEndpoint.optional(), mcpServers: z.record(z.string(), z.object({ url: writingMcpEndpoint.optional() })).optional() }).parse(JSON.parse(config));
  const endpoints = [...new Set([value.url, ...Object.values(value.mcpServers ?? {}).map(item => item.url)].filter((url): url is string => !!url))];
  if (endpoints.length !== 1) throw new Error('MCP_CONFIG');
  return endpoints[0];
}

const reply=z.object({session:sessionId.nullable(),message:mcpRpc.nullable(),changed:z.array(z.enum(mcpKinds)).optional()});
const legacyHello=z.object({protocolVersion:legacyProtocol,capabilities:mcpCapabilities});
const modernHello=z.object({supportedVersions:z.array(z.string()),capabilities:mcpCapabilities});
const knownFailures=new Set(['MCP_LEGACY','MCP_AUTH','MCP_ENDPOINT_DISABLED','MCP_SESSION','MCP_TIMEOUT','MCP_UNSUPPORTED','MCP_RPC']);

export async function connectWritingMcp(endpoint:string, token:string, signal:AbortSignal) {
  let session:string|undefined, id=0, closed=false;
  let protocol:typeof modernMcp|z.infer<typeof legacyProtocol>=modernMcp;
  const changed=new Set<McpKind>();
  const lifetime=new AbortController();
  const post=(input:object,signal:AbortSignal)=>fetch('/api/writing/mcp',{
    method:'POST',credentials:'omit',cache:'no-store',redirect:'error',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(input),signal,
  });
  const cleanup=(action:object)=>post({endpoint,token,session,protocol,...action},AbortSignal.timeout(5000))
    .then(response=>response.body?.cancel()).catch(()=>{});
  function close() {
    if (closed) return;
    closed=true;
    lifetime.abort();
    if (session) void cleanup({close:true});
  }
  async function call(method:WritingMcpMethod, params?:Record<string,unknown>, requestSignal=signal) {
    const active=AbortSignal.any([requestSignal,lifetime.signal,AbortSignal.timeout(method==='tools/call'?125_000:40_000)]);
    active.throwIfAborted();
    const message={jsonrpc:'2.0',method,...(method.startsWith('notifications/')?{}:{id:++id}),params};
    const input=writingMcpRequest.parse({endpoint,token,session,protocol,message});
    const cancel=()=>{
      if (protocol!==modernMcp && method==='tools/call' && session) void cleanup({
        message:{jsonrpc:'2.0',method:'notifications/cancelled',params:{requestId:message.id}},
      });
    };
    active.addEventListener('abort',cancel,{once:true});
    try {
      const response=await post(input,active);
      const raw=await response.json();
      active.throwIfAborted();
      if (!response.ok) {
        const code=z.object({error:z.string()}).safeParse(raw).data?.error;
        throw Error(code && knownFailures.has(code)?code:response.status===429?'MCP_RATE':'MCP_REQUEST');
      }
      const data=reply.parse(raw);
      if (message.id!==data.message?.id || method!=='initialize' && data.session!==(session??null)) throw Error('MCP_RESPONSE');
      if (data.message?.error) throw Error('MCP_RPC');
      if (method==='initialize') session=data.session??undefined;
      data.changed?.forEach(kind=>changed.add(kind));
      const result=data.message?.result;
      if (protocol===modernMcp && result?.resultType!==undefined && result.resultType!=='complete') throw Error('MCP_UNSUPPORTED');
      return result;
    } finally { active.removeEventListener('abort',cancel); }
  }

  try {
    let capabilities;
    try {
      const hello=modernHello.parse(await call('server/discover'));
      if (!hello.supportedVersions.includes(modernMcp)) throw Error('MCP_UNSUPPORTED');
      capabilities=hello.capabilities;
    } catch (error) {
      if (!(error instanceof Error) || error.message!=='MCP_LEGACY') throw error;
      protocol='2025-11-25';
      const hello=legacyHello.parse(await call('initialize',{protocolVersion:protocol,capabilities:{},clientInfo:mcpClientInfo}));
      protocol=hello.protocolVersion;
      capabilities=hello.capabilities;
      await call('notifications/initialized');
    }
    const kinds=mcpKinds.filter(kind=>capabilities[kind]);
    if (!kinds.length) throw Error('MCP_UNSUPPORTED');
    return {call,kinds,changed,close,protocol,privateValues:session?[session]:[]};
  } catch (error) { close(); throw error; }
}
