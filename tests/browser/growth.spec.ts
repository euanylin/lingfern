import { expect, test, type Page, type Route } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { zipSync, strToU8 } from 'fflate';
import { template } from '../../src/growth/instructions';
import { builtins } from '../../src/growth/catalogue';
import { languagePacks } from '../../src/locales';
import { selectPicker } from './picker';
import { seedLegacyAnswers } from './workspace';
import { checkJumpToLatest, expandChanges } from './assistant-controls';

const art=(page:Page)=>page.locator('.today-growth .fern');
const studio=(page:Page)=>page.locator('.growth-studio');
const button=(page:Page,name:string)=>studio(page).getByRole('button',{name,exact:true});
const tab=(page:Page,name:string)=>studio(page).locator('[data-tab="'+name+'"]').click();
const choose=async(page:Page,id:string)=>{
  await studio(page).locator('[data-work="'+id+'"]').click();
  await expect(studio(page).locator('.growth-preview .growth-art').first()).toHaveAttribute('data-art',id);
};
async function saved(page:Page) {
  return page.evaluate(async()=>{
    const {activeGarden}=await import('/src/data/garden.ts' as string);
    const {settings}=await import('/src/data/db.ts' as string);
    return (await activeGarden((await settings.get('activeProfile'))?.value ?? 'local-guest')).selected;
  });
}
async function open(page:Page) {
  await page.goto('/settings');
  await page.locator('.growth-custom').click();
  await expect(studio(page).locator('.growth-grid')).toBeVisible();
}
async function apply(page:Page) {
  await studio(page).locator('.growth-bottom .primary').click();
  await expect(studio(page)).toHaveCount(0);
  await page.locator('nav a[href="/today"]:visible').first().click();
  await expect(art(page)).toBeVisible();
  await page.reload();
  await expect(art(page)).toBeVisible();
}
const base='local-guest';
const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="color"><stop stop-color="#64918a"/><stop offset="1" stop-color="#f4bc5e"/></linearGradient><clipPath id="edge"><circle cx="50" cy="50" r="49"/></clipPath><mask id="light"><rect width="100" height="100" fill="white"/></mask></defs><path mask="url(#light)" clip-path="url(#edge)" fill="url(#color)" d="M4 81Q30 14 79 21Q70 97 4 81Z"/></svg>';

test('all choices have static tiles, editable isolated looks and non-scoring reactions',async({page})=>{
  await page.goto('/today');
  await expect(art(page)).toHaveAttribute('data-action','idle');
  await expect(page.locator('.today-growth')).toHaveText('');
  await expect(page.locator('.growth-custom,.growth-info')).toHaveCount(0);
  await page.locator('.today-growth>.growth-touch').click();
  await expect(art(page)).toHaveAttribute('data-action','tap');
  await expect(art(page)).toHaveAttribute('data-action','idle');
  await expect(art(page)).toHaveAttribute('data-growth','0');
  await open(page);
  await expect(studio(page).getByRole('heading',{name:'今日伙伴'})).toBeVisible();
  await expect(studio(page).locator('.growth-tile')).toHaveCount(40);
  await expect(studio(page).locator('.growth-thumb [data-motion=active]')).toHaveCount(0);
  await button(page,'动物').click();await expect(studio(page).locator('.growth-tile')).toHaveCount(22);
  await button(page,'植物').click();await expect(studio(page).locator('.growth-tile')).toHaveCount(18);
  await button(page,'全部').click();
  await studio(page).getByRole('searchbox').fill('wyvern');
  await expect(studio(page).locator('.growth-tile')).toHaveCount(1);
  await choose(page,'wyvern');
  await expect(studio(page).locator('.growth-preview')).not.toContainText(/下一阶段|%/);
  await studio(page).locator('.growth-preview .setting-trigger').click();
  await studio(page).getByRole('option',{name:'冬晴'}).click();
  expect(await saved(page)).toBe('boston-fern');
  await tab(page,'appearance');
  const color=studio(page).getByLabel('鳞片 HEX');
  await color.fill('#126837');
  await expect(studio(page).locator('path[fill="#126837"]').first()).toBeAttached();
  await button(page,'恢复默认外观').click();
  await expect(color).not.toHaveValue('#126837');
  await button(page,'撤销').click();
  await expect(color).toHaveValue('#126837');
  await expect(studio(page).locator('[data-piece="glints"]')).toHaveCount(1);
  await studio(page).getByRole('slider',{name:/光效/}).press('Home');
  await expect(studio(page).locator('[data-piece="glints"]')).toHaveCount(0);
  await studio(page).getByRole('checkbox',{name:'待机动态'}).uncheck();
  await studio(page).getByRole('link',{name:'取消'}).click();
  await expect(studio(page)).toHaveCount(0);
  expect(await saved(page)).toBe('boston-fern');
  await open(page);await choose(page,'wyvern');await tab(page,'appearance');
  await expect(color).not.toHaveValue('#126837');
  await color.fill('#126837');await apply(page);
  await expect(art(page)).toHaveAttribute('data-art','wyvern');
  await open(page);await choose(page,'cat');await apply(page);
  await expect(art(page)).toHaveAttribute('data-art','cat');
  await page.reload();await expect(art(page)).toHaveAttribute('data-art','cat');
  await open(page);await choose(page,'wyvern');await tab(page,'appearance');await expect(color).toHaveValue('#126837');
  await apply(page);await expect(art(page)).toHaveAttribute('data-growth','0');
  expect(await page.evaluate(async()=>{
    const {db}=await import('/src/data/db.ts' as string);
    return Promise.all([db.table('sessions').count(),db.table('attempts').count()]);
  })).toEqual([0,0]);
});

test('the full collection stays inside the stage, isolated from static thumbnails',async({page})=>{
  test.setTimeout(90000);
  await page.emulateMedia({reducedMotion:'reduce',colorScheme:'dark'});
  await page.setViewportSize({width:390,height:844});await page.goto('/today');
  await expect(art(page)).toBeVisible();
  await open(page);
  const display=studio(page).locator('.growth-preview .growth-art').first();
  for(const key of builtins){
    await choose(page,key);
    await expect(display).toHaveAttribute('data-motion','reduced');
    const slider=studio(page).getByLabel('成长预览',{exact:true}).locator('input[type=range]');
    const drawings=[];
    for(const value of [0,.5,1,1.8]){
      await slider.fill(String(value));
      await page.evaluate(()=>new Promise(requestAnimationFrame));
      const shot=await display.evaluate((node:SVGSVGElement)=>{
        const {x,y,width,height}=node.getBBox();
        return {bounds:[x,y,240-x-width,180-y-height],geometry:[...node.querySelectorAll('[data-piece]')].map(p=>p.getAttribute('transform')).join(' ')};
      });
      expect(Math.min(...shot.bounds),key+' '+value).toBeGreaterThanOrEqual(0);
      drawings.push(shot.geometry);
    }
    expect(new Set(drawings).size,key).toBe(4);
    expect(await studio(page).evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  }
});

test('both wing roots sit inside the torso from hatching through winter',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/settings/growth');
  const preview=studio(page).locator('.growth-preview');
  for(const id of ['dragon','wyvern','pegasus','griffin']){
    await choose(page,id);
    for(const value of [0,.4,.8,1,1.2,1.4,1.6,1.8]){
      await preview.locator('input[type=range]').fill(String(value));
      const attached=await preview.locator('svg[data-art]').evaluate((svg:SVGSVGElement)=>{
        const piece=(id:string)=>svg.querySelector<SVGGElement>('[data-piece="'+id+'"]')!;
        const torso=piece('trunk')??piece('barrel');
        const shape=torso.querySelector('path')!;
        const far=piece('wing-0')??piece('far'),near=piece('wing-1')??piece('near');
        // Map each rotating shoulder into the actual painted torso, independent
        // of the outer framing and growth transforms.
        const joined=(wing:SVGGElement)=>{
          const root=new DOMPoint(0,0).matrixTransform(wing.getCTM()!).matrixTransform(shape.getCTM()!.inverse());
          return shape.isPointInFill(root);
        };
        const before=(a:Element,b:Element)=>!!(a.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING);
        return joined(far)&&joined(near)&&before(far,torso)&&before(torso,near);
      });
      expect(attached,id+' '+value).toBe(true);
    }
  }
});

test('ZIP keeps assets inline when separate paths would exceed the extraction limit',async({page})=>{
  await page.goto('/today');
  const results=await page.evaluate(async()=>{
    const {importWork,exportPackage}=await import('/src/growth/exchange.ts' as string);
    const {archive}=await import('/src/growth/archive.ts' as string);
    const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><rect width="1" height="1"/></svg>';
    const {work}=await importWork(svg,'plant','Leaf');
    const key='a'.repeat(48),src=work.assets.image;
    const parts=Array.from({length:3},(_,i)=>({id:'p'+i,paths:Array.from({length:82},()=>({d:'M0 0L1 1',fill:'#123456'}))}));
    const value={...work,name:'a',assets:{[key]:src},parts:[{id:'image',asset:key},...parts]};
    const size=(text:string)=>new TextEncoder().encode(text).length;
    const overhead=size('assets/'+key+'.svg')+size(src)-size(JSON.stringify(src))+2;
    let room=2_000_000-overhead-size(JSON.stringify(value));
    for(const path of parts.flatMap(p=>p.paths)){
      const count=Math.min(room,8192-path.d.length);
      path.d+=' '.repeat(count);room-=count;
    }
    const results=[];
    for(const name of ['a','ab']){
      const original=(await importWork(JSON.stringify({...value,name}),'plant','Leaf')).work;
      const blob=await exportPackage(original);
      const files=archive({unpack:new Uint8Array(await blob.arrayBuffer())});
      const restored=(await importWork(new File([blob],'leaf.zip'),'plant','Leaf')).work;
      results.push({files:Object.keys(files).length,same:JSON.stringify(restored)===JSON.stringify(original)});
    }
    return results;
  });
  expect(results).toEqual([{files:2,same:true},{files:1,same:true}]);
});

