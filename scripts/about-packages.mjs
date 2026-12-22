import assert from 'node:assert/strict';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import credits from '../content/about-credits.json' with { type: 'json' };

// Vite emits local maps for the application, browser workers and service worker.
// Use the server entry from Wrangler for a separate in-memory dependency trace.
async function packageDirectories() {
  const directories = new Set();
  function collect(source) {
    const start = source.indexOf('node_modules/');
    if (start < 0) return;
    const path = source.slice(start);
    const end = path.lastIndexOf('node_modules/') + 'node_modules/'.length;
    const name = path.slice(end).match(/^(?:@[^/]+\/)?[^/]+/)[0];
    directories.add(path.slice(0, end) + name);
  }
  const assets = 'dist/assets';
  const maps = (await readdir(assets)).filter(file => file.endsWith('.js.map')).map(file => join(assets, file));
  assert(maps.length, 'Build Lingfern before checking About credits.');
  for (const map of [...maps, 'dist/sw.js.map']) {
    const { sources } = JSON.parse(await readFile(map, 'utf8'));
    for (const source of sources) collect(source);
  }
  const { build } = createRequire(import.meta.resolve('wrangler'))('esbuild');
  const { main } = JSON.parse(await readFile('wrangler.jsonc', 'utf8'));
  const { metafile } = await build({
    entryPoints: [main], bundle: true, write: false, metafile: true, platform: 'browser', format: 'esm',
    conditions: ['worker', 'workerd'], external: ['node:*', 'cloudflare:*'], loader: { '.sql': 'text' },
  });
  for (const output of Object.values(metafile.outputs)) {
    for (const [source, input] of Object.entries(output.inputs)) if (input.bytesInOutput) collect(source);
  }
  return directories;
}

function repository(pkg) {
  const raw = pkg.repository?.url ?? pkg.repository ?? pkg.homepage;
  const url = raw.replace(/^git\+|^github:/, '').replace(/^git:\/\//, 'https://')
    .replace(/^git@github.com:/, 'https://github.com/').replace(/\.git$/, '');
  const source = url.includes('://') ? url : 'https://github.com/' + url;
  assert(/^https:\/\/[\w.-]+\/[\w./-]+$/.test(source), pkg.name);
  return source;
}

const output = 'content/about-packages.json';
const direct = new Set(credits.software.flatMap(project => project.packages));
const indirect = new Map();
const seen = new Set();
for (const directory of [...await packageDirectories()].sort()) {
  const pkg = JSON.parse(await readFile(join(directory, 'package.json'), 'utf8'));
  const { name, version } = pkg;
  seen.add(name);
  if (direct.has(name)) continue;
  const folder = 'licenses/' + name.replace('/', '__') + '@' + version;
  const files = await readdir(join('public', folder));
  const file = files.find(f => /^(licen[cs]e|copying)(?:\.[a-z]+)?$/i.test(f)) ?? files.find(f => /^(notice|readme)(\.|$)/i.test(f));
  assert(file, 'Missing local licence for ' + name);
  const notice = '/' + folder + '/' + file;
  let license = pkg.license;
  if (!license && name === 'khroma' && (await readFile('public' + notice, 'utf8')).startsWith('The MIT License (MIT)')) license = 'MIT';
  assert(typeof license === 'string', name);
  const url = repository(pkg);
  // A package can ship in multiple copies. Preserve every distinct notice.
  const item = indirect.get(name) ?? { name, url, notices: [] };
  assert.equal(item.url.toLowerCase(), url.toLowerCase(), 'Review differing sources for ' + name);
  if (!item.notices.some(entry => entry.notice === notice)) item.notices.push({ license, notice });
  indirect.set(name, item);
}
// @tiptap/pm only re-exports ProseMirror. The emitted sources are its targets.
for (const name of direct) {
  assert(seen.has(name) || name === '@tiptap/pm' && seen.has('prosemirror-model'), 'Review unused direct dependency ' + name);
}
const items = [...indirect.values()].sort((a, b) => a.name.localeCompare(b.name, 'en'));
const text = '[\n' + items.map(item => '  ' + JSON.stringify(item)).join(',\n') + '\n]\n';
if (process.argv.includes('--write')) await writeFile(output, text);
else assert(await readFile(output, 'utf8') === text, 'About packages changed. Run node scripts/about-packages.mjs --write, review and rebuild.');
console.log('About verified ' + seen.size + ' runtime packages, including ' + items.length + ' indirect packages.');
