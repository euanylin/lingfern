import { afterEach, expect, it, vi } from 'vitest';
import { analyzeWord, morphologyView } from '../src/shared/morphology';
import { candidateChoices } from '../src/shared/tree-candidates';
import { maxStructureLength, maxTreeSourceLength, treeJson } from '../src/shared/tree-diagram';
import { copyLabel } from '../src/shared/tree-validation';
import { languageSample } from '../src/shared/tree-language-sample';
import { drawTree, addChild, removeNode, moveNode, renameNode, treeDiagramSchema, treeForms, treeSource, layoutTree, treeSvg, type TreeDiagram } from '../src/shared/tree';
import { editStructure, treeDiff } from '../src/shared/structure-edits';
import { applySuggestions, readTreeReply, treePlan, type TreeIssue } from '../src/shared/tree-agent';
import { parseStructure } from '../src/app/StructureTools';
import { streamProvider } from '../src/app/api/provider';
import { writingRoute } from '../worker/writing';
import { lookupRecordSchema } from '../src/shared/lookupHistory';
import { languagePacks } from '../src/locales';

const english = { convention: 'standard' } as const;
const analyze = (text: string) => analyzeWord(text,english)[0];
it('keeps complete graphemes in candidate names and movement copies', () => {
  const diagram = drawTree('[S word VP]');
  const leaf = diagram.nodes.find(node => !node.children.length)!;
  const title = 'a'.repeat(79) + '🌿';
  expect(candidateChoices([{ diagram, title }])[0].label).toBe('a'.repeat(79));
  for (const suffix of ['🌿', 'e\u0301', '👩‍💻']) {
    const label = 'b'.repeat(179) + suffix;
    expect(copyLabel(diagram, { ...leaf, label }, label)).toBe('⟨' + 'b'.repeat(179) + '⟩');
  }
  const label = 'ب'.repeat(179) + '\u200cت';
  expect(copyLabel(diagram, { ...leaf, label }, label)).toBe('⟨' + 'ب'.repeat(179) + '⟩');
});

it('counts supplementary letters once when inferring the dominant script', () => {
  expect(languageSample('ax𠀀')).toMatchObject({ nonLatin: false });
});

it('keeps tree JSON readable when possible and compact enough to paste without losing annotations', () => {
  const small = analyze('happiness');
  expect(treeJson(small)).toEqual({ text: JSON.stringify(small, null, 2), tooLarge: false });

  const note = 'n'.repeat(1500);
  const leaves = Array.from({ length: 2449 }, (_, i) => ({ id: 'n' + i, label: 'Morph', children: [], morph: { note } }));
  const tree: TreeDiagram = {
    nodes: [{ id: 'root', label: 'Root', children: leaves.map(node => node.id) }, ...leaves],
    root: 'root', analysis: { mode: 'morphology', language: 'en', convention: 'standard', original: 'morph' },
  };
  const compact = JSON.stringify(tree);
  expect(compact.length).toBeLessThan(maxStructureLength);
  expect(JSON.stringify(tree, null, 2).length).toBeGreaterThan(maxStructureLength);
  const exported = treeJson(parseStructure(compact));
  expect(exported.text.length).toBeLessThanOrEqual(maxStructureLength);
  expect(exported.tooLarge).toBe(false);
  expect(parseStructure(exported.text)).toEqual(tree);

  // An edit can push even the compact form past the paste limit. Preserve a complete recovery file.
  tree.analysis!.original = 'x'.repeat(maxTreeSourceLength);
  const recovery = treeJson(tree);
  expect(recovery.tooLarge).toBe(true);
  expect(recovery.text.length).toBe(JSON.stringify(tree).length);
  expect(JSON.parse(recovery.text)).toEqual(tree);
  expect(() => parseStructure(recovery.text)).toThrow('TREE_TOO_BIG');
});

