import { openSnapshot, completeWorkspace, fillWorkspace, focusQuestion, currentSnapshot, verifyWorkspace } from './workspace';
import { expect, test } from '@playwright/test';
import { languagePacks } from '../../src/locales';
import { selectPicker } from './picker';

test('mobile reading keeps the answer while the bottom sheet opens and closes', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/today');
  await page.locator('.primary-task.reading-task').getByRole('button', { name: '开始', exact: true }).click(); await page.getByRole('dialog').locator('header button').click(); await openSnapshot(page, 'a1-reading', true);
  const sheet = page.locator('.question-panel');
  const toggle = sheet.locator('.question-sheet-toggle');
  await expect(sheet).toHaveAttribute('data-open', 'false');
  await expect(page.locator('.material')).toBeVisible();
  await toggle.click();
  await expect(sheet).toHaveAttribute('data-open', 'true');
  await page.getByRole('radio', { name: 'At the library.' }).check();
  await page.locator('.question-sheet-scrim').click({ position: { x: 4, y: 100 } });
  await expect(sheet).toHaveAttribute('data-open', 'false');
  await expect(page.locator('.material')).toBeVisible();
  await toggle.click();
  await expect(page.getByRole('radio', { name: 'At the library.' })).toBeChecked();
  await completeWorkspace(page);
  await expect(page.locator('.slot-result').first()).toContainText('✓');
  await focusQuestion(page, await currentSnapshot(page), 0);
  await expect.poll(() => page.getByRole('radio', { name: 'At the library.' }).evaluate(el => getComputedStyle(el).backgroundColor))
    .toBe(await page.locator('.slot-result').first().evaluate(el => getComputedStyle(el).color));
});

test('visitor learns, saves, reopens and finishes another root material', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const { lesson, id } = await openSnapshot(page, 'a1-reading');
  const option = page.getByRole('radio', { name: 'At the library.' }).locator('..');
  const color = await option.evaluate(el => getComputedStyle(el).backgroundColor); await option.hover();
  await expect.poll(() => option.evaluate(el => getComputedStyle(el).backgroundColor)).not.toBe(color);
  await page.getByRole('radio', { name: 'At the library.' }).check();
  await expect.poll(() => page.evaluate(async id => Object.values((await (await import('/src/data/db.ts' as string)).sessions.get(id)).workspace.drafts), id)).toContain(1);
  await page.goto('/today'); await page.goto(`/learn/${id}`);
  await expect(page.getByRole('radio', { name: 'At the library.' })).toBeChecked();
  await completeWorkspace(page, lesson); await verifyWorkspace(page, lesson);
  await page.reload(); await expect(page.locator('.workspace-review')).toHaveCount(4);
  await page.goto('/progress'); expect(await page.evaluate(async () => { const rows = await (await import('/src/data/db.ts' as string)).attempts.toArray(); return [rows.length, new Set(rows.map((row: { rootId: string }) => row.rootId)).size]; })).toEqual([4, 2]);
  await page.locator('.history-records-toggle').click(); await expect(page.getByRole('heading', { name: /Where do we meet\?/ })).toBeVisible();
  await expect(page.locator('.history-entry-records .result-status')).toHaveText(['✓ 回答正确', '✓ 回答正确', '✓ 回答正确', '✓ 回答正确']);
});

test('an already open task saves while offline without claiming offline installation', async ({ page, context }) => {
  await page.goto('/today'); await page.locator('.primary-task.reading-task').getByRole('button', { name: '开始', exact: true }).click(); await page.getByRole('dialog').locator('header button').click(); await openSnapshot(page, 'a1-reading', true);
  await expect(page.getByRole('heading', { name: /Where do we meet\?/ })).toBeVisible();
  await context.setOffline(true);
  await expect(page.locator('.network-status')).toHaveAttribute('data-state', 'offline');
  await expect(page.getByText('尚未确认资源完整安装', { exact: false })).toHaveCount(0);
  await page.getByRole('radio', { name: 'At the library.' }).check();
  await completeWorkspace(page);
  await expect(page.locator('.slot-result').first()).toContainText('✓');
});

