import { readCachedCatalogue } from './data/catalogueReader';

async function readPaths() {
  const catalogue = await readCachedCatalogue();
  if (!catalogue) return;
  return new Map(catalogue.offline.groups.flatMap(group => group.files.map(file => [
    file.path, { id: group.id, version: group.version, bytes: file.bytes, sha256: file.sha256 },
  ] as const)));
}

let pending: ReturnType<typeof readPaths> | undefined;
export function invalidateResourcePaths() {
  pending = undefined;
}

export function workerResourcePaths() {
  if (pending) return pending;
  const current = readPaths().catch(() => undefined);
  pending = current;
  // Share concurrent reads, but a transient failure must not hide installed files.
  void current.then(paths => {
    if (!paths && pending === current) pending = undefined;
  });
  return current;
}