const shape = (tree: TreeDiagram, id = tree.root): string => {
  const n = tree.nodes.find(n => n.id === id)!;
  return [n.label,n.morph?.pos].filter(Boolean).join('/') + (n.children.length ? '(' + n.children.map(child => shape(tree,child)).join(' ') + ')' : '');
};
it('keeps each localized entry distinct from the syntax submode and preserves all forms', () => {
  for (const pack of Object.values(languagePacks)) {
    expect(pack.treeDiagram.title).toBe(pack.app.trees);
    expect(pack.treeDiagram.title).not.toBe(pack.structure.syntax);
    expect(pack.structure.morphology).not.toBe(pack.structure.syntax);
    for (const form of treeForms) expect(pack.treeDiagram.form[form]).toBeTruthy();
  }
  for (const form of treeForms) {
    const tree = drawTree('The cat sleeps', form);
    expect(parseStructure(JSON.stringify(tree))).toEqual(tree);
  }
  expect(parseStructure('[S [N cats] [V sleep]]').nodes.map(n => n.label)).toContain('cats');
});
it.each([
  ['cat','cat/N'], ['governmental','governmental/Adj(government/N(govern/V -ment) -al)'],
  ['blackboards','blackboards/N(blackboard/N(black/Adj board/N) -s)'],
  ['happiness','happiness/N(happy/Adj -ness)'], ['unhappiness','unhappiness/N(unhappy/Adj(un- happy/Adj) -ness)'],
  ['unhelpful','unhelpful/Adj(un- helpful/Adj(help/N -ful))'],
  ['truckdrivers','truckdrivers/N(truckdriver/N(truck/N driver/N(drive/V -er)) -s)'],
  ['sunflowerseeds','sunflowerseeds/N(sunflowerseed/N(sunflower/N(sun/N flower/N) seed/N) -s)'],
  ['writers','writers/N(writer/N(write/V -er) -s)'], ['mice','mice/N(mouse/N)'], ['went','went/V(go/V)'],
  ['running','running/V(run/V -ing)'], ['happier','happier/Adj(happy/Adj -er)'],
])('derives %s in category-sensitive steps', (word,expected) => expect(shape(analyze(word))).toBe(expected));
it('keeps the actual bases, allomorphs and surface spellings', () => {
  const tree = analyze('governmental');
  for (const [suffix,base] of [['-al','government'],['-ment','govern']]) {
    const link = tree.nodes.find(n => n.label === suffix)?.morph?.links?.[0];
    expect(link?.relation).toBe('attaches');
    expect(tree.nodes.find(n => n.id === link?.target)?.label).toBe(base);
  }
  expect(analyze('happiness').nodes[1].morph).toMatchObject({ form: 'happy', surface: 'happi', pos: 'Adj' });
  expect(analyze('impossible').nodes[1].morph).toMatchObject({ form: 'in', surface: 'im' });
  expect(analyzeWord('walks',{ ...english, pos: 'V' }).map(t => t.nodes[0].morph?.features)).toEqual(['Person=3 Number=Sing Tense=Pres','Number=Plur']);
  expect(analyze('went').nodes[0].morph?.operation).toBe('suppletion');
  expect(analyze('brunch').nodes).toHaveLength(1);
  expect(analyze('brunch').nodes[0].morph?.sources).toContain('breakfast');
  expect(analyze('lab').nodes[0].morph?.operation).toBe('clipping');
});
it('keeps the two readings separate, uses hints only to rank and shows explicit zero exponents on request', () => {
  const readings = analyzeWord('unlockable',{ ...english, context: 'cannot be locked' });
  expect(readings.map(tree => shape(tree))).toEqual(['unlockable/Adj(un- lockable/Adj(lock/V -able))','unlockable/Adj(unlock/V(un- lock/V) -able)']);
  expect(analyzeWord('unlockable',{ ...english, context: 'can be unlocked' })[0].analysis?.reading).toBe('can be unlocked');
  expect(analyzeWord('sheep',{ ...english, convention: 'zero', context: 'two sheep' })[0].nodes[2].label).toBe('∅');
  expect(analyzeWord('bottle',{ ...english, pos: 'V' })[0].nodes[0].morph?.operation).toBe('conversion');
  expect(analyzeWord('bottle',{ ...english, pos: 'V', convention: 'zero' })[0].nodes[2].label).toBe('∅');
});
it.each([
  ['copies','full'], ['copies','initial syllable'], ['inside','C₁|…'],
  ['around','a|…|b'], ['interleaves','C₁ C₂ C₃'], ['coordinate',undefined],
] as const)('preserves manual special links and annotations for %s %s through edits and JSON/sync', (relation,range) => {
  const word = '[ABC a b c]';
  const tree = editStructure(analyze(word), [{op:'set', id:'n2', morph:{links:[{ target:'n3',relation, range }]}}]);
  const link = tree.nodes.flatMap(n => n.morph?.links ?? [])[0];
  expect(link).toMatchObject({ relation, range });
  const next = moveNode(addChild(renameNode(tree,tree.root,'∅ ɲ é'),tree.root),'n2',1);
  expect(parseStructure(JSON.stringify(next))).toEqual(next);
  expect(lookupRecordSchema.parse({ kind:'tree', term:word, lookedUpAt:new Date().toISOString(), diagram:next }).diagram).toEqual(next);
  expect(treeSvg(layoutTree(morphologyView(next,true)),{ line:'#123456' })).toContain('∅ ɲ é');
  expect(treeDiagramSchema.safeParse(removeNode(next,link.target)).success).toBe(true);
});
it('keeps the English analysis locale and avoids false etymologies or guessed suffixes', () => {
  expect(analyze('cat').analysis?.language).toBe('en');
  expect(analyze('[pʰ α₁ é]').nodes.map(n => n.label)).toEqual(['pʰ','α₁','é']);
  // OEWN now supplies construct%2 as the verbal parent of constructor%1.
  // Retain the prototype-key guard with unattested strings.
  expect(shape(analyze('constructor'))).toBe('constructor/N(construct/V -or)');
  for (const word of ['xyzment','corner','butter','only','rugged','catment','Qwertyish','toString','valueOf','unblackboards','walkedness']) {
    const tree = analyze(word);
    expect(tree.nodes).toHaveLength(1);
    expect(tree.analysis?.uncertain).toBe(true);
    expect(tree.nodes[0].label).toBe(word);
  }
  for (const word of ['', '   ', 'un ++ lock', 'a word', '[x', '1a', 'a'.repeat(201)]) expect(() => analyze(word)).toThrow();
  expect(shape(analyze('govern → government → governmental'))).toBe(shape(analyze('governmental')));
  expect(shape(analyze('a + b + c'))).toBe('abc(a b c)');
  expect(shape(analyze('[ABC a b c]'))).toBe('ABC(a b c)');
});
it('validates referenced nodes, cycles and selection boundaries before committing a single transaction', () => {
  const tree = analyze('blackboards');
  const snapshot = structuredClone(tree);
  const edited = editStructure(tree,[{ op:'wrap',id:'mid',child:'n3',label:'A' },{ op:'set',id:'mid',morph:{ pos:'Adj',roles:'base, stem',note:'test' } }],'n2');
  expect(edited.nodes.find(n => n.id === 'mid')?.children).toEqual(['n3']);
  const copied = editStructure(edited,[{op:'copy',id:'n2',parent:'n1'}]);
  expect(copied.nodes.at(-2)?.morph?.links?.[0]?.target).not.toBe('n4');
  expect(treeDiff(tree,edited).join(' ')).toContain('mid');
  expect(() => editStructure(tree,[{op:'set',id:'n1',label:'bad'}],'n2')).toThrow();
  expect(() => editStructure(tree,[{op:'set',id:'n2',label:'ok'},{op:'move',id:'n2',parent:'n3'}])).toThrow();
  expect(() => editStructure(tree,[{op:'set',id:'n1',morph:{links:[{target:'bad',relation:'copies'}]}}])).toThrow();
  expect(() => editStructure(tree,[{op:'add',id:'n2',parent:'n1',label:'bad'}])).toThrow();
  expect(tree).toEqual(snapshot);
});
it('rejects a malformed group as a whole and never executes a nested example', () => {
  const tree = drawTree('[S NP VP]');
  const edit = {op:'set',id:'n2',label:'X'};
  const item = {node:'n2',severity:'error',reason:'category',edits:[edit]};
  const valid = {answer:'Changed',items:[item]};
  for (const value of [
    {example:valid}, { ...valid, items:[item,{...item, edits:[null]}] },
    { ...valid, edits:[edit] }, { ...valid, changes:[edit] }, { ...valid, items:[{...item, edits:[{...edit,operation:'remove'}]}] },
    { ...valid, items:[{...item, edits:[edit], operations:[]}] },
  ]) expect(() => readTreeReply(JSON.stringify(value),'fix',tree)).toThrow();
  expect(() => readTreeReply(JSON.stringify(valid)+'\n'+JSON.stringify(valid),'fix',tree)).toThrow();
  expect(tree.nodes[1].label).toBe('NP');
});

