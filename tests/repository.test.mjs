import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, globSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { generatorInputs } from '../scripts/generator-inputs.ts';
import { checkReleaseConfig } from '../scripts/release-config.mjs';
import { allowed } from '../scripts/release-files.mjs';
import { teachingGaps, teachingGoals, teachingSpokenPairs, teachingTask } from '../scripts/teaching-coverage.mjs';
import { pageRoute } from '../src/shared/pageRoutes.ts';
import { docsPath } from '../src/shared/docs.ts';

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
  assert.equal(worker.assets.directory, './dist');
  checkReleaseConfig(worker);
  assert.equal(worker.send_metrics, false);
  assert.deepEqual(worker.routes, [{ pattern: 'lingfern.com', custom_domain: true }]);
});

test('the practice generator tracks assembly limits, reading order and imported JSON rules', () => {
  const inputs = new Set(generatorInputs);
  assert(inputs.has('src/shared/practiceWorkspace.ts'));
  assert(inputs.has('src/shared/resourceCatalogue.ts'));
  for (const file of inputs) {
    if (!file.endsWith('.ts')) continue;
    for (const [, source] of read(file).matchAll(/\bfrom\s*['"](\.{1,2}\/[^'"]+\.json)['"]/g)) {
      const rule = join(dirname(file), source).replaceAll('\\', '/');
      assert(inputs.has(rule), file + ' has an untracked generation rule: ' + rule);
    }
  }
});

test('OAuth pins the reviewed appearance script before building', () => {
  const integrity = 'sha256-' + createHash('sha256').update(readFileSync('public/appearance.js')).digest('base64');
  const pin = read('worker/oauth.ts').match(/^const appearanceIntegrity = '([^']+)';$/m)?.[1];
  assert.equal(pin, integrity, 'Review public/appearance.js and update appearanceIntegrity in worker/oauth.ts, then run npm run test:mcp');
});

test('portable preparation scripts match the bytes authorized by their consumers', () => {
  function verify(source, consumer, declaration) {
    const digest = createHash('sha256').update(readFileSync('scripts/' + source)).digest('hex');
    const declared = read('scripts/' + consumer).match(declaration)?.[1];
    assert.equal(digest, declared, `${source} differs from the reviewed input in ${consumer}`);
    return digest;
  }
  verify('listening-scale-colab.py', 'listening-fleurs-colab.py', /^HELPER_SHA256 = '([a-f0-9]+)'/m);
  const asr = 'listening-fleurs-asr-colab.py';
  verify('listening-asr-colab.py', asr, /'listening-asr-colab\.py': '([a-f0-9]+)'/);
  const driver = verify('listening-fleurs-colab.py', asr, /'listening-fleurs-colab\.py': '([a-f0-9]+)'/);
  const drivers = read('scripts/listening-fleurs-export.py').match(/^ACQUISITION_SHA256 = \{([^}]+)\}/m)?.[1];
  assert(drivers?.includes(`'${driver}'`), 'The acquisition driver cannot be verified during export');
  for (const consumer of ['reading-expansion-additional-colab.py', 'reading-expansion-scope-colab.py']) {
    verify('reading-expansion-colab.py', consumer, /sha256\(PARSER\.read_bytes\(\)\)\.hexdigest\(\)==\s*'([a-f0-9]+)'/);
  }
  verify('wikiquote-quotes.py', 'wikiquote-inputs.mjs', /'scripts\/wikiquote-quotes\.py':'([a-f0-9]+)'/);
  verify('wikiquote-religion-screen.py', 'wikiquote-inputs.mjs', /'scripts\/wikiquote-religion-screen\.py':'([a-f0-9]+)'/);
  verify('fleurs-listening-allowlist.json', 'listening-fleurs-colab.py', /^ALLOWLIST_SHA256 = '([a-f0-9]+)'/m);
  const { qualification } = json('scripts/fleurs-listening-allowlist.json');
  assert(qualification.accepted === 0 && qualification.rootId === null && qualification.doNotPublish === true);
  assert.equal(qualification.defaultStatus, 'held');
});

