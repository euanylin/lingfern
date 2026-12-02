# Search metadata

The six public search entries are Introduction, Dictionary, IPA, Usage, Syntax tree and About. [The route map](../src/shared/seo.ts) and [sitemap](../public/sitemap.xml) own the URL list. `robots.txt` declares `/sitemap.xml`. The old `/sitemap` path returns 404.

## HTML and navigation

### Metadata and locale

Vite fills the single `<!--seo:start-->` / `<!--seo:end-->` block. The Worker and Service Worker use the same renderer to replace that block and set `lang` and `dir` before client scripts run. After hydration, [the page metadata module](../src/app/pageMetadata.ts) uses the active interface language for client navigation and language changes. Keep unrelated head elements outside the markers.

Public page titles are concise English names without a brand suffix. Root and Introduction use `Lingfern`, share the Introduction canonical and supply `WebSite` JSON-LD. The standalone 404 title is localized. All fourteen `src/locales/<locale>/seo.json` packages supply page, Open Graph and summary-card descriptions. The 512px installation icon supplies the social thumbnail. About's body remains English with its own `lang="en" dir="ltr"`.

The Worker selects a supported `Accept-Language` preference by quality, defaulting to English. HTML responses carry `Content-Language` and `Vary: Accept-Language`. This adapts the response at the same URL. Keep the sitemap limited to the six canonical URLs and add language aliases or `hreflang` only if the indexing design changes. Crawlers that omit `Accept-Language` receive English. Search engines choose their snippets and may index only some variants. [Google locale-adaptive guidance](https://developers.google.com/search/docs/specialty/international/locale-adaptive-pages) · [Snippet guidance](https://developers.google.com/search/docs/appearance/snippet)

### Route and cache boundaries

| Request | Response |
|---|---|
| Public routes without search parameters | Localized initial body, `index, follow`, public canonical, `Cache-Control: no-cache` |
| Root `/` | Shared Introduction metadata with the ordinary shell. The client chooses Introduction, starting choices or Today from local state |
| Public lookup routes with `q` | Ordinary shell, `noindex, follow`, base canonical, `private, no-store` |
| Other public query variants | Ordinary shell and the public base canonical. Tracking parameters stay out of the canonical |
| Personal pages | Ordinary shell, `noindex, follow`, `private, no-store`, no canonical or private `og:url` |
| Protocol responses | `X-Robots-Tag: noindex, nofollow`, subject to their own authorization |

The Worker renders known pages for HTML, XHTML and generic requests. Other requests pass to Static Assets. For example, a JSON-only request to `/library/ipa` returns 404, while the same request to `/` reaches the static index. For rendered HTML, the Worker removes `If-None-Match`, `If-Modified-Since` and `Range` before fetching the template. The Worker and Service Worker remove stale entity tags, encoding and length headers. Metadata excludes query text, profile names and practice IDs.

### Prerender and hydration

[`scripts/prerender.ts`](../scripts/prerender.ts) renders the React components into one template per public route and locale. It reads the grammar and IPA data once per route and embeds them in the corresponding documents. The syntax-tree template includes the worked example and controls.

Static style properties share content-hashed same-origin stylesheets. Bootstrap restores them through CSSOM before hydration and keeps the CSP unchanged. It hydrates in the template language, then applies saved language, appearance and profile preferences. Controls that write profile data wait for the profile loader.

Internal `/prerender/**/*.html.txt` assets are marked noindex and excluded from the sitemap and Service Worker precache. The filename avoids Static Assets' HTML redirects. Public routes serve those files as HTML. Offline navigation uses the cached shell and the shared metadata renderer.

## Verification and release

- Run `npm exec -- vitest run tests/seo.test.ts tests/prerender.test.ts` for SEO and template checks.
- For rendered behavior, build once and use the compiled preview on 8787 with [SEO](../tests/browser/seo.spec.ts), [routes](../tests/browser/routes.spec.ts) and [prerender](../tests/browser/public-prerender.spec.ts) browser cases.
- For a new public route, align route handling, the metadata map, sitemap and regression coverage. Use the [release runbook](release-runbook.md#3-deploy-and-verify) for exact HTML bytes, version pinning, asset hashes and recovery.
- Search Console or Bing verification, submission and live crawl inspection require an authorized account and the deployed site. Local verification covers the implementation. Indexing and rich results are determined by the search engine.
