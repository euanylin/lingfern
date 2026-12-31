import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { createHash } from 'node:crypto';
import { createServer, type Plugin, type ResolvedConfig, type ResolveModulePreloadDependenciesFn } from 'vite';
import { publicPages, prerenderPath, renderPageHtml } from '../src/shared/seo.ts';
import { localeSchema } from '../src/shared/locale.ts';
import type { PublicPageState } from '../src/shared/prerender.ts';
import { formatCalendarDay } from '../src/core/dailyQuoteFormat.ts';
import { wordEditorDependency } from './build-chunks.ts';

// Mirror the views prepared on entry. Keep optional tools and data out of the preload graph.
const settings = ['ApiSettingsSummary', 'GithubIdentity', 'ProfileBackup', 'SyncConflicts'];
const entryViews: Record<string, string[]> = {
  '/writing': ['Writing'], '/introduction': ['Welcome', ...settings], '/settings/about': ['About'],
  '/library': ['OfflineInstall', 'CommunityImport'],
  '/library/ipa': ['IpaChart'], '/library/trees': ['TreeDiagram'],
  '/library/grammar': ['GrammarLookup'], '/library/dictionary': ['Dictionary'],
  '/today': ['dailyQuoteOnDemand', 'Fern', 'CorpusPractice'], '/progress': ['SessionHistory', 'CompletionTiming'],
  '/settings': settings, '/library/history': ['LookupHistory'], '/library/saved': ['SavedWords'],
};
const pageModules = new Set([
  ...Object.values(entryViews).flat(),
  'ApiSettings', 'GrowthSettings', 'HistoryResources', 'Learning', 'TaskCatalogue', 'UnsavedDemo',
]);

export const preloadDependencies: ResolveModulePreloadDependenciesFn = (entry, files, { hostType }) => {
  if (hostType === 'html') return files;
  // Page retry checks these links before reloading, even on private query routes.
  if (pageModules.has(basename(entry).split('-')[0])) return files.includes(entry) ? files : [entry, ...files];
  // Keep retryable entries and the editor's ordered imports out of WebKit's preload cache.
  return files.filter(file => file !== entry && !wordEditorDependency(file) && !/^(?:officeImport|wordRoundTrip)-.*\.js$/.test(basename(file)));
};

const attributeJson = (value: object) => JSON.stringify(value).replace(/&/g, '&amp;').replace(/'/g, '&#39;').replace(/</g, '&lt;');

// Discover render-blocking styles before the scripts, preserving cascade order.
function stylesFirst(html: string) {
  return html.replace(/<head>[\s\S]*?<\/head>/, head => {
    const sheets = head.match(/<link rel="stylesheet"[^>]*>/g) ?? [];
    return head.replace(/<link rel="stylesheet"[^>]*>/g, '').replace('<script type="module"', () =>
      sheets.join('\n    ') + '\n    <script type="module"');
  });
}

export function extractPublicStyles(body: string) {
  const rules = new Map<string, string>();
  const html = body.replace(/<[^>]+\sstyle="[^"]*"[^>]*>/g, tag => {
    const style = tag.match(/\sstyle="([^"]*)"/)![1];
    if (/[&<>]/.test(style)) throw Error('PUBLIC_STYLE_ENCODING');
    const name = `public-style-${createHash('sha256').update(style).digest('hex').slice(0, 12)}`;
    rules.set(name, style);
    tag = tag.replace(/\sstyle="[^"]*"/, () => ` data-public-style="${style}"`);
    return /\sclass="/.test(tag) ? tag.replace(/\sclass="/, ` class="${name} `) : tag.replace(/(\/?)>$/, ` class="${name}"$1>`);
  });
  return { html, css: [...rules].map(([name, style]) => `.${name}{${style}}`).join('\n') };
}

