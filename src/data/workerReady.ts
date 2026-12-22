export async function waitForOfflineWorker(signal?: AbortSignal) {
  signal?.throwIfAborted();
  if (!('serviceWorker' in navigator)) throw new Error('UNSUPPORTED');
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let abort: (() => void) | undefined;
  try {
    const registration = await Promise.race([navigator.serviceWorker.ready, new Promise<never>((_, reject) => {
      // A first install validates and caches the offline application before activation.
      timeout = setTimeout(() => reject(new Error('WORKER_START_TIMEOUT')), 60_000);
      abort = () => reject(signal?.reason);
      signal?.addEventListener('abort', abort, { once: true });
    })]);
    signal?.throwIfAborted();
    if (!registration.active) throw new Error('UNSUPPORTED');
  } finally { clearTimeout(timeout); if (abort) signal?.removeEventListener('abort', abort); }
}