test('another tab cannot edit the same active session', async ({ page, context }) => {
  await page.goto('/today'); await page.locator('.primary-task.reading-task').getByRole('button', { name: '开始', exact: true }).click(); await page.getByRole('dialog').locator('header button').click(); await openSnapshot(page, 'a1-reading', true);
  await expect(page.getByRole('heading', { name: /Where do we meet\?/ })).toBeVisible();
  const other = await context.newPage(); await other.goto(page.url());
  await expect(other.getByRole('alert')).toContainText('另一标签页');
  await expect(other.getByRole('radio')).toHaveCount(0);
  await page.getByRole('link', { name: '离开任务' }).click();
  await expect(page).toHaveURL(/\/today$/);
  await other.getByRole('button', { name: '重试', exact: true }).click();
  await expect(other.getByRole('heading', { name: /Where do we meet\?/ })).toBeVisible();
});

test('a suspended fallback editor must reopen after another tab changes and releases the task', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => Object.defineProperty(navigator, 'locks', { value: undefined }));
  const { id } = await openSnapshot(page, 'a1-reading', true);
  await page.getByRole('radio', { name: 'At the library.' }).check();
  await expect(page.locator('.workspace-save-status')).toHaveText('已保存在本设备');
  await page.evaluate(async id => {
    const data = await import('/src/data/db.ts' as string);
    // Complete the takeover between two heartbeats.
    await data.db.transaction('rw', data.sessions, data.settings, data.syncClocks, async () => {
      await data.sessions.update(id, { leaseUntil: 0 });
      await data.claimSession(id, 'other');
      await data.saveWorkspaceDraft(id, 'other', 'library-place', 0);
      await data.releaseSession(id, 'other');
    });
  }, id);
  const notice = page.getByRole('alert').filter({ hasText: languagePacks['zh-Hans'].app.conflict });
  await expect(notice).toBeVisible({ timeout: 10_000 });
  await page.getByRole('radio', { name: 'At the park.' }).check();
  await expect(page.getByRole('alert').getByRole('button', { name: '下载当前答案' })).toBeVisible();
  const retry = notice.getByRole('button', { name: '重试' });
  page.once('dialog', dialog => dialog.dismiss());
  await retry.click();
  await expect(page.getByRole('radio', { name: 'At the park.' })).toBeChecked();
  page.once('dialog', dialog => dialog.accept());
  await retry.click();
  await expect(page.getByRole('radio', { name: 'At the café.' })).toBeChecked();
  await expect(notice).toHaveCount(0);
});

