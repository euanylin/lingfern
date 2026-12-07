import type { WritingCopy } from './copy';

export function WritingDiff({ before, after, t }: { before: string; after: string; t: WritingCopy }) {
  let start = 0;
  const shortest = Math.min(before.length, after.length);
  while (start < shortest && before[start] === after[start]) start++;
  let tail = 0;
  while (tail < shortest - start && before[before.length - 1 - tail] === after[after.length - 1 - tail]) tail++;
  const line = (text: string) => <pre dir="auto">{text.slice(0, start)}{start < text.length - tail && <mark>{text.slice(start, text.length - tail)}</mark>}{tail ? text.slice(-tail) : ''}</pre>;
  return <div className="writing-diff"><div><strong>{t.before}</strong>{line(before)}</div><div><strong>{t.after}</strong>{line(after)}</div></div>;
}
