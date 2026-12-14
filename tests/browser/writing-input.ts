import { expect, type Page } from '@playwright/test';

export const wordEditor = (page: Page) => page.locator('#root .docx-pages');

// The paginated editor owns its selection and listens for input events.
export async function replaceWritingText(page: Page, value: string, save = true) {
  const editor = wordEditor(page);
  await editor.locator('.docx-page').first().click({ position: { x: 90, y: 90 } });
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.insertText(value);
  await expect(editor).toContainText(value);
  if (save) await page.keyboard.press('ControlOrMeta+s');
}
