// Only attribution parameters leave public content unchanged. Any other key wins,
// even if it is encoded, repeated or mixed with a known campaign parameter.
const tracking = new Set(['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'utm_id', 'ref', 'gclid', 'msclkid', 'fbclid']);

export function publicSearch(search: string) {
  if (!search) return true;
  const params = new URLSearchParams(search);
  for (const key of params.keys()) if (!tracking.has(key)) return false;
  return params.size > 0;
}

export function documentRobots(contentType: string, search: string) {
  return contentType === 'text/html' && publicSearch(search) ? 'index, follow' : 'noindex, follow';
}

// The x-default URL and its fixed edition share one file. Change only the
// page's own URLs, never hreflang, the language picker, or article links.
export function documentAtPath(html: string, path: string) {
  const current = html.match(/<link rel="canonical" href="([^"]+)">/)?.[1];
  if (!current) return html;
  const canonical = new URL(path, current).href;
  if (current === canonical) return html;
  return html
    .replace(`<link rel="canonical" href="${current}">`, `<link rel="canonical" href="${canonical}">`)
    .replace(`<meta property="og:url" content="${current}">`, `<meta property="og:url" content="${canonical}">`)
    .replace(/<script type="application\/ld\+json">[^<]*<\/script>/g, block => block
      .replaceAll(`"${current}"`, `"${canonical}"`)
      .replaceAll(`"${current}#`, `"${canonical}#`));
}

// Stream unmodified assets and fixed, indexable pages without decoding them.
export function documentTransform(route: { contentType: string; fixed: boolean; canonical: string }, robots: string) {
  if (route.contentType !== 'text/html' || (route.fixed && robots === 'index, follow')) return;
  return (html: string) => {
    const page = route.fixed ? html : documentAtPath(html, route.canonical);
    return robots === 'index, follow' ? page : page.replace('<meta name="robots" content="index, follow">', '<meta name="robots" content="noindex, follow">');
  };
}
