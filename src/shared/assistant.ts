import { z } from 'zod';

// Limit a single buffered JSON object or event. Streamed text can span any number of events.
export const replyBufferLimit = 8 * 1024 * 1024;

export const assistantTools = {
  '/api/ai/tree': 'tree_action',
  '/api/writing/generate': 'writing_action',
  '/api/ai/growth': 'illustration_action',
  '/api/ai/grade': 'grade_answers',
} as const;
export type AssistantPath = keyof typeof assistantTools;
export const dialogueIntents = ['answer', 'explain', 'compare', 'discuss', 'clarify'] as const;
export const dialogue = z.strictObject({
  intent: z.enum(dialogueIntents),
  answer: z.string().trim().min(1),
});
export const skillRequest = z.strictObject({
  intent: z.literal('skills'),
  skills: z.array(z.string().min(1).max(100)).min(1).max(4),
});
export const previousAction = z.strictObject({
  intent: z.enum(['accept','reject','undo','redo']),
  choice: z.number().int().positive().max(80).optional(),
}).refine(({intent,choice}) => !choice || intent === 'accept' || intent === 'reject');

export type Skill = {
  id: string; name: string; description: string;
  layer: 'task' | 'framework' | 'notation' | 'custom';
  module: 'syntax' | 'morphology' | 'writing';
  tasks: readonly string[]; activation: 'context' | 'selected' | 'on-demand';
  tools: readonly string[]; requires: readonly string[]; conflicts: readonly string[];
  assumptions: string; input: string; output: string; check: string;
  instructions: () => string;
};

// Resolve only the active module's catalog. Guidance cannot grant a capability.
export function resolveSkills(catalog: Skill[], ids: readonly string[], disabled: readonly string[] = []) {
  const index = new Map(catalog.map(skill => [skill.id,skill]));
  if (index.size !== catalog.length) throw Error('SKILL_DUPLICATE');
  const loaded = new Set<Skill>(), visiting = new Set<string>();
  function visit(id: string) {
    const skill = index.get(id);
    if (!skill || disabled.includes(id) || visiting.has(id)) throw Error('SKILL_UNAVAILABLE');
    if (loaded.has(skill)) return;
    visiting.add(id);
    skill.requires.forEach(visit);
    visiting.delete(id);
    loaded.add(skill);
  }
  ids.forEach(visit);
  for (const skill of loaded) {
    if (skill.conflicts.some(id => [...loaded].some(item => item.id === id))) throw Error('SKILL_CONFLICT');
  }
  return [...loaded];
}

