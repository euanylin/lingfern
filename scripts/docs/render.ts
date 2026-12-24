import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AppNav, HomeMark } from '../../src/app/AppNav.tsx';
import { docsLabels } from '../../src/locales/docs.ts';
import { docsPath } from '../../src/shared/docs.ts';
import { languages, languageChoicesByName, nativeNames, type Language } from '../../src/shared/languages.ts';
import { localeDirection } from '../../src/shared/locale.ts';
import { shareLocale, siteOrigin } from '../../src/shared/seo.ts';
import { escape as e } from './markdown.ts';
import type { Publication, Text, Topic } from './content.ts';

type Assets = { js: string; css: string[] };
export type Edition = { locale: Language; t: Text; articles: Publication[]; assets: Assets };
const glyphs = {
  search: 'M17.5 17.5 22 22M11 19a8 8 0 1 1 .01 0Z',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  back: 'M20 12H4m7-7-7 7 7 7',
  up: 'M12 20V4m-7 7 7-7 7 7',
  leave: 'M5 19 19 5M7 5h12v12',
  down: 'm6 9 6 6 6-6',
  globe: 'M2 12h20M12 2a10 10 0 1 0 .01 0ZM12 2q-9 10 0 20 9-10 0-20',
  close: 'm5 5 14 14M5 19 19 5',
  save: 'M12 2v13m-5-5 5 5 5-5M3 15v5q0 1 1 1h16q1 0 1-1v-5',
  copy: 'M9 13a4 4 0 0 0 6 0l5-5a4.25 4.25 0 0 0-6-6L11 5M15 11a4 4 0 0 0-6 0l-5 5a4.25 4.25 0 0 0 6 6l3-3',
  menu: 'M4 6h16M4 12h10M4 18h16',
  rss: 'M3 3a18 18 0 0 1 18 18M3 10a11 11 0 0 1 11 11M6 19a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
  tick: 'm4 12 5 5L20 6',
};
function icon(key: keyof typeof glyphs, size = 18) {
  return `<svg class="icon i-${key}" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7"><path d="${glyphs[key]}"/></svg>`;
}

const origin = (lang?: Language, slug?: string) => siteOrigin + docsPath(lang, slug);
const languageOptions = languageChoicesByName();
const safeJson = (obj: unknown) => JSON.stringify(obj).replaceAll('<', '\\u003c');
const groups = (t: Text) => Object.keys(t.groups) as Topic[];
const modified = (doc: Publication) => doc.updated + 'T00:00:00+08:00';
const newest = (docs: Publication[]) => [...docs].sort((a, b) => b.updated.localeCompare(a.updated));
const dates = new Map(languages.map(l => [l, new Intl.DateTimeFormat(l, { timeZone: 'Asia/Shanghai', dateStyle: 'medium' })]));
const times = new Map(languages.map(l => [l, new Intl.NumberFormat(l, { style: 'unit', unit: 'minute', unitDisplay: 'short' })]));
function date(locale: Language, article: Publication) {
  return `<time datetime="${article.updated}">${dates.get(locale)!.format(new Date(modified(article)))}</time>`;
}
function metadata({locale, t}: Edition, article: Publication, compact = false) {
  const minutes = times.get(locale)!.format(article.minutes);
  const duration = t.readTime.replace('{time}', minutes);
  if (compact) return `<span class="meta"><span>${e(t[article.kind])}</span><time datetime="PT${article.minutes}M" aria-label="${e(duration)}">${e(minutes)}</time></span>`;
  return `<span class="meta">${date(locale, article)}<span>${e(duration)}</span></span>`;
}

