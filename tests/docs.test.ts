import { mkdirSync, mkdtempDisposableSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { marked } from 'marked';
import { afterEach, expect, it, vi } from 'vitest';
import { checkEditions, documents, edition } from '../scripts/docs/build';
import { docsSitemap } from '../scripts/sitemaps';
import { article, catalogue, digest, guide, labels, links, noticeSources, type Article } from '../scripts/docs/content';
import { compile, plain } from '../scripts/docs/markdown';
import { docsPath, docsRoute, type DocsManifest, type SearchEntry } from '../src/shared/docs';
import { docFileMaxBytes, installedDocs, offlineDocument, recentDocs, savedAsset, savedEdition, validateManifest } from '../src/shared/docCache';
import { saveOffline } from '../src/docs/offline';
import { enginesFor } from '../src/data/treeEngines';
import { assetName } from '../src/growth/archive';
import { eastern, plants, western, wildlife } from '../src/growth/catalogue';
import { limits, maxZip } from '../src/growth/limits';
import { frameworkLabels, presetLabel } from '../src/app/structure/preferences';
import { morphologyFrameworks, syntaxForms, theoryPresets } from '../src/shared/tree-theory';
import { languagePacks } from '../src/locales';
import { ipaChartSchema } from '../src/app/ipaTables';
import { ipaComparison } from '../src/app/ipaInventories';
import { referenceSounds } from '../src/app/ipaFullAudio';
import { ipaLanguages } from '../src/app/useIpaPreferences';
import { publicDocRequest, serveDocument } from '../src/docs/service';
import { loadSearch, makeSearch, markMatches, searchGroup } from '../src/docs/search';
import { languages, type Language } from '../src/shared/languages';
import { chatPartLimit, practicePartLimit, practicePartSize } from '../src/shared/sync';
import { workspacePageSlots, workspaceQuestionLimit } from '../src/shared/practiceWorkspace';
import { writingSyncLimit } from '../src/shared/writing';
import { writingAttachmentBudget } from '../src/shared/writingAi';
import { serveDocs } from '../worker/docs';
import morphologySources from '../scripts/morphology-dictionaries-sources.json';
import englishChart from '../public/ipa/entries.json';
import soundChart from '../public/ipa/full-sounds.json';
import recordings from '../public/ipa/LANGUAGE_SOURCES.json';
import phonemes from '../public/ipa/PHONEME_SOURCES.json';
import englishRecordings from '../public/ipa/SOURCES.json';

afterEach(() => vi.unstubAllGlobals());

it('renders emphasis in every README without the site reader’s extra CJK rules', () => {
  for (const locale of languages) {
    const file = guide(locale);
    expect(marked.parse(readFileSync(file, 'utf8'), { gfm: true }), file).not.toContain('**');
  }
});

it('uses translated article titles for guide links that name the source language', () => {
  const items = catalogue();
  const translated = ['development', 'growth', 'mcp-clients', 'structure-tree', 'writing'];
  for (const locale of languages) {
    if (locale === 'en') continue;
    const t = labels(locale);
    const rows = items.filter(item => item.slug === 'guide' || translated.includes(item.slug)).map(item => article(item, locale, t));
    const from = rows.find(row => row.slug === 'guide')!;
    const resolve = links(rows, locale);
    for (const slug of translated) {
      const target = rows.find(row => row.slug === slug)!;
      const path = target.source!.slice('docs/'.length);
      expect(resolve(from, path), locale + '/' + slug).toEqual({ url: docsPath(locale, slug), title: target.title });
      expect(resolve(from, path + '#section').title).toBeUndefined();
    }
  }
});

it('lists only public notice paths in the credits and search index', () => {
  const root = mkdtempDisposableSync(join(tmpdir(), 'lingfern-notices-'));
  try {
    const accepted = ['content/corpus/examples/NOTICE.md', 'public/images/PHOTO-NOTICE.md'];
    for (const file of [...accepted, 'content/corpus/x/raw/NOTICE.md', 'public/private/NOTICE.md',
      'public/licenses/tool/NOTICE.md', 'public/logo/NOTICE.md', 'public/backup/NOTICE.md', 'public/book.md']) {
      mkdirSync(join(root.path, dirname(file)), { recursive: true });
      writeFileSync(join(root.path, file), 'fixture');
    }
    expect(noticeSources(root.path)).toEqual(accepted);
  } finally { root.remove(); }
});

it('keeps language-specific URLs stable and neutral article links negotiable', () => {
  for (const locale of languages) {
    for (const page of ['', 'first-steps', 'search.json', 'feed.xml', 'offline.json']) {
      const canonical = docsPath(locale, page);
      expect(docsRoute(canonical, 'fr')).toMatchObject({ canonical, fixed: true, locale, page });
      expect(docsRoute(docsPath(undefined, page), locale)).toMatchObject({ locale, page, fixed: false });
    }
  }
  expect(docsRoute('/docs/zh-Hant/', 'en')?.canonical).toBe('/docs/zh-hant');
  for (const path of ['/docs/en/index', '/docs/zz/guide', '/docs/ar/../en', '/docs/en/%2F', '/docs/a/b/c', '/docs/README.md', '/docs//', '/docs/en/guide.html']) {
    expect(docsRoute(path, 'en'), path).toBeUndefined();
  }
});

it('negotiates only the public document, keeping headers and query terms out of asset requests', async () => {
  const fetchAsset = vi.fn(async (request: Request) => {
    expect([...request.headers.keys()]).toEqual(['accept-encoding']);
    expect(request.url).toBe('https://lingfern.test/prerender/docs/zh-hant/guide.html.txt');
    return new Response('繁體中文', { headers: { ETag: 'original', 'Content-Encoding': 'gzip' } });
  });
  const headers = { 'Accept-Language': 'fr;q=0.2, zh-HK, es;q=0', Cookie: 'a=b', Range: 'bytes=0-3', 'If-None-Match': 'original' };
  const get = (path: string, method = 'GET') => serveDocs(new Request('https://lingfern.test' + path, { headers, method }), { fetch: fetchAsset as unknown as Env['ASSETS']['fetch'] });
  const result = await get('/docs/guide');
  expect(await result?.text()).toBe('繁體中文');
  expect(result?.headers.get('Content-Language')).toBe('zh-Hant');
  expect(result?.headers.get('Vary')).toContain('Accept-Language');
  expect(result?.headers.get('X-Robots-Tag')).toBe('index, follow');
  expect(result?.headers.has('ETag')).toBe(false);
  const fixed = await get('/docs/zh-hant/guide?q=synthetic', 'HEAD');
  expect(fixed?.body).toBeNull();
  expect(fixed?.headers.has('Vary')).toBe(false);
  expect(fixed?.headers.get('X-Robots-Tag')).toContain('noindex');
  expect(fixed?.headers.get('Cache-Control')).toContain('no-store');
  expect((await get('/docs/zh-Hant/guide/'))?.headers.get('Location')).toBe('https://lingfern.test/docs/zh-hant/guide');
  expect(await get('/docs/guide', 'POST')).toBeUndefined();
  expect(fetchAsset).toHaveBeenCalledTimes(2);
});

it('keeps page and header indexing rules identical for tracking, private and mixed documentation links', async () => {
  const html = '<head><meta name="robots" content="index, follow"></head><p>Article</p>';
  const assets = { fetch: (request: Request) => {
    expect(new URL(request.url).search).toBe('');
    return new Response(html);
  } } as unknown as Pick<Env['ASSETS'], 'fetch'>;
  for (const [search, robots] of [['', 'index'], ['?utm_source=example&ref=news', 'index'], ['?q=synthetic', 'noindex'],
    ['?unknown=synthetic', 'noindex'], ['?utm_source=example&%71=synthetic', 'noindex']]) {
    for (const method of ['GET', 'HEAD']) {
      const response = (await serveDocs(new Request('https://lingfern.test/docs/fr/guide' + search, { method }), assets))!;
      expect(response.headers.get('X-Robots-Tag')).toBe(robots + ', follow');
      if (search) expect(response.headers.get('Cache-Control')).toContain('no-store');
      expect(await response.text()).toBe(method === 'HEAD' ? '' : html.replace('index, follow', robots + ', follow'));
    }
  }
});

it('keeps x-default and fixed page identities separate when either one populates the offline cache', async () => {
  const files = documents(edition('fr', catalogue(), { js: '/reader.js', css: [] }));
  const origin = 'https://lingfern.com';
  const headers = { 'Accept-Language': 'fr' };
  const assets = { fetch: async () => new Response(files.get('levels')) } as unknown as Pick<Env['ASSETS'], 'fetch'>;
  const fixed = '/docs/fr/levels', neutral = '/docs/levels';
  const stored = new Map<string, Response>();
  vi.stubGlobal('caches', {
    open: async () => ({ put: (key: string, response: Response) => stored.set(key, response) }),
    match: async (key: string) => stored.get(key)?.clone(),
  });
  const pending: Promise<unknown>[] = [];
  const event = { waitUntil: (work: Promise<unknown>) => pending.push(work) } as unknown as FetchEvent;
  const read = (path: string) => serveDocument(new Request(origin + path, { headers }), new URL(origin + path), event);
  for (const [online, offline] of [[neutral, fixed], [fixed, neutral]]) {
    vi.stubGlobal('fetch', (request: Request) => serveDocs(request, assets));
    const response = await read(online);
    const live = await response.text();
    expect(live).toContain(`rel="canonical" href="${origin}${online}"`);
    expect(live).not.toContain('data-docs-fallback');
    await Promise.all(pending);
    vi.stubGlobal('fetch', async () => { throw Error('Offline'); });
    const html = await (await read(offline)).text();
    expect(html).toContain('data-docs-fallback');
    expect(await stored.get(fixed)!.clone().text()).not.toContain('data-docs-fallback');
    expect(html).toContain(`rel="canonical" href="${origin}${offline}"`);
    expect(html).toContain(`hreflang="fr" href="${origin}${fixed}"`);
    expect(html).toContain(`hreflang="x-default" href="${origin}${neutral}"`);
    expect(await stored.get(fixed)!.clone().text()).toContain(`rel="canonical" href="${origin}${online}"`);
  }
});

it('dates each translation and its index from editorial updates', () => {
  const doc = { ...catalogue()[0], updated: '2026-08-01', translationsUpdated: { fr: '2026-08-03' } };
  const xml = docsSitemap([doc], '2026-08-02');
  expect(xml).toContain('/docs/fr</loc><lastmod>2026-08-03</lastmod>');
  expect(xml).toContain('/docs/fr/first-steps</loc><lastmod>2026-08-03</lastmod>');
  expect(xml).toContain('/docs/en</loc><lastmod>2026-08-02</lastmod>');
  expect(xml).toContain('/docs/en/first-steps</loc><lastmod>2026-08-01</lastmod>');
  expect(() => docsSitemap([{ ...doc, updated: '2026-02-30' }])).toThrow();
});

it('publishes matching Markdown tutorials with local screenshots, stable sections and real product links', () => {
  const items = catalogue();
  expect(items.map(item => item.slug)).toEqual(expect.arrayContaining(['first-steps', 'syntax', 'listening', 'word', 'backup-sync']));
  for (const locale of languages) {
    const t = labels(locale);
    const rows = items.map(item => article(item, locale, t));
    const resolve = links(rows, locale);
    expect(new Set(rows.map(d => d.title)).size).toBe(rows.length);
    expect(new Set(rows.map(d => d.description)).size).toBe(rows.length);
    for (const doc of rows.filter(d => d.kind === 'tutorial')) {
      const { headings, html, images, cover } = compile(doc, t, resolve);
      expect(headings.map(h => h.id), doc.path).toEqual(['check']);
      expect(html, doc.path).toMatch(/^<ol id="steps">/);
      expect(html, doc.path).toContain(`href="${docsPath(locale)}/`);
      expect(html, doc.path).toContain(`class="callout tip" aria-label="${t.tip}"><p>`);
      expect(html, doc.path).not.toMatch(/\*\*|\]\(|@\w+|<script/i);
      for (const [, url] of html.matchAll(/<img [^>]*src="([^"]+)"/g)) {
        const base = `/docs-media/${locale.toLowerCase()}/${doc.slug}`;
        expect(url).toBe(base + '.webp');
        expect(html).toContain(`srcset="${base}-dark.webp"`);
        const [, width, height] = html.match(/<img [^>]*width="(\d+)" height="(\d+)"/)!;
        expect(cover?.src).toBe(url);
        expect(cover?.alt.trim()).toBeTruthy();
        expect(Number(height)).toBeLessThanOrEqual(570);
        expect(Number(width)).toBe(Math.round(cover!.width * Number(height) / cover!.height));
        expect(html).not.toContain('loading="lazy"');
        expect(images).toEqual([url, base + '-dark.webp']);
      }
    }
  }
});

