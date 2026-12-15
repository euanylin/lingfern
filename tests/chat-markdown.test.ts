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

it('keeps ordinary links and drops unsafe image and link targets before display', () => {
  const html = chatMarkup('[go](javascript:alert(1)) and ![x](javascript:alert(1)) ![diagram](https://example.com/a.png)');
  expect(html).not.toContain('javascript:');
  expect(html).toContain('https://example.com/a.png');
});
