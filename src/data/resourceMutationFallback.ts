import Dexie from 'dexie';
import { untilAborted } from '../shared/deadline';

// Keep cache operations separate from answer transactions.
function mutationDatabase() {
  const mutex = new Dexie('lingfern-resource-mutations');
  mutex.version(1).stores({ locks: 'name' });
  return mutex;
}

export async function catalogueCounter(name: string, now: number, signal: AbortSignal, mode: 'reserve' | 'read') {
  signal.throwIfAborted();
  const mutex = mutationDatabase();
  try {
    const locks = mutex.table<{ name: string; started: number }>('locks');
    if (mode === 'read') return (await locks.get(name))?.started ?? 0;
    return await mutex.transaction('rw', locks, async () => {
      const next = ((await locks.get(name))?.started ?? 0) + 1;
      const started = Number.isSafeInteger(next) ? Math.max(now, next) : now;
      signal.throwIfAborted();
      await locks.put({ name, started });
      return started;
    });
  } finally { mutex.close(); }
}

export async function mutateWithIndexedDB<T>(name: string, work: (assertActive: () => void) => Promise<T>, signal?: AbortSignal) {
  signal?.throwIfAborted();
  const mutex = mutationDatabase();
  try {
    return await mutex.transaction('rw', mutex.table('locks'), async transaction => {
      // A queued transaction does not own its stores until its first request runs.
      const acquire = () => mutex.table('locks').get(name);
      await (signal ? untilAborted(signal, acquire) : acquire());
      signal?.throwIfAborted();
      let abort!: () => void, failure: unknown;
      const aborted = new Promise<never>((_, reject) => { abort = () => reject(failure ?? (signal?.aborted ? signal.reason : new Error('RESOURCE_MUTATION_ABORTED'))); });
      transaction.on('abort', abort);
      try {
        const working = Dexie.ignoreTransaction(() => work(() => { if (!transaction.active) throw new Error('RESOURCE_MUTATION_ABORTED'); })).catch(error => { failure = error; throw error; });
        return await Promise.race([Dexie.waitFor(working, Infinity), aborted]);
      } finally { transaction.on('abort').unsubscribe(abort); }
    });
  } catch (error) {
    // Preserve Cache API errors across the IndexedDB fallback.
    if (error instanceof Error && 'inner' in error && error.inner instanceof DOMException) throw error.inner;
    throw error;
  } finally { mutex.close(); }
}
