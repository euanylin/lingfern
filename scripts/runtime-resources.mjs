import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { unzipSync } from 'fflate';
import { graphemePrefix } from '../src/shared/graphemes.ts';
import { publicAssetMaxBytes } from './release-paths.ts';
import { resourceCatalogueSchema, catalogueMaxBytes, cataloguePath } from '../src/shared/resourceCatalogue.ts';

const sha = bytes => createHash('sha256').update(bytes).digest('hex');

// Derive previews from verified ZIPs because independently generated identifiers can repeat or
// truncate words.
function labelSourcePack(pack, bytes) {
 const name = pack.skill === 'reading' ? 'corpus.json' : 'spoken.json';
 const files = unzipSync(bytes, { filter: file => file.name === name && file.originalSize <= pack.metadataBytes });
 if (!files[name]) throw Error('SOURCE_METADATA: ' + pack.id);
 const { records } = JSON.parse(new TextDecoder().decode(files[name]));
 const count = records.reduce((sum, record) => sum + (pack.skill === 'reading' ? record.passages : record.clips).length, 0);
 if (records.length !== pack.roots || count !== (pack.passages ?? pack.clips)) throw Error('SOURCE_COUNTS: ' + pack.id);
 const titles = [...new Set(records.map(record => record.title.trim()
  .replace(/(?: - Wikibooks, open books for an open world| - Wikinews, the free news source| – Travel guide at Wikivoyage)$/u, '')))];
 const preview = titles.slice(0, 2).join(' / ') + (titles.length > 2 ? ' / …' : '');
 for (const [locale, label] of Object.entries(pack.title)) {
  const prefix = label.split(' · ', 2).join(' · ') + ' · ';
  const limit = 200 - prefix.length;
  pack.title[locale] = prefix + (preview.length > limit
   ? graphemePrefix(preview, limit - 1).replace(/\s+\S*$/u, '') + '…'
   : preview);
 }
}
export async function runtimeResources({ publicRoot = 'public', catalogueRoot = 'content', check = false } = {}) {
 const load = async name => JSON.parse(await readFile(join(catalogueRoot, name), 'utf8'));
 const catalogue = { version: 1, offline: await load('offline-resources.json'), sources: await load('source-packs.json'), downloads: await load('resource-packs.json') };
 resourceCatalogueSchema.parse(catalogue);
 const files = [...catalogue.offline.groups.flatMap(group => group.files), ...catalogue.sources.packs, ...catalogue.downloads.packs];
 for (const file of files) {
  const bytes = await readFile(join(publicRoot, file.path.slice(1)));
  if (bytes.length !== file.bytes || sha(bytes) !== file.sha256) throw Error('RESOURCE_ASSET_CHANGED: ' + file.path);
  if ('skill' in file) labelSourcePack(file, bytes);
 }
 resourceCatalogueSchema.parse(catalogue);
 const text = JSON.stringify(catalogue, null, 2) + '\n';
 if (Buffer.byteLength(text) > catalogueMaxBytes) throw Error('RESOURCE_CATALOGUE_LIMIT');
 // The portable build omits the private source preparation pass.
 const sourcePaths = new Set(catalogue.sources.packs.map(pack => pack.path));
 const downloadPaths = new Set(catalogue.downloads.packs.map(pack => pack.path));
 // Fixture generation overlays its own packs on a copy of the published assets.
 if (check) {
  const retained = await load('retained-resource-packs.json').catch(error => {
   if (error.code === 'ENOENT') return { packs: [] };
   throw error;
  });
  for (const pack of retained.packs) downloadPaths.add(pack.path);
 }
 let count = 0;
 const walk = async (path, prefix = '') => {
  for (const entry of await readdir(path, { withFileTypes: true })) {
   const pathname = join(path, entry.name);
   const asset = prefix + '/' + entry.name;
   if (entry.isDirectory()) await walk(pathname, asset);
   else if (entry.isFile()) {
    if (/\.zip$/i.test(entry.name)) {
     if (asset.startsWith('/source-packs/') && !sourcePaths.has(asset)) throw Error('UNLISTED_SOURCE_ASSET: ' + pathname);
     if (check && asset.startsWith('/packs/') && !downloadPaths.has(asset)) throw Error('UNLISTED_DOWNLOAD_ASSET: ' + pathname);
    }
    count++;
    if ((await stat(pathname)).size > publicAssetMaxBytes) throw Error('RESOURCE_STATIC_ASSET_LIMIT: ' + pathname);
   } else throw Error('RESOURCE_STATIC_ASSET_TYPE: ' + pathname);
  }
 };
 await walk(publicRoot);
 const output = join(publicRoot, cataloguePath.slice(1));
 const previous = await readFile(output, 'utf8').catch(error => { if (error.code === 'ENOENT') return undefined; throw error; });
 if (count + (previous === undefined ? 1 : 0) > 20000) throw Error('RESOURCE_STATIC_ASSET_COUNT');
 if (check) {
  if (previous !== text) throw Error('RESOURCE_CATALOGUE_STALE');
 } else {
  await mkdir(join(publicRoot, 'resources'), { recursive: true });
  await writeFile(output, text);
 }
 return { catalogue, path: output, bytes: Buffer.byteLength(text), sha256: sha(text), assets: files.length, publicFiles: count + (previous === undefined ? 1 : 0) };
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
 const result = await runtimeResources({ publicRoot: process.env.LINGFERN_RESOURCE_PUBLIC_ROOT ?? 'public', catalogueRoot: process.env.LINGFERN_RESOURCE_CATALOGUE_ROOT ?? 'content', check: process.argv.includes('--check') });
 delete result.catalogue;
 console.log(JSON.stringify(result));
}
