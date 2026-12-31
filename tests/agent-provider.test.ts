import * as agentTransport from '../src/app/api/agent';
import { afterEach, expect, it, vi } from 'vitest';
import { agentChoices, agentDefault, assignAgent, modelConnection } from '../src/app/api/agent';
import { invitationDelay, invitedChannel, selectChannel } from '../src/app/api/agentDiscovery';
import { setupPrompt } from '../src/app/api/agentPrompt';
import { chooseApiModel } from '../src/app/api/useApiSettings';
import { resolveMcp, streamProvider, validatedReply } from '../src/app/api/provider';
import { assistantTurn } from '../src/app/api/turn';
import { agentLabel, agentModelId, effectiveApiModel } from '../src/shared/apiSettings';
import { readApiSettings } from '../src/data/apiSettings';
import { writingPlan } from '../src/shared/writingAi';
import { parseGradeReply, savedGradeSchema, type GradeContext } from '../src/shared/aiGrading';

const code=crypto.randomUUID();
const choices=agentChoices({id:code,name:'test',models:[{agent:'codex',model:'test',effort:{levels:['low','high']},fast:true},{agent:'claude_code',model:'test-claude[1m]'}]});
function fixture(...replies:object[]) {
  const calls:{agent:string;input:{prompt:string;images:unknown[]}}[]=[];
  const http=vi.fn(()=>{ throw Error('No HTTP model calls allowed'); });
  vi.stubGlobal('fetch',http);
  vi.spyOn(agentTransport,'sendAgentTask').mockImplementation(async (id,_signal,input)=>{
    expect(id).toBe(code);
    const task=input as typeof calls[number]['input'] & {agent:string};
    expect(task.prompt).not.toContain(code);
    calls.push({agent:task.agent,input:task});
    const reply=replies.shift() as {error?:string;text:string};
    if (reply.error) throw Error(reply.error);
    return reply.text;
  });
  return {calls,http};
}
afterEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks();});

it('checks the external agent prompt before queuing a large PDF', async () => {
  const {calls,http}=fixture();
  const connection=modelConnection(choices[0].item,choices[0].credential);
  const pdf={kind:'text',name:'reading.pdf',mime:'application/pdf',text:'Page '.repeat(400_000)};
  await expect(streamProvider('/api/writing/generate',{...connection,messages:[{role:'user',content:'Read this'}],
    attachments:[pdf]},new AbortController().signal)).rejects.toThrow('CONTEXT');
  expect(calls).toHaveLength(0);
  expect(http).not.toHaveBeenCalled();
});

it('keeps namespaced models and tab proof separate from the agent task and saved grading labels',async()=>{
  const group=crypto.randomUUID();
  const channel={id:code,name:'External',paired:true as const,models:[{agent:'external' as const,model:'lab/grammar-v2[1m]'}]};
  expect(agentChoices(channel)).toEqual([]);
  const [entry]=agentChoices(channel,group);
  expect(entry.id).toBe('mcp/external/lab/grammar-v2[1m]');
  expect(agentLabel(entry.id)).toBe('lab/grammar-v2[1m] · MCP');
  expect(savedGradeSchema.shape.model.parse(entry.id)).toBe(entry.id);
  for(const model of ['bad//id','../model','ok/../model','x/','/x','--option','issuer: /value','x'.repeat(101)])
    expect(agentModelId.safeParse(model).success).toBe(false);
  const {calls,http}=fixture({text:'Hello'});
  const connection=modelConnection(entry.item,entry.credential);
  await streamProvider('/api/writing/generate',{...connection,messages:[{role:'user',content:'Hi'}]},new AbortController().signal);
  expect(calls[0].input).toMatchObject({model:'lab/grammar-v2[1m]'});
  expect(JSON.stringify(calls)).not.toContain(group);
  expect(http).not.toHaveBeenCalled();
  await expect(streamProvider('/api/writing/generate',{...connection,messages:[{role:'user',content:group}]},new AbortController().signal))
    .rejects.toThrow('SECRET');
  expect(calls).toHaveLength(1);
});

