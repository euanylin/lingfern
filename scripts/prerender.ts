import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { createHash } from 'node:crypto';
import { createServer, type Plugin, type ResolvedConfig } from 'vite';
import { publicPages, prerenderPath, renderPageHtml } from '../src/shared/seo.ts';
import { localeSchema } from '../src/shared/locale.ts';
import type { PublicPageState } from '../src/shared/prerender.ts';
import { formatCalendarDay } from '../src/core/dailyQuoteFormat.ts';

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
          for (const locale of localeSchema.options) {
            const state: PublicPageState = { ...base, locale };
            if (path === '/introduction') state.dayLabel = formatCalendarDay(day, locale);
            if (path === '/library/grammar' && !['en', 'zh-Hans', 'zh-Hant'].includes(locale)) state.grammarTranslation = await data(`grammar/i18n/${locale}.json`);
            const body = await render(state);
            if (/<script\b|<!--\$!-->|hidden id="S:/.test(body)) throw Error('PUBLIC_BODY_INCOMPLETE');
            const styled = extractPublicStyles(body);
            const json = JSON.stringify(state).replace(/&/g, '&amp;').replace(/'/g, '&#39;').replace(/</g, '&lt;');
            let html = renderPageHtml(template, path, '', locale).replace('<div id="root"></div>', () => `<div id="root" data-public-page='${json}'>${styled.html}</div>`);
            if (path === '/writing') {
              // Start hydration dependencies with the shell. The editor stays document-only.
              const modules = new Set<string>();
              for (const chunk of Object.values(bundle)) {
                if (chunk.type !== 'chunk' || !chunk.isDynamicEntry) continue;
                if (chunk.name !== 'Writing' && !chunk.facadeModuleId?.endsWith(`/locales/${locale}/messages.json`)) continue;
                modules.add(chunk.fileName);
                for (const dependency of chunk.imports) modules.add(dependency);
              }
              for (const file of modules) {
                if (!html.includes(`="/${file}"`)) html = html.replace('</head>', `<link rel="modulepreload" crossorigin href="/${file}"></head>`);
              }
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
            await writeFile(file, html);
          }
        }
      } finally { await server.close(); }
    },
  };
}
