export type ListeningRange = [start: number, end: number];
export const priorityHeader = 'X-Lingfern-First';
export const maxListeningBytes = 16 * 1024 * 1024;
export type ListeningFiles = Record<string, [start: number, end: number, size: number]>;
export type ListeningManifest = Record<string, { sha256: string; bytes: number; expanded: number } | undefined>;

// All ends are exclusive. The client already knows the exact archive length.
export function listeningRanges(value: string, size = maxListeningBytes) {
  if (!/^\d{1,8}-\d{1,8}(,\d{1,8}-\d{1,8})?$/.test(value) || size > maxListeningBytes) return;
  const first: ListeningRange[] = [], rest: ListeningRange[] = [];
  let offset = 0;
  for (const part of value.split(',')) {
    const [start, end] = part.split('-').map(Number);
    if (start < offset || end <= start || end > size) return;
    if (start > offset) rest.push([offset, start]);
    first.push([start, end]);
    offset = end;
  }
  if (offset < size) rest.push([offset, size]);
  return { first, rest };
}
