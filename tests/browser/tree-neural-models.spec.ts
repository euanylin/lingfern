import { expect, test } from '@playwright/test';
import { reparse } from './tree-engine-helpers';
import { quotedQuestionNode, reportedQuestionCases } from '../fixtures/tree-reported-questions';
import { interruptedQuestionParts, interruptedQuestions } from '../fixtures/tree-interrupted-questions';
import { drawTree, exampleSentence, exampleTree, treeViews, treeClipboardText } from '../../src/shared/tree';

const origin = 'http://127.0.0.1:8787';

test('installs Stanza and Hol-CCG and uses both on the same offline editor route', async ({ page, context, request }) => {
  // The many inference assertions below have their own deadlines. Give the
  // whole offline model and fixture run room on slower CI CPU workers.
  test.setTimeout(240_000);
  const policy = async (path: string) => (await request.get(origin + path)).headers()['content-security-policy'];
  for (const worker of ['stanza-v1.js', 'hol-ccg-v1.js', 'dependency-v1.js', 'aj-bert-v1.js']) {
    expect(await policy('/tree-parser/' + worker)).toContain("'wasm-unsafe-eval'");
  }
  expect(await policy('/library/trees')).not.toContain("'wasm-unsafe-eval'");

  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async (text: string) => { Reflect.set(window, 'copiedTree', text); } },
    });
    const fetchResource = window.fetch;
    window.fetch = (input, options) => input === '/resources/catalogue.json' && sessionStorage.getItem('holdCatalogue')
      ? new Promise(() => {}) : fetchResource(input, options);
    const NativeWorker = window.Worker;
    const results: Record<string, unknown> = {};
    Reflect.set(window, 'neuralResults', results);
    Reflect.set(window, 'holReplies', new Map());
    window.Worker = class extends NativeWorker {
      private input: unknown;
      constructor(url: URL | string, options?: WorkerOptions) {
        if (String(url).endsWith('/hol-ccg-v1.js') && sessionStorage.getItem('failHol')) {
          sessionStorage.removeItem('failHol');
          throw new Error('Synthetic Worker launch failure');
        }
        super(url, options);
        this.addEventListener('message', event => {
          results[String(url)] = event.data;
          if (String(url).endsWith('/hol-ccg-v1.js')) Reflect.get(window, 'holReplies').set(this.input, event.data);
        });
      }
      override postMessage(message: unknown, options?: Transferable[] | StructuredSerializeOptions) {
        this.input = message;
        if (Array.isArray(options)) super.postMessage(message, options);
        else super.postMessage(message, options);
      }
    };
  });

  await page.goto(origin + '/library');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  const treeGroup = page.getByRole('group', { name: '句法树', exact: true });
  const toggle = treeGroup.locator('.offline-source-group-toggle');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(treeGroup.getByRole('checkbox', { name: /Charniak/u })).toHaveCount(0);
  const search = page.locator('.offline-install').getByRole('textbox');
  await search.fill('句法树');
  await expect(treeGroup.locator('.package-row')).toHaveCount(6);
  await search.clear();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(treeGroup.getByRole('button')).toHaveCount(1);
  await toggle.press('Enter');
  await expect(treeGroup.locator('.package-row')).toHaveCount(6);
  // Keep this suite on the original UDPipe dependency route.
  const originalPacks = /成分句法解析器（Stanza|Hol-CCG|（UDPipe）/u;
  const models = page.locator('.package-row').filter({ hasText: originalPacks });
  const options = page.getByRole('checkbox', { name: originalPacks });
  await expect(options).toHaveCount(3);
  for (const option of await options.all()) await option.check();
  await expect(treeGroup.getByRole('checkbox', { name: '参考资料 · 句法树' })).toHaveAttribute('aria-checked', 'mixed');
  await page.getByRole('button', { name: '下载所选资源', exact: true }).click();
  await expect(models.filter({ hasText: '已安装' })).toHaveCount(3, { timeout: 80_000 });

  await page.evaluate(() => sessionStorage.setItem('holdCatalogue', '1'));
  await context.setOffline(true);
  await page.goto(origin + '/library/trees');
  const source = page.locator('#tree-source');
  const result = (name: string) => page.evaluate(name => Reflect.get(window, 'neuralResults')['/tree-parser/' + name + '-v1.js'], name);
  const holReply = (input: string) => page.evaluate(input => Reflect.get(window, 'holReplies').get(input), input.normalize('NFKC').trim());
  const type = page.locator('.tree-form .setting-trigger');
  const choose = async (form: string) => {
    await type.click();
    await page.locator(`[role=option][data-value=${form}]`).press('Enter');
    await expect(type).toHaveAttribute('data-value', form);
  };
  const copied = () => page.evaluate(() => Reflect.get(window, 'copiedTree') as string);

  await expect(source).toHaveValue(exampleSentence);
  await source.press('Enter');
  await expect.poll(() => result('stanza'), { timeout: 15_000 }).toContain('(VBZ is)');
  await expect(page.locator('.tree-parser-result')).toHaveAttribute('data-parser', 'tree-stanza');
  for (const form of treeViews) {
    if (form !== 'constituency') await choose(form);
    await page.getByRole('button', { name: '复制文本', exact: true }).click();
    if (form === 'ccg') {
      await expect(page.locator('.tree-resources-trigger')).toContainText('Hol-CCG');
      await expect.poll(() => result('hol-ccg')).toContain('(<T S[dcl]');
      const analysis = await copied();
      expect(analysis).toContain(String.raw`who|(NP\NP)/(S[dcl]\NP)`);
      expect(analysis).toContain(String.raw`caught|(S[dcl]\NP)/NP`);
      expect(analysis).toContain(String.raw`is|(S[dcl]\NP)/NP`);
      await expect(page.getByRole('treeitem', { name: '?', exact: true })).toHaveCount(0);
    } else {
      expect(await copied(), form).toBe(treeClipboardText(exampleTree(form)));
    }
  }
  await expect.poll(() => result('worker')).toContain('\tacl:relcl\t');
  await reparse(page, 'rules', 'tree-hol-ccg', 'rules');
  await reparse(page, 'standard', 'rules', 'tree-hol-ccg');
  await choose('xbar');
  for (const sentence of ['Who are you', 'Who are you?', 'who are you']) {
    await source.fill(sentence);
    await source.press('Enter');
    await expect.poll(() => result('stanza')).toContain('(VBP are)');
    await expect(page.getByRole('treeitem', { name: 'NP₁', exact: true })).toHaveCount(1);
    await expect(page.getByRole('treeitem', { name: 'are₂', exact: true })).toHaveCount(1);
    await expect(page.getByRole('treeitem', { name: 't₂', exact: true })).toHaveCount(2);
    await expect(page.getByRole('treeitem', { name: 'TP', exact: true })).toHaveCount(1);
  }
  await choose('ccg');
  await page.getByRole('button', { name: '复制文本', exact: true }).click();
  expect(await copied()).toContain('who|S[wq]/(S[q]/NP)');
  await expect(page.locator('.tree-board .tree-movement-index')).toHaveCount(0);
  await choose('constituency');

  const fragment = 'The birds that followed cranes';
  const finite = 'The birds that followed foxes nest nearby';
  const singular = 'The bird that followed cranes';
  const singularFinite = singular + ' flies';
  const verbReading = singular + ' its neck';
  const professor = 'The professor that helped us has read a lot of books.';
  const trailingAside = 'The bird flew away, however.';
  const longAside = 'The bird that followed cranes, as predicted by the researchers from the university, flew away.';
  const quotedRequest = '“We’ve requested other nations to help us populate the zoo with different species of animals, including a pig,” Saqib said.';
  for (const [sentence, raw, terminal, repaired] of [
    ['Who does he think left?', '(JJ left)', 'left', '[S t_1 [VP [VBD left]]]'],
    ['I will probably have been working.', '(VBP have)', 'working', '[VP [VB have] [VP [VBN been] [VP [VBG working]]]]'],
    ['John left\n  yesterday', ' yesterday)', 'yesterday', '[VBD left]'],
    [longAside, '(NNS cranes)) (, ,) (SBAR', 'university', '[VBD followed] [NP [NNS cranes]]]]]] [VP [PRN'],
    [trailingAside, '(NN flew)', 'however', '[VP [VBD flew] [PRT [RP away]]] [PRN [, ,] [ADVP [RB however]]]'],
  ]) {
    await source.fill(sentence);
    await source.press('Enter');
    await expect.poll(() => result('stanza')).toContain(raw);
    await expect(page.getByRole('treeitem', { name: terminal, exact: true })).toBeVisible();
    await page.getByRole('button', { name: '复制文本', exact: true }).click();
    expect(await copied()).toContain(repaired);
  }
  for (const [sentence, raw, terminal] of [
    [fragment, '(NNS cranes)', 'cranes'],
    [finite, '(NN nest)', 'nearby'],
    [singular, '(NN bird)', 'cranes'],
    [singularFinite, '(NNS flies)', 'flies'],
    [verbReading, '(NN neck)', 'neck'],
  ]) {
    await source.fill(sentence);
    await source.press('Enter');
    await expect.poll(() => result('stanza')).toContain(raw);
    await expect(page.getByRole('treeitem', { name: terminal, exact: true })).toBeVisible();
    await page.getByRole('button', { name: '复制文本', exact: true }).click();
    expect(await copied()).toBe(treeClipboardText(drawTree(sentence)));
  }
  await choose('dependency');
  await source.fill(finite);
  await source.press('Enter');
  await expect.poll(() => result('worker')).toContain(finite);
  await expect.poll(() => result('worker')).toContain('\tcompound\t');
  await expect(page.getByRole('treeitem', { name: 'nest', exact: true })).toHaveAttribute('aria-selected', 'true');
  for (const [sentence, root] of [[fragment, 'birds'], [singular, 'bird'], [singularFinite, 'flies'], [verbReading, 'cranes']]) {
    await source.fill(sentence);
    await source.press('Enter');
    await expect.poll(() => result('worker')).toContain('# text = ' + sentence + '\n');
    await expect(page.getByRole('treeitem', { name: root, exact: true })).toHaveAttribute('aria-selected', 'true');
    await page.getByRole('button', { name: '复制文本', exact: true }).click();
    expect(await copied()).toBe(treeClipboardText(drawTree(sentence, 'dependency')));
  }
  for (const [sentence, root, raw, edges] of [
    [professor, 'read', '\t7\tnsubj\t', ['2 professor 7 nsubj', '4 helped 2 acl:relcl', '5 us 4 obj', '6 has 7 aux', '7 read 0 root']],
    ['I trained him to swim.', 'trained', '\t2\txcomp\t', ['3 him 2 obj', '5 swim 2 xcomp']],
    [trailingAside, 'flew', '\t3\tcompound\t', ['1 The 2 det', '2 bird 3 nsubj', '3 flew 0 root', '6 however 3 advmod']],
    [longAside, 'flew', '\t4\tadvcl\t', ['4 followed 2 acl:relcl', '5 cranes 4 obj', '8 predicted 16 advcl']],
    ['The bird, as usual, flew away.', 'flew', '\t2\tnmod\t', ['4 as 5 mark', '5 usual 7 advcl']],
    [quotedRequest, 'said', '\t25\tnsubj\t', ['2 We 4 nsubj', '3 ’ve 4 aux', '4 requested 25 ccomp', '8 help 4 xcomp']],
  ] as const) {
    await source.fill(sentence);
    await source.press('Enter');
    await expect.poll(() => result('worker')).toContain('# text = ' + sentence + '\n');
    await expect.poll(() => result('worker')).toContain(raw);
    await expect(page.getByRole('treeitem', { name: root, exact: true })).toHaveAttribute('aria-selected', 'true');
    await page.getByRole('button', { name: '复制文本', exact: true }).click();
    for (const edge of edges) expect((await copied()).split('\n')).toContain(edge);
  }
  await choose('ccg');
  for (const [sentence, category, word, terminal, repair, quote] of [
    [fragment, 'NP', 'birds', 'cranes|N'],
    [singular, 'NP', 'bird', 'cranes|N'],
    [singularFinite, 'S[dcl]', 'flies', String.raw`flies|S[dcl]\NP`],
    [verbReading, 'S[dcl]', 'neck', String.raw`cranes|(S[dcl]\NP)/NP`],
    ['The bird that followed cranes, however, flew away', 'S[dcl]', 'however', String.raw`however|(S\NP)/(S\NP)`],
    ['The bird that followed cranes, nevertheless, flew away.', 'S[dcl]', 'nevertheless', String.raw`nevertheless|(S\NP)/(S\NP)`],
    ['The cat, in fact, slept.', 'S[dcl]', 'fact', String.raw`in|((S\NP)/(S\NP))/NP`],
    ['The bird, quite surprisingly, flew away.', 'S[dcl]', 'quite', String.raw`surprisingly|(S\NP)/(S\NP)`],
    ['The bird, of course, flew away.', 'S[dcl]', 'course', String.raw`of|((S\NP)/(S\NP))/NP`],
    ['She saw, however, a bird.', 'S[dcl]', 'saw', String.raw`however|(S\NP)\(S\NP)`],
    ['The bird that followed cranes, as expected, flew away', 'S[dcl]', 'expected', String.raw`as|((S\NP)/(S\NP))/(S[pss]\NP)`],
    ['The bird that followed cranes, as predicted, flew away.', 'S[dcl]', 'predicted', String.raw`predicted|S[pss]\NP`],
    ['The bird, as previously predicted, flew away.', 'S[dcl]', 'previously', String.raw`previously|(S\NP)/(S\NP)`],
    ['The bird, as shown, flew away.', 'S[dcl]', 'shown', String.raw`shown|S[pss]\NP`],
    ['She saw, as expected, a bird.', 'S[dcl]', 'saw', String.raw`as|((S\NP)\(S\NP))/(S[pss]\NP)`],
    [trailingAside, 'S[dcl]', 'however', String.raw`however|(S\NP)\(S\NP)`],
    ['However, the bird flew away.', 'S[dcl]', 'However', 'However|S/S'],
    ['The cat, as we expected, slept.', 'S[dcl]', 'we', String.raw`as|((S\NP)/(S\NP))/S[dcl]`],
    ['The bird, as usual, flew away.', 'S[dcl]', 'usual', String.raw`usual|S[adj]\NP`],
    [longAside, 'S[dcl]', 'university', 'cranes|N'],
    [quotedRequest, 'S[dcl]', 'Saqib', String.raw`including|(NP\NP)/NP`],
    ['“They collected different kinds of flowers, including roses,” Maria explained quietly.', 'S[dcl]', 'roses', String.raw`explained|(S[dcl]\S[dcl])\NP`],
    ['“We’ve requested other nations to help us populate the zoo …,” Saqib said.', 'S[dcl]', 'Saqib', '...|:'],
    ['“Some animals escaped, including a pig,” she said.', 'S[dcl]', 'escaped', String.raw`including|((S\NP)\(S\NP))/NP`],
    ['Mia replied, “We’ve asked the volunteers to help us plant young trees in the park.”', 'S[dcl]', 'Mia', String.raw`replied|(S[dcl]\NP)/S[dcl]`],
    ['"He has offered to help the new students learn English," said Ana.', 'S[dcl]', 'Ana', String.raw`said|(S[dcl]\S[dcl])/NP`],
    ['“Can you help us build a new library?” she asked.', 'S[dcl]', 'library', String.raw`asked|(S[dcl]\S[q])\NP`],
    ['“Leave now,” she said.', 'S[dcl]', 'Leave', String.raw`said|(S[dcl]\(S[b]\NP))\NP`],
    ['“I will go tomorrow,” Ana told us.', 'S[dcl]', 'tomorrow', String.raw`told|((S[dcl]\S[dcl])\NP)/NP`],
    ['“Do not open that box,” the teacher warned us.', 'S[dcl]', 'box', String.raw`warned|(S[dcl]\NP)/NP`],
    ['“I will go tomorrow,” Ana had said.', 'S[dcl]', 'had', String.raw`had|((S[dcl]\S[dcl])\NP)/(S[pt]\NP)`],
    ['“Have a seat,” Ana replied.', 'S[dcl]', 'seat', String.raw`Have|(S[b]\NP)/NP`],
    ['“Turn off the lights,” she said.', 'S[dcl]', 'lights', String.raw`off|(S\NP)\(S\NP)`],
    ['“I will go tomorrow,” she had already said.', 'S[dcl]', 'already', String.raw`said|S[pt]\NP`],
    ['“You should leave,” Bob will have told them.', 'S[dcl]', 'Bob', String.raw`have|(S[b]\NP)/(S[pt]\NP)`],
    ['“We’ll start after lunch,” he said to me.', 'S[dcl]', 'lunch', 'to|PP/NP'],
    ['Ana told us, “Leave now.”', 'S[dcl]', 'Leave', String.raw`told|((S[dcl]\NP)/(S[b]\NP))/NP`],
    ['“Could you leave now?” she had asked us.', 'S[dcl]', 'Could', String.raw`asked|(S[pt]\NP)/NP`],
    ['“Don’t move!” she shouted.', 'S[dcl]', 'move', String.raw`move|S[b]\NP`],
    ['“Take the first train at nine,” Alex said.', 'S[dcl]', 'nine', String.raw`Take|(S[b]\NP)/NP`],
    ...reportedQuestionCases.map(({ source, model: [root, marker, terminal], repair, quote }) => [source, root, marker, terminal, repair, quote] as const),
    [professor, 'S[dcl]', 'professor', String.raw`read|(S[pt]\NP)/NP`],
    ['Who does he think left?', 'S[wq]', 'think', String.raw`left|S[dcl]\NP`],
  ] as const) {
    await page.evaluate(() => Reflect.get(window, 'holReplies').clear());
    await source.fill(sentence);
    await source.press('Enter');
    await expect.poll(() => holReply(sentence)).toContain(' ' + word + ' ');
    if (quote?.retry) await expect.poll(() => holReply(quote.text)).toContain('(<T S[wq]');
    await expect(page.getByRole('tree').getByRole('treeitem').first()).toHaveAccessibleName(category);
    await expect(page.getByRole('treeitem', { name: new RegExp('^' + word + '\\b', 'u') }).first()).toBeVisible();
    await expect(page.getByRole('treeitem', { name: '?', exact: true })).toHaveCount(0);
    if (quote) await expect(page.getByRole('treeitem', { name: 'S[wq]', exact: true }).first()).toBeVisible();
    if (repair) {
      expect(await holReply(sentence)).toContain(String.raw`<L S\S POS POS ${repair.object ?? repair.subject} S\S>`);
      await expect(page.getByRole('treeitem', { name: repair.subject + ' NP', exact: true })).toBeVisible();
      if (repair.object) await expect(page.getByRole('treeitem', { name: repair.object + ' NP', exact: true })).toBeVisible();
    }
    await page.getByRole('button', { name: '复制文本', exact: true }).click();
    const analysis = await copied();
    expect(analysis).toContain(terminal);
    if (quote) {
      expect(quotedQuestionNode(drawTree(analysis), quote.text)?.label, sentence).toBe('S[wq]');
      if (!quote.retry) expect(await holReply(quote.text)).toBeUndefined();
    }
  }
  for (const [sentence, question, report, modelWh] of interruptedQuestions) {
    await page.evaluate(() => Reflect.get(window, 'holReplies').clear());
    await source.fill(sentence);
    await source.press('Enter');
    await expect.poll(() => holReply(question)).toMatch(/^\(<T S\[wq\]/u);
    await expect(page.getByRole('treeitem', { name: modelWh.replace('|', ' '), exact: true })).toBeVisible();
    await expect(page.getByRole('treeitem', { name: '?', exact: true })).toHaveCount(0);
    await expect.poll(async () => {
      await page.getByRole('button', { name: '复制文本', exact: true }).click();
      return interruptedQuestionParts(drawTree(await copied()));
    }, { message: sentence }).toEqual({
      category: 'S[wq]', question, report, reports: 1, surface: sentence.replace(/\s/gu, ''),
    });
  }
  await choose('constituency');

  await source.fill('She stayed while he lit the lamp.');
  await source.press('Enter');
  await expect.poll(() => result('stanza'), { timeout: 15_000 }).toContain('(VBD lit)');
  await expect(page.getByRole('treeitem', { name: 'lit', exact: true })).toBeVisible();
  await source.fill('She read [the note] aloud.');
  await source.press('Enter');
  await expect.poll(() => result('stanza'), { timeout: 15_000 }).toContain('(-LRB- -LSB-)');
  await expect.poll(() => result('stanza')).toContain('(-RRB- -RSB-)');
  await source.fill('The dog that barked ran.');
  await source.press('Enter');
  await expect(page.getByRole('treeitem', { name: 't₁', exact: true })).toBeVisible();

  await page.getByRole('button', { name: '类型: 成分树' }).click();
  await page.getByRole('option', { name: 'CCG 推导树', exact: true }).click();
  await expect.poll(() => result('hol-ccg'), { timeout: 15_000 }).toMatch(/^\(<T/u);
  await source.fill('She left.');
  await source.press('Enter');
  await expect(page.getByRole('treeitem', { name: /left.*S\[dcl\]/u })).toBeVisible();
  await expect(page.getByRole('treeitem', { name: '?', exact: true })).toHaveCount(0);
  await source.fill('The van is your lead, follow that.');
  await source.press('Enter');
  await expect.poll(() => result('hol-ccg'), { timeout: 15_000 }).toContain('follow');
  await expect(page.getByRole('treeitem', { name: /^follow/u }).first()).toBeVisible();
  await expect(page.getByRole('treeitem', { name: '?', exact: true })).toHaveCount(0);

  await page.reload();
  await page.evaluate(() => sessionStorage.setItem('failHol', '1'));
  await source.fill('why did she leave');
  await source.press('Enter');
  await expect(page.getByRole('treeitem', { name: 'S', exact: true }).first()).toBeVisible();
  expect(await result('hol-ccg')).toBeUndefined();
  await source.press('Enter');
  await expect.poll(() => result('hol-ccg'), { timeout: 15_000 }).toMatch(/^\(<T/u);
});