test('small screen, theme and all interface languages', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 }); await page.goto('/today');
  const start = page.locator('.primary-task.reading-task').getByRole('button', { name: '开始', exact: true });
  await expect(start).toBeVisible();
  await expect(start).toBeEnabled();
  await expect(page.locator('.daily-quote blockquote')).toBeVisible();
  const mobileBrand = page.locator('header .mobile-brand');
  await expect(mobileBrand).toBeVisible();
  await expect(page.locator('footer .footer-wordmark')).toHaveCount(0);
  expect((await mobileBrand.boundingBox())?.width).toBe(44);
  const homeMark = page.getByRole('link', { name: 'Lingfern' });
  await expect(homeMark.locator('picture,img')).toHaveCount(0);
  await expect(homeMark.locator('.brand-symbol')).toHaveCount(1);
  expect((await homeMark.boundingBox())?.height).toBe(52);
  await expect(page.getByText('记录保存在本设备，无需登录。', { exact: true })).toHaveCount(0);
  const initial = await start.evaluate(el => getComputedStyle(el).backgroundColor);
  await start.hover();
  await expect.poll(() => start.evaluate(el => getComputedStyle(el).backgroundColor)).not.toBe(initial);
  await page.mouse.move(0, 0);
  await expect.poll(() => start.evaluate(el => new DOMMatrixReadOnly(getComputedStyle(el).transform).isIdentity)).toBe(true);
  const box = await start.boundingBox();
  expect(box && box.y + box.height <= 812).toBeTruthy();
  await page.screenshot({ path: 'output/playwright/today-375x812-light-zh-Hans-empty.png', fullPage: true });
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0);
  const footerGap = await page.evaluate(() => document.querySelector('.mobile-nav')!.getBoundingClientRect().top - document.querySelector('main')!.lastElementChild!.getBoundingClientRect().bottom);
  expect(footerGap).toBeGreaterThanOrEqual(8);
  expect((await page.locator('#root > header').boundingBox())?.y).toBe(0);
  expect(await page.locator('#root > header').evaluate(el => getComputedStyle(el, '::before').backdropFilter)).toContain('blur(16px)');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.setViewportSize({ width: 320, height: 640 });
  const mobileNav = page.getByRole('navigation', { name: '主导航' });
  await expect(mobileNav.getByRole('link')).toHaveCount(4);
  await expect(mobileNav.getByRole('link', { name: '写作', exact: true })).toHaveAttribute('href', '/writing');
  expect((await mobileNav.boundingBox())!.y).toBeGreaterThan(500);
  expect(await mobileNav.locator('a').evaluateAll(links => links.every(link => link.getBoundingClientRect().height >= 44 && !!link.querySelector('svg')))).toBe(true);
  await expect(page.locator('header select')).toHaveCount(0);
  const settingsLink = mobileNav.getByRole('link', { name: '设置', exact: true });
  const navColor = await settingsLink.evaluate(el => getComputedStyle(el).backgroundColor);
  await settingsLink.hover();
  await expect.poll(() => settingsLink.evaluate(el => getComputedStyle(el).backgroundColor)).not.toBe(navColor);
  expect(await settingsLink.evaluate(el => getComputedStyle(el, '::after').content)).toBe('none');
  expect(await settingsLink.evaluate(el => getComputedStyle(el, '::after').animationName)).toBe('none');
  await expect.poll(() => settingsLink.locator('svg').evaluate(el => new DOMMatrixReadOnly(getComputedStyle(el).transform).m42)).toBe(-2);
  await settingsLink.click();
  const languageSelect = page.getByRole('button', { name: '语言' });
  const settingRow = languageSelect.locator('..');
  const rowColor = await settingRow.evaluate(el => getComputedStyle(el).backgroundColor);
  const controlColor = await languageSelect.evaluate(el => getComputedStyle(el).backgroundColor);
  await languageSelect.hover();
  expect(await settingRow.evaluate(el => getComputedStyle(el).backgroundColor)).toBe(rowColor);
  await expect.poll(() => languageSelect.evaluate(el => getComputedStyle(el).backgroundColor)).not.toBe(controlColor);
  await selectPicker(page, '语言', 'en');
  await page.getByRole('link', { name: 'Today', exact: true }).click();
  await expect(page.locator('.primary-task.reading-task').getByRole('button', { name: 'Start', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await selectPicker(page, 'Appearance', 'dark');
  await page.getByRole('link', { name: 'Today', exact: true }).click();
  const darkStart = page.locator('.primary-task.reading-task').getByRole('button', { name: 'Start', exact: true });
  await expect(mobileBrand.locator('.brand-symbol')).toBeVisible();
  expect(await mobileBrand.locator('.brand-symbol').evaluate(el => {
    const css = getComputedStyle(el);
    return css.maskImage.includes('/icon.svg') && css.backgroundColor !== 'rgba(0, 0, 0, 0)';
  })).toBe(true);
  const beforeHover = await darkStart.evaluate(el => getComputedStyle(el).backgroundColor);
  await darkStart.hover();
  await expect.poll(() => darkStart.evaluate(el => getComputedStyle(el).backgroundColor)).not.toBe(beforeHover);
  await expect.poll(() => darkStart.evaluate(el => getComputedStyle(el).transform)).toBe('matrix(1.025, 0, 0, 1.025, 0, 0)');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(() => darkStart.evaluate(el => getComputedStyle(el).transform)).toBe('none');
  const reducedNav = page.getByRole('link', { name: 'Settings', exact: true });
  await reducedNav.hover();
  expect(await reducedNav.evaluate(el => getComputedStyle(el, '::after').content)).toBe('none');
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await selectPicker(page, 'Language', 'zh-Hant');
  await expect(page.getByRole('heading', { name: '設定', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: '語言' })).toHaveAttribute('data-value', 'zh-Hant');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'output/playwright/settings-320x640-dark-zh-Hant-empty.png', fullPage: true });
});

