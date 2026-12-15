import { z } from 'zod';
import { dialogue, envelope, previousAction, visibleAnswer } from './assistant';

// Route legacy DeepSeek models through the compatible endpoint.
export const writingProvider = z.enum(['openai', 'anthropic', 'google', 'custom', 'deepseek']);
export type WritingProvider = z.infer<typeof writingProvider>;
export const writingProviderOptions = ['openai', 'anthropic', 'google', 'custom'] as const;
export const writingProviderLabel: Record<WritingProvider, string> = {
  openai: 'OpenAI', anthropic: 'Anthropic', google: 'Google', custom: 'OpenAI compatible', deepseek: 'DeepSeek',
};
export const legacyDeepSeekBaseUrl = 'https://api.deepseek.com';

// Restrict custom endpoints to public HTTPS hosts.
const hostPattern = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

export function normalizeBaseUrl(value: string) {
  const raw = value.trim();
  if (!raw || raw.length > 300) return;
  let url: URL;
  try { url = new URL(raw); } catch { return; }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) return;
  const host = url.hostname.toLowerCase();
  if (!hostPattern.test(host)) return;
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) return;
  // Reject IP literals and numeric host prefixes.
  if (/^\d+$/.test(host.split('.')[0])) return;
  const path = url.pathname.replace(/\/+$/, '');
  if (/\/(?:chat\/completions|models)$/i.test(path)) return;
  return 'https://' + url.host + path;
}

// Preserve provider API prefixes.
export function customEndpoint(baseUrl: string, resource: 'chat/completions' | 'models') {
  const base = normalizeBaseUrl(baseUrl);
  if (!base) return;
  return `${base}/${resource}`;
}

const writingBaseUrl = z.string().max(300).refine(value => normalizeBaseUrl(value) !== undefined);
const modelRefinement = (value: { provider: WritingProvider; baseUrl?: string }, ctx: z.RefinementCtx) => {
  if (value.provider === 'custom' && !value.baseUrl) {
    ctx.addIssue({ code: 'custom', path: ['baseUrl'], message: 'BASE_URL_REQUIRED' });
  } else if (value.provider !== 'custom' && value.baseUrl !== undefined) {
    ctx.addIssue({ code: 'custom', path: ['baseUrl'], message: 'BASE_URL_FORBIDDEN' });
  }
};

export const providerKey = z.string().regex(/^[!-~]{1,4096}$/);
const writingModelShape = {
  provider: writingProvider,
  model: z.string().regex(/^[a-zA-Z0-9._:/-]{1,120}$/),
  baseUrl: writingBaseUrl.optional(),
};

export const effortLevel = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,39}$/);
const effortOptions = z.object({
  levels: z.array(effortLevel).min(1).max(32), defaultLevel: effortLevel.optional(), adaptive: z.literal(true).optional(),
}).strict();
export type EffortOptions = z.infer<typeof effortOptions>;

export const writingModel = z.object({ ...writingModelShape, effort: effortOptions.optional(), credentialId: z.uuid().optional() }).strict().superRefine(modelRefinement);
export type WritingModel = z.infer<typeof writingModel>;
export const writingModelIdentity = (choice: WritingModel) => choice.provider + '/' + choice.model + (choice.credentialId ? '#' + choice.credentialId : '');
export const modelCap = 24;
export const writingModelList = z.array(writingModel).max(modelCap);
export const writingMessageLimit = 100_000;
export const writingConversationLimit = 160_000;
const writingMessage = z.object({ role: z.enum(['user', 'assistant']), content: z.string().min(1).max(writingMessageLimit) }).strict();
export type WritingMessage = z.infer<typeof writingMessage>;

