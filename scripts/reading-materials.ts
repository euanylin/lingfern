import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createServer, type Plugin } from 'vite';
import type { Corpus } from '../src/core/corpus.ts';
import { startingBounds } from '../src/core/corpusBounds.ts';
import { readingFiles, resourceCatalogueSchema } from '../src/shared/resourceCatalogue.ts';
import { generatorInputs } from './generator-inputs.ts';
import { dictionaryModule } from './build-chunks.ts';
import { readingDrawBuilder } from './reading-draw.ts';
import { readingSupplements } from './reading-supplements.ts';
import { spokenIndex, spokenPages } from './spoken-draw.ts';
import type { ListeningManifest } from '../src/shared/listeningRanges.ts';
import type { ListeningPicker } from '../src/data/listeningPicker.ts';

type Topic = { rootId: string; sourceHash: string; topic: string };

const modules = () => createServer({ configFile: false, publicDir: false, logLevel: 'error',
  server: { middlewareMode: true, watch: null, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] } });

async function listeningMaterials() {
  const server = await modules();
  try {
    const { shortSources } = await server.ssrLoadModule('/src/core/spokenShort.ts') as typeof import('../src/core/spokenShort');
    const rows: typeof import('virtual:listening-materials').default.rows = [];
    for (const level of ['A1', 'A2', 'B1'] as const) {
      for (const { sources, group } of await shortSources(level)) {
        for (const { rootId, title, audio } of sources) rows.push([level, group, rootId, title, audio.duration]);
      }
    }
    return { rows };
  } finally { await server.close(); }
}

// Build the picker from the same reviewed passages as practice. Never ship text or answers here.
export async function readingMaterials(root: string, topics: Topic[], publish?: (path: string, source: string) => void, binary?: (path: string, bytes: Uint8Array) => void) {
  const catalogue = resourceCatalogueSchema.parse(JSON.parse(await readFile(join(root, 'resources/catalogue.json'), 'utf8')));
  const files = readingFiles(catalogue);
  const server = await modules();
  try {
    const { corpusSchema } = await server.ssrLoadModule('/src/core/corpusSchema.ts') as typeof import('../src/core/corpusSchema');
    const { reviewedReading } = await server.ssrLoadModule('/src/data/corpus.ts') as typeof import('../src/data/corpus');
    const { records: short } = JSON.parse(await readFile('content/corpus/short-reading-scopes.json', 'utf8')) as typeof import('../content/corpus/short-reading-scopes.json');
    const labels = new Map(topics.map(item => [item.rootId, item]));
    let draw: ReturnType<typeof readingDrawBuilder> | undefined;
    let extensions: ReturnType<typeof readingSupplements> | undefined;
    if (publish) {
      const rules = await server.ssrLoadModule('/src/core/corpus.ts') as typeof import('../src/core/corpus');
      const practice = await server.ssrLoadModule('/src/core/corpusPractice.ts') as typeof import('../src/core/corpusPractice');
      const { topicSchema } = await server.ssrLoadModule('/src/shared/content.ts') as typeof import('../src/shared/content');
      draw = readingDrawBuilder(files, labels, short, rules, practice, topicSchema.options, publish, binary);
      extensions = readingSupplements(rules, practice, reviewedReading, topicSchema.options, labels, short, draw.quotePositions);
    }
    const limits = new Set(Object.values(startingBounds).flatMap(bounds => bounds.words));
    const rows: typeof import('virtual:reading-materials').default.rows = [];
    const seen = new Set<string>();
    for (const [fileIndex, file] of files.entries()) {
      const bytes = await readFile(join(root, file.path));
      if (bytes.length !== file.bytes || createHash('sha256').update(bytes).digest('hex') !== file.sha256) throw Error('Source changed: ' + file.path);
      const raw = JSON.parse(bytes.toString('utf8'));
      const { records } = corpusSchema.parse(raw);
      const byRoot = new Map<string, { ordinary: number; a1: number; a2: number }>();
      function include({ rootId, passages }: Corpus['records'][number]) {
        const min = byRoot.get(rootId) ?? { ordinary: Infinity, a1: Infinity, a2: Infinity };
        for (const { quoteProvenance, startingPoints, wordCount } of passages) {
          if (quoteProvenance) continue;
          if (!startingPoints) min.ordinary = Math.min(min.ordinary, wordCount);
          if (startingPoints?.includes('A1')) min.a1 = Math.min(min.a1, wordCount);
          if (startingPoints?.includes('A2')) min.a2 = Math.min(min.a2, wordCount);
        }
        byRoot.set(rootId, min);
      }
      if (extensions) for (const record of records) extensions.register(record, fileIndex);
      const reviewed = await reviewedReading(records);
      for (const record of reviewed) include(record);
      const alternatives = new Map<number, Corpus['records']>();
      // Short alternatives depend on the current word limit. Longer joins cannot introduce a new root.
      for (const limit of limits) {
        if (limit >= 700) {
          // Joined long windows require complete source offsets. Defer such limits to the full resolver.
          if (draw && limit > 700 && records.some(record => record.originalText)) {
            const extended = await reviewedReading(records, limit);
            if (extended.some((record, i) => record.passages.length !== reviewed[i]?.passages.length)) limits.delete(limit);
          }
          continue;
        }
        const parents = records.filter(record => short.some(scope => scope.rootId === record.rootId && scope.words <= limit));
        if (!parents.length) continue;
        const variants = await reviewedReading(parents, limit);
        for (const record of variants) include(record);
        alternatives.set(limit, variants);
      }
      draw?.include(file, records, reviewed, alternatives, bytes, raw);
      for (const { rootId, sourceHash, title } of records) {
        const min = byRoot.get(rootId);
        if (!min) continue;
        if (seen.has(rootId)) throw Error('Duplicate reading material: ' + rootId);
        seen.add(rootId);
        const { ordinary, a1, a2 } = min;
        if (!Number.isFinite(Math.min(ordinary, a1, a2))) continue;
        const source = labels.get(rootId);
        const row: typeof rows[number] = [rootId, title, source?.sourceHash === sourceHash ? source.topic : 'general', fileIndex, ordinary];
        if (Number.isFinite(a1) || Number.isFinite(a2)) row.push(a1, a2);
        rows.push(row);
      }
    }
    const supplements = extensions && draw?.emit('reading-supplements', await extensions.compile(root, catalogue, [...limits]));
    return { picker: { files, rows, supplements }, draw: draw && { ...draw.finish([...limits]), supplements } };
  } finally { await server.close(); }
}