test('mobile navigation stays fixed around learning and software-keyboard focus', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/today');
  const nav = page.locator('.mobile-nav');
  await expect(nav).toBeVisible();
  expect(await nav.evaluate(el => getComputedStyle(el).position)).toBe('fixed');
  await page.locator('.primary-task.reading-task').getByRole('button', { name: '开始', exact: true }).click(); await page.getByRole('dialog').locator('header button').click(); await openSnapshot(page, 'a1-reading', true);
  await expect(nav).toHaveCount(0);
  const leave = page.getByRole('link', { name: '离开任务' });
  await expect(leave).toHaveText('←'); await expect(leave).toHaveCSS('text-decoration-line', 'none');
  expect((await leave.boundingBox())!.width).toBeGreaterThanOrEqual(44);
  const symbol = page.locator('.session-header > .brand-symbol');
  await expect(symbol).toBeVisible();
  expect((await leave.boundingBox())!.x + (await leave.boundingBox())!.width).toBeLessThan((await symbol.boundingBox())!.x);
  await leave.click();
  await expect(nav).toBeVisible();
  await nav.getByRole('link', { name: '资料库' }).click();
  await page.getByRole('link', { name: '英英词典' }).click();
  const query = page.getByRole('textbox', { name: '查询单词或短语' });
  await query.focus();
  expect(await nav.evaluate(el => getComputedStyle(el).position)).toBe('fixed');
  await query.blur();
  expect(await nav.evaluate(el => getComputedStyle(el).position)).toBe('fixed');
  await page.setViewportSize({ width: 320, height: 500 });
  expect(await nav.evaluate(el => getComputedStyle(el).position)).toBe('fixed');
  expect(await page.locator('#root > header').evaluate(el => getComputedStyle(el).position)).toBe('fixed');
});

test('failed answer transaction preserves selection and never advances before retry', async ({ page }) => {
  await page.goto('/today'); await page.locator('.primary-task.reading-task').getByRole('button', { name: '开始', exact: true }).click(); await page.getByRole('dialog').locator('header button').click(); await openSnapshot(page, 'a1-reading', true);
  await page.getByRole('radio', { name: 'At the library.' }).check();
  await fillWorkspace(page);
  await page.evaluate(() => {
    const add = IDBObjectStore.prototype.add;
    IDBObjectStore.prototype.add = function(...args) {
      if (this.name === 'attempts') {
        IDBObjectStore.prototype.add = add;
        throw new DOMException('Synthetic storage failure', 'QuotaExceededError');
      }
      return add.apply(this, args);
    };
  });
  await page.locator('button[type=submit]').click();
  await expect(page.getByRole('alert')).toContainText('未能保存');
  await focusQuestion(page, await currentSnapshot(page), 0);
  await expect(page.getByRole('radio', { name: 'At the library.' })).toBeChecked();
  expect(await page.evaluate(async () => (await import('/src/data/db.ts' as string)).attempts.count())).toBe(0);
  await expect(page.locator('.workspace-review')).toHaveCount(0);
  await page.getByRole('button', { name: '重试', exact: true }).click();
  await expect(page.locator('.slot-result').first()).toContainText('✓');
});

