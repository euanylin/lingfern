import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {chromium,expect} from '@playwright/test';
const origin='http://127.0.0.1:8787',catalogue=JSON.parse(readFileSync('public/resources/catalogue.json'));
const target=catalogue.sources.packs.find(p=>p.skill==='listening'&&p.sourceFamilies.includes('gutenberg'));
const initial=structuredClone(catalogue);initial.sources.packs=initial.sources.packs.filter(p=>p.id!==target.id);
const newRows=catalogue.offline.groups.length+catalogue.sources.packs.length,initialRows=newRows-1;
let live=initial;const errors=[];
const browser=await chromium.launch({channel:'chrome',headless:true});
const context=await browser.newContext({viewport:{width:1440,height:900},locale:'zh-CN',reducedMotion:'reduce'}),page=await context.newPage();
const route=async p=>{p.on('pageerror',e=>errors.push(e.message));await p.route('**/resources/catalogue.json',r=>r.fulfill({json:live}));};
const expand=async p=>{await expect(p.locator('.offline-install')).toHaveAttribute('aria-busy','false');const closed=p.locator('.offline-source-group-toggle[aria-expanded=false]');while(await closed.count())await closed.first().click();};
// Wait for this page to be controlled before testing offline module workers.
async function reloadInstalled(p, count) {
  await p.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated', null, {timeout: 90_000});
  await p.reload();
  await expand(p);
  await expect(p.locator('.package-row')).toHaveCount(count);
  expect(await p.evaluate(() => navigator.serviceWorker.controller?.state)).toBe('activated');
}
const sha=b=>createHash('sha256').update(b).digest('hex');
const rows=async p=>p.evaluate(()=>new Promise((resolve,reject)=>{const open=indexedDB.open('lingfern');open.onerror=()=>reject(open.error);open.onsuccess=()=>{const db=open.result,request=db.transaction('communityPacks').objectStore('communityPacks').getAll();request.onsuccess=()=>{resolve(request.result);db.close();};request.onerror=()=>reject(request.error);};}));
try{
 await route(page);await page.goto(origin+'/library');await expand(page);await expect(page.locator('.package-row')).toHaveCount(initialRows);
 await reloadInstalled(page,initialRows);
 assert.equal((await rows(page)).length,0);
 const scripts=await page.locator('script[type=module][src]').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('src')));
 const scriptHashes=async()=>Promise.all(scripts.map(async script=>({script,sha256:sha(new Uint8Array(await (await fetch(origin+script)).arrayBuffer()))})));
 const scriptsBefore=await scriptHashes();
 live=catalogue;await page.goto(origin+'/today');await page.goto(origin+'/library');await expand(page);await expect(page.locator('.package-row')).toHaveCount(newRows);
 const preview=target.title['zh-Hans'].split(' · ').slice(2).join(' · ');
 const row=page.locator('.package-row').filter({has:page.getByText(preview,{exact:true})});
 await expect(row).toHaveCount(1);
 const topic=await row.locator('xpath=ancestor::*[@role="group"][1]').locator('.offline-source-group-toggle span').first().innerText();
 await expect(row.getByRole('checkbox')).toHaveAccessibleName(`听力 · ${topic} · ${preview}`);
 await expect(row).toContainText(`${target.clips.toLocaleString()} 段`);await expect(row).toContainText(target.bytes<1048576?`${Math.ceil(target.bytes/1024)} KiB`:`${(target.bytes/1048576).toFixed(1)} MiB`);
 assert.deepEqual(await scriptHashes(),scriptsBefore);
 await row.locator('input').check();await page.getByRole('button',{name:'下载所选资源',exact:true}).click();await expect(row).toContainText('已安装',{timeout:90000});
 assert((await rows(page)).some(p=>p.hash===target.sha256&&p.state==='ready'));
 await row.locator('input').check();
 await page.getByRole('button',{name:'删除所选资源',exact:true}).click();
 await expect(page.getByRole('alertdialog')).toContainText('仅从当前档案移除 1 个主题包');
 await expect(page.getByRole('alertdialog')).not.toContainText('MiB');
 await page.getByRole('alertdialog').getByRole('button',{name:'取消'}).click();
 await page.locator('.resource-pack-tools summary').click();const downloading=page.waitForEvent('download');await page.locator('.resource-pack-links a').click();const download=await downloading;const zip=await download.path();assert.equal(sha(readFileSync(zip)),target.sha256);
 const second=await browser.newContext({viewport:{width:375,height:812},locale:'zh-CN',reducedMotion:'reduce'}),importer=await second.newPage();await route(importer);await importer.goto(origin+'/library');await expand(importer);await expect(importer.locator('.package-row')).toHaveCount(newRows);
 await reloadInstalled(importer,newRows);
 await second.setOffline(true);await importer.locator('.community-import input[type=file]').setInputFiles({name:download.suggestedFilename(),mimeType:'application/zip',buffer:readFileSync(zip)});await expect(importer.locator('.community-import')).toContainText('资源已安装。',{timeout:90000});
 const installed=await rows(importer);assert.equal(installed.length,1);assert.equal(installed[0].hash,target.sha256);assert.equal(installed[0].state,'ready');
 const clip=installed[0].spoken.records[0].clips[0];const audio=await importer.evaluate(async clip=>{const response=await fetch(clip.audio.src),bytes=await response.arrayBuffer(),digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(v=>v.toString(16).padStart(2,'0')).join('');const range=await fetch(clip.audio.src,{headers:{Range:'bytes=0-63'}});return {status:response.status,digest,range:range.status,rangeBytes:(await range.arrayBuffer()).byteLength};},clip);assert.equal(audio.status,200);assert.equal(audio.digest,clip.audio.sha256);assert.equal(audio.range,206);assert.equal(audio.rangeBytes,64);
 await importer.goto(origin+'/today');await expect(importer.getByRole('heading',{name:'今日',exact:true})).toBeVisible();await expect(importer.locator('.network-status[data-state=offline]').filter({hasText:/^已离线$/})).toBeVisible();
 await second.setOffline(false);
 for(const locale of ['zh-Hans','zh-Hant','en'])for(const theme of ['light','dark'])for(const width of [320,375,1440]){
  await importer.goto(origin+'/settings');const language=importer.locator('.settings-preferences .setting-trigger').nth(0);await language.click();await importer.locator(`[role=option][data-value="${locale}"]`).click();await expect(language).toHaveAttribute('data-value',locale);
  const appearance=importer.locator('.settings-preferences .setting-trigger').nth(1);await appearance.click();await importer.locator(`[role=option][data-value="${theme}"]`).click();await expect(appearance).toHaveAttribute('data-value',theme);
  await importer.setViewportSize({width,height:900});await importer.goto(origin+'/library');await expand(importer);await expect(importer.locator('.package-row')).toHaveCount(newRows);assert(await importer.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));const geometry=await importer.locator('.package-row').evaluateAll(rows=>rows.map(r=>{const b=r.getBoundingClientRect();return {height:b.height,left:b.left,right:b.right};}));assert(geometry.every(b=>b.height>=44&&b.left>=-1&&b.right<=width+1));
 }
 assert.deepEqual(errors,[]);console.log('PASS: data-only catalogue addition, unchanged JS, actual ZIP download, offline ZIP import/hash/Range and Today; 18 UI contexts.');
 await second.close();
}finally{await browser.close();}
