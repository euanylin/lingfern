import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { Plugin } from 'vite';
import { docsPath, docsRoute, type DocFile, type SearchEntry } from '../../src/shared/docs.ts';
import { languages, type Language } from '../../src/shared/languages.ts';
import { requestLocale } from '../../src/shared/locale.ts';
import { article, catalogue, digest, labels, links, type Item } from './content.ts';
import { compile } from './markdown.ts';
import { feed, render, type Edition } from './render.ts';
import { docsSitemap, syncAppSitemap } from '../sitemaps.ts';
import { documentRobots, documentTransform } from '../../src/shared/indexing.ts';

export function edition(locale: Language, items: Item[], assets: Edition['assets']): Edition {
  const t = labels(locale);
  const all = items.map(item => article(item, locale, t));
  const resolve = links(all, locale);
  const articles = all.map(item => compile(item, t, resolve));
  const headings = new Map(articles.map(doc => [doc.slug, new Set([...doc.html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]))]));
  headings.set('', new Set(Object.keys(t.groups).map(group => 'topic-' + group)));
  for (const doc of articles) {
    for (const [, href] of doc.html.matchAll(/\bhref="([^"]+)"/g)) {
      if (!href.startsWith('#') && !href.startsWith('/docs/')) continue;
      const [target, hash] = href.split('#');
      if (target && target !== docsPath(locale) && !target.startsWith(docsPath(locale) + '/')) throw Error(`Unexpected edition in ${doc.path}: ${href}`);
      const id = target ? target.slice(docsPath(locale).length + 1) : doc.slug;
      if (!headings.has(id) || (hash && !['top', 'main'].includes(hash) && !headings.get(id)!.has(decodeURIComponent(hash)))) {
        throw Error(`Invalid article link in ${doc.path}: ${href}`);
      }
    }
  }
  return { t, locale, articles, assets };
}

// Tutorials may localize examples. Reference code must match the source.
function translationShape(doc: Edition['articles'][number], locale: Language) {
  const prefix = docsPath(locale);
  const links = [...doc.html.matchAll(/<a href="([^"]+)"/g)].map(([, url]) =>
    url === prefix || url.startsWith(prefix + '/') ? '/docs' + url.slice(prefix.length) : url).sort();
  const code = doc.source ? [...doc.html.matchAll(/<code>([\s\S]*?)<\/code>/g)].map(m => m[1]).sort() : [];
  return JSON.stringify({ sections: doc.headings.map(h => [h.depth, h.id]), links, code });
}

export function checkEditions(items: Item[], assets: Edition['assets'], emit?: (set: Edition) => void) {
  const shapes = new Map<Language, Map<string, { path: string; shape: string }>>();
  for (const locale of languages) {
    const set = edition(locale, items, assets);
    shapes.set(locale, new Map(set.articles.map(doc => [doc.slug, { path: doc.path, shape: translationShape(doc, locale) }])));
    emit?.(set);
  }
  const errors: string[] = [];
  for (const { slug, original = 'en' } of items) {
    const source = shapes.get(original)!.get(slug)!;
    for (const [locale, pages] of shapes) {
      const page = pages.get(slug)!;
      if (page.shape !== source.shape) errors.push(`${locale}: ${page.path} differs from ${source.path}`);
    }
  }
  if (errors.length) throw Error('Mismatched translated sections, links or code:\n' + errors.join('\n'));
}

const descriptor = (url: string, data: string | Buffer): DocFile => ({ url, bytes: Buffer.byteLength(data), sha256: digest(data) });

export function documents(set: Edition, resources: DocFile[] = []) {
  const { locale, articles } = set;
  const output = new Map<string, string>();
  const search: SearchEntry[] = articles.map(({ slug, group, title, description, sections }) => ({ slug, group, title, description, sections }));
  const images = new Set<string>();
  output.set('', render(set));
  for (const doc of articles) {
    output.set(doc.slug, render(set, doc));
    for (const url of doc.images) images.add(url);
  }
  output.set('search.json', JSON.stringify(search));
  output.set('feed.xml', feed(set));
  const files = [...output].map(([key, data]) => descriptor(docsPath(locale, key), data));
  for (const url of images) files.push(descriptor(url, readFileSync('public' + url)));
  output.set('offline.json', JSON.stringify({ locale, files: [...files, ...resources] }));
  return output;
}

