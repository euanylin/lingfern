export { withDeadline } from '../shared/deadline';

export function serviceWorkers(): ServiceWorkerContainer | undefined {
  try { return navigator.serviceWorker; } catch { return undefined; }
}

// WebKit can keep reporting "activating" after a worker served a reload.
// Only trust the controller present when this document started.
const navigationWorker = (() => {
  try {
    const entry = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    if (entry?.workerStart) return navigator.serviceWorker?.controller;
  } catch { /* Navigation timing and worker access can be unavailable. */ }
})();

export function activating(worker: ServiceWorker | null) {
  return worker?.state === 'activating' && worker !== navigationWorker;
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
