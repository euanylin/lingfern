import { expect, test } from '@playwright/test';
import { openWritingPanels } from './writing-workspace';

const origin = 'http://127.0.0.1:8787';
test.use({ serviceWorkers: 'block' });
test.beforeEach(async ({ page }) => {
  await page.route('**/api/ai/agents*', route => route.fulfill({ json: { authorized: false, channels: [] } }));
});

test('the Agent card waits for initial discovery before expanding its controls', async ({ page }) => {
  const discovery = Promise.withResolvers<void>();
  await page.route('**/api/ai/agents*', async route => {
    await discovery.promise;
    await route.fulfill({ json: { authorized: false, channels: [] } });
  });
  await page.goto(origin + '/settings/assistant');
  const agent = page.locator('.agent-settings');
  const summary = agent.locator('summary');
  const height = await agent.evaluate(element => element.getBoundingClientRect().height);
  try {
    await summary.click();
    await expect(agent).toHaveJSProperty('open', true);
    await expect(agent).not.toHaveAttribute('data-expanded');
    await expect(agent.locator('.agent-fields')).toBeHidden();
    expect(await agent.evaluate(element => element.getBoundingClientRect().height)).toBeCloseTo(height, 0);
  } finally { discovery.resolve(); }
  await expect(agent.locator('.sharing-endpoint')).toBeVisible();
  await expect(agent).not.toHaveAttribute('data-expanded');
  await expect(agent.getByRole('button', {name:'复制接入提示词'})).toBeEnabled();
});

