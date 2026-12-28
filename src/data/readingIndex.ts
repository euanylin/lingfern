import type { ReadingFile, ReadingManifest } from '../shared/readingDraw';
import { previousOfflineCaches, readingFiles, type ResourceCatalogue } from '../shared/resourceCatalogue';
import type { Preferences } from '../shared/preferences';
import { loadRuntimeResources } from './runtimeResources';
import { offlineCacheName, offlineGroupReady } from './offline';

// A running tab and the resource catalogue may belong to different releases.
export function sameReadingFiles(catalogue: ResourceCatalogue, expected: ReadingFile[]) {
  const files = readingFiles(catalogue);
  return files.length === expected.length && files.every(({ path, bytes, sha256 }, i) =>
    path === expected[i].path && bytes === expected[i].bytes && sha256 === expected[i].sha256);
}

// Only project complete groups. A damaged or retained group may still serve
// individual verified files through the worker, so leave that case to the full resolver.
export async function offlineReadingFiles(files: readonly ReadingFile[], paths = new Map<string, string[]>()) {
  if (typeof caches === 'undefined' || typeof navigator === 'undefined' || !navigator.serviceWorker?.controller) return;
  const { offline } = await loadRuntimeResources();
  const groups = offline.groups.filter(group => group.id === 'corpus' || group.id === 'corpus-open-reading');
  const checks = await Promise.all(groups.map(offlineGroupReady));
  const names = checks.every(Boolean) ? [] : await caches.keys();
  for (const [i, group] of groups.entries()) {
    if (checks[i]) {
      const names = [offlineCacheName(group)];
      for (const file of group.files) paths.set(file.path, names);
    } else if (names.includes(offlineCacheName(group)) || !(await previousOfflineCaches(group, names).next()).done) return;
  }
  return new Set(files.flatMap((file, i) => paths.has(file.path) ? [i] : []));
}

export async function readingIndex() {
  const [{ default: index }, catalogue] = await Promise.all([import('virtual:reading-materials'), loadRuntimeResources()]);
  if (!sameReadingFiles(catalogue, index.files)) return;
  return index;
}

// Older caches may lack the optional draw module or its metadata. Keep integrity
// failures distinct from unavailability so bad bytes cannot silently change a draw.
export async function withReadingDraw<T>(resolve: (manifest: ReadingManifest, draw: typeof import('./readingDraw')) => Promise<T>) {
  const modules = await Promise.all([import('virtual:reading-draw'), import('./readingDraw')]).catch(() => undefined);
  if (!modules) return;
  const [{ default: manifest }, draw] = modules;
  if (!manifest) return;
  try {
    return await resolve(manifest, draw);
  } catch (error) {
    if (error instanceof TypeError || error instanceof Error && error.message === 'MISSING_CORPUS') return;
    throw error;
  }
}

export async function selectedReadingFiles(materials: readonly string[], point?: Preferences['reading']) {
  if (!materials.length && point !== 'A1' && point !== 'A2') return;
  const index = await readingIndex().catch(() => undefined);
  if (!index) return;
  const wanted = new Set(materials), paths = new Set<string>();
  for (const [id, , , file, , a1, a2] of index.rows) {
    // Beginner practice accepts only passages explicitly reviewed for this starting point.
    if (materials.length ? wanted.delete(id) : point === 'A1' ? a1 : a2) paths.add(index.files[file].path);
  }
  // Imported, unavailable and legacy sources still need the complete resolver.
  if (!wanted.size && paths.size) return paths;
}
