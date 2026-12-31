import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import { chunkReference, scriptStem, type ChunkEntry } from '../src/workerChunkReuse.ts';
import { isBuildAsset } from '../src/workerAssetHistory.ts';

// Keep the original URLs and revision keys. A cold install can transfer identical notices once.
async function packNotices(directory: string, entries: ChunkEntry[]) {
  const files = entries.filter(entry => entry.url.startsWith('licenses/'));
  if (!files.length) return;
  const notices = new Map<string, string>();
  for (const { url, revision } of files) {
    if (!revision) continue;
    const bytes = await readFile(join(directory, url)), text = bytes.toString('utf8');
    if (!Buffer.from(text).equals(bytes)) continue;
    if (notices.has(revision) && notices.get(revision) !== text) throw new Error('Conflicting notice revision: ' + url);
    notices.set(revision, text);
  }
  const body = JSON.stringify(Object.fromEntries(notices));
  const sha256 = createHash('sha256').update(body).digest('hex');
  await writeFile(join(directory, 'assets', 'notices-' + sha256 + '.json'), body);
  files[0].notices = { sha256, bytes: Buffer.byteLength(body) };
}

async function chunkManifest(directory: string, input: ChunkEntry[]) {
  // Workbox can include the same icon through both the web manifest and a glob.
  const unique = new Map<string, ChunkEntry>();
  for (const entry of input) {
    const prior = unique.get(entry.url);
    if (prior && (prior.revision !== entry.revision || prior.integrity !== entry.integrity)) {
      throw new Error('Conflicting precache entry: ' + entry.url);
    }
    if (!prior) unique.set(entry.url, entry);
  }
  const entries = [...unique.values()];
  await packNotices(directory, entries);
  const indices = new Map(entries.map(({ url }, index) => [url, index]));
  await Promise.all(entries.map(async entry => {
    // The hosted index may be localized on the way to the worker. Verify the
    // canonical HTML before allowing it to become the next offline shell.
    if (entry.url === 'index.html') {
      entry.revision = createHash('sha256').update(await readFile(join(directory, entry.url))).digest('hex');
      return;
    }
    if (entry.url !== 'appearance.js' && !isBuildAsset('/' + entry.url)) return;
    const bytes = await readFile(join(directory, entry.url));
    entry.integrity = 'sha256-' + createHash('sha256').update(bytes).digest('base64');
    if (entry.revision || !scriptStem(entry.url)) return;
    const names = bytes.toString('utf8').match(chunkReference);
    if (!names) return;
    const refs = names.map(name => indices.get('assets/' + name));
    if (!refs.every((ref): ref is number => ref !== undefined)) return;
    entry.refs = refs;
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
