import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
const catalogue = JSON.parse(readFileSync('public/resources/catalogue.json'));
const zh = JSON.parse(readFileSync('src/locales/zh-Hans/messages.json'));
const total = catalogue.sources.packs.length + catalogue.offline.groups.length;
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage({ locale: 'zh-CN' });
  await page.goto('http://127.0.0.1:8787/library');
  await expect(page.locator('.offline-install')).toHaveAttribute('aria-busy', 'false');
  await expect(page.locator('.offline-category h3')).toHaveText(['阅读', '听力', '参考资料']);
  const search = page.getByRole('textbox', { name: '搜索内容' });
  await search.fill('结构树');
  const trees = catalogue.offline.groups.filter(group => group.id.startsWith('tree-'));
  await expect(page.locator('.package-row')).toHaveCount(trees.length);
  for (const group of trees) {
    const name = zh.offlineInstall.names[group.id];
    const checkbox = page.getByRole('checkbox', { name, exact: true });
    const row = page.locator('.package-row').filter({ has: checkbox });
    const hasZip = catalogue.downloads.packs.some(pack => pack.id === group.id && pack.version === group.version);
    const model = await row.locator('.package-title bdi').innerText();
    assert(model && name.includes(model));
    await expect(row.locator('.tree-package-zip')).toHaveCount(hasZip ? 1 : 0);
    if (!hasZip) await expect(checkbox).toHaveAccessibleDescription(/无 ZIP 包/u);
  }
  await search.fill('WordNet');
  await expect(page.locator('.package-title')).toHaveText(['英英词典']);
  await search.fill('');
  // Wait for the unfiltered groups to return before enumerating collapsed topics.
  await expect(page.locator('.offline-category h3')).toHaveText(['阅读', '听力', '参考资料']);
  const closed = page.locator('.offline-source-group-toggle[aria-expanded=false]');
  while (await closed.count()) await closed.first().click();
  await expect(page.locator('.package-row')).toHaveCount(total);
  const names = await page.locator('.package-row input').evaluateAll(inputs => inputs.map(input =>
    input.getAttribute('aria-label') ?? document.getElementById(input.getAttribute('aria-labelledby'))?.textContent));
  assert.equal(new Set(names).size, total);
  await page.getByRole('button', { name: '全选', exact: true }).click();
  await expect(page.locator('.package-row input:checked')).toHaveCount(total);
  await page.locator('.resource-pack-tools summary').click();
  const links = await page.locator('.resource-pack-links a').evaluateAll(elements => elements.map(a => a.getAttribute('href')));
  assert.deepEqual(links.sort(), [...catalogue.sources.packs, ...catalogue.downloads.packs].map(pack => pack.path).sort());
  await page.getByRole('button', { name: '取消全选', exact: true }).click();
  const usage = page.locator('.package-row').filter({ hasText: '英语用法词典' });
  await usage.locator('input').check();
  const download = page.getByRole('button', { name: '下载所选资源', exact: true });
  assert.equal(await download.isEnabled(), true);
  await download.click();
  await page.waitForFunction(() => [...document.querySelectorAll('.package-row')].some(row => row.textContent.includes('英语用法词典') && row.textContent.includes('已安装')));
  assert.match(await usage.textContent(), /已安装/);
  await usage.locator('input').check();
  assert.equal(await page.getByRole('button', { name: '删除所选资源', exact: true }).isEnabled(), true);
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 812 });
    await page.goto('http://127.0.0.1:8787/settings');
    await expect(page.locator('#mcp a[href="/settings/assistant"]')).toHaveAccessibleName(zh.writing.assistant);
    assert.equal(await page.locator('.github-identity + .mcp-settings').count(), 1);
    assert.equal(await page.locator('a[href="/settings/ai"]').count(), 0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    if (width === 320) await page.screenshot({ path: 'output/playwright/mcp-320.png', fullPage: true });
    await page.goto('http://127.0.0.1:8787/library');
    await expect(page.locator('.offline-install')).toHaveAttribute('aria-busy', 'false');
    if (width === 320) await page.screenshot({ path: 'output/playwright/downloads-320.png', fullPage: true });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  }
  await page.goto('http://127.0.0.1:8787/settings/about');
  assert.equal(await page.getByText('No video assets are used in the current build.', { exact: true }).count(), 0);
  await page.goto('http://127.0.0.1:8787/settings#mcp');
  await expect(page.locator('#mcp .sharing-endpoint')).toHaveText('http://127.0.0.1:8787/mcp');
  assert.equal(new URL(page.url()).pathname, '/settings');
  await page.goto('http://127.0.0.1:8787/today');
  await page.getByRole('heading', { name: '今日', exact: true }).waitFor();
  console.log('PASS: catalogue inventory and ZIP links in three categories, actual selected download, eligible selection actions, MCP placement, removed copy, 今日 and three widths.');
} finally { await browser.close(); }
