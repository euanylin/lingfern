import { tabKey } from './keyboard';
import { expectImeKey } from './ime';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { localeSchema } from '../../src/shared/locale';
import { paletteIds } from '../../src/shared/palettes';
import { languagePacks } from '../../src/locales';

async function assertLayout(page:Page) {
  const problems=await page.evaluate(()=>{
    const errors:string[]=[];
    for(const el of document.querySelectorAll<HTMLElement>('html,.today-growth,.growth-info,.growth-studio,.growth-workspace,.growth-preview,.growth-preview-body,.growth-slider,.growth-tools,.growth-tabs,.writing-chat-settings,.writing-model-settings,.writing-model-sync-body,.growth-section,.growth-bottom,.growth-options,.growth-exchange,.growth-create,.growth-create .view-switch,.growth-chat,.growth-colors,.growth-grid')){
      if(el.scrollWidth>el.clientWidth+2)errors.push(el.className+' '+el.scrollWidth+'>'+el.clientWidth);
    }
    const scroller=document.querySelector('.growth-section');
    if(scroller && scroller.clientHeight<72)errors.push('editor height '+scroller.clientHeight);
    return errors;
  });
  expect(problems).toEqual([]);
}

for(const locale of localeSchema.options)test.describe('growth · '+locale,()=>{
  test.use({locale,hasTouch:true,colorScheme:locale==='zh-Hans'?'light':'dark',reducedMotion:'reduce',viewport:{width:320,height:640}});
  test('shared controls fit and respond to keyboard and touch',async({page,browserName})=>{
    const tab=tabKey(browserName);
    const t=languagePacks[locale].growth;
    await page.goto('/today');
    await expect(page.locator('.today-growth [data-art=boston-fern]')).toBeVisible();
    await expect(page.locator('.today-growth')).toHaveText('');
    await page.goto('/settings');
    const entry=page.getByRole('link',{name:t.setting,exact:true});
    await expect(entry).toBeVisible();
    await expect(page.locator('#growth')).toHaveText(t.setting+'→');
    await expect(page.locator('.settings-preferences > .settings-group-list > .settings-dictionary-row + #growth + .settings-start-link')).toBeVisible();
    await expect(page.locator('.api-settings-summary')).toBeVisible();
    const rows=await page.locator('.settings-entry-link').evaluateAll(nodes=>nodes.map(node=>{
      const style=getComputedStyle(node),arrow=node.lastElementChild!,card=getComputedStyle(node.closest('section')!);
      return [node.clientWidth,style.padding,style.font,style.color,card.backgroundColor,card.borderRadius,card.paddingInline,
        arrow.getBoundingClientRect().x,getComputedStyle(arrow).color,getComputedStyle(arrow).transform];
    }));
    expect(rows).toHaveLength(3);
    expect(rows[0]).toEqual(rows[1]);
    expect(rows[2].slice(3,6)).toEqual(rows[1].slice(3,6));
    await expect(page.locator('html')).toHaveAttribute('lang',locale);
    await assertLayout(page);
    await entry.focus();
    await page.keyboard.press(tab);await expect(page.locator('.settings-start-link')).toBeFocused();
    await page.keyboard.press('Shift+'+tab);await expect(entry).toBeFocused();
    await page.keyboard.press('Enter');await expect(page).toHaveURL(/\/settings\/growth$/);
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    const dialog=page.locator('.growth-studio');
    await expect(dialog).toBeVisible();
    await assertLayout(page);
    await dialog.getByRole('searchbox').fill(t.names.kyubi);
    await dialog.locator('[data-work=kyubi]').tap();
    const art=dialog.locator('.growth-preview .growth-art');
    await expect(art).toHaveAttribute('data-art','kyubi');
    await dialog.locator('.growth-slider input').press('End');
    await expect(dialog.locator('.growth-preview')).toContainText(t.seasons.at(-1)!);
    for(const key of ['appearance','importTab','create'] as const) {
      await dialog.locator('[data-tab='+key+']').tap();
      if(key==='importTab'){
        await expect(dialog.locator('.growth-exchange summary')).toHaveCount(0);
        const actions=dialog.locator('.growth-export button');
        await expect(actions).toHaveCount(3);
        const [zip,json]=await actions.evaluateAll(buttons=>buttons.slice(-2).map(button=>button.getBoundingClientRect().top));
        expect(zip).toEqual(json);
        await page.setViewportSize({width:390,height:844});
        await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
        await expect.poll(()=>dialog.evaluate(root=>{
          const bar=root.querySelector('.growth-bottom')!.getBoundingClientRect();
          const row=root.querySelector('.growth-export')!.getBoundingClientRect();
          return bar.top-row.bottom;
        })).toBeGreaterThanOrEqual(0);
        await page.setViewportSize({width:320,height:640});
        // Focus through the controls as a keyboard user, avoiding the sticky action bar.
        await dialog.locator('.growth-file .setting-trigger').press(tab);
        const field=dialog.locator('.growth-paste textarea');
        await expect(field).toBeFocused();
        await expect.poll(()=>field.evaluate(e=>{
          const r=e.getBoundingClientRect();
          return document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)===e;
        })).toBe(true);
        await field.fill('{"name": }');
        await dialog.getByRole('button',{name:t.validate,exact:true}).tap();
        const response=dialog.locator('.growth-exchange .growth-response');
        await expect(response.getByRole('button')).toBeVisible();
        await expect.poll(()=>response.evaluate(row=>{
          const rect=row.getBoundingClientRect();
          return rect.top>=document.querySelector('.growth-preview')!.getBoundingClientRect().bottom
            && rect.bottom<=document.querySelector('.growth-bottom')!.getBoundingClientRect().top;
        })).toBe(true);
        await field.fill('');
      }
      if(key==='create')await expect(dialog.getByRole('button',{name:t.copy})).toBeVisible();
      await assertLayout(page);
    }
    const modes=dialog.locator('.growth-create .view-switch');
    const blank=modes.getByRole('button',{name:t.blank,exact:true});
    const based=modes.getByRole('button',{name:t.based,exact:true});
    await expect(blank).toHaveAttribute('aria-pressed','true');
    const sizes=()=>modes.locator('button').evaluateAll(nodes=>nodes.map(el=>[el.clientWidth,el.clientHeight]));
    const before=await sizes();
    expect(before[0]).toEqual(before[1]);
    expect(before[0][1]).toBeGreaterThanOrEqual(44);
    await based.tap();
    await expect(based).toHaveAttribute('aria-pressed','true');
    expect(await modes.evaluate(el=>getComputedStyle(el,'::before').translate)).toBe(locale==='ar'?'-100%':'100%');
    expect(await sizes()).toEqual(before);
    await blank.press('Enter');
    await expect(based).toHaveAttribute('aria-pressed','false');
    await expect(dialog.locator('.growth-create details')).toHaveCount(0);
    const composer=dialog.locator('.writing-chat-compose');
    const surface=()=>composer.evaluate(el=>[el,el.querySelector('textarea')!].map(node=>{
      const {backgroundColor,boxShadow,outline,border}=getComputedStyle(node);
      return [backgroundColor,boxShadow,outline,border];
    }));
    const rest=await surface();
    await composer.locator('textarea').tap();
    await expect.poll(surface).toEqual(rest);
    await page.keyboard.press('Shift+'+tab);
    await page.keyboard.press(tab);
    await expect.poll(surface).toEqual(rest);
    await assertLayout(page);
    await dialog.locator('.writing-add-model').tap();
    await expect(dialog.locator('.growth-models')).toBeVisible();
    await assertLayout(page);
    await dialog.locator('.growth-models>.growth-text').tap();
    await expect(dialog.locator('.writing-add-model')).toBeFocused();
    for(const [width,height] of [[640,320],[768,900],[1440,900]]){
      await page.setViewportSize({width,height});await assertLayout(page);
    }
    await dialog.locator('.back-button').click();
    await expect(page).toHaveURL(/\/settings$/);
    await expect(dialog).toHaveCount(0);
    await expect(entry).toBeVisible();
    await page.goto('/today');
    await expect(page.locator('.today-growth [data-art=boston-fern]')).toHaveAttribute('data-growth','0');
  });
});

