import { tabKey } from './keyboard';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { paletteIds } from '../../src/shared/palettes';

const rows = ['.growth-custom', '.settings-start-link', '.settings-assistant-link'];
const growthPath = '/settings/growth';

async function feedback(row: Locator) {
  return row.evaluate(async element => {
    await new Promise(requestAnimationFrame);
    await Promise.all(element.getAnimations().map(a => a.finished.catch(() => undefined)));
    const s = getComputedStyle(element), box = element.getBoundingClientRect();
    return {
      background: s.backgroundColor, border: s.border, shadow: s.boxShadow, radius: s.borderRadius,
      outline: s.outline, offset: s.outlineOffset, text: s.textDecorationLine, transition: s.transition,
      transform: s.transform, size: [box.width, box.height], color: s.color,
    };
  });
}

test('growth, start and API links share one pointer and keyboard treatment', async ({ page, browserName }) => {
  await page.setViewportSize({width: 1440, height: 1024});
  await page.goto('/settings');
  await expect(page.locator('.settings-entry-link')).toHaveCount(3);
  expect(await page.locator('.settings-entry-link').evaluateAll(links => links.map(el => el.getAttribute('href'))))
    .toEqual([growthPath, '/start', '/settings/assistant']);
  const results = [];
  for (const selector of rows) {
    const row = page.locator(selector);
    await expect(row).not.toHaveAttribute('aria-current');
    await page.mouse.move(2, 2);
    await row.evaluate(el => (el as HTMLElement).blur());
    const rest = await feedback(row);
    await row.hover();
    const hover = await feedback(row);
    await expect(row.locator('span[dir=ltr]')).toHaveCSS('translate', '3px');
    await page.mouse.down();
    const pressed = await feedback(row);
    await page.mouse.move(2, 2);
    await page.mouse.up();
    expect(await feedback(row)).toEqual(rest);
    await row.focus();
    await page.keyboard.press('Shift+'+tabKey(browserName)); await page.keyboard.press(tabKey(browserName));
    await expect(row).toBeFocused();
    const focused = await feedback(row);
    expect(hover.background).not.toBe(rest.background);
    expect(focused.background).not.toBe(hover.background);
    expect(focused.text).toBe('underline');
    for (const result of [hover, pressed, focused]) {
      expect(result.size).toEqual(rest.size);
      expect(result.transform).toBe('none');
    }
    // The API card has its own horizontal inset. Compare treatments, while
    // checking above that none of the states moves or resizes its own row.
    results.push([rest,hover,pressed,focused].map(state=>({...state,size:state.size[1]})));
  }
  expect(results[0]).toEqual(results[1]);
  expect(results[2]).toEqual(results[1]);
  await page.emulateMedia({reducedMotion:'reduce'});
  for(const selector of rows) {
    await expect(page.locator(selector)).toHaveCSS('transition-duration','0s');
    await expect(page.locator(selector+' span[dir=ltr]')).toHaveCSS('translate','none');
  }
});

test('the two settings pages share route history, top position, heading and keyboard focus', async ({page,browserName})=>{
  await page.goto('/settings');
  const headings = [];
  for(const destination of [growthPath, '/settings/assistant', growthPath]){
    const entry = page.locator('a[href="'+destination+'"]');
    await entry.focus();await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(destination+'$'));
    await expect(page.locator('main')).toBeFocused();
    await expect(page.locator('main')).toHaveAttribute('data-navigated','keyboard');
    await expect(page.locator('main > .settings-page')).toHaveCSS('animation-name','none');
    const heading=page.locator('.settings-subheading');
    await expect(heading).toBeVisible();
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    await expect(page.locator('nav:visible a[href="/settings"]')).toHaveAttribute('aria-current','page');
    headings.push(await heading.evaluate(node=>{
      const b=node.getBoundingClientRect(),h=getComputedStyle(node.querySelector('h1')!);
      // The two-column studio can grow wider. Both titles stay centered
      // in their page container, with the same vertical rhythm.
      const main=node.closest('main')!.getBoundingClientRect();
      return [Math.round(b.x+b.width/2-main.x-main.width/2),b.y,b.height,h.fontSize,h.fontFamily,h.fontWeight,scrollY,getComputedStyle(document.documentElement).overflowY];
    }));
    await page.keyboard.press(tabKey(browserName));await expect(heading.locator('.back-button')).toBeFocused();
    await page.keyboard.press('Enter');await expect(page).toHaveURL(/\/settings$/);
    await expect(entry).toBeVisible();
  }
  expect(headings[0]).toEqual(headings[1]);
  expect(headings[2]).toEqual(headings[1]);
  await page.locator('.growth-custom').click();
  await expect(page.locator('.growth-preview')).toBeVisible();
  await page.goBack();await expect(page).toHaveURL(/\/settings$/);
  await expect(page.locator('.growth-custom')).toBeVisible();
  await page.goForward();await expect(page).toHaveURL(/\/settings\/growth$/);
  await expect(page.locator('.growth-preview')).toBeVisible();
  expect(await page.pageErrors()).toEqual([]);
});

