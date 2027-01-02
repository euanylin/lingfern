import { isImeKey, preventRepeatedEnter } from '../ime';
import { writingShortcut } from './shortcuts';
import { WritingSyncConflicts } from './WritingSyncConflicts';
import { keyboardClick, textEntry } from '../cardInteraction';
import { dismissOnScroll } from '../SettingsPicker';
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent, type ReactNode, type RefObject, type SyntheticEvent } from 'react';
import { useMessageKey } from '../useMessageKey';
import { messages } from '../../locales';
import { deleteWritingVersion, pendingViewKey, saveWriting, writeView, writingHistory, type WritingRails, type WritingView } from '../../data/writing';
import { writingFields, writingTitleLimit, type WritingRevision } from '../../shared/writing';
import { graphemePrefix } from '../../shared/graphemes';
import { titleInputEvents } from './titleInput';
import type { Locale } from '../../shared/locale';
import { downloadTextFile } from '../downloadTextFile';
import { copy } from '../i18n';
import { SingleLineField } from '../SingleLineField';
import { cycleModalFocus } from '../modal';
import type { DocumentCursor, DocumentSelection } from './offsets';
import { DocumentManager, type BatchAction, type BatchResult } from './DocumentManager';
import WordWorkspace, { type PageHandle } from './WordWorkspace';
import { extendedImage, fileStem, importBatch, writingImage } from './files';
import { loadWritingFormats } from './wordReader';
import { ZoomHost } from './PageZoom';
import { AssistantTrigger, assistantRailLimits, drawerViewport } from './AssistantTrigger';
import { WritingIcon } from './WritingIcon';
import { WritingFiles } from './WritingFiles';
import { useZipDestination } from './ZipDestination';
import { WritingResizer } from './WritingResizer';
import { useWriting } from './useWriting';
import { createTextCounter } from './textCounts';
import './writing.css';

const closedRails: WritingRails = { documents: false, assistant: false };

function takePendingView(key: string): Record<string, unknown> | undefined {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return;
    sessionStorage.removeItem(key);
    const value = JSON.parse(raw);
    if (typeof value?.at === 'number' && Math.abs(Date.now() - value.at) < 60_000) return value;
  } catch { /* Fall back to IndexedDB. */ }
  return undefined;
}

const minEditorWidth = 220;
const clampWidth = (value: number, { min, max }: { min: number; max: number }) => Math.min(max, Math.max(min, Math.round(value)));
const sameSelection = (a?: DocumentSelection | DocumentCursor | null, b?: DocumentSelection | DocumentCursor | null) => a === b || Boolean(a && b &&
  a.source===b.source && ('cursor' in a || 'cursor' in b
    ? 'cursor' in a && 'cursor' in b && a.cursor.paragraph===b.cursor.paragraph && a.cursor.offset===b.cursor.offset
    : a.start===b.start && a.end===b.end && JSON.stringify(a.word)===JSON.stringify(b.word)));

