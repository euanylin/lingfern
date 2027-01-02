export const emptyQuoteMaxRem = 1.125;
export const emptyQuoteMinRem = 0.875;

const words = new Intl.Segmenter('und', { granularity: 'word' });

export function emptyQuoteBreakIndex(text: string, measure: (part: string) => number) {
  let best = text.length;
  let bestScore = Infinity;
  for (const { index, isWordLike } of words.segment(text)) {
    if (!index || !isWordLike) continue;
    const left = text.slice(0, index);
    if (/[\p{Ps}\p{Pi}]$/u.test(left)) continue;
    let score = Math.abs(measure(left.trimEnd()) - measure(text.slice(index)));
    if (/\s$/.test(left)) score -= 12;
    else if (/[，。、；：！？,.!?;:…]$/.test(left)) score -= 8;
    if (score < bestScore) {
      bestScore = score;
      best = index;
    }
  }
  return best;
}

export function fitEmptyQuote(
  text: string,
  width: number,
  measure: (part: string, fontSizePx: number) => number,
  rootPx: number,
) {
  const trimmed = text.trim();
  if (!trimmed || width <= 0 || rootPx <= 0) {
    return { fontSizeRem: emptyQuoteMaxRem, lines: trimmed ? [trimmed] : [text] };
  }
  const maxPx = emptyQuoteMaxRem * rootPx;
  const minPx = emptyQuoteMinRem * rootPx;
  const step = rootPx * 0.025;
  for (let px = maxPx; px >= minPx - 0.001; px -= step) {
    const size = Math.max(minPx, px);
    if (measure(trimmed, size) <= width + 0.5) {
      return { fontSizeRem: Number((size / rootPx).toFixed(3)), lines: [trimmed] };
    }
  }
  const index = emptyQuoteBreakIndex(trimmed, part => measure(part, minPx));
  const lines = index === trimmed.length ? [trimmed] : [trimmed.slice(0, index).trimEnd(), trimmed.slice(index)];
  for (let px = maxPx; px >= minPx - 0.001; px -= step) {
    const size = Math.max(minPx, px);
    if (lines.every(line => measure(line, size) <= width + 0.5)) {
      return { fontSizeRem: Number((size / rootPx).toFixed(3)), lines };
    }
  }
  return { fontSizeRem: emptyQuoteMinRem, lines, wrap: true };
}