// Keep the current file intact. Drop the oldest conversation pairs first,
// and never include local proposal metadata in a provider's message objects.
export function assistantMessages(history: readonly WritingMessage[], content: string, count: number, length: number) {
  const messages = history.slice(-count).map(({ role, content }) => ({
    role, content: content.slice(0, length).replace(/[\uD800-\uDBFF]$/, ''),
  }));
  let total = messages.reduce((size, message) => size + message.content.length, content.length);
  while (messages.length && (total > writingConversationLimit || messages[0].role !== 'user')) {
    total -= messages.shift()!.content.length;
  }
  messages.push({ role: 'user', content });
  return messages;
}

// Send raw base64. The Worker adds the provider-specific wrapper.
const writingAttachment = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('text'), name: z.string().min(1).max(200), mime: z.string().min(1).max(120), text: z.string().max(200_000) }).strict(),
  z.object({ kind: z.literal('image'), name: z.string().min(1).max(200), mime: z.enum(['image/png', 'image/jpeg', 'image/webp']), data: z.string().max(6_000_000) }).strict(),
]);
export type WritingAttachment = z.infer<typeof writingAttachment>;
export const writingAttachmentLimit = 5;
export const writingAttachmentBudget = 4_000_000;
export const attachmentSize = (item: WritingAttachment) => item.kind === 'text' ? item.text.length : item.data.length;

export const writingAiRequest = z.object({
  ...writingModelShape,
  key: providerKey,
  effort: effortLevel.optional(), adaptive: z.literal(true).optional(),
  // Accept legacy intent fields without changing the prompt.
  intent: z.enum(['ask', 'edit']).optional(),
  messages: z.array(writingMessage).min(1).max(21).refine(messages => messages.reduce((size, item) => size + item.content.length, 0) <= writingConversationLimit),
  attachments: z.array(writingAttachment).max(writingAttachmentLimit)
    .refine(items => items.reduce((size, item) => size + attachmentSize(item), 0) <= writingAttachmentBudget, { message: 'ATTACHMENT_BUDGET' })
    .default([]),
}).strict().superRefine(modelRefinement);
export const writingModelListRequest = z.object({
  provider: writingProvider,
  key: providerKey,
  baseUrl: writingBaseUrl.optional(),
}).strict().superRefine(modelRefinement);
export type WritingModelListRequest = z.infer<typeof writingModelListRequest>;
export const writingModelListResponse = z.object({
  models: z.array(z.object({
    id: writingModelShape.model,
    effort: effortOptions.optional(),
    label: z.string().max(200).optional(),
  }).strict()).max(200),
}).strict();
const writingFormat = z.object({
  font: z.string().trim().min(1).max(128).regex(/^[\p{L}\p{M}\p{N} ._()+-]{1,128}$/u).optional(),
  size: z.number().min(1).max(1638).refine(value => Number.isInteger(value * 2)).optional(),
  bold: z.boolean().optional(),
  italic: z.boolean().optional(),
  underline: z.boolean().optional(),
  strike: z.boolean().optional(),
  align: z.enum(['left', 'center', 'right', 'justify']).optional(),
}).strict().refine(value => Object.values(value).some(item => item !== undefined));
export type WritingFormat = z.infer<typeof writingFormat>;
// A formatting request is an edit even when it does not ask for a rewrite.
export const writingFormatRequest = /字[体體型号號]|[换換]成?.{0,16}[体體]|加粗|粗[体體]|斜[体體]|下[划劃][线線]|[删刪]除[线線]|居中|(?:左|右|两端|兩端)[对對][齐齊]|\b(?:fonts?|typefaces?|bold|italic(?:s|ize)?|underline|strikethrough|align(?:ment|ed)?|cent(?:er|re)|justify)\b/iu;

