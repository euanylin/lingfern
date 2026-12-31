import { describe, expect, it } from 'vitest';
import { boardAnalysis, requestTheories } from '../src/app/structure/context';
import { treeSkillContext } from '../src/app/structure/skills';
import { PlanError } from '../src/shared/assistant';
import { analyzeWord } from '../src/shared/morphology';
import { editStructure, type StructureEdit } from '../src/shared/structure-edits';
import { convertConstituent, convertTheory } from '../src/shared/theory-conversion';
import { drawTree, projectTreeInput } from '../src/shared/tree';
import { applySuggestions, readTreeReply, treePlan, type TreeIssue } from '../src/shared/tree-agent';
import { analysisIssue } from '../src/shared/tree-conformance';
import { editorForm, editorTheory, type TreeDiagram, type TreeForm } from '../src/shared/tree-diagram';
import { boardRules, treeNotation } from '../src/shared/tree-instructions';
import { anchorMovements, isTraceLabel, movementPairs, withoutIndex } from '../src/shared/tree-movement';
import { morphologyFrameworks, theoryPresets as presets, type SyntaxTheory } from '../src/shared/tree-theory';
import { syntaxTerminals } from '../src/shared/tree-validation';
import { assistantProtocol } from '../worker/assistant';
import { drawBrackets } from '../src/shared/tree-notation';
import { assistantQuestion, writingReadOnly } from '../src/shared/writingAi';

it('keeps comparisons in chat and permits explicit edits across languages', () => {
  const tree = drawBrackets('[S [NP Birds] [VP sing]]', false);
  const id = tree.nodes.find(node => node.label === 'NP')!.id;
  const edit = JSON.stringify({intent: 'edit', edits: [{op: 'set', id, label: 'NP-SBJ'}]});
  const plan = (request: string) =>
    treePlan(edit, assistantQuestion(request) || writingReadOnly(request) ? 'ask' : 'auto', tree);
  for (const question of [
    '¿Cuál sería la diferencia si se usara DP?', '¿Cuáles son las alternativas?',
    'यहाँ क्यों NP है?', 'अगर DP से बदल दिया जाए तो क्या अंतर होता है?',
    'ここがNPである理由は何か？', 'DPに置き換えるとどのような違いが生じるか？',
    'А что изменится, если заменить на DP?', 'В чём разница между двумя вариантами?',
  ]) expect(() => plan(question), question).toThrow('TREE_SCOPE');
  for (const request of [
    'Cambia la etiqueta a NP-SBJ.', 'लेबल को NP-SBJ में बदलें।',
    'ラベルをNP-SBJに変更して', 'Замени метку на NP-SBJ.',
  ]) expect(plan(request), request).toMatchObject({kind: 'change'});
});

const native=(source:string,form:TreeForm='constituency'):TreeDiagram=>{
  const {diagram,basis}=projectTreeInput(source,form,undefined,false);
  const analysis={mode:'syntax' as const,language:'en',autoLanguage:true,original:source,convention:'standard'};
  return anchorMovements({...diagram,analysis,...(basis && {basis:{...basis,analysis}})});
};
const inputs=[
  ['en','They read books.','[S [NP [PRP They]] [VP [V read] [NP [N books]]] [. .]]'],
  ['zh','我读书。','[S [NP [N 我]] [VP [V 读] [NP [N 书]]] [PUNCT 。]]'],
  ['ja','私は本を読む。','[S [NP [N 私] [PART は]] [VP [NP [N 本] [PART を]] [V 読む]] [PUNCT 。]]'],
  ['fr','Je lis un livre.','[S [NP [PRP Je]] [VP [V lis] [NP [Det un] [N livre]]] [. .]]'],
  ['ar','أنا أقرأ الكتاب.','[S [NP [N أنا]] [VP [V أقرأ] [NP [N الكتاب]]] [. .]]'],
];
function source([language,original,graph]:string[]):TreeDiagram {
  return {...drawTree(graph),analysis:{mode:'syntax',language,original,convention:'standard'}};
}
const id=(tree:TreeDiagram,label:string)=>tree.nodes.find(n=>withoutIndex(n.label)===label)!.id;
const edit=(edits:StructureEdit[])=>JSON.stringify({intent:'edit',edits});
const finding=(node:string,edits:StructureEdit[]):TreeIssue=>({node,severity:'error',reason:'Check this constituent.',edits});
const group=(items:TreeIssue[])=>JSON.stringify({answer:'Examine the analysis.',items});

