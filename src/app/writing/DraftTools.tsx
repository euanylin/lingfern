import { useId, useLayoutEffect, useRef, useState } from 'react';
import type { Editor } from '@tiptap/core';
import { closeHistory } from '@tiptap/pm/history';
import { dismissOnScroll, pickerMenuPosition } from '../SettingsPicker';
import type { WritingCopy } from './copy';
import { WritingIcon } from './WritingIcon';

export function DraftTools({ editor, t }: { editor?: Editor; t: WritingCopy }) {
  const id = useId();
  const anchor = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<'table' | 'outline'>();
  useLayoutEffect(() => {
    const popup = menu.current;
    const button = anchor.current;
    if (!popup || !open || !button) return;
    popup.showPopover();
    const position = () => {
      const bounds = button.getBoundingClientRect();
      const visual = window.visualViewport;
      const viewport = { left: visual?.offsetLeft ?? 0, top: visual?.offsetTop ?? 0,
        width: visual?.width ?? innerWidth, height: visual?.height ?? innerHeight };
      popup.style.maxHeight = Math.max(44, Math.min(360, Math.max(bounds.top - viewport.top, viewport.height + viewport.top - bounds.bottom) - 12)) + 'px';
      const pos = pickerMenuPosition(bounds, popup.getBoundingClientRect(), viewport, button.matches(':dir(rtl)') ? 'right' : 'left');
      popup.style.left = pos.left + 'px';
      popup.style.top = pos.top + 'px';
    };
    position();
    const observer = new ResizeObserver(position);
    observer.observe(popup);
    observer.observe(popup.parentElement!);
    const stop = dismissOnScroll(popup, () => popup.hidePopover());
    window.visualViewport?.addEventListener('resize', position);
    (popup.querySelector('button') ?? popup).focus({ preventScroll: true });
    return () => {
      observer.disconnect();
      stop();
      window.visualViewport?.removeEventListener('resize', position);
    };
  }, [open]);

  const headings: { text: string; level: number; pos: number }[] = [];
  if (open === 'outline') editor?.state.doc.descendants((node, pos) => {
    if (node.type.name === 'heading' && node.textContent.trim()) headings.push({ text: node.textContent, level: node.attrs.level, pos: pos + 1 });
  });
  function insertTable(rows: number, cols: number) {
    if (!editor) return;
    editor.view.dispatch(closeHistory(editor.state.tr));
    if (editor.chain().focus().setTextSelection(editor.state.selection.to).insertTable({ rows, cols, withHeaderRow: true }).run()) {
      menu.current?.hidePopover();
    }
  }
  const inTable = editor?.isActive('table');
  const actions = [
    [t.addRow, 'addRowAfter'], [t.addColumn, 'addColumnAfter'], [t.deleteRow, 'deleteRow'],
    [t.deleteColumn, 'deleteColumn'], [t.deleteTable, 'deleteTable'],
  ] as const;
  return <>
    {(['table', 'outline'] as const).map(tool => <button key={tool} className="button writing-format" type="button"
      aria-label={t[tool]} title={t[tool]} aria-expanded={open === tool} aria-controls={id} disabled={!editor}
      popoverTarget={id} onClick={event => {
        event.preventDefault();
        anchor.current = event.currentTarget;
        if (open === tool) menu.current?.hidePopover();
        else setOpen(tool);
      }}><WritingIcon name={tool}/></button>)}
    <div ref={menu} id={id} className="writing-choices writing-draft-tools" popover="auto" tabIndex={-1}
      onKeyDown={event => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.currentTarget.hidePopover();
        anchor.current?.focus({ preventScroll: true });
      }}
      onToggle={event => { if (event.newState === 'closed') setOpen(undefined); }}>
      {open === 'outline' && (headings.length ? headings.map(({ text, level, pos }) =>
        <button key={pos} type="button" className="writing-file-row" onClick={() => {
          menu.current?.hidePopover();
          editor?.chain().focus().setTextSelection(pos).scrollIntoView().run();
        }}><small>H{level}</small><bdi>{text}</bdi></button>) : <p>{t.emptyOutline}</p>)}
      {open === 'table' && editor && (inTable ? actions.map(([label, command]) =>
        <button key={command} type="button" className="writing-file-row" disabled={!editor.can()[command]()}
          onClick={() => {
            editor.view.dispatch(closeHistory(editor.state.tr));
            if (editor.chain().focus()[command]().run()) menu.current?.hidePopover();
          }}>{label}</button>)
        : <>
          {[2, 3, 4].map(cols => <button key={cols} type="button" className="writing-file-row"
            onClick={() => insertTable(3, cols)}>{t.insertTable} · 3 × {cols}</button>)}
          <form autoComplete="off" onSubmit={event => {
            event.preventDefault();
            const fields = new FormData(event.currentTarget);
            insertTable(Number(fields.get('rows')), Number(fields.get('cols')));
          }}>
            <label>{t.tableRows}<input name="rows" type="number" autoComplete="off" min="1" max="100" required defaultValue="3"/></label>
            <label>{t.tableColumns}<input name="cols" type="number" autoComplete="off" min="1" max="63" required defaultValue="3"/></label>
            <button type="submit" className="button">{t.insertTable}</button>
          </form>
        </>)}
    </div>
  </>;
}
