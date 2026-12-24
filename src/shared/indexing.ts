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

// Serve the original static bytes for normal documents. Only noindex HTML
// needs an override, and the query itself never belongs in the response.
export function unindexedDocument(html: string) {
  return html.replace('<meta name="robots" content="index, follow">', '<meta name="robots" content="noindex, follow">');
}
