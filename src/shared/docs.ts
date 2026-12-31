import { languages, type Language } from './languages.ts';

export function docsPath(locale?: Language, page = '') {
  return '/docs' + (locale ? '/' + locale.toLowerCase() : '') + (page ? '/' + page : '');
}

const articleSlug = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const docsAssets = {
  'feed.xml': 'application/rss+xml',
  'search.json': 'application/json',
  'offline.json': 'application/json',
} as const;

// Only map known path shapes. An absent article is a 404, never the application shell.
export function docsRoute(path: string, fallback: Language) {
  const match = /^\/docs(?:\/([a-zA-Z0-9.-]{1,80})(?:\/([a-z0-9.-]{1,80}))?)?\/?$/.exec(path);
  if (!match) return;
  const lang = languages.find(l => l.toLowerCase() === match[1]?.toLowerCase());
  if (!lang && match[2]) return;
  const page = (lang ? match[2] : match[1]) ?? '';
  const asset = Object.hasOwn(docsAssets, page) ? page as keyof typeof docsAssets : undefined;
  if (!asset && page && (!articleSlug.test(page) || page === 'index')) return;
  const locale = lang || fallback;
  return {
    locale, page, fixed: !!lang, canonical: docsPath(lang, page),
    contentType: asset ? docsAssets[asset] : 'text/html',
    file: `/prerender/docs/${locale.toLowerCase()}/${asset ?? (page || 'index') + '.html'}.txt`,
  };
}

export type SearchEntry = {
  slug: string; title: string; description: string; group: string;
  sections: { id: string; heading: string; text: string }[];
};

// A failed transfer can still finish with HTTP 200 and syntactically valid JSON.
export function isSearchIndex(value: unknown): value is SearchEntry[] {
  return Array.isArray(value) && value.length > 0 && value.every((entry: SearchEntry) =>
    typeof entry?.slug === 'string' && entry.slug !== 'index' && articleSlug.test(entry.slug)
    && typeof entry.title === 'string' && entry.title.trim().length > 0 && typeof entry.description === 'string' && typeof entry.group === 'string'
    && Array.isArray(entry.sections) && entry.sections.every(section =>
      typeof section?.id === 'string' && typeof section.heading === 'string' && typeof section.text === 'string'));
}

export type DocFile = { url: string; bytes: number; sha256: string };
export type DocsManifest = { locale: Language; files: DocFile[] };
