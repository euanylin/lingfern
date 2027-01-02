import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { parse } from 'yaml';
import { allowed } from '../release-paths.ts';
import { docsPath } from '../../src/shared/docs.ts';
import { languages, type Language } from '../../src/shared/languages.ts';
import ui from '../../docs/site/ui/en.json' with { type: 'json' };
import type { SearchEntry } from '../../src/shared/docs.ts';

export type Text = typeof ui;
export type Topic = keyof Text['groups'];
export type Item = {
  slug: string; group: Topic; kind: 'tutorial' | 'reference'; updated: string; related: string[];
  app?: string; source?: string; original?: Language; digest?: string; title?: string; description?: string;
  translationsUpdated?: Partial<Record<Language, string>>;
};
export const articleDate = (item: Item, locale: Language) => item.translationsUpdated?.[locale] ?? item.updated;
export type Article = Item & { title: string; description: string; path: string; markdown: string; sourceLink?: string };
export type Chapter = { id: string; heading: string; depth: number };
export type Publication = Article & {
  html: string; minutes: number; headings: Chapter[]; sections: SearchEntry['sections']; images: string[];
  cover?: { src: string; alt: string; width: number; height: number };
};
export const digest = (data: string | Buffer) => createHash('sha256').update(data).digest('hex');
const read = (file: string) => readFileSync(file, 'utf8');
const base = 'docs/site';
const repository = 'https://github.com/euanylin/lingfern/blob/main/';
export const sourceLink = (file: string) => file.startsWith('public/') ? '/' + file.slice(7).split('/').map(encodeURIComponent).join('/') : repository + file.split('/').map(encodeURIComponent).join('/');
export const guide = (locale: Language) => locale === 'en' ? 'README.md' : `docs/README.${locale === 'zh-Hans' ? 'zh-CN' : locale}.md`;

export function catalogue(): Item[] {
  const rows: Item[] = JSON.parse(read(base + '/catalogue.json'));
  const slugs = new Set(rows.map(row => row.slug));
  if (slugs.size !== rows.length) throw Error('Duplicate documentation slug');
  for (const item of rows) {
    if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(item.slug) || item.slug === 'index'
      || !/^\d{4}-\d\d-\d\d$/.test(item.updated) || !['tutorial', 'reference'].includes(item.kind)
      || Object.keys(item.translationsUpdated ?? {}).some(l => !languages.includes(l as Language))
      || item.related.some(s => !slugs.has(s) || item.slug === s)) throw Error('Invalid document metadata: ' + item.slug);
    if (item.source) {
      const notice = /^public\/(?:resources|dictionary)\/[\w-]+\/README\.md$/.test(item.source);
      if (!/^(?:(?:docs|public|scripts|worker|content)\/[\w./-]+|[\w-]+)\.md$/.test(item.source)
        || !allowed(item.source) || /(^|\/)history\//.test(item.source)
        || (notice ? item.original !== undefined : !item.original || !item.title || !item.description)) throw Error('Invalid source: ' + item.source);
      if (digest(read(item.source)) !== item.digest) throw Error('Review the translations for the changed source: ' + item.source);
    }
  }
  return rows;
}

export function labels(locale: Language): Text {
  const dictionary: Text = JSON.parse(read(`${base}/ui/${locale}.json`));
  const english = ui;
  for (const key of Object.keys(english) as (keyof Text)[]) {
    if (key === 'groups') {
      for (const name of Object.keys(english.groups) as Topic[]) if (!dictionary.groups[name]?.trim()) throw Error(`Missing topic ${name} in ${locale}`);
    } else if (!dictionary[key]?.trim()) throw Error(`Missing text ${key} in ${locale}`);
  }
  return dictionary;
}

