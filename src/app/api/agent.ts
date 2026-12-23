import { pause, retryRead } from './retry';
import { assistantBody, type AgentPhase } from './request';
import { z } from 'zod';
import { agentNames, agentModelId, effectiveApiModel, type AgentName, type ApiFeature, type ApiSettings } from '../../shared/apiSettings';
import { effortLevel, writingAiRequest, type EffortOptions, type WritingModel } from '../../shared/writingAi';
import { agentChannel, agentName as agent, agentRequestBytes, type AgentChannel } from '../../shared/agentMcp';
import { sessionSummarySchema } from '../../shared/auth';
import { jsonRequest } from '../../data/syncClient';
import {credentialFor, type Credential} from './credentials';

export type AgentModel = {provider:'mcp';model:AgentName;agentModel?:string;effort?:EffortOptions;fast?:true};
export type AgentCredential = {provider:'mcp';id:string;key:string;client?:string;group?:string;baseUrl?:never;apiMode?:never;authHeader?:never};
const identity=({model,agentModel}:AgentModel)=>'mcp/'+model+(agentModel?'/'+agentModel:'');
const agentItem=({agent,model,effort,fast}:AgentChannel['models'][number]):AgentModel=>
  ({provider:'mcp',model:agent,agentModel:model==='default'?undefined:model,effort,fast});
export function agentDefault(session:AgentChannel) {
  return identity(agentItem(session.models.find(row=>row.model==='default') ?? session.models[0]));
}

// Apply a deliberate connection once. A catalogue refresh must never switch
// models or restore a preference the learner has subsequently changed.
export function assignAgent(prior:ApiSettings,session:AgentChannel,feature?:ApiFeature):ApiSettings {
  const target=feature ?? 'writing';
  const current=effectiveApiModel(prior,target);
  const offered=new Set(session.models.map(row=>identity(agentItem(row))));
  const id=current && offered.has(current) ? current
    : prior.defaultModel && offered.has(prior.defaultModel) ? prior.defaultModel : agentDefault(session);
  const choices={...prior.choices};
  if (!feature && prior.defaultModel && offered.has(prior.defaultModel) && current && offered.has(current)) return prior;
  if (!feature || !prior.defaultModel || (feature==='writing' && !choices.writing && prior.defaultModel.startsWith('mcp/'))) {
    delete choices[target];
    return {...prior,defaultModel:id,choices};
  }
  if (current===id) return prior;
  if (prior.defaultModel===id) delete choices[target];
  else choices[target]=id;
  return {...prior,choices};
}
export function agentChoices(session?:AgentChannel,group?:string) {
  if (!session || session.paired && !group) return [];
  return session.models.map(row=>{
    const item=agentItem(row);
    const id=identity(item);
    const credential:AgentCredential={provider:'mcp',id,key:session.id,client:session.name,...(session.paired && {group})};
    return {item,id,credential};
  });
}
export function modelName(item:WritingModel|AgentModel) {
  return item.provider==='mcp' ? item.agentModel ?? agentNames[item.model] : item.model;
}
export function modelLabel(item:WritingModel|AgentModel,choices:readonly {item:WritingModel|AgentModel;credential?:Credential|AgentCredential}[]) {
  const name=modelName(item);
  if (item.provider!=='mcp') return name;
  const duplicate=choices.some(({item:other})=>other!==item && other.provider==='mcp' && modelName(other)===name);
  const connection=choices.find(row=>row.item===item)?.credential;
  const client=connection?.provider==='mcp'?connection.client:undefined;
  return [...new Set([name,duplicate?agentNames[item.model]:'MCP',client].filter(Boolean))].join(' · ');
}

