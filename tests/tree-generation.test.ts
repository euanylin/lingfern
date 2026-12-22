import { describe, expect, it } from 'vitest';
import { parseTarget, projectCurrentSyntax, requestTheories } from '../src/app/structure/context';
import { treeSkillContext } from '../src/app/structure/skills';
import { PlanError } from '../src/shared/assistant';
import { convertConstituent, convertTheory } from '../src/shared/theory-conversion';
import { drawTree, labelAllowed, layoutTree, moveConstituent, treeText } from '../src/shared/tree';
import { inputTreePlan, treePlan } from '../src/shared/tree-agent';
import { blankTree, editorForm, treeDiagramSchema, type TreeDiagram, type TreeForm } from '../src/shared/tree-diagram';
import { analysisIssue } from '../src/shared/tree-conformance';
import { movementPairs, withoutIndex } from '../src/shared/tree-movement';
import { formDefault, initialDisplay, morphologyFrameworks, syntaxForms, theoryPresets, type SyntaxTheory } from '../src/shared/tree-theory';
import { diagnose, syntaxTerminals } from '../src/shared/tree-validation';
import { assistantProtocol } from '../worker/assistant';

const target = (form:TreeForm,language:string,preference?:SyntaxTheory) => parseTarget({
  ...blankTree(form),analysis:{mode:'syntax',original:'previous text',language:'en',convention:'standard',preference},
},{version:1,language,autoLanguage:true});
function reply(original:string, graph:string | TreeDiagram) {
  const {root,nodes}=typeof graph==='string' ? drawTree(graph) : graph;
  return JSON.stringify({intent:'generate',original,diagram:{root,nodes}});
}
function parse(language:string,original:string,graph:string | TreeDiagram,config:SyntaxTheory,form:TreeForm=syntaxForms[config.framework]) {
  return inputTreePlan(reply(original,graph),original,target(form,language,config),config).next;
}
const zh='[S [NP [N 我]] [VP [V 读] [NP [N 书]]]]';
const ja='[S [NP [N 私]] [VP [NP [N 本]] [V 読む]] [PUNCT 。]]';
const {basic,intro,xbar,gb,bare,minimalist}=theoryPresets;
const full=theoryPresets['xbar-full'];
const categories=(tree:TreeDiagram)=>tree.nodes.filter(n=>n.children.length).map(n=>withoutIndex(n.label));
const name=(tree:TreeDiagram)=>tree.nodes.find(n=>n.id===tree.root)!.label;

