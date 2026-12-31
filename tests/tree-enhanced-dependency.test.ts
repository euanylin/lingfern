import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { offlineGroupReady, offlineGroups } from '../src/data/offline';
import { createTreeParser } from '../src/data/treeParser';
import { projectTreeModel, treeText } from '../src/shared/tree';

vi.mock('../src/data/offline', () => ({
  offlineGroupReady: vi.fn(),
  offlineGroups: ['tree-parser', 'tree-dependency'].map(id => ({ id, version: 'v1' })),
}));
vi.mock('../src/data/runtimeResources', () => ({ loadCachedRuntimeResources: vi.fn() }));

const source = 'Birds sing.';
const old = '1\tBirds\tbird\tNOUN\tNNS\t_\t2\tdep\t_\t_\n2\tsing\tsing\tVERB\tVBP\t_\t0\troot\t_\t_\n3\t.\t.\tPUNCT\t.\t_\t2\tpunct\t_\t_';
const enhanced = old.replace('\tdep\t','\tnsubj\t');
const signal = new AbortController().signal;
const installed = new Set<string>();
const launches: string[] = [];
const stopped: string[] = [];
const replies: unknown[][] = [];
const posts: string[] = [];
class MockWorker extends EventTarget {
  constructor(public url: string) { super(); launches.push(url); }
  postMessage(text: string) {
    posts.push(text);
    const messages = replies.shift();
    if (!messages) throw Error('Unexpected post');
    for (const data of messages) queueMicrotask(() => this.dispatchEvent(new MessageEvent('message', {data})));
  }
  terminate() { stopped.push(this.url); }
}

