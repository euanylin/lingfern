export function startsPrice(src: string, previous = '') {
  // After a price, the next dollar can start another price, code or math.
  const price = /^\$\d([^$]*)\$(?!\$)/u.exec(src);
  if (price) {
    const gap = price[1], next = src.slice(price[0].length);
    if (gap.endsWith('\\')) return true;
    // A price can precede a code span whose first dollar is inside the code.
    if (/(?:^|[\s，。！？、；：（])`+[^`\r\n]*$/u.test(gap)) return true;
    if (/^[\p{L}\p{N}\\({\[+−|\-]/u.test(next) && /[\s\p{Lo}=,，、。！？;；:：`*_(（]$/u.test(gap)) return true;
    // A prefix on both prices distinguishes US$5–US$10 from $5-X$10.
    const range = /(?:[\s\p{Lo}\p{Pd}/／∕−~〜～+,，、;；:：=]|\b(?:to|and|or)\b) ?([A-Z]{1,3})?$/u.exec(gap);
    if (/^\d/.test(next) && range && (!range[1] || /[A-Z]$/.test(previous))) return true;
  }
  return false;
}

// Marked masks a following strikethrough as a word, so emphasis ending
// in punctuation can lose its closing delimiter. Lex only that first run.
export function emphasisBeforeStrike(source: string, previous = '') {
  const match = /^(\*{1,3})(?!\s)((?:[^*\\\n]|\\.)+)(?<!\s)\1(?=~~(?!\s)(?:[^~\\\n]|\\.)+(?<!\s)~~)/u.exec(source);
  if (!match || !/[\p{P}\p{S}]$/u.test(match[2])) return;
  if (/[\p{L}\p{N}\p{M}]$/u.test(previous) && /^[\p{P}\p{S}]/u.test(match[2])) return;
  return match[0];
}