describe('reusing a generated analysis when switching syntax forms',()=>{
  const original='他很帅';
  const complete='[TP [NP [N′ [N 他]]] [T′ [T ∅] [AP [AdvP [Adv′ [Adv 很]]] [A′ [A 帅]]]]]';
  it('converts a finished adjectival predicate without a retained parse and restores its heads',()=>{
    const tree=parse('zh',original,complete,xbar);
    expect(tree.basis).toBeUndefined();
    const converted=projectCurrentSyntax(tree,target('bare','zh'))!;
    expect(converted).toMatchObject({form:'bare',analysis:{original,language:'zh',theory:bare,parsedAs:'bare'}});
    expect(categories(converted)).toEqual(['T[∅]','T[∅]','帅']);
    expect(syntaxTerminals(converted)).toEqual(['他','很','帅']);
    expect(requestTheories(converted).generation).toEqual(bare);
    expect(analysisIssue(converted,bare)).toBeUndefined();
    const restored=projectCurrentSyntax(treeDiagramSchema.parse(JSON.parse(JSON.stringify(converted))),target('xbar','zh'))!;
    expect(analysisIssue(restored,xbar)).toBeUndefined();
    expect(treeText(restored)).toBe(complete);
    expect(requestTheories(restored).generation).toEqual(xbar);
    expect(projectCurrentSyntax(restored,target('bare','zh'))?.nodes).toEqual(converted.nodes);
    const plain=projectCurrentSyntax(converted,target('constituency','zh'))!;
    expect(treeText(plain)).toBe('[S [NP [N 他]] [AP [AdvP [Adv 很]] [A 帅]]]');
    expect(requestTheories(plain).generation).toEqual(basic);
    expect(treeText(tree)).toBe(complete);
    for (const source of ['[S [NP 他] [AP [AdvP 很] 帅]]','[TP [NP 他] [AP [AdvP 很] 帅]]']) {
      const a=parse('zh',original,source,xbar);
      expect(treeText(a)).toBe(complete);
      expect(categories(parse('zh',original,source,bare))).toEqual(['T[∅]','T[∅]','帅']);
    }
  });
  it('respects head-final order and refuses incompatible, stale or unrecoverable graphs',()=>{
    const tree=parse('ja','私本読む。',ja,xbar);
    const next=projectCurrentSyntax(tree,target('bare','ja'))!;
    expect(treeText(next)).toMatch(/読む.*T\[∅\]/u);
    expect(syntaxTerminals(next)).toEqual(['私','本','読む','。']);
    expect(projectCurrentSyntax(next,target('xbar','ja'))?.nodes).toEqual(tree.nodes);
    expect(projectCurrentSyntax(tree,target('dependency','ja'))).toBeUndefined();
    expect(projectCurrentSyntax(tree,target('bare','zh'))).toBeUndefined();
    expect(projectCurrentSyntax({...next,basis:undefined},target('xbar','ja'))).toBeUndefined();
    expect(projectCurrentSyntax({...tree,analysis:{...tree.analysis!,original:'違う'}},target('bare','ja'))).toBeUndefined();
    const scoped=structuredClone(tree);
    scoped.nodes[1].localTheory=xbar;
    expect(projectCurrentSyntax(scoped,target('bare','ja'))).toBeUndefined();
  });
  it('uses the same unambiguous heads for compact input and a later switch',()=>{
    for (const [language,text,graph] of [
      ['zh','他很帅','[S [NP 他] [AP [AdvP 很] 帅]]'],
      ['zh','我读书','[S [NP [PN 我]] [VP [VV 读] [NP [NN 书]]]]'],
      ['ja','私本読む','[S [NP 私] [VP [NP 本] 読む]]'],
    ]) {
      const tree=parse(language,text,graph,basic);
      for (const config of [xbar,bare]) {
        const next=projectCurrentSyntax(tree,target(syntaxForms[config.framework],language))!;
        expect(treeText(next)).toBe(treeText(parse(language,text,graph,config)));
      }
    }
    const flat=parse('zh','我读书','[S [NP 我] [VP 读 书]]',basic);
    expect(projectCurrentSyntax(flat,target('xbar','zh'))).toBeUndefined();
  });
  for (const [language,text,graph] of [
    ['zh','我读书',zh],['ja','私本読む。',ja],
    ['zh','这本书我说他读过','[S [NP_i [Det 这本] [N 书]] [S [NP [N 我]] [VP [V 说] [S t_i [NP [N 他]] [VP [V 读过] t_i]]]]]'],
    ['ko','이 책을 나는 그가 읽었다고 말했다','[S [NP_i [Det 이] [N 책을]] [S [NP [N 나는]] [VP [S t_i [NP [N 그가]] [VP t_i [V 읽었다고]]] [V 말했다]]]]'],
  ]) it('projects complete category replies without inheriting the previous subject convention for '+text,()=>{
    const presets=[basic,intro,xbar,theoryPresets['xbar-dp'],full,gb,minimalist];
    for (const from of presets) {
      const shown=parse(language,text,graph,from);
      // The provider returns the finished category tree without its derivation.
      const input=parse(language,text,shown,from);
      expect(input.basis).toBeUndefined();
      for (const to of [...presets,bare]) {
        if (to===from) continue;
        const next=projectCurrentSyntax(input,target(syntaxForms[to.framework],language,to))!;
        const expected=parse(language,text,graph,to);
        expect(next,from.framework+' → '+to.framework).toBeDefined();
        expect(analysisIssue(next,to)).toBeUndefined();
        expect(requestTheories(next).generation).toEqual(to);
        expect(syntaxTerminals(next)).toEqual(syntaxTerminals(shown));
        const chain=(tree:TreeDiagram)=>movementPairs(tree.nodes,tree.root,{bare:to.lexical}).map(p=>p.index).sort();
        expect(chain(next)).toEqual(chain(expected));
        if (from.vpSubject && to.vpSubject) expect(treeText(next)).toBe(treeText(expected));
      }
    }
  });
});

