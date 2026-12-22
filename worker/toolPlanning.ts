import type { WritingProvider } from '../src/shared/writingAi';
import { toolInstructions, toolTextFormat, type PlanningContext } from '../src/shared/writingMcp';

export function planningProtocol(plan:PlanningContext,provider:WritingProvider) {
  const functions=plan.tools.map(({alias,tool})=>({
    name:alias,description:[tool.name,tool.description].filter(Boolean).join(' — '),
    parameters:tool.inputSchema??{type:'object',properties:{}},
  }));
  const definitions=provider==='anthropic'?functions.map(({name,description,parameters})=>({name,description,input_schema:parameters}))
    :provider==='google'?[{functionDeclarations:functions.map(({name,description,parameters})=>({name,description,parametersJsonSchema:parameters}))}]
    :functions.map(fn=>({type:'function',function:fn}));
  return {definitions,system:toolInstructions,fallback:toolTextFormat,direct:false,treeDiscussion:false};
}

// Reasoning signatures and private model state stay upstream. Start a fresh
// pass with approved evidence when a protocol needs opaque continuation data.
export function planningHistory(plan:PlanningContext,format:'chat'|'anthropic'|'responses'|'google') {
  const messages:object[]=[];
  for (const calls of plan.rounds) {
    if (format==='responses') messages.push(
      ...calls.map(call=>({type:'function_call',call_id:call.id,name:call.name,arguments:JSON.stringify(call.arguments)})),
      ...calls.map(call=>({type:'function_call_output',call_id:call.id,output:call.result})),
    );
    else if (format==='google') messages.push(
      {role:'model',parts:calls.map(call=>({functionCall:{id:call.id,name:call.name,args:call.arguments}}))},
      {role:'user',parts:calls.map(call=>({functionResponse:{id:call.id,name:call.name,response:{result:call.result}}}))},
    );
    else if (format==='anthropic') messages.push(
      {role:'assistant',content:calls.map(call=>({type:'tool_use',id:call.id,name:call.name,input:call.arguments}))},
      {role:'user',content:calls.map(call=>({type:'tool_result',tool_use_id:call.id,content:call.result}))},
    );
    else messages.push({role:'assistant',content:null,tool_calls:calls.map(call=>({
      type:'function',id:call.id,function:{name:call.name,arguments:JSON.stringify(call.arguments)},
    }))},...calls.map(call=>({role:'tool',tool_call_id:call.id,content:call.result})));
  }
  return messages;
}

export function responsesTools(definitions?:unknown[]) {
  return definitions?.map(item=>({type:'function',...(item as {function:object}).function,strict:false}));
}