test.describe('touch settings',()=>{
  test.use({viewport:{width:390,height:844},hasTouch:true,isMobile:true,colorScheme:'dark'});
  test('contact, scroll cancellation, tap and return do not leave a pressed entry',async({page})=>{
    await page.goto('/settings');
    const states=[];
    for(const selector of rows){
      const row=page.locator(selector);
      await row.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
      const resting=await feedback(row);
      const point={isPrimary:true,pointerType:'touch',pointerId:19,clientX:48,clientY:180};
      await row.dispatchEvent('pointerdown',point);
      await expect(row).toHaveAttribute('data-touch-active','');
      const down=await feedback(row);
      expect(down.background).not.toBe(resting.background);
      await row.dispatchEvent('pointermove',{...point,clientY:222});
      await expect(row).not.toHaveAttribute('data-touch-active');
      expect(await feedback(row)).toEqual(resting);
      states.push(down);
    }
    expect(states[0]).toEqual(states[1]);expect(states[2]).toEqual(states[1]);
    for(const selector of [rows[0],rows[2],rows[0]]){
      await page.locator(selector).tap();
      await page.locator('.settings-subheading .back-button').tap();
      await expect(page.locator(selector)).toBeVisible();
      await expect(page.locator('.settings-entry-link:is(:focus-visible,[data-touch-active])')).toHaveCount(0);
    }
  });
});

async function checkThemes(page:Page,selector:string) {
  const problems=await page.evaluate(({ids,selector})=>{
    const errors:string[]=[];
    for(const theme of ['light','dark'])for(const palette of ids){
      Object.assign(document.documentElement.dataset,{theme,palette});
      const rows=Array.from(document.querySelectorAll(selector));
      const styles=rows.map(row=>{
        const style=getComputedStyle(row);
        if(row.scrollWidth>row.clientWidth+1 || row.getBoundingClientRect().height<43.99)errors.push(theme+' '+palette+' '+row.className);
        return [style.color,style.backgroundColor,style.borderRadius,style.transition,style.boxShadow].join(';');
      });
      if(selector==='.settings-entry-link' && new Set(styles).size!==1)errors.push(theme+' '+palette+' feedback');
      if(document.documentElement.scrollWidth>innerWidth)errors.push(theme+' '+palette+' width');
    }
    return errors;
  },{ids:paletteIds,selector});
  expect(problems).toEqual([]);
}

test('all site palettes fit narrow and wide settings, preview, gallery and edit controls',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  for(const width of [320,1440]){
    await page.setViewportSize({width,height:width===320?640:900});
    await page.goto('/settings');
    await expect(page.locator('.settings-assistant-link')).toBeVisible();
    await checkThemes(page,'.settings-entry-link');
    await page.locator('.growth-custom').click();
    await expect(page.locator('.growth-grid')).toBeVisible();
    await checkThemes(page,'.growth-tabs button,.growth-grid .growth-tile,.growth-bottom .primary,.growth-stage .setting-trigger,.growth-filters .setting-trigger');
    await page.locator('[data-tab=appearance]').click();
    await checkThemes(page,'.growth-presets button,.growth-color,.growth-options .setting-trigger,.growth-range');
  }
});

for (const width of [390, 1512]) test('refresh reveals the full companion editor in one frame at ' + width, async ({ page }) => {
  await page.setViewportSize({ width, height: 844 });
  await page.goto(growthPath);
  await expect(page.locator('.growth-grid')).toBeVisible();
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/src/growth/plants.ts*', async route => { await pending; await route.continue(); });
  const requested = page.waitForRequest('**/src/growth/plants.ts*');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await requested;
  const nav = page.locator(width < 768 ? '#root > .mobile-nav' : '#root > header');
  await expect(nav).toBeVisible();
  const position = await nav.boundingBox();
  try {
    await expect(page.locator('main .settings-subheading')).toBeHidden();
    await expect(page.locator('main .growth-preview')).toBeHidden();
    await expect(page.locator('main .growth-grid')).toBeHidden();
  } finally { release(); }
  await expect(page.locator('main .growth-grid')).toBeVisible();
  await expect(page.locator('.growth-preview [data-art]')).toBeVisible();
  await expect(page.locator('.growth-bottom .primary')).toBeEnabled();
  expect(await nav.boundingBox()).toEqual(position);
  expect(await page.locator('.growth-tile').evaluateAll(tiles => tiles.filter(tile =>
    tile.getBoundingClientRect().top < innerHeight && !tile.querySelector('[data-art]')).length)).toBe(0);
  expect(await page.locator('.growth-thumb [data-art]').count()).toBeLessThan(40);
});

