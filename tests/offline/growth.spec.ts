import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
test('growth gallery, imports, local edits and a saved image survive a cold offline reload',async({page,context})=>{
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/today');
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  const open=async()=>{
    await page.goto('/settings');
    await page.locator('.growth-custom').click();
    await expect(page.locator('.growth-tile')).toHaveCount(40);
  };
  const apply=async()=>{
    await page.locator('.growth-bottom .primary').click();
    await expect(page.locator('.growth-studio')).toHaveCount(0);
    await page.goto('/today');
  };
  const current=page.locator('.today-growth .fern');
  await open();
  await page.locator('[data-work=cerberus]').click();
  await expect(page.locator('.growth-preview [data-art=cerberus]')).toBeVisible();
  await page.locator('[data-tab=appearance]').click();
  await page.locator('.growth-presets button').first().click();
  const styles=['starEyes','bandana','aurora','daisies'];
  for(const [i,value] of styles.entries()){
    await page.locator('.growth-choices .setting-trigger').nth(i).click();
    await page.locator('.setting-menu[data-open=true] [data-value="'+value+'"]').click();
  }
  await apply();
  await page.reload();
  await expect(current).toHaveAttribute('data-art','cerberus');
  await expect(current.locator('[data-scene=aurora] clipPath')).toHaveCount(1);
  await expect(current.locator('[data-eyelid] clipPath')).toHaveCount(4);
  const masks=await current.locator('clipPath').evaluateAll(nodes=>nodes.map(n=>n.id));
  expect(new Set(masks).size).toBe(5);
  await open();
  await page.locator('[data-tab=appearance]').click();
  for(const [i,value] of styles.entries())await expect(page.locator('.growth-choices .setting-trigger').nth(i)).toHaveAttribute('data-value',value);
  await page.locator('[data-tab=importTab]').click();
  await page.locator('.growth-exchange textarea').fill('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M4 80Q24 16 86 17Q91 89 4 80Z" fill="#6eb064"/></svg>');
  await page.getByRole('button',{name:'校验并预览'}).click();
  await expect(page.locator('.growth-preview [fill="#6eb064"]')).toBeAttached();
  await page.getByLabel('重命名').fill('Offline sprig');
  const [zip]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'导出 ZIP'}).click()]);
  await page.locator('.growth-exchange input[type=file]').first().setInputFiles({
    name:zip.suggestedFilename(),mimeType:'application/zip',buffer:await readFile(await zip.path()),
  });
  await expect(page.locator('.growth-bottom [role=status]')).toContainText('已更新草稿');
  await apply();
  await page.reload();
  await expect(current).toHaveAttribute('aria-label',/Offline sprig/);
  await expect(current.locator('[fill="#6eb064"]')).toBeAttached();
  await page.goto('/settings');
  await page.locator('.growth-custom').click();
  await page.locator('[data-tab=create]').click();
  await expect(page.getByRole('button',{name:'复制制作提示词'})).toBeEnabled();
  expect(errors).toEqual([]);
});
