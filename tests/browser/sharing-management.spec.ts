import { expect, test } from '@playwright/test';
import { selectPicker } from './picker';
import { languagePacks } from '../../src/locales';

const clientId = '7c57514e-a61f-4f0b-9e97-12d33535cb89', shareId = 'c1bbacdd-0775-44a4-a744-74943d92349c';

test('same-name permissions and repeated share titles identify the exact revocation target', async ({ page }) => {
  const connections = [clientId, '8c57514e-a61f-4f0b-9e97-12d33535cb89'].map((id, index) => ({
    id, name: 'Synthetic assistant', createdAt: Date.UTC(2025 + index, 1, 1) / 1000, expiresAt: 2147483647,
    contextsRead: 1, materialsRead: 1,
  }));
  const shares = [shareId, 'd1bbacdd-0775-44a4-a744-74943d92349c'].map((id, index) => ({
    id, title: 'Practice', profileId: 'demo', connectionId: connections[index].id,
    createdAt: Date.UTC(2026, 2, 1) / 1000, expiresAt: 2147483647,
  }));
  const deleted: string[] = [], prompts: string[] = [];
  await page.route('**/api/session', route => route.fulfill({ json: {
    account: { id: 1234, login: 'synthetic' }, csrfToken: 'c'.repeat(43), syncAvailable: false,
  } }));
  await page.route('**/api/ai/**', route => {
    const path = new URL(route.request().url()).pathname;
    if (route.request().method() === 'DELETE') {
      deleted.push(path);
      return route.fulfill({ json: { revoked: true } });
    }
    return route.fulfill({ json: path.endsWith('connections')
      ? { connections: connections.filter(row => !deleted.includes(`/api/ai/connections/${row.id}`)) }
      : { shares: shares.filter(row => !deleted.includes(`/api/ai/shares/${row.id}`)) } });
  });
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto('/settings');
  const panel = page.locator('.sharing-management');
  await panel.locator('summary').click();
  const rows = panel.locator('article').filter({ has: page.getByRole('heading', { name: /^Practice/ }) });
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText(/Synthetic assistant.*2025/);
  await expect(rows.last()).toContainText(/Synthetic assistant.*2026/);
  const revoke = rows.getByRole('button');
  const names = await revoke.evaluateAll(buttons => buttons.map(button => button.getAttribute('aria-label')));
  expect(new Set(names).size).toBe(2);
  await expect(panel).not.toContainText(clientId);
  await expect(panel).not.toContainText(shareId);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  page.on('dialog', dialog => {
    prompts.push(dialog.message());
    return prompts.length === 1 ? dialog.dismiss() : dialog.accept();
  });
  await revoke.first().click();
  expect(deleted).toEqual([]);
  await revoke.last().click();
  await expect(rows).toHaveCount(1);
  expect(prompts[0]).not.toBe(prompts[1]);
  expect(deleted).toEqual([`/api/ai/shares/${shares[1].id}`]);
  await panel.getByRole('button', { name: /撤销客户端权限.*Synthetic assistant.*2026/ }).click();
  await expect(panel.getByRole('status')).toHaveCount(0);
  await expect.poll(() => deleted).toEqual([`/api/ai/shares/${shares[1].id}`, `/api/ai/connections/${connections[1].id}`]);
  expect(prompts[2]).toMatch(/Synthetic assistant.*2026/);
});

test('a late permissions response expands from the summary without an intermediate loading card', async ({ page }) => {
  const gate = Promise.withResolvers<void>();
  let reads = 0;
  await page.route('**/api/session', route => route.fulfill({ json: { account: { id: 1234, login: 'synthetic' }, csrfToken: 'c'.repeat(43), syncAvailable: false } }));
  await page.route('**/api/ai/connections', async route => {
    reads++;
    await gate.promise;
    await route.fulfill({ json: { connections: [] } });
  });
  await page.route('**/api/ai/shares', route => route.fulfill({ json: { shares: [] } }));
  await page.goto('/settings');
  const card = page.locator('.sharing-management');
  const initial = await card.evaluate(element => element.getBoundingClientRect().height);
  try {
    await card.locator('summary').click();
    await expect(card.locator('[aria-busy=true]')).toHaveCount(1);
    const refresh = card.locator('.sharing-refresh');
    await expect(refresh).toBeEnabled();
    await expect(refresh).toHaveAttribute('aria-busy', 'false');
    await refresh.click();
    await expect(refresh).toHaveAttribute('aria-busy', 'true');
    await expect(refresh).toBeDisabled();
    await expect(card).not.toHaveAttribute('data-expanded');
    expect(await card.evaluate(element => element.getBoundingClientRect().height)).toBeCloseTo(initial, 0);
  } finally { gate.resolve(); }
  await expect(card.locator('h3')).toHaveCount(2);
  await expect(card.locator('.sharing-refresh')).toBeEnabled();
  expect(reads).toBe(1);
  await expect(card).not.toHaveAttribute('data-expanded');
  expect(await card.evaluate(element => element.getBoundingClientRect().height)).toBeGreaterThan(initial);
});

