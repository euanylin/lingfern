import { expect, it } from 'vitest';
import { bracketInput, drawTree, regroupBrackets, treeForms, treeText, treeDiagramSchema, exampleTree, renameNode } from '../src/shared/tree';
import { treeStyleOptions } from '../src/app/structure/treeStyleOptions';
import { treeLatex, treeLatexDocument } from '../src/shared/tree-latex';
import { layoutTree, scriptInk, treeArrowHeads, treeInk, treePdf, treeSvg } from '../src/shared/tree-render';
import treeFont from '../src/app/fern-tree-font.json';
import { defaultTreeStyle, initialDisplay, type TreeStyle } from '../src/shared/tree-theory';
import { expandedSyntax, generatePhrases, retainPhraseEdits } from '../src/shared/tree-phrases';
import { anchorMovements } from '../src/shared/tree-movement';
import { displayMovements } from '../src/shared/theory-view';

function styled(text:string, options:Partial<TreeStyle> = {}) {
  const style = {...defaultTreeStyle,...options};
  const tree = drawTree(text,'constituency',undefined,style.phrases);
  tree.analysis = { mode:'syntax',language:'en',convention:'standard',original:text,
    display:{...initialDisplay,arrows:true,style} };
  return tree;
}

it('offers controls for visible endpoints, repeated categories and ordinary terminal edges only',()=>{
  const tree=styled('[S [NP_i Kim] [VP [V saw] [NP t_i]]]');
  const display=tree.analysis!.display!;
  display.arrows=false;
  expect(treeStyleOptions(tree,false)).toEqual({
    arrows:true,color:true,numbering:false,triangles:false,terminals:true,phrases:false,
  });
  display.empty=false;
  expect(treeStyleOptions(tree,false).arrows).toBe(false);
  expect(treeStyleOptions(styled('[S [A x] [A y]]',{numbering:true}),false).numbering).toBe(true);
  const collapsed=styled('[S [A x] [A y]]');
  collapsed.analysis!.display!.unary=false;
  expect(treeStyleOptions(collapsed,false).numbering).toBe(false);
  expect(treeStyleOptions(styled('[S [A_1 x] [A_1 y]]'),false).numbering).toBe(false);
  expect(treeStyleOptions(styled('[S Kim Kim]'),false).numbering).toBe(false);
  expect(treeStyleOptions(styled('[S "the book" "this book" <>1]',{triangles:true}),false))
    .toMatchObject({triangles:true,terminals:false,arrows:true});
  expect(treeStyleOptions(styled('[S "the book" left]',{triangles:true,terminals:false}),false).terminals).toBe(true);
  expect(treeStyleOptions(styled('[Root]'),false)).toMatchObject({triangles:false,terminals:false,arrows:false});
});

it('distinguishes a possible automatic fold from one already implied by triangles',()=>{
  const sample='[S [NP [DT a] [N map]] [VP fell]]';
  expect(treeStyleOptions(styled(sample),true)).toMatchObject({triangles:true,phrases:true});
  expect(treeStyleOptions(styled(sample),false)).toMatchObject({triangles:false,phrases:false});
  const folded=generatePhrases(styled(sample,{triangles:true}));
  expect(treeStyleOptions(folded,true)).toMatchObject({triangles:true,phrases:false});
  expect(treeStyleOptions(generatePhrases(styled(sample,{phrases:true})),true))
    .toMatchObject({triangles:true,phrases:true});
  const complex=generatePhrases(styled('[NP [DT the] [N man] [SBAR [WHNP who] [VP left]]]',{triangles:true}));
  expect(treeStyleOptions(complex,true)).toMatchObject({triangles:false,phrases:true});
});

it('recognizes bracket input and optional word boundaries without consuming fixed phrases or invalid links',()=>{
  for (const input of ['Kim slept','(I left.)','S\n  NP\n    Kim','(<L N NN NN cats N>)','{"nodes":[]}'])
    expect(bracketInput(input),input).toBe(false);
  expect(bracketInput('  [S [NP')).toBe(true);
  for(const input of ['[NP "the book"]','[S [NP Kim] [NP the book ->1]]','[NP [D the] [N book]]','[S Kim saw Jo ->1]','[NP the book'])
    expect(regroupBrackets(input,true),input).toBeUndefined();
  for(const input of ['[NP the book]','(NP the book)','[S [NP very nice] [V⁰ reads]]']) {
    for(const merge of [true,false]) expect(regroupBrackets(input,merge)).toEqual(drawTree(input,'constituency',undefined,merge));
  }
});

