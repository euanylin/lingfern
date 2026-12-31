import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { offlineGroups, offlineGroupReady } from '../src/data/offline';
import { createTreeParser } from '../src/data/treeParser';
import { ajPack, enginesFor, installSpace, treeResourcesFor, type TreeEngineIssue } from '../src/data/treeEngines';
import { saveTreeEngineMode, treeEngineMode } from '../src/data/treeEnginePreference';
import { treeForms } from '../src/shared/tree-diagram';

vi.mock('../src/data/offline', () => ({
  offlineGroupReady: vi.fn(),
  offlineGroups: ['tree-parser', 'tree-constituency', 'tree-aj-bert', 'tree-stanza'].map((id, i) => ({
    id,
    bytes: (i + 1) * 10,
    version: 'v1',
    files: [],
  })),
}));
vi.mock('../src/data/runtimeResources', () => ({ loadCachedRuntimeResources: vi.fn(async () => {}) }));

const text = 'She left.';
const valid = '(S1 (S (NP (PRP She)) (VP (VBD left)) (. .)))';
const agent = '/tree-parser/aj-bert-v1.js';
const fallback = '/tree-parser/constituency-v1.js';
const messages: [string, unknown][] = [];
const opened: string[] = [],
  ended: string[] = [];
const report = vi.fn<(issue?: TreeEngineIssue) => void>();
let result: unknown;
let stalled: (() => void) | undefined;
class TestWorker extends EventTarget {
  constructor(public url: string) {
    super();
    opened.push(url);
  }
  postMessage(value: unknown) {
    messages.push([this.url, value]);
    if (typeof value !== 'string') return;
    if (this.url === agent && result === undefined) {
      stalled = () => this.dispatchEvent(new MessageEvent('message', { data: valid }));
      return;
    }
    const data = this.url === agent ? result : valid;
    queueMicrotask(() => this.dispatchEvent(new MessageEvent('message', { data })));
  }
  terminate() {
    ended.push(this.url);
  }
}

