import { readFile, readdir, mkdir, copyFile, writeFile } from 'node:fs/promises';
import { lessonCatalogues } from './lesson-credits.ts';
import path from 'node:path';

const credits = JSON.parse(await readFile('content/about-credits.json', 'utf8'));
const audioSources = JSON.parse(await readFile('content/audio-sources.json', 'utf8'));
const lock = JSON.parse(await readFile('package-lock.json', 'utf8'));
await mkdir('public/licenses/lingfern', { recursive: true });
for (const file of ['LICENSE', 'NOTICE', 'BRAND.md', 'LICENSES/CC-BY-4.0.txt']) await copyFile(file, path.join('public/licenses/lingfern', path.basename(file)));
const researchPack = 'licenses/applied-linguistics-research-skill-pack/README.md';
await mkdir(path.dirname('public/' + researchPack), { recursive: true });
await copyFile('src/app/writing/research-pack/README.md', 'public/' + researchPack);
const notices = ['# Installed dependency notices', '', 'Generated from the lockfile and packages actually installed on this machine. Platform-specific optional packages not installed are omitted. Original terms remain authoritative. Project content and logos have separate release terms.', ''];
const development = ['# Development dependency notices', '', 'Build/test tools are not shipped in the frontend except selected Workbox components, which also appear in the runtime notices. Entries without bundled license text are explicitly marked for upstream review before redistribution of those tools.', ''];
for (const [directory, entry] of Object.entries(lock.packages).sort()) {
  if (!directory) continue;
  let pkg;
  try { pkg = JSON.parse(await readFile(path.join(directory, 'package.json'), 'utf8')); }
  catch (error) { if (error.code === 'ENOENT' && entry.optional) continue; throw error; }
  const id = `${pkg.name.replaceAll('/', '__')}@${pkg.version}`;
  const files = (await readdir(directory)).filter(name => /^(licen[sc]e|notice|copying)([.-]|$)/i.test(name));
  if (entry.dev) {
    development.push(`## ${pkg.name} ${pkg.version}`, '', `Declared license: ${pkg.license ?? entry.license ?? 'Unknown'}. Source: ${typeof pkg.repository === 'string' ? pkg.repository : pkg.repository?.url ?? pkg.homepage ?? entry.resolved}`, '');
    if (!files.length && pkg.name === 'wrangler') {
      const source = `https://github.com/cloudflare/workers-sdk/blob/wrangler%40${pkg.version}`;
      development.push(`The installed package omits its license files. The tagged release includes [MIT](${source}/LICENSE-MIT) and [Apache-2.0](${source}/LICENSE-APACHE).`, '');
    } else if (!files.length) development.push('License text not included in this installed package; upstream review pending. Package metadata is not the full license.', '');
    for (const name of files) development.push(`### ${name}`, '', await readFile(path.join(directory, name), 'utf8'), '');
    if (!pkg.name.startsWith('workbox-') || pkg.name === 'workbox-build') continue;
  }
  // PDF.js uses browser canvas and does not distribute its optional Node native binaries.
  if (entry.optional && pkg.name.startsWith('@napi-rs/canvas-')) continue;
  if (!files.length && ['isarray@1.0.0', 'react-remove-scroll-bar@2.3.8'].includes(id)) files.push('README.md');
  if (pkg.name === '@docx-editor.dev/core' || pkg.name === '@docx-editor.dev/react') {
    files.push('THIRD_PARTY_NOTICES.md', ...(await readdir(path.join(directory, 'licenses'))).map(name => 'licenses/' + name));
  }
  if (pkg.name === '@hpcc-js/wasm-graphviz') files.push('THIRD-PARTY-NOTICES.txt');
  const target = path.join('public', 'licenses', id);
  let source = typeof pkg.repository === 'string' ? pkg.repository : pkg.repository?.url ?? pkg.homepage ?? entry.resolved;
  if (!files.length && id === '@nodable__entities@3.1.0') {
    // This release omits its MIT licence from the npm tarball.
    source = 'https://github.com/nodable/val-parsers/tree/ac48e7ea591da372be023a481875c747535812b3';
    await readFile(path.join(target, 'LICENSE'));
    files.push('LICENSE');
  } else {
    if (!files.length) throw new Error(`Review missing runtime license files: ${pkg.name}`);
    for (const name of files) {
      const destination = path.join(target, name);
      await mkdir(path.dirname(destination), { recursive: true });
      await copyFile(path.join(directory, name), destination);
    }
  }
  if (id === 'react-remove-scroll-bar@2.3.8') {
    // The tarball declares MIT in its README and lists its author only in package.json.
    const terms = await readFile('node_modules/react-remove-scroll/LICENSE', 'utf8');
    const start = terms.indexOf('Permission is hereby granted');
    if (pkg.license !== 'MIT' || start < 0) throw new Error('Review react-remove-scroll-bar terms');
    await writeFile(path.join(target, 'NOTICE'), `react-remove-scroll-bar ${pkg.version} — ${pkg.author}\nMIT License\n\n${terms.slice(start)}`);
    files.push('NOTICE');
  }
  notices.push(`## ${pkg.name} ${pkg.version}`, '', `Scope: ${entry.dev ? 'installed Workbox component; selected modules are bundled in the browser' : 'runtime'}. License: ${pkg.license ?? entry.license ?? 'See original files'}.`, '', `Source: ${source}`, '', ...files.map(name => `- [${name}](licenses/${id}/${name})`), '');
}
// Includes bundled components without a separate lockfile entry, such as the MCP validator.
const adapted = [...credits.software.filter(project => project.notice), ...credits.embedded, ...credits.syntax];
for (const project of adapted) await readFile(path.join('public', project.notice));
notices.push('## Vendored and adapted components', '', ...adapted
  .map(({ name, url, license, role, notice }) => `- [${name}](${url}) — ${license}. ${role} [Source and licence notes](${notice.slice(1)}).`), '',
  'Artwork and trademark rights are separate. Parser package notes identify the exact model and source versions. Lingfern replaces build-machine paths in the Charniak and ONNX Runtime WebAssembly diagnostics with relative paths. ONNX Runtime ships its original [MIT licence](licenses/onnxruntime-web@1.31.1/LICENSE) and third-party notices. The Charniak pack retains its [Apache-2.0 licence](resources/tree-constituency-v1/LICENSE.txt), original NOTICE and [libc++abi licence](resources/tree-constituency-v1/LICENSE-libcxxabi.txt). The adapted tokenizer retains its [NLTK attribution](licenses/nltk-treebank/AUTHORS.md).', '',
  'The movement editor’s drop interaction references [Hierplane](https://github.com/allenai/hierplane) (Apache-2.0). The MIT tidy-layout port credits A.J. van der Ploeg’s [Java algorithm](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8), whose source header declares it public domain. Lingfern’s phrase-head heuristics use category labels described in the [Penn Treebank II bracketing guidelines](https://languagelog.ldc.upenn.edu/myl/PennTreebank1995.pdf).', '');
