import { expect, type Page } from '@playwright/test';
import { treePdf } from '../../src/shared/tree-render';

export function writingFixturePdf(label: string) {
  return Buffer.from(treePdf({ width: 400, height: 80, edges: [],
    nodes: [{ id: 'fixture', label, x: 20, y: 20, width: 360, height: 40 }],
  }, [null]));
}

export async function openWritingPanels(page: Page, ...names: ('documents' | 'assistant')[]) {
  await page.locator('#root .writing-layout:not([data-view-pending]) .writing-editor-toolbar').waitFor();
  for (const name of names) {
    const panel = page.locator('#writing-' + name);
    if (!await panel.isVisible()) await page.locator('.writing-editor-toolbar [aria-controls="writing-' + name + '"]').click();
    await expect(panel).toBeVisible();
  }
}