test('the fern editor shows the actual theme stem, while saved custom paints have priority',async({page})=>{
  await page.goto('/settings');
  await page.locator('.growth-custom').click();
  await page.locator('[data-tab=appearance]').click();
  const stem=page.locator('.growth-preview .fern-stem');
  const hex=page.locator('.growth-studio').getByLabel('茎干 HEX');
  for(const theme of ['light','dark'])for(const palette of paletteIds){
    const color=await stem.evaluate((path,{theme,palette})=>{
      Object.assign(document.documentElement.dataset,{theme,palette});
      return '#'+getComputedStyle(path).stroke.match(/\d+/g)!.map(n=>Number(n).toString(16).padStart(2,'0')).join('');
    },{theme,palette});
    await expect(hex).toHaveValue(color);
  }
  await hex.fill('#714822');
  await page.locator('.growth-bottom button.primary').click();
  await expect(page.locator('.growth-studio')).toHaveCount(0);
  await page.goto('/today');
  await expect(page.locator('.fern-stem')).toHaveAttribute('stroke','#714822');
  await page.emulateMedia({colorScheme:'dark'});
  await expect(page.locator('.fern-stem')).toHaveAttribute('stroke','#714822');
});


test('wide preview stays beside each tool and narrow preview stacks above, without a tab underline',async({page})=>{
  await page.goto('/settings/growth');
  const studio=page.locator('.growth-studio');
  await expect(studio).toBeVisible();
  for(const [width,height] of [[1440,900],[1024,768],[928,620],[768,900],[390,844],[320,640]]) {
    await page.setViewportSize({width,height});
    for(const tab of ['gallery','appearance','importTab','create']){
      const button=studio.locator('[data-tab='+tab+']');
      await button.click();
      await expect(button).toHaveAttribute('aria-pressed','true');
      if(tab==='create')await expect(studio.locator('.growth-create')).toBeVisible();
      const [preview,tools]=await Promise.all([studio.locator('.growth-preview').boundingBox(),studio.locator('.growth-tools').boundingBox()]);
      if(width>=928){
        expect(preview!.x+preview!.width).toBeLessThan(tools!.x);
        expect(Math.abs(preview!.y-tools!.y)).toBeLessThan(1);
      }else expect(preview!.y+preview!.height).toBeLessThan(tools!.y);
      expect(await button.evaluate(el=>getComputedStyle(el,'::after').content)).toBe('none');
      if(tab==='importTab')await expect(studio.locator('.growth-paste textarea')).toHaveCSS('resize','none');
      await assertLayout(page);
    }
  }
  await page.setViewportSize({width:1280,height:800});
  await studio.locator('[data-tab=gallery]').click();
  await studio.locator('.growth-grid button').last().click();
  await expect(studio.locator('.growth-preview')).toBeInViewport({ratio:.98});
  await expect(studio.locator('.growth-tabs')).toBeInViewport({ratio:.98});
  await studio.locator('[data-tab=appearance]').click();
  await expect(studio.locator('.growth-presets')).toBeInViewport({ratio:.98});
});