it('saves both screenshot themes in the selected offline edition', () => {
  const set = edition('zh-Hans', catalogue(), { js: '/reader.js', css: [] });
  const output = documents(set);
  const files = validateManifest(JSON.parse(output.get('offline.json')!), set.locale);
  const images = files.filter(file => file.url.startsWith('/docs-media/'));
  expect(() => documents(set, [{ ...images[0], url: '/docs-media/en/extra.webp' }])).toThrow('DOCS_URL');
  for (const slug of ['first-steps', 'levels', 'ipa', 'usage', 'offline-resources', 'syntax', 'word', 'companion', 'backup-sync']) {
    const base = '/docs-media/zh-hans/' + slug;
    const light = images.find(file => file.url === base + '.webp');
    const dark = images.find(file => file.url === base + '-dark.webp');
    expect(light, slug).toBeDefined();
    expect(dark, slug).toBeDefined();
    expect(dark!.sha256, slug).not.toBe(light!.sha256);
  }
});

it('keeps recording counts and spoken examples intact in every IPA guide', () => {
  const items = catalogue();
  const item = items.find(doc => doc.slug === 'ipa-classification')!;
  const audio = items.find(doc => doc.slug === 'ipa-audio')!;
  const sounds = new Set(soundChart.entries.map(row => row.soundAudio));
  const words = new Set(englishChart.entries.map(row => row.audio));
  const played = new Set([...sounds, ...words, ...recordings.map(row => row.path)]);
  const offline = new Set([...played, ...englishRecordings.map(row => row.path)]);
  const lengthened = [...phonemes, ...recordings].filter(row => row.changes.includes('peak duration factor'));
  const { profiles } = ipaComparison(ipaLanguages, ipaChartSchema.parse(englishChart).entries);
  const entries = profiles.flatMap(profile => profile.entries);
  const coverage = profiles.map(({ language, entries }) => ({
    language, examples: new Set(entries.map(row => row.example)).size, size: entries.length,
  }));
  const sharedCounts = [soundChart.entries.length, sounds.size, coverage.reduce((total, row) => total + row.examples, 0)];
  const counts = [...sharedCounts, words.size, lengthened.length, played.size, offline.size,
    entries.length, new Set(entries.map(row => row.ipa)).size, referenceSounds.length,
    recordings.filter(row => row.kind === 'word').length, recordings.filter(row => row.kind === 'sound').length];
  const labelsInAudio = new Set(recordings.map(row => row.label));
  const audioCounts = [...sharedCounts, ipaLanguages.length, englishChart.entries.length, coverage.find(row => row.language === 'en')!.size];
  const examples = ['عَلَّمَ', 'خُبْز', '세 · 새'];
  for (const example of examples) expect(labelsInAudio.has(example)).toBe(true);
  for (const locale of languages) {
    const { markdown } = article(item, locale, labels(locale));
    const guide = markdown.replace(/\]\([^)]+\)/g, ']').normalize('NFC');
    const chart = languagePacks[locale].ipaChart;
    const notes = article(audio, locale, labels(locale)).markdown;
    for (const value of audioCounts) expect(notes, locale).toMatch(new RegExp('(?<![0-9])' + value + '(?![0-9])'));
    for (const term of [chart.simple, chart.detailed, chart.marking.phonemes, chart.groups.phone, '/t/ → [ɾ]', '[ʔ]',
      '[ʜ]', '[ʢ]', '/əɹ/', '[ɝ]', '[ɚ]', '[uə]', '[iu]', '婚', '胸', '*ma*', 'SHA-1', 'SHA-256'])
      expect(notes, locale).toContain(term);
    for (const { language, examples: recorded, size } of coverage) {
      const name = chart.languages[language], model = chart.varieties[language];
      expect(markdown.includes(`| ${model} | ${size} / ${size} |`), locale + '/' + language).toBe(true);
      expect(markdown.includes(`| ${name} | ${recorded} / ${recorded} | ${size} / ${size} |`), locale + '/' + language).toBe(true);
    }
    for (const value of counts) expect(guide, locale).toMatch(new RegExp('(?<![0-9])' + value + '(?![0-9])'));
    for (const term of [chart.simple, chart.detailed, '[t͡s]', '[k͡p]', '/pʰ/', '/ɕː/', '/t̪ʰ/', '/ɑ̃/',
      ...examples, 'فعلّمه', 'الخبز', '婚', '胸', '[uə]', '[iu]', 'Praat'])
      expect(guide, locale).toContain(term.normalize('NFC'));
  }
});

