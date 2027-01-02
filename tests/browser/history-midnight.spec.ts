import { expect, test } from '@playwright/test';

test.describe('local history dates', () => {
  test.use({ locale: 'zh-CN', reducedMotion: 'reduce' });

  for (const path of ['/progress', '/library/history']) test(`${path} refreshes every date across midnight and on wake`, async ({ page, browserName }) => {
    const session = browserName === 'chromium' ? await page.context().newCDPSession(page) : undefined;
    await session?.send('Emulation.setTimezoneOverride', { timezoneId: 'Asia/Shanghai' });
    const midnight = await page.evaluate(() => new Date(2026, 11, 30).getTime());
    // An unrelated session refresh must not make a stale date pass.
    await page.route('**/api/session', route => route.fulfill({ json: { account: null, syncAvailable: false } }));
    await page.clock.install({ time: midnight - 10 * 60_000 });
    await page.goto('/today');
    await expect(page.locator('.today-home')).toBeVisible();
    await page.clock.pauseAt(midnight - 5 * 60_000);
    await page.evaluate(async path => {
      if (path === '/progress') {
        const { createSession, claimSession, submit, releaseSession } = await import('/src/data/db.ts' as string);
        const { default: lesson } = await import('/tests/fixtures/content/a1-reading.json' as string);
        const lessonSession = await createSession(lesson);
        await claimSession(lessonSession.id, 'fixture');
        await submit(lessonSession.id, 'fixture', 1);
        await releaseSession(lessonSession.id, 'fixture');
        await createSession(lesson);
      } else {
        const { recordLookup } = await import('/src/data/lookupHistory.ts' as string);
        await recordLookup('local-guest', 'dictionary', 'apple');
        await recordLookup('local-guest', 'dictionary', 'pear');
      }
    }, path);
    await page.clock.resume();
    await page.goto(path);
    const times = page.locator('.history-entry-heading time, .lookup-history-list time'), first = page.locator('.history-records-toggle').first();
    const detail = page.locator('.history-entry-records time');
    const today = ['今天 23:55', '今天 23:55'];
    await expect(times).toHaveText(today);
    if (path === '/progress') {
      for (const button of await page.locator('.history-records-toggle').all()) await button.click();
      await expect(detail).toHaveText('2026/12/29 23:55:00');
    }
    await page.clock.fastForward(7 * 60_000);
    await expect(times).toHaveText(['2026/12/29 23:55', '2026/12/29 23:55']);
    if (path === '/progress') await expect(first).toHaveAttribute('aria-expanded', 'true');

    // A sleeping tab can miss its scheduled check, and a corrected clock can go backwards.
    await page.clock.setSystemTime(midnight - 2 * 60_000);
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(times).toHaveText(today);

    // Chromium can also change the display time zone without changing the day.
    if (!session) return;
    await session.send('Emulation.setTimezoneOverride', { timezoneId: 'America/New_York' });
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(times).toHaveText(['今天 10:55', '今天 10:55']);
    if (path === '/progress') await expect(detail).toHaveText('2026/12/29 10:55:00');
  });
});
