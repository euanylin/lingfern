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
let channel: BroadcastChannel | undefined, watchers = 0;

// A shared sender does not receive its own broadcast. Each tab scans once per change.
export function watchResourceChanges(changed: () => void) {
  if (!channel && typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel('lingfern-resources');
    channel.onmessage = announce;
  }
  watchers++;
  window.addEventListener(event, changed);
  return () => {
    window.removeEventListener(event, changed);
    if (--watchers === 0) { channel?.close(); channel = undefined; }
  };
}

export function notifyResourceChange() {
  if (typeof window === 'undefined') return;
  announce();
  if (channel) channel.postMessage(null);
  else if (typeof BroadcastChannel !== 'undefined') {
    const sender = new BroadcastChannel('lingfern-resources');
    sender.postMessage(null); sender.close();
  }
}