test.describe('long growth labels',()=>{
  test.use({locale:'de',hasTouch:true,isMobile:true});
  test('switching species and seasons keeps the track steady and long stages legible',async({page})=>{
    await page.goto('/settings/growth');
    const preview=page.locator('.growth-preview'),slider=preview.locator('input[type=range]');
    for(const [width,font] of [[320,16],[390,24],[928,24]]){
      await page.setViewportSize({width,height:760});
      await page.evaluate(size=>{document.documentElement.style.fontSize=size+'px';},font);
      const positions=new Set<string>();
      for(const [id,value] of [['boston-fern','0.8'],['kyubi','0.4'],['pine','0'],['wyvern','1.8']]){
        await page.locator('[data-work="'+id+'"]').click();
        await expect(preview.locator('svg[data-art]')).toHaveAttribute('data-art',id);
        await slider.fill(value);
        const result=await preview.evaluate(root=>{
          const track=root.querySelector('input[type=range]')!.getBoundingClientRect();
          const card=root.getBoundingClientRect();
          const labels=root.querySelectorAll('.growth-title bdi,.growth-stage bdi');
          return {fits:[...labels].every(el=>el.scrollHeight<=el.clientHeight+2),
            position:[Math.round(card.height),Math.round(track.top-card.top)],width:track.width,
            stageBelow:root.querySelector('.growth-stage')!.getBoundingClientRect().top>=track.bottom};
        });
        expect(result.fits,id).toBe(true);
        expect(result.stageBelow,id).toBe(true);
        expect(result.width).toBeGreaterThan(100);
        positions.add(String(result.position));
      }
      expect(positions.size).toBe(1);
    }
  });
});

