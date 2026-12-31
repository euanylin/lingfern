import { readFileSync } from 'node:fs';
import { inspectCommunityPack } from '../../src/data/communityPack';
import { catalogueCacheName, cataloguePath } from '../../src/shared/resourceCatalogue';

// Keep the stored snapshot independent of later in-memory catalogue changes.
export function withStoredCatalogue<T extends { open(name: string): Promise<unknown> }>(storage: T) {
  const saved = readFileSync('public/resources/catalogue.json', 'utf8');
  const catalogue = { match: async (path: string) => path === cataloguePath ? new Response(saved) : undefined };
  return { ...storage, open: async (name: string) => name === catalogueCacheName ? catalogue : storage.open(name) };
}

export async function installedPack(bytes: Uint8Array) {
  // Installed audio lives in Cache Storage, outside IndexedDB.
  const { id, hash, lessons, sources, dictionary, corpus, spoken } = await inspectCommunityPack(bytes);
  return { id, hash, lessons, sources, dictionary, ...(corpus && { corpus }), ...(spoken && { spoken }) };
}