export function publicPrerender(): Plugin {
  let config: ResolvedConfig;
  return {
    name: 'public-prerender', apply: 'build',
    configResolved(value) { config = value; },
    async writeBundle(options, bundle) {
      if (!options.dir) throw Error('PUBLIC_BUILD_DIRECTORY');
      const index = bundle['index.html'];
      if (index?.type !== 'asset' || typeof index.source !== 'string') throw Error('PUBLIC_HTML_TEMPLATE');
      const template = index.source;
      const entries = Object.values(bundle).filter(chunk => chunk.type === 'chunk' && chunk.isDynamicEntry);
      const modulesFor = (names: string[], locale?: string) => {
        const files = new Set<string>();
        function visit(file: string) {
          const chunk = bundle[file];
          if (chunk?.type !== 'chunk' || files.has(file) || template.includes('="/' + file + '"')) return;
          files.add(file);
          for (const dependency of chunk.imports) visit(dependency);
        }
        // Preserve request order for entries with a follow-up data fetch.
        for (const name of names) for (const chunk of entries) if (chunk.name === name) visit(chunk.fileName);
        if (locale) for (const chunk of entries) {
          if (chunk.type === 'chunk' && chunk.facadeModuleId?.endsWith('/locales/' + locale + '/messages.json')) visit(chunk.fileName);
        }
        return [...files];
      };
      // A single offline shell serves every private route. The blocking appearance script
      // knows the path and cached locale before the application modules finish downloading.
      const hints = Object.fromEntries([
        ...Object.entries(entryViews).filter(([path]) => !Object.hasOwn(publicPages, path)).map(([path, names]) => [path, modulesFor(names)]),
        ['/introduction', modulesFor(entryViews['/introduction'])],
        // Shared brackets and saved trees use this private shell, not the public example.
        ['/library/trees', modulesFor(entryViews['/library/trees'])],
        ...localeSchema.options.map(locale => [locale, modulesFor([], locale)]),
      ]);
      const appearance = '<script src="/appearance.js"';
      const quote = Object.values(bundle).find(item => item.type === 'chunk' && item.isEntry && item.facadeModuleId?.endsWith('/app/prepareDailyQuote.ts'));
      if (!quote) throw Error('QUOTE_ENTRY_MISSING');
      const shell = stylesFirst(template)
        .replace(appearance, () => appearance + " data-entry-modules='" + attributeJson(hints) + "'")
        .replace('</head>', `<script type="module" async crossorigin src="/${quote.fileName}"></script></head>`);
      await writeFile(join(options.dir, 'index.html'), shell);
      // The renderer only loads SSR modules. Do not replace a running dev server's browser dependencies.
      const server = await createServer({
        mode: config.mode, optimizeDeps: { noDiscovery: true, include: [] }, logLevel: 'error',
        server: { middlewareMode: true, watch: null, hmr: false, ws: false },
      });
      try {
        const { render } = await server.ssrLoadModule('/src/prerender.tsx') as typeof import('../src/prerender');
        const day = new Date().toISOString().slice(0, 10);
        const data = async (name: string) => JSON.parse(await readFile(`${config.publicDir}/${name}`, 'utf8'));
        for (const path of Object.keys(publicPages)) {
          const base: PublicPageState = { path, day };
          if (path === '/library/grammar') base.grammar = await data('grammar/entries.json');
          if (path === '/library/ipa') { base.ipa = await data('ipa/entries.json'); base.sounds = await data('ipa/full-sounds.json'); }
          const styles = path === '/introduction' ? ['Welcome.css'] : path === '/library/ipa' ? ['IpaChart.css', 'viewSwitch.css']
            : path === '/writing' ? ['writing.css'] : path === '/library/trees' ? ['TreeDiagram.css'] : [];
          const sheets = styles.map(style => {
            const asset = Object.values(bundle).find(item => item.type === 'asset' && item.names.includes(style));
            if (!asset) throw Error(`PUBLIC_CSS_MISSING:${style}`);
            return '/' + asset.fileName;
          });
          // The package picker imports its own stylesheet. Discover it with the
          // page to avoid moving the import controls when the picker resolves.
          if (path === '/library' || path === '/library/trees') {
            for (const file of modulesFor(entryViews[path])) {
              const chunk = bundle[file];
              if (chunk.type === 'chunk') chunk.viteMetadata?.importedCss.forEach(css => sheets.push('/' + css));
            }
          }
          for (const locale of localeSchema.options) {
            const state: PublicPageState = { ...base, locale };
            if (path === '/introduction') state.dayLabel = formatCalendarDay(day, locale);
            if (path === '/library/grammar' && !['en', 'zh-Hans', 'zh-Hant'].includes(locale)) state.grammarTranslation = await data(`grammar/i18n/${locale}.json`);
            const body = await render(state);
            if (/<script\b|<!--\$!-->|hidden id="S:/.test(body)) throw Error('PUBLIC_BODY_INCOMPLETE');
            const styled = extractPublicStyles(body);
            // Stream the visible page before the much larger reference data.
            const { grammar, grammarTranslation, ipa, sounds, ...header } = state;
            const reference = grammar || ipa
              ? `<template data-public-reference='${attributeJson({ grammar, grammarTranslation, ipa, sounds })}'></template>` : '';
            let html = renderPageHtml(template, path, '', locale).replace('<div id="root"></div>', () =>
              `<div id="root" data-public-page='${attributeJson(header)}'>${styled.html}</div>${reference}`);
            html = html.replace(appearance, appearance + ' data-prerendered');
            for (const file of modulesFor(entryViews[path] ?? [], locale)) {
              if (!html.includes(`="/${file}"`)) html = html.replace('</head>', `<link rel="modulepreload" crossorigin href="/${file}"></head>`);
            }
            for (const sheet of sheets) {
              if (!html.includes(`href="${sheet}"`)) html = html.replace('</head>', `<link rel="stylesheet" href="${sheet}"></head>`);
            }
            if (html === template || !html.includes('data-public-page=') || Buffer.byteLength(html) > 1024 * 1024) throw Error('PUBLIC_HTML_INVALID');
            const file = join(options.dir, prerenderPath(path, locale)!.slice(1));
            await mkdir(dirname(file), { recursive: true });
            if (styled.css) {
              const css = `/prerender/styles-${createHash('sha256').update(styled.css).digest('hex').slice(0, 12)}.css`;
              await writeFile(join(options.dir, css), styled.css);
              html = html.replace('</head>', `<link rel="stylesheet" href="${css}"></head>`);
            }
            await writeFile(file, stylesFirst(html));
          }
        }
      } finally { await server.close(); }
    },
  };
}