test('themed picker supports keyboard, live drag, exact RGB and one undo per open',async({page,browserName})=>{
  await page.goto('/settings/growth');
  await page.locator('[data-tab=appearance]').click();
  const row=page.locator('.growth-color').first(),trigger=row.locator('button.growth-swatch');
  const field=row.locator('input[type=text]');
  const popup=row.getByRole('dialog');
  const original=await field.inputValue();
  await expect(row.locator('input[type=color]')).toHaveCount(0);
  await trigger.press('Enter');
  await expect(popup).toBeVisible();
  await expect(popup.getByLabel('饱和度')).toBeFocused();
  await page.keyboard.press('End');
  await page.keyboard.press(tabKey(browserName));
  await expect(popup.getByLabel('明度')).toBeFocused();
  await page.keyboard.press('End');
  await page.keyboard.press(tabKey(browserName));
  await expect(popup.getByLabel('色相')).toBeFocused();
  await page.keyboard.press('Home');
  await expect(field).toHaveValue('#ff0000');
  await popup.locator('.growth-hue input').click();
  await expect(field).not.toHaveValue('#ff0000');
  const plane=(await popup.locator('.growth-plane').boundingBox())!;
  await page.mouse.move(plane.x+5,plane.y+5);await page.mouse.down();
  await page.mouse.move(plane.x+plane.width*.5,plane.y+plane.height+10,{steps:28});
  await page.mouse.up();await expect(field).toHaveValue('#000000');
  await popup.getByLabel('R',{exact:true}).fill('12');
  await popup.getByLabel('G',{exact:true}).fill('46');
  await popup.getByLabel('B',{exact:true}).fill('143');
  await expect(field).toHaveValue('#0c2e8f');
  await expect(page.locator('.growth-preview .fern-stem')).toHaveAttribute('stroke','#0c2e8f');
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await expect(popup).toHaveCount(0);
  await page.locator('.settings-subheading .growth-icon').click();
  await expect(field).toHaveValue(original);
  await trigger.click();
  await popup.getByLabel('R',{exact:true}).fill('167');
  await popup.getByRole('button',{name:'确认'}).click();
  await expect(trigger).toBeFocused();
  await expect(field).toHaveValue('#a7'+original.slice(3));
  await trigger.click();
  await page.locator('.growth-title').click();
  await expect(trigger).toHaveAttribute('aria-expanded','false');
  expect(await page.pageErrors()).toEqual([]);
});

test.describe('touch colour selection',()=>{
  test.use({hasTouch:true,isMobile:true,viewport:{width:390,height:844},colorScheme:'dark'});
  test('the keyboard can shrink the visual viewport without hiding the active editor',async({page})=>{
    await page.goto('/settings/growth');
    const resize=async(height:number)=>page.evaluate(h=>{
      Object.defineProperty(visualViewport!,'height',{configurable:true,value:h});
      visualViewport!.dispatchEvent(new Event('resize'));
    },height);
    for(const [tab,selector] of [['importTab','.growth-paste textarea'],['create','.growth-create textarea'],['appearance','.growth-pick-actions input']]){
      await page.locator('[data-tab='+tab+']').tap();
      if(tab==='appearance')await page.locator('.growth-swatch').first().tap();
      const field=page.locator(selector);
      await field.tap();
      await resize(413);
      await expect.poll(()=>field.evaluate(e=>{
        const r=e.getBoundingClientRect();
        return r.bottom<=visualViewport!.height && document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===e;
      })).toBe(true);
      await resize(844);
      await field.blur();
    }
  });
  test('picker keeps artwork and save action visible, supports touch and commits the colour',async({page})=>{
    await page.goto('/settings/growth');
    await page.locator('[data-tab=appearance]').tap();
    const row=page.locator('.growth-color').first();
    for(const [width,height] of [[390,844],[320,640],[768,900],[1024,768]]) {
      await page.setViewportSize({width,height});
      await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
      const trigger=row.locator('.growth-swatch');
      await trigger.tap();
      const popup=row.getByRole('dialog');
      await expect(popup).toBeInViewport({ratio:.99});
      const rect=(await popup.boundingBox())!;
      const preview=(await page.locator('.growth-preview').boundingBox())!;
      const bar=(await page.locator('.growth-bottom').boundingBox())!;
      expect(rect.x>=preview.x+preview.width || rect.y>=preview.y+preview.height).toBe(true);
      expect(rect.y+rect.height).toBeLessThan(bar.y);
      expect(await popup.evaluate(node=>node.scrollHeight-node.clientHeight)).toBeLessThan(2);
      await popup.locator('.growth-plane').tap({position:{x:24,y:12}});
      await popup.locator('.growth-hue input').tap({position:{x:125,y:20}});
      await popup.getByRole('button',{name:'确认'}).tap();
      await expect(trigger).toHaveAttribute('aria-expanded','false');
      await expect(popup).toHaveCount(0);
    }
    const chosen=await row.locator('input[type=text]').inputValue();
    await page.locator('.growth-bottom .primary').tap();
    await page.locator('.growth-custom').tap();
    await page.locator('[data-tab=appearance]').tap();
    await expect(row.locator('input[type=text]')).toHaveValue(chosen);
    expect(await page.pageErrors()).toEqual([]);
  });
});


