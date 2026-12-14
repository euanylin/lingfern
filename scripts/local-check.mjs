import { execFileSync, spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { availableParallelism, totalmem } from 'node:os';
import { parseArgs } from 'node:util';
import { classifyChanges, full } from './ci-scope.mjs';
import { allowed } from './release-files.mjs';

export async function localScope(output, read) {
  // --no-renames gives both paths as separate records. Never split paths on spaces or newlines.
  if (!output.endsWith('\0')) return full();
  const changes = [];
  for (const record of output.slice(0, -1).split('\0')) {
    const code = record.slice(0, 2), filename = record.slice(3);
    if (record[2] !== ' ' || !['??', 'A ', ' M', 'M ', ' D', 'D '].includes(code)) return full();
    // Retained originals and archived evidence can outnumber the public checkout changes.
    if (code === '??' && !allowed(filename) && (filename.startsWith('docs/history/') || /^content\/(?:[^/]+\/)*raw\//.test(filename))) continue;
    const status = code.includes('D') ? 'removed' : code.includes('M') ? 'modified' : 'added';
    changes.push({ filename, status });
  }
  return classifyChanges(changes, read);
}

async function workingTreeScope() {
  const git = (...args) => execFileSync('git', ['--no-optional-locks', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    const head = git('rev-parse', '--verify', 'HEAD').trim();
    const status = git('status', '--porcelain=v1', '-z', '--untracked-files=all', '--no-renames', '--', '.');
    return await localScope(status, (name, ref) => ref === 'base' ? git('show', head + ':' + name) : readFile(name, 'utf8'));
  } catch {
    console.warn('Working tree comparison unavailable. Running full checks.');
    return full();
  }
}

export function commandsFor(scope, { browser = false, parallel = false, serial = false } = {}) {
  const npm = (task, ...args) => ['npm', 'run', task, ...args];
  if (scope.kind === 'docs') return [npm('check:repo')];
  const ui = scope.kind === 'ui';
  const tests = ui ? [
    npm('check:workflow'),
    ['node', 'node_modules/vitest/vitest.mjs', 'run', ...scope.units],
  ] : [parallel && !serial ? ['npm', 'test', '--', '--maxWorkers=3'] : ['npm', 'test']];
  const commands = [
    npm('lint'), ...tests, npm('release:files', '--', '--check'), npm('build'), npm('check:dist'),
    npm('deploy:check'), npm('test:worker', '--', '--isolated'),
  ];
  if (browser) {
    if (!ui) commands.push(npm('test:sync'), npm('test:mcp'));
    const args = ui ? [...scope.browser] : [];
    if (serial) args.push('--workers=1');
    commands.push(npm('test:e2e', ...(args.length ? ['--', ...args] : [])));
    if (!ui) commands.push(npm('test:offline'), ['node', 'tests/sw-update.mjs']);
  }
  return commands;
}

if (import.meta.main) {
  const { values } = parseArgs({ options: {
    plan: { type: 'boolean' }, full: { type: 'boolean' }, browser: { type: 'boolean' }, serial: { type: 'boolean' },
  } });
  const scope = values.full ? full() : await workingTreeScope();
  // Leave headroom for large reading banks. CI and the standalone suites retain their own settings.
  const parallel = !process.env.CI && availableParallelism() >= 6 && totalmem() >= 16 * 1024 ** 3;
  const commands = commandsFor(scope, { browser: values.browser, serial: values.serial, parallel });
  console.log(`Local ${scope.kind} checks on Node ${process.versions.node}${values.plan ? ' (plan only)' : ''}`);
  const started = performance.now();
  for (const [command, ...args] of commands) {
    const label = [command, ...args].join(' ');
    console.log(`> ${label}`);
    if (values.plan) continue;
    const stage = performance.now();
    const child = spawnSync(command === 'node' ? process.execPath : command, args, { stdio: 'inherit' });
    if (child.error) throw child.error;
    if (child.status !== 0) {
      console.error(`Failed: ${label} (${child.signal ?? child.status}). Remaining checks did not run.`);
      process.exit(child.status ?? 1);
    }
    console.log(`Passed ${label} in ${((performance.now() - stage) / 1000).toFixed(1)}s`);
  }
  if (!values.plan) console.log(`Passed ${commands.length} checks in ${((performance.now() - started) / 1000).toFixed(1)}s.`);
  if (!values.browser && scope.kind !== 'docs') console.log('Browser checks excluded. Add --browser to include them.');
}