for (const width of [390, 1280]) test('API and Agent controls reverse without moving their hit areas at ' + width, async ({ page }) => {
  await page.setViewportSize({ width, height: 820 });
  await page.goto(origin + '/settings/assistant');
  const add = page.locator('.writing-add-credential');
  await expect(add).toBeVisible();
  const box = (await add.boundingBox())!;
  const click = () => page.mouse.click(box.x + 12, box.y + box.height / 2);
  await click();
  await expect(add).toHaveAttribute('aria-expanded', 'true');
  expect(await add.boundingBox()).toEqual(box);
  await click();
  await expect(add).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('.writing-model-form')).toHaveCount(0);

  const agent = page.locator('.agent-settings');
  await agent.scrollIntoViewIfNeeded();
  const heights = await agent.evaluate(async element => {
    const summary = element.querySelector('summary')!;
    const frame = () => new Promise(requestAnimationFrame);
    const height = () => element.getBoundingClientRect().height;
    const initial = height();
    summary.click();
    await frame();
    const motion = element.getAnimations()[0];
    motion.pause();
    motion.currentTime = 60;
    const partial = height();
    summary.click();
    const reversed = height();
    await frame();
    summary.click();
    await frame();
    return { initial, partial, reversed };
  });
  expect(heights.partial).toBeGreaterThan(heights.initial + 10);
  expect(heights.reversed).toBeCloseTo(heights.partial, 0);
  await expect(agent).not.toHaveAttribute('data-expanded');
  await expect(agent).toHaveJSProperty('open', true);
  await expect(agent.locator('[inert]')).toHaveCount(0);
  await agent.evaluate(async element => {
    element.querySelector('summary')!.click();
    await new Promise(requestAnimationFrame);
    element.getAnimations()[0].pause();
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(agent).not.toHaveAttribute('data-expanded');
  await expect(agent).toHaveJSProperty('open', false);
  expect(await agent.evaluate(el => el.getAnimations().length)).toBe(0);
  await agent.locator('summary').click();
  await expect(agent).toHaveJSProperty('open', true);
  expect(await agent.evaluate(el => el.getAnimations().length)).toBe(0);
});

for (const surface of ['writing', 'trees', 'growth']) test('MCP stays in the model settings rail and preserves the draft in ' + surface, async ({ page }) => {
  await page.setViewportSize({ width: surface === 'trees' ? 1280 : 390, height: 820 });
  const growth = surface === 'growth';
  const panel = page.locator(growth ? '.growth-create' : surface === 'writing' ? '#writing-assistant' : '#structure-assistant');
  if (growth) {
    await page.goto(origin + '/settings/growth');
    await page.locator('[data-tab=create]').click();
  } else if (surface === 'writing') {
    await page.goto(origin + '/writing');
    await openWritingPanels(page, 'assistant');
  } else {
    await page.goto(origin + '/library/trees');
    await page.getByRole('button', { name: 'AI 助手', exact: true }).click();
  }
  const draft = panel.locator('.writing-chat-compose textarea');
  await draft.fill('Unsaved synthetic question');
  const open = async () => {
    if (!growth) await panel.getByRole('button', { name: '助手设置' }).click();
    await panel.getByRole(growth ? 'button' : 'menuitem', { name: 'MCP 服务' }).click();
  };
  await open();
  const settings = panel.getByRole('region', { name:'MCP 服务' });
  const heading = settings.getByRole('heading',{name:'外部 Agent'});
  const tools = settings.getByRole('heading',{name:'外部工具'});
  const back = panel.getByRole('button', {name:/^返回/});
  await expect(back).toBeFocused();
  await expect(page.locator('dialog.assistant-mcp')).toHaveCount(0);
  if (!growth) await expect(panel.locator('.writing-chat-title h2')).toHaveText('MCP 服务');
  await expect(draft).toBeHidden();
  const url = settings.locator('input[type=url]');
  await expect(heading).toBeVisible();
  await expect(tools).toBeVisible();
  await expect(settings.locator('details,summary,[aria-expanded]')).toHaveCount(0);
  await expect(settings.locator('.sharing-endpoint')).toHaveText(origin+'/mcp');
  await expect(settings.getByRole('button',{name:'复制接入提示词'})).toBeEnabled();
  await expect(url).toBeEditable();
  await settings.evaluate(el => Promise.allSettled(document.getAnimations().filter(a =>
    a.effect instanceof KeyframeEffect && a.effect.target instanceof Element &&
    (a.effect.target.contains(el) || el.contains(a.effect.target)) && a.effect.getTiming().iterations !== Infinity
  ).map(a => a.finished)));
  const position = () => heading.evaluate(el => (el as HTMLElement).offsetTop);
  const top = await position();
  for (let i = 0; i < 3; i++) {
    await heading.click();
    await tools.click();
  }
  expect(await position()).toBe(top);
  await expect(settings.locator('.agent-fields')).toBeVisible();
  await expect(url).toBeEditable();
  await url.fill('https://synthetic.example/mcp');
  await expect(settings.locator('.mcp-controls')).toBeVisible();
  const token = settings.getByLabel('MCP 令牌');
  await token.fill('one-use-only');
  expect(await position()).toBe(top);
  await token.press('Escape');
  await expect(settings).toHaveCount(0);
  await expect(draft).toBeVisible();
  await expect(draft).toHaveValue('Unsaved synthetic question');
  await open();
  await expect(url).toHaveValue('');
  await url.fill('https://synthetic.example/mcp');
  await expect(token).toHaveValue('');
  await back.click();
  await expect(settings).toHaveCount(0);
  await expect(draft).toHaveValue('Unsaved synthetic question');
  await expect(page.locator('dialog.assistant-mcp')).toHaveCount(0);
  expect(await page.pageErrors()).toEqual([]);
});

test('rapid mode changes and picker reversals keep the selected Agent model', async ({ page }) => {
  await page.route('**/api/ai/agents*', route => route.fulfill({ json: { authorized: true, channels: [{
    id: '83265448-a98f-4fe2-95d9-5781770024c4', name: 'Synthetic',
    models: [{ agent: 'external', model: 'test-fast', fast: true, effort: { levels: ['low', 'high'] } }],
  }] } }));
  await page.goto(origin + '/settings/assistant');
  const agent = page.locator('.agent-settings');
  await agent.locator('summary').click();
  await agent.locator('.setting-trigger').click();
  await agent.getByRole('option', { name: /test-fast/ }).click();
  await expect(page.getByRole('button', { name: /^全局默认模型: test-fast/ })).toBeVisible();

  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'assistant');
  const panel = page.locator('#writing-assistant');
  await panel.locator('.writing-compose-options .setting-trigger').click();
  const bolt = panel.locator('.model-fast');
  await expect(bolt).toBeVisible();
  await expect(bolt.locator('svg')).toHaveCSS('transition-property', /fill/);
  await bolt.evaluate(el => { for (let i = 0; i < 7; i++) (el as HTMLButtonElement).click(); });
  await expect(bolt).toHaveAttribute('aria-pressed', 'true');
  const opacity = await panel.locator('.setting-menu').evaluate(async menu => {
    const pane = menu.querySelector('.setting-menu-scroll')!;
    menu.querySelector<HTMLButtonElement>('.writing-effort-heading')!.click();
    await new Promise(requestAnimationFrame);
    const motion = pane.getAnimations().find(a => a.id === 'picker-page')!;
    motion.pause();
    motion.currentTime = 65;
    const before = Number(getComputedStyle(pane).opacity);
    menu.querySelector<HTMLButtonElement>('.setting-menu-title')!.click();
    await new Promise(requestAnimationFrame);
    return [before, Number(getComputedStyle(pane).opacity)];
  });
  expect(opacity[1]).toBeGreaterThanOrEqual(opacity[0] - .01);
  await expect(bolt).toHaveAttribute('aria-pressed', 'true');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(bolt.locator('svg')).toHaveCSS('transition-duration', '0s');
  await panel.locator('.writing-effort-heading').click();
  expect(await panel.locator('.setting-menu-scroll').evaluate(el => el.getAnimations().some(a => a.id === 'picker-page'))).toBe(false);
});

