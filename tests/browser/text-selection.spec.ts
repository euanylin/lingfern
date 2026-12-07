import { expect, test, type Locator } from '@playwright/test';
import { openSnapshot } from './workspace';

async function dragText(text: Locator, releaseOnText = true) {
  await text.scrollIntoViewIfNeeded();
  const line = await text.evaluate(element => {
    const node = element.firstChild!;
    const range = new Range();
    range.setStart(node, 0);
    range.setEnd(node, Math.min(node.textContent!.length, 20));
    return range.getClientRects()[0].toJSON();
  });
  const page = text.page(), y = line.y + line.height / 2;
  await page.mouse.move(line.x + 1, y);
  await page.mouse.down();
  await page.mouse.move(line.right - 1, y, { steps: 8 });
  const selection = await page.evaluate(() => getSelection()?.toString());
  if (!releaseOnText) await page.mouse.move(0, 0);
  await page.mouse.up();
  return selection;
}

test.use({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } });

test('dragging usage text leaves its disclosure unchanged', async ({ page }) => {
  await page.goto('/library/grammar');
  const entry = page.locator('.grammar-results > details').first();
  const summary = entry.locator('summary');
  expect(await dragText(summary.locator('strong'))).toBeTruthy();
  await expect(entry).toHaveJSProperty('open', false);
  await summary.press('Enter');
  await expect(entry).toHaveJSProperty('open', true);
  expect(await dragText(summary.locator('small'))).toBeTruthy();
  await expect(entry).toHaveJSProperty('open', true);
  await summary.click();
  await expect(entry).toHaveJSProperty('open', false);
});

test('dragging the introduction quote selects text on the current card', async ({ page }) => {
  await page.goto('/introduction');
  const card = page.locator('.welcome-card').first();
  const quote = card.locator('blockquote > span');
  await expect(quote).toBeVisible();
  expect(await dragText(quote)).toBeTruthy();
  await expect(card).toHaveAttribute('data-current', 'true');
  expect(await page.evaluate(() => getSelection()?.toString())).toBeTruthy();
});

test('the narrow sheet preview acts as a button and its full prompt remains selectable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openSnapshot(page, 'a2-reading');
  const panel = page.locator('.question-panel');
  const toggle = panel.locator('.question-sheet-toggle');
  expect(await dragText(toggle.locator('.question-sheet-preview'), false)).toBe('');
  await expect(panel).toHaveAttribute('data-open', 'false');
  await toggle.press('Enter');
  await expect(panel).toHaveAttribute('data-open', 'true');
  const prompt = panel.locator('.workspace-question[data-selected=true] h2');
  expect(await dragText(prompt)).toBeTruthy();
});