it('distinguishes a new id from a label on a different node in the same set of commands', () => {
  const tree = drawTree('[S word VP]');
  const reply = readTreeReply(JSON.stringify({answer:'Add layer',edits:[
    {op:'wrap',child:'n3 · VP',id:'word',label:'VP'},
    {op:'set',id:'word',label:'New layer'},
  ]}),'fix',tree,'n3');
  const changed = applySuggestions(tree,reply.items,'n3');
  expect(changed.nodes.find(node=>node.id==='n2')?.label).toBe('word');
  expect(changed.nodes.find(node=>node.id==='word')?.label).toBe('New layer');
  expect(()=>readTreeReply(JSON.stringify({answer:'Rename',edits:[{op:'set',id:'n3 · Another',label:'X'}]}),'fix',tree)).toThrow();
});

it('accepts explicit commands only, rejects ambiguous or conflicting changes and withholds unconfirmed changes', () => {
  const tree = drawTree('[S NP VP]');
  const issue: TreeIssue = { node:'n2',severity:'error',reason:'reason',edits:[{op:'set',id:'n2',label:'X'}] };
  const raw = JSON.stringify({answer:'Checked',items:[issue]});
  expect(readTreeReply(raw,'ask',tree).items).toEqual([]);
  expect(readTreeReply('{"answer":"Two children"}','ask',tree)).toEqual({answer:'Two children',items:[]});
  expect(readTreeReply('{"answer":"Read only","edits":[{"op":"remove","id":"n2"}]}','ask',tree))
    .toEqual({answer:'Read only',items:[]});
  const added = readTreeReply(JSON.stringify({answer:'Added',edits:[{op:'add',parent:'S',id:'n4',label:'Adv'}]}),'fix',tree);
  expect(added.items[0].node).toBe('n1');
  expect(applySuggestions(tree,added.items).nodes.at(-1)?.label).toBe('Adv');
  expect(readTreeReply(raw,'review',tree).items).toEqual([issue]);
  const fenced = 'Use this change:\n```json\n' + JSON.stringify({ answer: 'Renamed', items: [{ node: 'NP', severity: 'Error', reason: 'category', edits: [{ operation: 'set', id: 'NP', label: 'Nom' }] }] }) + '\n```';
  expect(readTreeReply(fenced, 'fix', tree).items[0]).toMatchObject({ node: 'n2', severity: 'error', edits: [{ op: 'set', id: 'n2', label: 'Nom' }] });
  expect(readTreeReply(JSON.stringify({ answer: 'Label', edits: [{ op: 'set', id: 'VP', label: 'Verb' }] }), 'review', tree).items[0]).toMatchObject({ node: 'n3', edits: [{ op: 'set', id: 'n3', label: 'Verb' }] });
  expect(tree.nodes.map(node => node.label)).toEqual(['S', 'NP', 'VP']);
  expect(treePlan('No change required.','auto',tree).kind).toBe('discussion');
  expect(()=>treePlan('I have updated your tree.','auto',tree)).toThrow('UNCONFIRMED_RESULT');
  expect(() => applySuggestions(tree,[issue,issue])).toThrow();
  expect(applySuggestions(tree,[issue]).nodes[1].label).toBe('X');
  expect(tree.nodes[1].label).toBe('NP');
});
afterEach(() => vi.unstubAllGlobals());
it('uses the Writing gateway with a separate instruction and keeps synthetic credentials outside the model body', async () => {
  const body = { key:'synthetic-credential',provider:'custom',baseUrl:'https://gateway.example.com/v1',model:'review',messages:[{role:'user',content:'{"task":"review"}'}] };
  const request = (input: unknown) => new Request('https://lingfern.com/api/ai/tree',{method:'POST',headers:{Origin:'https://lingfern.com','Content-Type':'application/json'},body:JSON.stringify(input)});
  const upstream = vi.fn(async (_url: string, init: RequestInit) => {
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer ' + body.key);
    expect(String(init.body)).not.toContain(body.key);
    expect(JSON.parse(String(init.body)).messages[0].content).toContain('structure-tree');
    return Response.json({ choices:[{ message:{ content:'Answer' } }] });
  });
  vi.stubGlobal('fetch',upstream);
  expect((await writingRoute(request({ ...body, messages:[{role:'user',content:body.key}] }),{}))?.status).toBe(400);
  const reply = await writingRoute(request(body),{});
  expect(upstream).toHaveBeenCalledTimes(1);
  vi.stubGlobal('fetch',async () => reply);
  expect(await streamProvider('/api/ai/tree',body,new AbortController().signal)).toBe('Answer');
});

