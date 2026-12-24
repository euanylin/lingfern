import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { docsPath } from '../src/shared/docs.ts';
import { languages, type Language } from '../src/shared/languages.ts';
import { publicPages, siteOrigin } from '../src/shared/seo.ts';
import { articleDate, type Item } from './docs/content.ts';

// Dates are editorial, never derived from the clock, git checkout or build time.
function entry(path: string, date: string) {
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date) throw Error('Invalid sitemap date for ' + path);
  return `  <url><loc>${siteOrigin}${path}</loc><lastmod>${date}</lastmod></url>`;
}

function urlset(entries: string[]) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join('\n')}
</urlset>
`;
}

export function appSitemap() {
  return urlset(Object.entries(publicPages).map(([path, page]) => entry(path, page.updated)));
}

export function syncAppSitemap() {
  const file = 'public/sitemap.xml';
  const xml = appSitemap();
  if (!existsSync(file) || readFileSync(file, 'utf8') !== xml) writeFileSync(file, xml);
}

export const docsIndexUpdated = '2026-12-24';

export function docsSitemap(items: Item[], indexUpdated = docsIndexUpdated) {
  return urlset(languages.flatMap((locale: Language) => {
    const dates = items.map(item => articleDate(item, locale));
    const latest = [indexUpdated, ...dates].sort().at(-1)!;
    return [entry(docsPath(locale), latest), ...items.map((item, i) => entry(docsPath(locale, item.slug), dates[i]))];
  }));
}
