import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { checkDist } from '../scripts/check-dist.mjs';
import { commandsFor, localScope } from '../scripts/local-check.mjs';

test('working tree selection includes staged, unstaged and untracked inputs without classifying retained originals as code', async () => {
  const docs = ' M docs/history/two words.md\0?? content/corpus/raw/a.txt\0?? docs/history/old.md\0';
  const scoped = await localScope(docs);
  assert.equal(scoped.kind, 'docs');
  assert.deepEqual(commandsFor(scoped, { browser: true, parallel: true }), [['npm', 'run', 'check:repo']]);
  const ui = await localScope(docs + 'M  src/app/SettingsPicker.tsx\0?? src/app/modal.ts\0');
  assert.equal(ui.kind, 'ui');
  assert(ui.browser.includes('tests/browser/settings-picker-toggle.spec.ts') && ui.browser.includes('tests/browser/modal-surfaces.spec.ts'));
  assert.equal(ui.browser.filter(path => path.includes('desktop-layout')).length, 1);
  for (const status of ['', ' M missing-terminator.md', '?? docs/history/evidence.md\0', docs + ' D worker/auth.ts\0A  docs/renamed.md\0',
    docs + '?? scripts/unreviewed.mjs\0', docs + '?? new-file.ts\0', docs + '?? public/readme.md\0', 'UU README.md\0', 'MM package.json\0']) {
    assert.equal((await localScope(status)).kind, 'full');
  }
  const version = await localScope(' M package.json\0', (_, ref) => JSON.stringify({ version: ref, scripts: {} }));
  assert.equal(version.kind, 'ui');
});

test('serial checks keep browser coverage and run Playwright with a single worker', async () => {
  for (const file of ['worker/index.ts', 'src/app/modal.ts']) {
    const scope = await localScope(' M ' + file + '\0');
    const basic = commandsFor(scope, { browser: true });
    const serial = commandsFor(scope, { browser: true, serial: true, parallel: true });
    const expected = basic.map(command => command.includes('test:e2e')
      ? [...command, ...(command.includes('--') ? [] : ['--']), '--workers=1']
      : command);
    assert.deepEqual(serial, expected);
    assert.deepEqual(commandsFor(scope, { browser: true }), basic);
  }
});

test('check plans build once, separate browser checks and keep private evidence and publication out', async () => {
  for (const path of ['worker/index.ts', 'src/app/modal.ts']) {
    const scope = await localScope(' M ' + path + '\0');
    const plan = browser => commandsFor(scope, { browser }).map(command => command.join(' '));
    const basic = plan(false), extended = plan(true);
    assert.deepEqual(extended.slice(0, basic.length), basic);
    assert.equal(basic.filter(command => command === 'npm run build').length, 1);
    assert(basic.indexOf('npm run build') < basic.indexOf('npm run check:dist'));
    assert.equal(basic.at(-1), 'npm run test:worker -- --isolated');
    assert(!basic.some(command => command.includes('test:e2e')));
    assert(!extended.some(command => /test:source-evidence|npm run deploy$|test:update|--compact|git push/.test(command)));
    if (scope.kind === 'ui') {
      assert(extended.at(-1).includes('tests/browser/modal-surfaces.spec.ts'));
      assert(!extended.includes('npm test'));
    } else {
      assert(extended.includes('npm test') && extended.includes('npm run test:offline'));
      assert.equal(extended.at(-1), 'node tests/sw-update.mjs');
      const parallel = commandsFor(scope, { parallel: true }).map(command => command.join(' '));
      assert.deepEqual(parallel, basic.map(command => command === 'npm test' ? 'npm test -- --maxWorkers=3' : command));
    }
  }
});

test('dist inspection rejects stale copies, oversized or uncached chunks, empty entries and broken worker imports', async t => {
  const root = await mkdtemp(join(tmpdir(), 'lingfern-check-dist-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const dist = join(root, 'dist');
  await mkdir(join(dist, 'assets'), { recursive: true });
  const put = (path, text) => writeFile(join(dist, path), text);
  for (const name of ['appearance.js', '_headers']) await writeFile(join(root, name), name);
  for (const name of ['index.html', '404.html', 'manifest.webmanifest', 'appearance.js', '_headers']) await put(name, name);
  const modules = ['assets/editor.js', 'assets/worker.mjs'];
  const index = { url: 'index.html', revision: createHash('sha256').update('index.html').digest('hex') };
  const scripts = {
    precache: 'self.lingfernPrecache=' + JSON.stringify([index, ...modules.map(url => ({ url }))]) + ';\n',
    runtime: 'runtime',
  };
  const asset = kind => 'assets/sw-' + kind + '-' + createHash('sha256').update(scripts[kind]).digest('hex') + '.js';
  for (const [kind, body] of Object.entries(scripts)) await put(asset(kind), body);
  await put('sw.js', `importScripts("/${asset('precache')}","/${asset('runtime')}");\n`);
  assert.equal((await checkDist(dist, root)).files, 7);
  await put('index.html', 'previous shell');
  await assert.rejects(checkDist(dist, root), /shell does not match/);
  await put('index.html', 'index.html');
  for (const name of modules) {
    await put(name, 'x'.repeat(500_000));
    await checkDist(dist, root);
    await put(name, 'x'.repeat(500_001));
    await assert.rejects(checkDist(dist, root), /Oversized JavaScript asset/);
    await put(name, 'small');
  }
  for (const name of ['appearance.js', '_headers']) {
    await put(name, 'stale');
    await assert.rejects(checkDist(dist, root), /Stale or invalid/);
    await put(name, name);
  }
  await put('404.html', '');
  await assert.rejects(checkDist(dist, root), /empty build entry/);
  await put('404.html', 'restored');
  await put('assets/missing-from-cache.js', 'uncached');
  await assert.rejects(checkDist(dist, root), /Uncached JavaScript asset/);
  await rm(join(dist, 'assets/missing-from-cache.js'));
  const diagram = 'assets/diagram-graphviz-test.js';
  await put(diagram, 'x'.repeat(850_000));
  const precache = 'self.lingfernPrecache=' + JSON.stringify([index, ...[...modules, diagram].map(url => ({ url }))]) + ';\n';
  const precacheName = 'assets/sw-precache-' + createHash('sha256').update(precache).digest('hex') + '.js';
  await rm(join(dist, asset('precache')));
  await put(precacheName, precache);
  await put('sw.js', `importScripts("/${precacheName}","/${asset('runtime')}");\n`);
  await checkDist(dist, root);
  await put('assets/diagram-other-test.js', 'x'.repeat(500_001));
  await assert.rejects(checkDist(dist, root), /Oversized JavaScript asset/);
  await rm(join(dist, 'assets/diagram-other-test.js'));
  await put(diagram, 'x'.repeat(850_001));
  await assert.rejects(checkDist(dist, root), /Oversized JavaScript asset/);
  await put(diagram, 'small');
  await put(asset('runtime'), 'changed');
  await assert.rejects(checkDist(dist, root), /mismatched Service Worker/);
});