it('respects spelling, ambiguity and unknown attachment in segmented input', () => {
  expect(shape(analyze('happy + -ness'))).toBe(shape(analyze('happiness')));
  expect(analyzeWord('un- + lock + -able',english)).toHaveLength(2);
  expect(shape(analyze('govern + ment + al'))).toBe(shape(analyze('governmental')));
  expect(analyze('a + b + c').analysis?.uncertain).toBe(true);
  expect(analyze('brightly').nodes[1].morph?.pos).toBe('Adj');
  expect(analyze('elephants').nodes[1].morph?.pos).toBe('N');
  expect(analyze('elephants').analysis?.uncertain).toBe(true);
  expect(analyze('news').nodes).toHaveLength(1);
});

it.each([
  ['cranberries', 'cranberries/N(cranberry/N(cran berry/N) -s)'],
  ['embolden', 'embolden/V(bold/Adj em-…-en)'],
  ['emboldened', 'emboldened/V(embolden/V(bold/Adj em-…-en) -ed)'],
  ['fan-damn-tastic', 'fan-damn-tastic/Adj(fantastic/Adj ⟨damn⟩)'],
  ['salad-salad', 'salad-salad/N(salad salad/N)'],
  ['book-shmook', 'book-shmook/N(book/N shmook)'],
  ['nationalization', 'nationalization/N(nationalize/V(national/Adj(nation/N -al) -ize) -ation)'],
  ['tying', 'tying/V(tie/V -ing)'],
  ['friendliness', 'friendliness/N(friendly/Adj(friend/N -ly) -ness)'],
  ['teachers', 'teachers/N(teacher/N(teach/V -er) -s)'],
  ['oxen', 'oxen/N(ox/N -en)'],
])('covers English processes in %s without conflating spelling and dominance', (text, expected) => {
  expect(shape(analyze(text))).toBe(expected);
});
it('attaches copied ranges, insertion and discontinuous exponents without making extra parents', () => {
  const cran = analyze('cranberry').nodes[1].morph;
  expect(cran?.roles).toContain('bound');
  expect(cran?.gloss).toBeUndefined();
  for (const [word,relation,range] of [['salad-salad','copies','full'],['book-shmook','copies','ook'],['fan-damn-tastic','inside','fan·tastic'],['embolden','around','0…4']]) {
    const tree = analyze(word);
    const link = tree.nodes.flatMap(node => node.morph?.links ?? [])[0];
    expect(link).toMatchObject({relation,range});
    expect(tree.nodes.find(n => n.id === link.target)?.morph?.roles).toContain('base');
    expect(tree.analysis?.uncertain).toBe(true);
    expect(morphologyView(tree,true).nodes.map(n => n.label).join(' ')).toContain(range);
  }
  expect(analyze('is').nodes[0].morph?.features).toBe('Tense=Pres Person=3 Number=Sing');
  expect(analyzeWord('walks',{...english, pos:'verb'})[0].nodes[0].morph?.pos).toBe('V');
  for (const text of ['goesed','wenting','cat-catx','back-zz-tastic','cran','singsed','swimmed']) {
    expect(analyze(text).nodes).toHaveLength(1);
    expect(analyze(text).analysis?.uncertain).toBe(true);
  }
});


