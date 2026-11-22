import { isImeKey, SingleLineField } from './SingleLineField';
import { messages } from '../locales';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import type { Locale } from '../shared/content';
import { findSavedTree, recordTree } from '../data/lookupHistory';
import { readTreeDraft, saveTreeDraft } from '../data/treeDraft';
import { offlineGroupReady } from '../data/offline';
import { createTreeParser } from '../data/treeParser';
import { useExitPresence } from './DisclosurePanel';
import { closeModal, cycleModalFocus, showModal } from './modal';
import { addChild, addSibling, blankTree, canDropNode, drawTree, isClearedTree, isWrittenTreeInput, moveConstituent, movementTargets, cancelMovement, exampleSentence, exampleTree, labelAllowed, labelLines, layoutTree, moveNode, orderedDependencyNodes, removeNode, renameNode, reorderTo, reparentNode, sentenceFileName, treeEdgeLabelPoint, treeFileName, treeForms, treeArrowPath, treeArrowPoints, treePdf, treeSvg, treeText, type TreeDiagram as Diagram, type TreeForm, type TreePdfLabel } from '../shared/tree';
import { loadWordNetPos, type PosLookup } from '../shared/wordnet-pos';
import { SettingsPicker } from './SettingsPicker';
import { labelIndex, movementIndexMark, movementPairs } from '../shared/tree-movement';

const labels = messages('treeDiagram');
const historyCopy = messages('lookupHistory_lookupHistoryCopy');
const backupLabels = messages('profileBackup');
const shortcutHoldMs = 500;
type ExportKind = 'save' | 'export';
const exportFormats = [['svg', 'SVG'], ['png', 'PNG'], ['webp', 'WebP'], ['jpeg', 'JPEG'], ['pdf', 'PDF']] as const;
type ExportFormat = typeof exportFormats[number][0];
const exportExtension: Record<ExportFormat, string> = { svg: 'svg', png: 'png', webp: 'webp', jpeg: 'jpg', pdf: 'pdf' };
const treeSymbols = [
  ['prime', '′'],
  ['backslash', '\\'],
  ['slash', '/'],
  ['bar', '|'],
  ['roleMark', '@'],
  ['lambda', 'λ'],
  ['empty', '∅'],
  ['openBracket', '['],
  ['closeBracket', ']'],
] as const;

function moveFormat(event: KeyboardEvent<HTMLButtonElement>, index: number) {
  const next = event.key === 'ArrowDown' ? (index + 1) % exportFormats.length : event.key === 'ArrowUp' ? (index - 1 + exportFormats.length) % exportFormats.length : event.key === 'Home' ? 0 : event.key === 'End' ? exportFormats.length - 1 : -1;
  if (next < 0) return;
  event.preventDefault();
  event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role=option]')[next]?.focus();
}

function isBackdropClick(event: React.MouseEvent<HTMLDialogElement>) {
  if (event.target !== event.currentTarget) return false;
  const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
  return event.clientX < left || event.clientX >= right || event.clientY < top || event.clientY >= bottom;
}

function NodeLabel({ label, linked }: { label: string; linked: boolean }) {
  const mark = linked ? movementIndexMark(label) : undefined;
  let offset = 0;
  return labelLines(label).map((line, index) => {
    if (!mark) return <span key={index}>{line}</span>;
    const start = label.indexOf(line, offset);
    offset = start + line.length;
    if (mark.offset < start || mark.offset >= offset) return <span key={index}>{line}</span>;
    const at = mark.offset - start;
    return <span key={index}>{line.slice(0, at)}<span className="tree-movement-index">{mark.text}</span>{line.slice(at + mark.text.length)}</span>;
  });
}

function HistoryIcon({ direction }: { direction: 'undo' | 'redo' }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {direction === 'undo'
      ? <><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5 5.5 5.5 0 0 1-5.5 5.5H11"/></>
      : <><path d="M15 14 20 9l-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0-5.5 5.5 5.5 5.5 0 0 0 5.5 5.5H13"/></>}
  </svg>;
}

function ZoomIcon({ direction }: { direction: 'in' | 'out' }) {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" focusable="false">
    <circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.4 15.4 4.6 4.6"/><path d="M7.5 10.5h6"/>{direction === 'in' && <path d="M10.5 7.5v6"/>}
  </svg>;
}

function FullscreenIcon({ exit }: { exit: boolean }) {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {exit
      ? <><path d="M9 4v5H4"/><path d="M15 4v5h5"/><path d="M9 20v-5H4"/><path d="M15 20v-5h5"/></>
      : <><path d="M4 9V4h5"/><path d="M20 9V4h-5"/><path d="M4 15v5h5"/><path d="M20 15v5h-5"/></>}
  </svg>;
}

function ClearIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M4 7h16"/><path d="M9.5 7V5.2A1.2 1.2 0 0 1 10.7 4h2.6a1.2 1.2 0 0 1 1.2 1.2V7"/>
    <path d="M6.3 7l.9 12a1.2 1.2 0 0 0 1.2 1.1h7.2a1.2 1.2 0 0 0 1.2-1.1l.9-12"/>
    <path d="M10.2 11v5.5M13.8 11v5.5"/>
  </svg>;
}

function acceptedName(value: string, fallback: string) {
  const filename = (value.trim() || fallback).replace(/\.(svg|png|webp|jpe?g|pdf)$/i, '');
  if (!filename || filename.length > 80 || /[<>:"/\\|?*]/.test(filename) || /[. ]$/.test(filename) || Array.from(filename).some(character => character.charCodeAt(0) < 32)) return;
  return filename;
}

function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function safeColor(value: string, fallback: string) {
  return /^(?:rgb\(\d{1,3}, \d{1,3}, \d{1,3}\)|rgba\(\d{1,3}, \d{1,3}, \d{1,3}, (?:0|1|0?\.\d+)\)|#[0-9a-f]{6})$/i.test(value) ? value : fallback;
}

function labelBitmap(label: string): TreePdfLabel {
  const rows = labelLines(label);
  if (rows.every(line => [...line].every(char => { const code = char.charCodeAt(0); return code >= 32 && code <= 126; }))) return null;
  const canvas = document.createElement('canvas');
  const scale = 2;
  const font = '600 16px system-ui, sans-serif';
  const probe = canvas.getContext('2d');
  if (!probe) throw new Error('TREE_EXPORT');
  probe.font = font;
  const cssWidth = Math.max(1, ...rows.map(line => Math.ceil(probe.measureText(line).width)));
  const cssHeight = rows.length === 1 ? 20 : rows.length * 18;
  canvas.width = cssWidth * scale;
  canvas.height = cssHeight * scale;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('TREE_EXPORT');
  context.scale(scale, scale);
  context.fillStyle = '#fff';
  context.fillRect(0, 0, cssWidth, cssHeight);
  context.fillStyle = '#000';
  context.font = font;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  rows.forEach((line, index) => context.fillText(line, cssWidth / 2, rows.length === 1 ? cssHeight / 2 : index * 18 + 9));
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
  const rgb = new Uint8Array(canvas.width * canvas.height * 3);
  for (let index = 0, target = 0; index < pixels.length; index += 4, target += 3) { rgb[target] = pixels[index]; rgb[target + 1] = pixels[index + 1]; rgb[target + 2] = pixels[index + 2]; }
  return { width: canvas.width, height: canvas.height, cssWidth, cssHeight, rgb };
}

type NodeMenuState = { id: string; invoker: HTMLElement; rect: { left: number; right: number; top: number; bottom: number } };

type NodeAction = { key: string; label: string; disabled?: boolean; hidden?: boolean; checked?: boolean; run: () => void };

function NodeMenu({ menu, label, items, onAction, onClose }: { menu: NodeMenuState; label: string; items: NodeAction[]; onAction: (item: NodeAction) => void; onClose: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 148, height: 228 });
  useLayoutEffect(() => { root.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) onClose(); };
    const dismiss = () => {
      if (root.current?.contains(document.activeElement)) menu.invoker.focus({ preventScroll: true });
      onClose();
    };
    const scroll = (event: Event) => {
      if (event.target instanceof Node && root.current?.contains(event.target)) return;
      const rect = menu.invoker.getBoundingClientRect();
      if (rect.left !== menu.rect.left || rect.top !== menu.rect.top) dismiss();
    };
    document.addEventListener('pointerdown', outside);
    window.addEventListener('scroll', scroll, true);
    window.addEventListener('resize', dismiss);
    const viewport = innerWidth < 1200 ? window.visualViewport : undefined;
    viewport?.addEventListener('scroll', dismiss);
    viewport?.addEventListener('resize', dismiss);
    return () => { document.removeEventListener('pointerdown', outside); window.removeEventListener('scroll', scroll, true); window.removeEventListener('resize', dismiss); viewport?.removeEventListener('scroll', dismiss); viewport?.removeEventListener('resize', dismiss); };
  }, [menu, onClose]);
  useEffect(() => {
    if (!root.current) return;
    const observer = new ResizeObserver(([entry]) => setSize({ width: entry.borderBoxSize[0].inlineSize, height: entry.borderBoxSize[0].blockSize }));
    observer.observe(root.current);
    return () => observer.disconnect();
  }, []);
  const viewport = window.visualViewport;
  const viewportLeft = viewport?.offsetLeft ?? 0, viewportTop = viewport?.offsetTop ?? 0;
  const viewportWidth = viewport?.width ?? innerWidth, viewportBottom = viewportTop + (viewport?.height ?? innerHeight);
  const below = viewportBottom - menu.rect.bottom >= size.height + 10;
  const left = Math.max(viewportLeft + 8, Math.min((menu.rect.left + menu.rect.right - size.width) / 2, viewportLeft + viewportWidth - size.width - 8));
  const top = Math.max(viewportTop + 8, Math.min(below ? menu.rect.bottom + 10 : menu.rect.top - size.height - 10, viewportBottom - size.height - 8));
  return <div ref={root} className="tree-node-menu" role="menu" aria-label={label} onKeyDown={event => {
    if (event.key === 'Tab' || event.key === 'Escape') {
      if (event.key === 'Escape' || menu.invoker.closest('[aria-modal=true]')) event.preventDefault();
      menu.invoker.focus({ preventScroll: true });
      onClose();
      return;
    }
    const options = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
    const index = options.indexOf(document.activeElement as HTMLButtonElement);
    const next = event.key === 'ArrowDown' ? (index + 1) % options.length : event.key === 'ArrowUp' ? (index - 1 + options.length) % options.length : event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 : -1;
    if (next >= 0) { event.preventDefault(); options[next]?.focus({ preventScroll: true }); options[next]?.scrollIntoView({ block: 'nearest' }); }
  }} style={{ left, top, maxWidth: viewportWidth - 16, maxHeight: Math.max(44, (viewport?.height ?? innerHeight) - 16) }}>
    {items.filter(item => !item.hidden).map(item => <button key={item.key} aria-keyshortcuts={item.key} type="button" role={item.checked === undefined ? 'menuitem' : 'menuitemcheckbox'} aria-checked={item.checked} disabled={item.disabled} onPointerDown={event => event.preventDefault()} onClick={() => onAction(item)}>{item.label}</button>)}
  </div>;
}

