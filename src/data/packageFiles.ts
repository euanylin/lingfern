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