function head({ t, locale, assets }: Edition, doc?: Publication) {
  const title = doc?.title ?? t.indexTitle;
  const brandedTitle = title.includes('Lingfern') ? title : title + ' · Lingfern';
  const description = doc?.description ?? t.intro;
  const canonical = origin(locale, doc?.slug);
  const cover = doc?.cover;
  const ld = {
    '@context': 'https://schema.org', '@type': doc ? 'Article' : 'CollectionPage',
    url: canonical, name: brandedTitle, description, inLanguage: locale,
    isPartOf: doc ? { '@type': 'CollectionPage', name: t.heading, url: origin(locale) }
      : { '@type': 'WebSite', name: 'Lingfern', url: siteOrigin + '/' },
    ...(doc ? { headline: title, dateModified: doc.updated, articleSection: t.groups[doc.group], mainEntityOfPage: canonical }
      : { hasPart: groups(t).map(group => ({ '@type': 'WebPageElement', name: t.groups[group], url: canonical + '#topic-' + group })) }),
    author: { '@type': 'Organization', name: 'Lingfern', url: siteOrigin },
    ...(cover && { image: siteOrigin + cover.src }),
  };
  const breadcrumb = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Lingfern', item: siteOrigin + '/introduction' },
      { '@type': 'ListItem', position: 2, name: t.heading, item: origin(locale) },
      ...(doc ? [{ '@type': 'ListItem', position: 3, name: doc.title, item: canonical }] : []),
    ],
  };
  return `<!doctype html>
<html lang="${locale}" dir="${localeDirection(locale)}" data-docs="${doc?.slug ?? ''}" data-palette="basic">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#ffffff">
<title>${e(title)}</title>
<meta name="description" content="${e(description)}">
<meta name="robots" content="index, follow">
<link rel="canonical" href="${canonical}">
${languages.map(l => `<link rel="alternate" hreflang="${l}" href="${origin(l, doc?.slug)}">`).join('\n')}
<link rel="alternate" hreflang="x-default" href="${origin(undefined, doc?.slug)}">
<link rel="alternate" type="application/rss+xml" title="Lingfern · ${e(t.heading)}" href="${origin(locale, 'feed.xml')}">
<meta property="og:type" content="${doc ? 'article' : 'website'}">
<meta property="og:site_name" content="Lingfern">
<meta property="og:title" content="${e(brandedTitle)}">
<meta property="og:description" content="${e(description)}">
<meta property="og:url" content="${canonical}">
<meta property="og:locale" content="${shareLocale(locale)}">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${e(brandedTitle)}">
<meta name="twitter:description" content="${e(description)}">
${cover ? `<meta property="og:image" content="${siteOrigin}${cover.src}">
<meta property="og:image:type" content="image/webp">
<meta property="og:image:width" content="${cover.width}">
<meta property="og:image:height" content="${cover.height}">
<meta property="og:image:alt" content="${e(cover.alt)}">
<meta name="twitter:image" content="${siteOrigin}${cover.src}">
<meta name="twitter:image:alt" content="${e(cover.alt)}">` : ''}
${doc ? `<meta property="article:modified_time" content="${modified(doc)}">` : ''}
<script type="application/ld+json">${safeJson(ld)}</script>
<script type="application/ld+json">${safeJson(breadcrumb)}</script>
<link rel="icon" href="/icon.svg">
<script src="/appearance.js"></script>
<script src="/docs-boot.js"></script>
<link rel="stylesheet" href="/ui-tokens.css">
<link rel="stylesheet" href="/palettes.css">
${assets.css.map(path => `<link rel="stylesheet" href="${path}">`).join('\n')}
<script type="module" src="${assets.js}"></script>
</head>`;
}

function language({ locale, t }: Edition, slug?: string) {
  const choices = languageOptions.map(({ value: l }) => `<a href="${docsPath(l, slug)}" hreflang="${l}" data-choice="${l}"${l === locale ? ' aria-current="true"' : ''}><bdi lang="${l}">${nativeNames[l]}</bdi>${l === locale ? icon('tick', 16) : ''}</a>`);
  return `<details class="language picker"><summary aria-label="${e(t.language)} · ${nativeNames[locale]}" title="${e(t.language)}">${icon('globe', 18)}<bdi>${nativeNames[locale]}</bdi>${icon('down', 15)}</summary>
<div class="options"><div class="language-list setting-menu-scroll"><a class="enhanced" data-choice="browser" href="${docsPath(undefined, slug)}">${e(docsLabels[locale].automatic)}${icon('tick', 16)}</a>${choices.join('')}</div></div></details>`;
}

function searchInput(t: Text, dialog = false) {
  const leading = dialog ? `<button aria-label="${e(t.close)}" type="submit">${icon('back', 20)}</button>` : icon('search', 18);
  return `${leading}<input type="search"${dialog ? ' autofocus' : ''} name="q" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="160" placeholder="${e(t.search)}" aria-label="${e(t.placeholder)}" aria-controls="hits">`;
}

function searchResults(t: Text) {
  return `<p role="status"></p><ol id="hits" aria-label="${e(t.results)}"></ol>`;
}

// Render navigation without React or profile access. Docs sits outside the four tabs.
const navigation = new Map<Language, string>();
function shell(locale: Language) {
  let result = navigation.get(locale);
  if (!result) {
    const { app, writing } = JSON.parse(readFileSync(`src/locales/${locale}/messages.json`, 'utf8'));
    const labels = { ...app, writing: writing.title };
    result = renderToStaticMarkup(createElement(HomeMark))
      + renderToStaticMarkup(createElement(AppNav, { labels, active: '', pending: true }));
    navigation.set(locale, result);
  }
  return result;
}

function download(t: Text) {
  return `<div class="download enhanced">
<button class="button" type="button" data-offline>${icon('save', 17)}<span>${e(t.save)}</span></button>
<progress hidden max="1" aria-label="${e(t.downloading)}"></progress>
<small role="status"></small></div>`;
}

