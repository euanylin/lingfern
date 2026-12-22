import { expect, test, vi } from 'vitest';
import { offlineGroupReady } from '../src/data/offline';
import { loadCachedRuntimeResources } from '../src/data/runtimeResources';
import { createTreeParser } from '../src/data/treeParser';
import holQuotes from './fixtures/hol-ccg-quotation-boundaries.json';
import { quotedQuestionNode } from './fixtures/tree-reported-questions';

vi.mock('../src/data/offline', () => ({ offlineGroupReady: vi.fn(), offlineGroups: [] }));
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
  expect(vi.mocked(offlineGroupReady).mock.calls).toEqual([['tree-aj-bert'], ['tree-stanza'], ['tree-constituency']]);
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

test('retries a surface-correct question when its proposed predicate cannot bind the WH phrase', async () => {
  const posts: string[] = [];
  class MockWorker extends EventTarget {
    constructor(private url: string) { super(); }
    postMessage() {
      const first = this.url.includes('stanza');
      posts.push(first ? 'stanza' : 'charniak');
      const tree = first ? '(S1 (FRAG (NN Who) (NN are) (NN you)))'
        : '(S1 (SBAR (WHNP (WP Who)) (S (VP (AUX are) (NP (PRP you))))))';
      queueMicrotask(() => this.dispatchEvent(new MessageEvent('message', { data: tree })));
    }
    terminate() {}
  }
  vi.stubGlobal('Worker', MockWorker);
  const parser = createTreeParser();
  try {
    vi.mocked(loadCachedRuntimeResources).mockResolvedValue(undefined);
    vi.mocked(offlineGroupReady).mockResolvedValue(true);
    const diagram = await parser.parse('Who are you', new AbortController().signal, 'xbar');
    expect(posts).toEqual(['stanza', 'charniak']);
    const labels = diagram!.nodes.map(node => node.label);
    expect(labels).toContain('are₂');
    expect(labels).toContain('t₁');
    expect(labels.filter(label => label === 't₂')).toHaveLength(2);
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

test('passes attached em dashes to a phrase model as separate punctuation', async () => {
  const post = vi.fn();
  class MockWorker extends EventTarget {
    postMessage(source: string) {
      post(source);
      const output = '(S1 (S (NP (NNS Birds)) (: —) (ADVP (RB surprisingly)) (: —) (VP (VBD sang)) (. .)))';
      queueMicrotask(() => this.dispatchEvent(new MessageEvent('message', { data: output })));
    }
    terminate() {}
  }
  vi.stubGlobal('Worker', MockWorker);
  const parser = createTreeParser();
  try {
    vi.mocked(loadCachedRuntimeResources).mockResolvedValue(undefined);
    vi.mocked(offlineGroupReady).mockImplementation(async pack => pack === 'tree-constituency');
    const diagram = await parser.parse('Birds—surprisingly—sang.', new AbortController().signal, 'constituency');
    expect(post).toHaveBeenCalledExactlyOnceWith('Birds — surprisingly — sang.');
    expect(diagram?.nodes.filter(node => !node.children.length).map(node => node.label)).toEqual(['Birds', '—', 'surprisingly', '—', 'sang', '.']);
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

test.each(['valid', 'different words', 'worker failure'] as const)('handles a %s reply to the isolated Hol-CCG quote request', async outcome => {
  const { source, quote, auto, reply } = holQuotes[0];
  const posts: string[] = [];
  class MockWorker extends EventTarget {
    postMessage(input: string) {
      posts.push(input);
      queueMicrotask(() => {
        if (input === quote && outcome === 'worker failure') {
          this.dispatchEvent(new Event('error'));
          return;
        }
        const data = input !== quote ? auto : outcome === 'valid' ? reply : reply!.replace(/\bWhere\b/u, 'When');
        this.dispatchEvent(new MessageEvent('message', { data }));
      });
    }
    terminate() {}
  }
  vi.stubGlobal('Worker', MockWorker);
  const parser = createTreeParser();
  try {
    vi.mocked(loadCachedRuntimeResources).mockResolvedValue(undefined);
    vi.mocked(offlineGroupReady).mockImplementation(async pack => pack === 'tree-hol-ccg');
    const signal = new AbortController().signal;
    const diagram = await parser.parse(source, signal, 'ccg');
    expect(quotedQuestionNode(diagram!, quote)?.label).toBe(outcome === 'valid' ? 'S[wq]' : 'S');
    expect(diagram?.nodes.map(node => node.label)).toEqual(expect.arrayContaining(['she|NP', 'him|NP']));
    if (outcome !== 'worker failure') expect(await parser.parse(source, signal, 'ccg')).toEqual(diagram);
    expect(posts).toEqual([source, quote]);
  } finally { parser.dispose(); vi.unstubAllGlobals(); }
});

test('ignores a late isolated quote reply after the user aborts its draw', async () => {
  const { source, quote, auto, reply } = holQuotes[0];
  const isolated = Promise.withResolvers<void>();
  const workers: MockWorker[] = [];
  class MockWorker extends EventTarget {
    constructor() { super(); workers.push(this); }
    postMessage(input: string) {
      if (input === quote && this === workers[0]) { isolated.resolve(); return; }
      queueMicrotask(() => this.dispatchEvent(new MessageEvent('message', { data: input === quote ? reply : auto })));
    }
    terminate() {}
  }
  vi.stubGlobal('Worker', MockWorker);
  const parser = createTreeParser();
  try {
    vi.mocked(loadCachedRuntimeResources).mockResolvedValue(undefined);
    vi.mocked(offlineGroupReady).mockImplementation(async pack => pack === 'tree-hol-ccg');
    const controller = new AbortController();
    const stale = parser.parse(source, controller.signal, 'ccg');
    await isolated.promise;
    controller.abort();
    const fresh = parser.parse(source, new AbortController().signal, 'ccg');
    workers[0].dispatchEvent(new MessageEvent('message', { data: reply }));
    await expect(stale).resolves.toBeUndefined();
    expect(quotedQuestionNode((await fresh)!, quote)?.label).toBe('S[wq]');
    expect(workers).toHaveLength(2);
  } finally { parser.dispose(); vi.unstubAllGlobals(); }
});