it('matches companion categories, ZIP paths and import limits in every growth guide', () => {
  const item = catalogue().find(doc => doc.slug === 'growth')!;
  for (const locale of languages) {
    const { markdown } = article(item, locale, labels(locale));
    const files = [...markdown.matchAll(/`(assets\/[^`\n]+)`/g)];
    expect(files.length, locale).toBeGreaterThan(0);
    for (const [, path] of files) expect(path, locale).toMatch(assetName);
    const rows = markdown.split('\n');
    const names = languagePacks[locale].growth.names;
    for (const group of [plants, wildlife, western, eastern]) {
      const category = rows.find(row => row.startsWith('| ') && group.every(key => row.includes(names[key])))?.split('|')[1];
      expect(category, locale + '/' + group[0]).toMatch(new RegExp('(?<![0-9])' + group.length + '(?![0-9])'));
    }
    const numbers = markdown.replace(/(\d)[., \u00a0\u202f](?=\d{3}(?!\d))/g, '$1');
    for (const count of [limits.bytes, maxZip, limits.asset, limits.pixels, limits.pixels * 2, limits.paths,
      limits.motions, limits.numbers, limits.dynamicTokens, limits.svgNodes])
      expect(numbers, locale).toMatch(new RegExp('(?<![0-9])' + count + '(?![0-9])'));
    expect(rows.find(row => row.includes('`paths[].morph`')), locale).toContain('A/a');
    expect(rows.find(row => row.includes('`parts[].frames`')), locale).toMatch(/[−-]3/);
  }
});

it('links the installed English parsers in automatic selection order for each tree type', () => {
  const item = catalogue().find(doc => doc.slug === 'tree-engines')!;
  for (const locale of languages) {
    const { markdown } = article(item, locale, labels(locale));
    const linked = new Set(Array.from(markdown.matchAll(/\/resources\/(tree-[a-z-]+)-v\d+\/README\.md/g), match => match[1]));
    for (const form of ['dependency', 'constituency', 'ccg'] as const) {
      const expected = enginesFor(form, 'auto').map(engine => engine.pack);
      expect([...linked].filter(pack => expected.some(id => id === pack)), locale + '/' + form).toEqual(expected);
    }
  }
});

it('uses the menu names for syntax presets and morphology frameworks in every tree guide', () => {
  const item = catalogue().find(doc => doc.slug === 'structure-tree')!;
  for (const locale of languages) {
    const { markdown } = article(item, locale, labels(locale));
    const forms = languagePacks[locale].treeDiagram.form;
    const rows = markdown.split('\n').filter(row => row.startsWith('| '));
    const checkRow = (name: string) => {
      expect(rows.some(row => row.startsWith('| ' + name + ' |')), locale + ' / ' + name).toBe(true);
    };
    for (const preset of Object.values(theoryPresets)) {
      if (preset.mode !== 'syntax') continue;
      const form = forms[syntaxForms[preset.framework]];
      checkRow(form + ' | ' + presetLabel(preset));
    }
    for (const key of morphologyFrameworks) checkRow(frameworkLabels[key]);
  }
});

it('preserves rendered headings, destinations, reference code and section controls in all translations', { timeout: 30_000 }, () => {
  checkEditions(catalogue(), { js: '/reader.js', css: [] }, ({ locale, articles }) => {
    const ui = languagePacks[locale];
    const licensing = articles.find(doc => doc.slug === 'licensing')!.html;
    expect(licensing, locale).toContain(`href="${docsPath(locale, 'credits')}#syntax"`);
    expect(licensing, locale).toContain('href="/THIRD_PARTY_NOTICES.md"');
    expect(licensing, locale).not.toMatch(/href="\/[^"]+\.md#/);
    for (const slug of ['guide', 'development']) {
      const html = articles.find(doc => doc.slug === slug)!.html;
      expect(html, locale + '/' + slug).toContain('<code dir="ltr">http://127.0.0.1:8787/today</code>');
      expect(html).not.toContain('href="http://127.0.0.1:8787/');
    }
    const check = (slug: string, id: string, ...controls: string[]) => {
      const section = articles.find(doc => doc.slug === slug)?.sections.find(part => part.id === id);
      for (const label of controls) expect(section?.text, locale + '/' + slug + '#' + id).toContain(label);
    };
    const assistantPath = [ui.app.settings, ui.writing.assistant].join(locale === 'ar' ? ' ← ' : ' → ');
    check('edit-trees', '', 'Shift+F10');
    check('structure-tree', '建树与编辑', '↑', '↓', '←', '→', 'Home', 'End', 'Shift+F10', 'nsubj');
    check('restore', 'check', ui.writing.retry, ui.writing.fileSaveAs, ui.writing.export);
    check('writing', 'editing-and-navigation', ui.writing.wordCustom);
    check('writing', 'saving-and-recovery', ui.writing.fileSaveAs, ui.writing.export);
    check('writing', 'github-sync', ui.writing.retry);
    check('writing', 'ai-and-extensions', assistantPath, ui.writing.editRequest, ui.writing.retry);
    check('writing', 'choose-a-model-source', assistantPath);
    check('writing', 'model-choices', assistantPath, ui.api.vaultBackup, ui.writing.editKey, ui.writing.enable);
    check('writing', 'reading-and-listening-feedback', ui.aiHandoff.title, ui.writing.askPreview);
    check('writing', 'imported-extensions', 'Streamable HTTP', ui.writing.mcp, ui.api.summary.tools, ui.writing.save);
    check('mcp-clients', 'connect-and-share', 'Streamable HTTP', ui.aiHandoff.title, ui.sharingUpload.title, ui.sharingUpload.load,
      ui.sharingUpload.client, ui.sharingUpload.send, ui.sharingManagement.title);
    check('mcp-clients', 'pair-from-the-website', ui.aiHandoff.title, ui.writing.askPreview);
    check('mcp-clients', 'protocol-compatibility', 'Streamable HTTP', 'POST', 'server/discover');
  });
});

it('retains the dictionary source and its archive checksum across reading editions', () => {
  const item = catalogue().find(doc => doc.slug === 'wordnet')!;
  const source = readFileSync(item.source!, 'utf8');
  const checksum = source.match(/\b[a-f0-9]{64}\b/)?.[0];
  expect(checksum).toBeDefined();
  for (const locale of languages) {
    const doc = article(item, locale, labels(locale));
    expect(doc.path).toBe(`docs/site/${locale}/wordnet.md`);
    expect(doc.sourceLink).toBe(item.source!.slice('public'.length));
    for (const term of ['SHA-256', checksum, 'OEWN', 'headwords.json', 'WNDB_License.txt'])
      expect(doc.markdown, locale).toContain(term);
  }
});

it('links the JMdict data and the repository name to their respective destinations', () => {
  const item = catalogue().find(doc => doc.slug === 'morphology-dictionaries')!;
  for (const locale of languages) {
    const { markdown, path } = article(item, locale, labels(locale));
    expect(markdown, path).toContain('[scriptin/jmdict-simplified](https://github.com/scriptin/jmdict-simplified)');
    const archive = [...markdown.matchAll(/\[([^\]\n]+)\]\(([^)]+)\)/g)].find(match => match[2] === morphologySources.ja.extra.url);
    expect(archive?.[1], path).toContain('JMdict');
  }
});

it('states one JavaScript file limit and the separate combined attachment limit in every language', () => {
  const items = catalogue();
  const development = items.find(doc => doc.slug === 'development')!;
  const writing = items.find(doc => doc.slug === 'writing')!;
  const limits = (line = '') => line.replace(/(\d)[.,\u00a0\u202f ](?=\d)/g, '$1').match(/\d{3,}/g)?.map(Number);
  for (const locale of languages) {
    const t = labels(locale);
    const build = article(development, locale, t);
    const assets = build.markdown.split('\n').find(line => line.includes('dist/assets'));
    expect(limits(assets), build.path).toEqual([500_000]);
    const guide = article(writing, locale, t);
    const budget = guide.markdown.split('\n').find(line => line.includes('Base64'));
    expect(limits(budget), guide.path).toEqual([writingAttachmentBudget]);
    for (const term of ['UTF-16', 'PDF']) expect(budget, guide.path).toContain(term);
  }
});

it('names the MCP transport and permissions in the relevant client rows', () => {
  const item = catalogue().find(doc => doc.slug === 'mcp-clients')!;
  for (const locale of languages) {
    const { markdown } = article(item, locale, labels(locale));
    const rows = markdown.split('\n').filter(line => line.startsWith('|'));
    for (const [client, ...details] of [
      ['Gemini CLI', 'httpUrl', 'mcp:read', 'contexts:read'],
      ['Cherry Studio'],
      ['stdio', 'CIMD', 'DCR', 'SSE'],
    ]) {
      const row = rows.find(line => line.includes(client));
      for (const term of ['Streamable HTTP', 'OAuth', ...details]) expect(row, locale + '/' + client).toContain(term);
    }
    expect(markdown, locale).toContain('SHA-256');
  }
});

it('keeps the pairing routes and literal client names usable in every language', () => {
  const item = catalogue().find(doc => doc.slug === 'agent-setup')!;
  for (const locale of languages) {
    const { markdown } = article(item, locale, labels(locale));
    const routes = markdown.split('\n').filter(line => line.startsWith('- '));
    for (const terms of [
      ['JavaScript', 'HTTPS', 'POST', 'Codex', 'Claude Code', 'Cursor', 'External'],
      ['invite.runner', 'invite.sha256', 'lingfern-agent.py codex', 'lingfern-agent.py claude_code', '--preview'],
      ['OAuth', 'mcp:read', 'contexts:read', 'agent_next', 'agent_reply'],
    ]) {
      expect(routes.some(line => terms.every(term => line.includes(term))), locale + '/' + terms[0]).toBe(true);
    }
    const registration = markdown.split('\n').find(line => line.startsWith('1. '));
    for (const term of ['connectLingfern(invite, client, models)', 'OAuth', 'agent_next({models})'])
      expect(registration, locale).toContain(term);
  }
});

it('identifies the English word spoken in each A1 recording in every language', () => {
  const item = catalogue().find(doc => doc.slug === 'word-audio')!;
  for (const locale of languages) {
    const { markdown } = article(item, locale, labels(locale));
    const rows = markdown.split('\n').filter(line => line.startsWith('| ') && line.includes('En-us-'));
    expect(rows.length, locale).toBeGreaterThan(0);
    for (const row of rows) {
      const word = row.match(/\[En-us-([a-z]+)\.ogg\]/)?.[1];
      expect(word, locale).toBeDefined();
      expect(row.split('|')[1].trim(), locale).toBe(word);
    }
  }
});

it('passes quoted snapshot and destination arguments to the restore command', () => {
  const item = catalogue().find(doc => doc.slug === 'project-backups')!;
  for (const locale of languages) {
    const { markdown } = article(item, locale, labels(locale));
    expect(markdown, locale).toContain('node scripts/backup.mjs --restore "$SNAPSHOT" "$DESTINATION"');
  }
});

it('keeps model notices intact and serves a reading edition in each language', () => {
  const models = catalogue().filter(item => item.source?.startsWith('public/resources/'));
  const packs = (['dependency', 'constituency', 'ccg'] as const).flatMap(form => enginesFor(form, 'auto').map(engine => engine.pack));
  expect(models.map(item => item.source!.split('/')[2].replace(/-v\d+$/, '')).sort()).toEqual(packs.sort());
  for (const locale of languages) {
    const t = labels(locale);
    for (const item of models) {
      const doc = article(item, locale, t);
      expect(doc.path).toBe(`docs/site/${locale}/${item.slug}.md`);
      expect(doc.sourceLink).toBe(item.source!.slice('public'.length));
      const prose = doc.markdown.replace(/\]\([^)]+\)/g, ']');
      expect(prose, doc.path).not.toMatch(/(?:UDPipe|Stanza|Tokenizers\.js|ONNX Runtime Web|Emscripten)\s+v?\d+\.\d+|\bv\d+\.\d+\.\d+\b|```sh|\/tmp\//);
    }
  }
});

it('documents the exercise, chat and document limits in every language', () => {
  const caps = new Map([
    ['community', [workspaceQuestionLimit]],
    ['practice-or-test', [workspacePageSlots]],
    ['guide', [practicePartSize * practicePartLimit, writingSyncLimit, chatPartLimit]],
    ['writing', [writingSyncLimit, chatPartLimit]],
    ['writing-docx', [writingSyncLimit]],
  ]);
  const items = catalogue().filter(item => caps.has(item.slug));
  expect(items).toHaveLength(caps.size);
  for (const locale of languages) for (const item of items) {
    const { markdown, path } = article(item, locale, labels(locale));
    const limits = [...markdown.matchAll(/\d{1,3}(?:[.,\u00a0\u202f ]\d{3})+|\d{3,}/g)]
      .map(match => Number(match[0].replace(/\D/g, '')));
    expect(limits, path).toEqual(expect.arrayContaining(caps.get(item.slug)!));
  }
});

it('keeps API names and authentication options with the right provider in every writing guide', () => {
  const item = catalogue().find(doc => doc.slug === 'writing')!;
  for (const locale of languages) {
    const { markdown, path } = article(item, locale, labels(locale));
    const rows = markdown.split('\n').filter(line => line.startsWith('|'));
    for (const [provider, ...terms] of [
      ['| OpenAI |', 'Bearer', 'Responses', '`store: false`'],
      ['| Anthropic |', 'Messages', '`x-api-key`'],
      ['| Google |', 'Gemini', 'GenerateContent', '`x-goog-api-key`'],
      ['https://gateway.example/v1', 'Bearer', '`api-key`', '`x-api-key`', '`/models`', '`/chat/completions`', '`/responses`'],
    ]) {
      const row = rows.find(line => line.includes(provider));
      for (const term of terms) expect(row, path + ' ' + provider).toContain(term);
    }
  }
});

