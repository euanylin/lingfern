import { expect, type Page } from '@playwright/test';
import { treePdf } from '../../src/shared/tree-render';
export { replaceWritingText } from './writing-input';

export function writingFixturePdf(label: string) {
  return Buffer.from(treePdf({ width: 400, height: 80, edges: [],
    nodes: [{ id: 'fixture', label, x: 20, y: 20, width: 360, height: 40 }],
  }));
}

export async function longWritingFixturePdf(page: Page, filler = '') {
  const pages = Array.from({ length: 250 }, (_, i) => '<div>Page ' + (i + 1) + '.' + filler + '</div>');
  await page.setContent('<style>div { font: 8px/10px monospace; break-after: page }</style>' + pages.join('') + '<p>PDF attachment text on page 251.</p>');
  const pdf = await page.pdf();
  // Whitespace before startxref keeps all object offsets valid without a large binary fixture.
  const trailer = pdf.lastIndexOf('startxref');
  return Buffer.concat([pdf.subarray(0, trailer), Buffer.alloc(24_000_000, 32), pdf.subarray(trailer)]);
}

export async function openWritingPanels(page: Page, ...names: ('documents' | 'assistant')[]) {
  await page.locator('#root .writing-layout:not([data-view-pending]) .writing-editor-toolbar').waitFor();
  for (const name of names) {
    // A closing rail can still be painted after its controls become inert.
    const panel = page.locator('#writing-' + name + ':not([inert])');
    // A restored rail may already be opening in another tab's saved layout.
    const trigger = page.locator('.writing-editor-toolbar [aria-controls="writing-' + name + '"]');
    await expect(trigger.and(page.locator('[aria-busy=true]'))).toHaveCount(0);
    if (!await panel.isVisible()) await trigger.click();
    await expect(panel).toBeVisible();
  }
}