function themeColors() {
  const probe = document.createElement('span');
  probe.style.borderColor = 'var(--control)';
  document.body.appendChild(probe);
  const colors = { line: safeColor(getComputedStyle(probe).borderColor, '#7A827A') };
  probe.remove();
  return colors;
}

export function TreeDiagram({ locale, profileId, initialQuery = '', disabled = false }: { locale: Locale; profileId: string; initialQuery?: string; disabled?: boolean }) {
  const t = labels[locale];
  const localeRef = useRef(locale);
  localeRef.current = locale;
  const sourceRef = useRef<HTMLTextAreaElement>(null);
  const [source, setSource] = useState(exampleSentence);
  const [draggingId, setDraggingId] = useState<string>();
  const [dropId, setDropId] = useState<string>();
  const [nodeMenu, setNodeMenu] = useState<NodeMenuState>();
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const shortcutsDialog = useRef<HTMLDialogElement>(null);
  const shortcutsInvoker = useRef<HTMLElement | null>(null);
  const shortcutPress = useRef<{ key: string; at: number } | null>(null);
  useEffect(() => {
    if (shortcutsOpen) showModal(shortcutsDialog.current);
  }, [shortcutsOpen]);
  const closeShortcuts = () => {
    shortcutPress.current = null;
    closeModal(shortcutsDialog.current, () => {
      setShortcutsOpen(false);
      shortcutsInvoker.current?.focus({ preventScroll: true });
      shortcutsInvoker.current = null;
    });
  };
  const [editingId, setEditingId] = useState<string>();
  const dragFrame = useRef(0);
  const longPress = useRef<{ timer: ReturnType<typeof setTimeout>; pointerId: number; x: number; y: number } | null>(null);
  const cancelLongPress = useCallback(() => { if (longPress.current) clearTimeout(longPress.current.timer); longPress.current = null; }, []);
  const editRevision = useRef(0);
  const parser = useMemo(createTreeParser, []);
  const drawRequest = useRef<AbortController | undefined>(undefined);
  useEffect(() => () => { drawRequest.current?.abort(); parser.dispose(); }, [parser, profileId]);
  type Step = { diagram: Diagram; form: TreeForm; selected: string; source: string; draft: string; generated: boolean };
  const past = useRef<Step[]>([]);
  const future = useRef<Step[]>([]);
  const labelUndo = useRef<string | undefined>(undefined);
  const [, bumpHistory] = useState(0);
  const [diagram, setDiagram] = useState<Diagram>(() => exampleTree());
  const [form, setForm] = useState<TreeForm>('constituency');
  const requestedForm = useRef<TreeForm>('constituency');
  const commitForm = useCallback((value: TreeForm) => {
    parser.dispose(value);
    requestedForm.current = value;
    setForm(value);
  }, [parser]);
  const [selected, setSelected] = useState('n1');
  const [draft, setDraft] = useState('S');
  const [naming, setNaming] = useState<ExportKind>();
  const [fallback, setFallback] = useState('');
  const [exportName, setExportName] = useState('');
  const [exportError, setExportError] = useState('');
  const [notice, setNotice] = useState('');
  const [problem, setProblem] = useState('');
  const [draftReady, setDraftReady] = useState(false);
  const [autoSaveFailed, setAutoSaveFailed] = useState(false);
  const [generated, setGenerated] = useState(true);
  const diagramRef = useRef(diagram);
  const labelRef = useRef<HTMLTextAreaElement>(null);
  const focusLabel = useRef(false);
  const symbolInput = useRef<HTMLTextAreaElement>(null);
  const symbolCaret = useRef({ start: 0, end: 0 });
  const editOrigin = useRef('');
  const inlineHistory = useRef<{ past: Step[]; future: Step[] } | null>(null);
  const returnToNode = useRef(false);
  const focusBeforeEdit = useRef<Element | null>(null);
  const nameDialog = useRef<HTMLDialogElement>(null);
  const nameCancel = useRef<HTMLButtonElement>(null);
  const saveButton = useRef<HTMLButtonElement>(null);
  const exportButton = useRef<HTMLButtonElement>(null);
  const [format, setFormat] = useState<ExportFormat>('svg');
  const [formatsOpen, setFormatsOpen] = useState(false);
  const suffixRef = useRef<HTMLButtonElement>(null);
  const formatMenu = useRef<HTMLDivElement>(null);
  const formatFromKeys = useRef(false);
  const formatsPresent = useExitPresence(formatsOpen, formatMenu);
  const frameRef = useRef<HTMLDivElement>(null);
  const fullscreenButton = useRef<HTMLButtonElement>(null);
  // Vertical scrolling stays native until the board is wide enough for two-axis touch panning.
  const scrollRef = useRef<HTMLDivElement>(null);
  const [frame, setFrame] = useState({ width: 0, height: 0, left: 0, top: 0, measured: false });
  const [zoom, setZoom] = useState<number | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [panX, setPanX] = useState(0);
  const pendingScroll = useRef<number | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<
    | { mode: 'pending' | 'pan'; x: number; y: number; direct: boolean; pointerId: number }
    | { mode: 'pinch'; distance: number; scale: number; contentX: number; contentY: number; anchorX: number; offsetY: number }
    | null
  >(null);
  diagramRef.current = diagram;
  const selectedId = diagram.nodes.some(node => node.id === selected) ? selected : diagram.root;
  const linkedNodes = useMemo(() => new Set(movementPairs(diagram.nodes, diagram.root).flatMap(pair => [pair.antecedent, pair.trace])), [diagram]);
  const layout = useMemo(() => layoutTree(diagram), [diagram]);
  const fitScale = frame.width > 0 && frame.height > 0 ? Math.min(1, frame.width / Math.max(1, layout.width), frame.height / Math.max(1, layout.height)) : 1;
  const minScale = Math.min(0.1, fitScale);
  const scale = zoom ?? fitScale;
  const contentWidth = layout.width * scale;
  const contentHeight = layout.height * scale;
  // Horizontal pan is clamped so the content edge can never leave the frame; smaller content centred.
  const clampPan = (value: number, size: number, visible: number) => visible > 0 ? Math.max(Math.min(0, visible - size), Math.min(0, value)) : 0;
  const baseX = frame.width > 0 ? Math.max(0, (frame.width - contentWidth) / 2) : 0;
  const baseY = frame.height > 0 ? Math.max(0, (frame.height - contentHeight) / 2) : 0;
  const panShift = clampPan(panX, contentWidth, frame.width);
  const sideways = frame.width > 0 && contentWidth > frame.width + 0.5;
  const percent = Math.round(scale * 100);
  const limit = (value: number, minimum: number) => Math.min(4, Math.max(minimum, Number(value.toFixed(3))));
  const viewport = { scale, minScale, frame, baseX, baseY, panShift, contentWidth, width: layout.width, height: layout.height, sideways };
  const view = useRef(viewport);
  view.current = viewport;
  // Applied after the new content height is in the DOM so the zoom anchor stays under the cursor.
  useLayoutEffect(() => {
    if (pendingScroll.current === null || !scrollRef.current) return;
    scrollRef.current.scrollTop = pendingScroll.current;
    pendingScroll.current = null;
  }, [scale, expanded]);

  const applyAnchoredZoom = (value: number, x: number, y: number, contentX: number, contentY: number) => {
    const state = view.current;
    const width = state.width * value, height = state.height * value;
    const baseX = Math.max(0, (state.frame.width - width) / 2), baseY = Math.max(0, (state.frame.height - height) / 2);
    setZoom(value);
    setPanX(clampPan(x - baseX - contentX * value, width, state.frame.width));
    pendingScroll.current = Math.max(0, baseY + contentY * value - y);
  };
  // Zoom around a screen point so the content under the pointer stays put.
  const setScaleAt = (next: number, clientX: number, clientY: number) => {
    const element = scrollRef.current;
    const state = view.current;
    const value = limit(next, state.minScale);
    if (!element || value === state.scale) return;
    const rect = element.getBoundingClientRect();
    const x = clientX - rect.left - state.frame.left, y = clientY - rect.top - state.frame.top;
    const contentX = (x - state.baseX - state.panShift) / state.scale;
    const contentY = (element.scrollTop + y - state.baseY) / state.scale;
    applyAnchoredZoom(value, x, y, contentX, contentY);
  };
  const zoomAtCentre = (factor: number) => {
    const element = scrollRef.current;
    if (!element) return;
    const rect = element.getBoundingClientRect();
    const state = view.current;
    setScaleAt(state.scale * factor, rect.left + state.frame.left + state.frame.width / 2, rect.top + state.frame.top + state.frame.height / 2);
  };
  const fitToCard = () => {
    setZoom(null);
    setPanX(0);
    pendingScroll.current = null;
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  };
  const setFullscreen = useCallback((value: boolean) => {
    fullscreenButton.current?.focus({ preventScroll: true });
    setExpanded(value);
    setPanX(0);
    pendingScroll.current = 0;
  }, []);
  useLayoutEffect(() => {
    const board = frameRef.current;
    if (!expanded || !board) return;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = 'hidden';
    // Keep the same mounted board while removing the obscured controls from focus and accessibility.
    const background: HTMLElement[] = [];
    for (let element: HTMLElement = board; element.parentElement && element.parentElement !== document.body; element = element.parentElement) {
      for (const sibling of element.parentElement.children) {
        if (sibling !== element && sibling instanceof HTMLElement && !sibling.inert) {
          sibling.inert = true;
          background.push(sibling);
        }
      }
    }
    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented && !isImeKey(event)) setFullscreen(false);
    };
    document.addEventListener('keydown', escape);
    return () => {
      root.style.overflow = previous;
      for (const sibling of background) sibling.inert = false;
      document.removeEventListener('keydown', escape);
    };
  }, [expanded, setFullscreen]);

  const startGesture = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || (event.target instanceof Element && event.target.closest('.tree-node-edit'))) return;
    if (event.isPrimary) {
      pointers.current.clear();
      gesture.current = null;
    }
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const element = scrollRef.current;
    const state = view.current;
    if (!element) return;
    if (pointers.current.size >= 2) {
      cancelLongPress();
      if (movementDrag.current) {
        movementDrag.current = null;
        suppressMoveClick.current = true;
        finishDrag();
      }
      const [first, second] = [...pointers.current.values()];
      const rect = element.getBoundingClientRect();
      const anchorX = (first.x + second.x) / 2, anchorY = (first.y + second.y) / 2;
      const offsetY = anchorY - rect.top - state.frame.top;
      gesture.current = {
        mode: 'pinch',
        distance: Math.max(1, Math.hypot(second.x - first.x, second.y - first.y)),
        scale: state.scale,
        contentX: (anchorX - rect.left - state.frame.left - state.baseX - state.panShift) / state.scale,
        contentY: (element.scrollTop + offsetY - state.baseY) / state.scale,
        anchorX, offsetY,
      };
      return;
    }
    if (!state.sideways || movementDrag.current) return;
    const direct = event.pointerType === 'touch' || event.pointerType === 'pen';
    if (!direct && event.target instanceof Element && event.target.closest('.tree-node')) return;
    // Wait for real movement so a click or double-click is never captured or treated as a drag.
    gesture.current = { mode: 'pending', x: event.clientX, y: event.clientY, direct, pointerId: event.pointerId };
  };
  const moveGesture = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const current = gesture.current, state = view.current, element = scrollRef.current;
    if (!current || !element) return;
    if (current.mode !== 'pinch') {
      if (current.pointerId !== event.pointerId || !state.sideways) return;
      const dx = event.clientX - current.x;
      const dy = current.direct ? event.clientY - current.y : 0;
      if (current.mode === 'pending') {
        if (Math.hypot(dx, dy) < 4) return;
        current.mode = 'pan';
        cancelLongPress();
        try { element.setPointerCapture(event.pointerId); } catch { /* keep panning without capture */ }
      }
      current.x = event.clientX;
      current.y = event.clientY;
      if (dx) setPanX(previous => clampPan(clampPan(previous, state.contentWidth, state.frame.width) + dx, state.contentWidth, state.frame.width));
      if (dy) {
        const top = element.scrollTop - dy;
        element.scrollTop = top;
        // Hand a nearly vertical swipe back to the page at the card's edge.
        if (!expanded && Math.abs(dx) < Math.abs(dy) / 4 && (top < 0 || top > element.scrollHeight - element.clientHeight)) window.scrollBy(0, top - element.scrollTop);
      }
      return;
    }
    const points = [...pointers.current.values()];
    if (points.length < 2) return;
    const distance = Math.max(1, Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y));
    const next = limit(current.scale * distance / current.distance, state.minScale);
    if (next === state.scale) return;
    const rect = element.getBoundingClientRect();
    applyAnchoredZoom(next, current.anchorX - rect.left - state.frame.left, current.offsetY, current.contentX, current.contentY);
  };
  const endGesture = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (gesture.current && gesture.current.mode !== 'pinch' && gesture.current.pointerId === event.pointerId) {
      try { scrollRef.current?.releasePointerCapture(event.pointerId); } catch { /* already released */ }
    }
    pointers.current.delete(event.pointerId);
    if (!pointers.current.size) gesture.current = null;
    else if (pointers.current.size === 1 && gesture.current?.mode === 'pinch') {
      const [[pointerId, point]] = pointers.current;
      gesture.current = event.type === 'pointerup' ? { mode: 'pending', ...point, pointerId, direct: true } : null;
    }
  };

  // Pan horizontally without cancelling native vertical scrolling, including diagonal glides.
  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      const state = view.current;
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        setScaleAt(state.scale * Math.exp(-event.deltaY * 0.01), event.clientX, event.clientY);
        return;
      }
      if (!state.sideways || !event.deltaX) return;
      setPanX(previous => clampPan(clampPan(previous, state.contentWidth, state.frame.width) - event.deltaX, state.contentWidth, state.frame.width));
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, []);
  const onBoardKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget || event.metaKey || event.ctrlKey || event.altKey) return;
    const element = scrollRef.current;
    const state = view.current;
    if (event.key === '+' || event.key === '=') { event.preventDefault(); zoomAtCentre(1.25); }
    else if (event.key === '-' || event.key === '_') { event.preventDefault(); zoomAtCentre(1 / 1.25); }
    else if (event.key.startsWith('Arrow')) {
      const step = event.shiftKey ? 120 : 40;
      const dx = event.key === 'ArrowLeft' ? step : event.key === 'ArrowRight' ? -step : 0;
      const dy = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0;
      if (!dx && !dy) return;
      event.preventDefault();
      if (dy && element) element.scrollTop += dy;
      if (dx) setPanX(clampPan(state.panShift + dx, state.contentWidth, state.frame.width));
    }
  };
  // Fit before paint to keep pointer targets stable.
  useLayoutEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const measure = () => {
      const style = getComputedStyle(element);
      const left = parseFloat(style.paddingLeft) || 0, top = parseFloat(style.paddingTop) || 0;
      const width = element.clientWidth - left - (parseFloat(style.paddingRight) || 0);
      const height = element.clientHeight - top - (parseFloat(style.paddingBottom) || 0);
      const next = { width: Math.max(0, width), height: Math.max(0, height), left, top, measured: true };
      setFrame(previous => previous.measured && previous.width === next.width && previous.height === next.height && previous.left === left && previous.top === top ? previous : next);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [expanded]);
  const parents = useMemo(() => new Map(diagram.nodes.flatMap(node => node.children.map(child => [child, node] as const))), [diagram]);
  const linear = useMemo(() => diagram.kind === 'dependency' ? orderedDependencyNodes(diagram) : [], [diagram]);
  const canShift = (id: string, direction: -1 | 1) => {
    if (diagram.kind === 'dependency') {
      const index = linear.findIndex(node => node.id === id);
      return index >= 0 && index + direction >= 0 && index + direction < linear.length;
    }
    const owner = parents.get(id);
    if (!owner) return false;
    const index = owner.children.indexOf(id);
    return index >= 0 && index + direction >= 0 && index + direction < owner.children.length;
  };

  useEffect(() => { labelUndo.current = undefined; setDraft(diagramRef.current.nodes.find(node => node.id === selectedId)?.label ?? ''); if (focusLabel.current) { focusLabel.current = false; labelRef.current?.focus(); } }, [selectedId]);
  useLayoutEffect(() => {
    const field = sourceRef.current;
    if (!field) return;
    field.style.height = '0px';
    field.style.height = `${field.scrollHeight}px`;
  }, [source, frame.width]);
  useEffect(() => {
    const query = initialQuery.trim();
    const revision = editRevision.current;
    let live = true;
    const load = async () => {
      if (!query) return readTreeDraft(profileId);
      const saved = await findSavedTree(profileId, query);
      const diagram = saved?.diagram;
      if (!diagram) return;
      return { diagram, source: treeText(diagram), form: diagram.form ?? (diagram.kind === 'dependency' ? 'dependency' as const : 'constituency' as const), generated: false };
    };
    load().then(saved => {
      if (!live || revision !== editRevision.current || !saved) return;
      const { diagram } = saved;
      setDiagram(diagram);
      setSource(saved.source);
      setGenerated(saved.generated);
      commitForm(saved.form);
      past.current = [];
      future.current = [];
      labelUndo.current = undefined;
      bumpHistory(value => value + 1);
      setSelected(diagram.root);
      setDraft(diagram.nodes.find(node => node.id === diagram.root)?.label ?? '');
      setProblem('');
    }).catch(() => { if (live && revision === editRevision.current) setProblem(historyCopy[localeRef.current].failed); })
      .finally(() => { if (live) setDraftReady(true); });
    return () => { live = false; };
  }, [profileId, initialQuery, commitForm]);

  // Keep the latest edit recoverable across a reload while IndexedDB commits it.
  useLayoutEffect(() => {
    if (disabled || !editRevision.current) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    let live = true;
    if (draftReady) {
      void saveTreeDraft(profileId, { diagram, source, form, generated }).then(() => {
        window.removeEventListener('beforeunload', warn);
        if (live) setAutoSaveFailed(false);
      }, () => { if (live) setAutoSaveFailed(true); });
    }
    return () => { live = false; window.removeEventListener('beforeunload', warn); };
  }, [profileId, diagram, source, form, generated, draftReady, disabled]);

  const closeNodeMenu = useCallback(() => setNodeMenu(undefined), []);
  const openNodeMenu = (id: string, element: HTMLElement) => {
    if (disabled) return;
    cancelLongPress();
    const rect = element.getBoundingClientRect();
    setSelected(id);
    setNodeMenu({ id, invoker: element, rect: { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom } });
  };
  useEffect(() => {
    window.addEventListener('scroll', cancelLongPress, true);
    window.addEventListener('blur', cancelLongPress);
    return () => { cancelLongPress(); window.removeEventListener('scroll', cancelLongPress, true); window.removeEventListener('blur', cancelLongPress); };
  }, [cancelLongPress, disabled, diagram]);
  const edited = (keepRequestedForm = false) => {
    editRevision.current += 1;
    drawRequest.current?.abort();
    if (!keepRequestedForm) requestedForm.current = form;
  };
  const markHistory = () => {
    focusBeforeEdit.current = document.activeElement;
    bumpHistory(value => value + 1);
  };
  const currentStep = (): Step => ({ diagram, form, selected: selectedId, source, draft, generated });
  const pushHistory = () => {
    past.current.push(currentStep());
    if (past.current.length > 50) past.current.shift();
    future.current = [];
    labelUndo.current = undefined;
    markHistory();
  };
  const restoreStep = (step: Step) => {
    const active = document.activeElement;
    if (active?.matches('.tree-node') && scrollRef.current?.contains(active)) returnToNode.current = true;
    edited();
    setDiagram(step.diagram);
    setGenerated(step.generated);
    commitForm(step.form);
    setSelected(step.selected);
    setSource(step.source);
    setDraft(step.draft);
    setEditingId(undefined);
    setNotice('');
    setProblem('');
    labelUndo.current = undefined;
    markHistory();
  };
  const undo = () => {
    const step = past.current.pop();
    if (!step) return;
    future.current.push(currentStep());
    restoreStep(step);
  };
  const redo = () => {
    const step = future.current.pop();
    if (!step) return;
    past.current.push(currentStep());
    restoreStep(step);
  };
  const blankNow = isClearedTree(diagram, source, form);
  const clearTree = () => {
    if (blankNow) return;
    const blank = blankTree(form);
    pushHistory();
    edited();
    setDiagram(blank);
    setGenerated(false);
    setSource('');
    setSelected(blank.root);
    setDraft(blank.nodes[0]?.label ?? '');
    setEditingId(undefined);
    setNotice('');
    setProblem('');
  };
  const applyNodeEdit = (next: Diagram, id: string) => {
    if (next === diagram) return;
    pushHistory();
    edited();
    setDiagram(next);
    setSelected(id);
    setDraft(next.nodes.find(node => node.id === id)!.label);
    setNotice('');
    setProblem('');
  };
  const grow = (next: Diagram) => {
    focusLabel.current = !expanded && !matchMedia('(pointer: coarse)').matches;
    if (expanded) returnToNode.current = true;
    applyNodeEdit(next, next.nodes.at(-1)!.id);
  };
  const [moveOpen, setMoveOpen] = useState(false);
  const movementAvailable = !disabled && diagram.nodes.length > 1;
  const movementMode = moveOpen && movementAvailable;
  const movementDrag = useRef<{ id: string; pointerId: number; x: number; y: number; moved: boolean } | null>(null);
  const suppressMoveClick = useRef(false);
  useEffect(() => {
    if (movementAvailable || !moveOpen) return;
    setMoveOpen(false);
    movementDrag.current = null;
    setDraggingId(undefined);
    setDropId(undefined);
  }, [movementAvailable, moveOpen]);
  const startNodePress = (event: ReactPointerEvent<HTMLButtonElement>, id: string) => {
    cancelLongPress();
    if (!event.isPrimary) return;
    suppressMoveClick.current = false;
    // Native touch dragging must not compete with the long-press menu.
    event.currentTarget.draggable = event.pointerType !== 'touch' && !disabled && !movementMode && id !== diagram.root;
    if (movementMode) startMovement(event, id);
    else if (event.pointerType !== 'touch') setSelected(id);
    if (disabled || event.pointerType !== 'touch') return;
    const element = event.currentTarget;
    longPress.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, timer: setTimeout(() => {
      longPress.current = null;
      movementDrag.current = null;
      suppressMoveClick.current = true;
      finishDrag();
      if (element.isConnected) openNodeMenu(id, element);
    }, 500) };
  };
  const moveNodePress = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const press = longPress.current;
    if (press && press.pointerId === event.pointerId && Math.hypot(event.clientX - press.x, event.clientY - press.y) >= 4) cancelLongPress();
    moveMovement(event);
  };
  const endNodePress = (event: ReactPointerEvent<HTMLButtonElement>) => { cancelLongPress(); endMovement(event); };
  const landingSites = useMemo(() => movementMode ? movementTargets(diagram, selectedId) : undefined, [diagram, selectedId, movementMode]);
  const moveTo = (id: string, target: string) => {
    try {
      applyNodeEdit(moveConstituent(diagram, id, target), id);
    } catch (error) { setProblem(error instanceof Error && error.message === 'TREE_MOVE_INDEX' ? t.moveIndexFull : t.tooBig); }
  };
  const movementTarget = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-tree-node]');
    return target && scrollRef.current?.contains(target) ? target.dataset.treeNode : undefined;
  };
  const startMovement = (event: ReactPointerEvent<HTMLButtonElement>, id: string) => {
    if (event.button !== 0) return;
    setSelected(id);
    movementDrag.current = { id, pointerId: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const moveMovement = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = movementDrag.current;
    if (!movementMode || !drag || drag.pointerId !== event.pointerId) return;
    if (!drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 4) return;
    drag.moved = true;
    setDraggingId(drag.id);
    const target = movementTarget(event);
    setDropId(target && landingSites?.has(target) ? target : undefined);
  };
  const endMovement = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = movementDrag.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    movementDrag.current = null;
    suppressMoveClick.current = drag.moved;
    finishDrag();
    if (event.type === 'pointerup' && movementMode && drag.moved) {
      const target = movementTarget(event);
      if (target) moveTo(drag.id, target);
    }
  };
  const clearMove = (id: string) => {
    try {
      const result = cancelMovement(diagram, id);
      if (result.selected !== id && scrollRef.current?.contains(document.activeElement)) returnToNode.current = true;
      applyNodeEdit(result.diagram, result.selected);
    } catch (error) { setProblem(error instanceof Error && error.message === 'TREE_CHOOSE_TRACE' ? t.chooseTrace : t.tooBig); }
  };
  const createChild = (id: string) => { try { grow(addChild(diagram, id)); } catch { setProblem(t.tooBig); } };
  const createSibling = (id: string) => { try { grow(addSibling(diagram, id)); } catch { setProblem(t.tooBig); } };
  const shiftNode = (id: string, direction: -1 | 1) => applyNodeEdit(moveNode(diagram, id, direction), id);
  const deleteNode = (id: string) => {
    const parent = parents.get(id);
    if (parent) applyNodeEdit(removeNode(diagram, id), parent.id);
  };
  const dropNode = (fromId: string | undefined, toId: string) => {
    if (!fromId) return;
    const siblings = parents.get(fromId)?.id === parents.get(toId)?.id;
    try {
      const next = siblings ? reorderTo(diagram, fromId, toId) : reparentNode(diagram, fromId, toId);
      applyNodeEdit(next, fromId);
    }
    catch { setProblem(t.tooBig); }
  };
  const startDrag = (event: DragEvent<HTMLButtonElement>, id: string) => {
    event.stopPropagation();
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', id);
    // A render during dragstart replaces the source node and cancels the drag.
    dragFrame.current = requestAnimationFrame(() => { dragFrame.current = 0; setDraggingId(id); });
  };
  const finishDrag = () => { if (dragFrame.current) cancelAnimationFrame(dragFrame.current); setDraggingId(undefined); setDropId(undefined); };
  const toggleMovement = () => { setMoveOpen(open => !open); movementDrag.current = null; finishDrag(); };
  const copyTree = async () => {
    const text = treeText(diagram);
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
      else {
        const field = document.createElement('textarea');
        field.value = text;
        field.setAttribute('readonly', '');
        document.body.appendChild(field);
        try {
          field.select();
          if (!document.execCommand('copy')) throw new Error('TREE_COPY');
        } finally { field.remove(); }
      }
      setNotice(t.copied);
      setProblem('');
    } catch { setProblem(t.copyFailed); setNotice(''); }
  };
  const draw = (text = source, nextForm = requestedForm.current) => {
    const written = isWrittenTreeInput(text);
    drawRequest.current?.abort();
    const request = new AbortController();
    drawRequest.current = request;
    const revision = ++editRevision.current;
    const apply = (pos?: PosLookup, modeled?: Diagram) => {
      if (request.signal.aborted || revision !== editRevision.current) return;
      try {
        const next = modeled ?? drawTree(text, written ? 'constituency' : nextForm, pos);
        pushHistory();
        edited();
        setSource(text);
        setGenerated(!written);
        setDiagram(next);
        commitForm(next.form ?? nextForm);
        setSelected(next.root);
        setDraft(next.nodes.find(node => node.id === next.root)?.label ?? '');
        setEditingId(undefined);
        setNotice('');
        setProblem('');
      } catch (error) {
        requestedForm.current = form;
        setProblem(error instanceof Error && error.message === 'TREE_TOO_BIG' ? t.tooBig : t.parseFailed);
      }
    };
    if (written) { apply(); return; }
    void parser.parse(text, request.signal, nextForm).then(async model => {
      if (request.signal.aborted) return;
      if (model) { apply(undefined, model); return; }
      const dictionaryAvailable = navigator.onLine || await offlineGroupReady('dictionary').catch(() => false);
      if (request.signal.aborted) return;
      const pos = dictionaryAvailable ? await loadWordNetPos(text.split(/\s+/u)).catch(() => undefined) : undefined;
      if (request.signal.aborted) return;
      apply(pos);
    });
  };
  const chooseForm = (value: string) => {
    if (!treeForms.includes(value as TreeForm)) return;
    const nextForm = value as TreeForm;
    if (nextForm === requestedForm.current) return;
    if (nextForm === form) { drawRequest.current?.abort(); requestedForm.current = form; return; }
    // A new sentence keeps this choice even while the dictionary request is pending.
    requestedForm.current = nextForm;
    if (blankNow) {
      edited();
      const blank = blankTree(nextForm);
      pushHistory();
      commitForm(nextForm);
      setDiagram(blank);
      setGenerated(false);
      setSelected(blank.root);
      setDraft(blank.nodes[0]?.label ?? '');
      setEditingId(undefined);
      setProblem('');
      return;
    }
    if (!source.trim()) { edited(); commitForm(nextForm); return; }
    draw(source, nextForm);
  };
  const changeLabel = (value: string) => {
    edited();
    setDraft(value);
    setNotice('');
    if (!labelAllowed(value)) return;
    try {
      const next = renameNode(diagram, selectedId, value);
      if (labelUndo.current !== selectedId) {
        past.current.push(currentStep());
        if (past.current.length > 50) past.current.shift();
        labelUndo.current = selectedId;
      }
      future.current = [];
      markHistory();
      setDiagram(next);
      setProblem('');
    }
    catch { setProblem(t.parseFailed); }
  };
  const insertSymbol = (symbol: string) => {
    const active = document.activeElement;
    const live = active === sourceRef.current ? sourceRef.current : active === labelRef.current ? labelRef.current : active instanceof HTMLTextAreaElement && active.classList.contains('tree-node-edit') ? active : null;
    // A closed inline editor hands its caret back to the selected-node label field.
    const remembered = symbolInput.current;
    const rememberedField = remembered?.isConnected ? remembered : remembered?.classList.contains('tree-node-edit') ? labelRef.current : null;
    const field = live ?? rememberedField ?? sourceRef.current;
    if (!field) return;
    const atEnd = !live && field !== rememberedField;
    const caretEnd = field.value.length;
    const start = live ? field.selectionStart ?? caretEnd : atEnd ? caretEnd : symbolCaret.current.start;
    const end = live ? field.selectionEnd ?? start : atEnd ? caretEnd : symbolCaret.current.end;
    const limit = field.maxLength > 0 ? field.maxLength : 200_000;
    if (field.value.length - (end - start) + symbol.length > limit) return;
    const next = field.value.slice(0, start) + symbol + field.value.slice(end);
    const caret = start + symbol.length;
    // Keep focus within the tap gesture so touch keyboards can open without a page jump.
    field.focus({ preventScroll: true });
    symbolCaret.current = { start: caret, end: caret };
    if (field === sourceRef.current) { pushHistory(); edited(true); setSource(next); }
    else changeLabel(next);
    requestAnimationFrame(() => { if (field.isConnected) field.setSelectionRange(caret, caret); });
  };
  const noteSymbolField = (field: HTMLTextAreaElement) => {
    symbolInput.current = field;
    symbolCaret.current = { start: field.selectionStart ?? field.value.length, end: field.selectionEnd ?? field.value.length };
  };
  const beginEdit = (id: string, label: string) => {
    if (disabled) return;
    editOrigin.current = label;
    inlineHistory.current = { past: [...past.current], future: [...future.current] };
    labelUndo.current = undefined;
    setNodeMenu(undefined);
    setSelected(id);
    setDraft(label);
    setEditingId(id);
  };
  const finishEdit = () => {
    inlineHistory.current = null;
    labelUndo.current = undefined;
    setDraft(diagram.nodes.find(node => node.id === selectedId)?.label ?? draft);
    setEditingId(undefined);
  };
  const cancelNodeEdit = () => {
    const origin = editOrigin.current;
    if (inlineHistory.current) {
      past.current = inlineHistory.current.past;
      future.current = inlineHistory.current.future;
      inlineHistory.current = null;
      labelUndo.current = undefined;
      markHistory();
    }
    if (editingId) setDiagram(renameNode(diagram, editingId, origin));
    returnToNode.current = true;
    setDraft(origin);
    setEditingId(undefined);
  };
  useLayoutEffect(() => {
    const before = focusBeforeEdit.current;
    focusBeforeEdit.current = null;
    const active = document.activeElement;
    const lostFocus = before && (active === document.body || active === before) && (!before.isConnected || before.matches(':disabled'));
    if (editingId || (!returnToNode.current && !lostFocus)) return;
    returnToNode.current = false;
    scrollRef.current?.querySelector<HTMLElement>('[role="treeitem"][aria-selected=true]')?.focus({ preventScroll: true });
  }, [diagram, editingId, selectedId]);
  useEffect(() => { if (naming) { nameCancel.current?.setAttribute('autofocus', ''); showModal(nameDialog.current); } }, [naming]);
  useEffect(() => { if (!formatsOpen || (document.activeElement === suffixRef.current && !formatFromKeys.current)) return; formatFromKeys.current = false; formatMenu.current?.querySelector<HTMLButtonElement>('[aria-selected=true]')?.focus({ preventScroll: true }); }, [formatsOpen]);
  // Prefer edited labels, then fall back to the source sentence.
  const defaultName = () => {
    const drawn = treeFileName(diagram);
    return drawn === 'syntax-tree' ? sentenceFileName(source) ?? drawn : drawn;
  };
  const openName = (kind: ExportKind) => { setNaming(kind); setFormat('svg'); setFormatsOpen(false); setFallback(defaultName()); setExportName(''); setExportError(''); };
  const chooseFormat = (value: ExportFormat) => { setFormat(value); setFormatsOpen(false); suffixRef.current?.focus({ preventScroll: true }); };
  const closeName = () => closeModal(nameDialog.current, () => { setNaming(undefined); (naming === 'export' ? exportButton : saveButton).current?.focus(); });
  const rasterBlob = (background?: string, type = 'image/png', quality?: number) => new Promise<Blob | null>(resolve => {
    const colors = themeColors();
    // Browsers cap canvas dimensions, so very large trees are rendered at a reduced scale.
    const scale = Math.min(2, 16000 / Math.max(layout.width, layout.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(layout.width * scale);
    canvas.height = Math.ceil(layout.height * scale);
    const context = canvas.getContext('2d', { alpha: !background });
    if (!context) { resolve(null); return; }
    context.scale(scale, scale);
    if (background) { context.fillStyle = background; context.fillRect(0, 0, layout.width, layout.height); }
    context.strokeStyle = colors.line;
    context.lineWidth = 1.5;
    for (const edge of layout.edges) {
      context.beginPath();
      if (edge.bend) {
        const cx = (edge.x1 + edge.x2) / 2, cy = Math.min(edge.y1, edge.y2) - edge.bend;
        context.moveTo(edge.x1, edge.y1);
        context.quadraticCurveTo(cx, cy, edge.x2, edge.y2);
      } else { context.moveTo(edge.x1, edge.y1); context.lineTo(edge.x2, edge.y2); }
      context.stroke();
    }
    context.fillStyle = '#000';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = '600 12px system-ui, sans-serif';
    for (const edge of layout.edges) {
      if (!edge.label) continue;
      const { x, y } = treeEdgeLabelPoint(edge);
      context.fillText(edge.label, x, y);
    }
    for (const edge of layout.edges) if (edge.arrow) {
      const [tip, left, right] = treeArrowPoints(edge);
      context.beginPath();
      context.moveTo(tip.x, tip.y);
      context.lineTo(left.x, left.y);
      context.lineTo(right.x, right.y);
      context.closePath();
      context.fill();
    }
    context.font = '600 16px system-ui, sans-serif';
    for (const node of layout.nodes) {
      const rows = labelLines(node.label);
      const top = node.y + node.height / 2 - (rows.length - 1) * 9;
      rows.forEach((line, index) => context.fillText(line, node.x + node.width / 2, top + index * 18));
    }
    canvas.toBlob(resolve, type, quality);
  });
  const confirmName = async () => {
    const dialog = nameDialog.current;
    if (!naming || !dialog?.open || dialog.dataset.closing || dialog.getAttribute('aria-busy') === 'true') return;
    const filename = acceptedName(exportName, fallback);
    if (!filename) { setExportError(backupLabels[locale].invalidName); return; }
    dialog.setAttribute('aria-busy', 'true');
    const stillOpen = () => dialog.open && dialog.isConnected && !dialog.dataset.closing;
    try {
      if (naming === 'save') await recordTree(profileId, filename, diagram);
      else await saveExport(filename, format, stillOpen);
      if (!stillOpen()) return;
      closeModal(dialog, () => { setNaming(undefined); setNotice(naming === 'save' ? t.saved : ''); setProblem(''); (naming === 'export' ? exportButton : saveButton).current?.focus(); });
    } catch {
      if (stillOpen()) setExportError(naming === 'save' ? historyCopy[locale].saveFailed : t.exportFailed);
    } finally { dialog.removeAttribute('aria-busy'); }
  };
  async function saveExport(filename: string, selectedFormat: ExportFormat, stillOpen: () => boolean) {
    const extension = exportExtension[selectedFormat];
    if (selectedFormat === 'svg') { saveFile(new Blob([treeSvg(layout, themeColors())], { type: 'image/svg+xml' }), `${filename}.${extension}`); return; }
    if (selectedFormat === 'pdf') {
      saveFile(new Blob([treePdf(layout, layout.nodes.map(node => labelBitmap(node.label)), layout.edges.map(edge => edge.label ? labelBitmap(edge.label) : null))], { type: 'application/pdf' }), `${filename}.${extension}`);
      return;
    }
    const type = selectedFormat === 'jpeg' ? 'image/jpeg' : selectedFormat === 'webp' ? 'image/webp' : 'image/png';
    const blob = await rasterBlob(selectedFormat === 'jpeg' ? '#fff' : undefined, type, selectedFormat === 'jpeg' ? 0.92 : undefined);
    if (!stillOpen()) return;
    if (blob?.type !== type) throw new Error('TREE_EXPORT');
    saveFile(blob, `${filename}.${extension}`);
  }

  const showGeneratedReference = generated && !blankNow;
  const incompleteDerivation = showGeneratedReference && form === 'ccg' && diagram.nodes.some(node => node.label === '?');
  const canvasStyle = frame.measured
    ? { left: frame.left + baseX + panShift, top: frame.top + baseY, width: contentWidth, height: contentHeight }
    : { '--tree-width': `${layout.width}px`, '--tree-height': `${layout.height}px` } as CSSProperties;
  const nodeActions = (id: string) => {
    const indexed = diagram.nodes.some(node => node.id === id && labelIndex(node.label) !== undefined);
    return {
      addChild: { key: '1', label: t.addChild, run: () => createChild(id) },
      addSibling: { key: '2', label: t.addSibling, disabled: !parents.has(id), run: () => createSibling(id) },
      left: { key: '3', label: t.moveLeft, disabled: !canShift(id, -1), run: () => shiftNode(id, -1) },
      right: { key: '4', label: t.moveRight, disabled: !canShift(id, 1), run: () => shiftNode(id, 1) },
      movement: { key: '5', label: t.move, disabled: diagram.nodes.length < 2, checked: movementMode, run: toggleMovement },
      unlink: { key: '6', label: t.moveClear, disabled: !indexed, hidden: !indexed, run: () => clearMove(id) },
      remove: { key: '7', label: t.remove, disabled: id === diagram.root, run: () => deleteNode(id) },
    };
  };
  const actions = nodeActions(selectedId);
  const menuNode = nodeMenu && diagram.nodes.find(node => node.id === nodeMenu.id);
  const menuActions = nodeMenu && nodeMenu.id !== selectedId ? nodeActions(nodeMenu.id) : actions;
  const runNodeAction = (action: NodeAction) => {
    if (action.disabled || disabled) return;
    const focus = action.key === '7' ? scrollRef.current : nodeMenu?.invoker;
    focus?.focus({ preventScroll: true });
    closeNodeMenu();
    action.run();
  };
  const renderNodeButton = (action: NodeAction) => !action.hidden && (
    <button className={action.checked ? 'primary' : 'button'} type="button" disabled={disabled || action.disabled} aria-pressed={action.checked} aria-keyshortcuts={action.key} onClick={action.run}>{action.label}</button>
  );
  const openShortcuts = (invoker: HTMLElement) => {
    shortcutsInvoker.current = invoker;
    closeNodeMenu();
    setShortcutsOpen(true);
  };
  const onEditorKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.defaultPrevented || isImeKey(event.nativeEvent)) return;
    if (!(event.target instanceof HTMLElement)) return;
    const target = event.target;
    const modified = event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
    if (shortcutsOpen) {
      if (event.key === 'Escape' || (event.key === '8' && !event.repeat && !modified)) {
        event.preventDefault();
        closeShortcuts();
      }
      return;
    }
    if (disabled || naming || target.closest('[role="listbox"]')) return;
    const typing = target.isContentEditable || !!target.closest('input, textarea, select, [role="textbox"]');
    if ((event.metaKey || event.ctrlKey) && !event.altKey && /^[zy]$/i.test(event.key)) {
      if (typing && target !== labelRef.current && !target.classList.contains('tree-node-edit')) return;
      event.preventDefault();
      closeNodeMenu();
      if (event.shiftKey || event.key.toLowerCase() === 'y') redo();
      else undo();
      return;
    }
    if (typing || editingId) return;
    if (event.key === 'Escape' && movementMode) {
      event.preventDefault();
      toggleMovement();
      return;
    }
    if (!/^[0-9]$/.test(event.key) || event.repeat || modified) return;
    if (event.key === '9' || event.key === '0') {
      const reversing = event.key === '9';
      if (!(reversing ? past : future).current.length) return;
      event.preventDefault();
      nodeMenu?.invoker.focus({ preventScroll: true });
      closeNodeMenu();
      if (reversing) undo();
      else redo();
      return;
    }
    if (event.key === '8') {
      event.preventDefault();
      shortcutPress.current = { key: event.code || event.key, at: event.timeStamp };
      openShortcuts(nodeMenu?.invoker ?? target);
      return;
    }
    const focusedId = movementMode ? undefined : target.closest<HTMLElement>('[data-tree-node]')?.dataset.treeNode;
    const candidates = focusedId && focusedId !== selectedId ? nodeActions(focusedId) : menuActions;
    const action: NodeAction | undefined = Object.values(candidates).find(item => item.key === event.key);
    if (!action || action.disabled) return;
    event.preventDefault();
    if (focusedId && action.key === '5') setSelected(focusedId);
    runNodeAction(action);
  };
  const onEditorKeyUp = (event: KeyboardEvent<HTMLElement>) => {
    const press = shortcutPress.current;
    if (!press || press.key !== (event.code || event.key)) return;
    shortcutPress.current = null;
    if (event.timeStamp - press.at >= shortcutHoldMs) closeShortcuts();
  };
  const feedback = <>
    {problem && <p className="error" role="alert">{problem}</p>}
    {autoSaveFailed && <p className="error" role="alert">{t.autoSaveFailed}</p>}
    {notice && <p role="status">{notice}</p>}
  </>;
  return <section className="reference-page tree-page" onKeyDown={onEditorKeyDown} onKeyUp={onEditorKeyUp}><h1>{t.title}</h1>
    {!expanded && feedback}
    <div className="tree-toolbar">
      <div className="tree-form">
        <SettingsPicker label={t.form.label} value={form} disabled={disabled} options={treeForms.map(value => ({ value, label: t.form[value] }))} onChange={chooseForm}/>
        <div className="tree-history" dir="ltr">
          <button className="button tree-shortcuts-button" dir="auto" type="button" aria-haspopup="dialog" aria-keyshortcuts="8" onClick={event => openShortcuts(event.currentTarget)}>{t.shortcuts}</button>
          <button type="button" title={t.undo} aria-label={t.undo} aria-keyshortcuts="9" disabled={disabled || !past.current.length} onClick={undo}><HistoryIcon direction="undo"/></button>
          <button type="button" title={t.redo} aria-label={t.redo} aria-keyshortcuts="0" disabled={disabled || !future.current.length} onClick={redo}><HistoryIcon direction="redo"/></button>
          <button type="button" className="tree-clear" title={t.clear} aria-label={t.clear} disabled={disabled || blankNow} onClick={clearTree}><ClearIcon/></button>
        </div>
      </div>
      <div className="tree-actions">
        {renderNodeButton(actions.addChild)}
        {renderNodeButton(actions.addSibling)}
        {renderNodeButton(actions.remove)}
        <div className="tree-movement-actions" dir="ltr" role="group" aria-label={t.move}>
          {renderNodeButton(actions.left)}
          {renderNodeButton(actions.right)}
          {renderNodeButton(actions.movement)}
          {renderNodeButton(actions.unlink)}
        </div>
      </div>
    </div>
    <div ref={frameRef} className="tree-frame" data-expanded={expanded ? '' : undefined} role={expanded ? 'dialog' : undefined} aria-modal={expanded || undefined} aria-label={expanded ? t.title : undefined} onKeyDown={expanded ? event => cycleModalFocus(event, event.currentTarget) : undefined}>
    <div className="tree-zoom" dir="ltr" role="group" aria-label={t.zoom.group}>
      <button type="button" aria-label={t.zoom.out} title={t.zoom.out} disabled={scale <= minScale} onClick={() => zoomAtCentre(1 / 1.25)}><ZoomIcon direction="out"/></button>
      <button type="button" className="tree-zoom-level" aria-label={`${t.zoom.fit}: ${percent}%`} title={t.zoom.fit} onClick={fitToCard}>{percent}%</button>
      <button type="button" aria-label={t.zoom.in} title={t.zoom.in} disabled={scale >= 4} onClick={() => zoomAtCentre(1.25)}><ZoomIcon direction="in"/></button>
      <button ref={fullscreenButton} type="button" className="tree-zoom-fullscreen" aria-label={expanded ? t.zoom.exitFullscreen : t.zoom.fullscreen} title={expanded ? t.zoom.exitFullscreen : t.zoom.fullscreen} aria-pressed={expanded} onClick={() => setFullscreen(!expanded)}><FullscreenIcon exit={expanded}/></button>
    </div>
    <div className="tree-scroll" dir="ltr" ref={scrollRef} data-sideways={sideways ? '' : undefined} tabIndex={0} role="group" aria-label={t.zoom.group} onPointerDown={startGesture} onPointerMove={moveGesture} onPointerUp={endGesture} onPointerCancel={endGesture} onKeyDown={onBoardKeyDown}>
      <div className="tree-canvas" data-awaiting-fit={!frame.measured ? '' : undefined} style={canvasStyle}>
        <div className="tree-board" data-movement={movementMode ? '' : undefined} dir="ltr" role="tree" aria-label={t.title} style={{ width: layout.width, height: layout.height, transform: frame.measured ? `scale(${scale})` : undefined }}>
      <svg aria-hidden="true" width={layout.width} height={layout.height} viewBox={`0 0 ${layout.width} ${layout.height}`}>{layout.edges.map((edge, index) => edge.bend ? <path key={index} d={`M ${edge.x1} ${edge.y1} Q ${(edge.x1 + edge.x2) / 2} ${Math.min(edge.y1, edge.y2) - edge.bend} ${edge.x2} ${edge.y2}`} /> : <line key={index} x1={edge.x1} y1={edge.y1} x2={edge.x2} y2={edge.y2} />)}{layout.edges.map((edge, index) => edge.arrow ? <path key={`arrow-${index}`} className="tree-arrow" d={treeArrowPath(edge)} /> : null)}{layout.edges.map((edge, index) => edge.label ? <text key={`rel-${index}`} className="tree-edge-label" {...treeEdgeLabelPoint(edge)}>{edge.label}</text> : null)}</svg>
      {layout.nodes.map(node => editingId === node.id
        ? <SingleLineField key={node.id} className="tree-node tree-node-edit" dir="auto" aria-label={editOrigin.current || node.label} maxLength={200} value={draft} disabled={disabled} style={{ left: node.x, top: node.y, width: Math.max(node.width, 44), height: node.height, paddingBlock: `calc((${node.height}px - 2px - 1lh) / 2)` }} autoFocus onFocus={event => { event.currentTarget.select(); noteSymbolField(event.currentTarget); }} onChange={event => changeLabel(event.target.value)} onBlur={event => { noteSymbolField(event.currentTarget); const toSymbols = event.relatedTarget instanceof Element && !!event.relatedTarget.closest('.tree-symbols'); if (toSymbols) return; finishEdit(); }} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); returnToNode.current = true; event.currentTarget.blur(); } if (event.key === 'Escape') { event.preventDefault(); cancelNodeEdit(); } }}/>
        : <button key={node.id} type="button" className={`tree-node${draggingId === node.id ? ' tree-node-dragging' : ''}${dropId === node.id ? ' tree-node-drop' : ''}`} role="treeitem" aria-selected={node.id === selectedId} aria-label={labelLines(node.label).join(' ')} dir="auto" data-tree-node={node.id} draggable={!disabled && !movementMode && node.id !== diagram.root} disabled={disabled} style={{ left: node.x, top: node.y, width: node.width, height: node.height }} onClick={event => { if (suppressMoveClick.current) { suppressMoveClick.current = false; return; } if (movementMode && event.detail === 0 && selectedId !== diagram.root && selectedId !== node.id) moveTo(selectedId, node.id); else setSelected(node.id); }} onKeyDown={event => {
          if (isImeKey(event.nativeEvent)) return;
          if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
            event.preventDefault();
            openNodeMenu(node.id, event.currentTarget);
          } else if (!movementMode && event.key === 'Enter' && selectedId === node.id) {
            event.preventDefault();
            beginEdit(node.id, node.label);
          } else if (movementMode && event.key === ' ') {
            event.preventDefault();
            setSelected(node.id);
          }
        }} onPointerDown={event => startNodePress(event, node.id)} onPointerMove={moveNodePress} onPointerUp={endNodePress} onPointerCancel={endNodePress} onLostPointerCapture={endNodePress} onDoubleClick={() => { if (!movementMode) beginEdit(node.id, node.label); }} onContextMenu={event => { event.preventDefault(); openNodeMenu(node.id, event.currentTarget); }} onDragStart={event => startDrag(event, node.id)} onDragEnd={finishDrag} onDragOver={event => { if (!draggingId || !canDropNode(diagram, draggingId, node.id)) return; event.preventDefault(); event.stopPropagation(); event.dataTransfer.dropEffect = 'move'; setDropId(current => current === node.id ? current : node.id); }} onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropId(current => current === node.id ? undefined : current); }} onDrop={event => { event.preventDefault(); event.stopPropagation(); const fromId = draggingId; const toId = dropId && diagram.nodes.some(item => item.children.includes(fromId ?? '') && item.children.includes(dropId)) ? dropId : node.id; finishDrag(); dropNode(fromId, toId); }}><NodeLabel label={node.label} linked={linkedNodes.has(node.id)} /></button>)}
        </div>
      </div>
    </div>
    {expanded && feedback}
    </div>
    {nodeMenu && menuNode && createPortal(<NodeMenu menu={nodeMenu} label={menuNode.label} onAction={runNodeAction} onClose={closeNodeMenu} items={Object.values(menuActions)}/>, expanded ? frameRef.current ?? document.body : document.body)}
    <div className="tree-symbols" dir="ltr" role="group" aria-label={t.symbol.group} onBlur={event => {
      const next = event.relatedTarget;
      if (editingId && !event.currentTarget.contains(next) && !(next instanceof Element && next.matches('.tree-node-edit'))) finishEdit();
    }}>{treeSymbols.map(([name, glyph]) => <button key={name} type="button" dir="ltr" disabled={disabled} aria-label={t.symbol[name]} onPointerDown={event => event.preventDefault()} onClick={() => insertSymbol(glyph)}>{glyph}</button>)}</div>
    <label className="reference-search tree-source"><span className="tree-source-head">{t.source}{showGeneratedReference && <small id="tree-generated-reference" className="tree-generated-note">{t.generatedReference}{incompleteDerivation && <> <span id="tree-generated-note">{t.incomplete}</span></>}</small>}</span><textarea autoComplete="off" id="tree-source" dir="ltr" aria-label={t.source} aria-describedby={showGeneratedReference ? "tree-generated-reference" : undefined} ref={sourceRef} rows={1} value={source} maxLength={200_000} disabled={disabled} onFocus={event => noteSymbolField(event.currentTarget)} onBlur={event => noteSymbolField(event.currentTarget)} onChange={event => { edited(true); setSource(event.target.value); }} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !isImeKey(event.nativeEvent)) { event.preventDefault(); draw(event.currentTarget.value); } }}/></label>
    <label className="tree-field" htmlFor="tree-label">{t.label}<SingleLineField id="tree-label" dir="auto" ref={labelRef} value={draft} maxLength={200} disabled={disabled} onFocus={event => noteSymbolField(event.currentTarget)} onChange={event => changeLabel(event.target.value)} onBlur={event => { noteSymbolField(event.currentTarget); const toSymbols = event.relatedTarget instanceof Element && !!event.relatedTarget.closest('.tree-symbols'); if (!toSymbols) { labelUndo.current = undefined; setDraft(diagram.nodes.find(node => node.id === selectedId)?.label ?? draft); } }}/></label>
    <div className="tree-actions tree-save-actions">
      <button className="button" type="button" disabled={disabled} onClick={() => void copyTree()}>{t.copy}</button>
      <button className="button" type="button" ref={saveButton} disabled={disabled} onClick={() => openName('save')}>{t.save}</button>
      <button className="button" type="button" ref={exportButton} disabled={disabled} onClick={() => openName('export')}>{t.export}</button>
    </div>
    {shortcutsOpen && createPortal(<dialog ref={shortcutsDialog} className="offline-remove-dialog tree-shortcuts-dialog" aria-labelledby="tree-shortcuts-title" onCancel={event => { event.preventDefault(); closeShortcuts(); }} onClick={event => { if (isBackdropClick(event)) closeShortcuts(); }}>
      <div className="tree-shortcuts-heading">
        <h2 id="tree-shortcuts-title">{t.shortcuts}</h2>
        <button className="button" type="button" onClick={closeShortcuts}>{t.closeShortcuts}</button>
      </div>
      <dl tabIndex={0} aria-labelledby="tree-shortcuts-title">{[...Object.values(actions), { key: '8', label: t.shortcuts }, { key: '9', label: t.undo }, { key: '0', label: t.redo }].map(item => <div key={item.key}><dt><kbd>{item.key}</kbd></dt><dd>{item.label}</dd></div>)}</dl>
    </dialog>, document.body)}
    {naming && createPortal(<dialog ref={nameDialog} className="offline-remove-dialog backup-export-dialog" aria-labelledby="tree-export-title" onCancel={event => { event.preventDefault(); if (formatsOpen) { setFormatsOpen(false); suffixRef.current?.focus({ preventScroll: true }); return; } closeName(); }} onClick={event => { if (isBackdropClick(event)) closeName(); }}>
      <form autoComplete="off" onSubmit={event => { event.preventDefault(); void confirmName(); }} onClick={event => { if (event.target instanceof Element && event.target.closest('.tree-format-suffix, .tree-format-menu')) return; setFormatsOpen(false); }}>
        <h2 id="tree-export-title">{naming === 'save' ? t.save : t.export}</h2>
        <label className="backup-export-label" htmlFor="tree-export-name">{backupLabels[locale].fileName}</label>
        <div className="backup-export-field" dir="ltr"><SingleLineField id="tree-export-name" dir="auto" maxLength={80} value={exportName} placeholder={fallback} data-default={!exportName.trim()} aria-describedby={naming === 'export' ? 'tree-export-extension' : undefined} aria-invalid={!!exportError} onChange={event => { setExportName(event.target.value); setExportError(''); }}/>{naming === 'export' && <button ref={suffixRef} id="tree-export-extension" className="tree-format-suffix" type="button" dir="ltr" aria-haspopup="listbox" aria-expanded={formatsOpen} aria-controls="tree-format-menu" aria-label={`${t.format}: .${exportExtension[format]}`} onClick={() => setFormatsOpen(open => !open)} onKeyDown={event => { if (event.key === 'Escape' && formatsOpen) { event.preventDefault(); setFormatsOpen(false); return; } if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) { event.preventDefault(); formatFromKeys.current = true; setFormatsOpen(true); } }}>.{exportExtension[format]}<span className="tree-format-chevron" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" focusable="false"><path d="m6 9 6 6 6-6"/></svg></span></button>}</div>
        {naming === 'export' && formatsPresent && <div ref={formatMenu} id="tree-format-menu" className="tree-format-menu" data-open={formatsOpen} role="listbox" aria-label={t.format} aria-hidden={!formatsOpen} inert={!formatsOpen}><div className="tree-format-menu-clip"><div className="tree-format-options">{exportFormats.map(([value, label], index) => <button key={value} type="button" role="option" aria-selected={format === value} onClick={() => chooseFormat(value)} onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); setFormatsOpen(false); suffixRef.current?.focus({ preventScroll: true }); return; } moveFormat(event, index); }}><span className="setting-check" aria-hidden="true">{format === value && <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m3 8 3 3 7-8"/></svg>}</span>{label}</button>)}</div></div></div>}
        {exportError && <p className="error" role="alert">{exportError}</p>}
        <div className="offline-remove-dialog-actions"><button className="button" ref={nameCancel} type="button" onClick={closeName}>{backupLabels[locale].cancel}</button><button className="primary" type="submit">{backupLabels[locale].save}</button></div>
      </form>
    </dialog>, document.body)}
  </section>;
}
