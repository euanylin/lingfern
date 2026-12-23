export type UpdateCandidate = { registration: ServiceWorkerRegistration; worker: ServiceWorker };
type CheckResult = UpdateCandidate | 'current' | 'offline' | 'unavailable';
type CheckProgress = 'delayed' | 'preparing';

const discoveryDeadline = 60_000, installationDeadline = 120_000, slowResponse = 15_000;

// Ignore late results from uncancellable browser operations.
async function withDeadline<T>(signal: AbortSignal, duration: number,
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
  let worker: ServiceWorker | null = null;
  const observe = () => {
    const next = registration.installing ?? registration.waiting ?? registration.active;
    if (next !== worker) {
      worker?.removeEventListener('statechange', observe);
      worker = next;
      worker?.addEventListener('statechange', observe);
    }
    changed();
  };
  registration.addEventListener('updatefound', observe);
  return { observe, stop() {
    registration.removeEventListener('updatefound', observe);
    worker?.removeEventListener('statechange', observe);
  } };
}

export function observeAppUpdate(container: ServiceWorkerContainer, registration: ServiceWorkerRegistration,
  documentController: ServiceWorker | null, publish: (candidate: UpdateCandidate | null) => void,
) {
  const refresh = () => {
    // A first install claims the initial page without requiring a refresh.
    documentController ??= container.controller;
    const { active, waiting } = registration;
    const changedController = active && documentController && active !== documentController &&
      (active === container.controller || active.state === 'activating');
    const worker = (active && waiting) || (changedController ? active : null);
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
    if (reg.active && reg.waiting) return { registration: reg, worker: reg.waiting };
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
        if (reg.waiting && !firstInstall) resolve({ registration: reg, worker: reg.waiting });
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
    void whenIdle(() => {
      operation.throwIfAborted();
      const previous = registration.active;
      if (worker.state === 'redundant' || (registration.waiting !== worker && previous !== worker)) {
        reject(new Error('UPDATE_REPLACED'));
        return;
      }
      const changed = () => {
        const { active, waiting } = registration;
        // Control can switch before activation finishes, and waiting can clear before active changes.
        const replaced = active !== worker && ((waiting && waiting !== worker) || (active && active !== previous));
        if (worker.state === 'redundant' || replaced) reject(new Error('UPDATE_REPLACED'));
        else if (worker.state === 'activated' && active === worker && container.controller === worker) resolve(true);
      };
      container.addEventListener('controllerchange', changed, { signal: operation });
      worker.addEventListener('statechange', changed, { signal: operation });
      // Reconcile missed notifications only while this confirmation is pending.
      const poll = setInterval(changed, 250);
      operation.addEventListener('abort', () => clearInterval(poll), { once: true });
      if (container.controller !== worker && registration.waiting === worker) {
        worker.postMessage({ type: 'SKIP_WAITING' });
      }
      changed();
    }).then(allowed => { if (!allowed) resolve(false); }, reject);
  }));
}