for (const failRead of [false, true]) test('a profile switch preserves an open companion draft' + (failRead ? ' after a failed reload' : ''), async ({page,context}) => {
  await open(page);
  await tab(page,'importTab');
  const source=studio(page).locator('.growth-paste textarea');
  await source.fill(svg);
  await expect(source).toHaveValue(svg);
  const other=await context.newPage();
  await other.goto('/settings');
  await expect(other.locator('.profile-backup')).toBeVisible();
  if (failRead) await page.evaluate(async()=>{
    const {db}=await import('/src/data/db.ts' as string);
    const open=db.open.bind(db);
    db.open=async()=>{db.open=open;throw new Error('Synthetic profile read failure');};
  });
  await other.evaluate(async()=>{
    const {profiles,settings}=await import('/src/data/db.ts' as string);
    await profiles.put({id:'other',name:'Other',createdAt:new Date().toISOString()});
    await settings.put({key:'profile:other:theme',value:'dark'});
    await settings.put({key:'activeProfile',value:'other'});
  });
  if (failRead) {
    const retry=page.locator('main > [role=alert]').getByRole('button',{name:languagePacks['zh-Hans'].app.retry});
    await expect(retry).toBeVisible();
    await expect(source).toHaveValue(svg);
    await retry.click();
  }
  await expect(studio(page).locator('.growth-profile-notice')).toBeVisible();
  await expect(source).toHaveValue(svg);
  await button(page,'校验并预览').click();
  await expect(studio(page).locator('.growth-preview linearGradient')).toHaveCount(1);
  if (failRead) await studio(page).locator('.growth-bottom a[href="/settings"]').click();
  else await studio(page).locator('.growth-bottom .primary').click();
  await expect(studio(page)).toHaveCount(0);
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
  expect(await page.evaluate(async()=>{
    const {readGarden}=await import('/src/data/garden.ts' as string);
    const {settings}=await import('/src/data/db.ts' as string);
    return [(await settings.get('activeProfile')).value,(await readGarden('local-guest')).works.size,(await readGarden('other')).works.size];
  })).toEqual(['other',failRead ? 0 : 1,0]);
});

test('changing language keeps a verified import announcement screen-reader only',async({page,context})=>{
  await open(page);await tab(page,'importTab');
  await studio(page).locator('.growth-paste textarea').fill(svg);
  await button(page,'校验并预览').click();
  const status=studio(page).locator('.growth-bottom [role=status]');
  await expect(status).toHaveText(languagePacks['zh-Hans'].growth.changes);
  await expect(status).toHaveClass('sr-only');
  const settings=await context.newPage();
  try {
    await settings.goto('/settings');
    await selectPicker(settings,languagePacks['zh-Hans'].app.language,'en');
    await expect(status).toHaveText(languagePacks.en.growth.changes);
    await expect(status).toHaveClass('sr-only');
    await expect(studio(page).locator('.growth-preview linearGradient')).toHaveCount(1);
  }finally{await settings.close();}
});

test('SVG, ZIP, JSON and static raster roundtrips, real asset integrity, isolation, update, clone and delete',async({page})=>{
  await page.goto('/today');await open(page);await tab(page,'importTab');
  await expect(studio(page).locator('.growth-exchange summary')).toHaveCount(0);
  await expect(button(page,'导出 JSON')).toBeVisible();
  const input=studio(page).getByLabel('粘贴 JSON 或 SVG');
  const load=studio(page).locator('input[type=file]').first();
  await input.fill(svg);await button(page,'校验并预览').click();
  await expect(studio(page).locator('.growth-preview linearGradient')).toHaveCount(1);
  await expect(studio(page).locator('.growth-preview input[type=range]')).toHaveCount(0);
  const name=studio(page).getByLabel('重命名');
  for(const invalid of ['', '   ']){
    await name.fill(invalid);
    await expect(button(page,'导出 JSON')).toBeDisabled();
    await expect(button(page,'导出 ZIP')).toBeDisabled();
  }
  await name.fill('Green leaf');
  const [json]=await Promise.all([page.waitForEvent('download'),button(page,'导出 JSON').click()]);
  await name.fill('Temporary name');
  await load.setInputFiles({name:json.suggestedFilename(),mimeType:'application/json',buffer:await readFile(await json.path())});
  await expect(name).toHaveValue('Green leaf');
  await expect(studio(page).locator('.growth-exchange [role=alert]')).toHaveCount(0);
  const [zip]=await Promise.all([page.waitForEvent('download'),button(page,'导出 ZIP').click()]);
  await apply(page);
  await expect(art(page).locator('linearGradient')).toHaveCount(1);
  const id=await art(page).getAttribute('data-art');
  await open(page);
  await studio(page).locator('.growth-filters .setting-trigger').click();
  await studio(page).getByRole('option',{name:'我的作品'}).click();
  await expect(studio(page).locator('.growth-tile')).toHaveCount(1);
  await expect(page.locator('.growth-art linearGradient')).toHaveCount(2);
  expect(await page.locator('.growth-art').evaluateAll(nodes=>{
    const ids=nodes.flatMap(node=>[...node.querySelectorAll('[id]')].map(e=>e.id));
    return ids.length===new Set(ids).size && nodes.every(node=>[...node.querySelectorAll('path')].every(p=>
      ['fill','clip-path','mask'].every(attr=>{const ref=p.getAttribute(attr)?.match(/^url\(#(.+)\)$/);return !ref || !!node.querySelector('#'+CSS.escape(ref[1]));})));
  })).toBe(true);
  await tab(page,'importTab');await load.setInputFiles({name:zip.suggestedFilename(),mimeType:'application/zip',buffer:await readFile(await zip.path())});
  await expect(studio(page).locator('.growth-bottom .primary')).toContainText('更新作品');
  await name.fill('Revised leaf');await apply(page);
  await expect(art(page)).toHaveAttribute('data-art',id!);
  const backup=await page.evaluate(async id=>{
    const {exportBackup,inspectBackup,importBackup}=await import('/src/data/backup.ts' as string);
    const {readGarden}=await import('/src/data/garden.ts' as string);
    const {work}= (await readGarden('local-guest')).works.get(id);
    const fresh=await importBackup(await inspectBackup(await exportBackup('local-guest')));
    const next=await readGarden(fresh);
    return {same:work.assets.image===next.works.get(id).work.assets.image,active:next.selected};
  },id);
  expect(backup).toEqual({same:true,active:id});
  await page.reload();await expect(art(page)).toHaveAttribute('aria-label',/Revised leaf/);
  await open(page);await button(page,'复制').click();await name.fill('New leaf');await apply(page);
  await expect(art(page)).not.toHaveAttribute('data-art',id!);
  await open(page);await button(page,'删除').focus();
  const cancel=studio(page).locator('.growth-bottom button').first();
  await page.keyboard.down('Enter');
  try {
    await expect(cancel).toBeFocused();
    await page.keyboard.down('Enter');
  }finally{await page.keyboard.up('Enter');}
  await expect(studio(page).locator('.growth-confirm')).toContainText('关联的创作对话');
  await expect(cancel).toBeFocused();
  await cancel.press('Escape');
  await expect(button(page,'删除')).toBeFocused();
  await button(page,'删除').click();await studio(page).locator('.growth-bottom .growth-danger').click();
  await expect(studio(page).locator('.growth-preview [data-art=boston-fern]')).toHaveCount(1);
  expect(await saved(page)).toBe('boston-fern');
  await page.goto('/today');
  await expect(art(page)).toHaveAttribute('data-art','boston-fern');
  await open(page);await tab(page,'importTab');
  const prefix='葉'.repeat(63);
  for(const [type,stem,expected] of [['png',prefix+'🌱',prefix],['webp',prefix+'e\u0301',prefix],['jpeg','plant','plant']]){
    // WebKit can return PNG from a canvas even when WebP was requested.
    const data=type==='webp'?'UklGRjIAAABXRUJQVlA4TCYAAAAvJ8AJAA/wwP/93//5jwcoaSMJWrb+Ha6ToffyiP5PgOoD+C8tBA==':await page.evaluate(type=>{
      const canvas=document.createElement('canvas');canvas.width=40;canvas.height=40;
      const context=canvas.getContext('2d')!;context.fillStyle='green';context.fillRect(5,5,30,25);
      return canvas.toDataURL('image/'+type).split(',')[1];
    },type);
    await load.setInputFiles({name:stem+'.'+type,mimeType:'image/'+type,buffer:Buffer.from(data,'base64')});
    await expect(name).toHaveValue(expected);
    await expect(studio(page).locator('.growth-preview image')).toHaveAttribute('href',new RegExp('^data:image/'+type));
    await expect(studio(page).locator('.growth-preview input[type=range]')).toHaveCount(0);
  }
  await studio(page).locator('input[type=file]').last().setInputFiles({name:'leaf.svg',mimeType:'image/svg+xml',buffer:Buffer.from(svg)});
  await expect(studio(page).locator('.growth-preview input[type=range]')).toBeVisible();
  const another='<svg width="120px" height="80px"><title>Plant</title><ellipse cx="50" cy="50" rx="25" ry="10"/></svg>';
  await studio(page).locator('input[type=file]').last().setInputFiles({name:'three.svg',mimeType:'image/svg+xml',buffer:Buffer.from(another)});
  const layers=studio(page).locator('.growth-preview [data-piece]');
  await expect(layers).toHaveCount(3);
  await studio(page).locator('.growth-slider input').fill('1');
  await expect(layers.last()).toHaveAttribute('opacity','1');
  await expect(layers.last().locator('ellipse')).toHaveCount(1);
  await expect(studio(page).locator('.growth-exchange [role=status],.growth-export h3')).toHaveCount(0);
  await apply(page);
  await page.reload();await expect(art(page).locator('image')).toHaveAttribute('href',/^data:image\/jpeg/);
});

test('bad packages or markup cannot replace active data',async({page})=>{
  await page.goto('/today');await open(page);await tab(page,'importTab');
  const error=studio(page).getByRole('alert'),input=studio(page).getByLabel('粘贴 JSON 或 SVG');
  const unsafe=['<script>1</script>','<path onclick="bad()"/>','<image href="https://invalid.example"/>','<style>rect{fill:red}</style>','<path fill="url(#missing)" d="M1 2L0 1"/>'];
  for(const text of [...unsafe.map(v=>svg.replace('</svg>',v+'</svg>')),JSON.stringify({...template,version:200}),'{o}',JSON.stringify({...template,assets:{missing:'https://invalid.example'}})]) {
    await input.fill(text);await button(page,'校验并预览').click();await expect(error).toBeVisible();
    expect(await saved(page)).toBe('boston-fern');
  }
  const load=studio(page).locator('input[type=file]').first();
  await load.setInputFiles({name:'false.png',mimeType:'image/png',buffer:Buffer.from(svg)});await expect(error).toContainText('false.png');
  await load.setInputFiles({name:'bad.zip',mimeType:'application/zip',buffer:Buffer.from(zipSync({'../x':strToU8('no file')}))});
  await expect(error).toContainText('ZIP');
  await studio(page).getByRole('link',{name:'取消'}).click();await page.goto('/today');await expect(art(page)).toHaveAttribute('data-art','boston-fern');
});

test('another tab updates real progress, and stale appearance saves fail without rolling back the first tab',async({page,context})=>{
  await page.goto('/today');await open(page);
  const peer=await context.newPage();await peer.goto('/today');
  await open(peer);await choose(peer,'rabbit');await apply(peer);
  expect(await saved(page)).toBe('rabbit');
  await choose(page,'fox');await studio(page).locator('.growth-bottom .primary').click();
  await expect(studio(page).getByRole('alert')).toContainText('其他窗口');
  await tab(page,'appearance');
  await expect(studio(page).getByRole('alert')).toContainText('其他窗口');
  await expect(button(page,'保存并应用')).toBeDisabled();
  await button(page,'另存为新作品').click();
  await expect(studio(page).locator('.growth-tile[data-user][aria-pressed=true]')).toContainText('狐狸');
  expect(await saved(page)).toBe('rabbit');
  await studio(page).locator('.back-button').click();await expect(studio(page)).toHaveCount(0);
  await page.goto('/today');await expect(art(page)).toHaveAttribute('data-art','rabbit');
  await peer.bringToFront();await seedLegacyAnswers(peer,2);
  await expect(art(page)).toHaveAttribute('aria-label',/阅读 1 次/);
  await expect(art(page)).toHaveAttribute('data-growth',String(.5/24.5));
  await page.reload();await expect(art(page)).toHaveAttribute('data-art','rabbit');
  await expect(art(page)).toHaveAttribute('data-action','idle');
  await expect(art(page)).toHaveAttribute('data-growth',String(.5/24.5));
});

test('a delayed copy result belongs to the submitted description',async({page})=>{
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'clipboard',{value:{writeText:()=>new Promise<void>(resolve=>{
      window.addEventListener('finish-copy',()=>resolve(),{once:true});
    })}});
  });
  await page.goto('/today');await open(page);await tab(page,'create');
  const description=studio(page).getByLabel('描述想制作的形象或修改要求');
  await description.fill('一株青绿的小苗');
  await button(page,'复制制作提示词').click();
  await description.fill('一朵白花');
  await page.evaluate(async()=>{
    window.dispatchEvent(new Event('finish-copy'));
    await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
  });
  await expect(studio(page).getByText('已复制制作提示词')).toHaveCount(0);
});

test('external prompt and the embedded example work without a provider or network call',async({page})=>{
  // Isolate the genuine application copy command from the system clipboard.
  await page.addInitScript(()=>{
    let clipboard='';
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async (s:string)=>{clipboard=s;},readText:async()=>clipboard}});
  });
  await page.goto('/today');await open(page);await tab(page,'create');
  const desc=studio(page).getByLabel('描述想制作的形象或修改要求');
  await desc.fill('一株青绿的小苗');
  await expect(button(page,'发送给服务商')).toBeDisabled();
  await button(page,'复制制作提示词').click();
  await expect(studio(page).getByText('已复制制作提示词')).toBeVisible();
  const prompt=await page.evaluate(()=>navigator.clipboard.readText());
  expect(prompt).toContain('一株青绿的小苗');expect(prompt).toContain('JSON Schema');
  expect(prompt).not.toMatch(/synthetic-key|local-guest|127\.0\.0\.1/);
  const example=JSON.parse(prompt.split('Valid compact example\n\n')[1].split('\n\n')[0]);
  const candidate={...example,id:'my-teal-shoot',name:'青绿小苗',colors:{...example.colors,leaf:'#279581'}};
  await tab(page,'importTab');await studio(page).getByLabel('粘贴 JSON 或 SVG').fill(JSON.stringify(candidate));
  await button(page,'校验并预览').click();await expect(studio(page).locator('.growth-preview')).toContainText('青绿小苗');
  await apply(page);await expect(art(page)).toHaveAttribute('data-art','my-teal-shoot');
  await expect(art(page).locator('[fill="#279581"]').first()).toBeAttached();
});

