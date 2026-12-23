import { expect, it } from 'vitest';
import { analyzeWord } from '../src/shared/morphology';
import { drawTree, treeForms, type TreeDiagram } from '../src/shared/tree';
import { treeLatex, treeLatexDocument, treeLatexPreamble, treeLatexSnippet } from '../src/shared/tree-latex';
import { selectionFont } from '../src/shared/tree-latex-selection';
import { defaultTreeStyle, initialDisplay } from '../src/shared/tree-theory';
import { analysisLanguages } from '../src/shared/tree-language';
import { latexExamples } from './fixtures/tree-latex';

it('keeps the LaTeXiT Unicode map readable by PDFKit across CMap blocks', () => {
  const codes = Array.from({ length: 101 }, (_, i) => (0x4e00 + i).toString(16));
  const font = selectionFont(['5c0f660e', ...codes, '5c0f660e', 'd842dfb7']).join('\n');
  expect(font.match(/\d+ beginbfchar/g)).toEqual(['100 beginbfchar', '3 beginbfchar']);
  expect(font).toContain('<5c0f> <5c0f>\n<660e> <660e>');
  expect(font).not.toMatch(/beginbfrange|<d842>|<dfb7>/);
});

it('keeps the export cases in sync with every language on the menu', () => {
  expect(Object.keys(latexExamples).sort()).toEqual([...analysisLanguages].sort());
});

it.each(analysisLanguages)('preserves visible %s words in syntax, roles, dependency labels and morphology', language => {
  const [sentence, word] = latexExamples[language];
  const [a,b,c] = sentence.split(' ');
  const syntax = drawTree('[S [NP ' + a + '] [VP [V ' + b + '] [NP ' + c + ']]]');
  const dependency = drawTree('1 ' + a + ' 2 subj\n2 ' + b + ' 0 root\n3 ' + c + ' 2 obj', 'dependency');
  dependency.nodes[0].role = b;
  const morphology = analyzeWord(word, {language, convention:'standard'})[0];
  for (const tree of [syntax, dependency, morphology]) {
    const before = structuredClone(tree);
    const options = { detailed: true, flipped: true };
    const body = treeLatex(tree, options);
    const doc = treeLatexDocument(tree, options);
    expect(doc).toContain(treeLatexPreamble(body) + '\n\\begin{document}\n' + treeLatexSnippet(body) + '\n\\end{document}');
    expect(doc).not.toMatch(/\\write18|\\input\{|NaN|Infinity/);
    if (tree !== morphology) for (const token of [a,b,c]) expect(body).toContain(token);
    expect(tree).toEqual(before);
  }
});

it('switches legacy encodings locally and uses full Hangul coverage without deleting spaces', () => {
  const code = treeLatexDocument({ root:'a', nodes:[{id:'a', label:'Tôi đọc truyện|русский|książkę|뷁 가|中文 讀書', children:[]}] });
  expect(code).toContain('\\LFviet{đọc}');
  expect(code).toContain('\\LFcyr{русский}');
  expect(code).toContain('\\usepackage[T2A,T5,T1]{fontenc}');
  expect(code).toContain('뷁 가');
  expect(code).toContain('{nanummj}');
  expect(code).toContain('\\begin{CJK}{UTF8}');
  expect(code).not.toContain('\\RequireTUTeX');
});

it('keeps the native Unicode branch usable even when canvas access is denied', () => {
  const tree = drawTree('[S [N किताब] [N فارسی]]');
  const doc = treeLatexDocument(tree);
  expect(doc).toContain('\\XeTeXgenerateactualtext=1');
  expect(doc).toContain('Script=Devanagari');
  expect(doc).toContain('Renderer=HarfBuzz');
  expect(doc).toContain('\\LFrtl{');
  expect(doc).toContain('\\beginR فارسی\\endR');
  expect(doc).toContain('\\RequireTUTeX');
  expect(doc).not.toContain('\\LFmask');
});

it('keeps the portable fallback local to rare characters and retains native punctuation', () => {
  const tree = drawTree('[S word]');
  tree.nodes[1].label = '小明𠮷讀書|〖日本語〗|がっこう|کتاب‌هایم|์';
  const code = treeLatex(tree);
  expect(code).toContain('小明\\LFglyph{d842dfb7}{𠮷}讀書');
  expect(code).toContain('〖日本語〗');
  expect(code).toContain('がっこう');
  expect(code).toContain('کتاب‌هایم');
  expect(code).toContain('\\LFglyph{0e4c}');
  expect(treeLatexPreamble(code)).toContain('\\let\\CJKpunctsymbol\\CJKsymbol');
});

it('reflows maximum-length morphology notes on grapheme boundaries without changing the stored text', () => {
  const note = 'Xa̰'.repeat(500);
  const tree: TreeDiagram = { root:'n', nodes:[{ id:'n', label:'N', children:[], morph:{ note } }],
    analysis:{ mode:'morphology', language:'en', original:'', convention:'standard' } };
  const body = treeLatex(tree, {detailed:true});
  const lines = Array.from(body.matchAll(/\\LFword\{[0-9a-f]+\}\{([^}]+)\}/g), match => match[1]);
  expect(lines.join('')).toBe(note);
  expect(lines.every(line => line.length <= 120 && !/^\p{M}/u.test(line))).toBe(true);
  expect(tree.nodes[0].morph?.note).toBe(note);
  expect(treeLatex(tree)).not.toContain('Xa̰');
});

