import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { maxListeningBytes, type ListeningFiles, type ListeningManifest } from '../src/shared/listeningRanges.ts';
import type { ViteDevServer } from 'vite';
import { resourceCatalogueSchema } from '../src/shared/resourceCatalogue.ts';
import type { SpokenIndex } from '../src/core/spokenIndex.ts';
import type { ListeningPicker } from '../src/data/listeningPicker.ts';

type Outputs = {
  manifest: ListeningManifest;
  publish: (path: string, bytes: Uint8Array) => void;
  picker?: ListeningPicker;
  topics?: Map<string, { sourceHash: string; topic: string }>;
};

// Keep neighbouring packages together. Long-only libraries can load their
// small set of reviewed works without parsing the ordinary recording index.
export function spokenPages(banks: SpokenIndex['banks']) {
  const pages: SpokenIndex['banks'][] = [];
  let size = 0;
  for (const bank of banks) {
    const bytes = Buffer.byteLength(JSON.stringify(bank)) + 1;
    if (!size || size + bytes > 96_000 || bank[2] !== pages.at(-1)![0][2]) {
      pages.push([]);
      size = 0;
    }
    pages.at(-1)!.push(bank);
    size += bytes;
  }
  return pages;
}

// Only operation availability and ranking inputs go in the index. The exercise
// still needs the original, profile-owned records and the complete audio caches.
export async function spokenIndex(root: string, server: ViteDevServer, starts?: Outputs) {
  const { inspectCommunityPack } = await server.ssrLoadModule('/src/data/communityPack.ts') as typeof import('../src/data/communityPack');
  const { reviewedExcerpts } = await server.ssrLoadModule('/src/data/corpusReview.ts') as typeof import('../src/data/corpusReview');
  const { spokenProjection } = await server.ssrLoadModule('/src/core/spokenIndex.ts') as typeof import('../src/core/spokenIndex');
  const catalogue = resourceCatalogueSchema.parse(JSON.parse(await readFile(join(root, 'resources/catalogue.json'), 'utf8')));
  const table: SpokenIndex = { banks: [], traits: [] };
  const project = spokenProjection(table.traits);
  for (const entry of catalogue.sources.packs) {
    if (entry.skill !== 'listening') continue;
    const archive = await readFile(join(root, entry.path));
    const files: ListeningFiles = {}, notices: Record<string, string> = {};
    const pack = await inspectCommunityPack(archive, (name, info, data) => {
      if (name.startsWith('media/') && info.method === 8) files[name.slice(6)] = [info.start, info.start + info.compressed, info.size];
      if (/\.(md|txt)$/.test(name)) notices[name] = new TextDecoder('utf-8', { fatal: true }).decode(data);
    });
    if (archive.length !== entry.bytes || pack.hash !== entry.sha256 || pack.id !== entry.id || !pack.spoken || pack.lessons.length) throw Error('Unexpected spoken pack: ' + entry.id);
    const records = [];
    for (const source of pack.spoken.records) {
      const clips = await reviewedExcerpts(source, source.clips);
      if (!clips.length) continue;
      records.push({ ...source, clips });
    }
    const digest = createHash('sha256').update(JSON.stringify({ ...pack.spoken, records })).digest('hex');
    const row = project(pack.hash, digest, records);
    table.banks.push(row);
    if (starts?.picker) {
      const paths = [...new Set(pack.spoken.records.flatMap(record => record.clips.map(clip => clip.audio.src)))].sort();
      starts.picker[pack.hash] = { id: pack.id, media: createHash('sha256').update(paths.join('\n')).digest('hex'), long: row[2],
        ...(row[2] ? { reviewed: digest } : {}),
        rows: records.map(record => {
          const label = starts.topics?.get(record.rootId);
          return [record.rootId, record.title, label?.sourceHash === record.sourceHash ? label.topic : 'general',
            Math.min(...record.clips.map(clip => clip.audio.duration))];
        }) };
    }
    if (starts && entry.minSeconds !== null && records.length && archive.length <= maxListeningBytes && Object.keys(files).length === Object.keys(pack.media).length) {
      // Keep the reviewed metadata, provenance and licence notices with the byte map.
      const payload = Buffer.from(JSON.stringify({ id: pack.id, bank: { ...pack.spoken, records }, files, notices }));
      const bytes = deflateRawSync(payload);
      const sha256 = createHash('sha256').update(bytes).digest('hex');
      starts.manifest[pack.hash] = { sha256, bytes: bytes.length, expanded: payload.length };
      starts.publish('assets/listen-' + sha256 + '.bin', bytes);
    }
  }
  return table;
}