describe('selected syntax on new assistant diagrams',()=>{
  it('normalizes fresh syntax identifiers without confusing repeated head labels or guessing links',()=>{
    const original='他很帅';
    const input=target('bare','zh');
    const nodes=[
      {id:'T_2',label:'T[∅]',children:[1,'T_1']},{id:1,label:'他',role:null},
      {id:'T_1',label:'T[∅]',children:['T_0','A_1']},{id:'T_0',label:'T[∅]',children:null},
      {id:'A_1',label:'帅',children:[2,3]},{id:2,label:'很'},{id:3,label:'帅',children:[],role:''},
    ];
    const run=(items:unknown[],root='T_2')=>inputTreePlan(JSON.stringify({intent:'generate',original,
      diagram:{root,nodes:items}}),original,input,bare).next;
    const next=run(nodes);
    const raw=JSON.stringify({intent:'generate',original,diagram:{root:'T_2',nodes}});
    expect(treePlan(raw,'auto',input)).toMatchObject({kind:'generate',next});
    expect(()=>treePlan(raw,'review',input)).toThrow('TREE_SCOPE');
    expect(()=>treePlan(raw,'fix',input)).toThrow('TREE_RULE');
    expect(syntaxTerminals(next)).toEqual(['他','很','帅']);
    expect(categories(next)).toEqual(['T[∅]','T[∅]','帅']);
    expect(treeDiagramSchema.safeParse(next).success).toBe(true);
    expect(()=>run([...nodes,nodes[1]])).toThrow('TREE_DUPLICATE');
    expect(()=>run(nodes,'n1')).toThrow('TREE_REFERENCE');
    expect(()=>run([...nodes,{id:9,label:'帅'}])).toThrow('TREE_LINK');
    const change=(children:unknown[])=>nodes.map(n=>n.id==='A_1'?{...n,children}:n);
    expect(()=>run(change([3,3]))).toThrow('TREE_LINK');
    expect(()=>run(change([2,'帅']))).toThrow('TREE_REFERENCE');
    expect(()=>run(change([3,2]))).toThrow('TREE_YIELD');
    expect(()=>run(nodes.map(n=>({...n,localTheory:gb})))).toThrow();
    expect(()=>run(nodes.map(n=>({...n,edits:[]})))).toThrow();
  });
  it('distinguishes lexical BPS from category Merge and requests direct JSON on a syntax repair',()=>{
    for (const provider of ['deepseek','openai','anthropic','google','custom'] as const) {
      const protocol=(configuration:SyntaxTheory,repair?:object)=>assistantProtocol('/api/ai/tree',provider,
        JSON.stringify({module:'tree',sourceOnly:true,task:'auto',configuration,tree:target('bare','zh'),repair}));
      expect(protocol(bare).system).toContain('Reuse the label, never the node ID');
      expect(protocol(minimalist).system).not.toContain('Reuse the label, never the node ID');
      expect(protocol(bare).direct).toBe(false);
      const repair=protocol(bare,{code:'TREE_LINK'});
      expect(repair.direct).toBe(true);
      expect(repair.system).toContain('one JSON object without tool calls');
    }
  });
  for (const [language,original,neutral] of [
    ['zh-Hant','我讀書',zh.replace('读','讀').replace('书','書')],['ja','私本読む。',ja],
    ['ko','나는 책을 읽는다.','[S [NP [N 나는]] [VP [NP [N 책을]] [V 읽는다]] [. .]]'],
    ['tr','Ben kitap okuyorum.','[S [NP [N Ben]] [VP [NP [N kitap]] [V okuyorum]] [. .]]'],
    ['fr','Je lis un livre.','[S [NP [PRP Je]] [VP [V lis] [NP [Det un] [N livre]]] [. .]]'],
    ['ar','أنا أقرأ الكتاب.','[S [NP [N أنا]] [VP [V أقرأ] [NP [N الكتاب]]] [. .]]'],
  ]) {
    for (const [id,config] of Object.entries({basic,intro,xbar,dp:theoryPresets['xbar-dp'],full,gb,bare,minimalist})) {
      it(language+' projects and reopens '+id+' with the same pronounced tokens',()=>{
        const source=drawTree(neutral);
        const tree=parse(language,original,source,config);
        expect(editorForm(tree)).toBe(syntaxForms[config.framework]);
        expect(tree.analysis).toMatchObject({original,language,autoLanguage:true,theory:config,preference:config});
        expect(syntaxTerminals(tree)).toEqual(syntaxTerminals(source));
        expect(diagnose(tree).filter(d=>d.kind==='constraint' || d.kind==='data' || d.code==='source-alignment')).toEqual([]);
        const cats=categories(tree);
        if ('lexical' in config && config.lexical) {
          expect(tree.nodes.filter(n=>n.children.length).every(n=>n.children.length===2)).toBe(true);
          expect(cats).not.toContain('VP');
          expect(cats).toContain(syntaxTerminals(source).find(w=>['讀','読む','읽는다','okuyorum','lis','أقرأ'].includes(w)));
          if (['ja','ko','tr'].includes(language)) expect(treeText(tree)).toMatch(/(?:読む|읽는다|okuyorum).*T\[∅\]/u);
          expect(syntaxTerminals(convertTheory(tree,basic))).toEqual(syntaxTerminals(source));
        } else {
          expect(name(tree)).toBe(config.cp==='root'?'CP':config.clause);
          expect(cats.includes('DP')).toBe(config.dp);
          expect(cats.includes('vP')).toBe(config.littleV);
          expect(cats.includes('V′')).toBe(config.projection==='full');
          expect(cats.includes('T′')).toBe(config.projection==='full' && config.clause==='TP');
          expect(movementPairs(tree.nodes,tree.root)).toHaveLength(config.vpSubject?1:0);
          expect(tree.nodes.some(n=>/^⟨.+⟩₁$/u.test(n.label))).toBe(config.movement==='copy');
        }
        expect(treeText(tree)).not.toMatch(/\b(?:past|pres)\b/u);
        const reopened=treeDiagramSchema.parse(JSON.parse(JSON.stringify(tree)));
        expect(parse(language,original,reopened,config).nodes).toEqual(tree.nodes);
      });
    }
  }
  it('repairs actual layers, not just the root or stored preset',()=>{
    const partial='[TP [NP [N 我]] [T′ [T ∅] [VP [V 读] [NP [N 书]]]]]';
    const a=parse('zh','我读书',partial,gb);
    expect(name(a)).toBe('CP');
    expect(categories(a)).toEqual(expect.arrayContaining(['C′','IP','I′','V′','N′']));
    expect(categories(a)).not.toContain('TP');
    expect(treeText(a)).toMatch(/NP₁.*VP t₁/u);
    const b=parse('zh','我读书',partial,full);
    expect(categories(b).filter(c=>c==='DP')).toHaveLength(2);
    expect(categories(b)).toEqual(expect.arrayContaining(['C′','D′','T′','V′','N′']));
    const c=parse('zh','我读书','[TP [DP [D 我]] [T ∅] [VP [V 读] [NP [N 书]]]]',basic);
    expect(name(c)).toBe('S');
    expect(categories(c)).not.toContain('DP');
    expect(syntaxTerminals(c)).toEqual(['我','读','书']);
  });
  it('does not let a generic wrapper hide the main clause or stand in for an analysis',()=>{
    for (const wrapper of ['ROOT','X','TOP']) {
      expect(name(parse('zh','我读书','['+wrapper+' '+zh+']',full))).toBe('CP');
      expect(()=>parse('zh','我读书','['+wrapper+' 我 读 书]',basic)).toThrow('TREE_RULE');
    }
  });
  it('recovers single heads and common lexical categories without guessing a flat predicate',()=>{
    for (const graph of ['[S [NP 我] [VP 读 [NP 书]]]','[S [NP [PRON 我]] [VP [VERB 读] [NP [NOUN 书]]]]',
      '[TP [NP [N 我]] [VP [V 读] [NP [N 书]]]]']) {
      const tree=parse('zh','我读书',graph,full);
      expect(categories(tree)).toEqual(expect.arrayContaining(['V′','V','N′','N','D′','D','T′','T','C′','C']));
      expect(syntaxTerminals(tree)).toEqual(['我','读','书']);
    }
    for (const graph of ['[X 我 读 书]','[S [NP 我] [VP 读 书]]','[TP 我读书]']) {
      expect(()=>parse('zh','我读书',graph,full)).toThrow('TREE_RULE');
    }
  });
  it('distinguishes embedded CP from root CP and does not wrap standalone phrases',()=>{
    const sentence='[S [NP [N 我]] [VP [V 想] [S [NP [N 他]] [VP [V 来]]]]]';
    for (const config of [intro,xbar,full]) {
      const tree=parse('zh','我想他来',sentence,config);
      expect(categories(tree).filter(n=>n==='CP')).toHaveLength(config===full?2:1);
    }
    expect(name(parse('zh','我读书',parse('zh','我读书',zh,full),xbar))).toBe('TP');
    expect(name(parse('fr','le livre','[NP [Det le] [N livre]]',full))).toBe('DP');
    const partial='[S [NP [N 我]] [VP [V 想] [TP [NP [N 他]] [T ∅] [VP [V 来]]]]]';
    expect(categories(parse('zh','我想他来',partial,full)).filter(n=>n==='CP')).toHaveLength(2);
  });
  it('removes a GB subject trace only in the same clause and keeps independent gaps',()=>{
    const fromGB=parse('zh','我读书',zh,gb);
    const ordinary=parse('zh','我读书',fromGB,basic);
    expect(treeText(ordinary)).toBe(zh);
    expect(movementPairs(ordinary.nodes,ordinary.root)).toHaveLength(0);
    const moved='[S [NP₁ [N 书]] [S [NP [N 我]] [VP [V 读] t₁]]]';
    const embedded='[S [NP₁ [N 我]] [VP [V 想] [S [VP t₁ [V 读]]]]]';
    for (const [original,graph] of [['书我读',moved],['我想读',embedded]]) {
      expect(treeText(parse('zh',original,graph,basic))).toBe(graph);
    }
  });
  it('honours head overrides on silent projections, while retaining overt order',()=>{
    const config:SyntaxTheory={...full,head:'final',heads:{VP:'initial',CP:'initial'}};
    const tree=parse('zh','我读书',zh,config);
    expect(treeText(tree)).toMatch(/C ∅.*我.*D ∅.*读.*书.*D ∅.*T ∅/u);
    expect(syntaxTerminals(tree)).toEqual(['我','读','书']);
    expect(()=>parse('zh','我读书',zh,{...xbar,head:'final'})).toThrow('TREE_RULE');
    const corrected=parse('ja','私本読む。',parse('ja','私本読む。',ja,{...full,heads:{TP:'initial',CP:'initial'}}),full);
    expect(treeText(corrected)).toMatch(/読む.*T ∅.*C ∅/u);
  });
  it.each([
    ['ja','私が本を読みます。','[S [NP [N 私] [P が]] [VP [NP [N 本] [P を]] [V 読み] [Aux ます]] [PUNCT 。]]','T ます'],
    ['hi','मैं किताब पढ़ता हूँ।','[S [NP [N मैं]] [VP [NP [N किताब]] [V पढ़ता] [AUX हूँ]] [PUNCT ।]]','T हूँ'],
    ['fr','Marie a lu le livre.','[S [NP [N Marie]] [VP [Aux a] [VP [V lu] [NP [Det le] [N livre]]]] [. .]]','T a'],
    ['fa','من کتاب می‌خوانم','[S [NP [N من]] [VP [NP [N کتاب]] [V می‌خوانم]]]','V می‌خوانم'],
  ])('keeps the surface order of particles, auxiliaries and stems in %s',(language,original,graph,head)=>{
    const next=parse(language,original,graph,full);
    expect(treeText(next)).toContain('['+head+']');
    expect(syntaxTerminals(next)).toEqual(syntaxTerminals(drawTree(graph)));
    expect(diagnose(next).map(d=>d.code)).not.toContain('head-direction');
  });
  it('keeps joiners within words but rejects controls and detached joiners',()=>{
    expect(labelAllowed('می‌خوانم')).toBe(true);
    for (const label of ['\u200c','a\u202eb','\u200dabc','a\u200db\u0000']) expect(labelAllowed(label)).toBe(false);
  });
  it('only adds an explicitly selected and supported functional projection',()=>{
    const graph='[S [NP [PN 我]] [VP [Neg 没有] [VV 买] [NP [DT 这] [CL 本] [NN 书]]] [PU 。]]';
    const tree=parse('zh','我没有买这本书。',graph,{...full,functional:['NegP','AspP']});
    expect(categories(tree)).toEqual(expect.arrayContaining(['NegP','Neg′','Neg','C′','TP','DP']));
    expect(categories(tree)).not.toContain('AspP');
    expect(categories(parse('zh','我没有买这本书。',graph,full))).not.toContain('NegP');
    expect(syntaxTerminals(tree)).toEqual(['我','没有','买','这','本','书','。']);
  });
  it('checks the selected vP and subject copy through an intervening NegP',()=>{
    const config:SyntaxTheory={...minimalist,functional:['NegP']};
    const graph='[S [NP [N 我]] [VP [Neg 没] [V 读] [NP [N 书]]]]';
    const tree=parse('zh','我没读书',graph,config);
    expect(categories(tree)).toEqual(expect.arrayContaining(['vP','NegP']));
    expect(parse('zh','我没读书',tree,config).nodes).toEqual(tree.nodes);
    const missing='[CP [C ∅] [TP [DP [D 我]] [T [T ∅] [NegP [Neg 没] [VP [V 读] [DP [D 书]]]]]]]';
    const repaired=parse('zh','我没读书',missing,config);
    expect(categories(repaired)).toEqual(expect.arrayContaining(['vP','NegP']));
    expect(treeText(repaired)).toContain('⟨我⟩₁');
    expect(syntaxTerminals(repaired)).toEqual(['我','没','读','书']);
  });
  it('does not silently retain lexical BPS when a phrase tree is selected',()=>{
    const lexical=parse('zh','我读书',zh,bare);
    expect(()=>parse('zh','我读书',lexical,basic)).toThrow('TREE_RULE');
    expect(()=>parse('zh','我读书',lexical,full)).toThrow('TREE_RULE');
  });
  it('prevents word fusion but permits finer segmentation in non-English input',()=>{
    expect(()=>parse('fr','Je lis','[S [V Jelis]]',basic)).toThrow('TREE_YIELD');
    expect(()=>parse('fr','Je lis','[S [V "Je lis"]]',basic)).toThrow('TREE_YIELD');
    expect(syntaxTerminals(parse('fr',"J'aime lire","[S [NP [N J’]] [VP [V aime] [VP [V lire]]]]",basic))).toEqual(['J’','aime','lire']);
  });
  it('keeps cross-view preferences out of a new generation but preserves conversational theory requests',()=>{
    const input=target('xbar','zh',minimalist);
    expect(input.analysis?.preference).toBeUndefined();
    expect(()=>inputTreePlan(reply('我读书',zh),'我读书',input,basic)).toThrow('TREE_RULE');
    const response=JSON.parse(reply('我读书',zh));
    const raw=JSON.stringify({...response,preset:'minimalist',theory:{dp:true}});
    expect(inputTreePlan(raw,'我读书',input,gb).next.analysis?.theory).toEqual(gb);
    const plan=treePlan(raw,'auto',input,undefined,gb);
    if (plan.kind!=='generate') throw Error('Missing generation');
    expect(plan.next.analysis).toMatchObject({theory:minimalist,preference:gb});
  });
  it('keeps the requested form across follow-ups even when the conversion source is a constituency tree',()=>{
    for (const config of [xbar,bare]) {
      const input=target(syntaxForms[config.framework],'zh');
      const tree=inputTreePlan(reply('我读书',zh),'我读书',input,config).next;
      expect(tree.basis?.form).toBe('constituency');
      expect(requestTheories(tree).generation).toEqual(config);
      expect(requestTheories(tree,basic).generation).toEqual(config);
    }
    const once=convertTheory({...drawTree(zh),analysis:{mode:'syntax',convention:'standard',language:'zh',original:'我读书'}},gb,false);
    expect(requestTheories(once)).toEqual({configured:gb,generation:basic});
    expect(requestTheories(once,gb).generation).toEqual(gb);
    expect(requestTheories(target('xbar','zh',full),undefined,true).generation).toEqual(full);
  });
  it('uses the pending chat target for generation only, retaining the visible graph and its scope for edits',()=>{
    const current=parse('zh','我读书',zh,basic);
    const pending=target('xbar','ja',gb);
    const run=(raw:string,scope?:string)=>treePlan(raw,'auto',current,scope,basic,gb,undefined,pending);
    const japanese=reply('私本読む。',ja);
    const next=run(japanese);
    if (next.kind!=='generate') throw Error('Missing generation');
    expect(next.next.analysis).toMatchObject({language:'ja',theory:gb,preference:gb});
    expect(categories(next.next)).toEqual(expect.arrayContaining(['CP','IP','V′']));
    const vp=current.nodes.find(n=>n.label==='VP')!.id;
    expect(()=>run(japanese,vp)).toThrow('TREE_SCOPE');
    expect(()=>treePlan(japanese,'review',current,undefined,basic,gb,undefined,pending)).toThrow('TREE_SCOPE');
    const edit=run(JSON.stringify({intent:'edit',edits:[{op:'set',id:vp,role:'pred'}]}),vp);
    if (edit.kind!=='change') throw Error('Missing edit');
    expect(edit.next.nodes.find(n=>n.id===vp)?.role).toBe('pred');
    expect(edit.next.analysis).toMatchObject({language:'zh',theory:basic,original:'我读书'});
  });
  it('keeps the actual lower copy in unspaced text and normalizes only proven index pairs',()=>{
    const input='[S [NP [N 私] [PART は]] [VP [NP [N 本] [PART を]] [V 読む]]]';
    const next=parse('ja','私は本を読む',input,minimalist);
    expect(treeText(next)).toContain('⟨私は⟩₁');
    const ascii={...next,nodes:next.nodes.map(n=>({...n,label:n.label.replace('⟨私は⟩','t').replace('₁','_1')}))};
    const fixed=parse('ja','私は本を読む',ascii,minimalist);
    expect(fixed.nodes).toEqual(next.nodes);
    const wrong={...next,nodes:next.nodes.map(n=>({...n,label:n.label.replace('⟨私は⟩','⟨本を⟩')}))};
    expect(parse('ja','私は本を読む',wrong,minimalist).nodes).toEqual(next.nodes);
    expect(syntaxTerminals(parse('zh','CO₂','[NP [N CO₂]]',full))).toEqual(['CO₂']);
  });
});