notices.push('## Dictionaries', '', '[Open English WordNet 2025](dictionary/oewn-2025/README.md): [CC BY 4.0](dictionary/oewn-2025/LICENSE.md), with the inherited [Princeton WordNet licence](dictionary/oewn-2025/WNDB_License.txt). Lingfern also derives lexical data for syntax and morphology from this edition.', '',
  'The [English usage dictionary](grammar/README.md) contains original explanations and examples by Lingfern contributors under [CC BY 4.0](licenses/lingfern/CC-BY-4.0.txt). The references listed in the guide retain their own terms.', '',
  '## Writing', '', 'Lingfern modifies the bundled @docx-editor.dev/core 2.43.0 to reuse unchanged lines and page layouts during editing and zoom, resolve localized font names, and check document fonts for substitution notices.', '',
  `Writing adapts guidance from the [Applied Linguistics Research Skill Pack](${researchPack}). The source material retains its own terms.`, '');
notices.push('## Reading and listening sources', '', 'Individual author/source/edition and adaptation credits are retained with materials and in each downloaded source package. This index does not clear excluded or held material or replace source-specific territorial limits.', '', ...credits.corpora.map(source => `- [${source.name}](${source.url}): ${source.terms}.`), '', 'Retained edition and processing notices: [open reading](corpus/open-reading-NOTICE.md), [reading expansion](corpus/reading-expansion-NOTICE.md), [LibriSpeech](corpus/librispeech-NOTICE.md), [Project Gutenberg](corpus/gutenberg-license.txt), [VOA](corpus/VOA-LICENSE.txt).', '');
notices.push('## Lesson word and speech recordings', '', 'The A1 single words and the examples in the English IPA word list use [Dvortygirl](https://commons.wikimedia.org/wiki/User:Dvortygirl) / Wikimedia Commons recordings, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Per-file credits: [word-recording sources](ipa/SOURCES.json).', '', ...lessonCatalogues.map(item => `- [${item.label}](${item.path.slice(1)}) — ${item.count} clips`), '', ...audioSources.map(source => `- [${source.title}](${source.source}) — ${source.author}. [${source.license}](${source.licenseUrl}). ${source.changes}`), '');
notices.push('## IPA chart classification', '', `${credits.ipaClassification.copyright} [Source and reuse terms](${credits.ipaClassification.url}). ${credits.ipaClassification.changes} [Local licence](ipa/CC-BY-SA-4.0.txt). Accessed 2026-10-18. Layout reference: https://www.ipachart.com/ ; no site code, fonts, artwork or recordings copied from that site.`, '');
notices.push('## Tree PDF font', '', 'Fern Tree Bold is a renamed subset of [DejaVu Sans Bold 2.37](https://dejavu-fonts.github.io/). [Copyright and licence](licenses/fern-tree/LICENSE).', '');
notices.push('## Tree LaTeX fonts', '', 'Fern Tree export fonts are renamed subsets of [Noto Sans Arabic, Devanagari, Hebrew, Tamil and Thai](https://github.com/google/fonts/tree/main/ofl), [Noto Sans CJK SC](https://github.com/notofonts/noto-cjk/tree/main/Sans) and [Plangothic P1 and P2](https://github.com/Fitzgerald-Porthmouth-Koenigsegg/Plangothic_Project/releases/tag/V2.9.5795). [Copyright and SIL Open Font License 1.1](licenses/fern-tree-latex/OFL.txt).', '');
notices.push('## IPA chart font', '', 'Fern Phonetic is a renamed WOFF2 subset of [Andika 7.000](https://software.sil.org/andika/download/) Regular and SemiBold. Copyright © 2004–2025 SIL Global. Distributed under the [SIL Open Font License 1.1](licenses/fern-phonetic/OFL.txt).', '');
notices.push('## IPA sound recordings', '', 'Each additional sound demonstration and example retains its source licence. See the [recording guide](ipa/README.md) and [language recordings and conversion credits](ipa/LANGUAGE_SOURCES.json).', '', 'Individual Wikimedia Commons credits, source links, original hashes, conversions and CC BY-SA 3.0 / CC BY-SA 4.0 / CC0 / public-domain status: [IPA phoneme sources](ipa/PHONEME_SOURCES.json). Each recording retains its own source licence.', '');
notices.push('## Daily quotations', '', 'English Wikiquote is the sole quotation source. Page/revision links retain attribution; Wikiquote editorial arrangement remains CC BY-SA 4.0. Underlying quotations retain their separate rights. Scope, changes and source-work checks: [daily quote notices](daily-quotes/README.md).', '');
await writeFile('public/THIRD_PARTY_NOTICES.md', notices.join('\n'));
await writeFile('Dependency_Notices.md', development.join('\n'));
console.log('Generated actual installed dependency notices and retained original license/NOTICE files.');
