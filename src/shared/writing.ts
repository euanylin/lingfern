import { z } from 'zod';

// Used for packaged imports and generated replacements, not local document length.
export const writingLimit = 2_000_000;
export const writingDocxLimit = 24_000_000;
export const writingFolderLimit = 200;
export const writingTitleLimit = 160;
const writingId = z.uuid();
const wordPackage = z.string().min(4).max(writingDocxLimit * 4 / 3)
  .refine(value => value.length % 4 === 0 && !/[^A-Za-z0-9+/]/.test(value.replace(/={1,2}$/, '')), 'Invalid DOCX encoding');
export const writingContent = z.object({
  title: z.string().trim().min(1).max(writingTitleLimit),
  folder: z.string().trim().max(writingFolderLimit),
  markdown: z.string(),
  deleted: z.boolean(),
  docx: wordPackage.optional(),
  originalDocx: wordPackage.optional(),
}).strict();
export const writingRevision = writingContent.extend({
  id: writingId,
  revision: writingId,
  updatedAt: z.iso.datetime(),
}).strict();
export type WritingContent = z.infer<typeof writingContent>;
export type WritingRevision = z.infer<typeof writingRevision>;

export function writingFields({ title, folder, markdown, deleted, docx, originalDocx }: WritingContent): WritingContent {
  return { title, folder, markdown, deleted, docx, originalDocx };
}

export const writingExtensionKinds = z.enum(['skill', 'rule', 'plugin', 'mcp']);
export const portableMcpConfig = z.object({ url: z.url({ protocol: /^https$/ }).max(500).refine(value => {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return !url.username && !url.password && !url.hash && !url.search && !url.port;
}) }).strict();
export const writingExtension = z.object({
  id: writingId, kind: writingExtensionKinds, name: z.string().trim().min(1).max(150), description: z.string().max(1024),
  content: z.string().max(64_000), enabled: z.boolean(),
  pack: z.object({ id: writingId, name: z.string().trim().min(1).max(150) }).strict().optional(),
  files: z.array(z.object({ path: z.string().max(240).refine(path => path.split('/').every(segment => segment && segment !== '.' && segment !== '..' && !segment.includes('\\'))), text: z.string().max(64_000) }).strict()).max(64),
}).strict().refine(item => {
  if (item.kind === 'mcp') {
    try { return item.files.length === 0 && portableMcpConfig.safeParse(JSON.parse(item.content)).success; } catch { return false; }
  }
  return item.files.reduce((size, file) => size + file.text.length, 0) <= 300_000;
});
export const extensionsSchema = z.array(writingExtension).max(128);
export type WritingExtension = z.infer<typeof writingExtension>;

export const writingDocumentLimit = 5000;
export const writingVersionLimit = 20000;
export const writingBackup = z.object({
  product: z.literal('Lingfern'),
  kind: z.literal('writing'),
  version: z.literal(1),
  documents: z.array(writingRevision).max(writingDocumentLimit),
  versions: z.array(writingRevision).max(writingVersionLimit),
  extensions: extensionsSchema.optional(),
}).strict();

const writingSyncLimit = 220_000;

export function writingSyncFits(row: WritingRevision, parents: string[] = []) {
  const contentLength = row.markdown.length + (row.docx?.length ?? 0) + (row.originalDocx?.length ?? 0);
  return contentLength <= writingSyncLimit
    && new TextEncoder().encode(JSON.stringify({ ...row, parents })).length <= writingSyncLimit;
}

export const writingSyncVersion = writingRevision.extend({
  parents: z.array(writingId).max(30),
}).strict().refine(row => !row.parents.includes(row.revision) && new Set(row.parents).size === row.parents.length)
  .refine(row => writingSyncFits(row, row.parents), 'Writing version exceeds sync capacity')
  .transform(row => {
    // Strip undefined IndexedDB fields before hashing.
    if (row.docx === undefined) delete row.docx;
    if (row.originalDocx === undefined) delete row.originalDocx;
    return row;
  });
export type WritingSyncVersion = z.infer<typeof writingSyncVersion>;

export function writingHeads(rows: WritingSyncVersion[]) {
  const parents = new Set(rows.flatMap(row => row.parents));
  return rows.filter(row => !parents.has(row.revision));
}
