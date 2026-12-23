import { zlibSync } from 'fflate';
import { selectionFont } from './tree-latex-selection';
import { unicodeHex } from './tree-pdf-font';

const family = '"Fern Tree Export"';
export const latexFont = '96px ' + family;

// Keep the actual LaTeX as the second argument. A stable key allows a snippet to be copied separately
// and lets repeated words share one definition.
export function shapedWord(text: string, native: string, allEngines = false) {
  return (allEngines ? '\\LFglyph{' : '\\LFword{') + unicodeHex(text) + '}{' + native + '}';
}

// pdfTeX cannot shape an OpenType script. Sample the entire run (including
// vowel marks, joiners and numbers) using the offline export fonts.
// The image mask inherits the current text colour and scales with the font.
export function glyphMask(canvas: HTMLCanvasElement, key: string) {
  const run = key.replace(/.{4}/g, code => String.fromCharCode(parseInt(code, 16)));
  // A standalone vowel sign has zero advance without a dotted circle.
  const text = /^\p{M}+$/u.test(run) ? '◌' + run : run;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  let size = 96;
  const em = (value: number) => Number((value / size).toFixed(5));
  const direction = /^[^\p{L}]*[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(text) ? 'rtl' : 'ltr';
  const setup = () => {
    ctx.font = size + 'px ' + family + ', system-ui, sans-serif';
    ctx.direction = direction;
    ctx.textAlign = 'left';
  };
  setup();
  let metrics = ctx.measureText(text);
  if (metrics.width > 8000) {
    size = Math.max(16, Math.floor(size * 8000 / metrics.width));
    setup();
    metrics = ctx.measureText(text);
  }
  const x = Math.ceil(metrics.actualBoundingBoxLeft) + 2;
  const y = Math.ceil(metrics.actualBoundingBoxAscent) + 2;
  const width = x + Math.ceil(metrics.actualBoundingBoxRight) + 2;
  const height = y + Math.ceil(metrics.actualBoundingBoxDescent) + 2;
  if (!metrics.width || width <= 4 || height <= 4 || width * height > 4_000_000) return;
  canvas.width = width;
  canvas.height = height;
  setup();
  ctx.fillText(text, x, y);
  const pixels = ctx.getImageData(0, 0, width, height).data;
  const stride = Math.ceil(width / 8);
  const bits = new Uint8Array(height * stride);
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      if (pixels[4 * (row * width + col) + 3] >= 128) bits[row * stride + (col >> 3)] |= 128 >> (col % 8);
    }
  }
  if (!bits.some(Boolean)) return;
  const hex = Array.from(zlibSync(bits), byte => byte.toString(16).padStart(2, '0')).join('');
  return { advance: em(metrics.width), h: em(height), depth: em(height - y), w: em(width), left: em(-x), width, height, hex };
}

function mask(canvas: HTMLCanvasElement, key: string) {
  const glyph = glyphMask(canvas, key);
  if (!glyph) return;
  const { advance, h, depth, w, left, width, height, hex } = glyph;
  const values = [key, advance, h, depth, w, left, width, height];
  return '\\LFdefine{' + key + '}{' + advance + '}{\\LFmask{' + values.join('}{') + '}{%\n' +
    hex.replace(/.{120}/g, '$&\n') + '}}';
}

// Place the original logical text over the exact painted advance so selection
// and extraction still work. The marked span must be inside the scaling group.
const maskMacros = [
  '\\def\\LFselect#1{\\LFpage{/Span << /ActualText <feff#1> >> BDC 3 Tr}x\\LFpage{0 Tr EMC}}',
  '\\def\\LFdefine#1#2#3{\\expandafter\\def\\csname LFg#1\\endcsname{#3}}',
  '\\makeatletter',
  '\\def\\LFbp#1{\\strip@pt\\dimexpr#1em*800/803\\relax}',
  '\\protected\\def\\LFmask#1#2#3#4#5#6#7#8#9{%',
  '  \\leavevmode\\hbox to #2em{\\vrule width0pt height\\dimexpr#3em-#4em\\relax depth#4em%',
  '    \\rlap{\\resizebox{#2em}{1ex}{\\LFselect{#1}}}%',
  '    \\LFhere{q \\LFbp{#5} 0 0 \\LFbp{#3} \\LFbp{#6} \\LFbp{-#4} cm%',
  '      \\space BI /W #7 /H #8 /IM true /BPC 1 /D [1 0] /F [/AHx /Fl] ID #9> EI Q}\\hss}}',
  '\\makeatother',
];

// A page with thousands of inline images exhausts pdfTeX's main memory.
// Write each distinct word once, with room for any overhanging vowel marks.
const formCache = [
  '\\ifPDFTeX',
  '\\newbox\\LFbox',
  '\\protected\\def\\LFdefine#1#2#3{%',
  '  \\setbox\\LFbox=\\hbox{\\kern1em#3\\kern1em}%',
  '  \\immediate\\pdfxform\\LFbox',
  '  \\expandafter\\xdef\\csname LFg#1\\endcsname{\\noexpand\\LFpaint{#2}{\\the\\pdflastxform}{\\the\\dimexpr1em\\relax}}}',
  '\\protected\\def\\LFpaint#1#2#3{\\leavevmode\\hbox{\\kern-1em',
  '  \\ifdim1em=#3\\relax\\pdfrefxform#2\\relax\\else\\resizebox{\\dimexpr#1em+2em\\relax}{!}{\\pdfrefxform#2\\relax}\\fi\\kern-1em}}',
  '\\fi',
];

