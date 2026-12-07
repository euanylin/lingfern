import { openSnapshot, completeWorkspace } from './workspace';
import { expect, test } from '@playwright/test';
import { selectPicker } from './picker';

test('optional identity reports real unavailable configuration without redirecting learning', async ({ page }) => {
  await page.goto('/settings');
  await expect(page.locator('.github-identity')).toContainText('GitHub 登录尚未配置');
  await expect(page.getByRole('link', { name: '连接 GitHub', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: '连接 GitHub', exact: true })).toHaveCount(0);
  await expect(page.locator('.github-identity').getByRole('button', { name: '重试', exact: true })).toHaveCount(0);
  await page.goto('/today');
  await expect(page.getByRole('heading', { name: '今日', exact: true })).toBeVisible();
});

test('identity summary and disconnect use the current session and never upload a profile', async ({ page }) => {
  // Simulate identity UI only; test real GitHub authorization separately.
  let signedIn = true;
  await page.route('**/api/session', route => route.fulfill({ json: { account: signedIn ? { id: 1234, login: 'test-learner' } : null, ...(signedIn ? { csrfToken: 'c'.repeat(43) } : {}), syncAvailable: false } }));
  await page.route('**/api/auth/disconnect', async route => {
    expect(route.request().method()).toBe('POST');
    expect(route.request().headers()['x-csrf-token']).toBe('c'.repeat(43));
    expect(route.request().postDataJSON()).toEqual({ confirm: true });
    signedIn = false;
    await route.fulfill({ json: { disconnected: true, providerRevoked: true } });
  });
  await page.goto('/settings');
  await expect(page.locator('.github-identity')).toContainText('test-learner');
  await expect(page.locator('.github-session-actions button')).toHaveCount(1);
  await expect(page.getByRole('button', { name: '退出本设备的网站会话', exact: true })).toHaveCount(0);
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: '断开 GitHub 身份', exact: true }).click();
  await expect(page.getByRole('link', { name: '连接 GitHub', exact: true })).toBeVisible();
  await expect(page.locator('.github-identity')).not.toContainText('test-learner');
  await expect(page.locator('.github-identity .repository-steps')).toHaveCount(0);
});

test('disconnect confirmation can cancel and reports upstream revocation failure without clearing local records', async ({ page }) => {
  await page.route('**/api/session', route => route.fulfill({ json: { account: { id: 1234, login: 'test-learner' }, csrfToken: 'c'.repeat(43), syncAvailable: false } }));
  let requests = 0;
  await page.route('**/api/auth/disconnect', async route => {
    requests++;
    expect(route.request().method()).toBe('POST');
    expect(route.request().headers()['x-csrf-token']).toBe('c'.repeat(43));
    expect(route.request().postDataJSON()).toEqual({ confirm: true });
    await route.fulfill({ json: { disconnected: true, providerRevoked: false } });
  });
  const { lesson } = await openSnapshot(page, 'a1-reading', true);
  await completeWorkspace(page, lesson);
  await page.goto('/settings');
  page.once('dialog', dialog => dialog.dismiss());
  await page.getByRole('button', { name: '断开 GitHub 身份', exact: true }).click();
  expect(requests).toBe(0);
  await expect(page.locator('.github-identity')).toContainText('test-learner');
  page.once('dialog', dialog => { expect(dialog.message()).toContain('所有设备'); return dialog.accept(); });
  await page.getByRole('button', { name: '断开 GitHub 身份', exact: true }).click();
  await expect(page.locator('.github-identity')).toContainText('无法确认 GitHub 撤销成功');
  await expect(page.getByRole('link', { name: '在 GitHub 管理授权' })).toHaveAttribute('href', 'https://github.com/settings/apps');
  await page.goto('/progress');
  expect(await page.evaluate(async () => (await import('/src/data/db.ts' as string)).attempts.count())).toBe(2);
});