// Only a complete object, optionally in a single JSON fence, is a command.
// Prose, examples and previous chat lines cannot contain executable fragments.
export function envelope(raw: string): unknown {
  const full = raw.trim();
  const fenced = /^(\x60{3}|~~~)(?:json)?\s*([\s\S]*?)\s*\1$/iu.exec(full);
  const source = fenced?.[2] ?? full;
  if (!/^[\[{]/.test(source)) return;
  try { return JSON.parse(source); }
  catch {
    if (/^\{\s*["}]|^\[\s*\{|^(?:\x60{3}|~~~)json/i.test(source)) throw Error('INVALID_RESPONSE');
  }
}

export function containsCredential(value: string, keys: readonly string[] = []) {
  return keys.some(key => key.length >= 4 && (value.includes(key) || /["\\]/.test(key) && value.includes(JSON.stringify(key).slice(1,-1))))
    || /(?:\b(?:sk-|lf_agent_|gh[pousr]_|github_pat_|AIza|(?:x-)?api[-_ ]?key\s*[=:]|authorization\s*[:=]|bearer\s+)[\w.\-+/= ]{6,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/i.test(value);
}

// Only local validation guidance belongs in a repair. Never forward raw
// exceptions, old draft data or a provider's prose as instructions.
export class PlanError extends Error {
  constructor(code:string, readonly issue:string) { super(code); }
}

// No model-supplied status is proof of an editor transaction.
export function visibleAnswer(text: string) {
  const result = text.replace(/<(think|thinking|analysis)>[\s\S]*?(?:<\/\1>|$)/gi,'').trim();
  if (!result || /^(?:\x60{3}|~~~)json\b|\{\s*"(?:intent|edits|replacement|tool_calls|patches|wordPatches|workJson|valueJson)"\s*:|<\/?(?:tool_call|function_call)>/i.test(result)) throw Error('INVALID_RESPONSE');
  const status = result.replace(/[*_\x60]/gu,'').replace(/^(?:好的|好|sure|ok(?:ay)?|of course)[，,。!！.\s]+/iu,'');
  const zh = /^(?:我)?已(?:经|經)?(?:成功)?(?:完成|修改|修正|改好|调整|調整|应用|套用|保存|更新|替换|替換|添加|刪除|删除|撤销|撤銷|[将將把].{0,80}(?:改|换|換|移|删|刪|保存))|^(?:已)?(?:修改|修正|调整|調整)(?:好了|完毕|完畢|完成)/u;
  const en = /^(?:done\b|(?:i(?:['’]ve| have)?|(?:the |your )?(?:edits?|changes?|document|tree|draft) (?:has|have) been)\s+(?:successfully\s+)?(?:applied|edited|updated|changed|modified|replaced|revised|rewritten|fixed|saved|removed|added|undone)\b)/iu;
  // Reserve the short success labels for the application, including when a
  // provider echoes a previous confirmation in a different interface language.
  const receipt = /^(?:applied|लागू किया गया|aplicado|modifiche applicate|modifications appliquées|適用済み|angewendet|تم التطبيق|diterapkan|적용됨|изменения применены|alterações aplicadas)[.!。！\s]*$/iu;
  const claimedTool=/(?:我|本人)?已(?:经|經)?(?:成功)?(?:调用|調用|呼叫|執行|执行|接入|访问|存取|查[询詢]了|[获獲]取了|检索了|檢索了)|\bI(?:['’]ve| have)? (?:successfully )?(?:called|invoked|executed|ran|used|queried|accessed) (?:the |an? |your )?(?:[\w.-]+ )?(?:MCP|external tool|tool|server)\b/iu;
  if (claimedTool.test(status) || zh.test(status) || en.test(status) || receipt.test(status)) throw Error('UNCONFIRMED_RESULT');
  return result;
}

// One action per turn. Invalid fragments poison the whole action, but only
// report a repairable error after the provider has confirmed completion.
export function toolAccumulator(path: AssistantPath) {
  let name = '', args = '', slot: number | undefined, id: string | undefined;
  let source: 'chat' | 'block' | 'call' | undefined, invalid = false;
  const append = (index: unknown, value: unknown) => {
    if (typeof index !== 'number' || !Number.isSafeInteger(index) || index < 0 || (slot !== undefined && index !== slot)) invalid = true;
    else slot = index;
    if (value != null && typeof value !== 'string') invalid = true;
    if (typeof value === 'string') args += value;
    if (args.length > replyBufferLimit || name.length > 80) throw Error('PROVIDER_CAPACITY');
  };
  return {
    invalid() { invalid = true; },
    openai(call: Record<string,unknown>, fn: Record<string,unknown>) {
      if (source && source !== 'chat' || call.type != null && call.type !== 'function') invalid = true;
      source = 'chat';
      if (call.id != null && call.id !== '') {
        if (typeof call.id !== 'string' || call.id.length > 512 || id && call.id !== id) invalid = true;
        else id = call.id;
      }
      // Some compatible gateways repeat the full function name on every delta.
      if (typeof fn.name === 'string') {
        if (fn.name !== name || name !== assistantTools[path]) name += fn.name;
      } else if (fn.name != null) invalid = true;
      // A compatible API may have decoded the complete arguments object.
      // Still bind the name, call ID and index, and require a terminal frame.
      const input = fn.arguments;
      append(call.index ?? 0, input && typeof input==='object' && !Array.isArray(input) ? JSON.stringify(input) : input);
    },
    start(index: unknown, tool: unknown, input: unknown, whole = false) {
      if (source || typeof tool !== 'string' || input != null && (typeof input !== 'object' || Array.isArray(input))) {
        invalid = true;
        return;
      }
      source = whole ? 'call' : 'block';
      name = tool;
      append(index, input && (whole || Object.keys(input).length) ? JSON.stringify(input) : '');
    },
    delta(index: unknown, value: unknown) {
      if (source !== 'block' || typeof value !== 'string') invalid = true;
      append(index,value);
    },
    result(expected: boolean) {
      if (invalid) throw Error('INVALID_TOOL');
      if (!source && !expected) return;
      if (name !== assistantTools[path] || !args.trim().startsWith('{')) throw Error('INVALID_TOOL');
      try { JSON.parse(args); } catch { throw Error('INVALID_TOOL'); }
      return args;
    },
  };
}