it('handles leaf splitting, copies, wrapping and collapsing without changing secondary-link identity', () => {
  const tree = analyze('blackboards');
  const layered = editStructure(tree,[{op:'wrap',child:'n2',id:'level',label:'Stem'}],'n2');
  expect(layered.nodes[0].children).toEqual(['level','n5']);
  expect(layered.nodes.find(n=>n.id==='level')?.children).toEqual(['n2']);
  expect(() => editStructure(tree,[{op:'wrap',child:'n2',id:'level',label:'Stem'},{op:'set',id:'n1',label:'outside'}],'n2')).toThrow();
  const copied = editStructure(tree,[{op:'copy',id:'n2',parent:'n1'}]);
  const top = copied.nodes.find(n=>n.id===copied.nodes[0].children[2])!;
  const [first,second] = top.children;
  expect(copied.nodes.find(n=>n.id===first)?.morph?.links?.[0]).toEqual({target:second,relation:'modifies',range:undefined});
  expect([first,second]).not.toContain('n4');
  const split = editStructure(tree,[{op:'split',id:'n3',labels:['A','B','C']}]);
  const moved = editStructure(split,[{op:'move',id:split.nodes[2].children[2],parent:'n4'}]);
  expect(moved.nodes[2].children).toHaveLength(2);
  expect(moved.nodes[3].children).toHaveLength(1);
  const merged = editStructure(moved,[{op:'merge',id:'n2',label:'compound'}]);
  expect(merged.nodes.map(n=>n.label)).toEqual(['blackboards','compound','-s']);
  expect(merged.nodes[2].morph?.links?.[0].target).toBe('n2');
});
it('combines disjoint field changes, but rejects an incompatible group atomically', () => {
  const tree = analyze('went');
  const change = (morph: {pos?: string; note?: string}): TreeIssue => ({ node:'n2', severity:'error', reason:'synthetic',
    edits:[{op:'set',id:'n2',morph}] });
  const changed = applySuggestions(tree,[change({pos:'Verb'}),change({note:'lexeme'})]);
  expect(changed.nodes[1].morph).toMatchObject({pos:'Verb',note:'lexeme'});
  expect(treeDiff(tree,changed)).toEqual(['n2 · pos · V → Verb','n2 · note · ∅ → lexeme']);
  expect(() => applySuggestions(tree,[change({pos:'Verb'}),change({pos:'Noun'})])).toThrow('TREE_CONFLICT');
  const reset = change({ pos: 'V', note: 'lexeme' });
  expect(() => applySuggestions(tree, [change({ pos: 'Verb' }), reset])).toThrow('TREE_CONFLICT');
  expect(tree.nodes[1].morph?.pos).toBe('V');
  expect(() => editStructure(tree,[{op:'set',id:'n2',role:'dep'}])).toThrow();
  expect(() => readTreeReply(JSON.stringify({answer:'ok',items:[{...change({pos:'X'}),edits:[{op:'set',id:'n2',analysis:{mode:'syntax'}}]}]}),'fix',tree)).toThrow();
});

