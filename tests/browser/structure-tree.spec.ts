import { expect, test, type Locator, type Page, type Route } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type { TreeDiagram } from '../../src/shared/tree-diagram';
import { drawTree } from '../../src/shared/tree';
import { languagePacks } from '../../src/locales';
import { openWritingPanels } from './writing-workspace';
import { checkAssistantMenus, checkJumpToLatest, expandChanges } from './assistant-controls';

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
  const skill = name==='AI 审查' ? /Review$/ : /Editing$/;
  if (!await agent(page).locator('.writing-selected-skills').getByText(skill).count()) {
    await button(page,'选择技能或技能包').click();
    await agent(page).getByRole('option').filter({has:page.locator('span').filter({hasText:skill})}).click();
  }
  await button(page,'发送给服务商').click();
}
async function selectAnalysisLanguage(page: Page, language: string) {
  await page.getByRole('button', { name: /^理论 / }).click();
  await page.getByRole('button', { name: /^分析语言/ }).click();
  await page.getByRole('option', { name: language, exact: true }).click();
  await button(page, '应用到当前树').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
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
  const trigger = picker.getByRole('button');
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
  expect(snapshot.skills.map((s:{name:string})=>s.name)).toEqual([
    (snapshot.task === 'ask' ? 'explain' : snapshot.task === 'auto' ? 'parse' : snapshot.task) + '-' + snapshot.pack,
    'framework-'+snapshot.pack,'notation-'+snapshot.pack,
  ]);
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
    if (JSON.parse(body.messages.at(-1).content).instruction === '修正根节点') { pending = route; return; }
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
  await expect(writing.getByText('已获取模型列表')).toBeVisible();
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
  await expect(panel.getByText('已获取模型列表')).toBeVisible();
  await panel.getByRole('button',{name:/^编辑密钥:/}).click();
  const edit = panel.locator('.writing-credential-rename');
  const beforeChange=discoveries.length;
  await edit.getByLabel('基础 URL').fill(updated);
  // The masked field is deliberately left empty when only the endpoint changes.
  await edit.getByRole('button',{name:'保存'}).click();
  await expect(edit.getByRole('alert')).toContainText(updated);
  expect(discoveries).toHaveLength(beforeChange);
  await edit.getByRole('button',{name:/确认/}).click();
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
  await candidates.getByRole('button').press('Enter');
  await expect(candidates.getByRole('option')).toHaveText([/cannot be locked/, /can be unlocked/]);
});

test('undo and redo across clears keep each tree, snapshot and chat together', async ({page}) => {
  await open(page);
  const state = () => page.evaluate(async () => {
    const { profiles, settings } = await import('/src/data/db.ts' as string);
    const { readTreeWorks } = await import('/src/data/treeDraft.ts' as string);
    const { id } = await profiles.toCollection().first();
    const row = await settings.get('profile:' + id + ':treeDraft');
    if (!row) return;
    const draft = JSON.parse(row.value);
    const others = await readTreeWorks(id);
    return { ...draft, checkpoints: others.map((work: { workId: string }) => work.workId) };
  });
  const panel = agent(page), log = panel.getByRole('log'), input = panel.locator('.writing-chat-compose textarea');
  const history = panel.getByRole('button', { name: '对话历史' });
  const entries = panel.locator('.writing-conversation');
  const resume = async (...topics: string[]) => {
    await page.evaluate(async topics => {
      const { profiles } = await import('/src/data/db.ts' as string);
      const { readTreeDraft } = await import('/src/data/treeDraft.ts' as string);
      const { saveChat } = await import('/src/data/assistantChats.ts' as string);
      const { id: profileId } = await profiles.toCollection().first();
      const { workId: target, snapshotId } = await readTreeDraft(profileId);
      for (const content of topics) await saveChat({profileId,area:'tree',target,snapshotId},
        { id:crypto.randomUUID(), updated:Date.now(), messages:[{role:'user',content}] });
    },topics);
    await history.click();
    await expect(entries).toHaveCount(topics.length);
    await entries.filter({hasText:topics[0]}).click();
    await expect(log).toContainText(topics[0]);
  };
  await save(page,'Before clear');
  await expect.poll(state).toMatchObject({title:'Before clear'});
  const first = await state();
  await button(page,'AI 助手').click();
  await resume('Current A','Archived A');
  await input.fill('Draft A');
  await button(page,'清空').click();
  await expect(log).not.toContainText('Current A');
  await expect(input).toHaveValue('');
  await page.locator('#tree-label').fill('NewRoot');
  await expect.poll(state).toMatchObject({diagram:{nodes:[{label:'NewRoot'}]},checkpoints:[first.workId]});
  const second = await state();
  expect(second.workId).not.toBe(first.workId);
  expect(second.snapshotId).toBeUndefined();
  expect(second.past).toHaveLength(1);
  await resume('Current B');
  await input.fill('Draft B');
  await button(page,'清空').click();
  await button(page,'撤销').click();
  await expect(log).toContainText('Current B');
  await button(page,'撤销').click();
  await button(page,'撤销').click();
  await expect(input).toHaveValue('Draft A');
  await expect(log).toContainText('Current A');
  await expect.poll(state).toMatchObject({workId:first.workId,snapshotId:first.snapshotId,checkpoints:[second.workId]});
  expect((await state()).future).toBeUndefined();
  await history.click();
  await expect(entries).toHaveCount(2);
  await expect(entries.filter({hasText:'Archived A'})).toHaveCount(1);
  await entries.filter({hasText:'Current A'}).click();
  await button(page,'重做').click();
  await button(page,'重做').click();
  await expect(input).toHaveValue('Draft B');
  await expect(log).toContainText('Current B');
  await expect(log).not.toContainText('Current A');
  await button(page,'重做').click();
  await expect.poll(async () => (await state()).checkpoints).toHaveLength(2);
  await page.goto('/library/trees?q=Before%20clear');
  await field(page).fill('Continue editing');
  await expect.poll(state).toMatchObject({workId:first.workId,source:'Continue editing',chat:[{content:'Current A'}],checkpoints:[second.workId]});
});