test('preview selects local authentication, isolated storage and no domain routes', () => {
  const { scripts } = json('package.json');
  assert.equal(scripts.preview, scripts['worker:dev']);
  assert.equal(scripts.preview, 'wrangler dev --env local --local --ip 127.0.0.1 --port 8787');
  const worker = json('wrangler.jsonc'), local = worker.env.local;
  assert.deepEqual(local.routes, []);
  assert.deepEqual(local.vars, { LOCAL_AUTH: 'true' });
  assert(!Object.hasOwn(worker.vars, 'LOCAL_AUTH'));
  assert.notEqual(local.name, worker.name);
  for (const [key, binding, field] of [['d1_databases', 'AUTH_DB', 'database_id'], ['kv_namespaces', 'OAUTH_KV', 'id']]) {
    assert.deepEqual(local[key].map(item => item.binding), [binding]);
    const [item] = local[key];
    assert.equal(item[field], field === 'id' ? '0'.repeat(32) : '00000000-0000-0000-0000-000000000000');
    assert(!item.remote && !item.preview_id && !item.preview_database_id);
  }
});

test('both workflows pin external actions and use the project Node version with no persisted checkout credentials', () => {
  for (const file of ['checks', 'deploy']) {
    const source = read(`.github/workflows/${file}.yml`);
    const steps = source.split(/^      - /m).slice(1).filter(step => /^(?: {8})?uses:/m.test(step));
    const actions = steps.map(step => {
      const ref = step.match(/^(?: {8})?uses: (\S+)@[0-9a-f]{40}(?:\s|$)/m);
      assert(ref, file + ': expected an immutable action reference');
      return ref[1];
    });
    assert.deepEqual(actions, ['actions/checkout', 'actions/setup-node', ...(file === 'deploy' ? ['actions/upload-artifact'] : [])]);
    assert.match(steps[0], /^          persist-credentials: false$/m);
    assert.match(steps[1], /^          node-version-file: \.nvmrc$/m);
    assert.equal([...source.matchAll(/^ *(- +)?uses:/gm)].length, steps.length);
  }
});