test('colour labels, swatches and HEX share a single rounded focus surface',async({page,browserName})=>{
  await page.goto('/settings/growth');
  await page.locator('[data-tab=appearance]').click();
  await expect(page.locator('.growth-bottom')).toHaveCSS('border-top-width','0px');
  const row=page.locator('.growth-color').first(),button=row.locator('.growth-swatch');
  const hex=row.locator('input[type=text]');
  await page.mouse.move(0,0);
  const rest=await row.evaluate(el=>getComputedStyle(el).backgroundColor);
  async function surface(){
    await row.evaluate(async node=>Promise.all(node.getAnimations().map(a=>a.finished.catch(()=>{}))));
    await expect(row).not.toHaveCSS('background-color',rest);
    for(const child of [button,hex]){
      await expect(child).toHaveCSS('background-color','rgba(0, 0, 0, 0)');
      await expect(child).toHaveCSS('box-shadow','none');
      await expect(child).toHaveCSS('transform','none');
    }
  }
  await button.hover();await surface();
  await hex.hover();await surface();
  await button.click();
  await page.mouse.move(0,0);
  await surface();
  expect(await row.locator('.growth-paint').evaluateAll(nodes=>nodes.map(el=>{
    const style=getComputedStyle(el);
    return el.clientWidth>el.clientHeight && parseFloat(style.borderRadius)<el.clientHeight/2;
  }))).toEqual([true,true]);
  await page.keyboard.press('Escape');
  await page.keyboard.press(tabKey(browserName));
  await expect(hex).toBeFocused();
  await surface();
  await expect(row).not.toHaveCSS('box-shadow','none');
  await page.keyboard.press('Shift+'+tabKey(browserName));
  await expect(button).toBeFocused();
  await surface();
  await expect(row).not.toHaveCSS('box-shadow','none');
  await page.keyboard.press('Shift+'+tabKey(browserName));
  await expect(row).toHaveCSS('background-color',rest);
  await expect(row).toHaveCSS('box-shadow','none');
});


test('visual menu scrolls in the page, follows the keyboard and persists each selected illustration',async({page})=>{
  await page.goto('/settings/growth');
  const preview=page.locator('.growth-preview'), rows=page.locator('.growth-choices .setting-trigger');
  for(const [id,values] of [['boston-fern',['twins','teacup','bambooGrove','pond']],['wyvern',['glasses','bow','aurora','mushrooms']]] as const){
    await page.locator('[data-tab=gallery]').click();
    if(id!=='boston-fern')await page.getByRole('searchbox').fill(id);
    await page.locator('[data-work="'+id+'"]').click();
    await expect(preview.locator('.growth-art')).toHaveAttribute('data-art',id);
    await page.locator('[data-tab=appearance]').click();
    for(const [i,value] of values.entries()){
      const trigger=rows.nth(i);
      await trigger.press('Enter');
      const popup=page.locator('.setting-menu[data-visual][data-open=true]');
      await expect(popup.getByRole('option')).toHaveCount([16,20,22,20][i]);
      await expect(popup.locator('[data-value=alternate]')).toHaveCount(0);
      await expect(popup.getByText('变体',{exact:true})).toHaveCount(0);
      expect(await popup.evaluate(menu=>Array.from(menu.querySelectorAll('button')).every(button=>{
        const box=button.getBoundingClientRect();
        return Array.from(button.querySelectorAll('.growth-sample, bdi')).every(el=>{
          const b=el.getBoundingClientRect();
          return b.left>=box.left-1 && b.right<=box.right+1 && b.top>=box.top-1 && b.bottom<=box.bottom+1;
        });
      }))).toBe(true);
      await page.keyboard.press('Home');await page.keyboard.press('ArrowRight');
      await expect(popup.getByRole('option').nth(1)).toBeFocused();
      if(i===0){
        await page.keyboard.press('ArrowUp');
        await expect(popup.getByRole('option').nth(13)).toBeFocused();
        await page.keyboard.press('ArrowDown');
        await expect(popup.getByRole('option').nth(1)).toBeFocused();
      }
      await page.keyboard.press('End');await expect(popup.getByRole('option').last()).toBeFocused();
      await expect(popup.getByRole('option').last()).toBeInViewport();
      await popup.locator('[data-value="'+value+'"]').click();
      await expect(trigger).toBeFocused();
      await expect(trigger).toHaveAttribute('data-value',value);
    }
    await page.locator('.growth-bottom .primary').click();
    await expect(page).toHaveURL(/\/settings$/);
    // Return through the site navigation before checking the persisted
    // illustration on a fresh load. Don't tear down a mounting settings page.
    await page.locator('nav a[href="/today"]:visible').first().click();
    const selected=page.locator('.today-growth [data-art="'+id+'"]');
    await expect(selected).toBeVisible();
    await page.reload();
    await expect(selected).toBeVisible();
    const scene=page.locator('.today-growth [data-scene="'+values[2]+'"]');
    await expect(scene.locator('clipPath')).toHaveCount(1);
    const mask=await scene.locator('clipPath').getAttribute('id');
    await expect(scene.locator(':scope > g[clip-path]')).toHaveAttribute('clip-path','url(#'+mask+')');
    await expect(page.locator('.today-growth [data-eyelid] clipPath')).toHaveCount(id==='wyvern'?1:0);
    await page.goto('/settings/growth');
    await page.locator('[data-tab=appearance]').click();
    for(const [i,value] of values.entries())await expect(rows.nth(i)).toHaveAttribute('data-value',value);
  }
  expect(await page.pageErrors()).toEqual([]);
});

