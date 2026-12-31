import { expect, test, type Locator } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { lessonSchema } from '../../src/shared/content';
import { openSnapshot, completeWorkspace } from './workspace';
import { selectPicker } from './picker';

for (const level of ['b1', 'b2', 'c1', 'c2']) test(`${level} instructions stay English in all interface languages, including saved lessons`, async ({ page }) => {
  const lesson = lessonSchema.parse(JSON.parse(readFileSync(`tests/fixtures/content/${level}-reading.json`, 'utf8')));
  const question = lesson.materials[0].questions[0];
  if (!('options' in question)) throw Error('Expected isolated choice fixture');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/today');
  const row = page.locator('.task-row').filter({ has: page.getByRole('heading', { name: lesson.title['zh-Hans'], exact: true }) });
  await expect(row).toContainText(lesson.goal.en);
  await expect(row).not.toContainText(lesson.goal['zh-Hans']);
  await row.getByRole('button').click();
  await expect(page.getByRole('dialog')).toContainText(lesson.goal.en);
  await page.getByRole('dialog').locator('header button').click();
  await openSnapshot(page, `${level}-reading`);
  const url = page.url();
  const id = url.split('/').at(-1)!;
  for (const locale of ['zh-Hans', 'zh-Hant', 'en'] as const) {
    await page.goto('/settings');
    const label = await page.getByRole('button', { name: /^(语言|語言|Language):/ }).getAttribute('aria-label');
    await selectPicker(page, label!, locale);
    await page.goto(url);
    await expect(page.locator('.lead')).toHaveText(lesson.goal.en);
    await expect(page.locator('.lead')).toHaveAttribute('lang', 'en');
    await expect(page.locator('.teaching')).toHaveAttribute('lang', 'en');
    await page.locator('.teaching summary').click();
    await expect(page.locator('.teaching')).toContainText(lesson.teaching!.en);
    await expect(page.locator('.teaching')).toContainText('Before you start');
    await expect(page.locator('.teaching')).toContainText(lesson.workedExample!.en.replace(/^Unscored example:\s*/, ''));
    await expect(page.locator('.workspace-question')).toHaveCount(2);
  }
  await page.locator('.hint').first().click();
  await expect(page.locator('.hint-text')).toHaveText(question.hints![0].en);
  await expect(page.locator('.hint-text')).toHaveAttribute('lang', 'en');
  // Render English without changing legacy multilingual snapshots.
  expect(await page.evaluate(async id => {
    const { sessions } = await import('/src/data/db.ts' as string);
    return (await sessions.get(id)).lesson;
  }, id)).toEqual(lesson);
  await completeWorkspace(page, lesson);
  await expect(page.locator('.feedback')).toContainText(question.explanations[question.answer].en);
  await page.locator('.ai-handoff > summary').first().click();
  await expect(page.locator('.ai-preview').first()).toContainText(lesson.goal.en);
  await expect(page.locator('.ai-preview').first()).toContainText(question.explanations[question.answer].en);
  await page.goto('/progress');
  const history = page.locator('.history').filter({ has: page.getByRole('link', { name: new RegExp(lesson.title.en) }) });
  await history.locator('.history-records-toggle').click();
  await expect(history).toContainText(question.explanations[question.answer].en);
});

test('a private beginner example keeps its English language and direction beside translated guidance', async ({ page }) => {
  await page.goto('/settings'); await selectPicker(page, '语言', 'ar');
  const lesson = lessonSchema.parse(JSON.parse(readFileSync('tests/fixtures/content/a1-reading.json', 'utf8')));
  lesson.teaching = { en: 'Listen again.', 'zh-Hans': 'Listen again.', 'zh-Hant': 'Listen again.' };
  lesson.workedExample = { en: 'An unlisted example remains in its original English.', 'zh-Hans': 'An unlisted example remains in its original English.', 'zh-Hant': 'An unlisted example remains in its original English.' };
  const id = await page.evaluate(async lesson => (await (await import('/src/data/db.ts' as string)).createSession(lesson)).id, lesson);
  await page.goto(`/learn/${id}`);
  const teaching = page.locator('.teaching'); await expect(teaching).toHaveAttribute('lang', 'ar'); await teaching.locator('summary').click();
  const example = teaching.locator('p').last(); await expect(example).toHaveText(lesson.workedExample.en);
  await expect(example).toHaveAttribute('lang', 'en'); await expect(example).toHaveCSS('direction', 'ltr');
  expect(await page.evaluate(async id => (await (await import('/src/data/db.ts' as string)).sessions.get(id)).lesson, id)).toEqual(lesson);
});

test('feedback follows the selected explanation across review, sharing and history', async ({ page }) => {
  await page.goto('/settings');
  await selectPicker(page, '语言', 'ar');
  const lesson = lessonSchema.parse(JSON.parse(readFileSync('tests/fixtures/content/a1-reading.json', 'utf8')));
  const [first, second] = lesson.materials[0].questions;
  if (!('options' in first && 'options' in second && first.answer && second.answer)) throw Error('Expected two noninitial choices');
  const original = 'An unlisted explanation stays in English.';
  first.explanations[0].en = original;
  first.explanations[first.answer].en = 'Listen again.';
  second.explanations[0].en = 'Listen again.';
  second.explanations[second.answer].en = original;
  first.hints![0].en = 'A private hint stays in English.';
  first.hints![1].en = 'Listen again.';
  const translated: string = JSON.parse(readFileSync('src/locales/ar/teaching.json', 'utf8'))['Listen again.'];
  const id = await page.evaluate(async lesson => (await (await import('/src/data/db.ts' as string)).createSession(lesson)).id, lesson);
  await page.goto(`/learn/${id}`);
  await page.locator('.hint').first().click();
  const hints = page.locator('.hint-text');
  await expect(hints.first()).toHaveAttribute('lang', 'en');
  await expect(hints.first()).toHaveAttribute('dir', 'ltr');
  await page.locator('.hint').first().click();
  await expect(hints.last()).toHaveText(translated);
  await expect(hints.last()).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('.teaching summary')).toHaveAttribute('lang', 'ar');
  await completeWorkspace(page, lesson);
  const check = async (items: Locator) => {
    for (const [text, lang, direction] of [[translated, 'ar', 'rtl'], [original, 'en', 'ltr']] as const) {
      const row = items.getByText(text, { exact: true });
      await expect(row).toHaveAttribute('lang', lang);
      await expect(row).toHaveCSS('direction', direction);
    }
  };
  const reviews = page.locator('.workspace-review');
  await check(reviews);
  await reviews.first().locator('.ai-handoff > summary').click();
  await expect(reviews.first().locator('.ai-preview')).toContainText(translated);
  await page.goto('/progress');
  await page.locator('.history-records-toggle').first().click();
  await check(page.locator('.history-entry-records > section'));
  expect(await page.evaluate(async id => (await (await import('/src/data/db.ts' as string)).sessions.get(id)).lesson, id)).toEqual(lesson);
});
