import { readdir, readFile, lstat, mkdir, copyFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { hasBuildPath } from './build-paths.mjs';
import assert from 'node:assert/strict';
import { allowed, files, roots } from './release-paths.ts';

export { allowed };

// Every signature is ASCII. A one-byte view preserves matches even inside binary packs.
export function hasCredentialSignature(bytes) {
  return /(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{60,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|sk-proj-[A-Za-z0-9_-]{30,})/.test(bytes.toString('latin1'));
}
export async function inventory(base) {
  const entries = [];
  async function visit(name) {
    if (!allowed(name)) return;
    const info = await lstat(path.join(base, name));
    assert(!info.isSymbolicLink(), `Refusing symlink: ${name}`);
    if (info.isDirectory()) for (const child of (await readdir(path.join(base, name))).sort()) await visit(`${name}/${child}`);
    else {
      assert(info.isFile(), `Refusing nonfile: ${name}`);
      const bytes = await readFile(path.join(base, name));
      // Report the path without exposing the matched credential.
      assert(!hasCredentialSignature(bytes), `Credential signature: ${name}`);
      assert(!hasBuildPath(bytes), `Local build path: ${name}`);
      entries.push({ path: name, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') });
    }
  }
  for (const name of [...files, ...roots]) await visit(name);
  return entries.sort((a,b) => a.path.localeCompare(b.path, 'en'));
}
if (import.meta.main) {
  const target = process.argv[2];
  if (target === '--check') {
    const entries = await inventory(process.cwd());
    console.log(`Checked ${entries.length} public source files without copying them`);
    process.exit(0);
  }
  assert(target && path.isAbsolute(target), 'Provide a new absolute local export directory');
  const entries = await inventory(process.cwd());
  await mkdir(target); // Never overwrite an export or source directory.
  for (const entry of entries) {
    const to = path.join(target, entry.path);
    await mkdir(path.dirname(to), { recursive: true });
    await copyFile(entry.path, to);
    const digest = createHash('sha256').update(await readFile(to)).digest('hex');
    assert.equal(digest, entry.sha256, `Export differs from inventory: ${entry.path}`);
  }
  await writeFile(path.join(target,'release-files.json'),JSON.stringify({version:1,scope:'Source/build/portable tests only. Raw sources/private evidence excluded; run the separate source-evidence suite in its retained local environment. No upload or deployment.',files:entries},null,2)+'\n');
  console.log(`Verified ${entries.length} source files in ${target}`);
}
