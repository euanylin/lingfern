// Ignore late results from uncancellable browser operations.
export async function untilAborted<T>(signal: AbortSignal, run: () => Promise<T>): Promise<T> {
  signal.throwIfAborted();
  let stop!: () => void;
  const stopped = new Promise<never>((_, reject) => {
    stop = () => reject(signal.reason);
    signal.addEventListener('abort', stop, { once: true });
  });
  try { return await Promise.race([stopped, run()]); }
  finally { signal.removeEventListener('abort', stop); }
}

// Some connections deliver a response even after cancellation.
export function fetchUntilAborted(input: RequestInfo | URL, signal: AbortSignal, init?: RequestInit) {
  return untilAborted(signal, async () => {
    const response = await fetch(input, { ...init, signal });
    if (signal.aborted) void response.body?.cancel().catch(() => {});
    return response;
  });
}

export async function withDeadline<T>(signal: AbortSignal, duration: number,
  run: (signal: AbortSignal, extend: (ms: number) => void) => Promise<T>,
  timeoutMessage = 'UPDATE_TIMEOUT',
): Promise<T> {
  signal.throwIfAborted();
  const operation = new AbortController();
  const cancel = () => operation.abort(signal.reason);
  signal.addEventListener('abort', cancel, { once: true });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const extend = (ms: number) => {
    if (operation.signal.aborted) return;
    clearTimeout(timer);
    timer = setTimeout(() => operation.abort(new DOMException(timeoutMessage, 'TimeoutError')), ms);
  };
  extend(duration);
  try { return await untilAborted(operation.signal, () => run(operation.signal, extend)); }
  finally { clearTimeout(timer); signal.removeEventListener('abort', cancel); operation.abort(); }
}
