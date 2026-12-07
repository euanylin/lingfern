// Only immutable Vite chunks can outlive the document that installed them.
export const isBuildAsset = (path: string) => /^\/assets\/[\w.~-]+-[\w-]{8}\.(?:m?js|css)$/.test(path);

type DocumentAssets = { clients: string[]; paths: string[] };
export type AssetHistory = { current: string[]; documents: DocumentAssets[] };

export function nextAssetHistory(previous: AssetHistory | undefined, current: string[], cached: string[], clients: string[]): AssetHistory {
  const live = new Set(clients);
  const expected = new Set(current);
  const documents: DocumentAssets[] = [];
  const retain = (ids: string[], paths: string[]) => {
    const owners = ids.filter(id => live.delete(id));
    if (owners.length && paths.some(path => !expected.has(path))) documents.push({ clients: owners, paths });
  };
  for (const group of previous?.documents ?? []) retain(group.clients, group.paths);
  // The first upgrade from a single-script Worker has only its Workbox cache.
  retain([...live], previous?.current ?? cached);
  return { current, documents };
}