test('narrow model controls keep the label readable and the full model ID available in the menu', async ({browser}) => {
  const model = 'synthetic/' + 'm'.repeat(90);
  for (const locale of ['zh-CN', 'en', 'fr', 'ar']) {
    const context = await browser.newContext({locale, serviceWorkers:'block', viewport:{width:320,height:700}, reducedMotion:'reduce'});
    try {
      const page = await context.newPage();
      await page.route('**/api/session', route=>route.fulfill({json:{account:null,syncAvailable:false}}));
      await page.route('**/api/ai/agents*', route=>route.fulfill({json:{authorized:true,channels:[{
        id:'f507cc43-2bf7-4312-87b8-aea708335dc8',name:'Synthetic',models:[{agent:'external',model},{agent:'external',model:'reading-alternate'}],
      }]}}));
      await page.goto(origin+'/settings/assistant');
      const card=page.locator('.agent-settings');
      await card.locator('summary').click();
      const picker=card.locator('.setting-trigger');
      await picker.click();
      await page.getByRole('option',{name:new RegExp(model)}).click();
      await expect(picker).toHaveAttribute('data-value','mcp/external/'+model);
      const measure=await picker.evaluate(el=>{
        const label=el.querySelector('.setting-field-label')!, value=el.querySelector('bdi')!;
        const lines=(target:Element)=>target.getBoundingClientRect().height/parseFloat(getComputedStyle(target).lineHeight);
        return {label:lines(label),value:lines(value),width:el.clientWidth,room:el.parentElement!.clientWidth,
          overflow:document.documentElement.scrollWidth-innerWidth};
      });
      expect(measure.label).toBeLessThan(1.2);
      expect(measure.value).toBeLessThan(2.2);
      expect(measure.width).toBeGreaterThanOrEqual(measure.room-2);
      expect(measure.overflow).toBeLessThanOrEqual(1);
      await picker.click();
      await expect(page.getByRole('option',{name:new RegExp(model)})).toContainText(model);
      await page.keyboard.press('Escape');
      const reading = page.locator('.api-defaults .setting-trigger').nth(2);
      await reading.click();
      await page.getByRole('option',{name:/reading-alternate/}).click();
      await expect(reading).toHaveAttribute('data-value','mcp/external/reading-alternate');
    } finally {await context.close();}
  }
});
