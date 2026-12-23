import { expect, test } from '@playwright/test';

const origin = 'http://127.0.0.1:8787';
test.use({ serviceWorkers: 'block' });
const reply = [
  '# Title',
  '',
  'See **bold** and [site](https://lingfern.com).',
  '',
  '- [x] Done',
  '',
  '| A | B |',
  '| - | - |',
  '| 1 | 2 |',
  '',
  '$$E=mc^2$$',
  '',
  'Let $x$ be. The price is $5 today. Cost is $5$.',
  '',
  '```svg',
  '<svg class="chat-plain" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4" fill="currentColor"/></svg>',
  '```',
  '',
  '```svg',
  '<svg class="chat-styled" viewBox="0 0 10 10"><style>circle{fill:#0a0}</style><circle cx="5" cy="5" r="4"/><text y="6" font-size="2" fill="orange">Test</text></svg>',
  '```',
  '',
  '```svg',
  '<svg class="chat-image" viewBox="0 0 10 10"><image href="https://example.com/a.png" width="10" height="10"/></svg>',
  '```',
  '',
  '```svg',
  '<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/><text y="6" font-size="2" fill="orange">Test</text><script>document.querySelector("circle").setAttribute("data-ran","1")</script></svg>',
  '```',
  '',
  '```mermaid',
  'graph LR',
  '  A-->B',
  '```',
  '',
  '```dot',
  'digraph { a -> b }',
  '```',
  '',
  '```dot',
  'digraph { invalid -> }',
  '```',
  '',
  '```graphviz',
  'subject -> predicate',
  '```',
  '',
  '<img src="https://example.com/a.png" alt="diagram">',
  '<img src="javascript:alert(1)" alt="bad">',
  '<details><summary>More</summary><kbd>Enter</kbd></details>',
].join('\n');

test('the assistant sidebar renders markdown, math, images, SVG and diagrams', async ({ page, request }) => {
  test.setTimeout(60_000);
  const workers = new Set<string>();
  page.on('worker', worker => workers.add(worker.url()));
  await page.route('https://example.com/**', route => route.fulfill({ status: 204 }));
  const response = await page.goto(origin + '/writing');
  expect(response!.headers()['content-security-policy']).not.toContain("'wasm-unsafe-eval'");
  await page.locator('#root .writing-layout:not([data-view-pending]) .writing-editor-toolbar').waitFor();
  await page.locator('.writing-editor-toolbar [aria-controls="writing-assistant"]').click();
  const assistant = page.locator('#writing-assistant');
  await expect(assistant).toBeVisible();
  await page.route('**/api/writing/models', route => route.fulfill({ json: { models: [{ id: 'synthetic-model' }] } }));
  await page.route('**/api/writing/generate', route => route.fulfill({
    contentType: 'text/event-stream',
    body: 'data: ' + JSON.stringify({ choices: [{ delta: { content: reply }, finish_reason: 'stop' }] }) + '\n\ndata: [DONE]\n\n',
  }));
  await assistant.getByRole('button', { name: '添加模型', exact: true }).click();
  await assistant.locator('.writing-model-form').getByLabel('API 密钥').fill('synthetic-key');
  await assistant.getByRole('button', { name: '添加密钥', exact: true }).click();
  await assistant.getByRole('checkbox', { name: /^synthetic-model(?:$|\s)/ }).check();
  await assistant.getByRole('button', { name: '添加所选模型', exact: true }).click();
  await assistant.locator('.writing-saved-model').filter({ hasText: 'synthetic-model' }).click();
  await assistant.getByRole('textbox', { name: '你想如何处理？' }).fill('Explain this');
  await assistant.getByRole('button', { name: '发送给服务商' }).click();
  const message = assistant.locator('.writing-chat-markdown');
  await expect(message.getByRole('heading', { name: 'Title' })).toBeVisible();
  await expect(message.locator('strong')).toHaveText('bold');
  await expect(message.getByRole('link', { name: 'site' })).toHaveAttribute('href', 'https://lingfern.com');
  await expect(message.getByRole('link', { name: 'site' })).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(message.locator('.chat-task-done')).toHaveText('☑');
  await expect(message.locator('td')).toHaveText(['1', '2']);
  await expect(message.locator('math')).toHaveCount(3);
  await expect(message).toContainText('$5');
  await expect(message.locator('svg.chat-plain circle')).toHaveCount(1);
  await expect(message.locator('script')).toHaveCount(0);
  await expect.poll(() => message.evaluate(root => {
    const host = [...root.querySelectorAll('.chat-figure')].find(el => el.shadowRoot?.querySelector('svg.chat-styled circle'));
    const circle = host?.shadowRoot?.querySelector('circle');
    return circle ? getComputedStyle(circle).fill : '';
  })).toBe('rgb(0, 170, 0)');
  await expect.poll(() => message.evaluate(root => {
    const image = [...root.querySelectorAll('.chat-figure')].map(el => el.shadowRoot?.querySelector('image')).find(Boolean);
    return image?.getAttribute('href') ?? '';
  })).toBe('https://example.com/a.png');
  const frame = message.locator('iframe');
  await expect(frame).toHaveCount(1);
  await expect(frame).toHaveAttribute('sandbox', 'allow-scripts');
  await expect(message.frameLocator('iframe').locator('circle')).toHaveAttribute('data-ran', '1');
  const selected = (el: Element) => {
    const style = getComputedStyle(el, '::selection');
    return [style.backgroundColor, style.fill];
  };
  const interactive = message.frameLocator('iframe').locator('text');
  await interactive.evaluate(el => el.setAttribute('data-state', 'preserved'));
  for (const [palette, theme] of [['ruby', 'dark'], ['sage', 'light']]) {
    await page.evaluate(data => Object.assign(document.documentElement.dataset, data), { palette, theme });
    const pair = await message.locator('strong').evaluate(selected);
    expect(pair[0]).toMatch(/^rgb\(/);
    for (const label of [message.locator('.chat-styled text'), interactive]) {
      await expect.poll(() => label.evaluate(selected)).toEqual(pair);
    }
  }
  await expect(interactive).toHaveAttribute('data-state', 'preserved');
  await expect(message.locator('[data-kind=mermaid] svg')).toBeVisible();
  const graphs = message.locator('[data-kind=dot] svg');
  await expect(graphs).toHaveCount(2);
  await expect(graphs.first()).toBeVisible();
  await expect(graphs.last()).toContainText('predicate');
  await expect(message.locator('pre[data-lang=dot]')).toHaveText('digraph { invalid -> }');
  const renderers = [...workers].filter(url => url.startsWith(origin + '/assets/diagram-graphviz-'));
  expect(renderers).toHaveLength(1);
  const headers = (await request.get(renderers[0])).headers();
  expect(headers['content-security-policy']).toBe("default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'");
  expect(headers['cache-control']).toContain('immutable');
  await expect(message.locator('img')).toHaveAttribute('src', 'https://example.com/a.png');
  await expect(message.locator('img')).toHaveCSS('display', 'block');
  await expect(message.locator('details summary')).toHaveText('More');
  await expect(message.locator('kbd')).toHaveText('Enter');
  await expect(message.locator('a[href^="javascript:"]')).toHaveCount(0);
});
