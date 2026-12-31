import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

export const sha = value => createHash('sha256').update(value).digest('hex');

export async function createReadingServer() {
  const { createServer } = await import('vite');
  return createServer({
    configFile: false, appType: 'custom',
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, hmr: false, ws: false },
  });
}

export async function readFrozenSources(base, expectedManifestSha256) {
  const manifestBytes = await readFile(resolve(base, 'manifest.json'));
  if (sha(manifestBytes) !== expectedManifestSha256) throw Error('OPEN_READING_SOURCE_MANIFEST');
  const manifest = JSON.parse(manifestBytes), data = new Map();
  for (const [path, info] of Object.entries(manifest)) {
    if (!/^(?:raw|acquisition)\/[a-zA-Z0-9_.-]+$|^[a-z-]+\.(?:json|jsonl)$/.test(path)) throw Error('OPEN_READING_PATH');
    const bytes = await readFile(resolve(base, path));
    if (bytes.length !== info.bytes || sha(bytes) !== info.sha256) throw Error('OPEN_READING_SOURCE_HASH');
    data.set(path, bytes);
  }
  return data;
}

// A supplementary character occupies two UTF-16 units and one code point.
function codePoints(text) {
  return text.length - (text.match(/[\u{10000}-\u{10ffff}]/gu)?.length ?? 0);
}

function paragraphAt(canonical, index) {
  if (!Number.isSafeInteger(index) || index < 0) return;
  let start = 0;
  for (let i = 0; i < index; i++) {
    const end = canonical.indexOf('\n\n', start);
    if (end < 0) return;
    start = end + 2;
  }
  const boundary = canonical.indexOf('\n\n', start);
  const end = boundary < 0 ? canonical.length : boundary;
  if (end > start) return { start, end };
}

export function paragraphOffsets(canonical, row) {
  const paragraph = paragraphAt(canonical, row.paragraphIndex);
  if (!paragraph) throw Error('OPEN_READING_PARAGRAPH');
  const { start, end } = paragraph;
  const text = canonical.slice(start, end);
  if (text !== row.text || codePoints(canonical.slice(0, start)) !== row.start
    || row.start + codePoints(text) !== row.end || sha(text) !== row.textSha256
    || text.trim().split(/\s+/).length !== row.wordCount || row.wordCount < 120 || row.wordCount > 700)
    throw Error('OPEN_READING_PARAGRAPH');
  return { sourceStart: start, sourceEnd: end };
}

// A reviewed beginner excerpt may span several complete paragraphs.
export function beginnerOffsets(canonical, scope) {
  const { sourceProvenance: source, startingPoints, wordCount } = scope;
  const paragraph = paragraphAt(canonical, source.paragraphIndex);
  const { sourceStart, sourceEnd } = source;
  if (!paragraph || paragraph.start !== sourceStart || !Number.isSafeInteger(sourceEnd)
    || sourceEnd < paragraph.end || sourceEnd > canonical.length
    || sourceEnd < canonical.length && !canonical.startsWith('\n\n', sourceEnd))
    throw Error('OPEN_READING_BEGINNER_SCOPE');
  const text = canonical.slice(sourceStart, sourceEnd);
  if (codePoints(canonical.slice(0, sourceStart)) !== source.codePointStart
    || source.codePointStart + codePoints(text) !== source.codePointEnd
    || !/[.!?]$/.test(text) || sha(text) !== source.textSha256 || text.trim().split(/\s+/).length !== wordCount
    || !Array.isArray(startingPoints) || !startingPoints.length || new Set(startingPoints).size !== startingPoints.length
    || startingPoints.some(point => !['A1', 'A2'].includes(point) || wordCount > (point === 'A1' ? 120 : 160))
    || /https?:\/\/|Click play|<|>/.test(text)) throw Error('OPEN_READING_BEGINNER_SCOPE');
  return text;
}