it('matches documented controls to the interface in every language', () => {
  const items = catalogue();
  for (const locale of languages) {
    const t = labels(locale);
    const read = (slug: string) => article(items.find(item => item.slug === slug)!, locale, t).markdown;
    const guide = read('guide'), files = read('files'), writing = read('writing'), api = read('api');
    const ui = languagePacks[locale];
    const controls = (slug: string, text: string, expected: string[]) => {
      const names = new Set([...text.matchAll(/\*\*([^*]+)\*\*/g)].flatMap(match => match[1].split(/\s*[←→]\s*/)));
      expect(expected.filter(label => !names.has(label)), locale + '/' + slug).toEqual([]);
    };
    controls('guide', guide, [t.save, t.saved, t.update, ui.firstRun_firstRunCopy.today, ui.app_training.title, ui.api.vaultBackup,
      ui.api.backupGithub, ui.api.importKeys, ui.api.grade, ui.writing.modelTest, ui.writing.retry,
      ui.aiHandoff.title, ui.githubIdentity_disconnectLabels.action]);
    const modelActions = [ui.writing.fetchModels, ui.writing.addSelectedModels, ui.writing.addModel];
    controls('api', api, [...modelActions, ui.api.credentials, ui.writing.addKey, ui.writing.manualModel,
      ui.api.modelAssignments, ui.writing.title, ui.writing.modelTest, ui.writing.modelTestText]);
    controls('writing', writing, [...modelActions, ui.writing.fileEdit, ui.writing.batch, ui.writing.backup, ui.profileBackup.export,
      ui.writing.history, ui.writing.regenerate, ui.writing.assistantMenu, ui.writing.agentPrompt, ui.sharingManagement.title]);
    controls('ai-feedback', read('ai-feedback'), [ui.api.grade, ui.api.gradeAll, ui.api.gradeOne, ui.aiHandoff.title]);
    controls('external-agent', read('external-agent'), [ui.api.modelAssignments, ui.writing.modelTest, ui.writing.modelTestText]);
    controls('practice-or-test', read('practice-or-test'), [ui.workspace.card]);
    controls('mcp-clients', read('mcp-clients'), [ui.writing.title, ui.treeDiagram.title, ui.writing.assistantMenu,
      ui.writing.mcp, ui.writing.agentTitle, ui.writing.agentPrompt]);
    const tree = ui.structure;
    controls('structure-tree', read('structure-tree'), [tree.preset, tree.reset, tree.apply, tree.myPresets,
      tree.advanced, tree.updatePreset, tree.movement, tree.display, ui.writing.wordCustom.replace(/…$/u, ''),
      ui.writing.save, ui.writing.fileSaveAs, ui.writing.chatHistory]);
    controls('community', read('community'), [ui.communityImport.title, ui.communityImport.choose, ui.offlineInstall_libraryLabels.noZip]);
    controls('offline-resources', read('offline-resources'), [t.saved, t.update]);
    const growth = read('growth');
    const g = ui.growth;
    controls('growth', growth, [g.blank, g.based, g.decide, g.validate, g.delete,
      ui.treeDiagram.export + ' ZIP', ui.treeDiagram.export + ' JSON']);
    const growthLabels = [g.featherPin, g.drizzle, g.water, g.cherry, g.petals, g.aurora, g.cloudBank,
      g.idle, g.intensity, g.effects, g.importTab, g.load, g.saveOnly, g.apply, g.addStage, g.newCopy,
      g.update, g.names['boston-fern']];
    expect(growthLabels.filter(label => !growth.includes(label)), locale + '/growth').toEqual([]);
    for (const text of [guide, files, writing]) {
      expect(text, locale).toContain('OCR');
      for (const line of text.split('\n').filter(line => line.includes('PDF'))) {
        expect(line, locale).not.toMatch(/\b(?:250|24|2[,. ]000[,. ]000|200[,. ]000)\b/);
      }
    }
    for (const text of [guide, api, writing]) {
      const picker = text.split('\n').find(line => line.includes('**API**'));
      expect(picker, locale).toContain('Chat Completions');
      expect(picker, locale).toContain('Responses');
      if (text === guide) {
        expect(picker, locale).toContain('Anthropic');
        expect(picker, locale).toContain('Gemini');
      }
    }
  }
});

it('escapes raw HTML, supports inline labels in CJK, and rejects invalid or unsafe Markdown', () => {
  const t = labels('en');
  const render = (markdown: string) => {
    const doc: Article = { ...catalogue()[0], path: 'docs/test.md', title: 'Example', description: 'Synthetic', markdown };
    return compile(doc, t, links([doc], 'en')).html;
  };
  expect(render('在**[设置](/settings)**中选择 **×**按钮')).toContain('<strong><a href="/settings">设置</a></strong>中选择 <strong>×</strong>');
  expect(plain(render('在[设置](/settings)中选择**语言**。'))).toBe('在设置中选择语言。');
  expect(plain(render('Open [Today](/today), then **Reading**.'))).toBe('Open Today, then Reading.');
  expect(render('- **見出し**　説明 `例　文`')).toContain('<strong>見出し</strong> 説明 <code>例　文</code>');
  expect(render('<script>throw 1</script>')).not.toContain('<script>');
  for (const path of ['image.png', 'image.jpg', 'nested/image.webp']) {
    expect(() => render(`![Test](/docs-media/en/${path})`)).toThrow('Invalid documentation image');
  }
  const table = render('| **Tool** | "A" & B | Result |\n|---|---|---|\n| One | Two | Three |');
  expect(table).toContain('data-label="&quot;A&quot; &amp; B"');
  expect(plain(table)).toBe('Tool "A" & B Result One Two Three');
  expect(render('## Test {#one}\n\n$1+2$[^a]\n\n[^a]: More')).toContain('id="note-a"');
  expect(render('<a id="试一试"></a>\n\n## 选择形象')).toContain('<h2 id="试一试">选择形象');
  expect(render('> [!WARNING]\n> Check the file.')).toContain(`class="callout warning"><strong>${t.warning}</strong>`);
  for (const input of ['[x](javascript:alert(1))', '[x](//example.org/)', '[x](../../private/file)', '![x](https://example.org/p.png)', '## X {#id}\n\n## Y {#id}']) {
    expect(() => render(input), input).toThrow();
  }
});

it('prefers the exact section heading when a longer heading has the same score', () => {
  const search = makeSearch([{ slug: 'writing', title: '写作', description: '', group: 'docs', sections: [
    { id: 'choose-a-model-source', heading: '选择模型来源', text: '' },
    { id: 'model-choices', heading: '选择模型', text: '' },
  ] }], 'zh-Hans', {});
  expect(search('选择模型').hits[0]?.id).toBe('model-choices');
  expect(search('选择').hits[0]?.id).toBe('choose-a-model-source');
  expect(search('写作').hits[0]?.id).toBe('');
});

it('searches localised text, indexes sections and respects distinct graphemes', () => {
  const search = (locale: Language, text: string, query: string) => {
    const row: SearchEntry = { slug: 'a', title: 'Test', description: 'A', group: 'docs', sections: [{ id: 'detail', heading: 'IPA', text }] };
    return makeSearch([row], locale, { docs: 'B' })(query).hits;
  };
  expect(search('fr', 'Où pratiquer l’écoute ?', 'ecoute')[0]?.id).toBe('detail');
  expect(search('fr', 'Où pratiquer l’écoute ?', "l'ecoute")[0]?.id).toBe('detail');
  expect(search('en', "You can't edit this file.", 'can’t')[0]?.id).toBe('detail');
  for (const locale of ['en', 'fr', 'de', 'zh-Hans'] as const) {
    for (const [sound, other] of [['pʰ', 'Phonetics'], ['tʲ', 'tj'], ['ɑ̃', 'ɑ'], ['ɹ̩', 'ɹ'], ['n̩', 'n']]) {
      expect(search(locale, other, sound), locale + ' ' + sound).toHaveLength(0);
      expect(search(locale, '[' + sound + ']', sound)[0]?.id).toBe('detail');
    }
    expect(search(locale, 'ﬂow ＩＰＡ ' + 'pʰ', 'flow IPA')).toHaveLength(1);
  }
  expect(search('es', 'カバン', 'カハン')).toHaveLength(0);
  expect(search('ar', 'جَرِّبْ إِعْدَادَات اللُّغَة', 'اعدادات اللغة')).toHaveLength(1);
  expect(search('zh-Hant', '備份與資料復原', '備份 復原')).toHaveLength(1);
  expect(search('ja', 'カバン', 'カハン')).toHaveLength(0);
  const longQuery = 'a'.repeat(159) + 'e\u0301';
  expect(search('en', longQuery, longQuery)).toHaveLength(1);
  expect(search('hi', 'किताब', 'कताब')).toHaveLength(0);
  expect(search('en', 'Test appears in this section.', 'Test')[0]).toMatchObject({ id: '', heading: '', text: 'A' });
  const paragraph = 'Initial context. '.repeat(15) + 'Choose your companion. Another step.';
  expect(search('en', paragraph, 'companion')[0]).toMatchObject({ id: 'detail', text: 'Choose your companion.' });
  const emoji = 'Initial context. '.repeat(15) + '🪴 Choose your companion. Another step.';
  expect(search('en', emoji, '🪴')[0]?.text).toBe('🪴 Choose your companion.');
  const words = 'tutorial '.repeat(24) + 'companion ' + 'tutorial '.repeat(26);
  expect(search('en', words, 'companion')[0]?.text).toMatch(/^…tutorial .*companion .*tutorial…$/);
  const exact = 'Open a file. '.repeat(20) + 'Open a window. Close it.';
  expect(search('en', exact, 'open a window')[0]?.text).toBe('Open a window.');
  const identifier = 'a'.repeat(160);
  expect(search('en', words + identifier + ' end', identifier)[0]?.text).toContain(identifier);
  const spanning = 'Before. '.repeat(30) + 'Ready? Go! More.';
  expect(search('en', spanning, 'ready? go')[0]?.text).toContain('Ready? Go!');
  const chinese = '先选择形象。'.repeat(40) + '点击枫树的缩略图。拖动滑块。';
  expect(search('zh-Hans', chinese, '枫树')[0]?.text).toBe('点击枫树的缩略图。');
  const excerpt = search('en', 'x'.repeat(184) + '🌿' + 'y'.repeat(20), 'xxx')[0]?.text;
  expect(excerpt).toMatch(/🌿…$/u);
  const balanced = 'ﬃ'.repeat(25) + '. Cible ici. ' + 'X'.repeat(300) + 'e\u0301'.repeat(50);
  expect(search('fr', balanced, 'Cible')[0]?.text).toBe('Cible ici.');
  expect(search('id', 'teks', '   ')).toHaveLength(0);
});

it('keeps results usable when the search index names a topic unknown to the reader', () => {
  const topics = { start: 'Getting started' };
  expect(searchGroup(topics, 'start')).toBe('Getting started');
  for (const group of ['other', '', 'constructor']) {
    const row = { slug: 'guide', title: 'Example', description: 'Introduction', group,
      sections: [{ id: '', heading: '', text: 'A paragraph' }] };
    const search = makeSearch([row], 'en', topics);
    expect(search('undefined').hits).toHaveLength(0);
    for (const query of ['Example', 'paragraph']) {
      const [hit] = search(query).hits;
      expect(hit.heading || searchGroup(topics, hit.entry.group)).toBe('');
    }
  }
});