function quartzText(keys: Set<string>) {
  const layers = [];
  for (const key of keys) {
    const length = key.length / 4;
    if (length > 16000 || /^(?:[0-9a-f]{4})*d[89ab]/.test(key)) continue;
    // LaTeXiT crops to visible ink, excluding side bearings. PDFKit ignores
    // a character whose origin falls just outside that crop. Inset only the
    // invisible text within its form, leaving the painted word untouched.
    const inset = Math.min(.28, .1 * length);
    const scale = Number((1 - 2 * inset / length).toFixed(6));
    layers.push('\\setbox0=\\hbox to ' + length + 'bp{\\vrule height1bp width0pt' +
      '\\pdfliteral{BT /LF 1 Tf 3 Tr ' + scale + ' 0 0 .74 ' + inset + ' .25 Tm <' + key + '> Tj 0 Tr ET}\\hss}',
    '\\immediate\\pdfxform resources{\\LFresources}0',
    '\\expandafter\\xdef\\csname LFs' + key + '\\endcsname{\\noexpand\\pdfrefxform\\the\\pdflastxform\\relax}');
  }
  return [
    '\\ExplSyntaxOn',
    '\\exp_args:Ne \\str_if_in:nnT {\\jobname} {latexit-} {\\def\\LFquartz{}}',
    '\\ExplSyntaxOff',
    '\\ifdefined\\LFquartz', ...selectionFont(keys),
    '\\begingroup', ...layers, '\\endgroup',
    '\\let\\LFactual\\LFselect',
    '\\def\\LFselect#1{\\ifcsname LFs#1\\endcsname\\csname LFs#1\\endcsname\\else\\LFactual{#1}\\fi}',
    '\\protected\\def\\LFtext#1#2{\\csname LFg#1\\endcsname}',
    '\\fi',
  ];
}

export function wordPreamble(body: string) {
  const words = new Set(Array.from(body.matchAll(/\\LFword\{([0-9a-f]+)\}/g), match => match[1]));
  const glyphs = new Set(Array.from(body.matchAll(/\\LFglyph\{([0-9a-f]+)\}/g), match => match[1]));
  const labels = new Set(Array.from(body.matchAll(/\\LFtext\{([0-9a-f]+)\}/g), match => match[1]));
  const editable = labels.size ? ['\\protected\\def\\LFtext#1#2{#2}'] : [];
  if (!words.size && !glyphs.size && !labels.size) return [];
  const native = '\\protected\\def\\LFword#1#2{#2}';
  // If a host blocks canvas readback, the native document is still usable.
  if (typeof document !== 'undefined') {
    try {
      const canvas = document.createElement('canvas');
      const definitions = (keys: Set<string>) => Array.from(keys, key => {
        const data = mask(canvas, key);
        if (!data) throw new Error('TREE_EXPORT');
        return data;
      });
      const cache = (body.match(/\\LF(?:word|glyph)\{/g)?.length ?? 0) > 256 ? formCache : [];
      const macros = [...editable, ...maskMacros, ...cache,
        '\\ifPDFTeX', '\\def\\LFhere#1{\\pdfliteral{#1}}', '\\def\\LFpage#1{\\pdfliteral page{#1}}',
        '\\protected\\def\\LFword#1#2{\\csname LFg#1\\endcsname}', ...definitions(words),
        ...quartzText(new Set([...words, ...labels, ...glyphs])),
        '\\ifdefined\\LFquartz', ...definitions(labels), '\\fi'];
      if (!glyphs.size) return [...macros, '\\else', native, '\\fi'];
      return [...macros, '\\else', native, '\\ifXeTeX',
        '\\def\\LFhere#1{\\special{pdf:literal #1}}', '\\def\\LFpage#1{\\special{pdf:code #1}}',
        '\\else', '\\def\\LFhere#1{\\pdfextension literal{#1}}', '\\def\\LFpage#1{\\pdfextension literal page{#1}}',
        // XeTeX's automatic ActualText for the invisible carrier would
        // override our original Unicode text with "x" in PDF readers.
        '\\fi\\fi', '\\protected\\def\\LFglyph#1#2{\\begingroup\\ifXeTeX\\XeTeXgenerateactualtext=0\\relax\\fi',
        '  \\csname LFg#1\\endcsname\\endgroup}', ...definitions(glyphs)];
    } catch {
      // A private browser may reject getImageData entirely.
    }
  }
  if (!words.size && !glyphs.size) return editable;
  return [...editable, '\\RequireTUTeX', native, '\\let\\LFglyph\\LFword'];
}
