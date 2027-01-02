import { isImeKey } from '../ime';
import { writingShortcut } from './shortcuts';
import { dismissOnScroll, fitPickerPopover } from '../SettingsPicker';
import { PageZoom, writingPageFit } from './PageZoom';
import { memo, useCallback, useEffect, useEffectEvent, useId, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { closeModal, isBackdropClick, showModal } from '../modal';
import type { DocxEditorInstance, Editor } from '@docx-editor.dev/core';
import { DocxEditor, LocaleProvider, useDocumentSearch, useDocxEditor, useOpenFailure, useTranslation, useZoom, type DocxEditorImageInsertErrorDialogProps, type DocxEditorPopups } from '@docx-editor.dev/react';
import type { TranslationKey } from '@docx-editor.dev/i18n';
import '@docx-editor.dev/core/styles/editor.css';
import './word-workspace.css';
import type { Locale } from '../../shared/locale';
import { wordMime } from '../../shared/writing';
import { downloadBlob } from '../downloadTextFile';
import { fileStem } from './files';
import type { WritingCopy } from './copy';
import { wordWriter, type WordWriter } from './nativeWordPackage';
import { ChartButton, ChartPanel, WordChart } from './WordChart';
import { FindBar } from './FindBar';
import { WritingIcon } from './WritingIcon';
import { WordFormatting, WordToolbarScroll } from './WordFormatting';
import { applyFormat } from './wordFormatActions';
import type { PageHandle } from './WordWorkspace';
import type { ReportSelection } from './offsets';
import { WordEditUnsupported } from './wordRoundTrip';
import { clipboardPictures, insertWordImage, wordImageAccept } from './wordImages';
import { wordLocale } from './wordLocale';

const { Menu, Toolbar } = DocxEditor;
const popups: DocxEditorPopups = {
  imageInsertError: props => <WordErrorDialog {...props}/>,
  hyperlink: props => <DocxEditor.HyperLink {...props}/>,
  equation: () => <DocxEditor.Equation/>,
  contextMenu: props => <DocxEditor.ContextMenu {...props}/>,
  contentControl: props => <DocxEditor.ContentControl {...props}/>,
};

// Word shares this popup with clipboard errors, which supply their own title.
function WordErrorDialog({ title, message, onClose }: DocxEditorImageInsertErrorDialogProps) {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  useLayoutEffect(() => { showModal(dialog.current); }, []);
  const dismiss = () => closeModal(dialog.current, onClose);
  return createPortal(<dialog ref={dialog} className="update-confirm-dialog" role="alertdialog"
    aria-labelledby={heading} aria-describedby={heading + '-message'}
    onCancel={event => { event.preventDefault(); dismiss(); }}
    onClick={event => { if (isBackdropClick(event)) dismiss(); }}
    onKeyDown={event => event.stopPropagation()}>
    <h2 id={heading}>{title ?? t('imageInsert.errors.title')}</h2>
    <p id={heading + '-message'}>{message}</p>
    <div className="update-confirm-actions">
      <button className="button" type="button" onClick={dismiss}>{t('common.close')}</button>
    </div>
  </dialog>, document.body);
}

function WordFind({ t, close }: { t: WritingCopy; close: () => void }) {
  const editor = useDocxEditor();
  const input = useRef<HTMLInputElement>(null);
  const [replacement, setReplacement] = useState('');
  const [refused, setRefused] = useState(false);
  const search = useDocumentSearch();
  useEffect(() => { input.current?.focus(); }, []);
  function replace(all: boolean) {
    const match = search.activeMatch ?? search.matches[0];
    if (!editor || !match || search.isPending) return;
    const result = all
      ? editor.exec({ type: 'replaceAllMatches', query: search.query, text: replacement, matchCase: search.matchCase, wholeWord: search.wholeWord })
      : editor.exec({ type: 'replaceMatch', match, text: replacement });
    setRefused(!result.ok || !!result.replacements?.skipped);
    search.find(search.query, { selectFirst: true });
  }
  return <>
    <FindBar t={t} findInput={input} term={search.query} setTerm={value => { setRefused(false); search.setQuery(value); }}
      count={search.isPending ? 0 : search.matches.length} active={Math.max(0, search.activeIndex)}
      matchCase={search.matchCase} setMatchCase={search.setMatchCase} wholeWord={search.wholeWord} setWholeWord={search.setWholeWord}
      truncated={search.truncated} pending={search.isPending}
      step={direction => search.goTo((Math.max(0, search.activeIndex) + direction + search.matches.length) % search.matches.length)}
      replacement={replacement} setReplacement={setReplacement} replaceOne={() => replace(false)} replaceEvery={() => replace(true)}
      close={() => { search.clear(); close(); }}/>
    {refused && <p className="error" role="alert">{t.wordEditUnsupported}</p>}
  </>;
}

// Word mounts its own dialogs asynchronously.
const wordPopup = [
  '.docx-menubar__menu', '.docx-toolbar__menu', '.docx-toolbar__mode-menu', '.docx-toolbar__more-panel',
  '.docx-toolbar__swatch-popup', '.docx-toolbar__alignment-popup', '.docx-editor-toolbar__alignment-popup', '.docx-toolbar__line-spacing-menu',
  '.docx-toolbar__image-wrap-menu', '.docx-toolbar__reviewers-menu', '.docx-toolbar__table-insert-menu',
  '.docx-toolbar__chart-insert-menu', '.docx-hf-chrome__options-menu', '.docx-notes-menu',
  '.docx-contextmenu', '.docx-content-control-menu', '.docx-content-control-widget-popup', '.docx-review__comment-menu-panel',
].join(',');
const wordFields = ':is(form, input:not([type=file], [type=hidden], [type=checkbox], [type=radio], [type=range]), textarea, select, [contenteditable=true]):not([autocomplete=off])';
function disableAutofill(root: Element) {
  if (root.matches(wordFields)) root.setAttribute('autocomplete', 'off');
  for (const field of root.querySelectorAll(wordFields)) field.setAttribute('autocomplete', 'off');
  // Allow a pasted hex prefix.
  const hex = root.querySelector<HTMLInputElement>('.docx-toolbar__swatch-hex');
  if (hex) hex.maxLength = 7;
}

// Keep header and footer options inside the viewport.
function fitPageMenu(viewport: HTMLElement, menu: HTMLElement | null) {
  if (!menu?.parentElement) return;
  const anchor = menu.parentElement.getBoundingClientRect();
  const bounds = viewport.getBoundingClientRect();
  const above = anchor.top - bounds.top - 8;
  const below = bounds.bottom - anchor.bottom - 8;
  const up = below < menu.scrollHeight && above > below;
  menu.style.top = up ? 'auto' : 'calc(100% + 4px)';
  menu.style.bottom = up ? 'calc(100% + 4px)' : 'auto';
  menu.style.maxHeight = Math.max(0, up ? above : below) + 'px';
  menu.style.translate = 'none';
  const box = menu.getBoundingClientRect();
  const left = Math.max(bounds.left + 4, Math.min(box.left, bounds.left + viewport.clientWidth - box.width - 4));
  menu.style.translate = (left - box.left) + 'px';
}

// Refresh zoom-dependent controls without losing the selection.
const WordContent = memo(function WordContent() {
  useZoom();
  return <LocaleProvider i18n={{}}><DocxEditor.Content/></LocaleProvider>;
});

function WordZoom() {
  const zoom = useZoom();
  return <PageZoom {...zoom} auto={() => zoom.setMode(writingPageFit)}/>;
}

function WordTools({ t, ready, onReady }: { t: WritingCopy; ready: boolean; onReady: (editor: DocxEditorInstance) => void }) {
  const editor = useDocxEditor();
  const { t: label } = useTranslation();
  useEffect(() => { if (editor) onReady(editor); }, [editor, onReady]);
  const step = (up: boolean) => {
    const command = { type: up ? 'increaseFontSize' : 'decreaseFontSize' } as const;
    const title = label(up ? 'fontSize.increase' : 'fontSize.decrease');
    return <button type="button" className="button writing-icon-button" aria-label={title} title={title} disabled={!ready}
      onMouseDown={event => event.preventDefault()} onClick={() => {
        if (editor) { applyFormat(editor, command); editor.focus(); }
      }}><WritingIcon name={up ? 'fontLarger' : 'fontSmaller'}/></button>;
  };
  return <>
    <WordFormatting ready={ready} editor={editor} t={t} apply={action => !!editor && applyFormat(editor, action)}
      fontTools={<>{step(false)}{step(true)}</>}/>
    {ready && <WordZoom/>}
  </>;
}

type Props = {
  locate?: typeof import('./offsets').wordSelectionRange;
  bytes: Uint8Array<ArrayBuffer>; parts: Record<string, Uint8Array>; locale: Locale; title: string; t: WritingCopy; markdown: string; unsupported: () => void;
  readOnly: boolean; commit: (bytes: Uint8Array<ArrayBuffer>) => Promise<void>; openFiles: () => void;
  handle: RefObject<PageHandle | null>; report?: ReportSelection; onText: (text: string) => void; onState: (state: 'saving' | 'error' | 'saved') => void; discard: () => void;
};

export default function NativeWord(props: Props) {
  const catalogue = useMemo(() => wordLocale(props.locale, props.t), [props.locale, props.t]);
  return <LocaleProvider i18n={catalogue}>
    {props.readOnly ? <WordReader {...props}/> : <WordSession {...props}/>}
  </LocaleProvider>;
}

// Keep the page filter and Word controls on the same theme without reopening the document.
function useWordTheme() {
  const [scheme] = useState(() => matchMedia('(prefers-color-scheme: dark)'));
  const subscribe = useCallback((refresh: () => void) => {
    const observer = new MutationObserver(refresh);
    observer.observe(document.documentElement, { attributeFilter: ['data-theme'] });
    scheme.addEventListener('change', refresh);
    return () => { observer.disconnect(); scheme.removeEventListener('change', refresh); };
  }, [scheme]);
  const dark = useSyncExternalStore(subscribe, () => {
    const theme = document.documentElement.dataset.theme;
    return theme === 'dark' || (theme !== 'light' && scheme.matches);
  });
  return { colorMode: dark ? 'dark' : 'light', className: 'writing-word-editor docx-editor' + (dark ? ' dark' : '') } as const;
}

function editorText(editor: Editor) {
  return editor.getParagraphs().map(block => block.acceptedText.replaceAll('\uFFFC', '')).join('\n');
}

// Rejected packages never reach Root.onReady.
function OpenFailure({ unsupported }: Pick<Props, 'unsupported'>) {
  const { failure } = useOpenFailure();
  useEffect(() => { if (failure) unsupported(); }, [failure, unsupported]);
  return null;
}

// Protected and revision-tracked documents can still use the page renderer.
// This view has no editing controls, change listener, or save callback.
function WordReader({ bytes, locale, t, onText, unsupported }: Props) {
  const { colorMode, className } = useWordTheme();
  return <>
    <p className="writing-file-status" role="status">{t.wordRestricted}</p>
    <div className={className}>
      <DocxEditor.Root document={bytes} locale={locale} colorMode={colorMode} mode="view" zoomMode={writingPageFit}
        onReady={editor => onText(editorText(editor))}>
        <OpenFailure unsupported={unsupported}/>
        <WordZoom/>
        <div className="writing-word-pages">
          <DocxEditor.Viewport className="writing-word-surface"><WordContent/></DocxEditor.Viewport>
          <DocxEditor.PageNumber/>
          <DocxEditor.Loading overlay/>
        </div>
      </DocxEditor.Root>
    </div>
  </>;
}

function WordSession({ bytes, parts, locale, title, t, markdown, locate, unsupported, commit, openFiles, handle, report, onText, onState, discard }: Props) {
  const { t: lookup } = useTranslation();
  const translate = useCallback((key: string, params?: Record<string, string | number>) => lookup(key as TranslationKey, params), [lookup]);
  const baseline = useRef<WordWriter>(null);
  const [editor, setEditor] = useState<DocxEditorInstance | null>(null);
  const [ready, setReady] = useState(false);
  const [media, setMedia] = useState(false);
  const [recovery, setRecovery] = useState<Uint8Array<ArrayBuffer>>();
  const [error, setError] = useState<'wordEditUnsupported' | 'conflict' | 'saveError'>();
  const [finding, setFinding] = useState(false);
  const [chartOpen, setChartOpen] = useState(false);
  const [navigation, setNavigation] = useState(false);
  const navButton = useRef<HTMLButtonElement>(null);
  const findButton = useRef<HTMLButtonElement>(null);
  const commandEnter = useRef(false);
  const pages = useRef<HTMLDivElement>(null);
  const [paneWidth, setPaneWidth] = useState(0);
  useLayoutEffect(() => {
    const viewport = pages.current?.querySelector<HTMLElement>('.writing-word-surface');
    const host = pages.current?.closest('.writing-word-editor');
    if (!viewport || !host) return;
    const pane = host.closest('.writing-paged') ?? host;
    disableAutofill(host);
    let popup: HTMLElement | null = null;
    const fit = () => {
      if (popup?.parentElement?.matches('.docx-menubar__menu-root')) {
        const bounds = pane.getBoundingClientRect();
        const anchor = popup.parentElement.getBoundingClientRect();
        const box = popup.getBoundingClientRect();
        const room = getComputedStyle(popup).direction === 'rtl' ? anchor.right - bounds.left : bounds.right - anchor.left;
        popup.style.insetInlineStart = Math.min(0, room - box.width - 8) + 'px';
        popup.style.maxHeight = Math.max(0, bounds.bottom - box.top - 8) + 'px';
      }
      if (popup?.matches('.docx-hf-chrome__options-menu')) fitPageMenu(viewport, popup);
      if (popup?.closest('.writing-word-commands') && popup.parentElement) {
        // Let menus escape the toolbar scrollport.
        if (!popup.matches(':popover-open')) {
          popup.dataset.writingToolbarMenu = '';
          popup.setAttribute('popover', 'manual');
          popup.showPopover();
        }
        fitPickerPopover(popup, popup.parentElement);
      }
    };
    const resize = new ResizeObserver(() => {
      // Opening navigation must not rescale the page.
      setPaneWidth(viewport.clientWidth);
      fit();
    });
    resize.observe(viewport);
    resize.observe(pane);
    let stop: (() => void) | undefined;
    const watch = new MutationObserver(records => {
      let checkMenus = false;
      for (const record of records) {
        // Word repaints text runs and caret layers inside the page canvas.
        // Menu chrome and form fields live outside that canvas.
        if (!(record.target instanceof Element) || record.target.closest('.docx-pages')) continue;
        checkMenus = true;
        for (const node of record.addedNodes) if (node instanceof Element) disableAutofill(node);
      }
      if (!checkMenus) return;
      const next = host.querySelector<HTMLElement>(wordPopup);
      if (popup === next) return;
      stop?.();
      popup = next;
      fit();
      if (!next) return;
      const close = () => {
        // Word restores the selection on Escape.
        next.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      };
      const release = dismissOnScroll(next, close, { onViewportScroll: fit });
      const strip = next.closest('.writing-word-command-strip');
      const left = strip?.scrollLeft;
      const scrollTools = () => { if (strip?.scrollLeft !== left) close(); };
      strip?.addEventListener('scroll', scrollTools);
      stop = () => { release(); strip?.removeEventListener('scroll', scrollTools); };
    });
    watch.observe(host, { childList: true, subtree: true });
    const visual = window.visualViewport;
    visual?.addEventListener('resize', fit);
    return () => {
      visual?.removeEventListener('resize', fit);
      resize.disconnect(); watch.disconnect(); stop?.();
    };
  }, [ready]);
  const [showRuler, setShowRuler] = useState(false);
  const changes = useRef(0);
  const imagePicker = useRef<HTMLInputElement>(null);
  const [imageError, setImageError] = useState<TranslationKey>();
  const inserting = useRef<Promise<boolean> | null>(null);
  const stored = useRef(0);
  async function insertPictures(files: File[], drop?: { x: number; y: number }) {
    const surface = editor?.surface;
    if (!editor || !surface || !ready || inserting.current) {
      setImageError('imageInsert.errors.refused');
      return false;
    }
    surface.flushPendingInput();
    if (drop) {
      const point = editor.positionAtPoint(drop.x, drop.y);
      if (!point || !editor.exec({ type: 'setSelection', range: { anchor: point, head: point } }).ok) {
        setImageError('imageInsert.errors.refused');
        return false;
      }
      editor.focus();
    }
    const insert = async () => {
      let error: TranslationKey | undefined;
      for (const file of files) {
        const revision = surface.session.packageRevision();
        const range = JSON.stringify(editor.getSelectionRange());
        const current = () => {
          if (!pages.current || editor.surface !== surface) return false;
          surface.flushPendingInput();
          return surface.session.packageRevision() === revision && range === JSON.stringify(editor.getSelectionRange());
        };
        const reason = await insertWordImage(editor, file, current).catch(() => 'imageInsert.errors.invalidSignature' as const);
        error ??= reason;
        if (reason === 'imageInsert.errors.staleTarget' || reason && !current()) break;
      }
      if (error) setImageError(error);
      return !error;
    };
    if (changes.current === stored.current) onState('saving');
    inserting.current = insert().finally(() => {
      inserting.current = null;
      if (pages.current && changes.current === stored.current) onState('saved');
    });
    return inserting.current;
  }
  const saveTimer = useRef<number>(undefined);
  const writing = useRef<Promise<boolean> | null>(null);
  const [saving, setSaving] = useState(false);
  const { colorMode, className } = useWordTheme();

  useEffect(() => {
    if (!editor) return;
    let active = true;
    void wordWriter(editor, parts, bytes).then(verify => {
      if (!active) return;
      baseline.current = verify;
      setMedia(Object.keys(parts).some(name => name.startsWith('word/media/')));
      setReady(true);
    }).catch(() => { if (active) unsupported(); });
    return () => { active = false; baseline.current = null; };
  }, [editor, bytes, parts]);

  function download(output: Uint8Array<ArrayBuffer>) {
    downloadBlob(fileStem(title) + '.docx', new Blob([output], { type: wordMime }));
  }

  async function persist() {
    const verify = baseline.current;
    if (!editor || !verify) return false;
    let target = changes.current;
    setSaving(true);
    onState('saving');
    setRecovery(undefined);
    setError(undefined);
    let verified: Uint8Array<ArrayBuffer> | undefined;
    try {
      verified = verify(new Uint8Array(await editor.save()));
      if (verified !== bytes || stored.current) await commit(verified);
      stored.current = target;
      if (target === changes.current && !inserting.current) onState('saved');
      return true;
    } catch (failure) {
      // Input can continue during a failed write. Refresh only the recovery copy.
      try {
        for (;;) {
          if (inserting.current) await inserting.current;
          editor.surface?.flushPendingInput();
          if (target === changes.current) break;
          target = changes.current;
          verified = verify(new Uint8Array(await editor.save()));
        }
      } catch { verified = undefined; }
      onState('error');
      setRecovery(verified);
      setError(failure instanceof WordEditUnsupported ? 'wordEditUnsupported'
        : failure instanceof Error && failure.message === 'WRITING_CONFLICT' ? 'conflict' : 'saveError');
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function save() {
    // Images and IME input can arrive during a commit.
    for (;;) {
      if (inserting.current) await inserting.current;
      editor?.surface?.flushPendingInput();
      clearTimeout(saveTimer.current);
      if (stored.current === changes.current) return true;
      writing.current ??= persist().finally(() => { writing.current = null; });
      if (!await writing.current) return false;
    }
  }

  function reportSelection() {
    if (!report || !editor || !ready || changes.current !== stored.current) return;
    const range = editor.getSelectionRange();
    if (!range) { report(); return; }
    const text = editor.query({ type: 'selectedText' });
    if (!text) {
      const {head,anchor}=range;
      if (range.scope.kind!=='body' || head.blockId!==anchor.blockId || head.offset!==anchor.offset) {report();return;}
      const paragraphs=editor.getParagraphs();
      const index=paragraphs.findIndex(row=>row.blockId===head.blockId);
      const body=editor.query({type:'paragraphs'});
      if (index<0 || !body[index] || body[index].text!==paragraphs[index].text ||
        head.offset<0 || head.offset>paragraphs[index].text.length) {report();return;}
      report({source:markdown,cursor:{paragraph:index+1,offset:head.offset}});
      return;
    }
    if (range.scope.kind !== 'body') { report(null); return; }
    // Reopening can change block IDs. Verify body text by editor ordinal and offset, excluding
    // headers, footers and notes.
    const paragraphs = editor.getParagraphs();
    const body = editor.query({type:'paragraphs'});
    const bodyBlocks = body.every((p,i) => p.text === paragraphs[i]?.text) ? paragraphs.slice(0,body.length) : paragraphs;
    const point = ({ blockId, offset }: typeof range.head) => ({
      paragraph: paragraphs.findIndex(p => p.blockId === blockId), offset,
    });
    const word = { anchor: point(range.anchor), head: point(range.head), text };
    const selection = locate?.(markdown, bodyBlocks, word);
    report(selection ? { ...selection, source: markdown, word } : null);
  }
  useImperativeHandle(handle, () => ({
    flush: save, report: reportSelection,
    dropImages: (files, x, y) => insertPictures(files, { x, y }),
    clearSelection() {
      const range=editor?.getSelectionRange();
      if (editor && range) editor.exec({type:'setSelection',range:{...range,anchor:range.head}});
      reportSelection();
    },
    selectAll() { editor?.focus(); editor?.exec({ type: 'selectAll' }); },
  }));
  const syncSelection = useEffectEvent(reportSelection);
  const reporting = !!report;
  useEffect(() => {
    if (!reporting || !ready || !editor) return;
    let timer: ReturnType<typeof setTimeout>;
    const update = () => { clearTimeout(timer); timer = setTimeout(syncSelection, 120); };
    update();
    const stop = editor.on('selectionChange', update);
    return () => { stop(); clearTimeout(timer); };
  }, [reporting, ready, editor, markdown, saving]);

  const autosave = useEffectEvent(() => { void save(); });
  const markDirty = useEffectEvent(() => {
    const first = changes.current === stored.current;
    changes.current++;
    if (first || error) {
      setError(undefined);
      setRecovery(undefined);
      onState('saving');
    }
  });
  useLayoutEffect(() => {
    if (!editor) return;
    let textTimer: number | undefined;
    // Track every edit synchronously without rendering the entire session per key.
    const stop = editor.on('change', change => {
      if (!baseline.current || change.source) return;
      markDirty();
      clearTimeout(textTimer);
      textTimer = window.setTimeout(() => onText(editorText(editor)), 180);
      clearTimeout(saveTimer.current);
      // An in-flight save already drains newer edits before resolving.
      if (!writing.current) saveTimer.current = window.setTimeout(autosave, 1500);
    });
    return () => {
      editor.surface?.flushPendingInput();
      stop();
      clearTimeout(textTimer);
      clearTimeout(saveTimer.current);
    };
  }, [editor, onText]);

  useEffect(() => {
    // Initial statistics signal entry readiness.
    if (ready && editor) onText(editorText(editor));
  }, [ready, editor, onText]);

  useLayoutEffect(() => {
    const leaving = () => { if (document.visibilityState === 'hidden') autosave(); };
    const leave = (event: BeforeUnloadEvent) => {
      editor?.surface?.flushPendingInput();
      if (inserting.current || changes.current !== stored.current) event.preventDefault();
    };
    window.addEventListener('beforeunload', leave);
    document.addEventListener('visibilitychange', leaving);
    return () => {
      window.removeEventListener('beforeunload', leave);
      document.removeEventListener('visibilitychange', leaving);
      if (stored.current !== changes.current) autosave();
    };
  }, [editor]);

  return <>
    {error && <p className="error" role="alert">{t[error]}</p>}
    {error && changes.current !== stored.current && <div className="writing-actions">
      {error !== 'conflict' && <button className="button" type="button" onClick={() => void save()}>{t.retry}</button>}
      {recovery && <button className="button" type="button" onClick={() => download(recovery)}>{t.fileSaveAs}</button>}
      <button className="button" type="button" onClick={() => {
        if (!window.confirm(t.wordDiscard)) return;
        stored.current = changes.current;
        discard();
      }}>{t.cancel}</button>
    </div>}
    {ready && media && <p className="writing-file-status" role="status">{t.wordMediaPreview}</p>}
    <div className={className} inert={!ready}
      onClickCapture={event => {
        // Keep Word's command position, keyboard activation and disabled state.
        const trigger = (event.target as Element).closest('button[data-slot="image.insert"]:not(:disabled,[aria-disabled=true],[data-disabled])');
        if (!trigger) return;
        event.preventDefault();
        event.stopPropagation();
        trigger.closest('.docx-menubar__menu')?.dispatchEvent(new KeyboardEvent('keydown', { key:'Escape', bubbles:true, cancelable:true }));
        imagePicker.current?.click();
      }}
      onKeyDownCapture={event => {
        if (!event.currentTarget.contains(event.target as Node)) return;
        if (event.key === 'Enter' && !isImeKey(event.nativeEvent)) {
          // Commands can restore the document selection before the key is released.
          if (!event.repeat) commandEnter.current = event.target instanceof Element &&
            !!event.target.closest('button, .writing-combo, .writing-find-bar, .docx-toolbar__swatch-hex');
          else if (commandEnter.current) {
            event.preventDefault();
            event.stopPropagation();
            return;
          }
          if (event.target instanceof HTMLInputElement && event.target.matches('.docx-toolbar__swatch-hex')) {
            event.preventDefault();
            event.stopPropagation();
            event.target.parentElement?.querySelector<HTMLButtonElement>('.docx-toolbar__swatch-apply:enabled')?.click();
            return;
          }
        }
        if (writingShortcut(event.nativeEvent, 'f')) {
          event.preventDefault();
          setNavigation(false);
          setFinding(true);
          event.currentTarget.querySelector<HTMLInputElement>('.writing-find-bar input')?.select();
        }
      }}>
      <DocxEditor.Root document={bytes} locale={locale} colorMode={colorMode} mode="edit" zoomMode={writingPageFit}
        popups={popups}>
        <input ref={imagePicker} hidden type="file" accept={wordImageAccept} onChange={event => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (file) void insertPictures([file]);
        }}/>
        {imageError && <WordErrorDialog message={lookup(imageError)} onClose={() => setImageError(undefined)}/>}
        {!ready && <OpenFailure unsupported={unsupported}/>}
        <DocxEditor.UnsupportedElement match={element => element.graphicKind === 'chart'}>
          {({ element }) => <WordChart drawingNodeId={element.nodeId}/>}
        </DocxEditor.UnsupportedElement>
        <div className="writing-word-menu">
          <Menu t={translate} onSave={() => void save()} reportIssue={false} onOpen={openFiles}>
            <Menu.File hidden/>
            <Menu.Format>
              <Menu.Item slotId="text.bold" hidden/>
              <Menu.Item slotId="text.italic" hidden/>
              <Menu.Item slotId="text.underline" hidden/>
              <Menu.Item slotId="text.strike" hidden/>
              <Menu.Item slotId="format.painter" hidden/>
              <Menu.Item slotId="format.clear" hidden/>
              <Menu.PageSetup/>
              <Menu.Row active={showRuler} onSelect={() => setShowRuler(value => !value)}>{lookup('ruler.horizontal')}</Menu.Row>
            </Menu.Format>
          </Menu>
          <ChartButton open={chartOpen} toggle={() => setChartOpen(!chartOpen)}/>
          <button ref={navButton} className="button writing-icon-button writing-navigation-trigger" type="button"
            aria-label={lookup('navigation.ariaLabel')} title={lookup('navigation.ariaLabel')} aria-expanded={navigation}
            onClick={() => {
              setFinding(false);
              setNavigation(!navigation);
              if (!navigation) requestAnimationFrame(() => navButton.current?.closest('.writing-word-editor')
                ?.querySelector<HTMLButtonElement>('.docx-nav [role=tab][aria-selected=true]')?.focus({ preventScroll: true }));
            }}><WritingIcon name="outline"/></button>
          <button ref={findButton} className="button writing-icon-button" type="button" aria-label={t.find} title={t.find}
            aria-expanded={finding} onClick={() => { setNavigation(false); setFinding(!finding); }}><WritingIcon name="search"/></button>
        </div>
        <WordTools ready={ready} t={t} onReady={setEditor}/>
        <WordToolbarScroll className="writing-word-command-row" stripClassName="writing-word-command-strip">
          <Toolbar t={translate} className="writing-word-commands" overflow={false}>
            <Toolbar.Undo hidden/>
            <Toolbar.Redo hidden/>
            <Toolbar.Superscript hidden/>
            <Toolbar.Subscript hidden/>
            <Toolbar.Alignment hidden/>
            <Toolbar.LineSpacing hidden/>
            <Toolbar.Slot slotId="font.family" hidden/>
            <Toolbar.Slot slotId="font.size" hidden/>
            <Toolbar.Slot slotId="zoom.level" hidden/>
            <Toolbar.Slot slotId="chart.title" hidden/>
            <Toolbar.Slot slotId="chart.legend" hidden/>
            <Toolbar.Slot slotId="image.editChart" hidden/>
          </Toolbar>
        </WordToolbarScroll>
        {finding && <WordFind t={t} close={() => {
          setFinding(false);
          if (document.documentElement.hasAttribute('data-touch-input')) findButton.current?.focus({ preventScroll: true });
          else editor?.focus();
        }}/>}
        {showRuler && <DocxEditor.HorizontalRuler/>}
        <DocxEditor.FontNotice/>
        <div className="writing-word-pages" ref={pages}
          onPasteCapture={event => {
            if (!(event.target as Element).closest('.docx-paginated-surface, .docx-image-selection-overlay')) return;
            const files = clipboardPictures(event.clipboardData);
            if (!files.length) return;
            event.preventDefault();
            event.stopPropagation();
            void insertPictures(files);
          }}
        onClickCapture={event => {
          if (!document.documentElement.hasAttribute('data-touch-input')) return;
          const item = event.target instanceof Element && event.target.closest<HTMLButtonElement>('.docx-nav__heading');
          const surface = event.currentTarget.querySelector<HTMLElement>('.docx-pages');
          if (!item || !surface || surface.inputMode === 'none') return;
          const focus = item.closest('.docx-nav--overlay') ? navButton.current : item;
          const mode = surface.getAttribute('inputmode');
          // Word briefly focuses the canvas while it lands the caret and closes the overlay.
          surface.inputMode = 'none';
          requestAnimationFrame(() => {
            focus?.focus({ preventScroll: true });
            if (mode === null) surface.removeAttribute('inputmode');
            else surface.inputMode = mode;
          });
        }}>
          <DocxEditor.Navigation t={translate} findShortcut={false} toggle={false} open={navigation} paneWidth={paneWidth}
            onOpenChange={open => { if (open) setFinding(false); setNavigation(open); }}>
            <DocxEditor.Navigation.Header>
              <DocxEditor.Navigation.Title/>
              <DocxEditor.Navigation.Close><WritingIcon name="close"/></DocxEditor.Navigation.Close>
            </DocxEditor.Navigation.Header>
            <DocxEditor.Navigation.Tabs/>
            <DocxEditor.Navigation.Headings/>
            <DocxEditor.Navigation.Find/>
            <DocxEditor.Navigation.GoTo/>
          </DocxEditor.Navigation>
          <DocxEditor.Viewport className="writing-word-surface">
            <DocxEditor.HeaderFooterChrome/>
            <DocxEditor.NotesChrome/>
            <WordContent/>
          </DocxEditor.Viewport>
          {chartOpen && <ChartPanel close={() => setChartOpen(false)}/>}
          <DocxEditor.PageNumber/>
          <DocxEditor.Loading overlay/>
        </div>
      </DocxEditor.Root>
    </div>
  </>;
}
