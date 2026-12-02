import { completeWorkspace, focusQuestion, openSnapshot } from './workspace';
import { confirmTask } from './task-start';
import { expect, test } from '@playwright/test';

test('Today emphasizes the latest saved draft after revisiting older practice', async ({ page }) => {
  const reading = await openSnapshot(page, 'a1-reading');
  const answer = async (snapshot: typeof reading, index: number) => {
    const section = await focusQuestion(page, snapshot.lesson, 0);
    await section.getByRole('radio').nth(index).check();
    await expect.poll(() => page.evaluate(async ({ id, questionId }) => {
      const { sessions } = await import('/src/data/db.ts' as string);
      return (await sessions.get(id)).workspace?.drafts[questionId];
    }, { id: snapshot.id, questionId: snapshot.lesson.materials[0].questions[0].id })).toBe(index);
  };
  await answer(reading, 0);
  const listening = await openSnapshot(page, 'a1-listening');
  await answer(listening, 0);
  await page.goto('/today');
  const primary = page.locator('.today-grid .practice-card:has(.practice-card-action.primary)');
  await expect(primary).toHaveAttribute('data-skill', 'listening');
  await page.goto(`/learn/${reading.id}`);
  await answer(reading, 1);
  await page.goto('/today');
  await expect(primary).toHaveAttribute('data-skill', 'reading');
});

test('Today uses saved reading evidence without changing the listening starting example', async ({ page }) => {
  await page.goto('/today');
  await expect(page.locator('.primary-task.reading-task').getByRole('heading', { name: '阅读', exact: true })).toBeVisible();
  await page.locator('.primary-task.reading-task').getByRole('button', { name: '开始', exact: true }).click(); await confirmTask(page);
  await completeWorkspace(page);
  const back = page.getByRole('link', { name: '返回今日' });
  await expect(back).toHaveText('←'); await expect(back).toHaveCSS('text-decoration-line', 'none');
  await back.click();
  await page.locator('.primary-task.reading-task').getByRole('button', { name: '开始', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: '配对活动安排', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '关闭' }).click();
  await page.locator('.primary-task:not(.reading-task):not(.combined-training)').getByRole('button', { name: '开始', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: '听出日常物品', exact: true })).toBeVisible();
});

test('Tasks clearly states that independent checks cannot start without reviewed unfamiliar material', async ({ page }) => {
  await page.goto('/today');
  await expect(page.locator('.task-catalogue-list .task-row').first()).toBeVisible();
  await expect(page.getByRole('button', { name: '模式', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: '开始测试', exact: true })).toHaveCount(0);
});
