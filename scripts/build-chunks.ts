import { readFile } from 'node:fs/promises';
import { basename, dirname, resolve } from 'node:path';
import { normalizePath, type Plugin, type Rolldown } from 'vite';
import { wordEngineSource } from './word-layout.ts';

const dictionaries = new Map([
  [normalizePath(resolve('content/morphology-en.json')), 'morphology-data'],
  [normalizePath(resolve('content/corpus/text-review-rules.json')), 'text-review'],
]);
const engines = /\/node_modules\/(?:@docx-editor\.dev\/(?:core|react|i18n)\/dist\/[^/]+|pdfjs-dist\/build\/pdf\.worker)\.m?js$/;
const partPattern = /\?lingfern-part=(\d+)$/;
const dataId = /^\0lingfern-data:/;
const dataPrefix = '\0lingfern-data:';

// Preserve the default JSON export and record order at the original lazy import boundary.
export function dictionaryModule(text: string, name: string, files: Map<string, string>) {
  const imports: string[] = [];
  function part(value: unknown) {
    const local = 'data' + imports.length;
    const id = dataPrefix + name + '-' + imports.length;
    const json = JSON.stringify(value);
    files.set(id, 'export default ' + (typeof value === 'string' ? json : 'JSON.parse(' + JSON.stringify(json) + ')') + ';');
    imports.push('import ' + local + ' from ' + JSON.stringify(id) + ';');
    return local;
  }

  const properties = Object.entries(JSON.parse(text)).map(([key, value]) => {
    const field = JSON.stringify(key) + ': ';
    if (Array.isArray(value) && JSON.stringify(value).length > 350_000) {
      const groups: string[] = [];
      let records: unknown[] = [], size = 0;
      for (const row of value) {
        const bytes = Buffer.byteLength(JSON.stringify(row)) + 1;
        if (size && size + bytes > 350_000) {
          groups.push(part(records));
          records = [];
          size = 0;
        }
        records.push(row);
        size += bytes;
      }
      groups.push(part(records));
      return field + '[].concat(' + groups.join(',') + ')';
    }
    if (typeof value === 'string' && value.length > 100_000) {
      const chunks = value.match(/[\s\S]{1,350000}/gu)!;
      return field + '[' + chunks.map(part).join(',') + '].join("")';
    }
    return field + JSON.stringify(value);
  });
  return imports.join('\n') + '\nexport default {' + properties.join(',') + '};';
}

export function buildModules(): Plugin {
  const files = new Map<string, string>();
  let pdfNotice = '';
  return {
    name: 'lingfern-build-modules', enforce: 'pre', apply: 'build',
    options(options) {
      // PDF.js imports the worker entry as a module if dedicated workers are unavailable.
      if (typeof options.input === 'string' && options.input.endsWith('/pdf.worker.mjs')) {
        options.preserveEntrySignatures = 'allow-extension';
      }
    },
    banner: chunk => chunk.isEntry ? pdfNotice : '',
    resolveId: {
      filter: { id: [dataId, /\.json$/] },
      handler(source, importer) {
        if (source.startsWith(dataPrefix)) return source;
        if (!importer) return;
        const file = normalizePath(resolve(dirname(importer), source));
        if (dictionaries.has(file)) return file + '?dictionary';
      },
    },
    load: {
      filter: { id: [engines, partPattern, dataId, /\?dictionary$/] },
      async handler(id) {
        if (files.has(id)) return files.get(id);
        if (id.endsWith('?dictionary')) {
          const file = id.split('?')[0];
          const name = dictionaries.get(file);
          if (name) {
            this.addWatchFile(file);
            return dictionaryModule(await readFile(file, 'utf8'), name, files);
          }
        }
        if (!engines.test(id)) return;
        const source = wordEngineSource(id, await readFile(id, 'utf8'));
        if (Buffer.byteLength(source) < 450_000) return source;
        if (id.endsWith('/pdf.worker.mjs')) pdfNotice = source.match(/^\/\*\*[\s\S]*?@licend[\s\S]*?\*\//)?.[0].replace('/**', '/*!') ?? '';
        const { splitModule } = await import('./bundle-modules.ts');
        const { entry, parts } = splitModule(source, basename(id));
        parts.forEach((body, i) => files.set(id + '?lingfern-part=' + i, body));
        return entry;
      },
    },
  };
}

// Helpers on opposite sides of a split engine must not be merged into a cycle.
function wordTools(id: string, ctx: Rolldown.ChunkingContext) {
  const seen = new Set<string>();
  function dependencies(path: string) {
    if (seen.has(path) || !path.includes('@docx-editor.dev/core/')) return;
    seen.add(path);
    for (const child of ctx.getModuleInfo(path)?.importedIds ?? []) dependencies(child);
  }
  dependencies(id);
  return 'word-tools-' + [...seen].filter(path => path.endsWith('?lingfern-part=0')).length;
}

function engineName(id: string) {
  const index = partPattern.exec(id)![1];
  if (id.includes('/pdfjs-dist/')) return 'pdf-worker-' + index;
  const packageName = basename(dirname(dirname(id)));
  const unit = packageName === 'core' ? basename(id).split('.')[0] : packageName;
  return 'word-' + unit + '-' + index;
}

export const featureChunks: Rolldown.CodeSplittingGroup[] = [
  { name: engineName, debugName: 'engines', test: partPattern, includeDependenciesRecursively: false },
  { name: id => id.slice(dataPrefix.length), debugName: 'dictionaries', test: dataId },
  { name: 'tree-lexicon', test: /src\/shared\/tree-lexicon\.ts$/ },
  { name: 'corpus-data', test: /content\/corpus\/.*\.json$/, entriesAware: true, maxSize: 370_000 },
  { name: 'corpus-rules', test: /src\/core\/corpus[A-Z].+\.ts$/, entriesAware: true },
];

export const browserChunks: Rolldown.CodeSplittingGroup[] = [
  { name: id => 'messages-' + id.split('/').at(-2), debugName: 'messages', test: /src\/locales\/(?!en\/)[^/]+\/messages\.json$/ },
  // Keep shared validation outside the entry to avoid its async catalogue cycle.
  { name: 'content', test: /src\/shared\/content\.ts$/ },
  { name: 'app-shell', tags: ['$initial'], entriesAware: true },
  { name: 'katex', test: /node_modules\/katex\/dist\/katex\.mjs$/ },
  // Mermaid's parser and mind-map layout stay out of the application shell.
  { name: 'diagram-layout', test: /node_modules\/cytoscape(?:-fcose|-cose-bilkent)?\//, includeDependenciesRecursively: false },
  { name: 'diagram-parser', test: /node_modules\/@mermaid-js\/parser\//, includeDependenciesRecursively: false },
  { name: 'word-libs', test: /node_modules\/(?:bidi-js|clsx|class-variance-authority|@radix-ui|@floating-ui|fast-xml-parser)\//, entriesAware: true },
  { name: wordTools, debugName: 'word-tools', test: /node_modules\/@docx-editor\.dev\/core\/dist\/chunk-.*\.js$/, entriesAware: true, includeDependenciesRecursively: false },
  ...featureChunks,
];
