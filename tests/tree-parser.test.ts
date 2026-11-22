import { expect, test, vi } from 'vitest';
import { offlineGroupReady } from '../src/data/offline';
import { loadCachedRuntimeResources } from '../src/data/runtimeResources';
import { createTreeParser } from '../src/data/treeParser';

vi.mock('../src/data/offline', () => ({ offlineGroupReady: vi.fn() }));
vi.mock('../src/data/runtimeResources', () => ({ loadCachedRuntimeResources: vi.fn() }));

test('waits for the catalogue before choosing installed models on a cold editor load', async () => {
  const catalogue = Promise.withResolvers<void>();
  vi.mocked(loadCachedRuntimeResources).mockReturnValue(catalogue.promise);
  vi.mocked(offlineGroupReady).mockResolvedValue(false);
  const parser = createTreeParser();
  const pending = parser.parse('She left.', new AbortController().signal, 'constituency');
  expect(offlineGroupReady).not.toHaveBeenCalled();
  catalogue.resolve();
  await expect(pending).resolves.toBeUndefined();
  expect(vi.mocked(offlineGroupReady).mock.calls).toEqual([['tree-stanza'], ['tree-constituency']]);
});

test('reuses one installed phrase analysis and retries after a pack disappears', async () => {
  const output = '(S1 (S (NP (PRP She)) (VP (VBD left)) (. .)))';
  const post = vi.fn();
  class MockWorker extends EventTarget {
    postMessage() {
      post();
      queueMicrotask(() => this.dispatchEvent(new MessageEvent('message', { data: output })));
    }
    terminate() {}
  }
  vi.stubGlobal('Worker', MockWorker);
  const parser = createTreeParser();
  const signal = new AbortController().signal;
  try {
    vi.mocked(loadCachedRuntimeResources).mockResolvedValue(undefined);
    vi.mocked(offlineGroupReady).mockImplementation(async pack => pack === 'tree-constituency');
    for (const form of ['constituency', 'cst', 'xbar', 'bare'] as const) {
      expect((await parser.parse('She left.', signal, form))?.form).toBe(form);
      parser.dispose(form);
    }
    expect(post).toHaveBeenCalledTimes(1);
    vi.mocked(offlineGroupReady).mockResolvedValue(false);
    await expect(parser.parse('She left.', signal, 'tag')).resolves.toBeUndefined();
    vi.mocked(offlineGroupReady).mockImplementation(async pack => pack === 'tree-constituency');
    expect((await parser.parse('She left.', signal, 'feature'))?.form).toBe('feature');
    expect(post).toHaveBeenCalledTimes(2);
  } finally { parser.dispose(); vi.unstubAllGlobals(); }
});

test('tries the next installed engine after a malformed WH phrase and preserves source subscripts', async () => {
  const posts: string[] = [];
  class MockWorker extends EventTarget {
    constructor(private url: string) { super(); }
    postMessage(source: string) {
      posts.push(source);
      const tree = this.url.includes('stanza') ? "(S1 (NP (NN CO₂) (WHNP ('' ”))))" : "(S1 (NP (NN CO₂) ('' ”)))";
      queueMicrotask(() => this.dispatchEvent(new MessageEvent('message', { data: tree })));
    }
    terminate() {}
  }
  vi.stubGlobal('Worker', MockWorker);
  const parser = createTreeParser();
  try {
    vi.mocked(loadCachedRuntimeResources).mockResolvedValue(undefined);
    vi.mocked(offlineGroupReady).mockResolvedValue(true);
    const diagram = await parser.parse('CO₂”', new AbortController().signal, 'constituency');
    expect(posts).toEqual(['CO₂”', 'CO₂”']);
    expect(diagram?.nodes.map(node => node.label)).toEqual(['NP', 'NN', 'CO₂', "''", '”']);
  } finally { parser.dispose(); vi.unstubAllGlobals(); }
});

