import { zlibSync } from 'fflate';
import { treePdfDrawing, type TreeLayout } from './tree-render';
import { unicodeHex } from './tree-pdf-font';
import { glyphMask } from './tree-latex-glyph';
import { selectionFont } from './tree-latex-selection';

// The macOS service inserts the whole selection *inside* an article. Neither
// the document class nor Forest/TikZ can be loaded there. Only in that case
// skip to the self-contained drawing after the ordinary document. LaTeX
// makes both preamble-only commands equal at begin-document. Avoid testing
// usepackage itself: LaTeXiT inserts the color package at its first occurrence.
export const serviceGuard = String.raw`\ifx\RequirePackage\ProvidesPackage\long\def\LFskip#1\LFservice{}\expandafter\LFskip\fi`;

const round = (v: number) => Number(v.toFixed(5));

export function serviceDrawing(layout: TreeLayout) {
  const canvas = document.createElement('canvas');
  const cache = new Map<string, ReturnType<typeof glyphMask>>();
  const { drawing, pageWidth, pageHeight } = treePdfDrawing(layout, undefined, undefined,
    (line, x, y, size, available, color, clear) => {
      if (!line.trim()) return '';
      const key = unicodeHex(line);
      if (!cache.has(key)) cache.set(key, glyphMask(canvas, key));
      const g = cache.get(key);
      if (!g) throw new Error('TREE_EXPORT');
      const width = Math.min(size * g.advance, available);
      const sx = width / g.advance;
      const left = x - width / 2;
      const base = y - size * .3;
      return [
        'q', ...(clear ? ['1 1 1 rg', round(left - 2), round(base - 4), round(width + 4), 15, 're f'] : []),
        color, 'rg BT /LF', size, 'Tf 3 Tr', round(width / (size * line.length)), 0, 0, 1, round(left), round(base),
        'Tm <' + key + '> Tj ET', round(g.w * sx), 0, 0, round(g.h * size), round(left + g.left * sx), round(base - g.depth * size),
        'cm BI /W', g.width, '/H', g.height, '/IM true /BPC 1 /D [1 0] /F [/AHx /Fl] ID', g.hex + '> EI Q',
      ].join(' ');
    });
  const bytes = zlibSync(new TextEncoder().encode(drawing.join('\n')));
  const data = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  const scale = Math.min(.625, 320 / pageWidth, 480 / pageHeight);
  const w = Math.ceil(pageWidth * scale), h = Math.ceil(pageHeight * scale);
  return [
    '% macOS LaTeXiT text service only. File > Open uses the editable tree above.',
    '\\LFservice', '\\ifdefined\\pdfobj', '\\begingroup', ...selectionFont(cache.keys()),
    '\\pdfcompresslevel=0',
    '\\immediate\\pdfobj stream attr{/Type /XObject /Subtype /Form /BBox [0 0 ' + pageWidth + ' ' + pageHeight + ']',
    '  /Resources << \\LFresources >> /Filter [/ASCIIHexDecode /FlateDecode]}{%',
    data.replace(/.{120}/g, '$&\n') + '>}',
    '\\edef\\LFdraw{/XObject << /Tree \\the\\pdflastobj\\space 0 R >>}',
    '\\setbox0=\\hbox to ' + w + 'bp{\\vrule width0pt height' + h + 'bp' +
      '\\pdfliteral{q ' + round(scale) + ' 0 0 ' + round(scale) + ' 0 0 cm /Tree Do Q}\\hss}',
    '\\immediate\\pdfxform resources{\\LFdraw}0',
    '\\leavevmode\\pdfrefxform\\pdflastxform\\relax\\endgroup',
    '\\else\\hbox{Open the .tex file in LaTeXiT (File > Open).}\\fi',
  ].join('\n');
}
