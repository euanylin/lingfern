import { expect, test, type Page } from '@playwright/test';

async function changeReadingTopic(page: Page, card: string, topic: string) {
  await page.locator(`${card} [data-practice-skill=reading]`).click();
  const options = page.locator('.practice-options-dialog');
  await options.locator('.practice-option-fields .setting-trigger').first().click();
  await options.locator(`[role=option][data-value="${topic}"]`).click();
  await options.locator('.practice-option-fields .setting-trigger').first().click();
  await options.getByRole('button', { name: '关闭', exact: true }).click();
  await expect(options).toHaveCount(0);
}

async function delayedPreparation(page: Page, single = false) {
  await page.route(/\/src\/app\/prepareCorpusPractice\.ts(?:\?.*)?$/, async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${await response.text()}
import combinedReadingFixture from '/tests/fixtures/content/a1-reading.json';
import combinedListeningFixture from '/tests/fixtures/content/a1-listening.json';
prepareCorpusPractice = async function(input) {
  if (input.skill === 'reading') {
    await new Promise(resolve => window.releaseCombined = resolve);
  }
  const lesson = input.skill === 'reading' ? combinedReadingFixture : combinedListeningFixture;
  return { lesson, downloadFailed: false };
};` });
  });
  await page.goto('/today');
  await expect(page.getByRole('heading', { name: '练习', exact: true })).toBeVisible();
  if (single) await changeReadingTopic(page, '.reading-task', 'daily-life');
  await page.locator(single ? '.reading-task .practice-card-action' : '.combined-training .practice-card-action').click();
  await expect.poll(() => page.evaluate(() => typeof (window as unknown as { releaseCombined?: unknown }).releaseCombined)).toBe('function');
}

for (const change of ['route', 'profile', 'selection'] as const) test(`combined preparation cannot reopen after changing ${change}`, async ({ page }) => {
  await delayedPreparation(page);
  if (change === 'route') {
    await page.locator('.desktop-nav a[href="/library"]').click();
    await expect(page.locator('.library-page-heading')).toBeVisible();
  } else if (change === 'profile') {
    await page.evaluate(async () => {
      const { db, profiles, settings } = await import('/src/data/db.ts' as string);
      await db.transaction('rw', profiles, settings, async () => {
        await profiles.put({ id: 'other-synthetic', name: 'Other synthetic profile', createdAt: new Date().toISOString() });
        await settings.put({ key: 'activeProfile', value: 'other-synthetic' });
      });
    });
    await expect(page.locator('.combined-training .practice-card-action')).toBeEnabled();
  } else {
    await changeReadingTopic(page, '.reading-task', 'daily-life');
  }
  await page.evaluate(async () => {
    const pending = window as unknown as { releaseCombined?: () => void };
    pending.releaseCombined!(); delete pending.releaseCombined;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  if (change === 'route') await page.locator('.desktop-nav a[href="/today"]').click();
  await expect(page.locator('.combined-training .practice-card-action')).toBeEnabled();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await page.evaluate(async () => (await import('/src/data/db.ts' as string)).sessions.count())).toBe(0);
  await page.locator('.combined-training .practice-card-action').click();
  await expect.poll(() => page.evaluate(() => typeof (window as unknown as { releaseCombined?: unknown }).releaseCombined)).toBe('function');
  await page.evaluate(() => (window as unknown as { releaseCombined: () => void }).releaseCombined());
  await expect(page.getByRole('dialog')).toContainText('综合训练');
  await page.getByRole('dialog').getByRole('button', { name: '关闭', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.combined-training .practice-card-action')).toBeFocused();
});

test('a reading preview cannot open after its topic changes in combined training', async ({ page }) => {
  await delayedPreparation(page, true);
  await changeReadingTopic(page, '.combined-training', 'travel');
  await page.evaluate(async () => {
    (window as unknown as { releaseCombined: () => void }).releaseCombined();
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const start = page.locator('.reading-task .practice-card-action');
  await expect(start).toBeEnabled();
  await page.evaluate(() => { delete (window as unknown as { releaseCombined?: unknown }).releaseCombined; });
  await start.click();
  await expect.poll(() => page.evaluate(() => typeof (window as unknown as { releaseCombined?: unknown }).releaseCombined)).toBe('function');
  await page.evaluate(() => (window as unknown as { releaseCombined: () => void }).releaseCombined());
  await expect(page.locator('.task-detail [data-mode=practice]')).toBeEnabled();
});

test('a single reading starts its previewed snapshot when an older lesson shares its ID', async ({ page }) => {
  await page.goto('/today');
  const previous = await page.evaluate(async () => {
    const reading = (await import('/tests/fixtures/content/a1-reading.json' as string)).default;
    const { createSession } = await import('/src/data/db.ts' as string);
    const old = structuredClone(reading);
    old.materials[0].questions[0].prompt = 'Previous synthetic prompt';
    return (await createSession(old)).id;
  });
  await delayedPreparation(page, true);
  await page.evaluate(() => (window as unknown as { releaseCombined: () => void }).releaseCombined());
  await page.locator('.task-detail [data-mode=practice]').click();
  await expect(page.locator('.material-workspace')).toBeVisible();
  const current = new URL(page.url()).pathname.split('/').at(-1)!;
  expect(current).not.toBe(previous);
  const prompts = await page.evaluate(async ([current, previous]) => {
    const { sessions } = await import('/src/data/db.ts' as string);
    const reading = (await import('/tests/fixtures/content/a1-reading.json' as string)).default;
    return {
      current: (await sessions.get(current)).lesson.materials[0].questions.map((question: { prompt: string }) => question.prompt),
      previous: (await sessions.get(previous)).lesson.materials[0].questions[0].prompt,
      preview: reading.materials[0].questions[0].prompt,
    };
  }, [current, previous]);
  expect(prompts.current).toContain(prompts.preview);
  expect(prompts.previous).toBe('Previous synthetic prompt');
});

test('starting an individual catalogue task keeps matching combined sessions separate', async ({ page }) => {
  await page.goto('/today');
  const group = await page.evaluate(async () => {
    const reading = (await import('/tests/fixtures/content/a1-reading.json' as string)).default;
    const listening = (await import('/tests/fixtures/content/a1-listening.json' as string)).default;
    const { createCombinedPractice } = await import('/src/data/db.ts' as string);
    const [saved] = await createCombinedPractice(reading, listening);
    return { title: reading.title['zh-Hans'], id: saved.practiceGroupId };
  });
  await page.reload();
  const row = page.locator('.task-row').filter({ has: page.getByRole('heading', { name: group.title, exact: true }) });
  const action = row.getByRole('button');
  await expect(action).toHaveText('开始阅读');
  await action.click();
  await page.locator('.task-detail [data-mode=practice]').click();
  await expect(page.locator('.material-workspace')).toBeVisible();
  const current = new URL(page.url()).pathname.split('/').at(-1)!;
  const state = await page.evaluate(async ({ current, group }) => {
    const { sessions } = await import('/src/data/db.ts' as string);
    const rows = await sessions.toArray();
    return { combined: rows.filter((row: { practiceGroupId?: string }) => row.practiceGroupId === group).length, individual: !(await sessions.get(current)).practiceGroupId, total: rows.length };
  }, { current, group: group.id });
  expect(state).toEqual({ combined: 2, individual: true, total: 3 });
});

test('editing one profile’s topics does not hide another profile’s unfinished combined test', async ({ page }) => {
  await page.goto('/today');
  await changeReadingTopic(page, '.reading-task', 'daily-life');
  const id = await page.evaluate(async () => {
    const { createCombinedPractice, db, profiles, settings } = await import('/src/data/db.ts' as string);
    const { asTestLesson } = await import('/src/shared/content.ts' as string);
    const reading = (await import('/tests/fixtures/content/a1-reading.json' as string)).default;
    const listening = (await import('/tests/fixtures/content/a1-listening.json' as string)).default;
    await profiles.add({ id: 'second', name: 'Other synthetic profile', createdAt: new Date().toISOString() });
    const [first] = await createCombinedPractice(asTestLesson(reading), asTestLesson(listening), 'second');
    await db.transaction('rw', settings, async () => {
      await settings.put({ key: 'profile:second:locale', value: 'en' });
      await settings.put({ key: 'activeProfile', value: 'second' });
    });
    return first.id;
  });
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.locator('.combined-training .practice-card-action').click();
  await expect(page).toHaveURL(new RegExp('/learn/' + id + '$'));
  await expect(page.locator('.material-workspace')).toBeVisible();
});
