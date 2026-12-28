// Bound effort by chosen starting point without claiming source difficulty or ability.
export const startingBounds = {
  A1: { words: [120, 120, 160], seconds: [8, 8, 12] },
  A2: { words: [120, 160, 220], seconds: [12, 20, 25] },
  B1: { words: [160, 220, 300], seconds: [20, 35, 60] },
  B2: { words: [220, 300, 500], seconds: [25, 60, 91] },
  C1: { words: [500, 900, 1200], seconds: [35, 75, 91] },
  C2: { words: [700, 1200, 1800], seconds: [60, 91, 91] },
} as const;

export function canExtendListening(point: string | undefined, seconds: number): point is 'B2' | 'C1' | 'C2' {
  return point === 'C1' ? seconds >= 75 : (point === 'B2' || point === 'C2') && seconds >= 91;
}

export function selectableReading(record: import('./corpusSchema').Corpus['records'][number], maxWords: number, point: keyof typeof startingBounds) {
  const beginner = point === 'A1' || point === 'A2';
  return record.passages.some(passage => !passage.quoteProvenance && passage.wordCount <= maxWords
    && (beginner ? passage.startingPoints?.includes(point) : !passage.startingPoints)
    && (point !== 'C1' && point !== 'C2' || passage.wordCount >= 120));
}
