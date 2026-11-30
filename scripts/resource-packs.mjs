import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, rename, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { zipSync } from 'fflate';
import assert from 'node:assert/strict';

const publicRoot = process.env.LINGFERN_RESOURCE_PUBLIC_ROOT ?? 'public';
const catalogueRoot = process.env.LINGFERN_RESOURCE_CATALOGUE_ROOT ?? 'content';
const check = process.argv.includes('--check');
const catalogue = JSON.parse(await readFile(join(catalogueRoot, 'offline-resources.json'), 'utf8'));
const output = join(publicRoot, 'packs');
const cataloguePath = join(catalogueRoot, 'resource-packs.json');
const previousContent = await readFile(cataloguePath, 'utf8').catch(error => { if (error.code === 'ENOENT') return null; throw error; });
const previous = previousContent ? JSON.parse(previousContent).packs : [];
const retained = JSON.parse(await readFile(join(catalogueRoot, 'retained-resource-packs.json'), 'utf8').catch(error => { if (error.code === 'ENOENT') return '{"version":1,"packs":[]}'; throw error; }));
assert(retained.version === 1 && Array.isArray(retained.packs), 'Invalid retained resource catalogue');
const retainedPaths = new Set();
for (const pack of retained.packs) {
  assert(/^[a-z0-9-]+$/.test(pack.id) && /^[a-f0-9]{16}$/.test(pack.version) && pack.path === `/packs/${pack.id}-${pack.version}.zip` && /^[a-f0-9]{64}$/.test(pack.sha256) && Number.isSafeInteger(pack.bytes) && pack.bytes > 0 && pack.bytes <= 20 * 1024 * 1024 && !retainedPaths.has(pack.path), 'Invalid retained resource package');
  const bytes = await readFile(join(publicRoot, pack.path));
  assert(bytes.length === pack.bytes && createHash('sha256').update(bytes).digest('hex') === pack.sha256, `Retained resource package changed: ${pack.path}`);
  retainedPaths.add(pack.path);
}
// Large models install from individually verified assets.
const groups = catalogue.groups.filter(group => group.id !== 'tree-stanza' && group.id !== 'tree-hol-ccg');
const packPath = group => `/packs/${group.id}-${group.version}.zip`;
const obsolete = [];
if (!check) {
  const paths = new Set(groups.map(packPath));
  for (const pack of previous) {
    if (paths.has(pack.path)) continue;
    if (!/^\/packs\/[a-z0-9-]+\.zip$/.test(pack.path)) throw new Error('Invalid previous resource package path');
    const file = join(publicRoot, pack.path);
    const bytes = await readFile(file).catch(error => { if (error.code === 'ENOENT') return null; throw error; });
    if (!bytes) continue;
    if (createHash('sha256').update(bytes).digest('hex') !== pack.sha256) throw new Error(`Previous resource package changed: ${pack.path}`);
    if (!retainedPaths.has(pack.path)) obsolete.push(file);
  }
  await mkdir(output, { recursive: true });
}
const packs = [];
for (const group of groups) {
  const manifest = { format: 'lingfern-public-resources', version: 1, groupId: group.id, groupVersion: group.version, files: group.files };
  // Preserve published 08:00 ZIP wall-time fields in every timezone.
  const mtime = new Date(1980, 0, 1, 8);
  const entries = { 'manifest.json': [new TextEncoder().encode(JSON.stringify(manifest)), { mtime }] };
  for (const file of group.files) entries[file.path.slice(1)] = [await readFile(join(publicRoot, file.path)), { mtime }];
  const zip = zipSync(entries, { level: 6 });
  if (zip.length > 20 * 1024 * 1024) throw new Error(`Package exceeds 20 MiB: ${group.id}`);
  const path = packPath(group);
  const pathname = join(publicRoot, path);
  const sha256 = createHash('sha256').update(zip).digest('hex');
  packs.push({ id: group.id, version: group.version, path, bytes: zip.length, sha256 });
  const existing = await readFile(pathname).catch(error => { if (error.code === 'ENOENT') return null; throw error; });
  if (!existing || !Buffer.from(zip).equals(existing)) {
    if (check) throw new Error(`Resource package is stale: ${pathname}`);
    await writeFile(pathname, zip);
  }
  console.log(`${group.id}: ${zip.length} bytes, SHA-256 ${sha256}`);
}
const content = JSON.stringify({ version: 1, packs }, null, 2) + '\n';
if (check) {
  if (await readFile(cataloguePath, 'utf8').catch(() => '') !== content) throw new Error('Resource package catalogue is stale');
} else {
  await writeFile(cataloguePath + '.tmp', content);
  await rename(cataloguePath + '.tmp', cataloguePath);
  // Keep the previous catalogue usable until the new one is committed.
  for (const file of obsolete) await unlink(file);
}
