import { describe, expect, it } from 'vitest';
import { analyzeWord } from '../src/shared/morphology';
import { convertTheory } from '../src/shared/theory-conversion';
import { editorForm } from '../src/shared/tree-diagram';
import { configureTheory, fitsTreeForm, formDefault, inferTheory, initialDisplay, morphologyFrameworks, presetNames, presetOf, theoryPresets, type TreeTheory } from '../src/shared/tree-theory';
import { drawTree, layoutTree, projectTreeInput, projectTreeModel, renameNode, treeDiagramSchema, treeText, type TreeDiagram } from '../src/shared/tree';
import { diagnose, surfaceNodes, syntaxTerminals, validateTransition } from '../src/shared/tree-validation';
import { labelIndex, movementPairs } from '../src/shared/tree-movement';
import { editStructure } from '../src/shared/structure-edits';
import { treePlan } from '../src/shared/tree-agent';
import { displaySyntax } from '../src/shared/theory-view';
import { treeContext } from '../src/app/structure/context';
import { editableTree } from '../src/app/StructureTools';

const syntax = (source:string) => editableTree(drawTree(source),source);
const morphology = (word:string) => analyzeWord(word)[0];
const convert = (sentence:string,config:TreeTheory=theoryPresets['xbar-full']) => convertTheory(syntax(sentence),config);
const sample = 'The girl loves sushi.';
const samples = [sample,'He is happy.','Is he happy?','I think that he hates Bill.','I think he hates Bill.',
  'The professor that helped us left.','Sarah and Lisa ran up the bill.','The student of linguistics from London left.',
  'The boy saw the man with a telescope.','What did Mary buy?','John seems to be happy.','John persuaded Mary to leave.',
  'John promised Mary to leave.','The door opened.','John opened the door.',"John's new book is expensive.",'John did not leave.'];
const full = theoryPresets['xbar-full'];
const {basic,gb,minimalist,xbar} = theoryPresets;
const wordCases = ['unhappiness','unlockable','nationalisation','internationalisation','teachers','rereading','unkindness','blackbird','greenhouse','toothbrush','went','mice','better'];
const hard = (tree:TreeDiagram) => diagnose(tree).filter(item=>item.kind==='constraint' || item.kind==='data');

