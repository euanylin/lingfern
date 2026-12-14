import assert from 'node:assert/strict';
import { appendFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { compareScope, githubGet, verifiedBaseline } from './ci-scope.mjs';

export const buildSteps = ['Run npm ci', 'Run npm run lint', 'Check public source', 'Run npm run build', 'Inspect public build', 'Run npm run deploy:check', 'Run npx playwright install --with-deps chromium webkit', 'Check local Worker routes and assets'];
export const fullSteps = [...buildSteps, 'Run npm test', 'Run npm run test:sync', 'Run npm run test:mcp', 'Run npm run test:e2e', 'Run npm run test:offline', 'Service Worker update safety'];
export { fullSteps as verificationSteps };
export const uiSteps = [...buildSteps, 'Run safety guards', 'Run scoped UI checks'];

function checksSource(run, repository, sha) {
  return Number.isSafeInteger(run.id) && run.id > 0 && run.repository?.full_name === repository && run.head_sha === sha && run.path?.split('@')[0] === '.github/workflows/checks.yml' && run.name === 'Checks' && ['push', 'workflow_dispatch'].includes(run.event);
}

export function successfulChecks(run, repository, sha) {
  return checksSource(run, repository, sha) && run.status === 'completed' && run.conclusion === 'success';
}

const selectStep = 'Select verification scope';
const reuseStep = 'Reuse verification for the identical source';

function completedJob(job, run) {
  return job?.name === 'checks' && job.run_id === run.id && job.head_sha === run.head_sha
    && Number.isSafeInteger(run.run_attempt) && run.run_attempt > 0 && job.run_attempt === run.run_attempt
    && job.status === 'completed' && job.conclusion === 'success' && Array.isArray(job.steps)
    && job.steps.every(step => step.status === 'completed' && ['success', 'skipped'].includes(step.conclusion));
}

function hasResult(job, name, conclusion = 'success') {
  const matches = job.steps.filter(step => step.name === name);
  return matches.length === 1 && matches[0].conclusion === conclusion;
}

function checkedScope(job, run) {
  if (!completedJob(job, run) || !hasResult(job, selectStep)) return;
  const markers = job.steps.map(step => /^Verify (docs|ui|full) scope from ([a-f0-9]{40})$/.exec(step.name)).filter(Boolean);
  if (markers.length !== 1 || !hasResult(job, markers[0][0])) return;
  const [, scope, base] = markers[0];
  const required = scope === 'full' ? fullSteps : scope === 'ui' ? uiSteps : [];
  if (required.every(name => hasResult(job, name))) return { scope, base };
}

export function fullChecksJob(job, run) {
  return checkedScope(job, run)?.scope === 'full';
}

async function sourceRuns(get, repository, sha) {
  const { workflow_runs: runs, total_count: count } = await get(`/repos/${repository}/actions/runs?head_sha=${sha}&per_page=100`);
  assert(Array.isArray(runs) && count === runs.length, 'Incomplete source run history');
  return runs;
}

export async function scopedChecksJob(job, run, get, repository) {
  const proof = checkedScope(job, run);
  if (!proof) return;
  const { scope, base } = proof;
  if (scope !== 'full') {
    assert(base !== run.head_sha && verifiedBaseline(await sourceRuns(get, repository, base), repository, base), 'Scoped checks need a verified main baseline');
    const expected = await compareScope(get, repository, base, run.head_sha);
    assert.equal(expected.kind, scope, 'Scope does not cover the complete source change');
  }
  return scope;
}

export async function findVerification(get, repository, sha, currentRun) {
  const history = await sourceRuns(get, repository, sha);
  const matching = history.filter(run => run.id !== currentRun && checksSource(run, repository, sha));
  if (matching.some(run => run.status !== 'completed')) return {};
  const updated = run => { const time = Date.parse(run.updated_at); assert(Number.isFinite(time), 'Verification timestamp missing'); return time; };
  // A cached success must not hide later unsuccessful verification.
  const failedAt = Math.max(0, ...matching.filter(run => run.conclusion !== 'success').map(updated));
  const runs = matching.filter(run => successfulChecks(run, repository, sha) && updated(run) > failedAt)
    .sort((a, b) => Number(b.head_branch === 'main') - Number(a.head_branch === 'main') || updated(b) - updated(a));
  // Prefer direct main evidence. Read each candidate job only once per invocation.
  const main = runs.find(run => run.head_branch === 'main');
  let checkedMain;
  for (const run of runs) {
    const { jobs, total_count: count } = await get(`/repos/${repository}/actions/runs/${run.id}/jobs?per_page=100`);
    assert(Array.isArray(jobs) && count === jobs.length);
    if (jobs.length !== 1) continue;
    const job = jobs[0];
    const scope = await scopedChecksJob(job, run, get, repository);
    if (scope) return { verified: run.id, scope, main: run === main ? main.id : checkedMain };
    // The reuse lookup also runs on fresh checks. Only an explicitly skipped
    // selector can attest reuse, and a separate run must still prove the SHA.
    if (run !== main || run.event !== 'push' || run.run_attempt !== 1 || !completedJob(job, run)) continue;
    if (!hasResult(job, reuseStep) || !hasResult(job, selectStep, 'skipped')) continue;
    const ranChecks = job.steps.some(step => step.conclusion === 'success'
      && (step.name.startsWith('Verify ') || fullSteps.includes(step.name) || uiSteps.includes(step.name)));
    if (!ranChecks) checkedMain = run.id;
  }
  return {};
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const [mode] = process.argv.slice(2);
  assert(process.argv.length === 3 && ['--reuse', '--require-main'].includes(mode));
  const { GITHUB_REPOSITORY: repository, GITHUB_SHA: sha, GITHUB_TOKEN: token, GITHUB_OUTPUT: output, GITHUB_RUN_ID: runId, GITHUB_EVENT_NAME: event, GITHUB_RUN_ATTEMPT: attempt } = process.env;
  assert(/^[a-f0-9]{40}$/.test(sha ?? '') && /^\d+$/.test(runId ?? '') && output);
  const get = githubGet(repository, token);
  let proof = {};
  if (mode === '--require-main') {
    assert(repository === 'euanylin/lingfern' && event === 'workflow_dispatch');
    assert.equal((await get(`/repos/${repository}/git/ref/heads/main`)).object.sha, sha, 'Deploy only the current protected main');
    proof = await findVerification(get, repository, sha, Number(runId));
    assert(proof.verified && proof.main, 'This exact source needs successful scope-appropriate Checks and protected-main Checks before deployment');
  } else if (repository === 'euanylin/lingfern' && event === 'push' && attempt === '1') {
    try { proof = await findVerification(get, repository, sha, Number(runId)); }
    catch { console.warn('Verification evidence unavailable; selecting fresh checks.'); }
  }
  await appendFile(output, `run_id=${proof.verified ?? ''}\nmain_run_id=${proof.main ?? ''}\nscope=${proof.scope ?? 'full'}\n`);
  console.log(JSON.stringify({ source: sha, verifiedChecksRun: proof.verified ?? null, checksScope: proof.scope ?? null, mainChecksRun: proof.main ?? null, freshChecksRequired: !proof.verified }));
}