test('submission retries a failed draft and keeps the session claimed until commit', async ({ page }) => {
  await page.route(/\/src\/data\/db\.ts(?:\?.*)?$/, async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${await response.text()}
      const originalDraft = saveWorkspaceDraft;
      saveWorkspaceDraft = async (...args) => {
        if (window.failNextDraft) { window.failNextDraft = false; throw new Error('DISK_FULL'); }
        return originalDraft(...args);
      };
      const originalSubmit = submitWorkspace;
      submitWorkspace = async (...args) => {
        await new Promise(resolve => { window.resumeSubmission = resolve; });
        return originalSubmit(...args);
      };` });
  });
  const { id, lesson } = await openSnapshot(page, 'a1-reading', true);
  await fillWorkspace(page, lesson);
  const all = lesson.materials.flatMap(material => material.questions);
  const last = all.at(-1)!;
  const radio = (await focusQuestion(page, lesson, all.length - 1)).getByRole('radio').first();
  const alternative = await radio.isChecked() ? 1 : 0;
  await page.evaluate(() => Reflect.set(window, 'failNextDraft', true));
  await page.locator('.workspace-question[data-selected=true]').getByRole('radio').nth(alternative).check();
  await expect(page.locator('.material-workspace [role=alert]')).toContainText('未能保存');
  await page.locator('button[type=submit]').click();
  await page.waitForFunction(() => typeof Reflect.get(window, 'resumeSubmission') === 'function');
  const read = () => page.evaluate(async id => {
    const { sessions, attempts } = await import('/src/data/db.ts' as string);
    return { session: await sessions.get(id), answers: await attempts.where('sessionId').equals(id).toArray() };
  }, id);
  const before = await read();
  expect(before.session.workspace.drafts[last.id]).toBe(alternative);
  expect(before.session.owner).toBeTruthy();
  await page.locator('.session-header>a').click();
  const during = await read();
  expect(during.session.owner).toBe(before.session.owner);
  expect(during.answers).toHaveLength(0);
  await page.evaluate(() => Reflect.get(window, 'resumeSubmission')());
  await expect(page).toHaveURL(/\/today$/);
  const after = await read();
  expect(after.session.status).toBe('completed');
  expect(after.session.owner).toBeUndefined();
  expect(after.answers).toHaveLength(all.length);
  expect(after.answers.find((answer: { questionId: string }) => answer.questionId === last.id)?.answer).toBe(alternative);
});

test('full browser refresh releases its tab lock and immediately recovers the saved answer', async ({ page }) => {
  await page.goto('/today'); await page.locator('.primary-task.reading-task').getByRole('button', { name: '开始', exact: true }).click(); await page.getByRole('dialog').locator('header button').click(); await openSnapshot(page, 'a1-reading', true);
  await page.getByRole('radio', { name: 'At the library.' }).check();
  await completeWorkspace(page);
  await expect(page.locator('.slot-result').first()).toContainText('✓');
  await page.reload();
  await expect(page.locator('.slot-result').first()).toContainText('✓');
  await expect(page.getByRole('alert')).toHaveCount(0);
});


test('a session ownership failure keeps retry and exit separated and retryable', async ({ page }) => {
  await page.clock.install(); await page.setViewportSize({ width: 320, height: 812 });
  await openSnapshot(page, 'a1-reading', true);
  await page.evaluate(async () => {
    const { sessions } = await import('/src/data/db.ts' as string); const get = sessions.get.bind(sessions);
    let fail = true; sessions.get = (...args: Parameters<typeof get>) => { if (fail) { fail = false; return Promise.reject(new Error('BUSY')); } return get(...args); };
  });
  await page.clock.fastForward(5000);
  const actions = page.locator('main .action-row'); await expect(actions).toHaveCSS('gap', '12px');
  await expect(actions.locator('a')).toHaveAttribute('href', '/today');
  await actions.getByRole('button').click(); await expect(page.locator('.material-workspace')).toBeVisible();
});