// Exercise both current and legacy provider replies, then the accept path
// separately, without trusting the status of a prior review.
function reject(tree:TreeDiagram,change:StructureEdit,scope?:string) {
  const prior=structuredClone(tree);
  const item=finding(scope ?? tree.root,[change]);
  for (const task of ['review','auto'] as const) {
    const review=treePlan(JSON.stringify({intent:'review',answer:'Check.',items:[item]}),task,tree,scope);
    expect(review).toMatchObject({kind:'discussion',items:[{reason:item.reason,edits:[],incompatible:true}]});
  }
  for (const task of ['auto','fix'] as const) expect(()=>treePlan(edit([change]),task,tree,scope)).toThrow(/^TREE_/u);
  expect(()=>treePlan(group([item]),'fix',tree,scope)).toThrow(/^TREE_/u);
  expect(()=>readTreeReply(group([item]),'review',tree,scope)).toThrow(/^TREE_/u);
  expect(()=>applySuggestions(tree,[item],scope)).toThrow(/^TREE_/u);
  expect(tree).toEqual(prior);
}
function accept(tree:TreeDiagram,change:StructureEdit,scope?:string) {
  const item=finding(scope ?? tree.root,[change]);
  const review=treePlan(group([item]),'review',tree,scope);
  expect(review).toMatchObject({kind:'discussion',items:[item]});
  const next=applySuggestions(tree,[item],scope);
  expect(treePlan(edit([change]),'auto',tree,scope)).toMatchObject({kind:'change',next});
  expect(treePlan(group([item]),'fix',tree,scope)).toMatchObject({kind:'change',next});
  expect(next.analysis).toEqual(tree.analysis);
  expect(editorForm(next)).toBe(editorForm(tree));
  expect(next.basis).toEqual(tree.basis);
  expect(analysisIssue(next,editorTheory(tree))).toBeUndefined();
  return next;
}

