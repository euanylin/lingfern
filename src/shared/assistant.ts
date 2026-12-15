import { z } from 'zod';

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
  answer: z.string().trim().min(1).max(100_000),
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
  const fenced = /^(?:\x60{3}|~~~)(?:json)?\s*([\s\S]*?)\s*(?:\x60{3}|~~~)$/iu.exec(full);
  const source = fenced?.[1] ?? full;
  if (!/^[\[{]/.test(source)) return;
  try { return JSON.parse(source); }
  catch {
    if (/^\{\s*["}]|^\[\s*\{|^(?:\x60{3}|~~~)json/i.test(source)) throw Error('INVALID_RESPONSE');
  }
}

export function containsCredential(value: string, keys: readonly string[] = []) {
  return keys.some(key => key.length >= 4 && value.includes(key))
    || /(?:\b(?:sk-|gh[pousr]_|github_pat_|AIza|(?:x-)?api[-_ ]?key\s*[=:]|authorization\s*[:=]|bearer\s+)[\w.\-+/= ]{6,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/i.test(value);
}

// No model-supplied status is proof of an editor transaction.
export function visibleAnswer(text: string) {
  const result = text.replace(/<(think|thinking|analysis)>[\s\S]*?(?:<\/\1>|$)/gi,'').trim();
  if (!result || /^(?:\x60{3}|~~~)json\b|\{\s*"(?:intent|edits|replacement|tool_calls|patches|workJson|valueJson)"\s*:|<\/?(?:tool_call|function_call)>/i.test(result)) throw Error('INVALID_RESPONSE');
  const status = result.replace(/[*_\x60]/gu,'').replace(/^(?:好的|好|sure|ok(?:ay)?|of course)[，,。!！.\s]+/iu,'');
  const zh = /^(?:我)?已(?:经|經)?(?:成功)?(?:完成|修改|修正|改好|调整|調整|应用|套用|保存|更新|替换|替換|添加|刪除|删除|撤销|撤銷|[将將把].{0,80}(?:改|换|換|移|删|刪|保存))|^(?:已)?(?:修改|修正|调整|調整)(?:好了|完毕|完畢|完成)/u;
  const en = /^(?:done\b|(?:i(?:['’]ve| have)?|(?:the |your )?(?:edits?|changes?|document|tree|draft) (?:has|have) been)\s+(?:successfully\s+)?(?:applied|edited|updated|changed|modified|replaced|revised|rewritten|fixed|saved|removed|added|undone)\b)/iu;
  if (zh.test(status) || en.test(status)) throw Error('UNCONFIRMED_RESULT');
  return result;
}

// Route-specific parsers still validate every field after the stream ends.
export function toolAccumulator(path: AssistantPath) {
  let name = '', args = '', index: number | undefined;
  const append = (slot: number, part: {name?:unknown; arguments?:unknown}) => {
    if (!Number.isInteger(slot) || slot < 0 || (index !== undefined && slot !== index)) throw Error('INVALID_TOOL');
    index = slot;
    if (typeof part.name === 'string') name += part.name;
    if (typeof part.arguments === 'string') args += part.arguments;
    if (args.length > 200_000 || name.length > 80) throw Error('PROVIDER_CAPACITY');
  };
  return {
    openai(slot: number, fn: {name?:unknown; arguments?:unknown}) { append(slot,fn); },
    start(slot: number, tool: unknown, input?: unknown) {
      if (index !== undefined || typeof tool !== 'string') throw Error('INVALID_TOOL');
      append(slot,{ name: tool, arguments: input && typeof input === 'object' && Object.keys(input).length ? JSON.stringify(input) : '' });
    },
    delta(slot: number, value: unknown) {
      if (index === undefined || typeof value !== 'string') throw Error('INVALID_TOOL');
      append(slot,{arguments:value});
    },
    result(expected: boolean) {
      if (index === undefined && !expected) return;
      if (name !== assistantTools[path] || !args.trim().startsWith('{')) throw Error('INVALID_TOOL');
      try { JSON.parse(args); } catch { throw Error('INVALID_TOOL'); }
      return args;
    },
  };
}
