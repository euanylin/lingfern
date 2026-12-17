import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import { chunkReference, scriptStem, type ChunkEntry } from '../src/workerChunkReuse.ts';

async function chunkManifest(directory: string, entries: ChunkEntry[]) {
  const indices = new Map(entries.map(({ url }, index) => [url, index]));
  await Promise.all(entries.map(async entry => {
    if (entry.revision || !scriptStem(entry.url)) return;
    const bytes = await readFile(join(directory, entry.url));
    const names = bytes.toString('utf8').match(chunkReference);
    if (!names) return;
    const refs = names.map(name => indices.get('assets/' + name));
    if (!refs.every((ref): ref is number => ref !== undefined)) return;
    entry.refs = refs;
    entry.integrity = 'sha256-' + createHash('sha256').update(bytes).digest('base64');
  }));
  return `self.lingfernPrecache=${JSON.stringify(entries)};\n`;
}

export function serviceWorkerBuild() {
  let directory: string, runtime: string;

  async function writeScript(name: string, source: string) {
    const hash = createHash('sha256').update(source).digest('hex');
    const path = `assets/${name}-${hash}.js`;
    await mkdir(join(directory, 'assets'), { recursive: true });
    await writeFile(join(directory, path), source);
    return '/' + path;
  }

  // Workbox injects its complete manifest into this small script after Vite compiles the worker.
  const worker: Plugin = {
    name: 'split-worker-runtime',
    async writeBundle(options, bundle) {
      const entry = Object.values(bundle).find(item => item.type === 'chunk' && item.isEntry);
      if (!entry || !options.dir) throw new Error('Missing compiled Service Worker');
      directory = options.dir;
      const file = join(directory, entry.fileName);
      const source = (await readFile(file, 'utf8')).replace(/\/\/# sourceMappingURL=sw\.m?js\.map(?=\s*$)/, '//# sourceMappingURL=/sw.js.map');
      runtime = await writeScript('sw-runtime', source);
      await writeFile(file, 'self.lingfernPrecache=self.__WB_MANIFEST;\n');
    },
  };

  const entry: Plugin = {
    name: 'publish-worker-entry',
    apply: 'build',
    closeBundle: { order: 'post', sequential: true, async handler(error) {
      if (error) return;
      const file = join(directory, 'sw.js');
      const source = await readFile(file, 'utf8');
      if (!source.startsWith('self.lingfernPrecache=[')) throw new Error('Missing injected precache manifest');
      const entries = JSON.parse(source.trim().slice('self.lingfernPrecache='.length, -1));
      const manifest = await writeScript('sw-precache', await chunkManifest(directory, entries));
      await writeFile(file, `importScripts(${JSON.stringify(manifest)},${JSON.stringify(runtime)});\n`);
    } },
  };
  return { worker, entry };
}