test('redoing a clear after an ambiguous word restores the example on reload', async ({page}) => {
  await open(page);
  await chooseMode(page,'形态树');
  await generate(page,'unlockable');
  const candidates = page.locator('.structure-candidate');
  await expect(candidates).toBeVisible();
  await button(page,'清空').click();
  await expect.poll(async () => (await tree(page)).nodes.map(node => node.label)).toEqual(['X']);
  await button(page,'撤销').click();
  await expect.poll(async () => (await tree(page)).analysis?.original).toBe('unlockable');
  await expect(candidates).toBeVisible();
  await button(page,'重做').click();
  await expect.poll(async () => (await tree(page)).nodes.map(node => node.label)).toEqual(['X']);
  await page.reload();
  await expect(field(page)).toHaveValue('ungrammatically');
  await expect(button(page,'撤销')).toBeDisabled();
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

test('restores the syntax example after leaving a clear in the other mode', async ({page}) => {
  await open(page);
  const original = await field(page).inputValue();
  await button(page,'清空').click();
  await chooseMode(page,'形态树');
  await chooseMode(page,'句法树');
  await expect(field(page)).toHaveValue('');
  await expect(button(page,'撤销')).toBeEnabled();
  await chooseMode(page,'形态树');
  await expect.poll(async () => (await tree(page)).analysis?.mode).toBe('morphology');
  await page.reload();
  await chooseMode(page,'句法树');
  await expect(field(page)).toHaveValue(original);
  await expect(button(page,'撤销')).toBeDisabled();
});

test('local ambiguity shows only the readings, switches the actual attachment and keeps drafts without AI',async({page,context})=>{
  const requests:string[]=[];
  context.on('request',request=>{if (/\/api\/(?:ai|writing)\//.test(request.url())) requests.push(request.url());});
  await page.setViewportSize({width:1440,height:900});
  await page.goto(origin + '/library/trees');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await expect(field(page)).toBeEnabled();
  const source='He killed the girl with the gun';
  const candidate=page.locator('.structure-candidate');
  const picker=candidate.getByRole('button');
  const details=candidate.getByRole('option');
  const form=async(value:string)=>{
    const trigger=page.locator('.tree-form .setting-trigger');
    await trigger.click();
    await page.locator('.tree-form [role=option][data-value='+value+']').click();
    await expect(trigger).toHaveAttribute('data-value',value);
  };
  const parent=async()=>{
    const {nodes}=await tree(page);
    const pp=nodes.find(n=>n.label==='PP');
    return nodes.find(node=>pp && node.children.includes(pp.id))?.label;
  };
  await form('xbar');
  await generate(page,source);
  await expect.poll(parent).toBe("V'");
  await picker.press('Enter');
  await expect(candidate).not.toContainText(source);
  await expect(picker).toHaveAccessibleName("候选: with the gun · PP←V' (killed)");
  await expect(details).toHaveText(["with the gun · PP←V' (killed)","with the gun · PP←N' (girl)"]);
  await expect(candidate.locator('[role=option][aria-selected=true]')).toHaveCount(1);
  await chooseWork(page,'(girl)');
  await expect.poll(parent).toBe("N'");
  await form('constituency');
  await expect.poll(parent).toBe('NP');
  await form('xbar');
  await expect.poll(parent).toBe("N'");
  await page.locator('#tree-label').fill('Edited');
  await chooseWork(page,'(killed)');
  await expect(root(page)).toContainText('TP');
  await chooseWork(page,'(girl)');
  await expect(root(page)).toContainText('Edited');
  await expect.poll(async()=>(await tree(page)).nodes[0].label).toBe('Edited');
  await page.reload();
  await expect(root(page)).toContainText('Edited');
  await expect(picker).toContainText('(girl)');
  await field(page).press('Enter');
  await expect(board(page)).not.toHaveAttribute('aria-busy','true');
  await expect(root(page)).toContainText('Edited');
  await button(page,'撤销').click();
  await expect(root(page)).toContainText('TP');
  await chooseMode(page,'形态树');
  await generate(page,'untieable');
  await picker.click();
  await expect(candidate).not.toContainText('untieable');
  await expect(details).toHaveText([/untie \+ -able/,/un- \+ tieable/]);
  await chooseWork(page,'un- + tieable');
  await expect(board(page).locator('[data-tree-node=n3]')).toContainText('tieable');
  await chooseMode(page,'句法树');
  await expect(picker).toContainText('(girl)');
  await button(page,'清空').click();
  await expect(candidate).toHaveCount(0);
  await button(page,'撤销').click();
  await expect(picker).toContainText('(girl)');
  await chooseWork(page,'(killed)');
  await generate(page,'She put the book on the table.');
  await expect(candidate).toHaveCount(0);
  await generate(page,'Which book did the professor who teaches linguistics recommend that the students read before they submitted their final essays?');
  await expect(picker).toContainText('(read)');
  await picker.click();
  await expect(candidate).not.toContainText('Which book');
  await expect(details).toHaveText(["before … · CP←V' (read)","before … · CP←V' (recommend)"]);
  await chooseWork(page,'(recommend)');
  expect(requests).toEqual([]);
});

test('installed syntax packs keep both readings offline even when their preferred attachments differ',async ({page,context}) => {
  test.setTimeout(120_000);
  const scripts = new Set<string>();
  page.on('worker',worker=>scripts.add(new URL(worker.url()).pathname));
  await page.goto(origin+'/library');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await page.getByRole('group',{name:'句法树',exact:true}).getByRole('button').click();
  const packs = /成分句法解析器（Stanza|Hol-CCG|（UDPipe）/u;
  const options = page.getByRole('checkbox',{name:packs});
  await expect(options).toHaveCount(3);
  for (const option of await options.all()) await option.check();
  await button(page,'下载所选资源').click();
  await expect(page.locator('.package-row').filter({hasText:packs}).filter({hasText:'已安装'})).toHaveCount(3,{timeout:80000});
  await context.setOffline(true);
  await page.goto(origin+'/library/trees');
  await expect(field(page)).toBeEnabled();
  await generate(page,'He killed the girl with the gun');
  const picker = page.locator('.structure-candidate .button');
  await expect(picker).toContainText('(killed)');
  await chooseWork(page,'(girl)');
  for (const form of ['ccg','dependency','xbar']) {
    await page.locator('.tree-form .setting-trigger').click();
    await page.locator('.tree-form [role=option][data-value='+form+']').click();
    await expect.poll(async()=>(await tree(page)).form,{timeout:15000}).toBe(form);
    await expect(picker).toContainText('(girl)');
    await chooseWork(page,'(killed)');
    const {nodes} = await tree(page);
    if (form === 'ccg') expect(nodes.some(n=>n.label==='killed|(S[dcl]\\NP)/NP')).toBe(true);
    if (form === 'dependency') expect(nodes.find(n=>n.label==='gun')?.role).toBe('obl');
    await chooseWork(page,'(girl)');
  }
  for (const script of ['stanza','hol-ccg','worker']) expect(scripts.has('/tree-parser/'+script+'-v1.js')).toBe(true);
});

test('French morphology works on first offline use and keeps inflection readings independent',async({page,context})=>{
  const requests:string[]=[];
  context.on('request',r=>{if (/\/api\/(?:ai|writing)\//.test(r.url())) requests.push(r.url());});
  await page.setViewportSize({width:390,height:844});
  await page.goto(origin+'/library/trees');
  await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
  await context.setOffline(true);
  await page.reload();
  await chooseMode(page,'形态树');
  await generate(page,'happiness');
  expect(await page.evaluate(()=>performance.getEntriesByType('resource').some(e=>e.name.includes('morphology-fr-')))).toBe(false);
  await generate(page,'désengage');
  const candidate=page.locator('.structure-candidate');
  await candidate.getByRole('button').click();
  await expect(candidate.getByRole('option')).toHaveCount(5);
  const first='1SG · Ind.Pres', other='3SG · Sub.Pres';
  await chooseWork(page,other);
  await expect.poll(async()=>(await tree(page)).nodes[0].morph?.features).toBe('Mood=Sub Tense=Pres Person=3 Number=Sing');
  const label=page.locator('#tree-label');
  await label.fill('essai');
  await button(page,'撤销').click();
  await expect(root(page)).toContainText('désengage');
  await label.fill('édité');
  await chooseWork(page,first);
  await expect(root(page)).toContainText('désengage');
  await chooseWork(page,other);
  await expect.poll(async()=>(await tree(page)).nodes[0].label).toBe('édité');
  await page.reload();
  await expect(root(page)).toContainText('édité');
  await chooseWork(page,first);
  await expect(root(page)).toContainText('désengage');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  expect(requests).toEqual([]);
});

test('French morphology reconstructs written segments and preserves the diagram on export and paste',async({page})=>{
  await open(page);
  await chooseMode(page,'形态树');
  for (const [input,word] of [['mal- + heureux + -ment','malheureusement'],['possible → impossible → impossibilité','impossibilité'],
    ['in- + utile + -ment','inutilement'],['in- + possible + -ité','impossibilité']]) {
    await field(page).fill(input);
    await field(page).press('Enter');
    await expect.poll(async()=>(await tree(page)).analysis).toMatchObject({language:'fr',autoLanguage:true,original:word});
  }
  const original=await tree(page);
  expect(original.nodes[1].morph).toMatchObject({form:'impossible',surface:'impossibil'});
  const json=await download(page,'JSON');
  expect(JSON.parse(json)).toEqual(original);
  expect(await download(page,'SVG')).toContain('-ité');
  await generate(page,'unhappiness');
  await field(page).fill(json);
  await field(page).press('Enter');
  await expect.poll(()=>tree(page)).toEqual(original);
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
    writeText:async(text:string)=>{Reflect.set(window,'copiedTree',text);},
  }}));
  await button(page,'复制文本').click();
  const text=await page.evaluate(()=>Reflect.get(window,'copiedTree') as string);
  expect(text).toContain('[Suffix -ité]');
  await field(page).fill(text);
  await field(page).press('Enter');
  await expect(root(page)).toHaveText('N');
  await button(page,'复制文本').click();
  expect(await page.evaluate(()=>Reflect.get(window,'copiedTree'))).toBe(text);
});

test('French morphology respects a language override on a shared spelling, then returns to automatic English',async({page})=>{
  await open(page);
  await chooseMode(page,'形态树');
  const word='internationalisation';
  for (const [language,stem] of [['法语','internationaliser'],['英语','internationalise'],['自动','internationalise']]) {
    await selectAnalysisLanguage(page, language);
    await field(page).fill(word);
    await field(page).press('Enter');
    await expect.poll(async()=>{
      const diagram=await tree(page);
      return [diagram.analysis?.language,diagram.analysis?.autoLanguage,diagram.nodes[1]?.label];
    }).toEqual([language==='法语'?'fr':'en',language==='自动',stem]);
    if (language==='法语') {
      await generate(page,'zylopérablement');
      expect((await tree(page)).nodes).toHaveLength(1);
      expect((await tree(page)).analysis?.uncertain).toBe(true);
    }
  }
});

test('a missing French morphology module preserves the board and leaves English available without AI',async({page})=>{
  const requests:string[]=[];
  page.on('request',r=>{if (/\/api\/(?:ai|writing)\//.test(r.url())) requests.push(r.url());});
  let missing=false;
  await page.route('**/src/shared/morphology-fr-lexicon.ts*',route=>{missing=true;return route.abort();});
  await open(page);
  await chooseMode(page,'形态树');
  await generate(page,'happiness');
  const original=await tree(page);
  await field(page).fill('impossibilité');
  await field(page).press('Enter');
  await expect(page.getByText('本地形态词库加载失败，请联网后刷新页面。')).toBeVisible();
  expect(missing).toBe(true);
  await expect(field(page)).toHaveValue('impossibilité');
  expect(await tree(page)).toEqual(original);
  await generate(page,'unlockable');
  await expect(page.locator('.structure-candidate')).toContainText('cannot be locked');
  expect(requests).toEqual([]);
});

test('Romance morphology loads on first offline use at touch width and restores the last tree',async({page,context})=>{
  const requests:string[]=[];
  context.on('request',r=>{if (/\/api\/(?:ai|writing)\//.test(r.url())) requests.push(r.url());});
  await page.setViewportSize({width:375,height:812});
  await page.goto(origin+'/library/trees');
  await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
  await context.setOffline(true);
  await page.reload();
  await chooseMode(page,'形态树');
  for (const [word,language] of [['unlockable','en'],['inutilement','fr']]) {
    await generate(page,word);
    expect((await tree(page)).analysis?.language).toBe(language);
  }
  const loaded=()=>page.evaluate(()=>[...new Set(performance.getEntriesByType('resource')
    .flatMap(e=>e.name.match(/morphology-(it|es|pt)-data-/)?.[1]??[]))].sort());
  expect(await loaded()).toEqual([]);
  for(const [word,language,base] of [
    ['internazionale','it','nazionale'],['increíblemente','es','creíble'],['corações','pt','coração'],
  ]){
    await generate(page,word);
    const diagram=await tree(page);
    expect(diagram.analysis).toMatchObject({language,autoLanguage:true});
    expect(diagram.nodes.map(n=>n.label)).toContain(base);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  }
  expect(await loaded()).toEqual(['es','it','pt']);
  const before=await tree(page);
  await page.reload();
  await expect(root(page)).toContainText('corações');
  expect(await tree(page)).toEqual(before);
  await generate(page,'hablábamos');
  expect((await tree(page)).nodes[0].morph?.features).toBe('Mood=Ind Tense=Imp Person=1 Number=Plur');
  expect(requests).toEqual([]);
});

test('Romance morphology honors language overrides, undo and independent drafts on a shared spelling',async({page})=>{
  await open(page);
  await chooseMode(page,'形态树');
  for(const [choice,language,word,stem] of [
    ['意大利语','it','sono','essere'],['西班牙语','es','fui','ser'],['葡萄牙语','pt','fui','ser'],
  ]){
    await selectAnalysisLanguage(page, choice);
    await field(page).fill(word);
    await field(page).press('Enter');
    await expect.poll(async()=>{
      const diagram=await tree(page);
      return [diagram.analysis?.language,diagram.analysis?.autoLanguage,diagram.nodes[1]?.label];
    }).toEqual([language,false,stem]);
  }
  await generate(page,'falamos');
  await chooseWork(page,'Ind.Past');
  const label=page.locator('#tree-label');
  await label.fill('editado');
  await button(page,'撤销').click();
  await expect(root(page)).toContainText('falamos');
  await label.fill('pretérito');
  await chooseWork(page,'Ind.Pres');
  await expect(root(page)).toContainText('falamos');
  await chooseWork(page,'Ind.Past');
  await expect.poll(async()=>(await tree(page)).nodes[0].label).toBe('pretérito');
  await page.reload();
  await expect(root(page)).toContainText('pretérito');
  await chooseWork(page,'Ind.Pres');
  await expect(root(page)).toContainText('falamos');
  await selectAnalysisLanguage(page, '自动');
  await generate(page,'happiness');
  expect((await tree(page)).analysis).toMatchObject({language:'en',autoLanguage:true});
});

test('Romance morphology restores written boundaries, exports and reads back a copied diagram',async({page})=>{
  await open(page);
  await chooseMode(page,'形态树');
  for (const [input,word,language] of [
    ['inter- + nazione + -ale','internazionale','it'],['creíble → increíble → increíblemente','increíblemente','es'],
    ['coração + -ões','corações','pt'],
  ]){
    await field(page).fill(input);
    await field(page).press('Enter');
    await expect.poll(async()=>(await tree(page)).analysis).toMatchObject({language,original:word,autoLanguage:true});
  }
  const original=await tree(page);
  expect(original.nodes[1].morph).toMatchObject({form:'coração',surface:'coraç'});
  const json=await download(page,'JSON');
  expect(JSON.parse(json)).toEqual(original);
  expect(await download(page,'SVG')).toContain('-ões');
  await generate(page,'unlockable');
  await field(page).fill(json);
  await field(page).press('Enter');
  await expect.poll(()=>tree(page)).toEqual(original);
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
    writeText:async(text:string)=>{Reflect.set(window,'copiedTree',text);},
  }}));
  await button(page,'复制文本').click();
  const text=await page.evaluate(()=>Reflect.get(window,'copiedTree') as string);
  expect(text).toContain('[Suffix -ões]');
  await field(page).fill(text);
  await field(page).press('Enter');
  await expect(root(page)).toHaveText('N');
  await button(page,'复制文本').click();
  expect(await page.evaluate(()=>Reflect.get(window,'copiedTree'))).toBe(text);
});

test('a missing Italian morphology pack preserves input and leaves the other four dictionaries usable without AI',async({page})=>{
  const requests:string[]=[];
  page.on('request',r=>{if (/\/api\/(?:ai|writing)\//.test(r.url())) requests.push(r.url());});
  let missing=false;
  await page.route('**/src/shared/morphology-it.ts*',route=>{missing=true;return route.abort();});
  await open(page);
  await chooseMode(page,'形态树');
  await generate(page,'inutilement');
  const original=await tree(page);
  await field(page).fill('internazionale');
  await field(page).press('Enter');
  await expect(page.getByText('本地形态词库加载失败，请联网后刷新页面。')).toBeVisible();
  expect(missing).toBe(true);
  await expect(field(page)).toHaveValue('internazionale');
  expect(await tree(page)).toEqual(original);
  for(const [word,language] of [['hablábamos','es'],['corações','pt'],['unlockable','en'],['impossibilité','fr']]){
    await generate(page,word);
    expect((await tree(page)).analysis?.language).toBe(language);
  }
  expect(requests).toEqual([]);
});

test('Turkish morphology loads offline after the existing dictionaries and restores the original spelling',async({page,context})=>{
  const requests:string[]=[];
  context.on('request',r=>{if(/\/api\/(?:ai|writing)\//.test(r.url()))requests.push(r.url())});
  await page.setViewportSize({width:375,height:812});
  await page.goto(origin+'/library/trees');
  await page.evaluate(async()=>{await navigator.serviceWorker.ready});
  await context.setOffline(true);
  await page.reload();
  const loaded=(fragment:string)=>page.evaluate(name=>performance.getEntriesByType('resource').some(r=>r.name.includes(name)),fragment);
  await generate(page,'The small bird sings.');
  const syntax=await tree(page);
  expect(syntax.analysis?.mode).toBe('syntax');
  await chooseMode(page,'形态树');
  for(const [word,language] of [['unlockable','en'],['inutilement','fr'],['kesehatan','id'],['kesihatan','ms']]){
    await generate(page,word);
    expect((await tree(page)).analysis?.language).toBe(language);
  }
  expect(await loaded('morphology-tr-')).toBe(false);
  await generate(page,'İŞLEVLERİMİZDEN');
  const diagram=await tree(page);
  expect(diagram.analysis).toMatchObject({language:'tr',autoLanguage:true});
  expect(diagram.nodes.filter(n=>!n.children.length).map(n=>n.label)).toEqual(['işlev','-ler','-imiz','-den']);
  expect(diagram.nodes[0].morph?.features).toBe('Number=Plur Person[psor]=1 Number[psor]=Plur Case=Abl');
  expect(await loaded('morphology-tr-data-')).toBe(true);
  await page.reload();
  await expect(root(page)).toContainText('İŞLEVLERİMİZDEN');
  expect(await tree(page)).toEqual(diagram);
  await chooseMode(page,'句法树');
  await expect.poll(()=>tree(page)).toEqual(syntax);
  expect(requests).toEqual([]);
});

test('a missing Turkish pack retains the previous morphology tree and input without sending text',async({page})=>{
  const requests:string[]=[];
  page.on('request',r=>{if(/\/api\/(?:ai|writing)\//.test(r.url()))requests.push(r.url())});
  let blocked=false;
  await page.route('**/content/morphology-tr.json*',route=>{blocked=true;return route.abort()});
  await open(page);
  await chooseMode(page,'形态树');
  await generate(page,'kesehatan');
  const original=await tree(page);
  await field(page).fill('işlevlerimizden');
  await field(page).press('Enter');
  await expect(page.getByText('本地形态词库加载失败，请联网后刷新页面。')).toBeVisible();
  expect(blocked).toBe(true);
  await expect(field(page)).toHaveValue('işlevlerimizden');
  expect(await tree(page)).toEqual(original);
  await generate(page,'gesungen');
  expect((await tree(page)).analysis?.language).toBe('de');
  expect(requests).toEqual([]);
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

test('tree assistant menus reverse on repeat clicks and honour reduced motion',async ({page}) => {
  await open(page,true);
  await generate(page,'The dog sleeps');
  await button(page,'AI 助手').click();
  await checkAssistantMenus(agent(page));
});

for (const morph of [false,true]) test('uses saved models for review, scoped fixes, questions and follow-up — ' + (morph ? 'morphology':'syntax'),async ({page},info) => {
  const snapshots: Snapshot[] = [];
  await page.route('**/api/ai/tree',route => {
    const snap = capture(route);
    const body = route.request().postDataJSON();
    expect(body.model).toBe(snapshots.length === 0 ? 'other' : 'main');
    snapshots.push(snap);
    if (snapshots.length === 4) return send(route,{intent:'explain',answer:'Because the modifier attaches here.'});
    if (snapshots.length === 5) return send(route,{intent:'edit',edits:[{op:'set',id:snap.tree.root,label:'Revised'}]});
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
  await button(page,'AI 审查').focus();
  await page.keyboard.down('Enter');
  try {
    if (!await page.evaluate(()=>matchMedia('(pointer: coarse)').matches)) {
      await expect(agent(page).locator('.writing-chat-compose textarea')).toBeFocused();
      await page.keyboard.down('Enter');
    }
  } finally { await page.keyboard.up('Enter'); }
  await expect(agent(page).locator('.writing-selected-skills')).toContainText(morph?'Morphology Review':'Syntax Review');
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
  const undoReply=button(page,'撤销 · AI 助手');
  await expect(undoReply).toBeEnabled();
  if (morph) {
    await button(page,'退出全屏').click();
    await expect(agent(page).locator('.structure-applied')).toContainText('n2 · Revised');
    await expect(scope).toHaveAccessibleName('目标节点: 选中子树 · n2');
  }
  await button(page,'撤销').click();
  expect(await tree(page)).toEqual(original);
  await expect(undoReply).toHaveCount(0);
  await runSkill(page,'AI 修正');
  await expect(board(page).locator('[data-tree-node=n2]')).toContainText('Revised');
  expect(snapshots[2]).toMatchObject({scope:'n2',task:'fix'});
  const receipt=agent(page).locator('.writing-receipt').last();
  await expect(receipt).toContainText('已应用');
  await expect(button(page,'重新生成')).toHaveCount(0);
  await expandChanges(receipt);
  await expect(receipt.locator('pre')).toContainText('Revised');
  if(process.env.WRITING_UI_CAPTURE)await agent(page).screenshot({path:info.outputPath('tree.png'),animations:'disabled'});
  await undoReply.click();
  // The assistant checks that the conversation still exists before undoing an edit.
  await expect(undoReply).toHaveCount(0);
  await expect.poll(()=>tree(page)).toEqual(original);
  await button(page,'重做').click();
  await expect(board(page).locator('[data-tree-node=n2]')).toContainText('Revised');
  const revised = await tree(page);
  const composer = agent(page).getByRole('textbox');
  await composer.fill('为什么？');
  await composer.press('Enter');
  await expect(agent(page)).toContainText('Because the modifier');
  await checkJumpToLatest(agent(page));
  expect(await tree(page)).toEqual(revised);
  expect(snapshots.at(-1)?.tree).toEqual(revised);
  expect(snapshots.at(-1)?.version).toBeGreaterThan(snapshots[0].version);
  await scope.click();
  await expect(menu.getByRole('option',{selected:true})).toHaveText('选中子树 · n2 · Revised');
  await menu.getByRole('option',{name:'整棵树'}).click();
  await composer.fill('请直接修正根节点');
  await composer.press('Enter');
  await expect(root(page)).toContainText('Revised');
  expect(snapshots.at(-1)).toMatchObject({task:'auto',scope:null});
  await expect(undoReply).toBeEnabled();
  await page.locator('#tree-label').fill('Manual');
  await expect(undoReply).toHaveCount(0);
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

for (const [failure,resend] of [['length',false],['length',true],['aborted',false],['disconnect',true]] as const)
test('Syntax Review keeps truncated edits out of the tree and retries only on request · '+failure+(resend?' · resend':''),async({page})=>{
  const snapshots:(Snapshot & {compactRetry?:boolean})[]=[];
  await page.route('**/api/ai/tree',route=>{
    const snap=capture(route);
    snapshots.push(snap);
    const choice=snapshots.length===1
      ? {delta:{content:JSON.stringify(proposal(snap.tree.root,'Unfinished'))},finish_reason:failure==='disconnect'?null:failure}
      : {message:{content:'The relative clause modifies man.'},finish_reason:'stop'};
    return route.fulfill({contentType:'text/event-stream',body:'data: '+JSON.stringify({choices:[choice]})+'\n\n'});
  });
  await open(page,true);
  await expect(field(page)).toHaveValue('The man who caught the ball is my uncle');
  if(failure==='length')await generate(page,'The man who caught the ball was a famous football star');
  await switchTreeForm(page,'xbar');
  await page.locator('.theory-trigger').click();
  await preset(page,'NP TP (CP)');
  await commitTheory(page);
  await expect(page.locator('.theory-trigger')).toContainText('X-bar TP');
  const original=await tree(page);
  await button(page,'AI 助手').click();
  await runSkill(page,'AI 审查');
  await expect(agent(page).getByRole('alert')).toContainText(failure==='length'?'长度上限':'内容不完整');
  expect(snapshots).toHaveLength(1);
  expect(snapshots[0].compactRetry).toBeUndefined();
  await expect(agent(page).locator('.structure-accept')).toHaveCount(0);
  await agent(page).locator('textarea').fill('请使用不同要求');
  await expect(button(page,'重试')).toHaveCount(0);
  await agent(page).locator('textarea').fill('');
  if (resend) await button(page,'发送给服务商').click();
  else await button(page,'重试').click();
  await expect(agent(page)).toContainText('The relative clause modifies man.');
  await expect(agent(page).getByRole('alert')).toHaveCount(0);
  expect(snapshots).toHaveLength(2);
  expect(snapshots[1]).toEqual({...snapshots[0],compactRetry:true});
  expect(await tree(page)).toEqual(original);
});

for (const resend of ['Retry','Enter']) test('regenerating a tree review replaces only that reply and cannot edit or replay on a changed tree · '+resend,async ({page})=>{
  let calls=0;
  await page.route('**/api/ai/tree',route=>{
    const snap=capture(route);
    expect(snap.task).toBe('review');
    expect(route.request().postDataJSON().messages).toHaveLength(1);
    calls++;
    return send(route,calls===1 ? proposal(snap.tree.root,'Suggestion')
      : calls===2 ? {intent:'edit',edits:[{op:'set',id:snap.tree.root,label:'Unwanted'}]}
      : {answer:'Checked again.'});
  });
  await open(page,true);
  await generate(page,'The dog sleeps');
  const original=await tree(page);
  await button(page,'AI 助手').click();
  const prompt=agent(page).locator('textarea');
  if (resend==='Enter') await prompt.fill('检查主语');
  await runSkill(page,'AI 审查');
  const panel=agent(page), repeat=button(page,'重新生成');
  await expect(panel.locator('.structure-accept')).toBeVisible();
  await repeat.click();
  await expect(panel.getByRole('alert')).toBeVisible();
  await expect(panel.locator('.structure-accept')).toBeVisible();
  await button(page,'拒绝').click();
  await expect(panel.locator('.structure-issue')).toHaveCount(0);
  expect(await tree(page)).toEqual(original);
  if (resend==='Enter') {
    await expect(prompt).toHaveValue('检查主语');
    await prompt.press('Enter');
  } else await button(page,'重试').click();
  await expect(panel.getByRole('log')).toContainText('Checked again.');
  await expect(panel.locator('.writing-chat-message')).toHaveCount(2);
  await expect(panel.locator('.structure-accept')).toHaveCount(0);
  await expect(repeat).toBeEnabled();
  await page.locator('#tree-label').fill('Manual');
  await expect(repeat).toHaveCount(0);
  expect(calls).toBe(3);
});

test('handles late, cancelled, invalid and failed edits, timeout and automatic review exactly once',async ({page}) => {
  await page.addInitScript(() => {
    window.setTimeout = new Proxy(window.setTimeout, { apply(target, receiver, args) {
      if (args[1]===300_000 && localStorage.getItem('fixture-timeout')) args[1]=80;
      return Reflect.apply(target,receiver,args);
    } });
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
  await expect(agent(page).getByText('已获取模型列表')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(agent(page).getByRole('alert')).toContainText('401');
  for (const failure of ['error','leak','hold']) {
    mode = failure;
    if (failure === 'hold') await page.evaluate(() => localStorage.setItem('fixture-timeout','true'));
    await runSkill(page,'AI 修正');
    await expect(agent(page).getByRole('alert')).toContainText(failure === 'error' ? '429' : failure==='leak' ? '疑似密钥' : '请求超时');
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
  await expect(assistant).not.toHaveCSS('outline-color','rgba(0, 0, 0, 0)');
  await expect(assistant).toHaveCSS('background-color','rgba(0, 0, 0, 0)');
  await page.keyboard.press('Enter');
  await expect(assistant).toHaveCount(0);
  const composer = agent(page).locator('textarea');
  await expect(composer).toBeFocused();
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
      await generate(page,'unlockable');
      const picker = page.locator('.structure-candidate');
      const appearance = (control:Locator)=>control.evaluate(el=>{
        const style=getComputedStyle(el);
        return [el.clientHeight,style.padding,style.borderRadius,style.fontSize,style.fontWeight,style.backgroundColor,style.color];
      });
      await expect(picker.getByRole('button')).toBeVisible();
      expect(await appearance(picker.getByRole('button')),locale).toEqual(await appearance(page.locator('.theory-trigger')));
      await picker.getByRole('button').tap();
      await expect(picker).not.toContainText('unlockable');
      await expect(picker.getByRole('option')).toHaveText([/un- \+ lockable/,/unlock \+ -able/]);
      await expect(picker.getByRole('listbox')).toBeInViewport({ratio:1});
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),locale).toBeLessThanOrEqual(1);
      await page.keyboard.press('Escape');
      await generate(page,'governmental');
      expect((await tree(page)).analysis?.language).toBe('en');
      await expect(page.locator('.structure-config, .structure-tools, .structure-candidate')).toHaveCount(0);
      const assistant = button(page,pack.writing.assistant);
      await checkAssistantPosition(page,pack.writing.assistant);
      await assistant.tap();
      await expect(agent(page)).toBeVisible();
      await expect(assistant).toHaveCount(0);
      await button(page,pack.writing.chooseSkills).tap();
      await expect(agent(page).locator('.writing-skill-menu').getByRole('option')).toHaveCount(7);
      await expect(agent(page).locator('.writing-skill-menu')).not.toContainText(languagePacks.en.writing.builtInSkills.title);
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

test('an explicit request for tree suggestions cannot apply a direct edit', async ({page}) => {
  const prompts: Snapshot[] = [];
  await page.route('**/api/ai/tree', route => {
    prompts.push(capture(route));
    return send(route, { intent:'edit', edits:[{ op:'set', id:'n2', label:'Changed' }] });
  });
  await open(page, true);
  await chooseMode(page, '形态树');
  await generate(page, 'blackboards');
  const original = await tree(page);
  await page.locator('.writing-agent-trigger').click();
  const input = agent(page).locator('textarea');
  for (const text of ['只给我修改建议。', 'Only suggest changes.']) {
    await input.fill(text);
    await input.press('Enter');
    await expect.poll(() => prompts.at(-1)?.instruction).toBe(text);
    expect(prompts.at(-1)?.task).toBe('review');
    await expect(input).toHaveValue(text);
    await expect(agent(page).getByRole('alert')).toBeVisible();
    expect(await tree(page)).toEqual(original);
  }
});

test('keeps a review read-only, locates findings and applies one compatible group as a recoverable change', async ({page}) => {
  const requests: Snapshot[] = [];
  await page.route('**/api/ai/tree', route => {
    const snap = capture(route);
    requests.push(snap);
    if (requests.length === 1 || requests.length === 3) return send(route,{intent:'explain',answer:'The current labels mark bases.'});
    if (requests.length === 2 || requests.length === 5) return send(route,{intent:'review',answer:'Compare the two features', items:[
      {node:'n2',severity:'error',reason:'Clarify category',edits:[{op:'set',id:'n2',morph:{pos:'Noun'}}]},
      {node:'n2',severity:'suspect',reason:'Check the stem role',edits:[{op:'set',id:'n2',morph:{note:'used as a stem'}}]},
      {node:'n1',severity:'unknown',reason:'Insufficient context',edits:[]},
      {node:'n3',severity:'variant',reason:'Alternative label for the modifier',edits:[{op:'set',id:'n3',label:'modifier'}]},
    ]});
    return send(route,{intent:'edit',edits:[
      {op:'wrap',child:'n2',id:'stem',label:'STEM',morph:{roles:'stem'}},
      {op:'set',id:'n5',morph:{links:[{target:'stem',relation:'attaches'}]}},
    ]});
  });
  await open(page,true);
  await chooseMode(page,'形态树');
  await generate(page,'blackboards');
  const original = await tree(page);
  await page.locator('.writing-agent-trigger').click();
  await expect(agent(page).locator('textarea')).toBeVisible();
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
  await agent(page).getByLabel('修改差异',{exact:true}).last().click();
  await expect(agent(page).locator('pre').last()).toContainText('STEM');
  await page.reload();
  await expect.poll(() => tree(page)).toEqual(edited);
  await button(page,'撤销').click();
  expect(await tree(page)).toEqual(batch);
  await button(page,'重做').click();
  expect(await tree(page)).toEqual(edited);
  await button(page,'AI 助手').click();
  await expect(agent(page).locator('.writing-chat-message[data-role=assistant]')).toHaveCount(4);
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
  await chooseWork(page,'N · inflection · Number=Plur');
  await expect(page.locator('.structure-candidate .button bdi')).toContainText('N · inflection · Number=Plur');
  expect(await tree(page)).toEqual(edited);
  await expect(agent(page)).toContainText('已应用');
  expect(requests.map(item => item.task)).toEqual(Array(5).fill('auto'));
  expect(requests[3].tree).toEqual(batch);
});

test('shares the model with Writing while keeping skill packs, chats and drafts separate across works',async ({page},info) => {
  const seen: Snapshot[] = [];
  await page.route('**/api/ai/tree',async route => {
    const body = route.request().postDataJSON();
    const snap = JSON.parse(body.messages.at(-1).content);
    expect(snap.skills.map((item:{name:string}) => item.name)).toEqual(['parse-'+snap.pack,'framework-'+snap.pack,'notation-'+snap.pack]);
    expect(snap.availableSkills).toContain('ambiguity-'+snap.pack);
    expect(snap.task).toBe('auto');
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
    await expect(agent(page).locator('.writing-skill-menu')).toContainText(mode==='syntax'?'Syntax tree':'Morphology tree');
    await box.press('Enter');
    await expect(agent(page).locator('.writing-selected-skills')).toContainText(mode==='syntax'?'Syntax tree':'Morphology tree');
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
  await expect(writing.locator('.writing-skill-menu')).toContainText('English writing skills');
  await expect(writing.locator('.writing-skill-menu')).not.toContainText('Morphology tree');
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
  await expect(page.locator('.structure-mode button[aria-haspopup=listbox]')).toHaveCount(2);
  await heading.press('ArrowDown');
  await expect(page.getByRole('option',{name:'形态树',exact:true})).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(heading).toHaveAccessibleName('形态树');
  await expect(page.locator('.structure-mode button[aria-haspopup=listbox]')).toHaveCount(1);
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
    await page.locator('.structure-candidate .button').tap();
    const candidates = page.locator('.structure-candidate [role=option]');
    await expect(page.locator('.structure-candidate')).not.toContainText('reorganization');
    await expect(candidates).toHaveText(['((re- + organize) + -ation)','(re- + (organize + -ation))']);
    await chooseWork(page,'(re- + (organize + -ation))');
    await expect(board(page).locator('[data-tree-node=n3]')).toContainText('organization');
    await generate(page,'xyzment');
    await expect(page.locator('#tree-generated-reference')).toHaveText('证据不足');
    await generate(page,'blackboards');
    expect((await tree(page)).nodes[1].morph?.operation).toBe('compound');
    await generate(page,'unlockable');
    await page.locator('.structure-candidate .button').tap();
    await expect(page.locator('.structure-candidate').getByRole('option')).toHaveText([/cannot be locked/, /can be unlocked/]);
    await page.keyboard.press('Escape');
    await page.locator('#tree-label').fill('offline-IPA ə');
    // Reload bypasses the unsaved-edits dialog. Check the IndexedDB commit first.
    await expect.poll(async()=> (await tree(page)).nodes.find(n=>n.id==='n1')?.label).toBe('offline-IPA ə');
    await page.reload();
    await expect(root(page)).toContainText('offline-IPA ə');
    expect(errors).toEqual([]);
  } finally { await context.close(); }
});

test('exports multiline dependency labels, arrows and editable SVG text across all graphic formats', async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce'});
  await open(page);
  const rows = ['T′', '形容词', 'who₁', 't₂', '∅', 'ɑ̃', 'A & B', 'end'];
  const role = '主语 & <关系> nsubj';
  const input = { kind:'dependency', form:'dependency', root:'n2', nodes:[
    {id:'n1',order:1,label:rows.join('|'),role,children:[]},
    {id:'n2',order:2,label:'语法  Test',children:['n1']},
  ] };
  await field(page).fill(JSON.stringify(input));
  await field(page).press('Enter');
  await expect(board(page).locator('.tree-edge-label')).toHaveText(role);
  const json = await download(page,'JSON');
  expect(JSON.parse(json)).toMatchObject(input);
  await page.locator('#tree-label').fill('temporary');
  await field(page).fill(json);
  await field(page).press('Enter');
  await expect(board(page).locator('[data-tree-node=n2]')).toHaveText('语法  Test');
  expect(JSON.parse(await download(page,'JSON'))).toEqual(JSON.parse(json));

  const pdf = (await downloadBytes(page,'PDF')).toString('latin1');
  expect(pdf).not.toContain('/Subtype /Image');
  expect(pdf).toContain('/ActualText <feff');
  const svg = await download(page,'SVG');
  const parsed = await page.evaluate(source => {
    const doc = new DOMParser().parseFromString(source,'image/svg+xml');
    return {
      errors:doc.querySelectorAll('parsererror,image,foreignObject,script').length,
      paths:doc.querySelectorAll('path').length,
      labels:[...doc.querySelectorAll('text')].map(item => item.textContent),
      rows:[...doc.querySelectorAll('tspan')].map(item => item.textContent),
      width:Number(doc.documentElement.getAttribute('width')), height:Number(doc.documentElement.getAttribute('height')),
    };
  },svg);
  expect(parsed).toMatchObject({errors:0,paths:2,labels:[role,rows.join(''),'语法  Test'],rows});
  expect(parsed.height).toBeGreaterThan(18 * rows.length + 60);
  for (const format of ['PNG','WebP','JPEG']) {
    const bytes = await downloadBytes(page,format);
    if (format === 'JPEG') expect(bytes.readUInt16BE(0)).toBe(0xffd8);
    if (format === 'PNG') expect(bytes.toString('ascii',1,4)).toBe('PNG');
    if (format === 'WebP') expect(bytes.toString('ascii',8,12)).toBe('WEBP');
    const image = await page.evaluate(async src => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const canvas = document.createElement('canvas');
      const width = canvas.width = image.naturalWidth, height = canvas.height = image.naturalHeight;
      const context = canvas.getContext('2d')!;
      context.drawImage(image,0,0);
      const pixels = context.getImageData(0,0,width,height).data;
      const ink = new Set<number>();
      for (let i=0; i<pixels.length; i+=4) {
        if (pixels[i+3] > 100 && pixels[i] < 100) ink.add(Math.floor(i / 4 / width));
      }
      return {width,height,corner:[...pixels.slice(0,4)],top:Math.min(...ink),bottom:Math.max(...ink)};
    },'data:image/'+format.toLowerCase()+';base64,'+bytes.toString('base64'));
    expect(image.width).toBe(parsed.width * 2);
    expect(image.height).toBe(parsed.height * 2);
    expect(image.corner).toEqual(format === 'JPEG' ? [255,255,255,255] : [0,0,0,0]);
    expect(image.top).toBeLessThan(100);
    expect(image.bottom).toBeGreaterThan(image.height - 80);
    expect(image.bottom).toBeLessThan(image.height - 30);
  }
});

test('importing JSON into another mode retains the source of the previous board', async ({page}) => {
  await open(page);
  const source = field(page);
  const original = await source.inputValue();
  const json = JSON.stringify({root:'n1', nodes:[{id:'n1',label:'N',children:[]}],
    analysis:{mode:'morphology',language:'en',convention:'standard',original:'lawful'}});
  for (const pending of ['unfinished sentence', '', original]) {
    await source.fill(pending);
    await source.fill(json);
    await source.press('Enter');
    await expect(source).toHaveValue('lawful');
    await chooseMode(page,'句法树');
    await expect(source).toHaveValue(pending);
  }
  await switchTreeForm(page,'xbar');
  await expect(source).toHaveValue(original);
});

test('large exported JSON bypasses sentence truncation and keeps the original text', async ({page}) => {
  await open(page);
  await chooseMode(page,'形态树');
  await field(page).fill('unfinished word');
  const source = 'a'.repeat(199990);
  const original = {root:'n1', nodes:[{id:'n1',label:'Large',children:[]}],
    analysis:{mode:'syntax',language:'en',convention:'standard',original:source}};
  const paste = async (value: string) => {
    await field(page).evaluate((el,text) => {
      const clipboardData = new DataTransfer();
      clipboardData.setData('text/plain',text);
      el.dispatchEvent(new ClipboardEvent('paste',{clipboardData,bubbles:true,cancelable:true}));
    },value);
    await field(page).press('Enter');
  };
  await paste(JSON.stringify(original));
  await expect(root(page)).toHaveText('Large');
  const json = await download(page,'JSON');
  expect(json.length).toBeGreaterThan(200_000);
  expect(JSON.parse(json)).toEqual(original);
  await page.locator('#tree-label').fill('Other');
  await paste(json);
  await expect(root(page)).toHaveText('Large');
  expect(await field(page).inputValue()).toBe(source);
  await chooseMode(page,'形态树');
  await expect(field(page)).toHaveValue('unfinished word');
});

test('PDF readers can extract Unicode annotations, syntax symbols and affix labels as text',async ({page}) => {
  await open(page);
  await chooseMode(page,'形态树');
  await generate(page,'governmental');
  await restoreDetailedDraft(page);
  await page.locator('#tree-label').fill('形容词 · ɑ̃ ɲ ∅ T′ who₁ t₂');
  const bytes = await downloadBytes(page,'PDF');
  expect(bytes.toString('latin1')).not.toContain('/Subtype /Image');
  const text = await page.evaluate(async data => {
    const { pdfText } = await import('/src/app/writing/pdfImport.ts' as string);
    return pdfText(Uint8Array.from(data));
  }, [...bytes]);
  for (const label of ['形容词', 'ɑ̃', 'ɲ', '∅', 'T′', 'who₁', 't₂', '→', '-ment', '-al']) {
    expect(text).toContain(label);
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

for(const change of ['tree mode','page'])test('tree history stays with its recipient after changing '+change, async ({page}) => {
  const sent:string[][]=[];
  await page.route('**/api/ai/tree', route => {
    const { messages } = route.request().postDataJSON();
    sent.push(messages.slice(0,-1).map((line:{content:string})=>line.content));
    return send(route,'Tree reply '+sent.length);
  });
  await open(page,true);
  await button(page,'AI 助手').click();
  const panel=agent(page), input=panel.locator('.writing-chat-compose textarea');
  const ask=async(text:string,index:number)=>{
    await input.fill(text);
    await expect(panel.getByRole('button',{name:'发送给服务商'})).toBeEnabled();
    await input.press('Enter');
    await expect(panel.getByRole('log')).toContainText('Tree reply '+index);
  };
  await ask('Explain this tree',1);
  const picker=panel.locator('.writing-compose-options .setting-trigger');
  await picker.click();
  await panel.getByRole('option',{name:'main',exact:true}).click();
  await expect(picker).toHaveAccessibleName('选择模型: main');
  if(change==='tree mode'){
    await chooseMode(page,'形态树');
    await expect(panel.getByRole('log')).not.toContainText('Tree reply 1');
    await chooseMode(page,'句法树');
  }else{
    await page.locator('nav a[href="/today"]:visible').first().click();
    await expect(page.getByRole('heading',{name:'今日',exact:true})).toBeVisible();
    await page.goBack();
    await button(page,'AI 助手').click();
  }
  await expect(panel.getByRole('log')).toContainText('Tree reply 1');
  await ask('What does the root represent?',2);
  await ask('Could you give an example?',3);
  expect(sent).toEqual([[],[],['What does the root represent?','Tree reply 2']]);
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
  const dialog = page.getByRole('alertdialog',{name:'删除对话'});
  const menu = panel.getByRole('button', { name: '助手设置' });
  const clear = panel.getByRole('menuitem', { name: '清空对话' });
  await menu.click();
  await clear.click();
  await expect(dialog).toContainText('Second topic');
  await expect(dialog.getByRole('button',{name:'取消'})).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(log).toContainText('Second topic');
  await menu.click();
  await clear.click();
  await dialog.getByRole('button',{name:'确认删除'}).click();
  await expect(dialog).toHaveCount(0);
  await expect(log).not.toContainText('Second topic');
  await history.click();
  await expect(entries).toHaveCount(1);
  await expect(entries).toContainText('First topic');
  await entries.click();
  await start.click();
  await ask('Active topic', 5);
  await compose.fill('Keep this draft');
  await history.click();
  const remove = panel.getByRole('button',{name:'删除对话 · First topic'});
  await remove.click();
  await expect(dialog).toContainText('First topic');
  await expect(dialog.getByRole('button',{name:'取消'})).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(remove).toBeFocused();
  await expect(entries).toHaveCount(2);
  if (treeView) await page.emulateMedia({ reducedMotion: 'reduce' });
  await remove.click();
  await dialog.getByRole('button',{name:'确认删除'}).click();
  await expect(dialog).toHaveCount(0);
  await expect(entries).toHaveCount(1);
  await expect(entries).toHaveAttribute('aria-current','true');
  await expect(entries).toBeFocused();
  await entries.click();
  await expect(compose).toHaveValue('Keep this draft');
  await expect(log).toContainText('Active topic');
  await history.click();
  await panel.getByRole('button',{name:'删除对话 · Active topic'}).click();
  await dialog.getByRole('button',{name:'确认删除'}).click();
  await expect(dialog).toHaveCount(0);
  await expect(panel.locator('.writing-conversations')).toContainText('暂无对话记录');
  await panel.getByRole('button',{name:'返回',exact:true}).click();
  await expect(log).not.toContainText('Active topic');
  await ask('Fresh topic', 6);
  expect(sent[5]).toEqual([]);
  await page.reload();
  if (treeView) await button(page,'AI 助手').click();
  else await openWritingPanels(page,'assistant');
  await history.click();
  await expect(entries).toHaveCount(1);
  await expect(entries).toContainText('Fresh topic');
});

for (const action of ['overwrite', 'clear', 'delete']) test('a stale tree tab cannot ' + action + ' a newer local conversation', async ({ page, context }) => {
  let replies = 0;
  await context.route('**/api/ai/tree', route => send(route, 'Local reply ' + ++replies));
  async function ask(tab: Page, text: string, number: number) {
    const input = agent(tab).locator('.writing-chat-compose textarea');
    await input.fill(text);
    await input.press('Enter');
    await expect(agent(tab).getByRole('log')).toContainText('Local reply ' + number);
  }
  const lastReply = (stored: boolean) => page.evaluate(async stored => {
    const { readTreeDraft } = await import('/src/data/treeDraft.ts' as string);
    const { readChats } = await import('/src/data/assistantChats.ts' as string);
    const profileId = 'local-guest';
    const draft = await readTreeDraft(profileId);
    if (!stored) return draft?.chat?.at(-1)?.content;
    const [thread] = await readChats({ profileId, area: 'tree', target: draft?.workId });
    return thread?.messages.at(-1)?.content;
  }, stored);

  await open(page, true);
  await button(page, 'AI 助手').click();
  await ask(page, 'Explain this tree', 1);
  await expect.poll(() => lastReply(false)).toBe('Local reply 1');
  const other = await context.newPage();
  try {
    await open(other);
    await button(other, 'AI 助手').click();
    await expect(agent(other).getByRole('log')).toContainText('Local reply 1');
    await ask(other, 'Tell me more', 2);
    await agent(other).getByRole('button', { name: '新建对话' }).click();
    await expect.poll(() => lastReply(true)).toBe('Local reply 2');
    await expect.poll(() => lastReply(false)).toBeUndefined();
    const input = agent(page).locator('.writing-chat-compose textarea');
    await input.fill('Unsent question');
    if (action === 'delete') {
      await agent(page).getByRole('button', { name: '对话历史' }).click();
      await agent(page).getByRole('button', { name: '删除对话 · Explain this tree' }).click();
      await page.getByRole('alertdialog').getByRole('button', { name: '确认删除' }).click();
    } else if (action === 'clear') {
      await agent(page).getByRole('button', { name: '助手设置' }).click();
      await agent(page).getByRole('menuitem', { name: '清空对话' }).click();
      await page.getByRole('alertdialog').getByRole('button',{ name: '确认删除' }).click();
      await expect(page.getByRole('alertdialog')).toHaveCount(0);
    } else await agent(page).getByRole('button', { name: '新建对话' }).click();
    const notice = action === 'delete' ? page.getByRole('alertdialog') : agent(page);
    await expect.soft(notice).toContainText('其他窗口已有修改');
    expect(await lastReply(true)).toBe('Local reply 2');
    await expect(input).toHaveValue('Unsent question');
  } finally { await other.close(); }
});

for(const replace of [false,true])test('a tree edit cannot follow a conversation deleted in another tab'+(replace?' with a newer board':''),async ({page,context})=>{
  const pending:Route[]=[];
  await page.route('**/api/ai/tree',route=>{pending.push(route);});
  await open(page,true);
  await button(page,'AI 助手').click();
  const input=agent(page).locator('.writing-chat-compose textarea');
  const ask=async(text:string)=>{
    await input.fill(text);await input.press('Enter');
    await expect.poll(()=>pending.length).toBe(1);
    return pending.shift()!;
  };
  await send(await ask('First tree question'),'First tree reply');
  await expect(agent(page).getByRole('log')).toContainText('First tree reply');
  const edit=await ask('Rename the root to Revised');
  const original=await tree(page);
  await input.fill('Unsent tree question');
  const other=await context.newPage();
  await other.goto('/settings');
  const replacement=await other.evaluate(async replace=>{
    const {readTreeDraft,saveTreeDraft}=await import('/src/data/treeDraft.ts' as string);
    const {removeChat}=await import('/src/data/assistantChats.ts' as string);
    const profileId='local-guest';
    const draft=await readTreeDraft(profileId);
    if(!draft.chat?.length)throw Error('MISSING_TEST_CHAT');
    const workId=crypto.randomUUID();
    if(replace)await saveTreeDraft(profileId,{...draft,workId,chatId:crypto.randomUUID(),chat:[{role:'user',content:'Newer board'}]});
    await removeChat({profileId,area:'tree',target:draft.workId,snapshotId:draft.snapshotId},draft.chatId??draft.workId);
    return workId;
  },replace);
  await send(edit,{intent:'edit',edits:[{op:'set',id:original.root,label:'Revised'}]}).catch(()=>{});
  await expect(agent(page).getByRole('log')).not.toContainText('First tree reply');
  await expect(input).toHaveValue('Unsent tree question');
  if(replace){
    const saved=await other.evaluate(async()=>(await import('/src/data/treeDraft.ts' as string)).readTreeDraft('local-guest'));
    expect(saved).toMatchObject({workId:replacement,chat:[{role:'user',content:'Newer board'}]});
    return;
  }
  await chooseMode(page,'形态树');
  await expect(input).toHaveValue('');
  const replay=await agent(page).evaluateHandle(panel=>{
    let shown=false;
    const observer=new MutationObserver(()=>{
      if(panel.querySelector('.writing-chat-thread')?.textContent?.includes('First tree reply'))shown=true;
    });
    observer.observe(panel,{subtree:true,childList:true,characterData:true});
    return ()=>{observer.disconnect();return shown;};
  });
  await chooseMode(page,'句法树');
  await expect(input).toHaveValue('Unsent tree question');
  await expect(button(page,'发送给服务商')).toBeEnabled();
  const next=await ask('A fresh question');
  expect(await replay.evaluate(stop=>stop())).toBe(false);
  await replay.dispose();
  expect(next.request().postData()).not.toMatch(/First tree|Rename the root/);
  await send(next,'Independent tree reply');
  await expect(agent(page).getByRole('log')).toContainText('Independent tree reply');
  expect(await tree(page)).toEqual(original);
  await page.reload();
  await button(page,'AI 助手').click();
  await expect(agent(page).getByRole('log')).toContainText('Independent tree reply');
  await expect(agent(page).getByRole('log')).not.toContainText('First tree reply');
});

const theoryPanel = (page:Page) => page.locator('.theory-panel');
async function switchTreeForm(page:Page,form:string) {
  const trigger=page.locator('.tree-form .setting-trigger');
  await trigger.click();
  await page.locator('[role=option][data-value='+form+']').click();
  await expect(trigger).toHaveAttribute('data-value',form);
}
async function preset(page:Page,name:string) {
  const panel = theoryPanel(page);
  await panel.getByRole('button',{name:/^预设/}).click();
  await panel.getByRole('option',{name,exact:true}).click();
}
async function commitTheory(page:Page) {
  const panel = theoryPanel(page);
  await panel.getByRole('button',{name:'应用到当前树'}).click();
  await expect(panel).not.toBeVisible();
}

async function checkCustomPresetRow(panel:Locator) {
  const custom=panel.locator('.setting-choice[data-value=custom]');
  await expect(custom).toBeVisible();
  expect(await custom.evaluate(row=>{
    const previous=row.previousElementSibling!;
    const line=getComputedStyle(row,'::before');
    return !row.closest('[role=group]') && !row.nextElementSibling &&
      row.getBoundingClientRect().top - previous.getBoundingClientRect().bottom >= 8 &&
      line.content!=='none' && parseFloat(line.borderBlockStartWidth)>0;
  })).toBe(true);
}

test('automatic analysis follows each input, survives reload and respects manual overrides',async({page})=>{
  await open(page);
  const panel=theoryPanel(page), trigger=page.locator('.theory-trigger');
  const language=panel.locator('.theory-body > .setting .setting-trigger').first();
  const change=async(value:string)=>{
    await language.click();
    await expect(panel.getByRole('option').first()).toHaveText('自动');
    await panel.locator('[role=option][data-value='+value+']').click();
    await commitTheory(page);
  };
  await trigger.click();
  await expect(language).toHaveAttribute('data-value','auto');
  await expect(panel.locator('.theory-note')).toHaveCount(0);
  await change('en');
  const japanese='[S [NP 私] [VP [NP 本] [V 読む]]]';
  await generate(page,japanese);
  expect((await tree(page)).analysis).toMatchObject({language:'en',autoLanguage:false});
  await page.reload();
  await trigger.click();
  await expect(language).toHaveAttribute('data-value','en');
  await change('auto');
  await expect.poll(async()=>(await tree(page)).analysis).toMatchObject({language:'ja',autoLanguage:true});
  await page.reload();
  await trigger.click();
  await expect(language).toHaveAttribute('data-value','auto');
  const hint=page.getByText(languagePacks['zh-Hans'].structure.localLimit,{exact:true});
  await expect(hint).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await generate(page,'[S [NP 我] [VP [V 爱] [NP 你]]]');
  expect((await tree(page)).analysis?.language).toBe('zh');
  await field(page).fill('我喜欢读书。');
  await expect(hint).toBeVisible();
  await field(page).blur();
  await expect(hint).toHaveCount(0);
  await field(page).focus();
  await expect(hint).toBeVisible();
  await field(page).press('Enter');
  await expect(agent(page).getByText(languagePacks['zh-Hans'].api.noProviders,{exact:true})).toBeVisible();
  await expect(hint).toHaveCount(0);
  await expect(field(page)).toHaveValue('我喜欢读书。');
  await expect(board(page)).toContainText('你');
  await agent(page).locator('.writing-dismiss').click();
  await generate(page,'A dog runs.');
  expect((await tree(page)).analysis).toMatchObject({language:'en',autoLanguage:true});
  await chooseMode(page,'形态树');
  await trigger.click();
  await expect(language).toHaveAttribute('data-value','auto');
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await field(page).fill('读者');
  await expect(hint).toHaveCount(0);
  await generate(page,'读者');
  expect((await tree(page)).analysis).toMatchObject({mode:'morphology',language:'zh',autoLanguage:true});
  await expect(board(page)).toContainText('-者');
  await field(page).fill('αναγνώστες');
  await expect(hint).toBeVisible();
  await field(page).press('Enter');
  await expect(agent(page).getByText(languagePacks['zh-Hans'].api.noProviders,{exact:true})).toBeVisible();
  await expect(hint).toHaveCount(0);
  await expect(field(page)).toHaveValue('αναγνώστες');
  await expect(board(page)).toContainText('-者');
  await agent(page).locator('.writing-dismiss').click();
  await generate(page,'happiness');
  expect((await tree(page)).analysis).toMatchObject({language:'en',autoLanguage:true});
  expect((await tree(page)).nodes.length).toBeGreaterThan(1);
});

test('a failed local analyzer load keeps the board and never forwards the source',async({page})=>{
  let loads=0, requests=0;
  await page.route('**/src/data/treeParser.ts*',route=>{loads++; return route.abort();});
  await page.route('**/api/ai/tree',route=>{requests++; return route.abort();});
  await open(page,true);
  await generate(page,'[S [NP 私] [VP 読む]]');
  await field(page).fill('A dog runs.');
  await expect(page.getByText(languagePacks['zh-Hans'].structure.localLimit,{exact:true})).toHaveCount(0);
  expect(loads).toBe(0);
  await field(page).press('Enter');
  await expect(page.getByText(languagePacks['zh-Hans'].treeDiagram.parseFailed,{exact:true})).toBeVisible();
  expect(loads).toBe(1);
  await expect(board(page)).toContainText('読む');
  await expect(agent(page)).toBeHidden();
  await chooseMode(page,'形态树');
  await generate(page,'happiness');
  expect(requests).toBe(0);
});

test('Enter parses unsupported languages once with only the new input and keeps manual notation local',async({page})=>{
  await open(page,true);
  const turns:Snapshot[]=[];
  const sentence='我爱你';
  const diagram={root:'a',nodes:[
    {id:'a',label:'S',children:['b','c']},{id:'b',label:'我',children:[]},
    {id:'c',label:'VP',children:['d','e']},{id:'d',label:'爱',children:[]},{id:'e',label:'你',children:[]},
  ]};
  let release!:()=>void;
  const delayed=new Promise<void>(resolve=>release=resolve);
  await page.route('**/api/ai/tree',async route=>{
    const turn=capture(route);
    turns.push(turn);
    const messages=route.request().postDataJSON().messages;
    expect(messages).toHaveLength(1);
    expect(JSON.stringify(messages)).not.toContain('my uncle');
    expect(turn).toMatchObject({task:'auto',sourceOnly:true,scope:null,input:sentence,
      tree:{analysis:{mode:'syntax',language:'zh',autoLanguage:true,original:''}}});
    await delayed;
    await send(route,{intent:'generate',original:sentence,diagram});
  });
  const source=field(page);
  await source.fill(sentence);
  await source.press('Shift+Enter');
  await source.fill(sentence);
  await source.dispatchEvent('keydown',{key:'Enter',isComposing:true});
  await expect(page.locator('#tree-generated-reference')).toHaveText(languagePacks['zh-Hans'].structure.localLimit);
  await expect(agent(page)).toBeHidden();
  await source.press('Enter');
  await expect.poll(()=>turns.length).toBe(1);
  await expect(page.getByText(languagePacks['zh-Hans'].structure.localLimit,{exact:true})).toHaveCount(0);
  await source.press('Enter');
  await expect(board(page)).toContainText('uncle');
  release();
  await expect(board(page)).toContainText('爱');
  await expect.poll(async()=>(await tree(page)).analysis).toMatchObject({language:'zh',original:sentence,autoLanguage:true});
  await button(page,'撤销').click();
  await expect(board(page)).toContainText('uncle');
  await expect(source).toHaveValue(sentence);
  await generate(page,'[S [NP 私] [VP 読む]]');
  await generate(page,'The student reads a book.');
  await chooseMode(page,'形态树');
  await generate(page,'happy');
  await source.fill('读 + 者');
  await source.press('Enter');
  await expect.poll(async()=>(await tree(page)).analysis?.original).toBe('读者');
  expect(turns).toHaveLength(1);
});

test('changing the theory of a chat-generated tree keeps local form switching until a manual edit',async({page})=>{
  await open(page,true);
  const original='我读书';
  const {root,nodes}=drawTree('[TP [NP [N′ [N 我]]] [T′ [T ∅] [VP [V′ [V 读] [NP [N′ [N 书]]]]]]]');
  let turns=0;
  await page.route('**/api/ai/tree',route=>{
    turns++;
    return send(route,{intent:'generate',language:'zh',original,preset:'xbar',diagram:{root,nodes}});
  });
  await button(page,'AI 助手').click();
  const ask=agent(page).locator('.writing-chat-compose textarea');
  await ask.fill('用 X-bar 另画一棵树，原句是“我读书”。');
  await ask.press('Enter');
  await expect(field(page)).toHaveValue(original);
  await switchTreeForm(page,'bare');
  await expect(board(page)).not.toContainText('T′');
  await switchTreeForm(page,'xbar');
  await expect(board(page)).toContainText('T′');
  await page.locator('.theory-trigger').click();
  await preset(page,'GB NP IP CP');
  await commitTheory(page);
  await expect(board(page)).toContainText('t₁');
  await switchTreeForm(page,'constituency');
  await expect(board(page)).not.toContainText('t₁');
  await expect.poll(async()=>(await tree(page)).analysis?.theory?.framework).toBe('traditional');
  await board(page).getByRole('treeitem',{name:'书',exact:true}).click();
  await page.locator('#tree-label').fill('报');
  await expect(board(page)).toContainText('报');
  await switchTreeForm(page,'bare');
  await expect(board(page)).toContainText('报');
  await expect(field(page)).toHaveValue(original);
  expect(turns).toBe(1);
});

test('switching the same Chinese adjectival predicate to BPS updates the board locally and keeps Enter safe',async({page,context})=>{
  await open(page,true);
  const original='他很帅';
  const {root,nodes}=drawTree('[TP [NP [N′ [N 他]]] [T′ [T ∅] [AP [AdvP [Adv′ [Adv 很]]] [A′ [A 帅]]]]]');
  const lexical={root:'A_2',nodes:[
    {id:'A_2',label:'帅',children:[1,'A_1']},{id:1,label:'他'},
    {id:'A_1',label:'帅',children:[2,3]},{id:2,label:'很'},{id:3,label:'帅'},
  ]};
  let turns=0;
  await page.route('**/api/ai/tree',async route=>{
    const turn=capture(route);
    ++turns;
    expect(route.request().postDataJSON().messages).toHaveLength(1);
    expect(turn).toMatchObject({input:original,sourceOnly:true,tree:{analysis:{language:'zh',original:''}}});
    expect(turn.tree.nodes).toHaveLength(1);
    if (turns===1) {
      expect(turn).toMatchObject({targetForm:'xbar'});
      return send(route,{intent:'generate',original,diagram:{root,nodes}});
    }
    expect(turn).toMatchObject({targetForm:'bare',configuration:{lexical:true,projection:'bare'}});
    if (turns===3) expect(turn).toMatchObject({repair:{code:'TREE_LINK',issue:expect.stringContaining('exactly one')}});
    return send(route,{intent:'generate',original,diagram:turns===2
      ? {...lexical,nodes:[...lexical.nodes,{id:4,label:'帅'}]} : lexical});
  });
  await field(page).fill(original);
  await switchTreeForm(page,'xbar');
  await field(page).press('Enter');
  await expect(board(page)).toContainText('T′');
  await expect.poll(async()=>(await tree(page)).analysis?.original).toBe(original);
  const before=await tree(page);
  await context.setOffline(true);
  await switchTreeForm(page,'bare');
  const check=async()=>{
    await expect(page.locator('.theory-trigger')).toContainText('BPS');
    await expect(board(page)).not.toContainText('′');
    await expect(board(page).getByRole('treeitem',{name:'帅',exact:true})).toHaveCount(2);
    await expect.poll(async()=>(await tree(page)).form).toBe('bare');
    const converted=await tree(page);
    expect(converted.analysis).toMatchObject({original,language:'zh',theory:{lexical:true}});
    expect(converted.nodes.every(n=>!n.children.length || n.children.length===2)).toBe(true);
  };
  await check();
  await button(page,'撤销').click();
  await expect.poll(()=>tree(page)).toEqual(before);
  await button(page,'重做').click();
  await check();
  expect(turns).toBe(1);
  await context.setOffline(false);
  await page.reload();
  await check();
  await switchTreeForm(page,'xbar');
  await expect(board(page)).toContainText('T′');
  await switchTreeForm(page,'bare');
  await check();
  expect(turns).toBe(1);
  await field(page).press('Enter');
  await expect.poll(()=>turns).toBe(3);
  await expect.poll(async()=>(await tree(page)).nodes.length).toBe(5);
  await expect(board(page).getByRole('treeitem',{name:'帅',exact:true})).toHaveCount(3);
  await expect(agent(page)).not.toContainText(languagePacks['zh-Hans'].structure.replyFormat);
  await expect(field(page)).toHaveValue(original);
});

for (const [form,choice,gap,landing] of [
  ['xbar','GB NP IP CP','t₁','NP₁'],
  ['bare','MP DP vP TP CP','⟨这本书⟩₁','DP₁'],
]) test('a Chinese assistant chain follows the selected '+choice+' through reload',async({page})=>{
  await open(page,true);
  const original='这本书我说他读过';
  const {root,nodes}=drawTree('[S [NP_i [Det 这本] [N 书]] [S [NP [N 我]] [VP [V 说] [S t_i [NP [N 他]] [VP [V 读过] t_i]]]]]');
  let turns=0;
  await page.route('**/api/ai/tree',route=>{
    turns++;
    expect(capture(route)).toMatchObject({input:original,tree:{analysis:{language:'zh'}}});
    return send(route,{intent:'generate',original,diagram:{root,nodes}});
  });
  await field(page).fill(original);
  await switchTreeForm(page,form);
  await page.locator('.theory-trigger').click();
  await preset(page,choice);
  await theoryPanel(page).getByRole('button',{name:'用于下次解析'}).click();
  await expect(theoryPanel(page)).not.toBeVisible();
  await field(page).press('Enter');
  await expect.poll(()=>turns).toBe(1);
  await expect.poll(async()=>(await tree(page)).analysis?.original).toBe(original);
  await page.locator('.tree-style-trigger').click();
  await page.getByRole('checkbox',{name:'移位箭头'}).check();
  const check=async()=>{
    await expect(board(page).getByRole('treeitem',{name:gap,exact:true})).toHaveCount(2);
    const hops=await board(page).evaluate((root,gap)=>{
      const nodes=[...root.querySelectorAll<HTMLElement>('[role=treeitem]')];
      const [higher,lower]=nodes.filter(n=>n.ariaLabel===gap).sort((a,b)=>a.offsetTop-b.offsetTop);
      const at=({x,y}:DOMPoint)=>{
        const n=nodes.find(el=>Math.abs(Math.max(el.offsetLeft-x,x-el.offsetLeft-el.offsetWidth,
          el.offsetTop-y,y-el.offsetTop-el.offsetHeight))<1);
        return n===higher?'middle':n===lower?'base':n?.ariaLabel;
      };
      return [...root.querySelectorAll<SVGPathElement>('.tree-movement-line')].map(line=>
        [at(line.getPointAtLength(0)),at(line.getPointAtLength(line.getTotalLength()))]);
    },gap);
    expect(hops).toEqual(expect.arrayContaining([['base','middle'],['middle',landing]]));
  };
  await check();
  await expect.poll(async()=>(await tree(page)).analysis?.display?.arrows).toBe(true);
  await page.reload();
  await check();
  expect(turns).toBe(1);
});

test('Enter keeps the thirteen new dictionaries local even with an AI provider configured',async({page})=>{
  const calls:string[]=[];
  await page.route('**/api/ai/**',route=>{calls.push(route.request().url());return route.abort()});
  await open(page,true);
  await chooseMode(page,'形态树');
  for(const [language,word,leaf] of [
    ['tl','lumiliban','⟨um⟩'],['sw','amefua','me-'],['zh','对接点','点'],['ja','会わない','会う'],
    ['ko','무너졌다','무너지다'],['hi','किताबों','किताब'],['ur','کتابوں','کتاب'],['ta','மரங்களில்','மரம்'],
    ['ar','كَتَبَ','ك·ت·ب'],['he','הספרים','ספר'],['fa','کتاب‌ها','-ها'],['th','เด็ก ๆ','ๆ'],['vi','máy bay','bay'],
  ]){
    await generate(page,word);
    const diagram=await tree(page);
    expect(diagram.analysis).toMatchObject({mode:'morphology',language,original:word,autoLanguage:true});
    expect(diagram.nodes.filter(n=>!n.children.length).map(n=>n.label)).toContain(leaf);
    expect(diagram.nodes.find(n=>n.id===diagram.root)?.morph?.form).toBe(word);
  }
  await page.reload();
  await expect(root(page)).toContainText('máy bay');
  expect((await tree(page)).analysis).toMatchObject({language:'vi',original:'máy bay'});
  expect(calls).toEqual([]);
});

test('Enter parses an unsupported word with morphology and rejects replies for another input',async({page})=>{
  await open(page,true);
  await chooseMode(page,'形态树');
  let count=0;
  await page.route('**/api/ai/tree',route=>{
    const turn=capture(route);
    expect(turn).toMatchObject({input:'αναγνώστες',tree:{analysis:{mode:'morphology',language:'el'}}});
    const original=++count===1 ? 'συγγραφείς' : 'αναγνώστες';
    return send(route,{intent:'generate',original,diagram:{root:'a',nodes:[
      {id:'a',label:original,morph:{form:original},children:['b','c']},
      {id:'b',label:original.slice(0,-2),children:[]},{id:'c',label:'-'+original.slice(-2),children:[]},
    ]}});
  });
  await generate(page,'αναγνώστες');
  await expect(board(page)).toContainText('-ες');
  expect(count).toBe(2);
  expect((await tree(page)).analysis).toMatchObject({language:'el',autoLanguage:true});
});

test('a blocked service worker leaves the tree editor usable when opening the assistant offline', async ({ page, context }) => {
  await open(page);
  const source = field(page);
  await source.fill('The birds sing.');
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'serviceWorker', {
      get() { throw new DOMException('Storage denied', 'SecurityError'); },
    });
  });
  await context.setOffline(true);
  await button(page, 'AI 助手').click();
  await expect(page.locator('.tree-page [role=alert]')).toContainText(languagePacks['zh-Hans'].structure.connectionError);
  await expect(source).toHaveValue('The birds sing.');
  await expect(source).toBeEditable();
  expect(await page.pageErrors()).toEqual([]);
});

test('Enter does not send offline and a changed input supersedes a pending analysis',async({page,context})=>{
  await open(page,true);
  let count=0;
  let release!:()=>void;
  const delayed=new Promise<void>(resolve=>release=resolve);
  await page.route('**/api/ai/tree',async route=>{
    count++;
    await delayed;
    await send(route,{intent:'generate',original:'读书',diagram:{root:'a',nodes:[{id:'a',label:'读书',children:[]}]}});
  });
  const source=field(page);
  await context.setOffline(true);
  await source.fill('读书');
  await source.press('Enter');
  await expect(page.locator('.tree-page [role=alert]')).toContainText(languagePacks['zh-Hans'].structure.connectionError);
  await expect(source).toBeFocused();
  await context.setOffline(false);
  await button(page,'AI 助手').click();
  await expect(agent(page).locator('textarea')).toBeVisible();
  expect(count).toBe(0);
  await context.setOffline(true);
  await source.press('Enter');
  await expect(agent(page)).toContainText(languagePacks['zh-Hans'].structure.connectionError);
  expect(count).toBe(0);
  await context.setOffline(false);
  await source.press('Enter');
  await expect.poll(()=>count).toBe(1);
  await source.fill('我喜欢语言学');
  release();
  await expect.poll(async()=>(await tree(page)).analysis?.original).toContain('my uncle');
  await expect(source).toHaveValue('我喜欢语言学');
  await expect(board(page)).toContainText('uncle');
  expect(count).toBe(1);
});

test('theory choices follow the current syntax view in both pickers',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await open(page);
  const panel=theoryPanel(page);
  const options=()=>panel.getByRole('option').evaluateAll(items=>items.map(n=>n.getAttribute('data-value')));
  for (const [form,presets] of [
    ['constituency',['basic','intro']],['xbar',['xbar','xbar-dp','xbar-full','gb']],['bare',['bare','minimalist']],
    ['ast',[]],['feature',[]],['dependency',[]],['ccg',[]],
  ] as const) {
    if (form!=='constituency') await switchTreeForm(page,form);
    await page.locator('.theory-trigger').click();
    await expect(panel).toHaveAccessibleName(presets.length ? '句法理论' : '句法树技能');
    const picker=panel.getByRole('button',{name:/^预设/});
    const reset=panel.getByRole('button',{name:'恢复默认',exact:true});
    await expect(panel.getByRole('button',{name:'设为默认'})).toHaveCount(0);
    if (presets.length) {
      await expect(picker).toHaveAttribute('data-value',presets[0]);
      await expect(reset).toHaveCount(0);
      await picker.click();
      await panel.locator('[role=option][data-value='+presets[1]+']').click();
      await expect(reset).toHaveAttribute('title','恢复默认');
      await expect(reset).toHaveText('');
      await expect(reset.locator('svg')).toBeVisible();
      await reset.click();
      await expect(reset).toHaveCount(0);
      await expect(picker).toBeFocused();
      await expect(picker).toHaveAttribute('data-value',presets[0]);
      await picker.click();
      expect(await options(),form).toEqual([...presets,'custom']);
      await checkCustomPresetRow(panel);
      await expect(panel.getByRole('listbox')).not.toContainText('·');
      await panel.getByRole('option',{name:'自定义',exact:true}).click();
      await expect(panel.getByText('高级设置',{exact:true}).locator('..')).toHaveAttribute('open','');
      const framework=panel.getByRole('button',{name:/^理论框架/});
      if (form==='xbar') {
        await framework.click();
        expect(await options()).toEqual(['xbar','gb']);
        await page.keyboard.press('Escape');
      } else await expect(framework).toHaveCount(0);
      await expect(panel.getByRole('button',{name:/^投射/})).toHaveCount(0);
    } else {
      await expect(picker).toHaveCount(0);
      await expect(reset).toHaveCount(0);
      await expect(panel.getByText('技能',{exact:true})).toBeVisible();
    }
    await page.keyboard.press('Escape');
    await expect(panel).not.toBeVisible();
  }
});

test('bare syntax lists the lexical default and restores it from Minimalist by selection or reset',async({page})=>{
  await open(page);
  await switchTreeForm(page,'bare');
  await generate(page,'Which book did Mary read?');
  const original=await tree(page);
  const panel=theoryPanel(page);
  const picker=panel.getByRole('button',{name:/^预设/});
  for (const reset of [false,true]) {
    await expect(page.locator('.theory-trigger')).toContainText('BPS');
    await page.locator('.theory-trigger').click();
    await expect(picker).toHaveAttribute('data-value','bare');
    await preset(page,'MP DP vP TP CP');
    await commitTheory(page);
    await expect.poll(async()=>(await tree(page)).analysis?.theory).toMatchObject({framework:'minimalist',littleV:true});
    await page.locator('.theory-trigger').click();
    await expect(picker).toHaveAttribute('data-value','minimalist');
    if (reset) {
      await panel.getByRole('button',{name:'恢复默认'}).click();
    } else await preset(page,'BPS');
    await expect(picker).toHaveAttribute('data-value','bare');
    await commitTheory(page);
    await expect.poll(async()=>(await tree(page)).nodes).toEqual(original.nodes);
  }
  await page.reload();
  await expect(page.locator('.theory-trigger')).toContainText('BPS');
  await expect(page.locator('.tree-form .setting-trigger')).toHaveAttribute('data-value','bare');
});

test('theory presets group projections and preserve the category of fronted phrases',async({page})=>{
  await open(page);
  await switchTreeForm(page,'xbar');
  await generate(page,'Which book did Mary read?');
  const panel = theoryPanel(page);
  await page.locator('.theory-trigger').click();
  await panel.getByRole('button',{name:/^预设/}).click();
  const projections = panel.getByRole('group',{name:'X-bar'});
  await expect(projections.getByRole('option',{selected:true})).toHaveText('NP TP (CP)');
  await expect(projections.getByRole('option')).toHaveCount(3);
  await expect(panel.getByRole('group',{name:'Government and Binding'}).getByRole('option')).toHaveText('GB NP IP CP');
  await projections.getByRole('option',{name:'NP TP (CP)',exact:true}).click();
  await commitTheory(page);
  await expect(board(page).getByRole('treeitem',{name:/^NP₁/u})).toHaveCount(1);
  await page.locator('.theory-trigger').click();
  await preset(page,'DP TP CP');
  await commitTheory(page);
  await expect(board(page).getByRole('treeitem',{name:/^DP₁/u})).toHaveCount(1);
  await expect(board(page).getByRole('treeitem',{name:/^WhP/u})).toHaveCount(0);
});

test('theory configuration converts, compares, restores and keeps presets separate from new trees',async({page},info)=>{
  const api: string[] = [];
  page.on('request',req => { if (/\/api\/(?:ai|writing)\//.test(req.url())) api.push(req.url()); });
  await open(page);
  await generate(page,'The girl loves sushi.');
  await switchTreeForm(page,'xbar');
  const initial = await tree(page);
  const panel = theoryPanel(page), trigger = page.locator('.theory-trigger');
  await trigger.focus();
  await trigger.press('Enter');
  await expect(panel).toBeVisible();
  await preset(page,'DP TP CP');
  await panel.getByText('对比',{exact:true}).click();
  await expect(panel.locator('pre').first()).toContainText('[TP [NP');
  await expect(panel.locator('pre').last()).toContainText('[D The] [NP');
  const drawings=panel.locator('.theory-graph');
  await expect(drawings).toHaveCount(2);
  await expect(drawings.last()).toBeInViewport({ratio:.98});
  expect(await drawings.evaluateAll(items=>items.every(n=>n.scrollWidth<=n.clientWidth+1))).toBe(true);
  expect(await tree(page)).toEqual(initial);
  await panel.screenshot({path:info.outputPath('compare.png')});
  await expect(panel.locator('.theory-compare button')).toHaveCount(2);
  await expect(panel.getByRole('button',{name:'复制应用前的文本'})).toBeVisible();
  await expect(panel.getByRole('button',{name:'复制应用后的文本'})).toBeVisible();
  await expect(panel.locator('.theory-compare section > b')).toHaveText(['应用前','应用后']);
  await commitTheory(page);
  await expect(trigger).toBeFocused();
  await expect.poll(async()=>(await tree(page)).analysis?.theory?.framework).toBe('xbar');
  const projected = await tree(page);
  expect(projected.nodes[0].label).toBe('CP');
  expect(projected.nodes.map(n=>n.label)).toContain('DP');
  await button(page,'撤销').click();
  await expect.poll(()=>tree(page)).toEqual(initial);
  await button(page,'重做').click();
  await expect.poll(()=>tree(page)).toEqual(projected);
  await page.reload();
  await expect(trigger).toContainText('DP');
  expect(await tree(page)).toEqual(projected);
  await trigger.click();
  await panel.getByText('高级设置',{exact:true}).click();
  await panel.getByRole('checkbox',{name:'vP',exact:true}).check();
  await panel.getByRole('checkbox',{name:'VP 内主语'}).check();
  await panel.getByRole('textbox',{name:'名称'}).fill('My syntax');
  await panel.getByRole('button',{name:'保存',exact:true}).click();
  await expect(panel.locator('.theory-presets .setting-trigger')).toContainText('My syntax');
  await expect(panel.getByRole('status')).toHaveCount(0);
  await expect(panel.getByRole('button',{name:'设为默认'})).toHaveCount(0);
  await commitTheory(page);
  await expect(trigger).toContainText('vP');
  await generate(page,'John opened the door.');
  await expect(trigger).not.toContainText('vP');
  await switchTreeForm(page,'constituency');
  await trigger.click();
  await panel.getByRole('button',{name:/^预设/}).click();
  await expect(panel.getByRole('option',{name:'My syntax'})).toHaveCount(0);
  await page.keyboard.press('Escape');
  await preset(page,'NP S');
  await commitTheory(page);
  await expect(trigger).toContainText('PSG');
  await page.reload();
  await expect(trigger).toContainText('PSG');
  await switchTreeForm(page,'xbar');
  await trigger.click();
  await panel.getByRole('button',{name:/^预设/}).click();
  const saved=panel.getByRole('group',{name:'我的预设'}).locator('.setting-choice');
  await expect(saved).toHaveText(['My syntax']);
  await checkCustomPresetRow(panel);
  await saved.click();
  await commitTheory(page);
  await expect(trigger).toContainText('vP');
  await trigger.click();
  await panel.getByText('显示',{exact:true}).click();
  await panel.getByRole('checkbox',{name:'X⁰',exact:true}).check();
  await panel.locator('.theory-body > .setting .setting-trigger').first().click();
  await panel.locator('[role=option][data-value=ja]').click();
  await panel.getByRole('button',{name:'恢复默认'}).click();
  await expect(panel.locator('.theory-presets .setting-trigger')).toHaveAttribute('data-value','xbar');
  await expect(panel.getByRole('checkbox',{name:'X⁰',exact:true})).toBeChecked();
  const language=panel.locator('.theory-body > .setting .setting-trigger').first();
  await expect(language).toHaveAttribute('data-value','ja');
  await language.click();
  await panel.locator('[role=option][data-value=en]').click();
  await commitTheory(page);
  await expect.poll(async()=>(await tree(page)).analysis?.theory).toMatchObject({framework:'xbar',dp:false,littleV:false,clause:'TP'});
  await trigger.click();
  await panel.locator('.theory-presets .setting-trigger').click();
  await expect(saved).toHaveText(['My syntax']);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await generate(page,'The door opened.');
  await expect(trigger).toContainText('X-bar');
  expect(api).toEqual([]);
});

test('movement arrow switch controls the downloaded graph, vector and raster files', async ({ page }) => {
  await page.goto(origin + '/library/trees');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await generate(page, '[S who₁ [VP [V saw] t₁]]');
  await page.locator('.tree-style-trigger').click();
  const toggle = page.getByRole('checkbox', { name: '移位箭头' });
  const original = (await tree(page)).nodes;
  for (const visible of [true, false]) {
    await toggle.setChecked(visible);
    const paths = board(page).locator('.tree-movement-line, .tree-movement-tip');
    await expect(paths).toHaveCount(visible ? 2 : 0);
    const svg = await download(page, 'SVG');
    expect(svg.match(/<path /g) ?? []).toHaveLength(visible ? 2 : 0);
    for (const d of await paths.evaluateAll(items => items.map(el => el.getAttribute('d')))) expect(svg).toContain(d);
    const json = JSON.parse(await download(page, 'JSON'));
    expect(json.analysis.display.arrows).toBe(visible);
    expect(json.nodes).toEqual(original);
    const pdf = (await downloadBytes(page, 'PDF')).toString('latin1');
    expect(pdf.includes('\nh\nf\n0 0 0 RG')).toBe(visible);
    for (const format of ['PNG', 'WebP', 'JPEG']) {
      const bytes = await downloadBytes(page, format);
      // The horizontal arrow segment runs through the otherwise blank bottom margin.
      const hasLine = await page.evaluate(async src => {
        const image = new Image();
        image.src = src;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = image.naturalWidth;
        canvas.height = 6;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(image, 0, 43 - image.naturalHeight);
        const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        let ink = 0;
        for (let i = 0; i < pixels.length; i += 4) if (pixels[i + 3] > 100 && pixels[i] < 235) ink++;
        return ink > canvas.width / 3;
      }, 'data:image/' + format.toLowerCase() + ';base64,' + bytes.toString('base64'));
      expect(hasLine, format).toBe(visible);
    }
  }
});

test('theory display hides copies without deleting links and a narrow dark panel supports morphology',async({page},info)=>{
  await page.setViewportSize({width:350,height:700});
  await page.emulateMedia({colorScheme:'dark'});
  await open(page);
  await generate(page,'What did Mary buy?');
  await switchTreeForm(page,'bare');
  const panel = theoryPanel(page), trigger = page.locator('.theory-trigger');
  await trigger.click();
  await preset(page,'MP DP vP TP CP');
  await panel.getByText('显示',{exact:true}).click();
  await panel.getByRole('checkbox',{name:'箭头'}).check();
  await commitTheory(page);
  await expect(board(page)).toContainText('⟨What⟩');
  await page.locator('.tree-style-trigger').click();
  await expect(page.getByRole('checkbox',{name:'移位箭头'})).toBeChecked();
  await expect(board(page).locator('.tree-arrow').first()).toBeAttached();
  const graph = await tree(page);
  await trigger.click();
  await panel.getByText('显示',{exact:true}).click();
  await panel.getByRole('checkbox',{name:'低位副本'}).uncheck();
  await panel.getByRole('checkbox',{name:'空成分'}).uncheck();
  await commitTheory(page);
  await expect(board(page)).not.toContainText('⟨What⟩');
  await expect(board(page).locator('.tree-movement-line')).toHaveCount(0);
  await expect(page.getByRole('checkbox',{name:'移位箭头'})).toHaveCount(0);
  expect((await tree(page)).nodes).toEqual(graph.nodes);
  await chooseMode(page,'形态树');
  await generate(page,'teachers');
  await trigger.click();
  await expect(panel).toHaveAccessibleName('形态理论');
  await panel.getByRole('button',{name:/^预设/}).click();
  await checkCustomPresetRow(panel);
  await panel.getByRole('option',{name:'Distributed Morphology',exact:true}).click();
  await panel.getByRole('button',{name:'恢复默认'}).click();
  await expect(panel.locator('.theory-presets .setting-trigger')).toHaveAttribute('data-value','traditional');
  await preset(page,'Distributed Morphology');
  await panel.getByText('技能',{exact:true}).click();
  await panel.getByRole('checkbox',{name:'Morphological Ambiguity'}).uncheck();
  await panel.getByRole('checkbox',{name:'自定义指引'}).check();
  await panel.getByRole('textbox',{name:'自定义指引'}).fill('Distinguish exponent and head');
  expect(await panel.evaluate(n=>n.scrollWidth-n.clientWidth)).toBeLessThanOrEqual(1);
  await panel.screenshot({path:info.outputPath('small.png')});
  await commitTheory(page);
  await expect(board(page)).toContainText('√TEACH');
  await page.reload();
  await expect(board(page)).toContainText('√TEACH');
  await trigger.click();
  await panel.getByText('技能',{exact:true}).click();
  await expect(panel.getByRole('checkbox',{name:'Morphological Ambiguity'})).not.toBeChecked();
  await expect(panel.getByRole('textbox',{name:'自定义指引'})).toHaveValue('Distinguish exponent and head');
  await page.keyboard.press('Escape');
  await expect(panel).not.toBeVisible();
  await expect(trigger).toBeFocused();
});

test('theory assistant accepts conversational decisions, rechecks revisions and defers status until commit',async({page})=>{
  const turns: {task:string;instruction:string;configuration:{dp?:boolean};pending?:{choice:number}[];tree:TreeDiagram;repair?:{code:string}}[]=[];
  const actions: unknown[] = [
    {intent:'compare',answer:'DP takes D as head. NP takes N.'},
    {intent:'review',answer:'Two possible labels.',items:['Nom','NP-local'].map(label=>({node:'n2',severity:'suspect',reason:label,edits:[{op:'set',id:'n2',label}]}))},
    {intent:'accept',choice:2},{intent:'undo'},{intent:'redo'},{intent:'undo'},
    {intent:'convert',theory:{dp:true},duration:'once'},
    {intent:'undo'},
    {intent:'edit',edits:[{op:'set',id:'bad',label:'NP'}]},
    {intent:'edit',edits:[{op:'set',id:'n2',label:'Nominal'},{op:'set',id:'n3',label:'Det'}]},
  ];
  await page.route('**/api/ai/tree',async route=>{
    const body=route.request().postDataJSON();
    expect(JSON.stringify(body.messages)).not.toContain(secret);
    const question=JSON.parse(body.messages.at(-1).content);
    turns.push(question);
    const reply = actions.shift();
    expect(reply).toBeTruthy();
    await send(route,reply);
  });
  await open(page,true);
  await generate(page,'The girl loves sushi.');
  await button(page,'AI 助手').click();
  const panel = agent(page), input = panel.locator('textarea');
  const sendPrompt = async(text:string)=>{
    const messages = panel.locator('.writing-chat-message[data-role=assistant]');
    const count=await messages.count();
    await input.fill(text);
    await expect(panel.getByRole('button',{name:'发送给服务商'})).toBeEnabled();
    await input.press('Enter');
    await expect(messages).toHaveCount(count+1);
    await expect(panel.getByRole('alert')).toHaveCount(0);
  };
  const original=await tree(page);
  await sendPrompt('这里用 DP 会有什么区别？');
  await sendPrompt('检查一下这棵树。');
  expect(await tree(page)).toEqual(original);
  await sendPrompt('第二种。');
  await expect(board(page)).toContainText('NP-local');
  expect(turns[2].pending?.map(p=>p.choice)).toEqual([1,2]);
  await sendPrompt('恢复之前的');
  await expect.poll(()=>tree(page)).toEqual(original);
  await sendPrompt('Actually put it back');
  await expect(board(page)).toContainText('NP-local');
  await sendPrompt('还是原版');
  await sendPrompt('这次用 DP 分析');
  await expect(board(page)).toContainText('DP');
  expect((await tree(page)).analysis?.preference).toBeUndefined();
  await sendPrompt('Undo that');
  await sendPrompt('这里的两个 labels 不太对，帮我处理一下');
  await expect(board(page)).toContainText('Nominal');
  await expect(board(page)).toContainText('Det');
  expect(turns.at(-1)?.repair?.code).toBe('TREE_REFERENCE');
  expect(turns.every(item=>item.task==='auto')).toBe(true);
  expect(turns.at(-1)?.configuration.dp).toBe(false);
  await expect(panel.getByRole('log')).not.toContainText('"intent"');
  expect(actions).toHaveLength(0);
});

test('theory assistant refuses a stale reply after the same tree is edited in a second tab',async({page,context})=>{
  const waiting:Route[]=[];
  await page.route('**/api/ai/tree',route=>{waiting.push(route);});
  await open(page,true);
  await generate(page,'The girl loves sushi.');
  await button(page,'AI 助手').click();
  const input=agent(page).locator('textarea');
  await input.fill('这里应该是 DP。');
  await expect(agent(page).getByRole('button',{name:'发送给服务商'})).toBeEnabled();
  await input.press('Enter');
  await expect.poll(()=>waiting.length).toBe(1);
  const peer=await context.newPage();
  await open(peer);
  await expect(field(peer)).toHaveValue('The girl loves sushi.');
  await peer.locator('#tree-label').fill('Peer-root');
  await expect.poll(async()=>(await tree(peer)).nodes[0].label).toBe('Peer-root');
  await send(waiting[0],{intent:'convert',preset:'xbar-full'});
  await expect(agent(page).getByRole('alert')).toContainText('树已更改');
  await expect(agent(page).getByRole('log')).not.toContainText('已应用');
  expect((await tree(page)).nodes[0].label).toBe('Peer-root');
  await page.reload();
  await expect(root(page)).toHaveText('Peer-root');
  expect(waiting).toHaveLength(1);
});

test('a new tree reading carries only the conversation shared with its reviewer',async({page})=>{
  const calls:string[]=[];
  await page.route('**/api/ai/tree',route=>{
    calls.push(JSON.stringify(route.request().postDataJSON().messages));
    if(calls.length===1)return send(route,'Earlier private reply');
    if(calls.length===2)return send(route,{intent:'review',answer:'Consider this alternative.',items:[
      {node:'n2',severity:'variant',reason:'Alternative convention',edits:[{op:'set',id:'n2',label:'Nominal phrase'}]},
    ]});
    if(calls.length===3)return send(route,{intent:'accept',choice:1});
    return send(route,'Explanation of the new label');
  });
  await open(page,true);
  await generate(page,'The girl loves sushi.');
  await button(page,'AI 助手').click();
  const panel=agent(page), input=panel.locator('textarea');
  const ask=async(text:string)=>{
    await input.fill(text);
    await expect(panel.getByRole('button',{name:'发送给服务商'})).toBeEnabled();
    await input.press('Enter');
  };
  await ask('Explain the original tree.');
  await expect(panel).toContainText('Earlier private reply');
  const picker=panel.locator('.writing-compose-options .setting-trigger');
  await picker.click();
  await panel.getByRole('option',{name:'main',exact:true}).click();
  await expect(picker).toHaveAccessibleName('选择模型: main');
  await ask('Compare the labels.');
  await expect(panel).toContainText('Alternative convention');
  await ask('采用第一种。');
  await expect(board(page)).toContainText('Nominal phrase');
  await ask('Why does this work?');
  await expect(panel).toContainText('Explanation of the new label');
  expect(calls[3]).toContain('Compare the labels.');
  expect(calls.slice(1).join(' ')).not.toContain('Earlier private reply');
});

test('theory assistant retains unchosen alternatives for comparison, including after refresh',async({page})=>{
  const prompts:string[]=[];
  await page.route('**/api/ai/tree',route=>{
    const input=JSON.parse(route.request().postDataJSON().messages.at(-1).content);
    prompts.push(input.instruction);
    if(prompts.length===1)return send(route,{intent:'review',answer:'Two possible conventions.',items:[
      {node:'n2',severity:'variant',reason:'First convention',edits:[{op:'set',id:'n2',label:'Noun phrase'}]},
      {node:'n2',severity:'variant',reason:'Second convention',edits:[{op:'set',id:'n2',label:'Nominal phrase'}]},
    ]});
    expect(input.pending).toHaveLength(2);
    return send(route,{intent:'accept',choice:2});
  });
  await open(page,true);
  await generate(page,'The girl loves sushi.');
  await button(page,'AI 助手').click();
  const input=agent(page).locator('textarea');
  await input.fill('Compare the two labels.');
  await expect(agent(page).getByRole('button',{name:'发送给服务商'})).toBeEnabled();
  await input.press('Enter');
  await expect(agent(page)).toContainText('First convention');
  await expect(board(page)).not.toContainText('Nominal phrase');
  await input.fill('你刚才说的第二种更好。');await input.press('Enter');
  await expect(board(page)).toContainText('Nominal phrase');
  await expect(page.locator('.structure-candidate')).toContainText('Second convention');
  await expect.poll(async()=>(await tree(page)).analysis?.reading).toBe('Second convention');
  await page.reload();
  await expect(page.locator('.structure-candidate')).toContainText('Second convention');
  await chooseWork(page,'First convention');
  await expect(board(page)).toContainText('Noun phrase');
  await chooseWork(page,'Second convention');
  await expect(board(page)).toContainText('Nominal phrase');
  expect(prompts).toEqual(['Compare the two labels.','你刚才说的第二种更好。']);
});

test('theory assistant separates a one-off projection from session and tree preferences',async({page})=>{
  const requested:{configuration:{dp:boolean};generationDefault?:{dp:boolean}}[]=[];
  const actions=[
    {intent:'convert',theory:{dp:true},duration:'once'},
    {intent:'answer',answer:'A D head is visible here.'},
    {intent:'convert',preset:'xbar-dp',duration:'session'},
    {intent:'answer',answer:'The selected framework is X-bar.'},
    {intent:'convert',preset:'basic',duration:'tree'},
  ];
  await page.route('**/api/ai/tree',route=>{
    requested.push(JSON.parse(route.request().postDataJSON().messages.at(-1).content));
    return send(route,actions.shift());
  });
  await open(page,true);
  await generate(page,'The girl loves sushi.');
  await button(page,'AI 助手').click();
  const input=agent(page).locator('textarea');
  for(const text of ['这次用 DP','为什么这里是 DP？','接下来都用 X-bar 和 DP','What are we using?','这棵树就用最基础的分析']) {
    const responses=agent(page).locator('.writing-chat-message[data-role=assistant]');
    const count=await responses.count();
    await input.fill(text);
    await expect(agent(page).getByRole('button',{name:'发送给服务商'})).toBeEnabled();
    await input.press('Enter');
    await expect(responses).toHaveCount(count+1);
  }
  expect(requested[1].configuration.dp).toBe(true);
  expect(requested[1].generationDefault?.dp).toBe(false);
  expect(requested[3].configuration.dp).toBe(true);
  expect(requested[3].generationDefault).toBeUndefined();
  await expect.poll(async()=>(await tree(page)).analysis?.preference?.framework).toBe('traditional');
  await page.reload();
  await expect(page.locator('.theory-trigger')).toContainText('PSG');
  expect(actions).toHaveLength(0);
});

async function checkSaveRow(panel:Locator) {
  const row=panel.locator('.theory-save');
  await expect(row.locator('button')).toHaveCSS('white-space','nowrap');
  await expect(row.locator('textarea')).toHaveCSS('resize','none');
  expect(await row.evaluate(el=>{
    const button=el.querySelector('button')!;
    const range=document.createRange();
    range.selectNodeContents(button);
    const field=el.querySelector('.backup-export-field')!.getBoundingClientRect();
    const input=el.querySelector('textarea')!;
    const style=getComputedStyle(input);
    const center=input.getBoundingClientRect().top+parseFloat(style.paddingTop)+parseFloat(style.lineHeight)/2-input.scrollTop;
    const box=button.getBoundingClientRect();
    return el.scrollWidth<=el.clientWidth+1 && button.scrollWidth<=button.clientWidth+1 &&
      field.width>60 && Math.abs(field.height-box.height)<=1 && Math.abs(field.top-box.top)<=1 &&
      Math.abs(center-(box.top+box.height/2))<=1 &&
      new Set([...range.getClientRects()].map(rect=>Math.round(rect.top))).size===1;
  })).toBe(true);
}

async function checkGuidance(field:Locator) {
  await expect(field).toHaveCSS('resize','none');
  expect(await field.evaluate(el=>{
    const divider=el.closest('details')!.nextElementSibling!;
    return divider.getBoundingClientRect().top-el.getBoundingClientRect().bottom;
  })).toBeGreaterThanOrEqual(12);
}

test('theory text controls follow the existing tree fields and keep Save on one line',async({page},info)=>{
  await page.setViewportSize({width:1512,height:748});
  await page.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});
  await open(page);
  const appearance=async(field:Locator)=>{
    await field.click();
    await expect(field).toBeFocused();
    return field.evaluate(async el=>{
      const parent=el.parentElement!;
      await Promise.allSettled(parent.getAnimations({subtree:true}).map(animation=>animation.finished));
      const style=getComputedStyle(el);
      return {border:style.borderWidth,shadow:style.boxShadow,outline:style.outlineStyle,background:style.backgroundColor,
        surface:getComputedStyle(parent).backgroundColor,radius:style.borderRadius,paddingInline:style.paddingInline};
    });
  };
  const node=await appearance(page.locator('#tree-label'));
  await page.locator('.tree-save-actions').getByText('保存',{exact:true}).click();
  const filename=await appearance(page.locator('#tree-export-name'));
  // The wrapper paints the rounded surface. An inner radius clips the caret at column zero.
  expect(filename).toMatchObject({radius:'0px',background:'rgba(0, 0, 0, 0)'});
  await page.keyboard.press('Escape');
  await expect(page.locator('.backup-export-dialog')).toHaveCount(0);
  for (const mode of ['句法树','形态树']) {
    await chooseMode(page,mode);
    await page.locator('.theory-trigger').click();
    const panel=theoryPanel(page);
    await panel.getByText('高级设置',{exact:true}).click();
    const name=panel.getByRole('textbox',{name:'名称',exact:true});
    expect(await appearance(name)).toEqual(filename);
    await checkSaveRow(panel);
    await panel.locator('.theory-save').screenshot({path:info.outputPath(mode+'-name.png')});
    await name.blur();
    await panel.locator('.backup-export-field').click({position:{x:5,y:5}});
    await expect(name).toBeFocused();
    await name.fill('我的预设');
    await name.dispatchEvent('keydown',{key:'Enter',isComposing:true});
    await expect(name).toHaveValue('我的预设');
    await name.press('Tab');
    await expect(panel.locator('.theory-save button')).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(name).toBeFocused();
    await name.press('Enter');
    await expect(panel.locator('.theory-presets .setting-trigger')).toContainText('我的预设');
    await expect(name).toHaveValue('');
    await checkSaveRow(panel);
    await panel.getByText(languagePacks['zh-Hans'].structure.skills,{exact:true}).click();
    const custom=languagePacks['zh-Hans'].structure.custom;
    await panel.getByRole('checkbox',{name:custom}).check();
    const guidance=panel.getByRole('textbox',{name:custom});
    expect(await appearance(guidance)).toEqual(node);
    await checkGuidance(guidance);
    const initialHeight=await guidance.evaluate(el=>el.clientHeight);
    await guidance.fill('详细指引\n'.repeat(40));
    await guidance.press('ControlOrMeta+End');
    expect(await guidance.evaluate(el=>el.scrollHeight>el.clientHeight && el.scrollTop>0)).toBe(true);
    expect(await guidance.evaluate(el=>el.clientHeight)).toBe(initialHeight);
    await checkGuidance(guidance);
    await guidance.fill('一条指引\n第二条指引');
    await expect(guidance).toHaveValue('一条指引\n第二条指引');
    await guidance.screenshot({path:info.outputPath(mode+'-guidance.png')});
    await page.keyboard.press('Escape');
    await expect(panel).not.toBeVisible();
  }
});

test('theory sections resize the centered dialog smoothly even when the body needs scrolling',async({page})=>{
  await page.setViewportSize({width:773,height:776});
  await page.emulateMedia({reducedMotion:'no-preference',colorScheme:'dark'});
  await open(page);
  await page.locator('.theory-trigger').click();
  const panel=theoryPanel(page);
  await panel.evaluate(async el=>{await Promise.allSettled(el.getAnimations().map(a=>a.finished));});
  const measurements=await panel.evaluate(dialog=>{
    const sections=[...dialog.querySelectorAll<HTMLDetailsElement>('.theory-body > details')];
    const height=()=>dialog.getBoundingClientRect().height;
    const sample=(section:HTMLDetailsElement,fraction:number)=>{
      for(const el of [dialog,section]) for(const animation of el.getAnimations()){
        animation.pause();
        animation.currentTime=Number(animation.effect!.getTiming().duration)*fraction;
      }
      return height();
    };
    return sections.map(section=>{
      const toggle=()=>section.querySelector('summary')!.click();
      const closed=height();
      toggle();
      const early=sample(section,.25), mid=sample(section,.5), late=sample(section,.75);
      const overflow=section.parentElement!.scrollHeight>section.parentElement!.clientHeight;
      toggle();
      const reversed=height(), closing=sample(section,.25);
      for(const el of [dialog,section]) for(const animation of el.getAnimations()) animation.finish();
      return {closed,early,mid,late,overflow,reversed,closing};
    });
  });
  expect(measurements).toHaveLength(3);
  expect(measurements[0].overflow).toBe(true);
  for(const {closed,early,mid,late,reversed,closing} of measurements){
    expect(early).toBeGreaterThan(closed);
    expect(mid).toBeGreaterThan(early);
    expect(late).toBeGreaterThan(mid);
    expect(Math.abs(reversed-late)).toBeLessThan(1);
    expect(closing).toBeLessThan(reversed);
    expect(closing).toBeGreaterThan(closed);
  }
  await page.emulateMedia({reducedMotion:'reduce'});
  const advanced=panel.getByText('高级设置',{exact:true});
  await advanced.press('Enter');
  await expect(panel.getByRole('checkbox',{name:'DP',exact:true})).toBeVisible();
  expect(await panel.evaluate(el=>el.getAnimations({subtree:true}).length)).toBe(0);
  await advanced.press('Space');
  await expect(advanced).toBeFocused();
  await expect.poll(()=>panel.evaluate(el=>el.getBoundingClientRect().height)).toBe(measurements[0].closed);
});

test('reopening advanced settings uses the final height of a collapsing subsection',async({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await open(page);
  await page.locator('.theory-trigger').click();
  const panel=theoryPanel(page);
  const heights=await panel.evaluate(async dialog=>{
    const outer=dialog.querySelector<HTMLDetailsElement>('.theory-body > details')!;
    const inner=outer.querySelector('details')!;
    const toggle=(item:HTMLDetailsElement)=>item.querySelector('summary')!.click();
    const settle=async()=>{
      for(const motion of dialog.getAnimations({subtree:true}))motion.finish();
      const end=outer.getBoundingClientRect().height;
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      return {end,rest:outer.getBoundingClientRect().height};
    };
    await settle();
    toggle(outer);
    const initial=await settle();
    toggle(inner);
    const expanded=await settle();
    toggle(inner);
    toggle(outer);
    toggle(outer);
    return {initial,expanded,reopened:await settle()};
  });
  expect(heights.expanded.rest).toBeGreaterThan(heights.initial.rest);
  expect(heights.reopened.end).toBeCloseTo(heights.initial.rest,0);
  expect(heights.reopened.rest).toBeCloseTo(heights.reopened.end,0);
});

test('theory comparison resizes with the preview, can reverse and respects reduced motion',async({page})=>{
  await page.setViewportSize({width:1512,height:748});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await open(page);
  await page.locator('.theory-trigger').click();
  const panel=theoryPanel(page), toggle=panel.getByRole('button',{name:'对比',exact:true});
  const small=await panel.evaluate(el=>el.clientWidth);
  const mid=await toggle.evaluate(async el=>{
    if (!(el instanceof HTMLButtonElement)) throw Error('Missing comparison control');
    const dialog=el.closest('dialog')!;
    const grid=dialog.querySelector<HTMLElement>('.disclosure-panel')!;
    el.click();
    await new Promise(requestAnimationFrame);
    const active=dialog.getAnimations({subtree:true}).filter(a=>
      a instanceof CSSTransition && a.effect instanceof KeyframeEffect && (a.effect.target===dialog || a.effect.target===grid));
    for(const animation of active) {
      animation.pause();
      animation.currentTime=Number(animation.effect!.getTiming().duration)/2;
    }
    const sample={width:dialog.clientWidth,height:grid.clientHeight,opacity:Number(getComputedStyle(grid).opacity)};
    el.click();
    await new Promise(requestAnimationFrame);
    return {...sample,retained:!!grid.querySelector('svg'),inert:grid.inert};
  });
  expect(mid.width).toBeGreaterThan(small);
  expect(mid.height).toBeGreaterThan(0);
  expect(mid.opacity).toBeGreaterThan(0);
  expect(mid.opacity).toBeLessThan(1);
  expect(mid.retained && mid.inert).toBe(true);
  await expect(panel.locator('.theory-compare')).toHaveCount(0);
  await expect.poll(()=>panel.evaluate(el=>el.clientWidth)).toBe(small);
  await page.emulateMedia({reducedMotion:'reduce'});
  await toggle.click();
  expect(await panel.evaluate(el=>el.clientWidth)).toBeGreaterThan(mid.width);
  expect(await panel.evaluate(el=>el.getAnimations({subtree:true}).length)).toBe(0);
  await toggle.press('Space');
  await expect(toggle).toHaveAttribute('aria-expanded','false');
  await expect(toggle).toBeFocused();
  await expect(panel.locator('.theory-compare')).toHaveCount(0);
});

test('each comparison copies the complete bracketed text and keeps its icon in the top right',async({page})=>{
  await page.addInitScript(()=>{
    let copied='';
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
      writeText:async (text:string)=>{copied=text;},readText:async()=>copied,
    }});
  });
  await page.setViewportSize({width:390,height:760});
  await open(page);
  await generate(page,"Tom's book reads good");
  await switchTreeForm(page,'xbar');
  const original=await tree(page);
  await page.locator('.theory-trigger').click();
  const panel=theoryPanel(page);
  await preset(page,'DP TP (CP)');
  await panel.getByText('对比',{exact:true}).click();
  const fields=panel.locator('.theory-compare .mcp-endpoint-field');
  await expect(fields).toHaveCount(2);
  await panel.locator('#theory-previews').evaluate(async el=>{await Promise.allSettled(el.getAnimations().map(a=>a.finished));});
  const texts=await fields.locator('pre').allTextContents();
  expect(texts[0]).not.toEqual(texts[1]);
  for (const [i,title] of ['应用前','应用后'].entries()) {
    const copy=fields.nth(i).getByRole('button',{name:'复制'+title+'的文本'});
    await expect(copy).toBeVisible();
    if (i===0) await copy.click();
    else await copy.press('Enter');
    expect(await page.evaluate(()=>navigator.clipboard.readText())).toBe(texts[i]);
    await expect(copy).toHaveAttribute('data-copied','true');
  }
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{
    writeText:async()=>{throw Error('Denied');},
  }}));
  await fields.last().getByRole('button').click();
  await expect(panel.getByRole('status').filter({hasText:'无法复制'})).toBeVisible();
  expect(await page.evaluate(()=>window.getSelection()?.toString())).toBe(texts[1]);
  expect(await tree(page)).toEqual(original);
});

test('theory panel works by touch across languages and both colour schemes at phone width',async({browser},info)=>{
  test.setTimeout(185000);
  for(const [locale,pack] of Object.entries(languagePacks)){
    const page=await browser.newPage({locale,viewport:{width:360,height:720},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
    try {
      await open(page);
      const trigger=page.locator('.theory-trigger'),panel=theoryPanel(page);
      await switchTreeForm(page,'bare');
      await trigger.tap();
      await expect(panel).toHaveAccessibleName(pack.structure.syntaxTheory);
      await expect(panel.locator('.theory-body > .setting .setting-trigger').first()).toContainText(pack.structure.automatic);
      const presetPicker=panel.locator('.setting-trigger[data-value=bare]');
      await expect(presetPicker).toHaveText(/BPS$/u);
      await presetPicker.tap();
      await expect(panel.getByRole('option')).toHaveText(['BPS','MP DP vP TP CP',pack.writing.wordCustom.replace(/…$/u,'')]);
      await checkCustomPresetRow(panel);
      const label=panel.locator('[role=option][data-value=minimalist] bdi');
      expect(await label.evaluate(el=>parseFloat(getComputedStyle(el).wordSpacing))).toBeGreaterThan(0);
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
      await expect(panel).not.toBeVisible();
      await switchTreeForm(page,'constituency');
      await trigger.tap();
      await expect(panel).toBeVisible();
      await panel.getByText(pack.structure.advanced,{exact:true}).tap();
      await expect(panel.getByRole('checkbox',{name:pack.structure.vpSubject,exact:true})).toBeVisible();
      await panel.getByRole('checkbox',{name:'DP',exact:true}).check();
      await expect(panel.getByRole('checkbox',{name:'∅D'})).toBeEnabled();
      await panel.getByText(pack.structure.direction,{exact:true}).tap();
      const name=panel.getByRole('textbox',{name:pack.writing.extensionName,exact:true});
      for(const colorScheme of ['light','dark'] as const) {
        await page.emulateMedia({colorScheme});
        await name.tap();
        await expect(name).toBeFocused();
        await expect(name).toHaveCSS('outline-style','none');
        await expect(name).toHaveCSS('border-width','0px');
        await expect(name).toHaveCSS('box-shadow','none');
        await checkSaveRow(panel);
        await name.fill(colorScheme==='light' ? 'Course' : '');
        const width=await panel.evaluate(el=>Math.max(...[el,...el.querySelectorAll('.theory-body, .setting, .theory-grid, .theory-actions')].map(n=>n.scrollWidth-n.clientWidth)));
        expect(width,locale).toBeLessThanOrEqual(1);
        expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),locale).toBeLessThanOrEqual(1);
      }
      await panel.getByText(pack.structure.skills,{exact:true}).tap();
      await panel.getByRole('checkbox',{name:pack.structure.custom}).check();
      const guidance=panel.getByRole('textbox',{name:pack.structure.custom});
      await guidance.tap();
      await expect(guidance).toBeFocused();
      await expect(guidance).toHaveCSS('outline-style','none');
      await expect(guidance).toHaveCSS('border-width','0px');
      await expect(guidance).toHaveCSS('box-shadow','none');
      await checkGuidance(guidance);
      await panel.getByText(pack.structure.skills,{exact:true}).tap();
      await panel.getByText(pack.structure.compare,{exact:true}).tap();
      await expect(panel.locator('.theory-graph svg')).toHaveCount(2);
      await expect(panel.locator('.theory-compare button')).toHaveCount(2);
      const copies=panel.locator('.theory-compare .mcp-copy-button');
      await expect(copies).toHaveCount(2);
      expect(await copies.evaluateAll(buttons=>buttons.every(button=>{
        const box=button.getBoundingClientRect(), parent=button.parentElement!.getBoundingClientRect();
        const text=button.previousElementSibling!;
        text.scrollTop=text.scrollHeight;
        const after=button.getBoundingClientRect();
        return box.width>=44 && box.height>=44 && Math.abs(box.top-parent.top-2)<1 &&
          Math.abs(parent.right-box.right-4)<1 && box.top===after.top && box.left===after.left && text.getBoundingClientRect().right<box.left;
      })),locale).toBe(true);
      expect(await panel.locator('.theory-graph').evaluateAll(items=>items.every(n=>n.scrollWidth<=n.clientWidth+1)),locale).toBe(true);
      await expect(panel.getByRole('button',{name:pack.structure.apply})).toBeInViewport();
      if(['ar','de','zh-Hans'].includes(locale))await panel.screenshot({path:info.outputPath(locale+'-comparison.png')});
      await page.keyboard.press('Escape');
      await expect(trigger).toBeFocused();
    } finally {await page.close();}
  }
});

for (const form of ['xbar','bare']) test('theory conversion from the existing '+form+' editor keeps words, undo and restored graph',async({page})=>{
  await open(page);
  await page.locator('.tree-form .setting-trigger').click();
  await page.locator('.tree-form [role=option][data-value='+form+']').click();
  await expect(page.locator('.tree-form .setting-trigger')).toHaveAttribute('data-value',form);
  await generate(page,"John's new book is expensive.");
  const previous=await tree(page);
  expect(previous.basis?.nodes.length).toBeGreaterThan(1);
  await page.locator('.theory-trigger').click();
  await preset(page,form==='bare' ? 'MP DP vP TP CP' : 'DP TP CP');
  await commitTheory(page);
  await expect(page.locator('.tree-form .setting-trigger')).toHaveAttribute('data-value',form);
  await expect.poll(async()=>(await tree(page)).analysis?.theory).toMatchObject(form==='bare'
    ? {framework:'minimalist',projection:'bare'} : {framework:'xbar',projection:'full'});
  const next=await tree(page);
  expect(next.nodes.some(n=>n.label==='D′')).toBe(form==='xbar');
  expect(next.nodes.map(n=>n.label)).toEqual(expect.arrayContaining(['DP','NP','CP','TP','John','book','expensive']));
  await button(page,'撤销').click();
  await expect.poll(()=>tree(page)).toEqual(previous);
  await button(page,'重做').click();
  await expect.poll(()=>tree(page)).toEqual(next);
  await page.reload();
  await expect(board(page)).toContainText('expensive');
  await expect(page.locator('.tree-form .setting-trigger')).toHaveAttribute('data-value',form);
  expect(await tree(page)).toEqual(next);
});

test('a model can supply a new head-final diagram with its own language and undo it',async({page})=>{
  const diagram={root:'s',nodes:[
    {id:'s',label:'S',children:['np','vp']},{id:'np',label:'NP',children:['n']},
    {id:'n',label:'N',children:['a']},{id:'a',label:'私',children:[]},
    {id:'vp',label:'VP',children:['obj','v']},{id:'obj',label:'NP',children:['n2']},
    {id:'n2',label:'N',children:['b']},{id:'b',label:'本',children:[]},
    {id:'v',label:'V',children:['c']},{id:'c',label:'読む',children:[]},
  ]};
  let count=0;
  await page.route('**/api/ai/tree',async route=>{
    const context=JSON.parse(route.request().postDataJSON().messages.at(-1).content);
    expect(context.task).toBe('auto');
    if (++count===1) return send(route,{intent:'generate',original:'私 本 読む',language:'ja',preset:'xbar',diagram});
    expect(context.tree.analysis.language).toBe('ja');
    expect(context.tree).not.toHaveProperty('basis');
    return send(route,{intent:'undo'});
  });
  await open(page,true);
  await generate(page,'The girl loves sushi.');
  const original=await tree(page);
  await button(page,'AI 助手').click();
  const input=agent(page).locator('textarea');
  const ask=async(text:string)=>{
    await input.fill(text);
    await expect(agent(page).getByRole('button',{name:'发送给服务商'})).toBeEnabled();
    await input.press('Enter');
  };
  await ask('另外画这个日语简例，按 X-bar 分析 “私 本 読む”。');
  await expect(field(page)).toHaveValue('私 本 読む');
  await expect.poll(async()=>(await tree(page)).analysis?.language).toBe('ja');
  const result=await tree(page);
  const projection=result.nodes.find(n=>n.label==='V′');
  expect(projection?.children).toEqual(['obj','v']);
  expect(result.nodes.some(n=>['past','pres'].includes(n.label))).toBe(false);
  await ask('Back to the previous one.');
  await expect.poll(()=>tree(page)).toEqual(original);
  await expect(field(page)).toHaveValue('The girl loves sushi.');
  expect(count).toBe(2);
});

test('opening the assistant preserves focus when typing resumes in the tree source',async({page})=>{
  await open(page,true);
  await button(page,'AI 助手').evaluate((trigger: HTMLButtonElement) => {
    // Move focus before the saved model settings finish loading.
    trigger.focus();
    trigger.click();
    document.querySelector<HTMLTextAreaElement>('#tree-source')!.focus();
  });
  const composer=agent(page).locator('.writing-chat-compose textarea');
  await expect(composer).toBeVisible();
  await expect(field(page)).toBeFocused();
  const sentence='The boy saw the man with a telescope.';
  await field(page).selectText();
  await page.keyboard.insertText(sentence);
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await tree(page)).analysis?.original).toBe(sentence);
  await expect(composer).toHaveValue('');
});

test('all tree skills send without extra text, including ambiguity by its local name',async({page})=>{
  test.setTimeout(60000);
  const requests:{pack:string;task:string;instruction:string;skillOnly:boolean;skills:{name:string}[]}[]=[];
  await page.route('**/api/ai/tree',route=>{
    const {messages}=route.request().postDataJSON();
    expect(JSON.stringify(messages)).not.toContain(secret);
    requests.push(JSON.parse(messages.at(-1).content));
    return send(route,{intent:'answer',answer:'Analysis '+requests.length});
  });
  await open(page,true);
  await button(page,'AI 助手').click();
  const panel=agent(page), input=panel.locator('.writing-chat-compose textarea');
  const submit=panel.getByRole('button',{ name:'发送给服务商' });
  for (const [mode,title,source] of [['syntax','句法树','The boy saw the man with a telescope.'],['morphology','形态树','unlockable']]) {
    await chooseMode(page,title);
    await generate(page,source);
    const before=await tree(page);
    const tasks=['ambiguity','explain','review','fix','parse',mode==='syntax'?'tests':'formation'];
    for (const [i,task] of tasks.entries()) {
      const count=requests.length;
      const id=task+'-'+mode;
      await input.fill(i===0?'/歧义分析':'/'+id);
      await expect(panel.getByRole('option')).toHaveCount(1);
      const label=await panel.getByRole('option').locator('span').innerText();
      expect(label).toMatch(/^[A-Za-z ]+$/);
      if(i===0) expect(label).toBe(mode==='syntax'?'Structural Ambiguity':'Morphological Ambiguity');
      await input.press('Enter');
      await expect(panel.locator('.writing-selected-skills span')).toHaveText(label);
      await expect(input).toHaveValue('');
      await expect(input).not.toHaveAttribute('required');
      await expect(submit).toBeEnabled();
      expect(requests).toHaveLength(count);
      if (i%2) await input.press('Enter'); else await submit.click();
      await expect(panel.locator('[data-role=assistant]').last()).toHaveText('Analysis '+(count+1));
      await expect(panel.locator('[data-role=user]').last()).toHaveText(label);
      await expect(panel.locator('.writing-selected-skills')).toHaveCount(0);
      await expect(submit).toBeDisabled();
      expect(requests).toHaveLength(count+1);
      const data=requests[count];
      expect(data).toMatchObject({pack:mode,skillOnly:true,task:task==='fix'?'fix':['explain','tests'].includes(task)?'ask':'review'});
      expect(data.instruction).toMatch(/[A-Za-z]/);
      expect(data.skills.map(item=>item.name)).toEqual([id,'framework-'+mode,'notation-'+mode]);
    }
    expect(await tree(page)).toEqual(before);
    await button(page,'清空').click();
    await input.fill('/歧义分析');
    await input.press('Enter');
    await expect(panel.locator('.writing-selected-skills')).toBeVisible();
    await expect(submit).toBeDisabled();
    await panel.locator('.writing-selected-skills button').click();
  }
  expect(requests).toHaveLength(12);
});

test('a parsing skill alone uses the supplied source and rejects unrelated output before drawing',async({page})=>{
  await open(page,true);
  await button(page,'清空').click();
  await field(page).fill('Rain');
  const turns:{task:string;input:string;skillOnly:boolean;repair?:{code:string}}[]=[];
  await page.route('**/api/ai/tree',route=>{
    turns.push(JSON.parse(route.request().postDataJSON().messages.at(-1).content));
    const original=turns.length===1?'Snow':'Rain';
    return send(route,{intent:'generate',original,diagram:{root:'a',nodes:[
      {id:'a',label:'NP',children:['b']},{id:'b',label:'N',children:['c']},{id:'c',label:original,children:[]},
    ]}});
  });
  await button(page,'AI 助手').click();
  const panel=agent(page), input=panel.locator('.writing-chat-compose textarea');
  await panel.locator('.writing-skill-picker').click();
  await panel.getByText('Syntax Parsing',{exact:true}).click();
  await expect(input).toHaveValue('');
  await expect(panel.getByRole('button',{name:'发送给服务商'})).toBeEnabled();
  await input.press('Enter');
  await expect(board(page)).toContainText('Rain');
  await expect(field(page)).toHaveValue('Rain');
  await expect.poll(async()=>(await tree(page)).analysis?.original).toBe('Rain');
  expect(turns).toHaveLength(2);
  expect(turns[0]).toMatchObject({task:'auto',input:'Rain',skillOnly:true});
  expect(turns[1]).toMatchObject({input:'Rain',repair:{code:'TREE_YIELD'}});
  await button(page,'撤销').click();
  await expect(board(page)).not.toContainText('Rain');
  await expect(field(page)).toHaveValue('Rain');
});

test('assistant review and repair follow the displayed GB tree while a different source and form are pending',async({page})=>{
  await open(page,true);
  await generate(page,'I think he hates Bill.');
  await switchTreeForm(page,'xbar');
  await page.locator('.theory-trigger').click();
  await preset(page,'GB NP IP CP');
  await commitTheory(page);
  await expect.poll(async()=>(await tree(page)).analysis?.theory?.framework).toBe('gb');
  const before=await tree(page);
  const clause=before.nodes.find(n=>n.label==='IP')!;
  const wrong={op:'set',id:clause.id,label:'TP'};
  const correct={op:'set',id:clause.id,role:'matrix'};
  const requests:string[]=[];
  await page.route('**/api/ai/tree',route=>{
    const snapshot=capture(route);
    requests.push(snapshot.task);
    expect(snapshot).toMatchObject({targetForm:'xbar',currentBoard:{form:'xbar',language:'en',
      configuration:{framework:'gb',clause:'IP',cp:'root'}}});
    expect(snapshot).not.toHaveProperty('pendingAnalysis');
    expect(snapshot).not.toHaveProperty('input');
    if (requests.length===1) return send(route,{intent:'review',answer:'Check the clause.',items:[
      {node:clause.id,severity:'error',reason:'Replace IP.',edits:[wrong]},
      {node:clause.id,severity:'suspect',reason:'Identify the matrix clause.',edits:[correct]},
    ]});
    if (requests.length===2) return send(route,{intent:'edit',edits:[wrong]});
    expect(snapshot).toMatchObject({repair:{code:'TREE_RULE',issue:expect.stringContaining('IP')}});
    return send(route,{intent:'edit',edits:[correct]});
  });
  await field(page).fill('我读书。');
  await switchTreeForm(page,'bare');
  await page.locator('.theory-trigger').click();
  await preset(page,'MP DP vP TP CP');
  await theoryPanel(page).getByRole('button',{name:'用于下次解析'}).click();
  await expect(theoryPanel(page)).not.toBeVisible();
  await button(page,'AI 助手').click();
  await runSkill(page,'AI 审查');
  const items=agent(page).locator('.structure-issue');
  await expect(items).toHaveCount(2);
  await expect(items.first()).toContainText(languagePacks['zh-Hans'].structure.analysisMismatch);
  await expect(items.first().locator('.structure-accept')).toHaveCount(0);
  await expect(items.last().locator('.structure-accept')).toBeEnabled();
  expect(await tree(page)).toEqual(before);
  await runSkill(page,'AI 修正');
  await expect.poll(async()=>(await tree(page)).nodes.find(n=>n.id===clause.id)?.role).toBe('matrix');
  expect(requests).toEqual(['review','fix','fix']);
  expect((await tree(page)).nodes).toEqual(before.nodes.map(n=>n.id===clause.id ? {...n,role:'matrix'} : n));
  await expect(field(page)).toHaveValue('我读书。');
  await expect(page.locator('.tree-form .setting-trigger')).toHaveAttribute('data-value','bare');
  await expect(page.locator('.theory-trigger')).toContainText('MP');
});

test('generated and manually submitted X-bar reviews keep useful feedback when a suggested edit is unsafe',async({page})=>{
  const sentence="Tom's book reads good";
  const requests:(Snapshot & {skillOnly:boolean;repair?:{code:string};availableSkills:string[]})[]=[];
  await page.route('**/api/ai/tree',route=>{
    const current=JSON.parse(route.request().postDataJSON().messages.at(-1).content);
    requests.push(current);
    const word=current.tree.nodes.find((n:{label:string})=>n.label==='good');
    const item={node:word.id,severity:'suspect',reason:'Consider the register.'};
    if (requests.length===1) return send(route,{intent:'review',answer:'First reading',items:[
      {...item,edits:[{op:'remove',id:current.tree.root}]},
      {...item,reason:'Discuss spelling separately.',edits:[{op:'set',id:word.id,label:'well'}]},
    ]});
    if (requests.length===2) return send(route,{intent:'skills',skills:['review-syntax']});
    if (requests.length===3) return send(route,'The reading depends on context.');
    if (requests.length===4) return send(route,{intent:'review',answer:'',items:[{...item,edits:null}]});
    return send(route,{intent:'answer',answer:'A short reply.'});
  });
  await open(page,true);
  await switchTreeForm(page,'xbar');
  await generate(page,sentence);
  await page.locator('.theory-trigger').click();
  await preset(page,'DP TP (CP)');
  await commitTheory(page);
  await button(page,'AI 助手').click();
  const panel=agent(page), input=panel.locator('.writing-chat-compose textarea');
  await button(page,'助手设置').click();
  await panel.getByRole('menuitemcheckbox',{name:'生成后自动审查'}).click();
  await generate(page,sentence);
  const first=await tree(page);
  expect(first.analysis?.theory).toMatchObject({framework:'xbar',dp:true,clause:'TP'});
  await expect(panel.getByRole('log')).toContainText('Discuss spelling separately.');
  await expect(panel.locator('.structure-issue')).toHaveCount(2);
  await expect(panel.locator('.structure-accept')).toHaveCount(0);
  await expect(panel.getByRole('alert')).toHaveCount(0);
  expect(requests).toHaveLength(1);
  await runSkill(page,'AI 审查');
  await expect(panel.getByRole('log')).toContainText('The reading depends on context.');
  expect(requests).toHaveLength(3);
  for(const request of requests) {
    expect(request).toMatchObject({task:'review',skillOnly:true,availableSkills:[]});
    expect(request.instruction).toMatch(/^Review the current tree/);
  }
  expect(requests[2].repair?.code).toBe('SKILL_UNAVAILABLE');
  await input.fill('/歧义分析');
  await input.press('Enter');
  await expect(input).toHaveValue('');
  await input.press('Enter');
  await expect(panel.locator('[data-role=assistant]').last()).toContainText('Consider the register.');
  await input.fill('这里为什么用 DP？');
  await input.press('Enter');
  await expect(panel.locator('[data-role=assistant]').last()).toHaveText('A short reply.');
  await expect(panel.getByRole('alert')).toHaveCount(0);
  expect(requests).toHaveLength(5);
  expect(requests[4].instruction).toBe('这里为什么用 DP？');
  expect(await tree(page)).toEqual(first);
});
