import { zlibSync } from 'fflate';

export type TreePdfFont = {
  glyphs: Record<string, number[]>;
  compressed: string;
  length: number;
  bbox: number[];
  ascent: number;
  descent: number;
  capHeight: number;
};

export type FallbackGlyph = { width: number; path: string };

const encode = (text: string) => new TextEncoder().encode(text);
const hex = (code: number, digits = 4) => code.toString(16).padStart(digits, '0');
export const unicodeHex = (text: string) => text.split('').map(unit => hex(unit.charCodeAt(0))).join('');

export function concatBytes(parts: Uint8Array[]) {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) { out.set(part, offset); offset += part.length; }
  return out;
}

function stream(data: Uint8Array, attributes = '') {
  return concatBytes([encode(`<< /Length ${data.length} ${attributes} >>\nstream\n`), data, encode('\nendstream')]);
}

function toUnicode(entries: string[], digits: number) {
  const lines = ['/CIDInit /ProcSet findresource begin', '12 dict begin', 'begincmap',
    '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def',
    '/CMapName /FernTree-UCS def', '/CMapType 2 def', '1 begincodespacerange',
    `<${'0'.repeat(digits)}> <${'f'.repeat(digits)}>`, 'endcodespacerange'];
  for (let i = 0; i < entries.length; i += 100) {
    const block = entries.slice(i, i + 100);
    lines.push(`${block.length} beginbfchar`, ...block, 'endbfchar');
  }
  lines.push('endcmap', 'CMapName currentdict /CMap defineresource pop', 'end', 'end');
  return stream(encode(lines.join('\n')));
}

// The embedded face has a distinct glyph ID per character. Keep each run in one
// text operation so editors can select and replace a label such as who₁.
export function treePdfFonts(font: TreePdfFont, fallback?: (text: string) => FallbackGlyph, morphologyLanguage?: string) {
  const used = new Map<number, string>();
  const extra = new Map<string, FallbackGlyph & { index: number }>();
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

  function line(value: string) {
    const runs: { name: string; codes: string }[] = [];
    let width = 0;
    function append(name: string, code: string, advance: number) {
      const last = runs.at(-1);
      if (last?.name === name) last.codes += code;
      else runs.push({ name, codes: code });
      width += advance;
    }
    // A joining script needs its neighbours for shaping. Preserve the browser's
    // visual order within an RTL run and map it back to the logical string.
    // A Persian half-space or a separator between root consonants must
    // not reverse the two halves of a single morphological label.
    const segments = value.split(morphologyLanguage && /^(ar|he|fa|ur)$/.test(morphologyLanguage)
      ? /([\u0590-\u08ff]+(?:[ ·\u200c]+[\u0590-\u08ff]+)*)/u
      : /([\u0590-\u08ff]+(?: +[\u0590-\u08ff]+)*)/u);
    for (const segment of segments.flatMap((part, index) =>
      index % 2 ? [part] : Array.from(segmenter.segment(part), item => item.segment))) {
      const chars = [...segment];
      if (chars.every(char => font.glyphs[char])) {
        for (const char of chars) {
          const [id, advance] = font.glyphs[char];
          used.set(id, char);
          append('F1', hex(id), advance);
        }
      } else {
        if (!fallback) throw new Error('TREE_EXPORT');
        let glyph = extra.get(segment);
        if (!glyph) {
          glyph = { ...fallback(segment), index: extra.size };
          extra.set(segment, glyph);
        }
        append('F' + (2 + Math.floor(glyph.index / 255)), hex(1 + glyph.index % 255, 2), glyph.width);
      }
    }
    return { width, runs };
  }

  function resources(objects: Uint8Array[]) {
    const add = (object: Uint8Array) => objects.push(object) + ' 0 R';
    const names: string[] = [];
    if (used.size) {
      const file = add(stream(Uint8Array.from(atob(font.compressed), c => c.charCodeAt(0)), `/Filter /FlateDecode /Length1 ${font.length}`));
      const descriptor = add(encode(`<< /Type /FontDescriptor /FontName /FernTree-Bold /Flags 4 /FontBBox [${font.bbox.join(' ')}] /ItalicAngle 0 /Ascent ${font.ascent} /Descent ${font.descent} /CapHeight ${font.capHeight} /StemV 120 /FontFile2 ${file} >>`));
      const entries = [...used].sort(([a],[b]) => a - b);
      const widths = entries.map(([id, char]) => `${id} [${font.glyphs[char][1]}]`).join(' ');
      const descendant = add(encode(`<< /Type /Font /Subtype /CIDFontType2 /BaseFont /FernTree-Bold /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${descriptor} /CIDToGIDMap /Identity /W [${widths}] >>`));
      const cmap = add(toUnicode(entries.map(([id, char]) => `<${hex(id)}> <${unicodeHex(char)}>`), 4));
      names.push('/F1 ' + add(encode(`<< /Type /Font /Subtype /Type0 /BaseFont /FernTree-Bold /Encoding /Identity-H /DescendantFonts [${descendant}] /ToUnicode ${cmap} >>`)));
    }

    // Type 3 is single-byte. Reuse each system glyph across the page and map
    // each code back to its complete UTF-16 sequence, including surrogate pairs.
    const glyphs = [...extra];
    for (let start = 0; start < glyphs.length; start += 255) {
      const group = glyphs.slice(start, start + 255);
      const cmap = add(toUnicode(group.map(([text], i) => `<${hex(i + 1, 2)}> <${unicodeHex(text)}>`), 2));
      const widths = group.map(([, glyph]) => glyph.width);
      const codes = group.map((_, i) => '/g' + (i + 1));
      const procs = group.map(([, glyph], i) => {
        const data = encode(`${glyph.width} 0 d0\n${glyph.path}`);
        return codes[i] + ' ' + add(stream(zlibSync(data), '/Filter /FlateDecode'));
      });
      names.push('/F' + (2 + start / 255) + ' ' + add(encode(`<< /Type /Font /Subtype /Type3 /FontBBox [-500 -500 ${Math.max(...widths) + 500} 1500] /FontMatrix [0.001 0 0 0.001 0 0] /CharProcs << ${procs.join(' ')} >> /Encoding << /Type /Encoding /Differences [1 ${codes.join(' ')}] >> /FirstChar 1 /LastChar ${group.length} /Widths [${widths.join(' ')}] /Resources << >> /ToUnicode ${cmap} >>`)));
    }
    return names.join(' ');
  }
  return { line, resources };
}