const send=(route:Route,value:unknown)=>route.fulfill({contentType:'text/event-stream',
  body:'data: '+JSON.stringify({choices:[{delta:{content:JSON.stringify(value)}}]})+'\n\ndata: [DONE]\n\n'});
async function syntheticModel(page:Page) {
  await page.evaluate(async profile=>{
    const {saveAiKey}=await import('/src/data/aiVault.ts' as string);
    const {writeApiSettings}=await import('/src/data/apiSettings.ts' as string);
    const id=crypto.randomUUID();
    await saveAiKey(profile,{provider:'openai',label:'Synthetic',id,key:'synthetic-key-only-for-tests'});
    const model={provider:'openai',model:'illustrator',credentialId:id};
    await writeApiSettings(profile,()=>({profileId:profile,models:[model],choices:{writing:'openai/illustrator#'+id}}));
  },base);
}

async function growthUpdate(page:Page) {
  await page.goto('/settings');
  await page.evaluate(()=>{
    const waiting=Object.assign(new EventTarget(),{
      state:'installed',
      postMessage({type}:{type:string}){sessionStorage.setItem('test:growth-update',type);},
    });
    navigator.serviceWorker.getRegistration=async()=>({active:{},waiting}) as unknown as ServiceWorkerRegistration;
  });
  const row=page.locator('.settings-update-row');
  await row.click();
  await expect(row).toHaveAttribute('data-update-ready','true');
  await page.locator('.growth-custom').click();
  const activated=()=>page.evaluate(()=>sessionStorage.getItem('test:growth-update'));
  return async(result:'blocked'|'allowed')=>{
    await page.locator('.update-notice .update-action').click();
    await page.locator('.update-confirm-dialog .primary').click();
    if(result==='allowed')return expect.poll(activated).toBe('SKIP_WAITING');
    await expect(page.locator('.update-confirm-dialog [role=alert]')).toHaveText(languagePacks['zh-Hans'].app.updateAfterGrowth);
    expect(await activated()).toBeNull();
    await page.keyboard.press('Escape');
    await expect(page.locator('.update-confirm-dialog')).toHaveCount(0);
  };
}

test('growth update protects unvalidated text and a new copy until manually saved',async({page})=>{
  const update=await growthUpdate(page);
  await tab(page,'importTab');
  const raw=studio(page).getByLabel('粘贴 JSON 或 SVG');
  await raw.fill('{"name":');
  await button(page,'校验并预览').click();
  await expect(studio(page).getByRole('alert')).toContainText('JSON');
  await update('blocked');
  await expect(raw).toHaveValue('{"name":');
  await raw.fill('');
  await button(page,'另存为新作品').click();
  const name=studio(page).getByLabel('重命名');
  await name.fill('New leaf');
  await update('blocked');
  await expect(name).toHaveValue('New leaf');
  await expect(button(page,'保存到我的作品')).toBeEnabled();
  await button(page,'保存到我的作品').click();
  await expect(studio(page).locator('.growth-tile')).toHaveText('New leaf');
  expect(await saved(page)).toBe('boston-fern');
  await update('allowed');
});

test('growth update releases a failed brief and restored colours once the edits are cleared',async({page})=>{
  const update=await growthUpdate(page);
  await syntheticModel(page);
  await page.route('**/api/ai/growth',route=>route.fulfill({status:429,json:{error:'RATE_LIMITED'}}));
  await tab(page,'create');
  const brief=studio(page).getByLabel('描述想制作的形象或修改要求');
  await brief.fill('Draw a leaf');
  await button(page,'发送给服务商').click();
  await expect(button(page,'重试')).toBeVisible();
  await update('blocked');
  await expect(brief).toHaveValue('Draw a leaf');
  await brief.fill('');
  await tab(page,'appearance');
  const color=studio(page).getByLabel('茎干 HEX');
  const original=await color.inputValue();
  await color.fill('#123456');
  await update('blocked');
  await button(page,'恢复默认外观').click();
  await expect(color).toHaveValue(original);
  await color.fill('#234567');
  await color.fill(original.toUpperCase());
  await update('allowed');
});

