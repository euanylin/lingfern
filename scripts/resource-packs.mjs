import { createHash } from 'node:crypto';
import { lstat, mkdir, readFile, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { zipPackage } from './package-zip.mjs';
import { writeAtomic } from './topic-packs.mjs';
import assert from 'node:assert/strict';
import { resourceCatalogueSchema, resourcePackLimits } from '../src/shared/resourceCatalogue.ts';

const publicRoot = process.env.LINGFERN_RESOURCE_PUBLIC_ROOT ?? 'public';
const catalogueRoot = process.env.LINGFERN_RESOURCE_CATALOGUE_ROOT ?? 'content';
const check = process.argv.includes('--check');
const catalogue = JSON.parse(await readFile(join(catalogueRoot, 'offline-resources.json'), 'utf8'));
const emptyPacks = { version: 1, packs: [] };
resourceCatalogueSchema.parse({ version: 1, offline: catalogue, sources: emptyPacks, downloads: emptyPacks });
const output = join(publicRoot, 'packs');
const cataloguePath = join(catalogueRoot, 'resource-packs.json');
const pendingPath = cataloguePath + '.retiring.tmp';
async function optional(path) {
  const info = await lstat(path).catch(error => { if (error.code === 'ENOENT') return null; throw error; });
  if (!info) return null;
  assert(info.isFile(), 'Unexpected resource package file: ' + path);
  return readFile(path);
}
const previousContent = (await optional(cataloguePath))?.toString('utf8') ?? null;
const receipt = await optional(pendingPath);
if (check && receipt) throw new Error('Pending resource package retirement');
const pending = receipt && JSON.parse(receipt);
if (receipt) {
  assert(pending?.version === 1 && typeof pending.before === 'string' && typeof pending.after === 'string' &&
    [pending.before, pending.after].includes(previousContent), 'Unrecognized resource retirement receipt');
}
const packPath = group => `/packs/${group.id}-${group.version}.zip`;
function recordedPacks(text) {
  if (text === null) return [];
  const recorded = resourceCatalogueSchema.shape.downloads.parse(JSON.parse(text));
  const paths = new Set();
  for (const pack of recorded.packs) {
    assert(pack.path === packPath(pack) && !paths.has(pack.path) && pack.bytes > 0, 'Invalid previous resource package');
    paths.add(pack.path);
  }
  return recorded.packs;
}
const previous = recordedPacks(previousContent);
const retiring = pending ? recordedPacks(pending.before) : previous;
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const retained = JSON.parse(await readFile(join(catalogueRoot, 'retained-resource-packs.json'), 'utf8').catch(error => { if (error.code === 'ENOENT') return '{"version":1,"packs":[]}'; throw error; }));
assert(retained.version === 1 && Array.isArray(retained.packs), 'Invalid retained resource catalogue');
const retainedPaths = new Set();
for (const pack of retained.packs) {
  assert(/^[a-z0-9-]+$/.test(pack.id) && /^[a-f0-9]{16}$/.test(pack.version) && pack.path === `/packs/${pack.id}-${pack.version}.zip` && /^[a-f0-9]{64}$/.test(pack.sha256) && Number.isSafeInteger(pack.bytes) && pack.bytes > 0 && pack.bytes <= resourcePackLimits.maxCompressed && !retainedPaths.has(pack.path), 'Invalid retained resource package');
  const bytes = await readFile(join(publicRoot, pack.path));
  assert(bytes.length === pack.bytes && sha(bytes) === pack.sha256, `Retained resource package changed: ${pack.path}`);
  retainedPaths.add(pack.path);
}
// Large models install from individually verified assets.
const groups = catalogue.groups.filter(group => !['tree-dependency', 'tree-stanza', 'tree-aj-bert', 'tree-hol-ccg'].includes(group.id));
const manifests = new Map();
for (const group of groups) {
  assert(group.files.length + 1 <= resourcePackLimits.maxFiles, `Package exceeds entry count limit: ${group.id}`);
  const manifest = { format: 'lingfern-public-resources', version: 1, groupId: group.id, groupVersion: group.version, files: group.files };
  const bytes = new TextEncoder().encode(JSON.stringify(manifest));
  assert(group.bytes + bytes.length <= resourcePackLimits.maxExpanded, `Package exceeds expanded size limit: ${group.id}`);
  manifests.set(group.id, bytes);
}
async function verifiedArchive(pack) {
  const bytes = await optional(join(publicRoot, pack.path));
  if (!bytes) return false;
  if (bytes.length !== pack.bytes || sha(bytes) !== pack.sha256) throw new Error(`Previous resource package changed: ${pack.path}`);
  return true;
}
const obsolete = [];
if (!check) {
  const paths = new Set(groups.map(packPath));
  for (const pack of retiring) {
    if (!paths.has(pack.path) && !retainedPaths.has(pack.path) && await verifiedArchive(pack)) obsolete.push(pack);
  }
}
const packs = [];
const updates = [];
const published = [...previous, ...(pending ? retiring : []), ...retained.packs];
for (const group of groups) {
  const entries = { 'manifest.json': manifests.get(group.id) };
  for (const file of group.files) {
    const bytes = await readFile(join(publicRoot, file.path));
    assert(bytes.length === file.bytes && sha(bytes) === file.sha256, `Resource source changed: ${file.path}`);
    entries[file.path.slice(1)] = bytes;
  }
  const zip = zipPackage(entries);
  if (zip.length > resourcePackLimits.maxCompressed) throw new Error(`Package exceeds compressed size limit: ${group.id}`);
  const path = packPath(group);
  const pathname = join(publicRoot, path);
  const sha256 = sha(zip);
  assert(!published.some(pack => pack.path === path && pack.sha256 !== sha256), `Resource package version reused: ${path}`);
  packs.push({ id: group.id, version: group.version, path, bytes: zip.length, sha256 });
  const existing = await optional(pathname);
  if (!existing || !Buffer.from(zip).equals(existing)) {
    if (check) throw new Error(`Resource package is stale: ${pathname}`);
    if (existing && !previous.some(pack => pack.path === path)) throw new Error(`Resource package conflict: ${path}`);
    updates.push({ pathname, zip, existing });
  }
  console.log(`${group.id}: ${zip.length} bytes, SHA-256 ${sha256}`);
}
const downloads = { version: 1, packs };
resourceCatalogueSchema.parse({ version: 1, offline: catalogue, sources: emptyPacks, downloads });
const content = JSON.stringify(downloads, null, 2) + '\n';
if (check) {
  if (previousContent !== content) throw new Error('Resource package catalogue is stale');
} else {
  // A retry must reproduce the reviewed catalogue switch before retiring any files.
  if (pending) assert(pending.after === content, 'Different resource package update pending');
  await mkdir(output, { recursive: true });
  for (const { pathname, zip, existing } of updates) {
    if (existing) assert((await optional(pathname))?.equals(existing), 'Resource package changed during repair');
    await writeAtomic(pathname, zip, !existing);
  }
  const journal = receipt ?? Buffer.from(JSON.stringify({ version: 1, before: previousContent, after: content }));
  if (obsolete.length && !pending) await writeAtomic(pendingPath, journal, true);
  if (previousContent !== content) {
    assert(((await optional(cataloguePath))?.toString('utf8') ?? null) === previousContent, 'Resource catalogue changed');
    await writeAtomic(cataloguePath, content, previousContent === null);
  }
  if (obsolete.length || pending) {
    assert((await readFile(pendingPath)).equals(journal), 'Resource retirement receipt changed');
    // Recheck each file after the switch, including a partially completed retirement.
    for (const pack of obsolete) {
      assert((await readFile(cataloguePath, 'utf8')) === content, 'Resource catalogue changed');
      if (await verifiedArchive(pack)) await unlink(join(publicRoot, pack.path));
    }
    assert((await readFile(pendingPath)).equals(journal), 'Resource retirement receipt changed');
    await unlink(pendingPath);
  }
}
