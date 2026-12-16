import { keyboardClick } from './cardInteraction';
import { isImeKey, SingleLineField } from './SingleLineField';
import { messages } from '../locales';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ClipboardEvent, type CSSProperties, type DragEvent, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import { createPortal, flushSync } from 'react-dom';
import type { Locale } from '../shared/content';
import { findSavedTree, recordTree } from '../data/lookupHistory';
import { restoreTreeChats, readTreeDraft, readTreeWorks, saveTreeDraft, recentTreeSteps, type DraftRecovery, type TreeSourceState, type TreeStep as Step, type TreeWork } from '../data/treeDraft';
import { offlineGroupReady } from '../data/offline';
import { createTreeAnalysis } from '../data/treeAnalysis';
import { createTreeParser } from '../data/treeParser';
import { closeModal, cycleModalFocus, isBackdropClick, showModal } from './modal';
import { addChild, addSibling, canDropNode, drawTree, hasFixedTreeForm, writtenTreeInputHint, moveConstituent, movementTargets, cancelMovement, exampleSentence, exampleTree, labelAllowed, moveNode, removeNode, renameNode, reorderTo, reparentNode, sentenceFileName, treeFileName, treeSource } from '../shared/tree';
import { type Analysis, blankTree, isClearedTree, maxLabel, maxTreeSourceLength, orderedDependencyNodes, treeForms, type TreeDiagram as Diagram, type TreeForm } from '../shared/tree-diagram';
import { labelLines, layoutTree, treeEdgeLabelPoint, treeArrowPath } from '../shared/tree-render';
import { exportExtension, exportFormats, saveTreeExport, type ExportFormat } from './tree-export';
import { SettingsPicker } from './SettingsPicker';
import { labelIndex, movementIndexMark, movementPairs } from '../shared/tree-movement';
import { candidateChoices } from '../shared/tree-candidates';
import type { ProjectedTree } from '../shared/tree';

import { morphologyView } from '../shared/morphology-view';
import { editableTree, maxStructureLength, parseStructure, syntaxDefaults } from './StructureTools';
import { TheoryPanel, theoryLabel, useTreePreferences } from './structure/TheoryPanel';
import { inferTheory, type TreeTheory } from '../shared/tree-theory';
import { convertTheory, convertible } from '../shared/theory-conversion';
import { TreeAgent } from './TreeAgent';
import { AssistantTrigger, assistantRailLimits, drawerViewport } from './writing/AssistantTrigger';
import { WritingResizer } from './writing/WritingResizer';
import { downloadTextFile } from './downloadTextFile';
import './structure.css';

type WorkState = Pick<TreeWork, 'workId' | 'snapshotId' | 'chat' | 'chatId' | 'chatUpdated' | 'title' | 'group' | 'detailed' | 'flipped'>;
const workState = ({ workId, snapshotId, chat, chatId, chatUpdated, updated, title, group, detailed, flipped }: TreeWork): WorkState =>
  ({ workId, snapshotId, chat, chatId, chatUpdated: chatUpdated ?? (chat?.length ? updated : undefined), title, group, detailed, flipped });
const newId = () => crypto.randomUUID();
const makeWork = (diagram: Diagram, source = diagram.analysis?.original ?? '', generated = false): TreeWork => ({
  workId: newId(), diagram, source, generated, form: diagram.kind === 'dependency' ? 'dependency' : diagram.form ?? 'constituency',
  selected: diagram.root, sourceState: 'input',
});
const blankMorphology = (convention = 'standard'): Diagram => ({
  root: 'n1', nodes: [{ id: 'n1', label: 'X', children: [] }],
  analysis: { mode: 'morphology', language: 'en', original: '', convention },
});
const isBlankMorphology = (diagram: Diagram) => diagram.analysis?.mode === 'morphology' && !diagram.analysis.original
  && diagram.nodes.length === 1 && diagram.nodes[0].label === 'X' && !diagram.nodes[0].morph;
const hasOwnWork = (work: WorkState) => !!(work.title || work.group || work.chatId || work.chat?.length);
const clearedMorphology = (work: TreeWork) => !work.source.trim() && isBlankMorphology(work.diagram) && !hasOwnWork(work);

async function morphologyExample(cleared?: TreeWork): Promise<TreeWork> {
  try {
    const { analyzeWord, exampleWord } = await import('../shared/morphology');
    const [diagram] = analyzeWord(exampleWord,{ convention: cleared?.diagram.analysis?.convention ?? 'standard' });
    const example = makeWork(diagram,exampleWord,true);
    return cleared ? { ...example, workId: cleared.workId, detailed: cleared.detailed, flipped: cleared.flipped } : example;
  } catch {
    // Manual editing stays available if the offline module is missing.
    return cleared ?? makeWork(blankMorphology());
  }
}

const labels = messages('treeDiagram');
const historyCopy = messages('lookupHistory_lookupHistoryCopy');
const backupLabels = messages('profileBackup');
const shortcutHoldMs = 500;
type ExportKind = 'save' | 'export';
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