test('growth update releases the submitted brief after saving a generated work',async({page})=>{
  const update=await growthUpdate(page);
  await syntheticModel(page);
  await page.route('**/api/ai/growth',route=>send(route,{...template,name:'Sprig'}));
  await tab(page,'create');
  const brief=studio(page).getByLabel('描述想制作的形象或修改要求');
  await brief.fill('Draw a sprig');
  await button(page,'发送给服务商').click();
  await expect(studio(page).locator('.growth-title')).toHaveText('Sprig');
  await button(page,'保存到我的作品').click();
  await expect(studio(page).locator('.growth-tile')).toHaveText('Sprig');
  const name=studio(page).getByLabel('重命名');
  await name.fill('Changed');
  await update('blocked');
  await name.fill('Sprig');
  await tab(page,'create');
  await expect(brief).toHaveValue('');
  await update('allowed');
});

test('growth update protects a brief, generation and the resulting draft while allowing browsing after cancel',async({page})=>{
  const update=await growthUpdate(page);
  await syntheticModel(page);
  const pending:Route[]=[];
  await page.route('**/api/ai/growth',route=>{pending.push(route);});
  await tab(page,'create');
  const brief=studio(page).getByLabel('描述想制作的形象或修改要求');
  await brief.fill('Draw a sprig');
  await update('blocked');
  await expect(brief).toHaveValue('Draw a sprig');
  await button(page,'发送给服务商').click();
  await expect.poll(()=>pending.length).toBe(1);
  await update('blocked');
  await send(pending[0],{...template,name:'Sprig'});
  await expect(studio(page).locator('.growth-title')).toHaveText('Sprig');
  await update('blocked');
  await expect(studio(page).getByRole('log')).toContainText('Draw a sprig');
  await studio(page).getByRole('link',{name:'取消'}).click();
  await page.locator('.growth-custom').click();
  await tab(page,'appearance');
  await studio(page).getByRole('checkbox',{name:'待机动态'}).uncheck();
  await update('blocked');
  await button(page,'撤销').click();
  await tab(page,'gallery');
  await choose(page,'maidenhair');
  await update('allowed');
});

test('existing provider and revision-scoped repair, local edits, undo, cancellation and navigation',async({page},info)=>{
  const requests:{messages:{content:string}[];key:string;model:string}[]=[];
  const pending:Route[]=[];
  await page.route('**/api/ai/growth',async route=>{
    requests.push(route.request().postDataJSON());
    switch(requests.length){
      case 1:return send(route,{...template,parts:[{id:'leaf',asset:'absent'}]});
      case 2:return send(route,{...template,name:'Sprig'});
      case 3:return send(route,{edits:[{path:['colors','leaf'],value:'#719c46'}]});
      default:pending.push(route);
    }
  });
  await page.goto('/today');await expect(art(page)).toBeVisible();
  await syntheticModel(page);
  await open(page);await tab(page,'create');
  const input=studio(page).getByLabel('描述想制作的形象或修改要求');
  await input.fill('Draw a sprig');await button(page,'发送给服务商').click();
  await expect(studio(page).getByRole('alert')).toContainText('assets.absent');
  await button(page,'修改请求').click();await expect(input).toBeFocused();
  expect(await saved(page)).toBe('boston-fern');
  await button(page,'发送校验错误并修复').click();
  await expect(studio(page).locator('.growth-preview')).toContainText('Sprig');
  expect(requests[0]).toMatchObject({key:'synthetic-key-only-for-tests',model:'illustrator'});
  expect(requests[1].messages.at(-1)?.content).toContain('assets.absent');
  await tab(page,'appearance');await tab(page,'create');
  await expect(studio(page).getByRole('log')).toContainText('Draw a sprig');
  const receipt=studio(page).locator('.writing-receipt');
  await expect(receipt).toContainText('已更新草稿');
  await expect(receipt.locator('svg.growth-art')).toHaveCount(0);
  await input.fill('Green leaves');await button(page,'发送给服务商').click();
  const changed=studio(page).locator('.growth-preview [fill="#719c46"]');
  await expect(changed.first()).toBeAttached();
  expect(requests[2].messages.length).toBeGreaterThan(2);
  expect(JSON.stringify(requests[2].messages)).not.toContain('synthetic-key-only-for-tests');
  await expandChanges(receipt);
  await expect(receipt.locator('.growth-art')).toHaveCount(2);
  await expect(receipt.locator('[data-before] [fill="#719c46"]')).toHaveCount(0);
  await expect(receipt.locator('[fill="#719c46"]').first()).toBeVisible();
  // A sticky preview or save bar can cover the corners even in the viewport.
  const clearEdges=async(name:string,includeComposer=true)=>{
    const selectors=['.writing-receipt'];
    if(includeComposer)selectors.push('.writing-chat-compose');
    await expect.poll(()=>studio(page).evaluate((root,list)=>list.every(selector=>{
      const node=root.querySelector(selector)!;
      const {left,width,top,bottom}=node.getBoundingClientRect();
      return [top+2,bottom-2].every(y=>node.contains(document.elementFromPoint(left+width/2,y)));
    }),selectors)).toBe(true);
    // Capturing the whole locator would scroll the page and move the dock.
    if(process.env.WRITING_UI_CAPTURE)await page.screenshot({path:info.outputPath(name+'.png'),animations:'disabled'});
  };
  const viewport=page.viewportSize()!;
  await clearEdges('companion');
  // A keyboard user can reopen the preview before the tabs have docked.
  const summary=receipt.locator('summary');
  await summary.press('Enter');
  await expect(receipt.locator('details')).not.toHaveAttribute('open');
  await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
  await summary.press('Enter');
  await expect(receipt.locator('details')).toHaveAttribute('open');
  await clearEdges('companion-top');
  await page.setViewportSize({width:340,height:680});
  await clearEdges('companion-narrow');
  expect(await studio(page).locator('.growth-commands > *').evaluateAll(buttons=>buttons.map(button=>{
    const range=document.createRange();
    range.selectNodeContents(button);
    return range.getClientRects().length;
  }))).toEqual([1,1,1]);
  await page.setViewportSize({width:480,height:520});
  await clearEdges('companion-short',false);
  await page.setViewportSize(viewport);
  await button(page,'撤销 · AI 助手').click();await expect(changed).toHaveCount(0);
  expect(await saved(page)).toBe('boston-fern');
  await input.fill('Do not keep this');
  await button(page,'发送给服务商').focus();
  await page.keyboard.down('Enter');
  try {
    await expect.poll(()=>pending.length).toBe(1);
    await expect(button(page,'停止')).toBeFocused();
    await page.keyboard.down('Enter');
  } finally { await page.keyboard.up('Enter'); }
  await expect(button(page,'停止')).toBeEnabled();
  await expect(input).toBeEditable();
  await expect(input).toHaveValue('');
  await expect(studio(page).getByRole('log')).toContainText('Do not keep this');
  await button(page,'停止').click();await send(pending[0],{...template,name:'Stale'}).catch(()=>{});
  await expect(studio(page).locator('.growth-preview')).toContainText('Sprig');
  await expect(studio(page).locator('.writing-feedback')).toContainText('已停止');
  await expect(input).toHaveValue('Do not keep this');
  await button(page,'修改请求').focus();
  await page.keyboard.down('Enter');
  try {
    await expect(input).toBeFocused();
    await page.keyboard.down('Enter');
  } finally { await page.keyboard.up('Enter'); }
  await expect(input).toHaveValue('Do not keep this');
  expect(pending).toHaveLength(1);
  await expect(button(page,'重新生成')).toHaveCount(0);
  await button(page,'重试').click();await expect.poll(()=>pending.length).toBe(2);
  expect(requests[4].messages).toEqual(requests[3].messages);
  await tab(page,'gallery');await choose(page,'cat');
  await send(pending[1],{...template,name:'Stale'}).catch(()=>{});
  await expect(studio(page).locator('.growth-preview .growth-art')).toHaveAttribute('data-art','cat');
  await tab(page,'create');await button(page,'基于当前作品').click();
  await input.fill('Change the eyes');await button(page,'发送给服务商').click();await expect.poll(()=>pending.length).toBe(3);
  await input.fill('Next unsent description');
  await send(pending[2],{edits:[{path:['colors','eye'],value:'#1199cc'}]});
  await expect(studio(page).locator('.growth-preview [fill="#1199cc"]').first()).toBeAttached();
  await expect(input).toHaveValue('Next unsent description');
  await expect(studio(page).getByRole('log')).not.toContainText('Next unsent description');
  expect(requests).toHaveLength(6);
  await apply(page);await expect(art(page)).toHaveAttribute('data-art',/^work-/);
  await expect(art(page)).toHaveAttribute('data-growth','0');
  await page.reload();await expect(art(page).locator('[fill="#1199cc"]').first()).toBeAttached();
});


test('a later companion draft survives interruption without retrying or repairing the wrong request',async({page})=>{
  const pending:Route[]=[];
  await page.route('**/api/ai/growth',route=>{pending.push(route);});
  await page.goto('/today');await expect(art(page)).toBeVisible();await syntheticModel(page);
  await open(page);await tab(page,'create');
  const input=studio(page).locator('.growth-create textarea');
  await input.fill('Draw a leaf');await input.press('Enter');
  await expect.poll(()=>pending.length).toBe(1);
  await input.fill('Draw a tree');
  await button(page,'停止').click();
  await expect(input).toHaveValue('Draw a tree');
  await expect(button(page,'重试')).toHaveCount(0);
  await expect(studio(page).getByRole('log')).toContainText('Draw a leaf');
  await input.press('Enter');
  await expect.poll(()=>pending.length).toBe(2);
  await input.fill('Keep this draft');
  await send(pending[1],{...template,parts:[{id:'leaf',asset:'absent'}]});
  await expect(studio(page).getByRole('alert')).toContainText('assets.absent');
  await expect(input).toHaveValue('Keep this draft');
  await expect(button(page,'重试')).toHaveCount(0);
  await expect(button(page,'发送校验错误并修复')).toHaveCount(0);
  expect(pending).toHaveLength(2);
});

