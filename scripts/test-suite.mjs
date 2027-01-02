import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';

// These tests depend on retained originals outside the public source export.
const evidenceNode = [
  'tests/bccampus-reading-corpus.test.mjs',
  'tests/continued-listening.test.mjs',
  'tests/corpus.test.mjs',
  'tests/fixture-audio-evidence.test.mjs',
  'tests/gutenberg-expansion.test.mjs',
  'tests/gutenberg-long-reading.test.mjs',
  'tests/open-reading-corpus.test.mjs',
  'tests/recovered-listening.test.mjs',
  'tests/short-listening.test.mjs',
];
const evidenceVitest = [
  'tests/approximateDuration.test.ts',
  'tests/concessiveRelation.test.ts',
  'tests/condition.test.ts',
  'tests/corpus-complex-pragmatics.test.ts',
  'tests/corpus-disagreement-synthesis.test.ts',
  'tests/corpus-faithful-paraphrase.test.ts',
  'tests/corpus-implicit-intention.test.ts',
  'tests/corpus-information-density.test.ts',
  'tests/corpus-layered-position.test.ts',
  'tests/corpus-load.test.ts',
  'tests/corpus-nuanced-meaning.test.ts',
  'tests/corpus-rhetorical-function.test.ts',
  'tests/dialogueViewpoints.test.ts',
  'tests/gutenberg-long-concession.test.ts',
  'tests/necessaryPurpose.test.ts',
  'tests/negatedNecessity.test.ts',
  'tests/politeContext.test.ts',
  'tests/politeRequest.test.ts',
  'tests/qualifiedTiming.test.ts',
  'tests/scopedCalendar.test.ts',
];

const [suite, ...vitestArgs] = process.argv.slice(2);
assert(['portable', 'source-evidence'].includes(suite), 'Choose portable or source-evidence');
for (const path of [...evidenceNode, ...evidenceVitest]) assert(existsSync(path), 'Missing test: ' + path);

function run(args) {
  const result = spawnSync(process.execPath, args, { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

const portable = suite === 'portable';
const nodeTests = portable
  ? readdirSync('tests').filter(name => name.endsWith('.test.mjs')).sort().map(name => 'tests/' + name).filter(path => !evidenceNode.includes(path))
  : evidenceNode;
run(['--test', ...nodeTests]);
if (portable) run(['scripts/additional-corpus.mjs', '--test']);
const selection = portable ? evidenceVitest.flatMap(path => ['--exclude', path]) : evidenceVitest;
run(['node_modules/vitest/vitest.mjs', 'run', ...selection, ...vitestArgs]);