beforeEach(() => {
  offlineGroups.forEach(group => { group.version = 'v1'; });
  installed.clear();
  installed.add('tree-parser');
  installed.add('tree-dependency');
  posts.length = replies.length = launches.length = stopped.length = 0;
  vi.mocked(offlineGroupReady).mockImplementation(async pack => installed.has(String(pack)));
  vi.stubGlobal('Worker',MockWorker);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test('selects the enhanced tree only with both packs, reuses it, and returns to UDPipe after removal', async () => {
  const parser = createTreeParser();
  installed.delete('tree-parser');
  expect(await parser.parse(source,signal,'dependency')).toBeUndefined();
  expect(launches).toEqual([]);
  installed.add('tree-parser');
  replies.push([{original:old},enhanced],[old]);
  for (let run=0; run<2; run++) expect(treeText((await parser.parse(source,signal,'dependency'))!)).toContain('1 Birds 2 nsubj');
  expect(posts).toEqual([source]);
  installed.delete('tree-dependency');
  expect(treeText((await parser.parse(source,signal,'dependency'))!)).toContain('1 Birds 2 dep');
  expect(launches).toEqual(['/tree-parser/dependency-v1.js','/tree-parser/worker-v1.js']);
  parser.dispose();
});

test('discards both the enhanced parse and retained tags if the tagger changes during projection', async () => {
  const parser = createTreeParser(async input => {
    if (input.dependencyEngine) offlineGroups[0].version = 'v2';
    return projectTreeModel(input);
  });
  replies.push([{ original: old }, enhanced], [enhanced]);
  try {
    const fresh = await parser.parseWithReadings(source, signal, 'dependency');
    expect(fresh?.parser).toBe('tree-parser');
    expect(treeText(fresh!.diagram)).toContain('1 Birds 2 nsubj');
    expect(launches).toEqual(['/tree-parser/dependency-v1.js', '/tree-parser/worker-v1.js']);
  } finally {
    parser.dispose();
  }
});

test('compares the retained first pass without another inference, including on a cache hit', async () => {
  const parser = createTreeParser();
  replies.push([{ original:old },enhanced],[old]);
  for (let i=0; i<2; i++) {
    const result = await parser.parseWithReadings(source,signal,'dependency');
    expect(result?.parser).toBe('tree-dependency');
    expect(result?.uncertainCore).toBe(true);
    expect(treeText(result!.diagram)).toContain('1 Birds 2 nsubj');
    expect(result?.readings).toEqual([]);
  }
  expect(posts).toEqual([source]);
  installed.delete('tree-dependency');
  expect((await parser.parseWithReadings(source,signal,'dependency'))?.uncertainCore).toBeUndefined();
  parser.dispose();
});

test.each([null,'',enhanced.replace('Birds','Sparrows'),enhanced.replace('2\tnsubj','1\tnsubj'),enhanced.replace('2\tnsubj','0\troot')])(
  'preserves the validated original after an unavailable or malformed graph (%#)', async bad => {
    const parser = createTreeParser();
    replies.push([{original:old},bad]);
    const result = await parser.parseWithReadings(source,signal,'dependency');
    expect(result?.parser).toBe('tree-parser');
    expect(treeText(result!.diagram)).toContain('1 Birds 2 dep');
    expect(posts).toEqual([source]);
    parser.dispose();
  },
);

test('declines two invalid outputs and keeps a healthy worker for the next input', async () => {
  const parser = createTreeParser();
  replies.push([{original:old.replace('Birds','Cats')},''],[{original:old},enhanced]);
  expect(await parser.parse(source,signal,'dependency')).toBeUndefined();
  expect(treeText((await parser.parse(source,signal,'dependency'))!)).toContain('1 Birds 2 nsubj');
  expect(launches).toHaveLength(1);
  parser.dispose();
});

test('keeps the base worker after a rejected tree, replacing it after an engine failure', async () => {
  installed.delete('tree-dependency');
  const parser = createTreeParser();
  replies.push([old+'\n\n'+old],[old],[null],[enhanced]);
  expect(await parser.parse(source+' '+source,signal,'dependency')).toBeUndefined();
  expect(treeText((await parser.parse(source,signal,'dependency'))!)).toContain('1 Birds 2 dep');
  expect(launches).toHaveLength(1);
  expect(await parser.parse('Trees grow.',signal,'dependency')).toBeUndefined();
  expect(stopped).toHaveLength(1);
  expect(treeText((await parser.parse(source,signal,'dependency'))!)).toContain('1 Birds 2 nsubj');
  expect(launches).toHaveLength(2);
  parser.dispose();
});

test('never projects a retained original after an abort', async () => {
  const project = vi.fn(projectTreeModel);
  const parser = createTreeParser(async input => project(input));
  const abort = new AbortController();
  replies.push([{original:old}]);
  const pending = parser.parse(source,abort.signal,'dependency');
  await vi.waitFor(() => expect(posts).toHaveLength(1));
  abort.abort();
  await expect(pending).resolves.toBeUndefined();
  expect(project).not.toHaveBeenCalled();
  parser.dispose();
});

test('keeps the original after a graph timeout and starts a fresh worker on retry', async () => {
  vi.useFakeTimers();
  const parser = createTreeParser();
  replies.push([{original:old}],[{original:old},enhanced]);
  const pending = parser.parse(source,signal,'dependency');
  await vi.advanceTimersByTimeAsync(12_010);
  expect(treeText((await pending)!)).toContain('1 Birds 2 dep');
  expect(treeText((await parser.parse(source,signal,'dependency'))!)).toContain('1 Birds 2 nsubj');
  expect(launches).toHaveLength(2);
  parser.dispose();
});

test('retries the base worker when the optional worker fails before producing any rows', async () => {
  const parser = createTreeParser();
  replies.push([null],[old]);
  expect(treeText((await parser.parse(source,signal,'dependency'))!)).toContain('1 Birds 2 dep');
  expect(posts).toEqual([source,source]);
  parser.dispose();
});

test('rapid changes to rule views reuse one warm graph and release it after leaving', async () => {
  vi.useFakeTimers();
  const parser = createTreeParser();
  const next = 'Dogs sing.';
  replies.push([{original:old},enhanced],[{original:old.replace('Birds','Dogs')},enhanced.replace('Birds','Dogs')]);
  await parser.parse(source,signal,'dependency');
  parser.dispose('constituency');
  await parser.parse(source,signal,'constituency');
  await vi.advanceTimersByTimeAsync(500);
  await parser.parse(source,signal,'dependency');
  parser.dispose('dependency');
  await vi.advanceTimersByTimeAsync(4_100);
  expect(stopped).toEqual([]);
  expect(treeText((await parser.parse(next,signal,'dependency'))!)).toContain('1 Dogs 2 nsubj');
  expect(launches).toHaveLength(1);
  expect(posts).toEqual([source,next]);
  parser.dispose('xbar');
  await vi.advanceTimersByTimeAsync(4_100);
  expect(stopped).toEqual(launches);
  parser.dispose();
});

test('reprojects the last sentence across installed engines without reloading either model or reusing edited nodes', async () => {
  installed.add('tree-constituency');
  const parser = createTreeParser();
  const bracketed = '(S1 (S (NP (NNS Birds)) (VP (VBP sing)) (. .)))';
  replies.push([{original:old},enhanced],[bracketed],[{original:old},enhanced]);
  const diagram = (await parser.parse(source,signal,'dependency'))!;
  diagram.nodes[0].label = 'edited';
  for (let i=0; i<3; i++) {
    parser.dispose('constituency');
    expect((await parser.parse(source,signal,'constituency'))?.form).toBe('constituency');
    parser.dispose('dependency');
    expect(treeText((await parser.parse(source,signal,'dependency'))!)).toContain('1 Birds 2 nsubj');
  }
  expect(posts).toHaveLength(2);
  expect(stopped).toEqual(launches);
  parser.dispose();
  await parser.parse(source,signal,'dependency');
  expect(posts).toHaveLength(3);
  parser.dispose();
});

test('disposing a view during the catalogue check prevents late inference and reuse', async () => {
  const parser = createTreeParser();
  const gate = Promise.withResolvers<boolean>();
  vi.mocked(offlineGroupReady).mockReturnValueOnce(gate.promise);
  const pending = parser.parse(source,signal,'dependency');
  await vi.waitFor(() => expect(offlineGroupReady).toHaveBeenCalledWith('tree-dependency'));
  parser.dispose();
  gate.resolve(true);
  await expect(pending).resolves.toBeUndefined();
  expect(launches).toEqual([]);
});
