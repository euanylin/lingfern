import { expect, it, vi } from 'vitest';
import { createTreeAnalyzerSession, treeAnalyzers, wordLanguage, writtenWord, type SyntaxInput, type TreeAnalyzers, type WordInput } from '../src/data/treeAnalyzers';
import { createTreeAnalysis } from '../src/data/treeAnalysis';
import { parseTarget } from '../src/app/structure/context';
import { blankTree, treeForms, type TreeDiagram } from '../src/shared/tree-diagram';
import { projectTreeInput, type ProjectedTree } from '../src/shared/tree';
import { inputTreePlan } from '../src/shared/tree-agent';
import { theoryPresets } from '../src/shared/tree-theory';
import { assistantProtocol } from '../worker/assistant';

it('can register syntax by form separately from morphology, with regional overrides',()=>{
  const english = treeAnalyzers('en-US','dependency');
  expect(english.syntax).toBeTypeOf('function');
  expect(english.morphology).toBeTypeOf('function');
  const registry = new Map<string,TreeAnalyzers>([
    ['zh',{syntax:english.syntax,forms:['constituency']}],
    ['zh-Hant',{morphology:english.morphology}],
  ]);
  expect(treeAnalyzers('zh-Hans','constituency',registry).syntax).toBe(english.syntax);
  expect(treeAnalyzers('zh-Hans','dependency',registry).syntax).toBeUndefined();
  expect(treeAnalyzers('zh-Hant','constituency',registry).morphology).toBe(english.morphology);
  expect(treeAnalyzers('zh-hant-TW','constituency',registry)).toEqual({syntax:english.syntax,morphology:english.morphology});
  expect(treeAnalyzers('ja','constituency',registry)).toEqual({});
});

const signal = new AbortController().signal;
const leaf = (label:string):TreeDiagram=>({root:'a',nodes:[{id:'a',label,children:[]}]});
const session = (entries:[string,TreeAnalyzers][])=>createTreeAnalyzerSession(createTreeAnalysis(),new Map(entries));

it('plans by script, region, form and convention without loading models or losing the requested tag',async()=>{
  const dependency = vi.fn(async()=>({analyze:()=>({diagram:blankTree('dependency')})}));
  const analyze = vi.fn(({source}:SyntaxInput)=>({diagram:leaf(source)}));
  const syntax = vi.fn(async()=>({analyze}));
  const word = vi.fn(({source}:WordInput)=>[leaf(source)]);
  const morphology = vi.fn(async()=>({analyze:word}));
  const regional = vi.fn(async()=>({analyze:word}));
  const local = session([
    ['zh',{syntax,forms:['constituency'],morphology,conventions:['standard']}],
    ['zh-Hant',{syntax:dependency,forms:['dependency']}],
    ['zh-Hant-TW',{morphology:regional,conventions:['zero']}],
  ]);
  const language='zh-Hant-TW';
  const sentence=local.syntax(language,'我讀書','constituency');
  const standard=await local.morphology(language,'讀者',{convention:'standard',pos:'N',context:'一位讀者'});
  const zero=await local.morphology(language,'讀者',{convention:'zero'});
  expect(local.syntax(language,'我讀書','dependency').run).toBeTypeOf('function');
  expect(local.syntax(language,'我讀書','ccg').run).toBeUndefined();
  expect((await local.morphology(language,'讀者',{convention:'unknown'})).run).toBeUndefined();
  for (const load of [syntax,dependency,morphology,regional]) expect(load).not.toHaveBeenCalled();
  await sentence.run!(signal);
  expect(analyze).toHaveBeenCalledWith(expect.objectContaining({source:'我讀書',language,form:'constituency'}));
  const [result] = await standard.run!(signal);
  expect(result.analysis).toMatchObject({original:'讀者',language,autoLanguage:false,mode:'morphology',convention:'standard',pos:'N',context:'一位讀者'});
  expect(word).toHaveBeenCalledWith(expect.objectContaining({source:'讀者',language,convention:'standard',pos:'N',context:'一位讀者'}));
  await zero.run!(signal);
  expect(morphology).toHaveBeenCalledTimes(1);
  expect(regional).toHaveBeenCalledTimes(1);
  expect(dependency).not.toHaveBeenCalled();
});

