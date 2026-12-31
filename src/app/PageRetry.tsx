import { useEffect, useRef, useState } from 'react';
import { retryPage } from './retryPage';

export function PageRetry({ children, className, modules }: { children: string; className?: string; modules?: readonly string[] }) {
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController>(null);
  useEffect(() => () => request.current?.abort(), []);

  async function retry() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    try { await retryPage(controller.signal, modules); }
    catch { /* Leave the original error and retry button in place. */ }
    finally {
      request.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return <button type="button" className={className} disabled={busy} aria-busy={busy} onClick={() => void retry()}>{children}</button>;
}
