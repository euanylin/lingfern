import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, mkdir, writeFile, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { backup, backupStatus, restore, compact } from '../scripts/backup.mjs';

test('rejects POSIX names that cannot round-trip through a backup manifest', { skip: path.sep !== '/' }, async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'lingfern-backup-names-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const root = path.join(dir, 'project');
  const target = path.join(dir, 'restored');
  await mkdir(root);
  await writeFile(path.join(root, 'valid\\file.ts'), 'stable');
  const first = await backup(root);
  const before = await backupStatus(root);
  for (const name of ['\\notes.md', 'book\\\\section.ts', 'work\\']) {
    const file = path.join(root, name);
    await writeFile(file, 'synthetic');
    await assert.rejects(backup(root), /Unsafe backup path/);
    assert.deepEqual(await backupStatus(root), before);
    assert.equal(await readFile(file, 'utf8'), 'synthetic');
    await rm(file);
  }
  assert.equal(await backup(root), first);
  await restore(root, path.basename(first), target);
  assert.equal(await readFile(path.join(target, 'valid\\file.ts'), 'utf8'), 'stable');
});

test('restores directory/file replacements without replaying obsolete paths', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'lingfern-backup-path-'));
  const target = `${root}-restored`;
  try {
    await mkdir(path.join(root, 'entry/nested'), { recursive: true });
    await writeFile(path.join(root, 'entry/nested/value'), 'original');
    const first = await backup(root);
    await rm(path.join(root, 'entry'), { recursive: true });
    await writeFile(path.join(root, 'entry'), 'replacement');
    const second = await backup(root);
    await restore(root, path.basename(second), target);
    assert.equal(await readFile(path.join(target, 'entry'), 'utf8'), 'replacement');
    await rm(target, { recursive: true });

    await rm(path.join(root, 'entry'));
    await mkdir(path.join(root, 'entry/nested'), { recursive: true });
    await writeFile(path.join(root, 'entry/nested/value'), 'latest');
    const third = await backup(root);
    await restore(root, path.basename(third), target);
    assert.equal(await readFile(path.join(target, 'entry/nested/value'), 'utf8'), 'latest');
    await rm(target, { recursive: true });
    await restore(root, path.basename(first), target);
    assert.equal(await readFile(path.join(target, 'entry/nested/value'), 'utf8'), 'original');
    await rm(target, { recursive: true });

    await writeFile(path.join(third, 'project/entry/nested/value'), 'corrupt');
    await assert.rejects(restore(root, path.basename(third), target), /Corrupt backup/);
  } finally { await rm(root, { recursive: true, force: true }); await rm(target, { recursive: true, force: true }); }
});

