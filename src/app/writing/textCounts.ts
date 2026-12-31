type Counts = { words: number; characters: number };

// Newlines break both words and grapheme clusters. Keep only the current
// document's lines so editing one paragraph doesn't re-segment the others.
export function createTextCounter(locale: string) {
  const word = new Intl.Segmenter(locale, { granularity: 'word' });
  const grapheme = new Intl.Segmenter(locale, { granularity: 'grapheme' });
  let previous = new Map<string, Counts>();
  function count(line: string) {
    let words = 0;
    for (const item of word.segment(line)) if (item.isWordLike) words++;
    // These Latin, Han and punctuation ranges cannot join adjacent graphemes.
    // Keep combining marks, joiners and other scripts on the full segmenter.
    if (/^[\x20-\u024f\u2010-\u2027\u3000-\u301f\u3400-\u9fff\uff01-\uff60]+$/u.test(line)) return { words, characters: line.length };
    const segments = grapheme.segment(line)[Symbol.iterator]();
    let characters = 0;
    while (!segments.next().done) characters++;
    return { words, characters };
  }
  return (text: string) => {
    const next = new Map<string, Counts>();
    let words = 0, characters = 0;
    for (const line of text.split('\n')) {
      if (!line) continue;
      const counts = previous.get(line) ?? next.get(line) ?? count(line);
      next.set(line, counts);
      words += counts.words;
      characters += counts.characters;
    }
    previous = next;
    return { words, characters };
  };
}
