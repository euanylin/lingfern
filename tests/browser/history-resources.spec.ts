import { expect, test, type Page } from '@playwright/test';
import type { Lesson } from '../../src/shared/content';
import { signedNumberReading } from '../fixtures/workspace-lessons';
import { showLearningPane } from './learning-pane';
import { holdEnter } from './keyboard';

for (const supported of [true, false]) test(`history rechecks a saved exercise against current scoring, supported=${supported}`, async ({ page }) => {
  await page.goto('/today');
  await expect(page.getByRole('heading', { name: '今日', exact: true })).toBeVisible();
  const previous = await page.evaluate(async ({ raw, supported }) => {
    const { createSession, claimSession, saveWorkspaceDraft, submitWorkspace, sessions } = await import('/src/data/db.ts' as string);
    const { sha256Hex } = await import('/src/shared/digest.ts' as string);
    const { id, lesson } = await createSession(raw);
    const [first, second] = lesson.materials;
    const completion = first.questions[0];
    await claimSession(id, 'owner');
    await saveWorkspaceDraft(id, 'owner', completion.id, '-5.75');
    await saveWorkspaceDraft(id, 'owner', second.questions[0].id, ['-$5', '+€6']);
    await submitWorkspace(id, 'owner');
    if (supported) completion.accepted.push('-5.75');
    else first.blocks[0].text = completion.answer = completion.accepted[0] = '!!!!!!';
    const contentHash = await sha256Hex(JSON.stringify(lesson));
    await sessions.update(id, { lesson, contentHash, itemHashes: undefined });
    return id;
  }, { raw: signedNumberReading(true), supported });
  await page.goto('/progress');
  const history = page.locator('.history-grid .history');
  await history.locator('.history-records-toggle').click();
  await history.locator('.history-practice').click();
  if (supported) {
    await expect(page).toHaveURL(/\/learn\//);
    expect(page.url()).not.toContain(previous);
    await expect(page.locator('.completion-answer textarea')).toBeEmpty();
  } else {
    await expect(history.getByRole('alert')).toHaveText('材料不可用');
    await expect(page).toHaveURL(/\/progress$/);
  }
});

async function seedReadingPair(page: Page) {
  await page.goto('/today');
  const lesson = await page.evaluate(async () => {
    const { sentencePolarityLesson } = await import('/src/core/beginnerListening.ts' as string);
    const sources = await (await fetch('/audio/a1-sentences/SENTENCES.json')).json();
    const saved: Lesson = sentencePolarityLesson(sources, new Set(), 1, 'reading');
    const { syncEvents } = await import('/src/data/db.ts' as string);
    const events = saved.materials.flatMap(({ rootId, title, questions: [question] }, index) => {
      const event = { profileId: 'local-guest', deviceId: 'history-reader', occurredAt: '2026-11-18T11:48:00.000Z' };
      const common = { sessionId: 'read-pair', recordId: 'read-' + index, questionId: question.id, rootId, contentHash: 'b'.repeat(64) };
      return [
        { ...event, id: 'read-question-' + index, type: 'completion', counter: index + 1,
          payload: { ...common, goalId: saved.goalId, skill: saved.skill, level: saved.targetLevel, mode: 'practice', correct: false,
            assistance: { hintLevel: 0, dictionaryUsed: false, audioCompleted: false, playbackRequests: 0 } } },
        { ...event, id: 'read-selection-' + index, type: 'submitted_answer', counter: index + 3,
          payload: { ...common, title, prompt: question.prompt, answer: 0, selection: 'No' } },
      ];
    });
    await syncEvents.bulkAdd(events);
    return saved;
  });
  await page.goto('/progress');
  const rows = page.locator('.history-grid > .history-summary');
  await expect(rows).toHaveCount(2);
  return { rows, lesson };
}

test('A1 reading summaries replay the saved question pair without a recording download', async ({ page }) => {
  const { rows, lesson } = await seedReadingPair(page);
  for (const material of lesson.materials) {
    const entry = rows.filter({ hasText: material.title });
    await entry.locator('.history-records-toggle').click();
    await expect(entry.locator('.history-answer')).toHaveText('No');
    await expect(entry.locator('.history-practice')).toBeEnabled();
    await expect(entry.locator('.history-installed')).toHaveCount(0);
  }
  await rows.last().locator('.history-practice').click();
  await expect(page).toHaveURL(/\/learn\//);
  await expect(page.locator('.workspace-player-bar')).toHaveCount(0);
  const prompts = await page.evaluate(async () => {
    const { sessions } = await import('/src/data/db.ts' as string);
    const session = await sessions.get(location.pathname.split('/').at(-1));
    return session.lesson.materials.map((m: { questions: { prompt: string }[] }) => m.questions[0].prompt);
  });
  expect(prompts.sort()).toEqual(lesson.materials.map(m => m.questions[0].prompt).sort());
});

test('only the last selected history summary can open a session while both lessons are loading', async ({ page }) => {
  await page.route(/\/src\/data\/historyPractice\.ts(?:\?.*)?$/, async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${await response.text()}
const regenerate = historyLesson;
window.releases = [];
historyLesson = async (...args) => {
  await new Promise(resolve => window.releases.push(resolve));
  return regenerate(...args);
};` });
  });
  const { rows } = await seedReadingPair(page);
  const buttons = rows.locator('.history-summary-label');
  for (const i of [0, 1]) {
    await expect(rows.nth(i).locator('.history-summary-label')).not.toHaveAttribute('aria-expanded', /.+/);
    await buttons.nth(i).click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { releases?: unknown[] }).releases?.length)).toBe(i + 1);
  }
  const release = (i: number) => page.evaluate(index => (window as unknown as { releases: (() => void)[] }).releases[index](), i);
  await release(0);
  await expect(buttons.first()).toBeEnabled();
  await expect(page).toHaveURL(/\/progress$/);
  expect(await page.evaluate(async () => (await import('/src/data/db.ts' as string)).sessions.count())).toBe(0);
  await release(1);
  await expect(page).toHaveURL(/\/learn\//);
  expect(await page.evaluate(async () => (await import('/src/data/db.ts' as string)).sessions.count())).toBe(1);
});

async function seedHistory(page: Page) {
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const open = indexedDB.open('lingfern');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result, tx = db.transaction('syncEvents', 'readwrite');
      const article = 'frontiers-article-10.3389-frym.2019.00009';
      const book = 'gutenberg-book-955';
      for (const [index, rootId] of [book, article, article, book].entries()) {
        const id = rootId === article ? '5e6d04fbcd5587ef099701cedbeaa2bf0814282d61f4bc8c9e5479419006f076'
          : index === 0 ? 'c8c9dfe5caaf71705e3e1a7e731c788e15231a53103caf391d6630012dfbc3e5' : '0'.repeat(64);
        tx.objectStore('syncEvents').add({
          profileId: 'local-guest', deviceId: 'history-device', counter: index + 1, id: 'event-' + index,
          type: 'completion', occurredAt: '2026-11-18T11:48:00.000Z',
          payload: { sessionId: 'remote-' + index, recordId: 'record-' + index, questionId: 'corpus-' + id + '-restore',
            rootId, goalId: 'synthetic-history', skill: rootId === article ? 'reading' : 'listening',
            level: 'B2', mode: 'practice', contentHash: 'a'.repeat(64), correct: true,
            assistance: { hintLevel: 1, dictionaryUsed: false, audioCompleted: false, playbackRequests: 2 } },
        });
      }
      tx.objectStore('syncEvents').add({
        profileId: 'local-guest', deviceId: 'history-device', counter: 5, id: 'synthetic-answer',
        type: 'submitted_answer', occurredAt: '2026-11-18T11:48:00.000Z',
        payload: { sessionId: 'remote-0', recordId: 'record-0', rootId: book, contentHash: 'a'.repeat(64),
          questionId: 'corpus-c8c9dfe5caaf71705e3e1a7e731c788e15231a53103caf391d6630012dfbc3e5-restore',
          title: 'The Patchwork Girl of Oz', prompt: 'Which place does the speaker mention?', answer: 0, selection: 'The garden' },
      });
      // Two questions from a pre-snapshot exercise. Neither has a local
      // session. A wrong submitted answer must not determine the new gap.
      const excerpts = [
        ['697', '279cdd9dfd465643a6df32abc0d2faff22fcded80ec0e97b44d7da9b283b8d55', 'the ________ could scarcely believe'],
        ['6955', '9db7eb6449410e91ed31fc4a82242b0a7bfa07b62ea93caca8791408897c7f94', 'he ________ dusted'],
      ];
      for (const [index, [book, hash, gap]] of excerpts.entries()) {
        const base = { profileId: 'local-guest', deviceId: 'history-device', occurredAt: '2026-11-17T11:48:00.000Z' };
        const common = { sessionId: 'legacy-pair', recordId: 'legacy-' + index, questionId: 'corpus-' + hash + '-restore',
          rootId: 'gutenberg-book-' + book, contentHash: 'c'.repeat(64) };
        tx.objectStore('syncEvents').add({ ...base, type: 'completion', counter: 6 + index, id: 'old-record-' + index,
          payload: { ...common, goalId: 'synthetic', skill: 'listening', mode: 'practice', level: 'B2', correct: false,
            assistance: { hintLevel: 0, dictionaryUsed: false, audioCompleted: true, playbackRequests: 1 } } });
        tx.objectStore('syncEvents').add({ ...base, type: 'submitted_answer', counter: 8 + index, id: 'old-answer-' + index,
          payload: { ...common, title: index ? 'The Prince and Betty' : 'The Light Princess',
            prompt: 'Listen and complete the sentence:\n' + gap, answer: 'incorrect' } });
      }
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    };
  }));
}

test('history retries a failed catalogue when the connection returns before the error', async ({ page }) => {
  await page.goto('/settings');
  await expect(page.locator('.settings-page')).toBeVisible();
  await seedHistory(page);
  await page.addInitScript(() => Object.defineProperty(navigator, 'onLine', { value: false, configurable: true }));
  const pending = Promise.withResolvers<void>();
  await page.route('**/resources/catalogue.json', async route => {
    await pending.promise;
    await route.abort('internetdisconnected');
  }, { times: 1 });
  const requested = page.waitForRequest('**/resources/catalogue.json');
  await page.goto('/progress');
  const book = page.locator('.history-grid>.history-summary').first();
  try {
    await book.locator('.history-summary-label').click();
    await expect(book).toContainText('The Patchwork Girl of Oz');
    await requested;
    await page.evaluate(() => {
      Reflect.deleteProperty(navigator, 'onLine');
      window.dispatchEvent(new Event('online'));
    });
  } finally { pending.resolve(); }
  await expect(book.locator('.history-download button')).toBeEnabled();
});

test('offline Worker history resolves split sources, shares installation and retains summaries', async ({ page, context }) => {
  test.setTimeout(90_000);
  const base = 'http://127.0.0.1:8787';
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto(base + '/today');
  await expect(page.getByRole('heading', { name: '今日', exact: true })).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await seedHistory(page);
  await page.goto(base + '/progress');
  const rows = page.locator('.history-grid>.history-summary');
  const book = rows.first(), article = rows.nth(1);
  await expect(book).toContainText('The Patchwork Girl of Oz');
  await expect(article).toContainText('Action Recognition Happens Very Quickly in the Human Brain');
  await book.locator('.history-summary-label').press('Enter');
  await expect(book.locator('.history-answer')).toHaveText('The garden');
  await expect(book).not.toContainText('使用帮助后答对');
  await expect(book).not.toContainText('仅同步摘要');
  await expect(book.locator('.history-summary-label')).toHaveCSS('box-shadow', 'none');
  await expect(book.locator('.history-summary-label')).toHaveCSS('outline-style', 'none');
  const button = book.locator('.history-download button');
  await button.hover();
  await expect.poll(() => button.evaluate(el => new DOMMatrix(getComputedStyle(el).transform).a)).toBeCloseTo(1.025, 2);
  await page.screenshot({ path: 'output/playwright/history-sources-desktop.png' });
  await rows.nth(3).locator('.history-records-toggle').click();
  await expect(rows.nth(3).locator('.history-entry-records')).toBeVisible();
  await expect(rows.nth(3).locator('.history-download')).toHaveCount(0);

  // Delay only the ZIP so cancellation and an integrity failure are deterministic.
  await page.evaluate(() => {
    const original = window.fetch;
    let count = 0;
    window.fetch = async (input, init) => {
      if (String(input).includes('/source-packs/listening-literature-3dc6c2d99072.zip')) {
        if (++count === 1) {
          performance.mark('history-zip-request');
          return new Promise((_, reject) => init?.signal?.addEventListener('abort', () => reject(init.signal?.reason)));
        }
        return new Response('corrupt');
      }
      return original(input, init);
    };
  });
  await button.focus();
  await holdEnter(page, async () => {
    await page.waitForFunction(() => performance.getEntriesByName('history-zip-request').length > 0);
  });
  await expect(button).toHaveText('取消');
  await button.press('Enter');
  await expect(button).toContainText('下载');
  await button.click();
  await expect(book.getByRole('alert')).toContainText('下载或校验失败');
  await book.locator('.history-records-toggle').click();
  await page.setViewportSize({ width: 320, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const row of [article, rows.nth(2)]) await row.locator('.history-summary-label').click();
  const install = article.locator('.history-download button');
  await expect(install).toHaveCSS('transition-duration', '0s');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'output/playwright/history-sources-mobile.png', fullPage: true });
  await install.click();
  await expect(rows.locator('.history-installed')).toHaveCount(2, { timeout: 25_000 });
  const first = rows.nth(4), second = rows.nth(5);
  await first.locator('.history-summary-label').click();
  await first.locator('.history-download button').click();
  await expect(first.locator('.history-practice')).toBeEnabled({ timeout: 25_000 });
  await context.setOffline(true);
  await page.reload();
  await expect(article).toContainText('Action Recognition Happens Very Quickly');
  await article.locator('.history-records-toggle').click();
  await expect(article.locator('.history-installed')).toContainText('已安装');
  await book.locator('.history-summary-label').click();
  await expect(button).toBeDisabled();
  await expect(book.locator('.history-answer')).toHaveText('The garden');
  await expect(rows.locator('a')).toHaveCount(0);
  await article.locator('.history-practice').click();
  await showLearningPane(page, 'question');
  await expect(page.locator('.workspace-question').getByRole('textbox').first()).toBeEditable();
  await page.goto(base + '/progress');
  await first.locator('.history-records-toggle').click();
  await expect(first.locator('.history-answer')).toHaveText('incorrect');
  await expect(first.locator('.history-practice')).toBeEnabled();
  await first.locator('.history-summary-label').click();
  const input = page.locator('.workspace-question').getByRole('textbox').first();
  await expect(page.locator('.workspace-question').first()).toContainText('the ________ could scarcely believe');
  await expect(page.locator('h1')).toContainText('The Light Princess · The Prince and Betty');
  await page.locator('.audio-play').click();
  await expect.poll(() => page.locator('audio').evaluate((el: HTMLAudioElement) => el.currentTime)).toBeGreaterThan(0);
  await expect(input).toHaveValue('');
  await input.fill('Offline draft');
  const url = page.url();
  await page.getByRole('link', { name: '离开任务' }).click();
  await expect(page).toHaveURL(base + '/today');
  await page.goto(base + '/progress');
  await first.locator('.history-summary-label').click();
  await expect(page).toHaveURL(url);
  await expect(input).toHaveValue('Offline draft');
  await page.goto(base + '/progress');
  await second.locator('.history-summary-label').click();
  await expect(page.locator('.workspace-question').first()).toContainText('he ________ dusted');
  await expect(input).toBeEditable();
});