export function documentation(): Plugin {
  return {
    name: 'lingfern-docs',
    configResolved(config) {
      if (config.mode !== 'test' && config.mode !== 'test-fixtures') syncAppSitemap();
    },
    configureServer(server) {
      if (server.config.mode === 'test-fixtures') return;
      const cache = new Map<Language, Map<string, string>>();
      server.watcher.on('all', (_, file) => {
        if (/[/\\]docs[/\\]|\.md$|about-(credits|packages)\.json|[/\\]docs-media[/\\]/.test(file)) cache.clear();
      });
      server.middlewares.use((req, res, next) => {
        if (!req.url?.startsWith('/docs') || !['GET', 'HEAD'].includes(req.method ?? '')) return next();
        const url = new URL(req.url, 'http://localhost');
        if (url.pathname === '/docs-sitemap.xml') {
          res.setHeader('Content-Type', 'application/xml; charset=utf-8');
          return res.end(docsSitemap(catalogue()));
        }
        if (!/^\/docs(?:\/|$)/.test(url.pathname)) return next();
        // The tree editor imports the agent prompt as a Vite module, not a reader page.
        if (url.pathname === '/docs/lingfern-agent.en.md' && url.searchParams.has('raw')) return next();
        const route = docsRoute(url.pathname, requestLocale(req.headers['accept-language'] ?? null));
        if (route) {
          if (url.pathname !== route.canonical) {
            res.writeHead(301, { Location: route.canonical + url.search });
            return res.end();
          }
          if (!cache.has(route.locale)) cache.set(route.locale, documents(edition(route.locale, catalogue(), { js: '/src/docs/reader.ts', css: ['/src/docs/reader.css'] })));
          const value = cache.get(route.locale)!.get(route.page);
          if (value) {
            res.setHeader('Content-Type', route.contentType + '; charset=utf-8');
            res.setHeader('Content-Language', route.locale);
            if (!route.fixed) res.setHeader('Vary', 'Accept-Language');
            const robots = documentRobots(route.contentType, url.search);
            res.setHeader('X-Robots-Tag', robots);
            res.setHeader('Cache-Control', url.search ? 'private, no-store' : route.fixed ? 'no-cache' : 'private, no-cache');
            const transform = documentTransform(route, robots);
            return res.end(req.method === 'HEAD' ? undefined : transform ? transform(value) : value);
          }
        }
        res.writeHead(404, { 'X-Robots-Tag': 'noindex' });
        res.end();
      });
    },
    writeBundle(options, bundle) {
      const directory = options.dir;
      const reader = Object.values(bundle).find(b => b.type === 'chunk' && b.facadeModuleId?.endsWith('/src/docs/reader.ts'));
      if (!directory || reader?.type !== 'chunk') throw Error('Missing documentation entry');
      const files = new Set<string>();
      const styles = new Set<string>();
      // Entry-aware splitting can move the stylesheet to a shared chunk.
      // Use the actual static import graph, without pulling in editor modules.
      const include = (file: string) => {
        if (files.has(file)) return;
        files.add(file);
        const part = bundle[file];
        if (part?.type === 'chunk') {
          part.imports.forEach(include);
          part.viteMetadata?.importedCss.forEach(style => styles.add(style));
        }
      };
      include(reader.fileName);
      if (!styles.size) throw Error('Missing documentation styles');
      styles.forEach(style => files.add(style));
      const assets = { js: '/' + reader.fileName, css: [...styles].map(file => '/' + file) };
      const resources = [...files].map(file => descriptor('/' + file, readFileSync(join(directory, file))));
      const items = catalogue();
      checkEditions(items, assets, set => {
        const { locale } = set;
        for (const [name, data] of documents(set, resources)) {
          const path = join(directory, docsRoute(docsPath(locale, name), locale)!.file);
          mkdirSync(dirname(path), { recursive: true });
          writeFileSync(path, data);
        }
      });
      writeFileSync(join(directory, 'docs-sitemap.xml'), docsSitemap(items));
    },
  };
}