it('highlights overlapping search terms without splitting or repeating the source', () => {
  vi.stubGlobal('document', { createElement: () => ({ textContent: '' }) });
  const parts: string[] = [];
  const target = {
    append: (text: string) => parts.push(text),
    appendChild: (mark: HTMLElement) => parts.push('[' + mark.textContent + ']'),
  } as unknown as HTMLElement;
  markMatches(target, 'An oﬃce, bananas, ababa and café.', ['f', 'ice', 'banana', 'nanas', 'aba', 'cafe'], 'fr');
  expect(parts.join('')).toBe('An o[ﬃce], [bananas], [ababa] and [café].');
  parts.length = 0;
  markMatches(target, '对照词典搜索和练习', ['词典搜索', '典'], 'zh-Hans');
  expect(parts.join('')).toBe('对照[词典搜索]和练习');
  parts.length = 0;
  markMatches(target, 'Phonétique, pʰ ou ɑ̃. L’écoute.', ['pʰ', 'ɑ̃', "l'ecoute"], 'fr');
  expect(parts.join('')).toBe('Phonétique, [pʰ] ou [ɑ̃]. [L’écoute].');
});

const descriptor = (url: string, text = 'A') => ({ url, bytes: Buffer.byteLength(text), sha256: digest(text) });
const manifest = (text = 'A', index = 'A'): DocsManifest => ({
  locale: 'ja', files: [descriptor('/docs/ja', text), descriptor('/docs/ja/search.json', index), descriptor('/docs/ja/guide')],
});

it('confines downloads to the selected language, without caching private, partial or invalid requests', () => {
  const data = manifest();
  expect(validateManifest(data, 'ja')).toHaveLength(3);
  for (const path of ['/docs/fr', '/docs/ja/guide', '/docs/ja/guide?q=x', '/docs/ja/../ar', '/docs/ja/../private', '/docs/ja/unknown.md', '/docs-media/ar/usage.webp', '/api', '/sw.js']) {
    expect(() => validateManifest({ ...data, files: [...data.files, descriptor(path)] }, 'ja'), path).toThrow();
  }
  for (const field of [{ url: ['/assets/app-12345678.js'] }, { sha256: [digest('A')] }]) {
    const file = { ...descriptor('/docs/ja/word'), ...field } as unknown as typeof data.files[number];
    expect(() => validateManifest({ ...data, files: [...data.files, file] }, 'ja')).toThrow();
  }
  const url = new URL('https://lingfern.test/docs/ja');
  expect(publicDocRequest(new Request(url), url)).toBe(true);
  const blocked: HeadersInit[] = [{ Authorization: 'synthetic' }, { Range: 'bytes=0-1' }, { 'X-Lingfern-Docs-Install': '1' }];
  for (const headers of blocked) {
    expect(publicDocRequest(new Request(url, { headers }), url)).toBe(false);
  }
});

it.each(['', ' \n\t', 'live'])('forwards cold headers and caches only a nonempty body (%s)', async text => {
  const url = new URL('https://lingfern.test/docs/fr/guide');
  const put = vi.fn(), pending: Promise<unknown>[] = [];
  const event = { waitUntil: (work: Promise<unknown>) => pending.push(work) } as unknown as FetchEvent;
  vi.stubGlobal('caches', { match: async () => undefined, open: async () => ({ put }) });
  let finish!: () => void;
  const live = new Response(new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new Uint8Array());
      finish = () => {
        controller.enqueue(new TextEncoder().encode(text));
        controller.close();
      };
    },
  }), { headers: { 'Content-Type': 'text/html', 'Content-Language': 'fr' } });
  vi.stubGlobal('fetch', async () => live);
  expect(await serveDocument(new Request(url), url, event)).toBe(live);
  finish();
  expect(await live.text()).toBe(text);
  await Promise.all(pending);
  expect(put).toHaveBeenCalledTimes(text.trim() ? 1 : 0);
});

it.each([
  ['text/html', 'en'], ['text/html', ''], ['text/plain', 'ja'], ['text/html-extra', 'ja'],
])('uses a readable matching edition when HTTP 200 has unexpected headers (%s, %s)', async (type, language) => {
  const url = new URL('https://lingfern.test/docs/ja/guide');
  const name = 'lingfern-docs-ja-full', cancel = vi.fn(), waitUntil = vi.fn();
  vi.stubGlobal('caches', { match: async (key: string, { cacheName }: { cacheName: string }) => {
    if (cacheName === installedDocs) return Response.json({ ...manifest(), name });
    if (key !== url.pathname) return;
    if (cacheName === name) return new Response('wrong edition', { headers: { 'Content-Type': 'text/html', 'Content-Language': 'fr' } });
    if (cacheName === recentDocs) return new Response('<html lang="ja">saved</html>', {
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Language': 'ja' },
    });
  } });
  const headers = new Headers({ 'Content-Type': type });
  if (language) headers.set('Content-Language', language);
  vi.stubGlobal('fetch', async () => new Response(new ReadableStream({
    start(controller) { controller.enqueue(new TextEncoder().encode('live')); controller.close(); }, cancel,
  }), { headers }));
  const page = await serveDocument(new Request(url), url, { waitUntil } as unknown as FetchEvent);
  expect(page.headers.get('Content-Language')).toBe('ja');
  expect(await page.text()).toBe('<html data-docs-fallback lang="ja">saved</html>');
  expect(cancel).toHaveBeenCalledOnce();
  expect(waitUntil).not.toHaveBeenCalled();
});

it.each(['missing', 'blank', 'invalid UTF-8', 'wrong language', 'redirected'])('keeps the live response for unexpected headers (%s)', async problem => {
  const url = new URL('https://lingfern.test/docs/ja/guide');
  vi.stubGlobal('caches', { match: async (_: string, { cacheName }: { cacheName: string }) => {
    if (cacheName !== recentDocs || problem === 'missing') return;
    const headers = { 'Content-Type': 'text/html', 'Content-Language': problem === 'wrong language' ? 'en' : 'ja' };
    return new Response(problem === 'blank' ? '  ' : problem === 'invalid UTF-8' ? Uint8Array.of(0xff) : 'saved', { headers });
  } });
  const live = new Response('live');
  if (problem === 'redirected') Object.defineProperty(live, 'redirected', { value: true });
  vi.stubGlobal('fetch', async () => live);
  expect(await serveDocument(new Request(url), url, { waitUntil: vi.fn() } as unknown as FetchEvent)).toBe(live);
  expect(await live.text()).toBe('live');
});

it.each([0, docFileMaxBytes])('keeps a recent page when a blank response arrives in chunks (%i bytes of padding)', async size => {
  const url = new URL('https://lingfern.test/docs/ja/guide');
  const put = vi.fn(), pending: Promise<unknown>[] = [];
  const event = { waitUntil: (work: Promise<unknown>) => pending.push(work) } as unknown as FetchEvent;
  vi.stubGlobal('caches', {
    match: async (_: string, { cacheName }: { cacheName: string }) => cacheName === recentDocs ? new Response('recent') : undefined,
    open: async () => ({ put }),
  });
  vi.stubGlobal('fetch', async () => new Response(new ReadableStream<Uint8Array>({
    start(controller) {
      if (size) controller.enqueue(new Uint8Array(size).fill(32));
      for (const byte of new TextEncoder().encode(' \n\u3000')) controller.enqueue(Uint8Array.of(byte));
      controller.close();
    },
  }), { headers: { 'Content-Type': 'text/html', 'Content-Language': 'ja' } }));
  expect(await (await serveDocument(new Request(url), url, event)).text()).toBe('recent');
  await Promise.all(pending);
  expect(put).not.toHaveBeenCalled();
});

it.each([true, false])('rejects oversized pages from the recent cache (warm: %s)', async warm => {
  const url = new URL('https://lingfern.test/docs/ja/guide');
  const put = vi.fn(), pending: Promise<unknown>[] = [];
  const event = { waitUntil: (work: Promise<unknown>) => pending.push(work) } as unknown as FetchEvent;
  vi.stubGlobal('caches', {
    match: async (_: string, { cacheName }: { cacheName: string }) =>
      warm && cacheName === recentDocs ? new Response('saved') : undefined,
    open: async () => ({ put }),
  });
  const body = 'live'.padEnd(docFileMaxBytes + 1);
  vi.stubGlobal('fetch', async () => new Response(body, { headers: { 'Content-Type': 'text/html', 'Content-Language': 'ja' } }));
  const page = await serveDocument(new Request(url), url, event);
  expect((await page.text()).length).toBe(warm ? 5 : body.length);
  await Promise.all(pending);
  expect(put).not.toHaveBeenCalled();
});

it.each([true, false])('checks UTF-8 across page chunks before replacing recent HTML (complete: %s)', async complete => {
  const url = new URL('https://lingfern.test/docs/ja/guide');
  const put = vi.fn(), pending: Promise<unknown>[] = [];
  const event = { waitUntil: (work: Promise<unknown>) => pending.push(work) } as unknown as FetchEvent;
  vi.stubGlobal('caches', {
    match: async (_: string, { cacheName }: { cacheName: string }) => cacheName === recentDocs ? new Response('saved') : undefined,
    open: async () => ({ put }),
  });
  vi.stubGlobal('fetch', async () => new Response(new ReadableStream<Uint8Array>({
    start(controller) {
      const bytes = new TextEncoder().encode('ab文');
      controller.enqueue(bytes.subarray(0, 4));
      if (complete) controller.enqueue(bytes.subarray(4));
      controller.close();
    },
  }), { headers: { 'Content-Type': 'text/html', 'Content-Language': 'ja' } }));
  expect(await (await serveDocument(new Request(url), url, event)).text()).toBe(complete ? 'ab文' : 'saved');
  await Promise.all(pending);
  expect(put).toHaveBeenCalledTimes(complete ? 1 : 0);
});

it('keeps saved HTML unread on a successful live visit', async () => {
  const url = new URL('https://lingfern.test/docs/ja/guide');
  const saved = new Response('saved'), name = 'lingfern-docs-ja-full';
  vi.stubGlobal('caches', {
    match: async (path: string, { cacheName }: { cacheName: string }) => {
      if (cacheName === installedDocs) return Response.json({ ...manifest(), name });
      if (cacheName === name && path === url.pathname) return saved;
    },
    open: async () => ({ put: vi.fn() }),
  });
  const live = new Response('live', { headers: { 'Content-Type': 'text/html', 'Content-Language': 'ja' } });
  vi.stubGlobal('fetch', async () => live);
  const event = { waitUntil: vi.fn() } as unknown as FetchEvent;
  expect(await serveDocument(new Request(url), url, event)).toBe(live);
  expect(saved.bodyUsed).toBe(false);
});

