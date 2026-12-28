// Normalize only unambiguous auxiliary spellings; saved/displayed tokens keep their surface form.
const spellings = new Map([["'m", 'am'], ["'re", 'are'], ["'ve", 'have'], ["'ll", 'will']]);
const negativeStems = new Map([['ca', 'can'], ['wo', 'will'], ['sha', 'shall']]);

export function auxiliaryKey(word: string, negated = false) {
  const key = word.toLowerCase().replaceAll('’', "'");
  return spellings.get(key) ?? (negated ? negativeStems.get(key) : undefined) ?? key;
}

export const auxiliaryTags = new Map([
  ['am', 'VBP'], ['are', 'VBP'], ['were', 'VBD'], ['was', 'VBD'], ['is', 'VBZ'], ["'s", 'VBZ'],
  ['be', 'VB'], ['been', 'VBN'], ['being', 'VBG'], ['has', 'VBZ'], ['having', 'VBG'],
  ['does', 'VBZ'], ['did', 'VBD'], ['done', 'VBN'], ['doing', 'VBG'],
  ['will', 'MD'],
]);
