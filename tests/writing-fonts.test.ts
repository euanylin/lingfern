import { afterEach, expect, it, vi } from 'vitest';
import { detectCommonFonts, distinctWordFonts, wordFontAvailable, wordFontFallback } from '../src/app/writing/commonFonts';

afterEach(() => { vi.unstubAllGlobals(); });

function measureWith(measureText: (this: { font: string }, text: string) => Partial<TextMetrics>,
  fonts: Pick<FontFace, 'family' | 'status'>[] = []) {
  const context = { font: '', measureText, canvas: { ownerDocument: { fonts } } };
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => context }) });
}

it('detects the default serif and same-width glyphs while ignoring browser substitutions', async () => {
  measureWith(function (text) {
    const serif = this.font.endsWith(' serif') || this.font.includes('"Times New Roman"');
    const localized = this.font.includes('"宋体"') && text.includes('汉');
    return { width: serif ? 180 : 220, actualBoundingBoxAscent: localized ? 40 : 38 };
  });
  const found = await detectCommonFonts('zh-Hans', new AbortController().signal);
  expect(found.map(font => font.value)).toEqual(['Times New Roman', '宋体']);
  expect(found[1].aliases).toContain('SimSun');
});

it('does not suggest unverified names when measurements are unavailable or unreliable', async () => {
  const { signal } = new AbortController();
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => null }) });
  expect(await detectCommonFonts('en', signal)).toEqual([]);
  measureWith(() => { throw new Error('Canvas disabled'); });
  expect(await detectCommonFonts('en', signal)).toEqual([]);
  measureWith(() => ({ width: 0 }));
  expect(await detectCommonFonts('en', signal)).toEqual([]);
  let noise = 0;
  measureWith(() => ({ width: ++noise }));
  expect(await detectCommonFonts('en', signal)).toEqual([]);
});

it('checks Word aliases in both directions without treating a similar typeface as the same family', () => {
  measureWith(function (text) {
    const found = text.includes('汉') && /"(宋体|Microsoft YaHei)"/.test(this.font);
    return { width: text.length * 12, actualBoundingBoxAscent: found ? 47 : 45 };
  });
  const available = wordFontAvailable(document.createElement('canvas').getContext('2d'));
  expect(available('SimSun')).toBe(true);
  expect(available('微软雅黑')).toBe(true);
  expect(available('Songti SC')).toBe(false);
  expect(available('MissingFace')).toBe(false);
  expect(wordFontFallback('微软雅黑', 'serif')).toMatch(/^"Microsoft YaHei", .*serif$/);
  expect(distinctWordFonts(['宋体', 'SimSun', 'Songti SC', '宋体-简'])).toEqual(['宋体', 'Songti SC']);
});

it('recognizes the default mobile Han face even when all generic families use it', async () => {
  measureWith(function (text) {
    const alternate = this.font.includes('"Songti SC"') && !this.font.startsWith('48px "PingFang SC",');
    return { width: text.length * 48, actualBoundingBoxAscent: alternate && text === '汉字繁體' ? 43 : 42 };
  });
  const available = wordFontAvailable(document.createElement('canvas').getContext('2d'));
  expect(available('苹方-简')).toBe(true);
  expect(available('MissingMobileFont')).toBe(false);
  const found = await detectCommonFonts('zh-Hans', new AbortController().signal);
  expect(found.map(font => font.value)).toEqual(['PingFang SC', 'Songti SC']);
});

it('recognizes loaded subsets outside the probe text while rejecting unloaded fonts', async () => {
  measureWith(text => ({ width: text.length * 12 }), [
    { family: '"Mobile Subset"', status: 'loaded' },
    { family: 'Microsoft YaHei', status: 'loaded' },
    { family: 'Not Loaded', status: 'unloaded' },
    { family: 'Broken Face', status: 'error' },
  ]);
  const available = wordFontAvailable(document.createElement('canvas').getContext('2d'));
  expect(available('mobile subset')).toBe(true);
  expect(available('微软雅黑')).toBe(true);
  expect(available('Not Loaded')).toBe(false);
  expect(available('Broken Face')).toBe(false);
  expect(available('Missing Face')).toBe(false);
  const found = await detectCommonFonts('zh-Hans', new AbortController().signal);
  expect(found.map(font => font.value)).toEqual(['Microsoft YaHei']);
});

it('does not claim document fonts are missing when measurements are blocked or noisy', () => {
  expect(wordFontAvailable(null)('Example')).toBe(true);
  let width = 0;
  for (const measure of [() => ({ width: 0 }), () => ({ width: 100 }), () => { throw new Error('Disabled'); }, () => ({ width: ++width })]) {
    measureWith(measure);
    expect(wordFontAvailable(document.createElement('canvas').getContext('2d'))('Example')).toBe(true);
  }
});
