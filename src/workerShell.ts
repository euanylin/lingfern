import { renderPageHtml } from './shared/seo';

export function startupAssets(html: string, origin: string) {
  return new Set(Array.from(html.matchAll(/(?:src|href)="(\/[^"]+\.(?:m?js|css))"/g), match => origin + match[1]));
}

export function usableAsset(response: Response, url: string) {
  const type = response.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase();
  return response.status === 200 && !response.redirected && (url.endsWith('.css')
    ? type === 'text/css' : type === 'text/javascript' || type === 'application/javascript');
}

export async function verifiedAsset(cache: Cache, key: string, url: string, integrity: string) {
  try {
    const response = await cache.match(key);
    if (!response || !usableAsset(response, url)) return false;
    const bytes = await crypto.subtle.digest('SHA-256', await response.arrayBuffer());
    return 'sha256-' + btoa(String.fromCharCode(...new Uint8Array(bytes))) === integrity;
  } catch { return false; }
}

// /index.html can redirect to a localized /. Restore the build's default SEO
// and entry text before checking the document, including all its asset URLs.
export async function verifiedShell(response: Response | undefined, revision: string) {
  if (response?.status !== 200 || !/^text\/html(?:;|$)/i.test(response.headers.get('Content-Type') ?? '')) return;
  try {
    const html = renderPageHtml(await response.text(), '/');
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(html));
    const hash = Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
    if (hash !== revision) return;
    const headers = new Headers(response.headers);
    for (const name of ['Content-Length', 'Content-Encoding', 'ETag', 'Last-Modified', 'Vary']) headers.delete(name);
    headers.set('Content-Language', 'en');
    return new Response(html, { headers });
  } catch { return; }
}

export async function ensureShell(cache: Cache, key: string, revision: string, signal?: AbortSignal) {
  const cached = await verifiedShell(await cache.match(key), revision);
  if (cached) return cached;
  const response = await fetch('/index.html', { cache: 'reload', credentials: 'same-origin', signal });
  const shell = await verifiedShell(response, revision);
  if (!shell) throw new Error('UPDATE_SHELL_MISMATCH');
  await cache.put(key, shell.clone());
  return shell;
}