describe('selected analysis on assistant changes',()=>{
  const invalid:Record<string,(tree:TreeDiagram)=>StructureEdit>={
    basic:t=>({op:'set',id:id(t,'NP'),label:'DP'}),
    intro:t=>({op:'set',id:t.root,label:'TP'}),
    xbar:t=>({op:'unwrap',id:id(t,'V′')}),
    'xbar-dp':t=>({op:'unwrap',id:id(t,'DP')}),
    'xbar-full':t=>({op:'unwrap',id:id(t,'C′')}),
    gb:t=>({op:'set',id:id(t,'IP'),label:'TP'}),
    bare:t=>({op:'set',id:t.root,label:'VP'}),
    minimalist:t=>({op:'set',id:t.nodes.find(n=>isTraceLabel(n.label))!.id,label:'⟨wrong⟩₁'}),
  };
  for (const input of inputs) for (const [name,corrupt] of Object.entries(invalid)) {
    it(input[0]+' · '+name+' keeps suggestions, fixes, edits and acceptance consistent',()=>{
      const tree=convertTheory(source(input),presets[name as keyof typeof presets]);
      expect(analysisIssue(tree,editorTheory(tree))).toBeUndefined();
      reject(tree,corrupt(tree));
      const node=tree.nodes.find(n=>n.id!==tree.root && n.children.length)!;
      const next=accept(tree,{op:'set',id:node.id,role:'annotation'},node.id);
      expect(syntaxTerminals(next)).toEqual(syntaxTerminals(tree));
    });
  }
  it.each(['He is happy.','What did Mary buy?','Which book did Mary read?','John seems to be happy.'])(
    'recognizes licensed movement in local English projections of %s',sentence=>{
      for (const theory of [presets.gb,presets.bare,presets.minimalist]) {
        const tree=convertTheory(native(sentence),theory);
        const next=accept(tree,{op:'set',id:tree.root,role:'clause'});
        expect(movementPairs(next.nodes,next.root,{bare:theory===presets.bare})).toEqual(
          movementPairs(tree.nodes,tree.root,{bare:theory===presets.bare}));
      }
    });
  it('uses the original theory before looking at changed labels and admits a complete repair',()=>{
    const tree=native('The girl loves sushi.','xbar');
    const vbar=tree.nodes.find(n=>/^V['′]$/u.test(n.label))!;
    const broken=editStructure(tree,[{op:'set',id:vbar.id,label:'VP'}]);
    expect(boardAnalysis(broken).issue).toBeDefined();
    expect(treePlan(edit([{op:'set',id:vbar.id,label:vbar.label}]),'fix',broken)).toMatchObject({kind:'change',next:tree});
    reject(tree,{op:'set',id:tree.root,label:'S'});
    expect(()=>treePlan(edit([{op:'set',id:vbar.id,label:'VP'}]),'fix',tree)).toThrow(PlanError);
  });
  it('preserves a clause, its overt tags and category-based Merge under label-only changes',()=>{
    const original=native('The girl loves sushi.');
    reject(original,{op:'set',id:original.root,label:'VP'});
    reject(original,{op:'unwrap',id:id(original,'DT')});
    const mp=convertTheory(original,presets.minimalist);
    reject(mp,{op:'set',id:id(mp,'vP'),label:'X'});
    reject(mp,{op:'set',id:id(mp,'vP'),label:'AuxP'});
    const raw=drawTree('The girl loves sushi.');
    expect(()=>treePlan(edit([{op:'set',id:id(raw,'girl'),label:'boy'}]),'auto',raw)).toThrow('TREE_YIELD');
  });
  it('allows a complete repair of two damaged projections without publishing incomplete suggestions',()=>{
    const original=convertTheory(native('The girl loves sushi.'),presets.gb);
    const bad=editStructure(original,[
      {op:'set',id:id(original,'IP'),label:'TP'},
      {op:'set',id:id(original,'V′'),label:'VP'},
    ]);
    const fixes=['IP','V′'].map(label=>finding(id(original,label),[{op:'set',id:id(original,label),label}]));
    const review=treePlan(group(fixes),'review',bad);
    expect(review).toMatchObject({kind:'discussion',items:[{edits:[]},{edits:[]}]});
    expect(treePlan(group(fixes),'fix',bad)).toMatchObject({kind:'change',next:original});
    expect(()=>applySuggestions(bad,fixes.slice(0,1))).toThrow('TREE_RULE');
  });
  it('checks the full projection after a group of dependent operations',()=>{
    const t=convertTheory(native("Tom's book reads good"),presets['xbar-dp']);
    const group:StructureEdit[]=['AdvP','Adv′','Adv'].map((old,i)=>({op:'set',id:id(t,old),label:['AP','A′','A'][i]}));
    const result=treePlan(edit(group),'fix',t,id(t,'AdvP'));
    if (result.kind!=='change') throw Error('Expected an edit');
    expect(result.next.nodes.map(n=>n.label)).toEqual(expect.arrayContaining(['AP','A′','A','good']));
    expect(syntaxTerminals(result.next)).toEqual(syntaxTerminals(t));
    expect(()=>treePlan(edit(group.slice(1)),'auto',t,id(t,'Adv′'))).toThrow('TREE_RULE');
  });
  it('honours both local theories and the choice displayed on the current tree',()=>{
    const board=native('The girl loves sushi.');
    const mixed=convertConstituent(board,'n2',presets['xbar-dp']).next;
    expect(editorTheory(mixed)).toEqual(presets.basic);
    const d=id(mixed,'D');
    expect(boardAnalysis(mixed,d)).toMatchObject({form:'xbar',configuration:presets['xbar-dp']});
    expect(boardAnalysis(mixed).configuration).toEqual(presets.basic);
    reject(mixed,{op:'set',id:d,label:'Det'},d);
    reject(mixed,{op:'unwrap',id:'n2'});
    reject(mixed,{op:'set',id:id(mixed,'VP'),label:'DP'});
    accept(mixed,{op:'set',id:d,role:'determiner'},d);
    const gb=convertTheory(board,presets.gb,false);
    expect(requestTheories(gb,presets.xbar)).toEqual({configured:presets.gb,generation:presets.xbar});
    expect(()=>treePlan(edit([{op:'set',id:id(gb,'IP'),label:'TP'}]),'auto',gb,undefined,presets.gb,presets.xbar)).toThrow('TREE_RULE');
  });
  it('rejects a broken subject chain, illicit extra projections and incorrect head direction',()=>{
    const gb=convertTheory(source(inputs[1]),presets.gb);
    const [pair]=movementPairs(gb.nodes,gb.root);
    reject(gb,{op:'unlink',id:pair.antecedent,trace:pair.trace});
    reject(gb,{op:'wrap',id:'aspect',label:'AspP',child:id(gb,'VP')});
    const config:SyntaxTheory={...presets['xbar-full'],heads:{TP:'final'}};
    const tree=convertTheory(source(inputs[2]),config);
    reject(tree,{op:'move',id:id(tree,'T'),parent:id(tree,'T′'),index:0});
    const mp=convertTheory(source(inputs[1]),presets.minimalist);
    reject(mp,{op:'set',id:mp.nodes.find(n=>isTraceLabel(n.label))!.id,label:'t₁'});
    const compact=source(inputs[1]);
    const parent=id(compact,'VP');
    expect(()=>treePlan(edit([{op:'add',id:'trace',parent,label:'∅'},
      {op:'link',id:parent,trace:'trace'}]),'auto',compact)).toThrow('TREE_RULE');
  });
  it.each(['xbar-full','gb','minimalist'] as const)('keeps the embedded CP required by %s even when C is silent',preset=>{
    const tree=convertTheory(native('I think he hates Bill.'),presets[preset]);
    const cp=tree.nodes.find(n=>n.label==='CP' && n.id!==tree.root)!;
    const bar=tree.nodes.find(n=>cp.children.includes(n.id) && n.label==='C′');
    const head=tree.nodes.find(n=>(bar ?? cp).children.includes(n.id) && n.label==='C')!;
    const strip:StructureEdit[]=[{op:'remove',id:head.id}];
    if (bar) strip.push({op:'unwrap',id:bar.id});
    strip.push({op:'unwrap',id:cp.id});
    const proposal=group([finding(cp.id,strip)]);
    expect(treePlan(proposal,'review',tree)).toMatchObject({items:[{incompatible:true,edits:[]}]});
    expect(()=>treePlan(edit(strip),'fix',tree)).toThrow('TREE_RULE');
    accept(tree,{op:'set',id:cp.id,role:'complement'});
    const control=convertTheory(native('John promised Mary to leave.'),presets[preset]);
    accept(control,{op:'set',id:control.root,role:'clause'});
  });
  it.each(['gb','minimalist'] as const)('keeps coordinated subjects linked to the predicate in %s',preset=>{
    const tree=convertTheory(native('Sarah and Lisa read books.'),presets[preset]);
    const pair=movementPairs(tree.nodes,tree.root).find(p=>p.antecedent===id(tree,'ConjP'))!;
    reject(tree,{op:'unlink',id:pair.antecedent,trace:pair.trace});
    accept(tree,{op:'set',id:pair.antecedent,role:'subject'});
  });
  it('does not count a gap moved inside the object as the subject occurrence',()=>{
    const tree=convertTheory(native('They read books.'),presets.gb);
    const [pair]=movementPairs(tree.nodes,tree.root);
    const object=tree.nodes.find(n=>n.label==='NP')!;
    reject(tree,{op:'move',id:pair.trace,parent:object.id,index:0});
    const passive=convertTheory(native('The book was read by Mary.'),presets.gb);
    accept(passive,{op:'set',id:passive.root,role:'clause'});
  });
  it('distinguishes automatic English CP and infinitival complements from an explicit finite CP',()=>{
    const auto=native('I think he hates Bill.','xbar');
    accept(auto,{op:'set',id:auto.root,role:'clause'});
    const config=presets['xbar-full'];
    const explicit=convertTheory(auto,config);
    expect(explicit.nodes.filter(n=>n.label==='CP')).toHaveLength(2);
    const input=source(['en','I expect her to win.',
      '[S [NP [PRP I]] [VP [V expect] [TP [NP [PRP her]] [T to] [VP [V win]]]] [. .]]']);
    const infinitive=convertTheory(input,config);
    expect(infinitive.nodes.filter(n=>n.label==='CP')).toHaveLength(1);
    accept(infinitive,{op:'set',id:infinitive.root,role:'clause'});
  });
  it('does not let an automatic fix convert, generate or travel, and checks deliberate conversions after edits',()=>{
    const tree=native('The girl loves sushi.');
    const config=presets['xbar-full'];
    for (const action of [{intent:'convert',preset:'gb'}, {intent:'undo'}, {intent:'candidate',choice:2},
      {intent:'generate',original:'另一棵树',diagram:{root:tree.root,nodes:tree.nodes}}]) {
      expect(()=>treePlan(JSON.stringify(action),'fix',tree)).toThrow('TREE_RULE');
    }
    const converted=convertTheory(tree,config,false);
    const action={intent:'convert',preset:'xbar-full',edits:[{op:'unwrap',id:id(converted,'D′')}]};
    expect(()=>treePlan(JSON.stringify(action),'auto',tree)).toThrow('TREE_RULE');
    expect(()=>treePlan(JSON.stringify({intent:'convert',node:'n2',preset:'xbar-dp',
      edits:[{op:'set',id:'n3',label:'V'}]}),'auto',tree)).toThrow('TREE_RULE');
  });
});

describe('forms with their own notation',()=>{
  const sentence='The girl loves sushi.';
  it('validates real dependency labels, root and contiguous order',()=>{
    const tree=native(sentence,'dependency');
    const token=tree.nodes.find(n=>n.role==='obj')!;
    reject(tree,{op:'set',id:token.id,role:'root'});
    reject(tree,{op:'set',id:tree.root,role:'obj'});
    reject(tree,{op:'set',id:id(tree,'.'),order:99});
    accept(tree,{op:'set',id:token.id,role:'obl'});
  });
  it('keeps POS nodes, bar levels and redundant chains out of a simplified tree',()=>{
    const tree=native(sentence,'ast');
    for (const label of ['NN','N′','NP']) reject(tree,{op:'wrap',id:'extra',label,child:label==='NP' ? id(tree,'NP') : id(tree,'girl')});
    accept(tree,{op:'set',id:id(tree,'VP'),role:'pred'});
  });
  it('checks both the lexical category and its effect on the CCG derivation',()=>{
    const tree=native(sentence,'ccg');
    const verb=tree.nodes.find(n=>n.label.startsWith('loves|'))!;
    reject(tree,{op:'set',id:verb.id,label:verb.label.replace('/NP','\\NP')});
    reject(tree,{op:'set',id:tree.root,label:'NP'});
    accept(tree,{op:'set',id:verb.id,label:verb.label.replace('S','S[dcl]')});
    const feature=native(sentence,'feature');
    const item=feature.nodes.find(n=>n.label.startsWith('loves|'))!;
    reject(feature,{op:'set',id:item.id,label:'loves|(S\\NP)/NP'});
  });
  it('validates head inheritance after combining independently compatible edits',()=>{
    const tree:TreeDiagram={...drawTree('["S|HEAD 读" ["VP|HEAD 读" 读|V 书|N] ["VP|HEAD 读" 读|V 书|N]]'),
      form:'feature',analysis:{mode:'syntax',language:'zh',convention:'standard',original:'读书读书'}};
    const items=tree.nodes.filter(n=>n.label==='VP|HEAD 读').map(n=>finding(n.id,[{op:'set',id:n.id,label:'VP|HEAD 书'}]));
    expect(items.length).toBe(2);
    for (const item of items) expect(()=>applySuggestions(tree,[item])).not.toThrow();
    expect(()=>applySuggestions(tree,items)).toThrow('TREE_RULE');
    expect(()=>treePlan(group(items),'fix',tree)).toThrow('TREE_RULE');
    expect(tree.nodes[0].label).toBe('S|HEAD 读');
    reject(tree,{op:'set',id:tree.root,label:'S|HEAD 新'});
    reject(tree,{op:'set',id:tree.root,order:1});
  });
});

describe('morphological and provider boundaries',()=>{
  it.each(morphologyFrameworks)('enforces %s on edits as well as reviews',framework=>{
    const t=convertTheory(analyzeWord('teachers')[0],{mode:'morphology',framework});
    const node=t.nodes.find(n=>n.morph?.roles==='paradigm cell') ?? t.nodes[1];
    const change:StructureEdit=framework==='paradigm' ? {op:'set',id:node.id,morph:{links:[]}}
      : framework==='distributed' ? {op:'set',id:t.nodes.find(n=>n.label.startsWith('√'))!.id,morph:{pos:'V'}}
      : framework==='process' || framework==='lexeme' ? {op:'set',id:node.id,morph:{roles:'suffix'}}
      : {op:'set',id:node.id,morph:{roles:'categoriser'}};
    reject(t,change);
    accept(t,{op:'set',id:node.id,morph:{note:'A morphological unit.'}});
  });
  for (const form of ['constituency','xbar','bare','ast','feature','ccg','dependency','morphology'] as const) {
    it(form+' sends the same constraints in review, repair and fix on all providers',()=>{
      const t=form==='morphology'?analyzeWord('teachers')[0]:native('The girl loves sushi.',form);
      const currentBoard=boardAnalysis(t);
      const theory=editorTheory(t);
      for (const task of ['review','fix'] as const) {
        const guidance=treeSkillContext(theory,task,[],{disabled:[]},[],{form:editorForm(t),language:'en'});
        expect(guidance.skills.at(-1)?.instructions).toContain(boardRules);
        for (const provider of ['google','anthropic','openai','custom','deepseek'] as const) {
          const payload={module:'tree',task,currentBoard,tree:t};
          const p=assistantProtocol('/api/ai/tree',provider,JSON.stringify(payload));
          const [tool]=JSON.parse(JSON.stringify(p.definitions));
          const schema=tool.function?.parameters ?? tool.input_schema ?? tool.functionDeclarations[0].parameters;
          const intents=schema.properties.intent.enum;
          expect(intents).toEqual(task==='review'?['answer','review']:['edit','answer']);
          expect(schema.properties.preset).toBeUndefined();
          const edits=task==='review' ? schema.properties.items.items.properties.edits : schema.properties.edits;
          expect(!!edits.items.properties.order).toBe(form==='dependency');
          expect(!!edits.items.properties.morph).toBe(form==='morphology');
          for (const protocol of [p,assistantProtocol('/api/ai/tree',provider,JSON.stringify({...payload,repair:{code:'TREE_RULE'}}))]) {
            expect(protocol.treeDiscussion).toBe(task==='review');
            expect(protocol.system).toContain(treeNotation[form]);
            expect(protocol.system).toContain(boardRules);
          }
        }
      }
    });
  }
});
