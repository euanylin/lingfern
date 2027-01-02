import { openTabChannel, type TabChannel } from './tabChannel';

export async function removeResources<T>(items: readonly T[], remove: (item: T) => Promise<void>) {
  try {
    for (let offset = 0; offset < items.length; offset += 4) {
      const results = await Promise.allSettled(items.slice(offset, offset + 4).map(remove));
      const failure = results.find(result => result.status === 'rejected');
      if (failure) throw failure.reason;
    }
  } finally { notifyResourceChange(); }
}

const event = 'lingfern-resources-installed';
const announce = () => window.dispatchEvent(new Event(event));
const name = 'lingfern-resources';
let channel: TabChannel, watchers = 0;
let stopWatching: (() => void) | undefined;

// A shared sender does not receive its own broadcast. Each tab scans once per change.
export function subscribeToResources(changed: () => void, followCatalogue: () => Promise<boolean>) {
  if (!watchers) {
    const receive = (catalogueOnly: boolean) => {
      void followCatalogue().catch(() => false).then(updated => {
        if (updated || !catalogueOnly) announce();
      });
    };
    channel = openTabChannel(name, ({ data }) => receive(data === 'catalogue'));
    const stored = (event: StorageEvent) => {
      if (event.key !== name || !event.newValue) return;
      const [sent, scope] = event.newValue.split(':');
      if (!channel || sent === 'fallback') receive(scope === 'catalogue');
    };
    // A peer can install or remove files without changing the catalogue.
    const resume = () => receive(false);
    window.addEventListener('storage', stored);
    if (!channel) window.addEventListener('focus', resume);
    stopWatching = () => {
      window.removeEventListener('storage', stored);
      window.removeEventListener('focus', resume);
      channel?.close(); channel = undefined;
    };
  }
  watchers++;
  window.addEventListener(event, changed);
  return () => {
    window.removeEventListener(event, changed);
    if (--watchers === 0) { stopWatching?.(); stopWatching = undefined; }
  };
}

export function notifyResourceChange(scope: 'all' | 'local' = 'all') {
  if (typeof window === 'undefined') return;
  announce();
  if (scope === 'all') broadcastResourceChange();
}
export function broadcastResourceChange(message: 'catalogue' | null = null) {
  if (typeof window === 'undefined') return;
  const sender = channel ?? openTabChannel(name);
  const sent = sender?.send(message);
  if (!channel) sender?.close();
  // A peer can lack BroadcastChannel even when this page can send.
  try { window.localStorage.setItem(name, [sent ? 'sent' : 'fallback', message, crypto.randomUUID()].join(':')); }
  catch { /* Storage and tab notifications can both be disabled. */ }
}