// Embedded pictures are local resources, not useful text for a language
// model. Keep their positions but never put their bytes into chat history.
const embeddedImage = /data:image\/(?:png|jpeg|gif|webp);base64,[a-z0-9+/]+=*/gi;
export function assistantSource(source: string) {
  const images: {data:string; markdown:boolean}[] = [];
  const prefix = source.includes('lingfern-image:') ? 'lingfern-image:' + crypto.randomUUID() + ':' : 'lingfern-image:';
  const imageLink = (text:string,start:number) => /\]\(\s*<?$/.test(text.slice(Math.max(0,start-64),start));
  const markdown = source.replace(embeddedImage, (data,offset) => prefix + images.push({data,markdown:imageLink(source,offset)}));
  function restore(replacement: string) {
    if (!images.length) return replacement;
    let index = 0;
    const restored = replacement.replace(new RegExp(prefix + '(\\d+)', 'g'), (_, number: string, offset: number) => {
      if (number !== String(index + 1) || index >= images.length) throw Error('SCOPE');
      const image = images[index++];
      if (image.markdown && !imageLink(replacement,offset)) throw Error('SCOPE');
      return image.data;
    });
    if (index !== images.length) throw Error('SCOPE');
    return restored;
  }
  return { markdown, restore };
}

// Explicit prohibitions can narrow scope. Never infer positive consent from words.
export function writingReadOnly(instruction: string) {
  const text = instruction.normalize('NFKC').replace(/\s+/gu,' ').trim();
  const restricted = /[只仅僅](?:需|要)?(?:[读讀]|分析|[审審]查|出[报報]告|[给給]建[议議])|\b(?:(?:read|review|report|advice|suggestions?)[ -]only|no (?:edits?|changes?|rewrites?)|(?:leave|keep) (?:the )?(?:original )?(?:text|draft|document|manuscript|it) unchanged)\b/iu;
  const denial = /(?:不要|不必|不用|[无無]需|禁止|[别別勿])(?:直接)?(?:[润潤]色|改[写寫动動变變]?|修改|修[订訂]|[编編][辑輯]|替[换換])(?![写寫动動变變]|原文的|原意|含[义義]|意思|[语語][气氣]|[数數][据據字]|引用|字[体體号號])|\b(?:do not|don['’]t|never|without) (?:directly )?(?:(?:make|making) (?:any )?(?:edits?|changes?)|edit(?:ing)?|rewrit(?:ing|e)|revis(?:ing|e)|modify(?:ing)?|chang(?:e|ing)|polish(?:ing)?)(?:\s+(?:(?:the|this|my) )?(?:original )?(?:document|text|draft|it|file|manuscript|section|passage|paragraph|paper|tree))?(?=[\s,.!?]*$|[,.!?]|\s+(?:directly|or\s+(?:rewrite|edit|revise|polish)\b))/iu;
  return restricted.test(text) || (denial.test(text) && !formatOnlyRequest(text));
}

export function formatOnlyRequest(text: string) {
  return writingFormatRequest.test(text) && /[只仅僅](?:要|需)?(?:(?:修改|更改|改|[调調]整)(?:格式|字[体體号號])|加粗|居中)|不(?:要|用)?(?:修改|改[写寫动動变變]?)(?:正文|文字|[内內]容|原文)|\b(?:format(?:ting)? only|(?:without|don['’]t|do not) (?:chang(?:e|ing)|rewrit(?:e|ing)|edit(?:ing)?) (?:the )?(?:text|words|wording))\b/iu.test(text);
}

const patches = z.array(z.strictObject({before:z.string().min(1),after:z.string()})).min(1).max(80);
type AuthorizedText = { id: string; title: string; markdown?: string };

// Resolve every patch against the same authorized snapshot. Reject the entire
// result if a passage is missing, repeats, or overlaps another edit.
function patchedText(markdown: string, input: unknown) {
  const parsed = patches.safeParse(input);
  if (!parsed.success) return;
  const ranges = parsed.data.map(({before,after}) => {
    const start = markdown.indexOf(before);
    return { start, end:start+before.length, after, unique:start >= 0 && markdown.indexOf(before,start+1) < 0 };
  }).sort((a,b) => a.start-b.start);
  let cursor = 0, text = '';
  for (const {start,end,after,unique} of ranges) {
    if (!unique || start < cursor) return;
    text += markdown.slice(cursor,start) + after;
    cursor = end;
  }
  return {
    replacement: text + markdown.slice(cursor),
    changeSummary: parsed.data.map(({before,after}) => before + ' → ' + after).join('\n'),
  };
}
const writingProposal = z.object({
  id: z.union([z.uuid(), z.literal('new')]),
  title: z.string().trim().min(1).max(160).optional(),
  replacement: z.string().max(200_000).optional(),
  changeSummary: z.string().optional(),
  format: writingFormat.optional(),
}).strict().refine(row => (row.replacement === undefined) !== (row.format === undefined));
const writingProposals = z.array(writingProposal).min(1).max(12).refine(rows => {
  const ids = rows.filter(row => row.id !== 'new').map(row => row.id);
  return new Set(ids).size === ids.length;
});

// Strip only the envelope. Never search inside rejected objects, examples or
// truncated lists for individual commands that happen to validate on their own.
export function modelJsonSource(text: string) {
  const trimmed = text.trim();
  const first = trimmed.search(/[\[{]/);
  if (first < 0) return trimmed;
  const last = Math.max(trimmed.lastIndexOf('}'), trimmed.lastIndexOf(']'));
  if (last < first) return trimmed;
  const prefix = trimmed.slice(0, first), suffix = trimmed.slice(last + 1);
  const fence = /(`{3,}|~{3,})(?:json)?\s*$/i.exec(prefix);
  if (fence) {
    if (!suffix.trimStart().startsWith(fence[1])) return trimmed;
    if (/```|~~~/.test(prefix.slice(0, fence.index) + suffix.trimStart().slice(fence[1].length))) return trimmed;
  } else if (/[`"\]}]|~~~/.test(prefix) || /[`"]|~~~|^\s*[,;:]/.test(suffix)) return trimmed;
  return trimmed.slice(first, last + 1);
}

export function modelJsonValues(text: string): unknown[] {
  try { return [JSON.parse(modelJsonSource(text))]; }
  catch { return []; }
}

function proposalRow(item: unknown, authorized?: AuthorizedText) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return item;
  const row = item as Record<string, unknown>;
  if (Object.keys(row).some(key => !['id','title','replacement','markdown','content','format','patches','note','reason'].includes(key))) return;
  if ('id' in row && (typeof row.id !== 'string' || !row.id.trim())) return;
  const explicit = typeof row.id === 'string' ? row.id.trim() : undefined;
  const named = explicit === 'current' || explicit === 'document' || (!!authorized && explicit === authorized.title && explicit !== 'new');
  const id = authorized && (!explicit || named) ? authorized.id : explicit;
  const fields = ['replacement','markdown','content','patches'].filter(key => key in row);
  if (fields.length > 1 || (fields[0] === 'content' && !explicit)) return;
  if ('patches' in row) {
    if (!authorized || id !== authorized.id || authorized.markdown === undefined || 'format' in row) return;
    const patch = patchedText(authorized.markdown,row.patches);
    return patch && { id, ...('title' in row && {title:row.title}), ...patch };
  }
  return {
    id, ...('title' in row && { title: row.title }),
    ...(fields.length && { replacement: row[fields[0]] }),
    ...(row.format !== undefined && { format: row.format }),
  };
}

function svgSource(value: string) {
  return value.trim().replace(/^<\?xml\b[^>]*\?>/, '').trim();
}

// A drawing is one SVG, optionally fenced. It cannot replace a Word document.
export function svgDrawing(value: string) {
  const fenced = value.trim().match(/^```(?:svg|xml)[ \t]*\r?\n([\s\S]*?)\r?\n?```$/i);
  const body = svgSource(fenced?.[1] ?? value);
  if (!/^<svg[\s>]/i.test(body) || !/<\/svg>$/i.test(body)) return;
  return body;
}

const exhibitFence = /^(?:svg|xml|mermaid|mmd|dot|graphviz|plantuml|puml|uml|flowchart|graph|sequencediagram|classdiagram|statediagram|statediagram-v2|erdiagram|journey|gantt|pie|quadrantchart|requirementdiagram|gitgraph|mindmap|timeline|zenuml|sankey-beta|xychart-beta|block-beta|packet-beta|architecture-beta|kanban|c4context|c4container|c4component|c4dynamic|c4deployment|radar-beta|treemap-beta|ishikawa|wardley-beta|venn-beta|usecase)$/i;
const rasterImage = /^data:image\/(?:png|jpeg|gif|webp);base64,/i;
export type ChatExhibit = { lang: string; body: string };

function fenceExhibit(block: string): ChatExhibit | undefined {
  const fenced = block.trim().match(/^```([^\n`]*)\r?\n([\s\S]*?)\r?\n?```$/);
  if (!fenced) return;
  const lang = fenced[1].trim().split(/\s+/)[0] ?? '';
  const body = fenced[2].trim();
  if (!body || !exhibitFence.test(lang)) return;
  if (/^(?:svg|xml)$/i.test(lang)) {
    const svg = svgDrawing(block);
    if (!svg) return;
    return { lang: 'svg', body: svg };
  }
  return { lang, body };
}

// Pull chat-only figures out of a document replacement. Word cannot store them losslessly.
export function splitChatExhibits(markdown: string, original = '') {
  const exhibits: ChatExhibit[] = [];
  let marker = '';
  const keep = (exhibit: ChatExhibit | undefined, block: string) => {
    if (!exhibit || original.includes(exhibit.body)) return block;
    exhibits.push(exhibit);
    marker ||= '\0' + crypto.randomUUID() + '\0';
    return marker;
  };
  const text = markdown
    .replace(/```[^\n`]*\r?\n[\s\S]*?\r?\n?```/g, block => keep(fenceExhibit(block), block))
    .replace(/<svg\b[\s\S]*?<\/svg>/gi, block => keep(svgDrawing(block) ? { lang: 'svg', body: svgDrawing(block)! } : undefined, block))
    .replace(/<(?:script|iframe|style|canvas|video|audio|object|embed)\b[\s\S]*?<\/(?:script|iframe|style|canvas|video|audio|object|embed)>/gi, block => keep({ lang: 'html', body: block }, block))
    .replace(/<img\b[^>]*>/gi, block => {
      const src = /src\s*=\s*["']([^"']+)["']/i.exec(block)?.[1] ?? '';
      return keep(src && !rasterImage.test(src) ? { lang: 'html', body: block } : undefined, block);
    })
    .replace(/!\[[^\]]*]\(\s*<?([^)\s>]+)>?(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)/g, (block, src: string) => keep(!rasterImage.test(src) ? { lang: 'md', body: block } : undefined, block));
  if (!marker) return { text, exhibits };
  // Remove the separator beside a figure without reformatting unrelated
  // blank lines, indentation, or Markdown's two-space hard line breaks.
  const parts = text.split(marker);
  const prose = parts.reduce((result,part,index) => {
    if (!index) return part;
    if (!part.trim()) return result.trim() ? result.replace(/(?:\r?\n){1,2}$/, '') : '';
    if (!result.trim() || /\n$/.test(result)) part = part.replace(/^(?:\r?\n){1,2}/, '');
    return result + part;
  }, '');
  return { text: prose, exhibits };
}

export function showsChatExhibit(content: string) {
  const split = splitChatExhibits(content);
  return split.exhibits.length > 0 && !split.text;
}

export function writingAnswerProposals(answer: string, authorized?: AuthorizedText) {
  const values = modelJsonValues(answer);
  if (!values.length && /^(?:[\[{]|`{3,}json|~{3,}json)/i.test(answer.trimStart()) && /"(?:replacement|patches|format|markdown)"\s*:/.test(answer)) {
    return { success:false as const, invalid:true };
  }
  for (const value of values) {
    const list = Array.isArray(value) ? value : value && typeof value === 'object' ? [value] : undefined;
    if (!list) continue;
    const editing = list.some(item => item && typeof item === 'object' &&
      ('replacement' in item || 'patches' in item || 'format' in item || 'markdown' in item || ('id' in item && 'content' in item)));
    if (!editing) continue;
    if (list.length > 12) return { success:false as const, invalid:true };
    const parsed = writingProposals.safeParse(list.map(item => proposalRow(item, authorized)));
    if (parsed.success && parsed.data.every(row => row.id === 'new' ? !row.format : !authorized || row.id === authorized.id)) return parsed;
    return { success:false as const, invalid:true };
  }
  return { success: false as const, invalid:false };
}

const changeRequest = z.strictObject({
  intent:z.enum(['edit','generate','suggest']),
  proposals:z.array(z.unknown()).min(1).max(12),
});

// Large documents stay local. A follow-up read is confined to the authorized
// excerpt, and a patch must quote text actually shown to the model.
export function writingWindow(markdown:string,offset?:number) {
  if (offset !== undefined && offset >= markdown.length) throw Error('SCOPE');
  const start = offset === undefined ? undefined : Math.max(0,offset-8000);
  const sample = (from:number,count:number) => markdown.slice(from,from+count).replace(/^[\uDC00-\uDFFF]|[\uD800-\uDBFF]$/g,'');
  return {partial:true,length:markdown.length,start:sample(0,15000),end:sample(Math.max(0,markdown.length-15000),15000),
    ...(start !== undefined && {excerpt:{offset:start,markdown:sample(start,16000)}})};
}

export function writingPlan(raw: string, document: AuthorizedText | undefined, readOnly: boolean, partial?:ReturnType<typeof writingWindow>) {
  const value = envelope(raw);
  const answer = dialogue.safeParse(value);
  if (answer.success) return { kind:'answer' as const, text:visibleAnswer(answer.data.answer) };
  const prior = previousAction.safeParse(value);
  if (prior.success) {
    if (readOnly || prior.data.intent === 'redo') throw Error('SCOPE');
    return { kind:'previous' as const, ...prior.data };
  }
  const action = changeRequest.safeParse(value);
  const alternatives = action.success && action.data.intent === 'suggest' && action.data.proposals.length > 1;
  const parsed = alternatives
    ? z.array(writingProposal).min(2).max(12).safeParse(action.data.proposals.map(row=>proposalRow(row,document)))
    : writingAnswerProposals(action.success ? JSON.stringify(action.data.proposals) : raw,document);
  if (!parsed.success) {
    if (action.success || 'invalid' in parsed && parsed.invalid) throw Error('WRITING_PATCH');
    if (value !== undefined) throw Error('INVALID_RESPONSE');
    return { kind:'answer' as const, text:visibleAnswer(raw) };
  }
  if (readOnly || alternatives && parsed.data.some(item=>item.id !== document?.id)) throw Error('SCOPE');
  if (partial) {
    const shown = [partial.start,partial.end,partial.excerpt?.markdown];
    if (!action.success || action.data.proposals.some(row => {
      if (!row || typeof row !== 'object') return true;
      if ('id' in row && row.id === 'new') return false;
      const parts = patches.safeParse('patches' in row && row.patches);
      return !parts.success || parts.data.some(change => !shown.some(text=>text?.includes(change.before)));
    })) throw Error('SCOPE');
  }
  const intent = action.success ? action.data.intent : 'suggest';
  if (intent === 'edit' && parsed.data.some(row => row.id === 'new')
    || intent === 'generate' && parsed.data.some(row => row.id !== 'new')) throw Error('SCOPE');
  return { kind:'changes' as const, intent, rows:parsed.data, alternatives, legacy:!action.success };
}