test('sharing management is explicit, retains native confirmation, and fences account changes', async ({ page }) => {
  let account = 1234, reads = 0;
  const deleted: string[] = [];
  await page.route('**/api/session', route => route.fulfill({ json: { account: { id: account, login: 'synthetic-learner' }, csrfToken: 'c'.repeat(43), syncAvailable: false } }));
  await page.route('**/api/ai/**', route => {
    const path = new URL(route.request().url()).pathname;
    if (route.request().method() === 'DELETE') {
      expect(route.request().headers()['x-csrf-token']).toBe('c'.repeat(43));
      deleted.push(path); return route.fulfill({ json: { revoked: true } });
    }
    reads++;
    return route.fulfill({ json: path.endsWith('connections') ? { connections: deleted.includes(`/api/ai/connections/${clientId}`) ? [] : [{ id: clientId, name: 'Synthetic material client', createdAt: 100, expiresAt: 2147483647, contextsRead: 0, materialsRead: 1 }] } : { shares: deleted.includes(`/api/ai/shares/${shareId}`) ? [] : [{ id: shareId, profileId: 'synthetic-profile', connectionId: clientId, title: 'Synthetic selected context', createdAt: 100, expiresAt: 2147483647 }] } });
  });
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/settings');
  const management = page.locator('.sharing-management');
  await expect(management).toBeVisible();
  expect(reads).toBe(0);
  await management.locator('summary').click();

  await expect(management.getByRole('heading', { name: 'Synthetic material client' })).toBeVisible();
  await expect(management).toContainText(languagePacks['zh-Hans'].sharingManagement.material);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'output/playwright/sharing-management-320-light-zh-Hans.png' });
  page.once('dialog', dialog => dialog.dismiss());
  await management.getByRole('button', { name: '撤销分享: Synthetic selected context', exact: true }).click();
  expect(deleted).toEqual([]);
  page.once('dialog', dialog => dialog.accept());
  await management.getByRole('button', { name: '撤销分享: Synthetic selected context', exact: true }).click();
  await expect(management.getByRole('heading', { name: 'Synthetic selected context' })).toHaveCount(0);
  expect(deleted).toEqual([`/api/ai/shares/${shareId}`]);
  await expect(page.locator('.service-toast')).toHaveText('已撤销 Synthetic selected context 的访问');
  await expect(management.getByRole('button', { name: '撤销客户端权限: Synthetic material client' })).toBeFocused();
  await expect(page.locator('.service-toast')).toBeHidden({ timeout: 4500 });
  account = 5678;
  page.once('dialog', dialog => dialog.accept());
  await management.getByRole('button', { name: '撤销客户端权限: Synthetic material client' }).click();
  await expect(management).toContainText('网站账户已变化');
  expect(deleted).toHaveLength(1);
  account = 1234;
  await management.getByRole('button', { name: '刷新权限列表' }).click();
  await expect(management.getByRole('heading', { name: 'Synthetic material client' })).toBeVisible();
  page.once('dialog', dialog => dialog.accept());
  await management.getByRole('button', { name: '撤销客户端权限: Synthetic material client' }).click();
  await expect(management.getByRole('heading', { name: 'Synthetic material client' })).toHaveCount(0);
  expect(deleted).toHaveLength(2);
  await expect(management.locator('summary')).toBeFocused();
  for (const [label, locale, title] of [['语言', 'en', 'Sharing and client permissions'], ['Language', 'zh-Hant', '分享與用戶端權限'], ['語言', 'zh-Hans', '分享与客户端权限']]) {
    await selectPicker(page, label, locale);
    await expect(management.locator('summary')).toHaveText(title);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test('sharing refresh and its disclosure keep separate targets while errors follow the interface language', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 560 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/api/session', route => route.fulfill({ json: { account: { id: 1234, login: 'synthetic' }, csrfToken: 'c'.repeat(43), syncAvailable: false } }));
  let requests = 0;
  await page.route('**/api/ai/**', route => { requests++; return route.fulfill({ status: 503, json: { error: 'SHARING_NOT_CONFIGURED' } }); });
  await page.goto('/settings');
  const panel = page.locator('.sharing-management');
  const summary = panel.locator('summary');
  await summary.press('Enter');
  for (const [label, locale] of [['语言', 'fr'], ['Langue', 'ar']] as const) {
    await selectPicker(page, label, locale);
    await expect(panel.getByRole('status')).toHaveText(languagePacks[locale].sharingManagement.unavailable);
    const refresh = panel.locator('.sharing-refresh');
    const a = (await summary.boundingBox())!, b = (await refresh.boundingBox())!;
    expect(locale === 'ar' ? b.x + b.width <= a.x : a.x + a.width <= b.x).toBe(true);
    await summary.focus();
    await page.keyboard.press('Tab');
    await expect(refresh).toBeFocused();
  }
  expect(requests).toBe(1);
});
