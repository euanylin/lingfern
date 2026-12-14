import { z } from 'zod';
import { nodeIdSchema, type TreeDiagram } from './tree-diagram';
import { editSchema, editStructure, treeChanges } from './structure-edits';

export type TreeTask = 'ask' | 'review' | 'fix';
const replySchema = z.object({
  answer: z.string().trim().min(1).max(20000),
  items: z.array(z.object({
    node: nodeIdSchema,
    severity: z.enum(['error','suspect','variant','unknown']),
    reason: z.string().trim().min(1).max(3000),
    edits: z.array(editSchema).max(80).default([]),
  }).strict()).max(80),
}).strict();
export type TreeReply = z.infer<typeof replySchema>;
export type TreeIssue = TreeReply['items'][number];

// Natural-language sends start read-only. Questions, negations and requests
// for advice cannot escalate to a transaction by mentioning an edit.
export function readOnlyQuestion(text: string) {
  return /[?？]|^\s*(?:请|請|帮我|幫我)?\s*(?:解释|解釋|说明|說明|分析一下|告诉我|告訴我)|(?:吗|嗎|么|麼|如何|怎么|怎麼|为什么|為什麼|什么|什麼|不要|不必|无需|無需|勿|别|別|能否|是否|只解释|只解釋|建议|建議|(?:修正|修改|移动|移動|调整|調整)(?:前|后|後)的)|\b(?:why|how|could|should|would|what|if|without|never|don't|don’t|not|suggest|advice|example)\b|^\s*(?:please\s+)?explain\b/i.test(text);
}
export function requestedTask(text: string): TreeTask {
  const input = text.trim().replace(/^(?:(?:请|請|please\b|帮我|幫我|麻烦|麻煩)\s*)+/i,'');
  if (/^(?:审查|審查|检查|檢查|复查|複查|review\b|check\b|recheck\b)/i.test(input)) {
    const andFix = /(?:并|並|然后|然後|再)(?:直接)?(?:修正|修改|纠正|糾正|改正)|\b(?:and|then)\s+(?:fix|correct|edit)\b/i.test(input);
    return andFix && !readOnlyQuestion(input) ? 'fix' : 'review';
  }
  if (readOnlyQuestion(input)) return 'ask';
  if (/^(?:直接)?(?:修正|纠正|糾正|改正|修改|改为|改為|(?:把|将|將).{1,100}(?:改成|改为|改為|设为|設為|设置为|設置為|附加到|接到|连到|連到|移动到|移到|移動到|挂到|掛到|拆分|合并|合併|删除|刪除)|(?:在|给|給).{0,80}(?:添加|插入|增加|加一)|添加|插入|增加|删除|刪除|移动|移動|重新挂接|重新掛接|调整|調整|合并|合併|拆分|(?:fix|correct|edit|rename|change|insert|add|move|remove|delete|wrap|split|merge|reparent|replace)\b)/i.test(input)) return 'fix';
  return 'ask';
}

export function readTreeReply(raw: string, task: TreeTask, tree: TreeDiagram, scope?: string): TreeReply {
  const text = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  if (task === 'ask') {
    // Some providers continue the prior review format even on follow-ups.
    if (text.startsWith('{')) {
      try { return { answer:replySchema.parse(JSON.parse(text)).answer, items:[] }; } catch { /* free text */ }
    }
    return { answer:raw, items:[] };
  }
  const reply = replySchema.parse(JSON.parse(text));
  for (const item of reply.items) {
    if (!tree.nodes.some(n => n.id === item.node)) throw Error('TREE_REFERENCE');
    if (item.edits.length) editStructure(tree,item.edits,scope);
  }
  return reply;
}

export function applySuggestions(tree: TreeDiagram, items: TreeIssue[], scope?: string) {
  const changes = new Map<string,Set<string>>();
  for (const item of items) {
    const proposed = editStructure(tree,item.edits,scope);
    // Independent changes to the same node can coexist. Replacing a node
    // conflicts with every other edit to it, including an edge change.
    for (const {id,field} of treeChanges(tree,proposed)) {
      const fields = changes.get(id) ?? new Set<string>();
      if (fields.has(field) || fields.has('*') || (field === '*' && fields.size)) throw Error('TREE_CONFLICT');
      fields.add(field);
      changes.set(id,fields);
    }
  }
  if (!changes.size) throw Error('TREE_EMPTY');
  return editStructure(tree,items.flatMap(item => item.edits),scope);
}

export function treeStreamText(raw: string, task: TreeTask) {
  if (task === 'ask') return raw;
  const match = raw.match(/"answer"\s*:\s*"((?:[^"\\]|\\.)*)/);
  if (!match) return '';
  try { return JSON.parse('"' + match[1] + '"') as string; } catch { return ''; }
}
