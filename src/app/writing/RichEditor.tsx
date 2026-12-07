import { writingShortcut } from './shortcuts';
import { PageZoom } from './PageZoom';
import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import type { Editor as TiptapEditor } from '@tiptap/core';
import { closeHistory } from '@tiptap/pm/history';
import { findKey, findPlugin } from './find';
import { DraftTools } from './DraftTools';
import { SettingsPicker } from '../SettingsPicker';
import type { WritingCopy } from './copy';
import { blockOffsets, selectedRange, tolerantRange, uniqueRange, type Range, type ReportSelection } from './offsets';
import { localImage, writingEditor } from './editor';
import { WordFormatting, type FirstFormat } from './WordFormatting';
import { FindBar } from './FindBar';
import { WritingIcon } from './WritingIcon';

export type EditorHandle = { selectAll(): void; insertImage(src: string, alt: string): boolean | undefined; flushReport(): void };
const styleValue = (editor: TiptapEditor) => editor.isActive('heading') ? 'h' + editor.getAttributes('heading').level
  : editor.isActive('codeBlock') ? 'codeBlock' : editor.isActive('blockquote') ? 'quote' : 'p';

// Update the toolbar only when its visible state changes.
function toolbarSignature(editor: TiptapEditor) {
  const can = editor.can();
  return [
    editor.isActive('bold') ? 'b' : '-',
    editor.isActive('italic') ? 'i' : '-',
    editor.isActive('underline') ? 'u' : '-',
    editor.isActive('strike') ? 's' : '-',
    editor.isActive('code') ? 'c' : '-',
    editor.isActive('bulletList') ? 'B' : '-',
    editor.isActive('orderedList') ? 'O' : '-',
    editor.isActive('table') ? 'T' : '-',
    editor.isActive('link') ? 'L' : '-',
    styleValue(editor),
    can.undo() ? 'U' : '-',
    can.redo() ? 'R' : '-',
  ].join('');
}

