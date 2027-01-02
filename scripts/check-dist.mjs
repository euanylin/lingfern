import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { unpackZip } from '../src/data/zip.ts';
import { hasBuildPath } from './build-paths.mjs';
import { publicAssetMaxBytes } from './release-paths.ts';
import { buildManifest } from './deploy-verified.mjs';
import { isBuildAsset } from '../src/workerAssetHistory.ts';
import { startupAssets } from '../src/workerShell.ts';

// Inspect the payload as well as the container. Report only the public asset.
export function checkBuildPaths(name, bytes, depth = 0) {
  assert(depth <= 3, 'Unexpected archive nesting: ' + name);
  assert(!hasBuildPath(bytes), 'Local build path: ' + name);
  const limit = 64 * 1024 * 1024;
  if (bytes[0] === 31 && bytes[1] === 139 && bytes[2] === 8) {
    checkBuildPaths(name, gunzipSync(bytes, { maxOutputLength: limit }), depth + 1);
  } else if (bytes.length >= 4 && bytes.readUInt32LE(0) === 0x04034b50) {
    const entries = unpackZip(bytes, { maxCompressed: limit, maxExpanded: limit, maxFiles: 20000, allowName: () => true, error: 'BUILD' });
    for (const data of Object.values(entries)) checkBuildPaths(name, Buffer.from(data.buffer, data.byteOffset, data.length), depth + 1);
  }
}

export async function checkDist(directory = 'dist', source = 'public') {
  const files = await buildManifest(directory);
  const scripts = files.filter(file => /^assets\/.*\.m?js$/.test(file.path));
  for (const { path, bytes } of scripts) {
    assert(bytes <= 500_000, 'Oversized JavaScript asset: ' + path + ' (' + bytes + ' bytes)');
  }
  const byPath = new Map(files.map(file => [file.path, file]));
  for (const name of ['index.html', '404.html', 'sw.js', 'manifest.webmanifest', 'appearance.js']) {
    assert(byPath.get(name)?.bytes > 0, 'Missing or empty build entry: ' + name);
  }
  // _headers is a control file and is intentionally outside the public manifest.
  for (const name of ['_headers', 'appearance.js']) {
    const bytes = await readFile(join(directory, name));
    assert(bytes.length && bytes.length <= publicAssetMaxBytes && bytes.equals(await readFile(join(source, name))), 'Stale or invalid build copy: ' + name);
  }
  const entry = await readFile(join(directory, 'sw.js'), 'utf8');
  const imports = entry.trim().match(/^importScripts\("(\/assets\/sw-precache-[a-f0-9]{64}\.js)","(\/assets\/sw-runtime-[a-f0-9]{64}\.js)"\);$/);
  assert(imports, 'Missing versioned Service Worker imports');
  for (const path of imports.slice(1)) {
    const file = byPath.get(path.slice(1));
    assert(file?.bytes && path.endsWith(file.sha256 + '.js'), 'Missing or mismatched Service Worker file: ' + path);
  }
  const manifest = await readFile(join(directory, imports[1].slice(1)), 'utf8');
  const assignment = manifest.trim().match(/^self\.lingfernPrecache=(\[.*\]);$/s);
  assert(assignment, 'Missing Service Worker precache manifest');
  const entries = JSON.parse(assignment[1]);
  assert.equal(entries.find(item => item.url === 'index.html')?.revision, byPath.get('index.html').sha256,
    'Service Worker shell does not match index.html');
  const cached = new Map(entries.map(item => [item.url, item.revision]));
  assert.equal(cached.size, entries.length, 'Duplicate precache URL');
  for (const { path } of files) {
    const bytes = await readFile(join(directory, path));
    checkBuildPaths(path, bytes);
    if (!cached.has(path) || path === 'index.html' || path.startsWith('assets/')) continue;
    // Workbox uses the file's MD5 as a cache key. Text notices also carry a content-type suffix.
    const revision = createHash('md5').update(bytes).digest('hex');
    assert.equal(cached.get(path), path.startsWith('licenses/') || path.endsWith('.md') ? revision + '-text-plain' : revision,
      'Mismatched precache revision: ' + path);
  }
  const startup = startupAssets(await readFile(join(directory, 'index.html'), 'utf8'), '');
  for (const path of startup) assert(cached.has(path.slice(1)), 'Missing startup asset: ' + path);
  const notices = entries.find(item => item.notices)?.notices;
  if (notices) {
    const path = 'assets/notices-' + notices.sha256 + '.json';
    const file = byPath.get(path);
    assert(file && file.sha256 === notices.sha256 && file.bytes === notices.bytes, 'Mismatched offline notices');
    const texts = JSON.parse(await readFile(join(directory, path), 'utf8'));
    for (const { url, revision } of entries) {
      if (!url.startsWith('licenses/') || !Object.hasOwn(texts, revision)) continue;
      assert.equal(createHash('sha256').update(texts[revision]).digest('hex'), byPath.get(url)?.sha256, 'Changed notice: ' + url);
    }
  }
  for (const { url, refs, integrity } of entries) {
    const file = byPath.get(url);
    assert(file, 'Missing precache asset: ' + url);
    assert(file.bytes, 'Empty precache asset: ' + url);
    if (!refs && !integrity && !startup.has('/' + url) && url !== 'appearance.js' && !isBuildAsset('/' + url)) continue;
    assert(integrity === 'sha256-' + Buffer.from(file.sha256, 'hex').toString('base64'), 'Invalid chunk integrity: ' + url);
    if (!refs) continue;
    assert(Array.isArray(refs) && refs.every(index => Number.isInteger(index) && entries[index]?.url.startsWith('assets/')),
      'Invalid chunk references: ' + url);
  }
  // The two importScripts entries are installed with the worker itself.
  for (const { path } of scripts) {
    if (!imports.slice(1).includes('/' + path)) assert(cached.has(path), 'Uncached JavaScript asset: ' + path);
  }
  return { files: files.length, bytes: files.reduce((sum, file) => sum + file.bytes, 0) };
}

if (import.meta.main) {
  const { files, bytes } = await checkDist();
  console.log(`Verified ${files} public assets (${bytes} bytes), build entries and Service Worker imports.`);
}
