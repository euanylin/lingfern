import { useState } from 'react';

export type TextKey<T> = { [K in keyof T]-?: T[K] extends string ? K : never }[keyof T] & string;

// A language change can happen while an operation is in flight.
export function useMessageKey<T extends object>(labels: T) {
  const [key, setKey] = useState<TextKey<T> | ''>('');
  const text = key && labels[key];
  return [typeof text === 'string' ? text : '', setKey] as const;
}
