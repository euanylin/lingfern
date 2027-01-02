import { z } from 'zod';
import { graphemePrefix, graphemeSegments, segmentAt } from './graphemes';
import { publicHost } from './publicEndpoint';
import { dialogue, envelope, previousAction, visibleAnswer } from './assistant';
import { writingAttachmentTextLimit, writingContent, writingLimit } from './writing';
import { currentEastAsianDocument, checkWordTargets, editRanges, maskQuotedText, readingWordParts, formatFields, wordPatches, writingFormat, type WordTargets } from './wordAssistant';
export type { WritingFormat } from './wordAssistant';

// Route legacy DeepSeek models through the compatible endpoint.
export const writingProvider = z.enum(['openai', 'anthropic', 'google', 'custom', 'deepseek']);
export type WritingProvider = z.infer<typeof writingProvider>;
export const writingProviderOptions = ['openai', 'anthropic', 'google', 'custom'] as const;
export const writingProviderLabel: Record<WritingProvider, string> = {
  openai: 'OpenAI', anthropic: 'Anthropic', google: 'Google', custom: 'OpenAI compatible', deepseek: 'DeepSeek',
};
export const legacyDeepSeekBaseUrl = 'https://api.deepseek.com';

export function normalizeBaseUrl(value: string) {
  const raw = value.trim();
  if (!raw || raw.length > 300 || /[\\?#@\s]/u.test(raw) || !/^https:\/\//i.test(raw)) return;
  let url: URL;
  try { url = new URL(raw); } catch { return; }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) return;
  if (!publicHost(url.hostname)) return;
  const path = url.pathname.replace(/\/+$/, '');
  if (/\/(?:chat\/completions|models|responses)$/i.test(path) || path.includes('//') || /\/(v\d+(?:beta\d*)?)\/\1(?:\/|$)/i.test(path)) return;
  return 'https://' + url.host + path;
}

// Preserve provider API prefixes.
export function customEndpoint(baseUrl: string, resource: 'chat/completions' | 'models' | 'responses') {
  const base = normalizeBaseUrl(baseUrl);
  if (!base) return;
  return `${base}/${resource}`;
}

const writingBaseUrl = z.string().max(300).refine(value => normalizeBaseUrl(value) !== undefined);
export const protocolOptions={
  apiMode:z.literal('responses').optional(), authHeader:z.enum(['api-key','x-api-key']).optional(),
};
export type ProtocolOptions={apiMode?:'responses';authHeader?:'api-key'|'x-api-key'};
export const modelRefinement = (value: { provider: WritingProvider; baseUrl?: string } & ProtocolOptions, ctx: z.RefinementCtx) => {
  if (value.apiMode && value.provider!=='openai' && value.provider!=='custom' || value.authHeader && value.provider!=='custom')
    ctx.addIssue({code:'custom',message:'PROVIDER_PROTOCOL'});
  if (value.provider === 'custom' && !value.baseUrl) {
    ctx.addIssue({ code: 'custom', path: ['baseUrl'], message: 'BASE_URL_REQUIRED' });
  } else if (value.provider !== 'custom' && value.baseUrl !== undefined) {
    ctx.addIssue({ code: 'custom', path: ['baseUrl'], message: 'BASE_URL_FORBIDDEN' });
  }
};

export const providerKey = z.string().regex(/^[!-~]{1,4096}$/);
// Portable vaults can contain pre-UUID IDs. Keep the model identity separator (#) out of both formats.
export const aiCredentialId = z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/);
export const anthropicMaxTokens = z.number().int().positive().optional();
const writingModelShape = {
  anthropicMaxTokens,
  provider: writingProvider,
  model: z.string().regex(/^[a-zA-Z0-9._:/-]{1,120}$/),
  baseUrl: writingBaseUrl.optional(),
};

export const effortLevel = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,39}$/);
export const effortOptions = z.object({
  levels: z.array(effortLevel).max(32), defaultLevel: effortLevel.optional(), adaptive: z.literal(true).optional(),
}).strict();
export type EffortOptions = z.infer<typeof effortOptions>;

const fastTier = z.enum(['fast','priority']).optional();
export const writingModel = z.object({ ...writingModelShape, effort: effortOptions.optional(), fast:fastTier, credentialId: aiCredentialId.optional() }).strict().superRefine(modelRefinement);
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
  const messages: WritingMessage[] = [{ role:'user', content }];
  const clip = (text:string) => graphemePrefix(text,length).replace(/[\uD800-\uDBFF]$/, '');
  let remaining = writingConversationLimit - content.length;
  for (let i = history.length-1; i > 0 && i >= history.length-count+1; i--) {
    const answer = history[i], question = history[i-1];
    if (answer.role !== 'assistant' || question.role !== 'user') continue;
    const user = clip(question.content), assistant = clip(answer.content);
    i--;
    if (!user.trim() || !assistant.trim()) continue;
    remaining -= user.length + assistant.length;
    if (remaining < 0) break;
    messages.unshift({role:'user',content:user},{role:'assistant',content:assistant});
  }
  return messages;
}

export const pdfMime = 'application/pdf';
export { writingAttachmentTextLimit };
export const writingRequestBytes = 6_500_000;
// Send raw base64. The Worker adds the provider-specific wrapper.
const writingAttachment = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('text'), name: z.string().min(1).max(200), mime: z.string().min(1).max(120), text: z.string() }).strict()
    .refine(item => item.mime === pdfMime || item.text.length <= writingAttachmentTextLimit),
  z.object({ kind: z.literal('image'), name: z.string().min(1).max(200), mime: z.enum(['image/png', 'image/jpeg', 'image/webp']), data: z.base64().min(4).max(4_000_000) }).strict(),
]);
export type WritingAttachment = z.infer<typeof writingAttachment>;
export const writingAttachmentLimit = 5;
export const writingAttachmentBudget = 4_000_000;
// PDF text is independent of the combined budget for other attachments.
export const attachmentBudgetCost = (item: WritingAttachment) =>
  item.kind === 'image' ? item.data.length : item.mime === pdfMime ? 0 : item.text.length;