function footer({ locale, t }: Edition, doc?: Publication) {
  return `<footer class="bottom"><a class="open-app" href="/today">${e(t.open)} ${icon('leave', 14)}</a>${doc?.slug === 'credits' ? '' : `<a href="${docsPath(locale, 'credits')}">${e(t.credits)}</a>`}
<a href="${docsPath(locale, 'feed.xml')}">${icon('rss', 14)} RSS</a><a href="#top">${e(t.top)} ${icon('up', 15)}</a></footer>
${doc ? `<dialog class="search-panel" aria-label="${e(t.search)}"><form method="dialog">
${searchInput(t, true)}</form>
${searchResults(t)}</dialog>` : ''}
${doc?.html.includes('class="screenshot"') ? `<dialog class="zoom" aria-label="${e(t.enlarge)}"><form method="dialog"><button autofocus aria-label="${e(t.close)}">${icon('close', 22)}</button></form>
<figure><button type="button" aria-label="${e(t.enlarge)}" aria-pressed="false"></button></figure></dialog>` : ''}
<output id="notice" role="status" hidden></output>
<script type="application/json" id="reader-labels">${safeJson({ empty: t.empty, unavailable: t.unavailable, needsNetwork: t.needsNetwork, firstOffline: t.firstOffline, preparingOffline: t.preparingOffline, results: t.results, copied: t.copied, copyError: t.copyError, saved: t.saved, update: t.update, downloading: t.downloading, failed: t.failed, keep: t.keep, groups: t.groups })}</script>`;
}

function home(edition: Edition) {
  const { locale, t, articles } = edition;
  const featured = ['first-steps', 'offline-resources', 'syntax', 'word'].map(slug => articles.find(d => d.slug === slug)!);
  const recent = newest(articles.filter(a => !featured.includes(a))).slice(0, 4);
  const sameDay = recent.length && recent.every(doc => doc.updated === recent[0].updated);
  const topics = groups(t).map(group => ({ group, list: articles.filter(x => x.group === group) }));
  return `<main id="main" tabindex="-1" class="home">
<div class="page-heading"><a class="docs-mark" href="/today" aria-label="${e(t.open)}"><span class="brand-symbol" aria-hidden="true"></span></a><h1>${e(t.heading)}</h1>${language(edition)}</div>
<p class="docs-intro">${e(t.intro)}</p>
<section class="search-panel inline-search enhanced" role="search"><div class="find">${searchInput(t)}<kbd>⌘ K</kbd></div>${searchResults(t)}</section>
<div id="index-content">
<div class="highlights">
<section class="featured"><h2>${e(t.featured)}</h2>
${featured.map(doc => {
    const check = doc.headings.find(h => h.id === 'check');
    return `<a href="${docsPath(locale, doc.slug)}"><span>${e(doc.title)}</span>${check ? `<small>${e(check.heading)}</small>` : ''}</a>`;
  }).join('')}</section>
<section class="recent"><h2>${e(t.recent)}${sameDay ? date(locale, recent[0]) : ''}</h2>${recent.map(doc => `<a href="${docsPath(locale, doc.slug)}"><span>${e(doc.title)}</span>${sameDay ? '' : date(locale, doc)}</a>`).join('')}</section>
</div>
<div class="archives">
<div class="page-heading"><h2 class="all-title">${e(t.all)} <small>${articles.length.toLocaleString(locale)}</small></h2>
<details class="topics picker"><summary>${e(t.topics)}${icon('down',15)}</summary><div class="options"><nav class="setting-menu-scroll" aria-label="${e(t.topics)}">
${topics.map(({group, list}) => `<a href="#topic-${group}">${e(t.groups[group])}<small>${list.length.toLocaleString(locale)}</small></a>`).join('')}
</nav></div></details></div>
${topics.map(({group, list}) => `<section class="topic" id="topic-${group}"><h3>${e(t.groups[group])}</h3>
${list.map(doc => `<article><h4><a href="${docsPath(locale, doc.slug)}">${e(doc.title)}</a></h4>
${metadata(edition, doc, true)}</article>`).join('')}</section>`).join('')}
</div></div>${download(t)}
</main>`;
}

function chapterList(doc: Publication) {
  const chapters = doc.headings.filter(h => h.depth <= 3);
  if (chapters.length < 2) return '';
  return chapters.map(({ id, depth, heading }) =>
    `<a href="#${id}" class="level-${depth}">${e(heading)}</a>`).join('');
}

