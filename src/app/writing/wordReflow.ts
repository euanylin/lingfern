import type { OoxmlNode } from '@docx-editor.dev/core/store';

// Private paragraph-break boundary of the pinned engine. It returns unplaced
// lines. The engine still places every page, including widow/orphan handling.
type Line = { start: number; end: number; width: number; height: number; baseline: number };
type Paragraph = {
  paragraph: OoxmlNode; paragraphId: string; styleCascade?: object; measurer: object;
  formatting: { key?: string; alignment?: string };
  available: number; indentLeft: number; cacheKey: string | null;
  flow: {
    startOffset: number; firstLineOffset: number; pageExclusionZones?: unknown[];
    cellAnchorScope?: object; fieldCodeRanges?: object; tocLinkStyleRanges?: object;
  };
};
type BreakLines = (input: Paragraph) => Line[];
type Previous = { key: string; text: string; lines: Line[]; measurer: object; properties?: OoxmlNode };

// One prior break per document style cascade, never a history of typed text.
const lastBreak = new WeakMap<object, Previous>();

function plainRun(node: OoxmlNode) {
  if (node.kind !== 'paragraph') return;
  const p = node.children[0]?.kind === 'paragraphProperties' ? 1 : 0;
  const run = node.children[p];
  if (node.children.length !== p + 1 || run?.kind !== 'run') return;
  const properties = run.children[0]?.kind === 'runProperties' ? run.children[0] : undefined;
  if (properties?.children.some(item => ['fitText', 'rtl', 'vanish', 'rPrChange'].includes(item.localName))) return;
  const r = properties ? 1 : 0;
  const text = run.children[r];
  if (run.children.length !== r + 1 || text?.kind !== 'text' || text.children.length !== 1) return;
  const value = text.children[0].value;
  // Keep bidi, shaping, fields, tabs and language-dependent line breaking on the full path.
  if (value.length < 2048 || /[^\n\x20-\x7e\u00c0-\u024f\u2010-\u2027\u3000-\u303f\u3400-\u9fff\uff01-\uff60]/u.test(value)) return;
  return { value, properties };
}

// A single CJK character can change how even the English words are
// segmented. Legacy hyphenation also selects a paragraph-wide break mode.
function breakMode(text: string) {
  return Number(/[\u3000-\u9fff\uff01-\uff60]/u.test(text)) + 2 * Number(/-(?!\s)/u.test(text));
}

function resume(input: Paragraph, previous: Previous, text: string, mode: number, measure: BreakLines) {
  const { lines, text: before } = previous;
  let common = 0;
  const limit = Math.min(text.length, before.length);
  while (common < limit && text.charCodeAt(common) === before.charCodeAt(common)) common++;
  // Revisit the line containing the edit and its neighbours. Only resume
  // at a stable word boundary, never in the middle of a split word.
  let index = lines.length - 1;
  while (index > 0 && lines[index].end > common) index--;
  index -= 3;
  while (index > 0 && !/[ \n\u3400-\u9fff]/u.test(text[lines[index].start - 1])) index--;
  if (index < 4) return;
  const startOffset = lines[index].start;
  if (breakMode(text.slice(startOffset)) !== mode) return;
  const tail = measure({ ...input, flow: { ...input.flow, startOffset } });
  // Check two full overlapping lines before reusing anything. The engine
  // supplies absolute model offsets even when measuring a continuation.
  if (tail.length < 2 || tail.at(-1)?.end !== text.length) return;
  for (let i = 0; i < 2; i++) {
    const a = tail[i], b = lines[index + i];
    if (a.start !== b.start || a.end !== b.end || a.width !== b.width || a.height !== b.height || a.baseline !== b.baseline) return;
  }
  return lines.slice(0, index).concat(tail);
}

export function breakWordParagraph(input: Paragraph, measure: BreakLines) {
  const { styleCascade, formatting, flow, measurer, paragraphId } = input;
  if (!styleCascade || input.cacheKey !== null || flow.startOffset !== 0 || flow.pageExclusionZones?.length ||
    flow.cellAnchorScope || flow.fieldCodeRanges || flow.tocLinkStyleRanges || formatting.alignment !== 'left' ||
    !paragraphId.startsWith('/word/document.xml#')) return measure(input);
  const run = plainRun(input.paragraph);
  if (!run) return measure(input);
  // Drop only the subtree digest. Keep the engine's producer (fonts/styles),
  // width, drawing, projection, exclusion and paragraph-property fingerprints.
  const context = formatting.key?.match(/^plk:sha256:[a-f0-9]{64}:(.+)$/)?.[1];
  if (!context) return measure(input);
  const mode = breakMode(run.value);
  const key = JSON.stringify([paragraphId, context, input.available, input.indentLeft, flow.firstLineOffset, mode]);
  const previous = lastBreak.get(styleCascade);
  const reused = previous?.key === key && previous.measurer === measurer && previous.properties === run.properties
    ? resume(input, previous, run.value, mode, measure) : undefined;
  const lines = reused ?? measure(input);
  lastBreak.set(styleCascade, { key, text: run.value, lines, measurer, properties: run.properties });
  return lines;
}