test('clarifications accept a reply or delegation and leave the draft untouched until generation',async({page})=>{
  const requests:string[]=[];
  await page.route('**/api/ai/growth',async route=>{
    requests.push(JSON.stringify(route.request().postDataJSON().messages));
    if(requests.length===1)return send(route,{question:'想让什么生长？'});
    if(requests.length===2)return send(route,{...template,name:'芽'});
    if(requests.length===3)return send(route,{question:'叶片想用什么颜色？'});
    return send(route,{scope:'$colors',edits:[{path:['colors','leaf'],value:'#5a718f'}]});
  });
  await page.goto('/today');await expect(art(page)).toBeVisible();await syntheticModel(page);
  await open(page);await tab(page,'create');
  const compose=studio(page).locator('.writing-chat-compose textarea');
  const log=studio(page).getByRole('log');
  await compose.fill('做一个吧');await compose.press('Enter');
  await expect(log).toContainText('想让什么生长？');
  await expect(button(page,'撤销')).toBeDisabled();
  await expect(studio(page).locator('.growth-preview [data-art=boston-fern]')).toBeVisible();
  await tab(page,'appearance');await tab(page,'create');
  await expect(log).toContainText('做一个吧');
  await button(page,'你看着办').click();
  await expect(studio(page).locator('.growth-title')).toHaveText('芽');
  expect(requests[1]).toContain('做一个吧');expect(requests[1]).toContain('你看着办');
  expect(requests[1]).toContain('Do not ask further questions');
  await expect(button(page,'你看着办')).toHaveCount(0);
  await compose.fill('只改叶子的颜色');await compose.press('Enter');
  await expect(log).toContainText('叶片想用什么颜色？');
  await compose.fill('雾蓝');await expect(button(page,'你看着办')).toHaveCount(0);
  await compose.press('Enter');
  await expect(studio(page).locator('.growth-preview [fill="#5a718f"]').first()).toBeAttached();
  expect(requests[3]).toContain('只改叶子的颜色');expect(requests[3]).toContain('雾蓝');
  await button(page,'撤销').click();
  await expect(log).not.toContainText('雾蓝');await expect(log).toContainText('你看着办');
  expect(await saved(page)).toBe('boston-fern');
});

test('a blank design can discuss colors and composition before creating the first draft', async ({page})=>{
  const requests:{intent?:string;messages:{content:string}[]}[]=[];
  await page.route('**/api/ai/growth',route=>{
    requests.push(route.request().postDataJSON());
    if(requests.length===1)return send(route,{answer:'可以用浅绿色。'});
    if(requests.length===2)return send(route,{answer:'叶片可以居中。'});
    return send(route,{...template,name:'浅绿色的芽'});
  });
  await page.goto('/today');await expect(art(page)).toBeVisible();await syntheticModel(page);
  await open(page);await tab(page,'create');
  const input=studio(page).locator('.growth-create textarea');
  const log=studio(page).getByRole('log');
  await input.fill('先讨论一下配色');await input.press('Enter');
  await expect(log).toContainText('可以用浅绿色。');
  await input.fill('那构图呢？');await input.press('Enter');
  await expect(log).toContainText('叶片可以居中。');
  await expect(button(page,'撤销')).toBeDisabled();
  expect(requests.map(row=>row.intent)).toEqual(['ask','ask']);
  expect(JSON.stringify(requests[1].messages)).toContain('浅绿色');
  for (const {messages} of requests) expect(messages.at(-1)?.content).not.toContain('"current":');
  await input.fill('按这个方案画一株芽');await input.press('Enter');
  await expect(studio(page).locator('.growth-title')).toHaveText('浅绿色的芽');
  expect(requests[2].intent).not.toBe('ask');
  expect(await saved(page)).toBe('boston-fern');
});

test('a read-only clarification preserves the conversation and blocks a later artwork change',async({page})=>{
  const requests:{intent?:string;messages:{content:string}[]}[]=[];
  await page.route('**/api/ai/growth',route=>{
    requests.push(route.request().postDataJSON());
    if(requests.length===1)return send(route,{question:'Which leaf?'});
    if(requests.length===2)return send(route,{answer:'Both leaves are green.'});
    return send(route,{edits:[{path:['name'],value:'Unrequested'}]});
  });
  await page.goto('/today');await expect(art(page)).toBeVisible();await syntheticModel(page);
  await open(page);await tab(page,'importTab');
  await page.getByLabel('粘贴 JSON 或 SVG').fill(JSON.stringify(template));
  await button(page,'校验并预览').click();await tab(page,'create');
  const input=studio(page).locator('.growth-create textarea');
  const log=studio(page).getByRole('log');
  await input.fill('Adjust the leaves');await input.press('Enter');
  await expect(log).toContainText('Which leaf?');
  await input.fill('Do not edit. Describe the colors.');await input.press('Enter');
  await expect(log).toContainText('Both leaves are green.');
  await expect(log).toContainText('Which leaf?');
  expect(requests[1].intent).toBe('ask');
  await input.fill('Modifier uniquement le composant left');await input.press('Enter');
  await expect(studio(page).getByRole('alert')).toContainText('scope');
  expect(requests[2].messages.at(-1)?.content).toContain('"scope":"left"');
  for (const text of ['只给我修改建议。', 'Only suggest changes.']) {
    const count = requests.length;
    await input.fill(text);
    await input.press('Enter');
    await expect.poll(() => requests.length).toBe(count + 1);
    expect(requests.at(-1)?.intent).toBe('ask');
    await expect(input).toHaveValue(text);
    await expect(studio(page).getByRole('alert')).toBeVisible();
  }
  await expect(studio(page).locator('.growth-title')).toHaveText(template.name);
  expect(await saved(page)).toBe('boston-fern');
});

test('reads an imported companion in chat, rejects an unrelated edit and fixes the scoped draft',async({page})=>{
  const sent:string[]=[];
  await page.route('**/api/ai/growth',async route=>{
    sent.push(route.request().postDataJSON().messages.at(-1).content);
    if(sent.length===1)return send(route,{answer:'Read the imported seedling.'});
    if(sent.length===2)return send(route,{edits:[{path:['name'],value:'Unwanted'}]});
    return send(route,{edits:[{path:['colors','leaf'],value:'#123abc'}]});
  });
  await page.goto('/today');await expect(art(page)).toBeVisible();await syntheticModel(page);
  await open(page);await tab(page,'importTab');
  await page.getByLabel('粘贴 JSON 或 SVG').fill(JSON.stringify({...template,name:'Local seedling'}));
  await button(page,'校验并预览').click();
  await tab(page,'create');
  const input=studio(page).locator('.growth-create textarea');
  await input.fill('请解释这个文件的配色');await input.press('Enter');
  await expect(studio(page).getByRole('log')).toContainText('Read the imported seedling.');
  expect(sent[0]).toContain('Local seedling');expect(sent[0]).toContain('For discussion');
  await expect(studio(page).locator('.growth-title')).toHaveText('Local seedling');
  await input.fill('只改叶子的颜色');await input.press('Enter');
  await expect(studio(page).getByRole('alert')).toContainText('scope');
  expect(sent[1]).toContain('"scope":"$colors"');
  await expect(studio(page).locator('.growth-title')).toHaveText('Local seedling');
  await button(page,'发送校验错误并修复').click();
  await expect(studio(page).locator('.growth-preview [fill="#123abc"]').first()).toBeAttached();
  expect(sent[2]).toContain('"scope":"$colors"');
  await button(page,'撤销').click();
  await expect(studio(page).getByRole('log')).toContainText('Read the imported seedling.');
  await expect(studio(page).locator('.growth-preview [fill="#123abc"]')).toHaveCount(0);
  expect(await saved(page)).toBe('boston-fern');
});