beforeEach(() => {
  report.mockReset();
  messages.length = opened.length = ended.length = 0;
  vi.stubGlobal('Worker', TestWorker);
  vi.stubGlobal('navigator', { userAgent: 'Desktop', platform: 'MacIntel', maxTouchPoints: 0 });
  vi.mocked(offlineGroupReady).mockReset().mockResolvedValue(true);
  offlineGroups.forEach(group => (group.version = 'v1'));
  result = valid;
  stalled = undefined;
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const signal = () => new AbortController().signal;
const create = () => createTreeParser(undefined, { mode: 'aj', report });

test('installation and editor preferences are separate and prerequisites are counted once', () => {
  const choice = treeResourcesFor('constituency', offlineGroups);
  expect(choice.preferred).toBe('tree-stanza');
  expect(choice.plan(new Set(), new Set([ajPack]))).toMatchObject({ required: new Set(['tree-parser']), bytes: 40 });
  expect(choice.plan(new Set(['tree-parser']), new Set([ajPack]))).toMatchObject({ bytes: 30 });
  expect(choice.plan(new Set([ajPack]), new Set([ajPack]))).toMatchObject({ bytes: 10 });
  expect(choice.plan(new Set(), new Set(['tree-stanza', ajPack]))).toMatchObject({ bytes: 80 });
  const selected = new Set([ajPack, 'tree-constituency']);
  expect(installSpace(choice.plan(new Set(), selected).downloads)).toBe(120);
  expect(installSpace(choice.plan(new Set(['tree-parser']), selected).downloads)).toBe(100);
  expect(installSpace(choice.plan(new Set(['tree-parser', ...selected]), selected).downloads)).toBe(0);
  expect(treeResourcesFor('constituency', offlineGroups.slice(1)).resources.map(x => x.id)).toEqual([
    'tree-constituency',
  ]);
  expect(enginesFor('constituency', 'aj').map(x => x.pack)).toEqual([ajPack, 'tree-constituency']);
  expect(enginesFor('constituency', 'light').map(x => x.pack)).toEqual(['tree-constituency']);
  for (const form of treeForms.filter(f => f !== 'constituency'))
    expect(enginesFor(form, 'aj')).toEqual(enginesFor(form));
});

test('a local opt-in is scoped to the profile and reversible without removing its assets', () => {
  const values = new Map<string, string>();
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('localStorage', {
    setItem: (k: string, v: string) => values.set(k, v),
    getItem: (k: string) => values.get(k),
    removeItem: (k: string) => values.delete(k),
  });
  saveTreeEngineMode('one', 'aj');
  expect(treeEngineMode('one')).toBe('aj');
  expect(treeEngineMode('two')).toBe('auto');
  saveTreeEngineMode('one', 'standard');
  expect(treeEngineMode('one')).toBe('standard');
  saveTreeEngineMode('one', 'auto');
  expect(values.size).toBe(0);
  vi.stubGlobal('localStorage', {
    getItem: () => {
      throw Error('blocked');
    },
  });
  expect(treeEngineMode('one')).toBe('auto');
});

test('automatic routing rechecks installations on every request including cached sentences', async () => {
  const installed = new Set<string>();
  vi.mocked(offlineGroupReady).mockImplementation(async id => typeof id === 'string' && installed.has(id));
  const parser = createTreeParser();
  const selected = vi.fn();
  const draw = () => parser.parseWithReadings(text, signal(), 'constituency', selected);
  try {
    expect(await draw()).toBeUndefined();
    expect(opened).toEqual([]);
    installed.add('tree-constituency').add(ajPack).add('tree-stanza');
    expect((await draw())?.parser).toBe('tree-constituency');
    installed.add('tree-parser');
    expect((await draw())?.parser).toBe(ajPack);
    installed.delete(ajPack);
    expect((await draw())?.parser).toBe('tree-stanza');
    installed.delete('tree-parser');
    expect((await draw())?.parser).toBe('tree-constituency');
    expect(selected.mock.calls.flat()).toEqual(['tree-constituency', ajPack, 'tree-stanza', 'tree-constituency']);
    expect(opened).toEqual([fallback, agent, '/tree-parser/stanza-v1.js']);
  } finally { parser.dispose(); }
});

test('automatic selection skips unsupported AJ and never starts two large models on failure', async () => {
  const parser = createTreeParser(undefined, { mode: 'auto', report });
  const selected = vi.fn();
  try {
    const wasm = WebAssembly;
    vi.stubGlobal('WebAssembly', undefined);
    expect((await parser.parseWithReadings(text, signal(), 'constituency', selected))?.parser).toBe('tree-stanza');
    expect(report).not.toHaveBeenCalledWith('unsupported');
    vi.stubGlobal('WebAssembly', wasm);
    result = { problem: 'repair' };
    expect((await parser.parseWithReadings(text, signal(), 'constituency', selected))?.parser).toBe('tree-constituency');
    expect(selected.mock.calls.flat()).toEqual(['tree-stanza', ajPack]);
    expect(report).toHaveBeenCalledWith('repair');
    expect(opened).toEqual(['/tree-parser/stanza-v1.js', agent, fallback]);
  } finally { parser.dispose(); }
});

test('checks both installed groups before use, reuses one worker and invalidates the model and output on upgrade', async () => {
  const parser = create();
  try {
    const draw = () => parser.parse(text, signal(), 'constituency');
    expect((await draw())?.root).toBeTruthy();
    await draw();
    expect(opened).toEqual([agent]);
    expect(messages).toEqual([
      [agent, { model: offlineGroups[2], pos: offlineGroups[0] }],
      [agent, text],
    ]);
    offlineGroups[0].version = 'v2';
    await draw();
    expect(opened).toEqual([agent, agent]);
    expect(ended).toEqual([agent]);
    offlineGroups[2].version = 'v2';
    await draw();
    expect(opened).toEqual([agent, agent, agent]);
    vi.mocked(offlineGroupReady).mockImplementation(async group => group !== 'tree-parser');
    await draw();
    expect(report).toHaveBeenLastCalledWith('missing');
    expect(opened.at(-1)).toEqual(fallback);
    expect(ended).toHaveLength(3);
  } finally {
    parser.dispose();
  }
});

test.each([
  ['light', 'tree-constituency', fallback],
  ['standard', 'tree-stanza', '/tree-parser/stanza-v1.js'],
  ['standard', 'tree-parser', '/tree-parser/stanza-v1.js'],
] as const)('refreshes the %s worker and sentence cache when %s changes', async (mode, group, script) => {
  const parser = createTreeParser(undefined, { mode });
  try {
    const draw = () => parser.parse(text, signal(), 'constituency');
    expect((await draw())?.root).toBeTruthy();
    await draw();
    expect(opened).toEqual([script]);
    expect(messages).toHaveLength(1);
    offlineGroups.find(item => item.id === group)!.version = 'new';
    expect((await draw())?.root).toBeTruthy();
    expect(opened).toEqual([script, script]);
    expect(ended).toEqual([script]);
    expect(messages).toHaveLength(2);
  } finally {
    parser.dispose();
  }
});

test('a catalogue update between the AJ and POS checks cannot combine two revisions', async () => {
  const parser = create();
  vi.mocked(offlineGroupReady).mockImplementation(async group => {
    if (group === 'tree-parser') offlineGroups[2].version = 'next';
    return true;
  });
  try {
    expect((await parser.parse(text, signal(), 'constituency'))?.root).toBeTruthy();
    expect(opened).toEqual([fallback]);
    expect(report).toHaveBeenCalledWith('missing');
    await parser.parse(text, signal(), 'constituency');
    expect(opened).toEqual([fallback, agent]);
  } finally {
    parser.dispose();
  }
});

test('discard an in-flight reply when the tagger changes and reload on the next sentence', async () => {
  const parser = create();
  result = undefined;
  try {
    const pending = parser.parse(text, signal(), 'constituency');
    await vi.waitFor(() => expect(stalled).toBeTruthy());
    offlineGroups[0].version = 'next';
    stalled?.();
    expect((await pending)?.root).toBeTruthy();
    expect(ended).toEqual([agent]);
    expect(opened).toEqual([agent, fallback]);
    expect(report).toHaveBeenCalledWith('missing');
    result = valid;
    await parser.parse(text, signal(), 'constituency');
    expect(opened).toEqual([agent, fallback, agent]);
  } finally {
    parser.dispose();
  }
});

test.each(['repair', 'pos', 'unsupported', 'failed'] as const)(
  'pauses AJ after %s and skips Stanza until a retry',
  async problem => {
    const parser = create();
    try {
      result = { problem };
      const draw = () => parser.parse(text, signal(), 'constituency');
      expect((await draw())?.root).toBeTruthy();
      result = valid;
      await draw();
      expect(opened).toEqual([agent, fallback]);
      expect(report).toHaveBeenLastCalledWith(problem);
      offlineGroups[2].version = 'fixed';
      await draw();
      expect(opened.at(-1)).toEqual(agent);
      expect(report).toHaveBeenLastCalledWith();
    } finally {
      parser.dispose();
    }
  }
);

test('a bad sentence does not disable AJ, and no Charniak install allows the local rule path', async () => {
  const parser = create();
  try {
    result = '(S1 (S (NP (NN Different)) (VP (VBZ runs))))';
    vi.mocked(offlineGroupReady).mockImplementation(async group => group !== 'tree-constituency');
    await expect(parser.parse(text, signal(), 'constituency')).resolves.toBeUndefined();
    expect(report).toHaveBeenCalledWith('rejected');
    result = valid;
    expect((await parser.parse(text, signal(), 'constituency'))?.root).toBeTruthy();
    expect(opened).toEqual([agent, agent]);
  } finally {
    parser.dispose();
  }
});

test('aborting a pending AJ request does not run a fallback or accept a late reply', async () => {
  result = undefined;
  const parser = create(),
    caller = new AbortController();
  try {
    const pending = parser.parse(text, caller.signal, 'constituency');
    await vi.waitFor(() => expect(stalled).toBeTruthy());
    caller.abort();
    expect(await pending).toBeUndefined();
    stalled?.();
    expect(ended).toEqual([agent]);
    expect(report).not.toHaveBeenCalled();
    result = valid;
    await parser.parse(text, signal(), 'constituency');
    expect(opened).toEqual([agent, agent]);
  } finally {
    parser.dispose();
  }
});

test('a timed-out worker is terminated before fallback, and an idle worker is released', async () => {
  vi.useFakeTimers();
  result = undefined;
  const parser = create();
  try {
    const first = parser.parse(text, signal(), 'constituency');
    await vi.advanceTimersByTimeAsync(12001);
    expect((await first)?.root).toBeTruthy();
    expect(opened).toEqual([agent, fallback]);
    expect(ended).toEqual([agent]);
    expect(report).toHaveBeenCalledWith('failed');
    result = valid;
    offlineGroups[2].version = 'retry';
    await parser.parse(text, signal(), 'constituency');
    await vi.advanceTimersByTimeAsync(60001);
    expect(ended).toEqual([agent, fallback, agent]);
  } finally {
    parser.dispose();
  }
});

test.each([
  { userAgent: 'Android Mobile', platform: 'Linux armv8l', maxTouchPoints: 5 },
  { userAgent: 'iPhone Mobile', platform: 'iPhone', maxTouchPoints: 5 },
  { userAgent: 'Macintosh Safari', platform: 'MacIntel', maxTouchPoints: 5 },
])('a compatible $platform browser can run installed AJ automatically or manually', async device => {
  vi.stubGlobal('navigator', device);
  for (const mode of ['auto', 'aj'] as const) {
    const parser = createTreeParser(undefined, { mode, report });
    try {
      expect((await parser.parseWithReadings(text, signal(), 'constituency'))?.parser).toBe(ajPack);
    } finally { parser.dispose(); }
  }
  expect(opened).toEqual([agent, agent]);
  expect(report).not.toHaveBeenCalledWith('unsupported');
});

test('an explicit AJ preference without SIMD does not allocate the AJ heap', async () => {
  vi.stubGlobal('WebAssembly', { validate: () => false });
  const parser = create();
  try {
    await parser.parse(text, signal(), 'constituency');
    expect(opened).toEqual([fallback]);
    expect(report).toHaveBeenCalledWith('unsupported');
  } finally {
    parser.dispose();
  }
});
