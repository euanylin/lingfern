import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, rename, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Use UDPipe 1.3.1 and Emscripten 6.0.1 for the bundled Worker.
if (process.argv.length !== 3 || !process.argv[2]) throw new Error('Usage: node scripts/build-udpipe.mjs <udpipe-source>');
const source = resolve(process.argv[2], 'src_lib_only');
const binding = fileURLToPath(new URL('../public/tree-parser/binding.cpp', import.meta.url));
execFileSync('make', ['-C', source, 'udpipe.cpp'], { stdio: 'inherit' });

// Stage matching JS and Wasm files together without replacing installed resources.
const stage = await mkdtemp(join(tmpdir(), 'lingfern-udpipe-'));
execFileSync('em++', [
  '-Oz', '-std=c++17', join(source, 'udpipe.cpp'), binding, '-I' + source, '--bind',
  '-s', 'MODULARIZE=1', '-s', 'EXPORT_ES6=1', '-s', 'EXPORT_NAME=createUDPipe', '-s', 'ENVIRONMENT=worker',
  '-s', 'ALLOW_MEMORY_GROWTH=1', '-s', 'MAXIMUM_MEMORY=268435456', '-s', 'FORCE_FILESYSTEM=1', '-s', 'INVOKE_RUN=0',
  '-s', 'DYNAMIC_EXECUTION=0', '-s', 'EXPORTED_RUNTIME_METHODS=["FS"]', '-o', 'udpipe.js',
], { cwd: stage, stdio: 'inherit' });
for (const [file, directory, target] of [
  ['udpipe.js', 'tree-parser', 'udpipe-v1.js'],
  ['udpipe.wasm', 'resources/tree-parser-v1', 'udpipe.wasm'],
]) {
  const output = join(stage, file);
  if (!(await stat(output)).size) throw new Error(`Empty compiler output: ${file}`);
  await mkdir(join(stage, directory), { recursive: true });
  await rename(output, join(stage, directory, target));
}
console.log(stage);
