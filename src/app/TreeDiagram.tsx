import { isImeKey } from './ime';
import { isBracketTreeLink } from './pageHistory';
import { graphemePrefix } from '../shared/graphemes';
import { followMotionPreference } from './motion';
import { keyboardClick } from './cardInteraction';
import { SingleLineField } from './SingleLineField';
import { messages } from '../locales';
import { use, useCallback, useEffect, useEffectEvent, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type ClipboardEvent, type CSSProperties, type DragEvent, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import { useMessageKey } from './useMessageKey';
import { createPortal, flushSync } from 'react-dom';
import type { Locale } from '../shared/content';
import { findSavedTree, recordTree } from '../data/lookupHistory';
import { treeHistoryTerm, treeHistoryTitle } from '../shared/lookupHistory';
import { clearedSyntaxDraft, restoreTreeChats, readTreeArrows, readTreeStyle, readTreeDraft, readTreeWorks, saveTreeDraft, saveTreeSelection, recentTreeSteps, type DraftRecovery, type TreeDraftCursor, type TreeSourceState, type TreeStep as Step, type TreeWork } from '../data/treeDraft';
import { serviceWorkers } from '../data/workerLifecycle';
import { createTreeAnalysis } from '../data/treeAnalysis';
import { createTreeSession } from '../data/treeSession';
import { diagramSample } from '../shared/tree-validation';
import { closeModal, cycleModalFocus, isBackdropClick, showModal } from './modal';
import {
  addChild, addSibling, canDropNode, moveConstituent, movementTargets, reverseMovement, exampleSentence,
  labelAllowed, moveNode, removeNode, renameNode, reorderTo, reparentNode, proseFileName, treeExportFileName,
  treeFileName, treeSource, treeClipboardText,
} from '../shared/tree-edit';
import { bracketInput, drawBrackets, regroupBrackets, hasFixedTreeForm, treeInputHint, writtenWord } from '../shared/tree-notation';
import { initialTree } from './structure/initialTree';
import { savedTreeWork } from './structure/savedTreeWork';
import { type Analysis, validTreeText, blankTree, convertible, maxStructureLength, readTreeJson, selectedLanguage, editorForm, editorTheory, isClearedTree, maxLabel, maxTreeSourceLength, orderedDependencyNodes, treeForms, treeJson, treeView, treeViews, type TreeDiagram as Diagram, type TreeForm } from '../shared/tree-diagram';
import { labelLines, layoutTree, scriptParts, treeEdgeLabelPoint, treeEdgePath, treeArrowPath, treeFamily, type TreeLayout } from '../shared/tree-render';
import { treeLatex, treeLatexDocument, treeLatexPreamble, treeLatexSnippet } from '../shared/tree-latex';
import { latexFont } from '../shared/tree-latex-glyph';
import { exportExtension, exportFormats, saveTreeExport, type ExportFormat } from './tree-export';
import { SettingsPicker } from './SettingsPicker';
import { DisclosurePanel, useExitPresence } from './DisclosurePanel';
import { anchorMovements, movementIndexMark, supportsMovement } from '../shared/tree-movement';
import { displayMovements, editableMovements, writtenChains } from '../shared/theory-view';
import { generatePhrases, retainPhraseEdits } from '../shared/tree-phrases';
import { addedWordReadings, candidateChoices, readingContrast } from '../shared/tree-candidates';
import { syntaxReview } from '../shared/tree-confidence';
import type { ProjectedTree } from '../shared/tree';

import { exampleWord, morphologyView } from '../shared/morphology-view';
import type { resolveLanguage } from '../shared/tree-language';
import { theoryLabel, useTreePreferences } from './structure/preferences';
import { TreeResources } from './structure/TreeResources';
import { parserName } from './structure/TreeEngineChoice';
import { treeEngineMode, watchTreeEngine } from '../data/treeEnginePreference';
import type { TreeEngineIssue, TreeEngineResult } from '../data/treeEngines';
import { defaultTreeStyle, fitsTreeForm, initialDisplay, type TreeDisplay, type TreeStyle, type TreeTheory } from '../shared/tree-theory';
import { bracketContext, BracketHighlight, TreeStylePanel } from './structure/TreeStylePanel';
import type { ParseTrigger } from './structure/context';
import { AssistantTrigger, assistantRailLimits, drawerViewport } from './writing/AssistantTrigger';
import { WritingResizer } from './writing/WritingResizer';
import { downloadTextFile } from './downloadTextFile';
import { compactExportStem } from '../shared/exportName';
import './structure.css';

type Tools = typeof import('./structure/analysisTools');
let loadedTools: Tools | undefined;
let pendingTools: Promise<Tools> | undefined;
function loadTools() {
  return pendingTools ??= import('./structure/analysisTools').then(tools => loadedTools = tools, error => {
    pendingTools = undefined;
    throw error;
  });
}

function emptyLanguage(choice: string) {
  return { autoLanguage: choice === 'auto', language: choice === 'auto' ? 'en' : choice };
}

type WorkState = Pick<TreeWork, 'workId' | 'snapshotId' | 'chat' | 'chatId' | 'chatUpdated' | 'title' | 'group' | 'detailed' | 'flipped'>;
const workState = ({ workId, snapshotId, chat, chatId, chatUpdated, updated, title, group, detailed, flipped }: TreeWork): WorkState =>
  ({ workId, snapshotId, chat, chatId, chatUpdated: chatUpdated ?? (chat?.length ? updated : undefined), title, group, detailed, flipped });
const newId = () => crypto.randomUUID();
// Attribute only local parser results, never imports or restored drafts.
const parsedWith = new WeakMap<Analysis, TreeEngineResult>();
const restoredWithoutAnalysis = new WeakMap<Diagram, Pick<TreeWork, 'workId' | 'snapshotId' | 'diagram'>>();
function snapshotInput(diagram: Diagram) {
  const written = diagram.analysis?.mode === 'morphology' ? diagram.analysis.original : treeSource(diagram);
  return written.length <= maxTreeSourceLength ? written : '';
}
function restoredDiagram({diagram,generated}: Pick<TreeWork,'diagram'|'generated'>) {
  // Older projections can retain a parse without the generated flag.
  const analysis = diagram.analysis;
  const projected = diagram.basis && analysis?.theory?.mode === 'syntax' &&
    analysis.original && !(loadedTools?.writtenTreeInputHint ?? treeInputHint)(analysis.original);
  return generated || projected ? anchorMovements(diagram) : diagram;
}
const restoredNode = (diagram: Diagram, id?: string) =>
  diagram.nodes.find(node => node.id === id) ?? diagram.nodes.find(node => node.id === diagram.root)!;
const makeWork = (diagram: Diagram, source = diagram.analysis?.original ?? '', generated = false): TreeWork => ({
  workId: newId(), diagram, source, generated, form: editorForm(diagram),
  selected: diagram.root, sourceState: 'input',
});
const blankMorphology = (convention = 'standard'): Diagram => ({
  root: 'n1', nodes: [{ id: 'n1', label: 'X', children: [] }],
  analysis: { mode: 'morphology', ...emptyLanguage('auto'), original: '', convention },
});
const isBlankMorphology = (diagram: Diagram) => diagram.analysis?.mode === 'morphology' && !diagram.analysis.original
  && diagram.nodes.length === 1 && diagram.nodes[0].label === 'X' && !diagram.nodes[0].morph;
const hasOwnWork = (work: WorkState) => !!(work.title || work.group || work.chatId || work.chat?.length);
const clearedMorphology = (work: TreeWork) => !work.source.trim() && isBlankMorphology(work.diagram) && !hasOwnWork(work);

async function morphologyExample(cleared?: TreeWork): Promise<TreeWork> {
  try {
    const { analyzeEnglishWord } = await import('../shared/morphology-en');
    const [diagram] = analyzeEnglishWord(exampleWord,{ convention: cleared?.diagram.analysis?.convention ?? 'standard',language:'auto' });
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

async function writeTreeText(text: string, container: HTMLElement = document.body) {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
  // A modal makes the rest of the page inert, including a textarea appended to body.
  const previous = document.activeElement;
  const field = document.createElement('textarea');
  field.autocomplete = 'off';
  field.readOnly = true;
  field.value = text;
  field.style.position = 'fixed';
  container.appendChild(field);
  try {
    field.select();
    if (!document.execCommand('copy')) throw new Error('TREE_COPY');
  } finally {
    field.remove();
    if (previous instanceof HTMLElement) previous.focus({ preventScroll: true });
  }
}

function loadLatexFonts(body: string) {
  if (!document.fonts || !/\\LF(?:word|glyph|text)\{/.test(body) || document.fonts.check(latexFont, body)) return;
  // A partial offline cache can still use the device's own fonts.
  return document.fonts.load(latexFont, body).catch(() => undefined);
}

type LatexPart = 'document' | 'preamble' | 'body';

function CopyLatex({ locale, code }: { locale: Locale; code: (part: LatexPart) => string | Promise<string> }) {
  const t = labels[locale];
  const [result, setResult] = useState<LatexPart | 'failed'>();
  const request = useRef(0);
  useEffect(() => {
    if (!result || result === 'failed') return;
    const timer = setTimeout(() => setResult(undefined), 1800);
    return () => clearTimeout(timer);
  }, [result]);
  async function copy(button: HTMLButtonElement, part: LatexPart) {
    const id = ++request.current;
    try {
      const value = code(part);
      const text = typeof value === 'string' ? value : await value;
      const dialog = button.closest('dialog');
      if (id !== request.current || !dialog?.open || dialog.dataset.closing || !button.isConnected) return;
      await writeTreeText(text, dialog);
      if (id === request.current) setResult(part);
    } catch { if (id === request.current) setResult('failed'); }
  }
  return <>
    {result === 'failed' && <p className="error" role="alert">{t.copyFailed}</p>}
    {([['preamble', t.copyPreamble], ['body', t.copyLatex], ['document', t.copyFullLatex]] as const).map(([part, label]) => {
      return <button key={part} className="button tree-copy-latex" type="button" aria-label={label} onClick={event => void copy(event.currentTarget, part)}>
        <span role={result === part ? 'status' : undefined}>{result === part ? t.latexCopied : label}</span>
      </button>;
    })}
  </>;
}

function nextFormatOption(key: string, index: number) {
  switch (key) {
    case 'ArrowDown': return (index + 1) % exportFormats.length;
    case 'ArrowUp': return (index + exportFormats.length - 1) % exportFormats.length;
    case 'Home': return 0;
    case 'End': return exportFormats.length - 1;
    default: return -1;
  }
}

type VisibleItem = {
  id: string; name: string; occurrence: number; index: number;
  level: number; position: number; parent?: VisibleItem; children: VisibleItem[];
};

function treeNavigation(diagram: Diagram, layout: TreeLayout, parents: Map<string, Diagram['nodes'][number]>) {
  const names = new Map(layout.nodes.map(node => [node.id, labelLines(node.label).join(' ')]));
  const dependency = diagram.kind === 'dependency';
  const graph = new Map(diagram.nodes.map(node => [node.id, dependency ? { ...node, children: [] } : node]));
  // Dependency siblings follow the displayed word order, even after a reorder.
  if (dependency) for (const { id } of layout.nodes) {
    const parent = parents.get(id);
    if (parent) graph.get(parent.id)!.children.push(id);
  }
  const items = new Map<string, VisibleItem>();
  const order: VisibleItem[] = [];
  const counts = new Map<string, number>();
  const stack: { id: string; parent?: VisibleItem }[] = [{ id: diagram.root }];
  while (stack.length) {
    const { id, parent } = stack.pop()!;
    let visibleParent = parent;
    const name = names.get(id);
    // Hidden projections pass their children to the nearest visible ancestor.
    if (name !== undefined) {
      const occurrence = (counts.get(name) ?? 0) + 1;
      counts.set(name, occurrence);
      const item: VisibleItem = { id, name, occurrence, index: order.length, parent, children: [],
        level: (parent?.level ?? 0) + 1, position: (parent?.children.length ?? 0) + 1 };
      parent?.children.push(item);
      items.set(id, item);
      order.push(item);
      visibleParent = item;
    }
    const branch = graph.get(id)!.children;
    for (let i = branch.length - 1; i >= 0; i--) stack.push({ id: branch[i], parent: visibleParent });
  }
  function attributes(id: string) {
    const item = items.get(id)!;
    const total = counts.get(item.name)!;
    const relation = dependency && item.parent && graph.get(id)?.role;
    return {
      'aria-label': item.name,
      'aria-level': item.level,
      'aria-posinset': item.position,
      'aria-setsize': item.parent?.children.length ?? 1,
      'aria-expanded': item.children.length ? true : undefined,
      'aria-description': [item.parent?.name, relation, total > 1 && `${item.occurrence}/${total}`].filter(Boolean).join(' · ') || undefined,
    };
  }
  function destination(id: string, key: string) {
    const item = items.get(id)!;
    switch (key) {
      case 'ArrowLeft': return item.parent;
      case 'ArrowRight': return item.children[0];
      case 'ArrowUp': return order[item.index - 1];
      case 'ArrowDown': return order[item.index + 1];
      case 'Home': return order[0];
      case 'End': return order.at(-1);
      default: return null;
    }
  }
  return { attributes, destination };
}

function NodeLabel({ label, linked, script }: { label: string; linked: boolean; script:TreeLayout['nodes'][number]['script'] }) {
  const mark = linked ? movementIndexMark(label) : undefined;
  const render = (line:string, row:number) => scriptParts(line).map((part,i,parts) => {
    if (!part.script) return part.text;
    const index = row === 0 && i === parts.length - 1 && part.text === mark?.text;
    return <span key={i} className={index ? 'tree-script tree-movement-index' : 'tree-script'}>{part.text}</span>;
  });
  if (script) {
    const Tag = script.upper ? 'sup' : 'sub';
    const index = linked && !script.upper && /^[a-z]$/u.test(script.text);
    return <span>{render(script.base,0)}<Tag className={index ? 'tree-script tree-movement-index' : 'tree-script'}>{script.text}</Tag></span>;
  }
  return labelLines(label).map((line,i) => <span key={i}>{render(line,i)}</span>);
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

function KeyboardIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <rect x="2" y="5" width="20" height="14" rx="2.5"/>
    <path d="M6 8.5h.01M10 8.5h.01M14 8.5h.01M18 8.5h.01M6 12h.01M10 12h.01M14 12h.01M18 12h.01M8 15.5h8"/>
  </svg>;
}

function ClearIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M4 7h16"/><path d="M9.5 7V5.2A1.2 1.2 0 0 1 10.7 4h2.6a1.2 1.2 0 0 1 1.2 1.2V7"/>
    <path d="M6.3 7l.9 12a1.2 1.2 0 0 0 1.2 1.1h7.2a1.2 1.2 0 0 0 1.2-1.1l.9-12"/>
    <path d="M10.2 11v5.5M13.8 11v5.5"/>
  </svg>;
}

function acceptedName(value: string, fallback: string, kind: ExportKind) {
  const name = value.trim() || fallback;
  const filename = kind === 'export' ? name.replace(/\.(svg|png|webp|jpe?g|pdf|json|tex)$/i, '') : name;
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
    {items.filter(item => !item.hidden).map(item => <button key={item.key} aria-keyshortcuts={item.key} type="button" role={item.checked === undefined ? 'menuitem' : 'menuitemcheckbox'} aria-checked={item.checked} disabled={item.disabled} onMouseDown={event => event.preventDefault()} onClick={() => onAction(item)}>{item.label}</button>)}
  </div>;
}

export function TreeDiagram({ locale, profileId, online, installedGroups, initialQuery = '', disabled: profilePending = false, confirmLeave, prepareUpdate }: { locale: Locale; profileId: string; online: boolean; installedGroups: Set<string>; initialQuery?: string; disabled?: boolean; confirmLeave?: RefObject<(() => boolean) | null>; prepareUpdate?: RefObject<((signal: AbortSignal) => Promise<boolean>) | null> }) {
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
  const [parseTrigger,setParseTrigger] = useState<ParseTrigger>();
  const writing = messages('writing')[locale];
  const [agentRequested,setAgentOpen] = useState(false);
  const [agentReady,setAgentReady] = useState(false);
  const agentOpen = agentRequested && agentReady;
  const agentPanel = useRef<HTMLDialogElement>(null);
  const agentPresent = useExitPresence(agentOpen, agentPanel);
  const [TreeAgent, setTreeAgent] = useState<typeof import('./TreeAgent').TreeAgent>();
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
  const closeAgent = useCallback(() => {
    setParseTrigger(undefined);
    setTrigger(undefined);
    setAgentOpen(false);
    setAgentReady(false);
    requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('[aria-controls="structure-assistant"]')?.focus({ preventScroll: true }));
  }, []);
  const localeRef = useRef(locale);
  localeRef.current = locale;
  const sourceRef = useRef<HTMLTextAreaElement>(null);
  const candidateRef = useRef<HTMLButtonElement>(null);
  const [editingSource,setEditingSource] = useState(false);
  const [source, setSource] = useState(exampleSentence);
  // Keep the previous input until a JSON import succeeds.
  const beforeJson = useRef(new Map<string, Pick<Step, 'source' | 'sourceState'>>());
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
  const [engineIssue, setEngineIssue] = useState<TreeEngineIssue>();
  // A view switch can start parsing before commitForm. Read the requested
  // form's own preference without tying draft restoration to model changes.
  const analyzers = useMemo(() => createTreeSession(analysis,undefined,{
    mode: form => treeEngineMode(profileId, form), report: setEngineIssue,
  }), [analysis, profileId]);
  useEffect(() => { setEngineIssue(undefined); }, [analyzers]);
  const drawRequest = useRef<AbortController | undefined>(undefined);
  const [drawState, setDrawState] = useState<'idle' | 'analysis' | 'notation'>('idle');
  const drawing = drawState !== 'idle';
  const waitingForNotation = drawState === 'notation';
  useEffect(() => () => { drawRequest.current?.abort(); analyzers.dispose(); analysis.dispose(); }, [analysis, analyzers, profileId]);
  const past = useRef<Step[]>([]);
  const future = useRef<Step[]>([]);
  const histories = useRef(new Map<string,{ past: Step[]; future: Step[] }>());
  // Only this visit can undo a clear. Keep chats and snapshot bindings on the work itself.
  const clearSteps = useRef(new WeakMap<Step,string>());
  const labelUndo = useRef<string | undefined>(undefined);
  const [, bumpHistory] = useState(0);
  // Use the same coindex placement as restoredDiagram so a first save and
  // reload cannot make an untouched example look like a different board.
  const [diagram, setDiagram] = useState<Diagram>(() => anchorMovements(initialTree()));
  const [form, setForm] = useState<TreeForm>('constituency');
  // If a form needs a new analysis, keep the existing board until submission.
  const [inputTarget,setInputTarget] = useState<Diagram>();
  const requestedForm = useRef<TreeForm>('constituency');
  const commitForm = useCallback((stored: TreeForm) => {
    const value = treeView(stored);
    analyzers.dispose(value);
    requestedForm.current = value;
    setForm(value);
    setInputTarget(undefined);
  }, [analyzers]);
  const [selected, setSelected] = useState('n1');
  const [draft, setDraft] = useState('S');
  const [naming, setNaming] = useState<ExportKind>();
  const [fallback, setFallback] = useState('');
  const [exportName, setExportName] = useState('');
  const [exportError, setExportError] = useState<'invalidName' | 'nameConflict' | 'failed'>();
  const nameInvalid = exportError === 'invalidName' || exportError === 'nameConflict';
  const [notice, setNotice] = useMessageKey(t);
  const [problem, setProblem] = useMessageKey({
    connectionError: ui.connectionError, error: messages('writing')[locale].error, invalid: ui.invalid,
    modeError: ui.modeError, morphologyUnavailable: ui.morphologyUnavailable, parseFailed: t.parseFailed,
    moveIndexFull: t.moveIndexFull, chooseTrace: t.chooseTrace, tooBig: t.tooBig, copyFailed: t.copyFailed,
    formSourceNeeded: t.formSourceNeeded, invalidBrackets: t.invalidBrackets, invalidLeafLink: t.invalidLeafLink,
    jsonTooLarge: t.jsonTooLarge,
  });
  // Keep the dialog stable for focus and motion, and retain its chat after the first use.
  useEffect(() => {
    if (!agentRequested || TreeAgent) return;
    if (!navigator.onLine && !serviceWorkers()?.controller) {
      closeAgent();
      setProblem('connectionError');
      return;
    }
    let live = true;
    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || isImeKey(event) || document.querySelector('dialog:modal')) return;
      event.preventDefault();
      closeAgent();
    };
    document.addEventListener('keydown', escape);
    void import('./TreeAgent').then(module => {
      if (live) setTreeAgent(() => module.TreeAgent);
    }, () => {
      if (!live) return;
      closeAgent();
      setProblem('error');
    });
    return () => { live = false; document.removeEventListener('keydown', escape); };
  }, [agentRequested, TreeAgent, closeAgent]);
  const [draftReady, setDraftReady] = useState(false);
  const [readFailure, setReadFailure] = useState<'local' | 'history'>();
  const [readRetry, setReadRetry] = useState(0);
  const recovery = useRef<DraftRecovery | undefined>(undefined);
  const draftCursor = useRef<TreeDraftCursor>({});
  const savedSelection = useRef<string | undefined>(undefined);
  const disabled = profilePending || !draftReady;
  const [saveFailure, setSaveFailure] = useState<'failed' | 'conflict'>();
  const reopenDraft = useRef<(() => void) | undefined>(undefined);
  const draftSave = useRef<Promise<void> | undefined>(undefined);
  const [saveRequest, setSaveRequest] = useState(0);
  const [generated, setGenerated] = useState(true);
  const diagramRef = useRef(diagram);
  const labelRef = useRef<HTMLTextAreaElement>(null);
  const focusLabel = useRef(false);
  const symbolInput = useRef<HTMLTextAreaElement>(null);
  const symbolCaret = useRef({ start: 0, end: 0, value: '', node: '' });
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
  const canvasRef = useRef<HTMLDivElement>(null);
  const panX = useRef(0);
  const pendingScroll = useRef<number | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<
    | { mode: 'pending' | 'pan'; x: number; y: number; direct: boolean; pointerId: number }
    | { mode: 'pinch'; distance: number; scale: number; contentX: number; contentY: number; anchorX: number; offsetY: number }
    | null
  >(null);
  diagramRef.current = diagram;
  const selectedId = diagram.nodes.some(node => node.id === selected) ? selected : diagram.root;
  // Old steps can predate analysis metadata. Modern drafts restore without a model download.
  const legacySource = diagram.analysis?.original;
  const needsLegacy = useMemo(() => legacySource === undefined || treeInputHint(legacySource) === undefined, [legacySource]);
  const legacy = needsLegacy ? use(loadTools()) : undefined;
  const board = useMemo(() => legacy ? legacy.editableTree(diagram,source) : { ...diagram, analysis: diagram.analysis! },
    [diagram,source,legacy]);
  const info = board.analysis;
  const morph = info.mode === 'morphology';
  const showArrows = info.display?.arrows ?? initialDisplay.arrows;
  const lastArrows = useRef<boolean | undefined>(undefined);
  const pendingArrows = useRef<boolean | undefined>(undefined);
  const style = info.display?.style ?? defaultTreeStyle;
  const [lastStyle,setLastStyle] = useState<TreeStyle>();
  const pendingStyle = useRef<TreeStyle | undefined>(undefined);
  const inputStyle = lastStyle ?? style;
  function rememberDisplay(display?:TreeDisplay,resetStyle=false) {
    if (morph) return;
    const arrows = display?.arrows ?? initialDisplay.arrows;
    if (arrows !== showArrows) lastArrows.current = pendingArrows.current = arrows;
    const next = display?.style ?? defaultTreeStyle;
    // On a saved tree only the controls the user changed should replace their preferences.
    const changes = (Object.keys(defaultTreeStyle) as (keyof TreeStyle)[]).filter(key=>next[key]!==style[key]);
    if (!resetStyle && !changes.length) return;
    const remembered = resetStyle ? defaultTreeStyle : {
      ...inputStyle, ...Object.fromEntries(changes.map(key=>[key,next[key]])),
    };
    pendingStyle.current = remembered;
    setLastStyle(remembered);
  }
  const [styleOpen, setStyleOpen] = useState(false);
  const brackets = useMemo(()=>!morph && !largeJson && bracketInput(source),[morph,largeJson,source]);
  const submittedBrackets = sourceState === 'phrase' && source === info.original;
  const groupingSource = brackets && (submittedBrackets || sourceState === 'input') ? source : undefined;
  const liveRevision = useRef<number | undefined>(undefined);
  const {prefs,ready:theoryReady,failed:theoryFailure} = useTreePreferences(profileId,info.mode);
  const sessionTheory = theories.current.get(work.chatId ?? work.workId);
  const theoryTree = inputTarget ?? board;
  const activeForm = inputTarget?.form ?? form;
  const retryEngine = useCallback(() => {
    // Downloads can finish in the background while the user is drawing.
    if (drawRequest.current && !drawRequest.current.signal.aborted) return;
    analyzers.dispose();
    setEngineIssue(undefined);
  }, [analyzers]);
  const preferenceChanged = useEffectEvent((matches: (id: string, form: TreeForm) => boolean) => {
    if (matches(profileId, 'constituency')) setEngineIssue(undefined);
    if (morph || !matches(profileId, requestedForm.current)) return;
    drawRequest.current?.abort();
    requestedForm.current = activeForm;
    retryEngine();
  });
  useEffect(() => watchTreeEngine(matches => preferenceChanged(matches)), []);
  const activeTheory = useMemo(()=>editorTheory(theoryTree),[theoryTree]);
  const startTheory = () => openTheory(editRevision.current);
  const [theoryTools, setTheoryTools] = useState<Tools>();
  const TheoryPanel = theoryTools?.TheoryPanel;
  useEffect(() => {
    if (theoryVersion === undefined || theoryTools) return;
    let live = true;
    const cancel = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented && !isImeKey(event)) openTheory(undefined);
    };
    document.addEventListener('keydown', cancel);
    void loadTools().then(tools => {
      if (!live) return;
      if (theoryVersion === editRevision.current) setTheoryTools(tools);
      else openTheory(undefined);
    }, () => {
      if (!live) return;
      openTheory(undefined);
      setProblem('error');
    });
    return () => { live = false; document.removeEventListener('keydown', cancel); };
  }, [theoryVersion, theoryTools]);
  function newDisplay(display?: TreeDisplay) {
    const arrows = lastArrows.current ?? display?.arrows ?? showArrows;
    const inherited = lastStyle ?? info.display?.style;
    if (!display && !arrows && !inherited) return;
    return { ...(display ?? initialDisplay), arrows, ...(inherited && { style: inherited }) };
  }
  function projected(tree:Diagram,text:string,written:boolean,tools?:Tools) {
    if (!tree.analysis) return tree;
    if (written || !convertible(tree)) {
      // Carry the view switch across redraws without reinterpreting written trees.
      if (tree.analysis.mode !== 'syntax') return tree;
      const next = {...tree,analysis:{...tree.analysis,display:newDisplay()}};
      return written ? next : generatePhrases(next);
    }
    const targetForm = editorForm(tree);
    const settings = inputTarget?.analysis ?? info;
    const sameTree = !text.trim() || !settings.original || text.trim() === settings.original.trim();
    const theory = sessionTheory && fitsTreeForm(sessionTheory,info.mode,targetForm) ? sessionTheory
      : sameTree && settings.preference && fitsTreeForm(settings.preference,info.mode,targetForm) ? settings.preference : undefined;
    const display = tree.analysis.mode === 'syntax' ? newDisplay(settings.display) : settings.display;
    if (!theory && !display) return anchorMovements(tree);
    const target = {...tree,analysis:{...tree.analysis,display}};
    if (!theory) return generatePhrases(target);
    if (!tools) throw Error('TREE_MODE');
    try { return generatePhrases(tools.convertTheory(target,theory,theory !== sessionTheory)); }
    catch { return generatePhrases({...target,analysis:{...target.analysis,uncertain:true}}); }
  }
  const linkedNodes = useMemo(() => new Set([...displayMovements(diagram, generated), ...(!generated ? writtenChains(diagram) : [])]
    .flatMap(pair => [pair.antecedent, pair.trace])), [diagram, generated]);
  // A hand-edited chain can lose c-command or retain a stale copy.
  // Keep undoing the edit available even when no arrow is licensed.
  const editableLinks = useMemo(() => new Set(editableMovements(diagram)
    .flatMap(p=>[p.antecedent,p.trace])),[diagram]);
  const latexOptions = { detailed: work.detailed, flipped: work.flipped, generated };
  const layout = useMemo(() => {
    const view = layoutTree(morphologyView(diagram,!!work.detailed), undefined, { generated });
    if (morph && work.flipped) {
      for (const node of view.nodes) node.y = view.height - node.y - node.height;
      for (const edge of view.edges) {
        edge.y1 = view.height - edge.y1;
        edge.y2 = view.height - edge.y2;
        if (edge.labelPoint) edge.labelPoint.y = view.height - edge.labelPoint.y;
      }
    }
    return view;
  }, [diagram,morph,generated,work.detailed,work.flipped]);
  const fitScale = frame.width > 0 && frame.height > 0 ? Math.min(1, frame.width / Math.max(1, layout.width), frame.height / Math.max(1, layout.height)) : 1;
  const minScale = Math.min(0.1, fitScale);
  const scale = zoom ?? fitScale;
  const contentWidth = layout.width * scale;
  const contentHeight = layout.height * scale;
  // Clamp wide boards and center narrow ones.
  const clampPan = (value: number, size: number, visible: number) => visible > 0 ? Math.max(Math.min(0, visible - size), Math.min(0, value)) : 0;
  const baseX = frame.width > 0 ? Math.max(0, (frame.width - contentWidth) / 2) : 0;
  const baseY = frame.height > 0 ? Math.max(0, (frame.height - contentHeight) / 2) : 0;
  const sideways = frame.width > 0 && contentWidth > frame.width + 0.5;
  const zoomLabel = frame.measured ? `${Math.round(scale * 100)}%` : '';
  const limit = (value: number, minimum: number) => Math.min(4, Math.max(minimum, Number(value.toFixed(3))));
  const viewport = { scale, minScale, frame, baseX, baseY, contentWidth, width: layout.width, height: layout.height, sideways };
  const view = useRef(viewport);
  view.current = viewport;
  // Panning moves the entire drawing without rendering the nodes or changing layout.
  // Keep the clamped position synchronous for a pinch or wheel zoom in the same frame.
  const panTo = (value: number) => {
    const { contentWidth, frame } = view.current;
    const x = clampPan(value, contentWidth, frame.width);
    panX.current = x;
    const canvas = canvasRef.current;
    if (canvas) canvas.style.transform = x ? `translateX(${x}px)` : '';
  };
  useLayoutEffect(() => { panTo(panX.current); }, [contentWidth, frame.width, expanded]);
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
    panX.current = clampPan(x - baseX - contentX * value, width, state.frame.width);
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
    const contentX = (x - state.baseX - panX.current) / state.scale;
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
    panTo(0);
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
      zoomMotion.current = followMotionPreference(canvas.animate({ opacity: [.6, 1] }, { duration: 140, easing: 'ease' }));
      return;
    }
    zoomMotion.current = followMotionPreference(canvas.animate([
      { translate: `${from.x - to.x}px ${from.y - to.y}px`, scale: String(from.width / to.width) },
      { translate: '0px 0px', scale: '1' },
    ], { duration: 180, easing: 'cubic-bezier(.23,1,.32,1)' }));
  };
  useLayoutEffect(() => {
    zoomMotion.current?.cancel();
    const canvas = boardRef.current;
    if (!canvas || disabled || !document.documentElement.hasAttribute('data-pointer-input')
        || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const reveal = canvas.animate({ opacity: [.35, 1] }, { duration: 160, easing: 'cubic-bezier(.23,1,.32,1)' });
    followMotionPreference(reveal);
    return () => reveal.cancel();
  }, [work.workId, form, expanded, disabled]);
  const setFullscreen = useCallback((value: boolean) => {
    fullscreenButton.current?.focus({ preventScroll: true });
    setExpanded(value);
    panX.current = 0;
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
    if (!expanded || agentRequested) return;
    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented && !isImeKey(event)) setFullscreen(false);
    };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [expanded, agentRequested, setFullscreen]);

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
        contentX: (anchorX - rect.left - state.frame.left - state.baseX - panX.current) / state.scale,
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
      if (dy) {
        const top = element.scrollTop - dy;
        element.scrollTop = top;
        // Hand vertical swipes back to the page at the edge.
        if (!expanded && Math.abs(dx) < Math.abs(dy) / 4 && (top < 0 || top > element.scrollHeight - element.clientHeight)) window.scrollBy(0, top - element.scrollTop);
      }
      if (dx) panTo(panX.current + dx);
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
      panTo(panX.current - event.deltaX);
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, []);
  const onBoardKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    zoomMotion.current?.cancel();
    if (event.target !== event.currentTarget || event.metaKey || event.ctrlKey || event.altKey) return;
    const element = scrollRef.current;
    if (event.key === '+' || event.key === '=') { event.preventDefault(); zoomAtCentre(1.25); }
    else if (event.key === '-' || event.key === '_') { event.preventDefault(); zoomAtCentre(1 / 1.25); }
    else if (event.key.startsWith('Arrow')) {
      const step = event.shiftKey ? 120 : 40;
      const dx = event.key === 'ArrowLeft' ? step : event.key === 'ArrowRight' ? -step : 0;
      const dy = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0;
      if (!dx && !dy) return;
      event.preventDefault();
      if (dy && element) element.scrollTop += dy;
      if (dx) panTo(panX.current + dx);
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
  const navigation = useMemo(() => treeNavigation(diagram, layout, parents), [diagram, layout, parents]);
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
    if (!field || CSS.supports('field-sizing','content')) return;
    field.style.height = '0px';
    field.style.height = `${field.scrollHeight}px`;
  }, [source, largeJson, frame.width, morph]);
  useEffect(() => {
    if (profilePending) return;
    const query = initialQuery.trim();
    const revision = editRevision.current;
    const restore = new AbortController();
    let live = true;
    let readingHistory = false;
    let original: DraftRecovery | undefined;
    const cursor: TreeDraftCursor = {};
    let look: TreeStyle | undefined;
    const load = async () => {
      const [prior, checkpoints, arrows, remembered] = await Promise.all([
        readTreeDraft(profileId, row => { original = row; }, cursor), readTreeWorks(profileId), readTreeArrows(profileId), readTreeStyle(profileId),
      ]);
      if (!live || revision !== editRevision.current) return;
      lastArrows.current = arrows ?? prior?.diagram.analysis?.display?.arrows;
      pendingArrows.current = undefined;
      look = remembered ?? prior?.diagram.analysis?.display?.style;
      pendingStyle.current = undefined;
      const previous = prior && { ...prior, workId: prior.workId ?? newId() };
      const others = checkpoints.filter(item => item.workId !== previous?.workId);
      await restoreTreeChats(profileId, previous ? [previous, ...others] : others)
        .catch(() => { if (live) setNotice('partialRestore'); });
      readingHistory = !!query;
      const saved = query ? await findSavedTree(profileId, query) : undefined;
      if (!live || revision !== editRevision.current) return;
      let fromLink: TreeWork | undefined;
      if (!query && isBracketTreeLink(location.search)) {
        try {
          const text = decodeURIComponent(location.search.slice(1));
          const merge = look?.phrases ?? true;
          const grouped = regroupBrackets(text,merge);
          const linked = grouped ?? (bracketInput(text) ? drawBrackets(text,merge)
            : (await loadTools()).drawTree(text,'constituency',undefined,merge));
          const input = await analysis.editableTree(linked,text,restore.signal);
          input.analysis.display = {...initialDisplay,arrows:lastArrows.current ?? false,
            ...(look || grouped ? {style:look ?? {...defaultTreeStyle,phrases:true}} : {})};
          fromLink = {...makeWork(input,text),sourceState:'phrase'};
        } catch { if (live) setProblem('parseFailed'); }
        if (!live || revision !== editRevision.current) return;
      }
      if ((query || fromLink) && previous) {
        others.unshift(previous);
        pending.current.set(previous.workId,previous);
      }
      setWorks(others);
      if (fromLink) return fromLink;
      if (!query) return previous && clearedMorphology(previous) ? morphologyExample(previous) : previous;
      const diagram = saved?.diagram;
      if (!diagram) return;
      const match = savedTreeWork(others, saved.id, saved.term, diagram);
      if (match) {
        // Reopening after a clear has no prior active draft to checkpoint. Retire
        // the matched checkpoint in the same transaction as the first new edit.
        pending.current.set(match.workId,match);
        setWorks(others.filter(item => item.workId !== match.workId));
        return match;
      }
      const source = snapshotInput(diagram);
      const phrase = diagram.kind !== 'dependency' && (!diagram.form || diagram.form === 'constituency');
      const sourceState: TreeSourceState = phrase ? 'phrase' : 'input';
      return { diagram, source, sourceState, snapshotId: saved.id, form: diagram.form ?? 'constituency', generated: false, workId: newId(), title: saved.term, selected: diagram.root } as TreeWork;
    };
    load().then(async saved => {
      const tools = saved && treeInputHint(saved.source) === undefined ? await loadTools() : undefined;
      const legacyBoard = saved && !saved.diagram.analysis && (saved.snapshotId ||
        !saved.generated && saved.past?.length && editableMovements(saved.diagram).length);
      // A pending input belongs to the next draw, not to the restored board.
      const board = saved && await analysis.editableTree(saved.diagram,
        legacyBoard && (saved.sourceState ?? 'input') === 'input' ? snapshotInput(saved.diagram) : saved.source, restore.signal);
      if (!live || revision !== editRevision.current) return;
      recovery.current = original;
      draftCursor.current = cursor;
      setLastStyle(look);
      if (original) setNotice('partialRestore');
      if (!saved || !board) {
        if (lastArrows.current || look) {
          const display = {...initialDisplay,arrows:lastArrows.current ?? false,...(look && {style:look})};
          setDiagram(current => generatePhrases({...current,analysis:{...current.analysis!,display}}));
        }
        return;
      }
      const diagram = restoredDiagram({diagram:board,generated:saved.generated});
      if (legacyBoard && diagram === board) {
        restoredWithoutAnalysis.set(diagram, { diagram: saved.diagram, workId: saved.workId, snapshotId: saved.snapshotId });
      }
      setWork(workState(saved));
      setDiagram(diagram);
      setSource(saved.source);
      setGenerated(saved.generated);
      const phraseForm = saved.form === 'dependency' ? 'constituency' : saved.form;
      const restoredForm = editorForm(diagram,phraseForm);
      // Older manual drafts kept the board and input separately. A type change uses the visible phrase.
      const legacyPhrase = !saved.sourceState && !saved.generated && restoredForm === 'constituency'
        && (tools?.writtenTreeInputHint ?? treeInputHint)(saved.source) === true && !hasFixedTreeForm(saved.source);
      setSourceState(saved.sourceState ?? (legacyPhrase ? 'edited-phrase' : 'input'));
      commitForm(restoredForm);
      past.current = saved.past ?? [];
      future.current = saved.future ?? [];
      labelUndo.current = undefined;
      bumpHistory(value => value + 1);
      const selected = restoredNode(diagram, saved.selected);
      setSelected(selected.id);
      setDraft(selected.label);
      setProblem('');
    }).then(() => { if (live) setDraftReady(true); })
      .catch(() => { if (live) setReadFailure(readingHistory ? 'history' : 'local'); });
    return () => { live = false; restore.abort(); };
  }, [profileId, initialQuery, commitForm, profilePending, readRetry, analysis]);
  useLayoutEffect(() => {
    if (draftReady || readFailure) delete document.documentElement.dataset.treeRestorePending;
  }, [draftReady, readFailure]);

  // Keep edits recoverable until IndexedDB commits.
  useLayoutEffect(() => {
    savedSelection.current = selectedId;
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
    const arrows = pendingArrows.current;
    const appearance = pendingStyle.current;
    draftSave.current = saveTreeDraft(profileId, currentWork(), checkpoints, original, arrows, appearance, draftCursor.current);
    void draftSave.current.then(() => {
      if (pendingArrows.current === arrows) pendingArrows.current = undefined;
      if (pendingStyle.current === appearance) pendingStyle.current = undefined;
      if (recovery.current === original) recovery.current = undefined;
      for (const item of checkpoints) if (pending.current.get(item.workId) === item) pending.current.delete(item.workId);
      if (live) { clearGuard(); setSaveFailure(undefined); }
    }, error => {
      if (!live) return;
      const conflict = error instanceof Error && error.message === 'TREE_DRAFT_CHANGED';
      if (conflict) reopenDraft.current = () => {
        if (!live || !canLeave()) return;
        clearGuard();
        // A named snapshot or shared link is not the active local draft.
        location.assign(location.pathname);
      };
      setSaveFailure(conflict ? 'conflict' : 'failed');
    });
    return () => { live = false; clearGuard(); };
  }, [profileId, board, work, source, sourceState, form, generated, disabled, confirmLeave, saveRequest]);
  useLayoutEffect(() => {
    if (disabled || savedSelection.current === selectedId || recovery.current) return;
    savedSelection.current = selectedId;
    // Focus alone must never replace draft contents or release an unsaved edit's guard.
    void saveTreeSelection(profileId, draftCursor.current, work.workId, selectedId).catch(() => {});
  }, [profileId, work.workId, selectedId, disabled]);
  useImperativeHandle(prepareUpdate, () => async signal => {
    // A new edit can supersede the pending transaction while it commits.
    let saving;
    do {
      saving = draftSave.current;
      await saving;
    } while (!signal.aborted && saving !== draftSave.current);
    return !signal.aborted && !confirmLeave?.current;
  });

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
    if (parseTrigger) setParseTrigger(undefined);
    if (drawRequest.current) {
      drawRequest.current.abort();
      drawRequest.current = undefined;
      setDrawState('idle');
    }
    if (!keepRequestedForm) { requestedForm.current = form; setInputTarget(undefined); }
  };
  function pasteStructure(event: ClipboardEvent<HTMLTextAreaElement>) {
    const text = event.clipboardData.getData('text/plain');
    if (text.length <= maxTreeSourceLength || !text.trimStart().startsWith('{')) return;
    event.preventDefault();
    if (text.length > maxStructureLength) { setProblem('invalid'); return; }
    edited(true);
    setLargeJson(text);
  }
  const editSource = (value: string) => {
    // A submitted bracket diagram is already valid. The next keystroke is
    // a new draft, even when its predecessor still needs a language lookup.
    if (!waitingForNotation) edited(true);
    liveRevision.current = editRevision.current;
    if (value.length > maxTreeSourceLength) { setLargeJson(value); return; }
    if (!value.trimStart().startsWith('{')) beforeJson.current.delete(work.workId);
    else if (!source.trimStart().startsWith('{')) beforeJson.current.set(work.workId, {source, sourceState});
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
  const restoreStep = (step: Step, history = true) => {
    const active = document.activeElement;
    if (active?.matches('.tree-node') && scrollRef.current?.contains(active)) returnToNode.current = true;
    edited();
    if (history) {
      rememberDisplay(step.diagram.analysis?.display);
      setWork(current => current.group === step.group ? current : { ...current, group: step.group });
    }
    const restored = restoredDiagram(step);
    const node = restoredNode(restored, step.selected);
    setDiagram(restored);
    setGenerated(step.generated);
    commitForm(editorForm(restored,step.form));
    setSelected(node.id);
    setLargeJson(undefined);
    setSource(step.source);
    setSourceState(step.sourceState);
    setDraft(node.label);
    setEditingId(undefined);
    setNotice('');
    setProblem('');
    labelUndo.current = undefined;
    markHistory();
  };
  const clearStep = () => {
    const step = currentStep();
    clearSteps.current.set(step,work.workId);
    return step;
  };
  const changeClearedWork = (id: string) => {
    const next = works.find(item => item.workId === id);
    const old = hasOwnWork(work) || work.snapshotId ? currentWork() : undefined;
    if (old) checkpoint(old);
    // The save transaction removes the active work's checkpoint even when leaving a bare board.
    else if (next) checkpoint(next);
    if (old || next) setWorks([...(old ? [old] : []), ...works.filter(item => item.workId !== id && item.workId !== work.workId)]);
    histories.current.delete(work.workId);
    histories.current.delete(id);
    setWork(next ? workState(next) : { workId: id, detailed: work.detailed, flipped: work.flipped });
    setTrigger(undefined);
  };
  const travel = (from: Step[], to: Step[]) => {
    const step = from.at(-1);
    if (!step) return;
    const target = clearSteps.current.get(step);
    if (target) changeClearedWork(target);
    from.pop();
    to.push(target ? clearStep() : currentStep());
    restoreStep(step);
  };
  const undo = () => travel(past.current,future.current);
  const redo = () => travel(future.current,past.current);
  const blankNow = morph ? !source.trim() && isBlankMorphology(diagram) : isClearedTree(diagram, source, form);
  const clearTree = () => {
    if (blankNow) return;
    const settings=inputTarget?.analysis ?? info;
    const empty = {...settings,...emptyLanguage(selectedLanguage(settings)),original:'',reading:undefined,context:undefined,pos:undefined,uncertain:undefined};
    const blank = morph ? {...blankMorphology(info.convention),analysis:empty} : { ...blankTree(activeForm), analysis: { ...empty, display:newDisplay(settings.display) } };
    future.current = [];
    changeClearedWork(newId());
    pushHistory(clearStep());
    edited();
    if (inputTarget) commitForm(activeForm);
    setDiagram(blank);
    beforeJson.current.delete(work.workId);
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
  const applyDisplay = (display: TreeDisplay, resetStyle=false) => {
    rememberDisplay(display,resetStyle);
    pushHistory();
    edited();
    const updated = { ...board, analysis: { ...info, display } };
    const look = display.style ?? defaultTreeStyle;
    const regroup = (generated || board.phraseSource) && (style.triangles !== look.triangles || style.phrases !== look.phrases);
    // Only resegment a submitted, unedited bracket tree. A pending input
    // belongs to the next draw and must never overwrite edits on the canvas.
    const regrouped = !regroup && submittedBrackets && style.phrases !== look.phrases
      ? regroupBrackets(source,look.phrases) : undefined;
    const next = regroup ? generatePhrases(updated) : regrouped
      ? {...updated,root:regrouped.root,nodes:regrouped.nodes} : updated;
    if (next.nodes !== diagram.nodes) {
      const node = restoredNode(next, selectedId);
      setSelected(node.id);
      setDraft(node.label);
      fitToCard();
    }
    const origin = diagram.analysis && parsedWith.get(diagram.analysis);
    if (origin && next.analysis) parsedWith.set(next.analysis, origin);
    setDiagram(next);
  };
  const applyNodeEdit = (next: Diagram, id: string, {projection=false,keepTarget=false,manual=true}={}) => {
    if (next === diagram) return;
    pushHistory();
    edited(keepTarget);
    const nextForm = editorForm(next,form);
    if (nextForm !== form) commitForm(nextForm);
    setDiagram(projection ? next : retainPhraseEdits(diagram,next));
    if (manual || !generated) markManualEdit();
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
  const canMove = !morph && form !== 'ccg' && diagram.nodes.length > 1;
  const movementAvailable = canMove && !disabled;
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
    } catch (error) { setProblem(error instanceof Error && error.message === 'TREE_MOVE_INDEX' ? 'moveIndexFull' : 'tooBig'); }
  };
  const nodeAtPointer = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-tree-node]');
    return target && scrollRef.current?.contains(target) ? target.dataset.treeNode : undefined;
  };
  const clearMove = (id: string) => {
    try {
      const previous = past.current.at(-1);
      const step = !generated && previous?.form === form && previous.group === work.group
        ? { previous: previous.diagram, analysisAdded: restoredWithoutAnalysis.has(diagram) } : undefined;
      const result = reverseMovement(diagram, id, legacy?.isWrittenTreeInput ?? (text => treeInputHint(text) === true), step);
      if (result.selected !== id && scrollRef.current?.contains(document.activeElement)) returnToNode.current = true;
      applyNodeEdit(result.diagram, result.selected);
    } catch (error) { setProblem(error instanceof Error && error.message === 'TREE_CHOOSE_TRACE' ? 'chooseTrace' : 'tooBig'); }
  };
  const createChild = (id: string) => { try { grow(addChild(diagram, id)); } catch { setProblem('tooBig'); } };
  const createSibling = (id: string) => { try { grow(addSibling(diagram, id)); } catch { setProblem('tooBig'); } };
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
    catch { setProblem('tooBig'); }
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
    try {
      await writeTreeText(treeClipboardText(diagram,generated));
      setNotice('');
      setProblem('');
    } catch { setProblem('copyFailed'); setNotice(''); }
  };
  const workSteps = (steps: Step[]) => {
    // Never replay another board's edits under this board's identity after a reload.
    let first = steps.length;
    while (first && !clearSteps.current.has(steps[first - 1])) first--;
    return recentTreeSteps(steps.slice(first));
  };
  const currentWork = (): TreeWork => {
    // Typing alone must not change the stored board used to verify a legacy snapshot or move.
    const raw = restoredWithoutAnalysis.get(diagram);
    const unchanged = raw && raw.workId === work.workId && raw.snapshotId === work.snapshotId;
    return {
      ...work, ...currentStep(), diagram: unchanged ? raw.diagram : board, updated: Date.now(),
      past: workSteps(past.current), future: workSteps(future.current),
    };
  };
  const checkpoint = (item: TreeWork) => pending.current.set(item.workId,item);
  const addAlternatives = (alternatives: TreeWork[]) => {
    if (!alternatives.length) return;
    alternatives.forEach(checkpoint);
    setWorks(previous=>[...alternatives,...previous]);
  };
  const switchWork = (next: TreeWork, alternatives: TreeWork[] = [], restoreInput?: 'original' | 'beforeJson', fork = false) => {
    const old = currentWork();
    if (fork) old.group = next.group;
    if (restoreInput === 'beforeJson') {
      Object.assign(old, beforeJson.current.get(work.workId) ?? {source: info.original});
      beforeJson.current.delete(work.workId);
    } else if (restoreInput === 'original' && info.original) old.source = info.original;
    checkpoint(old);
    alternatives.forEach(checkpoint);
    setWorks([ ...alternatives, old, ...works.filter(item => item.workId !== next.workId && item.workId !== work.workId) ]);
    histories.current.set(work.workId,{ past: past.current, future: future.current });
    const history = histories.current.get(next.workId);
    past.current = history?.past ?? next.past ?? [];
    future.current = history?.future ?? next.future ?? [];
    setWork(workState(next));
    restoreStep({ ...next, sourceState: next.sourceState ?? 'input', selected: next.selected ?? next.diagram.root }, false);
    setMoveOpen(false); setNodeMenu(undefined); setTrigger(undefined); setParseTrigger(undefined); fitToCard();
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
      setDrawState('idle');
    };
    return { signal, current, finish };
  };
  const selectAnalysis = (mode: Analysis['mode']) => {
    const saved = works.find(item => (item.diagram.analysis?.mode ?? 'syntax') === mode);
    // A clear stays undoable until the editor is reopened.
    if (saved && (histories.current.has(saved.workId) || !clearedMorphology(saved) && !isClearedTree(saved.diagram,saved.source,saved.form))) return switchWork(saved);
    const syntaxExample = () => makeWork(generatePhrases(projected(initialTree(),exampleSentence,true)),exampleSentence,true);
    if (mode === 'syntax' && !saved) return switchWork(syntaxExample());
    const { current, finish } = beginDraw();
    setDrawState('analysis');
    const restore = mode === 'syntax' && saved ? clearedSyntaxDraft(profileId,saved).then(empty => empty
      ? { ...syntaxExample(), workId:saved.workId, chatId:saved.chatId, detailed:saved.detailed, flipped:saved.flipped }
      : saved, () => saved) : morphologyExample(saved);
    void restore.then(next => { if (current()) switchWork(next); }).finally(finish);
  };
  const generateMorphology = async (tools:Tools, text:string, signal:AbortSignal, fallback:(resolved:ReturnType<typeof resolveLanguage>)=>Promise<void>) => {
    try {
      const options = { convention: info.convention, pos: info.pos, context: info.context };
      const language = selectedLanguage(info);
      const written = writtenWord(text);
      let trees:Diagram[];
      if (written) {
        trees = await tools.analyzeWrittenWord(text,{...options,language});
        signal.throwIfAborted();
      } else {
        const plan = await analyzers.morphology(language,text,options);
        signal.throwIfAborted();
        if (!plan.run) return fallback(plan.resolved);
        trees = await plan.run(signal);
        signal.throwIfAborted();
      }
      const results = trees.map(tree=>projected(tree,text,/^[[(]/.test(text.trim()),tools));
      const group = results.length > 1 ? newId() : undefined;
      const incoming = results.map(tree => ({ ...makeWork(tree,text,true), group, detailed: work.detailed, flipped: work.flipped }));
      const [next,...alternatives] = incoming;
      const existing = work.group ? works.filter(item => item.group === work.group) : [];
      // A different convention or hint can change the available readings.
      const matchingOptions = existing.every(({diagram:{analysis}}) => analysis?.convention === options.convention
        && analysis?.pos === options.pos && analysis?.context === options.context && selectedLanguage(analysis) === language
        && analysis.language === next.diagram.analysis?.language);
      const sameInput = !/^[[(]/.test(text.trim()) && info.original && info.original === next.diagram.analysis?.original && matchingOptions;
      const additions = sameInput && work.group && addedWordReadings([{diagram:board},...existing],incoming);
      const example = generated && info.original === exampleWord;
      if (additions) {
        const extra = additions.map(item=>({...item,group:work.group}));
        extra.forEach(checkpoint);
        setWorks(previous=>[...previous,...extra]);
        setSaveRequest(value=>value+1);
        edited();
      } else if (sameInput && existing.length === alternatives.length) {
        // Submitting the same ambiguous word keeps the chosen, possibly edited, reading.
        if (existing.length) edited();
        else if (JSON.stringify(next.diagram) !== JSON.stringify(board)) {
          applyNodeEdit(next.diagram,next.diagram.root);
          setGenerated(true);
        } else edited();
      } else if (hasOwnWork(work) || (!example && !isBlankMorphology(diagram))) switchWork(next,alternatives,'original');
      else {
        pushHistory(example ? { ...currentStep(), source: exampleWord } : currentStep());
        edited();
        setWork({ ...workState(next), workId: work.workId });
        addAlternatives(alternatives);
        setGenerated(true); setDiagram(next.diagram); setSelected(next.diagram.root);
        setDraft(next.diagram.nodes[0].label); setProblem(''); setNotice(''); fitToCard();
      }
      if (autoReview && !written) { setAgentOpen(true); setTrigger(editRevision.current); }
    } catch (error) {
      if (!signal.aborted) setProblem(error instanceof Error && error.message==='MORPH_DATA' ? 'morphologyUnavailable' : 'invalid');
    }
  };
  const draw = (text = source, nextForm = requestedForm.current, action:'submit'|'switch'|'preview'|'reparse' = 'preview') => {
    if (action==='submit') setEditingSource(false);
    if (action==='submit' && parseTrigger?.version===editRevision.current) { setAgentOpen(true); return; }
    if (parseTrigger) setParseTrigger(undefined);
    if (text.length > maxTreeSourceLength && !text.trimStart().startsWith('{')) { setProblem('invalid'); return; }
    const { signal, current, finish } = beginDraw();
    const switchingForm = action==='switch';
    const language = selectedLanguage(theoryTree.analysis!);
    const fallback = async (resolved:ReturnType<typeof resolveLanguage>) => {
      if (!current()) return;
      if (switchingForm) {
        const {parseTarget,projectCurrentSyntax} = await loadTools();
        if (!current()) return;
        const target=parseTarget(theoryTree,{...resolved,version:editRevision.current},nextForm);
        const next=generated && sourceState==='input' && text.trim()===info.original.trim()
          ? projectCurrentSyntax(board,target,sessionTheory) : undefined;
        if (next) {
          applyNodeEdit(generatePhrases(next),next.root,{projection:true,manual:false});
          fitToCard();
          return;
        }
        setInputTarget(target);
        setProblem(''); setNotice('');
        return;
      }
      requestedForm.current = activeForm;
      if (action!=='submit') { setProblem('modeError'); return; }
      if (!text.trim() || !/\p{L}/u.test(text)) { setProblem('invalid'); return; }
      // Never queue an offline submission behind a pending module download.
      if (!TreeAgent && !navigator.onLine) { setProblem('connectionError'); return; }
      setProblem(''); setNotice('');
      setParseTrigger({...resolved,version:editRevision.current});
      setAgentOpen(true);
    };
    const apply = ({diagram:next,readings,basis,uncertainCore,parser,preferredParser}: ProjectedTree,
      resolved:ReturnType<typeof resolveLanguage>, written:boolean, tools?:Tools) => {
      if (!current()) return;
      if (switchingForm && written && next.form !== nextForm) {
        requestedForm.current = form;
        setProblem('formSourceNeeded');
        setNotice('');
        return;
      }
      // Bracket copies omit the AUTO header. Preserve the active derivation
      // on a round trip without treating arbitrary multiline labels as CCG.
      const copiedCcg = written && !switchingForm && form === 'ccg' && next.form === 'constituency'
        && text.trim() === treeClipboardText(diagram, generated);
      if (copiedCcg) next = { ...next, form: 'ccg' };
      const plainPhrase = written && !copiedCcg && !hasFixedTreeForm(text);
      const appliedForm = next.form ?? nextForm;
      const state = plainPhrase && appliedForm === 'constituency' ? 'phrase' : 'input';
      const generatedTree = !written || (plainPhrase && appliedForm !== 'constituency');
      const original = switchingForm && written && info.original ? info.original : text;
      const metadata:Analysis = {mode:'syntax',original,convention:info.convention,...resolved,
        ...(uncertainCore && {uncertain:true})};
      const drawn = projected({ ...next, analysis: metadata, ...(basis && {basis:{...basis,analysis:metadata}}) },text,written,tools);
      const result = parser && { preferred: preferredParser ?? parser, actual: parser };
      if (result && drawn.analysis) parsedWith.set(drawn.analysis, result);
      const sameInput = !written && info.original === text && info.language === metadata.language
        && selectedLanguage(info) === selectedLanguage(metadata);
      if (readings?.length && !written) {
        // Reuse hand-edited readings and older drafts of unknown provenance.
        // Only a known engine change or an explicit reparse starts a new group.
        const prior = diagram.analysis && parsedWith.get(diagram.analysis);
        const changed = generated && prior && parser && form === appliedForm && prior.actual !== parser;
        const group = (sameInput && !changed && action !== 'reparse' && work.group) || newId();
        const siblings = works.filter(item=>item.group === group && item.form === appliedForm
          && item.diagram.analysis?.original === text && item.diagram.analysis.language === metadata.language);
        const choices = readings.map(({diagram,reading,basis})=>({
          ...makeWork(projected({...diagram,analysis:{...metadata,reading,uncertain:true},...(basis && {basis:{...basis,analysis:metadata}})},text,false,tools),text,true), group,
        }));
        if (result) for (const item of choices) {
          if (item.diagram.analysis) parsedWith.set(item.diagram.analysis, result);
        }
        const choice = choices.find(item=>sameInput && item.diagram.analysis?.reading === info.reading) ?? choices[0];
        const saved = siblings.find(item=>item.diagram.analysis?.reading === choice.diagram.analysis?.reading);
        const alternatives = choices.filter(item=>item !== choice &&
          !siblings.some(old=>old.diagram.analysis?.reading === item.diagram.analysis?.reading));
        if (saved) switchWork(saved,alternatives,'original');
        else if (group === work.group && form === appliedForm && info.reading === choice.diagram.analysis?.reading) {
          addAlternatives(alternatives);
          edited();
        } else if (hasOwnWork(work)) switchWork(choice,alternatives,'original');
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
        if (action === 'submit' && autoReview) { setAgentOpen(true); setTrigger(editRevision.current); }
        return;
      }
      if (work.group || !switchingForm && info.original !== text && hasOwnWork(work)) {
        switchWork({ ...makeWork(drawn,text,generatedTree), sourceState: state, form: appliedForm }, [], 'original');
      } else {
        editRevision.current += 1;
        pushHistory();
        setSource(text);
        setSourceState(state);
        setGenerated(generatedTree);
        setDiagram(drawn);
      }
      if (!written && action === 'submit' && autoReview) { setAgentOpen(true); setTrigger(editRevision.current); }
      commitForm(appliedForm);
      setSelected(drawn.root);
      setDraft(drawn.nodes.find(node => node.id === drawn.root)?.label ?? '');
      setEditingId(undefined);
      setNotice('');
      setProblem('');
    };
    const writtenHint = morph ? false : treeInputHint(text);
    const fail = (error: unknown) => {
      if (!current()) return;
      requestedForm.current = activeForm;
      const code = error instanceof Error ? error.message : '';
      setProblem(code === 'TREE_TOO_BIG' ? 'tooBig' : code === 'TREE_PARSE_LINK' ? 'invalidLeafLink'
        : writtenHint && /^\s*[[(#]/u.test(text) ? 'invalidBrackets' : 'parseFailed');
    };
    setDrawState('analysis');
    void (async () => {
      if (text.trimStart().startsWith('{')) {
        try {
          const next = readTreeJson(text);
          const original = next.analysis?.original ?? treeSource(next);
          const input = original.length <= maxTreeSourceLength ? original : '';
          const imported = await analysis.editableTree(next,input,signal);
          if (current()) switchWork(makeWork(imported.analysis.display ? imported : projected(imported,input,true),input), [], largeJson ? undefined : 'beforeJson');
        } catch { if (current()) setProblem('invalid'); }
        return;
      }
      if (morph) {
        const tools = await loadTools();
        if (current()) await generateMorphology(tools,text,signal,fallback);
        return;
      }
      const written = writtenHint ?? await analysis.run('classify', text, signal);
      signal.throwIfAborted();
      if (written) {
        const result = !switchingForm && bracketInput(text)
          ? { diagram:drawBrackets(text,inputStyle.phrases) }
          : await analysis.run('draw',{source:text,form:switchingForm ? nextForm : 'constituency',dictionary:false,phrases:inputStyle.phrases},signal);
        const resolved = analysis.resolveLanguage(language,diagramSample(result.diagram),signal);
        if (!(resolved instanceof Promise)) return apply(result,resolved,true);
        const submitted = action === 'submit' && bracketInput(text);
        if (submitted) setDrawState('notation');
        const languageInfo = await resolved;
        if (!current()) return;
        const nextInput = submitted ? sourceRef.current?.value : undefined;
        apply(result,languageInfo,true);
        if (nextInput !== undefined && nextInput !== text) {
          setSource(nextInput);
          setSourceState('input');
          if (liveRevision.current !== undefined) liveRevision.current = editRevision.current;
        }
        return;
      }
      const resolved = await analysis.resolveLanguage(language,text,signal);
      if (!current()) return;
      const plan = analyzers.syntax(resolved,text,nextForm);
      if (!plan.run) return fallback(plan.resolved);
      const tools = sessionTheory || (inputTarget?.analysis ?? info).preference ? await loadTools() : undefined;
      if (current()) apply(await plan.run(signal),plan.resolved,false,tools);
    })().catch(fail).finally(finish);
  };
  // Only direct typing starts a preview. Restoring bracketed source must leave the board and
  // parser untouched.
  const liveBrackets = useMemo(()=>inputStyle.live && brackets ? bracketContext(source) : undefined,[source,inputStyle.live,brackets]);
  const previewInput = useEffectEvent(() => {
    if (!disabled && !drawing && !morph && liveRevision.current === editRevision.current &&
        document.activeElement === sourceRef.current && brackets) draw();
  });
  useEffect(() => {
    if (waitingForNotation || !liveBrackets || liveBrackets.unmatched) return;
    const timer = setTimeout(previewInput, 350);
    return () => clearTimeout(timer);
  }, [liveBrackets,waitingForNotation]);
  const chooseForm = (value: string) => {
    if (!treeForms.includes(value as TreeForm)) return;
    const nextForm = value as TreeForm;
    if (nextForm === requestedForm.current) return;
    if (nextForm === form) { edited(); return; }
    // Keep the model choice during dictionary loading.
    requestedForm.current = nextForm;
    if (blankNow) {
      edited();
      const base = blankTree(nextForm);
      const blank = { ...base, analysis: { mode:'syntax' as const, original:'', ...emptyLanguage(selectedLanguage(info)), convention:info.convention, display:newDisplay(info.display) } };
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
    draw(sourceState === 'edited-phrase' || !source.trim() ? treeSource(diagram) : source, nextForm, 'switch');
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
      setDiagram(retainPhraseEdits(diagram,next));
      markManualEdit();
      setProblem('');
    }
    catch { setProblem('parseFailed'); }
  };
  const insertSymbol = (symbol: string) => {
    const active = document.activeElement;
    const live = active === sourceRef.current ? sourceRef.current : active === labelRef.current ? labelRef.current : active instanceof HTMLTextAreaElement && active.classList.contains('tree-node-edit') ? active : null;
    const remembered = symbolInput.current;
    const rememberedField = remembered?.isConnected ? remembered : remembered?.classList.contains('tree-node-edit') ? labelRef.current : null;
    const field = live ?? rememberedField ?? sourceRef.current;
    if (!field) return;
    // The label field is reused across nodes, even when their labels match.
    const saved = symbolCaret.current;
    const atEnd = !live && (field !== rememberedField || field.value !== saved.value
      || field !== sourceRef.current && saved.node !== selectedId);
    const caretEnd = field.value.length;
    const start = live ? field.selectionStart ?? caretEnd : atEnd ? caretEnd : saved.start;
    const end = live ? field.selectionEnd ?? start : atEnd ? caretEnd : saved.end;
    const limit = field.maxLength > 0 ? field.maxLength : maxTreeSourceLength;
    if (field.value.length - (end - start) + symbol.length > limit) return;
    const next = field.value.slice(0, start) + symbol + field.value.slice(end);
    const caret = start + symbol.length;
    // Focus on tap to open the keyboard without moving the page.
    field.focus({ preventScroll: true });
    symbolCaret.current = { start: caret, end: caret, value: next, node: selectedId };
    flushSync(() => {
      if (field === sourceRef.current) { pushHistory(); editSource(next); }
      else changeLabel(next);
    });
    if (field.isConnected) field.setSelectionRange(caret, caret);
  };
  const noteSymbolField = (field: HTMLTextAreaElement) => {
    symbolInput.current = field;
    const node = document.activeElement === field ? selectedId : symbolCaret.current.node;
    symbolCaret.current = { start: field.selectionStart, end: field.selectionEnd, value: field.value, node };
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
  const defaultName = (kind: ExportKind) => {
    if (kind === 'export') {
      if (!morph && !(work.group && work.title)) return treeExportFileName(diagram, source, work.group ? work.workId : undefined);
      const title = (work.title || info.original || diagram.nodes[0].label)
        .replace(/[<>:"/\\|?*\p{Cc}\p{Cs}]+/gu, '-').trim().replace(/^\.+|[. ]+$/gu, '');
      return compactExportStem(title.split(' '), {
        fallback: morph ? 'morphology-tree' : 'syntax-tree',
        suffix: work.group && !work.title ? '-' + work.workId.slice(0, 5) : '',
      });
    }
    if (morph) {
      const title = graphemePrefix(work.title || info.original || diagram.nodes[0].label, 70);
      const stem = (validTreeText(title) ? title : title.replace(/\p{C}+/gu, '-'))
        .replace(/[<>:"/\\|?*]+/gu,'-').replace(/[. ]+$/u,'');
      return (stem || 'morphology-tree') + (work.group && !work.title ? '-' + work.workId.slice(0,5) : '');
    }
    if (work.group && work.title && acceptedName(work.title, '', 'save')) return work.title;
    const drawn = treeFileName(diagram);
    const name = drawn === 'syntax-tree' && treeInputHint(source) === false ? proseFileName(source) ?? drawn : drawn;
    return work.group ? graphemePrefix(name, 74) + '-' + work.workId.slice(0,5) : name;
  };
  const openName = (kind: ExportKind) => { setNaming(kind); setFormat('svg'); setFormatsOpen(false); setFallback(defaultName(kind)); setExportName(''); setExportError(undefined); };
  const chooseFormat = (value: ExportFormat) => { setExportError(undefined); setFormat(value); setFormatsOpen(false); suffixRef.current?.focus({ preventScroll: true }); };
  const closeName = () => closeModal(nameDialog.current, () => { setNaming(undefined); (naming === 'export' ? exportButton : saveButton).current?.focus(); });
  const latex = naming === 'export' && format === 'tex';
  const latexCode = (part: LatexPart) => {
    const body = treeLatex(diagram, latexOptions);
    if (part === 'body') return treeLatexSnippet(body);
    const render = () => part === 'document' ? treeLatexDocument(body, { serviceLayout: layout }) : treeLatexPreamble(body);
    const fonts = loadLatexFonts(body);
    return fonts ? fonts.then(render) : render();
  };
  const confirmName = async () => {
    const dialog = nameDialog.current;
    if (!naming || !dialog?.open || dialog.dataset.closing || dialog.getAttribute('aria-busy') === 'true') return;
    const filename = acceptedName(exportName, fallback, naming);
    if (!filename || naming === 'save' && !validTreeText(filename)) {
      setExportError('invalidName');
      requestAnimationFrame(() => nameField.current?.focus());
      return;
    }
    dialog.setAttribute('aria-busy', 'true');
    const stillOpen = () => dialog.open && dialog.isConnected && !dialog.dataset.closing;
    try {
      let warning: 'jsonTooLarge' | '' = '';
      if (naming === 'save') {
        const snapshotId = await recordTree(profileId, filename, board);
        if (stillOpen()) {
          const title = treeHistoryTitle(treeHistoryTerm(filename));
          metadataDirty.current = true;
          setWork(value => ({ ...value, title, snapshotId }));
        }
      } else if (format === 'json') {
        const { text, tooLarge } = treeJson(board);
        downloadTextFile(filename + '.json', text, 'application/json');
        if (tooLarge) warning = 'jsonTooLarge';
      } else if (format === 'tex') {
        const text = await latexCode('document');
        if (stillOpen()) downloadTextFile(filename + '.tex', text, 'application/x-tex;charset=utf-8');
      }
      else await saveTreeExport(layout, filename, format, stillOpen);
      if (!stillOpen()) return;
      closeModal(dialog, () => { setNaming(undefined); setNotice(naming === 'save' ? 'saved' : ''); setProblem(warning); (naming === 'export' ? exportButton : saveButton).current?.focus(); });
    } catch (error) {
      if (!stillOpen()) return;
      if (error instanceof Error && error.message === 'TREE_NAME_CONFLICT') {
        setExportError('nameConflict');
        requestAnimationFrame(() => nameField.current?.focus());
      } else setExportError('failed');
    } finally { dialog.removeAttribute('aria-busy'); }
  };
  // Indicate a provider request before Enter. Previewing the route never sends it.
  const [remoteInput,setRemoteInput] = useState<string>();
  const choice = selectedLanguage(theoryTree.analysis!);
  useEffect(()=>{
    setRemoteInput(undefined);
    if (!editingSource || largeJson || !inputTarget && source===info.original || sourceState!=='input' || !/\p{L}/u.test(source) ||
        source.trimStart().startsWith('{') || (morph ? writtenWord(source) : treeInputHint(source)!==false)) return;
    if (!morph && (/^en(?:-|$)/u.test(choice) || choice === 'auto' && /\p{Script=Latin}/u.test(source))) analysis.prepare();
    const controller = new AbortController();
    const {signal} = controller;
    const preview = async () => {
      if (!morph) {
        const resolved = await analysis.resolveLanguage(choice,source,signal);
        if (!signal.aborted && !analyzers.syntax(resolved,source,activeForm).run) setRemoteInput(source);
        return;
      }
      // A locally supported word can only be rerouted to another local dictionary.
      const tools = await loadTools();
      if (signal.aborted || tools.treeAnalyzers(tools.resolveLanguage(choice,source).language,undefined,undefined,info.convention).morphology) return;
      const plan = await analyzers.morphology(choice,source,{convention:info.convention});
      if (!signal.aborted && !plan.run) setRemoteInput(source);
    };
    // Partial words should not start a detector or dictionary download on each key.
    const timer = setTimeout(() => { void preview().catch(()=>{ /* The actual draw reports a missing module. */ }); },200);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[editingSource,choice,source,sourceState,largeJson,activeForm,inputTarget,morph,info.original,info.convention,analysis,analyzers]);
  const remote = editingSource && !parseTrigger && remoteInput===source && !prefs.disabled.includes('parse-'+info.mode);
  const staleSyntax = !morph && (largeJson !== undefined || sourceState === 'input' && source !== info.original);
  const showGeneratedReference = remote || generated && !blankNow;
  const syntaxResult = useMemo(() => !remote && !morph && !staleSyntax && showGeneratedReference && /^en(?:-|$)/u.test(info.language)
    && sourceState === 'input' && treeInputHint(source) === false,
  [remote,morph,staleSyntax,showGeneratedReference,info.language,sourceState,source]);
  const review = useMemo(() => syntaxResult ? syntaxReview(diagram) : undefined, [syntaxResult,diagram]);
  const result = syntaxResult && !inputTarget && diagram.analysis ? parsedWith.get(diagram.analysis) : undefined;
  const english = /^en(?:-|$)/u.test(choice === 'auto' ? info.language : choice);
  const canReparse = english && syntaxResult && !inputTarget && !editingId;
  const reparse = useRef<() => void>(undefined);
  useLayoutEffect(() => {
    reparse.current = canReparse ? () => draw(source, activeForm, 'reparse') : undefined;
  });
  const reparseCurrent = useCallback(() => reparse.current?.(), []);
  const unresolvedWord = morph && info.uncertain && info.original === source.trim() && diagram.nodes.length === 1
    && !diagram.nodes[0].morph?.operation && !diagram.nodes[0].morph?.roles;
  const incompleteDerivation = !remote && showGeneratedReference && form === 'ccg' && diagram.nodes.some(node => node.label === '?');
  // Fractional overflow can leave wheel scrolling a pixel short of the reported bottom.
  const canvasStyle = frame.measured
    ? { left: frame.left + baseX, top: frame.top + baseY, width: contentWidth,
        height: contentHeight > frame.height ? Math.ceil(contentHeight) : contentHeight }
    : { '--tree-width': `${layout.width}px`, '--tree-height': `${layout.height}px` } as CSSProperties;
  const nodeActions = (id: string) => {
    const indexed = editableLinks.has(id);
    return {
      addChild: { key: '1', label: t.addChild, run: () => createChild(id) },
      addSibling: { key: '2', label: t.addSibling, disabled: !parents.has(id), run: () => createSibling(id) },
      left: { key: '3', label: t.moveLeft, disabled: !canShift(id, -1), run: () => shiftNode(id, -1) },
      right: { key: '4', label: t.moveRight, disabled: !canShift(id, 1), run: () => shiftNode(id, 1) },
      movement: { key: '5', label: t.move, hidden: morph || form === 'ccg', disabled: !canMove, checked: movementMode, run: toggleMovement },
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
    <button className={action.checked ? 'primary' : 'button'} type="button" data-unavailable={action.disabled || undefined} disabled={disabled || action.disabled} aria-pressed={action.checked} aria-keyshortcuts={action.key} onClick={action.run}>{action.label}</button>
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
    if (waitingForNotation) return;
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
    {saveFailure === 'conflict' && <p className="error" role="alert">{messages('growth')[locale].errors.conflict}{' '}
      <button className="button" type="button" onClick={() => reopenDraft.current?.()}>{writing.reloadPage}</button></p>}
    {saveFailure === 'failed' && <p className="error" role="alert">{t.autoSaveFailed}{' '}<button className="button" type="button"
      onClick={() => setSaveRequest(value => value + 1)}>{messages('app')[locale].retry}</button></p>}
    {notice && <p role="status">{notice}</p>}
  </>;
  const sourceLabel = morph ? ui.word : t.source;
  const candidates = work.group && !staleSyntax ? works.filter(item => item.group === work.group && (item.diagram.analysis?.parsedAs ?? item.form) === (info.parsedAs ?? form)
    && item.diagram.analysis?.original === info.original && item.diagram.analysis.language === info.language
    && item.diagram.analysis.mode === info.mode) : [];
  const listed = [{ ...work, ...currentStep() }, ...candidates];
  const choices = candidateChoices(listed);
  const compare = syntaxResult && !incompleteDerivation && !!info.reading && candidates.length > 0;
  const otherReading = compare && candidates.length === 1 && candidates[0].generated
    ? candidates[0].diagram.analysis?.reading : undefined;
  const explanation = useMemo(() => {
    const contrast = readingContrast(info.reading,otherReading);
    if (!contrast) return;
    const text = messages('structure',contrast)[locale];
    return 'word' in contrast ? text.readingWordClass : text.readingAttachment;
  },[info.reading,otherReading,locale]);
  const reference = remote ? ui.localLimit : unresolvedWord ? ui.unknown
    : compare ? explanation ?? ui.multipleReadings : review && !incompleteDerivation ? ui[review] : t.generatedReference;
  const compareReadings = () => {
    const trigger = candidateRef.current;
    if (!trigger || trigger.disabled) return;
    trigger.scrollIntoView({block:'center',behavior:'instant'});
    trigger.focus({preventScroll:true});
    if (trigger.getAttribute('aria-expanded') !== 'true') trigger.click();
  };
  const sourceField = <div className="reference-search tree-source">
    <div className="tree-source-head">
      <label htmlFor="tree-source">{sourceLabel}</label>
      {showGeneratedReference && <small className="tree-generated-note">
        {result && <><bdi className="tree-parser-result" role="status" data-parser={result.actual}>{parserName(locale, result.actual)}</bdi> · </>}
        <span id="tree-generated-reference">
          <span aria-live="polite">{reference}{incompleteDerivation && <> <span id="tree-generated-note">{t.incomplete}</span></>}</span>
          {compare && <> <button type="button" onClick={compareReadings} disabled={disabled || drawing}>{ui.compareReadings}</button></>}
        </span>
      </small>}
    </div>
    <BracketHighlight enabled={brackets && (sourceState==='input' ? inputStyle : style).highlight} field={sourceRef} value={source}><textarea autoComplete="off" id="tree-source" dir="ltr" enterKeyHint="go" aria-label={sourceLabel} aria-describedby={showGeneratedReference ? "tree-generated-reference" : undefined} ref={sourceRef} rows={1} value={largeJson ?? source} onPaste={pasteStructure} maxLength={largeJson ? maxStructureLength : maxTreeSourceLength} disabled={disabled} onFocus={event => { setEditingSource(true); noteSymbolField(event.currentTarget); }}
      onBlur={event => { setEditingSource(false); noteSymbolField(event.currentTarget); }}
      onChange={event => { setEditingSource(true); editSource(event.target.value); if ((event.nativeEvent as InputEvent).isComposing) liveRevision.current = undefined; }} onCompositionEnd={event=>editSource(event.currentTarget.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !isImeKey(event.nativeEvent)) { event.preventDefault(); if (!event.repeat) draw(event.currentTarget.value,requestedForm.current,'submit'); } }}/></BracketHighlight>
  </div>;
  const locate = (id: string) => {
    if (board.phraseSource && !board.nodes.some(node=>node.id===id)) {
      const shown=new Set(board.nodes.map(n=>n.id));
      const parents=new Map(board.phraseSource.nodes.flatMap(n=>n.children.map(child=>[child,n.id] as const)));
      while (!shown.has(id) && parents.has(id)) id=parents.get(id)!;
    }
    setSelected(id); fitToCard();
    requestAnimationFrame(() => {
      const item = scrollRef.current?.querySelector<HTMLButtonElement>('[data-tree-node="' + id + '"]');
      item?.focus({ preventScroll: true });
      item?.scrollIntoView({ block: 'center', inline: 'nearest' });
    });
  };
  const revealNode = (node: TreeLayout['nodes'][number]) => {
    const scroll = scrollRef.current;
    if (!scroll) return;
    // Native focus can scroll the hidden horizontal axis independently of the pan.
    const { scale, baseX, baseY, frame } = view.current;
    const offset = (current: number, start: number, size: number, span: number) =>
      Math.min(start - 4, Math.max(current, start + size * scale + 4 - span));
    scroll.scrollLeft = 0;
    panTo(-offset(-panX.current, baseX + node.x * scale, node.width, frame.width));
    scroll.scrollTop = offset(scroll.scrollTop, baseY + node.y * scale, node.height, frame.height);
  };
  // Panning, zooming and source edits leave the visible nodes unchanged.
  // Event handlers still need the latest selection, draft and undo history.
  const actionsForNodes = {
    moveTo, openNodeMenu, beginEdit, startNodePress, moveNodePress, endNodePress, startDrag, finishDrag, dropNode,
    noteSymbolField, changeLabel, finishEdit, cancelNodeEdit, revealNode,
  };
  const callbacks = useRef(actionsForNodes);
  useLayoutEffect(() => { callbacks.current = actionsForNodes; });
  const inlineDraft = editingId ? draft : '';
  const nodeElements = useMemo(() => layout.nodes.map(node => editingId === node.id
    ? <SingleLineField key={node.id} className="tree-node tree-node-edit" dir="auto" aria-label={editOrigin.current || node.label} maxLength={maxLabel} value={inlineDraft} disabled={disabled}
      style={{ left: node.x, top: node.y, width: Math.max(node.width, 44), height: node.height, paddingBlock: `calc((${node.height}px - 2px - 1lh) / 2)` }} autoFocus
      onFocus={event => { event.currentTarget.select(); callbacks.current.noteSymbolField(event.currentTarget); }}
      onChange={event => callbacks.current.changeLabel(event.target.value)}
      onBlur={event => { callbacks.current.noteSymbolField(event.currentTarget); const toSymbols = event.relatedTarget instanceof Element && !!event.relatedTarget.closest('.tree-symbols'); if (toSymbols) return; callbacks.current.finishEdit(); }}
      onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); returnToNode.current = true; event.currentTarget.blur(); } if (event.key === 'Escape') { event.preventDefault(); callbacks.current.cancelNodeEdit(); } }}/>
    : <button key={node.id} type="button" className={`tree-node${draggingId === node.id ? ' tree-node-dragging' : ''}${dropId === node.id ? ' tree-node-drop' : ''}`} role="treeitem"
      data-tone={node.tone} aria-selected={node.id === selectedId} {...navigation.attributes(node.id)} dir="auto" data-tree-node={node.id}
      id={'tree-node-' + node.id} aria-haspopup="menu" aria-keyshortcuts="Shift+F10"
      onFocus={event => { if (event.currentTarget.matches(':focus-visible')) callbacks.current.revealNode(node); }}
      data-touch-drag={!disabled && node.id !== diagram.root ? '' : undefined} draggable={!disabled && !movementMode && node.id !== diagram.root} disabled={disabled}
      style={{ left: node.x, top: node.y, width: node.width, height: node.height, ...(layout.style && {fontFamily:treeFamily(layout.style),fontSize:layout.style.size}) }}
      onClick={event => { if (suppressNodeClick.current && !keyboardClick(event.nativeEvent)) { suppressNodeClick.current = false; return; } if (movementMode && keyboardClick(event.nativeEvent) && selectedId !== diagram.root && selectedId !== node.id) callbacks.current.moveTo(selectedId, node.id); else setSelected(node.id); }}
      onKeyDown={event => {
        if (isImeKey(event.nativeEvent)) return;
        if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
          event.preventDefault();
          callbacks.current.openNodeMenu(node.id, event.currentTarget);
        } else if (!movementMode && event.key === 'Enter' && selectedId === node.id) {
          event.preventDefault();
          callbacks.current.beginEdit(node.id,diagram.nodes.find(item => item.id === node.id)!.label);
        } else if (movementMode && event.key === ' ') {
          event.preventDefault();
          setSelected(node.id);
        } else if (!event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
          const next = navigation.destination(node.id, event.key);
          if (next === null) return;
          event.preventDefault();
          if (next) document.getElementById('tree-node-' + next.id)?.focus();
        }
      }}
      onPointerDown={event => callbacks.current.startNodePress(event, node.id)}
      onPointerMove={event => callbacks.current.moveNodePress(event)} onPointerUp={event => callbacks.current.endNodePress(event)}
      onPointerCancel={event => callbacks.current.endNodePress(event)} onLostPointerCapture={event => callbacks.current.endNodePress(event)}
      onDoubleClick={() => { if (!movementMode) callbacks.current.beginEdit(node.id,diagram.nodes.find(item => item.id === node.id)!.label); }}
      onContextMenu={event => { event.preventDefault(); callbacks.current.openNodeMenu(node.id, event.currentTarget); }}
      onDragStart={event => callbacks.current.startDrag(event, node.id)} onDragEnd={() => callbacks.current.finishDrag()}
      onDragOver={event => { if (!draggingId || !canDropNode(diagram, draggingId, node.id)) return; event.preventDefault(); event.stopPropagation(); event.dataTransfer.dropEffect = 'move'; setDropId(current => current === node.id ? current : node.id); }}
      onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropId(current => current === node.id ? undefined : current); }}
      onDrop={event => { event.preventDefault(); event.stopPropagation(); const fromId = draggingId; const toId = dropId && diagram.nodes.some(item => item.children.includes(fromId ?? '') && item.children.includes(dropId)) ? dropId : node.id; callbacks.current.finishDrag(); callbacks.current.dropNode(fromId, toId); }}>
      <NodeLabel label={node.label} script={node.script} linked={linkedNodes.has(node.id)} />
    </button>),
    [layout, diagram, navigation, editingId, inlineDraft, disabled, movementMode, selectedId, draggingId, dropId, linkedNodes]);
  const edgeWidth = Math.min(2.75, Math.max(1.5, .85 / scale));
  const movementWidth = Math.min(3, Math.max(1.75, 1.15 / scale));
  const edges = useMemo(() => <svg aria-hidden="true" width={layout.width} height={layout.height} viewBox={`0 0 ${layout.width} ${layout.height}`}
    strokeWidth={edgeWidth} strokeLinejoin="round">
    {layout.edges.map((edge, index) => edge.movement
      ? <path key={index} className="tree-movement-line" d={treeEdgePath(edge)} style={{ strokeWidth: movementWidth }}/>
      : edge.bend || edge.triangle ? <path key={index} className={edge.triangle ? 'tree-triangle' : undefined} d={treeEdgePath(edge)}/>
      : <line key={index} x1={edge.x1} y1={edge.y1} x2={edge.x2} y2={edge.y2}/>)}
    {layout.edges.map((edge, index) => edge.arrow && <path key={'arrow-' + index} className={edge.movement ? 'tree-arrow tree-movement-tip' : 'tree-arrow'} d={treeArrowPath(edge)}/>)}
    {layout.edges.map((edge, index) => edge.label && <text key={'rel-' + index} className="tree-edge-label" {...treeEdgeLabelPoint(edge)}>{edge.label}</text>)}
  </svg>, [layout, edgeWidth, movementWidth]);
  return <section className="reference-page tree-page" data-restoring={disabled && !readFailure || undefined} data-compact={agentOpen && !mobile && viewportWidth - activeRail < 500 || undefined}
    onKeyDown={onEditorKeyDown} onKeyUp={onEditorKeyUp}>
    <div className="structure-mode">
      <SettingsPicker variant="heading" menuAlign="row-start" label={t.title} value={info.mode} disabled={disabled || waitingForNotation}
        options={[{ value:'syntax', label:ui.syntax }, { value:'morphology', label:ui.morphology }]}
        onChange={mode => { if ((mode === 'syntax' || mode === 'morphology') && mode !== info.mode) selectAnalysis(mode); }}/>
      {!morph && <div className="tree-form">
        <SettingsPicker label={t.form.label} value={activeForm} disabled={disabled || waitingForNotation} onChange={chooseForm}
          options={treeViews.map(value=>({value,label:t.form[value],group:
            value === 'xbar' || value === 'bare' ? ui.projection :
            value === 'dependency' || value === 'ccg' ? t.form.other : t.form.constituents}))}/>
      </div>}
      <div className="structure-options">
        <button type="button" className="button theory-trigger" data-awaiting-controls={!theoryReady && !readFailure || undefined} ref={theoryButton} aria-haspopup="dialog" disabled={disabled || drawing || !theoryReady}
          aria-busy={theoryVersion !== undefined && !TheoryPanel || undefined} onClick={startTheory}>
          <span>{convertible(theoryTree) ? ui.theory : ui.skills}</span>
          {convertible(theoryTree) && <bdi className={morph ? undefined : 'syntax-label'}>{theoryLabel(activeTheory)}</bdi>}
        </button>
        <TreeResources key={profileId} locale={locale} profileId={profileId} form={activeForm} hidden={morph} disabled={disabled || drawing}
          issue={engineIssue} onRetry={retryEngine} result={result} english={english}
          onReparse={canReparse ? reparseCurrent : undefined}
          online={online} installedGroups={installedGroups}/>
        {!morph && diagram.kind !== 'dependency' &&
          <button type="button" className="button tree-style-trigger" aria-expanded={styleOpen} aria-controls="tree-style"
            disabled={disabled || drawing} onClick={()=>setStyleOpen(open=>!open)}>{t.appearance.title}</button>}
      </div>
      {candidates.length > 0 && <div className="structure-candidate">
        <SettingsPicker variant="button" menuAlign="row-start" triggerRef={candidateRef} label={ui.candidate} value={work.workId} disabled={disabled || drawing}
          options={listed.map((item,i)=>({value:item.workId,label:choices[i].detail ?? String(i+1)}))}
          onChange={id => {
            const next = candidates.find(item => item.workId === id);
            if (next) switchWork(next);
          }}/>
      </div>}
    </div>
    {!morph && diagram.kind !== 'dependency' && <DisclosurePanel id="tree-style" open={styleOpen}>
      {()=><TreeStylePanel locale={locale} display={info.display ?? initialDisplay}
        tree={board} generated={generated} brackets={brackets} groupingSource={groupingSource}
        disabled={disabled || drawing} apply={applyDisplay}/>}
    </DisclosurePanel>}
    {theoryVersion !== undefined && TheoryPanel && <TheoryPanel tree={theoryTree} generated={!inputTarget && generated} pending={!!inputTarget} locale={locale} profileId={profileId} prefs={prefs}
      canReparse={!inputTarget && !morph && generated && sourceState==='input' && !!source.trim() &&
        treeInputHint(source)===false && !theoryTools.treeAnalyzers(info.language,form).syntax}
      current={()=>!disabled && !theoryFailure && theoryVersion === editRevision.current}
      applyDisplay={display=>{
        if (inputTarget) {
          edited(true);
          setInputTarget({...inputTarget,analysis:{...inputTarget.analysis!,display}});
        } else {applyDisplay(display);fitToCard();}
      }}
      apply={(next,deferred)=>{
        theories.current.delete(work.chatId ?? work.workId);
        if (inputTarget || deferred) { edited(true); setInputTarget(next); return; }
        if (next.analysis?.display) rememberDisplay(next.analysis.display);
        applyNodeEdit(next,selectedId,{projection:true,manual:false});fitToCard();
      }}
      close={()=>{openTheory(undefined); if (!agentOpen) theoryButton.current?.focus({preventScroll:true});}}/>}
    {theoryFailure && <p className="error" role="alert">{writing.error}</p>}
    {!expanded && feedback}
    <div className="tree-toolbar" inert={waitingForNotation}>
      <div className="tree-actions">
        <div className="tree-node-actions">
          {renderNodeButton(actions.addChild)}
          {renderNodeButton(actions.addSibling)}
          {renderNodeButton(actions.remove)}
        </div>
        <div className="tree-movement-actions" dir="ltr" role="group" aria-label={t.move}>
          {renderNodeButton(actions.left)}
          {renderNodeButton(actions.right)}
          {renderNodeButton(actions.movement)}
          {renderNodeButton(actions.unlink)}
        </div>
      </div>
      <div className="tree-history" dir="ltr">
        <button type="button" title={t.undo} aria-label={t.undo} aria-keyshortcuts="9" disabled={disabled || !past.current.length} onClick={undo}><HistoryIcon direction="undo"/></button>
        <button type="button" title={t.redo} aria-label={t.redo} aria-keyshortcuts="0" disabled={disabled || !future.current.length} onClick={redo}><HistoryIcon direction="redo"/></button>
        <button type="button" className="tree-shortcuts-button" title={t.shortcuts} aria-label={t.shortcuts} aria-haspopup="dialog" aria-keyshortcuts="8" onClick={event => openShortcuts(event.currentTarget)}><KeyboardIcon/></button>
        <button type="button" className="tree-clear" data-unavailable={blankNow || undefined} title={t.clear} aria-label={t.clear} disabled={disabled || blankNow} onClick={clearTree}><ClearIcon/></button>
      </div>
    </div>
    <div className="structure-workspace" data-open={agentOpen || undefined} style={{ '--tree-rail': activeRail + 'px' } as CSSProperties}>
    <div ref={frameRef} className="tree-frame" data-expanded={expanded ? '' : undefined} role={expanded ? 'dialog' : undefined} aria-modal={expanded || undefined} aria-label={expanded ? t.title : undefined} onKeyDown={expanded ? event => cycleModalFocus(event, event.currentTarget) : undefined}>
    <div className="tree-zoom" role="group" aria-label={t.title}>
      <div className="tree-zoom-actions" dir="ltr">
        <button type="button" aria-label={t.zoom.out} title={t.zoom.out} disabled={scale <= minScale} onClick={event => zoomButton(event, 1 / 1.25)}><ZoomIcon direction="out"/></button>
        <button type="button" className="tree-zoom-level" aria-label={zoomLabel ? `${t.zoom.fit}: ${zoomLabel}` : t.zoom.fit} title={t.zoom.fit} onClick={event => zoomButton(event)}><span data-awaiting-controls={!zoomLabel || undefined}>{zoomLabel || '—'}</span></button>
        <button type="button" aria-label={t.zoom.in} title={t.zoom.in} disabled={scale >= 4} onClick={event => zoomButton(event, 1.25)}><ZoomIcon direction="in"/></button>
        <button ref={fullscreenButton} type="button" className="tree-zoom-fullscreen" aria-label={expanded ? t.zoom.exitFullscreen : t.zoom.fullscreen} title={expanded ? t.zoom.exitFullscreen : t.zoom.fullscreen} aria-pressed={expanded} onClick={() => setFullscreen(!expanded)}><FullscreenIcon exit={expanded}/></button>
      </div>
      <AssistantTrigger open={agentOpen} pending={agentRequested && !agentReady} controls="structure-assistant" label={writing.assistant}
        disabled={disabled} onToggle={() => agentRequested ? closeAgent() : setAgentOpen(true)}/>
    </div>
    <div className="tree-scroll" dir="ltr" ref={scrollRef} data-sideways={sideways ? '' : undefined} tabIndex={0} role="group" aria-label={t.zoom.group} onPointerDown={startGesture} onPointerMove={moveGesture} onPointerUp={endGesture} onPointerCancel={endGesture} onKeyDown={onBoardKeyDown}>
      <div className="tree-canvas" inert={waitingForNotation} ref={canvasRef} data-awaiting-fit={!frame.measured ? '' : undefined} style={canvasStyle}>
        <div className="tree-board" data-morph={morph || undefined} data-color={layout.style?.color || undefined} ref={boardRef} data-movement={movementMode ? '' : undefined} dir="ltr" role="tree" aria-label={t.title} aria-busy={drawing || undefined} style={{ width: layout.width, height: layout.height, transform: frame.measured ? `scale(${scale})` : undefined }}>
          {edges}
          {nodeElements}
        </div>
      </div>
    </div>
    {expanded && feedback}
    {/* Keep the same panel and its resize handle inside the fullscreen focus boundary. */}
    {agentOpen && !mobile && <WritingResizer side="right" value={activeRail} min={limits.min} max={maxRail} fallback={limits.fallback}
      label={writing.rightWidth} onChange={setRail} onCommit={setRail} onCollapse={closeAgent}/>}
    <dialog ref={agentPanel} className="structure-agent writing-panel writing-assistant" id="structure-assistant"
      aria-label={writing.assistant} open={agentPresent} inert={!agentOpen} onKeyDown={mobile ? event => cycleModalFocus(event, event.currentTarget) : undefined}>
    {TreeAgent && <TreeAgent key={work.workId} panel={agentPanel} present={agentPresent} open={agentOpen} opening={agentRequested && !agentReady} onReady={setAgentReady}
      onClose={closeAgent} mobile={mobile} locale={locale} profileId={profileId} workId={work.workId} snapshotId={work.snapshotId} tree={board} selected={selectedId} disabled={disabled || drawing}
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
      revision={editRevision} draftSave={draftSave} draftCursor={draftCursor} prompts={prompts.current} blank={blankNow} auto={autoReview} onAuto={setAutoReview} trigger={trigger} chat={work.chat}
      inputTarget={inputTarget} parseTrigger={theoryReady && !theoryFailure ? parseTrigger : undefined}
      onParseDone={event=>setParseTrigger(latest=>latest===event ? undefined : latest)}
      chatId={work.chatId ?? work.workId} chatUpdated={work.chatUpdated}
      onChat={(chat, chatId, chatUpdated = Date.now()) => {
        metadataDirty.current = true;
        setWork(previous => previous.workId === work.workId ? { ...previous, chat, chatId, chatUpdated } : previous);
      }}
      onLocate={locate} onApply={(next, alternative, operation, inputChat) => {
        const creating=operation==='generate';
        const refold=!!board.phraseSource && !creating;
        if (refold) next=generatePhrases(next);
        if (alternative) {
          const group = work.group ?? newId();
          const reading = (tree:Diagram,reason:string) => ({
            ...makeWork({...tree,analysis:{...info,reading:graphemePrefix(reason, 200),uncertain:true,
              display:morph ? info.display : newDisplay(info.display)}},source),
            group,detailed:work.detailed,flipped:work.flipped,
          });
          const otherReadings = alternative.others.map(item=>reading(refold ? generatePhrases(item.tree) : item.tree,item.reason));
          switchWork({ ...reading(next,alternative.reason),
            past:[currentStep()], chat:[...(alternative.chat ?? [{role:'user' as const,content:writing.applyVersion}]),
              {role:'assistant',content:alternative.reason,changes:alternative.changes}] }, otherReadings, undefined, true);
        } else {
          if (creating && next.analysis?.mode === 'syntax')
            next = generatePhrases({...next, analysis:{...next.analysis, display:newDisplay(next.analysis.display)}});
          if (inputChat && hasOwnWork(work) && next.analysis?.original!==info.original) {
            switchWork({...makeWork(next,next.analysis?.original,true),chat:inputChat,past:[currentStep()],
              detailed:work.detailed,flipped:work.flipped},[],'original');
            return;
          }
          // Editing the displayed tree does not consume the settings for
          // a different, as yet unsubmitted source.
          applyNodeEdit(next,creating ? next.root : selectedId,{
            projection:!!operation || refold,keepTarget:!!inputTarget && !creating,manual:!operation,
          });
          if (creating) setGenerated(true);
          if (creating && next.analysis) { setSource(next.analysis.original);setSourceState('input'); }
          if (creating || next.analysis?.theory) fitToCard();
        }
      }}/>}
    </dialog>
    </div>
    <div className="tree-symbols" dir="ltr" role="group" aria-label={t.symbol.group} onBlur={event => {
      const next = event.relatedTarget;
      if (editingId && !event.currentTarget.contains(next) && !(next instanceof Element && next.matches('.tree-node-edit'))) finishEdit();
    }}>{treeSymbols.map(([name, glyph]) => <button key={name} type="button" dir="ltr" disabled={disabled} aria-label={t.symbol[name]} onMouseDown={event => event.preventDefault()} onClick={() => insertSymbol(glyph)}>{glyph}</button>)}</div>
    {sourceField}
    {!!liveBrackets?.unmatched && <small role="status" className="error">{t.appearance.unmatched} · {liveBrackets.unmatched}</small>}
    </div>
    {nodeMenu && menuNode && createPortal(<NodeMenu menu={nodeMenu} label={menuNode.label} onAction={runNodeAction} onClose={closeNodeMenu} items={Object.values(menuActions)}/>, expanded ? frameRef.current ?? document.body : document.body)}
    <label className="tree-field" htmlFor="tree-label">{t.label}<SingleLineField id="tree-label" dir="auto" ref={labelRef} value={draft} maxLength={maxLabel} disabled={disabled || waitingForNotation} onFocus={event => noteSymbolField(event.currentTarget)} onChange={event => changeLabel(event.target.value)} onBlur={event => { noteSymbolField(event.currentTarget); const toSymbols = event.relatedTarget instanceof Element && !!event.relatedTarget.closest('.tree-symbols'); if (!toSymbols) { labelUndo.current = undefined; setDraft(diagram.nodes.find(node => node.id === selectedId)?.label ?? draft); } }}/></label>
    <div className="tree-actions tree-save-actions" inert={waitingForNotation}>
      <button className="button" type="button" disabled={disabled} onClick={() => void copyTree()}>{t.copy}</button>
      <button className="button" type="button" ref={saveButton} disabled={disabled} onClick={() => openName('save')}>{t.save}</button>
      <button className="button" type="button" ref={exportButton} disabled={disabled} onClick={() => openName('export')}>{t.export}</button>
    </div>
    {shortcutsOpen && createPortal(<dialog ref={shortcutsDialog} className="offline-remove-dialog tree-shortcuts-dialog" aria-labelledby="tree-shortcuts-title" onCancel={event => { event.preventDefault(); closeShortcuts(); }} onClick={event => { if (isBackdropClick(event)) closeShortcuts(); }}>
      <div className="tree-shortcuts-heading">
        <h2 id="tree-shortcuts-title">{t.shortcuts}</h2>
        <button className="button" type="button" onClick={closeShortcuts}>{t.closeShortcuts}</button>
      </div>
      <dl tabIndex={0} aria-labelledby="tree-shortcuts-title">{[...Object.values(actions).filter(action =>
        action.key === '5' ? !actions.movement.hidden : action.key !== '6' || supportsMovement(board)),
        { key: '8', label: t.shortcuts }, { key: '9', label: t.undo }, { key: '0', label: t.redo }].map(item => <div key={item.key}><dt><kbd>{item.key}</kbd></dt><dd>{item.label}</dd></div>)}</dl>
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
        {exportError && <p className="error" id="tree-export-error" role="alert">
          {exportError === 'nameConflict' ? t.nameConflict : nameInvalid ? backupLabels[locale].invalidName
            : naming === 'save' ? historyCopy[locale].saveFailed : t.exportFailed}
        </p>}
        {latex && <p className="tree-latex-hint">{t.latexHint}</p>}
        <div className="offline-remove-dialog-actions" data-latex={latex || undefined}>
          {latex && <CopyLatex locale={locale} code={latexCode}/>}
          <button className="button" ref={nameCancel} type="button" onClick={closeName}>{backupLabels[locale].cancel}</button>
          <button className="primary" type="submit">{latex ? t.downloadTex : backupLabels[locale].save}</button>
        </div>
      </form>
    </dialog>, document.body)}
  </section>;
}