it.each(['blank', 'interrupted', 'invalid UTF-8'])('checks the whole offline page before switching languages (%s)', async problem => {
  const path = '/docs/ja/guide', name = 'lingfern-docs-ja-full';
  let recent = false;
  vi.stubGlobal('caches', { match: async (key: string, { cacheName }: { cacheName: string }) => {
    if (cacheName === installedDocs) return Response.json({ ...manifest(), name });
    if (key !== path) return;
    if (cacheName === recentDocs) return recent ? new Response('recent') : undefined;
    if (problem === 'blank') return new Response(' \n\t\u3000');
    if (problem === 'invalid UTF-8') return new Response(new Uint8Array([0xe4, 0xb8]));
    return new Response(new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('<html>'));
        setTimeout(() => controller.error(Error('Interrupted')), 0);
      },
    }));
  } });
  expect(await offlineDocument(path, 'ja')).toBeUndefined();
  recent = true;
  const page = await offlineDocument(path, 'ja');
  expect(await page?.text()).toBe('recent');
});

it.each(['empty', 'whitespace', 'unreadable', 'missing', 'oversized'])('falls back to recent HTML when an installed page is %s', async problem => {
  const url = new URL('https://lingfern.test/docs/ja/guide');
  const name = 'lingfern-docs-ja-full';
  vi.stubGlobal('caches', { match: async (path: string, { cacheName }: { cacheName: string }) => {
    if (cacheName === installedDocs) return Response.json({ ...manifest(), name });
    if (path !== url.pathname) return;
    if (cacheName === recentDocs) return new Response('recent');
    if (problem === 'missing') throw Error('Missing entry');
    if (problem === 'whitespace') return new Response(' \n\t');
    if (problem === 'empty') return new Response('');
    if (problem === 'oversized') return new Response('damaged'.padEnd(docFileMaxBytes + 1));
    return new Response(new ReadableStream({ start(controller) { controller.error(Error('Unreadable')); } }));
  } });
  vi.stubGlobal('fetch', async () => new Response('Unavailable', { status: 503 }));
  const result = await serveDocument(new Request(url), url, { waitUntil: vi.fn() } as unknown as FetchEvent);
  expect(result.bodyUsed).toBe(false);
  expect((await result.text()).slice(0, 10)).toBe('recent');
});

it('uses a recent screenshot when the installed image fails after its first chunk', async () => {
  const url = new URL('https://lingfern.test/docs-media/ja/guide.webp');
  const data = manifest(), name = 'lingfern-docs-ja-full';
  data.files.push(descriptor(url.pathname, 'image'));
  vi.stubGlobal('caches', { match: async (key: string, { cacheName }: { cacheName: string }) => {
    if (cacheName === installedDocs) return Response.json({ ...data, name });
    if (key !== url.pathname) return;
    if (cacheName === recentDocs) return new Response('recent', { headers: { 'Content-Type': 'image/webp' } });
    return new Response(new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('ima'));
        setTimeout(() => controller.error(Error('Interrupted cache read')), 0);
      },
    }), { headers: { 'Content-Type': 'image/webp' } });
  } });
  vi.stubGlobal('fetch', async () => { throw Error('Offline'); });
  const image = await serveDocument(new Request(url), url, { waitUntil: vi.fn() } as unknown as FetchEvent);
  expect(image.bodyUsed).toBe(false);
  expect(await image.text()).toBe('recent');
});

it('uses another installed edition only for neutral links on server errors or a lost connection', async () => {
  const origin = 'https://lingfern.test';
  const event = { waitUntil: vi.fn() } as unknown as FetchEvent;
  const read = (path: string) => serveDocument(new Request(origin + path, { headers: { 'Accept-Language': 'fr' } }), new URL(origin + path), event);
  vi.stubGlobal('caches', {
    open: async () => ({ keys: async () => [new Request(origin + '/docs/ja/offline.json')] }),
    match: async (path: string, { cacheName }: { cacheName: string }) => {
      if (cacheName === recentDocs && path === '/docs/fr/guide') return new Response('');
      if (cacheName === installedDocs && path === '/docs/ja/offline.json') return Response.json({ ...manifest(), name: 'lingfern-docs-ja-full' });
      if (cacheName === 'lingfern-docs-ja-full' && path === '/docs/ja/guide') return new Response('A');
    },
  });

  const cancel = vi.fn();
  vi.stubGlobal('fetch', async () => new Response(new ReadableStream({ cancel }), { status: 503 }));
  expect(await (await read('/docs/guide')).text()).toBe('A');
  expect(cancel).toHaveBeenCalledOnce();

  const unavailable = new Response('Retry later', { status: 503 });
  vi.stubGlobal('fetch', async () => unavailable);
  expect(await read('/docs/fr/guide')).toBe(unavailable);
  expect(await unavailable.text()).toBe('Retry later');
  vi.stubGlobal('fetch', async () => new Response(null, { status: 404 }));
  expect((await read('/docs/guide')).status).toBe(404);
  vi.stubGlobal('fetch', async () => { throw Error('Offline'); });
  expect(await (await read('/docs/guide')).text()).toBe('A');
  await expect(read('/docs/fr/guide')).rejects.toThrow('Offline');
});

it.each([204, 205, 206])('uses a saved article when a full request receives HTTP %i', async status => {
  const url = new URL('https://lingfern.test/docs/ja/guide');
  const read = () => serveDocument(new Request(url), url, { waitUntil: vi.fn() } as unknown as FetchEvent);
  let installed = true;
  vi.stubGlobal('caches', { match: async (_: string, { cacheName }: { cacheName: string }) =>
    installed && cacheName === recentDocs ? new Response('saved') : undefined });
  const cancel = vi.fn();
  vi.stubGlobal('fetch', async () => new Response(status === 206 ? new ReadableStream({ cancel }) : null, { status }));
  const page = await read();
  expect(page.status).toBe(200);
  expect(await page.text()).toBe('saved');
  if (status === 206) expect(cancel).toHaveBeenCalledOnce();
  installed = false;
  const live = await read();
  expect(live.status).toBe(status);
  await live.body?.cancel();
});

it('keeps the original document response or network error when cache access fails', async () => {
  const url = new URL('https://lingfern.test/docs/guide');
  const read = () => serveDocument(new Request(url), url, { waitUntil: vi.fn() } as unknown as FetchEvent);
  vi.stubGlobal('caches', { match: async () => { throw Error('Cache unavailable'); } });
  const unavailable = new Response('Retry later', { status: 503 });
  vi.stubGlobal('fetch', async () => unavailable);
  expect(await read()).toBe(unavailable);
  expect(await unavailable.text()).toBe('Retry later');
  vi.stubGlobal('fetch', async () => { throw Error('Offline'); });
  await expect(read()).rejects.toThrow('Offline');
});

it('can read recent pages and reinstall an edition with a damaged index', async () => {
  const put = vi.fn(), discard = vi.fn();
  const asset = '/assets/reader-12345678.js';
  let pointer = '{';
  vi.stubGlobal('caches', {
    match: async (path: string, { cacheName }: { cacheName: string }) => {
      if (cacheName === recentDocs) return new Response('recent');
      if (cacheName === installedDocs && path === '/docs/ja/offline.json') return new Response(pointer);
      if (cacheName === installedDocs && path === '/docs/fr/offline.json') return Response.json({
        name: 'lingfern-docs-fr-full', locale: 'fr',
        files: [descriptor('/docs/fr'), descriptor('/docs/fr/search.json'), descriptor(asset, 'shared')],
      });
      if (cacheName === 'lingfern-docs-fr-full') return new Response('shared');
    },
    open: async () => ({ put }), delete: discard,
  });
  vi.stubGlobal('navigator', {});
  vi.stubGlobal('fetch', async (path: string) => path.endsWith('/offline.json') ? Response.json(manifest()) : new Response('A'));
  expect(await (await offlineDocument('/docs/ja', 'ja'))?.text()).toBe('recent');
  pointer = JSON.stringify({ locale: 'ja', name: 'lingfern-docs-ja-broken', files: [null] });
  expect(await savedEdition('ja')).toBeUndefined();
  expect(await (await savedAsset(asset))?.text()).toBe('shared');
  await saveOffline('ja', vi.fn());
  expect(put.mock.calls.at(-1)?.[0]).toBe('/docs/ja/offline.json');
  expect(discard).not.toHaveBeenCalled();
});

it.each(['missing', 'empty', 'corrupt', 'unreadable'])('uses another saved language when a shared reader asset is %s', async problem => {
  const asset = '/assets/reader-12345678.js';
  const headers = { 'Content-Type': 'text/javascript' };
  vi.stubGlobal('caches', { match: async (path: string, { cacheName }: { cacheName: string }) => {
    for (const locale of ['ja', 'fr']) {
      const home = '/docs/' + locale, name = 'lingfern-docs-' + locale + '-full';
      if (cacheName === installedDocs && path === home + '/offline.json') return Response.json({
        name, locale, files: [descriptor(home), descriptor(home + '/search.json'), descriptor(asset, 'valid')],
      });
      if (cacheName !== name || path !== asset) continue;
      if (locale === 'fr') return new Response('valid', { headers });
      if (problem === 'missing') throw Error('Cache unavailable');
      if (problem === 'unreadable') return new Response(new ReadableStream({ start(controller) { controller.error(Error('Corrupt')); } }));
      return new Response(problem === 'empty' ? '' : 'wrong', { headers });
    }
  } });
  const result = await savedAsset(asset);
  expect(result?.headers.get('Content-Type')).toBe('text/javascript');
  expect(await result?.text()).toBe('valid');
});

it.each([false, true])('checks a downloaded search index against its edition before use (damaged: %s)', async damaged => {
  const name = 'lingfern-docs-ja-full';
  const path = '/docs/ja/search.json';
  const index = (title: string) => JSON.stringify([{ slug: 'guide', title, description: '', group: 'start', sections: [] }]);
  const edition = manifest('A', index('Saved edition'));
  vi.stubGlobal('fetch', async () => { throw Error('Offline'); });
  vi.stubGlobal('caches', { match: async (key: string, { cacheName }: { cacheName: string }) => {
    if (cacheName === installedDocs) return Response.json({ ...edition, name });
    if (key !== path) return;
    if (cacheName === name) return new Response(index(damaged ? 'Other edition' : 'Saved edition'));
    if (cacheName === recentDocs) return new Response(index('Recent copy'));
  } });
  const search = await loadSearch('ja', {});
  expect(search(damaged ? 'recent' : 'saved').hits).toMatchObject([{ entry: { slug: 'guide' } }]);
});