it('distinguishes morphology link targets even when their plain labels coincide', () => {
  const change = (relation: string, target: string, range?: string): TreeIssue => ({
    node: 'n2', severity: 'error', reason: 'synthetic',
    edits: [{ op: 'set', id: 'n2', morph: { links: [{ relation, target, range }] } }],
  });
  const tree = editStructure(analyze('[ABC a b c]'), change('copies', 'n3', 'n4').edits);
  const update = change('copies n3', 'n4');
  const revised = editStructure(tree, update.edits);
  expect(treeDiff(tree, revised)).toHaveLength(1);
  expect(applySuggestions(tree, [update])).toEqual(revised);
  expect(() => applySuggestions(tree, [change('modifies', 'n3'), update])).toThrow('TREE_CONFLICT');
});


it('distinguishes personal case, context-sensitive her and the past participle', () => {
  expect(analyze('him').nodes[0].morph).toMatchObject({ pos:'Pron', features:'Person=3 Number=Sing Gender=Masc Case=Acc', sources:'he ↔ him' });
  const her = analyzeWord('her',{...english,context:'her book'});
  expect(her.map(t => t.nodes[0].morph?.pos)).toEqual(['Det','Pron']);
  expect(analyze('walked').nodes[0].morph?.features).toBe('Tense=Past');
  const walked = analyzeWord('walked',{...english,context:'they have walked home'})[0];
  for (const n of [walked.nodes[0],walked.nodes[2]]) expect(n.morph?.features).toContain('VerbForm=Part');
  expect(analyzeWord('walks',{...english,pos:'noun'})[0].nodes[0].morph?.features).toBe('Number=Plur');
});