test('the growth slider and drawing pause together on hide and on reduced motion',async({page})=>{
  await page.goto('/settings/growth');
  const range=page.locator('.growth-slider input'),drawing=page.locator('.growth-preview .growth-art');
  const point=async()=>Number(await range.inputValue());
  await page.locator('.growth-slider button').first().click();
  await expect.poll(point).toBeGreaterThan(.02);
  await page.evaluate(()=>{
    Object.defineProperty(document,'hidden',{configurable:true,value:true});
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(drawing).toHaveAttribute('data-motion','paused');
  const frozen=await point();
  await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  expect(await point()).toBe(frozen);
  await page.evaluate(()=>{
    Reflect.deleteProperty(document,'hidden');
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(point).toBeGreaterThan(frozen);
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(drawing).toHaveAttribute('data-motion','reduced');
  const stopped=await point();
  expect(stopped).toBeGreaterThanOrEqual(frozen);
  await page.emulateMedia({reducedMotion:'no-preference'});
  await expect(page.locator('.growth-slider button').first()).toHaveAttribute('aria-label','播放');
  expect(await point()).toBe(stopped);
});

test('post-maturity playback keeps the same fronds and never snaps them back at a season boundary',async({page})=>{
  await page.setViewportSize({width:670,height:822});
  await page.goto('/settings/growth');
  const range=page.locator('.growth-slider input');
  await range.fill('0.8');
  const control=page.locator('.growth-slider button').first();
  await control.click();
  await expect.poll(async()=>Number(await range.inputValue())).toBeGreaterThan(.82);
  await control.click();
  const stopped=await range.inputValue();
  await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  await expect(range).toHaveValue(stopped);
  const frames=await page.locator('.growth-preview').evaluate(root=>new Promise<{name:string;point:number;delta:number}[]>(resolve=>{
    const stage=root.querySelector('.growth-stage bdi')!,slider=root.querySelector('input')!;
    const frond=root.querySelector<SVGGElement>('[data-piece=left]')!;
    const button=root.querySelector('button.growth-icon') as HTMLButtonElement;
    const tip=()=>new DOMPoint(27,100).matrixTransform(frond.getScreenCTM()!);
    const observed:{name:string;point:number;delta:number}[]=[];
    let p=tip(),label=stage.textContent;
    function sample(){
      const q=tip();
      if(stage.textContent!==label){
        label=stage.textContent;
        observed.push({name:label,point:slider.valueAsNumber,delta:Math.hypot(p.x-q.x,p.y-q.y)});
      }
      p=q;
      if(slider.value===slider.max && button.getAttribute('aria-label')==='播放')resolve(observed);
      else requestAnimationFrame(sample);
    }
    button.click();requestAnimationFrame(sample);
  }));
  expect(frames.map(f=>f.name)).toEqual(['葳蕤','春晓','夏荫','秋露','冬晴']);
  for(const [i,sample] of frames.entries()){
    expect(Math.abs(sample.point-(1+i*.2))).toBeLessThan(.01);
    expect(sample.delta,sample.name).toBeLessThan(3);
  }
  await expect(control).toHaveAttribute('aria-label','播放');
  const plant=page.locator('.growth-preview svg[data-art]');
  await expect(plant).toHaveAttribute('data-action','grow');
  await expect(plant).toHaveAttribute('data-action','idle');
  await page.locator('.growth-slider button').last().click();
  await expect(range).toHaveValue('0');
  expect(await saved(page)).toBe('boston-fern');
});

test('a rejected local file is sent for repair only on request, with its own validation error',async({page})=>{
  let requests=0;
  const payloads:string[]=[];
  await page.route('**/api/ai/growth',async route=>{
    requests++;payloads.push(JSON.stringify(route.request().postDataJSON().messages));
    await send(route,{...template,name:'Repaired Sprig'});
  });
  await page.goto('/today');await expect(art(page)).toBeVisible();
  await syntheticModel(page);
  await open(page);await choose(page,'wyvern');await tab(page,'importTab');
  await studio(page).locator('.growth-exchange input[type=file]').first().setInputFiles({
    name:'broken-work.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({
      ...template,name:'Broken Sprig',parts:[{id:'sprig',asset:'lost-leaf'}],
    })),
  });
  await expect(studio(page).getByRole('alert')).toContainText('assets.lost-leaf');
  expect(requests).toBe(0);
  await button(page,'AI 制作 · 修复').click();
  const fix=button(page,'发送校验错误并修复');
  await expect(fix).toBeEnabled();expect(requests).toBe(0);
  await fix.click();
  await expect(studio(page).locator('.growth-preview')).toContainText('Repaired Sprig');
  expect(requests).toBe(1);expect(payloads[0]).toContain('Broken Sprig');
  expect(payloads[0]).toContain('assets.lost-leaf');
  expect(payloads[0]).not.toContain('wing-fin-0');
  expect(await saved(page)).toBe('boston-fern');
});

test('repeated repair resolves the pasted source, and undo invalidates a later failed edit',async({page})=>{
  const payloads:string[]=[];
  await page.route('**/api/ai/growth',async route=>{
    payloads.push(route.request().postDataJSON().messages.at(-1).content);
    if(payloads.length===2)return send(route,{...template,name:'Repaired twice'});
    return send(route,{...template,parts:[{id:'sprig',asset:'second-missing'}]});
  });
  await page.goto('/today');await expect(art(page)).toBeVisible();await syntheticModel(page);
  await open(page);await tab(page,'importTab');
  await page.getByLabel('粘贴 JSON 或 SVG').fill('{"name":"First broken source",}');
  await button(page,'校验并预览').click();
  await button(page,'AI 制作 · 修复').click();
  const fix=button(page,'发送校验错误并修复');
  await fix.click();
  await expect(studio(page).getByRole('alert')).toContainText('second-missing');
  await expect(studio(page).locator('.growth-review')).toBeVisible();
  expect(payloads).toHaveLength(1);
  await fix.click();
  await expect(studio(page).locator('.growth-title')).toHaveText('Repaired twice');
  expect(payloads[1]).toContain('second-missing');
  await expect(studio(page).locator('.growth-review')).toHaveCount(0);
  await expect(button(page,'保存并应用')).toBeEnabled();
  const input=studio(page).locator('.growth-create textarea');
  await input.fill('Change the illustration');await input.press('Enter');
  await expect(fix).toBeEnabled();
  await button(page,'撤销').click();
  await expect(fix).toHaveCount(0);
  await expect(studio(page).getByRole('alert')).toHaveCount(0);
  expect(await saved(page)).toBe('boston-fern');
});

async function savedCompanionChat(page:Page){
  await open(page);
  await tab(page,'importTab');
  await page.getByLabel('粘贴 JSON 或 SVG').fill(JSON.stringify(template));
  await button(page,'校验并预览').click();
  await button(page,'保存到我的作品').click();
  const artwork=studio(page).locator('[data-work=tiny-shoot]');
  await expect(artwork).toHaveAttribute('aria-pressed','true');
  const id=await page.evaluate(async()=>{
    const {saveChat}=await import('/src/data/assistantChats.ts' as string);
    const {settings}=await import('/src/data/db.ts' as string);
    const profileId=(await settings.get('activeProfile'))?.value ?? 'local-guest';
    const id=crypto.randomUUID();
    await saveChat({profileId,area:'growth',target:'tiny-shoot'},{
      id,updated:Date.now(),messages:[{role:'user',content:'Synthetic leaf'}],
    });
    return id;
  });
  await tab(page,'create');
  await button(page,'对话历史').click();
  await studio(page).locator('.writing-conversation').click();
  await expect(studio(page).getByRole('log')).toContainText('Synthetic leaf');
  return {artwork,id};
}

async function changeRecipient(page:Page,change:'model'|'key'|'label'){
  await page.evaluate(async ({profile,change})=>{
    const {listAiKeys,saveAiKey,renameAiKey}=await import('/src/data/aiVault.ts' as string);
    const {writeApiSettings}=await import('/src/data/apiSettings.ts' as string);
    const [row]=await listAiKeys(profile);
    if(change==='label')return renameAiKey(profile,row.id,'Renamed');
    if(change==='key')return saveAiKey(profile,{...row,key:'replacement-synthetic-key'});
    const model={provider:'openai',model:'painter',credentialId:row.id};
    await writeApiSettings(profile,(current:{models:unknown[]})=>({...current,models:[...current.models,model],
      choices:{writing:'openai/painter#'+row.id}}));
  },{profile:base,change});
}

test('a saved clarification survives a label edit but not a key replacement',async({page})=>{
  const calls:string[]=[];
  await page.route('**/api/ai/growth',route=>{
    calls.push(JSON.stringify(route.request().postDataJSON().messages));
    return send(route,calls.length===1?{question:'Which shade of blue?'}:{answer:'Soft green.'});
  });
  await page.goto('/today');await expect(art(page)).toBeVisible();await syntheticModel(page);
  await open(page);await tab(page,'create');
  const input=studio(page).locator('.writing-chat-compose textarea');
  const log=studio(page).getByRole('log');
  await input.fill('Draw a blue flower');await button(page,'发送给服务商').click();
  await expect(log).toContainText('Which shade of blue?');
  await tab(page,'appearance');await changeRecipient(page,'label');await tab(page,'create');
  await expect(log).toContainText('Which shade of blue?');
  await tab(page,'appearance');await changeRecipient(page,'key');await tab(page,'create');
  await expect(button(page,'你看着办')).toHaveCount(0);
  await input.fill('Which green works best?');await button(page,'发送给服务商').click();
  await expect(log).toContainText('Soft green.');
  expect(calls[1]).not.toMatch(/blue flower|shade of blue/);
});

for(const change of ['model','key'] as const)test('companion history stays with its recipient across tool changes: '+change,async({page})=>{
  const calls:string[]=[];
  await page.route('**/api/ai/growth',route=>{
    calls.push(JSON.stringify(route.request().postDataJSON().messages));
    return send(route,{answer:'Design suggestion '+calls.length});
  });
  await page.goto('/today');await expect(art(page)).toBeVisible();await syntheticModel(page);
  await savedCompanionChat(page);
  const log=studio(page).getByRole('log');
  const input=studio(page).locator('.writing-chat-compose textarea');
  async function ask(text:string,n:number){
    await input.fill(text);await button(page,'发送给服务商').click();
    await expect(log).toContainText('Design suggestion '+n);
  }
  await ask('What is the private palette?',1);
  expect(calls[0]).toContain('private palette');
  if(change==='key')await tab(page,'appearance');
  await changeRecipient(page,change);
  if(change==='model'){
    await expect(studio(page).locator('.growth-agent-bar .setting-trigger')).toHaveText(/painter/);
    await tab(page,'appearance');
  }
  await tab(page,'create');
  await expect(log).toContainText('Design suggestion 1');
  await ask('What would you recommend?',2);
  expect(calls[1]).not.toMatch(/Synthetic leaf|private palette|Design suggestion 1/);
  await tab(page,'appearance');await tab(page,'create');
  await ask('Can you explain?',3);
  expect(calls[2]).toContain('Design suggestion 2');
  expect(calls[2]).not.toMatch(/Synthetic leaf|private palette|Design suggestion 1/);
});

for(const change of ['model','key'] as const)test('companion keeps the recipient boundary when editing a built-in: '+change,async({page})=>{
  const calls:string[]=[];
  await page.route('**/api/ai/growth',route=>{
    calls.push(JSON.stringify(route.request().postDataJSON().messages));
    if(calls.length===2)return send(route,{edits:[{path:['colors','stem'],value:'#fef101'}]});
    return send(route,{answer:'Palette advice '+calls.length});
  });
  await page.goto('/today');await expect(art(page)).toBeVisible();await syntheticModel(page);
  await open(page);await tab(page,'create');await button(page,'基于当前作品').click();
  const log=studio(page).getByRole('log');
  const ask=async(text:string)=>{
    const input=studio(page).locator('.writing-chat-compose textarea');
    await expect(input).toHaveValue('');
    await input.pressSequentially(text);
    await expect(input).toHaveValue(text);
    await button(page,'发送给服务商').click();
  };
  await ask('What is the private palette?');
  await expect(log).toContainText('Palette advice 1');
  await tab(page,'appearance');await changeRecipient(page,change);await tab(page,'create');
  await ask('Change the stem color to #fef101');
  await expect(studio(page).locator('.growth-preview [stroke="#fef101"]').first()).toBeAttached();
  await expect(log).toContainText('Palette advice 1');
  await ask('What do you recommend next?');
  await expect(log).toContainText('Palette advice 3');
  await button(page,'保存到我的作品').click();
  await expect(studio(page).locator('.growth-grid')).toBeVisible();
  await tab(page,'create');await button(page,'对话历史').click();
  await studio(page).locator('.writing-conversation').click();
  await expect(log).toContainText('Palette advice 1');
  await ask('Can you explain?');
  await expect(log).toContainText('Palette advice 4');
  for(const call of calls.slice(1))expect(call).not.toMatch(/private palette|Palette advice 1/);
  expect(calls[2]).toContain('Change the stem color');
  expect(calls[3]).toContain('Palette advice 3');
});

test('companion chat survives JSON edits and added stages but stays out of a separate import',async({page})=>{
  await page.route('**/api/ai/growth',route=>send(route,{answer:'Keep the leaf green.'}));
  await page.goto('/today');await expect(art(page)).toBeVisible();await syntheticModel(page);
  await open(page);await tab(page,'importTab');
  const input=studio(page).getByLabel('粘贴 JSON 或 SVG');
  const log=studio(page).getByRole('log');
  await input.fill(svg);await button(page,'校验并预览').click();
  await expect(studio(page).locator('.growth-preview linearGradient')).toHaveCount(1);
  await tab(page,'create');
  await studio(page).locator('.writing-chat-compose textarea').fill('What color do you recommend?');
  await button(page,'发送给服务商').click();
  await expect(log).toContainText('Keep the leaf green.');
  await tab(page,'importTab');await button(page,'编辑 JSON').click();
  const item={...JSON.parse(await input.inputValue()),name:'Edited leaf'};
  await input.fill(JSON.stringify(item));await button(page,'校验并预览').click();
  await expect(studio(page).locator('.growth-title')).toHaveText('Edited leaf');
  await tab(page,'create');await expect(log).toContainText('Keep the leaf green.');
  await tab(page,'importTab');
  await studio(page).getByLabel(languagePacks['zh-Hans'].growth.addStage).setInputFiles({
    name:'second.svg',mimeType:'image/svg+xml',buffer:Buffer.from(svg),
  });
  await expect(studio(page).locator('.growth-slider input')).toBeVisible();
  await button(page,'保存到我的作品').click();
  await expect(studio(page).locator('.growth-grid')).toBeVisible();
  await tab(page,'create');await button(page,'对话历史').click();
  await studio(page).locator('.writing-conversation').click();
  await expect(log).toContainText('Keep the leaf green.');
  await tab(page,'importTab');await input.fill(JSON.stringify({...item,name:'Separate import'}));
  await button(page,'校验并预览').click();
  await expect(studio(page).locator('.growth-title')).toHaveText('Separate import');
  await tab(page,'create');
  await expect(studio(page).locator('.growth-chat')).toBeEmpty();
});

test('a blank discussion never offers to clear the saved artwork chat',async({page})=>{
  await page.route('**/api/ai/growth',route=>send(route,{answer:'Independent color advice.'}));
  await page.goto('/today');
  await expect(art(page)).toBeVisible();
  await syntheticModel(page);
  await savedCompanionChat(page);
  await button(page,'从零制作').click();
  const input=studio(page).locator('.writing-chat-compose textarea');
  await input.fill('What colors would work?');
  await input.press('Enter');
  const log=studio(page).locator('.growth-chat'), clear=button(page,'清空对话');
  await expect(log).toContainText('Independent color advice.');
  await expect(log).not.toContainText('Synthetic leaf');
  await expect(clear).toHaveCount(0);
  await button(page,'基于当前作品').click();
  await expect(log).toContainText('Synthetic leaf');
  await expect(log).not.toContainText('Independent color advice.');
  const dialog=page.getByRole('alertdialog',{name:'删除对话'});
  await clear.click();
  await expect(dialog).toContainText('Synthetic leaf');
  await dialog.getByRole('button',{name:'取消'}).click();
  await expect(dialog).toHaveCount(0);
  await expect(log).toContainText('Synthetic leaf');
  await clear.click();
  await dialog.getByRole('button',{name:'确认删除'}).click();
  await expect(dialog).toHaveCount(0);
  await expect(log).toBeEmpty();
  await button(page,'对话历史').click();
  await expect(studio(page).locator('.writing-conversations')).toContainText('暂无对话记录');
});

test('deleting a companion conversation preserves the saved artwork',async({page})=>{
  const {artwork}=await savedCompanionChat(page);
  await button(page,'对话历史').click();
  await button(page,'删除对话 · Synthetic leaf').click();
  const dialog=page.getByRole('alertdialog',{name:'删除对话'});
  await dialog.getByRole('button',{name:'确认删除'}).click();
  await expect(dialog).toHaveCount(0);
  await expect(studio(page).locator('.writing-conversations')).toContainText('暂无对话记录');
  await expect(studio(page).locator('.growth-chat')).toBeEmpty();
  await tab(page,'gallery');
  await expect(artwork).toHaveAttribute('aria-pressed','true');
});

for(const blank of [false,true])test('deleting a companion chat in another tab '+(blank?'keeps a blank creation running':'blocks a late edit'),async({page,context})=>{
  const pending:Route[]=[];
  await page.route('**/api/ai/growth',route=>{pending.push(route);});
  await page.goto('/today');await expect(art(page)).toBeVisible();await syntheticModel(page);
  const {artwork,id}=await savedCompanionChat(page);
  if(blank)await button(page,'从零制作').click();
  const input=studio(page).locator('.writing-chat-compose textarea');
  const ask=async(text:string)=>{
    await input.fill(text);await button(page,'发送给服务商').click();
    await expect.poll(()=>pending.length).toBe(1);
    return pending.shift()!;
  };
  const edit=await ask(blank?'Draw a new plant':'Make the leaves green');
  await input.fill('A newer brief');
  const other=await context.newPage();
  await other.goto('/settings');
  await other.evaluate(async id=>{
    const {removeChat}=await import('/src/data/assistantChats.ts' as string);
    await removeChat({profileId:'local-guest',area:'growth',target:'tiny-shoot'},id);
  },id);
  await expect(button(page,'清空对话')).toHaveCount(0);
  await send(edit,blank?{...template,name:'Independent plant'}:{edits:[{path:['colors','leaf'],value:'#719c46'}]}).catch(()=>{});
  await expect(input).toHaveValue('A newer brief');
  const log=studio(page).locator('.growth-chat');
  await expect(log).not.toContainText('Synthetic leaf');
  if(blank){
    await expect(studio(page).locator('.growth-preview')).toContainText('Independent plant');
    await button(page,'撤销').click();
    await expect(studio(page).locator('.growth-preview [data-art=tiny-shoot]').first()).toBeVisible();
    await expect(log).toBeEmpty();
    await expect(button(page,'清空对话')).toHaveCount(0);
    return;
  }
  await expect(log).toBeEmpty();
  await expect(button(page,'重新生成')).toHaveCount(0);
  const next=await ask('How can I improve this plant?');
  expect(next.request().postData()).not.toMatch(/Synthetic leaf|Make the leaves green/);
  await send(next,{answer:'Independent advice'});
  await expect(log).toContainText('Independent advice');
  await expect(studio(page).locator('.growth-preview [fill="#719c46"]')).toHaveCount(0);
  await button(page,'保存').click();
  await expect(artwork).toHaveAttribute('aria-pressed','true');
  await tab(page,'create');await button(page,'对话历史').click();
  const row=studio(page).locator('.writing-conversation');
  await expect(row).toHaveCount(1);
  await expect(row).toContainText('Independent advice');
});

test('raw edits stay gated across tabs, and an edited colour overrides the saved look',async({page})=>{
  await open(page);await tab(page,'importTab');
  const input=page.getByLabel('粘贴 JSON 或 SVG');
  await input.fill('{\n "x": ,\n "y":true\n}');
  await button(page,'校验并预览').click();
  await expect(studio(page).getByRole('alert')).toContainText('第 2 行，第 7 列');
  await tab(page,'gallery');
  await expect(button(page,'保存并应用')).toBeDisabled();
  await button(page,'返回校验').click();
  await expect(input).toHaveValue(/"y":true/);
  await input.fill(JSON.stringify(template));await button(page,'校验并预览').click();
  await expect(page.locator('.growth-section .setting-trigger')).toHaveCount(1);
  await expect(button(page,'另存为新作品')).toHaveCount(0);
  await tab(page,'appearance');await page.getByLabel('叶片 HEX').fill('#1a2b3c');
  await button(page,'保存到我的作品').click();
  await expect(page.locator('[data-work=tiny-shoot]')).toHaveAttribute('aria-pressed','true');
  await tab(page,'importTab');await button(page,'编辑 JSON').click();
  await expect(input).toBeFocused();
  const data=JSON.parse(await input.inputValue());
  expect(data.colors.leaf).toBe('#1a2b3c');
  data.colors.leaf='#0989ff';
  await input.fill(JSON.stringify(data));
  await button(page,'校验并预览').click();
  await expect(page.locator('.growth-preview [fill="#0989ff"]').first()).toBeAttached();
  await expect(button(page,'保存')).toBeEnabled();
  await apply(page);await page.reload();
  await expect(art(page).locator('[fill="#0989ff"]').first()).toBeAttached();
});

test('reimporting a work keeps its new colours when copied, reopened, exported or applied',async({page})=>{
  await open(page);await tab(page,'importTab');
  const input=studio(page).getByLabel('粘贴 JSON 或 SVG');
  const idle=studio(page).getByRole('checkbox',{name:'待机动态'});
  const leaf=(color:string)=>studio(page).locator('.growth-preview [fill="'+color+'"]').first();
  await input.fill(JSON.stringify(template));await button(page,'校验并预览').click();
  await tab(page,'appearance');
  await studio(page).getByLabel('叶片 HEX').fill('#1a2b3c');
  await idle.uncheck();
  await button(page,'保存到我的作品').click();
  await expect(studio(page).locator('[data-work=tiny-shoot]')).toHaveAttribute('aria-pressed','true');

  const incoming={...template,revision:2,name:'Blue leaves',colors:{...template.colors,leaf:'#0989ff'}};
  await tab(page,'importTab');
  await studio(page).locator('.growth-exchange input[type=file]').first().setInputFiles({
    name:'leaves.zip',mimeType:'application/zip',buffer:Buffer.from(zipSync({'work.json':strToU8(JSON.stringify(incoming))})),
  });
  await expect(leaf(incoming.colors.leaf)).toBeAttached();
  await button(page,'另存为新作品').click();
  const copy=studio(page).locator('[data-work]').filter({hasText:incoming.name});
  await expect(copy).toHaveAttribute('aria-pressed','true');
  const id=await copy.getAttribute('data-work');
  expect(id).not.toBe(template.id);
  await page.reload();
  await choose(page,template.id);await expect(leaf('#1a2b3c')).toBeAttached();
  await choose(page,id!);await expect(leaf(incoming.colors.leaf)).toBeAttached();
  await tab(page,'appearance');await expect(idle).not.toBeChecked();
  await button(page,'恢复默认外观').click();
  await tab(page,'importTab');
  const [download]=await Promise.all([page.waitForEvent('download'),button(page,'导出 JSON').click()]);
  expect(JSON.parse(await readFile(await download.path(),'utf8'))).toMatchObject({id,colors:incoming.colors});

  await input.fill(JSON.stringify(incoming));await button(page,'校验并预览').click();
  await expect(studio(page).locator('.growth-bottom .primary')).toContainText('更新作品');
  await apply(page);
  await expect(art(page)).toHaveAttribute('data-art',template.id);
  await expect(art(page).locator('[fill="#0989ff"]').first()).toBeAttached();
});

test('creator preserves the unsent brief and retries the same base without growing the page',async({page})=>{
  const calls:string[]=[];
  await page.route('**/api/ai/growth',async route=>{
    calls.push(JSON.stringify(route.request().postDataJSON().messages));
    if(calls.length===1)return route.fulfill({status:429,json:{error:'RATE_LIMITED'}});
    await send(route,{edits:[{path:['colors','stem'],value:calls.length===2?'#fef101':'#ba7421'}]});
  });
  await page.setViewportSize({width:390,height:844});
  await page.goto('/today');await expect(art(page)).toBeVisible();await syntheticModel(page);
  await open(page);await tab(page,'create');
  const description=page.getByLabel('描述想制作的形象或修改要求');
  await button(page,'基于当前作品').click();
  const text='Long description '.repeat(150);
  await description.fill(text);await tab(page,'appearance');await tab(page,'create');
  await expect(description).toHaveValue(text);
  await expect(button(page,'基于当前作品')).toHaveAttribute('aria-pressed','true');
  // Reopening the assistant reloads the encrypted model binding. Enter
  // inserts a line break until there is an active model to send to.
  await expect(studio(page).locator('.growth-agent-bar .setting-trigger')).toHaveText(/illustrator/);
  await expect(button(page,'发送给服务商')).toBeEnabled();
  const accepted=await description.evaluate(node=>[{}, {shiftKey:true}, {isComposing:true}].map(modifiers=>
    node.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true,repeat:true,...modifiers}))));
  expect(accepted).toEqual([false,true,true]);
  await description.press('Shift+Enter');expect(calls).toHaveLength(0);
  await description.press('Enter');await expect(button(page,'重试')).toBeInViewport();
  await button(page,'重试').click();
  await expect(page.locator('.growth-preview [stroke="#fef101"]').first()).toBeAttached();
  await button(page,'重新生成').click();
  await expect(page.locator('.growth-preview [stroke="#ba7421"]').first()).toBeAttached();
  expect(calls).toHaveLength(3);expect(new Set(calls).size).toBe(1);
  const log=studio(page).getByRole('log');
  await expect(log.locator('[data-role]')).toHaveCount(2);
  await expect(log.locator('.writing-receipt')).toHaveCount(1);
  expect(await log.evaluate(node=>node.clientHeight<=260 && node.scrollHeight>node.clientHeight
    && node.scrollHeight-node.clientHeight-node.scrollTop<2)).toBe(true);
  await checkJumpToLatest(studio(page).locator('.growth-create'));
  expect(await saved(page)).toBe('boston-fern');
});

