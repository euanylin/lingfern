import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { unzipSync } from 'fflate';
import type { Plugin } from 'vite';
import type { ResourceCatalogue } from '../src/shared/resourceCatalogue.ts';
import { dictionaryModule } from './build-chunks.ts';
import { lessonCatalogues } from './lesson-credits.ts';

type Excerpt = { id: string; quoteProvenance?: { rightsEvidence: { workId: string } } };
type Source = { rootId: string; title: string; passages?: Excerpt[]; clips?: Excerpt[] };
type Recording = { rootId: string; title: string; audio: { src: string; sha256: string } };

const retainedPath = 'content/corpus/retained-listening-packs.json';

// Only ship labels and package references. Never bundle passages, transcripts or answers.
function historySources() {
  const catalogue: ResourceCatalogue = JSON.parse(readFileSync('public/resources/catalogue.json', 'utf8'));
  const sourceOnly: Record<string, 'reading' | 'listening'> = {};
  const roots = new Map<string, Map<string, { title: string; excerpts: Set<string> }>>();
  const recordings = new Map<string, string | null>();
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
      if (item.name === other || item.name === 'dictionary.json') mixed = true;
      return [file, 'lessons.json'].includes(item.name) && item.originalSize <= pack.metadataBytes;
    } });
    if (!mixed && JSON.parse(new TextDecoder().decode(metadata['lessons.json'])).length === 0) sourceOnly[pack.sha256] = pack.skill;
    const { records }: { records: Source[] } = JSON.parse(new TextDecoder().decode(metadata[file]));
    for (const record of records) {
      const { clips, ...source } = record;
      const provenance = clips && createHash('sha256').update(JSON.stringify(source));
      for (const excerpt of record.passages ?? clips ?? []) {
        const root = excerpt.quoteProvenance?.rightsEvidence.workId.replace('gutenberg-', 'gutenberg-book-') ?? record.rootId;
        if (provenance) {
          // A shared clip must have the same source, credits, transcript and recording in every pack.
          const key = 'listening:' + root + ':' + excerpt.id.slice(0, 16);
          const digest = provenance.copy().update(JSON.stringify(excerpt)).digest('hex');
          const previous = recordings.get(key);
          recordings.set(key, previous === undefined || previous === digest ? digest : null);
        }
        add(pack.skill, root, record.title, pack.sha256, excerpt.id);
      }
    }
  }
  // Identical recordings can have different cache paths in separate packs.
  const files = new Map(catalogue.offline.groups.flatMap(group =>
    group.files.map(file => [file.path, { group: group.id, sha256: file.sha256 }] as const)));
  function recordingPack(path: string, sha256: string) {
    const file = files.get(path);
    return file?.sha256 === sha256 ? file.group : undefined;
  }
  for (const { path } of lessonCatalogues) {
    const data: Recording[] | Record<string, Recording[] | number> = JSON.parse(readFileSync('public' + path, 'utf8'));
    for (const row of Object.values(data).flat()) {
      if (typeof row === 'number') continue;
      const group = recordingPack(row.audio.src, row.audio.sha256);
      if (group) add('listening', row.rootId, row.title, group, row.audio.sha256);
    }
  }
  const words: { word: string; path: string; sha256: string }[] = JSON.parse(readFileSync('public/ipa/SOURCES.json', 'utf8'));
  for (const { word, path, sha256 } of words) if (recordingPack(path, sha256) === 'ipa') add('listening', 'ipa-word-' + word, word, 'ipa', sha256);

  const short = JSON.parse(readFileSync('content/corpus/short-reading-scopes.json', 'utf8')) as typeof import('../content/corpus/short-reading-scopes.json');
  for (const { rootId, parentId, sha256 } of short.records) {
    for (const source of roots.get('reading:' + rootId)?.values() ?? []) {
      if (source.excerpts.has(parentId)) source.excerpts.add(sha256);
    }
  }

  const retained = JSON.parse(readFileSync(retainedPath, 'utf8')) as typeof import('../content/corpus/retained-listening-packs.json');
  const replacements = new Set(retained.records.map(row => row.replacementSha256));
  // Books split across topics need excerpt IDs to identify the right package.
  const packages = [...new Set([...roots.values()].flatMap(matches => [...matches.keys()]))];
  const rows: [string, string, number, string[]][] = [];
  for (const [key, matches] of roots) {
    // Shared prefixes need the full ID to distinguish a copy from a different passage.
    const seen = new Set<string>(), shared = new Set<string>();
    if (matches.size > 1) for (const { excerpts } of matches.values()) for (const id of excerpts) {
      const prefix = id.slice(0, 16);
      if (seen.has(prefix) && (key.startsWith('reading:') || recordings.get(key + ':' + prefix))) shared.add(prefix);
      seen.add(prefix);
    }
    for (const [pack, { title, excerpts }] of matches) {
      const ids = matches.size > 1 ? [...excerpts].map(id => shared.has(id.slice(0, 16)) ? id : id.slice(0, 16)) : [];
      // Preserve summary prefixes and require a full clip ID before offering a replacement.
      if (key.startsWith('listening:') && replacements.has(pack)) ids.push(...excerpts);
      rows.push([key, title, packages.indexOf(pack), ids]);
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
      if (build) {
        this.addWatchFile('public/resources/catalogue.json');
        this.addWatchFile(retainedPath);
      }
      data ??= historySources();
      if (source === sourceOnly) return 'export default ' + JSON.stringify(data.sourceOnly);
      const json = JSON.stringify(data.history);
      return build ? dictionaryModule(json, 'history-sources', parts) : 'export default ' + json;
    },
  };
}