it.each(['openai','anthropic','google','deepseek','custom'] as const)(
  'sends a tree through the %s Worker adapter using only authentication headers for the key',async provider => {
    const key = 'synthetic-private-auth-only';
    const body = {
      provider, key, ...(provider==='anthropic' && {anthropicMaxTokens:64000}), model:provider === 'deepseek' ? 'deepseek-chat' : 'test-model',
      ...(provider === 'custom' ? {baseUrl:'https://gateway.example.com/v1'} : {}),
      messages:[{role:'user',content:JSON.stringify({task:'ask',tree:analyze('happiness')})}],
    };
    const replies = ['English ', 'analysis.'];
    const upstream = vi.fn<(url:string, init:RequestInit) => Promise<Response>>(async () => {
      const events = replies.map((text,index) => provider === 'google'
        ? {candidates:[{content:{parts:[{text}]},finishReason:index ? 'STOP' : undefined}]}
        : provider === 'anthropic' ? {type:'content_block_delta',delta:{type:'text_delta',text}}
        : {choices:[{delta:{content:text},finish_reason:index ? 'stop' : null}]});
      const end = provider === 'anthropic' ? 'data: {"type":"message_stop"}\n\n' : 'data: [DONE]\n\n';
      return new Response(events.map(event => 'data: ' + JSON.stringify(event) + '\n\n').join('') + end,
        {headers:{'Content-Type':'text/event-stream'}});
    });
    vi.stubGlobal('fetch',upstream);
    const response = await writingRoute(new Request('https://lingfern.com/api/ai/tree',{method:'POST',
      headers:{Origin:'https://lingfern.com','Content-Type':'application/json'}, body:JSON.stringify(body),
    }),{});
    expect(response?.status).toBe(200);
    expect(response?.headers.get('Cache-Control')).toContain('no-store');
    expect(upstream).toHaveBeenCalledOnce();
    const [url,request] = upstream.mock.calls[0];
    const header = provider === 'anthropic' ? 'x-api-key' : provider === 'google' ? 'x-goog-api-key' : 'Authorization';
    expect(new Headers(request.headers).get(header)).toBe((header === 'Authorization' ? 'Bearer ' : '') + key);
    expect(url).not.toContain(key);
    expect(String(request.body)).not.toContain(key);
    expect(String(request.body)).toContain('structure-tree editor');
    expect(String(request.body)).toContain('happiness');
    expect(String(request.body)).not.toContain('writing assistant');
    vi.stubGlobal('fetch',async () => response);
    const streamed:string[] = [];
    expect(await streamProvider('/api/ai/tree',body,new AbortController().signal,text=>streamed.push(text))).toBe('English analysis.');
    expect(streamed).toEqual(['English ','English analysis.']);
  });

it('keeps category evidence separate from an unsupported root analysis', () => {
  const tree = analyze('tiger');
  expect(tree.nodes).toHaveLength(1);
  expect(tree.nodes[0].morph).toMatchObject({pos:'N'});
  expect(tree.nodes[0].morph?.roles).toBeUndefined();
  expect(tree.analysis?.uncertain).toBe(true);
  expect(analyze('stronger').nodes[0].morph?.features).toBe('Degree=Cmp');
  expect(analyze('strongest').nodes[0].morph?.features).toBe('Degree=Sup');
  expect(shape(analyze('impossibly'))).toBe('impossibly/Adv(impossible/Adj(im- possible/Adj) -ly)');
  expect(shape(analyze('internationalization'))).toBe('internationalization/N(internationalize/V(international/Adj(inter- national/Adj(nation/N -al)) -ize) -ation)');
  expect(analyzeWord('undoable').map(tree => tree.analysis?.reading)).toEqual(['cannot be done','can be undone']);
});

it.each([['write','wrote','written'],['eat','ate','eaten'],['give','gave','given'],['go','went','gone'],
  ['build','built','built'],['speak','spoke','spoken'],['rewrite','rewrote','rewritten'],['choose','chose','chosen']])(
  'uses inflectional evidence for %s and allows a participle with the same spelling as a preterite', (base, past, part) => {
    const first = analyzeWord(past,{...english,context:'yesterday'})[0];
    const second = analyzeWord(part,{...english,context:'they have ' + part})[0];
    for (const tree of [first,second]) {
      expect(tree.nodes[1].label).toBe(base);
      expect(tree.nodes[1].morph?.roles).toContain('stem');
    }
    expect(first.nodes[0].morph?.features).toBe('Tense=Past');
    expect(second.nodes[0].morph?.features).toBe('VerbForm=Part Tense=Past');
    if (past === part) expect(analyzeWord(past)).toHaveLength(2);
    expect(analyze(base + 'ed').nodes).toHaveLength(1);
  });

