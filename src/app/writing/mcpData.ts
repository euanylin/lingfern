import { graphemePrefix } from '../../shared/graphemes';
import { z } from 'zod';
import { containsCredential } from '../../shared/assistant';
import { mcpTool, type McpKind, type McpTool } from '../../shared/writingMcp';
import { connectWritingMcp } from './mcpClient';

const entry=z.object({
  name:z.string().min(1).max(512),description:z.string().max(5000).optional(),uri:z.string().min(1).max(2000).optional(),
  inputSchema:z.record(z.string(),z.unknown()).optional(),outputSchema:z.record(z.string(),z.unknown()).optional(),
  arguments:z.array(z.object({name:z.string().min(1),required:z.boolean().optional(),description:z.string().optional()})).optional(),
});
export type Entry=z.infer<typeof entry> & {kind:McpKind};
export type Connection=Awaited<ReturnType<typeof connectWritingMcp>> & {checkServer?:()=>Promise<void>};
export function asTool(item:Entry) {
  const tool=mcpTool.safeParse({name:item.name,description:item.description,inputSchema:item.inputSchema,outputSchema:item.outputSchema});
  return item.kind==='tools' && tool.success ? tool.data : undefined;
}

export async function discover(mcp:Connection,kind:McpKind,signal:AbortSignal,keys:readonly string[]) {
  const entries:Entry[]=[], seen=new Set<string>(), names=new Set<string>();
  let cursor:string|undefined;
  mcp.changed.delete(kind);
  for (;;) {
    signal.throwIfAborted();
    const response=await mcp.call(`${kind}/list`,cursor===undefined ? undefined : {cursor},signal);
    for (const row of z.array(entry).max(500).parse(response?.[kind])) {
      const name=kind==='resources'?row.uri:row.name;
      if (!name || names.has(name) || kind==='tools' && !asTool({...row,kind})) throw Error('MCP_DISCOVERY');
      if (containsCredential(JSON.stringify(row),keys)) throw Error('SECRET');
      names.add(name);
      entries.push({...row,kind});
      if (entries.length===500) break;
    }
    if (mcp.changed.has(kind)) throw Error('MCP_CHANGED');
    cursor=z.string().max(8000).optional().parse(response?.nextCursor);
    if (cursor===undefined || entries.length===500) return entries;
    if (seen.has(cursor) || seen.size>=19) throw Error('MCP_DISCOVERY');
    seen.add(cursor);
  }
}

// Only discovery can be restarted automatically. Never replay an operation.
export async function discoverServer(endpoint:string,token:string,signal:AbortSignal,keys:readonly string[],checkServer?:()=>Promise<void>) {
  for (let attempt=0;;attempt++) {
    await checkServer?.();
    signal.throwIfAborted();
    let mcp:Connection|undefined;
    try {
      const client=await connectWritingMcp(endpoint,token,signal);
      mcp=client;
      const pages=await Promise.allSettled(client.kinds.map(kind=>discover(client,kind,signal,[...keys,...client.privateValues])));
      await checkServer?.();
      signal.throwIfAborted();
      const failed=pages.filter(item=>item.status==='rejected');
      const invalid=failed.find(({reason})=>reason instanceof Error && ['MCP_SESSION','MCP_CHANGED'].includes(reason.message));
      if (invalid) throw invalid.reason;
      if (failed.length===pages.length) throw failed[0].reason;
      // Another stream can invalidate a list after its own request has settled.
      if (pages.some((page,i)=>page.status==='fulfilled' && client.changed.has(client.kinds[i]))) throw Error('MCP_CHANGED');
      const rows=pages.flatMap(item=>item.status==='fulfilled'?item.value:[]);
      return {connection:{...client,checkServer},rows,partial:failed.length>0};
    } catch (error) {
      mcp?.close();
      signal.throwIfAborted();
      if (attempt || !(error instanceof Error) || !['MCP_SESSION','MCP_CHANGED'].includes(error.message)) throw error;
    }
  }
}

