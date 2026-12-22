import { localeDirection, type Locale } from './locale.ts';
import { pageRoute } from './pageRoutes.ts';
import { seoCopy } from '../locales/seo.ts';

export const siteOrigin = 'https://lingfern.com';
export const publicPages: Readonly<Record<string, { title: string; descriptionKey: keyof typeof seoCopy.en }>> = {
  '/introduction': { title: 'Lingfern', descriptionKey: 'description' },
  '/library': { title: 'Library', descriptionKey: 'library' },
  '/library/dictionary': { title: 'Dictionary', descriptionKey: 'dictionary' },
  '/library/ipa': { title: 'IPA chart', descriptionKey: 'ipa' },
  '/library/grammar': { title: 'Usage', descriptionKey: 'grammar' },
  '/library/trees': { title: 'Structure tree', descriptionKey: 'trees' },
  '/writing': { title: 'Writing', descriptionKey: 'writing' },
  '/settings/about': { title: 'About', descriptionKey: 'about' },
};

// These routes describe the feature only. Keep them out of the public page list.
const privateDescriptions: Readonly<Record<string, keyof typeof seoCopy.en>> = {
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
  return path !== '/writing' && !((path === '/library' || path.startsWith('/library/')) && new URLSearchParams(search).has('q'));
}

// Text objects avoid Static Assets' automatic redirects for HTML filenames.
export const prerenderPath = (path: string, locale: Locale = 'en', search = '') => isPublicDocument(path, search) ? `/prerender${locale === 'en' ? '' : '/' + locale}${path}.html.txt` : undefined;

export function pageSeo(pathname: string, search = '', locale: Locale = 'en') {
  const path = pathname === '/' ? '/introduction' : pathname;
  const page = publicPages[path];
  const descriptionKey = page?.descriptionKey ?? (path.startsWith('/learn/') && pageRoute(path) ? 'learn' : privateDescriptions[path]);
  return {
    title: page?.title ?? 'Lingfern',
    description: seoCopy[locale][descriptionKey ?? 'description'],
    canonical: page ? siteOrigin + path : undefined,
    robots: isPublicDocument(path, search) ? 'index, follow' : 'noindex, follow',
    website: !!page && path === '/introduction',
  };
}

const escape = (text: string) => text.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);

// Offer direct links while the app resolves the visitor's route from local state.
function siteEntry(locale: Locale) {
  const links = Object.entries(publicPages).filter(([path]) => path !== '/introduction')
    .map(([path, page]) => `<a href="${path}">${escape(page.title)}</a>`).join(' ');
  return `<main data-site-entry><div class="narrow"><h1 lang="en"><a href="/introduction">Lingfern</a></h1><p>${escape(seoCopy[locale].description)}</p><nav lang="en" dir="ltr">${links}</nav></div></main>`;
}

export function seoHead(pathname: string, search = '', locale: Locale = 'en') {
  const seo = pageSeo(pathname, search, locale);
  const meta = (key: string, value: string, property = false) => `<meta data-lingfern-seo ${property ? 'property' : 'name'}="${key}" content="${escape(value)}">`;
  const tags = [
    `<title data-lingfern-seo lang="en">${escape(seo.title)}</title>`,
    meta('description', seo.description), meta('robots', seo.robots),
    meta('og:type', 'website', true), meta('og:site_name', 'Lingfern', true),
    meta('og:title', seo.title, true), meta('og:description', seo.description, true),
    meta('og:image', `${siteOrigin}/icon-512.png`, true), meta('og:image:type', 'image/png', true),
    meta('og:image:width', '512', true), meta('og:image:height', '512', true),
    meta('og:image:alt', 'Lingfern fern symbol', true),
    meta('twitter:card', 'summary'), meta('twitter:title', seo.title), meta('twitter:description', seo.description),
    meta('twitter:image', `${siteOrigin}/icon-512.png`), meta('twitter:image:alt', 'Lingfern fern symbol'),
  ];
  if (seo.canonical) tags.push(`<link data-lingfern-seo rel="canonical" href="${seo.canonical}">`, meta('og:url', seo.canonical, true));
  if (seo.website) tags.push(`<script data-lingfern-seo type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebSite', name: 'Lingfern', url: siteOrigin + '/' }).replace(/</g, '\\u003c')}</script>`);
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