it('prefers detected local words, respects manual choices and leaves conflicting dictionaries undecided',async()=>{
  const recognizesWord = vi.fn(async()=>true);
  const known = {recognizesWord,morphology:async()=>({analyze:()=>[leaf('bonjour')]})};
  const registry = new Map<string,TreeAnalyzers>([['fr',known],['de',known]]);
  expect(await wordLanguage('auto','bonjour','standard',registry)).toEqual({autoLanguage:true,language:'fr'});
  expect(await wordLanguage('es','bonjour','standard',registry)).toEqual({autoLanguage:false,language:'es'});
  expect(recognizesWord).not.toHaveBeenCalled();
  expect(await wordLanguage('auto','hola','standard',registry)).toEqual({autoLanguage:true,language:'es'});
  expect(recognizesWord).toHaveBeenCalledTimes(2);
});

it('keeps engines scoped to an editor and language and disposes late loads without running them',async()=>{
  const dispose=vi.fn(), analyze=vi.fn(({source}:SyntaxInput)=>({diagram:leaf(source)}));
  const syntax=vi.fn(async()=>({analyze,dispose}));
  const local=session([['zh',{syntax}]]);
  await local.syntax('zh-Hant','讀','constituency').run!(signal);
  local.dispose('constituency');
  await local.syntax('zh-Hant','寫','constituency').run!(signal);
  expect(syntax).toHaveBeenCalledTimes(1);
  expect(dispose).toHaveBeenCalledWith('constituency');
  await local.syntax('zh-Hans','写','constituency').run!(signal);
  expect(syntax).toHaveBeenCalledTimes(2);
  expect(dispose).toHaveBeenCalledWith(undefined);
  const late = local.syntax('zh','旧','constituency').run!(signal);
  local.dispose();
  await expect(late).rejects.toMatchObject({name:'AbortError'});
  expect(analyze).toHaveBeenCalledTimes(3);
  expect(dispose).toHaveBeenCalledTimes(4);
});

it('distinguishes missing support, local failure and an obsolete analysis that ignores its abort signal',async()=>{
  const pending=Promise.withResolvers<TreeDiagram[]>();
  const started=Promise.withResolvers<void>();
  const local=session([['ja',{
    syntax:async()=>{throw Error('offline');},
    morphology:async()=>({analyze:()=>{started.resolve();return pending.promise;}}),
  }]]);
  expect(local.syntax('ko','책','constituency').run).toBeUndefined();
  await expect(local.syntax('ja','本','constituency').run!(signal)).rejects.toThrow('offline');
  const controller=new AbortController();
  const plan=await local.morphology('auto','読む',{convention:'standard'});
  expect(plan.resolved).toEqual({language:'ja',autoLanguage:true});
  const result=plan.run!(controller.signal);
  await started.promise;
  controller.abort();
  pending.resolve([leaf('読む')]);
  await expect(result).rejects.toMatchObject({name:'AbortError'});
});

it('checks the source, graph, form, projection basis and every reading before using a local tree',async()=>{
  const diagram=leaf('我读书');
  const wrong=leaf('我书读');
  const invalid:ProjectedTree[]=[
    {diagram:wrong}, {diagram,basis:wrong}, {diagram,readings:[{diagram:wrong,reading:'other'}]},
    {diagram:{...diagram,root:'missing'}}, {diagram:{...diagram,form:'xbar'}},
    {diagram,readings:[{diagram,reading:'same'},{diagram,reading:'same'}]},
  ];
  for (const output of invalid) {
    const local=session([['zh',{syntax:async()=>({analyze:()=>output})}]]);
    await expect(local.syntax('auto','我读书','constituency').run!(signal)).rejects.toThrow();
  }
  for (const output of [[],[leaf('別の語')],[leaf('読者'),leaf('別の語')],[blankTree('dependency')]]) {
    const local=session([['ja',{morphology:async()=>({analyze:()=>output})}]]);
    const plan=await local.morphology('ja','読者',{convention:'standard'});
    await expect(plan.run!(signal)).rejects.toThrow();
  }
});

