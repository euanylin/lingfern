import type { TreeForm } from '../shared/tree-diagram';
import type { EnglishParser } from '../shared/tree';

function charniakRetryInput(source: string) {
  if (!/[“”‘’[\]{}]/u.test(source)) return source;
  return source.replace(/[“”]/gu, '"').replace(/[‘’]/gu, "'").replace(/[[\]{}]/gu, ' $& ').replace(/\s+/gu, ' ').trim();
}

export type Engine = { pack: Exclude<EnglishParser, 'rules'>; script: string; requires?: string; retryInput?: (source: string) => string };
export const ajPack = 'tree-aj-bert';
export type TreeEngineMode = 'standard' | 'aj' | 'light' | 'udpipe' | 'rules';
export type TreeEnginePreference = TreeEngineMode | 'auto';
export type TreeEngineIssue = 'missing' | 'unsupported' | 'repair' | 'pos' | 'failed' | 'rejected';
export type TreeEngineResult = { preferred: EnglishParser; actual: EnglishParser };
export type TreeEngineOptions = {
  mode: TreeEnginePreference | ((form: TreeForm) => TreeEnginePreference);
  report?: (issue?: TreeEngineIssue) => void;
};
const aj: Engine = { pack: ajPack, script: 'aj-bert-v1', requires: 'tree-parser' };
const charniak: Engine = { pack: 'tree-constituency', script: 'constituency-v1', retryInput: charniakRetryInput };
const engines: Record<'dependency' | 'constituency' | 'ccg', Engine[]> = {
  dependency: [
    { pack: 'tree-dependency', script: 'dependency-v1', requires: 'tree-parser' },
    { pack: 'tree-parser', script: 'worker-v1' },
  ],
  constituency: [
    { pack: 'tree-stanza', script: 'stanza-v1', requires: 'tree-parser' },
    charniak,
  ],
  ccg: [{ pack: 'tree-hol-ccg', script: 'hol-ccg-v1' }],
};

export function treeEngineModes(form: TreeForm): TreeEngineMode[] {
  if (form === 'dependency') return ['standard', 'udpipe', 'rules'];
  if (form === 'ccg') return ['standard', 'rules'];
  return form === 'constituency' ? ['aj', 'standard', 'light', 'rules'] : ['standard', 'light', 'rules'];
}

export function enginesFor(form: TreeForm, mode: TreeEnginePreference = 'standard'): Engine[] {
  // The picker and automatic routing share the same accuracy order.
  if (mode === 'auto') return treeEngineModes(form).flatMap(value => enginesFor(form, value).slice(0, 1));
  if (mode === 'rules') return [];
  if (form === 'dependency' && mode === 'udpipe') return [engines.dependency[1]];
  if (form === 'constituency' && mode === 'aj') return [aj, charniak];
  if (form !== 'dependency' && form !== 'ccg' && mode === 'light') return [charniak];
  return engines[form === 'dependency' || form === 'ccg' ? form : 'constituency'];
}

export function preferredEngine(form: TreeForm, mode: TreeEngineMode): EnglishParser {
  return enginesFor(form, mode)[0]?.pack ?? 'rules';
}

export function readyEngine(form: TreeForm, mode: TreeEngineMode, installed: ReadonlySet<string>, ajSupported: boolean): EnglishParser {
  return enginesFor(form, mode).find(({pack, requires}) => (pack !== ajPack || ajSupported) &&
    installed.has(pack) && (!requires || installed.has(requires)))?.pack ?? 'rules';
}

export function resolveEngineMode(form: TreeForm, preference: TreeEnginePreference, installed: ReadonlySet<string>, ajSupported: boolean): TreeEngineMode {
  if (preference !== 'auto') return preference;
  return treeEngineModes(form).find(mode =>
    readyEngine(form, mode, installed, ajSupported) === preferredEngine(form, mode)) ?? 'rules';
}

export function treeModelPacks(form: TreeForm) {
  const packs = new Set<string>();
  for (const mode of treeEngineModes(form)) {
    for (const engine of enginesFor(form, mode)) {
      packs.add(engine.pack);
      if (engine.requires) packs.add(engine.requires);
    }
  }
  return packs;
}

// Validate a tiny SIMD function (i32.const 0, i8x16.splat, drop) without
// allocating the model. The worker still tests the actual kernels at startup.
const simdProbe = new Uint8Array([
  0, 97, 115, 109, 1, 0, 0, 0,
  1, 4, 1, 96, 0, 0, 3, 2, 1, 0,
  10, 9, 1, 7, 0, 65, 0, 253, 15, 26, 11,
]);
export function supportsAj() {
  return typeof WebAssembly !== 'undefined' && WebAssembly.validate(simdProbe);
}

type Resource = { id: string; bytes: number; expandedBytes?: number };

export function planDownloads<T extends Resource>(resources: readonly T[], installed: ReadonlySet<string>,
  selected: ReadonlySet<string>, required: ReadonlySet<string>) {
  const downloads = resources.filter(({ id }) => !installed.has(id) && (selected.has(id) || required.has(id)));
  if (required.size) downloads.sort((a,b) => Number(required.has(b.id)) - Number(required.has(a.id)));
  return { required, downloads, bytes: downloads.reduce((sum, item) => sum + item.bytes, 0) };
}

// Chrome can keep charging an already deleted staging cache until it has
// reclaimed the files. Allow both copies of every pending pack to coexist.
export function installSpace(downloads: readonly Resource[]) {
  return 2 * downloads.reduce((sum, item) => sum + (item.expandedBytes ?? item.bytes), 0);
}

// Follow parser priority, including the prerequisites of an already installed engine.
export function treeResourcesFor<T extends Resource>(form: TreeForm, groups: readonly T[], mode: TreeEngineMode = 'standard') {
  const byId = new Map(groups.map(group => [group.id, group]));
  const supported = (engine: Engine) => byId.has(engine.pack) && (!engine.requires || byId.has(engine.requires));
  const current = enginesFor(form, mode).filter(supported);
  const available = [...Object.values(engines).flat(), aj].filter(supported);
  const related = form === 'constituency' && supported(aj) ? [aj] : [];
  const order = new Set([...current, ...related, ...available].flatMap(({ pack, requires }) => requires ? [pack, requires] : [pack]));
  if (byId.has('dictionary')) order.add('dictionary');
  const resources = [...order].map(id => byId.get(id)!);
  const preferred = current[0]?.pack;
  function plan(installed: ReadonlySet<string>, selected: ReadonlySet<string>) {
    const required = new Set<string>();
    for (const { pack, requires } of available) {
      if (requires && selected.has(pack) && !installed.has(requires)) required.add(requires);
    }
    return planDownloads(resources, installed, selected, required);
  }
  return { resources, preferred, plan };
}
