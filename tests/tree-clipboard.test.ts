import { expect, it } from 'vitest';
import { cancelMovement, drawTree, exampleTree, moveConstituent, treeClipboardText, treeForms, treeSource, treeText, type TreeDiagram } from '../src/shared/tree';
import { anchorMovements } from '../src/shared/tree-movement';
import { defaultTreeStyle, initialDisplay, theoryPresets, type TreeDisplay } from '../src/shared/tree-theory';
import { convertTheory } from '../src/shared/theory-conversion';
import { generatePhrases } from '../src/shared/tree-phrases';
import { layoutTree } from '../src/shared/tree-render';
import { treeLatex } from '../src/shared/tree-latex';
import { surfaceWords } from '../src/shared/tree-edit';
import { syntaxTerminals } from '../src/shared/tree-validation';
import { displaySyntax } from '../src/shared/theory-view';

it('retains phonetic modifiers in typed and edited leaves across text copies', () => {
  const typed = drawTree('［Ｓ ［Ｎ pʰ］ ［Ｖ tʲ］］');
  expect(typed.nodes.filter(node => !node.children.length).map(node => node.label)).toEqual(['pʰ', 'tʲ']);
  for (const tree of [typed, drawTree('1 x 2 nsubj\n2 y 0 root')]) {
    const leaf = tree.nodes.find(node => !node.children.length)!;
    leaf.label = 'kʷ';
    for (const text of [treeClipboardText(tree, false), treeText(tree)]) {
      expect(drawTree(text).nodes.some(node => node.label === 'kʷ'), text).toBe(true);
    }
  }
});

function shown(tree: TreeDiagram, display: Partial<TreeDisplay> = {}) {
  return {...tree,analysis:{mode:'syntax' as const,language:'en',convention:'standard',original:'synthetic',
    display:{...initialDisplay,arrows:true,...display}}};
}

// Compare endpoints by their path in the tree, including when identical
// traces occur twice. IDs and storage order need not survive a text paste.
function routes(tree: TreeDiagram, generated: boolean) {
  const ids = new Map<string,string>();
  const byId = new Map(tree.nodes.map(node=>[node.id,node]));
  function visit(id:string,path:string) {
    ids.set(id,path);
    byId.get(id)!.children.forEach((child,i)=>visit(child,path+'.'+i));
  }
  visit(tree.root,'');
  return layoutTree(tree,undefined,{generated}).edges.flatMap(({movement})=>movement
    ? [ids.get(movement.from.id)+(movement.both ? '<>' : '->')+ids.get(movement.to.id)] : []).sort();
}

