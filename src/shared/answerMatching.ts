export function normalizeAnswer(value: string) { return value.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ').replace(/\b([ap])\.m\./g, '$1m'); }
// Keep scoring independent of the browser's currency list.
const currencyCodes = new Set((
  'aed afn all amd ang aoa ars aud awg azn bam bbd bdt bgn bhd bif bmd bnd bob brl bsd btn bwp byn bzd ' +
  'cad cdf chf clp cny cop crc cuc cup cve czk djf dkk dop dzd egp ern etb eur fjd fkp gbp gel ghs gip gmd gnf gtq gyd ' +
  'hkd hnl hrk htg huf idr ils inr iqd irr isk jmd jod jpy kes kgs khr kmf kpw krw kwd kyd kzt lak lbp lkr lrd lsl lyd ' +
  'mad mdl mga mkd mmk mnt mop mru mur mvr mwk mxn myr mzn nad ngn nio nok npr nzd omr pab pen pgk php pkr pln pyg ' +
  'qar rmb ron rsd rub rwf sar sbd scr sdg sek sgd shp sle sll sos srd ssp stn svc syp szl thb tjs tmt tnd top try ttd twd tzs ' +
  'uah ugx usd uyu uzs ves vnd vuv wst xaf xcd xcg xdr xof xpf xsu yer zar zmw zwg zwl'
).split(' '));
function separateMixedNumber(value: string) {
  // Separate the whole part before NFKC expands 2½ into 21⁄2.
  return value.replace(/(?<=\p{Nd})[¼½¾\u2150-\u215e\u2189]/gu, ' $&');
}
function tableV2(value: string) {
  return normalizeAnswer(separateMixedNumber(value)).replace(/(?<=\p{Nd})⁄(?=\p{Nd})/gu, '/');
}
function preservePowers(value: string) {
  // NFKC would turn 10³ into 103.
  return value.replace(/(?<=[\p{Nd}\p{L}])[⁺⁻]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+/gu, '^$&');
}
function normalizeTableAnswer(value: string) { return tableV2(preservePowers(value)); }
function localizedNumber(value: string) {
  // Direction marks can occur between a sign and the amount in right-to-left text.
  return value.replace(/\p{Bidi_Control}/gu, '').replaceAll('٫', '.').replaceAll('٬', ',');
}
function completionText(value: string) {
  const text = separateMixedNumber(value).normalize('NFKC').toLowerCase();
  return text.replace(/(?<![a-z])([a-z]{1,3})\s+(?=\p{Sc})/gu, '$1');
}
function completionV7(value: string) { return fractionalCompletion(completionText(localizedNumber(value))); }

const currencyLabels = new Set('rs re rp kr fr sfr rm tl zł kč ft руб грн دإ رس جم ریال'.split(' '));
function completionV8(value: string) { return normalizeExpression(value, 'math', true); }
function completionV9(value: string) { return normalizeExpression(value, 'math'); }
function completionV10(value: string) { return completionV9(value); }
function completionV11(value: string) { return completionV9(value); }
function completionV12(value: string) { return completionV9(value); }
function completionV13(value: string) { return completionV9(value); }
function completionV14(value: string) { return completionV9(value); }
function completionV15(value: string) { return completionV9(value); }
export function normalizeCompletion(value: string) { return completionV9(value); }
function normalizeExpression(value: string, notation: Notation, legacy = false) {
  if (/^[+-]?\d+(?:[.,]\d+)?$/.test(value)) return value;
  // A direction mark between the base and exponent must not turn 10³ into 103.
  let text = completionText(legacy ? localizedNumber(preservePowers(value)) : preservePowers(localizedNumber(value)));
  if (/\p{Nd}/u.test(text)) {
    text = text.replaceAll('∕', '/').replaceAll('➖', '-').replaceAll('➕', '+')
      .replace(/\+\s*\/\s*[−-]/gu, '±').replace(/[−-]\s*\/\s*\+/gu, '∓')
      .replace(/(?<=[+±∓−-])\s+(?=[+±∓−-])/gu, '')
      .replace(/(?<=\p{Nd})\s*([×÷^])\s*(?=[+±∓−-]*\p{Nd})/gu, '$1');
    if (!legacy) text = text
      .replace(/(?<=\p{Nd})\s*[·⋅*x]\s*(?=10\^[+±∓−-]*\p{Nd})/gu, '×')
      .replace(/([+±∓−-]\s*s\/)\.(?=\s)/gu, '$1');
    if (text.includes('.')) {
      text = text.replace(/(?<!\p{L})(?:[a-z]\.\s*){1,2}[a-z]\.?\s*(?=\p{Sc})/gu, label => label.replace(/[.\s]/g, ''));
    }
    // Keep the sign in front of the digits even when a currency label intervenes.
    if (/[+±∓−-]/u.test(text)) {
      const amount = /(?<![+±∓−-])([+±∓−-]+)\s*(\p{Sc}\s*[a-z]{1,3}|(?:\p{L}\.){1,2}\p{L}\.?|\p{L}{1,5}\.?|s\/)\s*([+±∓−-]*)(?=\s*[.,]?\p{Nd})/gu;
      text = text.replace(amount, (match, before: string, label: string, after: string) => {
        const name = label.replaceAll('.', '');
        return currencyLabels.has(name) || currencyCodes.has(name) || label === 's/' || /\p{Sc}/u.test(label)
          ? label + (notation === 'citation' ? '' : ' ') + before + after : match;
      });
    }
  }
  if (notation !== 'math') text = text.replaceAll('٪', '%').replaceAll('؉', '‰').replaceAll('؊', '‱');
  return fractionalCompletion(text, notation);
}
function completionV6(value: string) { return completionV5(localizedNumber(value)); }
function completionV5(value: string) { return fractionalCompletion(separateMixedNumber(value).normalize('NFKC').toLowerCase()); }
function fractionalCompletion(text: string, notation?: Notation) {
  if (!/[/⁄]/.test(text)) return currencyCompletion(text, false, notation);
  // Preserve one fraction bar. Dates such as 12/05/2026 keep their original punctuation rules.
  const numbers = text.replace(/(?<!\p{Nd})\p{Nd}+(?:\s*[/⁄]\s*\p{Nd}+)+/gu, token => {
    const parts = token.split(/\s*[/⁄]\s*/);
    return parts.join(parts.length === 2 ? '/' : ' ');
  });
  return currencyCompletion(numbers, true, notation);
}
function completionV4(value: string) { return currencyCompletion(value.normalize('NFKC').toLowerCase()); }
function currencyCompletion(text: string, fractions = false, notation?: Notation) {
  if (!/[+±∓−-]/.test(text)) return numericCompletion(text, fractions, notation);
  // US$-5 and -US$5 agree. A second sign must not cancel the first.
  const amount = /(?<![+±∓−-])(?:([+±∓−-]+)\s*)?([a-z]{0,3}\p{Sc}|\b[a-z]{3})(?:\s*([+±∓−-]+))?(?=\s*[.,]?\p{Nd})/gu;
  return numericCompletion(text.replace(amount, (match, before = '', label: string, after = '') => {
    if (!before && (!after || notation === 'citation')) return match;
    if (!currencyCodes.has(label) && !/\p{Sc}/u.test(label)) return match;
    return label + (notation === 'citation' ? '' : ' ') + before + after;
  }), fractions, notation);
}
function completionV3(value: string) {
  // A currency symbol can separate the sign from the amount, as in −£5.
  return numericCompletion(value.normalize('NFKC').toLowerCase().replace(/([+±∓−-])\s*\p{Sc}\s*(?=[.,]?\p{Nd})/gu, '$1'));
}
function completionV2(value: string) { return numericCompletion(value.normalize('NFKC').toLowerCase()); }
function numericCompletion(value: string, fractions = false, notation?: Notation) {
  // Retain a number's sign and separators while tolerating punctuation around words.
  return value
    .replace(/([+±∓−-]+)\s*(?=[.,]?\p{Nd})|([.,])(?=\p{Nd})|(?<=\p{Nd})(\/)(?=\p{Nd})|[+±∓−-]+|[\p{P}\p{S}]/gu,
      (token: string, sign?: string, separator?: string, slash?: string) => {
        if (sign) return sign.replaceAll('−', '-');
        if (notation === 'citation') return token;
        if (separator || fractions && slash || notation && '×÷^<≤=≥>≠'.includes(token)) return token;
        return notation && notation !== 'math' && notation.test(token) ? ' ' + token + ' ' : ' ';
      })
    .replace(/\s+/g, ' ').trim();
}
function legacyCompletion(value: string) { return value.normalize('NFKC').toLowerCase().replace(/[\p{P}\p{S}]+/gu, ' ').replace(/\s+/g, ' ').trim(); }

export function fitsGapWordLimit(value: string, maxWords: number) {
  return value.trim().split(/\s+/).length <= maxWords;
}

export function validGapAnswer(value: unknown, maxWords: number, partial = false) {
  return typeof value === 'string' && value.length <= 80
    && (partial || Boolean(normalizeCompletion(value)) && fitsGapWordLimit(value, maxWords));
}

const completionNumbers = /(?<![+±∓-])[+±∓-]*[.,]?\p{Nd}+(?:[.,/]\p{Nd}+)*(?: \p{Nd}+\/\p{Nd}+)?/gu;

const numericExpressions = new RegExp(completionNumbers.source + String.raw`(?:(?:e|(?:×10)?\^)[+±∓-]*\p{Nd}+)?`, 'gu');
const copyBreak = /[\u00ad\u200b\u2060\ufeff]/gu;

const currencyOrRate = /[\p{Sc}%‰‱٪؉؊％]/u;
const unitV10 = new RegExp(currencyOrRate.source + '|[°℃℉]', 'u');
const unit = new RegExp(unitV10.source + '|﹪', 'u');
const checksCopiedAmounts = (normalize: Normalizer) => normalize === normalizeCompletion || normalize === completionV15 || normalize === completionV14;
const checksCurrencyCodes = (normalize: Normalizer) => checksCopiedAmounts(normalize) || normalize === completionV13;
const checksExpressions = (normalize: Normalizer) => checksCurrencyCodes(normalize) || normalize === completionV12 || normalize === completionV11;
const unitFor = (normalize: Normalizer) => checksExpressions(normalize) ? unit : normalize === completionV10 ? unitV10 : currencyOrRate;
const unitSpacing = String.raw`[\t\p{Zs}\p{Default_Ignorable_Code_Point}]*`;
const lineWrap = /\r\n|[\r\n\u2028]/;
type Notation = 'math' | 'citation' | RegExp;
export type Normalizer = (value: string) => string;

// A citation may omit an adjacent unit, but cannot replace it with another.
function legacyAmountReader(symbol: RegExp, nextNumber: RegExp) {
  const before = new RegExp(String.raw`(?<=(?<!\p{Nd})(${symbol.source})${unitSpacing})`, 'uy');
  const after = new RegExp(String.raw`${unitSpacing}(${symbol.source})(?!${nextNumber.source})`, 'uy');
  return (text: string, start: number, end: number, raw = text.slice(start, end)) => {
    before.lastIndex = start;
    after.lastIndex = end;
    return (before.exec(text)?.[1] ?? '') + raw + (after.exec(text)?.[1] ?? '');
  };
}
const citedAmountV11 = legacyAmountReader(unit, /[+±∓−-]*[.,]?\p{Nd}/u);
const citedAmountV10 = legacyAmountReader(unitV10, /\p{Nd}/u);

// Only match explicit currency codes in the source. A symbol alone cannot identify a currency.
const symbolsV14 = {
  USD: '$', CAD: '$', AUD: '$', NZD: '$', HKD: '$', SGD: '$', TWD: '$', MXN: '$',
  EUR: '€', GBP: '£', CNY: '¥', RMB: '¥', JPY: '¥', KRW: '₩', INR: '₹', RUB: '₽',
  UAH: '₴', VND: '₫', PHP: '₱', THB: '฿', ILS: '₪', NGN: '₦', KZT: '₸', MNT: '₮',
};
const currencySymbols: Record<string, string> = {
  ...symbolsV14,
  AFN: '؋', AMD: '֏', AZN: '₼', BDT: '৳', CRC: '₡', GEL: '₾', KGS: '⃀', KHR: '៛', KPW: '₩', LAK: '₭', PYG: '₲', TRY: '₺',
  FKP: '£', GIP: '£', SHP: '£', SSP: '£', SYP: '£',
  ARS: '$', BBD: '$', BMD: '$', BND: '$', BRL: '$', BSD: '$', BZD: '$', CLP: '$', COP: '$', CUC: '$', CUP: '$',
  DOP: '$', FJD: '$', GYD: '$', JMD: '$', KYD: '$', LRD: '$', NAD: '$', SBD: '$', SRD: '$', TTD: '$', UYU: '$', XCD: '$',
};
function currencyPattern(codes: string[]) {
  return new RegExp(String.raw`(?<!\p{L})(?:${codes.join('|')})(?!\p{L})`, 'gu');
}
const currencyTagV14 = currencyPattern(Object.keys(symbolsV14));
const currencyTagV15 = currencyPattern([...currencyCodes].map(code => code.toUpperCase()));
// Check three visible capitals locally. Guard both directions before scanning
// past copy marks because the amount reader also uses this in a lookbehind.
const currencyTag = /(?=[A-ZＡ-Ｚ])(?<!\p{L}\p{Default_Ignorable_Code_Point}*)[A-ZＡ-Ｚ](?:\p{Default_Ignorable_Code_Point}*[A-ZＡ-Ｚ]){2}(?!\p{Default_Ignorable_Code_Point}*\p{L})(?<=[A-ZＡ-Ｚ])/gu;
function visibleUnit(label: string) {
  if (unit.test(label)) return label;
  const code = label.replace(/\p{Default_Ignorable_Code_Point}/gu, '').normalize('NFKC');
  return currencyCodes.has(code.toLowerCase()) ? code : '';
}

// Read neighbouring values in the source, including blanks in gap-fill passages.
const sign = /[+±∓−➕➖＋－﹢﹣-]/u;
const magnitude = /[.,٫，．]?\p{N}+(?:[.,٫٬，．/⁄\p{Default_Ignorable_Code_Point}]\p{N}+|[\p{Zs}'’]\p{Nd}{3})*(?: \p{Nd}+\/\p{Nd}+)?/u;
const power = /[eE^][+±∓−-]*\p{Nd}+/u;
const scientific = /\s*[×·⋅*x]\s*10(?:\^[+±∓−-]*\p{Nd}+|[⁺⁻]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+)/u;
function adjacentAmountReader(spacing: string, symbol: RegExp, readUnit = (label: string) => label) {
  // In a lookbehind, match the entire ×10^3 before considering just ^3.
  const exponent = symbol === unit ? [power, scientific] : [scientific, power];
  const amount = String.raw`(?:${sign.source}${unitSpacing})*(?:${magnitude.source}(?:${exponent.map(part => part.source).join('|')})?|\{\{[^{}]+\}\})`;
  const leadingUnit = new RegExp('^' + unitSpacing + '(' + symbol.source + ')', 'u');
  const trailingUnit = new RegExp('(' + symbol.source + ')' + unitSpacing + '$', 'u');
  const unitBefore = new RegExp(String.raw`(?<=(${symbol.source})(${spacing}))`, 'uy');
  const unitAfter = new RegExp(String.raw`${spacing}(${symbol.source})`, 'uy');
  const valueBefore = new RegExp(String.raw`(?<=(?:(${symbol.source})${spacing})?${amount}(${spacing}))`, 'uy');
  const valueAfter = new RegExp(String.raw`(${spacing})(${amount})(?:${spacing}(${symbol.source}))?`, 'uy');

  function isPrefix(text: string, index: number, label: string) {
    valueBefore.lastIndex = index;
    const left = valueBefore.exec(text);
    if (!left) return true;
    valueAfter.lastIndex = index + label.length;
    const right = valueAfter.exec(text);
    if (!right) return false;
    // In £5 € 6 and 5 £ 6 €, the other unit determines the direction.
    const [, prefix, afterLeft] = left, [, beforeRight, number, suffix] = right;
    const hasPrefix = !!prefix && !!readUnit(prefix), hasSuffix = !!suffix && !!readUnit(suffix);
    if (hasPrefix !== hasSuffix) return hasPrefix;
    // Otherwise keep the unit with the number on its own line.
    if (lineWrap.test(afterLeft) !== lineWrap.test(beforeRight)) return lineWrap.test(afterLeft);
    return !beforeRight && (!!afterLeft || !sign.test(number[0]));
  }

  return function (text: string, start: number, end: number, replacement?: string) {
    if (!start && end === text.length) return replacement ?? text;
    // Recheck a label at the edge of the excerpt against both neighbours.
    let raw = replacement ?? text.slice(start, end);
    if (replacement === undefined && symbol.test(raw)) {
      const leading = leadingUnit.exec(raw), trailing = trailingUnit.exec(raw);
      if (leading && readUnit(leading[1])) start += leading[0].length;
      if (trailing && readUnit(trailing[1])) end -= trailing[0].length;
      raw = text.slice(start, end);
    }
    unitBefore.lastIndex = start;
    unitAfter.lastIndex = end;
    const before = unitBefore.exec(text), after = unitAfter.exec(text);
    const left = before && isPrefix(text, start - before[1].length - before[2].length, before[1]) ? readUnit(before[1]) : '';
    const right = after && !isPrefix(text, unitAfter.lastIndex - after[1].length, after[1]) ? readUnit(after[1]) : '';
    return left + raw + right;
  };
}
const citedAmountV12 = adjacentAmountReader(unitSpacing, unit);
// Treat one printed line wrap as spacing, never a blank line or paragraph separator.
function currencyReader(tag: RegExp, readUnit?: (label: string) => string) {
  const spacing = `${unitSpacing}(?:(?:${lineWrap.source})${unitSpacing})?`;
  return adjacentAmountReader(spacing, new RegExp(unit.source + '|' + tag.source, 'u'), readUnit);
}
const citedAmountV14 = currencyReader(currencyTagV14);
const citedAmountV15 = currencyReader(currencyTagV15);
const citedAmount = currencyReader(currencyTag, visibleUnit);

function amountReader(normalize: Normalizer) {
  if (normalize === completionV10) return citedAmountV10;
  if (normalize === completionV11) return citedAmountV11;
  if (normalize === completionV12) return citedAmountV12;
  if (normalize === completionV15) return citedAmountV15;
  return normalize === normalizeCompletion ? citedAmount : citedAmountV14;
}

function amountInCitation(source: string, number: string, symbol: string, normalize: Normalizer) {
  const read = amountReader(normalize);
  // Preserve line boundaries when a citation includes several amounts.
  const normalizeLine = (line: string) => normalizeExpression(citationText(line), 'citation');
  const text = checksCurrencyCodes(normalize) && /[\r\n\u2028\u2029]/.test(source)
    ? source.replace(/[^\r\n\u2028\u2029]+/g, normalizeLine) : normalizeLine(source);
  for (const match of text.matchAll(numericExpressions)) {
    if (match[0] === number && read(text, match.index, match.index + number.length).includes(symbol)) return true;
  }
  return false;
}

function conflictingUnits(source: string, answer: string, normalize: Normalizer, citation = false) {
  // A bare amount is valid. An explicit unit must belong to the cited number.
  const symbol = unitFor(normalize);
  if (source === answer || !symbol.test(answer)) return false;
  if (citation && checksCurrencyCodes(normalize)) {
    const tag = normalize === normalizeCompletion ? currencyTag : normalize === completionV15 ? currencyTagV15 : currencyTagV14;
    // Keep an unspecified currency distinct from rates and named currencies.
    source = source.replace(tag, label => {
      const code = tag === currencyTag ? visibleUnit(label) : label;
      return code ? currencySymbols[code] ?? '¤' : label;
    });
  }
  // A unitless citation neither confirms nor contradicts an authored unit.
  if (!symbol.test(source)) return undefined;
  const units = (value: string) => normalizeExpression(citationText(value, normalize), symbol, normalize === completionV8);
  const actual = units(answer), parts = actual.split(' ');
  if (checksExpressions(normalize)) {
    const prefix = symbol.test(parts[0]);
    const label = prefix ? parts[0] : parts.at(-1)!;
    const number = prefix ? actual.slice(label.length + 1) : actual.slice(0, -label.length - 1);
    if (symbol.test(label) && number.match(numericExpressions)?.[0] === number) {
      if (citation) return !amountInCitation(source, number, label, normalize);
      const expected = units(source);
      return expected !== label + ' ' + number && expected !== number + ' ' + label;
    }
  }
  const expected = units(source);
  if (expected === actual) return false;
  // A single amount can be written as €5 or 5 €.
  if (parts.length === 2 && parts.some(part => symbol.test(part)) && expected === parts[1] + ' ' + parts[0]) return false;
  return !citation || !supportsCompletion(expected, actual, true, false, numericExpressions);
}

function citationText(value: string, normalize: Normalizer = normalizeCompletion) {
  // Copied breaks and direction marks can hide a sign or split a digit group.
  const visible = value.replace(checksExpressions(normalize) ? /\p{Default_Ignorable_Code_Point}/gu : /[\u00ad\u200b\u2060\ufeff\p{Bidi_Control}]/gu, '');
  return visible.replace(/(?<!\p{Nd})\p{Nd}{1,3}(?:[\p{Zs}'’]\p{Nd}{3})+(?!\p{Nd})/gu,
    number => number.replace(/[^\p{Nd}]/gu, ','));
}

function numberEvidence(text: string, starts: number[], normalize: Normalizer) {
  // Signs may move and ½ expands under NFKC. Align citations by digit count.
  const digitLength = (value: string) => value.replace(/[^\p{Nd}]+/gu, '').length;
  // Skip full-block normalization when ASCII signs and separators already belong to their numbers.
  const plain = !/[^\p{ASCII}]|[$/^]|\dE|[+-](?![.,]?\d)|\d[ ']\d/u.test(text);
  const normalized = plain ? text : normalize(citationText(text, normalize));
  const numbers = new RegExp(numericExpressions);
  const anchors = new Map<number, { index: number; skip: number }>();
  let previous = 0, digits = 0, consumed = 0;
  for (const start of starts.sort((a, b) => a - b)) {
    // Never split a surrogate pair while counting digits for later citations.
    const boundary = (text.codePointAt(start - 1) ?? 0) > 0xffff ? start - 1 : start;
    const part = text.slice(previous, boundary);
    digits += digitLength(plain ? part : part.normalize('NFKC'));
    previous = boundary;
    while (consumed < digits) {
      const match = numbers.exec(normalized);
      if (!match) break;
      consumed += digitLength(match[0]);
    }
    anchors.set(start, { index: numbers.lastIndex, skip: consumed - digits });
  }
  return (start: number, excerpt: string) => {
    const anchor = anchors.get(start)!;
    numbers.lastIndex = anchor.index;
    let cursor = anchor.skip, offset = 0;
    return excerpt.replace(numericExpressions, token => {
      const position = offset;
      offset += digitLength(token);
      while (cursor <= position) {
        const match = numbers.exec(normalized);
        if (!match) break;
        const exact = cursor === position && match[0] === token;
        cursor += digitLength(match[0]);
        if (exact) return token;
      }
      return ' ';
    });
  };
}

function supportsCompletion(evidence: string, answer: string, hasNumber: boolean, legacy = false, pattern = completionNumbers) {
  if (answer === evidence) return true;
  if (!legacy && answer.match(pattern)?.[0] === answer) {
    return evidence.match(pattern)?.includes(answer) ?? false;
  }
  // Mark whole numbers so $5 cannot match $50 inside a phrase.
  return hasNumber
    ? evidence.replace(pattern, '|$&|').includes(answer.replace(pattern, '|$&|'))
    : evidence.includes(answer);
}

// Synced lessons must also reopen on readers that keep direction marks and use different separators.
function portableAmount(raw: string, answer: string, accepted: string[]) {
  if (raw === answer && accepted.length === 1 && accepted[0] === answer) return true;
  const original = completionV5(answer);
  const variants = accepted.map(completionV5);
  return !variants.includes('') && variants.includes(original) && new Set(variants).size === variants.length
    && supportsCompletion(completionV5(raw), original, true);
}

type AnswerField = { answer: string; accepted: string[] };
type CitedField = AnswerField & { id: string; evidence: { start: number; end: number } };

// Copy marks can hide a sign or separate digits even when the spellings normalize alike.
function visibleNumbersAgree(source: string, answer: string, normalize: Normalizer) {
  const breaks = checksExpressions(normalize) ? /\p{Default_Ignorable_Code_Point}/gu : copyBreak;
  const visible = source.replace(breaks, ''), submitted = answer.replace(breaks, '');
  return visible === source && submitted === answer || normalize(visible) === normalize(submitted);
}

// The visible spelling of a copied number inherits the same unit.
function copiedAmount(source: string, value: string, normalize: Normalizer) {
  return checksCopiedAmounts(normalize) && /\p{Default_Ignorable_Code_Point}/u.test(source + value)
    && visibleNumbersAgree(source, value, normalize);
}

function conflictingCitation(field: CitedField, text: string, target: string, variants: string[], normalize: Normalizer) {
  const symbols = unitFor(normalize);
  const labels = [field.answer, ...field.accepted.filter((value, i) => value !== field.answer
    && (variants[i] === target || copiedAmount(field.answer, value, normalize)))];
  if (!labels.some(value => symbols.test(value))) return false;
  const { start, end } = field.evidence;
  const amount = amountReader(normalize)(text, start, end);
  return labels.some(value => conflictingUnits(amount, value, normalize, true));
}

function includesSource(field: AnswerField, variants: string[], target: string, check?: Normalizer) {
  return variants.includes(target) && (!check || !/\p{Nd}/u.test(target)
    || field.accepted.every((value, index) => variants[index] !== target && !copiedAmount(field.answer, value, check)
      || sameNumber(field.answer, value, check)));
}

const checksAdjacentUnits = (normalize: Normalizer) => checksExpressions(normalize) || normalize === completionV10;
const checksUnits = (normalize: Normalizer) => checksAdjacentUnits(normalize) || normalize === completionV9 || normalize === completionV8;

// Keep snapshot validation and saved gap scores on the same set of historical rules.
const previousCompletions = new Map([
  ['gap-fill-exact-source-v15', completionV15],
  ['gap-fill-exact-source-v14', completionV14],
  ['gap-fill-exact-source-v13', completionV13],
  ['gap-fill-exact-source-v12', completionV12],
  ['gap-fill-exact-source-v11', completionV11],
  ['gap-fill-exact-source-v10', completionV10],
  ['gap-fill-exact-source-v9', completionV9],
  ['gap-fill-exact-source-v8', completionV8],
  ['gap-fill-exact-source-v7', completionV7],
  ['gap-fill-exact-source-v6', completionV6],
  ['gap-fill-exact-source-v5', completionV5],
  ['gap-fill-exact-source-v4', completionV4],
  ['gap-fill-exact-source-v3', completionV3],
  ['gap-fill-exact-source-v2', completionV2],
  ['gap-fill-exact-source-v1', legacyCompletion],
]);

export const completionRules = {
  gap: 'gap-fill-exact-source-v17',
  completion: 'completion-authored-variants-v17',
  authored: [completionV15, completionV14, completionV13, completionV12, completionV11, completionV10, completionV9, completionV8],
  saved: [...previousCompletions.values()],
  replay: [completionV8, completionV7],
} as const;

export type CitationGroup = { starts: number[]; read?: ReturnType<typeof numberEvidence> };
export type ValidationMode = 'new' | 'saved' | 'replay';

export function answerChecks(normalize: Normalizer, mode: ValidationMode) {
  const wholeNumbers = checksUnits(normalize) || normalize === completionV7 || normalize === completionV6 || normalize === completionV5 || normalize === completionV4;
  const current = wholeNumbers || normalize === completionV3;
  const checkSource = mode === 'new' ? normalize : undefined;
  const cells = mode === 'new' ? [normalizeTableAnswer] : [tableV2, normalizeAnswer];

  function invalidTable(rows: AnswerField[]) {
    return !cells.some(cell => rows.every(row => {
      const accepted = row.accepted.map(cell);
      return (!current || !accepted.includes('')) && accepted.includes(cell(row.answer));
    }));
  }

  function invalidGap(gap: CitedField & { maxWords: number }, text?: string) {
    const accepted = (mode === 'replay' ? scoringVariants(gap, normalize) : gap.accepted).map(normalize);
    const target = normalize(gap.answer);
    const conflict = checkSource && checksAdjacentUnits(checkSource) && text && /\p{Nd}/u.test(target)
      && conflictingCitation(gap, text, target, accepted, normalize);
    return !!conflict || !includesSource(gap, accepted, target, checkSource)
      || current && accepted.includes('') || gap.accepted.some(value => !fitsGapWordLimit(value, gap.maxWords));
  }

  function invalidCompletion(q: CitedField, text?: string, group?: CitationGroup) {
    const target = normalize(q.answer);
    const variants = mode === 'replay' ? scoringVariants(q, normalize) : q.accepted;
    const accepted = variants.map(value => value === q.answer ? target : normalize(value));
    const hasNumber = wholeNumbers && /\p{Nd}/u.test(target);
    const checkAmount = mode === 'new' && hasNumber;
    const { start, end } = q.evidence;
    const raw = text?.slice(start, end) ?? '';
    const answer = checkAmount ? normalize(citationText(q.answer, normalize)) : target;
    const excerpt = raw === q.answer ? answer : normalize(checkAmount ? citationText(raw, normalize) : raw);
    let evidence = excerpt;
    if (group && text && hasNumber && (start > 0 || end < text.length)) {
      group.read ??= numberEvidence(text, group.starts, normalize);
      evidence = group.read(start, excerpt);
    }
    if (checkAmount && text && conflictingCitation(q, text, target, accepted, normalize)) return true;
    if (current && accepted.includes('') || mode !== 'replay' && new Set(accepted).size !== accepted.length) return true;
    if (!includesSource(q, accepted, target, checkSource)) return true;
    const pattern = checkAmount ? numericExpressions : completionNumbers;
    if (!supportsCompletion(evidence, answer, hasNumber, normalize === legacyCompletion, pattern)) return true;
    return checkAmount && (raw !== q.answer && !normalize(raw).includes(target) || !portableAmount(raw, q.answer, q.accepted));
  }

  return { invalidTable, invalidGap, invalidCompletion };
}

function sameNumber(source: string, answer: string, normalize: Normalizer) {
  return source === answer || !conflictingUnits(source, answer, normalize) && visibleNumbersAgree(source, answer, normalize);
}

function scoringVariants({ answer, accepted }: AnswerField, normalize: Normalizer) {
  if (accepted.length === 1 && accepted[0] === answer) return accepted;
  const completion = checksUnits(normalize);
  if (!completion && normalize !== normalizeTableAnswer && normalize !== tableV2) return accepted;
  const target = normalize(answer), variants = accepted.map(normalize);
  if (variants.includes(target)) {
    if (!completion || !/\p{Nd}/u.test(target)) return accepted;
    // A bare variant must not discard the unit of the same amount.
    return accepted.map((value, index) => variants[index] === target && (unitFor(normalize).test(answer) || !sameNumber(answer, value, normalize)) ? answer : value);
  }
  // Use the most recent rule that could read the original answer.
  const earlier = completion ? previousCompletions.values() : normalize === tableV2 ? [normalizeAnswer] : [tableV2, normalizeAnswer];
  for (const previous of earlier) {
    const original = previous(answer), spellings = accepted.map(previous);
    if (spellings.includes(original)) return accepted.map((value, index) => spellings[index] === original ? answer : value);
  }
  return accepted;
}

function matchesAnswer(field: AnswerField, answer: string, normalize: Normalizer, citation?: () => string | undefined, requireKnownUnit = false) {
  const target = normalize(answer);
  const numeric = checksUnits(normalize) && /\p{Nd}/u.test(target);
  // Only the original amount inherits its unit. Authored alternatives keep their own.
  const explicit = numeric && checksAdjacentUnits(normalize) && unitFor(normalize).test(answer);
  const copied = explicit && copiedAmount(field.answer, answer, normalize);
  const source = explicit && !unitFor(normalize).test(field.answer) && (target === normalize(field.answer) || copied) && citation?.();
  const conflict = source ? conflictingUnits(source, answer, normalize, true) : undefined;
  if (conflict) return false;
  return scoringVariants(field, normalize).some(value => {
    if (normalize(value) !== target) return false;
    if (copied && unitFor(normalize).test(field.answer)) return sameNumber(field.answer, answer, normalize);
    if (requireKnownUnit && explicit && conflict === undefined && !unitFor(normalize).test(value)) return false;
    if (!numeric || sameNumber(value, answer, normalize)) return true;
    // An old variant may contradict the source unit beside a blank.
    return !!source && conflictingUnits(source, value, normalize, true) && sameNumber(field.answer, answer, normalize);
  });
}

export function matchesCompletion(field: CitedField, answer: string, text?: string, passage?: string, rule?: string) {
  const normalize = previousCompletions.get(rule ?? '') ?? normalizeCompletion;
  // v16 and earlier allowed symbols on otherwise bare numbers. Keep saved scores and ZIP validation intact.
  const requireKnownUnit = !rule || rule === completionRules.gap || rule === completionRules.completion;
  return matchesAnswer(field, answer, normalize, () => {
    const read = amountReader(normalize);
    const { start, end } = field.evidence;
    if (text) return read(text, start, end);
    if (passage) {
      const marker = '{{' + field.id + '}}', index = passage.indexOf(marker);
      if (index >= 0) return read(passage, index, index + marker.length, field.answer);
    }
  }, requireKnownUnit);
}

export function matchesTableCell(field: AnswerField, answer: string, rule?: string) {
  const normalize = rule === 'table-authored-variants-v1' ? normalizeAnswer
    : rule === 'table-authored-variants-v2' ? tableV2 : normalizeTableAnswer;
  return matchesAnswer(field, answer, normalize);
}

// The source spelling can exceed the word limit even when an equivalent variant fits.
export function gapAnswerText(gap: AnswerField & { maxWords: number }) {
  if (validGapAnswer(gap.answer, gap.maxWords)) return gap.answer;
  const source = normalizeCompletion(gap.answer);
  const fits = (value: string) => validGapAnswer(value, gap.maxWords) && matchesAnswer(gap, value, normalizeCompletion);
  const usable = gap.accepted.filter(fits);
  return usable.find(value => normalizeCompletion(value) === source) ?? (fits(source) ? source : usable[0] ?? gap.answer);
}
