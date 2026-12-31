import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const checkout = fileURLToPath(new URL('../', import.meta.url));
const args = process.argv.slice(2);
const inputs = ['index.html', 'sw.js'];
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
async function fingerprints(dir) {
  return Object.fromEntries(await Promise.all(inputs.map(async file => [file, sha256(await readFile(join(dir, file)))])));
}
function validateBuild(build) {
  assert.match(build.commit, /^[a-f0-9]{40}$/, 'Expected the full source commit SHA');
  assert.match(build.node, /^v?\d+\.\d+\.\d+$/, 'Expected the Node version used to build the artifacts');
  assert.match(build.lockfileSha256, /^[a-f0-9]{64}$/, 'Expected the SHA-256 of the lockfile used to build');
  assert(typeof build.command === 'string' && build.command.trim(), 'Record the actual build command and relevant flags');
  return build;
}
const sidecar = dir => resolve(dir) + '.sw-matrix.json';
async function verify(dir) {
  assert(isAbsolute(dir), 'Archived dist paths must be absolute');
  const meta = validateBuild(JSON.parse(await readFile(sidecar(dir), 'utf8')));
  assert.deepEqual(await fingerprints(dir), meta.fingerprints, 'Production artifacts do not match their recorded fingerprints');
  return meta;
}

if (args[0] === '--record') {
  assert.equal(args.length, 6, 'Usage: node tests/sw-update-matrix.mjs --record DIST COMMIT NODE LOCK_SHA256 BUILD_COMMAND');
  const [, input, commit, node, lockfileSha256, command] = args;
  const dir = resolve(input);
  const manifest = validateBuild({ commit, node, lockfileSha256, command, fingerprints: await fingerprints(dir) });
  await writeFile(sidecar(dir), JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx' });
  console.log('Recorded build evidence: ' + sidecar(dir));
} else {
  assert(args.length === 1 || args.length === 2,
    'Usage: LINGFERN_SW_TEST_DIST=/abs/new node tests/sw-update-matrix.mjs /abs/old [/abs/old-with-changed-lazy-chunk]');
  const current = resolve(process.env.LINGFERN_SW_TEST_DIST ?? join(checkout, 'dist'));
  const [previous, retained = previous] = args;
  const [build, old, retired] = await Promise.all([current, previous, retained].map(verify));
  for (const predecessor of [old, retired]) {
    assert.notEqual(build.commit, predecessor.commit, 'Use a distinct source commit for the predecessor');
    assert.notEqual(build.fingerprints['index.html'], predecessor.fingerprints['index.html'], 'Use a different built application, not the same artifact copied twice');
  }
  console.log(JSON.stringify({ testRunnerNode: process.version, current: build, previous: old, retained: retired }, null, 2));
  const cases = [
    [], // default also imports sw-asset-history.mjs
    ['--settings-only'],
    ['--writing-recovery'],
    ['--native-writing-recovery'],
    ['--writing-revision-conflict'],
    ['--schema-connections'],
    ['--archived-active'],
    ['--previous-dist=' + previous, '--learning-recovery=listening'],
    ['--previous-dist=' + previous, '--learning-recovery=combined'],
    ['--previous-dist=' + previous],
    ['--previous-dist=' + previous, '--install-offline'],
    ['--previous-dist=' + retained, '--retained-tab'],
  ];
  for (const flags of cases) {
    console.log('Update matrix: ' + (flags.join(' ') || 'default'));
    const run = spawnSync(process.execPath, [join(checkout, 'tests/sw-update.mjs'), ...flags], {
      cwd: checkout, env: { ...process.env, LINGFERN_SW_TEST_DIST: current }, stdio: 'inherit', timeout: 20 * 60 * 1000,
    });
    if (run.error || run.status !== 0) {
      console.error('Update matrix case failed: ' + (run.error?.message ?? (run.signal || run.status)));
      process.exitCode = 1;
    }
  }
}
