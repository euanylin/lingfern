import { activating, installationIdle, observeRegistration, watchInstallProgress, withDeadline } from './workerLifecycle';

export type PreparationProgress = (fraction?: number) => void;

export async function prepareDownload(signal: AbortSignal, report?: PreparationProgress) {
  try { await waitForOfflineWorker(signal, report); }
  finally { report?.(); }
}

export async function waitForOfflineWorker(signal?: AbortSignal, progress?: (fraction: number) => void) {
  signal?.throwIfAborted();
  const container = navigator.serviceWorker;
  if (!container) throw new Error('UNSUPPORTED');
  return withDeadline(signal ?? new AbortController().signal, 60_000, async (operation, extend) => {
    let registration = await container.getRegistration?.('/');
    operation.throwIfAborted();
    // Only an explicit download can start a worker from the standalone reader.
    // A new attempt can also recover a previously failed first installation.
    if (!registration && import.meta.env.PROD) {
      registration = await container.register('/sw.js', { scope: '/' });
      operation.throwIfAborted();
    }
    if (registration && (!registration.active || activating(registration.active))) {
      const reg = registration;
      extend(installationIdle);
      watchInstallProgress(container, reg, operation, extend, progress);
      await new Promise<void>((resolve, reject) => {
        let installing: ServiceWorker | null = null;
        const observer = observeRegistration(reg, () => {
          if (reg.active?.state === 'activated') return resolve();
          installing = reg.installing ?? reg.waiting ?? reg.active ?? installing;
          if (installing?.state === 'redundant') reject(new Error('WORKER_INSTALL_FAILED'));
        });
        operation.addEventListener('abort', observer.stop, { once: true });
        observer.observe();
      });
      operation.throwIfAborted();
    }
    const ready = await container.ready;
    operation.throwIfAborted();
    if (!ready.active || ready.active.state === 'redundant') throw new Error('UNSUPPORTED');
  }, 'WORKER_START_TIMEOUT');
}
