import { expect, test, type Page, type Route } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import type { TreeDiagram } from '../../src/shared/tree-diagram';
import { languagePacks } from '../../src/locales';
import { openWritingPanels } from './writing-workspace';

const secret = 'synthetic-tree-secret-value';
const origin = 'http://127.0.0.1:8787';
const board = (page: Page) => page.locator('.tree-board');
const field = (page: Page) => page.locator('#tree-source');
const button = (page: Page, name: string) => page.getByRole('button',{ name,exact:true });
const agent = (page: Page) => page.locator('.structure-agent');
const scopeTrigger = (page: Page) => agent(page).locator('.structure-scope .setting-trigger');
const root = (page: Page) => board(page).locator('[data-tree-node=n1]');

async function checkAssistantPosition(page: Page, label: string) {
  const frame = page.locator('.tree-frame');
  const trigger = frame.locator('.tree-zoom').getByRole('button',{name:label,exact:true});
  await expect(trigger).toBeEnabled();
  await expect(trigger).toHaveAttribute('aria-controls','structure-assistant');
  await expect(trigger).toHaveText('');
  await expect(trigger.locator('svg')).toBeVisible();
  const fullscreen = frame.locator('.tree-zoom-fullscreen');
  await expect(trigger).toHaveCSS('border-radius',await fullscreen.evaluate(el => getComputedStyle(el).borderRadius));
  const [canvas,buttonBox,zoom] = await Promise.all([frame,trigger,frame.locator('.tree-zoom-actions')].map(el => el.boundingBox()));
  const rtl = await frame.evaluate(el => getComputedStyle(el).direction === 'rtl');
  const [left,right] = rtl ? [buttonBox!,zoom!] : [zoom!,buttonBox!];
  expect(left.x).toBeGreaterThanOrEqual(canvas!.x);
  expect(left.x + left.width).toBeLessThan(right.x);
  expect(right.x + right.width).toBeLessThanOrEqual(canvas!.x + canvas!.width);
  const inset = rtl ? left.x - canvas!.x : canvas!.x + canvas!.width - right.x - right.width;
  expect(inset).toBeLessThanOrEqual(30);
  expect(buttonBox!.width).toBeGreaterThanOrEqual(44);
  expect(buttonBox!.height).toBeGreaterThanOrEqual(44);
  expect(buttonBox!.y + buttonBox!.height/2).toBeCloseTo(zoom!.y + zoom!.height/2,0);
  expect(await trigger.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
}

// Read the persisted draft independently of the editor UI.
const tree = (page: Page): Promise<TreeDiagram> => page.evaluate(async () => {
  const database = await new Promise<IDBDatabase>((resolve,reject) => {
    const request = indexedDB.open('lingfern');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise<TreeDiagram>((resolve,reject) => {
      const rows = database.transaction('settings').objectStore('settings').getAll();
      rows.onsuccess = () => {
        const draft = rows.result.find(row => row.key.endsWith(':treeDraft'));
        if (draft) resolve(JSON.parse(draft.value).diagram);
        else reject(Error('Missing draft'));
      };
      rows.onerror = () => reject(rows.error);
    });
  } finally { database.close(); }
});

async function restoreDetailedDraft(page: Page) {
  await page.evaluate(async () => {
    const {settings} = await import('/src/data/db.ts' as string);
    const row = (await settings.toArray()).find((item:{key:string}) => item.key.endsWith(':treeDraft'));
    const draft = JSON.parse(row.value);
    draft.detailed = draft.flipped = true;
    if (draft.diagram.analysis.original === 'fan-damn-tastic') {
      const morph = draft.diagram.nodes[2].morph;
      morph.note = 'pʰ tʲ ẽ 中文 ∅';
      morph.links.push({relation:'corresponds',range:'C₁|V',target:'n2'});
    }
    draft.diagram.analysis.convention = 'teaching: bases';
    await settings.put({...row,value:JSON.stringify(draft)});
  });
  await page.reload();
  await expect(board(page)).toContainText('→');
}

async function open(page: Page, configured = false) {
  await page.goto('/library/trees');
  await expect(field(page)).toBeEnabled();
  if (configured) {
    await page.evaluate(async key => {
      const { profiles } = await import('/src/data/db.ts' as string);
      const { saveAiKey } = await import('/src/data/aiVault.ts' as string);
      const { writeApiSettings } = await import('/src/data/apiSettings.ts' as string);
      const { writingModelIdentity } = await import('/src/shared/writingAi.ts' as string);
      const profile = await profiles.toCollection().first();
      const id = crypto.randomUUID();
      const provider = 'custom', baseUrl = 'https://gateway.example.com/v1';
      await saveAiKey(profile.id, { key, id, label:'Tree fixture', provider, baseUrl });
      const models = ['main','other'].map(model => ({ model, credentialId:id, provider, baseUrl }));
      await writeApiSettings(profile.id, () => ({profileId:profile.id,models,defaultModel:writingModelIdentity(models[0]),choices:{writing:writingModelIdentity(models[1])}}));
    },secret);
  }
}
async function generate(page: Page, word: string) {
  await field(page).fill(word);
  await field(page).press('Enter');
  await expect.poll(async () => (await tree(page)).analysis?.original).toBe(word);
}
async function runSkill(page: Page, name: 'AI 审查' | 'AI 修正') {
  if (!await agent(page).locator('.writing-selected-skills').getByText(name,{exact:true}).count()) {
    await button(page,'选择技能或技能包').click();
    await agent(page).getByRole('option').filter({hasText:name}).click();
  }
  await button(page,'发送给服务商').click();
}
async function chooseMode(page: Page, label: string, touch = false) {
  const trigger = page.locator('.structure-mode h1 button');
  // The disabled placeholder is still in syntax mode during draft recovery.
  await expect(trigger).toBeEnabled();
  if (await trigger.getAttribute('aria-label') !== label) {
    if (touch) await trigger.tap();
    else await trigger.click();
    const item = page.locator('.structure-mode').getByRole('option',{name:label,exact:true});
    if (touch) await item.tap();
    else await item.click();
  }
  await expect(trigger).toHaveAccessibleName(label);
  await expect(trigger).toHaveAttribute('aria-expanded','false');
}

async function chooseWork(page: Page, text: string) {
  const picker = page.locator('.structure-candidate');
  const trigger = picker.locator('.setting-trigger');
  if (await trigger.getAttribute('aria-expanded') !== 'true') await trigger.click();
  await picker.getByRole('option').filter({hasText:text}).first().click();
  await expect(trigger).toContainText(text);
  await expect(trigger).toBeFocused();
}
async function save(page: Page, name: string) {
  await page.locator('.tree-save-actions').getByText('保存',{exact:true}).click();
  const dialog = page.locator('.backup-export-dialog');
  await dialog.getByRole('textbox').fill(name);
  await dialog.getByRole('button',{name:'保存',exact:true}).click();
  await expect(dialog).toHaveCount(0);
}
async function downloadBytes(page: Page, format: string) {
  await button(page,'导出').click();
  const dialog = page.locator('.backup-export-dialog');
  await dialog.locator('.tree-format-suffix').click();
  await dialog.getByRole('option',{name:format,exact:true}).click();
  const [file] = await Promise.all([page.waitForEvent('download'),dialog.getByRole('button',{name:'保存',exact:true}).click()]);
  await expect(dialog).toHaveCount(0);
  return readFileSync(await file.path());
}
async function download(page: Page, format: string) {
  return (await downloadBytes(page,format)).toString('utf8');
}
function send(route: Route, reply: unknown) {
  const text = typeof reply === 'string' ? reply : JSON.stringify(reply);
  const chunks = [text.slice(0,11),text.slice(11)].map(text => 'data: ' + JSON.stringify({delta:{text}}) + '\n\n').join('');
  return route.fulfill({contentType:'text/event-stream',body:chunks + 'data: [DONE]\n\n'});
}
type Snapshot = { task:string; workId:string; scope:string | null; tree:TreeDiagram; version:number; instruction:string };
function capture(route: Route): Snapshot {
  const body = route.request().postDataJSON();
  expect(body).toMatchObject({ key:secret,provider:'custom',baseUrl:'https://gateway.example.com/v1' });
  expect(JSON.stringify(body.messages)).not.toContain(secret);
  const snapshot = JSON.parse(body.messages.at(-1).content);
  expect(snapshot.pack).toBe(snapshot.tree.analysis.mode);
  expect(snapshot.skills).toHaveLength(1);
  expect(snapshot.skills[0].name).toBe((snapshot.task === 'ask' ? 'explain' : snapshot.task) + '-' + snapshot.pack);
  expect(snapshot.skills[0].instructions.length).toBeGreaterThan(100);
  return snapshot;
}
const proposal = (node: string, label: string) => ({answer:'Checked',items:[{node,severity:'error',reason:'Revise label',edits:[{op:'set',id:node,label}]}]});

test('uses the same live API connection, model and effort from both assistants and after reload', async ({page,context}) => {
  const writingPage = await context.newPage();
  const writing = writingPage.locator('#writing-assistant');
  const panel = agent(page);
  const treeModel = panel.locator('.writing-compose-options .setting-trigger');
  const writingModel = writing.locator('.writing-compose-options .setting-trigger');
  const endpoint = 'https://gateway.example.com/v1', updated = 'https://second.example.com/v2';
  const replacement = 'synthetic-new-key-4321';
  const discoveries: unknown[] = [];
  let pending: Route | undefined;
  await context.route('**/api/writing/models', route => {
    discoveries.push(route.request().postDataJSON());
    return route.fulfill({json:{models:[{id:'first'},{id:'second',effort:{levels:['low','high']}}]}});
  });
  await context.route('**/api/writing/generate', route => send(route,'Writing reply'));
  await context.route('**/api/ai/tree', route => {
    const body = route.request().postDataJSON();
    if (JSON.parse(body.messages.at(-1).content).task === 'fix') { pending = route; return; }
    return send(route,'Tree reply');
  });
  await open(page);
  await button(page,'AI 助手').click();
  await panel.locator('textarea').fill('Why this analysis?');
  await writingPage.goto('/writing');
  await openWritingPanels(writingPage,'assistant');
  await writing.getByRole('button',{name:'添加模型',exact:true}).click();
  await writing.getByRole('button',{name:/^服务商:/}).click();
  await writing.getByRole('option',{name:/自定义/}).click();
  const form = writing.locator('.writing-model-form');
  await form.getByLabel('基础 URL').fill(endpoint + '/');
  await form.getByLabel('API 密钥').fill(secret);
  await form.getByRole('button',{name:'添加密钥'}).click();
  await expect(writing.getByText('API 连接验证通过')).toBeVisible();
  await writing.getByRole('checkbox',{name:'first'}).check();
  await writing.getByRole('checkbox',{name:'second'}).check();
  await writing.getByRole('button',{name:'添加所选模型'}).click();
  await writing.locator('.writing-saved-model').getByText('first',{exact:true}).click();
  await expect(treeModel).toContainText('first');
  await expect(panel.locator('textarea')).toHaveValue('Why this analysis?');
  const initial = page.waitForRequest('**/api/ai/tree');
  await panel.locator('textarea').press('Enter');
  expect((await initial).postDataJSON()).toMatchObject({provider:'custom',baseUrl:endpoint,key:secret,model:'first'});
  await expect(panel.getByRole('log')).toContainText('Tree reply');

  await button(page,'助手设置').click();
  await panel.getByRole('menuitem',{name:'API 设置'}).click();
  await expect(panel.getByText('API 连接验证通过')).toBeVisible();
  await panel.getByRole('button',{name:/^编辑密钥:/}).click();
  const edit = panel.locator('.writing-credential-rename');
  await edit.getByLabel('基础 URL').fill(updated);
  // The masked field is deliberately left empty when only the endpoint changes.
  await edit.getByRole('button',{name:'保存'}).click();
  await expect.poll(() => discoveries.at(-1)).toEqual({provider:'custom',baseUrl:updated,key:secret});
  await panel.locator('.writing-saved-model').getByText('second',{exact:true}).click();
  await expect(writingModel).toContainText('second');
  await treeModel.click();
  await panel.getByRole('slider',{name:'思考强度'}).press('End');
  await page.keyboard.press('Escape');
  await expect(writingModel).toHaveAccessibleDescription('高');
  const generated = writingPage.waitForRequest('**/api/writing/generate');
  await writing.locator('.writing-chat-compose textarea').fill('Check my draft.');
  await writing.locator('.writing-chat-compose textarea').press('Enter');
  expect((await generated).postDataJSON()).toMatchObject({provider:'custom',baseUrl:updated,key:secret,model:'second',effort:'high'});
  await expect(writing.getByRole('log')).toContainText('Writing reply');

  const original = await tree(page);
  await panel.locator('textarea').fill('修正根节点');
  await panel.locator('textarea').press('Enter');
  await expect.poll(() => pending?.request().postDataJSON().effort).toBe('high');
  await expect(panel.getByRole('log').getByRole('status')).toContainText('处理中');
  await writing.getByRole('button',{name:'助手设置'}).click();
  await writing.getByRole('menuitem',{name:'模型设置'}).click();
  await writing.getByRole('button',{name:/^编辑密钥:/}).click();
  const change = writing.locator('.writing-credential-rename');
  await change.getByLabel('API 密钥').fill(replacement);
  await change.getByRole('button',{name:'保存'}).click();
  await expect(writing.locator('.writing-credential-open')).toContainText('4321');
  await expect(panel.getByRole('log').getByRole('status')).toHaveText('已停止');
  await expect(panel.locator('textarea')).toHaveValue('修正根节点');
  await send(pending!,proposal('n1','Stale response')).catch(() => {});
  expect(await tree(page)).toEqual(original);
  await expect(treeModel).not.toHaveAccessibleDescription('高');
  await Promise.all([page.reload(),writingPage.reload()]);
  await button(page,'AI 助手').click();
  await openWritingPanels(writingPage,'assistant');
  await expect(writingModel).toContainText('second');
  await expect(treeModel).toContainText('second');
  expect(await tree(page)).toEqual(original);
  await expect(panel.getByRole('log')).toContainText('Tree reply');
  await expect(panel.getByRole('log')).not.toContainText('Writing reply');
  const refreshed = page.waitForRequest('**/api/ai/tree');
  await panel.locator('textarea').fill('Explain the phrase');
  await panel.locator('textarea').press('Enter');
  const sent = (await refreshed).postDataJSON();
  expect(sent).toMatchObject({provider:'custom',baseUrl:updated,key:replacement,model:'second'});
  expect(sent).not.toHaveProperty('effort');
  expect(JSON.stringify(sent.messages)).not.toContain(secret);
  await writingPage.close();
});

test('shows the worked morphology example on first use and after reopening a cleared board',async ({page}) => {
  await open(page);
  await chooseMode(page,'形态树');
  const source = field(page);
  const reference = page.locator('#tree-generated-reference');
  await expect(source).toHaveValue('ungrammatically');
  await expect(reference).toHaveText('自动生成，仅供参考。');
  await expect(button(page,'撤销')).toBeDisabled();
  await expect(page.locator('#tree-label')).toHaveValue('ungrammatically');
  await expect.poll(async () => (await tree(page)).nodes.map(n => n.label)).toEqual([
    'ungrammatically','ungrammatical','un-','grammatical','grammar','-ical','-ly',
  ]);
  const nodes = await board(page).getByRole('treeitem').allTextContents();
  await page.locator('#tree-label').fill('Edited');
  await source.fill('unfinished');
  await chooseMode(page,'句法树');
  await expect(source).toHaveValue('The man who caught the ball is my uncle');
  await chooseMode(page,'形态树');
  await page.reload();
  await expect(source).toHaveValue('unfinished');
  await expect(root(page)).toContainText('Edited');
  await expect(reference).toHaveCount(0);
  await button(page,'清空').click();
  await expect(source).toHaveValue('');
  await expect(root(page)).toHaveText('X');
  await expect(button(page,'清空')).toBeDisabled();
  await button(page,'撤销').click();
  await expect(root(page)).toContainText('Edited');
  await button(page,'重做').click();
  await expect(source).toHaveValue('');
  // The input clears before the draft transaction commits.
  await expect.poll(async () => (await tree(page)).nodes.map(node => node.label)).toEqual(['X']);
  await page.reload();
  await expect(source).toHaveValue('ungrammatically');
  await expect(board(page).getByRole('treeitem')).toHaveText(nodes);
  await expect(reference).toBeVisible();
  await expect(button(page,'撤销')).toBeDisabled();
  await generate(page,'unlockable');
  const candidates = page.locator('.structure-candidate');
  await expect(candidates).toBeVisible();
  await button(page,'撤销').click();
  await expect(source).toHaveValue('ungrammatically');
  await expect(board(page).getByRole('treeitem')).toHaveText(nodes);
  await expect(candidates).toHaveCount(0);
  await button(page,'重做').click();
  await expect(source).toHaveValue('unlockable');
  await candidates.locator('.setting-trigger').press('Enter');
  await expect(candidates.getByRole('option')).toHaveText([/cannot be locked/, /can be unlocked/]);
});

test('keeps a clear undoable across modes and restores the example when reopening that mode',async ({page}) => {
  await open(page);
  await chooseMode(page,'形态树');
  await button(page,'清空').click();
  await chooseMode(page,'句法树');
  await chooseMode(page,'形态树');
  await expect(field(page)).toHaveValue('');
  await expect(button(page,'撤销')).toBeEnabled();
  await chooseMode(page,'句法树');
  await page.reload();
  await chooseMode(page,'形态树');
  await expect(field(page)).toHaveValue('ungrammatically');
  await expect(root(page)).toContainText('ungrammatically');
  await expect(button(page,'撤销')).toBeDisabled();
});

test('edits alternatives independently, saves, switches modes, restores and exports without a provider',async ({page},info) => {
  await open(page);
  await chooseMode(page,'形态树');
  await generate(page,'unlockable');
  await expect(page.locator('.structure-candidate')).toContainText('cannot be locked');
  await chooseWork(page,'can be unlocked');
  await page.locator('#tree-label').fill('A₁');
  await save(page,'reading one');
  await chooseWork(page,'cannot be locked');
  await expect(root(page)).toContainText('unlockable');
  await page.locator('#tree-label').fill('A₂');
  await save(page,'reading two');
  await chooseWork(page,'can be unlocked');
  await expect(root(page)).toContainText('A₁');
  await expect(page.getByLabel('分析语言',{exact:true})).toHaveCount(0);
  await generate(page,'happiness');
  const d = await tree(page);
  expect(d.nodes[2].morph?.links?.[0]).toMatchObject({relation:'attaches',target:'n2'});
  await button(page,'AI 助手').click();
  await expect(agent(page).getByRole('status')).toContainText('尚未配置 API');
  await agent(page).getByRole('textbox').fill('保留这个问题');
  await button(page,'添加模型').click();
  await expect(agent(page).getByLabel('API 密钥')).toBeVisible();
  await expect(page).toHaveURL(/\/library\/trees$/);
  await agent(page).getByRole('button',{name:'返回',exact:true}).click();
  await expect(agent(page).getByRole('textbox')).toHaveValue('保留这个问题');
  await agent(page).locator('.writing-dismiss').click();
  await board(page).locator('[data-tree-node=n3]').click();
  await page.locator('#tree-label').fill('-ness ɑ̃');
  const edited = await tree(page);
  expect(edited.nodes[2].label).toBe('-ness ɑ̃');
  const json = await download(page,'JSON');
  expect(JSON.parse(json)).toEqual(edited);
  expect(await download(page,'SVG')).toContain('-ness');
  await page.reload();
  await expect.poll(() => tree(page)).toEqual(edited);
  await expect(board(page)).toContainText('-ness ɑ̃');
  await chooseMode(page,'句法树');
  await expect(board(page)).toContainText('caught');
  await chooseMode(page,'形态树');
  await expect.poll(() => tree(page)).toEqual(edited);
  await expect(page.locator('.structure-candidate')).toHaveCount(0);
  await page.goto('/library/trees?q=reading%20one');
  await expect(root(page)).toContainText('A₁');
  await field(page).fill(json);
  await field(page).press('Enter');
  await expect(root(page)).toContainText('happiness');
  expect(await tree(page)).toEqual(edited);
  await page.screenshot({path:info.outputPath('morphology.png'),fullPage:true});
  await page.goto('/library/trees?q=reading%20two');
  await expect(root(page)).toContainText('A₂');
});

test('the fullscreen scope menu follows the selected node and locks the submitted subtree while waiting',async ({page}) => {
  await page.setViewportSize({width:320,height:780});
  await page.emulateMedia({colorScheme:'dark'});
  let pending: Route | undefined;
  await page.route('**/api/ai/tree',route => { pending = route; });
  await open(page,true);
  await chooseMode(page,'形态树');
  await checkAssistantPosition(page,'AI 助手');
  await button(page,'全屏').click();
  await page.setViewportSize({width:568,height:320});
  await checkAssistantPosition(page,'AI 助手');
  await expect.poll(async () => {
    const [rootBox,zoom] = await Promise.all([root(page).boundingBox(),page.locator('.tree-zoom').boundingBox()]);
    return rootBox!.y - zoom!.y - zoom!.height;
  }).toBeGreaterThanOrEqual(0);
  await page.setViewportSize({width:895,height:780});
  const node = (id:string) => board(page).locator('[data-tree-node=' + id + ']');
  await node('n2').click();
  await button(page,'AI 助手').click();
  const scope = scopeTrigger(page), menu = agent(page).getByRole('listbox',{name:'目标节点'});
  await scope.click();
  await menu.getByRole('option',{name:'选中子树 · n2 · ungrammatical',exact:true}).click();
  await scope.click();
  await node('n4').click();
  await expect(menu).toBeHidden();
  await scope.click();
  await expect(menu.getByRole('option',{selected:true})).toHaveText('选中子树 · n4 · grammatical');
  await scope.click();
  await expect(menu).toBeHidden();
  const composer = agent(page).locator('textarea');
  await composer.fill('为什么？');
  await composer.press('Enter');
  await expect.poll(() => pending && capture(pending).scope).toBe('n4');
  await node('n2').click();
  await expect(scope).toBeDisabled();
  await expect(scope).toHaveAccessibleName('目标节点: 选中子树 · n4');
  await send(pending!,'Explanation');
  await expect(scope).toBeEnabled();
  await expect(scope).toHaveAccessibleName('目标节点: 选中子树 · n2');
});

for (const morph of [false,true]) test('uses saved models for review, scoped fixes, questions and follow-up — ' + (morph ? 'morphology':'syntax'),async ({page},info) => {
  const snapshots: Snapshot[] = [];
  await page.route('**/api/ai/tree',route => {
    const snap = capture(route);
    const body = route.request().postDataJSON();
    expect(body.model).toBe(snapshots.length === 0 ? 'other' : 'main');
    snapshots.push(snap);
    if (snap.task === 'ask') return send(route,'Because the modifier attaches here.');
    return send(route,proposal(snap.scope ?? snap.tree.root,'Revised'));
  });
  await open(page,true);
  if (morph) await chooseMode(page,'形态树');
  await generate(page,morph ? 'governmental' : 'The dog sleeps');
  if (morph) await button(page,'全屏').click();
  await button(page,'AI 助手').click();
  const model = agent(page).locator('.writing-compose-options .setting-trigger');
  await expect(model).toContainText('other');
  const original = await tree(page);
  await button(page,'AI 审查').click();
  await expect(agent(page).locator('.writing-selected-skills')).toContainText('AI 审查');
  await expect(agent(page).locator('.structure-suggestions')).toHaveCount(0);
  expect(snapshots).toHaveLength(0);
  await button(page,'发送给服务商').click();
  await expect(agent(page).getByText(/Revise label/)).toBeVisible();
  expect(await tree(page)).toEqual(original);
  await model.click();
  await agent(page).getByRole('option').filter({hasText:'main'}).click();
  await board(page).locator('[data-tree-node=n2]').click();
  const scope = scopeTrigger(page), menu = agent(page).getByRole('listbox',{name:'目标节点'});
  await expect(scope).toHaveAccessibleName('目标节点: 整棵树');
  await scope.click();
  await expect(menu.getByRole('option',{selected:true})).toHaveText('整棵树');
  await expect(menu.getByRole('option',{selected:false})).toHaveText('选中子树 · n2 · ' + original.nodes.find(node => node.id === 'n2')!.label);
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(scope).toBeFocused();
  await scope.press('ArrowDown');
  await expect(menu.getByRole('option',{selected:false})).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(scope).toHaveAccessibleName('目标节点: 选中子树 · n2');
  await runSkill(page,'AI 审查');
  await expect(agent(page).getByText(/Revise label/)).toHaveCount(2);
  expect(snapshots[1]).toMatchObject({scope:'n2',task:'review',tree:original});
  expect(await tree(page)).toEqual(original);
  await button(page,'接受').click();
  await expect(board(page).locator('[data-tree-node=n2]')).toContainText('Revised');
  await expect(agent(page).locator('.structure-applied')).toContainText('n2 · Revised');
  if (morph) {
    await button(page,'退出全屏').click();
    await expect(agent(page).locator('.structure-applied')).toContainText('n2 · Revised');
    await expect(scope).toHaveAccessibleName('目标节点: 选中子树 · n2');
  }
  await button(page,'撤销').click();
  expect(await tree(page)).toEqual(original);
  await runSkill(page,'AI 修正');
  await expect(board(page).locator('[data-tree-node=n2]')).toContainText('Revised');
  expect(snapshots[2]).toMatchObject({scope:'n2',task:'fix'});
  await button(page,'撤销').click();
  expect(await tree(page)).toEqual(original);
  await button(page,'重做').click();
  await expect(board(page).locator('[data-tree-node=n2]')).toContainText('Revised');
  const revised = await tree(page);
  const composer = agent(page).getByRole('textbox');
  await composer.fill('为什么？');
  await composer.press('Enter');
  await expect(agent(page)).toContainText('Because the modifier');
  expect(await tree(page)).toEqual(revised);
  expect(snapshots.at(-1)?.tree).toEqual(revised);
  expect(snapshots.at(-1)?.version).toBeGreaterThan(snapshots[0].version);
  await scope.click();
  await expect(menu.getByRole('option',{selected:true})).toHaveText('选中子树 · n2 · Revised');
  await menu.getByRole('option',{name:'整棵树'}).click();
  await composer.fill('请直接修正根节点');
  await composer.press('Enter');
  await expect(root(page)).toContainText('Revised');
  expect(snapshots.at(-1)).toMatchObject({task:'fix',scope:null});
  await page.locator('#tree-label').fill('Manual');
  await save(page,'saved tree');
  expect(await download(page,'JSON')).not.toContain(secret);
  await page.screenshot({path:info.outputPath('agent.png'),fullPage:true});
  await page.reload();
  await expect(board(page)).toContainText('Manual');
  await button(page,'AI 助手').click();
  await expect(agent(page)).toContainText('Because the modifier');
  expect(await page.evaluate(async () => {
    const { settings } = await import('/src/data/db.ts' as string);
    return JSON.stringify((await settings.toArray()).filter((row:{key:string}) => row.key.includes('treeDraft')));
  })).not.toContain(secret);
});

test('handles late, cancelled, invalid and failed edits, timeout and automatic review exactly once',async ({page}) => {
  await page.addInitScript(() => {
    const timeout = AbortSignal.timeout;
    AbortSignal.timeout = ms => timeout(ms === 115000 && localStorage.getItem('fixture-timeout') ? 80 : ms);
  });
  const held: Route[] = [];
  const requests: Snapshot[] = [];
  let mode = 'ok';
  await page.route('**/api/writing/models',route => route.fulfill({json:{models:[{id:'main'},{id:'other'}]}}));
  await page.route('**/api/ai/tree',route => {
    const snap = capture(route);
    requests.push(snap);
    if (mode === 'hold') { held.push(route); return; }
    if (mode === 'invalid') return send(route,proposal('missing','Bad'));
    if (mode === 'auth') return route.fulfill({status:401,json:{reason:'auth'}});
    if (mode === 'error') return route.fulfill({status:429,json:{reason:'rate'}});
    if (mode === 'leak') return send(route,proposal(snap.tree.root,secret));
    return send(route,proposal(snap.tree.root,'Auto'));
  });
  await open(page,true);
  await chooseMode(page,'形态树');
  await button(page,'AI 助手').click();
  const toggleAuto = async (checked: boolean) => {
    await button(page,'助手设置').click();
    const toggle = agent(page).getByRole('menuitemcheckbox',{name:'生成后自动审查'});
    await expect(toggle).toHaveAttribute('aria-checked',String(!checked));
    await expect(toggle).toBeEnabled();
    await toggle.click();
  };
  await toggleAuto(true);
  await generate(page,'happiness');
  await expect(agent(page)).toContainText('Revise label');
  await expect(root(page)).toContainText('happiness');
  await page.locator('#tree-label').fill('A');
  await toggleAuto(false);
  expect(requests.map(s => s.task)).toEqual(['review']);
  mode = 'hold';
  const hold = async () => {
    const count = held.length;
    await runSkill(page,'AI 修正');
    await expect.poll(() => held.length).toBe(count+1);
    return held[count];
  };
  const late = await hold();
  await page.locator('#tree-label').fill('Latest');
  await send(late,proposal('n1','Old'));
  await expect(agent(page)).toContainText('树已更改');
  await expect(root(page)).toContainText('Latest');
  const cancelled = await hold();
  await button(page,'停止').click();
  mode = 'invalid';
  await button(page,'重试').click();
  await expect(agent(page).getByRole('alert')).toBeVisible();
  await send(cancelled,proposal('n1','Cancelled')).catch(() => {});
  mode = 'auth';
  await button(page,'重试').click();
  await expect(agent(page).getByRole('alert')).toContainText('401');
  await button(page,'API 设置').click();
  await expect(agent(page).getByText('API 连接验证通过')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(agent(page).getByRole('alert')).toContainText('401');
  for (const failure of ['error','leak','hold']) {
    mode = failure;
    if (failure === 'hold') await page.evaluate(() => localStorage.setItem('fixture-timeout','true'));
    await runSkill(page,'AI 修正');
    await expect(agent(page).getByRole('alert')).toContainText(failure === 'error' ? '429' : '处理失败');
    await expect(root(page)).toContainText('Latest');
  }
  await page.evaluate(() => localStorage.removeItem('fixture-timeout'));
  const switched = await hold();
  await chooseMode(page,'句法树');
  await send(switched,proposal('n1','Stale')).catch(() => {});
  await expect(board(page)).toContainText('caught');
  await chooseMode(page,'形态树');
  await page.reload();
  await expect(root(page)).toContainText('Latest');
});

test('built Worker and Today stay usable in a clean context',async ({page}) => {
  const invalid = await page.request.post(origin + '/api/ai/tree',{headers:{Origin:origin},data:{}});
  expect(invalid.status()).toBe(400);
  expect(await invalid.json()).toMatchObject({error:'INPUT'});
  await page.goto(origin + '/today');
  await expect(page.locator('main')).toBeVisible();
  await expect(page.locator('main')).toContainText('今日');
  await page.goto(origin + '/library/trees');
  await expect(page.getByRole('heading',{name:'句法树',exact:true})).toBeVisible();
  await chooseMode(page,'形态树');
  await generate(page,'blackboards');
  expect((await tree(page)).nodes[1].morph?.operation).toBe('compound');
  await checkAssistantPosition(page,'AI 助手');
  await button(page,'全屏').click();
  await checkAssistantPosition(page,'AI 助手');
  const assistant = button(page,'AI 助手');
  await page.keyboard.press('Tab');
  await expect(assistant).toBeFocused();
  await expect(assistant).toHaveCSS('outline-style','solid');
  await expect(assistant).not.toHaveCSS('background-color','rgba(0, 0, 0, 0)');
  await page.keyboard.press('Enter');
  await expect(assistant).toHaveCount(0);
  const composer = agent(page).locator('textarea');
  await composer.fill('保留这个问题');
  const handle = page.locator('.writing-resizer');
  await handle.press('ArrowLeft');
  const [scroll, rail] = await Promise.all([page.locator('.tree-scroll').boundingBox(),agent(page).boundingBox()]);
  expect(scroll!.x + scroll!.width).toBe(rail!.x);
  await button(page,'退出全屏').click();
  await expect(composer).toHaveValue('保留这个问题');
  await button(page,'全屏').click();
  await expect(composer).toHaveValue('保留这个问题');
  await composer.press('Escape');
  await expect(agent(page)).toBeHidden();
  await expect(assistant).toBeFocused();
  await expect(button(page,'退出全屏')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(button(page,'全屏')).toBeFocused();
});

test('quick review and fix use short labels without clipping in a narrow assistant',async ({browser},info) => {
  test.setTimeout(90000);
  for (const [locale,pack] of Object.entries(languagePacks)) {
    const page = await browser.newPage({locale,viewport:{width:500,height:748},colorScheme:'dark',reducedMotion:'reduce'});
    try {
      await open(page,true);
      await button(page,pack.writing.assistant).click();
      const actions = agent(page).locator('.structure-suggestions button');
      await expect(actions).toHaveText([pack.structure.reviewAction,pack.structure.fixAction]);
      await expect(actions.first()).toHaveAccessibleName(pack.structure.review);
      await expect(actions.last()).toHaveAccessibleName(pack.structure.fix);
      if (locale === 'zh-Hans') await page.screenshot({path:info.outputPath('quick-dark.png')});
      await page.setViewportSize({width:895,height:780});
      await page.emulateMedia({colorScheme:'light'});
      await page.locator('.writing-resizer').press('Home');
      await expect(agent(page)).toHaveCSS('width','240px');
      if (['zh-Hans','ar','ru','de'].includes(locale)) await agent(page).screenshot({path:info.outputPath(locale + '.png')});
      expect(await actions.evaluateAll(items => items.every(el => {
        const text = el.querySelector('span')!;
        const box = el.getBoundingClientRect(), container = el.closest('dialog')!.getBoundingClientRect();
        return box.height >= 44 && box.width >= 44 && box.left >= container.left && box.right <= container.right &&
          text.scrollWidth <= text.clientWidth + 1 && text.offsetHeight <= parseFloat(getComputedStyle(text).lineHeight) + 1;
      })),locale).toBe(true);
    } finally { await page.close(); }
  }
});

test('all interface languages keep English rules independent and fit at touch width',async ({browser},info) => {
  test.setTimeout(120000);
  for (const [locale,pack] of Object.entries(languagePacks)) {
    const page = await browser.newPage({locale,viewport:{width:360,height:800},hasTouch:true});
    try {
      await open(page);
      await expect(page.getByRole('heading',{name:pack.structure.syntax,exact:true})).toBeVisible();
      await chooseMode(page,pack.structure.morphology,true);
      const title = page.locator('.structure-mode h1');
      await expect(title.locator('button')).toHaveCSS('font-size',await title.evaluate(el => getComputedStyle(el).fontSize));
      expect(await title.locator('button').evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      await expect(field(page)).toHaveAccessibleName(pack.structure.word);
      await expect(field(page)).toHaveValue('ungrammatically');
      await expect(field(page)).toHaveAccessibleDescription(pack.treeDiagram.generatedReference);
      await generate(page,'governmental');
      expect((await tree(page)).analysis?.language).toBe('en');
      await expect(page.locator('.structure-config, .structure-tools, .structure-candidate')).toHaveCount(0);
      const assistant = button(page,pack.writing.assistant);
      await checkAssistantPosition(page,pack.writing.assistant);
      await assistant.tap();
      await expect(agent(page)).toBeVisible();
      await expect(assistant).toHaveCount(0);
      await button(page,pack.writing.chooseSkills).tap();
      await expect(agent(page).locator('.writing-skill-menu').getByRole('option')).toHaveCount(4);
      await expect(agent(page).locator('.writing-skill-menu')).not.toContainText(pack.writing.builtInSkills.title);
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth),{message:locale}).toBeLessThanOrEqual(1);
      if (locale === 'ar' || locale === 'zh-Hans') await page.screenshot({path:info.outputPath(locale + '.png'),fullPage:true});
      await agent(page).locator('.writing-dismiss').tap();
      await button(page,pack.treeDiagram.zoom.fullscreen).tap();
      await board(page).locator('[data-tree-node=n2]').tap();
      await checkAssistantPosition(page,pack.writing.assistant);
      await assistant.tap();
      await expect(agent(page).locator('textarea')).toBeVisible();
      await expect(assistant).toHaveCount(0);
      const scope = scopeTrigger(page);
      await scope.tap();
      const menu = agent(page).getByRole('listbox',{name:pack.structure.target,exact:true});
      await expect(menu).toBeInViewport({ratio:1});
      await menu.getByRole('option',{selected:false}).tap();
      await expect(scope).toHaveAccessibleName(pack.structure.target + ': ' + pack.structure.selection + ' · n2');
      await expect(scope).toBeInViewport({ratio:1});
      await agent(page).locator('.writing-dismiss').tap();
      await expect(agent(page)).toBeHidden();
      await expect(assistant).toBeFocused();
      await expect(button(page,pack.treeDiagram.zoom.exitFullscreen)).toBeVisible();
    } finally { await page.close(); }
  }
});

test('keeps a review read-only, locates findings and applies one compatible group as a recoverable change', async ({page}) => {
  const requests: Snapshot[] = [];
  await page.route('**/api/ai/tree', route => {
    const snap = capture(route);
    requests.push(snap);
    if (snap.task === 'ask') return send(route,proposal('n1','unauthorized'));
    if (snap.task === 'review') return send(route,{answer:'Compare the two features', items:[
      {node:'n2',severity:'error',reason:'Clarify category',edits:[{op:'set',id:'n2',morph:{pos:'Noun'}}]},
      {node:'n2',severity:'suspect',reason:'Check the stem role',edits:[{op:'set',id:'n2',morph:{note:'used as a stem'}}]},
      {node:'n1',severity:'unknown',reason:'Insufficient context',edits:[]},
      {node:'n3',severity:'variant',reason:'Alternative label for the modifier',edits:[{op:'set',id:'n3',label:'modifier'}]},
    ]});
    return send(route,{answer:'Added a layer',items:[{node:'n2',severity:'error',reason:'Insert a projection',edits:[
      {op:'wrap',child:'n2',id:'stem',label:'STEM',morph:{roles:'stem'}},
      {op:'set',id:'n5',morph:{links:[{target:'stem',relation:'attaches'}]}},
    ]}]});
  });
  await open(page,true);
  await chooseMode(page,'形态树');
  await generate(page,'blackboards');
  const original = await tree(page);
  await page.locator('.writing-agent-trigger').click();
  await expect(page.locator('.writing-agent-trigger')).toHaveCount(0);
  await expect(agent(page).locator('input[type=file]')).toHaveCount(0);
  const ask = async (value:string) => {
    const composer = agent(page).locator('textarea');
    const replies = agent(page).locator('.writing-chat-message[data-role=assistant]');
    const count = await replies.count();
    await composer.fill(value);
    await expect(button(page,'发送给服务商')).toBeEnabled();
    await composer.press('Enter');
    await expect(composer).toHaveValue('');
    await expect(replies).toHaveCount(count + 1);
    await expect(button(page,'停止')).toHaveCount(0);
  };
  await ask('如何修正？');
  expect(await tree(page)).toEqual(original);
  await ask('检查一下当前结构');
  expect(await tree(page)).toEqual(original);
  await ask('为什么要修改？');
  const review = agent(page).locator('.writing-chat-message').filter({hasText:'Compare the two features'});
  await button(page,'新建对话').click();
  await expect(review).toHaveCount(0);
  await button(page,'对话历史').click();
  await agent(page).locator('.writing-conversation').click();
  await expect(review).toHaveCount(1);
  expect(requests).toHaveLength(3);
  await agent(page).getByRole('button',{name:/明确错误/}).click();
  await expect(board(page).locator('[data-tree-node=n2]')).toHaveAttribute('aria-selected','true');
  await button(page,'全部接受').click();
  await expect(review.getByRole('status')).toHaveText([/已应用 · n2/, /已应用 · n2/]);
  await expect(review.locator('pre')).toContainText('Noun');
  await expect(agent(page).locator('.writing-chat-message').last().locator('details')).toHaveCount(0);
  const batch = await tree(page);
  expect(batch.nodes[1].morph).toMatchObject({pos:'Noun',note:'used as a stem'});
  await button(page,'撤销').click();
  expect(await tree(page)).toEqual(original);
  await button(page,'重做').click();
  expect(await tree(page)).toEqual(batch);
  await ask('请在 n2 上方增加一层并调整附加对象');
  const edited = await tree(page);
  expect(edited.nodes[0].children).toEqual(['stem','n5']);
  expect(edited.nodes[4].morph?.links?.[0].target).toBe('stem');
  await agent(page).getByText('修改差异',{exact:true}).last().click();
  await expect(agent(page).locator('pre').last()).toContainText('STEM');
  await page.reload();
  await expect.poll(() => tree(page)).toEqual(edited);
  await button(page,'撤销').click();
  expect(await tree(page)).toEqual(batch);
  await button(page,'重做').click();
  expect(await tree(page)).toEqual(edited);
  await button(page,'AI 助手').click();
  await ask('复查现在的树');
  await button(page,'采用这个版本').click();
  await expect(board(page).locator('[data-tree-node=n3]')).toContainText('modifier');
  await expect(page.locator('.structure-candidate')).toContainText('Alternative label');
  await agent(page).getByText('修改差异',{exact:true}).click();
  await expect(agent(page).locator('pre')).toContainText('black → modifier');
  await button(page,'撤销').click();
  expect(await tree(page)).toEqual(edited);
  await button(page,'重做').click();
  await expect(board(page).locator('[data-tree-node=n3]')).toContainText('modifier');
  await chooseWork(page,'blackboards · N');
  expect(await tree(page)).toEqual(edited);
  await expect(agent(page)).toContainText('Added a layer');
  expect(requests.map(item => item.task)).toEqual(['ask','review','ask','fix','review']);
});

test('shares the model with Writing while keeping skill packs, chats and drafts separate across works',async ({page},info) => {
  const seen: Snapshot[] = [];
  await page.route('**/api/ai/tree',async route => {
    const body = route.request().postDataJSON();
    const snap = JSON.parse(body.messages.at(-1).content);
    expect(snap.skills.map((item:{name:string}) => item.name)).toEqual(['explain-'+snap.pack,'review-'+snap.pack,'fix-'+snap.pack]);
    expect(snap.task).toBe('ask');
    expect(body.model).toBe('main');
    expect(JSON.stringify(body.messages)).not.toContain(secret);
    if (seen.length) expect(body.messages).toHaveLength(1);
    seen.push(snap);
    await send(route,'Read-only explanation for ' + snap.pack);
  });
  await open(page,true);
  await button(page,'AI 助手').click();
  await expect(agent(page).locator('.setting-trigger')).toContainText('other');
  await agent(page).locator('.setting-trigger').click();
  await agent(page).getByRole('option').filter({hasText:'main'}).click();
  await expect(agent(page).locator('.setting-trigger')).toContainText('main');
  for (const [mode,title] of [['syntax','句法树'],['morphology','形态树']]) {
    if (mode === 'morphology') {
      await chooseMode(page,title);
      await generate(page,'embolden');
    }
    const box = agent(page).locator('textarea');
    await box.fill('@');
    await expect(agent(page).locator('.writing-skill-menu [role=option]')).toHaveCount(1);
    await expect(agent(page).locator('.writing-skill-menu')).toContainText(title);
    await box.press('Enter');
    await expect(agent(page).locator('.writing-selected-skills')).toContainText(title);
    await box.fill('Explain the selected reading');
    await expect(button(page,'发送给服务商')).toBeEnabled();
    await box.press('Enter');
    await expect(agent(page)).toContainText('Read-only explanation for ' + mode);
  }
  expect(seen[0].workId).not.toBe(seen[1].workId);
  const composer = agent(page).locator('textarea');
  await composer.fill('Unsent question about this circumfix');
  await chooseMode(page,'句法树');
  await expect(composer).toHaveValue('');
  await expect(agent(page)).not.toContainText('Read-only explanation for morphology');
  await chooseMode(page,'形态树');
  await expect(composer).toHaveValue('Unsent question about this circumfix');
  await composer.fill('');
  const resizer = page.locator('.structure-workspace .writing-resizer');
  const width = Number(await resizer.getAttribute('aria-valuenow'));
  await resizer.press('ArrowLeft');
  await expect(resizer).toHaveAttribute('aria-valuenow',String(width+8));
  await resizer.press('Escape');
  await expect(agent(page)).toBeHidden();
  await expect(page.locator('.writing-agent-trigger')).toBeFocused();
  await page.setViewportSize({width:1440,height:1024});
  await page.evaluate(() => scrollTo(0,0));
  await button(page,'AI 助手').click();
  await page.screenshot({path:info.outputPath('rail.png')});
  await page.goto('/writing');
  await expect(page.locator('.writing-page')).toBeVisible();
  await button(page,'AI 助手').click();
  const writing = page.locator('#writing-assistant');
  await expect(writing.locator('.writing-chat-compose .setting-trigger')).toContainText('main');
  await writing.locator('.writing-skill-picker').click();
  await expect(writing.locator('.writing-skill-menu')).toContainText('英语写作技能');
  await expect(writing.locator('.writing-skill-menu')).not.toContainText('形态树');
  await expect(writing.locator('.writing-chat-thread')).not.toContainText('Read-only explanation');
});


test('retains special associations in older drafts, keeps meaningful history, checks layout and exports deep wide labels',async ({page},info) => {
  await open(page);
  await chooseMode(page,'形态树');
  await expect(button(page,'移位')).toHaveCount(0);
  await expect(button(page,'生成')).toHaveCount(0);
  await generate(page,'fan-damn-tastic');
  await restoreDetailedDraft(page);
  await expect(board(page)).toContainText('fan·tastic');
  await board(page).locator('[data-tree-node=n3]').click();
  await page.locator('#tree-label').fill('infix');
  const edited = await tree(page);
  expect(edited.analysis?.convention).toBe('teaching: bases');
  expect(edited.nodes[2].morph?.links?.[1]).toMatchObject({range:'C₁|V',target:'n2'});
  const svg = await download(page,'SVG');
  expect(svg).toContain('pʰ tʲ ẽ 中文 ∅');
  expect(svg).toContain('corresponds');
  const json = JSON.parse(await download(page,'JSON'));
  expect(json).toEqual(edited);
  await page.locator('#tree-label').blur();
  await page.locator('#tree-label').fill('temporary');
  await button(page,'撤销').click();
  expect(await tree(page)).toEqual(edited);
  const label = 'W'.repeat(160) + 'ẽ辅音ʰ';
  const width = Array.from({length:30},(_,i)=>'leaf'+i).join(' ');
  const text = '[root ' + '[branch '.repeat(60) + label + ']'.repeat(60) + ' ' + width + ']';
  await field(page).fill(text);
  await field(page).press('Enter');
  const count = 92;
  await expect(page.getByRole('treeitem')).toHaveCount(count);
  const layout = async () => board(page).evaluate(element => {
    const nodes = [...element.querySelectorAll<HTMLElement>('.tree-node')];
    const rects = nodes.map(node=>node.getBoundingClientRect());
    return {
      cropped:nodes.filter(node=>node.scrollWidth>node.clientWidth+1 || node.scrollHeight>node.clientHeight+1).map(n=>n.dataset.treeNode),
      overlap:rects.some((a,i)=>rects.slice(i+1).some(b=>a.left<b.right && b.left<a.right && a.top<b.bottom && b.top<a.bottom)),
      bottom:rects[0].top > rects.at(-1)!.top,
      clipped:rects.some(rect=>rect.left<element.getBoundingClientRect().left-1||rect.right>element.getBoundingClientRect().right+1),
    };
  });
  for (const width of [1280,360]) {
    await page.setViewportSize({width,height:800});
    await page.locator('.tree-zoom-level').click();
    await expect.poll(layout).toEqual({cropped:[],overlap:false,bottom:true,clipped:false});
    await expect.poll(() => page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  }
  const wide = await download(page,'SVG');
  expect(wide).toContain(label);
  expect((wide.match(/<text\b/g) ?? []).length).toBe(count);
  await expect(board(page).locator('line')).toHaveCount(count-1);
  await page.screenshot({path:info.outputPath('wide.png')});
});

test('the assistant icon hides while the mobile drawer is open and preserves the composer above a simulated keyboard',async ({browser},info) => {
  const page = await browser.newPage({locale:'zh-CN',isMobile:true,hasTouch:true,viewport:{width:390,height:820}});
  try {
    await open(page,true);
    await chooseMode(page,'形态树',true);
    await generate(page,'happiness');
    const assistant = button(page,'AI 助手');
    await board(page).locator('[data-tree-node=n2]').tap();
    await assistant.tap();
    await expect(assistant).toHaveCount(0);
    const composer = agent(page).locator('textarea');
    await composer.tap();
    await composer.fill('这行先不发送');
    const height = (height: number) => page.evaluate(value => {
      Object.defineProperty(visualViewport!,'height',{value,configurable:true});
      visualViewport!.dispatchEvent(new Event('resize'));
    },height);
    await height(480);
    const actions = agent(page).locator('.writing-compose-actions');
    await expect.poll(async () => {
      const box = (await actions.boundingBox())!;
      return box.y+box.height;
    }).toBeLessThanOrEqual(480);
    await height(820);
    await composer.fill('');
    await scopeTrigger(page).tap();
    await agent(page).getByRole('option',{name:/选中子树 · n2/}).tap();
    await button(page,'AI 修正').tap();
    await composer.fill('这段较长的文字不发送。'.repeat(40));
    await height(240);
    const checkKeyboard = () => expect.poll(() => agent(page).evaluate(dialog => {
      const visible = visualViewport!;
      const controls = dialog.querySelectorAll('.writing-dismiss, .structure-scope .setting-trigger, textarea, .writing-compose-actions > button');
      return controls.length === 4 && [...controls].every(control => {
        const box = control.getBoundingClientRect();
        return box.top >= visible.offsetTop && box.bottom <= visible.offsetTop + visible.height &&
          control.contains(document.elementFromPoint(box.x + box.width / 2,box.y + box.height / 2));
      });
    })).toBe(true);
    await checkKeyboard();
    await scopeTrigger(page).tap();
    const scopeMenu = agent(page).getByRole('listbox',{name:'目标节点'});
    await expect.poll(async () => {
      const box = (await scopeMenu.boundingBox())!;
      return box.y + box.height;
    }).toBeLessThanOrEqual(240);
    await scopeMenu.getByRole('option',{selected:true}).tap();
    await height(820);
    await agent(page).locator('.writing-selected-skills button').tap();
    await composer.fill('这行先不发送');
    await agent(page).locator('.writing-dismiss').tap();
    await expect(agent(page)).toBeHidden();
    await expect(assistant).toBeFocused();
    await assistant.tap();
    await expect(composer).toHaveValue('这行先不发送');
    await page.screenshot({path:info.outputPath('drawer.png')});
    await page.setViewportSize({width:960,height:800});
    await expect(assistant).toHaveCount(0);
    await expect(composer).toBeVisible();
    await expect(composer).toHaveValue('这行先不发送');
    await composer.tap();
    await height(240);
    await checkKeyboard();
    await agent(page).locator('.writing-compose-options .setting-trigger').tap();
    await agent(page).getByRole('option',{name:'main',exact:true}).tap();
    await expect(agent(page).locator('.writing-compose-options .setting-trigger')).toHaveAccessibleName('选择模型: main');
    await height(800);
  } finally { await page.close(); }
});

test('both modes omit analysis settings and the JSON panel while retaining bracket input',async ({page}) => {
  await open(page);
  const heading = page.locator('.structure-mode h1 button');
  await expect(page.getByRole('heading',{name:'结构树'})).toHaveCount(0);
  await expect(page.locator('.structure-mode button[aria-haspopup=listbox]')).toHaveCount(1);
  await heading.press('ArrowDown');
  await expect(page.getByRole('option',{name:'形态树',exact:true})).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(heading).toHaveAccessibleName('形态树');
  await expect(heading).toBeFocused();
  for (const mode of ['句法树','形态树']) {
    await chooseMode(page,mode);
    await expect(page.getByText('分析约定',{exact:true})).toHaveCount(0);
    await expect(page.getByText('结构化文本 · JSON',{exact:true})).toHaveCount(0);
    await expect(page.locator('.structure-tools')).toHaveCount(0);
    await expect(page.locator('.tree-symbols + .tree-source #tree-source')).toHaveCount(1);
  }
  await generate(page,'governmental');
  await generate(page,'absolutely');
  await generate(page,'xyzment');
  await field(page).fill('');
  await expect(page.locator('.tree-page')).not.toContainText('govern + ment + al');
  await expect(page.locator('.tree-page')).not.toContainText('分析不确定');
  await expect(root(page)).toContainText('xyzment');
  await expect(page.locator('.structure-candidate, .structure-tools')).toHaveCount(0);
  await field(page).fill('[ɲ ∅ é]');
  await field(page).press('Enter');
  await expect(root(page)).toContainText('ɲ');
  expect((await tree(page)).analysis?.mode).toBe('morphology');
});

test('generates, edits and restores morphology offline in the installed mobile app shell',async ({browser}) => {
  const context = await browser.newContext({locale:'zh-CN',viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  try {
    const page = await context.newPage();
    const errors: Error[] = [];
    page.on('pageerror',e => errors.push(e));
    await page.goto(origin + '/library/trees');
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.reload();
    // The first request for the lazy analyser must also work offline.
    expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await context.setOffline(true);
    await chooseMode(page,'形态树');
    await expect(field(page)).toHaveValue('ungrammatically');
    await expect(board(page)).toContainText('grammatical');
    await generate(page,'governmental');
    await page.reload();
    await expect(field(page)).toHaveValue('governmental');
    await generate(page,'unpredictability');
    expect((await tree(page)).nodes.map(n => n.label)).toEqual([
      'unpredictability','unpredictable','un-','predictable','predict','-able','-ity',
    ]);
    await generate(page,'reorganization');
    await page.locator('.structure-candidate .setting-trigger').tap();
    const candidates = page.locator('.structure-candidate [role=option]');
    await expect(candidates).toHaveText([/^\(\(re- \+ organize\) \+ -ation\)/,/^\(re- \+ \(organize \+ -ation\)\)/]);
    await chooseWork(page,'(re- + (organize + -ation))');
    await expect(board(page).locator('[data-tree-node=n3]')).toContainText('organization');
    await generate(page,'xyzment');
    await expect(page.locator('#tree-generated-reference')).toHaveText('证据不足');
    await generate(page,'blackboards');
    expect((await tree(page)).nodes[1].morph?.operation).toBe('compound');
    await generate(page,'unlockable');
    await page.locator('.structure-candidate .setting-trigger').tap();
    await expect(page.locator('.structure-candidate').getByRole('option')).toHaveText([/cannot be locked/, /can be unlocked/]);
    await page.keyboard.press('Escape');
    await page.locator('#tree-label').fill('offline-IPA ə');
    await page.reload();
    await expect(root(page)).toContainText('offline-IPA ə');
    expect(errors).toEqual([]);
  } finally { await context.close(); }
});

test('PDF readers can decode the actual pixels for Unicode annotations and affix labels',async ({page}) => {
  await open(page);
  await chooseMode(page,'形态树');
  await generate(page,'governmental');
  await restoreDetailedDraft(page);
  await page.locator('#tree-label').fill('形容词 · ɑ̃ ɲ ∅');
  const bytes = await downloadBytes(page,'PDF');
  const images = [...bytes.toString('latin1').matchAll(/\/Subtype \/Image \/Width (\d+) \/Height (\d+).*?\/FlateDecode \/Length (\d+) >>\nstream\n/g)];
  expect(images).toHaveLength(3);
  for (const match of images) {
    const start = match.index + match[0].length;
    const data = inflateSync(bytes.subarray(start,start+Number(match[3])));
    expect(data.length).toBe(Number(match[1])*Number(match[2])*3);
    expect(data.some(value=>value < 100)).toBe(true);
  }
});

test('copies a labelled morphology tree without a notice, supports paste and reports failed copies', async ({page}) => {
  await open(page);
  await chooseMode(page,'形态树');
  await generate(page,'governmental');
  await page.evaluate(() => Object.defineProperty(navigator,'clipboard',{configurable:true, value:{
    writeText: async (text:string) => { Reflect.set(window,'copiedTree',text); },
  }}));
  const copy = button(page,'复制文本');
  await copy.click();
  const text = await page.evaluate(() => Reflect.get(window,'copiedTree') as string);
  expect(text).toBe('[Adj [N [V govern] [Suffix -ment]] [Suffix -al]]');
  await expect(page.getByText('已复制。')).toHaveCount(0);
  await field(page).fill(text);
  await field(page).press('Enter');
  await expect(root(page)).toHaveText('Adj');
  await expect(board(page)).toContainText('govern');
  await expect(board(page)).toContainText('-ment');
  await page.evaluate(() => Object.defineProperty(navigator,'clipboard',{value:{
    writeText: async () => { throw new Error('Copy unavailable'); },
  }}));
  await copy.click();
  await expect(page.getByText('无法复制，请重试。')).toBeVisible();
});

for (const colorScheme of ['light','dark'] as const) test('mode button matches the page heading in ' + colorScheme,async ({page},info) => {
  await page.emulateMedia({colorScheme,reducedMotion:'reduce'});
  await open(page);
  const trigger = page.locator('.structure-mode h1 button');
  const checkHeading = async () => {
    const styles = await trigger.evaluate(button => {
      const sample = document.createElement('h1');
      sample.textContent = button.textContent;
      const section = button.closest('.tree-page')!;
      section.insertBefore(sample,section.firstChild);
      const typography = (element:Element) => {
        const style = getComputedStyle(element);
        return [style.fontFamily,style.fontSize,style.fontWeight,style.lineHeight,style.letterSpacing,style.color];
      };
      const expected = typography(sample);
      sample.remove();
      return {expected,actual:typography(button.querySelector('bdi')!)};
    });
    expect(styles.actual).toEqual(styles.expected);
  };
  await checkHeading();
  await trigger.hover();
  await checkHeading();
  await trigger.click();
  await expect(page.getByRole('listbox',{name:'结构树'})).toBeVisible();
  await checkHeading();
  await page.getByRole('option',{name:'形态树',exact:true}).click();
  await expect(trigger).toHaveAccessibleName('形态树');
  await checkHeading();
  await page.locator('.structure-mode').screenshot({path:info.outputPath('title-' + colorScheme + '.png')});
});

for (const area of ['tree', 'writing'] as const) test(`${area} starts a clean chat, resumes only the selected thread and keeps history across reload`, async ({ page }) => {
  const treeView = area === 'tree';
  const sent: string[][] = [];
  await page.route(treeView ? '**/api/ai/tree' : '**/api/writing/generate', route => {
    const messages = route.request().postDataJSON().messages;
    sent.push(messages.slice(0, -1).map((line: { content: string }) => line.content));
    return send(route, 'Completed reply ' + sent.length);
  });
  await open(page, true);
  if (!treeView) {
    await page.goto('/writing');
    await openWritingPanels(page, 'documents', 'assistant');
    await page.locator('#writing-documents').getByRole('button', { name: '新建文档' }).click();
    await expect(page.locator('.writing-filename')).toHaveValue('未命名');
  } else await button(page, 'AI 助手').click();
  const panel = treeView ? agent(page) : page.locator('#writing-assistant');
  const compose = panel.locator('.writing-chat-compose textarea');
  const log = panel.getByRole('log');
  const start = panel.getByRole('button', { name: '新建对话' });
  const history = panel.getByRole('button', { name: '对话历史' });
  const entries = panel.locator('.writing-conversation');
  const ask = async (question: string, index: number) => {
    await compose.fill(question);
    await expect(panel.getByRole('button', { name: '发送给服务商' })).toBeEnabled();
    await compose.press('Enter');
    await expect(log).toContainText('Completed reply ' + index);
    await expect(history).toBeEnabled();
  };
  await ask('First topic', 1);
  await compose.fill('Unsent note');
  await start.click();
  await expect(compose).toHaveValue('');
  await expect(log).not.toContainText('First topic');
  await start.click();
  await ask('Second topic', 2);
  await history.click();
  await expect(entries).toHaveCount(2);
  await entries.filter({ hasText: 'First topic' }).click();
  await expect(compose).toHaveValue('Unsent note');
  await expect(log).not.toContainText('Second topic');
  await ask('Follow up', 3);
  expect(sent).toEqual([[], [], ['First topic', 'Completed reply 1']]);
  await page.reload();
  if (treeView) await button(page, 'AI 助手').click();
  else await openWritingPanels(page, 'assistant');
  await history.click();
  await expect(entries).toHaveCount(2);
  await entries.filter({ hasText: 'Second topic' }).click();
  await expect(log).toContainText('Completed reply 2');
  await expect(log).not.toContainText('First topic');
  await ask('Continue here', 4);
  expect(sent[3]).toEqual(['Second topic', 'Completed reply 2']);
  await panel.getByRole('button', { name: '助手设置' }).click();
  await panel.getByRole('menuitem', { name: '清空对话' }).click();
  await expect(log).not.toContainText('Second topic');
  await history.click();
  await expect(entries).toHaveCount(1);
  await expect(entries).toContainText('First topic');
});