it.each(treeForms)('keeps the case-sensitive TeXShop header and document wrapper out of both copied parts for %s', form => {
  const tree = drawTree('The students read a book.', form);
  const body = treeLatex(tree);
  const preamble = treeLatexPreamble(body);
  expect(preamble).not.toMatch(/!TEX|documentclass|\\begin\{document\}/);
  expect(body).not.toMatch(/!TEX|documentclass|usepackage/);
  expect(treeLatexDocument(tree)).toBe([
    '% !TEX program = xelatex', '% !TEX encoding = UTF-8', '\\documentclass[border={20pt 20pt}]{standalone}',
    preamble, '\\begin{document}', '\\ifdefined\\latexitbox\\else', body, '\\fi', '\\end{document}', '',
  ].join('\n'));
});

it('keeps the CJK engine branches and color support in the preamble even when the host ignores magic comments', () => {
  const tree = drawTree('[S [NP 小明] [VP 讀書]]');
  tree.analysis = { mode: 'syntax', language: 'zh', original: '', convention: 'standard',
    display: { ...initialDisplay, style: { ...defaultTreeStyle, color: true } } };
  const preamble = treeLatexPreamble(treeLatex(tree));
  expect(preamble).toContain('\\ifXeTeX\n\\usepackage{xeCJK}');
  expect(preamble).toContain('\\else\\ifLuaTeX\n\\usepackage{luatexja-fontspec}');
  expect(preamble).toContain('\\else\n\\usepackage{CJKutf8}');
  expect(preamble).toContain('\\fontfamily{bsmi}');
  expect(preamble).toContain('\\usepackage{xcolor}\n\\usepackage{tikz}');
  expect(preamble).not.toContain('\\RequireTUTeX');
  expect(preamble).not.toMatch(/小明|讀書/);
});

it('reuses ctex font support and limits the overrides to each tree environment', () => {
  for (const env of ['forest', 'dependency', 'tikzpicture']) {
    const preamble = treeLatexPreamble('\\begin{' + env + '}讀書 は 한글\\end{' + env + '}');
    const [host, standalone] = preamble.split('\\else\n\\ifXeTeX\n\\usepackage{xeCJK}');
    expect(host).toContain('\\ifdefined\\setCJKfamilyfont');
    expect(host).toContain('\\setCJKfamilyfont{LFtree}[AlternateFont=');
    expect(host).not.toContain('luatexja-fontspec');
    expect(host).toContain('\\AddToHook{env/' + env + '/begin}');
    expect(standalone).toContain('\\ifdefined\\CJKrmdefault\\else\n\\AtBeginDocument{\\begin{CJK}');
    expect(standalone).toContain('\\AddToHook{env/' + env + '/begin}');
  }
});