function localizedGuide(locale: Language) {
  const source = read(guide(locale));
  const key = '<a id="readme-start"></a>';
  const start = source.indexOf(key);
  if (start < 0) throw Error(guide(locale));
  // The Arabic README uses HTML wrappers on GitHub. The reader sets direction
  // on the document itself, with left-to-right examples and code blocks.
  const body = source.slice(start).replace(/^(?:<div dir="ltr">|<\/div>)$/gm, '');
  return body.replace(/\n+\[[^\]]+\]\(#readme-top\)\s*$/, '').trim();
}

function reference(item: Item, raw: string) {
  let text = raw.replace(/^# [^\n]+\n+/, '');
  if (item.slug === 'structure-tree') text = text.slice(text.indexOf('\n\n') + 2);
  if (item.slug === 'agent-setup') text = '> Use the current setup prompt in [AI assistant settings](https://lingfern.com/settings/assistant) to pair a client. This reference contains no invitation. Keep the invitation private.\n\n' + text;
  return text.trim();
}

export function noticeSources(cwd = process.cwd()) {
  const files: string[] = [];
  function visit(directory: string) {
    for (const entry of readdirSync(join(cwd, directory), { withFileTypes: true })) {
      const file = directory + '/' + entry.name;
      if (!allowed(file) || file === 'public/licenses') continue;
      if (entry.isDirectory()) visit(file);
      else if (entry.isFile() && file.endsWith('NOTICE.md')) files.push(file);
    }
  }
  visit('public');
  visit('content/corpus');
  return files.sort();
}

function notices(t: Text) {
  const projects: typeof import('../../content/about-credits.json') = JSON.parse(read('content/about-credits.json'));
  const packages: typeof import('../../content/about-packages.json') = JSON.parse(read('content/about-packages.json'));
  const ipa = projects.ipaClassification;
  const noticeUrl = (path: string) => path.split('/').map(encodeURIComponent).join('/');
  const files = ['LICENSE', 'NOTICE', 'LICENSES/CC-BY-4.0.txt', 'Dependency_Notices.md', 'public/THIRD_PARTY_NOTICES.md',
    ...noticeSources()];
  return [
    `## ${t.originals} {#notices}`,
    `[${t.recordings}](/settings/about) · [${ipa.name}](${ipa.url}) · [${ipa.license}](${ipa.licenseUrl})`,
    files.map(file => `- [${file.replace(/^public\//, '')}](${sourceLink(file)})`).join('\n'),
    ...(['software', 'embedded', 'syntax', 'development'] as const).map((name, idx) => {
      const title = [t.software, t.embedded, t.groups.tree, t.buildTools][idx];
      return `## ${title} {#${name}}\n\n` + projects[name].map(p =>
        `- [${p.name}](${p.url}) · ${'notice' in p && p.notice ? `[${p.license}](${noticeUrl(p.notice)})` : p.license}`).join('\n');
    }),
    `## ${t.packages} {#packages}`,
    packages.map(p => `- [${p.name}](${p.url}) · ` + p.notices.map(n =>
      `[${n.license}](${noticeUrl(n.notice)})`).join(' · ')).join('\n'),
    `## ${t.corpora} {#corpora}`,
    projects.corpora.map(p => `- [${p.name}](${p.url})`).join('\n'),
  ].join('\n\n');
}

export function article(item: Item, locale: Language, t: Text): Article {
  item = { ...item, updated: articleDate(item, locale) };
  if (!Object.hasOwn(t.groups, item.group)) throw Error('Unknown document group: ' + item.group);
  if (item.slug === 'guide') return { ...item, title: t.guide, description: t.guideIntro, path: guide(locale), markdown: localizedGuide(locale), sourceLink: sourceLink(guide(locale)) };
  if (item.slug === 'credits') return { ...item, title: t.credits, description: t.creditsIntro, path: 'README.md', markdown: notices(t) };
  if (item.source && item.original === locale) return { ...item, title: item.title!, description: item.description!, path: item.source, markdown: reference(item, read(item.source)), sourceLink: sourceLink(item.source) };
  const path = `${base}/${locale}/${item.slug}.md`;
  const match = /^---\n([\s\S]+?)\n---\n([\s\S]+)$/.exec(read(path).replace(/\r\n/g, '\n'));
  if (!match) throw Error('Missing Markdown front matter: ' + path);
  const { title, description } = parse(match[1], { maxAliasCount: 0 });
  if (typeof title !== 'string' || !title.trim() || typeof description !== 'string' || !description.trim() || !match[2].trim()) throw Error('Incomplete document: ' + path);
  return { ...item, title, description, path, markdown: match[2].trim(), sourceLink: item.source ? sourceLink(item.source) : undefined };
}

export function links(articles: Article[], locale: Language) {
  const files = new Map<string, Article>();
  const bySlug = new Map(articles.map(item => [item.slug, item]));
  for (const doc of articles) {
    if (doc.slug !== 'credits') files.set(doc.path, doc);
    if (doc.source) files.set(doc.source, doc);
    if (doc.slug === 'guide') for (const lang of languages) files.set(guide(lang), doc);
  }
  return (from: Article, raw: string) => {
    const href = raw.replaceAll('&amp;', '&').trim();
    if (/[\u0000-\u001f\\]/.test(href) || href.startsWith('//')) throw Error('Invalid link in ' + from.path);
    if (href.startsWith('#')) return { url: href };
    if (href.startsWith('/')) return { url: href };
    if (/^https?:\/\//i.test(href)) {
      const url = new URL(href);
      if (url.hostname === '127.0.0.1' || url.hostname === 'localhost') return { url: '' };
      if (url.origin === 'https://lingfern.com' && url.pathname === docsPath()) return { url: docsPath(locale) + url.hash };
      return { url: url.origin === 'https://lingfern.com' ? url.pathname + url.search + url.hash : url.href };
    }
    if (/^mailto:/i.test(href)) return { url: href };
    const [path, fragment] = href.split('#');
    const file = posix.join(posix.dirname(from.path), decodeURIComponent(path));
    // Raw Markdown has no heading anchors in the browser.
    if (file === 'public/THIRD_PARTY_NOTICES.md' && fragment === 'vendored-and-adapted-components')
      return { url: docsPath(locale, 'credits') + '#syntax' };
    const target = path.startsWith('doc:') ? bySlug.get(path.slice(4)) : files.get(file);
    if (target) return {
      url: docsPath(locale, target.slug) + (fragment ? '#' + fragment : ''),
      // Replace source-language labels when the reader opens a translation.
      title: from.slug === 'guide' && !fragment && ['development', 'growth', 'mcp-clients', 'structure-tree', 'writing'].includes(target.slug) ? target.title : undefined,
    };
    if (/^[\w+.-]+:/.test(path) || /(^|\/)(?:\.\.|private|raw|\.env|backup)(?:\/|$)/.test(file)) throw Error(`Unsafe documentation link ${from.path} → ${href}`);
    return { url: sourceLink(file) + (fragment ? '#' + fragment : '') };
  };
}
