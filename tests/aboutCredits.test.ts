import { expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import credits from '../content/about-credits.json';
import packages from '../content/about-packages.json';
import pkg from '../package.json';
import packs from '../content/source-packs.json';
import teaching from '../content/corpus/teaching-source-packs.json';
import audio from '../content/audio-sources.json';
import { lessonCatalogues, lessonFiles } from '../scripts/lesson-credits';
import { aboutCopy } from '../src/app/aboutCopy';
import { ipaLanguages } from '../src/app/useIpaPreferences';
import { localTreeLanguages, treeAnalyzers } from '../src/data/treeAnalyzers';
import { treeViews } from '../src/shared/tree-diagram';
import { localeSchema } from '../src/shared/locale';
import { seoCopy } from '../src/locales/seo';

it('keeps About, the Library guides and search previews in step with the available analysers and IPA inventories', () => {
  const count = localTreeLanguages.filter(language => treeAnalyzers(language).morphology).length;
  expect(aboutCopy.references).toContain(`in ${count} languages`);
  expect(aboutCopy.references).toContain(`across ${ipaLanguages.length} languages`);
  expect(treeViews).toHaveLength(7);
  expect(aboutCopy.references).toContain('seven tree formats');
  for (const locale of localeSchema.options) {
    const guide = locale === 'en' ? 'README.md' : `docs/README.${locale === 'zh-Hans' ? 'zh-CN' : locale}.md`;
    const lines = readFileSync(guide, 'utf8').split('\n');
    expect(lines.find(line => line.includes('](https://lingfern.com/library/trees)')), guide).toContain(String(count));
    expect(lines.find(line => line.includes('](https://lingfern.com/library/ipa)')), guide).toContain(String(ipaLanguages.length));
    expect(seoCopy[locale].descriptions.trees, locale).toContain(String(count));
    expect(seoCopy[locale].descriptions.ipa, locale).toContain(String(ipaLanguages.length));
  }
});

it('preserves the project licences, attribution and separate artwork terms verbatim', () => {
  for (const [source, published] of [['LICENSE', 'LICENSE'], ['NOTICE', 'NOTICE'], ['BRAND.md', 'BRAND.md'], ['LICENSES/CC-BY-4.0.txt', 'CC-BY-4.0.txt']]) {
    expect(readFileSync(`public/licenses/lingfern/${published}`, 'utf8')).toBe(readFileSync(source, 'utf8'));
  }
});

it('keeps the usage guide, pronunciation guide and adapted Writing pack in the notices', () => {
  const notices = readFileSync('public/THIRD_PARTY_NOTICES.md', 'utf8');
  const research = 'licenses/applied-linguistics-research-skill-pack/README.md';
  expect(readFileSync('public/' + research, 'utf8')).toBe(readFileSync('src/app/writing/research-pack/README.md', 'utf8'));
  for (const path of ['grammar/README.md', 'ipa/README.md', research]) expect(notices).toContain(`](${path})`);
  const { entries } = JSON.parse(readFileSync('public/grammar/entries.json', 'utf8'));
  expect(readFileSync('public/grammar/README.md', 'utf8')).toContain(`${entries.length} 条原创词条`);
});

it('credits every direct installed package with its actual declared licence', () => {
  const projects = [...credits.software, ...credits.development];
  const represented = projects.flatMap(project => project.packages);
  expect(represented.sort()).toEqual([...Object.keys(pkg.dependencies), ...Object.keys(pkg.devDependencies)].sort());
  for (const project of projects) for (const name of project.packages) {
    const installed = JSON.parse(readFileSync(`node_modules/${name}/package.json`, 'utf8'));
    expect(project.license, name).toBe(installed.license);
    const repository = typeof installed.repository === 'string' ? installed.repository : installed.repository.url;
    const repo = repository.replace(/^git\+/, '').replace(/^github:/, '').replace(/\.git$/, '');
    expect(project.url.toLowerCase(), name).toBe((repo.includes('://') ? repo.replace(/^git:\/\//, 'https://') : `https://github.com/${repo}`).toLowerCase());
    expect(project.role, name).toBeTruthy();
  }
  expect(existsSync('public/licenses/octicons/LICENSE')).toBe(true);
  const validator = credits.embedded.find(project => project.name === '@cfworker/json-schema');
  expect(validator?.notice).toBe('/licenses/@cfworker__json-schema@4.1.1/LICENSE.md');
  expect(readFileSync('public/THIRD_PARTY_NOTICES.md', 'utf8')).toContain(validator!.notice!.slice(1));
});

it('credits embedded components and keeps indirect dependencies separate from installed but unused packages', () => {
  const notices = readFileSync('public/THIRD_PARTY_NOTICES.md', 'utf8');
  for (const project of credits.embedded) {
    expect(notices).toContain(`[${project.name}](${project.url}) — ${project.license}`);
    expect(existsSync('public' + project.notice), project.name).toBe(true);
  }
  const names = packages.map(project => project.name);
  expect(new Set(names).size).toBe(names.length);
  expect(names).toEqual(expect.arrayContaining(['prosemirror-model', 'workbox-core', '@modelcontextprotocol/core', 'cytoscape']));
  expect(names).not.toContain('elkjs');
  for (const { name, url, notices: documents } of packages) {
    expect(pkg.dependencies).not.toHaveProperty([name]);
    expect(url).toMatch(/^https:\/\//);
    expect(documents.length).toBeGreaterThan(0);
    for (const { notice } of documents) {
      expect(existsSync('public' + notice), name).toBe(true);
      expect(notices, name).toContain(`](${notice.slice(1)})`);
    }
  }
});

it('keeps each shipped syntax dependency or adaptation linked to its original notices', () => {
  const notices = readFileSync('public/THIRD_PARTY_NOTICES.md', 'utf8');
  const byName = new Map(credits.syntax.map(project => [project.name, project]));
  expect(byName.size).toBe(credits.syntax.length);
  expect(byName.get('Attach-Juxtapose (AJ-BERT)')?.license).toBe('BSD-2-Clause');
  expect(byName.get('BERT large uncased')?.license).toBe('Apache-2.0');
  expect(byName.get('NLTK Treebank tokenizer')?.role).toContain('AJ-BERT');
  for (const key of ['UDPipe', 'udpipe-wasm', 'BNOSAC English UD model', 'BLLIP Parser', 'Charniak Emscripten port', 'Stanza', 'Hol-CCG', 'Tokenizers.js', 'NLTK Treebank tokenizer', 'ONNX Runtime Web', 'non-layered-tidy-tree-layout', 'Emscripten', 'musl', 'LLVM libc++ and libc++abi']) expect(byName.has(key), key).toBe(true);
  for (const item of credits.syntax) {
    expect(item.role, item.name).toBeTruthy();
    expect(notices).toContain(`[${item.name}](${item.url}) — ${item.license}`);
    expect(existsSync(`public${item.notice}`), item.name).toBe(true);
  }
  const tidy = byName.get('non-layered-tidy-tree-layout')!;
  expect(readFileSync(`public${tidy.notice}`, 'utf8')).toContain('Copyright (c) 2019 Michael Wong');
});

it('links the language detector and tree export fonts to their bundled licences', () => {
  const notices = readFileSync('public/THIRD_PARTY_NOTICES.md', 'utf8');
  const detector = credits.software.find(project => project.packages.includes('eld'))!;
  const { version } = JSON.parse(readFileSync('node_modules/eld/package.json', 'utf8'));
  const licence = `/licenses/eld@${version}/LICENSE`;
  expect(detector.notice).toBe(licence);
  expect(readFileSync('public' + licence, 'utf8')).toBe(readFileSync('node_modules/eld/LICENSE', 'utf8'));
  expect(notices).toContain(`[${detector.name}](${detector.url}) — ${detector.license}`);
  expect(notices).toContain('[DejaVu Sans Bold 2.37](https://dejavu-fonts.github.io/)');
  expect(notices).toContain('](licenses/fern-tree/LICENSE)');
  expect(notices).toContain('](licenses/fern-tree-latex/OFL.txt)');
  const fonts = readFileSync('public/licenses/fern-tree-latex/OFL.txt', 'utf8');
  for (const face of ['Arabic', 'Devanagari', 'Hebrew', 'Tamil', 'Thai', 'CJK SC']) expect(fonts).toContain('Noto Sans ' + face);
  expect(fonts).toContain('Plangothic P1 and P2');
  expect(fonts).toContain('SIL OPEN FONT LICENSE');
});

it('credits every distributed corpus family without conflating recording and text terms', () => {
  const distributed = new Set([...packs.packs, ...teaching.packs].flatMap(pack => pack.sourceFamilies));
  expect(new Set(credits.corpora.flatMap(source => source.families))).toEqual(distributed);
  const notices = readFileSync('public/THIRD_PARTY_NOTICES.md', 'utf8');
  for (const source of credits.corpora) expect(notices).toContain(`[${source.name}](${source.url})`);
  for (const source of audio) {
    expect(source.license).toBeTruthy(); expect(source.licenseUrl).toBeTruthy(); expect(source.changes).toBeTruthy();
    expect(notices).toContain(source.author);
    expect(notices).toContain(source.source);
  }
  expect(notices).toContain('ipa/SOURCES.json');
  for (const item of lessonCatalogues) expect(notices).toContain(item.path.slice(1));
  expect(notices).toContain('ipa/LANGUAGE_SOURCES.json');
  expect(credits.corpora.find(source => source.name.startsWith('FLEURS'))!.terms).toContain('transcripts: CC BY-SA 4.0');
  expect(credits.corpora.find(source => source.name.startsWith('LibriSpeech'))!.terms).toContain('separate text rights');
  for (const link of notices.matchAll(/\]\(([^)]+)\)/g)) if (!/^https?:/.test(link[1])) expect(existsSync(`public/${link[1]}`), link[1]).toBe(true);
});

it('counts each lesson file once even when it shares an IPA source', () => {
  const files = readdirSync('public/audio', { recursive: true, encoding: 'utf8' }).filter(file => file.endsWith('.mp3'));
  expect([...lessonFiles].sort()).toEqual(files.map(file => '/audio/' + file).sort());
});