function reading(edition: Edition, doc: Publication) {
  const { locale, articles, t } = edition;
  const toc = chapterList(doc);
  const index = articles.indexOf(doc);
  const previous = articles[index - 1], next = articles[index + 1];
  const related = doc.related.filter(slug => slug !== previous?.slug && slug !== next?.slug
    && !doc.html.includes(`href="${docsPath(locale, slug)}"`));
  const neighbour = (d: Publication | undefined, next: boolean) => d ?
    `<a class="${next ? 'next' : 'previous'}" href="${docsPath(locale, d.slug)}"><span>${icon(next ? 'arrow' : 'back', 15)}${e(next ? t.next : t.previous)}</span>${e(d.title)}</a>` : '<span></span>';
  return `<div class="layout">
<aside class="sidebar" id="catalogue" data-nosnippet>
<nav aria-label="${e(t.catalogue)}"><a class="back" href="${docsPath(locale)}">${icon('back',16)}${e(t.all)}</a>
${groups(t).map(group => `<details${group === doc.group ? ' open' : ''}><summary>${e(t.groups[group])}${icon('down', 15)}</summary>
<div>${articles.filter(item => item.group === group).map(d =>
  `<a href="${docsPath(locale, d.slug)}"${d === doc ? ' aria-current="page"' : ''}>${e(d.title)}</a>`).join('')}</div></details>`).join('')}
</nav>${download(t)}
</aside>
<dialog id="drawer" aria-label="${e(t.catalogue)}"><form method="dialog"><strong>${e(t.catalogue)}</strong><button autofocus aria-label="${e(t.close)}">${icon('close')}</button></form></dialog>
<main id="main" tabindex="-1">
<article class="reading">
<div class="reader-tools">
<a href="${docsPath(locale)}" class="back-button" aria-label="${e(t.all)}" title="${e(t.all)}">${icon('back',20)}</a>
<a class="topic-link" href="${docsPath(locale)}#topic-${doc.group}">${e(t.groups[doc.group])}</a>
<button class="mobile-nav-button enhanced" type="button" aria-haspopup="dialog" aria-label="${e(t.catalogue)}" title="${e(t.catalogue)}" data-drawer>${icon('menu', 20)}</button>
<button class="quick-find enhanced" type="button" aria-haspopup="dialog" data-search title="${e(t.search)}" aria-label="${e(t.search)}">${icon('search',18)}<span>${e(t.search)}</span></button>
${language(edition, doc.slug)}
</div>
<div class="article-head">
<h1>${e(doc.title)}</h1>
<p class="docs-intro">${e(doc.description)}</p>
<div class="byline">${metadata(edition, doc)}
${doc.sourceLink ? `<a href="${e(doc.sourceLink)}" rel="noreferrer">${e(t.source)} ${icon('leave', 14)}</a>` : ''}
<button data-copy-page type="button" class="enhanced">${icon('copy', 15)}${e(t.copyLink)}</button></div>
</div>
${toc ? `<details class="inline-toc"><summary>${e(t.onPage)}${icon('down', 16)}</summary><nav>${toc}</nav></details>` : ''}
<div class="prose">${doc.html}</div>
${doc.app ? `<a class="button try-link" href="${doc.app}">${e(t.try)} ${icon('arrow', 18)}</a>` : ''}
</article>
${related.length ? `<section class="more"><h2>${e(t.related)}</h2>${related.map(s => `<a href="${docsPath(locale, s)}">${e(articles.find(item => item.slug === s)!.title)}</a>`).join('')}</section>` : ''}
<nav class="adjacent">${neighbour(previous, false)}${neighbour(next, true)}</nav>
</main>
${toc ? `<aside class="toc"><h2>${e(t.onPage)}</h2><nav aria-label="${e(t.onPage)}">${toc}</nav></aside>` : ''}</div>`;
}

export function render(edition: Edition, doc?: Publication) {
  const top = e(edition.t.top);
  return `${head(edition, doc)}<body id="top"><div id="root">
<a class="skip" href="#main">${e(edition.t.skip)}</a>
<header class="mast" dir="ltr">${shell(edition.locale)}</header>
${doc ? reading(edition, doc) : home(edition)}${footer(edition, doc)}
${doc ? `<button class="reading-bar enhanced" type="button" aria-label="${top}" disabled>
<span class="reading-track" aria-hidden="true"><span class="reading-fill"></span></span>
<span class="reading-hint" aria-hidden="true"><span>↑</span>${e(edition.t.topHint)}</span>
</button>` : `<button class="button to-top enhanced" type="button" title="${top}" aria-label="${top}" hidden>${icon('up')}</button>`}
</div></body></html>`;
}

export function feed({t, locale, articles}: Edition) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>Lingfern · ${e(t.heading)}</title><link>${origin(locale)}</link>
<description>${e(t.intro)}</description><language>${locale}</language>
<atom:link href="${origin(locale,'feed.xml')}" rel="self" type="application/rss+xml"/>
${newest(articles).map(d => `<item><title>${e(d.title)}</title><link>${origin(locale,d.slug)}</link><guid>${origin(locale,d.slug)}</guid><description>${e(d.description)}</description><pubDate>${new Date(modified(d)).toUTCString()}</pubDate></item>`).join('\n')}
</channel></rss>`;
}
