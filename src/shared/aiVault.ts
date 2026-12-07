import { z } from 'zod';
import { providerKey, writingProviderOptions } from './writingAi';

const aiVaultProvider = z.enum(writingProviderOptions);

const id = z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/);
const label = z.string().trim().min(1).max(80);
const endpoint = z.string().url().max(300).refine(value => value.startsWith('https://') && !value.includes('@') && !value.includes('?') && !value.includes('#'), 'HTTPS_ONLY');
const model = z.string().regex(/^[a-zA-Z0-9._:/-]{1,120}$/);

// Metadata stays readable so the list can render without decrypting every secret.
export const aiVaultRecord = z.object({
  id, provider: aiVaultProvider, label, baseUrl: endpoint.optional(), model: model.optional(),
  createdAt: z.iso.datetime(), updatedAt: z.iso.datetime(),
}).strict().superRefine((value, ctx) => {
  if ((value.provider === 'custom') !== Boolean(value.baseUrl)) ctx.addIssue({ code: 'custom', message: 'Custom endpoints need exactly one base URL' });
});
export type AiVaultRecord = z.infer<typeof aiVaultRecord>;

const aiVaultContent = z.object({
  ids: z.array(id).max(100),
  secrets: z.record(id, providerKey),
}).strict();

// Local encrypted exports and legacy sync blobs share this format.
export const aiVaultBlob = z.object({
  v: z.literal(1), kdf: z.literal('PBKDF2-SHA256'), iterations: z.number().int().min(100_000).max(1_000_000),
  salt: z.string().regex(/^[A-Za-z0-9_-]{16,64}$/), iv: z.string().regex(/^[A-Za-z0-9_-]{12,32}$/),
  data: z.string().regex(/^[A-Za-z0-9_-]{16,200000}$/),
}).strict();
export type AiVaultBlob = z.infer<typeof aiVaultBlob>;

export const aiVaultPayload = z.object({ records: z.array(aiVaultRecord).max(100), content: aiVaultContent }).strict().refine(({ records, content }) => {
  const ids = new Set(records.map(row => row.id));
  return ids.size === records.length && ids.size === content.ids.length && ids.size === Object.keys(content.secrets).length
    && content.ids.every(id => ids.delete(id) && Object.hasOwn(content.secrets, id));
});
export type AiVaultPayload = z.infer<typeof aiVaultPayload>;

// Read historical batches without allowing new key events.
export const aiKeySetting = z.object({ key: z.literal('aiKeys'), value: z.string().max(200_000).refine(value => { try { return aiVaultBlob.safeParse(JSON.parse(value)).success; } catch { return false; } }) }).strict();
