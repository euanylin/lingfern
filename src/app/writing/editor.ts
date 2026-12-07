import { Editor, Extension, mergeAttributes } from '@tiptap/core';
import type { Plugin } from '@tiptap/pm/state';
import StarterKit from '@tiptap/starter-kit';
import { Markdown } from '@tiptap/markdown';
import { TableKit } from '@tiptap/extension-table';
import Image from '@tiptap/extension-image';
import { Mathematics } from '@tiptap/extension-mathematics';
import DOMPurify from 'dompurify';

const raster = /^data:image\/(?:png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i;
const safeLink = (value: string) => /^(?:https?:\/\/|mailto:|#)/i.test(value.trim());
const LocalImage = Image.extend({
  renderHTML({ HTMLAttributes }) {
    const { src, ...attrs } = HTMLAttributes;
    return ['img', mergeAttributes(this.options.HTMLAttributes, attrs, raster.test(src ?? '') ? { src } : {})];
  },
}).configure({ allowBase64: true });

export function cleanWritingHtml(html: string) {
  const fragment = DOMPurify.sanitize(html, {
    RETURN_DOM_FRAGMENT: true,
    ALLOWED_TAGS: ['p', 'br', 'strong', 'b', 'em', 'i', 's', 'del', 'u', 'a', 'img', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'blockquote', 'pre', 'code', 'hr', 'table', 'thead', 'tbody', 'tr', 'td', 'th', 'div', 'span'],
    ALLOWED_ATTR: ['href', 'src', 'alt', 'title', 'start', 'colspan', 'rowspan', 'data-type', 'data-latex'],
    ALLOW_DATA_ATTR: false,
  });
  if (!fragment) return '';
  for (const link of fragment.querySelectorAll('a')) if (!safeLink(link.getAttribute('href') ?? '')) link.removeAttribute('href');
  for (const image of fragment.querySelectorAll('img')) if (!raster.test(image.getAttribute('src') ?? '')) image.removeAttribute('src');
  const wrapper = globalThis.document.createElement('div');
  wrapper.appendChild(fragment);
  return wrapper.innerHTML;
}

type WritingEditorOptions = {
  find?: Plugin;
  keyDown?: (event: KeyboardEvent, editor: Editor) => boolean;
  label?: string;
};
export function writingEditor(content: string, element: HTMLElement | null, update?: (editor: Editor) => void, contentType: 'markdown' | 'html' = 'markdown', options: WritingEditorOptions = {}) {
  const holder: { current?: Editor } = {};
  const instance = new Editor({
    injectCSS: false,
    element, content: contentType === 'html' ? cleanWritingHtml(content) : content,
    contentType,
    extensions: [
      StarterKit.configure({ link: { openOnClick: false, isAllowedUri: safeLink }, dropcursor: false }),
      Markdown, TableKit, LocalImage, Mathematics.configure({ katexOptions: { trust: false, maxExpand: 100, maxSize: 20 } }),
      ...(options.find ? [Extension.create({ name: 'writingFind', addProseMirrorPlugins: () => [options.find!] })] : []),
    ],
    editorProps: {
      transformPastedHTML: cleanWritingHtml,
      attributes: { dir: 'auto', autocomplete: 'off', role: 'textbox', 'aria-multiline': 'true', ...(options.label ? { 'aria-label': options.label } : {}) },
      handleKeyDown: (_view, event) => holder.current ? options.keyDown?.(event, holder.current) ?? false : false,
    },
    onUpdate: ({ editor }) => update?.(editor),
  });
  holder.current = instance;
  return instance;
}

export async function localImage(file: File) {
  if (file.size > 768_000 || !/^image\/(png|jpeg|webp|gif)$/.test(file.type)) throw new Error('WRITING_IMAGE');
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string' && raster.test(reader.result) ? resolve(reader.result) : reject(new Error('WRITING_IMAGE'));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