test('the dock leaves the preview clear, and a manual growth point survives filtering and switching works',async({page})=>{
  await page.setViewportSize({width:928,height:620});
  await page.goto('/settings/growth');
  const preview=page.locator('.growth-preview'),slider=preview.locator('input[type=range]');
  await expect(slider).toBeVisible();
  const box=(await preview.boundingBox())!,bar=(await page.locator('.growth-bottom').boundingBox())!;
  expect(bar.x>=box.x+box.width || bar.y>=box.y+box.height).toBe(true);
  const tiles=page.locator('.growth-tile');
  expect(await page.locator('.growth-thumb [data-art]').count()).toBeLessThan(40);
  await slider.fill('1.4');
  await page.locator('.growth-segment button').last().click();
  await page.getByRole('searchbox').fill('fox');
  await page.locator('[data-work=fox]').click();
  await expect(preview.locator('[data-art=fox]')).toBeVisible();
  await expect(slider).toHaveValue('1.4');
  await expect(preview).toContainText('夏荫');
  await page.locator('[data-tab=appearance]').click();
  await page.locator('[data-tab=gallery]').click();
  await expect(page.getByRole('searchbox')).toHaveValue('fox');
  await page.getByRole('searchbox').fill('no-such-illustration');
  await expect(tiles).toHaveCount(0);
  await expect(page.locator('.growth-empty')).toHaveText('没有匹配的形象');
  await page.getByRole('searchbox').fill('');
  await page.locator('.growth-filters .setting-trigger').click();
  await page.getByRole('option',{name:'我的作品'}).click();
  await expect(page.locator('.growth-empty')).toHaveText('还没有保存的作品');
  await page.getByRole('button',{name:'恢复当前进度'}).click();
  await expect(slider).toHaveValue('0');
});

test('offline and update messages clear the growth actions and the saved confirmation',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/settings');
  await page.evaluate(()=>{
    navigator.serviceWorker.getRegistration=async()=>({active:{},waiting:{}}) as ServiceWorkerRegistration;
  });
  const update=page.locator('.settings-update .update-action');
  await update.click();
  await expect(update).toHaveAttribute('data-update-ready','true');
  await page.locator('.growth-custom').click();
  await page.locator('[data-tab=create]').click();
  await expect(page.locator('.growth-create textarea')).toBeVisible();
  const offline=page.locator('.network-status[data-state=offline]'),notice=page.locator('.update-notice');
  await expect(notice).toBeVisible();
  await page.evaluate(()=>{
    Object.defineProperty(navigator,'onLine',{configurable:true,value:false});
    window.dispatchEvent(new Event('offline'));
  });
  await expect(offline).toBeVisible();
  const above=async(first:Locator,second:Locator)=>{
    const [a,b]=await Promise.all([first.boundingBox(),second.boundingBox()]);
    return !!a && !!b && a.y+a.height<=b.y;
  };
  await expect.poll(()=>above(notice,offline)).toBe(true);
  await expect.poll(()=>above(offline,page.locator('.growth-bottom'))).toBe(true);
  await page.locator('.growth-bottom .primary').click();
  const saved=page.locator('.settings-page>.service-toast');
  await expect(saved).toBeVisible();
  await expect.poll(()=>above(saved,offline)).toBe(true);
  await expect(offline).toHaveCSS('translate','none');
});