export function Writing({ locale, profileId, ready, profileError, onToday, confirmLeave, onEntryReady, prepareUpdate }: {
  locale: Locale; profileId: string; ready: boolean; profileError: ReactNode;
  onToday: (keyboard: boolean) => void; confirmLeave: RefObject<(() => boolean) | null>; onEntryReady: () => void;
  prepareUpdate?: RefObject<((signal: AbortSignal) => Promise<boolean>) | null>;
}) {
  const t = messages('writing')[locale];
  const zipDestination = useZipDestination(profileId, t);
  const data = useWriting(profileId, ready);
  const workspace = useRef<HTMLElement>(null);
  const fileTrigger = useRef<HTMLButtonElement>(null);
  const pages = useRef<PageHandle>(null);
  const [session, setSession] = useState(0);
  const [pageDraft, setPageDraft] = useState<{ state: 'saving' | 'error'; row: WritingRevision }>();
  const pageDirty = Boolean(pageDraft);
  useImperativeHandle(confirmLeave, () => () => {
    return !pageDirty && !Object.keys(data.edits).length || window.confirm(t.wordLeave);
  });
  const [selected, setSelected] = useState<string>();
  const [left, setLeft] = useState<number>();
  const [right, setRight] = useState<number>();
  const [resizingAssistant, setResizingAssistant] = useState(false);
  const [changedRails, setChangedRails] = useState<WritingRails>();
  const requestedRails = changedRails ?? data.view?.rails ?? closedRails;
  const [mobile, setMobile] = useState(false);
  const [viewportWidth, setViewportWidth] = useState(1440);
  const [error, setError] = useMessageKey(t);
  const [selection, setSelection] = useState<{ id: string; range: DocumentSelection | DocumentCursor | null }>();
  const [history, setHistory] = useState<WritingRevision[]>([]);
  const historyId = useRef<string>(undefined);
  const [creating, setCreating] = useState(false);
  const [menuBusy, setMenuBusy] = useState(false);
  const [historyError, setHistoryError] = useState(false);
  const [dropping, setDropping] = useState<'files' | 'editor'>();
  const docsDialog = useRef<HTMLDialogElement>(null);
  const [inTrash, setInTrash] = useState(false);
  const wasInTrash = useRef(inTrash);
  useLayoutEffect(() => {
    if (wasInTrash.current === inTrash) return;
    wasInTrash.current = inTrash;
    docsDialog.current?.querySelector<HTMLButtonElement>(
      inTrash ? '.writing-trash-back' : '.writing-documents-trash-link')?.focus({ preventScroll: true });
  }, [inTrash]);
  const aiDialog = useRef<HTMLDialogElement>(null);
  const docsTrigger = useRef<HTMLButtonElement>(null);
  const [menu, setMenu] = useState<'file' | 'history' | 'archive'>();
  const [openingMenu, setOpeningMenu] = useState<typeof menu>();
  const menuRequest = useRef(0);
  const archiveTrigger = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<WritingRails['last']>(undefined);
  const historyTrigger = useRef<HTMLButtonElement>(null);
  const [collapsed, setCollapsed] = useState<boolean>();
  const [zoomHost, setZoomHost] = useState<HTMLDivElement | null>(null);
  const toolbarHidden = collapsed ?? data.view?.toolbarHidden ?? false;
  const toggleLabel = toolbarHidden ? t.expandToolbar : t.collapseToolbar;
  const viewPending = data.view === undefined;
  const rows = ready && !viewPending ? data.documents : undefined;
  const loading = rows === undefined && !data.loadError;
  const canImport = !!rows && !data.loadError && !creating;
  const docs = useMemo(() => rows?.filter(row => !row.deleted) ?? [], [rows]);
  const preferred = selected ?? data.view?.selected;
  // Keep Word recovery available if the source disappears.
  const saved = pageDraft ? docs.find(item => item.id === pageDraft.row.id) ?? pageDraft.row
    : docs.find(item => item.id === preferred) ?? docs[0];
  const id = saved?.id;
  const titleInput = useRef<HTMLTextAreaElement>(null);
  const titleEdit = useRef<{ base: WritingRevision; local?: string }>(undefined);
  const draft = id ? data.edits[id] : undefined;
  const queueIssue = saved && !draft && !pageDirty && data.queueIssue(saved);
  const row = useMemo(() => saved && { ...saved, ...draft?.content, deleted: saved.deleted }, [saved, draft]);
  useLayoutEffect(() => {
    const input = titleInput.current;
    if (input && document.activeElement !== input && row) input.value = row.title;
  }, [id, row?.title]);
  const activeId = useRef(id);
  activeId.current = id;
  const leftLimits = { min: 180, max: 380, fallback: viewportWidth < 1100 ? 180 : 240 };
  const rightLimits = assistantRailLimits(viewportWidth);
  const railBudget = viewportWidth - minEditorWidth;
  const bothRailsFit = railBudget >= leftLimits.min + rightLimits.min;
  const lastRail = requestedRails.last && requestedRails[requestedRails.last] ? requestedRails.last
    : requestedRails.assistant ? 'assistant' : requestedRails.documents ? 'documents' : undefined;
  const open = {
    documents: requestedRails.documents && ((bothRailsFit && !mobile) || lastRail === 'documents'),
    assistant: requestedRails.assistant && ((bothRailsFit && !mobile) || lastRail === 'assistant'),
  };
  // Preserve search and conversation state after the first open.
  const [documentsOpened, setDocumentsOpened] = useState(false);
  const [Assistant, setAssistant] = useState<typeof import('./Assistant').default>();
  const [assistantReady, setAssistantReady] = useState(false);
  const [assistantError, setAssistantError] = useState(false);
  // Mount the lazy assistant off screen. Opening a blank rail first would
  // resize the document before the conversation and controls can enter.
  const assistantVisible = open.assistant && (assistantReady || assistantError);
  const assistantPending = open.assistant && !assistantVisible;
  const focusAssistant = useRef<Element | null>(null);
  useEffect(() => {
    if (open.documents) setDocumentsOpened(true);
  }, [open.documents]);
  useLayoutEffect(() => {
    if (!open.assistant || Assistant) return;
    let live = true;
    setAssistantError(false);
    void import('./Assistant').then(module => {
      if (live) setAssistant(() => module.default);
    }).catch(() => { if (live) setAssistantError(true); });
    return () => { live = false; };
  }, [open.assistant, Assistant]);
  useLayoutEffect(() => {
    if (!open.assistant) { focusAssistant.current = null; return; }
    const previousFocus = focusAssistant.current;
    if (!previousFocus) return;
    if (assistantPending) {
      // A real action during the import takes precedence over opening focus.
      const cancel = () => { focusAssistant.current = null; };
      document.addEventListener('pointerdown', cancel, true);
      document.addEventListener('keydown', cancel, true);
      return () => {
        document.removeEventListener('pointerdown', cancel, true);
        document.removeEventListener('keydown', cancel, true);
      };
    }
    focusAssistant.current = null;
    // The Word editor can restore its selection when the trigger unmounts.
    const active = document.activeElement;
    if (active === previousFocus || active === document.body || active?.matches('.writing-main .docx-pages')) {
      aiDialog.current?.querySelector<HTMLButtonElement>('.writing-dismiss')?.focus({ preventScroll: true });
    }
  }, [open.assistant, assistantPending]);
  const panel = mobile ? lastRail : undefined;
  const wantedLeft = clampWidth(left ?? data.view?.left ?? leftLimits.fallback, leftLimits);
  const wantedRight = clampWidth(right ?? data.view?.right ?? rightLimits.fallback, rightLimits);
  const leftExtra = open.documents ? wantedLeft - leftLimits.min : 0;
  const rightExtra = assistantVisible ? wantedRight - rightLimits.min : 0;
  const freeWidth = Math.max(0, railBudget - (open.documents ? leftLimits.min : 0) - (assistantVisible ? rightLimits.min : 0));
  // Fit the viewport without changing saved widths.
  const scale = Math.min(1, freeWidth / (leftExtra + rightExtra || 1));
  const activeLeft = leftLimits.min + Math.floor(leftExtra * scale);
  const activeRight = rightLimits.min + Math.floor(rightExtra * scale);
  const leftMax = Math.min(leftLimits.max, railBudget - (assistantVisible ? activeRight : 0));
  const rightMax = Math.min(rightLimits.max, railBudget - (open.documents ? activeLeft : 0));
  const [bodyText, setBodyText] = useState<string>();
  useEffect(() => setBodyText(undefined), [id]);
  const countText = useMemo(() => createTextCounter(locale), [locale, id]);
  const stats = useMemo(() => {
    if (bodyText === undefined) return null;
    const { words, characters } = countText(bodyText);
    return t.words.replaceAll('{words}', String(words)).replaceAll('{characters}', String(characters));
  }, [bodyText, countText, t.words]);
  const panelsReady = !assistantPending;
  useLayoutEffect(() => {
    if (profileError || data.loadError || draft || pageDirty || (panelsReady && !loading && (!row || stats !== null))) {
      delete document.documentElement.dataset.writingEntryEmpty;
      document.getElementById('writing-refresh-chrome')?.remove();
      onEntryReady();
    }
  }, [profileError, data.loadError, draft, pageDirty, panelsReady, loading, row, stats, onEntryReady]);
  useEffect(() => () => {
    delete document.documentElement.dataset.writingEntryEmpty;
    document.getElementById('writing-refresh-chrome')?.remove();
  }, []);

  useLayoutEffect(() => {
    const shell = workspace.current?.closest<HTMLElement>('main.writing-workspace');
    const visual = window.visualViewport;
    if (!shell || !visual || !matchMedia('(pointer: coarse)').matches) return;
    const nativeKeyboard = (navigator as Navigator & { virtualKeyboard?: EventTarget & {
      overlaysContent: boolean; boundingRect: DOMRectReadOnly;
    } }).virtualKeyboard;
    const previousOverlay = nativeKeyboard?.overlaysContent ?? false;
    let closedHeight = visual.height;
    let layoutWidth = innerWidth;
    let fittedHeight: number | undefined;
    let keyboardReturn: number | undefined;
    const clearKeyboard = () => {
      keyboardReturn = undefined;
      fittedHeight = undefined;
      delete shell.dataset.writingKeyboard;
      shell.style.removeProperty('--writing-viewport-height');
      shell.style.removeProperty('--writing-viewport-top');
    };
    const fitKeyboard = (event?: Event) => {
      if (layoutWidth !== innerWidth) {
        layoutWidth = innerWidth;
        closedHeight = innerHeight;
        fittedHeight = undefined;
      }
      if (nativeKeyboard?.boundingRect.height && visual.scale === 1) {
        fitNativeKeyboard();
        return;
      }
      const active = document.activeElement;
      const textFocused = shell.contains(active) && textEntry(active);
      const refocusing = event?.type === 'focusin' && textFocused;
      const keyboard = shell.hasAttribute('data-writing-keyboard');
      if (visual.scale !== 1) {
        clearTimeout(keyboardReturn);
        clearKeyboard();
      } else if (innerHeight - visual.height >= 64 && (keyboard || textFocused)) {
        clearTimeout(keyboardReturn);
        keyboardReturn = undefined;
        // Ignore oversized keyboard insets during animation.
        if (visual.height < closedHeight) fittedHeight = visual.height;
        const height = fittedHeight ?? closedHeight;
        shell.dataset.writingKeyboard = height < 180 ? 'compact' : 'visible';
        shell.style.setProperty('--writing-viewport-height', Math.floor(height) + 'px');
        // The browser can pan to the caret without resizing.
        shell.style.setProperty('--writing-viewport-top', Math.max(0, visual.offsetTop) + 'px');
      } else if (keyboard && (keyboardReturn === undefined || refocusing)) {
        // Let the keyboard close or move to the next field.
        clearTimeout(keyboardReturn);
        keyboardReturn = window.setTimeout(() => {
          closedHeight = visual.height;
          clearKeyboard();
        }, refocusing ? 300 : 120);
      } else if (!keyboard && (!nativeKeyboard || !textFocused)) closedHeight = visual.height;
    };
    const fitNativeKeyboard = () => {
      if (!nativeKeyboard) return;
      clearTimeout(keyboardReturn);
      const bounds = nativeKeyboard.boundingRect;
      if (!bounds.height) { clearKeyboard(); return; }
      // Chromium can report the keyboard's top relative to a stale viewport.
      const height = Math.max(0, Math.floor(Math.min(closedHeight, visual.height) - bounds.height));
      shell.dataset.writingKeyboard = height < 180 ? 'compact' : 'visible';
      shell.style.setProperty('--writing-viewport-height', height + 'px');
      shell.style.removeProperty('--writing-viewport-top');
      const active = document.activeElement;
      const selection = document.getSelection();
      const scroller = active?.closest('.writing-word-surface');
      if (!scroller || !selection?.focusNode || !active?.contains(selection.focusNode)) return;
      const caret = document.createRange();
      caret.setStart(selection.focusNode, selection.focusOffset);
      const rect = caret.getBoundingClientRect();
      const viewport = scroller.getBoundingClientRect();
      if (rect.height && rect.bottom > viewport.bottom - 8) scroller.scrollTop += rect.bottom - viewport.bottom + 8;
    };
    if (nativeKeyboard) {
      nativeKeyboard.overlaysContent = true;
      nativeKeyboard.addEventListener('geometrychange', fitNativeKeyboard);
    }
    visual.addEventListener('resize', fitKeyboard);
    visual.addEventListener('scroll', fitKeyboard);
    window.addEventListener('resize', fitKeyboard);
    shell.addEventListener('focusin', fitKeyboard);
    fitKeyboard();
    return () => {
      if (nativeKeyboard) {
        nativeKeyboard.removeEventListener('geometrychange', fitNativeKeyboard);
        nativeKeyboard.overlaysContent = previousOverlay;
      }
      visual.removeEventListener('resize', fitKeyboard);
      visual.removeEventListener('scroll', fitKeyboard);
      window.removeEventListener('resize', fitKeyboard);
      shell.removeEventListener('focusin', fitKeyboard);
      clearTimeout(keyboardReturn);
      clearKeyboard();
    };
  }, []);

  useLayoutEffect(() => {
    const media = matchMedia(drawerViewport);
    const measure = () => setViewportWidth(window.innerWidth);
    const update = () => {
      const focusedPanel = [docsDialog.current, aiDialog.current].find(dialog => dialog?.contains(document.activeElement));
      setMobile(media.matches);
      if (media.matches && focusedPanel) {
        requestAnimationFrame(() => focusPanelTrigger(focusedPanel.id === 'writing-documents' ? 'documents' : 'assistant'));
      }
    };
    measure();
    update();
    window.addEventListener('resize', measure);
    media.addEventListener('change', update);
    return () => {
      window.removeEventListener('resize', measure);
      media.removeEventListener('change', update);
    };
  }, []);
  useLayoutEffect(() => {
    if (viewPending || assistantPending) return;
    const rails = [viewportWidth, !mobile && open.documents ? activeLeft : 0, !mobile && open.assistant ? activeRight : 0, toolbarHidden];
    try { sessionStorage.setItem('lingfern-writing-rails-v1', JSON.stringify(rails)); }
    catch { /* The workspace remains usable without session storage. */ }
  }, [viewPending, assistantPending, viewportWidth, mobile, open.documents, open.assistant, activeLeft, activeRight, toolbarHidden]);
  useLayoutEffect(() => {
    for (const [name, dialog] of [['documents', docsDialog.current], ['assistant', aiDialog.current]] as const) {
      if (!dialog) continue;
      if (!mobile) {
        // Reopen former drawers in the desktop grid.
        if (dialog.matches(':modal')) dialog.close();
        if (!dialog.open) dialog.open = true;
      } else if (name === panel && (name !== 'assistant' || assistantVisible)) {
        // Keep the toolbar reachable above drawers.
        if (dialog.open && dialog.matches(':modal')) dialog.close();
        if (!dialog.open) dialog.show();
      } else if (dialog.open) dialog.close();
    }
    // Creating a document keeps the toolbar inert until the save finishes.
    if (!creating && returnFocus.current) {
      if (mobile && !panel) focusPanelTrigger(returnFocus.current);
      returnFocus.current = undefined;
    }
  }, [panel, mobile, loading, assistantVisible, creating]);
  // Keep Select All in the active editor or reply, even when a toolbar has focus.
  useEffect(() => {
    const selectAll = (event: KeyboardEvent) => {
      if (creating || !writingShortcut(event, 'a') || textEntry(event.target) || document.querySelector('dialog:modal')) return;
      const target = event.target;
      if (!(target instanceof Element) || (target !== document.body && !target.closest('.writing-page'))) return;
      const selected = window.getSelection();
      const content = selected?.anchorNode?.parentElement?.closest('.writing-chat-message, .writing-page pre, .writing-page .error');
      event.preventDefault();
      if (content && (target === document.body || target.closest('.writing-assistant'))) selected?.selectAllChildren(content);
      else if (target.closest('.writing-main') || (target === document.body && !panel)) pages.current?.selectAll();
    };
    window.addEventListener('keydown', selectAll);
    return () => window.removeEventListener('keydown', selectAll);
  }, [panel, creating]);
  // Let nested controls handle Escape first.
  useEffect(() => {
    if (!mobile || !panel) return;
    const dialog = panel === 'documents' ? docsDialog.current : aiDialog.current;
    const onKey = (event: KeyboardEvent) => {
      if (!dialog || event.defaultPrevented || isImeKey(event) || document.querySelector('dialog:modal')) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        dismiss();
      } else if (dialog.contains(document.activeElement)) cycleModalFocus(event, dialog);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobile, panel]);
  const run = async (work: () => Promise<unknown> | void) => {
    setError('');
    try { await work(); } catch { setError('error'); }
  };

  // A reload can interrupt either write. Keep only panel state or a document ID per tab.
  const pendingRails = pendingViewKey(profileId, 'rails');
  const pendingSelection = pendingViewKey(profileId, 'selected');
  function changeView(next: Partial<Omit<WritingView, 'profileId'>>) {
    const key = next.rails ? pendingRails : next.selected ? pendingSelection : undefined;
    const pending = key && JSON.stringify({ at: Date.now(), ...(next.rails ?? { selected: next.selected }) });
    if (key && pending) {
      try { sessionStorage.setItem(key, pending); } catch { /* Storage can be blocked. */ }
    }
    void run(async () => {
      await writeView(profileId, next);
      try {
        if (key && sessionStorage.getItem(key) === pending) sessionStorage.removeItem(key);
      } catch { /* IndexedDB already holds this change. */ }
    });
  }
  function saveRails(next: WritingRails) {
    setChangedRails(next);
    changeView({ rails: next });
  }
  useLayoutEffect(() => {
    if (!ready) return;
    const { documents, assistant, last } = takePendingView(pendingRails) ?? {};
    if (typeof documents === 'boolean' && typeof assistant === 'boolean'
      && (last === undefined || last === 'documents' || last === 'assistant')) saveRails({ documents, assistant, last });
  }, [ready, pendingRails]);
  useLayoutEffect(() => {
    if (!rows || pageDirty || (selected && selected === id)) return;
    // The saved choice is a starting point. Another tab must not switch this editor.
    const pending = selected === undefined ? takePendingView(pendingSelection)?.selected : undefined;
    const match = typeof pending === 'string' ? docs.find(row => row.id === pending) : undefined;
    if (match) changeView({ selected: match.id });
    setSelected(match?.id ?? id);
  }, [rows, docs, selected, id, pageDirty, pendingSelection]);
  function resizeRail(side: 'left' | 'right', value: number, commit = false) {
    const nextLeft = side === 'left' ? value : activeLeft;
    const nextRight = side === 'right' ? value : activeRight;
    if (open.documents) setLeft(nextLeft);
    if (open.assistant) setRight(nextRight);
    if (commit) changeView({ ...(open.documents && { left: nextLeft }), ...(open.assistant && { right: nextRight }) });
  }
  async function flushPages() {
    return pages.current ? pages.current.flush() : !pageDirty;
  }
  async function saveBeforeReload(signal: AbortSignal) {
    const section = workspace.current;
    const selectedId = activeId.current;
    const isCurrent = () => !signal.aborted && !!section?.isConnected && workspace.current === section
      && activeId.current === selectedId;
    if (!ready || !isCurrent() || !await flushPages() || !isCurrent()) return false;
    await data.settleForBackup();
    return isCurrent();
  }
  useImperativeHandle(prepareUpdate, () => saveBeforeReload);
  const clearPassage = useCallback(()=>pages.current?.clearSelection(),[]);
  const reportPassage = useCallback((range?: DocumentSelection | DocumentCursor | null) => {
    if (!id || id !== activeId.current) return;
    setSelection(current => range === undefined ? undefined
      : current?.id === id && sameSelection(current.range, range) ? current : { id, range });
  }, [id]);
  function choose(id: string, close = true) {
    void data.flushAll();
    setSelected(id); setSelection(undefined); setHistory([]); hideMenu();
    changeView({ selected: id });
    if (mobile && close && panel === 'documents') dismiss();
  }
  function cancelPanel(event: SyntheticEvent<HTMLDialogElement>) {
    // File inputs also bubble cancel when their chooser closes.
    if (event.target !== event.currentTarget) return;
    event.preventDefault();
    dismiss();
  }
  function dismiss() {
    if (!panel) return;
    // Escape can arrive before the assistant finishes loading. The reload copy
    // still hides the real toolbar and no longer represents the closed drawer.
    document.getElementById('writing-refresh-chrome')?.remove();
    returnFocus.current = panel;
    saveRails(closedRails);
  }
  function focusPanelTrigger(name: 'documents' | 'assistant') {
    if (name === 'documents') docsTrigger.current?.focus();
    else document.querySelector<HTMLButtonElement>('.writing-main [aria-controls="writing-assistant"]')?.focus();
  }
  function toggle(name: 'documents' | 'assistant', trigger: HTMLButtonElement) {
    if (mobile) {
      if (panel === name) { dismiss(); return; }
      saveRails({ ...closedRails, [name]: true, last: name });
      return;
    }
    const next = !open[name];
    saveRails({ ...(bothRailsFit ? open : closedRails), [name]: next, last: next ? name : undefined });
    if (name === 'assistant' && next) focusAssistant.current = document.activeElement;
    if (!next) trigger.focus({ preventScroll: true });
  }
  function collapse(name: 'documents' | 'assistant') {
    if (mobile) { dismiss(); return; }
    saveRails({ ...open, [name]: false });
    requestAnimationFrame(() => focusPanelTrigger(name));
  }
  async function create(title = t.untitled, markdown = '', target = '', docx?: string, originalDocx?: string) {
    if (creating) return;
    // Keep input out of the previous document until the new one is ready.
    setCreating(true);
    try {
      if (!await flushPages()) return;
      const saved = await saveWriting(profileId, crypto.randomUUID(), undefined, { title, folder: target, markdown, deleted: false, docx, originalDocx });
      data.remember([saved]);
      if (activeId.current === id) choose(saved.id);
      return saved;
    } finally { setCreating(false); }
  }
  const droppingFiles = (event: DragEvent) => event.dataTransfer?.types.includes('Files') ?? false;
  const overPage = (event: DragEvent) => event.target instanceof Element && !!event.target.closest('.docx-paginated-surface');
  function dragOver(event: DragEvent) {
    if (!droppingFiles(event)) return;
    event.preventDefault();
    if (!canImport) {
      event.dataTransfer.dropEffect = 'none';
      setDropping(undefined);
      return;
    }
    event.dataTransfer.dropEffect = 'copy';
    setDropping(pages.current && overPage(event) ? 'editor' : 'files');
  }
  function dragLeave(event: DragEvent) {
    if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
    setDropping(undefined);
  }
  function dropFiles(event: DragEvent, capture = false) {
    if (!droppingFiles(event)) return;
    if (!canImport) {
      event.preventDefault();
      event.stopPropagation();
      setError('dropFailed');
      return;
    }
    const page = overPage(event);
    if (capture && !page) return;
    const files = [...event.dataTransfer.files];
    const images = row ? files.filter(writingImage) : [];
    // Let the editor handle a single native image. Finish a batch before opening another document.
    const batch = page && images.length > 0 && (files.length > 1 || extendedImage(images[0]));
    if (capture !== batch) return;
    if (batch) event.stopPropagation();
    event.preventDefault();
    if (!files.length) return;
    const documents = images.length ? files.filter(file => !writingImage(file)) : files;
    const target = page ? pages.current : null;
    void run(async () => {
      const skipped = target ? batch && !await target.dropImages(images, event.clientX, event.clientY) : images.length > 0;
      if (!documents.length) {
        if (skipped && !target) setError('dropFailed');
        return;
      }
      if (!await flushPages()) return;
      const { imported, failed } = await importBatch(profileId, documents, row?.folder ?? '', t.untitled, true, zipDestination.choose);
      if (!imported.length) return;
      data.remember(imported);
      if (!await flushPages()) return;
      choose(imported.at(-1)!.id);
      if (failed || skipped) setError('dropFailed');
    });
  }
  useEffect(() => {
    if (!dropping) return;
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape' && !isImeKey(event)) setDropping(undefined); };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [dropping]);
  function rename(row: WritingRevision, value: string) {
    const title = graphemePrefix(value.trim(), writingTitleLimit) || t.untitled;
    if (title !== row.title) void run(() => data.change(row, { title }));
  }
  function duplicate(row: WritingRevision) {
    void run(async () => {
      if (!await flushPages()) return;
      const latest = await data.latest(row);
      await create(latest.title, latest.markdown, latest.folder, latest.docx, latest.originalDocx);
    });
  }
  function copyWordText(row: WritingRevision) {
    return run(async () => {
      if (!await flushPages()) return;
      const { stageWordText } = await import('./wordFormatActions');
      // Include edits that were still pending when recovery was requested.
      // Keep the source package and its history on the original entry.
      const { title, folder, markdown } = await data.latest(row);
      const copy = await stageWordText({ title, folder, markdown: '', deleted: false }, markdown);
      if (activeId.current !== row.id) return;
      const titles = new Set(rows?.filter(item => item.folder === folder).map(item => item.title));
      let number = 2;
      let name: string;
      do {
        const suffix = ' (' + number++ + ')';
        name = graphemePrefix(title, writingTitleLimit - suffix.length) + suffix;
      } while (titles.has(name));
      await create(name, markdown, folder, copy.docx);
    });
  }
  function move(row: WritingRevision, value: string) {
    const target = value.trim().replace(/\/+$/, '');
    if (target !== row.folder) void run(() => data.change(row, { folder: target }));
  }
  function trashRow(row: WritingRevision) {
    void run(async () => {
      if (!await flushPages()) return;
      if (!await data.commit(await data.latest(row), { deleted: !row.deleted })) {
        if (row.id !== activeId.current || !data.hasPending(row.id)) setError('error');
        return;
      }
      if (!row.deleted && row.id === activeId.current) {
        const next = docs.find(item => item.id !== row.id);
        if (next) choose(next.id);
      }
    });
  }
  function download(row: WritingRevision) {
    void run(async () => {
      if (!await flushPages()) return;
      const latest = await data.latest(row);
      downloadTextFile(fileStem(latest.title) + '.md', latest.markdown, 'text/markdown');
    });
  }
  async function batch(action: BatchAction, selectedRows: WritingRevision[], folder?: string): Promise<BatchResult> {
    if (!await flushPages()) return { done: 0, failed: selectedRows.length };
    if (action !== 'purge' && row && selectedRows.some(item => item.id === row.id)) {
      const current = await data.latest(row);
      selectedRows = selectedRows.map(item => item.id === row.id ? current : item);
    }
    if (action === 'export') {
      const { exportDocuments } = await loadWritingFormats();
      exportDocuments(selectedRows.map(data.currentContent));
      return { done: selectedRows.length, failed: 0 };
    }
    let done = 0, failed = 0;
    for (const current of selectedRows) {
      try {
        if (action === 'purge') await data.purge(current);
        else if (!await data.commit(current, action === 'move'
          ? { folder: folder?.trim().replace(/\/+$/, '') ?? '' }
          : { deleted: true })) throw new Error('WRITING_SAVE');
        done++;
      } catch { failed++; }
    }
    return { done, failed };
  }

  const draftIds = useMemo(() => [...Object.keys(data.edits), ...(pageDirty && id ? [id] : [])], [data.edits, pageDirty, id]);
  const commandIds = useMemo(() => Object.keys(data.edits).filter(key => data.edits[key].command), [data.edits]);
  // Keep rail callbacks stable and read the latest handlers.
  async function openDocument(next: string) {
    if (await flushPages()) choose(next);
  }
  const handlers = { choose: openDocument, select: choose, rename, duplicate, move, trashRow, download, batch, collapse, remember: data.remember, settle: data.settleDocument, copyWordText };
  const rail = useRef(handlers);
  rail.current = handlers;
  const closeAssistant = useCallback(() => rail.current.collapse('assistant'), []);
  const awaitingPage = useRef<{ revision: string; needsText: boolean; finish: (shown: boolean) => void }>(null);
  const reportBody = useCallback((text: string, revision: string, ready: boolean) => {
    setBodyText(text);
    const pending = awaitingPage.current;
    if (pending?.revision === revision) pending.finish(ready && (!pending.needsText || !!text.trim()));
  }, []);
  useLayoutEffect(() => {
    if (awaitingPage.current && (pageDirty || saved?.revision !== awaitingPage.current.revision)) awaitingPage.current.finish(false);
  }, [pageDirty, saved?.revision]);
  useLayoutEffect(() => () => awaitingPage.current?.finish(false), []);
  const onApplied = useCallback((applied: WritingRevision[], open?: string) => {
    rail.current.remember(applied);
    if (open) rail.current.select(open, false);
    const target = applied.find(row => !row.deleted && row.id === (open ?? activeId.current));
    if (!target) return Promise.resolve(false);
    setSelection(undefined);
    // IndexedDB success alone says nothing about the page the user can see.
    awaitingPage.current?.finish(false);
    return new Promise<boolean>(resolve => {
      const finish = (shown: boolean) => {
        clearTimeout(timer);
        awaitingPage.current = null;
        resolve(shown);
      };
      const timer = setTimeout(() => finish(false), 15_000);
      awaitingPage.current = { revision: target.revision, needsText: !!target.markdown.trim(), finish };
    });
  }, []);
  const railSelect = useCallback((next: string) => rail.current.choose(next), []);
  const railRename = useCallback((row: WritingRevision, title: string) => rail.current.rename(row, title), []);
  const railDuplicate = useCallback((row: WritingRevision) => rail.current.duplicate(row), []);
  const railMove = useCallback((row: WritingRevision, folder: string) => rail.current.move(row, folder), []);
  const railTrash = useCallback((row: WritingRevision) => rail.current.trashRow(row), []);
  const railDownload = useCallback((row: WritingRevision) => rail.current.download(row), []);
  const railBatch = useCallback((action: BatchAction, chosen: WritingRevision[], folder?: string) => rail.current.batch(action, chosen, folder), []);

  function changeTitle(value: string) {
    if (!saved) return;
    const title = value.trim() || t.untitled;
    const current = data.currentContent(saved).title;
    if (title === current) return;
    const edit = titleEdit.current;
    // A focused field can still show an earlier title. Keep its revision for conflict recovery.
    const base = edit && (edit.local ?? edit.base.title) !== current ? edit.base : saved;
    if (edit) edit.local = title;
    void data.change(base, { title });
  }
  const titleField = row && saved && <label className="writing-document-name">
    <SingleLineField key={row.id} ref={titleInput} className="writing-filename" data-title-id={row.id} dir="auto" aria-label={t.name} defaultValue={row.title} disabled={draft?.command}
      {...titleInputEvents(changeTitle)} onFocus={() => { titleEdit.current = { base: data.currentContent(saved) }; }}
      onBlur={event => {
        titleEdit.current = undefined;
        event.currentTarget.value = data.currentContent(saved).title;
      }} onKeyDown={event => {
        if (event.key === 'Escape') {
          const edit = titleEdit.current;
          const conflict = draft && (draft.status === 'conflict' || draft.expected !== saved.revision);
          if (!conflict && edit?.local && edit.local === data.currentContent(saved).title) changeTitle(edit.base.title);
        } else if (event.key !== 'Enter') return;
        event.preventDefault();
        event.stopPropagation();
        event.currentTarget.blur();
      }}/>
    <WritingIcon name="rename"/>
  </label>;
  const requestedMenu = openingMenu ?? menu;
  // A backup can finish while its drawer is hidden. Only visible menus handle shortcuts.
  const activeMenu = requestedMenu === 'archive' && (!open.documents || inTrash) ? undefined : requestedMenu;
  const menuTrigger = activeMenu === 'archive' ? archiveTrigger : activeMenu === 'history' ? historyTrigger : fileTrigger;
  function hideMenu() {
    menuRequest.current++;
    setOpeningMenu(undefined);
    setMenu(undefined);
  }
  function closeMenu() {
    hideMenu();
    menuTrigger.current?.focus();
  }

  async function toggleMenu(next: NonNullable<typeof menu>) {
    if (menuBusy) return;
    if (activeMenu === next) { closeMenu(); return; }
    if (mobile && panel && next !== 'archive') saveRails(closedRails);
    // A save or history read can finish after the user switches or dismisses menus.
    const request = ++menuRequest.current;
    const current = () => request === menuRequest.current && activeId.current === id;
    setMenu(undefined);
    setOpeningMenu(next);
    try {
      if (!await flushPages() || !current()) return;
      if (next === 'history' && id) {
        await data.flushAll();
        if (!current()) return;
        const versions = await writingHistory(profileId, id);
        if (!current()) return;
        historyId.current = id;
        setHistory(versions); setHistoryError(false);
      }
      setMenu(next);
    } catch (error) {
      if (current()) throw error;
    } finally {
      if (request === menuRequest.current) setOpeningMenu(undefined);
    }
  }

  useEffect(() => {
    if (!activeMenu) return;
    const dropdown = menu && document.getElementById('writing-' + menu + '-menu');
    const trigger = menuTrigger.current;
    if (!trigger) return;
    const outside = (event: Event) => {
      if (!menuBusy && event.target instanceof Node && !dropdown?.contains(event.target) && !trigger.contains(event.target)) hideMenu();
    };
    const focusOutside = (event: FocusEvent) => {
      if (!document.documentElement.hasAttribute('data-pointer-input')) outside(event);
    };
    const keys = (event: KeyboardEvent) => {
      if (menuBusy || event.defaultPrevented || isImeKey(event)) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        closeMenu();
      } else if (dropdown && ['ArrowDown', 'ArrowUp'].includes(event.key) && !(event.target instanceof HTMLSelectElement)) {
        // Arrows stay in one column. Tab switches columns.
        const selector = menu !== 'history' ? 'button:enabled, input:enabled, select:enabled'
          : document.activeElement?.matches('.writing-history-delete') ? '.writing-history-delete:enabled' : '.writing-file-row:enabled';
        const items = [...dropdown.querySelectorAll<HTMLElement>(selector)].filter(item => item.getClientRects().length);
        if (!items.length) return;
        event.preventDefault();
        const index = items.indexOf(document.activeElement as HTMLElement);
        const next = event.key === 'ArrowDown' ? index + 1 : (index < 0 ? items.length : index) - 1;
        items[(next + items.length) % items.length].focus();
      }
    };
    const stop = !menuBusy && dismissOnScroll(dropdown ?? trigger, () => {
      if (dropdown?.contains(document.activeElement)) trigger.focus({ preventScroll: true });
      hideMenu();
    });
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', focusOutside);
    document.addEventListener('keydown', keys);
    return () => {
      if (stop) stop();
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', focusOutside);
      document.removeEventListener('keydown', keys);
    };
  }, [activeMenu, menu, menuBusy, menuTrigger]);

  const historyDisabled = menuBusy || pageDirty || Boolean(draft) || saved?.id !== historyId.current;
  const versionTime = (version: WritingRevision) => new Date(version.updatedAt).toLocaleString(locale);
  async function changeVersion(version: WritingRevision, action: 'restore' | 'delete') {
    if (!saved || saved.id !== version.id || historyDisabled) return;
    if (action === 'delete' && !window.confirm(`${t.history} · ${versionTime(version)}\n${t.confirmPurge.replace('{count}', '1')}`)) return;
    setMenuBusy(true); setHistoryError(false);
    try {
      if (action === 'delete') {
        await deleteWritingVersion(profileId, saved.id, version.revision);
        setHistory(rows => rows.filter(item => item.revision !== version.revision));
        historyTrigger.current?.focus({ preventScroll: true });
        return;
      }
      if (!await data.commit(saved, { ...writingFields(version), deleted: false })) {
        setHistoryError(true);
        return;
      }
      reportPassage();
      closeMenu();
    } catch { setHistoryError(true); }
    finally { setMenuBusy(false); }
  }

  // Panel animations and view preference writes should not rerender the paginated editor.
  const editor = useMemo(() => saved && <ZoomHost.Provider value={{ host: zoomHost, documentId: saved.id, profileId,
    labels: { ...messages('treeDiagram')[locale].zoom, custom: t.wordCustom, confirm: t.confirm, cancel: t.cancel } }}>
    <WordWorkspace key={saved.id + ':' + session} row={saved} profileId={profileId} locale={locale} t={t} dirty={pageDirty}
      copyText={() => rail.current.copyWordText(saved)}
      onState={state => setPageDraft(previous => state === 'saved' ? undefined : { row: previous?.row ?? saved, state })}
      discard={() => {
        setPageDraft(undefined);
        setSession(value => value + 1);
        reportPassage();
      }} handle={pages} report={open.assistant ? reportPassage : undefined} onText={reportBody}
      settle={() => rail.current.settle(saved.id)} remember={rows => rail.current.remember(rows)} openFiles={() => fileTrigger.current?.click()}/>
  </ZoomHost.Provider>, [saved, zoomHost, profileId, locale, t, session, pageDirty, open.assistant, reportPassage, reportBody]);

  const assistantButton = <AssistantTrigger className="writing-icon-button button" keepVisible={mobile} open={assistantVisible} pending={assistantPending} controls="writing-assistant"
    label={t.assistant} disabled={viewPending} onToggle={trigger => toggle('assistant', trigger)}/>;
  const paperLoading = <div className="writing-paged writing-paper-loading" aria-busy="true" aria-label={t.document}/>;
  const files = <WritingFiles canImport={canImport} archive={menu === 'archive'} close={closeMenu} busy={menuBusy} setBusy={setMenuBusy} profileId={profileId} t={t}
    chooseZipFolder={zipDestination.choose}
    backupReady={messages('profileBackup')[locale].prepared}
    folder={row?.folder ?? ''} document={row} documents={rows ?? []} currentContent={data.currentContent}
    onNew={create} onChoose={openDocument} onImported={data.remember} onBackup={data.settleForBackup}
    onReadDocument={async document => {
      if (!await flushPages()) throw new Error('WRITING_SAVE');
      return data.latest(document);
    }}/>;
  const createButton = (empty = false) => <button type="button" className={empty ? 'primary writing-empty-create' : 'button writing-icon-button writing-new'}
    title={t.newDocument} aria-label={t.newDocument} disabled={!canImport} onClick={() => void run(() => create())}><WritingIcon name="plus"/>{empty && t.newDocument}</button>;

  return <section ref={workspace} className="writing-page" data-untitled={t.untitled} data-nosnippet={ready ? '' : undefined}>
    {zipDestination.dialog}
    <div className="writing-layout" style={{ '--writing-left': activeLeft + 'px', '--writing-right': activeRight + 'px' } as CSSProperties}
      data-documents={open.documents} data-assistant={assistantVisible} data-view-pending={viewPending || undefined}
      data-rails-changed={changedRails ? '' : undefined}
      onDragOver={dragOver} onDragLeave={dragLeave}
      onDropCapture={event => { setDropping(undefined); dropFiles(event, true); }} onDrop={dropFiles}>
      {dropping && <div className="writing-drop" role="status"><WritingIcon name="folder"/><p>{t.dropImport}{dropping === 'editor' && <> · {t.dropImage}</>}</p></div>}
      {!mobile && open.documents && <WritingResizer side="left" label={t.leftWidth} value={activeLeft} {...leftLimits} max={leftMax}
        onChange={value => resizeRail('left', value)} onCollapse={() => collapse('documents')}
        onCommit={value => resizeRail('left', value, true)}/>}
      {!mobile && assistantVisible && <WritingResizer side="right" label={t.rightWidth} value={activeRight} {...rightLimits} max={rightMax}
        onChange={value => resizeRail('right', value)} onCollapse={() => collapse('assistant')}
        onCommit={value => resizeRail('right', value, true)} onDragChange={setResizingAssistant}/>}
      <dialog className="writing-panel writing-documents" id="writing-documents" aria-label={inTrash ? t.trash : t.documents} inert={!open.documents} hidden={!mobile && !open.documents} ref={docsDialog}
        onKeyDownCapture={preventRepeatedEnter} onCancel={cancelPanel}>
        <div className="writing-documents-header">
          {inTrash ? <div className="writing-documents-subhead">
            <button type="button" className="button writing-icon-button writing-trash-back" aria-label={t.back} title={t.back}
              onClick={() => setInTrash(false)}><WritingIcon name="back"/></button>
            <h2>{t.trash}</h2>
          </div> : <h2>{t.documents}</h2>}
          <div className="writing-actions">
            {!inTrash && <>
              {createButton()}
              <button type="button" className="button writing-icon-button writing-archive-trigger" ref={archiveTrigger}
                aria-label={t.fileEdit} title={t.fileEdit} aria-controls={menu === 'archive' ? 'writing-archive-menu' : undefined} aria-expanded={menu === 'archive'} aria-busy={openingMenu === 'archive' || undefined}
                onClick={() => void run(() => toggleMenu('archive'))}><WritingIcon name="archive"/></button>
              {menu === 'archive' && files}
            </>}
            {mobile && <button type="button" className="button writing-icon-button writing-dismiss" aria-label={t.close} onClick={dismiss}><WritingIcon name="close"/></button>}
          </div>
        </div>
        {(open.documents || documentsOpened) && rows && !data.loadError && <DocumentManager t={t} locale={locale} inTrash={inTrash} showTrash={setInTrash} documents={rows} selected={id} drafts={draftIds} commands={commandIds}
          onSelect={railSelect} onRename={railRename} onDuplicate={railDuplicate} onMove={railMove}
          onTrash={railTrash} onDownload={railDownload} onBatch={railBatch}/>}
      </dialog>
      <section className="writing-panel writing-main" inert={creating} aria-busy={creating || undefined} data-toolbar-hidden={toolbarHidden || undefined} aria-label={t.document}
        onKeyDownCapture={event => {
          if (!id || !writingShortcut(event.nativeEvent, 's')) return;
          event.preventDefault();
          event.stopPropagation();
          if (event.target instanceof HTMLElement && event.target.matches('.writing-filename')) event.target.blur();
          void run(async () => { if (await flushPages()) await data.flushDraft(id); });
        }}
        onBlur={event => {
          if (event.relatedTarget instanceof Node && aiDialog.current?.contains(event.relatedTarget)) {
            pages.current?.report();
          }
          if (id && event.target.closest('.writing-document-name')) void data.flushDraft(id);
        }}>
        <div className="writing-editor-toolbar" onKeyDownCapture={preventRepeatedEnter} data-restoring={loading && !profileError || undefined}>
          <div className="writing-editor-controls">
            <a href="/today" className="button writing-icon-button writing-home" aria-label={copy[locale].today} title={copy[locale].today}
              onClick={event => {
                if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
                event.preventDefault();
                const link = event.currentTarget;
                const keyboard = keyboardClick(event.nativeEvent);
                void run(async () => {
                  if (!await flushPages()) return;
                  await data.settleForBackup();
                  if (link.isConnected) onToday(keyboard);
                });
              }}><WritingIcon name="home"/></a>
            <button type="button" ref={docsTrigger} className="button writing-icon-button writing-documents-trigger" aria-label={t.documents} title={t.documents}
              aria-controls="writing-documents" aria-expanded={mobile ? panel === 'documents' : open.documents}
              disabled={viewPending} onClick={event => toggle('documents', event.currentTarget)}><WritingIcon name="folder"/></button>
            <button type="button" ref={fileTrigger} className="button writing-icon-button writing-file-trigger" aria-label={t.file} title={t.file}
              aria-controls={menu === 'file' ? 'writing-file-menu' : undefined} aria-expanded={menu === 'file'} aria-busy={openingMenu === 'file' || undefined}
              aria-disabled={menuBusy || undefined} disabled={!canImport && !row}
              onClick={() => void run(() => toggleMenu('file'))}><WritingIcon name="document"/></button>
            {menu === 'file' && files}
          </div>
          {titleField}
          <div className="writing-editor-controls">
            {(row || loading) && <button type="button" className="button writing-icon-button writing-toolbar-toggle"
              aria-expanded={!toolbarHidden} title={toggleLabel} aria-label={toggleLabel} disabled={loading}
              onClick={() => { setCollapsed(!toolbarHidden); changeView({ toolbarHidden: !toolbarHidden }); }}>
              <WritingIcon name="chevron"/>
            </button>}
            {(row || loading) && <button type="button" ref={historyTrigger} className="button writing-icon-button writing-history-trigger" aria-label={t.history} title={t.history}
              aria-controls={row && menu === 'history' ? 'writing-history-menu' : undefined} aria-expanded={menu === 'history'} aria-busy={openingMenu === 'history' || undefined}
              aria-disabled={menuBusy || undefined} disabled={loading}
              onClick={() => void run(() => toggleMenu('history'))}><WritingIcon name="history"/></button>}
            {row && menu === 'history' && <section id="writing-history-menu" className="writing-dropdown writing-history" aria-label={t.history} aria-busy={menuBusy}>
              {historyError && <p className="error" role="alert">{draft ? t.saveError : t.error}</p>}
              {history.length === 0
                ? <p className="writing-history-empty">{t.noVersions}</p>
                : <ul className="writing-history-list">{history.map(version => <li key={version.revision}>
                  <button type="button" className="writing-file-row" title={t.restore}
                    aria-label={t.restore + ' ' + versionTime(version)} disabled={historyDisabled}
                    onClick={() => void changeVersion(version, 'restore')}>
                    <time dateTime={version.updatedAt}>{versionTime(version)}</time>
                  </button>
                  <button type="button" className="writing-icon-button writing-history-delete" title={t.purge}
                    aria-label={t.purge + ' ' + versionTime(version)} disabled={historyDisabled}
                    onClick={() => void changeVersion(version, 'delete')}>
                    <WritingIcon name="trash"/>
                  </button>
                </li>)}</ul>}
            </section>}
            {assistantButton}
          </div>
        </div>
        {profileError}
        {data.loadError && <div className={saved ? 'error' : 'writing-paged'} role="alert">{t.error} <button className="button" onClick={data.retryLoad}>{t.retry}</button></div>}
        {saved && queueIssue && <p role={queueIssue === 'tooLarge' ? 'status' : 'alert'}>
          {messages('writingSync')[locale][queueIssue]}{' '}
          {queueIssue === 'queueFailed' && <button type="button" className="button" onClick={() => data.retryQueue(saved)}>{t.retry}</button>}
        </p>}
        {ready && <WritingSyncConflicts key={profileId} profileId={profileId} locale={locale}
          onPrepare={async () => { if (!await flushPages()) return false; await data.settleForBackup(); return true; }}
          onSaved={version => data.remember([version])}/>}
        {error && <p className="error" role="alert">{error}</p>}
        <h1 className="sr-only">{t.title}</h1>
        {loading ? paperLoading
          : data.loadError && !saved ? null
          : !row || !saved ? <div className="writing-empty"><WritingIcon name="document"/>{createButton(true)}</div>
          : <>
          {editor}
          {draft && draft.status !== 'saving' && <div role="alert" className="error"><p>{draft.status === 'conflict' ? t.conflict : t.saveError}</p><div className="writing-actions">
            <button className="button" onClick={() => void (draft.status === 'conflict' ? run(async () => { const copy = await data.recover(saved); if (copy) { data.remember([copy]); choose(copy.id); } }) : data.retry(saved.id))}>{draft.status === 'conflict' ? t.duplicate : t.retry}</button>
            <button className="button" onClick={() => downloadTextFile(fileStem(row.title) + '.md', row.markdown, 'text/markdown')}>{t.export}</button>
          </div></div>}
        </>}
        <div className="writing-footer">
          <span>{row && stats}</span>
          <div ref={setZoomHost} className="writing-zoom-host"/>
          <span role="status" data-saved={(row && !draft && !pageDirty) || undefined}>{!row || pageDraft?.state === 'error' ? '' : pageDirty ? t.saving : draft ? (draft.status === 'saving' ? t.saving : '') : <><WritingIcon name="check"/>{t.saved}</>}</span>
        </div>
      </section>
      {assistantPending && <span className="sr-only" role="status">{copy[locale].loadingPage}</span>}
      <dialog className="writing-panel writing-assistant" id="writing-assistant" aria-label={t.assistant} inert={!assistantVisible} hidden={!mobile && !assistantVisible} ref={aiDialog}
        onPointerDownCapture={() => pages.current?.report()}
        onCancel={cancelPanel}>
        {assistantError && <p className="error" role="alert">{t.error} <button className="button writing-dismiss" type="button" onClick={() => collapse('assistant')}>{t.close}</button></p>}
        {Assistant && <Assistant profileId={profileId} removedSkills={data.view?.removedSkills} locale={locale} t={t} document={row?.deleted ? undefined : saved}
          selection={selection?.id === id ? selection?.range : undefined} clearSelection={clearPassage}
          resizing={resizingAssistant} onReady={setAssistantReady} visible={assistantVisible}
          onClose={closeAssistant} creating={creating} blocked={!!draft || pageDirty || !canImport} onApplied={onApplied}/>}
      </dialog>
    </div>
  </section>;
}
