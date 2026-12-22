import { morphologyView } from './morphology-view';
import { displaySyntax, labelScript } from './theory-view';
import { orderedDependencyNodes, type TreeDiagram } from './tree-diagram';
import { labelLines, layoutTree, scriptInk, scriptParts, treeInk, treeStroke, type TreeLayout } from './tree-render';

// Labels and relations are text, never TeX or Forest options. Escape in one pass
// so that braces introduced by the exporter cannot be escaped a second time.
const symbols: Record<string, string> = {
  '\\': '\\textbackslash{}', '~': '\\textasciitilde{}', '^': '\\textasciicircum{}',
  '[': '\\lbrack{}', ']': '\\rbrack{}', '&': '\\char38{}', // \& separates dependency cells
  '′': '$^{\\prime}$', '⁰': '\\textsuperscript{0}', '∅': '$\\emptyset$', 'λ': '$\\lambda$',
  '⟨': '$\\langle$', '⟩': '$\\rangle$', '→': '$\\rightarrow$', '←': '$\\leftarrow$',
  '↔': '$\\leftrightarrow$', '∣': '$\\mid$', '∗': '$\\ast$', 'θ': '$\\theta$', 'φ': '$\\phi$',
  '∀': '$\\forall$', '∃': '$\\exists$', '∈': '$\\in$', '∉': '$\\notin$', '≠': '$\\ne$',
  '⊆': '$\\subseteq$', '⊇': '$\\supseteq$', '⊂': '$\\subset$', '⊃': '$\\supset$',
  '∪': '$\\cup$', '∩': '$\\cap$', '⊕': '$\\oplus$', '∘': '$\\circ$', '∧': '$\\land$',
  '∨': '$\\lor$', '≡': '$\\equiv$', '≤': '$\\le$', '≥': '$\\ge$', '⇒': '$\\Rightarrow$',
  '⇔': '$\\Leftrightarrow$', '⊢': '$\\vdash$', '⊥': '$\\bot$', '⊤': '$\\top$',
};
function typeset(value: string, word: boolean) {
  const escaped = value.replace(/[₀-₉]+|[^\x20-\x7e]|[\\~^&%$#_{}[\]]/gu, (part, offset) => {
    if (/^[₀-₉]/u.test(part)) {
      const digits = [...part].map(digit => '₀₁₂₃₄₅₆₇₈₉'.indexOf(digit)).join('');
      return '\\textsubscript{' + digits + '}';
    }
    // A Greek word should stay in its text font, including any accents.
    if (/[λθφ]/u.test(part) && /[\p{Script=Greek}\p{M}]/u.test(value.charAt(offset - 1) + value.charAt(offset + 1))) return part;
    return symbols[part] ?? (/[&%$#_{}]/.test(part) ? '\\' + part : part);
  });
  // Keep Latin category labels in the document font even in mixed-script trees.
  // Within a word, keep a half-space or root separator inside the RTL run.
  const arabic = word
    ? /\u200c?\p{Script_Extensions=Arabic}(?:[\p{Script_Extensions=Arabic}\p{M}\u200c]|[ \d.,·]+(?=\p{Script_Extensions=Arabic}))*/gu
    : /\p{Script_Extensions=Arabic}(?:[\p{Script_Extensions=Arabic}\p{M}]|[ \d.,]+(?=\p{Script_Extensions=Arabic}))*/gu;
  const devanagari = word ? /◌?\p{Script_Extensions=Devanagari}[\p{Script_Extensions=Devanagari}\p{M}]*/gu
    : /\p{Script_Extensions=Devanagari}[\p{Script_Extensions=Devanagari}\p{M}]*/gu;
  const result = escaped
    .replace(arabic, run => '{\\fontspec[Script=Arabic]{Amiri-Regular.ttf}\\beginR ' +
        run.replace(/\p{Nd}+(?:[.,٫٬]\p{Nd}+)*/gu, digits => '\\beginL ' + digits + '\\endL{}') + '\\endR}')
    .replace(devanagari, run => '{\\fontspec[Script=Devanagari]{Shobhika-Regular.otf}' + run + '}');
  if (!word) return result;
  return result
    .replace(/\p{Script=Hebrew}(?:[\p{Script=Hebrew}\p{M}]|[ ·]+(?=\p{Script=Hebrew}))*/gu,
      run => '{\\fontspec[Script=Hebrew]{FreeSerif.ttf}\\beginR ' + run + '\\endR}')
    .replace(/◌?\p{Script=Tamil}[\p{Script=Tamil}\p{M}]*/gu,
      run => '{\\fontspec[Script=Tamil]{FreeSerif.ttf}' + run + '}')
    .replace(/\p{Script=Thai}[\p{Script=Thai}\p{M}]*/gu,
      run => '{\\fontspec[Script=Thai]{FreeSerif.ttf}' + run + '}');
}
function text(value: string) { return typeset(value, false); }
function wordText(value: string) { return typeset(value, true); }

type Tone = TreeLayout['nodes'][number]['tone'];
function accentScript(code:string,tone:Tone) {
  return tone ? '{\\color[HTML]{' + scriptInk[tone].slice(1).toUpperCase() + '}' + code + '}' : code;
}
function labelText(value:string,tone:Tone,write = text) {
  return !tone ? write(value) : scriptParts(value).map(part =>
    part.script ? accentScript(write(part.text),tone) : write(part.text)).join('');
}
function scriptText(script: NonNullable<ReturnType<typeof labelScript>>,tone?:Tone) {
  const mark = (script.upper ? '\\textsuperscript{' : '\\textsubscript{') + text(script.text) + '}';
  return labelText(script.base,tone) + accentScript(mark,tone);
}

function forest(view: TreeDiagram, flipped: boolean, write: typeof text) {
  const byId = new Map(view.nodes.map(node => [node.id, node]));
  const style = ['align=center'];
  if (flipped) style.push("grow'=north", 'parent anchor=north', 'child anchor=south');
  const lines = ['\\begin{forest}', '  for tree={' + style.join(', ') + '}'];
  function visit(id: string, depth: number) {
    const node = byId.get(id)!;
    const pad = '  '.repeat(Math.min(depth, 12));
    const script = view.analysis?.mode !== 'morphology' && labelScript(node.label);
    const label = script ? scriptText(script) : labelLines(node.label).map(write).join('\\\\');
    const edge = node.role && depth > 1 ? ', edge label={node[midway, fill=white, font=\\scriptsize]{' + write(node.role) + '}}' : '';
    lines.push(pad + '[{' + label + '}' + edge + (node.children.length ? '' : ']'));
    if (node.children.length) {
      for (const child of node.children) visit(child, depth + 1);
      lines.push(pad + ']');
    }
  }
  visit(view.root, 1);
  return [...lines, '\\end{forest}'].join('\n');
}

function dependency(tree: TreeDiagram) {
  const nodes = orderedDependencyNodes(tree);
  const index = new Map(nodes.map((node, i) => [node.id, i + 1]));
  const words = nodes.map(node => {
    const lines = labelLines(node.label).map(text);
    return lines.length === 1 ? '{' + lines[0] + '}' : '\\shortstack{' + lines.join('\\\\') + '}';
  });
  // tikz-dependency fixes each word's height at 1.5ex even for a shortstack.
  // Align actual top edges so that arcs always end above the first line.
  const lines = ['\\begin{dependency}[theme=simple, text style={text height=, text depth=, anchor=north}]', '  \\begin{deptext}[column sep=2em]',
    '    ' + words.join(' \\& ') + ' \\\\', '  \\end{deptext}'];
  for (const head of nodes) {
    for (const child of head.children) {
      const dependent = index.get(child)!;
      lines.push('  \\depedge{' + index.get(head.id) + '}{' + dependent + '}{' + text(nodes[dependent - 1].role ?? '') + '}');
    }
  }
  return [...lines, '\\end{dependency}'].join('\n');
}

// Forest's recursive macros exhaust the TeX input stack for very deep
// projections. A wide sibling row can exceed TeX's 16384pt dimension limit
// before a surrounding resizebox takes effect. Emit pre-scaled coordinates
// instead, retaining the editable text and links of the visible diagram.
function positionedTree(layout: TreeLayout, flipped: boolean) {
  const write = layout.morphologyLanguage ? wordText : text;
  const scale = Math.min(1, 10000 / Math.max(layout.width, layout.height));
  const style = layout.style;
  const unit = scale * .7;
  const xPos = (x: number) => Number((x * unit).toFixed(3));
  const yPos = (y: number) => Number(((flipped ? layout.height - y : y) * unit).toFixed(3));
  const point = (x: number, y: number) => '(' + xPos(x) + ',' + yPos(y) + ')';
  const lines = ['\\begin{tikzpicture}[x=1pt, y=-1pt, line join=round, line width=' + (scale * .4).toFixed(4) +
    'pt, every node/.style={align=center, scale=' + scale.toFixed(6) + '}]'];
  // Batching plain segments and using PGF text avoids thousands of boxed
  // TikZ nodes and separate graphics states on a single TeX page.
  const decorated = (edge: TreeLayout['edges'][number]) => edge.arrow || edge.label || edge.bend || edge.triangle;
  const plain = layout.edges.filter(edge => !decorated(edge))
    .sort((a,b) => a.y1 - b.y1 || a.x1 - b.x1 || a.x2 - b.x2);
  for (let i = 0; i < plain.length; i += 100) {
    const paths = plain.slice(i, i + 100).map(({ x1, y1, x2, y2 }) => point(x1, y1) + ' -- ' + point(x2, y2));
    lines.push('  \\draw\n    ' + paths.join('\n    ') + ';');
  }
  for (const edge of layout.edges.filter(decorated)) {
    if (edge.movement) {
      const sections = edge.movement.sections;
      const ink = style?.color ? ', draw={rgb,255:red,130;green,56;blue,153}' : '';
      for (const [i, points] of sections.entries()) {
        const tips = (i === 0 && edge.movement.both ? '<' : '') + '-' + (i === sections.length - 1 ? '>' : '');
        lines.push('  \\draw[' + tips + ink + ', rounded corners=' + (scale * 2).toFixed(4) + 'pt] ' +
          points.map(({ x, y }) => point(x, y)).join(' -- ') + ';');
      }
      continue;
    }
    const { x1, y1, x2, y2, triangle, labelPoint, label } = edge;
    if (edge.bend) {
      // Preserve the same shoulders, vertical tips and interrupted spans as SVG.
      const stroke = treeStroke(edge);
      const path = stroke.map((step, i) => {
        const target = point(step.x, step.y);
        if (step.move) return target;
        if (!step.control) return '-- ' + target;
        const control = step.control;
        const handle = ({x,y}: typeof step) => point((x+2*control.x)/3, (y+2*control.y)/3);
        return '.. controls ' + handle(stroke[i-1]) + ' and ' + handle(step) + ' .. ' + target;
      });
      lines.push('  \\draw[->] ' + path.join(' ') + ';');
    } else {
      const path = triangle ? point(x2-triangle,y2) + ' -- ' + point(x2+triangle,y2) + ' -- cycle' : point(x2,y2);
      lines.push('  \\draw ' + point(x1,y1) + ' -- ' + path + ';');
    }
    if (label && labelPoint)
      lines.push('  \\node[font=\\scriptsize,inner sep=0pt] at ' + point(labelPoint.x,labelPoint.y) + ' {' + write(label) + '};');
  }
  lines.push('  \\def\\lfnode#1#2#3{\\pgftext[x=#1pt,y=-#2pt]{\\scalebox{' + scale.toFixed(6) + '}{#3}}}');
  for (const node of [...layout.nodes].sort((a,b) => a.y - b.y || a.x - b.x)) {
    const parts = labelLines(node.label).map(line => labelText(line,node.tone,write));
    let label = node.script ? scriptText(node.script,node.tone) : parts.length > 1 ? '\\shortstack{' + parts.join('\\\\') + '}' : parts[0];
    if (style) {
      const family = style.font === 'monospace' ? '\\ttfamily' : style.font === 'serif' ? '\\rmfamily' : '\\sffamily';
      const color = node.tone ? '\\color[HTML]{' + treeInk[node.tone].slice(1).toUpperCase() + '}' : '';
      // Latin Modern Sans and Mono lack IPA and non-Latin alphabets. Use
      // the document's Libertinus face only for the affected runs.
      if (style.font !== 'serif') label = label.replace(/[\p{Script=Greek}\p{Script=Cyrillic}\u0250-\u02af\u27e6\u27e7][\p{Script=Greek}\p{Script=Cyrillic}\u0250-\u02af\u27e6\u27e7\p{M}]*/gu,
        run => '{\\rmfamily ' + run + '}');
      label = color + family + '\\scalebox{' + style.size / 16 + '}{' + label + '}';
    }
    lines.push('  \\lfnode{' + xPos(node.x + node.width / 2) + '}{' + yPos(node.y + node.height / 2) + '}{' + label + '}');
  }
  return [...lines, '\\end{tikzpicture}'].join('\n');
}

type LatexOptions = { detailed?: boolean; flipped?: boolean; generated?: boolean };

export function treeLatex(tree: TreeDiagram, options: LatexOptions = {}) {
  const model = morphologyView(tree, !!options.detailed);
  const flipped = tree.analysis?.mode === 'morphology' && !!options.flipped;
  const layout = layoutTree(model, undefined, { generated: options.generated });
  // Roughly 300 levels at the editor's 72px pitch. Keep headroom for
  // varying font metrics and for internal TikZ coordinate calculations.
  const style = layout.style;
  const styled = style && (style.color || style.triangles || !style.terminals || style.align !== 'top'
    || style.size !== 16 || style.font !== 'sans-serif' || style.spacing !== 100);
  // Preserve the exact coordinates when shared ports, overlapping roles or
  // crossing gaps would be lost by reflowing the graph in Forest or deptext.
  const routed = tree.kind === 'dependency' ? layout.edges.some(edge => (edge.level ?? 0) > 1)
    : layout.edges.some(edge => edge.movement) || layout.edges.filter(edge => edge.label).length > 1;
  if (styled || layout.height > 22000 || layout.width > 18000 || routed)
    return positionedTree(layout, flipped);
  if (tree.kind === 'dependency') return dependency(tree);
  return forest(displaySyntax(model, options.generated), flipped, layout.morphologyLanguage ? wordText : text);
}

export function treeLatexDocument(tree: TreeDiagram, options?: LatexOptions) {
  const body = treeLatex(tree, options);
  const preamble = ['% !TeX program = xelatex', '\\documentclass[border=6pt]{standalone}'];
  const extended = /[\p{Script=Greek}\p{Script=Cyrillic}\u0250-\u02af\u27e6\u27e7]/u.test(body);
  if (extended || body.includes('\\fontspec')) preamble.push('\\usepackage{fontspec}');
  if (extended) preamble.push('\\setmainfont{LibertinusSerif-Regular.otf}');
  if (body.includes('\\beginR')) preamble.push('\\TeXXeTstate=1');
  if (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\u3000-\u303f\uff01-\uff60]/u.test(body)) {
    const kana = /[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(body);
    const hangul = /\p{Script=Hangul}/u.test(body);
    const han = /\p{Script=Han}/u.test(body);
    const fallback = [];
    // Han alone cannot distinguish Chinese characters from Japanese kanji.
    // Try both fonts when needed, even if the label contains no kana.
    const primary = kana ? '{HaranoAjiMincho-Regular.otf}'
      : han || !hangul ? '{FandolSong-Regular.otf}' : '[Script=Hangul]{UnBatang.ttf}';
    if (han) fallback.push(kana ? 'FandolSong-Regular.otf' : 'HaranoAjiMincho-Regular.otf');
    if (hangul && (han || kana)) fallback.push('[Script=Hangul]UnBatang.ttf');
    preamble.push('\\usepackage{xeCJK}', '\\setCJKmainfont' + primary, '\\xeCJKsetup{CJKspace=true}');
    if (body.includes('\\ttfamily')) preamble.push('\\renewcommand{\\CJKttdefault}{\\CJKrmdefault}');
    if (body.includes('\\sffamily')) preamble.push('\\renewcommand{\\CJKsfdefault}{\\CJKrmdefault}');
    if (fallback.length) preamble.push('\\xeCJKsetup{AutoFallBack}', '\\setCJKfallbackfamilyfont{\\CJKrmdefault}{' + fallback.join(',') + '}');
  }
  if (body.startsWith('\\begin{tikzpicture}')) preamble.push('\\usepackage{tikz}');
  else preamble.push(tree.kind === 'dependency' ? '\\usepackage{tikz-dependency}' : '\\usepackage[linguistics]{forest}');
  return [...preamble, '\\begin{document}', body, '\\end{document}', ''].join('\n');
}
