import { liveQuery } from 'dexie';
import { lazy, memo, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { writeApiSettings } from '../../data/apiSettings';
import { saveWritingEdits } from '../../data/writing';
import { effectiveApiModel } from '../../shared/apiSettings';
import { writingFields, type WritingRevision } from '../../shared/writing';
import { writingMessageLimit, writingConversationLimit, writingAnswerProposals, type WritingModel, type WritingMessage, type WritingAttachment } from '../../shared/writingAi';
import { addAttachments, attachmentLabel, type AttachmentFailure } from './attachments';
import { dismissOnScroll, SettingsPicker } from '../SettingsPicker';
import { ModelSettings } from '../api/ModelSettings';
import { chooseApiModel, credentialName, saveApiModels, useApiSettings } from '../api/useApiSettings';
import { apiCopy } from '../api/copy';
import { WritingIcon } from './WritingIcon';
import { AssistantMark } from './AssistantMark';
import { EmptyQuote } from './EmptyQuote';
import { WritingDiff } from './WritingDiff';
import { skillPacks, SkillInput } from './SkillInput';
import { Extensions } from './Extensions';
import { readExtensions, type WritingExtension } from './extensionStore';
import { builtInSkills, selectBuiltInSkills } from './builtInSkills';
import { researchSkills, researchAllowsEdits, researchReferences, researchTitle, researchWorkspace, selectResearchSkills } from './researchSkills';
import type { Locale } from '../../shared/locale';
import { providerFailureText, streamWriting } from '../api/provider';
import type { WritingCopy } from './copy';
import type { DocumentSelection } from './offsets';
import './assistant.css';

type ConversationMessage = WritingMessage & { proposalCount?: number };
type Proposal = { id: string; base?: WritingRevision; title: string; before: string; after: string; full: string };

const addModel = 'add-model';

const AssistantReply = lazy(() => import('./AssistantReply').catch(() => ({ default: ({ text }: { text: string }) => text })));

function Assistant({ profileId, removedSkills, locale, document, selection, blocked, t, onApplied, onClose, resizing, onReady }: {
  profileId: string; removedSkills?: string[]; locale: Locale; document?: WritingRevision; selection?: DocumentSelection | null;
  blocked: boolean; t: WritingCopy; onApplied: (rows: WritingRevision[]) => void;
  resizing: boolean; onClose: () => void; onReady: (ready: boolean) => void;
}) {
  const api = useApiSettings(profileId, 'writing');
  const { credentials, models, available: availableModels } = api;
  useLayoutEffect(() => { if (api.ready) onReady(true); }, [api.ready, onReady]);
  const activeModel = api.active?.item;
  const credential = api.active?.credential;
  const selectedModel = api.active?.id ?? '';
  const effort = activeModel?.effort;
  const savedEffort = api.value?.writingEffort?.modelId === selectedModel ? api.value.writingEffort.level : '';
  const [effortUpdate, setEffortUpdate] = useState<{ modelId: string; level: string; saved?: boolean }>();
  const effortChoice = effortUpdate?.modelId === selectedModel ? effortUpdate.level : savedEffort;
  const selectedEffort = effort?.levels.includes(effortChoice) ? effortChoice : '';
  useLayoutEffect(() => {
    if (effortUpdate && (effortUpdate.modelId !== selectedModel ||
      (effortUpdate.saved && (effortUpdate.level === savedEffort || effortUpdate.level !== selectedEffort)))) setEffortUpdate(undefined);
  }, [effortUpdate, selectedModel, savedEffort, selectedEffort]);
  const [modelError, setModelError] = useState('');
  const [prompt, setPrompt] = useState('');
  const [attachments, setAttachments] = useState<WritingAttachment[]>([]);
  const attachCurrent = useRef(attachments);
  attachCurrent.current = attachments;
  const [readingFiles, setReadingFiles] = useState(false);
  const fileQueue = useRef<Promise<void> | undefined>(undefined);
  const attachFailure = (failure: AttachmentFailure | undefined) => {
    if (!failure) return;
    setError(failure === 'ATTACHMENT_COUNT' ? t.attachTooMany : failure === 'ATTACHMENT_SIZE' ? t.attachTooLarge : t.attachUnsupported);
  };
  const addFiles = (files: File[]) => {
    if (!files.length || running) return;
    if (!fileQueue.current) {
      setReadingFiles(true);
      setError('');
    }
    const pending = (fileQueue.current ?? Promise.resolve()).then(async () => {
      const { items, failure } = await addAttachments(attachCurrent.current, files);
      attachCurrent.current = items;
      setAttachments(items);
      attachFailure(failure);
    }).finally(() => {
      if (fileQueue.current !== pending) return;
      fileQueue.current = undefined;
      setReadingFiles(false);
    });
    fileQueue.current = pending;
  };
  const documentRange = selection && selection.source === document?.markdown ? selection : undefined;
  const missingContext = selection !== undefined && !documentRange;
  const selectionLabel = useMemo(() => {
    if (!documentRange) return t.noSelection;
    const { source, start, end } = documentRange;
    const lines = source.slice(start, end).split(/\r\n|[\r\n]/).length;
    return t.selectedLines.replace('{count}', String(lines));
  }, [documentRange, t.noSelection, t.selectedLines]);
  const emptyLines = t.chatEmpty;
  const pickEmptyLine = () => emptyLines[Math.floor(Math.random() * emptyLines.length)] ?? emptyLines[0] ?? '';
  const [emptyLine, setEmptyLine] = useState(() => {
    try {
      const index = sessionStorage.getItem('lingfern-writing-quote');
      if (index !== null && emptyLines[Number(index)]) return emptyLines[Number(index)];
    } catch { /* The greeting works without session storage. */ }
    return pickEmptyLine();
  });
  useEffect(() => {
    if (!emptyLines.includes(emptyLine)) setEmptyLine(pickEmptyLine());
    else {
      try { sessionStorage.setItem('lingfern-writing-quote', String(emptyLines.indexOf(emptyLine))); }
      catch { /* Storage may be unavailable. */ }
    }
  }, [emptyLines, emptyLine]);
  const [history, setHistory] = useState<ConversationMessage[]>([]);
  const [view, setView] = useState<'chat' | 'settings' | 'extensions'>('chat');
  const [requestText, setRequestText] = useState('');
  const thread = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const viewSwitch = useRef<HTMLButtonElement>(null);
  const modelTrigger = useRef<HTMLButtonElement>(null);
  const returnToModel = useRef(false);
  const previousView = useRef(view);
  const pinThread = useRef(true);
  const [stream, setStream] = useState('');
  const [error, setError] = useState('');
  const [running, setRunning] = useState(false);
  const [applying, setApplying] = useState(false);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [undone, setUndone] = useState<{ proposal: Proposal; saved: WritingRevision }[]>([]);
  const [extensionItems, setExtensions] = useState<WritingExtension[]>([]);
  const [active, setActive] = useState<string[]>([]);
  const packs = useMemo(() => skillPacks(t, locale, removedSkills), [t, locale, removedSkills]);
  useLayoutEffect(() => {
    if (removedSkills?.length) setActive(ids => ids.some(id => removedSkills.includes(id)) ? ids.filter(id => !removedSkills.includes(id)) : ids);
  }, [removedSkills]);
  const [mcpResult, setMcpResult] = useState('');
  const [auto, setAuto] = useState(false);
  const [menu, setMenu] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const menuList = useRef<HTMLDivElement>(null);
  const controller = useRef<AbortController>(null);
  const lastPrompt = history.at(-2)?.content;
  const lastSkills = useRef<ReturnType<typeof skillsFor>>(undefined);
  const lastDocument = useRef<{ id: string; markdown: string; range?: DocumentSelection }>(undefined);
  useLayoutEffect(() => {
    const box = composer.current;
    const panel = box?.closest('.writing-chat');
    if (!box || !panel || view !== 'chat') return;
    const fit = () => {
      box.style.height = 'auto';
      box.style.height = Math.min(box.scrollHeight, Math.max(42, Math.min(panel.clientHeight * .32, 240))) + 'px';
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(panel);
    return () => observer.disconnect();
  }, [prompt, view]);
  useEffect(() => {
    const sub = liveQuery(() => readExtensions(profileId)).subscribe({ next: items => {
      setExtensions(items);
      setActive(ids => ids.filter(id => builtInSkills.some(item => item.id === id) || researchSkills.some(item => item.id === id) ||
        items.some(item => item.id === id && item.enabled && (item.kind === 'skill' || item.kind === 'rule'))));
    }, error: () => setError(t.error) });
    return () => sub.unsubscribe();
  }, [profileId, t.error]);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    if (!menu) return;
    requestAnimationFrame(() => menuList.current?.querySelector<HTMLButtonElement>('[role=menuitem]:not(:disabled)')?.focus());
    const outside = (event: PointerEvent) => {
      if (menuList.current?.contains(event.target as Node) || menuButton.current?.contains(event.target as Node)) return;
      setMenu(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setMenu(false);
      menuButton.current?.focus();
    };
    const stop = menuList.current && dismissOnScroll(menuList.current, () => {
      if (menuList.current?.contains(globalThis.document.activeElement)) menuButton.current?.focus({ preventScroll: true });
      setMenu(false);
    });
    globalThis.document.addEventListener('pointerdown', outside);
    globalThis.document.addEventListener('keydown', escape);
    return () => { stop?.(); globalThis.document.removeEventListener('pointerdown', outside); globalThis.document.removeEventListener('keydown', escape); };
  }, [menu]);
  useLayoutEffect(() => {
    if (previousView.current === view) return;
    previousView.current = view;
    const root = globalThis.document.documentElement;
    const mouse = root.hasAttribute('data-pointer-input') && !root.hasAttribute('data-touch-input');
    const chatTarget = returnToModel.current && modelTrigger.current ? modelTrigger : mouse ? composer : menuButton;
    (view === 'chat' ? chatTarget : viewSwitch).current?.focus({ preventScroll: true });
    if (view === 'chat') returnToModel.current = false;
  }, [view]);
  useEffect(() => {
    if (view === 'chat' && pinThread.current && thread.current) thread.current.scrollTop = thread.current.scrollHeight;
  }, [history, requestText, stream, proposals, view]);

  const installed = (skill: { id: string }) => !removedSkills?.includes(skill.id);
  function skillsFor(instruction: string) {
    const tokens = instruction.toLowerCase().match(/[\p{L}\p{N}-]{4,}/gu) ?? [];
    const custom = extensionItems.filter(item => item.enabled && (item.kind === 'skill' || item.kind === 'rule') &&
      (active.includes(item.id) || !active.length && auto && item.kind === 'skill' && tokens.some(token => (item.name + ' ' + item.description).toLowerCase().includes(token))));
    const text = active.length ? '' : instruction;
    const research = selectResearchSkills(active.includes(researchSkills[0].id) ? instruction : text, active).filter(installed);
    const builtIn = research.length && !active.length ? [] : selectBuiltInSkills(text, active, t.builtInSkills).filter(installed);
    return { builtIn, research, custom };
  }
  const preview = skillsFor(prompt);
  const previewSkills = [
    ...preview.builtIn.map(item => t.builtInSkills[item.purpose]),
    ...preview.research.map(item => researchTitle(item, locale)),
    ...preview.custom.map(item => item.name),
  ];

  async function generate(instruction: string, redo = false) {
    if (!activeModel || !instruction.trim() || running || fileQueue.current || blocked || proposals.length) return;
    const { provider, model } = activeModel;
    if (!credential) return;
    const key = credential.key;
    const previousDocument = lastDocument.current;
    if (redo ? previousDocument?.id !== document?.id || previousDocument?.markdown !== document?.markdown : missingContext) {
      setError(t.stale);
      return;
    }
    const range = redo ? previousDocument?.range : documentRange;
    const docs = document ? [{ id: document.id, title: document.title,
      markdown: range ? document.markdown.slice(range.start, range.end) : document.markdown,
    }] : [];
    const previousSkills = redo ? lastSkills.current : undefined;
    const skills = previousSkills ? {
      builtIn: previousSkills.builtIn.filter(installed),
      research: previousSkills.research.filter(installed),
      custom: previousSkills.custom.flatMap(({ id }) => extensionItems.filter(item => item.id === id && item.enabled)),
    } : skillsFor(instruction);
    const research = skills.research.length > 0;
    const requestedSkills = [
      ...[...skills.builtIn, ...skills.custom].map(({ name, content, files }) => ({
        name, content, references: files.filter(file => /\.(md|txt|csv)$/i.test(file.path)).map(file => ({ ...file, text: file.text.slice(0, 8000) })),
      })),
      ...skills.research.map(({ name, content }, index) => ({
        name, content, references: index ? [] : researchReferences(skills.research, instruction),
      })),
    ];
    const message: WritingMessage = { role: 'user', content: JSON.stringify({
      instruction, documents: docs, ...(!redo && mcpResult && { externalToolResult: mcpResult }),
      documentScope: range ? 'selection' : document ? 'current' : 'none',
      ...(research && { researchWorkspace }),
      requestedSkills,
    }) };
    // Omit previous document payloads from chat history.
    const previous = redo ? history.slice(0, -2) : history;
    const messages = [...previous.slice(-10).map(({ role, content }) => ({ role, content: content.slice(0, 16_000) })), message];
    if (message.content.length > writingMessageLimit || messages.reduce((size, item) => size + item.content.length, 0) > writingConversationLimit) {
      setError(t.contextLimit); return;
    }
    const operation = new AbortController();
    controller.current = operation;
    const sendingDraft = !redo && instruction === prompt;
    if (sendingDraft) setPrompt('');
    setRequestText(instruction); pinThread.current = true;
    setError(''); setStream(''); setRunning(true);
    try {
      const answer = await streamWriting({ provider, model, key, messages,
        ...(selectedEffort && { effort: selectedEffort, adaptive: effort?.adaptive }), attachments: redo ? [] : attachments, ...(activeModel.baseUrl ? { baseUrl: activeModel.baseUrl } : {}) }, operation.signal, setStream);
      operation.signal.throwIfAborted();
      let proposalCount: number | undefined;
      const parsed = writingAnswerProposals(answer);
      if (parsed.success) {
        if (research ? !researchAllowsEdits(skills.research, instruction)
          : skills.builtIn.length && !skills.builtIn.some(item => item.purpose === 'revision')) throw new Error('SCOPE');
        const used = new Set<string>();
        const next = parsed.data.map(item => {
          if (item.id === 'new') {
            if (research || skills.builtIn.length && range) throw new Error('SCOPE');
            return { id: crypto.randomUUID(), title: item.title ?? t.untitled, before: '', after: item.replacement, full: item.replacement };
          }
          if (!document || document.id !== item.id || used.has(item.id)) throw new Error('SCOPE');
          used.add(item.id);
          const row = document;
          const before = range ? row.markdown.slice(range.start, range.end) : row.markdown;
          const full = range ? row.markdown.slice(0, range.start) + item.replacement + row.markdown.slice(range.end) : item.replacement;
          return { id: row.id, base: row, title: row.title, before, after: item.replacement, full };
        });
        setProposals(next);
        proposalCount = next.length;
      }
      lastSkills.current = skills;
      lastDocument.current = document ? { id: document.id, markdown: document.markdown, range } : undefined;
      setHistory([...previous.slice(-10), { role: 'user', content: instruction }, { role: 'assistant', content: answer, proposalCount }]);
      setStream('');
      if (!redo) setAttachments([]);
      if (!redo && mcpResult) setMcpResult(current => current === mcpResult ? '' : current);
    } catch (error) {
      setStream('');
      if (sendingDraft) setPrompt(current => current || instruction);
      if (operation.signal.aborted) return;
      setError(providerFailureText(error, t, t.error));
    }
    finally { setRequestText(''); setRunning(false); controller.current = null; }
  }

  async function accept(changes: Proposal[]) {
    if (blocked || applying) return;
    setApplying(true); setError('');
    try {
      const edits = await Promise.all(changes.map(async ({ base, id, title, full }) => {
        const content = { ...(base ? writingFields(base) : { folder: '', deleted: false, title }), markdown: full };
        if (base?.docx) {
          const [{ exportWord }, { encodeWordSource }] = await Promise.all([import('./formats'), import('./wordRoundTrip')]);
          const word = await exportWord({ ...base, markdown: full });
          const docx = encodeWordSource(new Uint8Array(await word.arrayBuffer()));
          if (docx !== base.docx) return { id, expected: base.revision, content: { ...content, docx, originalDocx: base.originalDocx ?? base.docx } };
        }
        return { id, expected: base?.revision, content };
      }));
      const saved = await saveWritingEdits(profileId, edits);
      setUndone(changes.map((proposal, index) => ({ proposal, saved: saved[index] })));
      setProposals(prior => prior.filter(item => !changes.includes(item)));
      onApplied(saved);
    } catch (error) {
      setError(error instanceof Error && error.name === 'WordEditUnsupported' ? t.wordEditUnsupported
        : error instanceof Error && error.message === 'WRITING_CONFLICT' ? t.stale : t.saveError);
    }
    finally { setApplying(false); }
  }

  async function undoAccepted() {
    if (blocked || applying) return;
    setApplying(true); setError('');
    try {
      const restored = await saveWritingEdits(profileId, undone.map(({ proposal, saved }) => ({
        id: saved.id, expected: saved.revision, content: proposal.base ? writingFields(proposal.base) : { ...writingFields(saved), deleted: true },
      })));
      setUndone([]); onApplied(restored);
    } catch (error) { setError(error instanceof Error && error.message === 'WRITING_CONFLICT' ? t.stale : t.saveError); }
    finally { setApplying(false); }
  }

  function openModels(fromModelPicker = false) {
    returnToModel.current = fromModelPicker;
    setModelError('');
    setView('settings');
  }

  // Wait for the live query before enabling the new model.
  const [switching, setSwitching] = useState(false);
  useLayoutEffect(() => { setSwitching(false); }, [api.active?.id]);

  // A second tab or a key replacement can also change the recipient.
  const recipient = useRef(credential);
  useLayoutEffect(() => {
    const prior = recipient.current;
    recipient.current = credential;
    if (prior && (prior.id !== credential?.id || prior.provider !== credential.provider
      || prior.baseUrl !== credential.baseUrl || prior.key !== credential.key)) {
      controller.current?.abort();
      clearConversation();
    }
  }, [credential]);

  async function persistModel(id: string | undefined, next?: WritingModel[]) {
    if (id !== api.active?.id) setSwitching(true);
    try {
      if (next) await saveApiModels(profileId, models, next, id, 'writing');
      else await chooseApiModel(profileId, 'writing', id);
    } catch (error) {
      setSwitching(false);
      throw error;
    }
  }

  function chooseModel(value: string) {
    if (value === addModel) { openModels(true); return; }
    if (value !== selectedModel && availableModels.some(({ id }) => id === value)) {
      void persistModel(value).catch(() => setError(t.error));
    }
  }

  function changeEffort(level: string) {
    if (!selectedModel || switching || running || level === selectedEffort) return;
    const update = { modelId: selectedModel, level };
    setEffortUpdate(update);
    void writeApiSettings(profileId, prior => effectiveApiModel(prior, 'writing') !== selectedModel ? prior : {
      ...prior, writingEffort: level ? update : undefined,
    }).then(result => {
      const saved = (result.writingEffort?.level ?? '') === level;
      setEffortUpdate(current => current === update ? (saved ? { ...update, saved } : undefined) : current);
    }).catch(() => {
      setEffortUpdate(current => current === update ? undefined : current);
      setError(t.error);
    });
  }

  const modelOptions = availableModels.map(({ item, id, credential }) => ({
    value: id, keepOpen: Boolean(item.effort),
    label: availableModels.some(other => other.id !== id && other.item.model === item.model)
      ? item.model + ' · ' + credentialName(credential) : item.model,
  }));
  const modelLabel = modelOptions.find(option => option.value === selectedModel)?.label;
  const savedEffortLabel = effort?.levels.includes(savedEffort) ? savedEffort : '';
  const effortLevels = [...new Set(effort?.levels)];
  const defaultIndex = effortLevels.indexOf(effort?.defaultLevel ?? '');
  if (defaultIndex < 0) effortLevels.unshift('');
  const effortIndex = selectedEffort ? effortLevels.indexOf(selectedEffort) : Math.max(0, defaultIndex);
  const effortLabel = selectedEffort || (effort?.defaultLevel ? t.effortDefault + ' · ' + effort.defaultLevel : t.effortDefault);
  const canRegenerate = selectedModel && !switching && !running && !proposals.length && lastPrompt;
  const sendDisabled = switching || !prompt.trim() || blocked || readingFiles || missingContext || Boolean(proposals.length);
  const send = () => {
    if (sendDisabled || running || fileQueue.current) return;
    if (!credential) { openModels(); return; }
    void generate(prompt);
  };

  function clearConversation() {
    lastSkills.current = undefined;
    lastDocument.current = undefined;
    setActive([]); setMcpResult('');
    setHistory([]); setStream(''); setProposals([]); setUndone([]); setError('');
    setEmptyLine(pickEmptyLine());
    pinThread.current = true;
  }

  // Hide partial edit proposals while streaming.
  const streamDraft = stream.trimStart();
  const empty = !history.length && !requestText && !stream && !running && !error && !proposals.length;
  const proposalStream = streamDraft.startsWith('[') || streamDraft.startsWith('```');

  return <div className="writing-chat">
    <div className="writing-chat-header">
      <div className="writing-chat-title">
        {view !== 'chat' && <button type="button" ref={viewSwitch} className="button writing-icon-button" aria-label={t.back} title={t.back} onClick={() => setView('chat')}><WritingIcon name="back"/></button>}
        <h2>{view === 'chat' ? t.assistant : view === 'settings' ? t.models : t.extensions}</h2>
      </div>
      <div className="writing-chat-controls">
        {view === 'chat' && <div className="writing-chat-menu" onMouseDown={event => event.preventDefault()} onBlur={event => {
          if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setMenu(false);
        }}>
          <button type="button" ref={menuButton} className="button writing-icon-button" aria-label={t.assistantMenu} title={t.assistantMenu}
            aria-expanded={menu} aria-haspopup="menu" onClick={() => setMenu(value => !value)}><WritingIcon name="sliders"/></button>
          {menu && <div className="writing-chat-menu-list" role="menu" aria-label={t.assistantMenu} ref={menuList}
            onKeyDown={event => {
              if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
              const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role=menuitem]:not(:disabled)')];
              const index = buttons.indexOf(globalThis.document.activeElement as HTMLButtonElement);
              const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1
                : (index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
              event.preventDefault();
              buttons[next]?.focus();
            }}>
            <button type="button" role="menuitem" disabled={switching || running}
              onClick={() => { setMenu(false); openModels(); }}><WritingIcon name="sliders"/>{t.models}</button>
            <button type="button" role="menuitem"
              onClick={() => { setMenu(false); setView('extensions'); }}><WritingIcon name="puzzle"/>{t.extensions}</button>
            {(history.length > 0 || proposals.length > 0 || error) && <button type="button" role="menuitem" disabled={running || applying}
              onClick={() => { clearConversation(); setMenu(false); menuButton.current?.focus(); }}><WritingIcon name="trash"/>{t.reset}</button>}
          </div>}
        </div>}
        <button type="button" className="button writing-icon-button writing-dismiss" aria-label={t.close} title={t.close} onClick={onClose}><WritingIcon name="close"/></button>
      </div>
    </div>
    <div className="writing-chat-settings" hidden={view !== 'settings'}>
      <ModelSettings visible={view === 'settings'} profileId={profileId} t={t} api={apiCopy[locale]} credentials={credentials} models={models} activeModel={api.active?.id}
        onSave={(next, id) => persistModel(id, next)} onDone={() => setView('chat')} onError={() => setModelError(t.error)}/>
      {modelError && <p className="error" role="alert">{modelError}</p>}
    </div>
    <div className="writing-chat-settings" hidden={view !== 'extensions'}>
      <Extensions profileId={profileId} packs={packs} t={t} items={extensionItems} onDisable={id => setActive(ids => ids.filter(key => key !== id))}
        onContext={value => { setMcpResult(value); setView('chat'); }} onPrompt={value => {
          const next = prompt ? prompt + '\n' + value : value;
          if (next.length > 8000) return false;
          setPrompt(next); setView('chat'); return true;
        }}/>
      {extensionItems.some(item => item.enabled && item.kind === 'skill') &&
        <button type="button" className="button writing-extension-auto" aria-pressed={auto} onClick={() => setAuto(!auto)}>{t.auto}</button>}
    </div>
    <div className="writing-chat-thread" ref={thread} hidden={view !== 'chat'} role="log" aria-label={t.assistant}
      data-empty={empty || undefined}
      onScroll={event => { const viewport = event.currentTarget; pinThread.current = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight < 48; }}>
      {empty && <div className="writing-chat-empty">
        <AssistantMark animated/>
        <EmptyQuote text={emptyLine} resizing={resizing}/>
      </div>}
      {history.map((item, index) => <div className="writing-chat-message" key={index} data-role={item.role} dir="auto">
        {item.proposalCount !== undefined ? t.edit : item.role === 'assistant' ? <Suspense fallback={item.content}><AssistantReply text={item.content}/></Suspense> : item.content}
      </div>)}
      {requestText && <div className="writing-chat-message" data-role="user" dir="auto">{requestText}</div>}
      {stream && !proposalStream && <div className="writing-chat-message" data-role="assistant" dir="auto">{stream}</div>}
      {running && (!stream || proposalStream) && <p role="status" className="writing-chat-status"><AssistantMark thinking/><span>{t.running}</span></p>}
      {error && <p className="error" role="alert">{error}</p>}
      {proposals.map(proposal => <article className="writing-proposal" key={proposal.id}>
        <h3 dir="auto">{proposal.title}</h3>
        <WritingDiff before={proposal.before} after={proposal.after} t={t}/>
        <div className="writing-actions"><button className="primary" disabled={blocked || applying} onClick={() => void accept([proposal])}>{t.accept}</button><button className="button" disabled={applying} onClick={() => setProposals(items => items.filter(item => item !== proposal))}>{t.reject}</button></div>
      </article>)}
      {(proposals.length > 1 || undone.length > 0 || canRegenerate) && <div className="writing-actions writing-chat-replies">
        {proposals.length > 1 && <button className="primary" disabled={blocked || applying} onClick={() => void accept(proposals)}>{t.acceptAll}</button>}
        {undone.length > 0 && <button className="button" disabled={blocked || applying} onClick={() => void undoAccepted()}>{t.undo}</button>}
        {canRegenerate && <button type="button" className="button" disabled={blocked || readingFiles} onClick={() => void generate(lastPrompt, true)}>{t.regenerate}</button>}
      </div>}
    </div>
    <form autoComplete="off" className="writing-chat-compose" hidden={view !== 'chat'} onSubmit={event => { event.preventDefault(); send(); }}
      onDragOver={event => { if (!event.dataTransfer.types.includes('Files')) return; event.preventDefault(); event.stopPropagation(); event.dataTransfer.dropEffect = 'copy'; }}
      onDrop={event => {
        const files = [...(event.dataTransfer.files ?? [])];
        if (!files.length) return;
        event.preventDefault();
        event.stopPropagation();
        addFiles(files);
      }}>
      {selection !== undefined && <div className="writing-selection" role="status">
        <WritingIcon name="document"/>
        <span>{selectionLabel}</span>
      </div>}
      {mcpResult && <button className="button" type="button" onClick={() => setMcpResult('')}>{t.remove} · {t.mcp}</button>}
      {attachments.length > 0 && <ul className="writing-attachments" aria-label={t.attachFiles}>
        {attachments.map((attachment, index) => <li key={attachment.name + index} className="writing-attachment-chip">
          <WritingIcon name={attachment.kind === 'image' ? 'image' : 'document'}/>
          <span dir="auto">{attachmentLabel(attachment)}</span>
          <button type="button" className="button writing-icon-button" aria-label={`${t.remove}: ${attachment.name}`} disabled={running || readingFiles}
            onClick={() => setAttachments(items => items.filter((_, position) => position !== index))}><WritingIcon name="close"/></button>
        </li>)}
      </ul>}
      <SkillInput t={t} groups={packs} input={composer} prompt={prompt} setPrompt={setPrompt} items={extensionItems}
        active={active} setActive={setActive} preview={previewSkills} running={running} send={send} addFiles={addFiles} readingFiles={readingFiles}
        modelPicker={!availableModels.length ? <button type="button" ref={modelTrigger} className="button writing-add-model" aria-label={t.addModel} title={t.addModel} onClick={() => openModels(true)}>
          <WritingIcon name="sliders"/><span>{t.addModel}</span>
        </button>
            : <SettingsPicker variant="field" triggerRef={modelTrigger} label={t.chooseModel} disabled={running || !!proposals.length} pending={switching}
              value={selectedModel} display={modelLabel ?? t.chooseModel} displayDetail={effort ? savedEffortLabel : undefined}
              options={[...modelOptions, { value: addModel, label: t.addModel }]}
              footer={modelOptions.some(option => option.keepOpen) ? (effort ? <div className="writing-model-effort" role="group" aria-label={t.effort}>
                <div className="writing-effort-heading"><span>{t.effort}</span><bdi>{effortLabel}</bdi></div>
                <div className="writing-effort-slider" style={{ '--effort-progress': `${effortIndex / Math.max(1, effortLevels.length - 1) * 100}%` } as CSSProperties}>
                  <div className="writing-effort-track" aria-hidden="true">{effortLevels.map(level => <span key={level}/>)}</div>
                  <input type="range" min={0} max={effortLevels.length - 1} step={1} value={effortIndex} tabIndex={0}
                    aria-label={t.effort} aria-valuetext={effortLabel} disabled={switching}
                    onPointerDown={event => event.currentTarget.focus({ preventScroll: true })}
                    onChange={event => changeEffort(effortLevels[event.currentTarget.valueAsNumber])}/>
                </div>
                <button className="button writing-icon-button" type="button" aria-label={`${t.restore} · ${t.effortDefault}`}
                  title={`${t.restore} · ${t.effortDefault}`} aria-disabled={!selectedEffort || switching} tabIndex={0}
                  onMouseDown={event => event.preventDefault()} onClick={() => changeEffort('')}><WritingIcon name="restore"/></button>
              </div> : null) : undefined}
              onChange={chooseModel}/>}
        submitButton={running ? <button key="stop" type="button" className="primary writing-icon-button" aria-label={t.stop} title={t.stop} onClick={event => { event.preventDefault(); controller.current?.abort(); }}><WritingIcon name="stop"/></button>
          : <button key="send" type="submit" className="primary writing-icon-button" aria-label={t.send} title={t.send} disabled={sendDisabled}><WritingIcon name="send"/></button>}/>
    </form>
  </div>;
}

export default memo(Assistant);
