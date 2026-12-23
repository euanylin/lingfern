import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { checkServiceWorkerUpdate, observeAppUpdate, type UpdateCandidate } from './serviceWorkerUpdate';

type CheckState = 'idle' | 'checking' | 'delayed' | 'preparing' | 'current' | 'offline' | 'unavailable' | 'failed';
function serviceWorkers(): ServiceWorkerContainer | undefined {
  try { return navigator.serviceWorker; } catch { return undefined; }
}
const register = (container: ServiceWorkerContainer) => container.register('/sw.js', { scope: '/' });

export function useAppUpdate(ready: boolean, error: boolean) {
  const [candidate, setCandidate] = useState<UpdateCandidate | null>(null);
  const [checkState, setCheckState] = useState<CheckState>('idle');
  const checking = useRef<AbortController | null>(null);
  const observe = useRef<((registration: ServiceWorkerRegistration) => void) | null>(null);
  const [applied, setApplied] = useState(() => !import.meta.env.SSR &&
    document.documentElement.hasAttribute('data-update-reload') &&
    (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'reload' &&
    serviceWorkers()?.controller?.state === 'activated');

  useLayoutEffect(() => {
    const clear = () => { delete document.documentElement.dataset.updateReload; };
    // Settings reveals its controls after the scroll anchor has been restored.
    if (error || !applied || ready && location.pathname !== '/settings') { clear(); return; }
    // Keep storage recovery and navigation accessible if startup stalls.
    const timer = setTimeout(clear, 1500);
    return () => clearTimeout(timer);
  }, [ready, error, applied]);
  useEffect(() => {
    if (!applied || !ready) return;
    const timer = setTimeout(() => setApplied(false), 4500);
    return () => clearTimeout(timer);
  }, [ready, applied]);

  useEffect(() => {
    let stop: (() => void) | undefined;
    let mounted = true;
    const container = serviceWorkers();
    if (import.meta.env.PROD && container) {
      const documentController = container.controller;
      let observed: ServiceWorkerRegistration | undefined;
      const attach = (registration: ServiceWorkerRegistration) => {
        if (!mounted || observed === registration) return;
        stop?.();
        observed = registration;
        stop = observeAppUpdate(container, registration, documentController, next => {
          setCandidate(previous => previous?.worker === next?.worker ? previous : next);
          if (next) { checking.current?.abort(); setCheckState('idle'); }
        });
      };
      observe.current = attach;
      // Surface an installed update even while registration waits for the network.
      void container.getRegistration('/').then(existing => {
        if (existing && !observed) attach(existing);
      }).catch(() => {});
      // A manual check can recover a failed initial registration.
      void register(container).then(attach).catch(() => {});
    }
    return () => { mounted = false; stop?.(); observe.current = null; checking.current?.abort(); };
  }, []);

  async function check() {
    if (checking.current && checkState !== 'delayed') return;
    checking.current?.abort();
    const operation = new AbortController();
    checking.current = operation;
    setApplied(false);
    setCheckState('checking');
    try {
      const container = serviceWorkers();
      if (!container) { setCheckState(navigator.onLine ? 'unavailable' : 'offline'); return; }
      const result = await checkServiceWorkerUpdate(container, operation.signal, {
        progress: setCheckState, online: () => navigator.onLine,
        register: import.meta.env.PROD ? () => register(container) : undefined, onRegistration: observe.current ?? undefined,
      });
      if (operation.signal.aborted) return;
      if (typeof result === 'string') setCheckState(result);
      else { setCandidate(result); setCheckState('idle'); }
    } catch (error) {
      if (operation.signal.aborted) return;
      if (!navigator.onLine) setCheckState('offline');
      else if (error instanceof DOMException && error.name === 'TimeoutError') setCheckState('delayed');
      else if (error instanceof DOMException && error.name === 'SecurityError') setCheckState('unavailable');
      else setCheckState('failed');
    } finally {
      if (checking.current === operation) checking.current = null;
    }
  }

  return { candidate, checkState, check, applied: applied && ready && !error && !candidate };
}
