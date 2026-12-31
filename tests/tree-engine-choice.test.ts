import { afterEach, expect, test, vi } from 'vitest';
import { clearTreeEngineModes, saveTreeEngineMode, treeEngineMode, watchTreeEngine } from '../src/data/treeEnginePreference';
import { ajPack, enginesFor, readyEngine, resolveEngineMode, treeEngineModes, treeModelPacks, treeResourcesFor } from '../src/data/treeEngines';
import { createTreeParser } from '../src/data/treeParser';
import { treeForms, type TreeForm } from '../src/shared/tree-diagram';
import { loadCachedRuntimeResources } from '../src/data/runtimeResources';
import { offlineGroupReady } from '../src/data/offline';

vi.mock('../src/data/offline', () => ({ offlineGroupReady: vi.fn(), offlineGroups: [] }));
vi.mock('../src/data/runtimeResources', () => ({ loadCachedRuntimeResources: vi.fn() }));

afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });

test('keeps the original opt-in while isolating profiles, tree types, notifications and cleanup', () => {
  const values = new Map([['lingfern:tree-engine:one', 'aj'], ['lingfern:tree-engine-dependency:one', 'aj']]);
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key),
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  });
  expect(treeEngineMode('one')).toBe('aj');
  expect(treeEngineMode('one', 'dependency')).toBe('auto');
  expect(() => saveTreeEngineMode('one', 'aj', 'ccg')).toThrow('TREE_MODE');
  const changed: TreeForm[] = [];
  const stop = watchTreeEngine(matches => changed.push(...treeForms.filter(form => matches('one', form))));
  saveTreeEngineMode('one', 'udpipe', 'dependency');
  saveTreeEngineMode('one', 'rules', 'ccg');
  saveTreeEngineMode('one', 'light', 'xbar');
  saveTreeEngineMode('two', 'rules', 'dependency');
  stop();
  expect(changed).toEqual(['dependency', 'ccg', 'xbar']);
  expect(treeEngineMode('one')).toBe('aj');
  expect(treeEngineMode('one', 'dependency')).toBe('udpipe');
  expect(treeEngineMode('one', 'ccg')).toBe('rules');
  expect(treeEngineMode('one', 'bare')).toBe('auto');
  saveTreeEngineMode('one', 'standard', 'bare');
  expect(treeEngineMode('one', 'bare')).toBe('standard');
  clearTreeEngineModes('one');
  expect(treeEngineMode('one', 'bare')).toBe('auto');
  expect(values.size).toBe(1);
  expect(treeEngineMode('two', 'dependency')).toBe('rules');
  expect(changed).toHaveLength(3);
});

test.each(treeForms)('automatic %s chooses the best complete compatible pack and never overrides a manual choice', form => {
  const packs = [...treeModelPacks(form)];
  const ranking = form === 'dependency' ? ['standard', 'udpipe', 'rules']
    : form === 'ccg' ? ['standard', 'rules']
    : form === 'constituency' ? ['aj', 'standard', 'light', 'rules'] : ['standard', 'light', 'rules'];
  expect(treeEngineModes(form)).toEqual(ranking);
  for (let mask = 0; mask < 2 ** packs.length; mask++) {
    const installed = new Set(packs.filter((_, index) => mask & (1 << index)));
    for (const ajSupported of [false,true]) {
      const pos = installed.has('tree-parser');
      const best = form === 'ccg' ? installed.has('tree-hol-ccg') ? 'standard' : 'rules'
        : form === 'dependency' ? !pos ? 'rules' : installed.has('tree-dependency') ? 'standard' : 'udpipe'
        : form === 'constituency' && ajSupported && pos && installed.has(ajPack) ? 'aj'
        : pos && installed.has('tree-stanza') ? 'standard' : installed.has('tree-constituency') ? 'light' : 'rules';
      expect(resolveEngineMode(form, 'auto', installed, ajSupported)).toBe(best);
      for (const mode of treeEngineModes(form)) expect(resolveEngineMode(form, mode, installed, ajSupported)).toBe(mode);
    }
  }
});

test('availability follows prerequisites and actual fallback order, including unsupported hardware', () => {
  const installed = new Set(['tree-stanza', 'tree-constituency', ajPack, 'tree-dependency', 'tree-hol-ccg']);
  expect(readyEngine('constituency', 'standard', installed, true)).toBe('tree-constituency');
  expect(readyEngine('constituency', 'aj', installed, true)).toBe('tree-constituency');
  expect(readyEngine('dependency', 'standard', installed, true)).toBe('rules');
  expect(readyEngine('ccg', 'standard', installed, true)).toBe('tree-hol-ccg');
  installed.add('tree-parser');
  expect(readyEngine('constituency', 'aj', installed, false)).toBe('tree-constituency');
  expect(readyEngine('constituency', 'aj', installed, true)).toBe(ajPack);
  expect(readyEngine('constituency', 'light', installed, true)).toBe('tree-constituency');
  expect(readyEngine('dependency', 'udpipe', installed, true)).toBe('tree-parser');
  expect(readyEngine('dependency', 'standard', installed, true)).toBe('tree-dependency');
  expect(treeModelPacks('ccg')).toEqual(new Set(['tree-hol-ccg']));
  expect(treeModelPacks('dependency')).toEqual(new Set(['tree-parser', 'tree-dependency']));
});

test.each(treeForms)('runs built-in %s rules without a model catalogue, worker or suggested download', async form => {
  const parser = createTreeParser(undefined, { mode: target => target === form ? 'rules' : 'standard' });
  const worker = vi.fn();
  vi.stubGlobal('Worker', worker);
  const packs = treeModelPacks(form);
  expect(packs.has(ajPack)).toBe(form === 'constituency');
  const groups = [...packs].map(id => ({ id, bytes: 8 }));
  for (const mode of treeEngineModes(form)) {
    const { preferred } = treeResourcesFor(form, groups, mode);
    expect(preferred).toBe(enginesFor(form, mode)[0]?.pack);
  }
  expect(readyEngine(form, 'rules', packs, true)).toBe('rules');
  expect(treeResourcesFor(form, groups, 'rules').preferred).toBeUndefined();
  await expect(parser.parseWithReadings('Birds sing.', new AbortController().signal, form)).resolves.toBeUndefined();
  expect(worker).not.toHaveBeenCalled();
  expect(loadCachedRuntimeResources).not.toHaveBeenCalled();
  expect(offlineGroupReady).not.toHaveBeenCalled();
  parser.dispose();
});