it('avoids unavailable CJK punctuation and T2A typewriter fonts in styled foreign text', () => {
  const tree = drawTree('[S [NP L’élève] [V читает]]');
  tree.analysis = { mode: 'syntax', language: 'fr', original: '', convention: 'standard',
    display: { ...initialDisplay, style: { ...defaultTreeStyle, font: 'monospace' } } };
  const code = treeLatexDocument(tree);
  expect(code).toContain('\\fontencoding{T2A}\\fontfamily{cmr}\\selectfont');
  expect(code).toContain('\\AddToHook{env/tikzpicture/begin}{\\let\\CJKttdefault\\CJKrmdefault');
  expect(code).not.toContain('\\usepackage{CJKutf8}');
});

it('preserves scripts, half-spaces, phonetic marks and superscript digits in styled syntax too', () => {
  const tree = drawTree('[S test]');
  tree.nodes[1].label = 'אָבְדָה کتاب‌هایم โรงเรียน மரங்களில் t͡ʃː ˥˧ ⁴⁵';
  tree.analysis = { mode: 'syntax', language: 'en', original: '', convention: 'standard',
    display: { ...initialDisplay, style: { ...defaultTreeStyle, font: 'monospace' } } };
  const doc = treeLatexDocument(tree);
  for (const script of ['Hebrew', 'Arabic', 'Thai', 'Tamil']) expect(doc).toContain('[Script=' + script + ']');
  expect(doc).toContain('\\beginR کتاب‌هایم\\endR');
  expect(doc).toContain('{\\rmfamily t͡ʃː}');
  expect(doc).toContain('{\\fontspec{FreeSerif.ttf}˥˧}');
  expect(doc).toContain('\\textsuperscript{45}');
  expect(doc).toContain('\\ifLuaTeX');
  expect(doc).toContain('\\TeXXeTstate=1');
});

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
  expect(treeLatexDocument(tree)).toContain('\\begin{document}\n' + treeLatexSnippet(code) + '\n\\end{document}');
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
  expect(treeLatexPreamble(treeLatex(tree))).toContain('\\usepackage{tikz-dependency}');
  expect(doc).toContain('\\usepackage{xeCJK}');
  expect(doc).toContain('text style={text height=, text depth=, anchor=north}');
  expect(doc).toContain('\\shortstack{A\\char38{}B\\\\NP} \\& {\\LFtext{559c6b22}{喜欢}} \\& {\\LFtext{8bed8a005b66}{语言学}}');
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
  expect(treeLatexDocument(tree, { detailed: true, flipped: true })).toContain(treeLatexPreamble(full) + '\n\\begin{document}\n' + treeLatexSnippet(full));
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
  expect(body.match(/\\pgftext\[left,base\]/g)).toHaveLength(50);
  expect(body.match(/ -- /g)).toHaveLength(4999);
  expect(body).not.toMatch(/NaN|Infinity/);
  const doc = treeLatexDocument(tree);
  expect(doc).toContain('\\usepackage{tikz}');
  expect(doc).toContain(body);
  for (const node of tree.nodes.slice(1)) node.role = 'obj';
  const labelled = treeLatex(tree);
  expect(labelled.match(/\\scriptsize\{obj\}/g)).toHaveLength(4999);
  expect(labelled).not.toContain('\\node[');
});

it('preserves labels and directed arcs when the dependency matrix exceeds the TeX page size', () => {
  const tree = drawTree(Array.from({ length: 400 }, (_, i) => (i + 1) + ' w' + i + (i ? ' 1 dep' : ' 0 root')).join('\n'), 'dependency');
  tree.nodes[3].label = '汉语|かな|한국어';
  const doc = treeLatexDocument(tree);
  expect(doc).toContain('\\usepackage{tikz}');
  expect(doc.match(/\\draw\[->\]/g)).toHaveLength(399);
  expect(doc.match(/\{dep\}/g)).toHaveLength(399);
  expect(doc).toContain('\\shortstack{\\LFtext{6c498bed}{汉语}\\\\\\LFtext{304b306a}{かな}\\\\\\LFtext{d55cad6dc5b4}{한국어}}');
});
