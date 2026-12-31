import { consumeResource } from '../data/resourceBytes';
import { withDeadline } from '../shared/deadline';

export async function retryPage(signal: AbortSignal, extraModules: readonly string[] = []) {
  if (signal.aborted) throw signal.reason ?? new DOMException('Cancelled', 'AbortError');
  const current = location.href;
  const modules = new Set<string>();
  const links = document.querySelectorAll<HTMLLinkElement>('link[rel="modulepreload"]');
  for (const href of [...Array.from(links, link => link.href), ...extraModules]) {
    try {
      const url = new URL(href, current);
      if (['https:', 'http:'].includes(url.protocol) && url.origin === location.origin && /^\/assets\/[\w.~-]+\.js$/.test(url.pathname) && !url.search && !url.hash) modules.add(url.href);
    } catch { /* Ignore malformed links outside the build's public module list. */ }
  }
  await withDeadline(signal, 10_000, async operation => {
    await Promise.all([...modules].map(async url => {
      // Reload replaces WebKit's cached preload failure; no-store leaves it poisoned.
      const response = await fetch(url, { cache: 'reload', credentials: 'omit', redirect: 'error', signal: operation });
      // Missing old hashes need fresh HTML instead of a successful old-asset fetch.
      if (operation.aborted || response.status === 404 || response.status === 410) {
        void response.body?.cancel().catch(() => {});
        return;
      }
      if (!response.ok || !/^(?:text|application)\/(?:javascript|ecmascript)(?:;|$)/i.test(response.headers.get('Content-Type') ?? '')) {
        void response.body?.cancel().catch(() => {});
        throw new Error('MODULE_RETRY_FAILED');
      }
      if (response.body) await consumeResource(response.body, operation);
    }));
  }, 'Module retry timed out');
  signal.throwIfAborted();
  if (location.href === current) location.reload();
}
