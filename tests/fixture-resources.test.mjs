import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { fixtureBase, fixtureDist, offlineFixtures } from '../scripts/fixture-paths.ts';
import recordings from './fixtures/audio-sources.json' with { type: 'json' };

test('fixture builds isolate checkouts, keep public assets intact and survive a failed rebuild', async t => {
  const root = await mkdtemp(join(tmpdir(), 'lingfern-fixture-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const script = fileURLToPath(new URL('../scripts/fixture-resources.mjs', import.meta.url));
  const prepare = offline => spawnSync(process.execPath, [script], {
    cwd: root, encoding: 'utf8', env: { ...process.env, LINGFERN_OFFLINE_FIXTURES: offline ? '1' : '0' },
  });
  for (const dir of ['content', 'public', 'scripts', 'tests/fixtures/public', fixtureDist]) {
    await mkdir(join(root, dir), { recursive: true });
  }
  await writeFile(join(root, 'content/source-packs.json'), '{}');
  await writeFile(join(root, 'public/sample'), 'public');
  await writeFile(join(root, fixtureDist, 'sample'), 'dist');
  for (const name of ['offline-resources', 'resource-packs', 'runtime-resources']) {
    await writeFile(join(root, 'scripts', name + '.mjs'), '');
  }
  for (const mode of ['browser', 'offline']) {
    await writeFile(join(root, 'tests/fixtures/public/sample'), mode);
    const result = prepare(mode === 'offline');
    assert.equal(result.status, 0, result.stderr);
    for (const { path, duration } of recordings) {
      const bytes = await readFile(join(root, fixtureBase, mode, 'public', path));
      assert.deepEqual([...bytes.subarray(0, 4)], [0xff, 0xfb, 0x14, 0xc0]);
      assert.equal(bytes.length, Math.ceil(duration / 0.024) * 96);
    }
  }
  assert.deepEqual(await readdir(join(root, 'public')), ['sample']);
  assert.deepEqual(await readdir(join(root, 'tests/fixtures/public')), ['sample']);
  await writeFile(join(root, 'tests/fixtures/public/sample'), 'incomplete');
  await writeFile(join(root, 'scripts/runtime-resources.mjs'), 'process.exitCode = 1;');
  assert.match(prepare(true).stderr, /Fixture resource build failed: runtime-resources/);
  await writeFile(join(root, 'scripts/runtime-resources.mjs'), `
    import { rename } from 'node:fs/promises';
    import { dirname } from 'node:path';
    await rename(dirname(process.env.LINGFERN_RESOURCE_PUBLIC_ROOT), 'unavailable');
  `);
  assert.match(prepare(true).stderr, /ENOENT/);
  for (const [index, { path }] of recordings.entries()) {
    const target = join(root, 'tests/fixtures/public', path);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, 'damaged recording');
    if (!index) assert.match(prepare(false).stderr, /Incomplete or unexpected fixture recordings/);
  }
  assert.match(prepare(true).stderr, /Fixture recording changed/);
  const value = dir => readFile(join(root, dir, 'sample'), 'utf8');
  assert.equal(await value('public'), 'public');
  assert.equal(await value(fixtureDist), 'dist');
  assert.equal(await value(fixtureBase + '/browser/public'), 'browser');
  assert.equal(await value(offlineFixtures + '/public'), 'offline');
  assert.deepEqual((await readdir(join(root, fixtureBase))).sort(), ['browser', 'dist', 'offline']);
});
