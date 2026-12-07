import { readFileSync, readdirSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';
import { renderPageHtml } from './src/shared/seo.ts';
import { generatorInputs } from './scripts/generator-inputs.ts';
import { publicPrerender } from './scripts/prerender.ts';
import { serviceWorkerBuild } from './scripts/service-worker-build.ts';

// Preserve full public provenance; load display credits only.
const audioCredits = (path: string) => JSON.stringify(JSON.parse(readFileSync(path, 'utf8')).map((item: Record<string, unknown>) => Object.fromEntries(['ipa', 'source', 'author', 'license', 'licenseUrl', 'changes'].map(key => [key, item[key]]))));

function sourceTopics() {
  type Topic = { rootId: string; sourceHash: string; topic: string };
  const audited: Topic[] = JSON.parse(readFileSync('content/corpus/runtime-audit.json', 'utf8')).topicCoverage.decisions;
  const reviewed: Topic[] = JSON.parse(readFileSync('content/corpus/source-topics.json', 'utf8')).records;
  const auditedRoots = new Set(audited.map(record => record.rootId));
  return [...audited, ...reviewed.filter(record => !auditedRoots.has(record.rootId))]
    .map(({ rootId, sourceHash, topic }) => ({ rootId, sourceHash, topic }));
}

function generatorHash() {
  const hash = createHash('sha256');
  for (const path of generatorInputs) hash.update(readFileSync(path));
  return hash.digest('hex');
}

const fixtureRoot = process.env.LINGFERN_OFFLINE_FIXTURES === '1' ? '/tmp/lingfern-offline-fixtures-resources' : '/tmp/lingfern-test-fixtures-resources';

const workerBuild = serviceWorkerBuild();

export default defineConfig(({ mode }) => ({
  // A development server can otherwise invalidate the fixture server's optimized modules.
  cacheDir: mode === 'test-fixtures' ? 'node_modules/.vite-fixtures' : undefined,
  publicDir: mode === 'test-fixtures' ? `${fixtureRoot}/public` : 'public',
  optimizeDeps: { entries: ['index.html'] },
  define: {
    __LINGFERN_SOURCE_TOPICS__: JSON.stringify(sourceTopics()),
    __LINGFERN_IPA_SOUND_SOURCES__: audioCredits('public/ipa/PHONEME_SOURCES.json'),
    __LINGFERN_RULE_HASHES__: JSON.stringify({ scoring: createHash('sha256').update(readFileSync('src/shared/content.ts')).update(readFileSync('src/shared/practiceQuantity.ts')).digest('hex'), generator: generatorHash() }) },
  plugins: [publicPrerender(), { name: 'page-metadata', transformIndexHtml: (html, context) => context.path === '/404.html' ? html : renderPageHtml(html, '/') }, { name: 'omit-finder-metadata', writeBundle(options) {
    if (!options.dir) return;
    for (const file of readdirSync(options.dir, { recursive: true, withFileTypes: true }))
      if (file.isFile() && file.name === '.DS_Store') unlinkSync(join(file.parentPath, file.name));
  } }, VitePWA({
    strategies: 'injectManifest', srcDir: 'src', filename: 'sw.ts', registerType: 'prompt', injectRegister: null,
    manifest: { id: '/', name: 'Lingfern', short_name: 'Lingfern', description: 'Read, listen, and grow into English.', start_url: '/', scope: '/', display: 'standalone', background_color: '#FFFFFF', theme_color: '#FFFFFF', icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }] },
    // Keep the full quote catalogue and evidence available offline.
    injectManifest: {
      buildPlugins: { vite: [workerBuild.worker] },
      // Keep the Word engine in one lazy chunk to preserve its module initialization order.
      maximumFileSizeToCacheInBytes: 6 * 1024 * 1024, globIgnores: ['prerender/**', 'assets/sw-runtime-*.js', 'assets/sw-precache-*.js'], globPatterns: ['**/*.{html,js,mjs,css,svg,png,webmanifest,woff2}', 'assets/harfbuzz-*.wasm', 'audio/a1-words/word-*.mp3', 'daily-quotes/*.{md,txt,json}', 'THIRD_PARTY_NOTICES.md', 'ipa/CC-BY-SA-*.txt', 'licenses/**/*', 'corpus/*.{md,txt}', 'dictionary/oewn-2025/{README.md,LICENSE.md,WNDB_License.txt}'],
      // Refetch notices cached before their browser-readable Content-Type was set.
      manifestTransforms: [entries => ({ manifest: entries.map(entry => entry.url.startsWith('licenses/') || [
        'THIRD_PARTY_NOTICES.md', 'dictionary/oewn-2025/README.md', 'dictionary/oewn-2025/LICENSE.md', 'daily-quotes/README.md',
      ].includes(entry.url) ? { ...entry, revision: `${entry.revision}-text-plain` } : entry) })],
    },
  }), workerBuild.entry],
  // Keep shared validation outside the entry to avoid its async catalogue cycle.
  build: { sourcemap: true, rolldownOptions: { input: ['index.html', '404.html'], output: { codeSplitting: { groups: [{ name: id => `messages-${id.split(/[\\/]/).at(-2)}`, test: /src[\\/]locales[\\/](?!en[\\/])[^/\\]+[\\/]messages\.json$/ }, { name: 'content', test: /src[\\/]shared[\\/]content\.ts$/ }, { name: 'app-shell', tags: ['$initial'], entriesAware: true }, { name: 'text-review', test: /content[\\/]corpus[\\/]text-review-rules\.json$/ }] } } } },
  server: {
    // Keep direct test imports and the app on one module instance after source edits.
    hmr: mode !== 'test-fixtures',
    proxy: Object.fromEntries(['/api', '/mcp', '/oauth', '/.well-known'].map(route => [route, 'http://127.0.0.1:8787'])),
  },
  test: { include: ['tests/*.test.ts'], setupFiles: ['fake-indexeddb/auto', 'tests/runtime-resources-setup.ts'], maxWorkers: 1 },
}));
