import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { replaceBuildRoots } from '../src/shared/portableWasm.ts';
import { hasBuildPath } from './build-paths.mjs';

// Staging only. Never overwrite a published asset or patch an unknown build.
const [input, output] = process.argv.slice(2);
assert(input && output, 'Usage: node scripts/portable-wasm.mjs INPUT NEW_OUTPUT');
const bytes = await readFile(input);
replaceBuildRoots(bytes, createHash('sha256').update(bytes).digest('hex'));
assert(WebAssembly.validate(bytes) && !hasBuildPath(bytes), 'Invalid portable WASM');
await writeFile(output, bytes, { flag: 'wx' });