test('a slider drag and a colour visit each take one undo step, including landscape HEX input',async({page})=>{
  await page.goto('/settings/growth');
  await page.locator('[data-tab=appearance]').click();
  const intensity=page.getByRole('slider',{name:'动画强度'});
  await intensity.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  const box=(await intensity.boundingBox())!;
  await page.mouse.move(box.x+20,box.y+box.height/2);
  await page.mouse.down();
  await page.mouse.move(box.x+box.width-8,box.y+box.height/2,{steps:26});
  await page.mouse.up();
  await expect(intensity).not.toHaveValue('1');
  const undo=page.getByRole('button',{name:'撤销'});
  await undo.click();await expect(intensity).toHaveValue('1');await expect(undo).toBeDisabled();
  const preset=page.locator('.growth-presets button').nth(2);
  await preset.click();
  await expect(preset).toHaveAttribute('aria-pressed','true');
  const hex=page.getByLabel('茎干 HEX');
  const original=await hex.inputValue();
  await page.setViewportSize({width:640,height:320});
  await page.locator('.growth-swatch').first().click();
  const panel=page.getByRole('dialog',{name:'茎干'});
  await expect(panel).toBeInViewport({ratio:.99});
  expect(await panel.evaluate(e=>e.scrollHeight-e.clientHeight)).toBeLessThan(2);
  const input = panel.getByLabel('HEX', { exact: true });
  await expectImeKey(input, 'Enter');
  await expectImeKey(input, 'Escape');
  await input.fill('ef2011');
  await expect(hex).toHaveValue('#ef2011');
  await panel.getByLabel('R',{exact:true}).fill('2');
  await panel.getByRole('button',{name:'确认'}).click();
  await expect(hex).toHaveValue('#022011');
  await expect(preset).toHaveAttribute('aria-pressed','false');
  await undo.click();await expect(hex).toHaveValue(original);
  await expect(preset).toHaveAttribute('aria-pressed','true');
});

test('the growth model catalogue keeps selections beside long names on a narrow screen',async({page})=>{
  const model='synthetic-'+'illustrator'.repeat(9);
  await page.route('**/api/writing/models',route=>route.fulfill({json:{models:[{id:model},{id:'compact'}]}}));
  await page.setViewportSize({width:320,height:640});
  await page.goto('/settings/growth');
  await page.locator('[data-tab=create]').click();
  const studio=page.locator('.growth-create');
  await studio.locator('.writing-add-model').click();
  await studio.locator('.writing-model-form').getByLabel('API 密钥').fill('synthetic-credential-for-tests');
  await studio.getByRole('button',{name:'添加密钥',exact:true}).click();
  const option=studio.locator('.writing-model-option').filter({hasText:model});
  await option.getByRole('checkbox').check();
  expect(await option.evaluate(row=>{
    const box=row.querySelector('input')!.getBoundingClientRect();
    const name=row.querySelector('span')!.getBoundingClientRect();
    return box.right<name.left && box.top<name.bottom && box.bottom>name.top;
  })).toBe(true);
  await studio.getByRole('button',{name:'添加所选模型',exact:true}).click();
  await studio.locator('.writing-saved-model').filter({hasText:model}).click();
  const picker=studio.locator('.growth-agent-bar .setting-trigger');
  await expect(picker.locator('bdi')).toHaveText(model);
  await picker.click();
  await expect(studio.getByRole('option',{selected:true})).toBeInViewport({ratio:.98});
  await assertLayout(page);
});