test('image attachments require an explicit choice for the current draft',async({page})=>{
  const sent:{messages:{content:string}[];attachments?:{mime:string;data:string}[]}[]=[];
  await page.route('**/api/ai/growth',async route=>{
    sent.push(route.request().postDataJSON());
    await send(route,{edits:[{path:['name'],value:'Image '+sent.length}]});
  });
  await page.goto('/today');await expect(art(page)).toBeVisible();await syntheticModel(page);
  await open(page);await tab(page,'importTab');
  const data=await page.evaluate(()=>{
    const canvas=document.createElement('canvas');canvas.width=40;canvas.height=40;
    canvas.getContext('2d')!.fillRect(6,8,28,19);
    return canvas.toDataURL().split(',')[1];
  });
  await studio(page).locator('input[type=file]').first().setInputFiles({
    name:'sprig.png',mimeType:'image/png',buffer:Buffer.from(data,'base64'),
  });
  await expect(studio(page).locator('.growth-preview image')).toBeAttached();
  await tab(page,'create');
  const attach=studio(page).getByRole('checkbox');
  await expect(attach).not.toBeChecked();
  await attach.check();
  await button(page,'从零制作').click();await expect(attach).toHaveCount(0);
  await button(page,'基于当前作品').click();await expect(attach).not.toBeChecked();
  const describe=studio(page).locator('.growth-create textarea');
  for(const n of [1,2]){
    if(n===2)await attach.check();
    await describe.fill('Name change '+n);
    await describe.press('Enter');
    await expect(studio(page).locator('.growth-title')).toHaveText('Image '+n);
    await expect(attach).not.toBeChecked();
  }
  expect(sent).toHaveLength(2);
  expect(sent[0].attachments??[]).toHaveLength(0);
  expect(sent[1].attachments).toMatchObject([{mime:'image/png',data}]);
  for(const {messages} of sent){
    const text=messages.map(m=>m.content).join('');
    expect(text).toContain('@keep:image');expect(text).not.toContain(data);
  }
  await attach.check();await button(page,'撤销').click();
  await expect(studio(page).locator('.growth-title')).toHaveText('Image 1');
  await expect(attach).not.toBeChecked();
});

