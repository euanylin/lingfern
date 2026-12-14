import { afterEach, expect, it, vi } from 'vitest';
import { detectCommonFonts } from '../src/app/writing/commonFonts';

afterEach(() => { vi.unstubAllGlobals(); });

function measureWith(measureText: (this: { font: string }, text: string) => Partial<TextMetrics>) {
  const context = { font: '', measureText };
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
