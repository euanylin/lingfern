import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { expect, it } from 'vitest';

it('rejects ambiguous report modes, paths outside the evidence directory and existing reports before sampling', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'lingfern-teaching-'));
  const script = resolve('scripts/check-starting-points.mjs');
  const samples = 'private/corpus/starting-point-verification.json';
  const coverage = 'private/corpus/teaching-existing.json';
  try {
    mkdirSync(join(cwd, 'private/corpus'), { recursive: true });
    for (const file of [samples, coverage]) writeFileSync(join(cwd, file), 'retained');
    const reject = (args: string[], message: string) => {
      const result = spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' });
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(message);
    };
    reject([], 'Use a fresh --output=');
    reject(['--installed', '--output=private/corpus/../other.json'], 'Use a fresh --output=');
    reject(['--coverage'], 'Use a fresh --coverage-output=');
    reject(['--coverage', '--coverage-output=' + coverage], 'Use a fresh --coverage-output=');
    reject(['--coverage-output=' + coverage], 'Run --coverage');
    reject(['--coverage', '--installed'], 'Run --coverage');
    for (const file of [samples, coverage]) expect(readFileSync(join(cwd, file), 'utf8')).toBe('retained');
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