// Keep external agent identities out of API keys, model discovery and backup exports.
export function modelConnection(item:WritingModel|AgentModel,credential:Credential|AgentCredential,effort?:string,fast=false) {
  if (item.provider==='mcp' && credential.provider==='mcp' && credential.id===identity(item)) {
    if (effort && !item.effort?.levels.includes(effort)) throw Error('AGENT_CONNECTION');
    return {provider:'mcp' as const,model:item.model,pairing:credential.key,...(credential.group && {group:credential.group}),agentModel:item.agentModel,effort:effort || undefined,
      ...(fast && item.fast && {fast:item.fast})};
  }
  if (item.provider==='mcp' || credential.provider==='mcp') throw Error('AGENT_CONNECTION');
  if (!credentialFor([credential],item)) throw Error('PROVIDER_AUTH');
  if (effort && !item.effort?.levels.includes(effort)) throw Error('PROVIDER_MODEL');
  return {provider:item.provider,model:item.model,apiMode:credential.apiMode,authHeader:credential.authHeader,baseUrl:item.baseUrl,anthropicMaxTokens:item.anthropicMaxTokens,key:credential.key,
    ...(effort && {effort,adaptive:item.effort?.adaptive}),...(fast && item.fast && {fast:item.fast})};
}
export const agentRequest = z.strictObject({
  provider:z.literal('mcp'),model:agent,pairing:agentChannel.shape.id,group:z.uuid().optional(),
  agentModel:agentModelId.optional(),effort:effortLevel.optional(),fast:z.literal(true).optional(),
  messages:writingAiRequest.shape.messages,attachments:writingAiRequest.shape.attachments,intent:writingAiRequest.shape.intent,
});
export type AssistantConnection = Omit<z.input<typeof writingAiRequest>,'messages'> | Omit<z.input<typeof agentRequest>,'messages'>;
export function prepareAssistant(input:AssistantConnection & {messages:z.input<typeof writingAiRequest.shape.messages>}) {
  return input.provider==='mcp' ? agentRequest.parse(input) : writingAiRequest.parse(input);
}

export async function sendAgentTask(id:string,signal:AbortSignal,input:object,progress?:(phase:AgentPhase)=>void,group?:string) {
  const job=crypto.randomUUID();
  const sendBody=assistantBody({action:'send',task:input,job},agentRequestBytes);
  const headers:Record<string,string>={'Content-Type':'application/json'};
  if (group) headers['X-Lingfern-Group']=group;
  else {
    const session=sessionSummarySchema.parse(await jsonRequest('/api/session',signal).catch(()=>{
      signal.throwIfAborted();
      throw Error('AGENT_CONNECTION');
    }));
    if (!session.account || !session.csrfToken) throw Error('AGENT_CONNECTION');
    headers['X-CSRF-Token']=session.csrfToken;
  }
  const call=async (action:'send'|'peek'|'ack'|'cancel',active=signal)=>jsonRequest('/api/ai/agents/'+(group?'pair/':'')+id,active,{
    method:'POST',headers,body:action==='send'?sendBody:JSON.stringify({action,job}),
  },4_100_000);
  let complete=false;
  signal.throwIfAborted();
  try {
    z.object({job:z.literal(job)}).parse(await call('send'));
    signal.throwIfAborted();
    progress?.('ready');
    for (;;) {
      await pause(signal,1100);
      const result=z.union([
        z.object({pending:z.literal(true),phase:z.enum(['ready','claimed'])}),
        z.object({text:z.string().max(1_000_000)}),
      ]).parse(await retryRead(signal,()=>call('peek',AbortSignal.any([signal,AbortSignal.timeout(12_000)]))));
      signal.throwIfAborted();
      if ('phase' in result) {progress?.(result.phase);continue;}
      // A lost read response must not consume a completed reply. Explicitly
      // release it before the next round can use this single-job connection.
      z.object({acknowledged:z.literal(true)}).parse(await retryRead(signal,()=>
        call('ack',AbortSignal.any([signal,AbortSignal.timeout(5000)]))));
      complete=true;
      signal.throwIfAborted();
      if (!result.text.trim()) throw Error('AGENT_FAILED');
      return result.text;
    }
  } catch(error) {
    if (signal.aborted) throw signal.reason;
    if (error instanceof Error && ['AGENT_FAILED','AGENT_BUSY','SHARING_RATE_LIMITED'].includes(error.message)) throw error;
    throw Error('AGENT_CONNECTION');
  } finally {
    if (!complete) void call('cancel',AbortSignal.timeout(5000)).catch(()=>{});
  }
}
