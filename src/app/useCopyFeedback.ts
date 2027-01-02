import { useEffect, useLayoutEffect, useRef, useState } from 'react';

type Result = 'copied' | 'failed';

export function useCopyFeedback(text: string, duration: Partial<Record<Result, number>> = {}) {
  const sequence = useRef(0);
  const [result, setResult] = useState<{ status: Result }>();
  const feedback = result?.status;
  const delay = feedback && duration[feedback];

  useLayoutEffect(() => {
    setResult(undefined);
    return () => { sequence.current++; };
  }, [text]);
  useEffect(() => {
    if (!delay) return;
    const timer = setTimeout(() => setResult(undefined), delay);
    return () => clearTimeout(timer);
  }, [delay, result]);

  function clear() {
    sequence.current++;
    setResult(undefined);
  }
  async function copy(current?: () => boolean) {
    const id = ++sequence.current;
    let status: Result;
    try {
      await navigator.clipboard.writeText(text);
      status = 'copied';
    } catch { status = 'failed'; }
    // Permission prompts can outlive the text or a newer copy.
    if (id !== sequence.current || current?.() === false) return;
    setResult({ status });
    return status;
  }
  return { feedback, copy, clear };
}
