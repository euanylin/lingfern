import { expectImeKey } from './ime';
import { expect, test, type Page } from '@playwright/test';
import { autoSyncFixture, connectSync, synced, syncNow } from './autoSyncFixture';

const panel=(page:Page)=>page.locator('.theory-panel');
const trigger=(page:Page)=>panel(page).locator('.theory-presets .setting-trigger');
const choices=(page:Page)=>panel(page).locator('.setting-choice-row .setting-choice');
const button=(page:Page,name:string)=>panel(page).getByRole('button',{name,exact:true});

async function open(page:Page) {
  await page.goto('/library/trees');
  await page.locator('.theory-trigger').click();
  await expect(panel(page)).toBeVisible();
}
async function save(page:Page,name:string,action='保存') {
  await panel(page).getByRole('textbox',{name:'名称'}).fill(name);
  await button(page,action).click();
  await expect(trigger(page)).toContainText(name);
}

test('reset follows the actual theory and reverses smoothly without moving the next row',async({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await open(page);
  const dialog=panel(page), reset=button(page,'恢复默认');
  await dialog.getByText('高级设置',{exact:true}).click();
  await save(page,'课堂');
  await expect(reset).toHaveCount(0);
  const input=dialog.getByRole('checkbox',{name:'DP',exact:true});
  const result=await input.evaluate(async control=>{
    const panel=control.closest('dialog')!;
    const row=panel.querySelector<HTMLElement>('.theory-presets')!;
    const slot=row.querySelector<HTMLElement>('.tree-reset-slot')!;
    const read=()=>({
      right:row.querySelector('.setting-chevron')!.getBoundingClientRect().right,
      next:row.nextElementSibling!.getBoundingClientRect().top,
      opacity:Number(getComputedStyle(slot).opacity),
    });
    const start=read();
    (control as HTMLInputElement).click();
    await new Promise(requestAnimationFrame);
    for(const anim of row.getAnimations({subtree:true})) {
      if(!(anim instanceof CSSTransition)) continue;
      anim.pause();
      anim.currentTime=Number(anim.effect!.getTiming().duration)*.35;
    }
    const middle=read();
    (control as HTMLInputElement).click();
    await new Promise(requestAnimationFrame);
    return {start,middle,reverse:read(),inert:slot.inert};
  });
  expect(result.middle.opacity).toBeGreaterThan(0);
  expect(result.middle.opacity).toBeLessThan(1);
  expect(result.middle.right).toBeGreaterThan(result.start.right-52);
  expect(result.middle.right).toBeLessThan(result.start.right);
  expect(result.middle.next).toBeCloseTo(result.start.next,0);
  expect(result.reverse.right).toBeLessThan(result.start.right);
  expect(result.inert).toBe(true);
  await expect(dialog.locator('.tree-reset')).toHaveCount(0);
  await expect(trigger(page)).toContainText('课堂');
  await page.emulateMedia({reducedMotion:'reduce'});
  await input.check();
  await expect(reset).toBeVisible();
  await reset.click();
  await expect(trigger(page)).toBeFocused();
  await expect(reset).toHaveCount(0);
  expect(await dialog.locator('.theory-presets').evaluate(el=>el.getAnimations({subtree:true}).length)).toBe(0);
});

test('custom presets save by Enter or click, restore after reload and use names within the current tree type',async({page})=>{
  await page.goto('/library/trees');
  const source=page.locator('#tree-source');
  await expect(source).toBeEnabled();
  await source.fill('The girl loves sushi.');
  await source.press('Enter');
  await expect(page.locator('.tree-board')).toContainText('sushi');
  const name=panel(page).locator('.theory-save textarea');
  for (const type of ['constituency','xbar','bare']) {
    if (type!=='constituency') {
      await page.locator('.tree-form .setting-trigger').first().click();
      await page.locator('.tree-form [data-value='+type+']').click();
    }
    await page.locator('.theory-trigger').click();
    await trigger(page).click();
    await panel(page).locator('.setting-choice[data-value=custom]').click();
    await panel(page).getByRole('checkbox',{name:'DP',exact:true}).check();
    await name.fill(' 课堂 ');
    await expect(button(page,'保存')).toBeEnabled();
    if(type==='xbar') await button(page,'保存').click();
    else await name.press('Enter');
    await expect(trigger(page)).toContainText('课堂');
    await expect(name).toHaveValue('');
    await expect(panel(page).getByRole('status')).toHaveCount(0);
    await name.fill('课堂');
    await expect(button(page,'另存为')).toBeDisabled();
    await expect(panel(page).getByRole('alert')).toContainText('该预设名称已被使用');
    await name.fill('');
    await button(page,'应用到当前树').click();
    await expect(panel(page)).toBeHidden();
    await page.reload();
    await expect(page.locator('.tree-board')).toContainText('sushi');
    await page.locator('.theory-trigger').click();
    await expect(trigger(page)).toContainText('课堂');
    await trigger(page).click();
    await expect(choices(page)).toHaveText(['课堂']);
    await page.keyboard.press('Escape');
    await button(page,'关闭').click();
    await expect(panel(page)).toBeHidden();
  }
});

test('preset actions keep their positions and field color through repeated clicks',async({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference',colorScheme:'dark'});
  await open(page);
  await panel(page).getByText('高级设置',{exact:true}).click();
  await save(page,'kji');
  await trigger(page).click();
  const row=panel(page).locator('.setting-choice-row');
  const events=await row.evaluate(async el=>{
    const buttons=Array.from(el.querySelectorAll<HTMLButtonElement>('.preset-actions button'));
    const frame=()=>new Promise(requestAnimationFrame);
    const samples=[];
    for(const [index,mode] of [[0,'rename'],[0,'rename'],[1,'delete'],[1,'delete'],[0,'rename']] as const) {
      const action=buttons[index], before=action.getBoundingClientRect();
      action.click();
      await frame();
      const input=el.querySelector('textarea');
      const color=input && getComputedStyle(input).backgroundColor;
      const state=el.querySelector<HTMLElement>('.preset-actions')!.dataset.edit;
      const animated=el.querySelector('button.preset-confirm svg')!.getAnimations().length>0;
      await frame();
      const stable=!input || getComputedStyle(input).backgroundColor===color &&
        !input.getAnimations().some(a=>a instanceof CSSTransition && a.transitionProperty==='background-color');
      const box=action.getBoundingClientRect();
      samples.push({mode,state,animated,stable,cancel:action.title,dx:box.x-before.x,dy:box.y-before.y});
      action.click();
      await frame();
    }
    return samples;
  });
  for(const event of events) expect(event).toMatchObject({state:event.mode,animated:true,stable:true,cancel:'取消',dx:0,dy:0});
  await expect(choices(page)).toHaveText(['kji']);
});

test('updates the selected preset in place and saves an independent copy by name',async({page})=>{
  await open(page);
  const dialog=panel(page);
  const dp=dialog.getByRole('checkbox',{name:'DP',exact:true});
  const update=button(page,'更新原预设');
  await dialog.getByText('高级设置',{exact:true}).click();
  await expect(update).toHaveCount(0);
  await save(page,'课上');
  const id=await trigger(page).getAttribute('data-value');
  await trigger(page).click();
  await choices(page).first().click();
  await expect(update).toBeDisabled();
  await dp.check();
  await expect(trigger(page)).toContainText('课上');
  await expect(update).toBeEnabled();
  await dp.uncheck();
  await expect(update).toBeDisabled();
  await dp.check();
  await update.click();
  await expect(update).toBeDisabled();
  await expect(trigger(page)).toHaveAttribute('data-value',id!);
  await dialog.getByText('显示',{exact:true}).click();
  const heads=dialog.getByRole('checkbox',{name:'X⁰',exact:true});
  await heads.check();
  await expect(update).toBeEnabled();
  const field=dialog.locator('.theory-save textarea');
  await field.fill('课后');
  await expect(update).toBeDisabled();
  await field.press('Enter');
  await expect(trigger(page)).toContainText('课后');
  await expect(trigger(page)).not.toHaveAttribute('data-value',id!);
  await trigger(page).click();
  await expect(choices(page)).toHaveText(['课上','课后']);
  await choices(page).first().click();
  await expect(dp).toBeChecked();
  await expect(heads).not.toBeChecked();
  await trigger(page).click();
  await choices(page).last().click();
  await expect(heads).toBeChecked();
  await trigger(page).click();
  await dialog.locator('.setting-choice[data-value=basic]').click();
  await expect(update).toHaveCount(0);
  await expect(button(page,'保存')).toBeVisible();
});

test('manage named presets inline and exchange changes with a second device',async({page,context,browser,baseURL})=>{
  test.setTimeout(90000);
  page.setDefaultTimeout(6500);
  const server=autoSyncFixture(true);
  await server.attach(context);
  await connectSync(page); await synced(page);
  await open(page);
  await panel(page).getByText('高级设置',{exact:true}).click();
  await save(page,'课堂');
  await panel(page).getByRole('checkbox',{name:'DP',exact:true}).check();
  await save(page,'笔记','另存为');
  await trigger(page).click();
  await expect(choices(page)).toHaveText(['课堂','笔记']);
  await expect(panel(page).getByRole('button',{name:/^重命名/})).toHaveCount(2);
  const row=panel(page).locator('.setting-choice-row').last();
  const rowHeight=(await row.boundingBox())!.height;
  await button(page,'重命名 笔记').click();
  const field=panel(page).getByRole('textbox',{name:'重命名 笔记'});
  await expect(field).toBeFocused();
  await expect(row.locator('.setting-choice')).toBeHidden();
  expect((await row.boundingBox())!.height).toBeCloseTo(rowHeight,0);
  await field.fill(' 课堂 ');
  await expect(panel(page).getByRole('alert')).toContainText('该预设名称已被使用');
  await field.fill('  ');
  await expect(panel(page).locator('.preset-confirm')).toBeDisabled();
  await expectImeKey(field, 'Escape');
  await field.press('Escape');
  await expect(row.locator('.setting-choice')).toBeFocused();
  await expect(choices(page)).toHaveText(['课堂','笔记']);
  await button(page,'重命名 笔记').click();
  await field.fill(' DP 分析 ');
  await field.press('Enter');
  await expect(choices(page)).toHaveText(['课堂','DP 分析']);
  await expect(trigger(page)).toContainText('DP 分析');
  const trash=button(page,'删除 课堂');
  const before=await trash.boundingBox();
  await trash.click();
  const cancel=await button(page,'取消').boundingBox();
  expect(cancel!.x).toBeCloseTo(before!.x,0);
  expect(cancel!.y).toBeCloseTo(before!.y,0);
  const confirm=button(page,'确认删除');
  await expect(confirm).toHaveText('');
  await expect(confirm.locator('svg')).toBeVisible();
  await expect(confirm).toHaveAttribute('title','确认删除');
  expect(await confirm.evaluate(el=>getComputedStyle(el).color!==getComputedStyle(el.parentElement!.querySelector('button')!).color)).toBe(true);
  expect((await confirm.boundingBox())!.y).toBeCloseTo(before!.y,0);
  await button(page,'取消').click();
  await expect(choices(page)).toHaveCount(2);
  await expect(trigger(page)).toHaveAttribute('aria-expanded','true');
  await page.keyboard.press('Escape');
  await expect(trigger(page)).toHaveAttribute('aria-expanded','false');
  await syncNow(page); await synced(page);
  await expect(panel(page)).toBeVisible();
  await expect(panel(page)).not.toHaveAttribute('data-closing','true');
  expect(server.uploads.some(batch=>batch.formatVersion===10)).toBe(true);

  const peer=await browser.newContext({locale:'zh-CN',baseURL,hasTouch:true,isMobile:true,viewport:{width:360,height:740},colorScheme:'dark'});
  try {
    await server.attach(peer);
    const other=await peer.newPage();other.setDefaultTimeout(6500);
    await connectSync(other);await synced(other);
    await open(other);
    const language=panel(other).locator('.theory-body > .setting .setting-trigger').first();
    await language.tap();
    await panel(other).locator('[role=option][data-value=ja]').tap();
    await trigger(other).tap();
    await expect(choices(other)).toHaveText(['课堂','DP 分析']);
    await choices(other).last().tap();
    await expect(language).toHaveAttribute('data-value','auto');
    await trigger(other).tap();
    await button(other,'重命名 DP 分析').tap();
    await panel(other).getByRole('textbox',{name:'重命名 DP 分析'}).fill('语法课');
    await panel(other).locator('.preset-confirm').tap();
    await expect(choices(other)).toHaveText(['课堂','语法课']);
    await button(other,'删除 课堂').tap();
    await button(other,'确认删除').tap();
    await expect(choices(other)).toHaveText(['语法课']);
    await choices(other).first().tap();
    await panel(other).getByText('高级设置',{exact:true}).tap();
    await expect(panel(other).getByRole('checkbox',{name:'DP',exact:true})).toBeChecked();
    await panel(other).getByRole('checkbox',{name:'vP',exact:true}).check();
    await button(other,'更新原预设').tap();
    await expect(button(other,'更新原预设')).toBeDisabled();
    await syncNow(other);await synced(other);
    await syncNow(page);await synced(page);
    await expect(panel(page).getByRole('alert')).toContainText('此预设已在其他位置更新');
    await expect(button(page,'更新原预设')).toBeDisabled();
    await trigger(page).click();
    await expect(choices(page)).toHaveText(['语法课']);
    await choices(page).first().click();
    await expect(panel(page).getByRole('checkbox',{name:'vP',exact:true})).toBeChecked();
    await expect(panel(page).getByRole('alert')).toHaveCount(0);
    await trigger(page).click();
    await button(page,'删除 语法课').click();
    await button(page,'确认删除').click();
    await expect(panel(page).getByRole('group',{name:'我的预设'})).toHaveCount(0);
    await expect(trigger(page)).toContainText('自定义');
    await expect(panel(page).getByRole('checkbox',{name:'DP',exact:true})).toBeChecked();
    await syncNow(page);await synced(page);
    await syncNow(other);await synced(other);
    await open(other);await trigger(other).tap();
    await expect(choices(other)).toHaveCount(0);
  } finally {await peer.close();}
});
