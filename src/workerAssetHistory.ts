import { z } from 'zod';

export const isBuildAsset = (path: string) => /^\/assets\/[\w.~-]+-[\w-]{8}\.(?:m?js|css)$/.test(path);
const isDependency = (path: string) =>
  /^\/assets\/(?:[\w.~-]+-[\w-]{8}\.woff2|harfbuzz-[\w-]{8}\.wasm|reading-meta-[a-f0-9]{64}\.bin)$/.test(path);
export const isDocumentAsset = (path: string) => isBuildAsset(path) || isDependency(path);

const paths = z.array(z.string().refine(isDocumentAsset));
export const assetHistorySchema = z.object({
  current: paths,
  documents: z.array(z.object({ clients: z.array(z.string()), paths })),
});
export type AssetHistory = z.infer<typeof assetHistorySchema>;

export function nextAssetHistory(previous: AssetHistory | undefined, current: string[], cached: string[], clients: string[]): AssetHistory {
  const live = new Set(clients);
  const expected = new Set(current);
  const documents: AssetHistory['documents'] = [];
  // Script-only registries have no ownership data for cached fonts or binary dependencies.
  const missing = previous?.current.every(isBuildAsset) ? cached.filter(isDependency) : [];
  const retain = (ids: string[], paths: string[]) => {
    const owners = ids.filter(id => live.delete(id));
    if (!owners.length) return;
    if (missing.length && paths.every(isBuildAsset)) paths = paths.concat(missing);
    if (paths.some(path => !expected.has(path))) documents.push({ clients: owners, paths });
  };
  for (const group of previous?.documents ?? []) retain(group.clients, group.paths);
  // Recover open tabs from Workbox when the registry is missing.
  retain([...live], previous?.current ?? cached);
  return { current, documents };
}
