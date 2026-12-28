import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { unzipSync } from 'fflate';
import type { Plugin } from 'vite';
import type { ResourceCatalogue } from '../src/shared/resourceCatalogue.ts';
import { dictionaryModule } from './build-chunks.ts';
import { lessonCatalogues } from './lesson-credits.ts';

type Excerpt = { id: string; quoteProvenance?: { rightsEvidence: { workId: string } } };
type Source = { rootId: string; title: string; passages?: Excerpt[]; clips?: Excerpt[] };
type Recording = { rootId: string; title: string; audio: { sha256: string } };

// Only ship labels and package references. Never bundle passages, transcripts or answers.
function historySources() {
  const catalogue: ResourceCatalogue = JSON.parse(readFileSync('public/resources/catalogue.json', 'utf8'));
  const sourceOnly: Record<string, 'reading' | 'listening'> = {};
  const roots = new Map<string, Map<string, { title: string; excerpts: Set<string> }>>();
  function add(skill: string, root: string, title: string, pack: string, id: string) {
    const key = skill + ':' + root;
    const matches = roots.get(key) ?? new Map();
    const source = matches.get(pack) ?? { title, excerpts: new Set() };
    source.excerpts.add(id);
    matches.set(pack, source);
    roots.set(key, matches);
  }
  for (const pack of catalogue.sources.packs) {
    const bytes = readFileSync('public' + pack.path);
    if (createHash('sha256').update(bytes).digest('hex') !== pack.sha256) throw Error('Source package changed: ' + pack.id);
    const file = pack.skill === 'reading' ? 'corpus.json' : 'spoken.json';
    const other = pack.skill === 'reading' ? 'spoken.json' : 'corpus.json';
    let mixed = false;
    const metadata = unzipSync(bytes, { filter: item => {
      if (item.name === other) mixed = true;
      return [file, 'lessons.json'].includes(item.name) && item.originalSize <= pack.metadataBytes;
    } });
    if (!mixed && JSON.parse(new TextDecoder().decode(metadata['lessons.json'])).length === 0) sourceOnly[pack.sha256] = pack.skill;
    const { records }: { records: Source[] } = JSON.parse(new TextDecoder().decode(metadata[file]));
    for (const record of records) for (const excerpt of record.passages ?? record.clips ?? []) {
      const root = excerpt.quoteProvenance?.rightsEvidence.workId.replace('gutenberg-', 'gutenberg-book-') ?? record.rootId;
      add(pack.skill, root, record.title, pack.sha256, excerpt.id);
    }
  }
  const files = new Map(catalogue.offline.groups.flatMap(group => group.files.map(file => [file.sha256, group.id] as const)));
  for (const { path } of lessonCatalogues) {
    const data: Recording[] | Record<string, Recording[] | number> = JSON.parse(readFileSync('public' + path, 'utf8'));
    for (const row of Object.values(data).flat()) {
      if (typeof row === 'number') continue;
      const group = files.get(row.audio.sha256);
      if (group) add('listening', row.rootId, row.title, group, row.audio.sha256);
    }
  }
  const words: { word: string; sha256: string }[] = JSON.parse(readFileSync('public/ipa/SOURCES.json', 'utf8'));
  for (const { word, sha256 } of words) if (files.get(sha256) === 'ipa') add('listening', 'ipa-word-' + word, word, 'ipa', sha256);

  // A book may be split across several topics. Keep discriminators only for those roots.
  const packages = [...new Set([...roots.values()].flatMap(matches => [...matches.keys()]))];
  const rows: [string, string, number, string[]][] = [];
  for (const [key, matches] of roots) {
    for (const [pack, { title, excerpts }] of matches) {
      rows.push([key, title, packages.indexOf(pack), matches.size > 1 ? [...excerpts].map(id => id.slice(0, 16)) : []]);
    }
  }
  return { history: { packages, rows }, sourceOnly };
}

export function historySourceModule(): Plugin {
  const id = '\0history-sources', sourceOnly = '\0source-only-packs';
  const parts = new Map<string, string>();
  let build = false;
  let data: ReturnType<typeof historySources> | undefined;
  return {
    name: 'history-sources',
    buildStart() { data = undefined; },
    configResolved(config) { build = config.command === 'build'; },
    resolveId(source) {
      if (source === 'virtual:history-sources') return id;
      if (source === 'virtual:source-only-packs') return sourceOnly;
    },
    load(source) {
      if (parts.has(source)) return parts.get(source);
      if (source !== id && source !== sourceOnly) return;
      if (build) this.addWatchFile('public/resources/catalogue.json');
      data ??= historySources();
      if (source === sourceOnly) return 'export default ' + JSON.stringify(data.sourceOnly);
      const json = JSON.stringify(data.history);
      return build ? dictionaryModule(json, 'history-sources', parts) : 'export default ' + json;
    },
  };
}
