import { startTransition, use, useEffect, useState, type ComponentType, type ReactNode } from 'react';

export function lazyPreview<P extends object>(load: () => Promise<{ default: ComponentType<P> }>, fallback: (props: P) => ReactNode) {
  let pending: Promise<ComponentType<P> | null> | undefined;
  const waiting = new Set<() => void>();
  const refresh = () => startTransition(() => { for (const retry of waiting) retry(); });
  const request = () => pending ??= load().then(module => {
    refresh();
    return module.default;
  }, () => null);

  return function Preview(props: P) {
    const [attempt, setAttempt] = useState(request);
    const View = use(attempt);
    useEffect(() => {
      if (View) return;
      // Keep the promise stable until Suspense commits the fallback.
      if (pending === attempt) pending = undefined;
      const retry = () => setAttempt(request());
      waiting.add(retry);
      window.addEventListener('online', refresh);
      return () => {
        waiting.delete(retry);
        if (!waiting.size) window.removeEventListener('online', refresh);
      };
    }, [attempt, View]);
    return View ? <View {...props}/> : fallback(props);
  };
}