function roundTrip(tree: TreeDiagram) {
  const before = JSON.stringify(tree);
  const text = treeClipboardText(tree,true);
  expect(text).not.toMatch(/# Lingfern|[₀-₉⁰]/u);
  for (const group of [false,true]) {
    const pasted = shown(drawTree(text,'constituency',undefined,group));
    expect(routes(pasted,false),text).toEqual(routes(tree,true));
    expect(treeClipboardText(pasted,false)).toBe(text);
  }
  expect(JSON.stringify(tree)).toBe(before);
  return text;
}

it('separates a phrase coindex from a lexical link in the same sentence',()=>{
  const expected = '[CP [WhP_1 [Wh Which] [Wh′ [N book]]] [C′ [C did_2] [TP [NP "the student"] [T′ [T t_2 ->3] [VP [V′ [V read] [NP t_1]]]]]]]';
  const original = shown(drawTree(expected));
  expect(treeClipboardText(original,false)).toBe(expected);
  for (const arrows of [true,false]) {
    const text = treeClipboardText(shown(original,{arrows}),false);
    expect(text).toBe(arrows ? expected : expected.replace(' ->3',''));
    for (const group of [true,false]) {
      const restored = shown(drawTree(text,'constituency',undefined,group));
      expect(routes(restored,false)).toEqual(['.1.1.1.0.0->.1.0.0','.1.1.1.1.0.1.0->.0']);
      expect(treeClipboardText(restored,false)).toBe(expected);
    }
  }
});

it.each([
  '# Lingfern tree xbar\n[TP [NP Kim] [VP left]]',
  '[CP [WhP_1<-3 [Wh Which] [N book]] t_1]',
  '[S [NP<>2 Kim] [VP left]]', '[S [NP Kim] <-2 [VP left]]',
  '[S a b->1]', '[S a "b"->1]', '[S a b -> 1]', '[S a ->2<>3 b c]',
  '[S a ->2 <-3 b c]', '[S a -> b]', '[S a ->0 b]', '[S a ->01 b]',
  '[S a b ->2]', '[S a b <>3]', '[S ->1]', '[S (NP Kim) [VP left]]',
])('rejects invalid bracket syntax or an invalid column address in %s',input=>{
  for (const group of [false,true])
    expect(()=>drawTree(input,'constituency',undefined,group)).toThrow('TREE_PARSE');
});

it('does not guess at ambiguous indices or add a second arrow to explicit references',()=>{
  for(const notation of [
    '[S [NP_1 Kim] [VP [V saw_1] t_1]]', '[S [NP₁ Kim] [VP [V saw₁] t₁]]',
    '[S [NP_1 Kim] [NP_1 Jo] t_1]', '[S [N CO₂] [N H₂]]',
  ]) expect(routes(shown(drawTree(notation)),false)).toEqual([]);
  for (const mark of ['_i','_1','₁']) {
    const explicit=shown(drawTree('[S [NP'+mark+' Kim] [VP [V saw <-3] t'+mark+']]'));
    expect(routes(explicit,false)).toEqual(['.1.1->.1.0.0']);
    expect(routes(shown(drawTree(treeClipboardText(explicit,false))),false)).toEqual(routes(explicit,false));
  }
  const shared=shown(drawTree('[S [DP Kim_1] [VP [V sees] t_1 ->1] [VP [V hears] t_1]]'));
  expect(routes(shared,false)).toEqual(['.1.1->.0.0','.2.1->.0.0']);
  roundTrip(shared);
});

it.each(['gb','minimalist'] as const)('preserves the controller as the movement target alongside PRO in %s',preset=>{
  const sentence='John promised Mary to leave.';
  const tree=shown(drawTree(sentence));
  tree.analysis.original=sentence;
  const projected=convertTheory(tree,theoryPresets[preset]);
  const text=roundTrip(projected);
  expect(text).toContain('PRO_1');
  const pasted=shown(drawTree(text));
  const byId=new Map(pasted.nodes.map(n=>[n.id,n.label]));
  const targets=layoutTree(pasted).edges.flatMap(e=>e.movement ? [byId.get(e.movement.to.id)] : []);
  expect(targets).toContain(preset==='gb' ? 'NP₁' : 'DP₁');
  expect(targets).not.toContain('PRO₁');
});

it.each([
  '[S [NP [D the] [N book_1]] [VP t_1 ->2]]',
  '[S [V Jo_1] ⟨Pat⟩_1 ->1]',
  '[S [V Jo_1 <-2] ⟨Pat⟩_1]',
  '[S [NP Jo_1] [NP Kim_1] [VP t_1 ->1]]',
])('keeps the explicit arrow when the coindex does not license it in %s',source=>{
  const tree=shown(drawTree(source));
  const text=treeClipboardText(tree,false);
  expect(text).toBe(source);
  expect(routes(tree,false)).toHaveLength(1);
  expect(routes(shown(drawTree(text)),false)).toEqual(routes(tree,false));
});

it.each([
  ['DP_i','t_i'],['DP_j','⟨Kim⟩_j'],['WHNP-1','[-NONE- *T*-1]'],
])('extends and undoes the same written chain on %s', (label,gap)=>{
  const source='[CP [TP ['+label+' Kim] [VP [V arrived] '+gap+']]]';
  const tree=shown(drawTree(source));
  const head=tree.nodes.find(n=>n.label===label)!;
  const moved=moveConstituent(tree,head.id,tree.root);
  expect(treeText(moved)).toBe('[CP ['+label+' Kim] [TP '+gap+' [VP [V arrived] '+gap+']]]');
  expect(routes(moved,false)).toHaveLength(2);
  expect(()=>cancelMovement(moved,head.id)).toThrow('TREE_CHOOSE_TRACE');
  const intermediate=moved.nodes.find(n=>!n.children.length && !tree.nodes.some(before=>before.id===n.id))!;
  const back=cancelMovement(moved,intermediate.id);
  expect(treeText(back.diagram)).toBe(source);
  expect(treeText(cancelMovement(back.diagram,back.selected).diagram)).toBe('[CP [TP [VP [V arrived] ['+label.split(/[_-]/u)[0]+' Kim]]]]');
  expect(treeText(tree)).toBe(source);
});

it('preserves handwritten coindices between copies, traces and the clipboard',()=>{
  const source='[S [NPᵢ [NNP Kim]] [VP [VBD arrived] ⟨Kim⟩ᵢ]]';
  const before=shown(drawTree(source));
  before.analysis.original=source;
  const trace=convertTheory(before,theoryPresets.gb);
  const copy=convertTheory(trace,theoryPresets.minimalist);
  expect(treeText(trace)).toContain('[V arrived] t_i');
  expect(treeText(copy)).toContain('[V arrived] ⟨Kim⟩_i');
  for (const tree of [before,trace,copy]) {
    expect(routes(tree,false)).toHaveLength(1);
    const text=treeClipboardText(tree,false);
    expect(routes(shown(drawTree(text)),false)).toEqual(routes(tree,false));
  }
  const control=shown(drawTree('[S [DP_i Kim] [VP t_i [TP PRO_i [VP left]]]]'));
  const restored=cancelMovement(control,control.nodes.find(n=>n.label==='t_i')!.id);
  expect(treeText(restored.diagram)).toBe('[S [VP [DP_i Kim] [TP PRO_i [VP left]]]]');
  expect(routes(restored.diagram,false)).toEqual([]);
});

it('reads conventional bracket labels, letter coindices and typeset heads without changing the landing site',()=>{
  const expected = '[CP [DP_i [D Which] [N book]] [TP [DP Jo] [VP [V^0 read] [DP t_i]]]]';
  for (const input of [expected,expected.replace('[CP','[_{CP}').replace('DP_i','DP_{i}').replace('V^0','V^{0}'),
    expected.replace('[CP','[_CP').replaceAll('_i','ᵢ').replace('V^0','V⁰')]) {
    const tree = shown(drawTree(input));
    expect(treeClipboardText(tree,false)).toBe(expected);
    expect(routes(tree,false)).toEqual(['.1.1.1.0->.0']);
    expect(treeLatex(tree)).toContain('\\draw[->');
    expect(routes(shown(tree,{empty:false}),false)).toEqual([]);
    expect(routes(shown(tree,{arrows:false}),false)).toEqual([]);
    expect(treeClipboardText(shown(tree,{indices:false}),false)).toBe(expected);
  }
  expect(routes(shown(drawTree('[S [NP_i Kim] [NP_i Jo] t_i]')),false)).toEqual([]);
  expect(routes(shown(drawTree('[S [NP_i Kim] [VP [V saw] t_i ->2]]')),false)).toEqual(['.1.1->.1.0.0']);
});

it('accepts one Penn-style sentence with an empty wrapper and preserves tags and traces',()=>{
  const penn = '( (SBARQ (WHNP-1 (WP What))\n (SQ (VBD did) (NP-SBJ (NNP Mary)) (VP (VB read) (NP (-NONE- *T*-1)))) (. ?)))';
  const tree = shown(drawTree(penn));
  const text = treeClipboardText(tree,false);
  expect(text).toBe('[SBARQ [WHNP-1 [WP What]] [SQ [VBD did] [NP-SBJ [NNP Mary]] [VP [VB read] [NP [-NONE- *T*-1]]]] [. ?]]');
  expect(routes(tree,false)).toEqual(['.1.2.1.0.0->.0']);
  expect(routes(shown(drawTree(text)),false)).toEqual(routes(tree,false));
  expect(()=>drawTree('((S one) (S two))')).toThrow('TREE_PARSE');
  expect(()=>drawTree('((S (NP Kim) (VP left))')).toThrow('TREE_PARSE');
  expect(()=>drawTree('[S [NP Kim) [VP left]]')).toThrow('TREE_PARSE');
});

it('quotes numeric terminals and keeps a multiword base separate from its script',()=>{
  const tree = shown(drawTree('[S [CD 2026] [NP "New York"_i] [V^0 left] [NP t_i]]'));
  const text = treeClipboardText(tree,false);
  expect(text).toBe('[S [CD "2026"] [NP "New York"_i] [V^0 left] [NP t_i]]');
  expect(shown(drawTree(text)).nodes).toEqual(tree.nodes);
  expect(routes(tree,false)).toEqual(['.3.0->.1.0']);
  const stacked = shown(drawTree('[S [T^0_2 was] [V t_2]]'));
  expect(treeClipboardText(stacked,false)).toBe('[S [T⁰_2 was] [V t_2]]');
  expect(drawTree(treeClipboardText(stacked,false)).nodes).toEqual(stacked.nodes);
});

it.each([
  '[S "NP->VP"]',
  '[S ["X<-Y" word]]',
  '[S [V "a<>b"]]',
  '[S ["_NP" "a  b"@] ["_{V}" slept]]',
  '[S ["N"@"subj->topic" "left->right" ->2] [V returns]]',
  '[S [N "left  right_2"@"source role"] [V "x<>y"_1]]',
  '[NP "other" "word" ->3 [V last]]',
  '[VP "saw" "her" "there" <>1]',
  '[VP "x" "y"@"obj" <-1]',
])('preserves literal labels, roles and column links in %s',source=>{
  const tree = shown(drawTree(source));
  for (const text of [treeText(tree), treeClipboardText(tree,false)]) {
    expect(drawTree(text).nodes, text).toEqual(tree.nodes);
  }
});

it('keeps lexical coindices independent of display ordinals when indices or arrows are hidden',()=>{
  const original='The man who caught the ball was a famous football star';
  const parsed=shown(drawTree(original));
  parsed.analysis.original=original;
  const tree=convertTheory(parsed,theoryPresets['xbar-dp']);
  for (const triangles of [true,false]) {
    const style={...defaultTreeStyle,numbering:true,triangles};
    const view=generatePhrases(shown(tree,{style}));
    const column=triangles ? 9 : 10;
    const text=roundTrip(view);
    expect(text).toContain('[T was_2]');
    expect(text).toContain('[V t_2 ->'+column+']');
    expect(text).toBe(treeClipboardText(shown(view,{style:{...style,numbering:false}})));
    for (const indices of [true,false]) {
      const layout=layoutTree(shown(view,{style,indices}),undefined,{generated:true});
      const labels=layout.nodes.map(n=>n.label);
      expect(labels).toEqual(expect.arrayContaining(['T_3','T_4']));
      expect(labels).not.toContain('T_2');
      expect(labels).not.toContain('DP_1');
    }
    const hidden=roundTrip(shown(view,{style,indices:false}));
    expect(hidden).toContain('[T was]');
    expect(hidden).toContain('[V t ->'+column+']');
    const off=treeClipboardText(shown(view,{style,arrows:false}));
    expect(off).not.toMatch(/<-|->|<>/u);
    expect(treeClipboardText(shown(drawTree(off)),false)).toBe(text);
    const restored=shown(drawTree(text));
    const trace=restored.nodes.find(n=>n.label==='t₂')!;
    const unlinked=cancelMovement(restored,trace.id).diagram;
    expect(unlinked.nodes.map(n=>n.label)).not.toContain('T_2');
    expect(unlinked.nodes.map(n=>n.label)).toContain('was');
    expect(routes(unlinked,false)).toHaveLength(1);
  }
});

it('recovers old projected head indices without rewriting the user’s explicit bracket input',()=>{
  const written=shown(drawTree('[CP [C₂ Was] [TP [DP₁ Kim] [T t₂] [VP t₁ [V t₂]]]]'));
  const recovered=anchorMovements(written);
  expect(anchorMovements(recovered)).toBe(recovered);
  expect(treeClipboardText(written,false)).toContain('[C_2 Was]');
  const auto=roundTrip(recovered);
  expect(auto).toContain('[C Was_2]');
  expect(auto).toContain('[T t_2 ->1] [VP t_1 [V t_2]]');
  const hidden=roundTrip(shown(recovered,{indices:false}));
  expect(hidden).toContain('[T t ->1] [VP t_1 [V t ->3]]');
  expect(auto).toContain('[DP_1 Kim]');
});

it.each([
  ['Who did Mary see?', 'WHNP₁'],
  ['Where did Mary go?', 'WHADVP₁'],
  ['Which book did Mary read?', 'WHNP₁'],
  ['To whom did you speak?', 'WHPP₁'],
  ['The city was founded.', 'NP₁'],
  ['The letter from Mary was written by John.', 'NP₁'],
])('puts the movement index on the full constituent in %s', (sentence,expected)=>{
  const tree=generatePhrases(shown(drawTree(sentence),{style:{...defaultTreeStyle,triangles:true}}));
  const view=layoutTree(tree,undefined,{generated:true});
  const route=view.edges.find(edge=>edge.movement)!.movement!;
  const target=tree.nodes.find(n=>n.id===route.to.id)!;
  expect(target.label).toBe(expected);
  expect(target.children.length).toBeGreaterThan(0);
  const phrase=view.nodes.find(n=>n.id===target.id)!;
  const {x,y}=route.points.at(-1)!;
  const dx=Math.abs(x-phrase.x-phrase.width/2)-phrase.width/2;
  const dy=Math.abs(y-phrase.y-phrase.height/2)-phrase.height/2;
  expect(Math.max(dx,dy)).toBeCloseTo(0);
  roundTrip(tree);
});

it.each(treeForms)('round-trips generated %s text with scripts, numbering and reordered storage',form=>{
  const tree = shown(exampleTree(form),{heads:true,style:{...defaultTreeStyle,numbering:true}});
  tree.nodes.reverse();
  const text = roundTrip(tree);
  if (form === 'xbar') {
    expect(text).toContain('[V^0 caught]');
    expect(text).not.toContain('V^0_1');
    expect(text).toContain('[NP_1 [N′ [N^0 who]]]');
    expect(text).not.toContain('t_1 ->3');
    expect(text).toContain('t_2 ->10');
    expect(treeSource(tree)).toMatch(/^\[TP /u);
    expect(treeSource(tree)).toContain('who₁');
    const latex = treeLatex(shown(drawTree(text)));
    expect(latex).toContain('V\\textsuperscript{0}');
    expect(latex.match(/\\draw\[->/gu)).toHaveLength(2);
  }
});

it('keeps wh phrases intact and separates relative and passive gaps after folding',()=>{
  const folded = generatePhrases(shown(exampleTree(),{style:{...defaultTreeStyle,triangles:true}}));
  expect(roundTrip(folded)).toContain('[WHNP_1 [WP who]] [S t_1 ');
  const question = generatePhrases(shown(drawTree('Which book did Mary read?'),{style:{...defaultTreeStyle,triangles:true}}));
  expect(roundTrip(question)).toContain('[WHNP_1 "Which book"]');
  const shared = shown(drawTree('The book I read was written by Mary'));
  const text = roundTrip(shared);
  expect(text).toContain('[NP_2 [NP_1 [DT The] [NN book]]');
  expect(text).toContain('[VBD read] t_1');
  expect(text).toContain('[VBN written] t_2');
  expect(text).not.toContain('<-');
});

it('uses the full passive subject exactly once when realizing lower copies',()=>{
  const sentence='The book I read was written by Mary.';
  const source=shown(drawTree(sentence));
  source.analysis.original=sentence;
  for (const input of [source,anchorMovements(source)]) {
    const tree=convertTheory(input,theoryPresets.minimalist);
    const labels=tree.nodes.map(n=>n.label);
    expect(labels.filter(label=>label.startsWith('⟨The book'))).toEqual(['⟨The book⟩₁','⟨The book I read⟩₂']);
    expect(anchorMovements(tree)).toBe(tree);
    roundTrip(tree);
  }
});

it('keeps tense features silent inside a copied relative clause with marked heads',()=>{
  const sentence='The boy who came ran.';
  const source=shown(drawTree(sentence),{heads:true});
  source.analysis.original=sentence;
  const tree=convertTheory(source,theoryPresets.minimalist);
  expect(routes(tree,true)).toHaveLength(2);
  const text=roundTrip(tree);
  expect(text).toContain('[T^0 past]');
  expect(syntaxTerminals(drawTree(text))).toEqual(['The','boy','who','came','ran','.']);
});

it.each(['T^0','I^0','T⁰','I⁰'])('distinguishes silent %s from a spoken word',head=>{
  const tree=shown(drawTree('[TP [NP They] ['+head+' past] [VP [V walked] [P past]]]'),{empty:false});
  const words=['They','walked','past'];
  expect(syntaxTerminals(tree)).toEqual(words);
  expect(surfaceWords(tree)).toEqual(words);
  expect(displaySyntax(tree,false).nodes.filter(n=>!n.children.length).map(n=>n.label)).toEqual(words);
});

it('preserves the lexical subscript inside the full text of a lower copy',()=>{
  const sentence='The model₃ we bought arrived.';
  const source=shown(drawTree(sentence));
  source.analysis.original=sentence;
  const tree=convertTheory(source,theoryPresets.minimalist);
  const text=treeClipboardText(tree,true);
  expect(text).toContain('[N model_3]');
  expect(text).toContain('⟨The model₃⟩');
  const pasted=shown(drawTree(text));
  expect(routes(pasted,false)).toEqual(routes(tree,true));
  expect(treeClipboardText(pasted,false)).toBe(text);
});

it('excludes inner column-addressed copies from the pronounced words of the outer copy',()=>{
  const sentence='The woman who said that the man who won the race was her brother smiled.';
  const source=shown(drawTree(sentence),{indices:false});
  source.analysis.original=sentence;
  const tree=convertTheory(source,theoryPresets.minimalist);
  const text=roundTrip(tree);
  expect(text).toContain('⟨was⟩ ->');
  expect(text).toContain('⟨The woman who said that the man who won the race was her brother⟩');
  expect(routes(shown(drawTree(text),{copies:false}),false)).toHaveLength(0);
});

it.each(['xbar-dp','gb','minimalist'] as const)('keeps %s arrows on phrases even with hidden or repeated indices',preset=>{
  const tree = convertTheory(shown(drawTree('Which book did Mary read?')),theoryPresets[preset]);
  for (const indices of [true,false]) {
    const text = roundTrip(shown(tree,{indices,heads:true,style:{...defaultTreeStyle,numbering:indices}}));
    expect(text).toMatch(/\[(?:DP|NP)_1 /u);
    expect(text).not.toMatch(/\[[^\s\]]*(?:<-|->|<>)/u);
  }
});

it('preserves two-digit indices, quoted copies, feature rows and roles',()=>{
  const tree=shown(drawTree('[CP [DP₁₂ "那 本" 书] [V read] "⟨那 本 书⟩₁₂" t₁₂]'));
  expect(roundTrip(tree)).toBe('[CP [DP_12 "那 本" "书"] [V read] "⟨那 本 书⟩"_12 "t"_12]');
  const other=shown(drawTree('[S [NP "誰₁₂|Wh"] [VP [V saw] t₁₂@obj]]'));
  const text=treeClipboardText(other,false);
  expect(text).toContain('誰_12|Wh');
  expect(drawTree(text).nodes.at(-1)?.role).toBe('obj');
  expect(routes(shown(drawTree(text)),false)).toEqual(routes(other,false));
});

it('separates visible arrows from indices and ordinary scripts',()=>{
  const tree=shown(exampleTree(),{arrows:false,style:{...defaultTreeStyle,numbering:true}});
  const hidden=treeClipboardText(tree);
  expect(hidden).toContain('[WHNP_1 [WP who]]');
  expect(hidden).not.toMatch(/->|<-|<>/u);
  expect(routes(shown(drawTree(hidden)),false)).toHaveLength(1);
  expect(roundTrip(shown(exampleTree(),{indices:false}))).toContain('[WHNP_1 [WP who]] [S t_1');
  const manual=shown(drawTree('[S [NP_i Kim] [VP [V^0 saw <-1] [NP the book ->1] [NP_1 Jo <>2]]]'));
  const copy=treeClipboardText(manual,false);
  expect(copy).toBe('[S [NP_i Kim] [VP [V^0 saw <-1] [NP "the book" ->1] [NP_1 Jo <>2]]]');
  expect(routes(shown(drawTree(copy)),false)).toEqual(routes(manual,false));
  expect(treeClipboardText(shown(manual,{arrows:false}),false)).not.toMatch(/->|<-|<>/u);
  expect(routes(shown(drawTree('[S [NP_1 One] [NP_1 Two]]')),false)).toEqual([]);
});

it.each(['_i','₁'])('keeps an intermediate landing after hiding the only separating projection (%s)',suffix=>{
  const source='[TP [NP'+suffix+' [Det Quel] [N livre]] [TP t'+suffix+' [T′ [T avoir] [VP [V′ [V lu] t'+suffix+']]]]]';
  const board=shown(drawTree(source),{intermediate:false,unary:false,indices:false});
  const text=treeClipboardText(board,false);
  const pasted=shown(drawTree(text));
  expect(routes(pasted,false)).toEqual(['.1.0->.0','.1.3->.1.0']);
  expect(treeClipboardText(pasted,false)).toBe(text);
  expect(routes(shown(pasted,{empty:false}),false)).toEqual([]);
});

it('uses only visible leaves for manual links and suppresses links to hidden copies',()=>{
  const tree = shown(drawTree('[S [C ∅] [NP Kim] [V saw] [NP Jo <>2]]'),{empty:false});
  expect(treeClipboardText(tree,false)).toBe('[S [NP Kim] [V saw] [NP Jo <>1]]');
  const hidden = shown(drawTree('[S [NP Kim₁] [V saw] ⟨Kim⟩₁]'),{copies:false});
  expect(treeClipboardText(hidden,false)).toBe('[S [NP Kim_1] [V saw]]');
});

it.each(['constituency','feature','bare'] as const)('keeps %s lexical subscripts distinct from movement',form=>{
  const plain=shown(drawTree('They measured CO₂ and H₂.',form));
  const text=treeClipboardText(plain);
  expect(text).toContain('CO_2');
  expect(text).toMatch(/(?:"H"|H)_2/u);
  const pasted=shown(drawTree(text));
  expect(routes(pasted,false)).toEqual([]);
  expect(treeLatex(pasted)).toContain('CO\\textsubscript{2}');
  const moved=shown(drawTree('The model₃ we bought arrived.',form));
  const indexed=treeClipboardText(moved);
  expect(indexed).toContain(form==='bare' ? 'model₃_1' : 'model_3');
  expect(routes(shown(drawTree(indexed)),false)).toEqual(routes(moved,true));
});