it.each(treeForms)('projects automatic phrases and restores the full analysis in %s',form=>{
  const tree = exampleTree(form);
  tree.analysis = {mode:'syntax',language:'en',original:'test',convention:'standard',
    display:{...initialDisplay,arrows:true,style:{...defaultTreeStyle,triangles:true}}};
  const projected = generatePhrases(tree);
  if (form === 'dependency') return expect(projected).toBe(tree);
  expect(projected.nodes.length).toBeLessThan(tree.nodes.length);
  expect(treeText(projected)).toContain('the ball');
  expect(displayMovements(projected,true)).toEqual(displayMovements(tree,true));
  expect(treeLatex(projected,{generated:true})).toContain(' -- cycle;');
  const restored = treeDiagramSchema.parse(JSON.parse(JSON.stringify(projected)));
  expect(expandedSyntax(restored)).toEqual(anchorMovements(tree));
  expect(generatePhrases(restored)).toEqual(restored);
});

it('retains moved nominal heads and their traces in the folded output',()=>{
  const tree=styled('Which book did Mary read?',{triangles:true});
  const projected=generatePhrases(tree);
  expect(projected.nodes.map(n=>n.label)).toEqual(expect.arrayContaining(['WHNP₁','Which book']));
  expect(displayMovements(projected,true)).toEqual(displayMovements(tree,true));
  expect(layoutTree(projected).edges.filter(e=>e.movement)).toHaveLength(1);
  expect(treeLatex(projected)).toContain('\\draw[->');
  expect(treeLatex(projected)).toContain('WHNP\\textsubscript{1}');
});

it('groups adjacent words without flattening a modifier or an entire clause',()=>{
  const tree = styled('[S [NP [DT the] [JJ old] [NN man] [PP [IN with] [NP [DT a] [NN map]]]] [VP [V ran]]]',{});
  tree.analysis!.display!.style!.phrases = true;
  const grouped=generatePhrases(tree);
  expect(treeText(grouped)).toBe('[S [NP "the old man" [PP [IN with] [NP "a map"]]] [VP [V ran]]]');
  expect(layoutTree(grouped).edges.some(e=>e.triangle)).toBe(false);
  const verb = grouped.nodes.find(n=>n.label==='ran')!;
  const edited = retainPhraseEdits(grouped,renameNode(grouped,verb.id,'left'));
  expect(expandedSyntax(edited).nodes).toEqual(renameNode(tree,verb.id,'left').nodes);
  const word = grouped.nodes.find(n=>n.label==='a map')!;
  const manual = retainPhraseEdits(grouped,renameNode(grouped,word.id,'a book'));
  expect(treeText(expandedSyntax(manual))).toContain('a book');
});

