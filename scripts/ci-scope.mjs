import assert from 'node:assert/strict';
import { appendFile, readFile, writeFile, access } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const browser = names => names.split(' ').map(name => `tests/browser/${name}.spec.ts`);
const controls = browser('desktop-layout nav-display picker modal-surfaces learning-layout reference button-feedback arabic-layout refresh-paint theme-palettes control-stability disclosure-motion surface-motion group-option-motion');
const targets = {
  'style.css': controls,
  'MaterialWorkspace.css': browser('learning-layout reader-ui material-workspace question-sheet-keyboard'),
  'Welcome.tsx': browser('onboarding'), 'Welcome.css': browser('onboarding'),
  'About.tsx': browser('about'), 'aboutCopy.ts': browser('about'), 'GutenbergLicence.tsx': browser('about reference'),
  'Fern.tsx': browser('fern'), 'NavIcon.tsx': browser('nav-display'),
  'PlaybackIcon.tsx': browser('listening'),
  'SettingsPicker.tsx': browser('picker theme-metadata practice-options theme-palettes settings-picker-toggle writing-picker-scroll'),
  'touchFeedback.ts': browser('touch-feedback nav-display button-feedback'),
  'cardInteraction.ts': browser('touch-feedback task-detail-motion'),
  'scrollbarVisibility.ts': browser('scrollbars'),
  'modal.ts': browser('modal-surfaces question-sheet-keyboard surface-motion'),
  'useTaskDialog.ts': browser('modal-surfaces task-detail practice-options task-detail-motion'),
  'IpaChart.css': browser('ipa-tables ipa-view-switch'),
};
export const uiTargets = Object.fromEntries(Object.entries(targets).map(([name, tests]) => ['src/app/' + name, tests]));
uiTargets['public/ui-tokens.css'] = controls;
const uiTestFiles = ['tests/locales.test.ts', 'tests/localeLoading.test.ts', 'tests/fern.test.ts', 'tests/settingsPickerPosition.test.ts', 'tests/palettes.test.ts', 'tests/initial-interface.test.ts', 'tests/pressable-controls.test.ts'];
// Check translated controls without narrowing changes to the docs suite itself.
const unitTargets = [...uiTestFiles, 'tests/docs.test.ts'];
const browserTargets = new Set([...Object.values(uiTargets).flat(), ...browser('locales')]);
// Guides and translations ship with the site.
const document = name => name === 'AGENTS.md' || (name.startsWith('docs/history/') && name.endsWith('.md'));
export const full = () => ({ kind: 'full', browser: [], units: [] });
const validPath = name => typeof name === 'string' && !name.includes('\\') && ![...name].some(char => char < ' ')
  && name.split('/').every(part => part && part !== '.' && part !== '..');

export async function classifyChanges(files, read = async () => { throw Error('Missing version snapshots'); }) {
  if (!Array.isArray(files) || !files.length || files.length >= 300) return full();
  const selected = new Set(), versions = [];
  for (const file of files) {
    if (!file || !validPath(file.filename) || !['added', 'modified', 'removed', 'renamed'].includes(file.status)) return full();
    if (file.status === 'renamed' ? !validPath(file.previous_filename) : file.previous_filename !== undefined) return full();
    if (document(file.filename) && (!file.previous_filename || document(file.previous_filename))) continue;
    if (file.status !== 'modified' && file.status !== 'added') return full();
    const name = file.filename;
    if (['package.json', 'package-lock.json'].includes(name) && file.status === 'modified') { versions.push(name); continue; }
    if (Object.hasOwn(uiTargets, name)) { uiTargets[name].forEach(test => selected.add(test)); continue; }
    if (/^src\/locales\/[\w-]+\/(messages|teaching)\.json$/.test(name)) { browser('locales').forEach(test => selected.add(test)); continue; }
    if (browserTargets.has(name)) { selected.add(name); continue; }
    if (uiTestFiles.includes(name)) continue;
    return full();
  }
  for (const name of versions) {
    const snapshots = await Promise.all(['base', 'head'].map(async ref => JSON.parse(await read(name, ref))));
    for (const value of snapshots) {
      delete value.version;
      if (name === 'package-lock.json') delete value.packages?.['']?.version;
    }
    if (JSON.stringify(snapshots[0]) !== JSON.stringify(snapshots[1])) return full();
  }
  if (!selected.size && !versions.length && files.every(file => document(file.filename))) return { kind: 'docs', browser: [], units: [] };
  return { kind: 'ui', browser: [...new Set([...browser('desktop-layout'), ...selected])].sort(), units: [...unitTargets] };
}

const shaPattern = /^[a-f0-9]{40}$/;
export function successfulMain(run, repository) {
  return Number.isSafeInteger(run.id) && run.id > 0 && run.repository?.full_name === repository && shaPattern.test(run.head_sha) && run.head_branch === 'main' && run.path?.split('@')[0] === '.github/workflows/checks.yml' && run.name === 'Checks' && ['push', 'workflow_dispatch'].includes(run.event) && run.status === 'completed' && run.conclusion === 'success';
}

