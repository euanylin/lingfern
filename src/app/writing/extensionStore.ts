import { decodeWritingText, readWritingText } from './files';
import { readMcpEndpoint } from './mcpClient';
import { z } from 'zod';
import { parse } from 'yaml';
import { unpackZip } from '../../data/zip';
import { db, syncClocks } from '../../data/db';

import { extensionsSchema, writingExtension, writingExtensionKinds, type WritingExtension } from '../../shared/writing';
export type { WritingExtension };
export type ExtensionKind = z.infer<typeof writingExtensionKinds>;
type Row = WritingExtension & { profileId: string };
const table = db.table('writingExtensions');

export async function readExtensions(profileId: string): Promise<WritingExtension[]> {
  return extensionsSchema.parse((await table.where('profileId').equals(profileId).toArray()).map(({ profileId, ...row }: Row) => { void profileId; return row; }));
}
export async function saveExtensions(profileId: string, ...values: WritingExtension[]) {
  await db.transaction('rw', table, syncClocks, async () => {
    if ((await syncClocks.get(profileId))?.deleted) throw new Error('PROFILE_DELETED');
    for (const value of values) {
      const item = value.kind === 'mcp' ? { ...value, content: JSON.stringify({ url: readMcpEndpoint(value.content) }), files: [] } : value;
      if (!await table.get([profileId, item.id]) && await table.where('profileId').equals(profileId).count() >= 128) throw new Error('WRITING_EXTENSIONS');
      await table.put({ ...writingExtension.parse(item), profileId });
    }
  });
}
export const removeExtension = (profileId: string, id: string) => table.delete([profileId, id]);

export function fromExtensionFile(path: string, text: string, files: WritingExtension['files'] = [], id: string = crypto.randomUUID()): WritingExtension {
  const filename = path.split('/').at(-1)!;
  const content = text.replace(/^\uFEFF/, '');
  if (filename === 'SKILL.md') {
    const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)([\s\S]*)$/.exec(content);
    if (!match || match[1].length > 8000) throw new Error('SKILL_METADATA');
    const metadata = z.object({ name: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(64), description: z.string().trim().min(1).max(1024) })
      .parse(parse(match[1], { schema: 'core', maxAliasCount: 0 }));
    return writingExtension.parse({ id, kind: 'skill', ...metadata, content: match[2], files, enabled: false });
  }
  const kind = /(?:\.mcp\.json|mcp\.json)$/.test(filename) ? 'mcp' : /plugin\.json$/.test(filename) ? 'plugin' : 'rule';
  if (!/\.(?:md|mdc|json)$/.test(filename) && filename !== '.cursorrules') throw new Error('EXTENSION_TYPE');
  const instructions = kind === 'mcp' ? JSON.stringify({ url: readMcpEndpoint(content) }) : content;
  return writingExtension.parse({ id, kind, name: filename, description: '', content: instructions, files, enabled: false });
}

export async function importExtensions(file: File) {
  if (file.size > 1_000_000) throw new Error('EXTENSION_SIZE');
  if (!file.name.toLowerCase().endsWith('.zip')) return [fromExtensionFile(file.name, await readWritingText(file))];
  const archive = unpackZip(new Uint8Array(await file.arrayBuffer()), {
    maxCompressed: 1_000_000, maxExpanded: 600_000, maxFiles: 128, allowDirectories: true, writingNames: true, allowName: path => path.length <= 240, error: 'EXTENSION',
  });
  const entries = Object.keys(archive);
  const roots = entries.filter(path => /(?:^|\/)SKILL\.md$/.test(path));
  if (!roots.length) throw new Error('SKILL_NOT_FOUND');
  const pack = roots.length > 1 ? { id: crypto.randomUUID(), name: file.name.replace(/\.zip$/i, '').trim().slice(0, 150) || 'ZIP' } : undefined;
  return roots.map(path => {
    const prefix = path.slice(0, -'SKILL.md'.length);
    const nested = roots.filter(other => other !== path && other.startsWith(prefix)).map(other => other.slice(0, -'SKILL.md'.length));
    const files = entries.filter(name => name !== path && name.startsWith(prefix) && !nested.some(dir => name.startsWith(dir)) && /\.(?:md|txt|json|yaml|yml|csv|py|js|sh|ts)$/.test(name))
      .map(name => ({ path: name.slice(prefix.length), text: decodeWritingText(archive[name]) }));
    const skill = fromExtensionFile(path, decodeWritingText(archive[path]), files);
    return pack ? { ...skill, pack } : skill;
  });
}