it.each(treeForms)('keeps arrows and dependency arcs distinct in %s', form=>{
  const dependency = form === 'dependency';
  const tree = styled(dependency ? '1 Kim 2 nsubj\n2 read 0 root' : '[S [DP₁ Kim] [VP [V read] t₁]]');
  tree.form = form;
  const board = treeDiagramSchema.parse(tree);
  for (const enabled of [true,false]) {
    board.analysis!.display!.arrows = enabled;
    const layout = layoutTree(board);
    const arrows = enabled && !dependency && form!=='ccg' ? 1 : 0;
    expect(layout.edges.filter(e=>e.movement)).toHaveLength(arrows);
    expect(layout.edges.filter(e=>e.arrow)).toHaveLength(dependency ? 1 : arrows);
    expect(treeLatex(board).match(/\\draw\[->/gu) ?? []).toHaveLength(arrows);
    expect(treeSvg(layout,{line:'#333'}).includes('<path')).toBe(dependency || arrows>0);
    if (dependency) expect(treeLatex(board)).toContain('\\depedge{2}{1}');
  }
});

it('uses complementary script colors only in colored SVG, PDF and TeX exports',()=>{
  const sample = '[S [NP_i who₁] [VP [V^0 saw] [T^0_2 t₁]]]';
  const pdfColor = (hex:string) => [1,3,5].map(i=>Math.round(parseInt(hex.slice(i,i+2),16)/255*100)/100).join(' ') + ' rg';
  for (const color of [false,true]) {
    const tree = styled(sample,{color});
    const layout = layoutTree(tree);
    const svg = treeSvg(layout,{line:'#777'});
    const pdf = Buffer.from(treePdf(layout,treeFont)).toString('latin1');
    const tex = treeLatexDocument(tree);
    for (const tone of ['category','word'] as const) {
      expect(scriptInk[tone]).not.toBe(treeInk[tone]);
      for(const ink of [treeInk[tone],scriptInk[tone]]) {
        expect(svg.includes('fill="'+ink+'"')).toBe(color);
        expect(pdf.includes(pdfColor(ink))).toBe(color);
        expect(tex.includes('\\color[HTML]{'+ink.slice(1).toUpperCase()+'}')).toBe(color);
      }
    }
    if (color) {
      expect(svg).toContain('who<tspan fill="'+scriptInk.word+'">₁</tspan>');
      expect(svg).toContain('T<tspan fill="'+scriptInk.category+'">⁰</tspan>');
      expect(pdf).toContain('/ActualText <feff00770068006f2081>');
    } else {
      expect(svg).toContain('>who₁</text>');
      expect(tex).not.toContain('\\color[');
      expect(pdf.match(/^[\d. ]+ rg$/gm)?.every(code=>code==='0 0 0 rg'||code==='1 1 1 rg')).toBe(true);
    }
  }
});

it('reads numbered columns, quoted phrases and manual scripts without changing the original text',()=>{
  const tree = styled('[S [NP_i "the student"] [VP [V^0 took <-1] [NP a book ->1] [PP there <>2]]]');
  const view = layoutTree(tree);
  const moves = view.edges.filter(e=>e.movement);
  expect(moves.flatMap(treeArrowHeads)).toHaveLength(4);
  expect(view.nodes.map(n=>n.label)).toEqual(['S','NP_i','the student','VP','V^0','took','NP','a book','PP','there']);
  expect(drawTree(treeText(tree)).nodes).toEqual(tree.nodes);
  expect(treeLatex(tree)).toContain('\\textsubscript{i}');
  expect(treeLatex(tree)).toContain('\\textsuperscript{0}');
  expect(treeLatex(tree).match(/\\draw\[<-/g)).toHaveLength(1);
  expect(treeLatex(tree).match(/\\draw\[<?->/g)).toHaveLength(3);
  expect(treeLatex(tree)).not.toContain('there <>2');
  const target = (label:string)=>view.nodes.find(n=>n.label===label)!.id;
  expect(moves.some(e=>e.movement?.from.id===target('the student') && e.movement.to.id===target('took'))).toBe(true);
  expect(moves.some(e=>e.movement?.from.id===target('a book') && e.movement.to.id===target('the student'))).toBe(true);
});

it.each(['->1','<-1','<>2'])('renders the exact bracket example with %s in SVG and TeX',marker=>{
  const tree=styled('[S [NP_i Kim] [VP [V^0 saw] [NP the book '+marker+']]]',{triangles:true});
  expect(treeText(tree)).toBe('[S [NP_i Kim] [VP [V^0 saw] [NP "the book" '+marker+']]]');
  const view=layoutTree(tree);
  expect(view.nodes.map(n=>n.label)).toEqual(['S','NP_i','Kim','VP','V^0','saw','NP','the book']);
  const arrow=view.edges.find(e=>e.movement)!;
  expect(treeArrowHeads(arrow)).toHaveLength(marker==='<>2' ? 2 : 1);
  const triangle=view.edges.find(e=>e.triangle)!;
  expect(view.nodes.at(-1)!.y-triangle.y2).toBe(7);
  const svg=treeSvg(view,{line:'#555'});
  expect(svg).not.toMatch(/NP_i|V\^0|&gt;1|&lt;&gt;2/);
  const code=treeLatex(tree);
  expect(code).toContain('NP\\textsubscript{i}');
  expect(code).toContain('V\\textsuperscript{0}');
  expect(code).toContain(marker==='<>2' ? '\\draw[<->' : '\\draw[->');
  expect(treeLatex(styled('[NP\\_i Kim]'))).toContain('NP\\textsubscript{i}');
});

it('counts the leaves of a flat clause without treating the marker as another word',()=>{
  const flat = layoutTree(styled('[S Kim saw Jo ->1]'));
  expect(flat.nodes.map(n=>n.label)).toEqual(['S','Kim','saw','Jo']);
  const route=flat.edges.find(e=>e.movement)!.movement!;
  expect([route.from.id,route.to.id]).toEqual([flat.nodes[3].id,flat.nodes[1].id]);
});

it('uses the multilingual font for missing glyphs in styled TeX',()=>{
  const doc = treeLatexDocument(styled('[S [N книга] [N βίος] [N ɲ]]',{font:'monospace'}));
  expect(doc).toContain('\\setmainfont{LibertinusSerif-Regular.otf}');
  for (const word of ['книга','βίος','ɲ']) expect(doc).toContain('{\\rmfamily '+word+'}');
});

it('keeps ordinary siblings distinct, numbers only repeated categories and never links layout numbers',()=>{
  expect(drawTree('[S A B C]').nodes).toHaveLength(4);
  expect(styled('[S A B C]',{phrases:true}).nodes).toHaveLength(2);
  const tree=styled('[S [NP Kim] [V saw] [NP Kim] [NP_i Jo]]',{numbering:true,terminals:false});
  const raw=JSON.stringify(tree);
  const view=layoutTree(tree);
  expect(view.nodes.flatMap(n=>n.script?.text ?? [])).toEqual(['1','2','i']);
  expect(view.edges).toHaveLength(4);
  expect(view.edges.some(e=>e.arrow)).toBe(false);
  expect(JSON.stringify(tree)).toBe(raw);
});

it.each([75,100,150])('separates both ends of phrase triangles at %i%% spacing',spacing=>{
  const tree=styled('[NP "the book"]',{triangles:true,spacing});
  for (const compact of [false,true]) {
    const {nodes:[parent,child],edges:[edge]}=layoutTree(tree,undefined,{compact});
    const bottom=parent.y+parent.height;
    expect(edge.triangle).toBeTruthy();
    expect(edge.y1-bottom).toBeGreaterThan(0);
    expect(edge.y1-bottom).toBeCloseTo(child.y-edge.y2);
    expect(edge.y2-edge.y1).toBeGreaterThanOrEqual((child.y-bottom)/2);
  }
});

for(const align of ['top','leaves','bottom'] as const) it('shares the '+align+' drawing across exports',()=>{
  const tree=styled('[S [NP 哪本 书] [VP [V saw] [PP [P on] [NP the desk <>1]]]]',
    {color:true,triangles:true,phrases:true,spacing:150,size:24,font:'monospace',align});
  const layout=layoutTree(tree);
  const y = (word:string)=>layout.nodes.find(n=>n.label===word)!.y;
  expect(y('哪本 书')===y('the desk')).toBe(align!=='top');
  expect(y('NP')===y('VP')).toBe(align!=='bottom');
  expect(layout.edges.filter(e=>e.triangle)).toHaveLength(2);
  for (const edge of layout.edges.filter(e=>e.triangle)) {
    const node = layout.nodes.find(n=>Math.abs(n.x+n.width/2-edge.x2)<.01 && n.y>edge.y2)!;
    expect(node.y-edge.y2).toBe(7);
  }
  const svg=treeSvg(layout,{line:'#777'});
  expect(svg).toContain('font-family="monospace" font-size="24"');
  expect(svg).toContain('#823899');
  const doc=treeLatexDocument(tree);
  expect(doc).toContain('\\usepackage{tikz}');
  expect(doc.match(/\\draw\[<-/g)).toHaveLength(1);
  expect(doc.match(/\\draw\[<?->/g)).toHaveLength(1);
  expect(doc).toContain(' -- cycle;');
  expect(doc).toContain('\\ttfamily');
  expect(doc).toContain('哪本 书');
});