export function verifiedBaseline(runs, repository, base) {
  const matching = runs.filter(run => run.head_sha === base && run.head_branch === 'main'
    && run.path?.split('@')[0] === '.github/workflows/checks.yml');
  if (!matching.length || matching.some(run => run.status !== 'completed')) return false;
  for (const run of matching) assert(Number.isFinite(Date.parse(run.updated_at)), 'Missing baseline timestamp');
  const latest = Math.max(...matching.map(run => Date.parse(run.updated_at)));
  return matching.every(run => Date.parse(run.updated_at) < latest || successfulMain(run, repository));
}

export async function compareScope(get, repository, base, head) {
  assert(shaPattern.test(base) && shaPattern.test(head));
  const comparison = await get(`/repos/${repository}/compare/${base}...${head}?per_page=1`);
  assert(['ahead', 'identical'].includes(comparison.status) && comparison.merge_base_commit?.sha === base, 'Unverified ancestry');
  if (comparison.status === 'identical') return full();
  const read = async (name, ref) => {
    const result = await get(`/repos/${repository}/contents/${name}?ref=${ref === 'base' ? base : head}`);
    assert(result.encoding === 'base64' && result.size > 0 && result.size < 2 * 1024 * 1024);
    const bytes = Buffer.from(result.content, 'base64');
    assert.equal(bytes.length, result.size, 'Incomplete package metadata');
    return bytes.toString('utf8');
  };
  return classifyChanges(comparison.files, read);
}

export async function selectScope(get, repository, head) {
  const { workflow_runs: runs } = await get(`/repos/${repository}/actions/workflows/checks.yml/runs?branch=main&per_page=100`);
  assert(Array.isArray(runs));
  const baseline = runs.find(run => run.head_sha !== head && run.head_branch === 'main');
  assert(baseline && verifiedBaseline(runs, repository, baseline.head_sha), 'No verified main baseline');
  return { ...await compareScope(get, repository, baseline.head_sha, head), base: baseline.head_sha };
}

export function githubGet(repository, token) {
  assert(/^[\w.-]+\/[\w.-]+$/.test(repository));
  return async pathname => {
    assert(token && pathname.startsWith(`/repos/${repository}/`) && !pathname.includes('..' + '/'));
    const response = await fetch('https://api.github.com' + pathname, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }, redirect: 'error', signal: AbortSignal.timeout(15000) });
    assert(response.ok, `Verification metadata unavailable (${response.status})`);
    return response.json();
  };
}

export function canScope(repository, event, attempt, headRepository, baseRef) {
  return repository === 'euanylin/lingfern' && attempt === '1' && (event === 'push' || event === 'pull_request' && headRepository === repository && baseRef === 'main');
}

export function assertPlan(plan, head) {
  assert(shaPattern.test(head) && plan.head === head && shaPattern.test(plan.base) && ['docs', 'ui', 'full'].includes(plan.kind));
  if (plan.kind !== 'full') assert(plan.base !== head && plan.base !== '0'.repeat(40));
  if (plan.kind === 'ui') {
    assert.deepEqual(plan.units, unitTargets);
    assert(Array.isArray(plan.browser) && plan.browser.includes('tests/browser/desktop-layout.spec.ts'));
    assert(plan.browser.every(path => browserTargets.has(path)) && new Set(plan.browser).size === plan.browser.length);
  } else {
    assert.deepEqual(plan.browser, []);
    assert.deepEqual(plan.units, []);
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const [mode] = process.argv.slice(2), file = resolve(process.env.RUNNER_TEMP ?? '/tmp', 'lingfern-ci-plan.json');
  assert(process.argv.length === 3 && ['--select', '--assert', '--run-ui'].includes(mode));
  if (mode === '--select') {
    let plan = { ...full(), base: '0'.repeat(40) };
    const { GITHUB_REPOSITORY: repository, GITHUB_SHA: head, GITHUB_TOKEN: token, GITHUB_EVENT_NAME: event, GITHUB_RUN_ATTEMPT: attempt } = process.env;
    assert(shaPattern.test(head));
    if (canScope(repository, event, attempt, process.env.CI_HEAD_REPOSITORY, process.env.GITHUB_BASE_REF)) {
      try { plan = await selectScope(githubGet(repository, token), repository, head); }
      catch { console.warn('Scope evidence unavailable; running full checks.'); }
    }
    await writeFile(file, JSON.stringify({ ...plan, head }));
    await appendFile(process.env.GITHUB_OUTPUT, `kind=${plan.kind}\nbase=${plan.base}\n`);
    console.log(JSON.stringify({ ...plan, head }));
  } else {
    const plan = JSON.parse(await readFile(file, 'utf8'));
    assertPlan(plan, process.env.GITHUB_SHA);
    if (mode === '--run-ui') {
      assert.equal(plan.kind, 'ui');
      for (const name of [...plan.browser, ...plan.units]) await access(name);
      for (const args of [['node_modules/vitest/vitest.mjs', 'run', ...plan.units], ['node_modules/@playwright/test/cli.js', 'test', ...plan.browser]]) {
        const result = spawnSync(process.execPath, args, { stdio: 'inherit' });
        if (result.error) throw result.error;
        assert.equal(result.status, 0, 'Scoped regression failed');
      }
    }
  }
}
