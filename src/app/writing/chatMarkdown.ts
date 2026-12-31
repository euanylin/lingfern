import DOMPurify from 'dompurify';
import { renderToString } from 'katex';
import { Marked, type TokenizerAndRendererExtension } from 'marked';
import textSelection from '../../../public/text-selection.css?raw';
import { startsPrice } from './inlineMarkdown';

const raster = /^data:image\/(?:png|jpeg|gif|webp);base64,[a-z0-9+/=\s]+$/i;
const safeLink = (value: string) => {
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' || url.protocol === 'http:' || url.protocol === 'mailto:';
  } catch { return false; }
};
const safeImage = (value: string) => {
  const src = value.trim();
  if (raster.test(src)) return src.length <= 2_000_000;
  return /^https?:\/\//i.test(src) && safeLink(src);
};
const attr = (value: string) => value.replace(/[&<>"]/g, char => char === '&' ? '&amp;' : char === '<' ? '&lt;' : char === '>' ? '&gt;' : '&quot;');
// A closed $5$ is math. An unclosed price such as "$5 today" never matches.
function mathHtml(tex: string, display: boolean) {
  const source = tex.trim();
  if (!source) return;
  try {
    return renderToString(source, { displayMode: display, output: 'mathml', trust: false, throwOnError: false, maxExpand: 100, maxSize: 20 });
  } catch { return undefined; }
}

function mathExtension(name: string, level: 'block' | 'inline', pattern: RegExp): TokenizerAndRendererExtension {
  return {
    name, level,
    start(src) { return src.match(level === 'block' ? /\$\$|\\\[/ : /(?<!\\)\$|\\\(|\\\[/)?.index; },
    tokenizer(src, tokens) {
      const match = pattern.exec(src);
      if (match?.[4] && startsPrice(src, tokens.at(-1)?.raw)) return;
      const text = match?.[1] ?? match?.[2] ?? match?.[3] ?? match?.[4];
      // $$ and \[ are display math. \( and $ stay on the line.
      const display = level === 'block' || Boolean(match?.[1] || match?.[2]);
      if (!match || text === undefined || !mathHtml(text, display)) return;
      return { type: name, raw: match[0], text, display };
    },
    renderer(token) { return mathHtml(String(token.text), Boolean(token.display)) ?? false; },
  };
}

// shortcut: PlantUML stays fenced source. Its on-device engine is about 11MB, past this app's script budget.
const diagramLang = new Set(['mermaid', 'mmd', 'flowchart', 'graph', 'sequencediagram', 'classdiagram', 'statediagram', 'statediagram-v2', 'erdiagram', 'journey', 'gantt', 'pie', 'quadrantchart', 'requirementdiagram', 'gitgraph', 'mindmap', 'timeline', 'zenuml', 'sankey-beta', 'xychart-beta', 'block-beta', 'packet-beta', 'architecture-beta', 'kanban', 'c4context', 'c4container', 'c4component', 'c4dynamic', 'c4deployment', 'radar-beta', 'treemap-beta', 'ishikawa', 'wardley-beta', 'venn-beta', 'usecase']);

const chat = new Marked({ gfm: true, breaks: false });
chat.use({
  extensions: [
    mathExtension('mathBlock', 'block', /^(?:\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\])(?:\n+|$)/),
    mathExtension('mathInline', 'inline', /^(?:\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|(?<!\\)\$(?!\$)(\S(?:[^$\n]*?\S)?)\$(?!\$))/),
  ],
  renderer: {
    checkbox({ checked }) {
      return checked ? '<span class="chat-task chat-task-done">☑</span> ' : '<span class="chat-task">☐</span> ';
    },
    code({ text, lang }) {
      if (/^(?:svg|xml)$/i.test(lang ?? '') && /^\s*<svg[\s>]/i.test(text)) return text;
      const name = (lang ?? '').split(/\s+/)[0] ?? '';
      if (/^(?:dot|graphviz)$/i.test(name)) return `<pre class="chat-diagram" data-lang="dot"><code>${attr(text)}</code></pre>`;
      if (!diagramLang.has(name.toLowerCase())) return false;
      const body = name.toLowerCase() === 'mermaid' || name.toLowerCase() === 'mmd' || new RegExp('^\\s*' + name + '\\b', 'i').test(text) ? text : `${name}\n${text}`;
      return `<pre class="chat-diagram" data-lang="mermaid"><code>${attr(body)}</code></pre>`;
    },
    link({ href, title, tokens }) {
      const inner = this.parser.parseInline(tokens);
      if (!safeLink(href)) return inner;
      return `<a href="${attr(href)}"${title ? ` title="${attr(title)}"` : ''}>${inner}</a>`;
    },
    image({ href, title, text }) {
      if (!safeImage(href)) return attr(text);
      return `<img src="${attr(href)}" alt="${attr(text)}"${title ? ` title="${attr(title)}"` : ''}>`;
    },
  },
});

// Markup before the browser removes scripts. Tests use this without a document.
export function chatMarkup(markdown: string) {
  const html = chat.parse(markdown);
  if (typeof html !== 'string') throw new Error('CHAT_MARKDOWN');
  return html;
}

const pageForbidden = ['script', 'iframe', 'object', 'embed', 'form', 'input', 'textarea', 'select', 'button', 'video', 'audio', 'link', 'meta', 'base', 'template', 'style', 'canvas', 'foreignObject', 'use'];
const pageConfig = {
  USE_PROFILES: { html: true, svg: true, svgFilters: true, mathMl: true },
  ADD_TAGS: ['animate', 'set'],
  FORBID_TAGS: pageForbidden,
  FORBID_ATTR: ['style', 'srcset', 'ping', 'action', 'formaction'],
};
// Style stays in this copy. It is applied later inside a shadow tree, not on the page.
const svgConfig = {
  USE_PROFILES: { html: true, svg: true, svgFilters: true },
  ADD_TAGS: ['animate', 'set'],
  FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'use'],
  FORBID_ATTR: ['srcset', 'ping', 'action', 'formaction'],
};

function harden(root: ParentNode) {
  for (const link of root.querySelectorAll('a')) {
    const href = link.getAttribute('href') ?? '';
    if (!safeLink(href)) link.removeAttribute('href');
    else {
      link.setAttribute('target', '_blank');
      link.setAttribute('rel', 'noopener noreferrer');
    }
  }
  for (const image of root.querySelectorAll('img')) {
    if (safeImage(image.getAttribute('src') ?? '')) continue;
    image.replaceWith(image.alt);
  }
  for (const graphic of root.querySelectorAll('image')) {
    for (const name of ['href', 'xlink:href']) {
      const value = graphic.getAttribute(name) ?? '';
      if (value && !value.startsWith('#') && !safeImage(value)) graphic.removeAttribute(name);
    }
  }
}

type ChatFigure = { kind: 'shadow' | 'frame'; markup: string };

function frameMarkup(svg: SVGElement) {
  const copy = svg.cloneNode(true) as SVGElement;
  for (const node of copy.querySelectorAll('iframe, object, embed, base, link, meta')) node.remove();
  for (const use of copy.querySelectorAll('use')) {
    const href = use.getAttribute('href') || use.getAttribute('xlink:href') || '';
    if (!href.startsWith('#')) use.remove();
  }
  const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
  style.textContent = textSelection;
  copy.appendChild(style);
  return copy.outerHTML;
}

function cleanSvg(markup: string) {
  const template = document.createElement('template');
  template.innerHTML = String(DOMPurify.sanitize(markup, svgConfig));
  harden(template.content);
  return template.innerHTML;
}

export function renderChat(markdown: string) {
  const template = document.createElement('template');
  template.innerHTML = chatMarkup(markdown);
  const figures: ChatFigure[] = [];
  for (const svg of [...template.content.querySelectorAll('svg')]) {
    if (svg.parentElement?.closest('svg')) continue;
    const scripted = Boolean(svg.querySelector('script'));
    const styled = Boolean(svg.querySelector('style, [style], image'));
    if (!scripted && !styled) continue;
    const host = document.createElement('span');
    host.className = 'chat-figure';
    host.dataset.figure = String(figures.length);
    figures.push({ kind: scripted ? 'frame' : 'shadow', markup: scripted ? frameMarkup(svg) : cleanSvg(svg.outerHTML) });
    svg.replaceWith(host);
  }
  const clean = DOMPurify.sanitize(template.innerHTML, pageConfig);
  const holder = document.createElement('template');
  holder.innerHTML = String(clean);
  harden(holder.content);
  const root = document.createElement('div');
  root.appendChild(holder.content);
  return { html: root.innerHTML, figures };
}

// Stylesheets and style attributes are blocked on the page. A shadow sheet is not.
function safeCss(css: string) {
  return css.replace(/@import\b[^;]*;?/gi, '').replace(/javascript\s*:/gi, '').replace(/expression\s*\(/gi, '');
}

function mountShadow(host: HTMLElement, markup: string) {
  const shadow = host.attachShadow({ mode: 'open' });
  const holder = document.createElement('div');
  holder.innerHTML = markup;
  const svg = holder.querySelector('svg');
  if (!svg) return;
  const css = [...svg.querySelectorAll('style')].map(node => {
    const text = node.textContent ?? '';
    node.remove();
    return text;
  }).join('\n');
  shadow.append(svg);
  const sheets: CSSStyleSheet[] = [];
  if (css.trim()) {
    try {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(safeCss(css));
      sheets.push(sheet);
    } catch { /* A broken stylesheet must not discard the drawing. */ }
  }
  for (const el of svg.querySelectorAll<HTMLElement>('[style]')) {
    const value = el.getAttribute('style') ?? '';
    el.removeAttribute('style');
    try { el.style.cssText = safeCss(value); } catch { /* ignore a declaration the browser rejects */ }
  }
  const fit = new CSSStyleSheet();
  fit.replaceSync('svg{width:100%;max-width:100%;height:auto;display:block}' + textSelection);
  shadow.adoptedStyleSheets = [...sheets, fit];
}

function mountFrame(host: HTMLElement, markup: string) {
  const frame = document.createElement('iframe');
  frame.title = 'SVG';
  frame.setAttribute('sandbox', 'allow-scripts');
  frame.referrerPolicy = 'no-referrer';
  frame.addEventListener('load', () => frame.contentWindow?.postMessage(markup, '*'), { once: true });
  frame.src = '/svg-frame';
  host.replaceChildren(frame);
  const box = /viewBox=["']\s*[-\d.]+\s+[-\d.]+\s+([-\d.]+)\s+([-\d.]+)/i.exec(markup);
  const width = Number(box?.[1]), height = Number(box?.[2]);
  if (width > 0 && height > 0) host.style.aspectRatio = `${width} / ${height}`;
  else frame.style.minHeight = '160px';
}

export function mountChatFigures(root: Element, figures: ChatFigure[], signal: AbortSignal) {
  for (const host of root.querySelectorAll<HTMLElement>('[data-figure]')) {
    if (host.shadowRoot || host.querySelector('iframe')) continue;
    const figure = figures[Number(host.dataset.figure)];
    if (!figure) continue;
    if (figure.kind === 'frame') mountFrame(host, figure.markup);
    else mountShadow(host, figure.markup);
  }
  const frames = root.querySelectorAll<HTMLIFrameElement>('.chat-figure iframe');
  if (!frames.length) return;
  // Sandboxed SVGs cannot inherit CSS. Send just the two resolved colors without reloading the diagram.
  const syncSelection = () => {
    const style = getComputedStyle(document.documentElement, '::selection');
    const colors = { type: 'text-selection', background: style.backgroundColor, ink: style.color };
    for (const frame of frames) frame.contentWindow?.postMessage(colors, '*');
  };
  for (const frame of frames) frame.addEventListener('load', syncSelection, { signal });
  const observer = new MutationObserver(syncSelection);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-palette'] });
  signal.addEventListener('abort', () => observer.disconnect(), { once: true });
  for (const query of ['(prefers-color-scheme: dark)', '(forced-colors: active)']) {
    matchMedia(query).addEventListener('change', syncSelection, { signal });
  }
  syncSelection();
}

function showDiagram(block: HTMLElement, markup: string, kind: string) {
  const host = document.createElement('span');
  host.className = 'chat-figure';
  host.dataset.kind = kind;
  mountShadow(host, cleanSvg(markup));
  if (host.shadowRoot?.querySelector('svg')) block.replaceWith(host);
}

function dotSource(text: string) {
  const body = text.trim();
  if (/^(?:strict\s+)?(?:di)?graph\b/i.test(body)) return body;
  return `digraph {\n${body}\n}`;
}

let diagramId = 0;

function drawDot(blocks: HTMLElement[], signal: AbortSignal, done: () => void) {
  const worker = new Worker(new URL('./diagram-graphviz.ts', import.meta.url), { type: 'module' });
  let index = 0;
  const timer = setTimeout(stop, 15_000);
  function stop() {
    clearTimeout(timer);
    signal.removeEventListener('abort', stop);
    worker.terminate();
    done();
  }
  signal.addEventListener('abort', stop, { once: true });
  worker.addEventListener('error', stop);
  worker.addEventListener('messageerror', stop);
  worker.onmessage = ({ data }: MessageEvent<string>) => {
    const block = blocks[index++];
    try {
      if (data && !signal.aborted && block.isConnected) showDiagram(block, data, 'dot');
    } catch { /* Keep the source visible. */ }
    if (index === blocks.length) stop();
  };
  try { worker.postMessage(blocks.map(block => dotSource(block.querySelector('code')?.textContent ?? ''))); }
  catch { stop(); }
}

async function drawMermaid(blocks: HTMLElement[], signal: AbortSignal) {
  const { default: mermaid } = await import('mermaid');
  if (signal.aborted) return;
  const dark = document.querySelector('meta[name="color-scheme"]')?.getAttribute('content') === 'dark';
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    // Keep diagrams on the bundled layout engine.
    secure: ['securityLevel', 'startOnLoad', 'layout'],
    layout: 'dagre',
    suppressErrorRendering: true,
    logLevel: 'fatal',
    theme: dark ? 'dark' : 'neutral',
  });
  for (const block of blocks) {
    if (signal.aborted) return;
    const source = block.querySelector('code')?.textContent ?? '';
    const id = `lfm${++diagramId}`;
    try {
      const { svg } = await mermaid.render(id, source);
      if (signal.aborted || !block.isConnected) continue;
      showDiagram(block, svg, 'mermaid');
    } catch {
      document.getElementById(id)?.remove();
    }
  }
}

export async function drawDiagrams(blocks: HTMLElement[], signal: AbortSignal) {
  if (signal.aborted) return;
  const dots = blocks.filter(block => block.dataset.lang === 'dot');
  const diagrams = blocks.filter(block => block.dataset.lang !== 'dot');
  await Promise.all([
    dots.length && new Promise<void>(resolve => drawDot(dots, signal, resolve)),
    diagrams.length && drawMermaid(diagrams, signal),
  ]);
}