describe('successive movement across analysis languages',()=>{
  function arrows(tree:TreeDiagram) {
    const board={...tree,analysis:{...tree.analysis!,display:{...initialDisplay,arrows:true}}};
    return new Map(layoutTree(board,undefined,{generated:true}).edges.flatMap(({movement})=>
      movement ? [[movement.from.id,movement.to.id] as const] : []));
  }
  for (const [language,original,phrase,graph] of [
    ['zh-Hans','这本书我说他读过','这本书','[S [NP_i [Det 这本] [N 书]] [S [NP [N 我]] [VP [V 说] [S t_i [NP [N 他]] [VP [V 读过] t_i]]]]]'],
    ['ja','この本を私が彼が読んだと言った','この本を','[S [NP_i [Det この] [N 本を]] [S [NP [N 私が]] [VP [S t_i [NP [N 彼が]] [VP t_i [V 読んだと]]] [V 言った]]]]'],
    ['ko','이 책을 나는 그가 읽었다고 말했다','이 책을','[S [NP_i [Det 이] [N 책을]] [S [NP [N 나는]] [VP [S t_i [NP [N 그가]] [VP t_i [V 읽었다고]]] [V 말했다]]]]'],
    ['ar','الكتاب قلت إنه قرأ','الكتاب','[S [NP_i [N الكتاب]] [S [VP [V قلت] [S t_i [NP [N إنه]] [VP [V قرأ] t_i]]]]]'],
    ['fr','Quel livre Marie pense avoir lu','Quel livre','[S [NP_i [Det Quel] [N livre]] [S [NP [N Marie]] [VP [V pense] [S t_i [VP [Aux avoir] [VP [V lu] t_i]]]]]]'],
  ]) {
    for (const [preset,config] of Object.entries({basic,intro,xbar,dp:theoryPresets['xbar-dp'],full,gb,bare,minimalist})) {
      it(language+' links each site to the next in '+preset,()=>{
        const input=drawTree(graph);
        const [middle,lower]=input.nodes.filter(n=>n.label==='t_i').map(n=>n.id);
        input.nodes.reverse();
        const tree=parse(language,original,input,config);
        const expected=config.movement==='copy' ? '⟨'+phrase+'⟩₁' : 't₁';
        const links=arrows(tree);
        expect(links.get(lower)).toBe(middle);
        expect(tree.nodes.filter(n=>n.label===expected).map(n=>n.id).sort()).toEqual([middle,lower].sort());
        const target=tree.nodes.find(n=>n.id===links.get(middle))!;
        if ('lexical' in config && config.lexical) expect(target.label).toMatch(/₁$/u);
        else expect(target.label).toBe(config.dp?'DP₁':'NP₁');
        expect([...links.values()].filter(id=>id===target.id)).toHaveLength(1);
        expect(syntaxTerminals(tree)).toEqual(syntaxTerminals(input));
        expect(arrows(treeDiagramSchema.parse(JSON.parse(JSON.stringify(tree))))).toEqual(links);
      });
    }
  }
  it.each([
    ['de','Liest er das Buch','[CP [C Liest₁] [TP [NP [N er]] [VP [NP [Det das] [N Buch]] [V t₁]] [T t₁]]]'],
    ['ja','彼が本を読む','[CP [TP [NP [N 彼が]] [VP [NP [N 本を]] [V t₁]] [T t₁]] [C 読む₁]]'],
  ])('preserves the selected head chain in %s without turning Merge labels into traces',(language,original,graph)=>{
    const input=drawTree(graph);
    const word=(head:string)=>input.nodes.find(n=>n.label===head)!.children[0];
    for (const config of [xbar,gb,minimalist,bare]) {
      const tree=parse(language,original,input,config);
      const links=arrows(tree);
      expect(links.get(word('V'))).toBe(word('T'));
      expect(links.get(word('T'))).toBe(word('C'));
      expect(tree.nodes.some(n=>n.children.length && n.label==='t₁')).toBe(false);
      expect(syntaxTerminals(tree)).toEqual(syntaxTerminals(input));
    }
    const simple=arrows(parse(language,original,input,basic));
    expect(simple).toEqual(new Map([[word('V'),word('C')]]));
  });
  it('realizes only the converted portion of a chain with an external binder',()=>{
    const tree=parse('zh','这本书我读过','[S [NP₁ [Det 这本] [N 书]] [S t₁ [NP [N 我]] [VP [V 读过] t₁]]]',basic);
    const vp=tree.nodes.find(n=>n.label==='VP')!;
    const mixed=convertConstituent(tree,vp.id,{...basic,movement:'copy'}).next;
    expect(treeText(mixed)).toContain('⟨这本书⟩₁');
    expect(mixed.nodes.filter(n=>n.label==='t₁')).toHaveLength(1);
    expect(arrows(mixed)).toEqual(arrows(tree));
    const invalid=structuredClone(mixed);
    invalid.nodes.find(n=>n.label==='⟨这本书⟩₁')!.label='⟨我⟩₁';
    expect(arrows(invalid).size).toBe(1);
    invalid.nodes.find(n=>n.label==='⟨我⟩₁')!.label='t₁';
    expect(arrows(invalid).size).toBe(1);
  });
  it('resolves the full displaced phrase before spelling copies in an already projected tree',()=>{
    const sentence='这本书我说他读过';
    const tree=parse('zh',sentence,'[S [NP₁ [Det 这本] [N 书]] [S [NP [N 我]] [VP [V 说] [S t₁ [NP [N 他]] [VP [V 读过] t₁]]]]]',minimalist);
    const original=arrows(tree);
    tree.nodes.find(n=>n.label==='DP₁')!.label='DP';
    tree.nodes.find(n=>n.label==='书')!.label='书₁';
    const restored=parse('zh',sentence,tree,minimalist);
    expect(restored.nodes.filter(n=>n.label==='⟨这本书⟩₁')).toHaveLength(2);
    expect(arrows(restored)).toEqual(original);
  });
  it('uses the actual movement setting for repeated manual moves and assistant links',()=>{
    const config:SyntaxTheory={...basic,movement:'copy'};
    const tree=parse('ja','この本を読む','[S [S [VP [NP [Det この] [N 本を]] [V 読む]]]]',config);
    const np=tree.nodes.find(n=>n.label==='NP')!.id;
    const middle=tree.nodes.find(n=>n.label==='S' && n.id!==tree.root)!.id;
    const first=moveConstituent(tree,np,middle);
    const second=moveConstituent(first,np,tree.root);
    const [low,high]=second.nodes.filter(n=>n.label==='⟨この本を⟩₁');
    expect(arrows(second)).toEqual(new Map([[low.id,high.id],[high.id,np]]));
    const edits=[{op:'add',parent:middle,id:'gap',label:'∅',index:0},{op:'link',id:np,trace:'gap'}];
    const plan=treePlan(JSON.stringify({intent:'edit',edits}),'fix',second);
    if (plan.kind!=='change') throw Error('Missing edit');
    expect(plan.next.nodes.find(n=>n.id==='gap')?.label).toBe('⟨この本を⟩₁');
    const bad=[{op:'set',id:low.id,label:'t₁'}];
    expect(treePlan(JSON.stringify({intent:'review',items:[{node:low.id,severity:'error',reason:'Check',edits:bad}]}),'review',second))
      .toMatchObject({items:[{incompatible:true,edits:[]}]});
    expect(()=>treePlan(JSON.stringify({intent:'edit',edits:bad}),'auto',second)).toThrow('TREE_RULE');
  });
});

