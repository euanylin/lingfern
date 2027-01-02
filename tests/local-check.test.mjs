import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { checkDist } from '../scripts/check-dist.mjs';
import { commandsFor, localScope } from '../scripts/local-check.mjs';
import { serviceWorkerBuild } from '../scripts/service-worker-build.ts';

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

test('local UI checks include documentation assertions without requiring browser tests', async () => {
  const scope = await localScope(' M src/locales/ar/messages.json\0');
  assert.equal(scope.kind, 'ui');
  assert(commandsFor(scope).some(command => command.includes('node_modules/vitest/vitest.mjs') && command.includes('tests/docs.test.ts')));
  assert.equal((await localScope(' M tests/docs.test.ts\0')).kind, 'full');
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

test('duplicate precache entries collapse before chunk references are numbered', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'lingfern-sw-manifest-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const { worker, entry } = serviceWorkerBuild();
  const file = join(dir, 'sw.js');
  await writeFile(file, 'self.runtime = true;');
  await worker.writeBundle({ dir }, { main: { type: 'chunk', fileName: 'sw.js', isEntry: true } });
  const app = { url: 'assets/app-12345678.js', revision: null };
  const pane = { url: 'assets/pane-abcdefgh.js', revision: null };
  const icon = { url: 'icon.svg', revision: 'same' };
  await writeFile(join(dir, app.url), 'import("./pane-abcdefgh.js")');
  await writeFile(join(dir, pane.url), 'export default 1;');
  const publish = async duplicate => {
    await writeFile(file, 'self.lingfernPrecache=' + JSON.stringify([app, icon, duplicate, pane]) + ';');
    await entry.closeBundle.handler();
  };
  await publish(icon);
  const [manifest] = (await readFile(file, 'utf8')).match(/assets\/sw-precache-\w+\.js/);
  const source = await readFile(join(dir, manifest), 'utf8');
  const rows = JSON.parse(source.trim().slice('self.lingfernPrecache='.length, -1));
  assert.deepEqual(rows.map(row => row.url), [app.url, icon.url, pane.url]);
  assert.deepEqual(rows[0].refs, [2]);
  await assert.rejects(publish({ ...icon, revision: 'other' }), /Conflicting precache entry: icon.svg/);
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
  for (const name of modules) await put(name, 'small');
  const index = { url: 'index.html', revision: createHash('sha256').update('index.html').digest('hex') };
  const staticPages = ['404.html', 'guide.md'].map(url => ({
    url, revision: createHash('md5').update(url).digest('hex') + (url.endsWith('.md') ? '-text-plain' : ''),
  }));
  await put('guide.md', 'guide.md');
  const scripts = {
    precache: 'self.lingfernPrecache=' + JSON.stringify([index, ...staticPages, ...modules.map(url => ({ url }))]) + ';\n',
    runtime: 'runtime',
  };
  const asset = kind => 'assets/sw-' + kind + '-' + createHash('sha256').update(scripts[kind]).digest('hex') + '.js';
  await put(asset('runtime'), scripts.runtime);
  const installShell = async html => {
    const manifest = scripts.precache.replace(index.revision, createHash('sha256').update(html).digest('hex'));
    const file = 'assets/sw-precache-' + createHash('sha256').update(manifest).digest('hex') + '.js';
    await put('index.html', html);
    await put(file, manifest);
    await put('sw.js', `importScripts("/${file}","/${asset('runtime')}");\n`);
    return file;
  };
  for (const path of ['appearance.js', 'assets/main-ABCDEFGH.js', 'assets/theme-12345678.css', 'assets/worker.mjs']) {
    const file = await installShell(path.endsWith('.css') ? `<link href="/${path}">` : `<script src="/${path}"></script>`);
    await assert.rejects(checkDist(dist, root), /Missing startup asset|Invalid chunk integrity/);
    await rm(join(dist, file));
  }
  await installShell('index.html');
  assert.equal((await checkDist(dist, root)).files, 10);
  for (const { url } of staticPages) {
    await put(url, 'stale');
    await assert.rejects(checkDist(dist, root), /Mismatched precache revision/);
    await put(url, url);
  }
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
  await put('404.html', '404.html');
  await put('assets/missing-from-cache.js', 'uncached');
  await assert.rejects(checkDist(dist, root), /Uncached JavaScript asset/);
  await rm(join(dist, 'assets/missing-from-cache.js'));
  const diagram = 'assets/diagram-graphviz-test.js';
  await put(diagram, 'x'.repeat(500_000));
  const font = 'assets/FernPhonetic-SemiBold-12345678.woff2';
  const precache = 'self.lingfernPrecache=' + JSON.stringify([index, ...[...modules, diagram, font].map(url => ({ url }))]) + ';\n';
  const precacheName = 'assets/sw-precache-' + createHash('sha256').update(precache).digest('hex') + '.js';
  await rm(join(dist, asset('precache')));
  await put(precacheName, precache);
  await put('sw.js', `importScripts("/${precacheName}","/${asset('runtime')}");\n`);
  await assert.rejects(checkDist(dist, root), /Missing precache asset: assets\/FernPhonetic/);
  await put(font, '');
  await assert.rejects(checkDist(dist, root), /Empty precache asset: assets\/FernPhonetic/);
  await put(font, 'font');
  await checkDist(dist, root);
  await put('assets/diagram-other-test.js', 'x'.repeat(500_001));
  await assert.rejects(checkDist(dist, root), /Oversized JavaScript asset/);
  await rm(join(dist, 'assets/diagram-other-test.js'));
  await put(diagram, 'x'.repeat(500_001));
  await assert.rejects(checkDist(dist, root), /Oversized JavaScript asset/);
  await put(diagram, 'small');
  await put(asset('runtime'), 'changed');
  await assert.rejects(checkDist(dist, root), /mismatched Service Worker/);
});