test('all language guides retain the same public destinations and isolate local preview links', () => {
  const guides = globSync('src/locales/*/messages.json').map(file => {
    const locale = file.split('/')[2];
    return locale === 'en' ? 'README.md' : 'docs/README.' + (locale === 'zh-Hans' ? 'zh-CN' : locale) + '.md';
  }).sort();
  assert.deepEqual(guides, ['README.md', ...globSync('docs/README.*.md')].sort());
  const routes = text => new Set([...text.matchAll(/\]\(https:\/\/lingfern\.com(\/[^)]*)?\)/g)].map(match => match[1] || '/'));
  const expected = routes(read('README.md'));
  assert(expected.has(docsPath()), 'Missing link to documentation');
  for (const path of expected) assert(path === '/' || path === docsPath() || pageRoute(path), 'Unknown page in guide: ' + path);
  const version = json('package.json').version;
  for (const file of guides) {
    const guide = read(file);
    const locale = file === 'README.md' ? 'en' : file.split('.')[1].replace('zh-CN', 'zh-Hans');
    const labels = json(`src/locales/${locale}/messages.json`);
    for (const [route, label] of [['/writing', labels.writing.title], ['/library/trees', labels.app.trees],
      ['/settings/growth', labels.growth.setting], ['/library/ipa', labels.app.ipa], ['/library/grammar', labels.app.grammar]]) {
      assert(guide.includes(`[${label}](https://lingfern.com${route})`), `${file} → ${route}: ${label}`);
    }
    const arrow = locale === 'ar' ? ' ← ' : ' → ';
    assert(guide.includes(`[${labels.app.settings}${arrow}${labels.writing.assistant}](https://lingfern.com/settings/assistant)`), file);
    assert(guide.includes([labels.writing.mcp, labels.writing.agentTitle].join(arrow)), file);
    assert(guide.includes('lingfern-agent.en.md)') && guide.includes(labels.writing.agentPrompt), file);
    for (const label of [labels.workspace.skip, labels.workspace.resumeAnswer]) {
      assert(guide.includes(`**${label}**`), `${file} → ${label}`);
    }
    assert(guide.includes([labels.treeDiagram.appearance.title, labels.treeDiagram.movementArrows].join(arrow)), file);
    assert(guide.includes([labels.structure.theory, labels.structure.language].join(arrow)), file);
    const treeGuide = locale === 'zh-Hans' ? 'docs/structure-tree.md' : `docs/site/${locale}/structure-tree.md`;
    for (const path of [file, treeGuide, `docs/site/${locale}/edit-trees.md`]) {
      const instructions = read(path);
      for (const key of ['copyPreamble', 'copyLatex', 'copyFullLatex', 'downloadTex']) {
        const label = labels.treeDiagram[key];
        assert(instructions.includes(`**${label}**`), `${path} → ${label}`);
      }
    }
    const { engine } = labels.offlineInstall;
    for (const label of [labels.structure.auto, engine.algorithm, engine.aj, engine.rules, engine.current, engine.reparse]) {
      assert(guide.includes(`**${label}**`), `${file} → ${label}`);
    }
    assert(guide.includes(labels.api.grade), file);
    assert.deepEqual(routes(guide), expected, file);
    const languages = guide.match(/<a id="readme-languages"><\/a>\s*<details>([\s\S]*?)<\/details>/)?.[1] ?? '';
    const translations = [...languages.matchAll(/<a href="([^"]+\.md)"/g)].map(([, path]) => join(dirname(file), path));
    assert.deepEqual(translations.sort(), guides, file);
    const contents = guide.match(/<a id="readme-contents"><\/a>\s*<details>([\s\S]*?)<\/details>/)?.[1] ?? '';
    const sections = [...guide.matchAll(/<a id="(readme-[\w-]+)"><\/a>\s*#{2,3} (.+)/g)];
    assert.deepEqual([...contents.matchAll(/\[([^\]]+)\]\(#(readme-[\w-]+)\)/g)].map(m => [m[2], m[1]]),
      sections.map(([, id, title]) => [id, title]), file + ' contents');
    assert(guide.includes('writing.md#github-sync)'), file);
    assert(guide.includes('writing-docx.md)'), file);
    assert(!guide.includes('Lingfern ' + version) && !guide.includes('Lingfern v' + version), file);
    assert.doesNotMatch(guide.replace(/<a id="readme-development">[\s\S]*?(?=<a id=)/, ''), /https?:\/\/(?:localhost|127\.0\.0\.1)\b/i, file);
  }
});

test('the public documentation catalogue covers the current manuals in every language', () => {
  const list = json('docs/site/catalogue.json');
  const sources = list.filter(entry => entry.source).map(entry => entry.source).sort();
  const manuals = globSync(['*.md', 'docs/*.md', 'scripts/**/*.md', 'worker/**/*.md', 'content/**/*.md', 'public/**/README.md'])
    .filter(path => allowed(path) && !['AGENTS.md', 'Dependency_Notices.md', 'README.md'].includes(path)
      && !/^docs\/README\./.test(path) && !path.endsWith('-NOTICE.md') && !/^public\/licenses\/[^/]+@/.test(path));
  assert.deepEqual(sources, manuals.sort());
  for (const { source, digest } of list) {
    if (source) assert.equal(createHash('sha256').update(readFileSync(source)).digest('hex'), digest, source);
  }
  for (const path of globSync('src/locales/*/messages.json')) {
    const locale = path.split('/')[2];
    const translations = list.filter(d => d.kind === 'tutorial' || (d.source && d.original !== locale));
    const files = translations.map(d => `docs/site/${locale}/${d.slug}.md`);
    assert.deepEqual(globSync(`docs/site/${locale}/*.md`).sort(), files.sort(), locale);
    assert(existsSync(`docs/site/ui/${locale}.json`));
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

test('the corpus rebuild verifies the source packs and final catalogue before reporting success', () => {
  const { scripts } = json('package.json');
  const steps = scripts['corpus:rebuild-packs'].split(' && ').map(step => /^npm run ([\w:-]+)$/.exec(step)?.[1]);
  assert.deepEqual(steps, ['corpus:source-packs', 'offline:manifest', 'packs:build', 'resources:catalogue', 'corpus:source-check', 'resources:check']);
  for (const key of steps) assert(Object.hasOwn(scripts, key), key);
});

test('only completion receives token metadata when auditing annotated passages', () => {
  const excerpt = { text: 'The library opened in 1991.', language: { tokens: [] } };
  const capture = (...args) => args;
  const detectors = { sequence: capture, table: capture, completion: capture };
  for (const name of ['sequence', 'table']) {
    assert.deepEqual(teachingTask(detectors, name, excerpt, true), [excerpt.text, 0]);
  }
  assert.deepEqual(teachingTask(detectors, 'completion', excerpt, true, 'book'), [excerpt.text, 0, excerpt.language, true, 'book']);
  const recording = { ...excerpt, audio: { duration: 18 } };
  assert.deepEqual(teachingTask(detectors, 'completion', recording, true, 'voice'), [excerpt.text, 0, excerpt.language, false, 'voice']);
});

test('coverage requires a sample with an independent application of the same operation', () => {
  const roots = ['book', 'article'], sample = { sameOperationApplication: true };
  const gaps = teachingGaps([
    { name: 'missing', roots },
    { name: 'related', roots: ['book'], sample },
    { name: 'fallback', roots, sample: { sameOperationApplication: false } },
    { name: 'complete', roots, sample },
  ]);
  assert.deepEqual(gaps.map(gap => gap.name), ['missing', 'related', 'fallback']);
});

test('supplementary listening samples use runtime operations, qualified limits and different works', () => {
  const source = (rootId, qualityFlags = []) => ({ rootId, sourceHash: 'hash', clips: [{ rootId, audio: { duration: 150 }, qualityFlags }] });
  const banks = [{ records: [source('a'), source('a'), source('b', ['held']), source('c')] }];
  const rules = {
    listeningWork: ({ source }) => source.rootId,
    qualifiedLongSeconds: (installed, level, seconds) => installed === banks && seconds === 75 ? 196 : seconds,
    admittedLongClip: clip => ({ rootId: clip.rootId, sourceHash: 'hash', runtimeTargets: ['C1'], operation: 'choice:reference' }),
  };
  const runtime = {
    spokenCapabilities: () => () => ({ shared: ['choice:reference'], specific: { C1: ['matching:example'] } }),
    spokenCorpusLesson: (first, seen, seed, limit, level, topics, kind, operation, [second]) =>
      [first.records[0].rootId, second.records[0].rootId, kind, operation, limit],
  };
  const sample = teachingSpokenPairs(banks, rules, runtime);
  assert.deepEqual(sample('C1', 75).map(row => row.lesson), [
    ['a', 'c', 'choice', 'choice:reference', 196], ['a', 'c', 'matching', 'matching:example', 196],
  ]);
  assert.deepEqual(sample('C1', 35), []);
  assert.deepEqual(sample('B2', 75), []);
  assert.deepEqual(teachingSpokenPairs(banks, rules, { ...runtime, spokenCorpusLesson: () => undefined })('C1', 75), []);
});

test('the teaching record covers six goals per level and skill with independent source roots', () => {
  const { cells } = json('docs/teaching-coverage-matrix.json');
  const rows = teachingGoals(cells.toReversed()).split('\n').slice(2);
  const goals = new Map(rows.map(row => {
    const [, id, goal, reading, listening] = row.split('|').map(field => field.trim());
    return [id, { goal, reading, listening }];
  }));
  assert.equal(goals.size, 36);
  for (const cell of cells) {
    const row = goals.get(cell.id.slice(0, -2));
    assert.equal(row.goal, cell.goal, cell.id);
    assert.equal(row[cell.skill], cell.actionableGoal['zh-Hans'], cell.id);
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
  assert.throws(() => teachingGoals(cells.slice(1)));
  assert.throws(() => teachingGoals([...cells, cells[0]]), /Duplicate/);
});
