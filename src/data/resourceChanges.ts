export async function removeResources<T>(items: readonly T[], remove: (item: T) => Promise<void>) {
  try {
    for (let offset = 0; offset < items.length; offset += 4) {
      const results = await Promise.allSettled(items.slice(offset, offset + 4).map(remove));
      const failure = results.find(result => result.status === 'rejected');
      if (failure) throw failure.reason;
    }
  } finally { notifyResourceChange(); }
}

export function notifyResourceChange() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event('lingfern-resources-installed'));
  if (typeof BroadcastChannel !== 'undefined') {
    const channel = new BroadcastChannel('lingfern-resources');
    channel.postMessage(null); channel.close();
  }
}
