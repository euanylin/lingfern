export type UpdateCandidate = { registration: ServiceWorkerRegistration; worker: ServiceWorker };
type CheckResult = UpdateCandidate | 'current' | 'offline' | 'unavailable';
type CheckProgress = 'delayed' | 'preparing';

const discoveryDeadline = 60_000, installationDeadline = 120_000, slowResponse = 15_000;

// Ignore late results from uncancellable browser operations.
export async function withDeadline<T>(signal: AbortSignal, duration: number,
  run: (signal: AbortSignal, extend: (ms: number) => void) => Promise<T>,
): Promise<T> {
  signal.throwIfAborted();
  const operation = new AbortController();
  const cancel = () => operation.abort(signal.reason);
  signal.addEventListener('abort', cancel, { once: true });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const extend = (ms: number) => {
    clearTimeout(timer);
    timer = setTimeout(() => operation.abort(new DOMException('UPDATE_TIMEOUT', 'TimeoutError')), ms);
  };
  const stopped = new Promise<never>((_, reject) => {
    operation.signal.addEventListener('abort', () => reject(operation.signal.reason), { once: true });
  });
  extend(duration);
  try { return await Promise.race([stopped, run(operation.signal, extend)]); }
  finally { clearTimeout(timer); signal.removeEventListener('abort', cancel); operation.abort(); }
}

