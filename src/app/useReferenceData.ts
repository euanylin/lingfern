import { useEffect, useState } from 'react';

export function useReferenceData<T>(url: string, schema: { parse: (input: unknown) => T }, initial: unknown) {
  const [data, setData] = useState(() => initial === undefined ? undefined : schema.parse(initial));
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (initial !== undefined) return;
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) throw new Error('REFERENCE_UNAVAILABLE');
        const result = schema.parse(await response.json());
        if (!controller.signal.aborted) setData(result);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    void load();
    return () => controller.abort();
  }, [url, schema, initial, attempt]);
  function retry() {
    setFailed(false);
    setAttempt(previous => previous + 1);
  }
  return { data, failed, retry };
}
