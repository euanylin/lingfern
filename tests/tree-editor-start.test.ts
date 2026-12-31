import { afterEach, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { initialTree } from '../src/app/structure/initialTree';
import { editableTree } from '../src/app/StructureTools';
import { createTreeAnalysis, type TreeAnalysisRequest } from '../src/data/treeAnalysis';
import { drawTree, exampleSentence, exampleTree, isWrittenTreeInput, projectTreeInput, writtenTreeInputHint } from '../src/shared/tree';
import { withSentencePos } from '../src/shared/tree-parse';
import { posLookup, type PosLookup } from '../src/shared/wordnet-pos';
import { drawBrackets, treeInputHint } from '../src/shared/tree-notation';
import { diagramSample } from '../src/shared/tree-validation';
import { resolveLanguage } from '../src/shared/tree-language';
import { detectSample } from '../src/shared/tree-detector';
import { englishWords } from '../src/shared/tree-language-sample';
import { fallbackPos } from '../src/shared/tree-lexicon';
import { commonTreeWords } from '../src/shared/tree-common-words';

afterEach(() => vi.unstubAllGlobals());

it('starts with the full parser example on a fresh editable board', () => {
  const expected = editableTree(exampleTree(), exampleSentence);
  const first = initialTree();
  expect(first).toStrictEqual(expected);
  first.nodes[0].label = 'changed';
  first.analysis.language = 'fr';
  expect(initialTree()).toStrictEqual(expected);
});

it('defers ambiguous wrapped input to the same lexicon and chart as a submitted sentence', () => {
  for (const input of ['Birds fly.', '[S [NP Birds] [VP fly]]', 'NP\n  N', 'John left\n  after lunch.', '(Yesterday) John left.']) {
    expect(treeInputHint(input)).toBe(writtenTreeInputHint(input));
    expect(treeInputHint(input)).toBe(isWrittenTreeInput(input));
  }
  for (const input of ['John left\n  yesterday', 'John left\n  teapot']) expect(treeInputHint(input)).toBeUndefined();
  expect(writtenTreeInputHint('John left\n  teapot')).toBe(true);
  expect(isWrittenTreeInput('John left\n  teapot')).toBe(true);
  expect(isWrittenTreeInput('John left\n  yesterday')).toBe(false);
});

it('uses the same bracket grammar for immediate editing, including roles and coindices', () => {
  for (const text of ['[S [NP Birds] [VP fly]]', '(S (NP@subject The birds) (VP fly))', '[CP [WHNP_1 Who] [TP you [VP saw t_1]]]']) {
    for (const merge of [true,false]) expect(drawBrackets(text,merge)).toStrictEqual(drawTree(text,'constituency',undefined,merge));
  }
});

class TestWorker extends EventTarget {
  requests: TreeAnalysisRequest[] = [];
  terminate = vi.fn();
  postMessage(request:TreeAnalysisRequest) { this.requests.push(request); }
  reply(index:number, value:boolean | string) {
    this.dispatchEvent(new MessageEvent('message',{data:{id:this.requests[index].id,value}}));
  }
}

it('uses the same language routing for a preview, a chart and a saved diagram', async () => {
  vi.stubGlobal('Worker',class extends TestWorker {
    override postMessage(request:TreeAnalysisRequest) {
      super.postMessage(request);
      if (request.kind === 'english') this.reply(this.requests.length-1,englishWords(request.input,fallbackPos));
      if (request.kind === 'detect') this.reply(this.requests.length-1,detectSample(request.input.sample,request.input.english));
    }
  });
  const session = createTreeAnalysis(), signal = new AbortController().signal;
  for (const text of ['Birds fly.', 'The man who caught the ball is my uncle', 'کتاب', '中文', '紅い鳥', 'Жизнь прекрасна',
    'Hello!', 'Bonjour tout le monde', 'Hujambo watoto shuleni', 'bisa karena', '¡Qué bonito!', '...']) {
    expect(await session.resolveLanguage('auto',text,signal)).toEqual(resolveLanguage('auto',text));
  }
  expect(await session.resolveLanguage('zh-Hant','Birds fly.',signal)).toEqual({language:'zh-Hant',autoLanguage:false});
  session.dispose();
});

it('accepts only attested shortcuts and edits common bracket terminals synchronously', () => {
  expect([...commonTreeWords].filter(word => !fallbackPos(word))).toEqual([]);
  const session = createTreeAnalysis(), signal = new AbortController().signal;
  for (const text of ['A B C','the cat','Birds fly']) {
    expect(session.resolveLanguage('auto',text,signal)).toEqual(resolveLanguage('auto',text));
  }
  session.dispose();
});

it('reuses a completed language check for arrow edits only while the sample and session match', async () => {
  const requests: TreeAnalysisRequest[] = [];
  vi.stubGlobal('Worker',class extends TestWorker {
    override postMessage(request:TreeAnalysisRequest) {
      super.postMessage(request);
      requests.push(request);
      this.reply(this.requests.length-1,request.kind === 'english' ? false : 'en');
    }
  });
  const session = createTreeAnalysis(), signal = new AbortController().signal;
  const sample = (arrow:string) => diagramSample(drawBrackets(`[S [NP_i Kim] [VP [V^0 saw] [NP the book ${arrow}]]]`,true));
  expect(sample('->1')).toBe('Kim saw the book');
  const first = await session.resolveLanguage('auto',sample('->1'),signal);
  expect(requests.map(r=>r.kind)).toEqual(['english','detect']);
  for (const arrow of ['<-1','<>2']) expect(session.resolveLanguage('auto',sample(arrow),signal)).toEqual(first);
  expect(session.resolveLanguage('fr',sample('->1'),signal)).toEqual({autoLanguage:false,language:'fr'});
  expect(requests).toHaveLength(2);
  await session.resolveLanguage('auto',sample('->1')+' again',signal);
  expect(requests).toHaveLength(4);
  session.dispose();
  await session.resolveLanguage('auto',sample('->1')+' again',signal);
  expect(requests).toHaveLength(6);
  session.dispose();
});

it('skips only equivalent WordNet readings and expands the index for a different tokenization', async () => {
  const read = (name:string) => readFileSync('public/dictionary/oewn-2025/' + name, 'utf8');
  const buckets = new Map([...'abcdefghijklmnopqrstuvwxyz0'].map(letter => [letter,JSON.parse(read('pos-'+letter+'.json'))]));
  const full = posLookup(buckets,JSON.parse(read('forms.json')));
  const mismatches = [...commonTreeWords].filter(word => JSON.stringify(full(word)) !== JSON.stringify(fallbackPos(word)));
  expect(mismatches).toEqual([]);
  const requests:string[] = [];
  vi.stubGlobal('fetch', async (url:string) => {
    const name = url.split('/').at(-1)!;
    requests.push(name);
    return new Response(read(name));
  });
  for (const source of ['Birds fly.', 'The little birds that arrived in the garden this morning are singing.']) {
    const draw = (pos?:PosLookup) => projectTreeInput(source,'constituency',pos);
    expect(await withSentencePos(source,draw)).toStrictEqual(draw(full));
    if (source === 'Birds fly.') expect(requests).toEqual([]);
  }
  expect(requests).toContain('pos-t.json');
  // "are" gets "be" from the tiny cross-letter index.
  expect(requests).not.toContain('pos-b.json');
  expect(requests).not.toContain('pos-g.json');
  expect(requests).not.toContain('pos-f.json');
  expect(await withSentencePos('Birds fly.', pos => pos?.('flight'))).toEqual(full('flight'));
  expect(requests).toContain('pos-f.json');
  await expect(withSentencePos('Birds fly.', () => { throw new Error('TREE_TOO_BIG'); })).rejects.toThrow('TREE_TOO_BIG');
});

it('does not confuse a late hint with a submitted chart or terminate it when the hint expires', async () => {
  const workers: TestWorker[] = [];
  vi.stubGlobal('Worker',class extends TestWorker { constructor() { super(); workers.push(this); } });
  const session = createTreeAnalysis(), preview = new AbortController(), submit = new AbortController();
  session.prepare();
  expect(workers[0].requests).toEqual([{kind:'prepare'}]);
  workers[0].requests.length = 0;
  const hint = session.run('english',['birds'],preview.signal);
  const parse = session.run('classify','John left\n  yesterday',submit.signal);
  preview.abort();
  await expect(hint).rejects.toThrow('TREE_PARSE');
  workers[0].reply(0,true);
  workers[0].reply(1,false);
  await expect(parse).resolves.toBe(false);
  expect(workers[0].terminate).not.toHaveBeenCalled();
  const pending = session.run('draw',{source:'Birds fly.',form:'constituency',dictionary:false},submit.signal);
  submit.abort();
  await expect(pending).rejects.toThrow('TREE_PARSE');
  expect(workers[0].terminate).toHaveBeenCalledOnce();
  const next = session.run('english',['birds'],new AbortController().signal);
  workers[0].reply(2,false);
  workers[1].reply(0,true);
  await expect(next).resolves.toBe(true);
  session.dispose();
});

it('restores a saved board without loading analysis and falls back locally for older diagrams', async () => {
  const attempts = vi.fn();
  vi.stubGlobal('Worker',class { constructor() { attempts(); throw Error('Worker unavailable'); } });
  const session = createTreeAnalysis(), controller = new AbortController();
  const initial = initialTree();
  expect(await session.editableTree(initial,'different draft',controller.signal)).toStrictEqual(initial);
  expect(attempts).not.toHaveBeenCalled();
  for (const text of ['[S [NP Birds] [VP fly]]','[S [NP 彼女] [VP 走る]]','[S Bonjour]','[S Uncatalogued]']) {
    const diagram = drawBrackets(text,true);
    expect(await session.editableTree(diagram,text,controller.signal)).toStrictEqual(editableTree(diagram,text));
  }
  expect(attempts).toHaveBeenCalledTimes(2);
  controller.abort();
  await expect(session.editableTree(initial,'',controller.signal)).rejects.toThrow();
  session.dispose();
});

it('skips speculative grammar work when the device requests data saving', () => {
  const worker = vi.fn();
  vi.stubGlobal('navigator',{connection:{saveData:true}});
  vi.stubGlobal('Worker',worker);
  const session = createTreeAnalysis();
  session.prepare();
  expect(worker).not.toHaveBeenCalled();
  session.dispose();
});
