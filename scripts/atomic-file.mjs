import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// Keep the temporary file on the same volume and remove only our own file.
export async function writeAtomic(path, bytes, createOnly = false) {
  const target = path instanceof URL ? fileURLToPath(path) : path;
  const temp = target + '.' + randomUUID() + '.tmp';
  const file = await fs.open(temp, 'wx');
  let moved = false;
  try {
    try { await file.writeFile(bytes); }
    finally { await file.close(); }
    if (createOnly) await fs.link(temp, target);
    else {
      await fs.rename(temp, target);
      moved = true;
    }
  } finally {
    if (!moved) await fs.rm(temp, { force: true });
  }
}
