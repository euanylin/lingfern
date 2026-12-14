import { expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { OfflineInstall } from '../src/app/OfflineInstall';

it('renders the existing recording downloads from a ready catalogue outside fixture mode', () => {
  expect(import.meta.env.MODE).not.toBe('test-fixtures');
  const names = {
    'zh-Hans': ['A1 单词与对话录音', 'A2 听力录音', 'B1 听力录音', 'C2 听力录音'],
    'zh-Hant': ['A1 單字與對話錄音', 'A2 聽力錄音', 'B1 聽力錄音', 'C2 聽力錄音'],
    en: ['A1 word and dialogue recordings', 'A2 listening audio', 'B1 listening audio', 'C2 listening audio'],
  };
  for (const locale of ['zh-Hans', 'zh-Hant', 'en'] as const) {
    const html = renderToStaticMarkup(createElement(OfflineInstall, { profileId: 'isolated-install-test', locale, online: true, initialInstalled: new Set<string>(), onReady: () => undefined }));
    expect(html).toContain('aria-busy="false"');
    for (const name of names[locale]) expect(html).toContain(`aria-label="${name}"`);
  }
});