test('the assistant tracks a drag continuously, saves on release and omits only a level that cannot fit',async({page})=>{
  const model='synthetic-reasoning-model',effort={levels:['low','medium','high','max'],defaultLevel:'high'};
  await page.route('**/api/writing/models',route=>route.fulfill({json:{models:[{id:model,effort},{id:'short',effort}]}}));
  await page.setViewportSize({width:1280,height:900});
  await page.goto('/settings/growth');
  await page.locator('[data-tab=create]').click();
  const studio=page.locator('.growth-create');
  await studio.locator('.writing-add-model').click();
  await studio.locator('.writing-model-form').getByLabel('API 密钥').fill('synthetic-credential-for-tests');
  await studio.getByRole('button',{name:'添加密钥',exact:true}).click();
  await studio.locator('.writing-model-option').filter({hasText:model}).getByRole('checkbox').check();
  await studio.getByRole('button',{name:'添加所选模型',exact:true}).click();
  await studio.locator('.writing-saved-model').filter({hasText:model}).click();
  const compose=studio.locator('.writing-chat-compose'),trigger=compose.locator('.setting-trigger');
  const surface=()=>compose.evaluate(el=>[getComputedStyle(el).outline,getComputedStyle(el).boxShadow]);
  const before=await surface();
  await compose.locator('textarea').click();
  expect(await surface()).toEqual(before);
  await trigger.click();
  const panel=compose.getByRole('dialog'),range=panel.getByRole('slider'),thumb=panel.locator('.writing-effort-thumb');
  const detail=trigger.locator('.setting-trigger-detail');
  await expect(panel.getByRole('button')).toHaveCount(2);
  await expect(panel).toHaveCSS('border-width','0px');
  await expect(panel).not.toHaveCSS('box-shadow',/inset/);
  await expect(panel).toHaveCSS('backdrop-filter',/blur\(24px\)/);
  await expect(thumb).toHaveCSS('background-color','rgb(255, 255, 255)');
  await expect(thumb.locator('*')).toHaveCount(0);
  const rest=(await thumb.boundingBox())!.width;
  await range.press('End');
  await expect(range).toHaveCSS('outline-style','none');
  await expect.poll(async()=>(await thumb.boundingBox())!.width).toBeGreaterThan(rest);
  await expect(detail).toHaveText('最高');
  const position=()=>thumb.evaluate(node=>{
    const box=node.getBoundingClientRect(),track=node.parentElement!.getBoundingClientRect();
    const diameter=node.clientWidth;
    return (box.left+box.width/2-track.left-diameter/2)/(track.width-diameter);
  });
  await expect.poll(position).toBeCloseTo(1,2);
  const box=(await range.boundingBox())!,y=box.y+box.height/2;
  const radius=await thumb.evaluate(el=>el.clientWidth/2);
  const x=(fraction:number)=>box.x+radius+(box.width-2*radius)*fraction;
  await page.mouse.move(x(1),y);
  await page.mouse.down();
  await page.mouse.move(x(.42),y,{steps:6});
  await expect.poll(position).toBeCloseTo(.42,2);
  await expect(range).toHaveAttribute('aria-valuetext','中');
  await expect(detail).toHaveText('最高');
  await page.mouse.up();
  await expect.poll(position).toBeCloseTo(1/3,2);
  await expect(detail).toHaveText('中');
  await page.mouse.move(x(1/3),y);
  await page.mouse.down();
  await page.mouse.move(x(.94),y);
  await expect(range).toHaveAttribute('aria-valuetext','最高');
  await range.dispatchEvent('pointercancel',{pointerId:1});
  await page.mouse.up();
  await expect.poll(position).toBeCloseTo(1/3,2);
  await expect(range).toHaveAttribute('aria-valuetext','中');
  await expect(detail).toHaveText('中');
  await range.press('Escape');
  await expect(detail).toBeVisible();
  const label=(await trigger.locator('bdi').boundingBox())!,badge=(await detail.boundingBox())!;
  expect(badge.x).toBeGreaterThanOrEqual(label.x+label.width-1);
  expect(Math.abs(label.y-badge.y)).toBeLessThan(4);
  await page.setViewportSize({width:320,height:640});
  await expect(trigger.locator('bdi')).toHaveText(model);
  await expect(detail).toBeHidden();
  await expect(trigger).toHaveAccessibleDescription('中');
  await page.setViewportSize({width:1280,height:900});
  await expect(detail).toBeVisible();
});

test('colour fields reflect visible layers, and all three closed-eye expressions are distinct on the panda',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/settings/growth');
  for(const id of ['otter','panda']){
    await page.locator('[data-tab=gallery]').click();
    await page.locator('[data-work='+id+']').click();
    const art=page.locator('.growth-preview .growth-art');
    await expect(art).toHaveAttribute('data-art',id);
    await page.locator('.growth-slider input').fill('1');
    await page.locator('[data-tab=appearance]').click();
    await expect(page.getByLabel('耳内 HEX')).toHaveCount(0);
    await expect(page.getByLabel('眼睛 HEX')).toBeVisible();
  }
  const pictures=new Set<string>();
  for(const style of ['smile','dream','wink']){
    await page.locator('.growth-choices .setting-trigger').first().click();
    await page.locator('.growth-choices [role=option][data-value='+style+']').click();
    await expect(page.locator('.growth-choices .setting-trigger').first()).toHaveAttribute('data-value',style);
    const bitmap=await page.locator('.growth-preview .growth-art').screenshot();
    pictures.add(bitmap.toString('base64'));
  }
  expect(pictures.size).toBe(3);
});