test('incremental backup saves only changed files and restores the chain', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'lingfern-backup-'));
  const target = `${root}-restored`;
  try {
    await mkdir(path.join(root, 'src'));
    await mkdir(path.join(root, 'src/__pycache__'));
    await writeFile(path.join(root, 'src/__pycache__/generated.pyc'), 'generated Python cache');
    await mkdir(path.join(root, 'dist'));
    await mkdir(path.join(root, 'private'));
    await mkdir(path.join(root, 'backups'));
    await writeFile(path.join(root, 'backups/copy.ts'), 'private');
    for (const name of ['app.ts.bak', 'app.ts~', '.app.ts.swp', 'catalogue.json.tmp', 'resource-packs.json.retiring.tmp']) await writeFile(path.join(root, 'src', name), 'temporary');
    await mkdir(path.join(root, 'output'));
    await writeFile(path.join(root, 'output/screenshot.png'), 'generated');
    await writeFile(path.join(root, 'src/app.ts'), 'original');
    await writeFile(path.join(root, 'src/removed.ts'), 'old');
    await writeFile(path.join(root, 'dist/bundle.js'), 'generated');
    await writeFile(path.join(root, '.env.local'), 'secret');
    await writeFile(path.join(root, 'private/data.json'), 'private');
    const first = await backup(root);
    const baseline = JSON.parse(await readFile(path.join(first, 'manifest.json'), 'utf8'));
    assert.equal(baseline.kind, 'full');
    assert.deepEqual(baseline.files.map(file => file.path), ['src/app.ts', 'src/removed.ts']);

    await writeFile(path.join(root, 'src/app.ts'), 'changed');
    await writeFile(path.join(root, 'src/new.ts'), 'new');
    await rm(path.join(root, 'src/removed.ts'));
    const second = await backup(root);
    const delta = JSON.parse(await readFile(path.join(second, 'manifest.json'), 'utf8'));
    assert.equal(delta.kind, 'incremental');
    assert.equal(delta.parent, path.basename(first));
    assert.deepEqual(delta.files.map(file => file.path), ['src/app.ts', 'src/new.ts']);
    assert.deepEqual(delta.deleted, ['src/removed.ts']);
    assert.deepEqual(await readdir(path.join(second, 'project/src')), ['app.ts', 'new.ts']);

    await mkdir(path.join(root, 'backup/2099-01-01T00-00-00.000Z'));
    const third = await backup(root);
    const unchanged = JSON.parse(await readFile(path.join(third, 'manifest.json'), 'utf8'));
    assert.equal(third, second);
    assert.deepEqual(unchanged.files, delta.files);

    await restore(root, path.basename(second), target);
    assert.equal(await readFile(path.join(target, 'src/app.ts'), 'utf8'), 'changed');
    await rm(target, { recursive: true });
    await rm(path.join(root, 'backup/2099-01-01T00-00-00.000Z'), { recursive: true });
    const saved = await readFile(path.join(second, 'project/src/app.ts'));
    await writeFile(path.join(second, 'project/src/app.ts'), 'corrupt');
    await assert.rejects(compact(root), /Corrupt backup/);
    assert.equal(await readFile(path.join(first, 'project/src/app.ts'), 'utf8'), 'original');
    await writeFile(path.join(second, 'project/src/app.ts'), saved);
    const consolidated = await compact(root);
    assert.deepEqual((await readdir(path.join(root, 'backup'))).filter(name => /^\d{4}-/.test(name)), [path.basename(consolidated)]);
    await restore(root, path.basename(consolidated), target);
    assert.equal(await readFile(path.join(target, 'src/app.ts'), 'utf8'), 'changed');
    assert.equal(await readFile(path.join(target, 'src/new.ts'), 'utf8'), 'new');
    assert.deepEqual(await readdir(path.join(target, 'src')), ['app.ts', 'new.ts']);
    await assert.rejects(readFile(path.join(target, 'src/__pycache__/generated.pyc')));
    await assert.rejects(readFile(path.join(target, 'dist/bundle.js')));
    await assert.rejects(readFile(path.join(target, '.env.local')));
    await assert.rejects(readFile(path.join(target, 'private/data.json')));
  } finally { await rm(root, { recursive: true, force: true }); await rm(target, { recursive: true, force: true }); }
});

test('restore and consolidation reject ambiguous deltas without losing inherited files', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'lingfern-delta-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await writeFile(path.join(root, 'stable'), 'inherited');
  const first = await backup(root);
  await writeFile(path.join(root, 'new'), 'delta');
  const second = await backup(root);
  const file = path.join(second, 'manifest.json');
  const delta = JSON.parse(await readFile(file, 'utf8'));
  const target = path.join(root, 'backup/restored');
  const before = (await readdir(path.join(root, 'backup'))).sort();
  for (const changes of [
    { kind: undefined }, { kind: 'full' },
    { deleted: ['new'] }, { files: [...delta.files, ...delta.files] },
  ]) {
    await writeFile(file, JSON.stringify({ ...delta, ...changes }));
    await assert.rejects(restore(root, path.basename(second), target), /Invalid manifest|Unsafe backup/);
    await assert.rejects(compact(root), /Invalid manifest|Unsafe backup/);
    assert.deepEqual((await readdir(path.join(root, 'backup'))).sort(), before);
  }
  // Legacy standalone manifests omit the kind and have no parent.
  const source = path.join(first, 'manifest.json');
  const original = JSON.parse(await readFile(source, 'utf8'));
  await writeFile(source, JSON.stringify({ files: original.files }));
  await writeFile(file, JSON.stringify(delta));
  await restore(root, path.basename(second), target);
  assert.equal(await readFile(path.join(target, 'stable'), 'utf8'), 'inherited');
  assert.equal(await readFile(path.join(target, 'new'), 'utf8'), 'delta');
});

