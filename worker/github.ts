import { request } from '@octokit/request';
import { boundedBody, discardBody } from './body';

export const githubRequestTimeout = 15_000;

// Bound upstream bodies before Octokit parses them.
export function github(access: string) {
  return request.defaults({ baseUrl: 'https://api.github.com', headers: { authorization: `Bearer ${access}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'Lingfern' }, request: { fetch: async (url: string, init: RequestInit) => {
    const target = new URL(url);
    if (target.origin !== 'https://api.github.com') throw new Error('GITHUB_ORIGIN');
    const response = await fetch(url, { ...init, redirect: 'manual', signal: AbortSignal.timeout(githubRequestTimeout) });
    if (response.status === 206 || (response.status >= 300 && response.status < 400)) {
      discardBody(response.body);
      throw new Error(response.status === 206 ? 'GITHUB_PARTIAL' : 'GITHUB_REDIRECT');
    }
    if (!response.body) return response;
    // A recursive tree also carries per-entry URLs and directory metadata.
    const tree = /^\/repos\/[^/]+\/[^/]+\/git\/trees\/[a-f0-9]{40}$/.test(target.pathname);
    const body = await boundedBody(response.body, (tree ? 8 : 2) * 1024 * 1024);
    return new Response(body, { status: response.status, statusText: response.statusText, headers: response.headers });
  }, log: { debug() {}, info() {}, warn() {}, error() {} } } });
}
