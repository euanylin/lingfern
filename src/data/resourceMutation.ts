export async function mutateResourceCache<T>(name: string, work: (assertActive: () => void) => Promise<T>, signal?: AbortSignal) {
  signal?.throwIfAborted();
  if (typeof navigator !== 'undefined' && navigator.locks) return navigator.locks.request(name, { signal }, () => work(() => {}));
  const { mutateWithIndexedDB } = await import('./resourceMutationFallback');
  return mutateWithIndexedDB(name, work, signal);
}