describe('project the actual parser output',()=>{
  it.each([
    ['Which book did Mary read?','WHNP','NP'],
    ['Who wrote this letter?','WHNP','NP'],
    ['Whose book did he read?','WHNP','NP'],
    ['How many books did he buy?','WHNP','NP'],
    ['Where did she go?','WHADVP','AdvP'],
    ['How quickly did he run?','WHADVP','AdvP'],
    ['How tall is John?','WHADJP','AP'],
    ['How fast is he?','WHADJP','AP'],
    ['How fast did he run?','WHADVP','AdvP'],
    ['To whom did Mary give the book?','WHPP','PP'],
  ])('projects the fronted constituent and its chain by category in %s',(sentence,tag,category)=>{
    const base = syntax(sentence);
    expect(treeText(base)).toContain('[SBARQ ['+tag+' ');
    for (const config of [xbar,gb,theoryPresets['xbar-dp'],minimalist]) {
      const tree = convertTheory(base,config);
      const phrase = category === 'NP' && config.dp ? 'DP' : category;
      const root = tree.nodes.find(n=>n.id===tree.root)!;
      expect(root.label).toBe('CP');
      expect(tree.nodes.find(n=>n.id===root.children[0])?.label).toBe(phrase+'₁');
      expect(movementPairs(tree.nodes,tree.root)).toContainEqual(expect.objectContaining({index:1,antecedent:root.children[0]}));
      expect(treeText(tree)).not.toMatch(/\[Wh(?:P|′)?\b/u);
      expect(syntaxTerminals(tree)).toEqual(syntaxTerminals(base));
    }
  });
  it('keeps nominal heads in feature trees and complete degree phrases in bare movement',()=>{
    for (const text of ['Which book did Mary read?','Whose book did he read?']) {
      expect(drawTree(text,'feature').nodes.map(n=>n.label)).toContain('WHNP|HEAD book');
    }
    for (const [text,label] of [['How tall is John?','tall₁'],['How many books did he buy?','books₁']]) {
      const view = displaySyntax(drawTree(text,'bare'),true);
      const link = movementPairs(view.nodes,view.root,{bare:true}).find(p=>p.index===1);
      expect(view.nodes.find(n=>n.id===link?.antecedent)?.label).toBe(label);
    }
  });
  it('respects written categories and distinguishes treebank and projection labels',()=>{
    expect(treeText(drawTree('[WhP [Wh who]]'))).toBe('[WhP [Wh who]]');
    expect(inferTheory(drawTree('[CP_i [DP_1 Kim] [IP [I past]]]'))).toMatchObject({cp:'root',dp:true,clause:'IP'});
    expect(inferTheory(drawTree('[S [NP [N′ [N Kim]]] [VP [V left]] [SBAR [S today]]]'))).toMatchObject({cp:'off',clause:'S',framework:'xbar'});
  });
  it.each(samples)('preserves overt terminals and stable editable IDs across analyses of %s',sentence=>{
    const tree = syntax(sentence);
    const source = structuredClone(tree);
    const labels = new Set<string>();
    for (const config of [basic,theoryPresets.intro,xbar,theoryPresets['xbar-dp'],full,gb,minimalist]) {
      const projected = convertTheory(tree,config);
      expect(treeDiagramSchema.parse(JSON.parse(JSON.stringify(projected)))).toEqual(projected);
      expect(syntaxTerminals(projected)).toEqual(syntaxTerminals(tree));
      expect(hard(projected)).toEqual([]);
      const root = projected.nodes[0];
      expect(renameNode(projected,root.id,'Custom').nodes[0].label).toBe('Custom');
      expect(projected.nodes.some(n=>n.label==='Custom')).toBe(false);
      labels.add(treeText(projected));
    }
    expect(labels.size).toBeGreaterThanOrEqual(4);
    expect(tree).toEqual(source);
  });
  it('projects a new DP around an NP, keeping the lexical identities and dependent selection',()=>{
    const base = syntax(sample);
    expect(treeText(base)).toContain('[VP [VBZ loves] [NP [NN sushi]]]');
    const traditional = convertTheory(base,basic);
    expect(treeText(traditional)).toBe('[S [NP [Det The] [N girl]] [VP [V loves] [NP [N sushi]]] [. .]]');
    const projected = convertTheory(traditional,full);
    expect(treeText(projected)).toContain('[DP [D′ [D The] [NP [N′ [N girl]]]]]');
    expect(treeText(projected)).toContain('[D ∅]');
    for(const terminal of ['The','girl','loves','sushi']) expect(projected.nodes.find(n=>n.label===terminal)?.id).toBe(base.nodes.find(n=>n.label===terminal)?.id);
    expect(treeText(convertTheory(projected,basic))).toBe(treeText(traditional));
    const withoutEmpty = convertTheory(projected,{...full,nullD:false});
    expect(treeText(withoutEmpty)).not.toContain('[D ∅]');
    const manual = projected.nodes.find(n=>n.label==='girl')!;
    const annotated = editStructure(projected,[{op:'set',id:manual.id,role:'course-note'}]);
    const reverted = convertTheory(annotated,basic);
    expect(reverted.nodes.find(n=>n.id===manual.id)?.role).toBe('course-note');
    expect(treeText(convert("John's new book is expensive."))).toContain("[D 's] [NP");
    expect(treeText(convert('He is happy.'))).toContain('[DP [D′ [D He]]]');
  });
  it('checks the distinctions that would be lost in a relabel-only transform',()=>{
    expect(treeText(convert('Is he happy?'))).toMatch(/C Is₁.*T t₁.*V t₁/u);
    expect(treeText(convert('I think that he hates Bill.'))).toContain('[C that] [TP');
    expect(treeText(convert('I think he hates Bill.'))).toMatch(/think.*C ∅.*TP/u);
    expect(treeText(convert('The professor that helped us left.'))).toMatch(/DP₁.*D that.*TP t₁.*helped.*T past.*left/u);
    expect(treeText(convert('Sarah and Lisa ran up the bill.'))).toMatch(/ConjP.*Conj and.*ran.*Prt up/);
    expect(treeText(convert('The student of linguistics from London left.'))).toContain('[N student] [PP [P′ [P of]');
    expect(treeText(convert('The boy saw the man with a telescope.'))).toMatch(/V′ \[V′ \[V saw\].*man.*PP \[P′ \[P with/u);
    expect(treeText(convert('What did Mary buy?'))).toMatch(/DP₁.*D What.*did.*buy.*t₁/u);
    expect(treeText(convert('John seems to be happy.'))).toMatch(/DP₁.*John.*seems.*TP t₁/u);
    expect(treeText(convert('John persuaded Mary to leave.'))).toMatch(/persuaded.*DP₁.*Mary.*TP PRO₁/u);
    expect(treeText(convert('John promised Mary to leave.'))).toMatch(/DP₁.*John.*promised.*Mary.*TP PRO₁/u);
    expect(treeText(convert('The door opened.',minimalist))).toContain('⟨The door⟩₁');
    expect(treeText(convert('John opened the door.',minimalist))).toMatch(/⟨John⟩₁.*∅CAUSE.*opened.*door/u);
    const neg = convert('John did not leave.',{...full,functional:['NegP','ModP','NumP']});
    expect(treeText(neg)).toMatch(/T did.*NegP.*Neg not.*V leave/u);
    expect(treeText(neg)).not.toMatch(/NumP|ModP/);
  });
  it('does not insert fixed optional heads, or silently switch display into analysis',()=>{
    expect(treeText(convert('He is happy.',xbar))).not.toMatch(/VoiceP|NegP|ModP|AgrP|DP/);
    const tp = convert(sample,xbar);
    const ip = convertTheory(tp,{...xbar,clause:'IP'});
    expect(treeText(ip)).toMatch(/^\[IP .*I′ \[I pres/u);
    const shell = convertTheory(ip,{...full,littleV:true,vpSubject:true});
    expect(treeText(shell)).toContain('vP');
    expect(treeText(convertTheory(shell,basic))).not.toMatch(/vP|′|TP|IP|CP|∅/u);
    const copies = convertTheory(shell,{...full,vpSubject:true,movement:'copy'});
    const traces = convertTheory(copies,{...full,vpSubject:true,movement:'trace'});
    expect(treeText(traces)).toContain('t₁');
    expect(treeText(copies)).toContain('⟨The girl⟩₁');
    expect(movementPairs(copies.nodes,copies.root)).toHaveLength(1);
    const board = {...copies,analysis:{...copies.analysis!,display:{...initialDisplay,arrows:true}}};
    const withArrows = layoutTree(board);
    expect(withArrows.edges.some(edge=>edge.arrow)).toBe(true);
    board.analysis.display = {...initialDisplay,indices:false,copies:false,unary:false,empty:false,intermediate:false};
    const view = displaySyntax(board);
    expect(view.nodes.length).toBeLessThan(copies.nodes.length);
    expect(view.nodes.map(n=>n.label).join(' ')).not.toMatch(/⟨|∅|′|₁/u);
    expect(treeText(board)).toBe(treeText(copies));
    expect(treeText(convertTheory(board,basic))).not.toContain('⟨');
  });
  it('rejects incompatible settings and respects per-category direction without reordering',()=>{
    expect(()=>configureTheory(xbar,undefined,{framework:'xbar',projection:'bare'})).toThrow('TREE_RULE');
    expect(()=>configureTheory(xbar,undefined,{branching:'nary'})).toThrow('TREE_RULE');
    expect(()=>configureTheory(gb,undefined,{projection:'bare'})).toThrow('TREE_RULE');
    expect(()=>configureTheory(minimalist,undefined,{projection:'full'})).toThrow('TREE_RULE');
    expect(()=>configureTheory(basic,undefined,{projection:'full'})).toThrow('TREE_RULE');
    const japanese = syntax('[S [NP [N 私]] [VP [NP [N 本]] [V 読む]]]');
    japanese.analysis.language = 'ja';
    const projected = convertTheory(japanese,{...full,heads:{DP:'initial'}});
    expect(treeText(projected)).toMatch(/D ∅.*私.*本.*読む.*T ∅.*C ∅/u);
    expect(syntaxTerminals(projected)).toEqual(['私','本','読む']);
    expect(inferTheory(projected).mode).toBe('syntax');
  });
});

describe('morphology',()=>{
  it.each(wordCases)('retains %s through six models and restores the source graph',word=>{
    const tree = morphology(word);
    expect(tree.nodes[0].morph?.form).toBe(word);
    for (const framework of morphologyFrameworks) {
      const projected = convertTheory(tree,{mode:'morphology',framework});
      expect(hard(projected)).toEqual([]);
      expect(projected.analysis?.original).toBe(word);
      expect(projected.nodes[0].morph?.form).toBe(word);
      const restored = convertTheory(treeDiagramSchema.parse(JSON.parse(JSON.stringify(projected))),theoryPresets.traditional);
      expect(restored.nodes).toEqual(tree.nodes);
    }
  });
  it('keeps scope and category evidence while changing representational units',()=>{
    expect(analyzeWord('unlockable').map(t=>treeText(t))).toEqual([
      '[Adj [Prefix un-] [Adj [V lock] [Suffix -able]]]','[Adj [V [Prefix un-] [V lock]] [Suffix -able]]',
    ]);
    expect(treeText(morphology('internationalisation'))).toBe('[N [V [Adj [Prefix inter-] [Adj [N nation] [Suffix -al]]] [Suffix -ise]] [Suffix -ation]]');
    const projected = convertTheory(morphology('teachers'),theoryPresets.distributed);
    const neutral = projected.nodes.find(n=>n.label==='√TEACH');
    expect(neutral?.morph?.pos).toBeUndefined();
    expect(projected.nodes.map(n=>n.label)).toEqual(expect.arrayContaining(['vP','nP','NumP','n ↔ er','Num ↔ s']));
    const paradigm = convertTheory(morphology('went'),{mode:'morphology',framework:'paradigm'});
    expect(paradigm.nodes.map(n=>n.label)).toEqual(['went','GO','Tense=Past']);
    const process = convertTheory(morphology('mice'),{mode:'morphology',framework:'process'});
    expect(process.nodes[0].morph?.operation).toContain('→ mice');
    expect(morphology('better').nodes[0].morph?.operation).toBe('suppletion');
    for (const word of ['greenhouse','toothbrush','blackbird']) expect(morphology(word).nodes.at(-1)?.morph?.roles).toContain('head');
  });
  it.each([
    ['tr','ev → evler → evlerim','attaches','evlerim'],['id','buku → buku-buku','copies','buku-buku'],
    ['tl','sulat → sumulat','inside','sumulat'],['ar','k-t-b → kataba','interleaves','kataba'],
  ])('keeps user-supplied %s operations separate from English dictionary guesses',(language,steps,relation,form)=>{
    const [tree] = analyzeWord(steps,{language,convention:'standard'});
    expect(tree.analysis).toMatchObject({language,original:form,uncertain:true});
    expect(tree.nodes.flatMap(n=>n.morph?.links ?? []).some(l=>l.relation===relation)).toBe(true);
    expect(analyzeWord('teachers',{language,convention:'standard'})[0].nodes).toHaveLength(1);
    expect(hard(tree)).toEqual([]);
  });
});

describe('transaction integrity',()=>{
  it('keeps the current graph intact on partial failure, dangling indices, wrong form, or unauthorized scope',()=>{
    const tree = syntax(sample);
    const prior = structuredClone(tree);
    const run = (edits:unknown[],scope?:string) => treePlan(JSON.stringify({intent:'edit',edits}),'auto',tree,scope);
    const rename = {op:'set',id:'n1',label:'Clause'};
    expect(()=>run([rename,{op:'move',id:'n2',parent:'n3'}])).toThrow('TREE_CYCLE');
    expect(()=>run([rename,{op:'set',id:'invalid',label:'Bad'}])).toThrow('TREE_REFERENCE');
    expect(()=>run([rename],'n2')).toThrow('TREE_SCOPE');
    expect(()=>run([{op:'set',id:tree.nodes.find(n=>n.label==='girl')!.id,label:'boy'}])).toThrow('TREE_YIELD');
    expect(()=>run([{op:'add',id:'gap',parent:'n2',label:'t₉'}])).toThrow('TREE_LINK');
    expect(()=>run([{op:'remove',id:'n1'}])).toThrow('TREE_ROOT');
    expect(tree).toEqual(prior);
    expect(diagnose({...tree,nodes:tree.nodes.concat(tree.nodes[0])})[0].kind).toBe('data');
    expect(diagnose({...tree,nodes:tree.nodes.concat({id:'orphan',label:'X',children:[]})})[0].kind).toBe('data');
    const morph = morphology('teachers');
    const wrong = editStructure(morph,[{op:'set',id:morph.root,morph:{form:'books'}}]);
    expect(()=>validateTransition(morph,wrong)).toThrow('TREE_RULE');
    expect(()=>validateTransition(morph,editStructure(morph,[{op:'move',id:'n5',parent:'n1',index:0}]))).toThrow('TREE_RULE');
    expect(()=>treePlan(JSON.stringify({intent:'generate',original:sample,diagram:{root:'n1',nodes:[{id:'n1',label:'fake',children:[]}]}}),'auto',tree)).toThrow('TREE_YIELD');
  });
  it('allows group edits, projection removal and insertion, and scoped linkage',()=>{
    const tree = syntax(sample);
    const wrapped = editStructure(tree,[{op:'wrap',child:'n2',id:'layer',label:'NomP'}],'n2');
    expect(editStructure(wrapped,[{op:'unwrap',id:'layer'}])).toEqual(tree);
    const linked = editStructure(tree,[{op:'add',parent:'n2',id:'gap',label:'∅'},{op:'link',id:'n3',trace:'gap'}],'n2');
    expect(labelIndex(linked.nodes.at(-1)!.label)).toBe(1);
    expect(hard(linked)).toEqual([]);
    expect(editStructure(linked,[{op:'unlink',id:'n3',trace:'gap'}],'n2').nodes.at(-1)?.label).toBe('∅');
  });
  it('focuses large snapshots and never sends the inactive projection source',()=>{
    const graph = convert(sample);
    expect(treeContext(graph,'n1',sample).tree).not.toHaveProperty('basis');
    const ids = Array.from({length:3500},(_,i)=>'x'+i);
    const large:TreeDiagram = {root:'root',nodes:[{id:'root',label:'S',children:ids},...ids.map(id=>({id,label:id,children:[]}))]};
    const snapshot = treeContext(large,'x3499','');
    expect(snapshot).toMatchObject({partial:true,totalNodes:3501});
    expect(snapshot.tree.nodes.some(n=>n.id==='x3499')).toBe(true);
    expect(JSON.stringify(snapshot).length).toBeLessThan(65_000);
    const visible = new Set(snapshot.tree.nodes.map(n=>n.id));
    const instruction = JSON.stringify({intent:'edit',edits:[{op:'set',id:'x4',role:'subject'}]});
    const propose = () => treePlan(instruction,'auto',large,undefined,basic,basic,visible);
    expect(propose).toThrow('TREE_SCOPE');
    treeContext(large,'x4','').tree.nodes.forEach(n=>visible.add(n.id));
    expect(propose().kind).toBe('change');
    const wide=Array.from({length:4999},(_,i)=>('token'+i.toString().padStart(5,'0')));
    const list:TreeDiagram={root:'root',nodes:[{id:'root',label:'S',children:wide},...wide.map(id=>({id,label:id,children:[]}))]};
    const focus=treeContext(list,wide.at(-1)!,'');
    expect(focus.tree.nodes.find(n=>n.id==='root')?.children).toContain(wide.at(-1));
    expect(focus.slices?.[0]).toMatchObject({node:'root',total:4999});
    expect(JSON.stringify(treeContext(list,'root','')).length).toBeLessThan(65_000);
    expect(()=>treeContext(list,'missing','')).toThrow('TREE_REFERENCE');
  });
});

describe('constituent boundaries and projection decisions',()=>{
  it('projects only the chosen nominal and preserves the other nominal, source and projection preference',()=>{
    const current=syntax(sample);
    const operation={intent:'convert',preset:'xbar-dp'};
    const plan=treePlan(JSON.stringify(operation),'auto',current,'n2');
    expect(plan.kind).toBe('change');
    if(plan.kind!=='change')throw Error('wrong plan');
    expect(treeText(plan.next)).toContain('[DP [D′ [D The] [NP [N′ [N girl]]]]]');
    expect(treeText(plan.next)).toContain('[VP [VBZ loves] [NP [NN sushi]]]');
    expect(plan.next.analysis).toEqual(current.analysis);
    expect(plan.next.nodes.find(node=>node.id==='n2')?.localTheory).toEqual(theoryPresets['xbar-dp']);
    expect(plan.next.nodes.find(node=>node.label==='sushi')).toEqual(current.nodes.find(node=>node.label==='sushi'));
    expect(treeText(convertTheory(plan.next,basic))).toBe(treeText(convertTheory(current,basic)));
    expect(()=>treePlan(JSON.stringify({...operation,node:'n1'}),'auto',current,'n2')).toThrow('TREE_SCOPE');
    expect(()=>treePlan(JSON.stringify({...operation,node:'n2',edits:[{op:'set',id:'n1',label:'X'}]}),'auto',current)).toThrow('TREE_SCOPE');
  });
  it('keeps head-final complements, control and predication distinct from adjuncts',()=>{
    const input=syntax('[S [NP [N 私]] [VP [NP [N 本]] [V 読む]]]');
    input.analysis.language='ja';
    expect(treeText(convertTheory(input,xbar))).toContain('[V′ [NP [N′ [N 本]]] [V 読む]]');
    expect(treeText(convert('He is happy.',{...full,functional:['PredP']}))).toContain('[V′ [V t₁] [PredP');
    expect(treeText(convert('John promised Mary to leave.'))).toMatch(/promised.*VP.*Mary.*V′ \[V t.*TP PRO/u);
    expect(treeText(convert('What did Mary buy?',{...xbar,cp:'off'}))).not.toContain('[CP');
    const clause=convert('[S [NP [NN pro]] [VP [VB sees] [NP [NN CO₂]]]]',{...full,vpSubject:true,movement:'copy'});
    expect(syntaxTerminals(clause)).toEqual(['pro','sees','CO₂']);
    expect(treeText(convert('[S [NP [NN CO₂]] [VP [VB rises]]]',minimalist))).toContain('⟨CO₂⟩');
  });
  it('rejects label-only heads, retokenisation and malformed local claims',()=>{
    const source=syntax(sample);
    const edit=(id:string,label:string)=>validateTransition(source,editStructure(source,[{op:'set',id,label}]));
    expect(()=>edit('n2','DP')).toThrow('TREE_RULE');
    expect(()=>edit('n1','TP')).toThrow('TREE_RULE');
    const noun=source.nodes.find(node=>node.label==='girl')!;
    expect(()=>validateTransition(source,editStructure(source,[{op:'split',id:noun.id,labels:['gi','rl']}]))).toThrow('TREE_YIELD');
    const paradigm=convertTheory(morphology('unhappiness'),{mode:'morphology',framework:'paradigm'});
    expect(paradigm.nodes.map(node=>node.label)).toEqual(['unhappiness','UNHAPPINESS','?']);
  });
  it('can independently generate a tree with a per-request framework and disallows new defaults and projected data injections',()=>{
    const graph=convert(sample,full);
    const generate={intent:'generate',original:sample,preset:'xbar-full',diagram:{root:graph.root,nodes:graph.nodes}};
    const source=syntax('He is happy.');
    const plan=treePlan(JSON.stringify(generate),'auto',source,undefined,basic);
    expect(plan.kind).toBe('generate');
    if(plan.kind!=='generate')throw Error('wrong plan');
    expect(plan.next.analysis).toMatchObject({theory:full,preference:basic,original:sample});
    expect(()=>treePlan(JSON.stringify({...generate,duration:'global'}),'auto',source)).toThrow();
    expect(()=>treePlan(JSON.stringify({...generate,diagram:{...generate.diagram,basis:source}}),'auto',source)).toThrow();
  });
  it('applies requested analyses to neutral model diagrams while retaining the original request language and preference',()=>{
    const request = (input:TreeDiagram,original:string,language:string,preset:string,source:TreeDiagram) => {
      const plan=treePlan(JSON.stringify({intent:'generate',original,preset,language,diagram:{root:input.root,nodes:input.nodes}}),'auto',source);
      if (plan.kind!=='generate') throw Error('wrong plan');
      return plan.next;
    };
    const board=syntax('He is happy.');
    const english=request(syntax(sample),sample,'en','xbar-full',board);
    expect(treeText(english)).toBe(treeText(convert(sample)));
    expect(english.analysis).toMatchObject({preference:basic,theory:full});
    const lexical=request(syntax(sample),sample,'en','bare',english);
    expect(editorForm(lexical)).toBe('bare');
    expect(treeText(lexical)).toBe(treeText(drawTree(sample,'bare')));
    const category=request(convert(sample,minimalist),sample,'en','minimalist',lexical);
    expect(editorForm(category)).toBe('bare');
    expect(category.form).toBe('constituency');
    const back=request(english,sample,'en','xbar-full',lexical);
    expect(editorForm(back)).toBe('xbar');
    const japanese=request(syntax('[S [NP [N 私]] [VP [NP [N 本]] [V 読む]]]'),'私 本 読む','ja','xbar',board);
    expect(japanese.analysis?.language).toBe('ja');
    expect(treeText(japanese)).toContain('[V′ [NP [N′ [N 本]]] [V 読む]]');
    expect(treeText(japanese)).not.toMatch(/pres|past/);
    const dm=request(morphology('teachers'),'teachers','en','distributed',morphology('went'));
    expect(treeText(dm)).toContain('√TEACH');
    expect(treeText(convertTheory(dm,theoryPresets.traditional))).toBe(treeText(morphology('teachers')));
  });
  it('reprojects a finished diagram without assuming the assistant used local IDs or the local reading',()=>{
    for (const text of samples) for (const theory of [full,gb,minimalist]) {
      const graph=convert(text,theory);
      const ids=new Map(graph.nodes.map((n,i)=>[n.id,'s'+i]));
      const nodes=graph.nodes.map(n=>({...n,id:ids.get(n.id)!,children:n.children.map(child=>ids.get(child)!)}));
      const imported={...graph,root:ids.get(graph.root)!,nodes,basis:undefined};
      const restored=convertTheory(imported,basic);
      expect(treeText(restored)).toBe(treeText(convert(text,basic)));
      expect(surfaceNodes(restored).map(n=>n.id)).toEqual(surfaceNodes(imported).map(n=>n.id));
    }
    const different=syntax('[CP [C ∅] [TP [DP [D The] [N girl]] [T pres] [VP [V loves] [DP [D ∅] [N sushi]]]] [. .]]');
    different.analysis={...different.analysis,original:sample,theory:full};
    const predicate=different.nodes.find(n=>n.label==='VP')!;
    predicate.role='custom interpretation';
    const restored=convertTheory(different,basic);
    expect(treeText(restored)).toMatch(/^\[S \[NP \[Det The\] \[N girl\]\]/);
    expect(restored.nodes.find(n=>n.id===predicate.id)?.role).toBe('custom interpretation');
    expect(treeText(restored)).not.toMatch(/CP|TP|DP/);
    expect(treeText(convert('[IP [DP [D He]] [I₁ is] [VP [V t₁] [AP [A sad]]]]',basic)))
      .toBe('[S [NP [N He]] [VP [V is] [AP [A sad]]]]');
    expect(treeText(convert('[CP [C that] [TP [DP [D I]] [T pres] [VP [V dance]]]]',basic)))
      .toBe('[SBAR [IN that] [S [NP [N I]] [VP [V dance]]]]');
  });
});

describe('analysis from the existing X-bar and lexical bare presentations',()=>{
  it.each(['Mary left.','Which book did Mary read?','I think that Mary left.'])('keeps the native X-bar preset independent of CP in %s',sentence=>{
    const {diagram,basis}=projectTreeInput(sentence,'xbar');
    expect(presetOf(inferTheory({...diagram,basis}))).toBe('xbar');
  });
  it('scopes presets, custom projections and resets to the editor view',()=>{
    for (const form of ['constituency','tag','cst','xbar','bare','ast','feature','dependency','ccg'] as const) {
      const compatible = presetNames.filter(key=>fitsTreeForm(theoryPresets[key],'syntax',form));
      const expected = ['constituency','tag','cst'].includes(form) ? ['basic','intro']
        : form==='xbar' ? ['xbar','xbar-dp','xbar-full','gb'] : form==='bare' ? ['bare','minimalist'] : [];
      expect(compatible,form).toEqual(expected);
      if (expected.length) expect(formDefault('syntax',form)).toBe(expected[0]);
    }
    expect(fitsTreeForm({...xbar,projection:'simple'},'syntax','xbar')).toBe(false);
    expect(fitsTreeForm({...gb,dp:true},'syntax','xbar')).toBe(true);
    expect(fitsTreeForm(theoryPresets.distributed,'morphology','constituency')).toBe(true);
  });
  it.each([...samples,'Which book did Mary read?'])('restores the lexical BPS default for %s',sentence=>{
    const {diagram,basis}=projectTreeInput(sentence,'bare');
    const shown=editableTree(diagram,sentence);
    const original={...shown,basis:{...basis!,analysis:shown.analysis}};
    const preset=theoryPresets[formDefault('syntax','bare')];
    expect(presetOf(inferTheory(original))).toBe('bare');
    const projected=convertTheory(convertTheory(original,preset),minimalist);
    const restored=convertTheory(projected,preset);
    expect(restored.form).toBe('bare');
    expect(presetOf(inferTheory(restored))).toBe('bare');
    expect(treeText(displaySyntax(restored,true))).toBe(treeText(displaySyntax(original,true)));
    expect(convertTheory(restored,minimalist).nodes).toEqual(projected.nodes);
  });
  it('distinguishes lexical labels from a custom category projection with the same settings',()=>{
    const custom=configureTheory(theoryPresets.bare,undefined,{dp:true});
    expect(presetOf(configureTheory(custom,undefined,{dp:false}))).toBeUndefined();
    const edited=renameNode(editableTree(drawTree(sample,'bare'),sample),'n1','Lecture');
    expect(convertTheory(edited,theoryPresets.bare).nodes).toEqual(edited.nodes);
  });
  it.each(samples)('uses the original parse and keeps surface node IDs for %s',sentence=>{
    const traditional=syntax(sentence);
    for (const form of ['xbar','bare'] as const) {
      const input=projectTreeInput(sentence,form);
      const shown=editableTree(input.diagram,sentence);
      const basis={...input.basis!,analysis:shown.analysis};
      const current=treeDiagramSchema.parse({...shown,basis});
      for (const config of [basic,full,minimalist]) {
        const next=convertTheory(current,config);
        expect(treeText(next)).toEqual(treeText(convertTheory(traditional,config)));
        expect(surfaceNodes(next).map(n=>n.id)).toEqual(surfaceNodes(current).map(n=>n.id));
        expect(hard(next)).toEqual([]);
        expect(next.form).toBe('constituency');
        expect(editorForm(next)).toBe(config===basic ? 'constituency' : config===minimalist ? 'bare' : 'xbar');
      }
      expect(treeText(convertTheory(shown,full))).toBe(treeText(convertTheory(traditional,full)));
    }
  });
  it('uses a retained model analysis instead of reparsing edited or ambiguous text',()=>{
    const output='(S1 (S (NP (DT The) (NN girl)) (VP (VBZ loves) (NP (NN sushi))) (. .)))';
    const {diagram,basis}=projectTreeModel({source:sample,output,form:'bare'});
    const original=editableTree(diagram,sample);
    const current={...original,basis:{...basis!,analysis:original.analysis}};
    expect(treeText(convertTheory(current,full))).toBe(treeText(convert(sample)));
    const changed=renameNode(current,current.root,'User convention');
    expect(()=>convertTheory(changed,basic)).toThrow('TREE_MODE');
    expect(changed.nodes[0].label).toBe('User convention');
    for(const config of [full,minimalist]) {
      const projected=convert(sample,config);
      const token=projected.nodes.find(n=>n.label==='girl')!;
      const head=projected.nodes.find(n=>n.children.includes(token.id))!;
      const edited=editStructure(projected,[{op:'wrap',id:'note',child:head.id,label:'Course'}]);
      const restored=convertTheory(edited,basic);
      expect(treeText(restored)).toContain('[Course [N girl]]');
      expect(restored.nodes.some(n=>n.id==='note')).toBe(true);
      expect(treeText(restored)).not.toMatch(/DP|CP|vP|TP/u);
    }
  });
  it('keeps selected heads, fronted adjuncts, subject questions and phrase fragments distinct',()=>{
    expect(treeText(convert('my book'))).toMatch(/^\[DP/u);
    expect(treeText(convert('in the garden'))).toMatch(/^\[PP/u);
    expect(treeText(convert('happy'))).toBe('[AP [A′ [A happy]]]');
    expect(treeText(convert('Who left?'))).toMatch(/DP₁.*D Who.*TP t₁.*V left/u);
    expect(treeText(convert('Which book did John read?',minimalist))).toContain('⟨Which book⟩');
    expect(treeText(convert('They put the book on the table.'))).toMatch(/V put₁.*V t₁\] \[PP/u);
    const fronted='If I were you, I would stay.';
    expect(syntaxTerminals(convert(fronted))).toEqual(syntaxTerminals(syntax(fronted)));
    const deg=treeText(convert('The students are very happy.',{...full,functional:['DegP','NumP','PredP']}));
    expect(deg).toMatch(/NumP.*PredP.*Deg very\] \[AP \[A′ \[A happy\]/u);
    const modal=treeText(convert('John may not leave.',{...full,functional:['ModP','NegP','VoiceP']}));
    expect(modal).toMatch(/Mod may.*Neg not.*VoiceP/u);
    expect(treeText(convert('She is reading a book.',{...full,functional:['AspP','AgrP']}))).toMatch(/AgrP.*AspP/u);
    expect(treeText(convert("John's new book is expensive.",{...full,functional:['PossP']}))).toContain('PossP');
  });
  it('preserves each nominal adjunct reading when recomputing the projections',()=>{
    const source='The student of linguistics from London left.';
    const {readings=[]}=projectTreeInput(source,'bare');
    expect(readings).toHaveLength(2);
    const analyses=readings.map(({diagram,basis,reading})=>{
      const shown=editableTree(diagram,source);
      const graph={...shown,basis:{...basis!,analysis:shown.analysis}};
      const restored=convertTheory(convertTheory(graph,minimalist),theoryPresets.bare);
      expect(restored.nodes).toEqual(graph.nodes);
      return {reading,tree:treeText(convertTheory(graph,full))};
    });
    expect(analyses[0].tree).not.toEqual(analyses[1].tree);
    expect(analyses.find(a=>a.reading.includes('(student)'))?.tree).toContain('[N′ [N′ [N student] [PP');
    expect(analyses.find(a=>a.reading.includes('(linguistics)'))?.tree).toContain('[N′ [N′ [N linguistics]] [PP');
  });
});