describe('distinct tree formats',()=>{
  it('requires real head features and aligns the annotated words, including punctuation',()=>{
    const graph='["S|HEAD 读" 我|N ["VP|HEAD 读" 读|V 书|N] 。]';
    const tree=parse('zh','我读书。',graph,basic,'feature');
    expect(syntaxTerminals(tree)).toEqual(['我|N','读|V','书|N','。']);
    expect(tree.analysis?.theory).toBeUndefined();
    expect(()=>parse('zh','我读书。',graph.replace('HEAD 读','HEAD 看'),basic,'feature')).toThrow('TREE_RULE');
    expect(()=>parse('zh','我读书。',graph.replace('书|N','报|N'),basic,'feature')).toThrow('TREE_YIELD');
  });
  it('checks CCG application for both head directions, ignoring lexical annotations only in the yield',()=>{
    const left='[S 我|NP [S\\NP "读|(S\\NP)/NP" 书|NP]]';
    const right='[S 私|NP [S\\NP 本|NP "読む|(S\\NP)\\NP"]]';
    expect(syntaxTerminals(parse('zh','我读书',left,basic,'ccg'))).toEqual(['我|NP','读|(S\\NP)/NP','书|NP']);
    expect(syntaxTerminals(parse('ja','私本読む',right,basic,'ccg'))).toEqual(['私|NP','本|NP','読む|(S\\NP)\\NP']);
    expect(()=>parse('zh','我读书',left.replace('/NP','\\NP'),basic,'ccg')).toThrow('TREE_RULE');
  });
  it('simplifies POS nodes and punctuation but never drops a pronounced token',()=>{
    const sent='[S [NP [N 我]] [VP [V 读] [NP [N 书]]] [PUNCT 。]]';
    for (const graph of [sent,'[S [NP 我] [VP 读 [NP 书]]]']) {
      expect(treeText(parse('zh','我读书。',graph,basic,'ast'))).toBe('[S [NP 我] [VP 读 [NP 书]]]');
    }
    expect(()=>parse('zh','我读书了。',sent,basic,'ast')).toThrow('TREE_YIELD');
    expect(()=>parse('fr',"J'aime.",'[S J aime]',basic,'ast')).toThrow('TREE_YIELD');
  });
  it.each(['ccg','feature'] as const)('does not stamp a constituency result as %s and identifies the repair',form=>{
    expect(()=>parse('zh','我读书',zh,basic,form)).toThrow(PlanError);
    try { parse('zh','我读书',zh,basic,form); }
    catch (e) { expect((e as PlanError).issue).toMatch(/Node n\d+.*(?:CCG|HEAD|word)/u); }
  });
  it('checks order and root roles for dependency replies on both generation paths',()=>{
    const graph={root:'v',nodes:[
      {id:'o',label:'书',order:3,role:'obj',children:[]},
      {id:'v',label:'读',order:2,role:'root',children:['s','o']},
      {id:'s',label:'我',order:1,role:'nsubj',children:[]},
    ]};
    const board=target('dependency','zh');
    const raw=reply('我读书',graph);
    const plan=treePlan(raw,'auto',board);
    if (plan.kind!=='generate') throw Error('Missing generation');
    expect(plan.next.kind).toBe('dependency');
    expect(syntaxTerminals(plan.next)).toEqual(['我','读','书']);
    expect(plan.next.analysis?.theory).toBeUndefined();
    for (const bad of [raw.replace('"obj"','"root"'),raw.replace('"root",','"obj",'),raw.replace('"order":3','"order":4')]) {
      expect(()=>inputTreePlan(bad,'我读书',board,basic)).toThrow('TREE_ORDER');
      expect(()=>treePlan(bad,'auto',board)).toThrow('TREE_ORDER');
    }
  });
  it.each(['ast','dependency','ccg','feature'] as const)('keeps PSG instructions out of %s generation',form=>{
    const context=treeSkillContext(basic,'auto',['parse-syntax'],{disabled:[]},[],{form,language:'zh'});
    expect(context.skills.map(s=>s.name)).toEqual(['parse-syntax','notation-syntax']);
    expect(JSON.stringify(context.skills)).not.toContain('phrase-structure rules');
    const snapshot=JSON.stringify({module:'tree',sourceOnly:true,task:'auto',tree:target(form,'zh')});
    for (const provider of ['openai','google','anthropic','custom','deepseek'] as const) {
      const protocol=assistantProtocol('/api/ai/tree',provider,snapshot);
      expect(protocol.system).toContain(context.skills[1].instructions);
      const [tool]=JSON.parse(JSON.stringify(protocol.definitions));
      const schema=tool.function?.parameters ?? tool.input_schema ?? tool.functionDeclarations[0].parameters;
      const nodes=schema.properties.diagram.properties.nodes.items;
      expect(nodes.properties.morph).toBeUndefined();
      expect(nodes.required.includes('order')).toBe(form==='dependency');
    }
  });
  it('spells out the requested projection, chain type and language-specific directions',()=>{
    const context=treeSkillContext(gb,'auto',[],{disabled:[]},[],{form:'xbar',language:'ja'});
    const text=context.skills.at(-1)!.instructions;
    for (const part of ['X′','IP','CP','NP','VP final','trace t₁']) expect(text).toContain(part);
    expect(formDefault('syntax','xbar')).toBe('xbar');
  });
});

