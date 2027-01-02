import { existsSync, readFileSync } from 'node:fs';
import { Marked, Renderer, type TokenizerAndRendererExtension } from 'marked';
import { renderToString } from 'katex';
import { mediaPath } from '../../src/shared/docCache.ts';
import { escapeMarkup as escape } from '../../src/shared/markup.ts';
import type { Article, Chapter, Publication, Text, links } from './content.ts';

// Inline markup does not introduce word boundaries or spaces before punctuation.
export const plain = (html: string) => html.replace(/<\/?(?:a|bdi|code|em|strong|span|del)\b[^>]*>/g, '')
  .replace(/<[^>]+>/g, ' ').replace(/&(lt|gt|amp|quot|#39|nbsp);/g, (_, name: string) =>
  ({ lt: '<', gt: '>', amp: '&', quot: '"', '#39': "'", nbsp: ' ' })[name]!).replace(/\s+/g, ' ').trim();
const slug = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}_ -]/gu, '').replaceAll(' ', '-');
const idPattern = /^[\p{L}\p{N}_-]+$/u;
const anchorIcon = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m10 14 4-4m-3-3 3-3a4.3 4.3 0 0 1 6 6l-3 3m-4 4-3 3a4.3 4.3 0 0 1-6-6l3-3"/></svg>';

