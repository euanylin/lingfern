import { expect, type Locator, type Page } from '@playwright/test';
import { treePdf } from '../../src/shared/tree-render';
export { replaceWritingText } from './writing-input';

export async function pickCatalogModel(assistant: Locator, name = 'synthetic-model') {
  const literal = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  await assistant.getByRole('checkbox', { name: new RegExp(`^${literal}(?:$|\\s)`) }).check();
  await assistant.getByRole('button', { name: '添加所选模型', exact: true }).click();
  await assistant.locator('.writing-saved-model').filter({ hasText: name }).click();
  await expect(assistant.getByRole('button', { name: '选择模型: ' + name })).toBeEnabled();
}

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

export async function failNextDocumentWrite(page: Page) {
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'writingDocuments') {
        IDBObjectStore.prototype.put = put;
        throw new DOMException('Synthetic storage failure', 'QuotaExceededError');
      }
      return put.apply(this, args);
    };
  });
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

export async function dropOn(page: Page, selector: string, files: { name: string; type: string; text?: string; png?: boolean }[]) {
  return page.evaluate(async ({ selector, files }) => {
    const data = new DataTransfer();
    for (const spec of files) {
      if (spec.png) {
        const canvas = document.createElement('canvas');
        canvas.width = 24;
        canvas.height = 24;
        const context = canvas.getContext('2d');
        context!.fillStyle = '#3a7';
        context!.fillRect(0, 0, 24, 24);
        const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
        data.items.add(new File([blob!], spec.name, { type: spec.type }));
      } else {
        data.items.add(new File([spec.text ?? ''], spec.name, { type: spec.type }));
      }
    }
    const target = document.querySelector(selector)!;
    const { x, y, width, height } = target.getBoundingClientRect();
    for (const type of ['dragenter', 'dragover', 'drop']) {
      target.dispatchEvent(new DragEvent(type, { clientX: x + width / 2, clientY: y + Math.min(height / 2, 100), bubbles: true, cancelable: true, dataTransfer: data }));
    }
    return data.items.length;
  }, { selector, files });
}