test('private repository binding is inspected before confirmation and disconnect stays separate', async ({ page }) => {
  let binding: { name: string; owner: string; profileId: string; disabled: boolean; bindingVersion: string } | undefined;
  let markerWrites = 0, sessionReads = 0, release!: () => void, delivered!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  const completed = new Promise<void>(resolve => { delivered = resolve; });
  await page.route('**/api/session', async route => {
    const json = { account: { id: 1234, login: 'test-learner' }, csrfToken: 'c'.repeat(43), syncAvailable: false, bindings: binding ? [binding] : [] };
    if (++sessionReads === 2) { await pending; try { await route.fulfill({ json }); } finally { delivered(); } }
    else await route.fulfill({ json });
  });
  await page.route('**/api/sync/repositories', route => route.fulfill({ json: { repositories: [{ name: 'lingfern-data', repositoryId: 21, installationId: 31 }], installationUrl: 'https://github.com/apps/lingfern-test/installations/new' } }));
  await page.route('**/api/sync/inspect', route => {
    expect(route.request().headers()['x-csrf-token']).toBe('c'.repeat(43));
    expect(route.request().postDataJSON()).toEqual({ name: 'lingfern-data', repositoryId: 21, installationId: 31, profileId: 'local-guest' });
    return route.fulfill({ json: { intent: 'i'.repeat(43), name: 'lingfern-data', owner: 'test-learner', profileId: 'local-guest', existing: false, expiresAt: Math.floor(Date.now() / 1000) + 300 } });
  });
  await page.route('**/api/sync/bind', route => {
    expect(route.request().postDataJSON()).toEqual({ intent: 'i'.repeat(43), confirm: true });
    markerWrites++; binding = { name: 'lingfern-data', owner: 'test-learner', profileId: 'local-guest', disabled: false, bindingVersion: 'a'.repeat(43) };
    return route.fulfill({ json: { binding, syncAvailable: false } });
  });
  await page.route('**/api/sync/disconnect', route => {
    const { binding: expected } = route.request().postDataJSON();
    if (expected.bindingVersion === 'a'.repeat(43)) {
      expect(expected.name).toBe('lingfern-data');
      binding = { ...binding!, name: 'replacement', bindingVersion: 'b'.repeat(43) };
      return route.fulfill({ status: 409, json: { error: 'AUTHORISATION_CHANGED' } });
    }
    expect(route.request().postDataJSON()).toEqual({ profileId: 'local-guest', confirm: true, binding: { name: 'replacement', owner: 'test-learner', bindingVersion: 'b'.repeat(43) } });
    binding = undefined; return route.fulfill({ json: { disconnected: true } });
  });
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/today'); await expect.poll(() => sessionReads).toBe(1);
  await page.locator('nav a[href="/settings"]:visible').first().click();
  await expect.poll(() => sessionReads).toBe(2);
  await page.getByRole('button', { name: '复制当前档案用于此账号' }).click();
  await expect(page.getByRole('button', { name: '核验资料库', exact: true })).toHaveCount(0);
  await expect(page.locator('.repository-actions')).toHaveCount(0);
  await page.getByRole('button', { name: '查找已授权资料库' }).click();
  await page.getByRole('button', { name: '核验资料库', exact: true }).click();
  await expect(page.locator('.repository-binding')).toContainText('Git 历史中的内容也可能公开');
  expect(markerWrites).toBe(0);
  await page.getByRole('button', { name: '取消', exact: true }).click();
  expect(markerWrites).toBe(0);
  await page.getByRole('button', { name: '核验资料库', exact: true }).click();
  await page.getByRole('button', { name: '确认绑定', exact: true }).click();
  await expect.poll(() => sessionReads).toBe(3);
  release(); await completed;
  await expect(page.locator('.repository-reset')).not.toHaveAttribute('open', '');
  await expect(page.locator('.repository-steps')).toBeHidden();
  await expect(page.locator('.repository-reset>summary')).toContainText('lingfern-data');
  await page.locator('.repository-reset>summary').click();
  await expect(page.getByRole('button', { name: '断开资料库同步绑定' })).toBeVisible();
  await expect(page.locator('.repository-binding')).toContainText('同步暂时不可用');
  expect(markerWrites).toBe(1);
  for (const width of [1440, 1200, 1024, 768, 375, 320]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  page.once('dialog', dialog => { expect(dialog.message()).toContain('test-learner/lingfern-data'); return dialog.accept(); });
  await page.getByRole('button', { name: '断开资料库同步绑定' }).click();
  await expect(page.locator('.repository-reset>summary')).toContainText('test-learner/replacement');
  await page.locator('.repository-reset>summary').click();
  page.once('dialog', dialog => { expect(dialog.message()).toContain('test-learner/replacement'); return dialog.accept(); });
  await page.getByRole('button', { name: '断开资料库同步绑定' }).click();
  await expect(page.getByRole('button', { name: '断开资料库同步绑定' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: '断开 GitHub 身份', exact: true })).toBeVisible();
});

test('repository guidance and controls remain readable in all three languages on narrow screens', async ({ page }) => {
  await page.route('**/api/session', route => route.fulfill({ json: { account: { id: 1234, login: 'test-learner' }, csrfToken: 'c'.repeat(43), syncAvailable: false, bindings: [] } }));
  await page.route('**/api/sync/repositories', route => route.fulfill({ json: { repositories: [{ name: 'x'.repeat(100), repositoryId: 21, installationId: 31 }] } }));
  await page.goto('/settings');
  await page.getByRole('button', { name: '复制当前档案用于此账号' }).click();
  await expect(page.locator('.repository-binding')).toBeVisible();
  await page.setViewportSize({ width: 320, height: 640 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  for (const [label, value, title, find, inspect] of [['语言', 'en', 'Private repository', 'Find authorised repositories', 'Verify repository'], ['Language', 'zh-Hant', '私人資料庫', '尋找已授權資料庫', '核驗資料庫'], ['語言', 'zh-Hans', '私人资料库', '查找已授权资料库', '核验资料库']]) {
    await selectPicker(page, label, value);
    await expect(page.locator('.repository-binding h3')).toHaveText(title);
    await page.getByRole('button', { name: find, exact: true }).click();
    await expect(page.getByRole('button', { name: inspect, exact: true })).toBeVisible();
    await expect(page.locator('.repository-history')).toHaveCount(0);
    await page.screenshot({ path: `output/playwright/repository-guidance-320-${value}-dark.png`, fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});


test('a failed initial session read offers explicit connection without starting authorisation automatically', async ({ page }) => {
  let authorisations = 0;
  await page.route('**/api/session', route => route.fulfill({ status: 500, json: { error: 'SESSION_FAILED' } }));
  await page.route('**/api/auth/start?**', route => { authorisations++; return route.fulfill({ status: 500 }); });
  await page.goto('/settings');
  const identity = page.locator('.github-identity');
  await expect(identity).toContainText('暂时无法检查连接状态');
  await expect(identity.getByRole('link', { name: '连接 GitHub', exact: true })).toHaveAttribute('href', '/api/auth/start?return=%2Fsettings');
  await expect(identity.getByRole('button', { name: '重试', exact: true })).toHaveCount(0);
  expect(authorisations).toBe(0);
});

test('a failed disconnect of a known account keeps retry instead of offering a second identity connection', async ({ page }) => {
  await page.route('**/api/session', route => route.fulfill({ json: { account: { id: 1234, login: 'test-learner' }, csrfToken: 'c'.repeat(43), syncAvailable: false } }));
  await page.route('**/api/auth/disconnect', route => route.fulfill({ status: 500 }));
  await page.goto('/settings');
  const identity = page.locator('.github-identity');
  await expect(identity).toContainText('test-learner');
  page.once('dialog', dialog => dialog.accept());
  await identity.getByRole('button', { name: '断开 GitHub 身份', exact: true }).click();
  await expect(identity.getByRole('button', { name: '重试', exact: true })).toBeVisible();
  await expect(identity.getByRole('link', { name: '连接 GitHub', exact: true })).toHaveCount(0);
});

test('verifying a bound repository reads current choices and never substitutes another repository', async ({ page }) => {
  let available = true, inspections = 0;
  await page.route('**/api/session', route => route.fulfill({ json: { account: { id: 1234, login: 'test-learner' }, csrfToken: 'c'.repeat(43), syncAvailable: false, bindings: [{ name: 'lingfern-data', owner: 'test-learner', profileId: 'local-guest', disabled: false }] } }));
  await page.route('**/api/sync/repositories', route => route.fulfill({ json: { repositories: [{ name: available ? 'lingfern-data' : 'another-data', repositoryId: 21, installationId: 31 }] } }));
  await page.route('**/api/sync/inspect', route => {
    inspections++; expect(route.request().postDataJSON().name).toBe('lingfern-data');
    return route.fulfill({ json: { intent: 'i'.repeat(43), name: 'lingfern-data', owner: 'test-learner', profileId: 'local-guest', existing: true, expiresAt: Math.floor(Date.now() / 1000) + 300 } });
  });
  await page.goto('/settings');
  await page.getByRole('button', { name: '复制当前档案用于此账号' }).click();
  await page.locator('.repository-reset>summary').click();
  await page.getByRole('button', { name: '查找已授权资料库', exact: true }).click();
  await page.getByRole('button', { name: '核验资料库', exact: true }).click();
  await expect(page.locator('.backup-preview')).toContainText('已有匹配的档案标记');
  expect(inspections).toBe(1);
  available = false; await page.reload();
  await page.locator('.repository-reset>summary').click();
  await page.getByRole('button', { name: '查找已授权资料库', exact: true }).click();
  await expect(page.getByRole('button', { name: '核验资料库', exact: true })).toHaveCount(0);
  await expect(page.locator('.repository-binding')).toContainText('资料库不存在或暂不可访问');
  await selectPicker(page, '语言', 'en');
  await expect(page.locator('.repository-binding')).toContainText('The repository is missing or inaccessible.');
  expect(inspections).toBe(1);
});

test('unbound repository setup keeps its divider and separate full-row session actions', async ({ page }) => {
  await page.route('**/api/session', route => route.fulfill({ json: { account: { id: 1234, login: 'synthetic-learner' }, csrfToken: 'c'.repeat(43), syncAvailable: false, bindings: [] } }));
  await page.goto('/settings');
  await page.getByRole('button', { name: '复制当前档案用于此账号' }).click();
  const repository = page.locator('.repository-binding');
  await expect(repository.locator('.repository-steps')).toBeVisible();
  for (const width of [1440, 375, 320]) {
    await page.setViewportSize({ width, height: 900 });
    const geometry = await repository.evaluate(element => {
      const style = getComputedStyle(element), steps = element.querySelector('.repository-steps')!, configuration = element.querySelector('.repository-configuration')!;
      const status = document.querySelector('.github-status-line')!, actions = document.querySelector('.github-session-actions')!;
      return { border: style.borderTopWidth, padding: style.paddingTop, gap: configuration.getBoundingClientRect().top - status.getBoundingClientRect().bottom, footerBorder: getComputedStyle(actions).borderTopWidth, stepBorder: getComputedStyle(steps).borderTopWidth, configurationBorder: getComputedStyle(configuration).borderTopWidth };
    });
    expect(geometry.border).toBe('0px'); expect(geometry.padding).toBe('0px');
    expect(geometry.gap).toBeGreaterThanOrEqual(44);
    expect(geometry.stepBorder).toBe('0px'); expect(geometry.configurationBorder).toBe('1px'); expect(geometry.footerBorder).toBe('1px');
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.mouse.move(0, 0);
    const [surface, ink] = await repository.evaluate(element => {
      const probe = document.createElement('span');
      probe.style.cssText = 'background:var(--button-surface);color:var(--secondary-ink)';
      element.appendChild(probe);
      const style = getComputedStyle(probe), colors = [style.backgroundColor, style.color];
      probe.remove();
      return colors;
    });
    await expect(repository.locator('.repository-steps button')).toHaveCSS('background-color', surface);
    await expect(repository.locator('.repository-steps button')).toHaveCSS('color', ink);
    await page.locator('.github-identity').screenshot({ path: test.info().outputPath(`github-setup-refined-${width}-dark.png`) });
  }
});


test('a disabled repository opens repair configuration without duplicate reset rows or automatic writes', async ({ page }) => {
  let writes = 0;
  await page.route('**/api/session', route => route.fulfill({ json: { account: { id: 1234, login: 'synthetic' }, csrfToken: 'c'.repeat(43), syncAvailable: true, bindings: [{ name: 'lingfern-data', owner: 'synthetic', profileId: 'local-guest', disabled: true }] } }));
  page.on('request', request => { if (request.method() === 'POST' && new URL(request.url()).pathname.startsWith('/api/sync/')) writes++; });
  await page.goto('/settings'); await page.getByRole('button', { name: '复制当前档案用于此账号', exact: true }).click();
  const card = page.locator('.github-identity');
  await expect(card.locator('.github-profile-row')).toContainText('本机档案');
  await expect(card.locator('.repository-binding>[role=status]')).toContainText('绑定已停用');
  await expect(card.locator('.repository-steps')).toHaveCount(1); await expect(card.locator('.repository-steps')).toBeVisible();
  await expect(card.locator('.repository-reset')).toHaveCount(0); await expect(card.locator('.sync-controls')).toHaveCount(0);
  await expect(card.locator('.repository-history')).toHaveCount(0);
  await expect(card.getByRole('button', { name: '断开资料库同步绑定', exact: true })).toBeVisible();
  await expect(card.getByRole('button', { name: '核验资料库', exact: true })).toHaveCount(0);
  expect(writes).toBe(0);
});
