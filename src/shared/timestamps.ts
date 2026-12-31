// Preserve fractional seconds beyond the precision of Date.parse.
export function compareTimestamps(a: string, b: string) {
  if (a.length !== b.length && a.slice(0, 19) === b.slice(0, 19)) {
    const width = Math.max(a.length, b.length) - 21;
    a = a.slice(20, -1).padEnd(width, '0');
    b = b.slice(20, -1).padEnd(width, '0');
  }
  return a < b ? -1 : a > b ? 1 : 0;
}