test('rejects an empty snapshot name before creating a restore directory', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'lingfern-empty-snapshot-'));
  try {
    await assert.rejects(restore(root, '', path.join(root, 'restored')), /Invalid backup/);
    assert.deepEqual(await readdir(root), []);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('unrelated snapshot chains block automatic retirement', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'lingfern-retention-'));
  try {
    assert.deepEqual(await backupStatus(root), { previous: undefined, complete: 0, incomplete: 0, remaining: 30 });
    assert.deepEqual(await readdir(root), [], 'Status must not create a backup root or a lock');
    await writeFile(path.join(root, 'entry'), 'before');
    const first = await backup(root);
    const manifest = await readFile(path.join(first, 'manifest.json'));
    for (let i = 1; i <= 30; i++) {
      const folder = path.join(root, 'backup', '2000-01-' + String(i).padStart(2, '0') + 'T00-00-00.000Z');
      await mkdir(folder);
      if (i < 29) await writeFile(path.join(folder, 'manifest.json'), manifest);
    }
    await writeFile(path.join(root, 'entry'), 'at limit');
    assert.deepEqual(await backupStatus(root), { previous: path.basename(first), complete: 29, incomplete: 2, remaining: 1 });
    const last = await backup(root);
    assert.equal(await backup(root), last);
    assert.deepEqual(await backupStatus(root), { previous: path.basename(last), complete: 30, incomplete: 2, remaining: 0 });
    await writeFile(path.join(root, 'entry'), 'after');
    await assert.rejects(backup(root), /disconnected/);
    assert.equal(await readFile(path.join(last, 'project/entry'), 'utf8'), 'at limit');
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('rotation preserves all 30 retained states and ignores incomplete and separately named folders', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'lingfern-rotation-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const folder = path.join(root, 'backup');
  const snapshots = [];
  await mkdir(path.join(root, 'src'));
  await writeFile(path.join(root, 'src/stable'), 'inherited');
  await writeFile(path.join(root, 'obsolete'), 'old');
  for (let i = 0; i < 32; i++) {
    if (i === 1) {
      await rm(path.join(root, 'obsolete'));
      await mkdir(path.join(folder, '2000-01-01T00-00-00.000Z'));
      await mkdir(path.join(folder, '2000-project-copy'));
      await writeFile(path.join(folder, '2000-project-copy/manifest.json'), 'unrelated');
    }
    if (i === 30) {
      assert.equal(await backup(root), snapshots[29]);
      assert.equal(await readFile(path.join(snapshots[0], 'project/obsolete'), 'utf8'), 'old');
      await cp(snapshots[0], path.join(folder, 'saved-first'), { recursive: true });
    }
    await writeFile(path.join(root, 'entry'), String(i));
    snapshots.push(await backup(root));
    if (i === 30) {
      await assert.rejects(readdir(snapshots[0]), { code: 'ENOENT' });
      // Simulate a stop after publishing the baseline but before retiring its parent.
      await cp(path.join(folder, 'saved-first'), snapshots[0], { recursive: true });
      assert.equal(await backup(root), snapshots[30]);
      await assert.rejects(readdir(snapshots[0]), { code: 'ENOENT' });
    }
  }
  assert.deepEqual(await backupStatus(root), { previous: path.basename(snapshots[31]), complete: 30, incomplete: 1, remaining: 0 });
  assert.equal(await readFile(path.join(folder, '2000-project-copy/manifest.json'), 'utf8'), 'unrelated');
  await assert.rejects(readdir(snapshots[1]), { code: 'ENOENT' });
  for (let i = 2; i < snapshots.length; i++) {
    const target = path.join(folder, 'restore-' + i);
    await restore(root, path.basename(snapshots[i]), target);
    assert.deepEqual((await readdir(target)).sort(), ['entry', 'src']);
    assert.equal(await readFile(path.join(target, 'src/stable'), 'utf8'), 'inherited');
    assert.equal(await readFile(path.join(target, 'entry'), 'utf8'), String(i));
  }
});

test('a failed promotion leaves the current chain intact and can be retried after repair', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'lingfern-rotation-failure-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await writeFile(path.join(root, 'stable'), 'original');
  const snapshots = [];
  for (let i = 0; i < 30; i++) {
    await writeFile(path.join(root, 'entry'), String(i));
    snapshots.push(await backup(root));
  }
  const source = path.join(snapshots[0], 'project/stable');
  const second = path.join(snapshots[1], 'manifest.json');
  const before = await readFile(second);
  await writeFile(source, 'damaged');
  await writeFile(path.join(root, 'entry'), '30');
  await assert.rejects(backup(root), /Corrupt backup/);
  assert.deepEqual(await readFile(second), before);
  assert.equal((await backupStatus(root)).complete, 30);
  await writeFile(source, 'original');
  await backup(root);
  assert.equal(JSON.parse(await readFile(second)).kind, 'full');
  await assert.rejects(readdir(snapshots[0]), { code: 'ENOENT' });
});

