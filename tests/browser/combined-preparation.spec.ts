import { expect, test, type Page } from '@playwright/test';
import { completeWorkspace } from './workspace';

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

for (const single of [false, true]) test(`opening other settings cancels pending ${single ? 'reading' : 'combined'} preparation without a selection change`, async ({ page }) => {
  await delayedPreparation(page, single);
  const card = single ? '.reading-task' : '.combined-training';
  const other = single ? '.combined-training' : '.reading-task';
  const action = page.locator(`${card} .practice-card-action`);
  await page.locator(`${other} [data-practice-skill=reading]`).click();
  const options = page.locator('.practice-options-dialog');
  await expect(options).toBeVisible();
  const close = () => options.getByRole('button', { name: '关闭', exact: true }).click();
  if (!single) {
    await close();
    await expect(options).toHaveCount(0);
  }
  await page.evaluate(async () => {
    (window as unknown as { releaseCombined: () => void }).releaseCombined();
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  if (single) {
    await expect(page.locator('dialog[open]')).toHaveCount(1);
    await close();
  }
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(action).toBeEnabled();
  await expect(page.locator(`${card} [data-practice-skill=reading]`)).toBeEnabled();
  expect(await page.evaluate(async () => (await import('/src/data/db.ts' as string)).sessions.count())).toBe(0);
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

for (const combined of [false, true]) test(`a completed generated test leaves its unfinished ${combined ? 'combined' : 'reading'} practice available without a duplicate test`, async ({ page }) => {
  await page.goto('/today');
  const original = await page.evaluate(async combined => {
    const data = await import('/src/data/db.ts' as string);
    const generated = (lesson: object, seed: number) => ({ ...lesson, organization: 'material-v1', generation: { generator: 'corpus-v1', seed, startingPoint: 'A1' } });
    const reading = generated((await import('/tests/fixtures/content/a1-reading.json' as string)).default, 1);
    if (!combined) return (await data.createSession(reading)).id;
    const listening = generated((await import('/tests/fixtures/content/a1-listening.json' as string)).default, 2);
    return (await data.createCombinedPractice(reading, listening))[0].id;
  }, combined);
  const card = page.locator(combined ? '.combined-training' : '.reading-task').locator('.practice-card-action');
  const detail = page.locator('.task-detail');
  await page.reload();
  await card.click();
  await detail.locator('[data-mode=test]').click();
  await completeWorkspace(page);
  if (combined) {
    await page.locator('.feedback > a.primary').click();
    await expect(page.locator('.material-workspace')).toHaveAttribute('data-listening', 'true');
    await completeWorkspace(page);
  }
  await page.goto('/today');
  await card.click();
  await expect(detail.locator('[data-mode=practice]')).toBeEnabled();
  await expect(detail.locator('[data-mode=test]')).toHaveCount(0);
  await detail.locator('[data-mode=practice]').click();
  await expect(page).toHaveURL(`/learn/${original}`);
  expect(await page.evaluate(async () => (await import('/src/data/db.ts' as string)).sessions.count())).toBe(combined ? 4 : 2);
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

for (const first of ['reading', 'listening'] as const) test(`combined result names the remaining skill after opening ${first} first from history`, async ({ page }) => {
  await page.goto('/today');
  const pair = await page.evaluate(async () => {
    const reading = (await import('/tests/fixtures/content/a1-reading.json' as string)).default;
    const listening = (await import('/tests/fixtures/content/a1-listening.json' as string)).default;
    const { createCombinedPractice } = await import('/src/data/db.ts' as string);
    const [read, listen] = await createCombinedPractice(reading, listening);
    return { reading: read.id, listening: listen.id };
  });
  await page.goto('/progress');
  await page.locator(`.history-entry-link[href="/learn/${pair[first]}"]`).click();
  await completeWorkspace(page);
  const next = first === 'reading' ? 'listening' : 'reading';
  const action = page.locator('.feedback > a.primary');
  await expect(action).toHaveAccessibleName(next === 'reading' ? '开始阅读' : '开始听力');
  await action.click();
  await expect(page).toHaveURL(`/learn/${pair[next]}`);
  await expect(page.locator('.material-workspace')).toHaveAttribute('data-listening', String(next === 'listening'));
});

test('a draft in another tab refreshes Today and invalidates an open restart', async ({ page, context }) => {
  await page.goto('/today');
  const card = page.locator('.combined-training');
  await expect(card.locator('.practice-card-action')).toBeVisible();
  const other = await context.newPage();
  await other.goto('/settings');
  const id = await other.evaluate(async () => {
    const data = await import('/src/data/db.ts' as string);
    const reading = (await import('/tests/fixtures/content/a1-reading.json' as string)).default;
    const listening = (await import('/tests/fixtures/content/a1-listening.json' as string)).default;
    const [first] = await data.createCombinedPractice(reading, listening);
    await data.claimSession(first.id, 'other');
    await data.saveDraft(first.id, 'other', 1);
    await data.releaseSession(first.id, 'other');
    return first.id;
  });
  const restart = card.locator('.practice-card-restart');
  await restart.click({ timeout: 5000 });
  const dialog = page.locator('.practice-restart-dialog');
  await expect(dialog).toBeVisible();
  await other.evaluate(async id => {
    const data = await import('/src/data/db.ts' as string);
    await data.claimSession(id, 'other');
    await data.saveDraft(id, 'other', 2);
    await data.releaseSession(id, 'other');
  }, id);
  await expect(dialog).toHaveCount(0);
  await expect(restart).toBeEnabled();
  await other.evaluate(async () => {
    const { saveSetting } = await import('/src/data/db.ts' as string);
    await saveSetting('local-guest', 'readingPractice', JSON.stringify({ topics: ['travel'], kinds: [], materials: [] }));
  });
  await expect(restart).toHaveCount(0);
  expect(await other.evaluate(async id => (await (await import('/src/data/db.ts' as string)).sessions.get(id)).draft, id)).toBe(2);
});

test('a late self-assessment on the finished half of a pair requires a fresh restart confirmation', async ({ page, context }) => {
  await page.goto('/today');
  const restart = page.locator('.combined-training .practice-card-restart');
  const other = await context.newPage();
  await other.goto('/settings');
  const id = await other.evaluate(async () => {
    const data = await import('/src/data/db.ts' as string);
    const { questions } = await import('/src/shared/content.ts' as string);
    const reading = (await import('/tests/fixtures/content/b1-summary-reading.json' as string)).default;
    const listening = (await import('/tests/fixtures/content/a1-listening.json' as string)).default;
    const [first] = await data.createCombinedPractice(reading, listening);
    await data.claimSession(first.id, 'reader');
    for (const { question } of questions(first.lesson)) await data.saveWorkspaceDraft(first.id, 'reader', question.id, 'Original answer');
    await data.submitWorkspace(first.id, 'reader');
    await data.releaseSession(first.id, 'reader');
    return first.id;
  });
  await restart.click();
  const dialog = page.locator('.practice-restart-dialog');
  await expect(dialog).toBeVisible();
  const answer = await other.evaluate(async id => {
    const data = await import('/src/data/db.ts' as string);
    const item = await data.attempts.where('sessionId').equals(id).first();
    await data.claimSession(id, 'reviewer');
    await data.saveSelfAssessment(id, 'reviewer', item.questionId, ['met', 'revise', 'unsure']);
    await data.releaseSession(id, 'reviewer');
    return item.id;
  }, id);
  await dialog.locator('.primary').click();
  await expect(dialog).toHaveCount(0);
  await expect(restart).toBeEnabled();
  const saved = await other.evaluate(async answer => (await import('/src/data/db.ts' as string)).attempts.get(answer), answer);
  expect(saved).toMatchObject({ answer: 'Original answer', selfAssessment: ['met', 'revise', 'unsure'] });
  await restart.click();
  await dialog.locator('.primary').click();
  await expect(restart).toHaveCount(0);
  expect(await other.evaluate(async id => (await import('/src/data/db.ts' as string)).sessions.get(id), id)).toBeUndefined();
});

test('combined progress and restart follow the saved topic across reloads', async ({ page }) => {
  await page.goto('/today');
  const card = page.locator('.combined-training');
  await expect(card.locator('.practice-card-action')).toBeVisible();
  const keep = await page.evaluate(async () => {
    const data = await import('/src/data/db.ts' as string);
    const reading = (await import('/tests/fixtures/content/a1-reading.json' as string)).default;
    const listening = (await import('/tests/fixtures/content/a1-listening.json' as string)).default;
    const create = async (topic: string) => {
      const [first, second] = await data.createCombinedPractice({ ...reading, themes: [topic] }, listening);
      await data.claimSession(first.id, 'synthetic');
      if (topic === 'science') {
        await data.submit(first.id, 'synthetic', 1);
        await data.advance(first.id, 'synthetic');
        await data.submit(first.id, 'synthetic', 2);
      } else await data.saveDraft(first.id, 'synthetic', 1);
      await data.releaseSession(first.id, 'synthetic');
      return [first.id, second.id];
    };
    await create('travel');
    return create('science');
  });
  const progress = card.getByRole('progressbar');
  const restart = card.locator('.practice-card-restart');
  await expect(progress).toHaveAttribute('aria-valuenow', '2');
  await changeReadingTopic(page, '.combined-training', 'travel');
  await page.reload();
  await expect(progress).toHaveAttribute('aria-valuenow', '1');
  await expect(card.locator('.practice-card-action')).toHaveClass(/primary/);
  await restart.click();
  await page.locator('.practice-restart-dialog .primary').click();
  await expect(progress).toHaveCount(0);
  await page.reload();
  await expect(card.locator('.practice-card-action')).toBeVisible();
  await expect(restart).toHaveCount(0);
  expect(await page.evaluate(async () => (await import('/src/data/db.ts' as string)).sessions.toCollection().primaryKeys())).toEqual(keep.sort());
  await changeReadingTopic(page, '.combined-training', 'travel');
  await expect(progress).toHaveAttribute('aria-valuenow', '2');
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

for (const change of ['profile', 'session', 'pending restart'] as const) test(`a combined restart confirmation cannot follow a changed ${change}`, async ({ page }) => {
  if (change === 'pending restart') await page.route(/\/src\/data\/deletion\.ts(?:\?.*)?$/, async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${await response.text()}
restartPractice = async function() {
  await new Promise(resolve => window.releaseRestart = resolve);
  throw new Error('Synthetic delayed failure');
};` });
  });
  await page.goto('/today');
  await expect(page.locator('.combined-training .practice-card-action')).toBeVisible();
  const seed = (second: boolean) => page.evaluate(async ({ second, switchProfile }) => {
    const data = await import('/src/data/db.ts' as string);
    const reading = (await import('/tests/fixtures/content/a1-reading.json' as string)).default;
    const listening = (await import('/tests/fixtures/content/a1-listening.json' as string)).default;
    const profile = switchProfile ? 'second' : 'local-guest';
    if (switchProfile) await data.profiles.add({ id: profile, name: 'Synthetic profile', createdAt: new Date().toISOString() });
    const pair = await data.createCombinedPractice(reading, listening, profile);
    const id = pair[0].id, owner = 'synthetic';
    await data.claimSession(id, owner);
    if (second) {
      await data.submit(id, owner, 1);
      await data.advance(id, owner);
      await data.submit(id, owner, 2);
    } else await data.saveDraft(id, owner, 1);
    await data.releaseSession(id, owner);
    if (switchProfile) await data.settings.put({ key: 'activeProfile', value: profile });
    return [id, pair[1].id] as string[];
  }, { second, switchProfile: second && change !== 'session' });
  const first = await seed(false);
  await page.reload();
  const trigger = page.locator('.combined-training .practice-card-restart');
  const dialog = page.locator('.practice-restart-dialog');
  const confirm = dialog.locator('.primary');
  await trigger.click();
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAccessibleDescription(/阅读和听力会一起删除，包括已完成的部分/);
  if (change === 'pending restart') {
    await confirm.click();
    await expect(confirm).toBeDisabled();
  }
  const second = await seed(true);
  await expect(page.locator('.combined-training [role=progressbar]')).toHaveAttribute('aria-valuenow', '2');
  await expect(dialog).toHaveCount(0);
  await trigger.click();
  await expect(confirm).toBeEnabled();
  const ids = () => page.evaluate(async () => (await import('/src/data/db.ts' as string)).sessions.toCollection().primaryKeys());
  if (change === 'pending restart') {
    await page.evaluate(async () => {
      (window as unknown as { releaseRestart: () => void }).releaseRestart();
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    });
    await expect(dialog.locator('[role=alert]')).toHaveCount(0);
    await expect(dialog.locator('.button')).toBeFocused();
    expect(await ids()).toEqual([...first, ...second].sort());
  } else {
    await confirm.click();
    await expect(dialog).toHaveCount(0);
    expect(await ids()).toEqual(first.sort());
    if (change === 'profile') await expect(page.locator('.combined-training .practice-card-action')).toBeFocused();
  }
});
