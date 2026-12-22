import { expect, it } from 'vitest';
import { analyzeWord } from '../src/shared/morphology';
import { drawTree, type TreeDiagram } from '../src/shared/tree';
import { treeLatex, treeLatexDocument } from '../src/shared/tree-latex';
import { initialDisplay } from '../src/shared/tree-theory';

it('keeps visible projections and coindices, and only links visible endpoints when arrows are on', () => {
  const tree = drawTree('[CP [DP₁ What] [C′ [C did] [TP [DP Kim] [VP [V read] t₁]]]]');
  const display = { ...initialDisplay };
  tree.analysis = { mode: 'syntax', display, language: 'en', original: 'private original', convention: 'standard' };
  const code = treeLatex(tree);
  expect(code).toContain('C$^{\\prime}$');
  expect(code).toContain('DP\\textsubscript{1}');
  expect(code).toContain('t\\textsubscript{1}');
  expect(code).not.toContain('\\draw');
  expect(code).not.toContain('document');
  expect(treeLatexDocument(tree)).toContain('\\begin{document}\n' + code + '\n\\end{document}');
  expect(treeLatexDocument(tree)).not.toContain('private original');
  display.arrows = true;
  expect(treeLatex(tree)).toContain('\\draw[->');
  expect(treeLatex(tree)).toContain('\\begin{tikzpicture}');
  expect(treeLatex(tree)).not.toContain('lf-base');
  display.indices = false;
  display.intermediate = false;
  expect(treeLatex(tree)).not.toMatch(/textsubscript|prime/);
  display.empty = false;
  expect(treeLatex(tree)).not.toMatch(/name=lf|\\draw/);
});

