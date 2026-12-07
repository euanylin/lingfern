import { expect, type Page } from '@playwright/test';

export async function openWritingPanels(page: Page, ...names: ('documents' | 'assistant')[]) {
  await page.locator('#root .writing-layout:not([data-view-pending]) .writing-editor-toolbar').waitFor();
  for (const name of names) {
    const panel = page.locator('#writing-' + name);
    if (!await panel.isVisible()) await page.locator('.writing-editor-toolbar [aria-controls="writing-' + name + '"]').click();
    await expect(panel).toBeVisible();
  }
}
