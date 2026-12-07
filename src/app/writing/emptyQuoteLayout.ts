export const emptyQuoteMaxRem = 1.125;
export const emptyQuoteMinRem = 0.875;

// Prefer balanced lines at natural breaks.
export function emptyQuoteBreakIndex(text: string, measure: (part: string) => number) {
  const chars = [...text];
  if (chars.length < 2) return chars.length;
  let best = Math.ceil(chars.length / 2);
  let bestScore = Infinity;
  for (let i = 1; i < chars.length; i++) {
    const left = chars.slice(0, i).join('');
    const right = chars.slice(i).join('');
    let score = Math.abs(measure(left) - measure(right));
    const before = chars[i - 1]!;
    const after = chars[i]!;
    if (/\s/.test(before)) score -= 12;
    else if (/[，。、；：！？,.!?;:…]/.test(before)) score -= 8;
    else if (/[A-Za-z0-9]/.test(before) && /[A-Za-z0-9]/.test(after)) score += 120;
    if (score < bestScore) {
      bestScore = score;
      best = i;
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
  const chars = [...trimmed];
  const left = chars.slice(0, index).join('').trimEnd();
  const right = chars.slice(index).join('').trimStart();
  const lines = right ? [left, right] : [left];
  for (let px = maxPx; px >= minPx - 0.001; px -= step) {
    const size = Math.max(minPx, px);
    if (lines.every(line => measure(line, size) <= width + 0.5)) {
      return { fontSizeRem: Number((size / rootPx).toFixed(3)), lines };
    }
  }
  return { fontSizeRem: emptyQuoteMinRem, lines };
}
