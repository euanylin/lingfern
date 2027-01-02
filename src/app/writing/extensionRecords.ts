import { z } from 'zod';
import { containsCredential } from '../../shared/assistant';
import { writingMcpEndpoint } from '../../shared/writingMcp';
import { db, syncClocks } from '../../data/db';

import { extensionsSchema, portableExtension, readMcpEndpoint, writingExtension, writingExtensionKinds, type WritingExtension } from '../../shared/writing';
export type { WritingExtension };
export type ExtensionKind = z.infer<typeof writingExtensionKinds>;
type Row = WritingExtension & { profileId: string };
const table = db.table('writingExtensions');

export async function readExtensions(profileId: string): Promise<WritingExtension[]> {
  return extensionsSchema.parse((await table.where('profileId').equals(profileId).toArray()).map(({ profileId, ...row }: Row) => { void profileId; return row; }));
}
// Restoring a backup can leave disabled copies of a saved address.
export function savedMcpServer(items: readonly WritingExtension[], endpoint: string) {
  const matches = items.filter(item => item.kind === 'mcp' && readMcpEndpoint(item.content) === endpoint);
  return matches.find(item => item.enabled) ?? matches[0];
}

export async function checkMcpServer(profileId: string, id: string, endpoint: string) {
  const item: Row | undefined = await table.get([profileId,id]);
  if (!item?.enabled || item.kind !== 'mcp' || readMcpEndpoint(item.content) !== endpoint) throw Error('MCP_ENDPOINT_DISABLED');
}

export async function saveExtensions(profileId: string, ...values: WritingExtension[]) {
  await db.transaction('rw', table, syncClocks, async () => {
    if ((await syncClocks.get(profileId))?.deleted) throw new Error('PROFILE_DELETED');
    for (const value of values) {
      const item = writingExtension.parse(portableExtension(value));
      if (item.kind==='plugin' && item.enabled) pluginCommands(item.content);
      if (item.kind==='mcp' && item.enabled) {
        const endpoint=writingMcpEndpoint.parse(readMcpEndpoint(item.content));
        const duplicate=await table.where('profileId').equals(profileId).filter((row:Row)=>
          row.id!==item.id && row.kind==='mcp' && row.enabled && readMcpEndpoint(row.content)===endpoint).first();
        if (duplicate) throw Error('MCP_DUPLICATE');
      }
      if (item.enabled && containsCredential(JSON.stringify(item))) throw Error('SECRET');
      if (!await table.get([profileId, item.id]) && await table.where('profileId').equals(profileId).count() >= 128) throw new Error('WRITING_EXTENSIONS');
      await table.put({ ...item, profileId });
    }
  });
}
const commandList=z.object({commands:z.array(z.object({
  name:z.string().trim().min(1).max(100),prompt:z.string().trim().min(1).max(8000),
})).min(1).max(30)}).refine(row=>new Set(row.commands.map(command=>command.name)).size===row.commands.length);

export function pluginCommands(content:string) {
  return commandList.parse(JSON.parse(content)).commands;
}

export const removeExtension = (profileId: string, id: string) => table.delete([profileId, id]);
