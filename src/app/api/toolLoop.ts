import { containsCredential, envelope } from '../../shared/assistant';
import { graphemePrefix } from '../../shared/graphemes';
import { planningContext, toolPlan, type McpTool, type CompletedCall, type PlanningContext } from '../../shared/writingMcp';

export type Reviewed = {args:string;result:string};
export type OfferedTool = {
  tool:McpTool; keys:readonly string[];
  review:(args:string,signal:AbortSignal,check:()=>void,unique?:(args:string)=>void)=>Promise<string|Reviewed>;
  checkServer?:()=>Promise<void>;
  close?:()=>void;
  endpoint?:string;
};
export type McpInput=string|OfferedTool|{offers:OfferedTool[]};
export function closeTools(input?:McpInput) {
  if (input && typeof input!=='string') for (const item of 'offers' in input?input.offers:[input]) item.close?.();
}

function fingerprint(name:string,args:unknown) {
  return name+JSON.stringify(args,(_key,value)=>value && typeof value==='object' && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value).sort(([a],[b])=>a<b?-1:a>b?1:0)) : value);
}

// Fit the escaped wire representation, including the wrapper around each
// result. Keep all call IDs and mark excerpts instead of dropping later calls.
function fitResult(raw:string,budget:number) {
  if (JSON.stringify(raw).length<=budget) return raw;
  let length=Math.floor(budget/2);
  while (length>0) {
    const excerpt=graphemePrefix(raw,length).replace(/[\uD800-\uDBFF]$/,'');
    const value=JSON.stringify({truncated:true,originalLength:raw.length,excerpt});
    if (JSON.stringify(value).length<=budget) return value;
    length=Math.floor(length*.8);
  }
  throw Error('CONTEXT');
}

// Review each operation in order. Only actually executed arguments and
// explicitly released results may enter a subsequent model round.
export async function runTools(offers:OfferedTool[], signal:AbortSignal, check:()=>void,
  ask:(plan:PlanningContext)=>Promise<string>) {
  const tools=offers.map(({tool},i)=>({tool,alias:'lf_mcp_'+(i+1)}));
  const rounds:CompletedCall[][]=[];
  let evidenceOnly:true|undefined;
  const ids=new Set<string>(), executed=new Set<string>();
  const keys=offers.flatMap(item=>item.keys);
  const protect=(text:string)=>{ if (containsCredential(text,keys)) throw Error('SECRET'); };
  const summary=()=>{
    const calls=rounds.flat();
    const entries=calls.map(call=>({
      tool:tools.find(item=>item.alias===call.name)!.tool.name,alias:call.name,id:call.id,result:'',
    }));
    const budget=Math.floor((32_000-JSON.stringify(entries).length)/Math.max(entries.length,1));
    return JSON.stringify(entries.map((entry,i)=>({...entry,result:fitResult(calls[i].result,budget)})));
  };
  for (let step=0;step<3 && ids.size<6;step++) {
    check();
    for (const item of offers) await item.checkServer?.();
    check();
    const budget=Math.floor(30_000/Math.max(1,ids.size));
    const plan=planningContext.safeParse({tools,evidenceOnly,rounds:rounds.map(batch=>batch.map(call=>({
      ...call,result:fitResult(call.result,budget),
    })))});
    if (!plan.success) throw Error('CONTEXT');
    protect(JSON.stringify(plan.data));
    const raw=await ask(plan.data);
    check();
    protect(raw);
    const parsed=toolPlan.safeParse(envelope(raw));
    if (!parsed.success) throw Error('INVALID_TOOL');
    const {calls}=parsed.data;
    evidenceOnly ||= parsed.data.evidenceOnly;
    if (!calls.length) break;
    protect(JSON.stringify(calls));
    const proposed=new Set<string>();
    const batch=calls.map(call=>{
      const item=offers[tools.findIndex(t=>t.alias===call.name)];
      const hash=fingerprint(call.name,call.arguments);
      if (!item || ids.has(call.id) || ids.size>=6 || proposed.has(hash) || executed.has(hash)) throw Error('INVALID_TOOL');
      ids.add(call.id);
      proposed.add(hash);
      return {item,call};
    });
    const round:CompletedCall[]=[];
    rounds.push(round);
    for (const {item,call} of batch) {
      check();
      const args=JSON.stringify(call.arguments,null,2);
      const unique=(value:string)=>{
        protect(value);
        const decoded=JSON.parse(value);
        protect(JSON.stringify(decoded));
        if (executed.has(fingerprint(call.name,decoded))) throw Error('INVALID_TOOL');
      };
      await item.checkServer?.();
      check();
      const reviewed=await item.review(args,signal,check,unique);
      check();
      const actual=typeof reviewed==='string'?{args,result:reviewed}:reviewed;
      unique(actual.args);
      protect(actual.result);
      const values=JSON.parse(actual.args);
      executed.add(fingerprint(call.name,values));
      round.push({...call,arguments:values,result:actual.result});
    }
  }
  return summary();
}