export const writingAiRequest = z.object({
  ...writingModelShape,...protocolOptions,
  key: providerKey,
  effort: effortLevel.optional(), adaptive: z.literal(true).optional(), fast:fastTier,
  // The artwork assistant can narrow a reference request to discussion.
  intent: z.enum(['ask', 'edit']).optional(),
  messages: z.array(writingMessage).min(1).max(21).refine(messages => messages.reduce((size, item) => size + item.content.length, 0) <= writingConversationLimit),
  attachments: z.array(writingAttachment).max(writingAttachmentLimit)
    .refine(items => items.reduce((size, item) => size + attachmentBudgetCost(item), 0) <= writingAttachmentBudget, { error: 'ATTACHMENT_BUDGET' })
    .default([]),
}).strict().superRefine(modelRefinement);
export const writingModelListRequest = z.object({
  ...protocolOptions,
  provider: writingProvider,
  key: providerKey,
  baseUrl: writingBaseUrl.optional(),
}).strict().superRefine(modelRefinement);
export type WritingModelListRequest = z.infer<typeof writingModelListRequest>;
export const writingModelListResponse = z.object({
  models: z.array(z.object({
    id: writingModelShape.model, anthropicMaxTokens,
    effort: effortOptions.optional(), fast:fastTier,
    label: z.string().max(200).optional(),
  }).strict()).max(200),
}).strict();
// A formatting request is an edit even when it does not ask for a rewrite.
export const writingFormatRequest = /排版|格式|行距|段[前后後距]|[缩縮]排|[缩縮][进進]|[页頁][边邊]距|[颜顏]色|高亮|[上下][标標]|字[体體型号號]|[换換]成?.{0,16}[体體]|加粗|粗[体體]|斜[体體]|下[划劃][线線]|[删刪]除[线線]|居中|(?:左|右|两端|兩端)[对對][齐齊]|\b(?:format(?:ting)?|layout|typography|fonts?|typefaces?|(?:line|paragraph) spacing|indents?|indentation|margins?|highlight|superscript|subscript|bold|italic(?:s|ize)?|underline|strikethrough|align(?:ment|ed)?|cent(?:er|re)|justify)\b/iu;

function beforeSpace(text: string, offset: number) {
  while (offset && /\s/.test(text[offset - 1])) offset--;
  return offset;
}

function imageLink(text: string, offset: number) {
  const end = beforeSpace(text, text[offset - 1] === '<' ? offset - 1 : offset);
  return end >= 2 && text[end - 2] === ']' && (text[end - 1] === '(' || text[end - 1] === ':');
}

