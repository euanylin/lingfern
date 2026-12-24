// Ignore late results from uncancellable browser operations.
export async function withDeadline<T>(signal: AbortSignal, duration: number,
  run: (signal: AbortSignal, extend: (ms: number) => void) => Promise<T>,
  timeoutMessage = 'UPDATE_TIMEOUT',
): Promise<T> {
  signal.throwIfAborted();
  const operation = new AbortController();
  const cancel = () => operation.abort(signal.reason);
  signal.addEventListener('abort', cancel, { once: true });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const extend = (ms: number) => {
    clearTimeout(timer);
    timer = setTimeout(() => operation.abort(new DOMException(timeoutMessage, 'TimeoutError')), ms);
  };
  const stopped = new Promise<never>((_, reject) => {
    operation.signal.addEventListener('abort', () => reject(operation.signal.reason), { once: true });
  });
  extend(duration);
  try { return await Promise.race([stopped, run(operation.signal, extend)]); }
  finally { clearTimeout(timer); signal.removeEventListener('abort', cancel); operation.abort(); }
}

export function observeRegistration(registration: ServiceWorkerRegistration, changed: () => void) {
  const workers = new Set<ServiceWorker>();
  const observe = () => {
    // A later installation can overlap the waiting worker's activation.
    const next = [registration.installing, registration.waiting, registration.active];
    for (const worker of workers) if (!next.includes(worker)) {
      worker.removeEventListener('statechange', observe);
      workers.delete(worker);
    }
    for (const worker of next) if (worker && !workers.has(worker)) {
      worker.addEventListener('statechange', observe);
      workers.add(worker);
    }
    changed();
  };
  registration.addEventListener('updatefound', observe);
  return { observe, stop() {
    registration.removeEventListener('updatefound', observe);
    for (const worker of workers) worker.removeEventListener('statechange', observe);
    workers.clear();
  } };
}

// Discovery has its own deadline. Once installation starts, only actual
// progress by the current installer renews the inactivity timeout.
export const installationIdle = 120_000;

export function watchInstallProgress(container: ServiceWorkerContainer, registration: ServiceWorkerRegistration,
  signal: AbortSignal, extend: (ms: number) => void, progress?: (fraction: number) => void,
) {
  let worker: ServiceWorker | null = null, completed = 0;
  container.addEventListener('message', event => {
    const current = registration.installing;
    if (!current || event.source !== current || event.data?.type !== 'PRECACHE_PROGRESS') return;
    const { done, total } = event.data;
    if (!Number.isSafeInteger(done) || !Number.isSafeInteger(total) || done < 1 || done > total) return;
    if (worker === current && done <= completed) return;
    worker = current;
    completed = done;
    extend(installationIdle);
    progress?.(done / total);
  }, { signal });
}
