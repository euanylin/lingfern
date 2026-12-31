import { graphemePrefix } from '../../shared/graphemes';
import { decodeWritingText, readWritingText } from './files';
import { z } from 'zod';
import { parse } from 'yaml';
import { unpackZip } from '../../data/zip';
import { mcpFileName, portableExtension, writingExtension, type WritingExtension } from '../../shared/writing';
export * from './extensionRecords';

export function fromExtensionFile(path: string, text: string, files: WritingExtension['files'] = [], id: string = crypto.randomUUID()): WritingExtension {
  const filename = path.split('/').at(-1)!;
  const content = text.replace(/^\uFEFF/, '');
  if (filename === 'SKILL.md') {
    const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)([\s\S]*)$/.exec(content);
    if (!match || match[1].length > 8000) throw new Error('SKILL_METADATA');
    const metadata = z.object({ name: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(64), description: z.string().trim().min(1).max(1024) })
      .parse(parse(match[1], { schema: 'core', maxAliasCount: 0 }));
    return writingExtension.parse(portableExtension({ id, kind: 'skill', ...metadata, content: match[2], files, enabled: false }));
  }
  const kind = mcpFileName.test(filename) ? 'mcp' : /plugin\.json$/i.test(filename) ? 'plugin' : 'rule';
  if (!/\.(?:md|mdc|json)$/i.test(filename) && filename !== '.cursorrules') throw new Error('EXTENSION_TYPE');
  return writingExtension.parse(portableExtension({ id, kind, name: filename, description: '', content, files, enabled: false }));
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
  const pack = roots.length > 1 ? { id: crypto.randomUUID(), name: graphemePrefix(file.name.replace(/\.zip$/i, '').trim(), 150) || 'ZIP' } : undefined;
  return roots.map(path => {
    const prefix = path.slice(0, -'SKILL.md'.length);
    const nested = roots.filter(other => other !== path && other.startsWith(prefix)).map(other => other.slice(0, -'SKILL.md'.length));
    const files = entries.filter(name => name !== path && name.startsWith(prefix) && !nested.some(dir => name.startsWith(dir)) && /\.(?:md|txt|json|yaml|yml|csv|py|js|sh|ts)$/.test(name))
      .map(name => ({ path: name.slice(prefix.length), text: decodeWritingText(archive[name]) }));
    const skill = fromExtensionFile(path, decodeWritingText(archive[path]), files);
    return pack ? { ...skill, pack } : skill;
  });
}
