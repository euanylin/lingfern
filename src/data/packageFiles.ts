const stageId = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

// Call only under the download lock for this prefix. A completion marker,
// another edition's file or any unknown entry protects the entire cache.
export async function* abandonedStages(names: string[], prefix: string, files: readonly ({ path: string } | { url: string })[], signal?: AbortSignal) {
  const candidates = names.filter(name => name.startsWith(prefix) && stageId.test(name.slice(prefix.length)));
  if (!candidates.length) return;
  const urls = new Set(files.map(file => new URL('path' in file ? file.path : file.url, location.origin).href));
  for (const name of candidates) {
    signal?.throwIfAborted();
    if (!await caches.has(name)) continue;
    const entries = await (await caches.open(name)).keys();
    if (entries.some(entry => !urls.has(entry.url))) continue;
    signal?.throwIfAborted();
    yield name;
  }
}

// Drain started operations before releasing a cache lock or cleaning up a failed install.
export async function forPackageFiles<T>(items: readonly T[], work: (item: T) => Promise<void>, signal?: AbortSignal) {
  let cursor = 0, failure: { reason: unknown } | undefined;
  async function run() {
    while (!failure && cursor < items.length) {
      try {
        signal?.throwIfAborted();
        await work(items[cursor++]);
      } catch (reason) { failure ??= { reason }; }
    }
  }
  await Promise.all(Array.from({ length: Math.min(4, items.length) }, run));
  if (failure) throw failure.reason;
  signal?.throwIfAborted();
}