function nextFormatOption(key: string, index: number) {
  switch (key) {
    case 'ArrowDown': return (index + 1) % exportFormats.length;
    case 'ArrowUp': return (index + exportFormats.length - 1) % exportFormats.length;
    case 'Home': return 0;
    case 'End': return exportFormats.length - 1;
    default: return -1;
  }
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
  const filename = (value.trim() || fallback).replace(/\.(svg|png|webp|jpe?g|pdf|json)$/i, '');
  if (!filename || filename.length > 80 || /[<>:"/\\|?*]/.test(filename) || /[. ]$/.test(filename) || Array.from(filename).some(character => character.charCodeAt(0) < 32)) return;
  return filename;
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
  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    const measure = () => {
      const { width, height } = element.getBoundingClientRect();
      setSize(previous => previous.width === width && previous.height === height ? previous : { width, height });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element, { box: 'border-box' });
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

export function TreeDiagram({ locale, profileId, initialQuery = '', disabled: profilePending = false, confirmLeave }: { locale: Locale; profileId: string; initialQuery?: string; disabled?: boolean; confirmLeave?: RefObject<(() => boolean) | null> }) {
  const t = labels[locale], ui = messages('structure')[locale];
  const [work,setWork] = useState<WorkState>(() => ({ workId: newId() }));
  const [works,setWorks] = useState<TreeWork[]>([]);
  const pending = useRef(new Map<string,TreeWork>());
  const prompts = useRef(new Map<string,string>());
  const theories = useRef(new Map<string,TreeTheory>());
  const [theoryVersion,openTheory] = useState<number>();
  const theoryButton = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => { theories.current.clear(); openTheory(undefined); },[profileId]);
  const [autoReview,setAutoReview] = useState(false);
  const [trigger,setTrigger] = useState<number>();
  const writing = messages('writing')[locale];
  const [agentOpen,setAgentOpen] = useState(false);
  const [mobile,setMobile] = useState(false);
  const [rail,setRail] = useState<number>();
  const [viewportWidth,setViewportWidth] = useState(0);
  const metadataDirty = useRef(false);
  const limits = assistantRailLimits(viewportWidth);
  const maxRail = Math.max(limits.min, Math.min(limits.max, viewportWidth - 320));
  const activeRail = Math.max(limits.min, Math.min(maxRail, rail ?? limits.fallback));
  useLayoutEffect(() => {
    const media = matchMedia(drawerViewport);
    const resize = () => {
      setMobile(media.matches);
      setViewportWidth(document.documentElement.clientWidth);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(document.documentElement);
    media.addEventListener('change',resize);
    resize();
    return () => { observer.disconnect(); media.removeEventListener('change',resize); };
  }, []);
  // The site navigation and the editor share the space beside the docked assistant.
  useLayoutEffect(() => {
    const root = document.getElementById('root');
    if (!root || !agentOpen || mobile) return;
    root.style.setProperty('--tree-rail', activeRail + 'px');
    return () => { root.style.removeProperty('--tree-rail'); };
  }, [activeRail,agentOpen,mobile]);
  const closeAgent = () => {
    setAgentOpen(false);
    requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('[aria-controls="structure-assistant"]')?.focus({ preventScroll: true }));
  };
  const localeRef = useRef(locale);
  localeRef.current = locale;
  const sourceRef = useRef<HTMLTextAreaElement>(null);
  const [source, setSource] = useState(exampleSentence);
  // Exported JSON can exceed the source limit. Stage it separately until Enter
  // so it is never truncated, saved as a sentence or copied into undo history.
  const [largeJson, setLargeJson] = useState<string>();
  const [sourceState, setSourceState] = useState<TreeSourceState>('input');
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
  const analysis = useMemo(createTreeAnalysis, []);
  const parser = useMemo(() => createTreeParser((input, signal) => analysis.run('model', input, signal)), [analysis]);
  const drawRequest = useRef<AbortController | undefined>(undefined);
  const [drawing, setDrawing] = useState(false);
  useEffect(() => () => { drawRequest.current?.abort(); parser.dispose(); analysis.dispose(); }, [analysis, parser, profileId]);
  const past = useRef<Step[]>([]);
  const future = useRef<Step[]>([]);
  const histories = useRef(new Map<string,{ past: Step[]; future: Step[] }>());
  const labelUndo = useRef<string | undefined>(undefined);
  const [, bumpHistory] = useState(0);
  const [diagram, setDiagram] = useState<Diagram>(() => editableTree(exampleTree(),exampleSentence));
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
  const [exportError, setExportError] = useState<'invalidName' | 'failed'>();
  const nameInvalid = exportError === 'invalidName';
  const [notice, setNotice] = useState('');
  const [problem, setProblem] = useState('');
  const [draftReady, setDraftReady] = useState(false);
  const [readFailure, setReadFailure] = useState<'local' | 'history'>();
  const [readRetry, setReadRetry] = useState(0);
  const recovery = useRef<DraftRecovery | undefined>(undefined);
  const disabled = profilePending || !draftReady;
  const [autoSaveFailed, setAutoSaveFailed] = useState(false);
  const [saveRetry, setSaveRetry] = useState(0);
  const [generated, setGenerated] = useState(true);
  const diagramRef = useRef(diagram);
  const labelRef = useRef<HTMLTextAreaElement>(null);
  const focusLabel = useRef(false);
  const symbolInput = useRef<HTMLTextAreaElement>(null);
  const symbolCaret = useRef({ start: 0, end: 0 });
  const editOrigin = useRef('');
  const inlineEdit = useRef<{ diagram: Diagram; generated: boolean; sourceState: TreeSourceState; past: Step[]; future: Step[] } | null>(null);
  const returnToNode = useRef(false);
  const focusBeforeEdit = useRef<Element | null>(null);
  const nameDialog = useRef<HTMLDialogElement>(null);
  const nameCancel = useRef<HTMLButtonElement>(null);
  const nameField = useRef<HTMLTextAreaElement>(null);
  const saveButton = useRef<HTMLButtonElement>(null);
  const exportButton = useRef<HTMLButtonElement>(null);
  const [format, setFormat] = useState<ExportFormat>('svg');
  const [formatsOpen, setFormatsOpen] = useState(false);
  const suffixRef = useRef<HTMLButtonElement>(null);
  const formatMenu = useRef<HTMLDivElement>(null);
  const pendingFormatFocus = useRef<number | undefined>(undefined);
  const frameRef = useRef<HTMLDivElement>(null);
  const fullscreenButton = useRef<HTMLButtonElement>(null);
  // Enable two-axis touch panning only on wide boards.
  const scrollRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const zoomMotion = useRef<Animation | null>(null);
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
  const board = useMemo(() => editableTree(diagram,source), [diagram,source]);
  const info = board.analysis;
  const morph = info.mode === 'morphology';
  const {prefs,ready:theoryReady,failed:theoryFailure} = useTreePreferences(profileId,info.mode);
  const sessionTheory = theories.current.get(work.chatId ?? work.workId);
  const configured = sessionTheory ?? info.preference;
  const activeTheory = useMemo(()=>inferTheory(board),[board]);
  const startTheory = () => openTheory(editRevision.current);
  function configuration(text:string) {
    if (!text.trim() || text.trim() === info.original.trim() || !info.original || sessionTheory)
      return {theory:configured ?? prefs.default?.theory,language:info.language,display:info.display};
    return prefs.default ?? {language:info.language,display:info.display,theory:undefined};
  }
  function projected(tree:Diagram,text:string,written=false) {
    if (!tree.analysis || written || !convertible(tree) || tree.form && tree.form !== 'constituency') return tree;
    const {theory,display} = configuration(text);
    if (!theory && !display) return tree;
    const target = {...tree,analysis:{...tree.analysis,display}};
    if (!theory) return target;
    try { return convertTheory(target,theory,!sessionTheory); }
    catch { return {...target,analysis:{...target.analysis,uncertain:true}}; }
  }
  const linkedNodes = useMemo(() => morph ? new Set<string>() : new Set(movementPairs(diagram.nodes, diagram.root, {
    explicitOnly: generated, bare: diagram.form === 'bare',
  }).flatMap(pair => [pair.antecedent, pair.trace])), [diagram, generated, morph]);
  const layout = useMemo(() => {
    const view = layoutTree(morphologyView(diagram,!!work.detailed));
    if (morph && work.flipped) {
      for (const node of view.nodes) node.y = view.height - node.y - node.height;
      for (const edge of view.edges) { edge.y1 = view.height - edge.y1; edge.y2 = view.height - edge.y2; }
    }
    return view;
  }, [diagram,morph,work.detailed,work.flipped]);
  const fitScale = frame.width > 0 && frame.height > 0 ? Math.min(1, frame.width / Math.max(1, layout.width), frame.height / Math.max(1, layout.height)) : 1;
  const minScale = Math.min(0.1, fitScale);
  const scale = zoom ?? fitScale;
  const contentWidth = layout.width * scale;
  const contentHeight = layout.height * scale;
  // Clamp wide boards and center narrow ones.
  const clampPan = (value: number, size: number, visible: number) => visible > 0 ? Math.max(Math.min(0, visible - size), Math.min(0, value)) : 0;
  const baseX = frame.width > 0 ? Math.max(0, (frame.width - contentWidth) / 2) : 0;
  const baseY = frame.height > 0 ? Math.max(0, (frame.height - contentHeight) / 2) : 0;
  const panShift = clampPan(panX, contentWidth, frame.width);
  const sideways = frame.width > 0 && contentWidth > frame.width + 0.5;
  const zoomLabel = frame.measured ? `${Math.round(scale * 100)}%` : '';
  const limit = (value: number, minimum: number) => Math.min(4, Math.max(minimum, Number(value.toFixed(3))));
  const viewport = { scale, minScale, frame, baseX, baseY, panShift, contentWidth, width: layout.width, height: layout.height, sideways };
  const view = useRef(viewport);
  view.current = viewport;
  // Restore the pointer anchor after the new height commits.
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
  // Hold the diagram point under the pointer.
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
  // Commit scroll bounds and the pointer anchor once. Interpolate the whole
  // canvas from its visible position, including any unfinished button zoom.
  const zoomButton = (event: React.MouseEvent, factor?: number) => {
    const canvas = boardRef.current;
    const change = () => factor ? zoomAtCentre(factor) : fitToCard();
    if (!canvas || keyboardClick(event.nativeEvent) || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      zoomMotion.current?.cancel();
      change();
      return;
    }
    const from = canvas.getBoundingClientRect();
    zoomMotion.current?.cancel();
    flushSync(change);
    const to = canvas.getBoundingClientRect();
    if (!from.width || !to.width || (from.width === to.width && from.x === to.x && from.y === to.y)) return;
    if (from.width > to.width && !CSS.supports('overflow-clip-margin', '100vmax')) {
      // Without a separate paint margin an outgoing scale extends scroll bounds.
      zoomMotion.current = canvas.animate({ opacity: [.6, 1] }, { duration: 140, easing: 'ease' });
      return;
    }
    zoomMotion.current = canvas.animate([
      { translate: `${from.x - to.x}px ${from.y - to.y}px`, scale: String(from.width / to.width) },
      { translate: '0px 0px', scale: '1' },
    ], { duration: 180, easing: 'cubic-bezier(.23,1,.32,1)' });
  };
  useLayoutEffect(() => {
    zoomMotion.current?.cancel();
    const canvas = boardRef.current;
    if (!canvas || disabled || !document.documentElement.hasAttribute('data-pointer-input')
        || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const reveal = canvas.animate({ opacity: [.35, 1] }, { duration: 160, easing: 'cubic-bezier(.23,1,.32,1)' });
    return () => reveal.cancel();
  }, [work.workId, form, expanded, disabled]);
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
    // Hide covered controls from focus and assistive technology.
    const background: HTMLElement[] = [];
    for (let element: HTMLElement = board; element.parentElement && element.parentElement !== document.body; element = element.parentElement) {
      for (const sibling of element.parentElement.children) {
        if (sibling !== element && sibling instanceof HTMLElement && !sibling.inert) {
          sibling.inert = true;
          background.push(sibling);
        }
      }
    }
    return () => {
      root.style.overflow = previous;
      for (const sibling of background) sibling.inert = false;
    };
  }, [expanded]);
  useEffect(() => {
    if (!expanded || agentOpen) return;
    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented && !isImeKey(event)) setFullscreen(false);
    };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [expanded, agentOpen, setFullscreen]);

  const startGesture = (event: ReactPointerEvent<HTMLDivElement>) => {
    zoomMotion.current?.cancel();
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
      if (nodeDrag.current) {
        nodeDrag.current = null;
        suppressNodeClick.current = true;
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
    if (!state.sideways || nodeDrag.current) return;
    const direct = event.pointerType === 'touch' || event.pointerType === 'pen';
    if (!direct && event.target instanceof Element && event.target.closest('.tree-node')) return;
    // Capture the pointer only after the drag threshold.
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
        // Hand vertical swipes back to the page at the edge.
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

  // Allow native vertical scrolling during horizontal pans.
  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      zoomMotion.current?.cancel();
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
    zoomMotion.current?.cancel();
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
  }, [source, largeJson, frame.width, morph]);
  useEffect(() => {
    if (profilePending) return;
    const query = initialQuery.trim();
    const revision = editRevision.current;
    let live = true;
    let readingHistory = false;
    let original: DraftRecovery | undefined;
    const load = async () => {
      const [prior, checkpoints] = await Promise.all([
        readTreeDraft(profileId, row => { original = row; }), readTreeWorks(profileId),
      ]);
      if (!live || revision !== editRevision.current) return;
      const previous = prior && { ...prior, workId: prior.workId ?? newId() };
      const others = checkpoints.filter(item => item.workId !== previous?.workId);
      await restoreTreeChats(profileId, previous ? [previous, ...others] : others)
        .catch(() => { if (live) setNotice(labels[localeRef.current].partialRestore); });
      readingHistory = !!query;
      const saved = query ? await findSavedTree(profileId, query) : undefined;
      if (!live || revision !== editRevision.current) return;
      if (query && previous) {
        others.unshift(previous);
        pending.current.set(previous.workId,previous);
      }
      setWorks(others);
      if (!query) return previous && clearedMorphology(previous) ? morphologyExample(previous) : previous;
      const diagram = saved?.diagram;
      if (!diagram) return;
      const written = diagram.analysis?.mode === 'morphology' ? diagram.analysis.original : treeSource(diagram);
      // A saved board can be larger than the editable text field.
      const source = written.length <= maxTreeSourceLength ? written : '';
      const phrase = diagram.kind !== 'dependency' && (!diagram.form || diagram.form === 'constituency');
      const sourceState: TreeSourceState = phrase ? 'phrase' : 'input';
      const match = others.find(item => item.title === saved.term && JSON.stringify(item.diagram) === JSON.stringify(diagram));
      if (match) {
        setWorks(others.filter(item => item.workId !== match.workId));
        return { ...match, snapshotId: saved.id };
      }
      return { diagram, source, sourceState, snapshotId: saved.id, form: diagram.form ?? 'constituency', generated: false, workId: newId(), title: saved.term, selected: diagram.root } as TreeWork;
    };
    load().then(saved => {
      if (!live || revision !== editRevision.current) return;
      recovery.current = original;
      if (original) setNotice(labels[localeRef.current].partialRestore);
      if (!saved) return;
      const { diagram } = saved;
      setWork(workState(saved));
      setDiagram(editableTree(diagram,saved.source));
      setSource(saved.source);
      setGenerated(saved.generated);
      const phraseForm = saved.form === 'dependency' ? 'constituency' : saved.form;
      const restoredForm = diagram.kind === 'dependency' ? 'dependency' : diagram.form ?? phraseForm ?? 'constituency';
      // Older manual drafts kept the board and input separately. A type change uses the visible phrase.
      const legacyPhrase = !saved.sourceState && !saved.generated && restoredForm === 'constituency'
        && writtenTreeInputHint(saved.source) === true && !hasFixedTreeForm(saved.source);
      setSourceState(saved.sourceState ?? (legacyPhrase ? 'edited-phrase' : 'input'));
      commitForm(restoredForm);
      past.current = saved.past ?? [];
      future.current = saved.future ?? [];
      labelUndo.current = undefined;
      bumpHistory(value => value + 1);
      const selected = diagram.nodes.find(node => node.id === saved.selected) ?? diagram.nodes.find(node => node.id === diagram.root)!;
      setSelected(selected.id);
      setDraft(selected.label);
      setProblem('');
    }).then(() => { if (live) setDraftReady(true); })
      .catch(() => { if (live) setReadFailure(readingHistory ? 'history' : 'local'); });
    return () => { live = false; };
  }, [profileId, initialQuery, commitForm, profilePending, readRetry]);
  useLayoutEffect(() => {
    if (draftReady || readFailure) delete document.documentElement.dataset.treeRestorePending;
  }, [draftReady, readFailure]);

  // Keep edits recoverable until IndexedDB commits.
  useLayoutEffect(() => {
    if (disabled || (!editRevision.current && !metadataDirty.current)) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    const canLeave = () => window.confirm(labels[localeRef.current].unsavedLeave);
    if (confirmLeave) confirmLeave.current = canLeave;
    window.addEventListener('beforeunload', warn);
    const clearGuard = () => {
      window.removeEventListener('beforeunload', warn);
      if (confirmLeave?.current === canLeave) confirmLeave.current = null;
    };
    let live = true;
    const checkpoints = [...pending.current.values()];
    const original = recovery.current;
    void saveTreeDraft(profileId, currentWork(), checkpoints, original).then(() => {
      if (recovery.current === original) recovery.current = undefined;
      for (const item of checkpoints) if (pending.current.get(item.workId) === item) pending.current.delete(item.workId);
      if (live) { clearGuard(); setAutoSaveFailed(false); }
    }, () => { if (live) setAutoSaveFailed(true); });
    return () => { live = false; clearGuard(); };
  }, [profileId, board, work, selectedId, source, sourceState, form, generated, disabled, confirmLeave, saveRetry]);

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
    if (drawRequest.current) {
      drawRequest.current.abort();
      drawRequest.current = undefined;
      setDrawing(false);
    }
    if (!keepRequestedForm) requestedForm.current = form;
  };
  function pasteStructure(event: ClipboardEvent<HTMLTextAreaElement>) {
    const text = event.clipboardData.getData('text/plain');
    if (text.length <= maxTreeSourceLength || !text.trimStart().startsWith('{')) return;
    event.preventDefault();
    if (text.length > maxStructureLength) { setProblem(ui.invalid); return; }
    edited(true);
    setLargeJson(text);
  }
  const editSource = (value: string) => {
    edited(true);
    if (value.length > maxTreeSourceLength) { setLargeJson(value); return; }
    setLargeJson(undefined);
    setSource(value);
    setSourceState('input');
  };
  const markHistory = () => {
    focusBeforeEdit.current = document.activeElement;
    bumpHistory(value => value + 1);
  };
  const currentStep = (): Step => ({ diagram, form, selected: selectedId, source, sourceState, generated, group:work.group });
  const pushHistory = (step = currentStep()) => {
    past.current.push(step);
    if (past.current.length > 50) past.current.shift();
    future.current = [];
    labelUndo.current = undefined;
    markHistory();
  };
  const restoreStep = (step: Step) => {
    const active = document.activeElement;
    if (active?.matches('.tree-node') && scrollRef.current?.contains(active)) returnToNode.current = true;
    edited();
    if (step.group) setWork(current => current.group === step.group ? current : {...current,group:step.group});
    setDiagram(step.diagram);
    setGenerated(step.generated);
    commitForm(step.form);
    setSelected(step.selected);
    setLargeJson(undefined);
    setSource(step.source);
    setSourceState(step.sourceState);
    setDraft(step.diagram.nodes.find(node => node.id === step.selected)!.label);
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
  const blankNow = morph ? !source.trim() && isBlankMorphology(diagram) : isClearedTree(diagram, source, form);
  const clearTree = () => {
    if (blankNow) return;
    const blank = morph ? {...blankMorphology(info.convention),analysis:{...info,original:'',reading:undefined}} : { ...blankTree(form), analysis: { ...info, original: '' } };
    pushHistory();
    edited();
    setDiagram(blank);
    setWork({ workId: newId(), detailed: work.detailed, flipped: work.flipped });
    setGenerated(false);
    setLargeJson(undefined);
    setSource('');
    setSourceState('input');
    setSelected(blank.root);
    setDraft(blank.nodes[0]?.label ?? '');
    setEditingId(undefined);
    setNotice('');
    setProblem('');
  };
  const markManualEdit = () => {
    setGenerated(false);
    if (sourceState === 'phrase') setSourceState('edited-phrase');
  };
  const applyNodeEdit = (next: Diagram, id: string) => {
    if (next === diagram) return;
    pushHistory();
    edited();
    if (next.form && next.form !== form) commitForm(next.form);
    setDiagram(next);
    markManualEdit();
    const target = next.nodes.find(node => node.id === id) ?? next.nodes.find(node => node.id === next.root)!;
    setSelected(target.id);
    setDraft(target.label);
    setNotice('');
    setProblem('');
  };
  const grow = (next: Diagram) => {
    focusLabel.current = !expanded && !matchMedia('(pointer: coarse)').matches;
    if (expanded) returnToNode.current = true;
    applyNodeEdit(next, next.nodes.at(-1)!.id);
  };
  const [moveOpen, setMoveOpen] = useState(false);
  const movementAvailable = !morph && !disabled && diagram.nodes.length > 1;
  const movementMode = moveOpen && movementAvailable;
  const nodeDrag = useRef<{ id: string; pointerId: number; x: number; y: number; moved: boolean } | null>(null);
  const suppressNodeClick = useRef(false);
  useEffect(() => {
    if (movementAvailable || !moveOpen) return;
    setMoveOpen(false);
    nodeDrag.current = null;
    setDraggingId(undefined);
    setDropId(undefined);
  }, [movementAvailable, moveOpen]);
  const startNodePress = (event: ReactPointerEvent<HTMLButtonElement>, id: string) => {
    cancelLongPress();
    if (!event.isPrimary) return;
    suppressNodeClick.current = false;
    const touch = event.pointerType === 'touch';
    const direct = touch || event.pointerType === 'pen';
    const draggable = !disabled && !movementMode && id !== diagram.root;
    event.currentTarget.draggable = !direct && draggable;
    if (event.button === 0 && (movementMode || (direct && draggable))) {
      if (movementMode) setSelected(id);
      nodeDrag.current = { id, pointerId: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    if (!movementMode && !touch) setSelected(id);
    if (disabled || !touch) return;
    const element = event.currentTarget;
    longPress.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, timer: setTimeout(() => {
      longPress.current = null;
      nodeDrag.current = null;
      suppressNodeClick.current = true;
      finishDrag();
      if (element.isConnected) openNodeMenu(id, element);
    }, 500) };
  };
  const moveNodePress = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const press = longPress.current;
    if (press && press.pointerId === event.pointerId && Math.hypot(event.clientX - press.x, event.clientY - press.y) >= 4) cancelLongPress();
    const drag = nodeDrag.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (!drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 4) return;
    drag.moved = true;
    setDraggingId(drag.id);
    const target = nodeAtPointer(event);
    const valid = target && (movementMode ? landingSites?.has(target) : canDropNode(diagram, drag.id, target));
    setDropId(valid ? target : undefined);
  };
  const endNodePress = (event: ReactPointerEvent<HTMLButtonElement>) => {
    cancelLongPress();
    const drag = nodeDrag.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    nodeDrag.current = null;
    suppressNodeClick.current = drag.moved;
    finishDrag();
    if (event.type !== 'pointerup' || !drag.moved || disabled) return;
    const target = nodeAtPointer(event);
    if (!target) return;
    if (movementMode) moveTo(drag.id, target);
    else dropNode(drag.id, target);
  };
  const landingSites = useMemo(() => movementMode ? movementTargets(diagram, selectedId) : undefined, [diagram, selectedId, movementMode]);
  const moveTo = (id: string, target: string) => {
    try {
      applyNodeEdit(moveConstituent(diagram, id, target), id);
    } catch (error) { setProblem(error instanceof Error && error.message === 'TREE_MOVE_INDEX' ? t.moveIndexFull : t.tooBig); }
  };
  const nodeAtPointer = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-tree-node]');
    return target && scrollRef.current?.contains(target) ? target.dataset.treeNode : undefined;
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
    // Rendering during dragstart cancels native dragging.
    dragFrame.current = requestAnimationFrame(() => { dragFrame.current = 0; setDraggingId(id); });
  };
  const finishDrag = () => { if (dragFrame.current) cancelAnimationFrame(dragFrame.current); setDraggingId(undefined); setDropId(undefined); };
  const toggleMovement = () => { setMoveOpen(open => !open); nodeDrag.current = null; finishDrag(); };
  const copyTree = async () => {
    const text = treeSource(diagram);
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
      else {
        const field = document.createElement('textarea');
        field.autocomplete = 'off';
        field.value = text;
        field.setAttribute('readonly', '');
        document.body.appendChild(field);
        try {
          field.select();
          if (!document.execCommand('copy')) throw new Error('TREE_COPY');
        } finally { field.remove(); }
      }
      setNotice('');
      setProblem('');
    } catch { setProblem(t.copyFailed); setNotice(''); }
  };
  const currentWork = (): TreeWork => ({
    ...work, ...currentStep(), diagram: board, updated: Date.now(),
    past: recentTreeSteps(past.current), future: recentTreeSteps(future.current),
  });
  const checkpoint = (item: TreeWork) => pending.current.set(item.workId,item);
  const addAlternatives = (alternatives: TreeWork[]) => {
    if (!alternatives.length) return;
    alternatives.forEach(checkpoint);
    setWorks(previous=>[...alternatives,...previous]);
  };
  const switchWork = (next: TreeWork, alternatives: TreeWork[] = [], replacingInput = false, fork = false) => {
    const old = currentWork();
    if (fork) old.group = next.group;
    if (replacingInput && info.original) old.source = info.original;
    checkpoint(old);
    alternatives.forEach(checkpoint);
    setWorks([ ...alternatives, old, ...works.filter(item => item.workId !== next.workId && item.workId !== work.workId) ]);
    histories.current.set(work.workId,{ past: past.current, future: future.current });
    const history = histories.current.get(next.workId);
    past.current = history?.past ?? next.past ?? [];
    future.current = history?.future ?? next.future ?? [];
    setWork(workState(next));
    restoreStep({ ...next, sourceState: next.sourceState ?? 'input', selected: next.diagram.nodes.some(n => n.id === next.selected) ? next.selected! : next.diagram.root });
    setMoveOpen(false); setNodeMenu(undefined); setTrigger(undefined); fitToCard();
  };
  const beginDraw = () => {
    drawRequest.current?.abort();
    const request = new AbortController();
    drawRequest.current = request;
    const revision = ++editRevision.current;
    const { signal } = request;
    const current = () => !signal.aborted && revision === editRevision.current;
    const finish = () => {
      if (drawRequest.current !== request) return;
      drawRequest.current = undefined;
      setDrawing(false);
    };
    return { signal, current, finish };
  };
  const selectAnalysis = (mode: Analysis['mode']) => {
    const saved = works.find(item => (item.diagram.analysis?.mode ?? 'syntax') === mode);
    // A clear stays undoable until the editor is reopened.
    if (saved && (histories.current.has(saved.workId) || !clearedMorphology(saved))) return switchWork(saved);
    if (mode === 'syntax') return switchWork(makeWork(editableTree(exampleTree(),exampleSentence),exampleSentence,true));
    const { current, finish } = beginDraw();
    setDrawing(true);
    void morphologyExample(saved).then(next => { if (current()) switchWork(next); }).finally(finish);
  };
  const importBoard = (next: Diagram) => {
    const source = next.analysis?.original ?? treeSource(next);
    const text = source.length <= maxTreeSourceLength ? source : '';
    switchWork(makeWork(editableTree(next,text),text));
  };
  const generateMorphology = (text: string, { analyzeWord, exampleWord }: typeof import('../shared/morphology')) => {
    try {
      const options = { convention: info.convention, pos: info.pos, context: info.context, language:configuration(text).language };
      const results = analyzeWord(text, options).map(tree=>projected(tree,text,/^[[(]/.test(text.trim())));
      const group = results.length > 1 ? newId() : undefined;
      const [next,...alternatives] = results.map(tree => ({ ...makeWork(tree,text,true), group, detailed: work.detailed, flipped: work.flipped }));
      const existing = work.group ? works.filter(item => item.group === work.group) : [];
      // Changing the convention or a disambiguating hint generates a new
      // candidate set. Never silently reuse the old zero/attachment analysis.
      const matchingOptions = existing.every(({diagram:{analysis}}) => analysis?.convention === options.convention
        && analysis?.pos === options.pos && analysis?.context === options.context);
      const repeat = !/^[[(]/.test(text.trim()) && info.original && info.original === next.diagram.analysis?.original
        && matchingOptions && existing.length === alternatives.length;
      const example = generated && info.original === exampleWord;
      if (repeat) {
        // Submitting the same ambiguous word keeps the chosen, possibly edited, reading.
        if (existing.length) edited();
        else if (JSON.stringify(next.diagram) !== JSON.stringify(board)) {
          applyNodeEdit(next.diagram,next.diagram.root);
          setGenerated(true);
        } else edited();
      } else if (hasOwnWork(work) || (!example && !isBlankMorphology(diagram))) switchWork(next,alternatives,true);
      else {
        pushHistory(example ? { ...currentStep(), source: exampleWord } : currentStep());
        edited();
        setWork({ ...workState(next), workId: work.workId });
        addAlternatives(alternatives);
        setGenerated(true); setDiagram(next.diagram); setSelected(next.diagram.root);
        setDraft(next.diagram.nodes[0].label); setProblem(''); setNotice(''); fitToCard();
      }
      if (autoReview && !/^[[(]|[+→]|->/.test(text.trim())) { setAgentOpen(true); setTrigger(editRevision.current); }
    } catch { setProblem(ui.invalid); }
  };
  const draw = (text = source, nextForm = requestedForm.current, switchingForm = false) => {
    if (text.trimStart().startsWith('{')) {
      try { importBoard(parseStructure(text)); } catch { setProblem(ui.invalid); }
      return;
    }
    if (text.length > maxTreeSourceLength) { setProblem(ui.invalid); return; }
    const { signal, current, finish } = beginDraw();
    const apply = ({diagram:next,readings,basis}: ProjectedTree, written: boolean) => {
      if (!current()) return;
      if (switchingForm && written && next.form !== nextForm) {
        requestedForm.current = form;
        setProblem(t.formSourceNeeded);
        setNotice('');
        return;
      }
      const plainPhrase = written && !hasFixedTreeForm(text);
      const appliedForm = next.form ?? nextForm;
      const state = plainPhrase && appliedForm === 'constituency' ? 'phrase' : 'input';
      const generatedTree = !written || (plainPhrase && appliedForm !== 'constituency');
      const metadata = { ...syntaxDefaults(switchingForm && written && info.original ? info.original : text), convention: info.convention, language:configuration(text).language };
      const drawn = projected({ ...next, analysis: metadata, ...(basis && {basis:{...basis,analysis:metadata}}) },text,written);
      const sameInput = !written && info.original === text;
      if (readings?.length && !written) {
        const group = (sameInput && work.group) || newId();
        const siblings = works.filter(item=>item.group === group && item.form === appliedForm && item.diagram.analysis?.original === text);
        const choices = readings.map(({diagram,reading,basis})=>({
          ...makeWork(projected({...diagram,analysis:{...metadata,reading,uncertain:true},...(basis && {basis:{...basis,analysis:metadata}})},text),text,true), group,
        }));
        const choice = choices.find(item=>sameInput && item.diagram.analysis?.reading === info.reading) ?? choices[0];
        const saved = siblings.find(item=>item.diagram.analysis?.reading === choice.diagram.analysis?.reading);
        const alternatives = choices.filter(item=>item !== choice &&
          !siblings.some(old=>old.diagram.analysis?.reading === item.diagram.analysis?.reading));
        if (saved) switchWork(saved,alternatives,true);
        else if (group === work.group && form === appliedForm && info.reading === choice.diagram.analysis?.reading) {
          addAlternatives(alternatives);
          edited();
        } else if (hasOwnWork(work)) switchWork(choice,alternatives,true);
        else {
          pushHistory();
          edited();
          setWork({...work,group});
          addAlternatives(alternatives);
          setGenerated(true); setSource(text); setSourceState('input'); setDiagram(choice.diagram);
          commitForm(appliedForm);
          setSelected(choice.diagram.root); setDraft(choice.diagram.nodes[0].label);
          setEditingId(undefined); setProblem(''); setNotice(''); fitToCard();
        }
        if (!switchingForm && autoReview) { setAgentOpen(true); setTrigger(editRevision.current); }
        return;
      }
      if (work.group || !switchingForm && info.original !== text && hasOwnWork(work)) {
        switchWork({ ...makeWork(drawn,text,generatedTree), sourceState: state, form: appliedForm }, [], true);
      } else {
        editRevision.current += 1;
        pushHistory();
        setSource(text);
        setSourceState(state);
        setGenerated(generatedTree);
        setDiagram(drawn);
      }
      if (!written && !switchingForm && autoReview) { setAgentOpen(true); setTrigger(editRevision.current); }
      commitForm(appliedForm);
      setSelected(drawn.root);
      setDraft(drawn.nodes.find(node => node.id === drawn.root)?.label ?? '');
      setEditingId(undefined);
      setNotice(switchingForm && !generated && text === source ? t.formRegenerated : '');
      setProblem('');
    };
    const fail = (error: unknown) => {
      if (!current()) return;
      requestedForm.current = form;
      setProblem(error instanceof Error && error.message === 'TREE_TOO_BIG' ? t.tooBig : t.parseFailed);
    };
    // The lexical graph is a separate precached chunk. Loading it must not
    // stall syntax editing or overwrite a newer edit, mode or profile.
    if (morph) {
      setDrawing(true);
      void import('../shared/morphology').then(module => {
        if (current()) generateMorphology(text,module);
      }).catch(fail).finally(finish);
      return;
    }
    const writtenHint = writtenTreeInputHint(text);
    if (writtenHint === true && !switchingForm) {
      try { apply({diagram:drawTree(text)}, true); } catch (error) { fail(error); } finally { finish(); }
      return;
    }
    setDrawing(true);
    void (async () => {
      const written = writtenHint ?? await analysis.run('classify', text, signal);
      signal.throwIfAborted();
      if (!written && configuration(text).language.split('-')[0] !== 'en') {
        setProblem(ui.localLimit); requestedForm.current = form; return;
      }
      let next = written ? undefined : await parser.parseWithReadings(text, signal, nextForm);
      if (!next) {
        signal.throwIfAborted();
        const dictionary = !written && (navigator.onLine || await offlineGroupReady('dictionary').catch(() => false));
        next = await analysis.run('draw', { source: text, form: written && !switchingForm ? 'constituency' : nextForm, dictionary }, signal);
      }
      apply(next, written);
    })().catch(fail).finally(finish);
  };
  const chooseForm = (value: string) => {
    if (!treeForms.includes(value as TreeForm)) return;
    const nextForm = value as TreeForm;
    if (nextForm === requestedForm.current) return;
    if (nextForm === form) { edited(); return; }
    // Keep the model choice during dictionary loading.
    requestedForm.current = nextForm;
    if (blankNow) {
      edited();
      const blank = { ...blankTree(nextForm), analysis: { ...info, original: '' } };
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
    draw(sourceState === 'edited-phrase' || !source.trim() ? treeSource(diagram) : source, nextForm, true);
  };
  const changeLabel = (value: string) => {
    edited();
    setDraft(value);
    setNotice('');
    if (!labelAllowed(value)) return;
    try {
      const next = renameNode(diagram, selectedId, value);
      if (next === diagram) return;
      if (labelUndo.current !== selectedId) {
        past.current.push(currentStep());
        if (past.current.length > 50) past.current.shift();
        labelUndo.current = selectedId;
      }
      future.current = [];
      markHistory();
      setDiagram(next);
      markManualEdit();
      setProblem('');
    }
    catch { setProblem(t.parseFailed); }
  };
  const insertSymbol = (symbol: string) => {
    const active = document.activeElement;
    const live = active === sourceRef.current ? sourceRef.current : active === labelRef.current ? labelRef.current : active instanceof HTMLTextAreaElement && active.classList.contains('tree-node-edit') ? active : null;
    // Return the caret to the label field.
    const remembered = symbolInput.current;
    const rememberedField = remembered?.isConnected ? remembered : remembered?.classList.contains('tree-node-edit') ? labelRef.current : null;
    const field = live ?? rememberedField ?? sourceRef.current;
    if (!field) return;
    const atEnd = !live && field !== rememberedField;
    const caretEnd = field.value.length;
    const start = live ? field.selectionStart ?? caretEnd : atEnd ? caretEnd : symbolCaret.current.start;
    const end = live ? field.selectionEnd ?? start : atEnd ? caretEnd : symbolCaret.current.end;
    const limit = field.maxLength > 0 ? field.maxLength : maxTreeSourceLength;
    if (field.value.length - (end - start) + symbol.length > limit) return;
    const next = field.value.slice(0, start) + symbol + field.value.slice(end);
    const caret = start + symbol.length;
    // Focus on tap to open the keyboard without moving the page.
    field.focus({ preventScroll: true });
    symbolCaret.current = { start: caret, end: caret };
    flushSync(() => {
      if (field === sourceRef.current) { pushHistory(); editSource(next); }
      else changeLabel(next);
    });
    if (field.isConnected) field.setSelectionRange(caret, caret);
  };
  const noteSymbolField = (field: HTMLTextAreaElement) => {
    symbolInput.current = field;
    symbolCaret.current = { start: field.selectionStart ?? field.value.length, end: field.selectionEnd ?? field.value.length };
  };
  const beginEdit = (id: string, label: string) => {
    if (disabled) return;
    editOrigin.current = label;
    inlineEdit.current = { diagram, generated, sourceState, past: [...past.current], future: [...future.current] };
    labelUndo.current = undefined;
    setNodeMenu(undefined);
    setSelected(id);
    setDraft(label);
    setEditingId(id);
  };
  const finishEdit = () => {
    inlineEdit.current = null;
    labelUndo.current = undefined;
    setDraft(diagram.nodes.find(node => node.id === selectedId)?.label ?? draft);
    setEditingId(undefined);
  };
  const cancelNodeEdit = () => {
    const original = inlineEdit.current;
    if (!original) return;
    inlineEdit.current = null;
    past.current = original.past;
    future.current = original.future;
    labelUndo.current = undefined;
    edited();
    markHistory();
    setDiagram(original.diagram);
    setGenerated(original.generated);
    setSourceState(original.sourceState);
    returnToNode.current = true;
    setDraft(editOrigin.current);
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
  const focusFormat = (index: number) => formatMenu.current?.querySelectorAll<HTMLButtonElement>('[role=option]')[index]?.focus();
  useLayoutEffect(() => {
    if (!formatsOpen || pendingFormatFocus.current === undefined) return;
    focusFormat(pendingFormatFocus.current);
    pendingFormatFocus.current = undefined;
  }, [formatsOpen]);
  const formatIndex = exportFormats.findIndex(([value]) => value === format);
  function openFormatAt(index: number) {
    if (formatsOpen) focusFormat(index);
    else {
      pendingFormatFocus.current = index;
      setFormatsOpen(true);
    }
  }
  // Prefer edited labels, then fall back to the source sentence.
  const defaultName = () => {
    if (morph) {
      const stem = (work.title || info.original || diagram.nodes[0].label).slice(0,70)
        .replace(/[<>:"/\\|?*\p{C}]+/gu,'-').replace(/[. ]+$/u,'');
      return (stem || 'morphology-tree') + (work.group && !work.title ? '-' + work.workId.slice(0,5) : '');
    }
    const drawn = treeFileName(diagram);
    const name = drawn === 'syntax-tree' && writtenTreeInputHint(source) === false ? sentenceFileName(source) ?? drawn : drawn;
    return work.group ? work.title || name.slice(0,74) + '-' + work.workId.slice(0,5) : name;
  };
  const openName = (kind: ExportKind) => { setNaming(kind); setFormat('svg'); setFormatsOpen(false); setFallback(defaultName()); setExportName(''); setExportError(undefined); };
  const chooseFormat = (value: ExportFormat) => { setFormat(value); setFormatsOpen(false); suffixRef.current?.focus({ preventScroll: true }); };
  const closeName = () => closeModal(nameDialog.current, () => { setNaming(undefined); (naming === 'export' ? exportButton : saveButton).current?.focus(); });
  const confirmName = async () => {
    const dialog = nameDialog.current;
    if (!naming || !dialog?.open || dialog.dataset.closing || dialog.getAttribute('aria-busy') === 'true') return;
    const filename = acceptedName(exportName, fallback);
    if (!filename) {
      setExportError('invalidName');
      requestAnimationFrame(() => nameField.current?.focus());
      return;
    }
    dialog.setAttribute('aria-busy', 'true');
    const stillOpen = () => dialog.open && dialog.isConnected && !dialog.dataset.closing;
    try {
      if (naming === 'save') {
        const snapshotId = await recordTree(profileId, filename, board);
        if (stillOpen()) { metadataDirty.current = true; setWork(value => ({ ...value, title: filename, snapshotId })); }
      } else if (format === 'json') downloadTextFile(filename + '.json', JSON.stringify(board,null,2), 'application/json');
      else await saveTreeExport(layout, filename, format, stillOpen);
      if (!stillOpen()) return;
      closeModal(dialog, () => { setNaming(undefined); setNotice(naming === 'save' ? t.saved : ''); setProblem(''); (naming === 'export' ? exportButton : saveButton).current?.focus(); });
    } catch {
      if (stillOpen()) setExportError('failed');
    } finally { dialog.removeAttribute('aria-busy'); }
  };
  const showGeneratedReference = generated && !blankNow;
  const unresolvedWord = morph && info.uncertain && info.original === source.trim() && diagram.nodes.length === 1
    && !diagram.nodes[0].morph?.operation && !diagram.nodes[0].morph?.roles;
  const incompleteDerivation = showGeneratedReference && form === 'ccg' && diagram.nodes.some(node => node.label === '?');
  // Fractional overflow can leave wheel scrolling a pixel short of the reported bottom.
  const canvasStyle = frame.measured
    ? { left: frame.left + baseX + panShift, top: frame.top + baseY, width: contentWidth,
        height: contentHeight > frame.height ? Math.ceil(contentHeight) : contentHeight }
    : { '--tree-width': `${layout.width}px`, '--tree-height': `${layout.height}px` } as CSSProperties;
  const nodeActions = (id: string) => {
    const indexed = generated ? linkedNodes.has(id) : diagram.nodes.some(node => node.id === id && labelIndex(node.label) !== undefined);
    return {
      addChild: { key: '1', label: t.addChild, run: () => createChild(id) },
      addSibling: { key: '2', label: t.addSibling, disabled: !parents.has(id), run: () => createSibling(id) },
      left: { key: '3', label: t.moveLeft, disabled: !canShift(id, -1), run: () => shiftNode(id, -1) },
      right: { key: '4', label: t.moveRight, disabled: !canShift(id, 1), run: () => shiftNode(id, 1) },
      movement: { key: '5', label: t.move, hidden: morph, disabled: morph || diagram.nodes.length < 2, checked: movementMode, run: toggleMovement },
      unlink: { key: '6', label: t.moveClear, disabled: morph || !indexed, hidden: morph || !indexed, run: () => clearMove(id) },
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
    if (disabled || naming || target.closest('[role="listbox"], .structure-agent, .writing-resizer')) return;
    const typing = target.isContentEditable || !!target.closest('input, textarea, select, [role="textbox"]');
    if (event.key === 'Escape' && drawRequest.current && target === sourceRef.current) {
      event.preventDefault();
      edited();
      return;
    }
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
    if (!action || action.disabled || ('hidden' in action && action.hidden)) return;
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
    {readFailure && <p className="error" role="alert">{readFailure === 'history' ? historyCopy[locale].failed : messages('app')[locale].readError}{' '}
      <button className="button" type="button" onClick={() => { setReadFailure(undefined); setReadRetry(value => value + 1); }}>{messages('app')[locale].retry}</button></p>}
    {problem && <p className="error" role="alert">{problem}</p>}
    {autoSaveFailed && <p className="error" role="alert">{t.autoSaveFailed}{' '}<button className="button" type="button"
      onClick={() => setSaveRetry(value => value + 1)}>{messages('app')[locale].retry}</button></p>}
    {notice && <p role="status">{notice}</p>}
  </>;
  const sourceLabel = morph ? ui.word : t.source;
  const sourceField = <label className="reference-search tree-source"><span className="tree-source-head">{sourceLabel}{showGeneratedReference && <small id="tree-generated-reference" className="tree-generated-note">{unresolvedWord ? ui.unknown : t.generatedReference}{incompleteDerivation && <> <span id="tree-generated-note">{t.incomplete}</span></>}</small>}</span><textarea autoComplete="off" id="tree-source" dir="ltr" enterKeyHint="go" aria-label={sourceLabel} aria-describedby={showGeneratedReference ? "tree-generated-reference" : undefined} ref={sourceRef} rows={1} value={largeJson ?? source} onPaste={pasteStructure} maxLength={largeJson ? maxStructureLength : maxTreeSourceLength} disabled={disabled} onFocus={event => noteSymbolField(event.currentTarget)} onBlur={event => noteSymbolField(event.currentTarget)} onChange={event => editSource(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !isImeKey(event.nativeEvent)) { event.preventDefault(); draw(event.currentTarget.value); } }}/></label>;
  const candidates = work.group ? works.filter(item => item.group === work.group && (item.diagram.analysis?.parsedAs ?? item.form) === (info.parsedAs ?? form)
    && item.diagram.analysis?.original === info.original
    && (item.diagram.analysis?.mode ?? 'syntax') === info.mode) : [];
  const listed = [{ ...work, ...currentStep() }, ...candidates];
  const choices = candidateChoices(listed);
  const locate = (id: string) => {
    setSelected(id); fitToCard();
    requestAnimationFrame(() => {
      const item = scrollRef.current?.querySelector<HTMLButtonElement>('[data-tree-node="' + id + '"]');
      item?.focus({ preventScroll: true });
      item?.scrollIntoView({ block: 'center', inline: 'nearest' });
    });
  };
  return <section className="reference-page tree-page" data-compact={agentOpen && !mobile && viewportWidth - activeRail < 500 || undefined}
    onKeyDown={onEditorKeyDown} onKeyUp={onEditorKeyUp}>
    <div className="structure-mode">
      <SettingsPicker variant="heading" alignToRowStart label={t.title} value={info.mode} disabled={disabled}
        options={[{ value:'syntax', label:ui.syntax }, { value:'morphology', label:ui.morphology }]}
        onChange={mode => { if ((mode === 'syntax' || mode === 'morphology') && mode !== info.mode) selectAnalysis(mode); }}/>
      <button type="button" className="button theory-trigger" ref={theoryButton} aria-haspopup="dialog" disabled={disabled || drawing || !theoryReady}
        aria-label={ui.theory+' · '+theoryLabel(activeTheory)} onClick={startTheory}>
        <span>{convertible(board) ? ui.theory : ui.skills}</span>
        {convertible(board) && <bdi>{theoryLabel(activeTheory)}</bdi>}
      </button>
      {candidates.length > 0 && <div className="structure-candidate">
        <SettingsPicker alignToRowStart label={ui.candidate} value={work.workId} disabled={disabled}
          options={listed.map((item, index) => ({ value: item.workId, label: choices[index].label, detail: choices[index].detail }))}
          onChange={id => {
            const next = candidates.find(item => item.workId === id);
            if (next) switchWork(next);
          }}/>
      </div>}
    </div>
    {theoryVersion !== undefined && <TheoryPanel tree={board} locale={locale} profileId={profileId} prefs={prefs}
      current={()=>!disabled && !theoryFailure && theoryVersion === editRevision.current}
      apply={next=>{theories.current.delete(work.chatId ?? work.workId); applyNodeEdit(next,selectedId);fitToCard();}}
      close={()=>{openTheory(undefined); if (!agentOpen) theoryButton.current?.focus({preventScroll:true});}}/>}
    {theoryFailure && <p className="error" role="alert">{writing.error}</p>}
    {!expanded && feedback}
    <div className="tree-toolbar">
      <div className="tree-form">
        {!morph && <SettingsPicker label={t.form.label} value={form} disabled={disabled} options={treeForms.map(value => ({ value, label: t.form[value] }))} onChange={chooseForm}/>}
        <div className="tree-history" dir="ltr">
          <button className="button tree-shortcuts-button" dir="auto" type="button" aria-haspopup="dialog" aria-keyshortcuts="8" onClick={event => openShortcuts(event.currentTarget)}>{t.shortcuts}</button>
          <button type="button" title={t.undo} aria-label={t.undo} aria-keyshortcuts="9" disabled={disabled || !past.current.length} onClick={undo}><HistoryIcon direction="undo"/></button>
          <button type="button" title={t.redo} aria-label={t.redo} aria-keyshortcuts="0" disabled={disabled || !future.current.length} onClick={redo}><HistoryIcon direction="redo"/></button>
          <button type="button" className="tree-clear" title={t.clear} aria-label={t.clear} disabled={disabled || blankNow} onClick={clearTree}><ClearIcon/></button>
        </div>
      </div>
      <div className="tree-actions" data-morph={morph || undefined}>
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
    <div className="structure-workspace" data-open={agentOpen || undefined} style={{ '--tree-rail': activeRail + 'px' } as CSSProperties}>
    <div ref={frameRef} className="tree-frame" data-expanded={expanded ? '' : undefined} role={expanded ? 'dialog' : undefined} aria-modal={expanded || undefined} aria-label={expanded ? t.title : undefined} onKeyDown={expanded ? event => cycleModalFocus(event, event.currentTarget) : undefined}>
    <div className="tree-zoom" role="group" aria-label={t.title}>
      <div className="tree-zoom-actions" dir="ltr">
        <button type="button" aria-label={t.zoom.out} title={t.zoom.out} disabled={scale <= minScale} onClick={event => zoomButton(event, 1 / 1.25)}><ZoomIcon direction="out"/></button>
        <button type="button" className="tree-zoom-level" aria-label={zoomLabel ? `${t.zoom.fit}: ${zoomLabel}` : t.zoom.fit} title={t.zoom.fit} onClick={event => zoomButton(event)}>{zoomLabel || '—'}</button>
        <button type="button" aria-label={t.zoom.in} title={t.zoom.in} disabled={scale >= 4} onClick={event => zoomButton(event, 1.25)}><ZoomIcon direction="in"/></button>
        <button ref={fullscreenButton} type="button" className="tree-zoom-fullscreen" aria-label={expanded ? t.zoom.exitFullscreen : t.zoom.fullscreen} title={expanded ? t.zoom.exitFullscreen : t.zoom.fullscreen} aria-pressed={expanded} onClick={() => setFullscreen(!expanded)}><FullscreenIcon exit={expanded}/></button>
      </div>
      <AssistantTrigger open={agentOpen} controls="structure-assistant" label={writing.assistant}
        disabled={disabled} onToggle={() => setAgentOpen(true)}/>
    </div>
    <div className="tree-scroll" dir="ltr" ref={scrollRef} data-sideways={sideways ? '' : undefined} tabIndex={0} role="group" aria-label={t.zoom.group} onPointerDown={startGesture} onPointerMove={moveGesture} onPointerUp={endGesture} onPointerCancel={endGesture} onKeyDown={onBoardKeyDown}>
      <div className="tree-canvas" data-awaiting-fit={!frame.measured ? '' : undefined} style={canvasStyle}>
        <div className="tree-board" ref={boardRef} data-movement={movementMode ? '' : undefined} dir="ltr" role="tree" aria-label={t.title} aria-busy={drawing || undefined} style={{ width: layout.width, height: layout.height, transform: frame.measured ? `scale(${scale})` : undefined }}>
      <svg aria-hidden="true" width={layout.width} height={layout.height} viewBox={`0 0 ${layout.width} ${layout.height}`}>{layout.edges.map((edge, index) => edge.bend ? <path key={index} d={`M ${edge.x1} ${edge.y1} Q ${(edge.x1 + edge.x2) / 2} ${Math.min(edge.y1, edge.y2) - edge.bend} ${edge.x2} ${edge.y2}`} /> : <line key={index} x1={edge.x1} y1={edge.y1} x2={edge.x2} y2={edge.y2} />)}{layout.edges.map((edge, index) => edge.arrow ? <path key={`arrow-${index}`} className="tree-arrow" d={treeArrowPath(edge)} /> : null)}{layout.edges.map((edge, index) => edge.label ? <text key={`rel-${index}`} className="tree-edge-label" {...treeEdgeLabelPoint(edge)}>{edge.label}</text> : null)}</svg>
      {layout.nodes.map(node => editingId === node.id
        ? <SingleLineField key={node.id} className="tree-node tree-node-edit" dir="auto" aria-label={editOrigin.current || node.label} maxLength={maxLabel} value={draft} disabled={disabled} style={{ left: node.x, top: node.y, width: Math.max(node.width, 44), height: node.height, paddingBlock: `calc((${node.height}px - 2px - 1lh) / 2)` }} autoFocus onFocus={event => { event.currentTarget.select(); noteSymbolField(event.currentTarget); }} onChange={event => changeLabel(event.target.value)} onBlur={event => { noteSymbolField(event.currentTarget); const toSymbols = event.relatedTarget instanceof Element && !!event.relatedTarget.closest('.tree-symbols'); if (toSymbols) return; finishEdit(); }} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); returnToNode.current = true; event.currentTarget.blur(); } if (event.key === 'Escape') { event.preventDefault(); cancelNodeEdit(); } }}/>
        : <button key={node.id} type="button" className={`tree-node${draggingId === node.id ? ' tree-node-dragging' : ''}${dropId === node.id ? ' tree-node-drop' : ''}`} role="treeitem" aria-selected={node.id === selectedId} aria-label={labelLines(node.label).join(' ')} dir="auto" data-tree-node={node.id} data-touch-drag={!disabled && node.id !== diagram.root ? '' : undefined} draggable={!disabled && !movementMode && node.id !== diagram.root} disabled={disabled} style={{ left: node.x, top: node.y, width: node.width, height: node.height }} onClick={event => { if (suppressNodeClick.current && !keyboardClick(event.nativeEvent)) { suppressNodeClick.current = false; return; } if (movementMode && keyboardClick(event.nativeEvent) && selectedId !== diagram.root && selectedId !== node.id) moveTo(selectedId, node.id); else setSelected(node.id); }} onKeyDown={event => {
          if (isImeKey(event.nativeEvent)) return;
          if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
            event.preventDefault();
            openNodeMenu(node.id, event.currentTarget);
          } else if (!movementMode && event.key === 'Enter' && selectedId === node.id) {
            event.preventDefault();
            beginEdit(node.id,diagram.nodes.find(item => item.id === node.id)!.label);
          } else if (movementMode && event.key === ' ') {
            event.preventDefault();
            setSelected(node.id);
          }
        }} onPointerDown={event => startNodePress(event, node.id)} onPointerMove={moveNodePress} onPointerUp={endNodePress} onPointerCancel={endNodePress} onLostPointerCapture={endNodePress} onDoubleClick={() => { if (!movementMode) beginEdit(node.id,diagram.nodes.find(item => item.id === node.id)!.label); }} onContextMenu={event => { event.preventDefault(); openNodeMenu(node.id, event.currentTarget); }} onDragStart={event => startDrag(event, node.id)} onDragEnd={finishDrag} onDragOver={event => { if (!draggingId || !canDropNode(diagram, draggingId, node.id)) return; event.preventDefault(); event.stopPropagation(); event.dataTransfer.dropEffect = 'move'; setDropId(current => current === node.id ? current : node.id); }} onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropId(current => current === node.id ? undefined : current); }} onDrop={event => { event.preventDefault(); event.stopPropagation(); const fromId = draggingId; const toId = dropId && diagram.nodes.some(item => item.children.includes(fromId ?? '') && item.children.includes(dropId)) ? dropId : node.id; finishDrag(); dropNode(fromId, toId); }}><NodeLabel label={node.label} linked={linkedNodes.has(node.id)} /></button>)}
        </div>
      </div>
    </div>
    {expanded && feedback}
    {/* Keep the same panel and its resize handle inside the fullscreen focus boundary. */}
    {agentOpen && !mobile && <WritingResizer side="right" value={activeRail} min={limits.min} max={maxRail} fallback={limits.fallback}
      label={writing.rightWidth} onChange={setRail} onCommit={setRail} onCollapse={closeAgent}/>}
    <TreeAgent key={work.workId} open={agentOpen} onClose={closeAgent} mobile={mobile} locale={locale} profileId={profileId} workId={work.workId} snapshotId={work.snapshotId} tree={board} selected={selectedId} disabled={disabled || drawing}
      source={source} guidance={{disabled:prefs.disabled,custom:prefs.customEnabled ? prefs.custom : undefined}} sessionTheories={theories.current}
      candidates={choices.map(choice=>choice.detail ?? choice.label)} onTheory={startTheory}
      canUndo={!!past.current.length} canRedo={!!future.current.length}
      onTravel={direction=>{
        const before = editRevision.current;
        if (direction === 'undo') undo(); else redo();
        return before !== editRevision.current;
      }}
      onCandidate={choice=>{
        const item = candidates[choice-2];
        if (!item) return false;
        switchWork(item); return true;
      }}
      revision={editRevision} prompts={prompts.current} blank={blankNow} auto={autoReview} onAuto={setAutoReview} trigger={trigger} chat={work.chat}
      chatId={work.chatId ?? work.workId} chatUpdated={work.chatUpdated}
      onChat={(chat, chatId, chatUpdated = Date.now()) => {
        metadataDirty.current = true;
        setWork(previous => previous.workId === work.workId ? { ...previous, chat, chatId, chatUpdated } : previous);
      }}
      onLocate={locate} onApply={(next, alternative, generated) => {
        if (alternative) {
          const group = work.group ?? newId();
          const reading = (tree:Diagram,reason:string) => ({
            ...makeWork({...tree,analysis:{...info,reading:reason.slice(0,200),uncertain:true}},source),
            group,detailed:work.detailed,flipped:work.flipped,
          });
          const otherReadings = alternative.others.map(item=>reading(item.tree,item.reason));
          switchWork({ ...reading(next,alternative.reason),
            past:[currentStep()], chat:[...(alternative.chat ?? [{role:'user' as const,content:writing.applyVersion}]),
              {role:'assistant',content:alternative.reason,changes:alternative.changes}] }, otherReadings, false, true);
        } else {
          applyNodeEdit(next,generated ? next.root : selectedId);
          if (generated && next.analysis) { setSource(next.analysis.original);setSourceState('input'); }
          if (generated || next.analysis?.theory) fitToCard();
        }
      }}/>
    </div>
    <div className="tree-symbols" dir="ltr" role="group" aria-label={t.symbol.group} onBlur={event => {
      const next = event.relatedTarget;
      if (editingId && !event.currentTarget.contains(next) && !(next instanceof Element && next.matches('.tree-node-edit'))) finishEdit();
    }}>{treeSymbols.map(([name, glyph]) => <button key={name} type="button" dir="ltr" disabled={disabled} aria-label={t.symbol[name]} onPointerDown={event => event.preventDefault()} onClick={() => insertSymbol(glyph)}>{glyph}</button>)}</div>
    {sourceField}
    </div>
    {nodeMenu && menuNode && createPortal(<NodeMenu menu={nodeMenu} label={menuNode.label} onAction={runNodeAction} onClose={closeNodeMenu} items={Object.values(menuActions)}/>, expanded ? frameRef.current ?? document.body : document.body)}
    <label className="tree-field" htmlFor="tree-label">{t.label}<SingleLineField id="tree-label" dir="auto" ref={labelRef} value={draft} maxLength={maxLabel} disabled={disabled} onFocus={event => noteSymbolField(event.currentTarget)} onChange={event => changeLabel(event.target.value)} onBlur={event => { noteSymbolField(event.currentTarget); const toSymbols = event.relatedTarget instanceof Element && !!event.relatedTarget.closest('.tree-symbols'); if (!toSymbols) { labelUndo.current = undefined; setDraft(diagram.nodes.find(node => node.id === selectedId)?.label ?? draft); } }}/></label>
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
      <dl tabIndex={0} aria-labelledby="tree-shortcuts-title">{[...Object.values(actions).filter(action => !morph || !['5','6'].includes(action.key)), { key: '8', label: t.shortcuts }, { key: '9', label: t.undo }, { key: '0', label: t.redo }].map(item => <div key={item.key}><dt><kbd>{item.key}</kbd></dt><dd>{item.label}</dd></div>)}</dl>
    </dialog>, document.body)}
    {naming && createPortal(<dialog ref={nameDialog} className="offline-remove-dialog backup-export-dialog" aria-labelledby="tree-export-title" onCancel={event => { event.preventDefault(); if (formatsOpen) { setFormatsOpen(false); suffixRef.current?.focus({ preventScroll: true }); return; } closeName(); }} onClick={event => { if (isBackdropClick(event)) closeName(); }}>
      <form autoComplete="off" onSubmit={event => { event.preventDefault(); void confirmName(); }} onKeyDown={event => {
        if (formatsOpen && event.key === 'Tab') {
          setFormatsOpen(false);
          suffixRef.current?.focus({ preventScroll: true });
        }
      }} onClick={event => { if (event.target instanceof Element && event.target.closest('.tree-format-suffix, .tree-format-menu')) return; setFormatsOpen(false); }}>
        <h2 id="tree-export-title">{naming === 'save' ? t.save : t.export}</h2>
        <label className="backup-export-label" htmlFor="tree-export-name">{backupLabels[locale].fileName}</label>
        <div className="backup-export-field" dir="ltr"><SingleLineField id="tree-export-name" ref={nameField} dir="auto" maxLength={80} value={exportName} placeholder={fallback} data-default={!exportName.trim()} aria-describedby={[naming === 'export' && 'tree-export-extension', nameInvalid && 'tree-export-error'].filter(Boolean).join(' ') || undefined} aria-invalid={nameInvalid} onChange={event => { setExportName(event.target.value); setExportError(undefined); }}/>{naming === 'export' && <button ref={suffixRef} id="tree-export-extension" className="tree-format-suffix" type="button" dir="ltr" aria-haspopup="listbox" aria-expanded={formatsOpen} aria-controls="tree-format-menu" aria-label={`${t.format}: .${exportExtension[format]}`} onClick={event => { if (!formatsOpen && keyboardClick(event.nativeEvent)) openFormatAt(formatIndex); else setFormatsOpen(open => !open); }} onKeyDown={event => { if (event.key === 'Escape' && formatsOpen) { event.preventDefault(); setFormatsOpen(false); return; } const next = nextFormatOption(event.key, formatIndex); if (next >= 0) { event.preventDefault(); openFormatAt(next); } }}>.{exportExtension[format]}<span className="tree-format-chevron" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" focusable="false"><path d="m6 9 6 6 6-6"/></svg></span></button>}</div>
        {naming === 'export' && <div ref={formatMenu} id="tree-format-menu" className="tree-format-menu" data-open={formatsOpen} role="listbox" aria-label={t.format} aria-hidden={!formatsOpen} inert={!formatsOpen} onTransitionEnd={event => {
          if (!formatsOpen || event.target !== event.currentTarget || event.propertyName !== 'grid-template-rows') return;
          const option = document.activeElement;
          if (option && event.currentTarget.contains(option)) option.scrollIntoView({ block: 'nearest' });
        }}><div className="tree-format-menu-clip"><div className="tree-format-options">{exportFormats.map(([value, label], index) => <button key={value} type="button" role="option" tabIndex={-1} aria-selected={format === value} onClick={() => chooseFormat(value)} onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); setFormatsOpen(false); suffixRef.current?.focus({ preventScroll: true }); return; } const next = nextFormatOption(event.key, index); if (next >= 0) { event.preventDefault(); focusFormat(next); } }}><span className="setting-check" aria-hidden="true">{format === value && <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m3 8 3 3 7-8"/></svg>}</span>{label}</button>)}</div></div></div>}
        {exportError && <p className="error" id="tree-export-error" role="alert">{nameInvalid ? backupLabels[locale].invalidName : naming === 'save' ? historyCopy[locale].saveFailed : t.exportFailed}</p>}
        <div className="offline-remove-dialog-actions"><button className="button" ref={nameCancel} type="button" onClick={closeName}>{backupLabels[locale].cancel}</button><button className="primary" type="submit">{backupLabels[locale].save}</button></div>
      </form>
    </dialog>, document.body)}
  </section>;
}