it('accelerates fresh invitations without exceeding the old five-minute polling budget',()=>{
  let remaining=300_000,checks=0;
  while (remaining>0) {
    const delay=invitationDelay(remaining);
    expect(delay).toBeGreaterThan(0);
    expect(delay).toBeLessThanOrEqual(remaining);
    if (remaining>297_000) expect(delay).toBeLessThanOrEqual(200);
    if (remaining>285_000) expect(delay).toBeLessThanOrEqual(500);
    remaining-=delay;
    checks++;
  }
  expect(checks).toBeLessThanOrEqual(150);
});

it('only gives native instructions when the Worker cannot issue tickets',()=>{
  const text=setupPrompt({site:'https://example.org',endpoint:'https://example.org/mcp',locale:'zh-Hans'});
  expect(text).toContain('agent_next({models})');
  expect(text).toContain('agent_reply');
  expect(text).toContain('Handle any returned job');
  expect(text).toContain('verify the authorized client and model');
  expect(text).toContain('OAuth provides no pairing code');
  expect(text).not.toMatch(/connectLingfern|invite\.runner|tools\/list|--preview|matching code|(?:check|match) the code/i);
});

it('asks for a connection code only on the website pairing route',()=>{
  const text=setupPrompt({site:'https://example.org',endpoint:'https://example.org/mcp',locale:'en',
    ticket:crypto.randomUUID(),runner:'https://example.org/agent.py',sha256:'a'.repeat(64)});
  const routes=text.split('\n\n');
  const oauth=routes.find(row=>row.includes('agent_next({models})'));
  const http=routes.find(row=>row.startsWith('For hosted HTTP'));
  expect(oauth).toContain('OAuth provides no pairing code');
  expect(oauth).toContain('Handle any returned job');
  expect(http).toContain('link.name with its code');
  expect(http).toContain('match the code in the original tab');
});

it('auto-discovers a single recipient but never substitutes another client after expiry or disconnect',()=>{
  const a={id:crypto.randomUUID(),name:'First',models:[{agent:'external' as const,model:'test'}]};
  const b={...a,id:crypto.randomUUID(),name:'Second'};
  expect(selectChannel([])).toBeUndefined();
  expect(selectChannel([a])).toBe(a);
  expect(selectChannel([a],undefined,true)).toBeUndefined();
  expect(selectChannel([a],a.id,true)).toBe(a);
  expect(selectChannel([a,b])).toBeUndefined();
  expect(selectChannel([b,a],a.id)).toBe(a);
  expect(selectChannel([b],a.id)).toBeUndefined();
  expect(selectChannel([a],'')).toBeUndefined();
});

it('binds the invitation to its registered channel even with duplicate names and concurrent arrivals',()=>{
  const first={id:crypto.randomUUID(),paired:true as const,name:'Same',models:[{agent:'external' as const,model:'a'}]};
  const second={...first,id:crypto.randomUUID()};
  const intended={...first,id:crypto.randomUUID()};
  const pending={id:intended.id,known:[first.id],until:Date.now()+300_000};
  expect(invitedChannel([first,second],pending)).toBeUndefined();
  expect(invitedChannel([second,intended,first],pending)).toBe(intended);
  expect(invitedChannel([{...intended,paired:undefined}],pending)).toBeUndefined();
  const native={...second,paired:undefined};
  expect(invitedChannel([native],{...pending,known:[]})).toBeUndefined();
  expect(invitedChannel([native],{...pending,known:[]},true)).toBe(native);
  expect(invitedChannel([native],pending,true)).toBeUndefined();
  expect(invitedChannel([native],{...pending,known:[],until:0},true)).toBeUndefined();
  expect(invitedChannel([intended],{...pending,until:0})).toBe(intended);
  const legacy={...pending,id:undefined};
  expect(invitedChannel([first,second],legacy)).toBe(second);
  expect(invitedChannel([first,intended,second],legacy)).toBeUndefined();
});

