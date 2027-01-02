import { wordEngineFile, wordEngineSource } from './scripts/word-layout.ts';
import { historySourceModule } from './scripts/history-sources.ts';
import { readingMaterialModule } from './scripts/reading-materials.ts';
import { readFileSync, readdirSync, unlinkSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { resourceCatalogueSchema } from './src/shared/resourceCatalogue.ts';
import { normalizePath } from 'vite';
import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';
import { pageSeo, renderPageHtml } from './src/shared/seo.ts';
import { lessonCatalogues, lessonFiles } from './scripts/lesson-credits.ts';
import { generatorInputs } from './scripts/generator-inputs.ts';
import { fixtureDist, fixtureRoot } from './scripts/fixture-paths.ts';
import { preloadDependencies, publicPrerender } from './scripts/prerender.ts';
import { quoteIndexModule } from './scripts/quote-index.ts';
import { documentation } from './scripts/docs/build.ts';
import { browserChunks, buildModules, featureChunks } from './scripts/build-chunks.ts';
import { serviceWorkerBuild } from './scripts/service-worker-build.ts';

// Vite cannot infer dependencies read from disk while evaluating this config.
const configInputs = new Set(['content/audio-sources.json', ...lessonCatalogues.map(row => 'public' + row.path)]);
function configInput(path: string) {
  configInputs.add(path);
  return readFileSync(path);
}

// Ship only the runnable hosted connector from the tested reference guide.
const agentConnector = configInput('docs/lingfern-agent.en.md').toString('utf8')
  .match(/^async function connectLingfern\([\s\S]+?^\}$/m)?.[0];
if (!agentConnector) throw Error('Missing hosted agent connector');

// Preserve full public provenance; load display credits only.
const audioCredits = (path: string) => JSON.stringify(JSON.parse(configInput(path).toString('utf8')).map((item: Record<string, unknown>) => Object.fromEntries(['ipa', 'source', 'author', 'license', 'licenseUrl', 'changes'].map(key => [key, item[key]]))));

// Keep the original credits and hashes in the offline IPA package.
const languageRecordings: typeof import("./public/ipa/LANGUAGE_SOURCES.json") = JSON.parse(configInput('public/ipa/LANGUAGE_SOURCES.json').toString('utf8'));
function ipaAudioIndex() {
  const index: Record<string, { sounds: Record<string, string>; words: Record<string, string> }> = {};
  for (const { language, kind, label, path, demonstrates } of languageRecordings) {
    const entry = index[language] ??= { sounds: {}, words: {} };
    const files = kind === 'word' ? entry.words : entry.sounds;
    if (!/^[a-z]{2,3}$/.test(language) || !['word', 'sound'].includes(kind) || files[label]
      || !/^\/ipa\/languages\/[a-z]{2,3}-[a-f0-9]{14}\.mp3$/.test(path) || !path.startsWith(`/ipa/languages/${language}-`)) {
      throw new Error('Invalid IPA recording: ' + path);
    }
    files[label] = path;
    // Only curated examples consisting of the complete sound can serve both roles.
    if (demonstrates !== undefined) {
      if (kind !== 'word' || typeof demonstrates !== 'string' || !demonstrates || entry.sounds[demonstrates]) {
        throw new Error('Invalid IPA demonstration: ' + path);
      }
      entry.sounds[demonstrates] = path;
    }
  }
  return JSON.stringify(index);
}

function sourceTopics() {
  type Topic = { rootId: string; sourceHash: string; topic: string };
  const audited: Topic[] = JSON.parse(configInput('content/corpus/runtime-audit.json').toString('utf8')).topicCoverage.decisions;
  const reviewed: Topic[] = JSON.parse(configInput('content/corpus/source-topics.json').toString('utf8')).records;
  const auditedRoots = new Set(audited.map(record => record.rootId));
  return [...audited, ...reviewed.filter(record => !auditedRoots.has(record.rootId))]
    .map(({ rootId, sourceHash, topic }) => ({ rootId, sourceHash, topic }));
}

function ruleHash(inputs: readonly string[]) {
  const hash = createHash('sha256');
  for (const path of inputs) hash.update(configInput(path));
  return hash.digest('hex');
}

// Recognize the published catalogue and the two JSON encodings kept by
// offline readers. Never trust raw input if parsing adds or alters a field.
function catalogueDigests() {
  const text = configInput('public/resources/catalogue.json').toString('utf8');
  const raw = JSON.parse(text);
  const checked = resourceCatalogueSchema.parse(raw);
  const copies = new Set([JSON.stringify(checked)]);
  if (isDeepStrictEqual(raw, checked)) { copies.add(text); copies.add(JSON.stringify(raw)); }
  return [...copies].map(copy => createHash('sha256').update(copy).digest('hex'));
}

const workerBuild = serviceWorkerBuild();
const topics = sourceTopics();
const reviewRoots: { rootId: string; articleSha256: string }[] = JSON.parse(configInput('content/corpus/text-review-rules.json').toString('utf8')).records;
const reviewKeys = reviewRoots.flatMap(row => [row.rootId, row.articleSha256.slice(0, 8)]);
if (new Set(reviewRoots.map(row => row.rootId)).size !== reviewRoots.length) throw new Error('CORPUS_REVIEW_CONFLICT');

// Dev serves public files verbatim. Expose the same reviewed inputs as modules
// without duplicating the downloadable manifests or changing their URLs.
const publicInputs = new Map([...generatorInputs.filter(file => file.startsWith('public/')), 'public/icon.svg']
  .map(file => [resolve(file), file]));

const developmentWorker = 'http://127.0.0.1:8787';
export default defineConfig(({ mode, command }) => ({
  // A development server can otherwise invalidate the fixture server's optimized modules.
  cacheDir: mode === 'test-fixtures' ? 'node_modules/.vite-fixtures' : undefined,
  publicDir: mode === 'test-fixtures' ? `${fixtureRoot}/public` : 'public',
  optimizeDeps: {
    entries: ['index.html'],
    rolldownOptions: { plugins: [{
      name: 'lingfern-word-layout',
      transform: { filter: { id: wordEngineFile }, handler: (source, id) => wordEngineSource(id, source) },
    }] },
  },
  define: {
    ...(command === 'build' && mode !== 'test-fixtures' && { __LINGFERN_CATALOGUE_DIGESTS__: JSON.stringify(catalogueDigests()) }),
    __LINGFERN_DEV_WORKER__: JSON.stringify(command==='serve' ? developmentWorker : ''),
    __LINGFERN_AGENT_DIGEST__: JSON.stringify(createHash('sha256').update(configInput('scripts/lingfern-agent.py')).digest('hex')),
    __LINGFERN_AGENT_CONNECTOR__: JSON.stringify(agentConnector),
    __LINGFERN_SOURCE_TOPICS__: JSON.stringify(topics),
    __LINGFERN_TEXT_REVIEW_KEYS__: JSON.stringify(reviewKeys),
    __LINGFERN_AUDIO_CREDITS__: JSON.stringify({
      lessons: lessonCatalogues,
      lessonCount: lessonFiles.size,
      examples: languageRecordings.filter(row => row.kind === 'word').length,
      sounds: languageRecordings.filter(row => row.kind === 'sound').length,
      languages: new Set(languageRecordings.filter(row => row.kind === 'word').map(row => row.language)).size,
    }),
    __LINGFERN_IPA_AUDIO_INDEX__: ipaAudioIndex(),
    __LINGFERN_IPA_SOUND_SOURCES__: audioCredits('public/ipa/PHONEME_SOURCES.json'),
    __LINGFERN_RULE_HASHES__: JSON.stringify({
      scoring: ruleHash(['src/shared/content.ts', 'src/shared/practiceQuantity.ts', 'src/shared/answerMatching.ts']),
      generator: ruleHash(generatorInputs),
    }),
  },
  plugins: [historySourceModule(), readingMaterialModule(topics), quoteIndexModule(), buildModules(), publicPrerender(), documentation(), {
    name: 'fixture-catalogue',
    resolveId(id) {
      if (id !== 'virtual:fixture-catalogue') return;
      return mode === 'test-fixtures' ? resolve('tests/fixtures/catalogue.ts') : '\0' + id;
    },
    load(id) {
      if (id === '\0virtual:fixture-catalogue') return 'export const catalogue = [];';
    },
  }, {
    name: 'public-inputs', apply: 'serve', enforce: 'pre',
    configResolved(config) {
      for (const file of configInputs) config.configFileDependencies.push(normalizePath(resolve(file)));
    },
    resolveId(source, importer) {
      if (!importer || !source.startsWith('.')) return;
      const file = publicInputs.get(resolve(dirname(importer), source.replace(/\?raw$/, '')));
      if (file && (source.endsWith('.json') || source.endsWith('.svg?raw'))) return '\0lingfern:' + file;
    },
    load(id) {
      if (!id.startsWith('\0lingfern:')) return;
      const file = publicInputs.get(resolve(id.slice('\0lingfern:'.length)));
      if (!file) return;
      this.addWatchFile(resolve(file));
      const text = readFileSync(file, 'utf8');
      return file.endsWith('.json') ? text : 'export default ' + JSON.stringify(text);
    },
  }, {
    name: 'page-metadata',
    transformIndexHtml(html, context) {
      if (context.path === '/404.html') return html;
      const url = new URL(context.originalUrl ?? '/', 'http://localhost');
      return renderPageHtml(html, url.pathname, url.search);
    },
  }, { name: 'omit-finder-metadata', writeBundle(options) {
    if (!options.dir) return;
    for (const file of readdirSync(options.dir, { recursive: true, withFileTypes: true }))
      if (file.isFile() && file.name === '.DS_Store') unlinkSync(join(file.parentPath, file.name));
  } }, VitePWA({
    strategies: 'injectManifest', srcDir: 'src', filename: 'sw.ts', registerType: 'prompt', injectRegister: null,
    manifest: { id: '/', name: 'Lingfern', short_name: 'Lingfern', description: pageSeo('/').description, start_url: '/', scope: '/', display: 'standalone', background_color: '#FFFFFF', theme_color: '#FFFFFF', icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }] },
    injectManifest: {
      // The classic service worker loads its runtime through importScripts.
      rollupFormat: 'iife',
      buildPlugins: { vite: [workerBuild.worker] },
      // The offline quotation catalogue is larger than Workbox's default per-file limit.
      maximumFileSizeToCacheInBytes: 6 * 1024 * 1024, globIgnores: ['prerender/**', 'assets/sw-runtime-*.js', 'assets/sw-precache-*.js'], globPatterns: [
        '**/*.{html,js,mjs,css,svg,png,ico,webmanifest,woff2}', 'svg-frame', 'assets/harfbuzz-*.wasm', 'assets/reading-meta-*.bin', 'audio/a1-words/word-*.mp3', 'daily-quotes/*.{md,txt,json}', 'THIRD_PARTY_NOTICES.md',
        'ipa/CC-BY-SA-*.txt', 'ipa/entries.json', 'ipa/full-sounds.json', 'licenses/**/*', 'corpus/*.{md,txt}', 'dictionary/oewn-2025/{README.md,LICENSE.md,WNDB_License.txt}',
        'grammar/README.md', 'ipa/README.md', 'tree-parser/{README.md,LICENSE-engine.txt}', 'resources/tree-*/{README.md,NOTICE.txt,LICENSE-*.txt}',
      ],
      // Start the largest missing files first, before small requests occupy the browser's install slots.
      // Refetch notices cached before their browser-readable Content-Type was set.
      manifestTransforms: [entries => ({ manifest: entries.toSorted((a, b) => b.size - a.size).map(entry => entry.url.startsWith('licenses/') || entry.url.endsWith('.md')
        ? { ...entry, revision: `${entry.revision}-text-plain` } : entry) })],
    },
  }), workerBuild.entry],
  worker: {
    format: 'es',
    plugins: () => [buildModules()],
    rolldownOptions: { output: { codeSplitting: { groups: featureChunks } } },
  },
  resolve: { alias: {
    'elkjs/lib/elk.bundled.js': resolve('src/app/writing/elkStub.js'),
    // Search uses the editor's lexer before the editor itself is loaded.
    'virtual:writing-marked': createRequire(import.meta.resolve('@tiptap/markdown')).resolve('marked'),
  } },
  build: {
    outDir: mode === 'test-fixtures' ? fixtureDist : 'dist',
    sourcemap: true,
    modulePreload: { resolveDependencies: preloadDependencies },
    rolldownOptions: {
      input: ['index.html', '404.html', 'src/docs/reader.ts', 'src/app/prepareDailyQuote.ts'],
      output: { strictExecutionOrder: true, codeSplitting: { groups: browserChunks } },
    },
  },
  server: {
    // Keep direct test imports and the app on one module instance after source edits.
    hmr: mode !== 'test-fixtures',
    proxy: Object.fromEntries(['/api', '/mcp', '/oauth', '/.well-known'].map(route => [route, developmentWorker])),
  },
  test: {
    include: ['tests/*.test.ts'], setupFiles: ['fake-indexeddb/auto', 'tests/runtime-resources-setup.ts'], maxWorkers: 1,
    // Wrangler supplies SQL migrations to Worker modules as text.
    alias: [{ find: /^(.*\.sql)$/, replacement: '$1?raw' }],
  },
}));
