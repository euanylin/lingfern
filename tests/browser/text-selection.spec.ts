import { expect, test, type Locator } from '@playwright/test';
import { openSnapshot } from './workspace';

async function dragText(text: Locator, releaseOnText = true) {
  await text.scrollIntoViewIfNeeded();
  const line = await text.evaluate(async element => {
    await document.fonts.ready;
    const node = element.firstChild!;
    const range = new Range();
    range.setStart(node, 0);
    range.setEnd(node, Math.min(node.textContent!.length, 20));
    return range.getClientRects()[0].toJSON();
  });
  const page = text.page(), y = line.y + line.height / 2;
  await page.mouse.move(line.x + 1, y);
  await page.mouse.down();
  // A joined tone's final stem can advance less than 2px. Drag through its end.
  await page.mouse.move(Math.ceil(line.right), y, { steps: 8 });
  const selection = await page.evaluate(() => getSelection()?.toString());
  if (!releaseOnText) await page.mouse.move(0, 0);
  await page.mouse.up();
  return selection;
}

test.use({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } });

test('settings navigation, progress and field labels stay out of text selections', async ({ page }) => {
  await page.goto('/settings');
  for (const entry of ['.growth-custom', '.settings-start-link', '.settings-assistant-link']) {
    expect(await dragText(page.locator(entry + ' > span').first(), false)).toBe('');
  }
  await page.locator('.growth-custom').click();
  await expect(page.locator('.growth-grid')).toBeVisible();
  expect(await dragText(page.locator('.growth-stage .setting-trigger bdi'), false)).toBe('');
  await page.locator('[data-tab=appearance]').click();
  expect(await dragText(page.locator('.growth-field span').first(), false)).toBe('');
  const color = page.locator('.growth-color > input').first();
  await color.click();
  await color.press('ControlOrMeta+a');
  expect(await color.evaluate((field: HTMLInputElement) => field.value.slice(field.selectionStart!, field.selectionEnd!))).toMatch(/^#[a-f0-9]{6}$/i);
  await page.locator('[data-tab=importTab]').click();
  const json = page.locator('.growth-paste textarea');
  await json.fill('{invalid}');
  await json.press('ControlOrMeta+a');
  expect(await json.evaluate((field: HTMLTextAreaElement) => field.selectionEnd! - field.selectionStart!)).toBe(9);
  await page.locator('.growth-paste .button').click();
  expect(await dragText(page.locator('.growth-exchange .growth-alert'))).toBeTruthy();
});

test('catalogue counts and empty states are UI, quotations and lesson text can still be copied', async ({ page }) => {
  await page.goto('/today');
  expect(await dragText(page.locator('.daily-quote blockquote > span').first())).toBeTruthy();
  await page.evaluate(() => getSelection()?.removeAllRanges());
  expect(await dragText(page.locator('.task-catalogue-list > [role=status]'))).toBe('');
  expect(await dragText(page.locator('.task-row > p[lang]').first())).toBeTruthy();
  await page.goto('/library/history');
  expect(await dragText(page.locator('.lookup-history > p:visible'))).toBe('');
  await page.goto('/settings/assistant');
  expect(await dragText(page.locator('.writing-model-note:visible').first())).toBe('');
});

test('IPA selection preserves symbols and tone letters without activating playback', async ({ page }) => {
  await page.goto('/library/ipa');
  const sound = page.locator('[data-ipa="i"] .ipa-symbol');
  const audio = page.locator('.ipa-page audio');
  await audio.evaluate((el: HTMLAudioElement) => { el.muted = true; });
  await expect(sound).toBeEnabled();
  expect(await dragText(sound.locator(':scope > span'))).toBe('/i/');
  await expect(audio).not.toHaveAttribute('src');
  await expect(page.locator('.ipa-detail')).toHaveCount(0);
  await page.locator('.ipa-view-switch button').last().click();
  await expect(page.locator('.ipa-full-chart')).toBeVisible();
  for (const symbol of ['i', 'tʃ']) {
    expect(await dragText(page.locator(`[data-ipa="${symbol}"] .ipa-symbol > span`))).toBe(symbol);
  }
  for (const tone of ['e᷄ ˧˥', 'e᷅ ˩˧', 'e᷈ ˦˥˦']) {
    expect(await dragText(page.locator(`[data-symbol="${tone}"]`))).toBe(tone);
  }
  await expect(audio).not.toHaveAttribute('src');
  await expect(page.locator('.ipa-detail')).toHaveCount(0);
  await sound.click();
  await expect(page.locator('.ipa-detail')).toBeVisible();
  await expect(audio).toHaveAttribute('src', /sound-01\.mp3$/);
  expect(await dragText(page.locator('[data-symbol="e᷄ ˧˥"]'))).toBe('e᷄ ˧˥');
  await expect(page.locator('.ipa-detail')).toHaveAttribute('data-symbol', 'i');
  await page.locator('.ipa-chart-controls > .setting .setting-trigger').click();
  await expect(page.locator('.ipa-detail')).toHaveCount(0);
});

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