it.each(['[', '[]', 'oversized'])('searches recent documents when a downloaded index is damaged (%s)', async body => {
  const name = 'lingfern-docs-ja-full';
  vi.stubGlobal('fetch', async () => { throw Error('Offline'); });
  vi.stubGlobal('caches', { match: async (path: string, { cacheName }: { cacheName: string }) => {
    if (cacheName === installedDocs) return Response.json({ ...manifest(), name });
    if (path !== '/docs/ja/search.json') return;
    if (cacheName === name) {
      const index = [{ slug: 'guide', title: 'Damaged', description: '', group: 'start', sections: [] }];
      return new Response(body === 'oversized' ? JSON.stringify(index).padEnd(docFileMaxBytes + 1) : body);
    }
    if (cacheName === recentDocs) return Response.json([{ slug: 'guide', title: 'Saved guide', description: '', group: 'start', sections: [] }]);
  } });
  const search = await loadSearch('ja', {});
  expect(search('saved').hits).toMatchObject([{ entry: { slug: 'guide' } }]);
});

it('does not publish an incomplete edition even when a request rejects without an error object', async () => {
  const put = vi.fn(), discard = vi.fn();
  vi.stubGlobal('caches', { open: async () => ({ put }), match: async () => undefined, delete: discard });
  vi.stubGlobal('navigator', {});
  vi.stubGlobal('fetch', async (path: string) => {
    if (path.endsWith('/offline.json')) return Response.json(manifest());
    if (path === '/docs/ja') return Promise.reject();
    return new Response('A');
  });
  await expect(saveOffline('ja', vi.fn())).rejects.toBeUndefined();
  expect(put.mock.calls.some(([key]) => key === '/docs/ja/offline.json')).toBe(false);
  expect(discard).toHaveBeenCalledOnce();
});

it('keeps recent search results when a 200 response contains an unusable index', async () => {
  const path = '/docs/ja/search.json', url = new URL(path, 'https://lingfern.test');
  const pending: Promise<unknown>[] = [];
  const event = { waitUntil: (work: Promise<unknown>) => pending.push(work) } as unknown as FetchEvent;
  const stored = new Map<string, Response>();
  vi.stubGlobal('caches', {
    open: async () => ({ put: (key: string, value: Response) => stored.set(key, value) }),
    match: async (key: string, options: { cacheName: string }) => options.cacheName === recentDocs ? stored.get(key)?.clone() : undefined,
  });
  const valid = JSON.stringify([{ slug: 'guide', title: 'Local guide', description: 'Read offline', group: 'start',
    sections: [{ id: 'steps', heading: 'Instructions', text: 'Saved chapter' }] }]);
  const headers = { 'Content-Type': 'application/json', 'Content-Language': 'ja' };
  for (const body of [valid, '', '[', '[]', '{}', '[{"slug":"guide"}]', valid.replace('Local guide', ' '), valid.padEnd(docFileMaxBytes + 1)]) {
    vi.stubGlobal('fetch', async () => new Response(body, { headers }));
    const live = await serveDocument(new Request(url), url, event);
    expect(await live.text()).toBe(body);
    await Promise.all(pending);
    expect(await stored.get(path)?.clone().text()).toBe(valid);
    const search = await loadSearch('ja', { start: 'Introduction' });
    expect(search('saved').hits).toMatchObject([{ id: 'steps', entry: { slug: 'guide' } }]);
  }
  const broken = new TextEncoder().encode(valid);
  broken[valid.indexOf('Saved')] = 0xff;
  vi.stubGlobal('fetch', async () => new Response(broken, { headers }));
  await (await serveDocument(new Request(url), url, event)).arrayBuffer();
  await Promise.all(pending);
  expect(await stored.get(path)?.clone().text()).toBe(valid);
  expect((await loadSearch('ja', {}))('saved').hits).toHaveLength(1);
  vi.stubGlobal('fetch', async () => { throw Error('Offline'); });
  expect((await loadSearch('ja', {}))('saved').hits).toHaveLength(1);
});

it.each(['partial', 'oversized'])('ignores a valid JSON search response that is %s', async failure => {
  const entry = { slug: 'guide', title: 'Saved guide', description: '', group: 'start', sections: [] };
  const live = JSON.stringify([{ ...entry, title: 'Incomplete' }]);
  vi.stubGlobal('fetch', async () => failure === 'partial' ? new Response(live, { status: 206 })
    : new Response(live.padEnd(docFileMaxBytes + 1)));
  vi.stubGlobal('caches', { match: async (_: string, { cacheName }: { cacheName: string }) =>
    cacheName === recentDocs ? Response.json([entry]) : undefined });
  expect((await loadSearch('ja', {}))('saved').hits).toHaveLength(1);
});

it.each(['interrupted', 'stalled'])('searches the saved language when a live index is %s', async failure => {
  vi.useFakeTimers();
  try {
    const index = [{ slug: 'guide', title: 'Local guide', description: 'Read offline', group: 'start',
      sections: [{ id: 'steps', heading: 'Instructions', text: 'Saved chapter' }] }];
    const name = 'lingfern-docs-ja-example';
    vi.stubGlobal('caches', { match: async (key: string, options: { cacheName: string }) => {
      if (key === '/docs/ja/offline.json') return Response.json({ ...manifest('A', JSON.stringify(index)), name });
      if (key === '/docs/ja/search.json' && options.cacheName === name) return Response.json(index);
    } });
    vi.stubGlobal('fetch', async () => new Response(new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array([91]));
        if (failure === 'interrupted') controller.error(new TypeError('Disconnected'));
      },
    })));
    const search = loadSearch('ja', { start: 'Introduction' });
    await vi.advanceTimersByTimeAsync(31_000);
    expect((await search)('saved').hits).toMatchObject([{ id: 'steps', entry: { slug: 'guide' } }]);
    expect(vi.getTimerCount()).toBe(0);
  } finally { vi.useRealTimers(); }
});

it.each(['file', 'manifest'].flatMap(target => ['error', 'partial', 'redirected'].map(problem => ({ target, problem }))))
('cancels unsuccessful offline $target responses ($problem)', async ({ target, problem }) => {
  const cancel = vi.fn(), put = vi.fn();
  vi.stubGlobal('caches', { open: async () => ({ put }), match: async () => undefined, delete: vi.fn() });
  vi.stubGlobal('navigator', {});
  vi.stubGlobal('fetch', async (path: string) => {
    if (target === 'file' && path.endsWith('offline.json')) return Response.json(manifest());
    if (target === 'file' && path !== '/docs/ja') return new Response('A');
    const response = new Response(new ReadableStream({ cancel }), { status: problem === 'error' ? 503 : problem === 'partial' ? 206 : 200 });
    if (problem === 'redirected') Object.defineProperty(response, 'redirected', { value: true });
    return response;
  });
  await expect(saveOffline('ja', vi.fn())).rejects.toThrow(target === 'manifest' ? 'DOCS_CATALOGUE' : 'DOCS_DOWNLOAD');
  expect(cancel).toHaveBeenCalledOnce();
  expect(put.mock.calls.some(([key]) => key === '/docs/ja/offline.json')).toBe(false);
});

it.each(['file', 'manifest'])('abandons a stalled %s even when fetch ignores abort', async target => {
  vi.useFakeTimers();
  try {
    const cancel = vi.fn(), put = vi.fn();
    vi.stubGlobal('caches', { open: async () => ({ put }), match: async () => undefined, delete: vi.fn() });
    vi.stubGlobal('navigator', {});
    vi.stubGlobal('fetch', async (path: string) => {
      if (target === 'file' && path.endsWith('/offline.json')) return Response.json(manifest());
      if (target === 'file' && path !== '/docs/ja') return new Response('A');
      return new Response(new ReadableStream({ cancel }));
    });
    const outcome = saveOffline('ja', () => {}).catch(error => error);
    await vi.advanceTimersByTimeAsync(60_001);
    expect(cancel).toHaveBeenCalledOnce();
    expect(await outcome).toMatchObject({ name: 'AbortError' });
    expect(put.mock.calls.some(([path]) => path === '/docs/ja/offline.json')).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  } finally { vi.useRealTimers(); }
});