export function validateMcp(schema:McpTool['inputSchema'], value:unknown, signal:AbortSignal, code='MCP_ARGUMENTS') {
  signal.throwIfAborted();
  if (!schema) return;
  return new Promise<void>((resolve,reject)=>{
    // Output checks happen after the tool has already run.
    const failure=(reason:string)=>Error(code==='MCP_OUTPUT'?code:reason);
    let worker:Worker;
    try { worker=new Worker(new URL('./mcpSchema.worker.ts',import.meta.url),{type:'module'}); }
    catch { reject(failure('MCP_UNSUPPORTED')); return; }
    const unsupported=()=>finish(failure('MCP_UNSUPPORTED'));
    let timer=setTimeout(()=>finish(failure('MCP_TIMEOUT')),15_000);
    const abort=()=>finish(signal.reason);
    function finish(error?:unknown) {
      clearTimeout(timer);
      signal.removeEventListener('abort',abort);
      worker.onmessage=null;
      worker.removeEventListener('error',unsupported);
      worker.removeEventListener('messageerror',unsupported);
      worker.terminate();
      if (error === undefined) resolve();
      else reject(error);
    }
    signal.addEventListener('abort',abort,{once:true});
    worker.onmessage=({data})=>{
      if (data!=='ready') return unsupported();
      // Give validation its own deadline after the module has loaded.
      clearTimeout(timer);
      timer=setTimeout(unsupported,5000);
      worker.onmessage=({data})=>{
        finish(data==='ok'?undefined:failure(data==='invalid'?code:'MCP_UNSUPPORTED'));
      };
      try { worker.postMessage({schema,value}); }
      catch { unsupported(); }
    };
    worker.addEventListener('error',unsupported);
    worker.addEventListener('messageerror',unsupported);
  });
}

export function mcpParameters(chosen:Entry,args:string) {
  if (chosen.kind==='resources') return {uri:chosen.uri};
  try {
    if (args.length>8000) throw Error();
    const values=z.record(z.string(),chosen.kind==='prompts'?z.string():z.unknown()).parse(JSON.parse(args));
    if (chosen.kind==='prompts' && chosen.arguments?.some(arg=>arg.required && !Object.hasOwn(values,arg.name))) throw Error();
    return {name:chosen.name,arguments:values};
  } catch { throw Error('MCP_ARGUMENTS'); }
}

const text=z.object({type:z.literal('text'),text:z.string()});
const binary=z.object({type:z.enum(['image','audio']),mimeType:z.string(),data:z.base64()})
  .transform(({type,mimeType,data})=>({type,mimeType,base64Length:data.length,omitted:true}));
const resource=z.object({uri:z.string(),mimeType:z.string().optional(),text:z.string().optional(),blob:z.base64().optional()})
  .refine(row=>(row.text!==undefined)!==(row.blob!==undefined))
  .transform(({blob,...rest})=>blob===undefined?rest:{...rest,base64Length:blob.length,omitted:true});
const block=z.union([text,binary,z.object({type:z.literal('resource'),resource}),
  z.object({type:z.literal('resource_link'),name:z.string(),uri:z.string(),description:z.string().optional(),mimeType:z.string().optional()})]);
const toolResult=z.object({content:z.array(block).optional(),structuredContent:z.json().optional(),
  isError:z.boolean().optional()}).refine(row=>row.content!==undefined || row.structuredContent!==undefined);

export async function mcpResult(chosen:Entry,value:unknown,keys:readonly string[],signal:AbortSignal) {
  signal.throwIfAborted();
  if (containsCredential(JSON.stringify(value??null),keys)) throw Error('SECRET');
  const parsed=chosen.kind==='tools'?toolResult.safeParse(value):chosen.kind==='resources'?
    z.object({contents:z.array(resource).min(1)}).safeParse(value):
    z.object({messages:z.array(z.object({role:z.enum(['user','assistant']),content:block})).min(1)}).safeParse(value);
  if (!parsed.success) throw Error('MCP_RESPONSE');
  const data=parsed.data;
  if ('isError' in data && data.isError) throw Error('MCP_BUSINESS');
  if (chosen.kind==='tools' && chosen.outputSchema) {
    if (!('structuredContent' in data) || data.structuredContent===undefined) throw Error('MCP_OUTPUT');
    await validateMcp(chosen.outputSchema,data.structuredContent,signal,'MCP_OUTPUT');
  }
  const raw=JSON.stringify(data);
  if (raw.length<=32_000) return raw;
  return JSON.stringify({truncated:true,originalLength:raw.length,excerpt:graphemePrefix(raw, 15_000)});
}
