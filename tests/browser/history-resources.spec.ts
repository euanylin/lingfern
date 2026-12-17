import { expect, test } from '@playwright/test';
import { showLearningPane } from './learning-pane';

test('offline Worker history resolves split sources, shares installation and retains summaries', async ({ page, context }) => {
  test.setTimeout(90_000);
  const base = 'http://127.0.0.1:8787';
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto(base + '/today');
  await expect(page.getByRole('heading', { name: '今日', exact: true })).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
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
        if (++count === 1) return new Promise((_, reject) => init?.signal?.addEventListener('abort', () => reject(init.signal?.reason)));
        return new Response('corrupt');
      }
      return original(input, init);
    };
  });
  await button.click();
  await expect(button).toHaveText('取消');
  await button.click();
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
