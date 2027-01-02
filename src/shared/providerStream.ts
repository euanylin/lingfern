import { plannerCalls } from './plannerCalls';
import { toolPlan } from './writingMcp';
import { envelope, replyBufferLimit, toolAccumulator, type AssistantPath } from './assistant';
import { providerEvents } from './eventStream';
import type { WritingProvider } from './writingAi';

type Data = Record<string, unknown>;
const record = (value:unknown):value is Data => !!value && typeof value === 'object' && !Array.isArray(value);
const blocked = new Set(['SAFETY','RECITATION','BLOCKLIST','PROHIBITED_CONTENT','SPII','IMAGE_SAFETY','IMAGE_PROHIBITED_CONTENT']);
const completed = {
  responses:['completed'], chat: ['stop','tool_calls'], google: ['STOP'], anthropic: ['end_turn','stop_sequence','tool_use'], wire: [],
} as const;
type Protocol = keyof typeof completed;
export const failureCodes = {
  auth: 'PROVIDER_AUTH', rate: 'PROVIDER_RATE', quota: 'PROVIDER_QUOTA', model: 'PROVIDER_MODEL',
  outputLimit: 'PROVIDER_OUTPUT_LIMIT', blocked: 'PROVIDER_BLOCKED', empty: 'PROVIDER_EMPTY',
  interrupted: 'PROVIDER_INTERRUPTED', providerError: 'PROVIDER_ERROR', invalid: 'PROVIDER_INVALID',
  invalidTool: 'INVALID_TOOL', capacity: 'PROVIDER_CAPACITY',
} as const;
const reasons = new Map<string,string>(Object.entries(failureCodes).map(([reason,code])=>[code,reason]));
export const streamError = (value: unknown) => typeof value === 'string' && reasons.has(value) ? value : undefined;
export const streamReason = (code: string) => reasons.get(code);

// Gateways sometimes put the real error inside an HTTP 200 envelope. Use
// machine codes only. Diagnostic messages can contain the original API key.
export function reportedFailure(error: unknown) {
  if (!record(error)) return;
  const tags = [error.code,error.status,error.type].flatMap(tag =>
    typeof tag === 'string' || typeof tag === 'number' ? [String(tag).toLowerCase()] : []);
  const has = (...names:string[]) => names.some(name=>tags.includes(name));
  if (has('401','403','invalid_api_key','api_key_invalid','authentication_error','permission_error','unauthenticated','permission_denied')) return 'auth';
  if (has('402','insufficient_quota','insufficient_balance','billing_error')) return 'quota';
  if (has('429','rate_limit_error','rate_limit_exceeded')) return 'rate';
  if (has('model_not_found')) return 'model';
}
export type ReplyFrame = { text: string; done: boolean; args?: string };

