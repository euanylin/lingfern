import { expect, it } from 'vitest';
import { createTextCounter } from '../src/app/writing/textCounts';
import { localeSchema } from '../src/shared/locale';

it('keeps whole-document word and grapheme counts after line edits, moves and undo', () => {
  const first = '中文 mixed-script 👩🏽‍💻 e\u0301';
  const second = 'الكتابة हिन्दी ภาษาไทย 🇮🇩';
  for (const locale of localeSchema.options) {
    const count = createTextCounter(locale);
    const word = new Intl.Segmenter(locale, { granularity: 'word' });
    const grapheme = new Intl.Segmenter(locale, { granularity: 'grapheme' });
    for (const text of ['', 'Álvaro — café。中文漢字！', '声调\u302e e\u0301', first, [first, '', second, first].join('\n'), second + '\r\n' + first, first, '']) {
      expect(count(text)).toEqual({
        words: [...word.segment(text)].filter(item => item.isWordLike).length,
        characters: [...grapheme.segment(text)].filter(item => item.segment !== '\n').length,
      });
    }
  }
});
