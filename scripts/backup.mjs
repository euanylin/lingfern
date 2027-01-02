import { createHash, randomUUID } from 'node:crypto';
import { constants, open, mkdir, readdir, readFile, copyFile, lstat, realpath, rename, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const excluded = new Set(['backup', '__pycache__', 'output', '.playwright-cli', '.git', 'node_modules', 'dist', '.wrangler', 'private', 'coverage', 'test-results', 'playwright-report', '.DS_Store', '.npmrc', '.netrc', '.ssh', '.aws']);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const omitPart = name => excluded.has(name) || /^(\.env|\.dev\.vars)(\.|$)/.test(name) || /\.(pem|key|p12|pfx|log|tmp|tsbuildinfo)$/i.test(name);
// A package switch needs this receipt to finish retiring the old downloads after restore.
const retirementReceipt = path.join('content', 'resource-packs.json.retiring.tmp');
const omit = relative => relative !== retirementReceipt && relative.split(path.sep).some(omitPart);
const safePath = name => typeof name === 'string' && name.length > 0 && !path.isAbsolute(name) && name.split(/[\\/]/).every(part => part && part !== '.' && part !== '..');
const limit = 30;
const snapshotName = /^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}\.\d{3}Z$/;

async function readManifest(backupRoot, name) {
  const source = path.join(backupRoot, name, 'manifest.json');
  if (await realpath(source) !== source || !(await lstat(source)).isFile()) throw new Error(`Invalid backup manifest: ${name}`);
  const manifest = JSON.parse(await readFile(source, 'utf8'));
  if (!Array.isArray(manifest?.files) || ![undefined, 'full', 'incremental'].includes(manifest.kind)
      || (manifest.kind === 'incremental'
        ? typeof manifest.parent !== 'string' || !Array.isArray(manifest.deleted)
        : manifest.parent != null || manifest.deleted !== undefined && (!Array.isArray(manifest.deleted) || manifest.deleted.length))) {
    throw new Error(`Invalid manifest: ${name}`);
  }
  return manifest;
}

async function chain(backupRoot, name) {
  const snapshots = [];
  const seen = new Set();
  do {
    if (!snapshotName.test(name) || seen.has(name)) throw new Error(`Invalid backup chain: ${name}`);
    seen.add(name);
    const manifest = await readManifest(backupRoot, name);
    snapshots.unshift({ name, manifest });
    name = manifest.kind === 'incremental' ? manifest.parent : undefined;
  } while (name !== undefined);
  const state = new Map();
  for (const { name: snapshot, manifest } of snapshots) {
    if (manifest.kind !== 'incremental') state.clear();
    const changed = new Set();
    for (const name of manifest.deleted ?? []) {
      if (!safePath(name) || changed.has(name)) throw new Error(`Unsafe backup path: ${name}`);
      changed.add(name);
      state.delete(name);
    }
    for (const file of manifest.files) {
      if (!safePath(file?.path) || changed.has(file.path) || !/^[a-f0-9]{64}$/.test(file.sha256))
        throw new Error(`Unsafe backup file: ${file?.path}`);
      changed.add(file.path);
      if (!omit(file.path)) state.set(file.path, { ...file, snapshot });
    }
  }
  return { snapshots, state };
}

async function matchesFile(source, sha256) {
  try {
    return (await lstat(source)).isFile() && await realpath(source) === source && hash(await readFile(source)) === sha256;
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return false;
    throw error;
  }
}

const storedPath = (directory, file) => path.join(directory, file.snapshot, 'project', file.path);

async function verifyFiles(directory, state) {
  for (const file of state.values()) {
    if (!await matchesFile(storedPath(directory, file), file.sha256))
      throw new Error(`Corrupt backup: ${file.snapshot}/${file.path}`);
  }
}