export function readingMaterialModule(topics: Topic[]): Plugin {
  const id = '\0reading-materials', listening = '\0listening-materials', draw = '\0reading-draw', spoken = '\0spoken-draw';
  const starts = '\0spoken-start', picker = '\0spoken-picker';
  const parts = new Map<string, string>();
  let root: string;
  let build = false;
  let compiled: ReturnType<typeof readingMaterials> | undefined;
  let audio: Promise<{ index: Awaited<ReturnType<typeof spokenIndex>>; manifest: ListeningManifest; labels: ListeningPicker }> | undefined;
  return {
    name: 'reading-materials',
    buildStart() { compiled = undefined; audio = undefined; },
    configResolved(config) { root = config.publicDir; build = config.command === 'build'; },
    resolveId(source) {
      if (parts.has(source)) return source;
      if (source === 'virtual:reading-materials') return id;
      if (source === 'virtual:listening-materials') return listening;
      if (source === 'virtual:spoken-draw') return spoken;
      if (source === 'virtual:spoken-start') return starts;
      if (source === 'virtual:spoken-picker') return picker;
      if (source === 'virtual:reading-draw') return draw;
    },
    async load(source) {
      if (parts.has(source)) return parts.get(source);
      if (source === spoken || source === starts || source === picker) {
        if (!build) return 'export default undefined';
        this.addWatchFile(join(root, 'resources/catalogue.json'));
        for (const file of generatorInputs) this.addWatchFile(file);
        const data = await (audio ??= (async () => {
          const server = await modules(), manifest: ListeningManifest = {}, labels: ListeningPicker = {};
          try {
            const index = await spokenIndex(root, server, { manifest, picker: labels, topics: new Map(topics.map(item => [item.rootId, item])),
              publish: (fileName, source) => this.emitFile({ type: 'asset', fileName, source }) });
            return { index, manifest, labels };
          } finally { await server.close(); }
        })());
        if (source === starts) return 'export default ' + JSON.stringify(data.manifest);
        if (source === picker) return dictionaryModule(JSON.stringify(data.labels), 'spoken-picker', parts);
        const pages = spokenPages(data.index.banks).map((banks, i) => {
          const file = '\0spoken-draw-' + i;
          parts.set(file, 'export default JSON.parse(' + JSON.stringify(JSON.stringify(banks)) + ');');
          return '{ hashes: ' + JSON.stringify(banks.map(([hash]) => hash)) + ', load: () => import(' + JSON.stringify(file) + ') }';
        });
        return 'export default { traits: ' + JSON.stringify(data.index.traits) + ', pages: [' + pages.join(',') + '] };';
      }
      if (build && source.endsWith('/src/core/corpusPrompts.ts')) {
        // Project the original constants without pulling every advanced generator into history reads.
        for (const file of generatorInputs) this.addWatchFile(file);
        const server = await modules();
        try {
          const prompts = await server.ssrLoadModule('/src/core/corpusPrompts.ts');
          return Object.entries(prompts).map(([name, value]) => {
            if (typeof value !== 'string') throw new Error('Invalid practice prompt ' + name);
            return 'export const ' + name + ' = ' + JSON.stringify(value) + ';';
          }).join('\n');
        } finally { await server.close(); }
      }
      if (source === listening) {
        if (build) for (const file of generatorInputs) this.addWatchFile(file);
        return 'export default ' + JSON.stringify(await listeningMaterials());
      }
      if (source !== id && source !== draw) return;
      if (!build) return source === draw ? 'export default undefined' : 'export default ' + JSON.stringify((await readingMaterials(root, topics)).picker);
      const publish = (fileName: string, source: string | Uint8Array) => this.emitFile({ type: 'asset', fileName, source });
      const data = await (compiled ??= readingMaterials(root, topics, publish, publish));
      this.addWatchFile(join(root, 'resources/catalogue.json'));
      for (const file of generatorInputs) this.addWatchFile(file);
      for (const file of data.picker.files) this.addWatchFile(join(root, file.path));
      if (source === draw) return 'export default ' + JSON.stringify(data.draw);
      return dictionaryModule(JSON.stringify(data.picker), 'reading-materials', parts);
    },
  };
}
