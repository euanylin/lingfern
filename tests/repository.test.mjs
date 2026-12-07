import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, globSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { checkReleaseConfig } from '../scripts/release-config.mjs';
import { allowed } from '../scripts/release-files.mjs';
import { pageRoute } from '../src/shared/pageRoutes.ts';

const read = name => readFileSync(name, 'utf8');
const json = name => JSON.parse(read(name));

test('one application, lockfile and Worker share the release inputs', () => {
  const inputs = globSync('**/{package.json,package-lock.json,npm-shrinkwrap.json,yarn.lock,pnpm-lock.yaml,bun.lock,bun.lockb,wrangler.toml,wrangler.json,wrangler.jsonc}', {
    exclude: ['**/node_modules', 'backup', 'backups', 'private', 'output', 'dist', 'coverage', 'test-results', 'playwright-report'],
  });
  assert.deepEqual(inputs.sort(), ['package-lock.json', 'package.json', 'wrangler.jsonc']);
  const pkg = json('package.json'), lock = json('package-lock.json');
  assert.equal(lock.version, pkg.version);
  for (const key of ['name', 'version', 'dependencies', 'devDependencies', 'engines']) assert.deepEqual(lock.packages[''][key], pkg[key], key);
  assert.equal(pkg.engines.node.split(' ')[0], '>=' + read('.nvmrc').trim());
  const worker = json('wrangler.jsonc');
  assert.equal(worker.main, 'worker/index.ts');
  const integrity = 'sha256-' + createHash('sha256').update(readFileSync('public/appearance.js')).digest('base64');
  assert(read('worker/oauth.ts').includes(integrity), 'OAuth script integrity must match public/appearance.js');
  assert.equal(worker.assets.directory, './dist');
  checkReleaseConfig(worker);
  assert.equal(worker.send_metrics, false);
  assert.deepEqual(worker.routes, [{ pattern: 'lingfern.com', custom_domain: true }]);
});

test('all language guides retain the same public destinations and isolate local preview links', () => {
  const guides = globSync('src/locales/*/messages.json').map(file => {
    const locale = file.split('/')[2];
    return locale === 'en' ? 'README.md' : 'docs/README.' + (locale === 'zh-Hans' ? 'zh-CN' : locale) + '.md';
  }).sort();
  assert.deepEqual(guides, ['README.md', ...globSync('docs/README.*.md')].sort());
  const routes = text => new Set([...text.matchAll(/\]\(https:\/\/lingfern\.com(\/[^)]*)?\)/g)].map(match => match[1] || '/'));
  const expected = routes(read('README.md'));
  for (const path of expected) assert(path === '/' || pageRoute(path), 'Unknown page in guide: ' + path);
  const version = json('package.json').version;
  for (const file of guides) {
    const guide = read(file);
    assert.deepEqual(routes(guide), expected, file);
    const translations = [...guide.matchAll(/<a href="([^"]+\.md)"/g)].map(([, path]) => join(dirname(file), path));
    assert.deepEqual(translations.sort(), guides, file);
    assert(guide.includes('writing.md#github-sync)'), file);
    assert(guide.includes('writing-docx.md)'), file);
    assert(!guide.includes('Lingfern ' + version) && !guide.includes('Lingfern v' + version), file);
    assert.doesNotMatch(guide.replace(/<a id="readme-development">[\s\S]*?(?=<a id=)/, ''), /https?:\/\/(?:localhost|127\.0\.0\.1)\b/i, file);
  }
});

test('local links, headings and npm commands in source documentation resolve', () => {
  const scripts = json('package.json').scripts;
  const headings = new Map();
  for (const file of globSync(['*.md', 'docs/*.md', 'docs/history/README.md', 'scripts/**/*.md', 'src/**/*.md', 'worker/**/*.md', 'content/**/*.md', 'public/**/README.md'], { exclude: ['public/licenses'] })) {
    if (!allowed(file) || file === 'Dependency_Notices.md') continue;
    const text = read(file);
    for (const [, command] of text.matchAll(/\bnpm run ([\w:-]+)/g)) assert(Object.hasOwn(scripts, command), file + ' → ' + command);
    for (const [, target, fragment] of text.matchAll(/(?:\]\(|<(?:a|img) [^>]*?\b(?:href|src)=")([^\s)"#?]*)(?:#([^\s)"]+))?[)"]/g)) {
      if (/^[a-z]+:/i.test(target)) continue;
      const path = target ? join(dirname(file), decodeURIComponent(target)) : file;
      assert(allowed(path) && existsSync(path), file + ' → ' + path);
      if (!fragment || !path.endsWith('.md')) continue;
      if (!headings.has(path)) {
        const source = read(path);
        const ids = [...source.matchAll(/<a id="([^"]+)"/g)].map(match => match[1]);
        for (const [, title] of source.matchAll(/^#+ (.+)$/gm)) ids.push(title.toLowerCase().replace(/[^\p{L}\p{N}_ -]/gu, '').replaceAll(' ', '-'));
        headings.set(path, new Set(ids));
      }
      assert(headings.get(path).has(decodeURIComponent(fragment)), file + ' → ' + path + '#' + fragment);
    }
  }
});

test('installation icons have the declared square dimensions', () => {
  for (const [name, size] of [['apple-touch-icon', 180], ['icon-192', 192], ['icon-512', 512]]) {
    const png = readFileSync('public/' + name + '.png');
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [size, size], name);
  }
});

test('the teaching record covers six goals per level and skill with independent source roots', () => {
  const { cells } = json('docs/teaching-coverage-matrix.json');
  const expected = new Set();
  for (const level of ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']) {
    for (let goal = 1; goal <= 6; goal++) for (const skill of ['R', 'L']) expected.add(level + '-0' + goal + '-' + skill);
  }
  for (const cell of cells) {
    assert(expected.delete(cell.id), cell.id);
    assert.equal(cell.level, cell.id.slice(0, 2));
    assert.equal(cell.skill, cell.id.endsWith('-R') ? 'reading' : 'listening');
    assert.equal(cell.status, 'complete', cell.id);
    assert.deepEqual(cell.gaps, [], cell.id);
    const roots = new Set(cell.materials.map(material => material.rootId));
    assert(roots.size >= 2 && [...roots].every(Boolean), cell.id);
    assert.deepEqual(new Set(cell.independentApplication.roots), roots, cell.id);
    assert.equal(cell.independentApplication.sameOperation, true, cell.id);
    assert(cell.support.prerequisitePrompts.length <= 2, cell.id);
    const variants = cell.support.styles ? Object.values(cell.support.styles) : [cell.support];
    assert(variants.length && variants.every(item => item.teaching && item.workedExample), cell.id);
    assert(cell.questions.length && Object.keys(cell.evidence).length && cell.saveRecovery, cell.id);
  }
  assert.deepEqual([...expected], []);
});