export default forwardRef<EditorHandle, {
  t: WritingCopy; markdown: string; readOnly: boolean; onFormat?: (request: FirstFormat) => void; draftPending: boolean; hasPending: () => boolean;
  onText: (text: string) => void; onChange: (markdown: string) => void; onImageError: () => void; onReport?: ReportSelection;
}>(function DocumentEditor({ t, markdown, readOnly, onFormat, onText, onChange, onImageError, onReport, draftPending, hasPending }, ref) {
  const mount = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState<number>();
  const [pageCount, setPageCount] = useState(1);
  useLayoutEffect(() => {
    const content = mount.current;
    const sheet = content?.parentElement;
    if (!content || !sheet) return;
    // Size the sheet before observing its content.
    const paperHeight = () => Math.max(Math.round(sheet.clientWidth * 297 / 210), 580);
    sheet.style.setProperty('--sheet-height', paperHeight() + 'px');
    // Keep page gutters out of Markdown and undo history.
    const observer = new ResizeObserver(([entry]) => {
      if (!sheet.clientWidth) return;
      const style = getComputedStyle(sheet);
      const inset = parseFloat(style.paddingTop);
      const gap = parseFloat(style.getPropertyValue('--page-gap'));
      // Tables cannot split across gutters.
      const tallest = [...content.querySelectorAll('table')].reduce((max, table) => Math.max(max, table.offsetHeight), 0);
      const height = Math.max(paperHeight(), tallest + 2 * inset + 2);
      const count = Math.max(1, Math.ceil((entry.contentRect.height + 2 * inset + gap - 0.5) / (height + gap)));
      sheet.style.setProperty('--sheet-height', height + 'px');
      sheet.style.minHeight = (height * count + gap * (count - 1)) + 'px';
      setPageCount(count);
    });
    observer.observe(content);
    return () => observer.disconnect();
  }, []);
  const editor = useRef<TiptapEditor | undefined>(undefined);
  const emitted = useRef(markdown);
  const [, setToolbar] = useState('');
  const [findOpen, setFindOpen] = useState(false);
  const [term, setTerm] = useState('');
  const [replacement, setReplacement] = useState('');
  const [active, setActive] = useState(0);
  const [count, setCount] = useState(0);
  const findInput = useRef<HTMLInputElement>(null);
  const findButton = useRef<HTMLButtonElement>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const [matchCase, setMatchCase] = useState(false);
  const [wholeWord, setWholeWord] = useState(false);

  function showFind() {
    const state = editor.current?.state;
    if (state && !state.selection.empty && state.selection.to - state.selection.from <= 4096) {
      const { from, to } = state.selection;
      const text = state.doc.textBetween(from, to, '\n');
      if (text && !text.includes('\n')) setTerm(text);
    }
    setFindOpen(true);
    requestAnimationFrame(() => findInput.current?.select());
  }
  const report = useRef(onReport);
  report.current = onReport;
  const change = useRef(onChange);
  change.current = onChange;
  const latest = useRef(markdown);
  latest.current = markdown;
  const pendingSave = useRef(hasPending);
  pendingSave.current = hasPending;

  const pending = useRef<TiptapEditor | undefined>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const cache = useRef<{ doc: TiptapEditor['state']['doc']; full: string; spans?: Range[] }>(undefined);
  const emit = useCallback(() => {
    clearTimeout(timer.current);
    const target = pending.current;
    pending.current = undefined;
    if (!target || target.isDestroyed || !report.current) return;
    const { doc, selection } = target.state;
    if (selection.empty) { report.current(); return; }
    const full = emitted.current;
    // Selection changes reuse the immutable document's Markdown offsets.
    if (cache.current?.doc !== doc || cache.current.full !== full) {
      const blocks: string[] = [];
      doc.forEach(node => blocks.push(target.markdown!.serialize(node.toJSON())));
      cache.current = { doc, full, spans: blocks.join('\n\n') === full ? blockOffsets(blocks) : undefined };
    }
    const index = Math.min(doc.childCount - 1, selection.$from.index(0));
    const block = doc.child(index);
    const blockText = block.textBetween(0, block.content.size, ' ');
    const span = cache.current.spans?.[index];
    const paragraph = span ? tolerantRange(full, blockText, span.start, span.end) ?? span : uniqueRange(full, blockText);
    const text = doc.textBetween(selection.from, selection.to, ' ');
    const prefix = selection.$from.depth ? doc.textBetween(selection.$from.start(1), selection.from, ' ') : '';
    const withinBlock = selection.$to.index(0) === index;
    const picked = selectedRange(full, text, prefix, withinBlock ? paragraph : undefined);
    report.current(picked ? { ...picked, source: full } : null);
  }, []);
  const scheduleReport = useCallback((target: TiptapEditor, settle = true) => {
    if (!report.current) return;
    pending.current = target;
    clearTimeout(timer.current);
    if (!settle) { emit(); return; }
    timer.current = setTimeout(emit, 180);
  }, [emit]);

  useEffect(() => {
    if (!mount.current) return;
    const instance = writingEditor(latest.current, mount.current, next => {
      const value = next.getMarkdown();
      emitted.current = value;
      change.current(value);
    }, 'markdown', {
      label: t.document,
      find: findPlugin(),
      keyDown: (event, next) => {
        if (event.isComposing || event.keyCode === 229) return false;
        if (writingShortcut(event, 'f')) { event.preventDefault(); showFind(); return true; }
        if (writingShortcut(event, 'k')) { event.preventDefault(); link(); return true; }
        if (event.key === 'Tab' && !event.ctrlKey && !event.metaKey && !event.altKey) {
          const list = next.isActive('listItem');
          if (!list) return false;
          event.preventDefault();
          if (event.shiftKey) next.chain().focus().liftListItem('listItem').run();
          else next.chain().focus().sinkListItem('listItem').run();
          return true;
        }
        return false;
      },
    });
    editor.current = instance;
    instance.on('transaction', ({ transaction }) => {
      if (transaction.docChanged || transaction.selectionSet || transaction.storedMarksSet) {
        setToolbar(toolbarSignature(instance));
        scheduleReport(instance);
      }
      const results = findKey.getState(instance.state);
      if ((results?.term && transaction.docChanged) || transaction.getMeta(findKey)) {
        setCount(results?.matches.length ?? 0);
        setActive(results?.active ?? 0);
      }
    });
    setToolbar(toolbarSignature(instance));
    return () => { instance.destroy(); editor.current = undefined; };
  }, [emit, scheduleReport, t.document]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const doc = editor.current?.state.doc;
      if (doc) onText(doc.textBetween(0, doc.content.size, '\n'));
    }, 180);
    return () => clearTimeout(timer);
  }, [markdown, onText]);

  // React may render an earlier draft while the editor is already handling the next input.
  useEffect(() => {
    const instance = editor.current;
    if (!instance || markdown === emitted.current) return;
    if (draftPending || pendingSave.current() || instance.view.composing) return;
    // Ignore trailing whitespace changes to preserve the caret.
    if (markdown.trimEnd() === emitted.current.trimEnd()) { emitted.current = markdown; scheduleReport(instance, false); return; }
    emitted.current = markdown;
    instance.commands.setContent(markdown, { contentType: 'markdown', emitUpdate: false });
    setToolbar(toolbarSignature(instance));
    scheduleReport(instance, false);
  }, [markdown, draftPending, scheduleReport]);

  useEffect(() => {
    const instance = editor.current;
    if (!instance) return;
    instance.view.dispatch(instance.state.tr.setMeta(findKey, { term: findOpen ? term : '', matchCase, wholeWord }));
    if (findOpen && term) revealHit(instance);
  }, [term, findOpen, matchCase, wholeWord, t.document]);

  const reporting = !!onReport;
  useEffect(() => {
    if (reporting && editor.current) scheduleReport(editor.current, false);
    return () => clearTimeout(timer.current);
  }, [reporting, scheduleReport, t.document]);

  useImperativeHandle(ref, () => ({
    selectAll: () => editor.current?.chain().focus().selectAll().run(),
    insertImage: (src, alt) => editor.current?.chain().focus().setImage({ src, alt }).run(),
    flushReport: emit,
  }), [emit]);

  function revealHit(instance: TiptapEditor) {
    const scroller = mount.current?.closest('.writing-page-scroll');
    const hit = instance.view.dom.querySelector('.writing-find-hit.is-active');
    if (!scroller || !hit) return;
    const bounds = scroller.getBoundingClientRect();
    const box = hit.getBoundingClientRect();
    if (box.top < bounds.top || box.bottom > bounds.bottom) scroller.scrollTop += box.top - bounds.top - bounds.height / 2;
  }

  function step(delta: number) {
    const instance = editor.current;
    if (!instance) return;
    const results = findKey.getState(instance.state);
    if (!results?.matches.length) return;
    const length = results.matches.length;
    instance.view.dispatch(instance.state.tr.setMeta(findKey, { active: (results.active + delta + length) % length }));
    revealHit(instance);
  }

  function replaceMatches(all: boolean) {
    const instance = editor.current;
    if (!instance || readOnly) return;
    const results = findKey.getState(instance.state);
    if (!results?.matches.length) return;
    const matches = all ? results.matches : [results.matches[results.active]];
    const tr = closeHistory(instance.state.tr).setMeta('writing-replace', true);
    for (let index = matches.length - 1; index >= 0; index--) {
      const { start, end } = matches[index];
      if (replacement) tr.replaceWith(start, end, instance.schema.text(replacement, tr.doc.nodeAt(start)?.marks));
      else tr.delete(start, end);
    }
    instance.view.dispatch(tr);
    revealHit(instance);
  }

  const live = editor.current;
  const value = live ? styleValue(live) : 'p';

  const levels = [1, 2, 3, 4, 5, 6] as const;
  const styles = [
    { value: 'p', label: t.styleParagraph },
    ...levels.map(level => ({ value: 'h' + level, label: level === 1 ? t.styleHeading1 : t.styleHeading2.replace('2', String(level)) })),
    { value: 'codeBlock', label: t.codeBlock },
    { value: 'quote', label: t.styleQuote },
  ];

  // Leave quotes before applying a block style.
  function leaveQuote(instance: TiptapEditor) {
    if (instance.isActive('blockquote')) instance.chain().focus().toggleBlockquote().run();
  }

  function applyStyle(next: string) {
    const instance = editor.current;
    if (!instance) return;
    if (next === 'quote') { instance.chain().focus().toggleBlockquote().run(); return; }
    leaveQuote(instance);
    const chain = instance.chain().focus();
    const level = levels.find(level => next === 'h' + level);
    if (level) chain.setHeading({ level }).run();
    else if (next === 'codeBlock') chain.setCodeBlock().run();
    else chain.setParagraph().run();
  }

  function toggle(kind: 'bold' | 'italic' | 'underline' | 'strike' | 'code' | 'bulletList' | 'orderedList') {
    const instance = editor.current;
    if (!instance) return;
    if (kind === 'bulletList' || kind === 'orderedList') leaveQuote(instance);
    const chain = instance.chain().focus();
    if (kind === 'bulletList') chain.toggleBulletList().run();
    else if (kind === 'orderedList') chain.toggleOrderedList().run();
    else chain.toggleMark(kind).run();
  }

  function link() {
    const instance = editor.current;
    if (!instance) return;
    const previous = instance.getAttributes('link').href as string | undefined;
    const answer = window.prompt(t.linkPrompt, previous ?? 'https://');
    if (answer === null) return;
    if (!answer.trim()) { instance.chain().focus().extendMarkRange('link').unsetLink().run(); return; }
    const href = answer.trim();
    if (!previous && instance.state.selection.empty) {
      if (instance.can().setLink({ href })) instance.chain().focus().insertContent({
        type: 'text', text: href, marks: [{ type: 'link', attrs: { href } }],
      }).run();
      return;
    }
    instance.chain().focus().extendMarkRange('link').setLink({ href }).run();
  }

  const pressed = (kind: string) => live?.isActive(kind) ?? false;
  const can = live?.can();

  return <>
    {onFormat && <WordFormatting t={t} ready={!!live && !readOnly} apply={action => {
      if (!live) return false;
      const { doc, selection } = live.state;
      const paragraphs: string[] = [];
      const starts: number[] = [];
      doc.descendants((node, position) => {
        if (!node.isTextblock) return;
        starts.push(position + 1);
        paragraphs.push(node.textContent);
      });
      const at = (pos: number) => {
        const index = starts.findLastIndex(start => start <= pos);
        return { index, offset: pos - starts[index] };
      };
      if (!paragraphs.length) return false;
      // Select All includes the document boundaries.
      const start = at(Math.max(selection.from, starts[0]));
      const end = at(Math.min(selection.to, starts.at(-1)! + paragraphs.at(-1)!.length));
      if (start.index < 0 || end.offset > paragraphs[end.index].length) return false;
      const focusEditor = live.view.hasFocus() || !document.documentElement.hasAttribute('data-touch-input');
      onFormat({ action, paragraphs, start, end, focusEditor });
      return true;
    }}/>}
    <div className="writing-format-bar" role="toolbar" aria-label={t.formatting}
      // Keep the selection when pressing a toolbar button.
      onMouseDown={event => { if ((event.target as HTMLElement).closest('button')) event.preventDefault(); }}>
      <SettingsPicker variant="field" label={t.styleLabel} value={value} options={styles} onChange={applyStyle}/>
      <span className="writing-format-divider" aria-hidden="true"/>
      <div className="writing-format-scroll">
        <button type="button" className="button writing-format is-bold" aria-label={t.fmtBold} title={t.fmtBold} aria-pressed={pressed('bold')} onClick={() => toggle('bold')}><span aria-hidden="true">B</span></button>
        <button type="button" className="button writing-format is-italic" aria-label={t.fmtItalic} title={t.fmtItalic} aria-pressed={pressed('italic')} onClick={() => toggle('italic')}><span aria-hidden="true">I</span></button>
        <button type="button" className="button writing-format is-underline" aria-label={t.fmtUnderline} title={t.fmtUnderline} aria-pressed={pressed('underline')} onClick={() => toggle('underline')}><span aria-hidden="true">U</span></button>
        <button type="button" className="button writing-format is-strike" aria-label={t.fmtStrike} title={t.fmtStrike} aria-pressed={pressed('strike')} onClick={() => toggle('strike')}><span aria-hidden="true">S</span></button>
        <button type="button" className="button writing-format is-code" aria-label={t.fmtCode} title={t.fmtCode} aria-pressed={pressed('code')} onClick={() => toggle('code')}><span aria-hidden="true">{'</>'}</span></button>
        <span className="writing-format-divider" aria-hidden="true"/>
        <button type="button" className="button writing-format" aria-label={t.fmtBullet} title={t.fmtBullet} aria-pressed={pressed('bulletList')} onClick={() => toggle('bulletList')}><WritingIcon name="bulletList"/></button>
        <button type="button" className="button writing-format" aria-label={t.fmtNumbered} title={t.fmtNumbered} aria-pressed={pressed('orderedList')} onClick={() => toggle('orderedList')}><WritingIcon name="orderedList"/></button>
        <button type="button" className="button writing-format" aria-label={t.fmtLink} title={t.fmtLink} aria-pressed={pressed('link')} onClick={link}><WritingIcon name="link"/></button>
        {!readOnly && <>
          <button type="button" className="button writing-format" aria-label={t.image} title={t.image} disabled={!live}
            onClick={() => imageInput.current?.click()}><WritingIcon name="image"/></button>
          <input ref={imageInput} hidden type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={event => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            const instance = editor.current;
            if (!file || !instance) return;
            void localImage(file).then(src => {
              if (!instance.isDestroyed && instance.isEditable) instance.chain().focus().setImage({ src, alt: file.name }).run();
            }).catch(onImageError);
          }}/>
        </>}
        <span className="writing-format-divider" aria-hidden="true"/>
        <DraftTools editor={live} t={t}/>
        <button type="button" className="button writing-format" aria-label={t.horizontalRule} title={t.horizontalRule}
          onClick={() => live?.chain().focus().setTextSelection(live.state.selection.to).setHorizontalRule().run()}><WritingIcon name="rule"/></button>
        <button type="button" className="button writing-format" aria-label={t.clearFormat} title={t.clearFormat}
          onClick={() => live?.chain().focus().unsetAllMarks().run()}><WritingIcon name="clearFormat"/></button>
        <span className="writing-format-divider" aria-hidden="true"/>
        <button type="button" className="button writing-format" aria-label={t.undo} title={t.undo} disabled={!can?.undo()} onClick={() => editor.current?.chain().focus().undo().run()}><WritingIcon name="undo"/></button>
        <button type="button" className="button writing-format" aria-label={t.redo} title={t.redo} disabled={!can?.redo()} onClick={() => editor.current?.chain().focus().redo().run()}><WritingIcon name="redo"/></button>
        <span className="writing-format-divider" aria-hidden="true"/>
        <button type="button" ref={findButton} className="button writing-format" aria-label={t.find} title={t.find} aria-expanded={findOpen} onClick={() => findOpen ? setFindOpen(false) : showFind()}><WritingIcon name="search"/></button>
      </div>
    </div>
    {findOpen && <FindBar t={t} findInput={findInput} term={term} setTerm={setTerm} count={count} active={active}
      step={step} replacement={replacement} setReplacement={setReplacement} replaceOne={() => replaceMatches(false)} replaceEvery={() => replaceMatches(true)}
      matchCase={matchCase} setMatchCase={setMatchCase} wholeWord={wholeWord} setWholeWord={setWholeWord}
      close={() => {
        setFindOpen(false);
        if (document.documentElement.hasAttribute('data-touch-input')) findButton.current?.focus({ preventScroll: true });
        else editor.current?.commands.focus();
      }}/>}
    <PageZoom zoom={zoom ?? 1} setZoom={setZoom} auto={() => setZoom(undefined)} isFit={zoom === undefined}/>
    <div className="writing-page-scroll" onKeyDown={event => {
      if (event.key === 'Escape' && !event.nativeEvent.isComposing && event.keyCode !== 229) setFindOpen(false);
    }}>
      <div className="writing-page-sheet" style={zoom ? { zoom, width: `min(${zoom * 100}%, 794px)` } : undefined} onClick={event => {
        if (event.target === event.currentTarget) live?.commands.focus('end');
      }}>
        {Array.from({ length: pageCount - 1 }, (_, index) => <div key={index} className="writing-page-break" aria-hidden="true"/>)}
        <div className="writing-editor" data-readonly={readOnly || undefined} ref={mount}/>
      </div>
    </div>
  </>;
});