// There is one requested completion and at most one action. Keep the same
// terminal rules for JSON, streamed deltas and older Workers' pass-through SSE.
export function replyDecoder(path: AssistantPath, provider?: WritingProvider|'responses', aliases?:readonly string[]) {
  const tool = aliases ? plannerCalls(aliases) : toolAccumulator(path);
  let outputSize=0, planText='', nextGoogleCall=0, evidenceOnly=false;
  let finished = false;
  const events = providerEvents();
  const decoder = new TextDecoder('utf-8',{fatal:true});
  let protocol: Protocol | undefined = !provider ? undefined
    : provider === 'google' || provider === 'anthropic' || provider === 'responses' ? provider : 'chat';
  let responseId: string | undefined;
  let blockIndex: number | undefined, blockType: unknown;
  const closed = new Set<number>();

  function bind(kind:Protocol,id?:unknown) {
    if (protocol && protocol !== kind) throw Error('PROVIDER_INVALID');
    protocol = kind;
    if (id == null || id === '') return;
    if (typeof id !== 'string' || id.length > 512 || responseId && responseId !== id) throw Error('PROVIDER_INVALID');
    responseId = id;
  }

  function frame(text: string, reason?: unknown, done = false): ReplyFrame {
    if (reason === 'length' || reason === 'max_tokens' || reason === 'MAX_TOKENS' ||
        reason === 'model_context_window_exceeded') throw Error('PROVIDER_OUTPUT_LIMIT');
    if (reason === 'content_filter' || reason === 'refusal' || typeof reason === 'string' && blocked.has(reason)) throw Error('PROVIDER_BLOCKED');
    if (reason === 'insufficient_system_resource') throw Error('PROVIDER_ERROR');
    if (reason != null && reason !== '') {
      if (!protocol || typeof reason !== 'string' || !completed[protocol].some(value => value === reason)) throw Error('PROVIDER_INTERRUPTED');
      done = true;
    }
    outputSize+=text.length;
    if (outputSize>replyBufferLimit || aliases && outputSize>100_000) throw Error('PROVIDER_CAPACITY');
    if (aliases) planText+=text;
    if (!done) return {text:aliases?'':text,done};
    finished = true;
    const args=tool.result(reason==='tool_calls' || reason==='tool_use');
    if (aliases) {
      if (args && !evidenceOnly) return {text:args,done};
      // No replayable provider call exists for a text plan or private reasoning.
      const parsed=toolPlan.safeParse(envelope(args??planText));
      if (!parsed.success) throw Error('INVALID_TOOL');
      return {text:JSON.stringify({...parsed.data,evidenceOnly:true}),done};
    }
    return {text,done,args};
  }

  function parts(value: unknown, format: 'google'|'anthropic'|'chat') {
    if (!Array.isArray(value)) throw Error('PROVIDER_INVALID');
    let text = '';
    for (const [index,part] of value.entries()) {
      if (!record(part)) throw Error('PROVIDER_INVALID');
      if (part.thoughtSignature) evidenceOnly=true;
      if (part.thought || part.type === 'thinking' || part.type === 'redacted_thinking' || part.type === 'reasoning') {
        evidenceOnly=true;
        continue;
      }
      if (part.type === 'refusal') throw Error('PROVIDER_BLOCKED');
      if (format === 'google' && record(part.functionCall)) {
        if (part.functionCall.partialArgs || part.functionCall.willContinue) throw Error('INVALID_TOOL');
        tool.start(nextGoogleCall++,part.functionCall.name,part.functionCall.args??{},true,part.functionCall.id??undefined);
      } else if (format === 'anthropic' && part.type === 'tool_use') {
        tool.start(index,part.name,part.input,true,part.id);
      } else if (typeof part.text === 'string' && (format === 'google' || part.type === 'text' || part.type === 'output_text')) {
        text += part.text;
      } else throw Error('PROVIDER_INVALID');
    }
    return text;
  }

  function chat(event:Data, full:boolean) {
    bind('chat',event.id);
    const choices = event.choices;
    if (!Array.isArray(choices) || choices.length > 1) throw Error('PROVIDER_INVALID');
    if (!choices.length && !full) return frame(''); // usage-only event
    const choice = choices[0];
    if (!record(choice) || choice.index != null && choice.index !== 0) throw Error('PROVIDER_INVALID');
    const message = choice.delta ?? choice.message ?? {};
    if (!record(message) || message.role != null && message.role !== 'assistant' ||
        choice.delta != null && choice.message != null) throw Error('PROVIDER_INVALID');
    if (message.reasoning_content || message.reasoning) evidenceOnly=true;
    if (message.refusal) throw Error('PROVIDER_BLOCKED');
    const calls = message.tool_calls;
    if (calls != null && !(Array.isArray(calls) && !calls.length)) {
      if (!Array.isArray(calls) || calls.length>6 || calls.length>1 && !aliases) tool.invalid();
      else for (const [index,call] of calls.entries()) {
        if (!record(call) || !record(call.function) || !full && calls.length>1 && call.index==null) tool.invalid();
        else tool.openai({...call,index:call.index??index},call.function);
      }
    }
    // Accept envelopes without a finish field. A null finish or a lone delta signals an
    // incomplete stream.
    if (full && (choice.delta != null || choice.finish_reason === null || choice.finish_reason === '')) throw Error('PROVIDER_INTERRUPTED');
    if (full && choice.finish_reason === 'tool_calls' && (!calls || Array.isArray(calls) && !calls.length)) throw Error('PROVIDER_EMPTY');
    const content = message.content ?? '';
    return frame(typeof content === 'string' ? content : parts(content,'chat'), choice.finish_reason,full);
  }

  function google(event:Data, full:boolean) {
    bind('google',event.responseId);
    if (record(event.promptFeedback) && event.promptFeedback.blockReason) throw Error('PROVIDER_BLOCKED');
    const candidates = event.candidates ?? [];
    if (!Array.isArray(candidates) || candidates.length > 1) throw Error('PROVIDER_INVALID');
    const candidate = candidates[0] ?? {};
    if (!record(candidate) || candidate.index != null && candidate.index !== 0) throw Error('PROVIDER_INVALID');
    const content = candidate.content;
    if (content != null && (!record(content) || content.role != null && content.role !== 'model')) throw Error('PROVIDER_INVALID');
    const text = record(content) ? parts(content.parts ?? [],'google') : '';
    if (full && !candidate.finishReason) throw Error('PROVIDER_INTERRUPTED');
    const reason = candidate.finishReason;
    if (reason === 'MALFORMED_FUNCTION_CALL') throw Error('INVALID_TOOL');
    if (reason && reason !== 'STOP' && reason !== 'MAX_TOKENS' && !blocked.has(String(reason))) throw Error('PROVIDER_INTERRUPTED');
    return frame(text,reason);
  }

  function anthropic(event:Data, full:boolean) {
    const start = event.type === 'message_start' && record(event.message) ? event.message : undefined;
    bind('anthropic',full ? event.id : start?.id);
    if (full || start) {
      const message = start ?? event;
      if (message.role != null && message.role !== 'assistant') throw Error('PROVIDER_INVALID');
      if (!full) return frame('');
      if (!message.stop_reason) throw Error('PROVIDER_INTERRUPTED');
      return frame(parts(message.content,'anthropic'),message.stop_reason);
    }
    // A delta cannot move to a different block or resume a completed one.
    if (event.index != null) {
      const index = event.index;
      if (typeof index !== 'number' || !Number.isSafeInteger(index) || index < 0 ||
          closed.has(index) || blockIndex != null && index !== blockIndex) throw Error('PROVIDER_INVALID');
      if (event.type === 'content_block_stop') {
        closed.add(index);
        blockIndex = undefined;
        blockType = undefined;
        return frame('');
      }
    }
    if (event.type === 'content_block_start') {
      const block = event.content_block;
      if (!record(block) || typeof event.index !== 'number' || blockIndex != null) throw Error('PROVIDER_INVALID');
      blockIndex = event.index;
      blockType = block.type;
      if (blockType==='thinking' || blockType==='redacted_thinking') evidenceOnly=true;
      if (block.type === 'tool_use') tool.start(event.index,block.name,block.input,false,block.id);
      if (block.type === 'text' && typeof block.text === 'string') return frame(block.text);
      return frame('');
    }
    if (event.delta != null && !record(event.delta)) throw Error('PROVIDER_INVALID');
    const delta = record(event.delta) ? event.delta : {};
    if (delta.type === 'input_json_delta') tool.delta(event.index,delta.partial_json);
    const text = delta.type == null || delta.type === 'text_delta' ? delta.text ?? '' : '';
    if (typeof text !== 'string' || text && blockType != null && blockType !== 'text') throw Error('PROVIDER_INVALID');
    return frame(text,delta.stop_reason,event.type === 'message_stop');
  }

  // Responses publishes the complete output snapshot on response.completed.
  // Deltas alone cannot establish a completed message or authorize a call.
  function responses(event:Data,full:boolean) {
    const value=full?event:event.response;
    bind('responses',record(value)?value.id:undefined);
    if (!full && !['response.completed','response.failed','response.incomplete'].includes(String(event.type))) {
      if (event.type==='response.refusal.delta') throw Error('PROVIDER_BLOCKED');
      return frame('');
    }
    if (!record(value)) throw Error('PROVIDER_INVALID');
    if (value.error || value.status==='failed' || event.type==='response.failed') {
      const reason=reportedFailure(value.error);
      throw Error(reason?failureCodes[reason]:'PROVIDER_ERROR');
    }
    if (value.status==='incomplete' || event.type==='response.incomplete') {
      const reason=record(value.incomplete_details)?value.incomplete_details.reason:undefined;
      throw Error(reason==='max_output_tokens'?'PROVIDER_OUTPUT_LIMIT':reason==='content_filter'?'PROVIDER_BLOCKED':'PROVIDER_INTERRUPTED');
    }
    if (value.status!=='completed' || !Array.isArray(value.output)) throw Error('PROVIDER_INTERRUPTED');
    let text='';
    for (const [index,item] of value.output.entries()) {
      if (!record(item)) throw Error('PROVIDER_INVALID');
      if (item.type==='reasoning' || item.type==='message' && item.phase==='commentary') {evidenceOnly=true;continue;}
      if (item.status!=null && item.status!=='completed') throw Error('PROVIDER_INTERRUPTED');
      if (item.type==='message' && item.role==='assistant') text+=parts(item.content,'chat');
      else if (item.type==='function_call') tool.openai({index,id:item.call_id,type:'function'},item);
      else throw Error('PROVIDER_INVALID');
    }
    return frame(text,'completed');
  }

  function decode(event:Data | '[DONE]', full = false): ReplyFrame {
    if (event === '[DONE]') {
      if (protocol === 'google' || protocol === 'anthropic' || protocol==='responses') throw Error('PROVIDER_INTERRUPTED');
      return frame('',undefined,true);
    }
    // Only our own adapter can signal a validated tool failure worth repairing.
    if (event.error || event.type === 'error') {
      // Responses can put the machine code on the error event itself.
      const reason = reportedFailure(event.error) ?? (event.type === 'error' ? reportedFailure(event) : undefined);
      if (reason) throw Error(failureCodes[reason]);
      throw Error(provider ? 'PROVIDER_ERROR' : streamError(event.error) ?? 'PROVIDER_ERROR');
    }
    if (protocol==='responses' || typeof event.type==='string' && event.type.startsWith('response.') || full && event.object==='response') {
      if ('choices' in event || 'candidates' in event) throw Error('PROVIDER_INVALID');
      return responses(event,full);
    }
    const googleEvent = 'candidates' in event || 'promptFeedback' in event;
    const chatEvent = 'choices' in event;
    const blockEvent = typeof event.type === 'string' && /^(?:message|content_block)(?:_|$)/.test(event.type);
    const wireEvent = 'functionCall' in event || 'delta' in event && !blockEvent;
    if ([googleEvent,chatEvent,blockEvent,wireEvent].filter(Boolean).length > 1) throw Error('PROVIDER_INVALID');
    if (chatEvent) return chat(event,full);
    if (googleEvent) return google(event,full);
    if (blockEvent || full && protocol === 'anthropic') return anthropic(event,full);
    if (full) throw Error('PROVIDER_INVALID');
    if (!wireEvent) return frame(''); // keep-alive or usage metadata
    bind('wire');
    if ('functionCall' in event) {
      if (!record(event.functionCall) || 'delta' in event) throw Error('PROVIDER_INVALID');
      tool.start(0,event.functionCall.name,event.functionCall.args,true);
      return frame('');
    }
    if (!record(event.delta) || typeof event.delta.text !== 'string') throw Error('PROVIDER_INVALID');
    return frame(event.delta.text);
  }

  function* push(chunk?:Uint8Array): Generator<ReplyFrame> {
    if (finished) return;
    let data;
    try { data = chunk ? decoder.decode(chunk,{stream:true}) : decoder.decode() + '\n\n'; }
    catch { throw Error('PROVIDER_INVALID'); }
    for (const event of events(data)) {
      const next = decode(event);
      if (next.text || next.done) yield next;
      if (next.done) return;
    }
    if (!chunk) throw Error('PROVIDER_INTERRUPTED');
  }

  function json(payload:unknown) {
    if (!record(payload)) throw Error('PROVIDER_INVALID');
    const next = decode(payload,true);
    if (!next.done) throw Error('PROVIDER_INTERRUPTED');
    if (!next.args && !next.text.trim()) throw Error('PROVIDER_EMPTY');
    return next;
  }
  return { push, json };
}