test('discards an aborted inference and ignores its late reply after a retry', async () => {
  const workers: MockWorker[] = [];
  const started = Promise.withResolvers<void>();
  class MockWorker extends EventTarget {
    postMessage() {
      workers.push(this);
      if (workers.length === 1) started.resolve();
      else queueMicrotask(() => this.dispatchEvent(new MessageEvent('message', { data: '(S1 (VP (VBD left)))' })));
    }
    terminate() {}
  }
  vi.stubGlobal('Worker', MockWorker);
  const parser = createTreeParser();
  try {
    vi.mocked(loadCachedRuntimeResources).mockResolvedValue(undefined);
    vi.mocked(offlineGroupReady).mockImplementation(async pack => pack === 'tree-constituency');
    const controller = new AbortController();
    const stale = parser.parse('stayed', controller.signal, 'constituency');
    await started.promise;
    controller.abort();
    const fresh = await parser.parse('left', new AbortController().signal, 'constituency');
    workers[0].dispatchEvent(new MessageEvent('message', { data: '(S1 (VP (VBD stayed)))' }));
    await expect(stale).resolves.toBeUndefined();
    expect(fresh?.nodes.at(-1)?.label).toBe('left');
    expect(workers).toHaveLength(2);
  } finally { parser.dispose(); vi.unstubAllGlobals(); }
});

test('retries rejected Charniak punctuation and checks the original spelling on cached projections', async () => {
  const posts: string[] = [];
  class MockWorker extends EventTarget {
    postMessage(source: string) {
      posts.push(source);
      const output = posts.length === 1 ? '(S1 (NP (CC ”)))' : "(S1 (S (`` ``) (NP (NNP Sam)) (, ,) ('' '') (NP (PRP she)) (VP (VBD whispered)) (. .)))";
      queueMicrotask(() => this.dispatchEvent(new MessageEvent('message', { data: output })));
    }
    terminate() {}
  }
  vi.stubGlobal('Worker', MockWorker);
  const parser = createTreeParser();
  try {
    vi.mocked(loadCachedRuntimeResources).mockResolvedValue(undefined);
    vi.mocked(offlineGroupReady).mockImplementation(async pack => pack === 'tree-constituency');
    const source = '“Sam,” she whispered.';
    const signal = new AbortController().signal;
    const tree = await parser.parse(source, signal, 'constituency');
    expect(tree?.nodes.map(node => node.label)).toEqual(expect.arrayContaining(['FRAG', '“', '”', 'whispered']));
    expect((await parser.parse(source, signal, 'xbar'))?.form).toBe('xbar');
    expect(posts).toEqual([source, '"Sam," she whispered.']);
  } finally { parser.dispose(); vi.unstubAllGlobals(); }
});

test('retries an ambiguous gloss one source span at a time and reuses the validated result', async () => {
  const word = (id: number, label: string, head: number, role: string) =>
    [id, label, label, 'NOUN', 'NN', '_', head, role, '_', '_'].join('\t');
  const label = [word(1, '(', 2, 'punct'), word(2, 'rare', 0, 'root'), word(3, ')', 2, 'punct'), word(4, ':', 2, 'punct')];
  const usage = [word(1, '(', 2, 'punct'), word(2, 'obsolete', 0, 'root'), word(3, ')', 2, 'punct')];
  const text = '(obsolete) (rare): specimen';
  const received: string[] = [];
  class MockWorker extends EventTarget {
    postMessage(source: string) {
      received.push(source);
      const rows = source === '(obsolete)' ? usage : source === '(rare):' ? label : [word(1, 'specimen', 0, 'root')];
      queueMicrotask(() => this.dispatchEvent(new MessageEvent('message', { data: rows.join('\n') + '\n\n' })));
    }
    terminate() {}
  }
  vi.stubGlobal('Worker', MockWorker);
  vi.mocked(loadCachedRuntimeResources).mockResolvedValue(undefined);
  vi.mocked(offlineGroupReady).mockImplementation(async pack => pack === 'tree-parser');
  const parser = createTreeParser();
  try {
    const signal = new AbortController().signal;
    const first = await parser.parse(text, signal, 'dependency');
    expect(first?.nodes.find(node => node.id === first.root)).toMatchObject({ label: 'specimen', children: ['q2', 'q5'] });
    expect(first?.nodes.filter(node => node.role === 'parataxis').map(node => node.label)).toEqual(['obsolete', 'rare']);
    expect(first?.nodes.map(node => node.label)).toEqual(['(', 'obsolete', ')', '(', 'rare', ')', ':', 'specimen']);
    expect(await parser.parse(text, signal, 'dependency')).toEqual(first);
    expect(received).toEqual([text, '(obsolete)', '(rare):', 'specimen']);
  } finally { parser.dispose(); vi.unstubAllGlobals(); }
});