it('routes nested links from the inside out and keeps disjoint links on the same track', () => {
  const tree = drawTree('[CP [DP₁ [D Which] [NP [Adj expensive] [N dictionary]]] [TP [NP₂ Kim] [VP t₂ [V bought] t₁]] [AP₃ why] t₃]');
  tree.analysis = { mode: 'syntax', display: { ...initialDisplay, arrows: true }, language: 'en', original: '', convention: 'standard' };
  const code = treeLatex(tree);
  expect(code.match(/\\draw\[->/g)).toHaveLength(3);
  expect(code).not.toMatch(/lf-base|bounding box.south/);
  expect(treeLatex({ ...tree, nodes: [...tree.nodes].reverse() })).toBe(code);
});

it('separates arrowheads for multiple traces of the same constituent', () => {
  const tree = drawTree('[CP [DP₁ [D which] [N book]] [TP [VP t₁ [V found] t₁] [VP t₁ [V shared] t₁]]]');
  tree.analysis = { mode: 'syntax', display: { ...initialDisplay, arrows: true }, language: 'en', original: '', convention: 'standard' };
  const code = treeLatex(tree);
  expect(code.match(/\\draw\[->/g)).toHaveLength(4);
  expect(new Set(code.split('\n').filter(line => line.includes('\\draw[->')).map(line => line.split(' -- ').at(-1))).size).toBe(4);
  tree.analysis.display!.arrows = false;
  expect(treeLatex(tree)).not.toMatch(/lf-base|fit to=|\\draw|fit=band/);
});

it('escapes user text exactly once, including special characters, features, relations and TeX commands', () => {
  const tree = drawTree('[S a b]');
  tree.nodes[1].label = '[+wh], x=y|\\input{bad} 50% # &_$ ^~';
  tree.nodes[1].role = 'R&D_1';
  tree.nodes[2].label = 'CO₂ λ ∅ ⟨V⁰⟩';
  const code = treeLatex(tree);
  expect(code).toContain('[{\\lbrack{}+wh\\rbrack{}, x=y\\\\\\textbackslash{}input\\{bad\\} 50\\% \\# \\char38{}\\_\\$ \\textasciicircum{}\\textasciitilde{}}');
  expect(code).toContain('R\\char38{}D\\_1');
  expect(code).toContain('CO\\textsubscript{2} $\\lambda$ $\\emptyset$ $\\langle$V\\textsuperscript{0}$\\rangle$');
  expect(code).not.toContain('\\input');
});

it('uses word order, one-based heads and relation labels for dependencies, even with literal ampersands', () => {
  const tree = drawTree('1 她 2 nsubj\n2 喜欢 0 root\n3 语言学 2 obj', 'dependency');
  tree.nodes[0].label = 'A&B|NP';
  tree.nodes[0].role = 'sub_j';
  tree.nodes.reverse();
  const doc = treeLatexDocument(tree);
  expect(doc).toContain('\\usepackage{tikz-dependency}');
  expect(doc).toContain('\\usepackage{xeCJK}');
  expect(doc).toContain('text style={text height=, text depth=, anchor=north}');
  expect(doc).toContain('\\shortstack{A\\char38{}B\\\\NP} \\& {喜欢} \\& {语言学}');
  expect(doc).toContain('\\depedge{2}{1}{sub\\_j}');
  expect(doc).toContain('\\depedge{2}{3}{obj}');
  expect(doc).not.toContain('forest');
});

it('keeps fallback fonts, punctuation, digit direction and math symbols in mixed labels', () => {
  const label = '语言学 読む 한글 ελπίδα Привет|صباح الخير، كيف حالك؟ ٢٠٢٦|हिन्दी है। ∀x ⊆ ∃y';
  const tree: TreeDiagram = { root: 'a', nodes: [{ id: 'a', label, children: [] }] };
  const doc = treeLatexDocument(tree);
  for (const font of ['FandolSong', 'HaranoAji', 'UnBatang', 'Libertinus', 'Amiri', 'Shobhika']) expect(doc).toContain(font);
  expect(doc).toContain('\\setCJKfallbackfamilyfont');
  expect(doc).toContain('ελπίδα Привет');
  expect(doc).toContain('\\beginR صباح الخير، كيف حالك؟ \\beginL ٢٠٢٦\\endL{}\\endR');
  expect(doc).toContain('है।}');
  expect(doc).toContain('$\\forall$x $\\subseteq$ $\\exists$y');
  tree.nodes[0].label = '语言 変換 読書';
  expect(treeLatexDocument(tree)).toContain('HaranoAjiMincho-Regular.otf');
});

it('respects morphology direction, multiline labels and detail visibility without changing the saved tree', () => {
  const tree = analyzeWord('unhappy')[0];
  const original = structuredClone(tree);
  const simple = treeLatex(tree);
  expect(simple).toContain('unhappy\\\\Adj\\\\derivation');
  expect(simple).not.toMatch(/prefix|north/);
  const full = treeLatex(tree, { detailed: true, flipped: true });
  expect(full).toContain('north');
  expect(full).toContain('un-\\\\prefix');
  expect(tree).toEqual(original);
});

it.each([
  ['中文', 'FandolSong'], ['わたし', 'HaranoAji'], ['한국어', 'UnBatang'], ['Дерево', 'Libertinus'],
  ['العربية', 'Amiri'], ['भाषा', 'Shobhika'],
])('uses the label script for %s independently of interface language', (label, font) => {
  const doc = treeLatexDocument({ root: 'n1', nodes: [{ id: 'n1', label, children: [] }] });
  expect(doc).toContain(font);
  expect(doc).toContain(label);
});

it('bounds Forest indentation before reaching the TeX input stack limit', () => {
  const body = treeLatex(drawTree('[XP '.repeat(120) + 'leaf' + ']'.repeat(120)));
  expect(body.match(/\[\{XP\}/g)).toHaveLength(120);
  expect(body).not.toMatch(/^ {25}/m);
});

it('avoids recursive TeX macros and retains all nodes and edges at the editor limits', () => {
  const tree: TreeDiagram = { root: 'n0', nodes: Array.from({ length: 5000 }, (_, i) => ({ id: 'n' + i, label: 'X', children: [] })) };
  for (let i = 1; i < 5000; i++) tree.nodes[Math.min(i - 1, 999)].children.push('n' + i);
  const body = treeLatex(tree);
  expect(body).toContain('\\begin{tikzpicture}');
  expect(body.match(/\\lfnode\{[^}]+\}\{[^}]+\}\{X\}/g)).toHaveLength(5000);
  expect(body.match(/ -- /g)).toHaveLength(4999);
  expect(body).not.toMatch(/NaN|Infinity/);
  const doc = treeLatexDocument(tree);
  expect(doc).toContain('\\usepackage{tikz}');
  expect(doc).toContain(body);
});

it('preserves labels and directed arcs when the dependency matrix exceeds the TeX page size', () => {
  const tree = drawTree(Array.from({ length: 400 }, (_, i) => (i + 1) + ' w' + i + (i ? ' 1 dep' : ' 0 root')).join('\n'), 'dependency');
  tree.nodes[3].label = '汉语|かな|한국어';
  const doc = treeLatexDocument(tree);
  expect(doc).toContain('\\usepackage{tikz}');
  expect(doc.match(/\\draw\[->\]/g)).toHaveLength(399);
  expect(doc.match(/\{dep\}/g)).toHaveLength(399);
  expect(doc).toContain('\\shortstack{汉语\\\\かな\\\\한국어}');
});
