import { expect, it } from 'vitest';
import { chatMarkup } from '../src/app/writing/chatMarkdown';

const svg = '<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>';

it('renders GFM, mathematics, images and fenced SVG for assistant replies', () => {
  const html = chatMarkup([
    '# Title',
    '',
    'See **bold** and [site](https://lingfern.com).',
    '',
    '- [x] Done',
    '- [ ] Later',
    '',
    '| A | B |',
    '| - | - |',
    '| 1 | 2 |',
    '',
    '$$E=mc^2$$',
    '',
    'Let $x$ be. The price is $5 today.',
    '',
    '```svg',
    svg,
    '```',
    '',
    '<details><summary>More</summary><kbd>Enter</kbd></details>',
  ].join('\n'));
  expect(html).toContain('<h1');
  expect(html).toContain('<strong>bold</strong>');
  expect(html).toContain('href="https://lingfern.com"');
  expect(html).toContain('chat-task-done');
  expect(html).toContain('<table');
  expect(html).toContain('<math');
  expect(html).toContain(svg);
  expect(html).toContain('<details>');
  expect(html).toContain('<kbd>Enter</kbd>');
  expect(html).toContain('$5');
  expect(html).not.toContain('href="javascript:');
  expect(chatMarkup('Cost is $5$.')).toContain('<math');
  expect(chatMarkup('The price is $5 today.')).not.toContain('<math');
  expect(chatMarkup('```mermaid\ngraph LR\n  A-->B\n```')).toContain('class="chat-diagram"');
  expect(chatMarkup('```mermaid\ngraph LR\n  A-->B\n```')).toContain('A--&gt;B');
  expect(chatMarkup('```dot\ndigraph { a -> b }\n```')).toContain('data-lang="dot"');
});

it('keeps paired prices literal beside inline and display math', () => {
  for (const prices of ['Tickets: $5–$10.', '儿童$5，成人$10。', 'US$5 to CA$10', 'Cost $5+$10=$15']) {
    const html = chatMarkup(prices + ' Solve $x+1$.');
    expect(html).toContain(prices);
    expect(html.match(/<math\b/g)).toHaveLength(1);
    expect(html).toContain('>x+1</annotation>');
  }
  for (const formula of ['$5$', '$5-X$10', '$$5+2$$', '\\(5+2\\)', '\\[5+2\\]']) {
    expect(chatMarkup(formula)).toContain('<math');
  }
});

it('keeps a price separate from CJK sentence endings and dollars in code', () => {
  const formula = chatMarkup('门票$5。$x^2$ 表示平方。');
  expect(formula).toContain('门票$5。');
  expect(formula).toContain('>x^2</annotation>');
  const code = chatMarkup('Price $5 or $10 and code `a$b$c`. Solve $5$.');
  expect(code).toContain('Price $5 or $10 and code <code>a$b$c</code>.');
  expect(code).toContain('>5</annotation>');
});

it('keeps ordinary links and drops unsafe image and link targets before display', () => {
  const html = chatMarkup('[go](javascript:alert(1)) and ![x](javascript:alert(1)) ![diagram](https://example.com/a.png)');
  expect(html).not.toContain('javascript:');
  expect(html).toContain('https://example.com/a.png');
});