test('tab and category buttons switch directly without fading or moving', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'no-preference' });
  await page.goto(growthPath);
  await expect(page.locator('.growth-grid')).toBeVisible();
  // Inspect the actual commit, before a later render could mask a stale panel.
  const panels = await page.locator('.growth-tools').evaluateHandle(tools => {
    const snapshots:string[]=[];
    const observer=new MutationObserver(()=>{
      const key=tools.querySelector<HTMLButtonElement>('[data-tab][aria-pressed=true]')?.dataset.tab;
      const panel=tools.querySelector('.growth-grid,.growth-options,.growth-exchange');
      snapshots.push(key+' '+panel?.classList[0]);
    });
    observer.observe(tools.querySelector('.growth-tabs')!, {subtree:true,attributeFilter:['aria-pressed']});
    return snapshots;
  });
  for (const selector of ['.growth-segment', '.growth-tabs']) {
    const bar = page.locator(selector), buttons = bar.locator('button');
    for (const index of [2, 1, 0]) {
      const button = buttons.nth(index), before = await button.boundingBox();
      await button.click();
      await expect(button).toHaveAttribute('aria-pressed', 'true');
      await expect(button).toHaveCSS('transition-duration', '0s');
      await expect(button).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      expect(await bar.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
      expect(await button.boundingBox()).toEqual(before);
    }
    await buttons.nth(1).press('Enter');
    await expect(buttons.nth(1)).toBeFocused();
    await expect(buttons.nth(1)).toHaveAttribute('aria-pressed', 'true');
  }
  expect(await panels.jsonValue()).toEqual([
    'importTab growth-exchange', 'appearance growth-options', 'gallery growth-grid', 'appearance growth-options',
  ]);
});

test('late category and AI responses never blank the tool or replace a newer choice', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route(/\/src\/(?:growth\/cat\.ts|app\/growth\/Creator\.tsx)\b/, async route => {
    await pending;
    await route.continue();
  });
  await page.goto(growthPath);
  const grid = page.locator('.growth-grid'), categories = page.locator('.growth-segment button');
  const cat = page.waitForRequest('**/src/growth/cat.ts*');
  try {
    await categories.last().click();
    await cat;
    await expect(grid).toHaveAttribute('inert');
    await expect(grid.locator('[data-art=boston-fern]')).toBeVisible();
    await categories.nth(1).click();
    await expect(grid).not.toHaveAttribute('inert');
    const ai = page.waitForRequest('**/src/app/growth/Creator.tsx*');
    await page.locator('[data-tab=create]').click();
    await ai;
    await expect(grid).toBeVisible();
    await expect(page.locator('.growth-section')).toHaveAttribute('aria-busy', 'true');
    await page.locator('[data-tab=appearance]').click();
    await expect(page.locator('.growth-options')).toBeVisible();
  } finally { release(); }
  await page.locator('[data-tab=gallery]').click();
  await expect(categories.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(grid.locator('[data-work=cat]')).toHaveCount(0);
  await expect(grid.locator('[data-work=boston-fern]')).toBeVisible();
});

test('switching to the creator during an art load keeps the previous panel until the selection is ready',async({page})=>{
  let release!:()=>void;
  const wait=new Promise<void>(resolve=>{release=resolve;});
  await page.route('**/src/growth/cat.ts*',async route=>{await wait;await route.continue();});
  await page.goto(growthPath);
  try {
    await page.getByRole('searchbox').fill('cat');
    await page.locator('[data-work=cat]').click();
    await page.locator('[data-tab=create]').click();
    await expect(page.locator('.growth-section')).toHaveAttribute('aria-busy','true');
    await expect(page.locator('.growth-grid')).toBeVisible();
    await expect(page.locator('.growth-create')).toHaveCount(0);
  } finally { release(); }
  await expect(page.locator('.growth-preview [data-art=cat]')).toBeVisible();
  await expect(page.locator('.growth-create textarea')).toBeEnabled();
});

test('jumping to appearance while a lazy import is in flight keeps the intended selection',async({page})=>{
  let release!:()=>void;
  const wait=new Promise<void>(resolve=>{release=resolve;});
  await page.route('**/src/growth/cat.ts*',async route=>{await wait;await route.continue();});
  await page.goto(growthPath);
  await page.getByRole('searchbox').fill('cat');
  await page.locator('[data-work=cat]').click();
  await page.locator('[data-tab=appearance]').click();
  await expect(page.locator('.growth-bottom .primary')).toBeDisabled();
  release();
  await expect(page.locator('.growth-preview .growth-art')).toHaveAttribute('data-art','cat');
  await expect(page.locator('.growth-bottom .primary')).toBeEnabled();
  await page.locator('.growth-bottom .primary').click();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(page.locator('.service-toast').filter({hasText:'已保存'})).toBeVisible();
  await page.locator('.growth-custom').click();
  await expect(page.locator('.growth-preview .growth-art')).toHaveAttribute('data-art','cat');
});
