import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, mkdir, writeFile, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { backup, backupStatus, restore, compact } from '../scripts/backup.mjs';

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
    for (const name of ['app.ts.bak', 'app.ts~', '.app.ts.swp', 'catalogue.json.tmp']) await writeFile(path.join(root, 'src', name), 'temporary');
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