describe('non-English word formation',()=>{
  const graph:TreeDiagram={root:'w',nodes:[
    {id:'w',label:'evler',children:['n','s'],morph:{form:'evler',pos:'N',features:'Number=Plur',operation:'inflection'}},
    {id:'n',label:'ev',children:[],morph:{form:'ev',pos:'N',roles:'root'}},
    {id:'s',label:'-ler',children:[],morph:{form:'ler',roles:'suffix'}},
  ]};
  it.each(morphologyFrameworks)('uses the selected %s analysis',framework=>{
    const config={mode:'morphology' as const,framework};
    const input=parseTarget({...graph,analysis:{mode:'morphology',language:'tr',original:'',convention:'standard',preference:config}},
      {version:1,language:'tr',autoLanguage:false});
    const tree=inputTreePlan(reply('evler',graph),'evler',input,config).next;
    expect(tree.analysis).toMatchObject({mode:'morphology',language:'tr',theory:config,original:'evler'});
    const roles=tree.nodes.map(n=>n.morph?.roles);
    if (framework==='distributed') {
      expect(roles).toContain('categoriser');
      expect(tree.nodes.some(node=>node.label==='√EV' && !node.morph?.pos)).toBe(true);
    } else if (framework==='paradigm') expect(roles).toContain('paradigm cell');
    else if (framework==='lexeme' || framework==='process') expect(roles).not.toContain('suffix');
    else expect(roles).toContain('suffix');
  });
});
