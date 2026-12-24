import { localeDirection, type Locale } from './locale.ts';
import { pageRoute } from './pageRoutes.ts';
import { seoCopy } from '../locales/seo.ts';
import { publicSearch } from './indexing.ts';

export const siteOrigin = 'https://lingfern.com';
export function shareLocale(locale: Locale) {
  const { language, region } = new Intl.Locale(locale).maximize();
  return language + '_' + region;
}
type PublicPage = { key: keyof typeof seoCopy.en.titles | 'about'; updated: string; screenshot?: string };
export const publicPages: Readonly<Record<string, PublicPage>> = {
  '/introduction': { key: 'introduction', updated: '2026-12-24' },
  '/library': { key: 'library', updated: '2026-12-24', screenshot: 'offline-resources' },
  '/library/dictionary': { key: 'dictionary', updated: '2026-12-24' },
  '/library/ipa': { key: 'ipa', updated: '2026-12-24', screenshot: 'ipa' },
  '/library/grammar': { key: 'grammar', updated: '2026-12-24', screenshot: 'usage' },
  '/library/trees': { key: 'trees', updated: '2026-12-24', screenshot: 'syntax' },
  '/writing': { key: 'writing', updated: '2026-12-24', screenshot: 'word' },
  '/settings/about': { key: 'about', updated: '2026-12-24' },
};

// These routes describe the feature only. Keep them out of the public page list.
const privateDescriptions: Readonly<Record<string, keyof typeof seoCopy.en.descriptions>> = {
  '/today': 'today',
  '/start': 'start',
  '/progress': 'progress',
  '/library/saved': 'saved',
  '/library/history': 'history',
  '/settings': 'settings',
  '/settings/assistant': 'api',
  '/settings/growth': 'growth',
};

// Lookup results and parameterized Writing sessions always use the private shell.
export function isPublicDocument(path: string, search: string) {
  if (!Object.hasOwn(publicPages, path)) return false;
  if (!search) return true;
  return path !== '/writing' && publicSearch(search);
}

// Text objects avoid Static Assets' automatic redirects for HTML filenames.
export const prerenderPath = (path: string, locale: Locale = 'en', search = '') => isPublicDocument(path, search) ? `/prerender${locale === 'en' ? '' : '/' + locale}${path}.html.txt` : undefined;

function publicTitle(page: PublicPage, locale: Locale) {
  return page.key === 'about' ? 'About Lingfern' : seoCopy[locale].titles[page.key];
}

export function pageSeo(pathname: string, search = '', locale: Locale = 'en') {
  const path = pathname === '/' ? '/introduction' : pathname;
  const page = publicPages[path];
  const descriptionKey = page?.key ?? (path.startsWith('/learn/') && pageRoute(path) ? 'learn' : privateDescriptions[path]);
  const index = isPublicDocument(path, search);
  return {
    title: page ? publicTitle(page, locale) : 'Lingfern',
    titleLanguage: page && page.key !== 'about' ? locale : 'en',
    description: seoCopy[locale].descriptions[descriptionKey ?? 'introduction'],
    canonical: page ? siteOrigin + path : undefined,
    robots: index ? 'index, follow' : 'noindex, follow',
    website: index && path === '/introduction',
    image: index && page?.screenshot ? `${siteOrigin}/docs-media/${locale.toLowerCase()}/${page.screenshot}.webp` : undefined,
  };
}

const escape = (text: string) => text.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);

// Offer direct links while the app resolves the visitor's route from local state.
function siteEntry(locale: Locale) {
  const links = Object.entries(publicPages).filter(([path]) => path !== '/introduction')
    .map(([path, page]) => `<a href="${path}"${page.key === 'about' ? ' lang="en"' : ''}>${escape(publicTitle(page, locale))}</a>`).join(' ');
  return `<main data-site-entry><div class="narrow"><h1 lang="en"><a href="/introduction">Lingfern</a></h1><p>${escape(seoCopy[locale].descriptions.introduction)}</p><nav>${links}</nav></div></main>`;
}

export function seoHead(pathname: string, search = '', locale: Locale = 'en') {
  const seo = pageSeo(pathname, search, locale);
  const meta = (key: string, value: string, property = false) => `<meta data-lingfern-seo ${property ? 'property' : 'name'}="${key}" content="${escape(value)}">`;
  const tags = [
    `<title data-lingfern-seo lang="${seo.titleLanguage}">${escape(seo.title)}</title>`,
    meta('description', seo.description), meta('robots', seo.robots),
    meta('og:type', 'website', true), meta('og:site_name', 'Lingfern', true), meta('og:locale', shareLocale(locale), true),
    meta('og:title', seo.title, true), meta('og:description', seo.description, true),
    meta('og:image', seo.image ?? `${siteOrigin}/icon-512.png`, true),
    meta('og:image:type', seo.image ? 'image/webp' : 'image/png', true),
    meta('og:image:alt', seo.image ? seo.title : 'Lingfern', true),
    meta('twitter:card', 'summary'), meta('twitter:title', seo.title), meta('twitter:description', seo.description),
    meta('twitter:image', seo.image ?? `${siteOrigin}/icon-512.png`), meta('twitter:image:alt', seo.image ? seo.title : 'Lingfern'),
  ];
  if (!seo.image) tags.push(meta('og:image:width', '512', true), meta('og:image:height', '512', true));
  if (seo.canonical) tags.push(`<link data-lingfern-seo rel="canonical" href="${seo.canonical}">`, meta('og:url', seo.canonical, true));
  if (seo.robots === 'index, follow') {
    const site = { '@type': 'WebSite', name: 'Lingfern', url: siteOrigin + '/' };
    const page = seo.website ? { ...site, inLanguage: locale } : {
      '@type': pathname === '/settings/about' ? 'AboutPage' : 'WebPage',
      name: seo.title, url: seo.canonical, inLanguage: seo.titleLanguage, isPartOf: site,
    };
    const json = JSON.stringify({ '@context': 'https://schema.org', ...page, description: seo.description });
    tags.push(`<script data-lingfern-seo type="application/ld+json">${json.replace(/</g, '\\u003c')}</script>`);
  }
  return tags.join('\n');
}

export function renderPageHtml(html: string, pathname: string, search = '', locale: Locale = 'en') {
  // Only the navigation shell uses the external SVG mask. The introduction embeds its logo.
  const mask = ['/', '/introduction', '/writing'].includes(pathname) ? '' : '<link rel="preload" href="/icon.svg" as="image" type="image/svg+xml" fetchpriority="high" crossorigin="anonymous" />';
  let blocks = 0;
  const rendered = html.replace(/<!--seo:start-->[\s\S]*?<!--seo:end-->/g, () => {
    blocks++;
    return `<!--seo:start-->${seoHead(pathname, search, locale)}${mask}<!--seo:end-->`;
  });
  if (blocks !== 1) throw Error('SEO_TEMPLATE');
  // The cached index is also the shell for private and offline navigation.
  // Match only that shell, leaving hydrated public documents intact.
  return rendered.replace(/<div id="root">(?:<main data-site-entry>[\s\S]*?<\/main>)?<\/div>/, () =>
    `<div id="root">${pathname === '/' ? siteEntry(locale) : ''}</div>`
  ).replace(/<html\b[^>]*>/i, tag => tag
    .replace(/\s(?:lang|dir)="[^"]*"/gi, '')
    .replace('>', ` lang="${locale}" dir="${localeDirection(locale)}">`));
}