it('starts with the advertised default or first model, preserving compatible preferences and independent grading',()=>{
  const session={id:code,name:'Agent',models:[{agent:'codex' as const,model:'first'},{agent:'codex' as const,model:'default'}]};
  const profile={profileId:'test',models:[],choices:{reading:'mcp/external/review'}};
  expect(agentDefault(session)).toBe('mcp/codex');
  expect(agentDefault({...session,models:session.models.slice(0,1)})).toBe('mcp/codex/first');
  expect(assignAgent(profile,session,'writing')).toEqual({...profile,defaultModel:'mcp/codex'});
  const selected={...profile,defaultModel:'mcp/codex/first'};
  expect(assignAgent(selected,session)).toEqual(selected);
  const split={...selected,choices:{writing:'mcp/codex'}};
  expect(assignAgent(split,session)).toEqual(split);
  const stale={...profile,defaultModel:'mcp/external/expired'};
  expect(assignAgent(stale,session,'writing')).toEqual({...profile,defaultModel:'mcp/codex'});
  const api={...profile,defaultModel:'custom/keep'};
  expect(assignAgent(api,session,'writing')).toEqual({...api,choices:{...api.choices,writing:'mcp/codex'}});
  expect(assignAgent(api,session,'listening')).toEqual({...api,choices:{...api.choices,listening:'mcp/codex'}});
  expect(JSON.stringify(assignAgent(stale,session))).not.toContain(code);
});

it.each(['writing','reading','listening'] as const)('shares the first %s picker model, respecting explicit assignments until opted in',async feature=>{
  const profile=crypto.randomUUID();
  const active='mcp/external/hosted-model', prior='mcp/codex/other';
  const other=feature==='listening'?'reading':'listening';
  await chooseApiModel(profile,other,prior);
  expect((await readApiSettings(profile))?.defaultModel).toBeUndefined();
  await chooseApiModel(profile,feature,active,'picker');
  const state=await readApiSettings(profile);
  expect(state?.defaultModel).toBe(active);
  expect(effectiveApiModel(state,feature)).toBe(active);
  expect(effectiveApiModel(state,other)).toBe(prior);
  await chooseApiModel(profile,feature,active,'all');
  for(const target of ['writing','reading','listening'] as const)
    expect(effectiveApiModel(await readApiSettings(profile),target)).toBe(active);
});

it('keeps the selected agent when unpaired without exporting pairing data to the API catalogue',async()=>{
  const profile=crypto.randomUUID();
  await chooseApiModel(profile,undefined,'mcp/codex');
  await chooseApiModel(profile,'listening','mcp/claude_code');
  const state=await readApiSettings(profile);
  expect(effectiveApiModel(state,'reading')).toBe('mcp/codex');
  expect(effectiveApiModel(state,'listening')).toBe('mcp/claude_code');
  expect(state?.models).toEqual([]);
  expect(JSON.stringify(state)).not.toContain(code);
  expect(agentChoices()).toEqual([]);
  expect(()=>modelConnection(choices[0].item,choices[1].credential)).toThrow('AGENT_CONNECTION');
  await expect(chooseApiModel(profile,'writing','mcp/arbitrary')).rejects.toThrow('API_CONFIG_CHANGED');
});

