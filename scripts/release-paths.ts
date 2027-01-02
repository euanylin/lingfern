import path from 'node:path';

export const publicAssetMaxBytes = 20 * 1024 * 1024;

// Allowlist source and build inputs for release export.
export const roots = ['src', 'worker', 'scripts', 'tests', 'public', 'content', 'docs', '.github'];
export const files = ['LICENSE', 'NOTICE', 'LICENSING.md', 'BRAND.md', 'LICENSES/CC-BY-4.0.txt', '.gitignore', '.nvmrc', 'AGENTS.md', 'README.md', 'Dependency_Notices.md', 'community-content.md', 'package.json', 'package-lock.json', 'tsconfig.json', 'eslint.config.mjs', 'index.html', '404.html', 'vite.config.ts', 'playwright.config.ts', 'playwright.offline.config.ts', 'worker-configuration.d.ts', 'wrangler.jsonc'];
const excludedParts = new Set(['.', '..', 'Signature', 'raw', 'private', 'backup', 'backups', 'node_modules', 'dist', 'output', 'test-results', 'playwright-report', '.git', '.wrangler', '__pycache__', '.DS_Store', '.npmrc', '.netrc', '.ssh', '.aws']);

export function allowed(name: string) {
  if (name === 'docs/history/README.md') return true;
  // Retain the transcripts and attribution, but never redistribute the test recordings.
  if (/^tests\/fixtures\/public\/audio\/.*\.mp3$/i.test(name)) return false;
  if ((name === 'logo' || name.startsWith('logo/')) || name === 'public/logo' || name.startsWith('public/logo/')) return false;
  const parts = name.split('/');
  return !path.isAbsolute(name) && !name.includes('\\') && parts.every(part => part && !excludedParts.has(part) && !/^(\.env|\.dev\.vars)(\.|$)/.test(part) && !/\.(pem|key|p12|pfx|log|tmp|tsbuildinfo|m4a|rds|csv|har|bak|old|orig|swp|swo)$/i.test(part) && !part.endsWith('~')) && (files.includes(name) || roots.includes(parts[0])) && !name.startsWith('docs/history/');
}
