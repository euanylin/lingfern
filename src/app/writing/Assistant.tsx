import { liveQuery } from 'dexie';
import { lazy, memo, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { saveWritingEdits } from '../../data/writing';
import { removeChat, saveChat, type Conversation } from '../../data/assistantChats';
import { writingFields, type WritingRevision } from '../../shared/writing';
import { writingMessageLimit, writingConversationLimit, writingAnswerProposals, type WritingMessage, type WritingAttachment } from '../../shared/writingAi';
import { addAttachments, attachmentLabel, type AttachmentFailure } from './attachments';
import { AssistantHeader } from './AssistantHeader';
import { ChatHistory } from './ChatHistory';
import { AssistantModelPicker, AssistantModelSettings, useAssistantModels } from '../api/AssistantModels';
import { WritingIcon } from './WritingIcon';
import { AssistantMark } from './AssistantMark';
import { EmptyQuote } from './EmptyQuote';
import { WritingDiff } from './WritingDiff';
import { skillPacks } from './skillPacks';
import { SkillInput, useComposerHeight } from './SkillInput';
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

const AssistantReply = lazy(() => import('./AssistantReply').catch(() => ({ default: ({ text }: { text: string }) => text })));

function Assistant({ profileId, removedSkills, locale, document, selection, blocked, t, onApplied, onClose, resizing, onReady }: {
  profileId: string; removedSkills?: string[]; locale: Locale; document?: WritingRevision; selection?: DocumentSelection | null;
  blocked: boolean; t: WritingCopy; onApplied: (rows: WritingRevision[]) => void;
  resizing: boolean; onClose: () => void; onReady: (ready: boolean) => void;
}) {
  const [error, setError] = useState('');
  const api = useAssistantModels(profileId, () => setError(t.error));
  const { switching, selectedModel, selectedEffort } = api;
  useLayoutEffect(() => { if (api.ready) onReady(true); }, [api.ready, onReady]);
  const activeModel = api.active?.item;
  const credential = api.active?.credential;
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
      if (currentDocument.current !== document?.id) return;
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
  const [chat, setChat] = useState<Conversation>();
  const history = chat?.messages ?? [];
  const scope = { profileId, area: 'writing' as const, target: document?.id };
  const currentDocument = useRef(document?.id);
  const [savingChat, setSavingChat] = useState(false);
  const [unsaved, setUnsaved] = useState(false);
  const [view, setView] = useState<'chat' | 'settings' | 'extensions' | 'history'>('chat');
  const [requestText, setRequestText] = useState('');
  const thread = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const viewSwitch = useRef<HTMLButtonElement>(null);
  const modelTrigger = useRef<HTMLButtonElement>(null);
  const returnToModel = useRef(false);
  const previousView = useRef(view);
  const pinThread = useRef(true);
  const [stream, setStream] = useState('');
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
  const menuButton = useRef<HTMLButtonElement>(null);
  const controller = useRef<AbortController>(null);
  const lastPrompt = history.at(-2)?.content;
  const lastSkills = useRef<ReturnType<typeof skillsFor>>(undefined);
  const lastDocument = useRef<{ id: string; markdown: string; range?: DocumentSelection }>(undefined);
  // Live actions keep their revision checks and never come from persisted text.
  const sessions = useRef(new Map<string, {
    prompt: string; proposals: Proposal[]; undone: typeof undone;
    skills: typeof lastSkills.current; document: typeof lastDocument.current;
  }>());
  useComposerHeight(composer, prompt, view === 'chat');
  useEffect(() => {
    const sub = liveQuery(() => readExtensions(profileId)).subscribe({ next: items => {
      setExtensions(items);
      setActive(ids => ids.filter(id => builtInSkills.some(item => item.id === id) || researchSkills.some(item => item.id === id) ||
        items.some(item => item.id === id && item.enabled && (item.kind === 'skill' || item.kind === 'rule'))));
    }, error: () => setError(t.error) });
    return () => sub.unsubscribe();
  }, [profileId, t.error]);
  useLayoutEffect(() => () => controller.current?.abort(), []);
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

  async function persist(item: Conversation) {
    setSavingChat(true);
    try {
      const keys = api.credentials.map(row => row.key).filter(key => key.length >= 4);
      const messages = item.messages.map(line => ({
        role: line.role, proposalCount: line.proposalCount,
        content: keys.reduce((text, key) => text.replaceAll(key, '••••'), line.content),
      }));
      await saveChat(scope, { ...item, messages });
      if (currentDocument.current === scope.target) setUnsaved(false);
    } catch { if (currentDocument.current === scope.target) setUnsaved(true); }
    finally { setSavingChat(false); }
  }

  async function generate(instruction: string, redo = false) {
    if (!activeModel || !instruction.trim() || running || savingChat || fileQueue.current || blocked || proposals.length) return;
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
    const canPropose = research ? researchAllowsEdits(skills.research, instruction)
      : !skills.builtIn.length || skills.builtIn.some(item => item.purpose === 'revision');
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
      ...(!canPropose && { responseMode: 'chat only' }),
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
        ...(selectedEffort && { effort: selectedEffort, adaptive: activeModel.effort?.adaptive }), attachments: redo ? [] : attachments, ...(activeModel.baseUrl ? { baseUrl: activeModel.baseUrl } : {}) }, operation.signal, setStream);
      operation.signal.throwIfAborted();
      let proposalCount: number | undefined;
      const parsed = writingAnswerProposals(answer);
      if (parsed.success) {
        if (!canPropose) throw new Error('SCOPE');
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
      // History may display the proposed wording, but cannot replay an edit command.
      const content = parsed.success ? parsed.data.map(item => item.replacement).join('\n\n') || t.edit : answer;
      const transcript: ConversationMessage[] = [...previous, { role: 'user', content: instruction }, { role: 'assistant', content, proposalCount }];
      const completed = { id: chat?.id ?? crypto.randomUUID(), updated: Date.now(), messages: transcript };
      setChat(completed);
      void persist(completed);
      setStream('');
      if (!redo) setAttachments([]);
      if (!redo && mcpResult) setMcpResult(current => current === mcpResult ? '' : current);
    } catch (error) {
      setStream('');
      if (sendingDraft && currentDocument.current === scope.target) setPrompt(current => current || instruction);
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
      if (currentDocument.current === scope.target || saved.some(item => item.id === currentDocument.current)) {
        setUndone(changes.map((proposal, index) => ({ proposal, saved: saved[index] })));
      }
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
    setView('settings');
  }

  // Changing documents must not remount an open model or extension form.
  useLayoutEffect(() => {
    const previous = currentDocument.current;
    currentDocument.current = document?.id;
    if (previous === document?.id) return;
    controller.current?.abort();
    sessions.current.clear();
    if (view === 'history') setView('chat');
    if (!previous && !chat && !running) return;
    resetConversation();
    setPrompt(''); setAttachments([]);
    // A proposal can create the first document. Keep its guarded undo action.
    if (!previous && undone.some(item => item.saved.id === document?.id)) setUndone(undone);
  }, [document?.id]);

  // A second tab or a key replacement can also change the recipient.
  const recipient = useRef(credential);
  useLayoutEffect(() => {
    const prior = recipient.current;
    recipient.current = credential;
    if (prior && (prior.id !== credential?.id || prior.provider !== credential.provider
      || prior.baseUrl !== credential.baseUrl || prior.key !== credential.key)) {
      controller.current?.abort();
      sessions.current.clear();
      resetConversation();
    }
  }, [credential]);

  const canRegenerate = selectedModel && !switching && !running && !!lastSkills.current && !proposals.length && lastPrompt;
  const sendDisabled = switching || savingChat || !prompt.trim() || blocked || readingFiles || missingContext || Boolean(proposals.length);
  const send = () => {
    if (sendDisabled || running || fileQueue.current) return;
    if (!credential) { openModels(); return; }
    void generate(prompt);
  };

  function resetConversation() {
    lastSkills.current = undefined;
    lastDocument.current = undefined;
    setActive([]); setMcpResult('');
    setChat(undefined); setStream(''); setProposals([]); setUndone([]); setError(''); setUnsaved(false);
    setEmptyLine(pickEmptyLine());
    pinThread.current = true;
  }

  const busy = running || applying || readingFiles || switching || savingChat;
  function switchChat(next?: Conversation) {
    if (busy || unsaved) return;
    if (chat && chat.id === next?.id && chat.updated === next.updated) { setView('chat'); return; }
    if (chat) sessions.current.set(chat.id, {
      prompt, proposals, undone, skills: lastSkills.current, document: lastDocument.current,
    });
    resetConversation();
    const session = next && chat?.id !== next.id ? sessions.current.get(next.id) : undefined;
    setChat(next); setPrompt(session?.prompt ?? ''); setAttachments([]);
    setProposals(session?.proposals ?? []); setUndone(session?.undone ?? []);
    lastSkills.current = session?.skills;
    lastDocument.current = session?.document;
    setView('chat');
    if (view === 'chat') composer.current?.focus({ preventScroll: true });
  }

  async function clearConversation() {
    if (busy) return;
    setSavingChat(true);
    try {
      if (chat) {
        await removeChat(scope, chat.id);
        sessions.current.delete(chat.id);
      }
      resetConversation();
    } catch { setError(t.error); }
    finally { setSavingChat(false); }
  }

  // Hide partial edit proposals while streaming.
  const streamDraft = stream.trimStart();
  const empty = !history.length && !requestText && !stream && !running && !error && !proposals.length;
  const proposalStream = streamDraft.startsWith('[') || streamDraft.startsWith('```');

  return <div className="writing-chat">
    <AssistantHeader t={t} title={view === 'chat' ? t.assistant : view === 'history' ? t.chatHistory : view === 'settings' ? t.models : t.extensions}
      busy={busy || unsaved} onNew={() => switchChat()} onHistory={() => setView('history')}
      menuButton={menuButton} viewSwitch={viewSwitch} onBack={view === 'chat' ? undefined : () => setView('chat')} onClose={onClose}>
      <button type="button" role="menuitem" disabled={switching || running}
        onClick={() => openModels()}><WritingIcon name="sliders"/>{t.models}</button>
      <button type="button" role="menuitem" onClick={() => setView('extensions')}><WritingIcon name="puzzle"/>{t.extensions}</button>
      {(history.length > 0 || proposals.length > 0 || error) && <button type="button" role="menuitem" disabled={busy}
        onClick={() => void clearConversation()}><WritingIcon name="trash"/>{t.reset}</button>}
    </AssistantHeader>
    {view === 'history' && <ChatHistory scope={scope} current={chat} locale={locale} disabled={busy} onChoose={switchChat}/>}
    <AssistantModelSettings api={api} t={t} locale={locale} visible={view === 'settings'} onDone={() => setView('chat')}/>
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
        {item.proposalCount !== undefined
          ? index === history.length - 1 && proposals.length ? t.edit : <details><summary>{t.edit}</summary>{item.content}</details>
          : item.role === 'assistant' ? <Suspense fallback={item.content}><AssistantReply text={item.content}/></Suspense> : item.content}
      </div>)}
      {requestText && <div className="writing-chat-message" data-role="user" dir="auto">{requestText}</div>}
      {stream && !proposalStream && <div className="writing-chat-message" data-role="assistant" dir="auto">{stream}</div>}
      {running && (!stream || proposalStream) && <p role="status" className="writing-chat-status"><AssistantMark thinking/><span>{t.running}</span></p>}
      {error && <p className="error" role="alert">{error}</p>}
      {unsaved && chat && <p className="error" role="alert">{t.chatSaveFailed}{' '}
        <button className="button" disabled={savingChat} type="button" onClick={() => void persist(chat)}>{t.retry}</button></p>}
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
        modelPicker={<AssistantModelPicker api={api} t={t} disabled={running || !!proposals.length} trigger={modelTrigger} onOpen={() => openModels(true)}/>}
        submitButton={running ? <button key="stop" type="button" className="primary writing-icon-button" aria-label={t.stop} title={t.stop} onClick={event => { event.preventDefault(); controller.current?.abort(); }}><WritingIcon name="stop"/></button>
          : <button key="send" type="submit" className="primary writing-icon-button" aria-label={t.send} title={t.send} disabled={sendDisabled}><WritingIcon name="send"/></button>}/>
    </form>
  </div>;
}

export default memo(Assistant);