it.each([
  ['governmental','[Adj [N [V govern] [Suffix -ment]] [Suffix -al]]'],
  ['blackboards','[N [N [Adj black] [N board]] [Suffix -s]]'],
  ['happiness','[N [Adj happy] [Suffix -ness]]'],
  ['unhappy','[Adj [Prefix un-] [Adj happy]]'],
  ['cat','[N cat]'],
  ['went','[V|went [V go]]'],
  ['[ABC a b c]','[ABC a b c]'],
])('copies %s as labelled, re-readable square brackets', (word,expected) => {
  const source = treeSource(analyze(word));
  expect(source).toBe(expected);
  expect(treeSource(analyze(source))).toBe(source);
});

it('preserves custom morphology labels and quotes edited leaves in bracket text', () => {
  const tree = renameNode(renameNode(analyze('happiness'),'n1','Noun'),'n2','happy [ɑ̃]');
  const text = treeSource(tree);
  expect(text).toBe('[Noun [Adj "happy [ɑ̃]"] [Suffix -ness]]');
  expect(treeSource(analyze(text))).toBe(text);
});

it('tells same-sentence candidates apart by attachment, not the analysis paragraph', () => {
  const sentence = 'He killed her with the gun';
  const reason = '位置：PP (n18) 原为 V\' (n10) 的附加语，现改挂到 NP (n14) 内的新 N\' (n28)。词序仍为 He killed her with the gun。';
  const leaf = (id: string, label: string) => ({ id, label, children: [] as string[] });
  const phrase = (id: string, label: string, children: string[]) => ({ id, label, children });
  const shared = [
    phrase('s', 'S', []),
    phrase('np1', 'NP', ['he']), leaf('he', 'He'),
    leaf('v', 'killed'), leaf('her', 'her'),
    phrase('pp', 'PP', ['p', 'np3']), leaf('p', 'with'),
    phrase('np3', 'NP', ['det', 'n']), leaf('det', 'the'), leaf('n', 'gun'),
  ];
  const diagram = (vpChildren: string[], objectChildren: string[], reading?: string): TreeDiagram => ({
    root: 's',
    nodes: shared.map(node => node.id === 's' ? phrase('s', 'S', ['np1', 'vp']) : node).concat([
      phrase('vp', 'VP', vpChildren),
      phrase('np2', 'NP', objectChildren),
    ]),
    analysis: { mode: 'syntax', language: 'en', convention: 'test', original: sentence, ...(reading ? { reading } : {}) },
  });
  const choices = candidateChoices([
    { diagram: diagram(['v', 'np2', 'pp'], ['her']) },
    { diagram: diagram(['v', 'np2'], ['her', 'pp'], reason) },
  ]);
  expect(choices.map(choice => choice.label)).toEqual([sentence, sentence]);
  expect(choices.map(choice => choice.detail)).toEqual(['with the gun · PP←VP', 'with the gun · PP←NP']);
  const named = candidateChoices([
    { title:'A', diagram:diagram(['v', 'np2', 'pp'], ['her'], sentence) },
    { title:'B', diagram:diagram(['v', 'np2'], ['her', 'pp'], reason) },
  ]);
  expect(named.map(choice=>choice.detail)).toEqual(choices.map(choice=>choice.detail));
  const same = candidateChoices([
    { diagram: diagram(['v', 'np2', 'pp'], ['her'], reason) },
    { diagram: diagram(['v', 'np2', 'pp'], ['her'], reason + '另一段。') },
  ]);
  expect(same.map(choice => choice.detail)).toEqual(['1', '2']);
  const morph = candidateChoices(analyzeWord('unlockable', english).map(diagram => ({ diagram })));
  expect(morph).toEqual([
    { label:'unlockable',detail:'un- + lockable · cannot be locked' },
    { label:'unlockable',detail:'unlock + -able · can be unlocked' },
  ]);
});
