import { referenceJson } from '../shared/referenceJson';
import { useEffect, useState } from 'react';

// A request can fail just after the connection returns. Retry once per reconnect.
export function readWithReconnect<T>(read: (retry: boolean) => Promise<T>, ready: (value: T) => void, failed?: () => void) {
  let active = true, waiting = false, reconnected = false;
  const reconnect = () => {
    if (waiting) start(true);
    else reconnected = true;
  };
  const stop = () => {
    active = false;
    window.removeEventListener('online', reconnect);
  };
  function start(retry: boolean) {
    waiting = reconnected = false;
    void read(retry).then(value => {
      if (!active) return;
      stop();
      ready(value);
    }, () => {
      if (!active) return;
      if (reconnected) return start(true);
      waiting = true;
      failed?.();
    });
  }
  window.addEventListener('online', reconnect);
  start(false);
  return stop;
}

// Coalesce a fast restore, then expose the controls if the reference request is slow.
export function useBriefReferenceWait(pending: boolean) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!pending) { setSlow(false); return; }
    const timer = setTimeout(() => setSlow(true), 120);
    return () => clearTimeout(timer);
  }, [pending]);
  return pending && !slow;
}

export function useReferenceData<T>(url: string, schema: { parse: (input: unknown) => T }, initial: unknown) {
  const [data, setData] = useState(() => initial === undefined ? undefined : schema.parse(initial));
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (initial !== undefined) return;
    const controller = new AbortController();
    const stop = readWithReconnect(async retry => {
      if (retry) setFailed(false);
      return schema.parse(await referenceJson(url, 'REFERENCE_UNAVAILABLE', {
        signal: controller.signal, cache: retry || attempt ? 'reload' : 'default',
      }));
    }, setData, () => setFailed(true));
    return () => { stop(); controller.abort(); };
  }, [url, schema, initial, attempt]);
  function retry() {
    setFailed(false);
    setAttempt(previous => previous + 1);
  }
  return { data, failed, retry };
}
