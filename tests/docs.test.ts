import { afterEach, expect, it, vi } from 'vitest';
import { documents, edition } from '../scripts/docs/build';
import { docsSitemap } from '../scripts/sitemaps';
import { article, catalogue, digest, labels, links, type Article } from '../scripts/docs/content';
import { compile, plain } from '../scripts/docs/markdown';
import { docsPath, docsRoute, type DocsManifest, type SearchEntry } from '../src/shared/docs';
import { offlineDocument, savedEdition, validateManifest } from '../src/shared/docCache';
import { saveOffline } from '../src/docs/offline';
import { publicDocRequest, serveDocument } from '../src/docs/service';
import { makeSearch } from '../src/docs/search';
import { languages, type Language } from '../src/shared/languages';
import { serveDocs } from '../worker/docs';

afterEach(() => vi.unstubAllGlobals());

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
    expect(await response.text()).toContain(`rel="canonical" href="${origin}${online}"`);
    await Promise.all(pending);
    vi.stubGlobal('fetch', async () => { throw Error('Offline'); });
    const html = await (await read(offline)).text();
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
  for (const slug of ['first-steps', 'levels', 'ipa', 'usage', 'offline-resources', 'syntax', 'word', 'companion', 'backup-sync']) {
    const base = '/docs-media/zh-hans/' + slug;
    const light = images.find(file => file.url === base + '.webp');
    const dark = images.find(file => file.url === base + '-dark.webp');
    expect(light, slug).toBeDefined();
    expect(dark, slug).toBeDefined();
    expect(dark!.sha256, slug).not.toBe(light!.sha256);
  }
});

it('keeps PDF guidance and model controls consistent across the reading editions', () => {
  const items = catalogue();
  for (const locale of languages) {
    const t = labels(locale);
    const read = (slug: string) => article(items.find(item => item.slug === slug)!, locale, t).markdown;
    const guide = read('guide'), files = read('files'), writing = read('writing');
    for (const text of [guide, files, writing]) {
      expect(text, locale).toContain('OCR');
      for (const line of text.split('\n').filter(line => line.includes('PDF'))) {
        expect(line, locale).not.toMatch(/\b(?:250|24|2[,. ]000[,. ]000|200[,. ]000)\b/);
      }
    }
    for (const text of [read('api'), writing]) {
      const picker = text.split('\n').find(line => line.includes('**API**'));
      expect(picker, locale).toContain('Chat Completions');
      expect(picker, locale).toContain('Responses');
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

it('searches localised text, indexes sections and respects distinct graphemes', () => {
  const search = (locale: Language, text: string, query: string) => {
    const row: SearchEntry = { slug: 'a', title: 'Test', description: 'A', group: 'docs', sections: [{ id: 'detail', heading: 'IPA', text }] };
    return makeSearch([row], locale, { docs: 'B' })(query).hits;
  };
  expect(search('fr', 'Où pratiquer l’écoute ?', 'ecoute')[0]?.id).toBe('detail');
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
  const chinese = '先选择形象。'.repeat(40) + '点击枫树的缩略图。拖动滑块。';
  expect(search('zh-Hans', chinese, '枫树')[0]?.text).toBe('点击枫树的缩略图。');
  const excerpt = search('en', 'x'.repeat(184) + '🌿' + 'y'.repeat(20), 'xxx')[0]?.text;
  expect(excerpt).toMatch(/🌿…$/u);
  expect(search('id', 'teks', '   ')).toHaveLength(0);
});

const descriptor = (url: string, text = 'A') => ({ url, bytes: Buffer.byteLength(text), sha256: digest(text) });
const manifest = (text = 'A'): DocsManifest => ({
  locale: 'ja', files: [descriptor('/docs/ja', text), descriptor('/docs/ja/search.json'), descriptor('/docs/ja/guide')],
});

it('confines downloads to the selected language, without caching private, partial or invalid requests', () => {
  const data = manifest();
  expect(validateManifest(data, 'ja')).toHaveLength(3);
  for (const path of ['/docs/fr', '/docs/ja/guide', '/docs/ja/guide?q=x', '/docs/ja/../ar', '/docs/ja/../private', '/docs/ja/unknown.md', '/docs-media/ar/usage.webp', '/api', '/sw.js']) {
    expect(() => validateManifest({ ...data, files: [...data.files, descriptor(path)] }, 'ja'), path).toThrow();
  }
  const url = new URL('https://lingfern.test/docs/ja');
  expect(publicDocRequest(new Request(url), url)).toBe(true);
  const blocked: HeadersInit[] = [{ Authorization: 'synthetic' }, { Range: 'bytes=0-1' }, { 'X-Lingfern-Docs-Install': '1' }];
  for (const headers of blocked) {
    expect(publicDocRequest(new Request(url, { headers }), url)).toBe(false);
  }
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
