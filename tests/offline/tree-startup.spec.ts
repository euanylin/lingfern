import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

test('an unvisited tree editor loads the local grammar, detector and notation offline', async ({ page, context }) => {
  await page.goto('/today');
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  const columns = await page.evaluate(async () => {
    const cached = (await Promise.all((await caches.keys()).map(async name => (await caches.open(name)).keys()))).flat();
    return cached.flatMap(request => new URL(request.url).pathname.match(/\/assets\/tree-language-(\d+)-[\w-]{8}\.js$/)?.slice(1) ?? []);
  });
  expect(columns.sort()).toEqual(['0','1','2']);
  const session = await context.newCDPSession(page);
  await session.send('Network.clearBrowserCache');
  await session.detach();
  await context.setOffline(true);

  await page.goto('/library/trees');
  const source = page.locator('#tree-source');
  const board = page.locator('.tree-board');
  await expect(source).toBeEnabled();
  await expect(board.locator('[data-tree-node]')).toHaveCount(29);
  // More than eight words exercises the full language detector.
  await source.fill('The little birds that arrived in the garden this morning are singing.');
  await source.press('Enter');
  await expect(board).toContainText('singing');
  await expect(page.locator('.tree-parser-result')).toHaveAttribute('data-parser','rules');
  await source.fill('[S [NP Orchids] [VP bloom]]');
  await source.press('Enter');
  await expect(board).toContainText('Orchids');
  expect(await page.pageErrors()).toEqual([]);
});
