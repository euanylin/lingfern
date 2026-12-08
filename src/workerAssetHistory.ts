import { z } from 'zod';

// Only immutable Vite chunks can outlive the document that installed them.
export const isBuildAsset = (path: string) => /^\/assets\/[\w.~-]+-[\w-]{8}\.(?:m?js|css)$/.test(path);

const paths = z.array(z.string().refine(isBuildAsset));
export const assetHistorySchema = z.object({
  current: paths,
  documents: z.array(z.object({ clients: z.array(z.string()), paths })),
});
export type AssetHistory = z.infer<typeof assetHistorySchema>;

export function nextAssetHistory(previous: AssetHistory | undefined, current: string[], cached: string[], clients: string[]): AssetHistory {
  const live = new Set(clients);
  const expected = new Set(current);
  const documents: AssetHistory['documents'] = [];
  const retain = (ids: string[], paths: string[]) => {
    const owners = ids.filter(id => live.delete(id));
    if (owners.length && paths.some(path => !expected.has(path))) documents.push({ clients: owners, paths });
  };
  for (const group of previous?.documents ?? []) retain(group.clients, group.paths);
  // Recover open tabs from Workbox when the registry is missing.
  retain([...live], previous?.current ?? cached);
  return { current, documents };
}