function imageQuote(source: string, start: number) {
  const end = beforeSpace(source, start);
  const mark = source[end - 1];
  if (mark === '<') return '>';
  if (mark !== '"' && mark !== "'") return;
  const attr = beforeSpace(source, end - 1);
  if (/(?:=|url\()$/i.test(source.slice(Math.max(0, attr - 4), attr))) return mark;
}

function imageDataEnd(source: string, start: number, payload: number) {
  const link = imageLink(source, start);
  const quote = imageQuote(source, start);
  if (quote) {
    const end = source.indexOf(quote, payload);
    if (end < 0) throw Error('SCOPE');
    return end;
  }
  // Markdown destinations can contain escaped and balanced parentheses.
  const delimiter = link ? /[()\\\s<>]/g : /[()\\\s<>"']/g;
  delimiter.lastIndex = payload;
  let depth = 0;
  for (let match; (match = delimiter.exec(source));) {
    if (match[0] === '\\') delimiter.lastIndex++;
    else if (match[0] === '(') depth++;
    else if (match[0] === ')' && depth) depth--;
    else return match.index;
  }
  return source.length;
}

export function assistantSource(source: string, range?: { start: number; end: number; split?: { text: string } }) {
  const start = range?.start ?? 0, end = range?.end ?? source.length;
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end < start || end > source.length) throw Error('SCOPE');
  const images: {data:string; markdown:boolean}[] = [];
  const prefix = source.includes('lingfern-image:') ? 'lingfern-image:' + crypto.randomUUID() + ':' : 'lingfern-image:';
  // Scan before slicing. Stop at the next image header to bound work on incomplete URLs.
  const token = /(?:"[^"\r\n]*"|(?:[^\s,;=()<>:"]|:(?!\s*image\/))+)/;
  const pattern = new RegExp(String.raw`data:\s*image\/[\w.+-]+(?=\s*[;,])(?:\s*[;=](?:\s*${token.source})?)*\s*,`, 'gi');
  const parts: string[] = [];
  let position = start;
  for (let match; (match = pattern.exec(source)) && match.index < end;) {
    const offset = match.index;
    pattern.lastIndex = imageDataEnd(source, offset, pattern.lastIndex);
    if (pattern.lastIndex <= start) continue;
    if (offset < start || pattern.lastIndex > end) throw Error('SCOPE');
    const data = source.slice(offset, pattern.lastIndex);
    const text = source.slice(position, offset);
    parts.push(text, prefix + images.push({ data, markdown: imageLink(text, text.length) }));
    position = pattern.lastIndex;
  }
  // A partial mark has no balanced source slice. Send only the verified selection.
  const split = range?.split?.text;
  if (split !== undefined && (images.length || /data:\s*image\//i.test(split))) throw Error('SCOPE');
  const markdown = split ?? parts.join('') + source.slice(position, end);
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

// A prohibition can narrow a request. It cannot grant permission to edit.
const contentTarget = /(?:any (?:part )?of )?(?:(?:the|this|my|our) )?(?:(?:original|source|current|active|(?:currently )?open|selected|entire|whole|existing) )?(?:(?:word )?(?:doc(?:ument)?|file|draft|paper|essay|article|report|manuscript)(?: text)?|text|it|section|passage|paragraph|writing|content|wording|tree|design|artwork|work|selection|source)/;
const keepUnchanged = new RegExp(String.raw`\b(?:leave|keep) ${contentTarget.source} (?:unchanged|intact)\b`, 'iu');
const deniedAction = /\b(?:no editing|(?:do not|don['’]t|never|without) (?:ever |want you to )?(?:directly )?(?:(?:make|making|apply|applying) (?:(?:any|the) )?(?:edits?|changes?|modifications?)(?: to)?|edit(?:ing)?|rewrit(?:ing|e)|revis(?:ing|e)|modify(?:ing)?|chang(?:e|ing)|polish(?:ing)?|alter(?:ing)?|touch(?:ing)?))/;
const deniedEnd = /(?=\s*(?:$|[,.!?;:。！？、،؛؟।—–])|\s+(?:directly|at all|in any way|in place|or\s+(?:rewrite|edit|revise|change|modify)\b))/;
const englishEnd = new RegExp(`(?: (?:yet|for now|right now|at this stage|at the moment|for the time being))?${deniedEnd.source}`);
const englishFullDenial = new RegExp(`${deniedAction.source}(?: anything(?: (?:in|on|to) ${contentTarget.source})?)?${englishEnd.source}`, 'iu');
const englishDenial = new RegExp(`${deniedAction.source} (?:${contentTarget.source}|(?:(?:the|my|our) )?original|(?:a|one) (?:single )?word)${englishEnd.source}`, 'iu');
// Only an object-specific prohibition can coexist with a formatting request.
const chineseStop = /(?:不要|不必|不用|[无無]需|禁止|[别別勿])(?:[给給帮幫]我)?(?:直接)?/;
const chineseEdit = /(?:做出?|作出?|[进進]行|[应應]用)(?:任何|任意)?(?:修改|改[动動写寫]|更改|[变變]更|[编編][辑輯]|修[订訂])(?:或改[动動])?/;
const chineseSkip = /(?:不需要|(?:先|[暂暫][时時])不)(?:直接)?/;
const chineseFullDenial = new RegExp(`(?:${chineseStop.source}|${chineseSkip.source})(?:${chineseEdit.source}|修改|改[动動]?|更改|[变變]更|[编編][辑輯]|[动動碰](?:任何(?:[东東]西|[内內]容|文字))?)${deniedEnd.source}`, 'u');

const wholeWorkBase = /(?:我[们們]?的)?(?:[这這此本该該][个個篇份棵段]?)?(?:原文|原稿|全文|本文|正文|文字|[内內]容|文本|文[档檔件稿]|稿件|文章|[论論]文|作文|作品|[设設][计計]|[树樹])/;
const wholeWork = new RegExp(`(?:${wholeWorkBase.source}|${currentEastAsianDocument.source})`, 'u');
const chineseObjectDenial = new RegExp(
  `(?:${chineseStop.source}|${chineseSkip.source})[对對]${wholeWork.source}(?:的?(?:原文|正文|[内內]容|文字))?${chineseEdit.source}${deniedEnd.source}`, 'u');
const maintain = /(?:保持|[维維]持)/;

// Advice alone stays in chat. A request for alternative rewrites can still use the preview.
const noEdits = [
  /^(?:[请請]你?)?(?:先|[只仅僅])?保留原文(?:不[变變])?[。.!]?$/u,
  // A standalone instruction protects the whole work. A following clause can request an addition.
  new RegExp(`^(?:[请請]你?)?(?:先|[暂暫][时時])?(?:${maintain.source}${wholeWork.source}|[让讓]?${wholeWork.source}[请請]?${maintain.source})(?:不[变變]|原[样樣])[。.!]?$`, 'u'),
  new RegExp(`^(?:please )?(?:leave|keep) (?:${contentTarget.source}|(?:the )?original) (?:exactly )?(?:unchanged|intact|as[ -]is|as it is)[.!]?$`, 'iu'),
  /(?<!不要|不用|不必|不是|[别別勿不])[只仅僅](?:需要|需|要|限)?(?:[读讀]|分析|(?:[做作]|[进進]行)?(?:[评評][审審]|[审審]查)|出[报報]告|(?:[给給](?:我|出)?|提供|提出)?(?:一[点點些]|些)?(?:[评評][审審])?(?:建[议議]|意[见見]|反[馈饋]))/u,
  /\b(?:(?:read|review|report|advice|feedback|comments?|suggestions?)[ -]only|no (?:direct )?(?:edits?|changes?)|(?<!\b(?:not|don['’]t|never) )(?:only|just) (?:(?:give|offer|provide|send|want|need) (?:me )?)?(?:some |a )?(?:review|feedback|advice|comments?|suggestions?))\b/iu,
  /(?:レビュー|アドバイス|助言|提案|フィードバック)(?:のみ|だけ)|(?:검토|조언|제안|피드백)만/u,
  /\b(?:(?:seulement|uniquement) (?:(?:des )?(?:conseils|suggestions)|un avis)|nur (?:Feedback|Ratschläge|Vorschläge|(?:um )?eine Einschätzung))\b/iu,
  /\b(?:s[oó]lo|apenas|somente|soltanto) (?:(?:dei|algunos) )?(?:consejos|sugerencias|sugestões|conselhos|consigli|suggerimenti|una revisión|uma análise|un parere)\b/iu,
  /только (?:отзыв|советы|рекомендации|предложения)|(?:مراجعة|نصائح|اقتراحات|ملاحظات) فقط|(?:केवल|सिर्फ़?) (?:समीक्षा|सुझाव|सलाह)|\b(?:hanya (?:ulasan|saran|masukan)|(?:ulasan|saran|masukan) saja)\b/iu,
  /(?:編集|変更|修正)しないで|(?:何も|(?:本文|原文|文章|テキスト|文書)[をは])(?:書き換え|変え|直さ)ないで/u,
  /(?:수정|편집|변경)하지\s*(?:마|말)|(?:아무것도|(?:원문|본문|문서|텍스트)[을를은는])\s*(?:바꾸|고치)지\s*(?:마|말)/u,
  /\bne (?:pas (?:modifier|réécrire)|(?:modifi(?:e|ez)|réécri(?:s|vez)) pas|faites aucune modification\b)/iu,
  /\bno (?:edites?|modifiques?|cambies|reescribas)\b|\bnão (?:edite|altere|modifique|reescreva)\b/iu,
  /\bnon (?:modificare|riscrivere|correggere)\b|\bnichts? (?:bearbeiten|ändern|umschreiben)/iu,
  /не (?:редактируй|изменяй|меняй|переписывай)|ничего не исправляй|لا (?:تعد[ّل]+|تغير|تغيّر|تحرر|تقم بتعديل)/iu,
  /(?:बदलाव|परिवर्तन|संपादन|संशोधन) (?:न|मत) कर|(?:न|मत) बदल|\bjangan (?:ubah|sunting|edit|mengubah|mengedit|menyunting)\b/iu,
  /(?:不要|不必|不用|[无無]需|禁止|[别別勿])(?:直接)?(?:[调調]整|[优優]化|修改|更改|改)(?:文[档檔]的?)?(?:排版|格式)|\b(?:do not|don['’]t|never) (?:reformat|(?:change|adjust|modify) (?:the )?(?:formatting|layout))\b/iu,
  // A qualifier after "nothing" can limit the prohibition to one property.
  ...[
    /\bne (?:changez?|modifi(?:e|ez)) rien(?: (?:au|dans le) (?:texte|document))?|\bno hagas? (?:ningún cambio|cambios)(?: en (?:el|mi|este) (?:texto|documento|ensayo))?/,
    /\bnão (?:mude nada|faça (?:nenhuma alteração|alterações))(?: no (?:texto|documento))?|\bnon (?:apportare (?:alcuna modifica|modifiche)|cambiare nulla)(?: (?:al|nel) (?:testo|documento))?/,
    /(?:ändere|ändern Sie) nichts(?: am (?:Text|Dokument))?|\bjangan (?:lakukan|melakukan|buat|membuat) perubahan(?: apa pun)?(?: (?:pada|di) (?:teks|dokumen)(?: ini)?)?/,
  ].map(pattern => new RegExp(`(?:${pattern.source})${deniedEnd.source}`, 'iu')),
  keepUnchanged,
  englishFullDenial,
  chineseFullDenial,
];
// Preserve restrictions on individual properties while recognizing the text itself.
const chineseVerb = /(?:[润潤]色|改[写寫动動变變]?|[修删刪]改|修[订訂]|[编編][辑輯]|替[换換]|(?:更改|[变變]更)(?=$|[，。、！,!.]|[这這此]|文[档檔件]|[内內]容|原文|正文|作品|全文|文字|[树樹]))/;
const sourceText = /原文的(?:任何|任意)?(?:[内內]容|文字|文本|句子|段落|部分|一[个個]字)/;
const property = /[写寫动動变變]|原文的|(?:(?:我[们們]?|原文|正文|文中|文章|句子|段落|[这這]一?[段句](?:[话話]|文字)?)(?:[里裡中])?的?)?(?:原意|含[义義]|意思|[语語][气氣]|[数數][据據字]|引用|字[体體号號])/;
const chineseDenial = new RegExp(`${chineseStop.source}${chineseVerb.source}(?:${sourceText.source}|(?!${property.source}))`, 'u');

const untouched = new RegExp(
  `(?:[请請]你?)?(?:先|[暂暫][时時])?(?:${chineseStop.source}[动動碰]|${chineseSkip.source}(?:[动動碰]|${chineseVerb.source}))${wholeWork.source}${deniedEnd.source}`, 'u');

// Quoted replacement text can itself be an example instruction. Keep any
// unquoted constraints on the edit in force.
function requestText(instruction: string) {
  const text = instruction.normalize('NFKC').replace(/\s+/gu,' ').trim();
  if (!/^(?:(?:please )?(?:replace|rename|change|set)\b|(?:[请請](?:你)?)?(?:把|[将將]|改[成為为]|替[换換]))/iu.test(text)) return text;
  return maskQuotedText(text);
}

export function writingReadOnly(instruction: string) {
  const text = requestText(instruction);
  return noEdits.some(pattern => pattern.test(text))
    || (englishDenial.test(text) || chineseDenial.test(text) || chineseObjectDenial.test(text)
      || untouched.test(maskQuotedText(text))) && !explicitFormatOnly(text);
}

// A request to explain a sentence ends before any additional editing task.
const explainSentence = [
  /^(?:この|その)(?:文|文章)を説明して(?:ください)?$/u,
  /^이 문장(?:을|에 대해) 설명해 ?(?:줘|주세요)$/u,
  /^(?:expliquez? cette phrase|explique esta frase|explicar? esta (?:oración|frase)|erkläre diesen Satz|spiega questa frase)$/iu,
  /^(?:объясни(?:те)? это предложение|اشرح هذه الجملة|इस वाक्य को समझाएँ|jelaskan kalimat ini)$/iu,
];

// These recognisers can only narrow a turn. Never use them to select a
// document, grant tool access or infer a positive edit command.
export function assistantQuestion(instruction:string) {
  const request = instruction.normalize('NFKC').trim();
  const text = request.replace(/\s+/gu,' ');
  const anotherTask = /(?:\b(?:and|then)\s+(?:please\s+)?|[,.!?]\s*(?:please\s+)?)(?:edit|write|change|make|apply|fix|correct|polish|format|improve|update|add|replace|revise|rewrite|generate|undo|remove)\b/iu;
  const continuation = /(?:[并並再]|[后後]|[,.!?。]\s*)[请請帮幫我]*(?:[处處]理|[调調]整|[优優]化|改|修改|修[订訂正]|[纠糾][错錯]|[补補]充|排版|[润潤]色|替[换換]|[删刪]除|加粗|生成|新建|另存|(?:(?:把|[将將])[^,.!?。]{1,18})?(?:[写寫][入进進]|插入|追加)|撤[销銷])/u;
  const actions = maskQuotedText(text);
  if (anotherTask.test(actions) || continuation.test(actions)) return false;
  const explanation = /^(?:(?:(?:could|can|would) you )?(?:please )?(?:(?:only |just )?read|explain|describe|summari[sz]e|tell me (?:about|why|what|how))\b|(?:[请請](?:你|[问問])?)?(?:[帮幫]我)?(?:介[绍紹]|描述|[说說]明|解[释釋]|[总總][结結]|概括|[归歸][纳納]|[读讀](?:取|一下|(?=本文|原文|正文|文[档檔件]|[页頁][眉首脚腳尾]|[脚腳尾批][注註]|註腳))|[阅閱][读讀]))/iu;
  const sentence = text.replace(/[。.!?؟।]$/u,'').trimEnd();
  if (explanation.test(text) || readingWordParts(request) || explainSentence.some(pattern => pattern.test(sentence))) return true;
  if (/^(?:[请請][问問]|[这這]篇(?:文章|文[档檔])的?)?(?:格式|排版|行距|段距|[页頁][边邊]距).{0,12}(?:哪[里裡]|如何|怎[么麼]|是否|有哪些)/u.test(text)) return true;
  if (/^(?:why|what|how|where|which|when|who)\s+(?:is|are|does|do|should|can|would|could|did|was|were|has|have)\b|^(?:[请請][问問])?(?:[为為]什[么麼]|如何|怎[么麼][样樣]|能否[解說说]|可否[解說说])|^(?:[这這].{0,20})?(?:有什[么麼][问問][题題]|有哪些[问問][题題]|[对對]不[对對]|[对對][吗嗎]|合理[吗嗎]|[该該]怎[么麼]改)/iu.test(text)) return true;
  if (/^(?:[请請](?:你|帮我|幫我)?|[帮幫]我)?(?:看看|看一下|分析一下|探[讨討]|[讨討][论論]|比[较較]一下|評估一下|评估一下)/u.test(text)
    || /(?:有[没沒]有(?:[语語]病|[问問][题題]|[错錯][误誤])|(?:是否|能否).{0,18}(?:通[顺順]|合理|成立|自然|正[确確])|(?:合[适適]|通[顺順]|自然|正[确確]|成立|恰[当當]|可以|合理|[对對])(?:[吗嗎]|[么麼]))[?。! ]*$/u.test(text)
    || /^(?:could|can|would) you (?:please )?(?:explain|describe|compare|discuss|review|evaluate|check (?:whether|if)|tell me)\b/iu.test(text)) return true;
  if (!/[?؟]$/u.test(text)) return false;
  const english = /^(?:any (?:feedback|suggestions?|advice|comments?)|what|why|where|when|which|who|how|is|are|does|do you|did|was|were|have|has|would it|can i|could i)\b/iu;
  const chinese = /[为為]什[么麼]|什[么麼]|怎[样樣么麼]|如何|哪些|哪[个個种種]|是否|哪[里裡]|[几幾][个個]/u;
  const other = /^¿?(?:pourquoi|comment|quel(?:le)?s?|por qué|cómo|qué|cuál(?:es)?|warum|wie|was|wieso|por que|como|qual|perché|cosa|apa|bagaimana|mengapa)(?=\s|\?)|^(?:(?:[аи] )?(?:почему|как |что |зачем|чем |в ч[её]м )|لماذا|كيف |ما |هل |क्या |क्यों |कैसे |왜 |어떻게 |なぜ|どうして|どの)|(?:ですか|ますか|인가요|나요)\?$/iu;
  // In Japanese and Hindi the question word can follow the topic.
  const japanese = /か\?$/u.test(text) && /何|なぜ|どうして|どのよう|どんな|どこ|どれ|どちら/u.test(text);
  const hindi = / क्यों (?:लगता|लगती|लगते|है|हैं) /u.test(text)
    || / (?:क्यों|क्या|कैसे|कहाँ) /u.test(text) && / (?:है|हैं|था|थे|थी)\s*\?$/u.test(text);
  return english.test(text) || chinese.test(text) || other.test(text) || japanese || hindi;
}

// Require an explicit request for alternative wording. Preserving the
// original as a comparison copy alone does not restrict an edit.
const alternativeWording = [
  /^(?:[请請]你?)?(?:[给給](?:我|出)|提供|列出)(?:[两兩二三几幾]|[2-9])[个個种種](?:[备備][选選]|更自然的?|不同的?)?(?:[写寫]法|表[达達]|[说說]法|版本|方案)(?:[,、] *(?:先)?保留原文)?$/u,
  /^(?:please )?(?:suggest|give me|offer) (?:two|three|several|[2-9]) (?:more natural |alternative )?(?:phrases|phrasings|expressions|versions|alternatives|options)(?: and (?:leave|keep) the original unchanged)?$/iu,
  /^(?:別の|自然な)?(?:言い方|表現|代案)を[二三23]つ提案して(?:ください)?(?:。原文はそのままにして)?$/u,
  /^(?:원문은 유지하고 )?(?:(?:더 자연스러운 )?표현을 (?:두|세) 가지|(?:두|세) 가지 대안을) 제안해 ?(?:줘|주세요)$/u,
  /^propose(?:-moi)? (?:deux|trois) (?:variantes|alternatives|formulations)(?: plus naturelles)?(?: en conservant le texte actuel)?$/iu,
  /^¿?(?:dame|propón) (?:dos|tres) (?:alternativas|expresiones)(?: más naturales)?(?: y conserva el original)?$/iu,
  /^(?:gib mir (?:zwei|drei) Alternativen|schlage (?:zwei|drei) (?:natürlichere )?Formulierungen vor(?: und lass das Original stehen)?)$/iu,
  /^(?:dê-me|sugira) (?:duas|três) (?:alternativas|formas)(?: mais naturais)?(?: e mantenha o original)?$/iu,
  /^proponi(?:mi)? (?:due|tre) (?:alternative|formulazioni)(?: più naturali)?(?: e lascia intatto l[’']originale)?$/iu,
  /^предложи(?:те)? (?:мне )?(?:два варианта|две (?:более естественные )?формулировки)(?:,? (?:и )?сохрани исходный текст)?$/iu,
  /^اقترح (?:صياغتين|عبارتين)(?: بديلتين| أكثر سلاسة)?(?: واترك الأصل كما هو)?$/u,
  /^(?:मूल पाठ बनाए रखें और )?(?:मुझे )?(?:दो|तीन) (?:विकल्प|(?:अधिक स्वाभाविक )?रूप) (?:दीजिए|सुझाएँ)$/u,
  /^(?:berikan|sarankan) (?:dua|tiga) (?:alternatif|ungkapan)(?: yang lebih alami)?(?: dan pertahankan teks asli)?$/iu,
];

const editAdvice = /(?:提[供出]?|列出|展示|[给給](?:我|出)?)(?:一[点點些]|些)?(?:修改|改[进進]|排版|格式)(?:建[议議]|意[见見])/u;
const onlyAdvice = new RegExp(`(?<!不要|不用|不必|不是|[别別勿不])[只仅僅](?:需要|需|要)?${editAdvice.source}`, 'u');
const previewAdvice = new RegExp(`先${editAdvice.source}`, 'u');

// Writing also previews alternatives. The other editors may be asked to create them.
function asksForSuggestionsOnly(text: string) {
  return /(?<!\b(?:not|don['’]t|never) )\b(?:only|just) suggest\b/iu.test(text) || onlyAdvice.test(text);
}

export function editSuggestionsOnly(instruction: string) {
  return asksForSuggestionsOnly(maskQuotedText(requestText(instruction)));
}

export function suggestionsRequested(instruction:string) {
  const request = maskQuotedText(requestText(instruction)).replace(/[。.!?؟।]$/u,'').trimEnd();
  if (asksForSuggestionsOnly(request) || previewAdvice.test(request) || alternativeWording.some(pattern => pattern.test(request))) return true;
  return /\b(?:(?<!\b(?:not|don['’]t|never) (?:only|just) )suggest (?:an? |some |two |three )?(?:edits?|changes?|revisions?|rewrites?|alternatives?)|(?:another|(?:two|three|several|\d+)(?: different)?) (?:options?|alternatives?|versions?|rewrites?))\b|(?:[两兩二三几幾]|[2-9])(?:个|個|[种種]|份)(?:不同的?)?(?:版本|[写寫]法|修改方案)/iu.test(request);
}

function explicitFormatOnly(normalized:string) {
  if (!writingFormatRequest.test(normalized)) return false;
  const only = /[只仅僅](?:要|需)?(?:(?:修改|更改|改|[调調]整)?(?:格式|排版|字[体體号號])|加粗|居中)|\b(?:format(?:ting)? only|only (?:format|(?:change|adjust|edit) (?:the )?(?:format(?:ting)?|font|typeface|alignment)))\b/iu;
  const preserve = /不(?:要|用)?(?:修改|改[写寫动動变變]?)(?:正文|文字|[内內]容|原文)|\b(?:without|don['’]t|do not) (?:chang(?:e|ing)|rewrit(?:e|ing)|edit(?:ing)?) (?:the )?(?:text|words|wording)\b/iu;
  const restriction = untouched.test(normalized) ? untouched : preserve;
  const action = normalized.replace(restriction,'').replace(/^[\s,.!?;:。！？、—–]*(?:just |[只仅僅](?:需|要)?)?/iu,'');
  if (assistantQuestion(action) || restriction === untouched && /不要|不用|不需要|[无無]需|[别別勿]/u.test(action)) return false;
  return only.test(normalized) || restriction.test(normalized) && formatAdjustment(action);
}

// Match complete layout instructions, so a second task or a quoted example
// cannot silently turn a mixed request into a formatting-only operation.
const layoutCommands = [
  /^(?:[请請])?(?:把|[将將])…(?:加粗|居中|[设設][为為]斜[体體])$/u,
  /^(?:[请請](?:你|[帮幫]我)?)?(?:把|[将將])?(?:[标標][题題]|正文|全文|[选選]中(?:的文字)?|第[一二三四五六七八九十0-9]+段)(?:[设設]置|[调調]整|改|[换換])?(?:成|[为為])?\s*\d+(?:[.,]\d+)?\s*(?:倍行距|磅(?:[宋黑楷仿][体體宋]|[A-Za-z]+(?: [A-Za-z]+){0,3})?)$/u,
  /^(?:please )?(?:format (?:the |this |my )?(?:document|text|paragraph|selection|draft)|use (?:single|double)(?: line)? spacing)$/iu,
  /^(?:please )?(?:set|change) (?:the |this |my )?(?:text|title|body|heading|selection|(?:first |second |third )?paragraph) to \d+(?:[.,]\d+)?\s*(?:line spacing|pt(?: (?!then\b)[a-z]+){0,4})$/iu,
  /^(?:タイトル|見出し)を中央(?:揃え|寄せ)(?:に)?(?:し(?:て)?(?:ください)?)?$/u,
  /^(?:(?:本文の)?行間を\s*\d+(?:\.\d+)?\s*(?:行|倍)|本文を\s*\d+(?:\.\d+)?\s*(?:ライン間隔|行間隔))に(?:設定)?して(?:ください)?$/u,
  /^제목을 가운데 정렬(?:해(?: 주세요)?|하세요)?$/u,
  /^(?:(?:본문(?:의)? )?줄 간격을 \d+(?:\.\d+)?배?|본문을 \d+(?:\.\d+)? ?줄 간격)(?:으)?로 설정(?:해(?: 주세요)?|하세요)$/u,
  /^(?:centr(?:e|ez) le titre|centr[ae] el título|zentriere (?:den Titel|die Überschrift)|centralize o título|centra il titolo)$/iu,
  /^(?:règle|réglez|fixez?) l[’']interligne(?: du corps du texte| du texte)? (?:sur|à) \d+(?:[.,]\d+)?$/iu,
  /^(?:estable(?:ce|zca)|ajust[ae]|configur[ae]) el interlineado(?: del cuerpo(?: del texto)?| del texto)? (?:en|a) \d+(?:[.,]\d+)?$/iu,
  /^(?:setze|stelle) den Zeilenabstand(?: des Textkörpers| im Text)? auf \d+(?:[.,]\d+)?(?: ein)?$/iu,
  /^(?:ajuste|defina) o espaçamento(?: entre linhas)?(?: do corpo(?: do texto)?| do texto)? (?:para|em|como) \d+(?:[.,]\d+)?$/iu,
  /^imposta l[’']interlinea(?: del corpo(?: del testo)?| del testo)? a \d+(?:[.,]\d+)?$/iu,
  /^(?:выровняй(?:те)? заголовок по центру|установи(?:те)? (?:в основном тексте )?межстрочный интервал \d+(?:[.,]\d+)?(?: в основном тексте)?)$/iu,
  /^(?:وسّ?ط العنوان|اضبط تباعد الأسطر(?: في المتن)? على \p{Nd}+(?:[.٫]\p{Nd}+)?)$/u,
  /^(?:शीर्षक को (?:केंद्र|बीच) में रखें|(?:मुख्य पाठ (?:का|की) )?(?:पंक्ति अंतराल|लाइन स्पेसिंग) \p{Nd}+(?:\.\p{Nd}+)? (?:सेट )?करें)$/u,
  /^(?:tengahkan judul|ratakan judul ke tengah|atur spasi baris(?: isi| teks utama)? (?:menjadi|ke) \d+(?:[.,]\d+)?)$/iu,
];

function layoutCommand(text: string) {
  const parts = text.replace(/[。.!।]$/u, '').split(/\s*(?:[,.](?!\d)|[、;।。]|하고 (?=본문)| و(?=اضبط)| (?:and|et|y|und|e|и|और|dan) )\s*/iu);
  return parts.every(part => layoutCommands.some(rule => rule.test(part)));
}

export function writingFormatIntent(text: string) {
  const normalized = maskQuotedText(text.normalize('NFKC').replace(/\s+/gu, ' ').trim());
  if (explicitFormatOnly(normalized) || layoutCommand(normalized)) return 'format';
  if (!writingFormatRequest.test(normalized)) return;
  // A layout request must not authorize changing the words. Mixed
  // writing-and-formatting instructions still need the full protocol.
  const writing = /新建|另存|改名|[润潤]色|[纠糾][错錯]|[语語]法|翻[译譯]|生成|[撰续續写寫]|[增补補]|[删刪]除(?![线線])|替[换換]|[修更]改(?:正文|文字|[内內]容)|\b(?:create|write|draft|rewrite|revise|translate|correct|grammar|proofread|generate|insert|delete|replace|add|reword|polish|rephrase|paraphrase|summari[sz]e)\b/iu;
  const wording = /(?:[标標][题題]|正文|[内內]容|文字)(?:改[成为為]|[换換]成|[设設][为為])\s*…|\b(?:improve|fix|change|revise) (?:the )?(?:wording|spelling|sentence|prose|content)\b|\b(?:change|set) (?:the )?(?:text|title|heading) to …/iu;
  return !writing.test(normalized) && !wording.test(normalized) && formatAdjustment(normalized) ? 'format' : 'mixed';
}

export function formatOnlyRequest(text: string) {
  return writingFormatIntent(text) === 'format';
}

function formatAdjustment(normalized:string) {
  const adjust = /(?:[调調]整|[规規]范|整理|美化|[优優]化|[统統]一|[设設]置|更改|修改).{0,24}(?:格式|排版|行距|段距|[缩縮][进進排]|[页頁][边邊]距|字[体體号號]|[颜顏]色)/u;
  const setting = /(?:格式|排版|字[体體号號]|行距|段[距前后後]|[缩縮][进進排]|[页頁][边邊]距).{0,32}(?:[优優]化|[处處]理|[调調]整|[规規]范|[设設]|[调調改][成為为])/u;
  const target = /(?:[标標][题題]|正文|全文|[选選]中|[这這]段).{0,16}(?:居中|加粗|斜[体體]|[对對][齐齊]|下[划劃][线線]|倍行距)/u;
  const english = /\b(?:set|change|increase|decrease|improve|fix|standardize|standardise|adjust|tidy|optimi[sz]e|clean up) (?:the |this |my |body |title |document['’]s )*(?:font|typeface|layout|formatting|typography|(?:line |paragraph )?spacing|indents?|indentation|margins?)\b/iu;
  const emphasis = /\b(?:make .{1,32} (?:bold|italic|underlined)|(?:bold|italicize|underline|highlight|cent(?:er|re)) (?:it|the|this|my))\b|(?:^|[,.!。])\s*(?:[请請]|直接)?(?:加粗|居中|[设設][为為]斜[体體])/iu;
  return [adjust,setting,target,english,emphasis].some(pattern=>pattern.test(normalized));
}

// Bound only text supplied by the model. A short patch can preserve millions of local characters.
const patches = z.array(z.strictObject({before:z.string().min(1),after:z.string()})).min(1).max(80)
  .refine(rows => rows.reduce((total, row) => total + row.after.length, 0) <= writingLimit);
const blankInsertion = z.tuple([z.strictObject({before:z.literal(''),after:z.string().refine(text=>!!text.trim())})]);
type AuthorizedText = { id: string; title: string; markdown?: string; selection?: boolean };
const blankPage = (doc?: AuthorizedText) => !doc?.selection && doc?.markdown?.trim() === '';

// Resolve every patch against the same authorized snapshot. Reject the entire
// result if a passage is missing, repeats, or overlaps another edit.
function patchedText(markdown: string, input: unknown) {
  const parsed = patches.safeParse(input);
  if (!parsed.success) return;
  const ranges = editRanges(markdown,parsed.data);
  if (!ranges) return;
  let cursor = 0, text = '';
  for (const {start,end,after} of ranges) {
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
  title: writingContent.shape.title.optional(),
  replacement: z.string().optional(),
  changeSummary: z.string().optional(),
  format: writingFormat.optional(),
  wordPatches: wordPatches.optional(),
}).strict().refine(row => row.replacement !== undefined || (!!row.format || !!row.wordPatches) && row.id !== 'new');
const writingProposals = z.array(writingProposal).min(1).max(12).refine(rows => {
  const ids = rows.filter(row => row.id !== 'new').map(row => row.id);
  return new Set(ids).size === ids.length;
});

// Strip only the envelope. Never recover commands from invalid objects, examples or partial
// lists.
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
  const row = { ...item } as Record<string, unknown>;
  if (Object.keys(row).some(key => !['id','title','replacement','markdown','content','format','patches','wordPatches','note','reason'].includes(key))) return;
  if ('id' in row && (typeof row.id !== 'string' || !row.id.trim())) return;
  const explicit = typeof row.id === 'string' ? row.id.trim() : undefined;
  const named = explicit === 'current' || explicit === 'document' || (!!authorized && explicit === authorized.title && explicit !== 'new');
  const id = authorized && (!explicit || named) ? authorized.id : explicit;
  const emptyTarget = id === authorized?.id && blankPage(authorized);
  // Compatible gateways can fill unused optional arguments. Only discard
  // placeholders, never two competing instructions or an actual deletion.
  for (const key of ['title','replacement','patches','wordPatches','format']) {
    if (row[key]===null) delete row[key];
  }
  if (row.title==='') delete row.title;
  for (const key of ['patches','wordPatches']) if (Array.isArray(row[key]) && !row[key].length) delete row[key];
  if (row.replacement==='' && ('patches' in row || 'wordPatches' in row)) delete row.replacement;
  if ('wordPatches' in row) {
    if (!authorized || id !== authorized.id || Object.keys(row).some(key=>!['id','wordPatches','note','reason'].includes(key))) return;
    return {id,wordPatches:row.wordPatches};
  }
  if (row.format && authorized?.id === id && authorized?.markdown?.trim()) {
    // A redundant echo of the complete scope is not a request to rewrite it.
    if (row.replacement === authorized.markdown || row.replacement === '') delete row.replacement;
  }
  const fields = ['replacement','markdown','content','patches'].filter(key => key in row);
  if (fields.length > 1 || (fields[0] === 'content' && !explicit)) return;
  if (fields[0] === 'patches' && emptyTarget) {
    // Only an empty page has a unique insertion point for an empty quote.
    const insert = blankInsertion.safeParse(row.patches);
    if (!insert.success) return;
    row.replacement = insert.data[0].after;
    delete row.patches;
    fields[0] = 'replacement';
  }
  // A document-wide style is safe alongside a draft only when there is
  // no pre-existing text to restyle. Patches and selections stay separate.
  if ('format' in row && fields.length) {
    const text = row[fields[0]];
    if (typeof text !== 'string' || !text.trim()) return;
    if (id !== 'new' && !emptyTarget) return;
  }
  if ('patches' in row) {
    if (!authorized || id !== authorized.id || authorized.markdown === undefined || 'format' in row) return;
    const patch = patchedText(authorized.markdown,row.patches);
    return patch && { id, ...('title' in row && {title:row.title}), ...patch };
  }
  const replacement = row[fields[0]];
  if (typeof replacement === 'string' && replacement.length > writingLimit) return;
  return {
    id, ...('title' in row && { title: row.title }),
    ...(fields.length && { replacement }),
    ...(row.format !== undefined && { format: formatFields(row.format) }),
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
  if (!values.length && /^(?:[\[{]|`{3,}json|~{3,}json)/i.test(answer.trimStart()) && /"(?:replacement|patches|wordPatches|format|markdown)"\s*:/.test(answer)) {
    return { success:false as const, invalid:true };
  }
  for (const value of values) {
    const list = Array.isArray(value) ? value : value && typeof value === 'object' ? [value] : undefined;
    if (!list) continue;
    const editing = list.some(item => item && typeof item === 'object' &&
      ('replacement' in item || 'patches' in item || 'wordPatches' in item || 'format' in item || 'markdown' in item || ('id' in item && 'content' in item)));
    if (!editing) continue;
    if (list.length > 12) return { success:false as const, invalid:true };
    const parsed = writingProposals.safeParse(list.map(item => proposalRow(item, authorized)));
    if (parsed.success && parsed.data.every(row => row.id === 'new' || !authorized || row.id === authorized.id)) return parsed;
    return { success:false as const, invalid:true };
  }
  return { success: false as const, invalid:false };
}

const changeRequest = z.strictObject({
  intent:z.enum(['edit','generate','suggest']),
  answer:z.string().trim().nullish(),
  proposals:z.array(z.unknown()).min(1).max(12),
});

// Merge a valid draft and its typography only for the same empty document. Keep alternatives
// separate.
function draftRows(rows: unknown[], doc: AuthorizedText) {
  if (rows.length !== 2) return rows;
  const parsed = z.array(writingProposal).safeParse(rows.map(row => proposalRow(row, doc)));
  if (!parsed.success || parsed.data.some(row => row.id !== doc.id)) return rows;
  const text = parsed.data.find(row => row.replacement?.trim() && !row.format);
  const style = parsed.data.find(row => row.replacement === undefined && row.format && !row.title);
  return text && style ? [{ ...text, format:style.format }] : rows;
}

// Keep UTF-16 source offsets when fitting whole graphemes into the request.
export function writingWindow(markdown:string, offset?:number, budget = writingMessageLimit) {
  if (offset !== undefined && (!Number.isSafeInteger(offset) || offset < 0 || offset >= markdown.length)) throw Error('SCOPE');
  const segments = graphemeSegments(markdown);
  const boundary = (index:number) => segmentAt(markdown,segments,index)?.index ?? markdown.length;
  const excerpt = (at:number,size:number) => {
    let start = boundary(Math.max(0,at-Math.floor(size/2)));
    let end = boundary(start+size);
    // A long combining sequence can push the requested character out of the window.
    if (end <= at) {
      start = boundary(at);
      end = boundary(start+size);
      if (end <= at) throw Error('CONTEXT');
    }
    return {offset:start,markdown:markdown.slice(start,end)};
  };
  // Escaping and tool results also count toward the message budget.
  for (let size = 16000; size >= 250; size = Math.floor(size/2)) {
    const edge = Math.floor(size * 15/16);
    const beforeTail = segmentAt(markdown,segments,markdown.length-edge-1);
    const view = { partial:true, length:markdown.length, start:markdown.slice(0,boundary(edge)),
      end:markdown.slice(beforeTail ? beforeTail.index + beforeTail.segment.length : 0),
      ...(offset !== undefined && {excerpt:excerpt(offset,size)}) };
    if (JSON.stringify(view).length <= budget) return view;
  }
  throw Error('CONTEXT');
}

export function writingPlan(raw: string, document: AuthorizedText | undefined, readOnly: boolean, partial?:ReturnType<typeof writingWindow>, layout?:WordTargets) {
  const value = envelope(raw);
  if (value && typeof value==='object' && 'proposals' in value && Array.isArray(value.proposals) && !value.proposals.length) {
    delete (value as {proposals?:unknown}).proposals;
  }
  const answer = dialogue.safeParse(value);
  if (answer.success) return { kind:'answer' as const, text:visibleAnswer(answer.data.answer) };
  const prior = previousAction.safeParse(value);
  if (prior.success) {
    if (readOnly || layout?.partsOnly || prior.data.intent === 'redo') throw Error('SCOPE');
    return { kind:'previous' as const, ...prior.data };
  }
  const action = changeRequest.safeParse(value);
  const alternatives = action.success && action.data.intent === 'suggest' && action.data.proposals.length > 1;
  const draft = !readOnly && !partial && document && blankPage(document) ? document : undefined;
  const rows = action.success && draft && !alternatives ? draftRows(action.data.proposals,draft) : undefined;
  const parsed = action.success
    ? (alternatives ? z.array(writingProposal).min(2).max(12) : writingProposals)
      .safeParse((rows ?? action.data.proposals).map(row=>proposalRow(row,document)))
    : writingAnswerProposals(raw,document);
  if (!parsed.success) {
    if (action.success || 'invalid' in parsed && parsed.invalid) throw Error('WRITING_PATCH');
    if (value !== undefined) throw Error('INVALID_RESPONSE');
    return { kind:'answer' as const, text:visibleAnswer(raw) };
  }
  // The provider can ignore its tool schema, especially on the plain JSON
  // fallback. Restrict every row to the same targets advertised for this turn.
  const allowNew = !partial && !document?.selection && !alternatives;
  if (readOnly || parsed.data.some(row => row.id === 'new' ? !allowNew : row.id !== document?.id)) throw Error('SCOPE');
  if (layout?.partsOnly && parsed.data.some(row=>!row.wordPatches || row.wordPatches.some(patch=>/^p\d+$/.test(patch.target)))) throw Error('SCOPE');
  if (document?.markdown?.trim() === '' && parsed.data.some(row=>row.format && row.replacement === undefined)) throw Error('WRITING_PATCH');
  for (const row of parsed.data) {
    if (row.id === 'new' || blankPage(document) && !row.wordPatches) {
      if (row.format?.paragraphs || row.format?.style || row.format?.page || row.wordPatches) throw Error('WRITING_STYLE');
    } else checkWordTargets(layout,row.format,row.wordPatches,document?.selection);
  }
  if (partial) {
    const shown = [partial.start,partial.end,partial.excerpt?.markdown];
    if (!action.success || action.data.proposals.some(row => {
      if (!row || typeof row !== 'object') return true;
      if (layout && 'format' in row && !('replacement' in row || 'patches' in row || 'markdown' in row || 'content' in row)
        && !parsed.data.some(item=>item.wordPatches)) return false;
      const parts = patches.safeParse('patches' in row && row.patches);
      return !parts.success || parts.data.some(change => !shown.some(text=>text?.includes(change.before)));
    })) throw Error('SCOPE');
  }
  let intent = action.success ? action.data.intent : 'suggest';
  // "Generate" can describe writing on the open blank page. Keep its ID,
  // revision and undo history instead of creating another document.
  if (intent === 'generate' && draft && parsed.data.length === 1 &&
    parsed.data[0].id === draft.id && parsed.data[0].replacement?.trim()) intent = 'edit';
  if (intent === 'edit' && parsed.data.some(row => row.id === 'new')
    || intent === 'generate' && parsed.data.some(row => row.id !== 'new')) throw Error('SCOPE');
  // Ignore provider-authored receipts. A mixed answer and command must
  // be previewed before any document write.
  if (action.success && action.data.answer) intent='suggest';
  return { kind:'changes' as const, intent, rows:parsed.data, alternatives, legacy:!action.success };
}