it('checks token order in unspaced dependency trees and preserves morphology in decomposed Unicode',async()=>{
  const diagram:TreeDiagram={...structuredClone(response.diagram),kind:'dependency',form:'dependency'};
  const local=session([
    ['zh',{syntax:async()=>({analyze:()=>({diagram})}),forms:['dependency']}],
    ['fr',{morphology:async()=>({analyze:()=>[leaf('école')]})}],
  ]);
  await expect(local.syntax('auto','我读书','dependency').run!(signal)).resolves.toEqual({diagram});
  diagram.nodes[2]={...diagram.nodes[2],order:4};
  await expect(local.syntax('zh','我读书','dependency').run!(signal)).rejects.toThrow('TREE_RULE');
  const plan=await local.morphology('fr','e\u0301cole',{convention:'standard'});
  expect((await plan.run!(signal))[0].analysis?.original).toBe('e\u0301cole');
});

it('accepts the English projections including multiword leaves, punctuation, bases and readings',async()=>{
  const local=session([['en',{syntax:async()=>({analyze:({source,form})=>projectTreeInput(source,form)})}]]);
  for (const form of treeForms) for (const source of ['I saw the man with a telescope.','We arrived at 7 p.m. on Monday.','She is no longer a teacher.']) {
    await expect(local.syntax('en',source,form).run!(signal)).resolves.toMatchObject({diagram:{form}});
  }
  const builtIn=createTreeAnalyzerSession(createTreeAnalysis());
  const plan=await builtIn.morphology('en-GB','unlockable',{convention:'standard',context:'can be unlocked'});
  const candidates=await plan.run!(signal);
  expect(candidates).toHaveLength(2);
  expect(candidates[0].analysis).toMatchObject({language:'en-GB',autoLanguage:false,reading:'can be unlocked'});
});

it('keeps explicit word construction local and lets a manual language override the dictionary',async()=>{
  for (const source of ['读 + 者','ev → evler','sulat -> sumulat','[N 读者]','(N 读者)']) expect(writtenWord(source)).toBe(true);
  expect(writtenWord('读者')).toBe(false);
  expect(await wordLanguage('auto','internationalisation','standard')).toMatchObject({language:'en'});
  expect(await wordLanguage('fr','internationalisation','standard')).toMatchObject({language:'fr'});
});

const target = parseTarget({...blankTree('dependency'),analysis:{
  mode:'syntax',language:'en',original:'Previous private sentence',convention:'standard',
}}, {version:4,language:'zh',autoLanguage:true});
const response = {intent:'generate',original:'我读书',diagram:{root:'b',nodes:[
  {id:'a',label:'我',role:'nsubj',order:1,children:[]},
  {id:'b',label:'读',order:2,children:['a','c']},
  {id:'c',label:'书',role:'obj',order:3,children:[]},
]}};
const parse = (value:unknown)=>inputTreePlan(JSON.stringify(value),'我读书',target,theoryPresets.basic);
it('validates dependency output against the new input without reusing the previous tree',()=>{
  expect(JSON.stringify(target)).not.toContain('Previous');
  expect(parse(response).next).toMatchObject({kind:'dependency',form:'dependency',analysis:{original:'我读书',language:'zh',autoLanguage:true}});
  expect(()=>parse({...response,language:'ja'})).toThrow('TREE_RULE');
  expect(()=>parse({...response,duration:'session'})).toThrow('TREE_SCOPE');
  expect(()=>parse({...response,original:'无关'})).toThrow('TREE_YIELD');
  expect(()=>parse({...response,diagram:{...response.diagram,nodes:response.diagram.nodes.map(n=>({...n,order:4-n.order}))}})).toThrow('TREE_YIELD');
  expect(()=>parse({intent:'undo'})).toThrow();
});

it('only advertises generation on a source submission',()=>{
  const content=JSON.stringify({module:'tree',task:'auto',sourceOnly:true});
  for(const provider of ['openai','anthropic','google','custom','deepseek'] as const) {
    const [tool]=JSON.parse(JSON.stringify(assistantProtocol('/api/ai/tree',provider,content).definitions));
    const schema=tool.function?.parameters ?? tool.input_schema ?? tool.functionDeclarations[0].parameters;
    expect(schema.properties.intent.enum).toEqual(['generate']);
    expect(schema.required).toEqual(['intent','original','diagram']);
  }
});