function observeRegistration(registration: ServiceWorkerRegistration, changed: () => void) {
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

export function observeAppUpdate(container: ServiceWorkerContainer, registration: ServiceWorkerRegistration,
  documentController: ServiceWorker | null, publish: (candidate: UpdateCandidate | null) => void,
) {
  const refresh = () => {
    // A first install claims the initial page without requiring a refresh.
    documentController ??= container.controller;
    const { active, waiting } = registration;
    const changedController = active && active.state !== 'redundant' && documentController && active !== documentController &&
      (active === container.controller || active.state === 'activating');
    const worker = active && waiting && waiting.state !== 'redundant' ? waiting : changedController ? active : null;
    publish(worker ? { registration, worker } : null);
  };
  const observer = observeRegistration(registration, refresh);
  container.addEventListener('controllerchange', refresh);
  observer.observe();
  return () => { observer.stop(); container.removeEventListener('controllerchange', refresh); };
}

export function checkServiceWorkerUpdate(container: ServiceWorkerContainer, signal: AbortSignal,
  options: {
    progress: (phase: CheckProgress) => void;
    online: () => boolean;
    register?: () => Promise<ServiceWorkerRegistration>;
    onRegistration?: (registration: ServiceWorkerRegistration) => void;
  },
): Promise<CheckResult> {
  return withDeadline<CheckResult>(signal, discoveryDeadline, async (operation, extend) => {
    const slow = setTimeout(() => options.progress('delayed'), slowResponse);
    operation.addEventListener('abort', () => clearTimeout(slow), { once: true });
    let registration = await container.getRegistration('/');
    operation.throwIfAborted();
    const fresh = !registration;
    if (!registration) {
      if (!options.online()) return 'offline';
      if (!options.register) return 'unavailable';
      registration = await options.register();
      operation.throwIfAborted();
    }
    options.onRegistration?.(registration);
    operation.throwIfAborted();
    const reg = registration;
    if (reg.active && reg.waiting && reg.waiting.state !== 'redundant') return { registration: reg, worker: reg.waiting };
    const firstInstall = !reg.active || (reg.active.state === 'activating' &&
      (!container.controller || reg.active === container.controller));
    if (!reg.installing && !reg.waiting && reg.active?.state !== 'activating') {
      if (fresh && reg.active) return 'current';
      if (!options.online()) return 'offline';
    }
    return new Promise<CheckResult>((resolve, reject) => {
      let installing: ServiceWorker | null = null;
      const observer = observeRegistration(reg, () => {
        const next = reg.installing ?? reg.waiting ?? (reg.active?.state === 'activating' ? reg.active : null);
        if (next && next !== installing) {
          if (!installing) {
            clearTimeout(slow); extend(installationDeadline); options.progress('preparing');
          }
          installing = next;
        }
        if (reg.waiting && !firstInstall && reg.waiting.state !== 'redundant') resolve({ registration: reg, worker: reg.waiting });
        else if (installing?.state === 'activated') resolve(firstInstall ? 'current' : { registration: reg, worker: installing });
        else if (installing?.state === 'redundant') reject(new Error('UPDATE_INSTALL_FAILED'));
      });
      operation.addEventListener('abort', observer.stop, { once: true });
      observer.observe();
      if (!installing && !fresh) {
        void reg.update().then(() => {
          if (operation.aborted) return;
          observer.observe();
          if (!installing) resolve('current');
        }, reject);
      }
    });
  });
}

export function activateWaitingUpdate(container: ServiceWorkerContainer, { registration, worker }: UpdateCandidate,
  signal: AbortSignal, whenIdle: (activate: () => void) => Promise<boolean>,
): Promise<boolean> {
  return withDeadline(signal, 15_000, operation => new Promise<boolean>((resolve, reject) => {
    let permitted = false;
    let changed: (() => void) | undefined;
    void whenIdle(() => {
      operation.throwIfAborted();
      const previous = registration.active;
      if (worker.state === 'redundant' || (registration.waiting !== worker && previous !== worker)) {
        reject(new Error('UPDATE_REPLACED'));
        return;
      }
      changed = () => {
        const { active, waiting } = registration;
        // Control can switch before activation finishes, and waiting can clear before active changes.
        const replaced = active !== worker && ((waiting && waiting !== worker) || (active && active !== previous));
        if (worker.state === 'redundant' || replaced) reject(new Error('UPDATE_REPLACED'));
        else if (permitted && worker.state === 'activated' && active === worker && container.controller === worker) resolve(true);
      };
      container.addEventListener('message', event => {
        if (event.source === worker && event.data?.type === 'UPDATE_UNAVAILABLE') reject(new Error('UPDATE_UNAVAILABLE'));
      }, { signal: operation });
      container.addEventListener('controllerchange', changed, { signal: operation });
      worker.addEventListener('statechange', changed, { signal: operation });
      // Reconcile missed notifications only while this confirmation is pending.
      const poll = setInterval(changed, 250);
      operation.addEventListener('abort', () => clearInterval(poll), { once: true });
      if (container.controller !== worker && registration.waiting === worker) {
        worker.postMessage({ type: 'SKIP_WAITING', deferReload: true });
      }
      changed();
    }).then(allowed => {
      if (!allowed) return resolve(false);
      permitted = true;
      changed?.();
    }, reject);
  }));
}

// Another tab may have activated the worker. Confirm the cached entry on
// this tab's behalf only after its own saves and permission checks finish.
export async function prepareUpdateReload(worker: ServiceWorker, signal: AbortSignal) {
  return withDeadline<string | undefined>(signal, 12_000, operation => new Promise((resolve, reject) => {
    const { port1, port2 } = new MessageChannel();
    // A rollback to a worker predating UPDATE_RELOAD must remain possible.
    // It can reload normally but cannot certify success.
    const legacy = setTimeout(() => resolve(undefined), 1500);
    operation.addEventListener('abort', () => { clearTimeout(legacy); port1.close(); }, { once: true });
    port1.onmessage = ({ data }) => {
      clearTimeout(legacy);
      if (data === 'checking') return;
      if (typeof data === 'string' && /^[a-f0-9]{64}$/.test(data)) resolve(data);
      else reject(new Error('UPDATE_UNAVAILABLE'));
    };
    worker.postMessage({ type: 'UPDATE_RELOAD' }, [port2]);
  }));
}

const reloadKey = 'lingfern-update-reload';
export function reloadForUpdate(revision: string | undefined, signal: AbortSignal) {
  if (revision) window.addEventListener('pagehide', () => {
    try { sessionStorage.setItem(reloadKey, JSON.stringify({ revision, time: Date.now() })); }
    catch { /* The worker can also identify the outgoing client directly. */ }
  }, { once: true, signal });
  window.location.reload();
}

export function restoreUpdateReload() {
  const root = document.documentElement;
  try {
    const saved = sessionStorage.getItem(reloadKey);
    if (!saved) return;
    sessionStorage.removeItem(reloadKey);
    const { revision, time } = JSON.parse(saved);
    const age = Date.now() - time;
    if (root.dataset.workerShell && root.dataset.workerShell === revision && age >= 0 && age < 30_000 &&
      (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'reload') {
      root.dataset.updateReload = '';
    }
  } catch { /* A lost receipt must never prevent startup. */ }
}
