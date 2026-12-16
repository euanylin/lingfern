// Word's named sizes are shared by the toolbar and assistant proposals.
export const chineseSizes = [
  ['初号', 42], ['小初', 36], ['一号', 26], ['小一', 24], ['二号', 22], ['小二', 18],
  ['三号', 16], ['小三', 15], ['四号', 14], ['小四', 12], ['五号', 10.5], ['小五', 9],
  ['六号', 7.5], ['小六', 6.5], ['七号', 5.5], ['八号', 5],
] as const;

export function wordSizePoints(value: unknown) {
  if (typeof value !== 'string') return value;
  const text = value.normalize('NFKC').trim().replaceAll('號','号').replace(/字号$/, '').trim();
  const named = chineseSizes.find(([name]) => text === name || name.startsWith('小') && text === name + '号');
  if (named) return named[1];
  const match = /^(\d+(?:[.,]\d+)?)\s*(?:pt|磅|點|点)?$/i.exec(text);
  return match ? Number(match[1].replace(',', '.')) : value;
}
