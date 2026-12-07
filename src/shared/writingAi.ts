import { z } from 'zod';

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
const writingProposals = z.array(z.object({
  id: z.union([z.uuid(), z.literal('new')]),
  title: z.string().trim().min(1).max(160).optional(),
  replacement: z.string().max(200_000),
}).strict()).min(1).max(12);

export function writingAnswerProposals(answer: string) {
  const stripped = answer.trim().replace(/^\x60\x60\x60(?:json)?\s*|\s*\x60\x60\x60$/gi, '');
  try { return writingProposals.safeParse(JSON.parse(stripped)); }
  catch { return { success: false as const }; }
}