// Only insert markup emitted by the renderer. Markdown HTML is displayed literally.
function highlight(source: string, language: string) {
  if (!/^(?:js|ts|javascript|typescript|json|sh|bash|shell|python|py|sql|yaml|css)$/.test(language)) return escape(source);
  const pattern = /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|((?:\/\/|#)[^\n]*)|\b(const|let|var|def|function|if|for|while|async|await|else|return|true|false|null|new|class|import|from|as|throw|try|catch|in|of|export|npm|node|npx|python3?)\b|(\b\d+(?:\.\d+)?\b)/g;
  let html = '', last = 0;
  for (const match of source.matchAll(pattern)) {
    html += escape(source.slice(last, match.index));
    html += `<span class="tok-${match[1] ? 'str' : match[2] ? 'comment' : match[3] ? 'key' : 'num'}">${escape(match[0])}</span>`;
    last = match.index! + match[0].length;
  }
  return html + escape(source.slice(last));
}

function maths(displayMode: boolean): TokenizerAndRendererExtension {
  const name = displayMode ? 'displayMath' : 'inlineMath';
  return {
    name, level: displayMode ? 'block' : 'inline',
    start: src => src.indexOf(displayMode ? '$$' : '$'),
    tokenizer(src) {
      const match = (displayMode ? /^\$\$[ \t]*\n([\s\S]+?)\n\$\$[ \t]*(?:\n|$)/ : /^\$([^\s$\n](?:[^$\n]*?[^\s$\n])?)\$(?!\d)/).exec(src);
      if (match) return { type: name, raw: match[0], text: match[1] };
    },
    renderer: token => renderToString(token.text, { output: 'mathml', displayMode, throwOnError: true, trust: false, maxExpand: 256, maxSize: 20 }),
  };
}

// The reader screenshots are lossless WebP. Keep their full dimensions in
// sharing metadata and cap the inline preview without changing its aspect ratio.
function screenshotSize(url: string) {
  const data = readFileSync('public' + url);
  if (data.toString('ascii', 12, 16) !== 'VP8L' || data[20] !== 0x2f) return;
  const bits = data.readUInt32LE(21);
  const width = 1 + (bits & 0x3fff), height = 1 + ((bits >>> 14) & 0x3fff);
  const previewHeight = Math.min(height, 570);
  const previewWidth = Math.max(1, Math.round(previewHeight * width / height));
  return { width, height, attributes: ` width="${previewWidth}" height="${previewHeight}"` };
}

export function compile(doc: Article, t: Text, resolve: ReturnType<typeof links>): Publication {
  const headings: Chapter[] = [];
  const images: string[] = [];
  let cover: Publication['cover'];
  const used = new Set(['main', 'top']);
  const notes = new Map<string, string>();
  const aliases = new Map<string, string>();
  const ids: (string | undefined)[] = [];
  let inFence = false;
  // The reader already links to Lingfern. Keep standalone home links in the
  // downloadable resource READMEs, but skip that line in the site edition.
  const content = doc.source ? doc.markdown.replace(/^\[Lingfern\]\(https:\/\/lingfern\.com\/?\)\n\n/, '') : doc.markdown;
  // Preserve the original heading IDs across every translation and deep link.
  const source = content.replace(/<a id="([\p{L}\p{N}_-]+)"><\/a>\s*\n(#{2,6} [^\n]+)/gu, (_, id: string, title: string) => {
    const original = / \{#([\p{L}\p{N}_-]+)\}$/u.exec(title);
    if (id === 'pending-provenance-checks') aliases.set(id, original?.[1] ?? slug(title.replace(/^#+ /, '')));
    return (original ? title.slice(0, original.index) : title) + ' {#' + id + '}';
  }).split('\n').map(line => {
    if (/^ *(?:```|~~~)/.test(line)) inFence = !inFence;
    if (inFence) return line;
    const definition = /^\[\^([a-z0-9-]+)\]:\s+(.+)/i.exec(line);
    if (definition) { notes.set(definition[1], definition[2]); return ''; }
    if (/^#{1,6} /.test(line)) {
      const match = / \{#([^{}]+)\}$/.exec(line);
      ids.push(match?.[1]);
      if (match) return line.slice(0, match.index);
    }
    return line;
  }).join('\n');
  const renderer = new Renderer();
  renderer.table = function (token) {
    const { header, rows } = token;
    // Stack descriptive rows on phones. Preserve the table semantics and avoid
    // repeating labels in the search index, copied text or screen reader output.
    if (header.length === 3 || header.length === 4) {
      const headings = header.map(cell => this.tablecell(cell));
      const labels = headings.map(th => escape(plain(th)));
      const head = headings.map(th => th.replace('<th', '<th scope="col" role="columnheader"')).join('');
      const body = rows.map(row => '<tr role="row">' + row.map((cell, i) =>
        this.tablecell(cell).replace('<td', () => `<td role="cell" data-label="${labels[i]}"`)).join('') + '</tr>').join('');
      return `<div class="table-wrap"><table class="records" role="table"><thead role="rowgroup"><tr role="row">${head}</tr></thead><tbody role="rowgroup">${body}</tbody></table></div>`;
    }
    return `<div class="table-wrap" tabindex="0">${Renderer.prototype.table.call(this, token)}</div>`;
  };
  renderer.html = ({ text }) => escape(text);
  renderer.heading = function ({ depth, tokens, text }) {
    const title = this.parser.parseInline(tokens);
    const id = ids.shift() || slug(text);
    if (depth === 1 || !idPattern.test(id) || used.has(id)) throw Error(`Invalid or duplicate heading in ${doc.path}: ${id}`);
    used.add(id);
    const heading = plain(title);
    headings.push({ id, heading, depth });
    const alias = aliases.get(id);
    return `<h${depth} id="${id}">${alias ? `<span id="${alias}"></span>` : ''}${title}<a class="heading-link" href="#${id}" title="${escape(t.copyLink)}" aria-label="${escape(t.copyLink + ' · ' + heading)}">${anchorIcon}</a></h${depth}>\n`;
  };
  renderer.link = function ({ href, tokens }) {
    const { url, title } = resolve(doc, href);
    const label = title ? escape(title) : this.parser.parseInline(tokens);
    if (!url) return href === 'http://127.0.0.1:8787/today'
      ? `${label} <code dir="ltr">${escape(href)}</code>` : label;
    const external = /^https?:/.test(url) ? ' rel="noreferrer noopener"' : '';
    return `<a href="${escape(url)}"${external}>${label}</a>`;
  };
  renderer.image = ({ href, text }) => {
    const { url } = resolve(doc, href);
    if (!mediaPath.test(url) || !text.trim()) throw Error('Invalid documentation image: ' + doc.path);
    const first = images.length === 0;
    const size = screenshotSize(url);
    if (first && size) cover = { src: url, alt: text, width: size.width, height: size.height };
    images.push(url);
    const dark = url.replace(/(\.\w+)$/, '-dark$1');
    let source = '';
    if (existsSync('public' + dark)) {
      images.push(dark);
      source = `<source media="(prefers-color-scheme: dark)" srcset="${dark}"${screenshotSize(dark)?.attributes ?? ''}>`;
    }
    const loading = first ? 'fetchpriority="high"' : 'loading="lazy"';
    return `<a class="screenshot" href="${url}" aria-label="${escape(t.enlarge + ' · ' + text)}"><picture>${source}<img ${loading} decoding="async"${size?.attributes ?? ''} src="${url}" alt="${escape(text)}"></picture></a>`;
  };
  renderer.code = ({ text, lang }) => {
    const language = lang?.split(/\s/)[0].toLowerCase().replace(/[^\w+-]/g, '') ?? '';
    const diagram = ['mermaid', 'dot'].includes(language);
    return `<div class="code-block" dir="ltr" data-lang="${language}"><div><small>${language}</small><button data-copy-code class="enhanced" type="button" dir="auto">${escape(t.copyCode)}</button></div><pre tabindex="0"><code>${highlight(text, language)}</code></pre></div>${diagram ? `<button class="enhanced diagram" type="button">${escape(t.diagram)}</button>` : ''}`;
  };
  renderer.blockquote = function ({ tokens }) {
    const body = this.parser.parse(tokens);
    const tag = /^<p>\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/.exec(body);
    if (!tag) return `<blockquote>${body}</blockquote>`;
    const key = (tag[1] === 'CAUTION' ? 'warning' : tag[1].toLowerCase()) as 'note' | 'tip' | 'warning' | 'important';
    const text = body.replace(tag[0], '<p>');
    if (key === 'tip' && doc.kind === 'tutorial') return `<aside class="callout tip" aria-label="${escape(t.tip)}">${text}</aside>`;
    return `<aside class="callout ${key}"><strong>${escape(t[key])}</strong>${text}</aside>`;
  };
  const parser = new Marked({ renderer, gfm: true }, {
    extensions: [maths(true), maths(false), {
      // A link or a control such as **×** can touch the next character in CJK.
      // CommonMark otherwise treats the closing marker as literal punctuation.
      name: 'label', level: 'inline',
      start: src => src.indexOf('**'),
      tokenizer(src) {
        const m = /^\*\*([^\s*\n](?:[^*\n]*?[^\s*\n])?)\*\*(?=[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}])/u.exec(src);
        if (m) return { type: 'strong', raw: m[0], text: m[1], tokens: this.lexer.inlineTokens(m[1]) };
      },
    }, {
      name: 'footnote', level: 'inline',
      start: src => src.indexOf('[^'),
      tokenizer(src) {
        const m = /^\[\^([a-z0-9-]+)\]/i.exec(src);
        if (m && notes.has(m[1])) return { type: 'footnote', raw: m[0], id: m[1] };
      },
      renderer(token) { return `<sup><a href="#note-${token.id}">${[...notes.keys()].indexOf(token.id) + 1}</a></sup>`; },
    }],
  });
  // A full-width separator can hang past the line at the end of a list label.
  // Keep literal spaces in code and examples intact.
  let html = parser.parse(source, { async: false }).replaceAll('</strong>\u3000', '</strong> ');
  // Old tutorial URLs pointed at a generic heading above the numbered list.
  if (doc.kind === 'tutorial' && !used.has('steps')) html = html.replace(/^<ol>/, '<ol id="steps">');
  if (notes.size) {
    html += `<aside class="footnotes"><strong>${escape(t.note)}</strong><ol>`;
    for (const [id, note] of notes) html += `<li id="note-${id}">${parser.parseInline(note, { async: false })}</li>`;
    html += '</ol></aside>';
  }
  if (ids.length) throw Error('Unparsed heading in ' + doc.path);
  const fragments = html.replace(/<pre\b[\s\S]*?<\/pre>|<button\b[\s\S]*?<\/button>/g, ' ').split(/<h[2-6] [^>]+>[\s\S]*?<\/h[2-6]>/);
  const sections = fragments.map((s, i) => ({ id: headings[i - 1]?.id ?? '', heading: headings[i - 1]?.heading ?? '', text: plain(s) }));
  const words = plain(html).replace(/[\p{Script=Han}\p{Script=Katakana}\p{Script=Hiragana}]/gu, ' $& ').match(/[\p{L}\p{M}\p{N}]+/gu);
  return { ...doc, html, headings, sections, images, cover, minutes: Math.max(1, Math.ceil((words?.length ?? 0) / 235)) };
}
