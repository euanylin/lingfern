import carrier from './tree-latex-carrier.json';

// PDFKit drops long bfranges even when Poppler decodes them. Map only the
// characters present in this tree, in CMap blocks of at most 100 entries.
function characterMap(keys: Iterable<string>) {
  const codes = new Set<string>();
  for (const key of keys) {
    for (let i = 0; i < key.length; i += 4) {
      const code = key.slice(i, i + 4);
      if (!/^d[89a-f]/i.test(code)) codes.add(code);
    }
  }
  const entries = Array.from(codes, code => '<' + code + '> <' + code + '>');
  const blocks = [];
  for (let i = 0; i < entries.length; i += 100) {
    const block = entries.slice(i, i + 100);
    blocks.push(block.length + ' beginbfchar', ...block, 'endbfchar');
  }
  return blocks;
}

// Quartz discards /ActualText and remaps Type 1 subset codes when LaTeXiT
// redraws the cropped page. A TrueType identity cmap survives that redraw.
// Keep the font local to form XObjects, away from the host's font resources.
export const selectionFont = (keys: Iterable<string>) => [
  '\\begingroup\\pdfcompresslevel=0',
  '\\immediate\\pdfobj stream attr{/Length1 ' + carrier.length + ' /Filter [/ASCIIHexDecode /FlateDecode]}{%',
  carrier.hex.replace(/.{120}/g, '$&\n') + '>}',
  '\\edef\\LFfile{\\the\\pdflastobj\\space 0 R}',
  '\\immediate\\pdfobj{<< /Type /FontDescriptor /FontName /LingfernText-Regular /Flags 4 /FontBBox [0 -200 1000 800]',
  '  /ItalicAngle 0 /Ascent 800 /Descent -200 /CapHeight 700 /StemV 80 /FontFile2 \\LFfile >>}',
  '\\edef\\LFdesc{\\the\\pdflastobj\\space 0 R}',
  '\\immediate\\pdfobj{<< /Type /Font /Subtype /CIDFontType2 /BaseFont /LingfernText-Regular',
  '  /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >>',
  '  /FontDescriptor \\LFdesc\\space /CIDToGIDMap /Identity /DW 1000 >>}',
  '\\edef\\LFcid{\\the\\pdflastobj\\space 0 R}',
  '\\immediate\\pdfobj stream{/CIDInit /ProcSet findresource begin 12 dict begin begincmap',
  '  /CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def /CMapName /LingfernText def /CMapType 2 def',
  '  1 begincodespacerange <0000> <ffff> endcodespacerange',
  ...characterMap(keys),
  '  endcmap CMapName currentdict /CMap defineresource pop end end}',
  '\\edef\\LFmap{\\the\\pdflastobj\\space 0 R}',
  '\\immediate\\pdfobj{<< /Type /Font /Subtype /Type0 /BaseFont /LingfernText-Regular',
  '  /Encoding /Identity-H /DescendantFonts [\\LFcid] /ToUnicode \\LFmap >>}',
  '\\xdef\\LFresources{/Font << /LF \\the\\pdflastobj\\space 0 R >>}\\endgroup',
];
