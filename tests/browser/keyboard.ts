import type { Page } from '@playwright/test';

// WebKit on macOS uses Option-Tab to include buttons and sliders.
export function tabKey(browser: string | undefined) {
  return browser === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
}

export async function holdEnter(page: Page, afterPress?: () => Promise<void>) {
  await page.keyboard.down('Enter');
  try {
    if (afterPress) await afterPress();
    await page.keyboard.down('Enter');
  } finally { await page.keyboard.up('Enter'); }
}
