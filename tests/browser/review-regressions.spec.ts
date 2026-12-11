import { expect, test, type Page } from '@playwright/test';
import type { ApiSettings } from '../../src/shared/apiSettings';

test.use({ locale: 'en-GB', serviceWorkers: 'block', viewport: { width: 1440, height: 900 } });
test.beforeEach(async ({ page }) => {
  await page.route('**/api/session', route => route.fulfill({ status: 503, json: { error: 'AUTH_NOT_CONFIGURED' } }));
});

test('stopping a Writing generation does not submit the next draft', async ({ page }) => {
  await page.goto('/writing');
  await expect(page.locator('.writing-layout:not([data-view-pending]) .writing-editor-toolbar')).toBeVisible();
  await page.evaluate(async () => {
    const { saveAiKey } = await import('/src/data/aiVault.ts' as string);
    const { writeApiSettings } = await import('/src/data/apiSettings.ts' as string);
    const { writingModelIdentity } = await import('/src/shared/writingAi.ts' as string);
    const { saveWriting } = await import('/src/data/writing.ts' as string);
    const id = crypto.randomUUID();
    await saveAiKey('local-guest', { id, provider: 'openai', label: 'Synthetic', key: 'synthetic-test-key' });
    const model = { provider: 'openai', model: 'synthetic-model', credentialId: id };
    await writeApiSettings('local-guest', (prior: ApiSettings) => ({ ...prior, models: [model], defaultModel: writingModelIdentity(model) }));
    await saveWriting('local-guest', crypto.randomUUID(), undefined, { title: 'Regression document', markdown: 'Synthetic text.', folder: '', deleted: false });
    document.addEventListener('submit', event => {
      if (event.target instanceof HTMLFormElement && event.target.matches('.writing-chat-compose')) {
        const form = event.target;
        form.dataset.submissions = String(Number(form.dataset.submissions ?? '0') + 1);
      }
    }, true);
  });
  await page.locator('.writing-editor-toolbar [aria-controls="writing-assistant"]').click();
  const assistant = page.locator('#writing-assistant');
  const form = assistant.locator('.writing-chat-compose');
  const field = form.locator('textarea');
  await expect(form).toContainText('synthetic-model');

  let finish!: () => void;
  const held = new Promise<void>(resolve => { finish = resolve; });
  const requests: string[] = [];
  await page.route('**/api/writing/generate', async route => {
    const data = route.request().postDataJSON();
    requests.push(JSON.parse(data.messages.at(-1).content).instruction);
    await held;
    await route.fulfill({ contentType: 'text/event-stream', body: 'data: [DONE]\n\n' }).catch(() => {});
  });
  try {
    await field.fill('First request');
    await form.getByRole('button', { name: 'Send to provider', exact: true }).click();
    await expect.poll(() => requests).toEqual(['First request']);
    await field.fill('Keep this unfinished draft');
    await form.getByRole('button', { name: 'Stop', exact: true }).click();
    await expect(form.getByRole('button', { name: 'Send to provider', exact: true })).toBeVisible();
    await expect(field).toHaveValue('Keep this unfinished draft');
    await expect(form).toHaveAttribute('data-submissions', '1');
    expect(requests).toEqual(['First request']);
  } finally { finish(); }
});

async function savedTreeSource(page: Page) {
  return page.evaluate(async () => {
    const { settings } = await import('/src/data/db.ts' as string);
    const profile = await settings.get('activeProfile');
    const saved = await settings.get(`profile:${profile?.value}:treeDraft`);
    return saved ? JSON.parse(saved.value).source as string : undefined;
  });
}

test('failed tree draft is retained on canceled navigation and can be saved again', async ({ page }) => {
  await page.goto('/library');
  await page.locator('a[href="/library/trees"]').click();
  const source = page.locator('#tree-source');
  await expect(source).toBeEnabled();
  await source.fill('Saved example tree');
  await expect.poll(() => savedTreeSource(page)).toBe('Saved example tree');

  await page.evaluate(async () => {
    const { settings } = await import('/src/data/db.ts' as string);
    const block = (_changes: unknown, key: unknown) => {
      if (typeof key === 'string' && key.endsWith(':treeDraft')) throw new DOMException('Synthetic write failure', 'QuotaExceededError');
    };
    settings.hook('updating', block);
    window.addEventListener('test-tree-storage-resume', () => settings.hook('updating').unsubscribe(block), { once: true });
  });
  await source.fill('Unsaved tree that must stay');
  const failed = page.locator('.tree-page [role=alert]').filter({ has: page.getByRole('button', { name: 'Retry', exact: true }) });
  await expect(failed).toBeVisible();
  const dismissed: string[] = [];
  page.on('dialog', async dialog => { dismissed.push(dialog.type()); await dialog.dismiss(); });

  await page.locator('a[href="/today"]').first().click();
  await expect(page).toHaveURL(/\/library\/trees$/);
  await expect(source).toHaveValue('Unsaved tree that must stay');
  await page.evaluate(() => history.back());
  await expect.poll(() => dismissed).toEqual(['confirm', 'confirm']);
  await expect(page).toHaveURL(/\/library\/trees$/);
  await expect(source).toHaveValue('Unsaved tree that must stay');

  // A profile selection in another tab also remounts this editor.
  await page.evaluate(async () => {
    const { settings, profiles } = await import('/src/data/db.ts' as string);
    await profiles.add({ id: 'another-profile', name: 'Another profile', createdAt: new Date().toISOString() });
    await settings.put({ key: 'activeProfile', value: 'another-profile' });
  });
  await expect.poll(() => dismissed).toEqual(['confirm', 'confirm', 'confirm']);
  await expect(source).toHaveValue('Unsaved tree that must stay');
  await page.evaluate(async () => {
    const { settings } = await import('/src/data/db.ts' as string);
    await settings.put({ key: 'activeProfile', value: 'local-guest' });
  });

  await page.evaluate(() => window.dispatchEvent(new Event('test-tree-storage-resume')));
  await failed.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(failed).toHaveCount(0);
  await expect.poll(() => savedTreeSource(page)).toBe('Unsaved tree that must stay');
  await page.locator('a[href="/today"]').first().click();
  await expect(page).toHaveURL(/\/today$/);
  expect(dismissed).toEqual(['confirm', 'confirm', 'confirm']);
  await page.goto('/library/trees');
  await expect(source).toHaveValue('Unsaved tree that must stay');
});
