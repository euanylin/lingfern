import { createDocument, generateHTML, getSchema, getText, getTextSerializersFromSchema, mergeAttributes } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { MarkdownManager } from '@tiptap/markdown';
import { TableKit } from '@tiptap/extension-table';
import Image from '@tiptap/extension-image';
import { BlockMath, InlineMath } from '@tiptap/extension-mathematics';
import DOMPurify from 'dompurify';

const raster = /^data:image\/(?:png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i;
const safeLink = (value: string) => /^(?:https?:\/\/|mailto:|#)/i.test(value.trim());
const LocalImage = Image.extend({
  renderHTML({ HTMLAttributes }) {
    const { src, ...attrs } = HTMLAttributes;
    return ['img', mergeAttributes(this.options.HTMLAttributes, attrs, raster.test(src ?? '') ? { src } : {})];
  },
}).configure({ allowBase64: true });

export function escapeParagraphIndent(value: string) {
  // Leading ASCII whitespace can otherwise make literal text an indented code block.
  return value.replace(/^[ \t]+(?=\S)/gm, indent =>
    indent.replace(/ /g, '&#32;').replace(/\t/g, '&#9;'));
}

function protectParagraphMarkdown(value: string) {
  // Tiptap's text serialization escapes inline markers, but not headings,
  // ordered lists, bullet lists or setext/thematic lines in a paragraph.
  const literalTables = value.replace(/^[ \t|:-]+$/gm, line => line.includes('-') ? line.replaceAll('|', '\\|') : line);
  return escapeParagraphIndent(literalTables).replace(/^(#{1,6}(?=[ \t\n]|$)|[-+](?=[ \t\n]|$)|(?=[-=]+[ \t]*$)[-=]|\d{1,9}[.)](?=[ \t\n]|$))/gm,
    marker => marker.slice(0, -1) + '\\' + marker.at(-1));
}

const WritingStarterKit = StarterKit.extend({
  addExtensions() {
    return this.parent?.().map(extension => extension.name !== 'paragraph' ? extension : extension.extend({
      renderMarkdown(node, helpers, context) {
        const rendered = this.parent?.(node, helpers, context) ?? '';
        // Inline code has its own literal serialization. Do not rewrite a
        // multiline code span that contains a line resembling block syntax.
        if (node.content?.some((child: { text?: string; marks?: { type: string }[] }) =>
          child.text?.includes('\n') && child.marks?.some(mark => mark.type === 'code'))) return rendered;
        return protectParagraphMarkdown(rendered);
      },
    })) ?? [];
  },
});

export function cleanWritingHtml(html: string, fromWord = false, printing = false) {
  const fragment = DOMPurify.sanitize(html, {
    RETURN_DOM_FRAGMENT: true,
    ALLOWED_TAGS: ['p', 'br', 'strong', 'b', 'em', 'i', 's', 'del', 'u', 'a', 'img', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'blockquote', 'pre', 'code', 'hr', 'table', 'thead', 'tbody', 'tr', 'td', 'th', 'div', 'span'],
    ALLOWED_ATTR: ['href', 'src', 'alt', 'title', 'start', 'colspan', 'rowspan', 'data-type', 'data-latex'],
    ALLOW_DATA_ATTR: false,
  });
  if (!fragment) return '';
  for (const link of fragment.querySelectorAll('a')) if (!safeLink(link.getAttribute('href') ?? '')) link.removeAttribute('href');
  for (const image of fragment.querySelectorAll('img')) {
    const src = image.getAttribute('src') ?? '';
    if (!raster.test(src) && !(printing && /^data:image\/(?:svg\+xml|bmp);base64,[a-z0-9+/=]+$/i.test(src))) image.removeAttribute('src');
    // Word wraps standalone images in a paragraph. Our block image would leave it empty.
    const parent = image.parentElement;
    if (fromWord && parent?.tagName === 'P' && parent.childNodes.length === 1) parent.replaceWith(image);
  }
  // Only restore an intact scene break. Text edited in Word must stay visible.
  if (fromWord) for (const marker of fragment.querySelectorAll('p[data-type="scene-break"]')) {
    if (!marker.childElementCount && marker.textContent === '* * *') marker.replaceWith(document.createElement('hr'));
  }
  const wrapper = globalThis.document.createElement('div');
  wrapper.appendChild(fragment);
  return wrapper.innerHTML;
}

// In "$5 a day and $10 at night" the second price starts with another
// dollar sign. Keep actual delimited math ($5$) intact.
const mathTokenizer = InlineMath.config.markdownTokenizer!;
const proseMath = InlineMath.extend({
  markdownTokenizer: {
    ...mathTokenizer,
    tokenize(src, tokens, helpers) {
      if (/^\$\d[^$\n]*\s\$\d/.test(src)) return;
      return mathTokenizer.tokenize(src, tokens, helpers);
    },
  },
});
const katexOptions = { trust: false, maxExpand: 100, maxSize: 20 };

// Import and export only. No editor instance, editable DOM or input handlers.
const extensions = [
  WritingStarterKit.configure({ link: { openOnClick: false, isAllowedUri: safeLink }, dropcursor: false }),
  TableKit, LocalImage, BlockMath.configure({ katexOptions }), proseMath.configure({ katexOptions }),
];
const converter = new MarkdownManager({ extensions });
const schema = getSchema(extensions);

export function htmlToMarkdown(html: string, fromWord = false) {
  const doc = createDocument(cleanWritingHtml(html, fromWord), schema, { preserveWhitespace: fromWord ? 'full' : false });
  return converter.serialize(doc.toJSON());
}

export function markdownToHtml(markdown: string) {
  // Word needs a paragraph to anchor the caret in an empty document.
  return generateHTML(converter.parse(markdown), extensions) || '<p></p>';
}

// Compare ProseMirror documents, including marks. Markdown delimiters and
// whitespace alone can change the source without changing the page at all.
export function visibleWritingChange(before: string, after: string, selection: boolean) {
  const next = schema.nodeFromJSON(converter.parse(after));
  if (next.eq(schema.nodeFromJSON(converter.parse(before)))) return false;
  if (selection || /[^\s\p{Cf}]/u.test(next.textContent)) return true;
  let content = false;
  next.descendants(node => {
    if (node.type.name === 'image' && raster.test(node.attrs.src) || node.attrs.latex?.trim()) content = true;
  });
  return content;
}

export function plainText(markdown: string) {
  return getText(schema.nodeFromJSON(converter.parse(markdown)), {
    blockSeparator: '\n\n', textSerializers: getTextSerializersFromSchema(schema),
  });
}