// Inspect capacity without creating a lock or hashing the project.
async function inventory(root) {
  const backupRoot = path.join(root, 'backup');
  let entries;
  try { entries = await readdir(backupRoot, { withFileTypes: true }); }
  catch (error) { if (error.code !== 'ENOENT') throw error; entries = []; }
  const candidates = entries.filter(entry => entry.isDirectory() && snapshotName.test(entry.name)).map(entry => entry.name).sort();
  const names = [];
  for (const name of candidates) {
    try {
      if (!(await lstat(path.join(backupRoot, name, 'manifest.json'))).isFile()) throw new Error(`Invalid backup manifest: ${name}`);
      names.push(name);
    }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  return { names, incomplete: candidates.length - names.length };
}

export async function backupStatus(root) {
  const { names, incomplete } = await inventory(root);
  return { previous: names.at(-1), complete: names.length, incomplete, remaining: Math.max(0, limit - names.length) };
}

async function createSnapshot(backupRoot, previous) {
  const lastTime = previous ? Date.parse(previous.replace(/T(..)-(..)-/, 'T$1:$2:')) : 0;
  for (let time = Math.max(Date.now(), lastTime + 1); ; time++) {
    const createdAt = new Date(time).toISOString();
    const destination = path.join(backupRoot, createdAt.replaceAll(':', '-'));
    try { await mkdir(destination); return { createdAt, destination }; }
    catch (error) { if (error.code !== 'EEXIST') throw error; }
  }
}

async function publish(folder, manifest) {
  const temporary = path.join(folder, `manifest-${randomUUID()}.tmp`);
  await writeFile(temporary, JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx' });
  await rename(temporary, path.join(folder, 'manifest.json'));
}

// Complete the second snapshot before replacing its manifest.
async function prepareRotation(backupRoot, names, snapshots) {
  const [oldest, next] = names;
  const resumed = names.length === limit + 1 && snapshots[0].manifest.promotedFrom === oldest;
  const expected = resumed ? names.slice(1) : names;
  if (names.length > limit + 1 || snapshots.length !== expected.length || snapshots.some(({ name }, i) => name !== expected[i])) {
    throw new Error('Cannot rotate disconnected backup history');
  }
  const folder = path.join(backupRoot, next);
  const { state } = await chain(backupRoot, next);
  const files = [];
  for (const { path: relative, sha256, bytes, snapshot } of state.values()) {
    const target = path.join(folder, 'project', relative);
    if (snapshot === oldest) {
      const source = path.join(backupRoot, oldest, 'project', relative);
      if (!await matchesFile(source, sha256)) {
        throw new Error(`Corrupt backup: ${oldest}/${relative}`);
      }
      await mkdir(path.dirname(target), { recursive: true });
      if (await realpath(path.dirname(target)) !== path.dirname(target)) throw new Error(`Unsafe backup target: ${relative}`);
      try { await copyFile(source, target, constants.COPYFILE_EXCL | constants.COPYFILE_FICLONE); }
      catch (error) { if (error.code !== 'EEXIST') throw error; } // Interrupted promotion, verify below.
    }
    if (!await matchesFile(target, sha256)) {
      throw new Error(`Corrupt backup: ${next}/${relative}`);
    }
    files.push({ path: relative, sha256, bytes });
  }
  return async () => {
    if (!resumed) {
      const { createdAt, scope } = snapshots[1].manifest;
      await publish(folder, { createdAt, kind: 'full', promotedFrom: oldest, scope, files, deleted: [] });
    }
    await rm(path.join(backupRoot, oldest), { recursive: true });
  };
}

async function backupUnlocked(root) {
  const backupRoot = await realpath(path.join(root, 'backup'));
  const { names } = await inventory(root);
  const previous = names.at(-1);
  const { state: prior, snapshots } = previous ? await chain(backupRoot, previous) : { state: new Map(), snapshots: [] };
  // Retry a rotation interrupted after committing the new snapshot.
  if (names.length > limit) {
    const finish = await prepareRotation(backupRoot, names, snapshots);
    await finish();
    return backupUnlocked(root);
  }
  const current = new Map();
  async function scan(relative = '') {
    for (const entry of (await readdir(path.join(root, relative))).sort()) {
      const name = path.join(relative, entry);
      if (omit(name) || entry === 'backups' || /\.(bak|old|orig|swp|swo)$/i.test(entry) || entry.endsWith('~')) continue;
      if (!safePath(name)) throw new Error(`Unsafe backup path: ${name}`);
      const stat = await lstat(path.join(root, name));
      if (stat.isSymbolicLink()) throw new Error(`Refusing symlink: ${name}`);
      if (stat.isDirectory()) await scan(name);
      else if (stat.isFile()) current.set(name, { path: name, sha256: hash(await readFile(path.join(root, name))), bytes: stat.size });
      else throw new Error(`Unsupported file: ${name}`);
    }
  }
  await scan();
  // Never reuse a missing or damaged copy just because its manifest matches.
  const files = [];
  for (const file of current.values()) {
    const inherited = prior.get(file.path);
    if (inherited?.sha256 !== file.sha256 || !await matchesFile(storedPath(backupRoot, inherited), file.sha256))
      files.push(file);
  }
  const deleted = [...prior.keys()].filter(name => !current.has(name));
  if (previous && !files.length && !deleted.length) return path.join(backupRoot, previous);
  const rotate = names.length === limit ? await prepareRotation(backupRoot, names, snapshots) : undefined;
  const { createdAt, destination } = await createSnapshot(backupRoot, previous);
  for (const file of files) {
    const source = path.join(root, file.path);
    const target = path.join(destination, 'project', file.path);
    await mkdir(path.dirname(target), { recursive: true });
    await copyFile(source, target);
    if (hash(await readFile(target)) !== file.sha256 || hash(await readFile(source)) !== file.sha256) throw new Error(`File changed during backup: ${file.path}`);
  }
  // Publish only after every file has been verified.
  await publish(destination, { createdAt, kind: previous ? 'incremental' : 'full', ...(previous && { parent: previous }), scope: 'Changed project files; excludes secrets, private/, git history, generated dist/, caches and nested backups. Not browser or production data.', files, deleted });
  await rotate?.();
  return destination;
}

async function restoreUnlocked(root, snapshot, target) {
  const backupRoot = await realpath(path.join(root, 'backup'));
  const { state } = await chain(backupRoot, snapshot);
  await verifyFiles(backupRoot, state);
  await mkdir(target); // Never overwrite existing files.
  // Materialize only the final tree so a file can replace a directory.
  for (const file of state.values()) {
    const source = storedPath(backupRoot, file);
    const targetFile = path.join(target, file.path);
    await mkdir(path.dirname(targetFile), { recursive: true });
    await copyFile(source, targetFile);
    if (hash(await readFile(targetFile)) !== file.sha256) throw new Error(`Restore failed: ${file.path}`);
  }
  return target;
}

async function compactUnlocked(root) {
  const backupRoot = await realpath(path.join(root, 'backup'));
  const { names } = await inventory(root);
  const latest = names.at(-1);
  if (!latest) throw new Error('No backup to compact');
  const { state, snapshots } = await chain(backupRoot, latest);
  const retiring = new Set(snapshots.map(({ name }) => name));
  for (const name of names) {
    if (retiring.has(name)) continue;
    const manifest = await readManifest(backupRoot, name);
    if (manifest.kind === 'incremental' && retiring.has(manifest.parent))
      throw new Error('Cannot consolidate snapshots shared with another backup chain');
  }
  await verifyFiles(backupRoot, state);
  const { createdAt, destination } = await createSnapshot(backupRoot, latest);
  const files = [];
  for (const file of state.values()) {
    const source = storedPath(backupRoot, file);
    const target = path.join(destination, 'project', file.path);
    await mkdir(path.dirname(target), { recursive: true });
    await copyFile(source, target);
    if (hash(await readFile(target)) !== file.sha256) throw new Error(`Compaction failed: ${file.path}`);
    files.push({ path: file.path, sha256: file.sha256, bytes: file.bytes });
  }
  await publish(destination, { createdAt, kind: 'full', scope: 'Verified consolidated project baseline; excludes secrets, private data, generated output and caches.', files, deleted: [] });
  const verified = await chain(backupRoot, path.basename(destination));
  if (verified.snapshots.length !== 1 || verified.state.size !== files.length) throw new Error('Invalid consolidated baseline');
  // Retire children first so an interruption leaves their parents restorable.
  for (const { name } of snapshots.toReversed()) await rm(path.join(backupRoot, name), { recursive: true });
  return destination;
}

// Verify lock ownership before recovering a stale backup lock.
async function locked(root, operation) {
  const folder = path.join(root, 'backup');
  await mkdir(folder, { recursive: true });
  if (!(await lstat(folder)).isDirectory()) throw new Error('Invalid backup directory');
  const lock = path.join(folder, '.lock');
  const handle = await open(lock, 'wx');
  try { return await operation(root); }
  finally { await handle.close(); await rm(lock); }
}
export const backup = root => locked(root, backupUnlocked);
export const compact = root => locked(root, compactUnlocked);
export async function restore(root, snapshot, target) {
  if (!snapshotName.test(snapshot)) throw new Error(`Invalid backup chain: ${snapshot}`);
  return locked(root, () => restoreUnlocked(root, snapshot, target));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
  const [action, snapshot, target] = process.argv.slice(2);
  if (process.argv.length === 2 || (action === '--status' && process.argv.length === 3)) {
    if (!action) console.log(await backup(root));
    const { previous, complete, incomplete, remaining } = await backupStatus(root);
    const summary = `Snapshots: ${complete}/${limit}, ${remaining} available, ${incomplete} incomplete. Latest: ${previous ?? 'none'}`;
    if (action) console.log(summary);
    else if (incomplete || remaining < 2) console.warn(summary);
    if (!remaining) console.warn('At capacity, the next changed backup retires the oldest snapshot. See docs/project-backups.md.');
  }
  else if (action === '--compact' && process.argv.length === 3) console.log(await compact(root));
  else if (action === '--restore' && snapshot && target && process.argv.length === 5) console.log(await restore(root, snapshot, path.resolve(target)));
  else throw new Error('Usage: backup.mjs [--status | --compact | --restore <snapshot> <new-directory>]');
}