it.each(['file', 'manifest', 'stalled'])('uses inactivity to time out documentation downloads (%s)', async scenario => {
  const stalled = scenario === 'stalled';
  vi.useFakeTimers();
  try {
    const put = vi.fn(), discard = vi.fn(), progress = vi.fn();
    vi.stubGlobal('caches', { open: async () => ({ put }), match: async () => undefined, delete: discard });
    vi.stubGlobal('navigator', {});
    let signal!: AbortSignal;
    const request = async (path: string, options: RequestInit) => {
      const catalogue = path.endsWith('/offline.json');
      if (catalogue && scenario !== 'manifest') return Response.json(manifest('AB'));
      if (!catalogue && (scenario === 'manifest' || path !== '/docs/ja')) return new Response('A');
      const bytes = new TextEncoder().encode(catalogue ? JSON.stringify(manifest()) : 'AB');
      signal = options.signal!;
      return new Response(new ReadableStream({
        start(controller) {
          signal.addEventListener('abort', () => controller.error(signal.reason));
          setTimeout(() => controller.enqueue(bytes.slice(0, 1)), 45_000);
          if (!stalled) setTimeout(() => { controller.enqueue(bytes.slice(1)); controller.close(); }, 90_000);
        },
      }));
    };
    vi.stubGlobal('fetch', request);
    const result = saveOffline('ja', progress);
    const checked = stalled ? expect(result).rejects.toMatchObject({ name: 'AbortError' }) : expect(result).resolves.toBeUndefined();
    // Finish the two parallel Web Crypto checks before advancing the download clock.
    if (scenario !== 'manifest') await vi.waitFor(() => expect(put).toHaveBeenCalledTimes(2), { interval: 5 });
    await vi.advanceTimersByTimeAsync(75_000);
    expect(signal.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(30_000);
    await checked;
    expect(signal.aborted).toBe(stalled);
    expect(discard).toHaveBeenCalledTimes(stalled ? 1 : 0);
    expect(put.mock.calls.some(([key]) => key === '/docs/ja/offline.json')).toBe(!stalled);
    expect(vi.getTimerCount()).toBe(0);
  } finally { vi.useRealTimers(); }
});

it('recovers only interrupted locked editions while preserving current, completed and unrecognized caches', async () => {
  const origin = 'https://lingfern.test', key = '/docs/ja/offline.json', prefix = 'lingfern-docs-ja-locked-';
  const stale = prefix + crypto.randomUUID(), unknown = prefix + crypto.randomUUID(), complete = prefix + crypto.randomUUID();
  const legacy = 'lingfern-docs-ja-' + crypto.randomUUID(), other = 'lingfern-docs-fr-locked-' + crypto.randomUUID();
  const stores = new Map<string, Map<string, Response>>();
  const entries = (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    return stores.get(name)!;
  };
  let held = false, blocked = false;
  const locks = { request: async (name: string, work: (lock: object | null) => Promise<void>) => {
    expect(name).toBe('lingfern-docs-ja-');
    if (blocked) return work(null);
    held = true;
    try { return await work({}); } finally { held = false; }
  } };
  let changed = false;
  const storage = {
    keys: async () => [...stores.keys()], has: async (name: string) => stores.has(name),
    open: async (name: string) => ({
      keys: async () => [...entries(name).keys()].map(path => new Request(new URL(path, origin))),
      put: async (path: string, response: Response) => entries(name).set(path, response),
    }),
    match: async (path: string, { cacheName }: { cacheName: string }) =>
      changed && cacheName === installedDocs ? Response.json({ ...manifest(), name: stale }) : stores.get(cacheName)?.get(path)?.clone(),
    delete: vi.fn(async (name: string) => {
      if (name === stale) expect(held).toBe(true);
      return stores.delete(name);
    }),
  };
  vi.stubGlobal('location', { origin });
  vi.stubGlobal('caches', storage);
  vi.stubGlobal('navigator', { locks });
  let contents = manifest(), replaceIndex = false;
  vi.stubGlobal('fetch', async (path: string) => {
    if (path === key) { changed = replaceIndex; return Response.json(contents); }
    return new Response('A');
  });
  await saveOffline('ja', vi.fn());
  const current = (await savedEdition('ja'))!;
  expect(current.name.startsWith(prefix)).toBe(true);
  expect(stores.get(current.name)?.has(key)).toBe(true);
  for (const name of [stale, legacy, other, complete, unknown]) entries(name).set('/docs/ja', new Response('A'));
  entries(complete).set(key, new Response('ready'));
  entries(unknown).set('/unrecognized', new Response('other'));
  contents = manifest('B');
  blocked = true;
  await expect(saveOffline('ja', vi.fn())).rejects.toThrow('DOCS_DOWNLOAD');
  expect(storage.delete).not.toHaveBeenCalled();
  blocked = false;
  vi.stubGlobal('navigator', {});
  await expect(saveOffline('ja', vi.fn())).rejects.toThrow('DOCS_DIGEST');
  expect(stores.has(stale)).toBe(true);
  vi.stubGlobal('navigator', { locks });
  replaceIndex = true;
  await expect(saveOffline('ja', vi.fn())).rejects.toThrow('DOCS_DIGEST');
  expect(stores.has(stale)).toBe(true);
  changed = false;
  contents = manifest();
  await expect(saveOffline('ja', vi.fn())).rejects.toThrow('DOCS_DOWNLOAD');
  expect(stores.has(stale)).toBe(true);
  contents = manifest('B');
  changed = replaceIndex = false;
  await expect(saveOffline('ja', vi.fn())).rejects.toThrow('DOCS_DIGEST');
  expect(stores.has(stale)).toBe(false);
  expect([...stores.keys()]).toEqual(expect.arrayContaining([current.name, legacy, other, complete, unknown]));
  expect(await savedEdition('ja')).toEqual(current);
});

it('restores verified response headers on new installs, offline reads and reuse of an old edition', async () => {
  const rows = [
    ['/docs/ja', 'text/html; charset=utf-8'], ['/docs/ja/guide', 'text/html; charset=utf-8'],
    ['/docs/ja/feed.xml', 'application/rss+xml; charset=utf-8'], ['/docs/ja/search.json', 'application/json; charset=utf-8'],
    ['/docs-media/ja/guide.webp', 'image/webp'], ['/assets/reader-12345678.js', 'text/javascript'],
    ['/assets/chunk-12345678.mjs', 'text/javascript'], ['/assets/reader-12345678.css', 'text/css'],
  ];
  const data = { locale: 'ja', files: rows.map(([path]) => descriptor(path)) };
  const stale = () => new Response('A', { headers: { 'Content-Type': 'text/plain', 'Content-Language': 'fr', Vary: 'Accept-Language' } });
  const stores = new Map<string, Map<string, Response>>();
  vi.stubGlobal('caches', {
    open: async (name: string) => {
      if (!stores.has(name)) stores.set(name, new Map());
      return { put: async (path: string, response: Response) => stores.get(name)!.set(path, response) };
    },
    match: async (path: string, { cacheName }: { cacheName: string }) => stores.get(cacheName)?.get(path)?.clone(),
    delete: async (name: string) => stores.delete(name),
  });
  vi.stubGlobal('navigator', {});
  const download = vi.fn(async (path: string) => path.endsWith('/offline.json') ? Response.json(data) : stale());
  const check = (path: string, type: string, response?: Response) => {
    expect(response?.headers.get('Content-Type'), path).toBe(type);
    expect(response?.headers.get('Content-Language'), path).toBe(path.startsWith('/assets/') ? null : 'ja');
    expect(response?.headers.has('Vary'), path).toBe(false);
  };
  vi.stubGlobal('fetch', download);
  await saveOffline('ja', vi.fn());
  const installed = stores.get((await savedEdition('ja'))!.name)!;
  vi.stubGlobal('fetch', async () => { throw Error('Offline'); });
  for (const [path, type] of rows) {
    check(path, type, installed.get(path));
    installed.set(path, stale());
    const url = new URL(path, 'https://lingfern.test');
    const copy = path.startsWith('/assets/') ? await savedAsset(path)
      : await serveDocument(new Request(url), url, { waitUntil: vi.fn() } as unknown as FetchEvent);
    check(path, type, copy);
    expect(await copy?.text()).toBe('A');
    expect(installed.get(path)?.headers.get('Content-Type')).toBe('text/plain');
  }
  vi.stubGlobal('fetch', download.mockClear());
  await saveOffline('ja', vi.fn());
  expect(download.mock.calls.map(([path]) => path)).toEqual(['/docs/ja/offline.json']);
  const reused = stores.get((await savedEdition('ja'))!.name)!;
  for (const [path, type] of rows) check(path, type, reused.get(path));
});

it.each(['unlisted', 'redirected', 'wrong digest'])('does not repair an invalid installed article (%s) or promote recent bytes', async problem => {
  const url = new URL('https://lingfern.test/docs/ja/guide'), name = 'lingfern-docs-ja-full';
  const data = manifest();
  if (problem === 'unlisted') data.files.pop();
  vi.stubGlobal('caches', { match: async (path: string, { cacheName }: { cacheName: string }) => {
    if (cacheName === installedDocs) return Response.json({ ...data, name });
    if (path !== url.pathname) return;
    if (cacheName === recentDocs) return new Response('A', { headers: { 'Content-Type': 'text/plain' } });
    const installed = new Response(problem === 'wrong digest' ? 'B' : 'A');
    if (problem === 'redirected') Object.defineProperty(installed, 'redirected', { value: true });
    return installed;
  } });
  const live = new Response('unverified');
  vi.stubGlobal('fetch', async () => live);
  expect(await serveDocument(new Request(url), url, { waitUntil: vi.fn() } as unknown as FetchEvent)).toBe(live);
});

it('re-fetches only unreadable files when updating a saved language', async () => {
  const previous = { ...manifest(), name: 'lingfern-docs-ja-previous' };
  const put = vi.fn(), discard = vi.fn(async () => true);
  vi.stubGlobal('caches', {
    open: async () => ({ put }), delete: discard,
    match: async (path: string, { cacheName }: { cacheName: string }) => {
      if (cacheName === installedDocs) return Response.json(previous);
      if (path === '/docs/ja/guide') throw Error('Unreadable entry');
      return new Response('A');
    },
  });
  vi.stubGlobal('navigator', {});
  let body = 'B';
  const request = vi.fn(async (path: string) => path.endsWith('/offline.json') ? Response.json(manifest()) : new Response(body));
  vi.stubGlobal('fetch', request);
  await expect(saveOffline('ja', vi.fn())).rejects.toThrow('DOCS_DIGEST');
  expect(discard).not.toHaveBeenCalledWith(previous.name);
  expect(put.mock.calls.some(([path]) => path === '/docs/ja/offline.json')).toBe(false);
  body = 'A';
  request.mockClear();
  await saveOffline('ja', vi.fn());
  expect(request.mock.calls.map(([path]) => path)).toEqual(['/docs/ja/offline.json', '/docs/ja/guide']);
  expect(put.mock.calls.at(-1)?.[0]).toBe('/docs/ja/offline.json');
  expect(discard).toHaveBeenCalledWith(previous.name);
});

it('keeps the prior language pack intact when a download is interrupted or fails verification', async () => {
  const stores = new Map<string, Map<string, Response>>();
  vi.stubGlobal('caches', {
    open: async (name: string) => {
      if (!stores.has(name)) stores.set(name, new Map());
      return { put: async (path: string, response: Response) => stores.get(name)!.set(path, response) };
    },
    match: async (path: string, { cacheName }: { cacheName: string }) => stores.get(cacheName)?.get(path)?.clone(),
    delete: async (name: string) => stores.delete(name),
  });
  let body = 'A', contents = manifest();
  const request = vi.fn(async (path: string) => path.endsWith('/offline.json') ? Response.json(contents) : new Response(body));
  vi.stubGlobal('fetch', request);
  const progress = vi.fn();
  await saveOffline('ja', progress);
  expect(progress).toHaveBeenLastCalledWith(1);
  const previous = await savedEdition('ja');
  contents = manifest('B');
  await expect(saveOffline('ja', progress)).rejects.toThrow('DOCS_DIGEST');
  expect(stores.size).toBe(2);
  expect(await savedEdition('ja')).toEqual(previous);
  expect(await (await offlineDocument('/docs/ja', 'ja'))?.text()).toBe('A');
  body = 'B';
  request.mockClear();
  await saveOffline('ja', progress);
  expect(request).toHaveBeenCalledTimes(2);
  expect(await (await offlineDocument('/docs/ja', 'ja'))?.text()).toBe('B');
  expect(stores.has(previous!.name)).toBe(false);
});
