import { z } from 'zod';
import { aiCredentialId, modelRefinement, protocolOptions, providerKey, writingProviderOptions } from './writingAi';

const aiVaultProvider = z.enum(writingProviderOptions);

const label = z.string().trim().min(1).max(80);
const endpoint = z.url().max(300).refine(value => value.startsWith('https://') && !value.includes('@') && !value.includes('?') && !value.includes('#'), 'HTTPS_ONLY');
const model = z.string().regex(/^[a-zA-Z0-9._:/-]{1,120}$/);

// Metadata stays readable so the list can render without decrypting every secret.
export const aiVaultRecord = z.object({
  ...protocolOptions, disabled:z.literal(true).optional(), id: aiCredentialId, provider: aiVaultProvider, label, baseUrl: endpoint.optional(), model: model.optional(),
  createdAt: z.iso.datetime(), updatedAt: z.iso.datetime(),
}).strict().superRefine(modelRefinement);
export type AiVaultRecord = z.infer<typeof aiVaultRecord>;

export const vaultKeyLimit = 100;
const aiVaultContent = z.object({
  ids: z.array(aiCredentialId).max(vaultKeyLimit),
  secrets: z.record(aiCredentialId, providerKey),
}).strict();

// Allow a full local key set, including escaping and base64. Historical
// settings still have their separate 200 kB envelope limit.
export const keyBackupFile = 'lingfern-api-keys.json';
export const vaultIterations = 210_000;
export const vaultFileLimit=1_500_000;
export const aiVaultBlob = z.object({
  v: z.literal(1), kdf: z.literal('PBKDF2-SHA256'), iterations: z.number().int().min(100_000).max(1_000_000),
  salt: z.string().regex(/^[A-Za-z0-9_-]{16,64}$/), iv: z.string().regex(/^[A-Za-z0-9_-]{12,32}$/),
  data: z.string().min(16).max(vaultFileLimit-256).regex(/^[A-Za-z0-9_-]+$/),
}).strict();
export type AiVaultBlob = z.infer<typeof aiVaultBlob>;

export const aiVaultPayload = z.object({ records: z.array(aiVaultRecord).max(vaultKeyLimit), content: aiVaultContent }).strict().refine(({ records, content }) => {
  const ids = new Set(records.map(row => row.id));
  return ids.size === records.length && ids.size === content.ids.length && ids.size === Object.keys(content.secrets).length
    && content.ids.every(id => ids.delete(id) && Object.hasOwn(content.secrets, id));
});
export type AiVaultPayload = z.infer<typeof aiVaultPayload>;

// Read historical batches without allowing new key events.
export const aiKeySetting = z.object({ key: z.literal('aiKeys'), value: z.string().max(200_000).refine(value => { try { return aiVaultBlob.safeParse(JSON.parse(value)).success; } catch { return false; } }) }).strict();