for (const {item,credential} of choices) {
  const connection=modelConnection(item,credential);
  for (const skill of ['reading','listening'] as const) it('grades '+skill+' with '+item.model+' and no API key',async()=>{
    const context:GradeContext={skill,locale:'en',sources:[{id:'s',text:'Leaf'}],items:[
      {id:'q',question:'What?',source:'s',criteria:['noun','singular'],rationale:'Leaf',answers:['leaf']},
    ]};
    const result=[{id:'q',criteria:[{points:1,reason:'noun'},{points:1,reason:'singular'}]}];
    const {calls,http}=fixture({text:JSON.stringify(result)});
    expect(await validatedReply('/api/ai/grade',{...connection,context},new AbortController().signal,
      text=>parseGradeReply(text,context),()=>false)).toEqual(result);
    expect(calls[0].agent).toBe(item.model);
    expect(calls[0].input.prompt).toContain('grade_answers');
    expect(http).not.toHaveBeenCalled();
  });

  it('uses '+item.model+' for tool planning and the reviewed writing result without changing the edit scope',async()=>{
    const {calls,http}=fixture({text:'{"arguments":{"term":"leaf"}}'},{text:'{"intent":"answer","answer":"A noun."}'});
    const review=vi.fn(async()=>'A reviewed glossary entry.');
    const reply=await assistantTurn({
      path:'/api/writing/generate',connection,history:[],keys:[],current:()=>true,stale:'STALE',signal:new AbortController().signal,
      mcp:{tool:{name:'glossary'},keys:[code],review},
      context:turn=>({module:'writing',documents:[],instruction:'What is a leaf?',responseMode:'chat only',externalToolResult:turn.externalToolResult}),
      parse:text=>writingPlan(text,undefined,true),
    });
    expect(reply).toMatchObject({kind:'answer',text:'A noun.'});
    expect(review).toHaveBeenCalledOnce();
    expect(calls.map(call=>call.agent)).toEqual([item.model,item.model]);
    expect(calls[0].input.prompt).toContain('glossary');
    expect(calls[1].input.prompt).toContain('A reviewed glossary entry.');
    expect(http).not.toHaveBeenCalled();
  });

  it('stops on '+item.model+' failure without rerouting or leaking secrets',async()=>{
    const {calls,http}=fixture({error:'AGENT_CONNECTION'});
    const signal=new AbortController().signal;
    const data={...connection,messages:[{role:'user',content:'Analyze.'}]};
    await expect(streamProvider('/api/ai/tree',data,signal)).rejects.toThrow('AGENT_CONNECTION');
    await expect(streamProvider('/api/ai/tree',{...data,key:'never-forward'},signal)).rejects.toThrow();
    await expect(resolveMcp({tool:{name:'test'},keys:[code],review:vi.fn()},'/api/ai/tree',
      ()=>({...connection,messages:[{role:'user',content:code}]}),signal)).rejects.toThrow('SECRET');
    expect(calls).toHaveLength(1);
    expect(http).not.toHaveBeenCalled();
  });
}

it('keeps the advertised MCP model and requested options through generation and rejects foreign levels',async()=>{
  const {item,credential}=choices[0];
  expect(()=>modelConnection(item,credential,'ultra')).toThrow();
  const connection=modelConnection(item,credential,'high',true);
  const {calls,http}=fixture({text:'A synthetic answer.'});
  await streamProvider('/api/ai/tree',{...connection,messages:[{role:'user',content:'Review?'}]},new AbortController().signal);
  expect(calls[0].input).toMatchObject({agent:'codex',model:'test',effort:'high',fast:true});
  expect(modelConnection(choices[1].item,choices[1].credential,undefined,true)).not.toHaveProperty('fast');
  expect(http).not.toHaveBeenCalled();
});

it('keeps the external recipient and selected skill through several consented tool rounds',async()=>{
  const {item,credential}=choices[0];
  const replies=[
    {calls:[{name:'lf_mcp_1',id:'one',arguments:{q:'leaf'}}]},
    {calls:[{name:'lf_mcp_2',id:'two',arguments:{q:'noun'}}]},
    {calls:[]},
    {intent:'answer',answer:'A singular noun.'},
  ];
  const {calls,http}=fixture(...replies.map(reply=>({text:JSON.stringify(reply)})));
  const review=vi.fn(async(args:string)=>JSON.parse(args).q==='leaf'?'noun':'singular');
  const offers=['server-one','server-two'].map(endpoint=>({tool:{name:'lookup'},keys:['tool-key'],endpoint,review}));
  const result=await assistantTurn({
    path:'/api/writing/generate',connection:modelConnection(item,credential),history:[],current:()=>true,stale:'STALE',
    signal:new AbortController().signal,keys:[code],mcp:{offers},
    context:turn=>({module:'writing',documents:[],instruction:'What is a leaf?',responseMode:'chat only',
      requestedSkills:[{name:'language-editor',content:'keep it short'}],externalToolResult:turn.externalToolResult}),
    parse:text=>writingPlan(text,undefined,true),
  });
  expect(result).toMatchObject({kind:'answer',text:'A singular noun.'});
  expect(review).toHaveBeenCalledTimes(2);
  expect(calls).toHaveLength(4);
  for (const call of calls) {
    expect(call.agent).toBe('codex');
    expect(call.input.prompt).toContain('language-editor');
    expect(call.input.prompt).not.toMatch(/server-one|server-two|tool-key/);
  }
  expect(calls[1].input.prompt).toContain('noun');
  expect(calls[3].input.prompt).toContain('singular');
  expect(http).not.toHaveBeenCalled();
});