test('questions in blank creation stay read-only and isolated from the current artwork',async({page})=>{
  const inputs:{intent?:string;messages:{content:string}[]}[]=[];
  await page.route('**/api/ai/growth',route=>{
    const input=route.request().postDataJSON();
    inputs.push(input);
    if (inputs.length===1) return send(route,{answer:'Choose a soft green palette.'});
    return send(route,{...template,name:'Unrequested plant'});
  });
  await page.goto('/today');
  await expect(art(page)).toBeVisible();
  await syntheticModel(page);
  await open(page);await tab(page,'create');
  const compose=studio(page).locator('.writing-chat-compose textarea');
  await compose.fill('How can I make the leaves look natural?');await compose.press('Enter');
  await expect(studio(page).getByRole('log')).toContainText('Choose a soft green palette.');
  await compose.fill('这段设计合理吗');await compose.press('Enter');
  await expect(studio(page).getByRole('alert')).toBeVisible();
  expect(inputs.map(input=>input.intent)).toEqual(['ask','ask']);
  expect(JSON.stringify(inputs[1].messages)).toContain('soft green palette');
  expect(JSON.stringify(inputs)).not.toMatch(/boston-fern|@keep:|Unrequested plant/);
  await expect(studio(page).locator('.growth-preview [data-art=boston-fern]')).toBeVisible();
  await expect(button(page,'撤销')).toBeDisabled();
  await expect(button(page,'发送校验错误并修复')).toHaveCount(0);
  expect(await saved(page)).toBe('boston-fern');
});
