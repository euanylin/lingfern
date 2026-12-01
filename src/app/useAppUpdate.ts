import { useEffect, useRef, useState } from 'react';
import { checkServiceWorkerUpdate, observeAppUpdate, type UpdateCandidate } from './serviceWorkerUpdate';

type CheckState = 'idle' | 'checking' | 'delayed' | 'preparing' | 'current' | 'offline' | 'unavailable' | 'failed';
function serviceWorkers(): ServiceWorkerContainer | undefined {
  try { return navigator.serviceWorker; } catch { return undefined; }
}
const register = (container: ServiceWorkerContainer) => container.register('/sw.js', { scope: '/' });

export function useAppUpdate() {
  const [candidate, setCandidate] = useState<UpdateCandidate | null>(null);
  const [checkState, setCheckState] = useState<CheckState>('idle');
  const checking = useRef<AbortController | null>(null);
  const observe = useRef<((registration: ServiceWorkerRegistration) => void) | null>(null);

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
      // A manual check can recover a failed initial registration.
      void register(container).then(attach).catch(async () => {
        if (!mounted || observed) return;
        const existing = await container.getRegistration('/').catch(() => undefined);
        if (existing && !observed) attach(existing);
      });
    }
    return () => { mounted = false; stop?.(); observe.current = null; checking.current?.abort(); };
  }, []);

  async function check() {
    if (checking.current && checkState !== 'delayed') return;
    checking.current?.abort();
    const operation = new AbortController();
    checking.current = operation;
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

  return { candidate, checkState, check };
}