test('replaces damaged inherited files in a new snapshot without changing older backups', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'lingfern-inherited-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  for (const name of ['first', 'second', 'stable']) await writeFile(path.join(root, name), 'source');
  const base = await backup(root);
  const bad = path.join(base, 'project/first');
  await writeFile(bad, 'broken');
  const repaired = await backup(root);
  assert.notEqual(repaired, base);
  assert.equal(await readFile(bad, 'utf8'), 'broken');
  assert.deepEqual(await readdir(path.join(repaired, 'project')), ['first']);
  await rm(path.join(base, 'project/second'));
  await writeFile(path.join(root, 'third'), 'new');
  const latest = await backup(root);
  assert.deepEqual((await readdir(path.join(latest, 'project'))).sort(), ['second', 'third']);
  assert.equal(await backup(root), latest);
  const target = path.join(root, 'backup/restored');
  await restore(root, path.basename(latest), target);
  for (const name of ['first', 'second', 'stable']) assert.equal(await readFile(path.join(target, name), 'utf8'), 'source');
  assert.equal(await readFile(path.join(target, 'third'), 'utf8'), 'new');
});

test('checks the full snapshot before creating a restore target or a consolidated copy', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'lingfern-restore-retry-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await writeFile(path.join(root, 'a'), 'valid');
  await writeFile(path.join(root, 'z'), 'other');
  const first = await backup(root);
  const target = path.join(root, 'backup/restored');
  const last = path.join(first, 'project/z');
  await writeFile(last, 'wrong');
  await assert.rejects(restore(root, path.basename(first), target), /Corrupt backup/);
  await assert.rejects(readdir(target), { code: 'ENOENT' });
  await assert.rejects(compact(root), /Corrupt backup/);
  assert.equal((await backupStatus(root)).incomplete, 0);
  await writeFile(last, 'other');
  await restore(root, path.basename(first), target);
  assert.equal(await readFile(path.join(target, 'z'), 'utf8'), 'other');
});

test('consolidates only the latest chain and leaves incomplete and independent snapshots alone', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'lingfern-chain-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await writeFile(path.join(root, 'entry'), 'before');
  const first = await backup(root);
  const folder = path.join(root, 'backup');
  const other = path.join(folder, '2000-01-01T00-00-00.000Z');
  const partial = path.join(folder, '2099-01-01T00-00-00.000Z');
  await cp(first, other, { recursive: true });
  await mkdir(partial);
  await writeFile(path.join(partial, 'note'), 'interrupted');
  await writeFile(path.join(root, 'entry'), 'latest');
  const second = await backup(root);
  const consolidated = await compact(root);
  assert.equal(await readFile(path.join(partial, 'note'), 'utf8'), 'interrupted');
  assert.equal(await readFile(path.join(other, 'project/entry'), 'utf8'), 'before');
  assert.equal(await readFile(path.join(consolidated, 'project/entry'), 'utf8'), 'latest');
  for (const old of [first, second]) await assert.rejects(readdir(old), { code: 'ENOENT' });
  assert.equal(await backup(root), consolidated);
});

test('retries an interrupted first backup without treating the partial folder as a parent', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'lingfern-new-baseline-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const partial = path.join(root, 'backup/2000-01-01T00-00-00.000Z');
  await mkdir(partial, { recursive: true });
  await writeFile(path.join(partial, 'note'), 'keep');
  await writeFile(path.join(root, 'entry'), 'current');
  const folder = await backup(root);
  const manifest = JSON.parse(await readFile(path.join(folder, 'manifest.json'), 'utf8'));
  assert.equal(manifest.kind, 'full');
  assert.equal(manifest.parent, undefined);
  assert.equal(await readFile(path.join(folder, 'project/entry'), 'utf8'), 'current');
  assert.equal(await readFile(path.join(partial, 'note'), 'utf8'), 'keep');
  assert.equal((await backupStatus(root)).incomplete, 1);
});

test('consolidation stops before retiring a snapshot shared with another branch', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'lingfern-shared-parent-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const folder = path.join(root, 'backup');
  await writeFile(path.join(root, 'common'), 'shared');
  const base = await backup(root);
  await writeFile(path.join(root, 'entry'), 'other');
  const other = await backup(root);
  await writeFile(path.join(root, 'entry'), 'latest');
  const latest = await backup(root);
  const file = path.join(latest, 'manifest.json');
  const manifest = JSON.parse(await readFile(file, 'utf8'));
  await writeFile(file, JSON.stringify({ ...manifest, parent: path.basename(base) }));
  const before = (await readdir(folder)).sort();
  await assert.rejects(compact(root), /shared/);
  assert.deepEqual((await readdir(folder)).sort(), before);
  for (const [snapshot, value] of [[other, 'other'], [latest, 'latest']]) {
    const target = path.join(folder, value);
    await restore(root, path.basename(snapshot), target);
    assert.equal(await readFile(path.join(target, 'common'), 'utf8'), 'shared');
    assert.equal(await readFile(path.join(target, 'entry'), 'utf8'), value);
  }
});
