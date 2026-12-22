import { expect, test } from '@playwright/test';
import { preferParser, reparse } from './tree-engine-helpers';

const origin = 'http://127.0.0.1:8787';
const source = 'Which article did the editor who studies history suggest that the students read before they wrote their reports?';

test('installs, reloads, and falls back from the enhanced dependency model offline', async ({ page, context, request }) => {
  test.setTimeout(150_000);
  await page.setViewportSize({width:390,height:844});
  const policy = async (path: string) => (await request.get(origin + path)).headers()['content-security-policy'];
  expect(await policy('/tree-parser/dependency-v1.js')).toContain("'wasm-unsafe-eval'");
  expect(await policy('/tree-parser/dependency-decoder-v1.js')).not.toContain("'wasm-unsafe-eval'");
  expect(await policy('/library/trees')).not.toContain("'wasm-unsafe-eval'");
  await page.addInitScript(() => {
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
      writeText: async (text:string) => { Reflect.set(window,'treeText',text); },
    }});
    const NativeWorker = window.Worker;
    const results: string[] = [];
    Reflect.set(window,'dependencyResults',results);
    window.Worker = class extends NativeWorker {
      private held = false;
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url,options);
        const script = String(url).split('/').pop()!;
        if (!['dependency-v1.js','worker-v1.js'].includes(script)) return;
        this.addEventListener('message',event => {
          if (script === 'dependency-v1.js' && Reflect.get(window,'holdGraph')) {
            if (typeof event.data?.original === 'string') Reflect.set(window,'hasOriginal',true);
            else if (typeof event.data === 'string') {
              // Hold a real inference reply while a different sentence
              // supersedes it. Let the editor see the original UDPipe rows.
              event.stopImmediatePropagation();
              this.held = true;
              Reflect.set(window,'holdGraph',false);
              Reflect.set(window,'deliverLate',()=>this.dispatchEvent(new MessageEvent('message',{data:event.data})));
              return;
            }
          }
          if (typeof event.data === 'string' && event.data.includes('\troot\t')) results.push(script);
        });
      }
      override terminate() {
        if (this.held) Reflect.set(window,'heldStopped',true);
        super.terminate();
      }
    };
  });
  await page.goto(origin+'/library');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  const group = page.getByRole('group',{name:'句法树',exact:true});
  await group.getByRole('button').click();
  const pack = group.locator('.package-row').filter({hasText:'英语依存句法解析器（Stanza，需安装 UDPipe）'});
  const base = group.locator('.package-row').filter({hasText:'英语依存句法解析器（UDPipe）'});
  await base.getByRole('checkbox').check();
  await pack.getByRole('checkbox').check();
  await page.getByRole('button',{name:'下载所选资源',exact:true}).click();
  for (const row of [base,pack]) await expect(row).toContainText('已安装',{timeout:80_000});
  const keys = await page.evaluate(() => caches.keys());
  const enhancedCache = keys.find(key=>key.startsWith('lingfern-public-tree-dependency-'));
  expect(enhancedCache).toBeTruthy();
  await context.setOffline(true);
  await page.goto(origin+'/library/trees');
  const input = page.locator('#tree-source');
  const choose = async () => {
    const trigger = page.locator('.tree-form .setting-trigger');
    await expect(trigger).toBeVisible();
    if (await trigger.getAttribute('data-value') !== 'dependency') {
      await trigger.click();
      await page.getByRole('option',{name:'依存树',exact:true}).click();
    }
  };
  const submit = async (text:string,marker:string) => {
    await input.fill(text);
    await input.press('Enter');
    await expect(page.getByRole('treeitem',{name:marker,exact:true}).first()).toBeVisible({timeout:20_000});
    await expect(page.locator('.tree-board')).not.toHaveAttribute('aria-busy','true');
    await page.getByRole('button',{name:'复制文本',exact:true}).click();
    return await page.evaluate(()=>Reflect.get(window,'treeText') as string);
  };
  const engines = () => page.evaluate(()=>Reflect.get(window,'dependencyResults') as string[]);
  await choose();
  const result = await submit(source,'reports');
  await expect(page.locator('.tree-parser-result')).toHaveAttribute('data-parser','tree-dependency');
  expect(result).toContain('9 suggest 0 root');
  expect(result).toContain('2 article 13 obj');
  expect(result).toContain('7 studies 5 acl:relcl');
  expect(result).toContain('13 read 9 ccomp');
  expect(await engines()).toContain('dependency-v1.js');
  expect(await engines()).not.toContain('worker-v1.js');
  await page.evaluate(()=>Reflect.set(window,'holdGraph',true));
  await input.fill('The rabbit hid behind the fence.');
  await input.press('Enter');
  await page.waitForFunction(()=>Reflect.get(window,'hasOriginal') && typeof Reflect.get(window,'deliverLate') === 'function');
  await expect(page.locator('.tree-board')).toHaveAttribute('aria-busy','true');
  const fresh = await submit('The pilots will, I think, arrive early.','pilots');
  expect(fresh).toContain('2 pilots 8 nsubj');
  expect(fresh).toContain('8 arrive 0 root');
  expect(await page.evaluate(()=>Reflect.get(window,'heldStopped'))).toBe(true);
  await page.evaluate(()=>Reflect.get(window,'deliverLate')());
  await expect(page.getByRole('treeitem',{name:'pilots',exact:true})).toBeVisible();
  await expect(page.getByRole('treeitem',{name:'rabbit',exact:true})).toHaveCount(0);
  expect(await engines()).not.toContain('worker-v1.js');
  await page.reload();
  await choose();
  const repeated = await submit('The birds that followed the boat disappeared.','disappeared');
  expect(repeated).toContain('7 disappeared 0 root');
  expect(await engines()).toContain('dependency-v1.js');
  await reparse(page,'udpipe','tree-dependency','tree-parser');
  expect(await engines()).toContain('worker-v1.js');
  const before = await engines();
  await reparse(page,'rules','tree-parser','rules');
  expect(await engines()).toEqual(before);
  await reparse(page,'standard','rules','tree-dependency');
  // A preference change from the Library must invalidate the outstanding
  // response without reloading the draft, even if the worker replies late.
  const library = await context.newPage();
  await library.goto(origin+'/library');
  await library.locator('.offline-source-group-toggle[aria-controls$=":trees"]').click();
  const picker = library.locator('.tree-engine-choice');
  await picker.locator('.tree-engine-form button[aria-haspopup]').click();
  await picker.locator('[role=option][data-value=dependency]').click();
  await page.evaluate(()=>Reflect.set(window,'holdGraph',true));
  const pending = 'The rabbit hid behind the fence.';
  await input.fill(pending);
  await input.press('Enter');
  await page.waitForFunction(()=>Reflect.get(window,'hasOriginal') && typeof Reflect.get(window,'deliverLate') === 'function');
  await preferParser(library,'rules');
  await expect(page.locator('.tree-resources-trigger')).toContainText('内置规则');
  await expect(page.locator('.tree-board')).not.toHaveAttribute('aria-busy','true');
  expect(await page.evaluate(()=>Reflect.get(window,'heldStopped'))).toBe(true);
  await page.evaluate(()=>Reflect.get(window,'deliverLate')());
  await expect(input).toHaveValue(pending);
  await expect(page.getByRole('treeitem',{name:'disappeared',exact:true})).toBeVisible();
  await expect(page.getByRole('treeitem',{name:'rabbit',exact:true})).toHaveCount(0);
  await preferParser(library,'standard');
  await expect(page.locator('.tree-resources-trigger')).toContainText('Stanza');
  await library.close();
  // Remove just one chunk from this isolated context. An install marker
  // alone cannot make an incomplete model eligible after a cold reload.
  expect(await page.evaluate(async key=>{
    const cache = await caches.open(key);
    return cache.delete('/resources/tree-dependency-v1/vectors-0.bin');
  },enhancedCache!)).toBe(true);
  await page.reload();
  await choose();
  expect(await submit('The book that she bought is new.','bought')).toContain('acl:relcl');
  expect(await engines()).toContain('worker-v1.js');
  expect(await engines()).not.toContain('dependency-v1.js');
  await expect(page.locator('.tree-parser-result')).toHaveAttribute('data-parser','tree-parser');
  await expect(page.locator('.tree-resources-trigger')).toContainText('Stanza');
  await page.locator('.tree-resources-trigger').click();
  const panel = page.locator('.tree-resources-dialog');
  await expect(panel.getByRole('switch')).not.toBeChecked();
  await panel.getByRole('switch').check();
  await expect(panel.locator('.tree-engine-choice .setting-trigger')).toHaveAttribute('data-value','udpipe');
  await expect(panel.locator('.tree-engine-current bdi')).toHaveText('Stanza → UDPipe');
});
