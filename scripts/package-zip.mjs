import { zipSync } from 'fflate';

export function zipPackage(files) {
  // ZIP stores local calendar fields. Preserve the published 08:00 timestamp in every timezone.
  return zipSync(files, { level: 6, mtime: new Date(1980, 0, 1, 8) });
}
