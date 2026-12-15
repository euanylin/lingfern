import { liveQuery } from 'dexie';
import { lazy, memo, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { saveWritingEdits } from '../../data/writing';
import { removeChat, saveChat, type Conversation } from '../../data/assistantChats';
import { writingFields, type WritingRevision } from '../../shared/writing';
import { assistantTurn } from '../api/turn';
import { writingSkillLabels, writingSkillRun, writingSkills } from './skillContext';
import { messages } from '../../locales';
import { assistantSource, formatOnlyRequest, writingPlan, writingWindow, writingFormatRequest, writingReadOnly, splitChatExhibits, showsChatExhibit, type ChatExhibit, type WritingFormat, type WritingMessage, type WritingAttachment } from '../../shared/writingAi';
import { addAttachments, attachmentLabel, type AttachmentFailure } from './attachments';
import { AssistantHeader } from './AssistantHeader';
import { ChatHistory } from './ChatHistory';
import { AssistantModelPicker, AssistantModelSettings, useAssistantModels } from '../api/AssistantModels';
import { WritingIcon } from './WritingIcon';
import { AssistantMark } from './AssistantMark';
import { EmptyQuote } from './EmptyQuote';
import type { WritingDiffProps } from './WritingDiff';
import { downloadTextFile } from '../downloadTextFile';
import { fileStem } from './files';
import { skillPacks } from './skillPacks';
import { SkillInput, useComposerHeight } from './SkillInput';
import { Extensions } from './Extensions';
import { readExtensions, type WritingExtension } from './extensionStore';
import { builtInSkills, selectBuiltInSkills } from './builtInSkills';
import { researchSkills, researchAllowsEdits, selectResearchSkills } from './researchSkills';
import type { Locale } from '../../shared/locale';
import { providerFailureText } from '../api/provider';
import type { WritingCopy } from './copy';
import type { DocumentSelection } from './offsets';
import './assistant.css';

type ConversationMessage = WritingMessage & { proposalCount?: number };
type Proposal = {
  id: string; base?: WritingRevision; title: string; before: string; after: string; full: string;
  format?: WritingFormat; word?: DocumentSelection['word']; start?:number; end?:number; alternative?:boolean; summary?:string;
};

const AssistantReply = lazy(() => import('./AssistantReply').catch(() => ({ default: ({ text }: { text: string }) => text })));
const WritingDiff = memo(lazy(() => import('./WritingDiff').catch(() => ({
  default: (props: WritingDiffProps) => <pre>{'text' in props ? props.text : props.before+'\n\n'+props.after}</pre>,
}))));

function ProposalHistory({title,text}: {title:string; text:string}) {
  const [open,setOpen] = useState(false);
  return <details onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>{title}</summary>
    {open ? <Suspense fallback={text}><WritingDiff text={text}/></Suspense> : text}
  </details>;
}

function formatSummary(format: WritingFormat, t: WritingCopy) {
  const align = { left: t.wordAlignLeft, center: t.wordAlignCenter, right: t.wordAlignRight, justify: t.wordAlignJustify };
  const mark = (on: boolean | undefined, label: string) => on === undefined ? '' : label + (on ? '' : ' ×');
  return [
    format.font && t.wordFont + ' ' + format.font,
    format.size !== undefined && t.wordFontSize + ' ' + format.size,
    mark(format.bold, t.fmtBold), mark(format.italic, t.fmtItalic), mark(format.underline, t.fmtUnderline), mark(format.strike, t.fmtStrike),
    format.align && align[format.align],
  ].filter(Boolean).join(' · ');
}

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
  const fileGeneration = useRef(0);
  function clearAttachments() {
    fileGeneration.current++;
    fileQueue.current = undefined;
    attachCurrent.current = [];
    setReadingFiles(false); setAttachments([]);
  }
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
    const generation = fileGeneration.current;
    const pending = (fileQueue.current ?? Promise.resolve()).then(async () => {
      if (generation !== fileGeneration.current) return;
      const { items, failure } = await addAttachments(attachCurrent.current, files);
      if (generation !== fileGeneration.current) return;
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
  const latest = useRef({ revision: document?.revision, blocked });
  useLayoutEffect(() => { latest.current = { revision: document?.revision, blocked }; }, [document?.revision, blocked]);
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
  const [running, setRunning] = useState(false);
  const [applying, setApplying] = useState(false);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [undone, setUndone] = useState<{ proposal: Proposal; saved: WritingRevision }[]>([]);
  const [extensionItems, setExtensions] = useState<WritingExtension[]>([]);
  const [active, setActive] = useState<string[]>([]);
  const packs = useMemo(() => skillPacks(t, removedSkills), [t, removedSkills]);
  useLayoutEffect(() => {
    if (removedSkills?.length) setActive(ids => ids.some(id => removedSkills.includes(id)) ? ids.filter(id => !removedSkills.includes(id)) : ids);
  }, [removedSkills]);
  const [mcpResult, setMcpResult] = useState('');
  const [auto, setAuto] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const controller = useRef<AbortController>(null);
  const lastPrompt = history.at(-2)?.content;
  const lastSkills = useRef<ReturnType<typeof skillsFor> & {run?:ReturnType<typeof writingSkillRun>}>(undefined);
  const lastDocument = useRef<{ id: string; revision: string; range?: DocumentSelection }>(undefined);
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
    const viewport = thread.current;
    if (view !== 'chat' || !viewport) return;
    const follow = () => { if (pinThread.current) viewport.scrollTop = viewport.scrollHeight; };
    follow();
    // The Markdown renderer loads on demand and can change the card height.
    if (!proposals.length) return;
    const resize = new ResizeObserver(follow);
    viewport.querySelectorAll('.writing-proposals').forEach(card=>resize.observe(card));
    return () => resize.disconnect();
  }, [history, requestText, proposals, view]);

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
  const previewSkills = writingSkillLabels(preview);
  const run = !prompt.trim() && active.length && !missingContext
    ? writingSkillRun(preview,installed,!!document?.markdown.slice(documentRange?.start,documentRange?.end).trim(),
      !!attachments.length || !!mcpResult) : undefined;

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
    const selectedRun = redo ? lastSkills.current?.run : run;
    if (redo && selectedRun && !canRepeatTask) return;
    if (!activeModel || !instruction.trim() && !selectedRun || running || applying || switching || savingChat || fileQueue.current || blocked || controller.current) return;
    const { provider, model } = activeModel;
    if (!credential) return;
    const key = credential.key;
    const previousDocument = lastDocument.current;
    if (redo ? previousDocument?.id !== document?.id || previousDocument?.revision !== document?.revision : missingContext) {
      setError(t.stale);
      return;
    }
    const range = redo ? previousDocument?.range : documentRange;
    const source = assistantSource(document ? range ? document.markdown.slice(range.start, range.end) : document.markdown : '');
    const docs = document ? [{ id: document.id, title: document.title, markdown: source.markdown }] : [];
    const previousSkills = redo ? lastSkills.current : selectedRun?.skills;
    const skills = previousSkills ? {
      builtIn: previousSkills.builtIn.filter(installed),
      research: previousSkills.research.filter(installed),
      custom: previousSkills.custom.flatMap(({ id }) => extensionItems.filter(item => item.id === id && item.enabled)),
    } : skillsFor(instruction);
    const research = skills.research.length > 0;
    const adviceSkill = !!skills.builtIn.length && skills.builtIn.every(item => item.purpose !== 'revision');
    const manualRead = active.length > 0 && (research ? !researchAllowsEdits(skills.research) : adviceSkill);
    const readOnly = selectedRun ? selectedRun.readOnly : manualRead || writingReadOnly(instruction);
    const formatting = !selectedRun && writingFormatRequest.test(instruction);
    const loadSkills = writingSkills(skills,installed,selectedRun ? '' : instruction);
    const label = selectedRun?.label ?? instruction;
    const partial = JSON.stringify(docs).length > 74_000;
    const validProposal = (item: Proposal) => item.base ? item.base.revision === document?.revision &&
      (!range || item.start === range.start && item.end === range.end) : !range;
    const pending = proposals.map((item,index) => validProposal(item)
      ? {choice:index+1,title:item.title,after:(item.summary ?? item.after).slice(0,1200)} : {choice:index+1,stale:true});
    const canUndo = !range && undone.length > 0 && undone.every(item => item.saved.revision === document?.revision);
    const lastEdit = canUndo && undone[0].proposal;
    const context = {
      ...(lastEdit && {lastEdit:lastEdit.summary ?? {before:lastEdit.before.slice(0,600),after:lastEdit.after.slice(0,600)}}),
      instruction:selectedRun?.instruction ?? instruction, ...(selectedRun && {skillOnly:true}), locale, module:'writing',
      canUndo, ...(pending.length && {pending}), ...(!redo && mcpResult && { externalToolResult: mcpResult }),
      ...(!redo && attachments.length && { attachedFiles: attachments.map(({ kind, name }) => ({ kind, name })) }),
      documentScope: range ? 'selection' : document ? 'current' : 'none',
      ...(formatting && { formatRequest: true }),
      ...(readOnly && { responseMode: 'chat only' }),
    };
    // Omit previous document payloads from chat history.
    const previous = redo ? history.slice(0, -2) : history;
    const keys = api.credentials.map(row => row.key);
    const operation = new AbortController();
    const signal = AbortSignal.any([operation.signal, AbortSignal.timeout(115_000)]);
    controller.current = operation;
    const sendingDraft = !redo && instruction === prompt;
    if (sendingDraft) setPrompt('');
    setRequestText(label); pinThread.current = true;
    setError(''); setRunning(true);
    try {
      const wordFormat = document?.docx && (!range || range.word)
        ? await import('./wordFormatActions').then(({readWordFormat}) => readWordFormat(document,range?.word)).catch(() => undefined)
        : undefined;
      signal.throwIfAborted();
      if (latest.current.blocked || latest.current.revision !== document?.revision) throw Error('WRITING_CONFLICT');
      const prior = previous.map(item => item.proposalCount ? {role:item.role,content:t.edit} : item);
      const plan = await assistantTurn({
        path:'/api/writing/generate', signal, keys, history:prior, stale:'WRITING_CONFLICT',partial,
        connection:{provider,model,key,baseUrl:activeModel.baseUrl,attachments:redo ? [] : attachments,
          ...(selectedEffort && {effort:selectedEffort,adaptive:activeModel.effort?.adaptive})},
        current:() => controller.current === operation && currentDocument.current === scope.target
          && !latest.current.blocked && latest.current.revision === document?.revision,
        context:turn => ({...context,wordFormat,...loadSkills(turn.skills),
          documents:partial ? docs.map(({markdown,...meta}) => ({...meta,...writingWindow(markdown,turn.read?.offset)})) : docs}),
        parse:(raw,turn) => writingPlan(raw,docs[0],readOnly,partial ? writingWindow(source.markdown,turn.read?.offset) : undefined),
      });
      signal.throwIfAborted();
      let proposalCount: number | undefined;
      const exhibits: ChatExhibit[] = [];
      const applied = messages('structure')[locale].applied;
      let reply = plan.kind === 'answer' ? plan.text : '';
      if (plan.kind === 'previous') {
        if (selectedRun) throw Error('SCOPE');
        const chosen = plan.choice ? proposals.slice(plan.choice-1,plan.choice) : proposals;
        if (plan.intent === 'undo') {
          if (!canUndo) throw Error('SCOPE');
          if (!await undoAccepted()) return;
          reply = applied + ' · ' + t.undo;
        } else {
          if (!chosen.length || !chosen.every(validProposal) || plan.intent === 'accept' && chosen.length > 1 && chosen.some(item=>item.alternative)) throw Error('SCOPE');
          if (plan.intent === 'reject') {
            setProposals(items => items.filter(item => !chosen.includes(item)));
            reply = t.reject;
          } else {
            if (!await accept(chosen,operation)) return;
            reply = applied;
          }
        }
      }
      if (plan.kind === 'changes') {
        if (selectedRun && plan.rows.some(item=>item.id!==document?.id || item.format)) throw Error('SCOPE');
        if (plan.legacy && (adviceSkill && !formatting || research && !researchAllowsEdits(skills.research))) throw Error('SCOPE');
        const next: Proposal[] = [];
        const selection = {start:range?.start,end:range?.end,alternative:plan.alternatives};
        for (const item of plan.rows) {
          if (item.format) {
            if (!document || document.id !== item.id || (range && !range.word)) throw new Error('SCOPE');
            if (wordFormat && Object.entries(item.format).every(([field,value]) => Reflect.get(wordFormat,field) === value)) continue;
            next.push({ ...selection, id: document.id, base: document, title: document.title, before: range ? source.markdown : t.document,
              after: formatSummary(item.format, t), full: document.markdown, format: item.format, word: range?.word });
            continue;
          }
          if (item.replacement === undefined || formatOnlyRequest(instruction)) throw new Error('SCOPE');
          const beforeText = item.id === 'new' ? '' : source.markdown;
          const split = splitChatExhibits(item.replacement, beforeText);
          exhibits.push(...split.exhibits);
          const replacement = split.exhibits.length ? split.text : item.replacement;
          if (!replacement && split.exhibits.length) continue;
          if (item.id === 'new') {
            if (research || range || !replacement.trim()) throw new Error('SCOPE');
            next.push({ id: crypto.randomUUID(), title: item.title ?? t.untitled, before: '', after: replacement, full: replacement });
            continue;
          }
          if (!document || document.id !== item.id) throw new Error('SCOPE');
          if (replacement === beforeText) continue;
          if (!range && !replacement.trim()) throw new Error('SCOPE');
          const restored = source.restore(replacement);
          const full = range ? document.markdown.slice(0, range.start) + restored + document.markdown.slice(range.end) : restored;
          next.push({ ...selection, id: document.id, base: document, title: document.title, before: beforeText, after: replacement, full,
            summary:item.changeSummary?.slice(0,1200) });
        }
        if (!next.length && !exhibits.length) reply = messages('structure')[locale].noChange;
        if (next.length) {
          const direct = plan.intent !== 'suggest' && next.length === 1 && !exhibits.length
            && !!next[0].after.trim() && (!next[0].base || next[0].full.trim().length > 0);
          if (direct) {
            if (!await accept(next,operation)) { setProposals(next); return; }
            setProposals([]);
            reply = applied;
          } else {
            setProposals(next);
            proposalCount = next.length;
            reply = next.map(item => item.summary ?? item.after).join('\n\n') || t.edit;
          }
        }
      }
      lastSkills.current = {...skills,run:selectedRun};
      if (selectedRun && !redo) setActive(current=>current===active ? [] : current);
      lastDocument.current = document ? { id: document.id, revision: document.revision, range } : undefined;
      // History may display the proposed wording, but cannot replay an edit command.
      const drawn = exhibits.map(item => item.lang === 'html' || item.lang === 'md' ? item.body : '```' + item.lang + '\n' + item.body + '\n```').join('\n\n');
      reply = drawn || reply;
      const transcript: ConversationMessage[] = [...previous, { role: 'user', content: label }, { role: 'assistant', content: reply, proposalCount }];
      const completed = { id: chat?.id ?? crypto.randomUUID(), updated: Date.now(), messages: transcript };
      setChat(completed);
      void persist(completed);
      if (!redo) setAttachments([]);
      if (!redo && mcpResult) setMcpResult(current => current === mcpResult ? '' : current);
    } catch (error) {
      if (sendingDraft && currentDocument.current === scope.target) setPrompt(current => current || instruction);
      if (operation.signal.aborted) return;
      setError(error instanceof Error && error.message === 'WRITING_CONFLICT' ? t.stale
        : error instanceof Error && error.message === 'UNCONFIRMED_RESULT' ? messages('structure')[locale].noChange
        : error instanceof Error && ['SCOPE','INVALID_RESPONSE','INVALID_TOOL','WRITING_PATCH'].includes(error.message) ? t.editRejected
        : error instanceof Error && error.message === 'CONTEXT' ? t.contextLimit : providerFailureText(error, t, t.error));
    }
    finally { setRequestText(''); setRunning(false); controller.current = null; }
  }

  async function accept(changes: Proposal[], operation?: AbortController) {
    if (blocked || applying || (running && (!operation || operation !== controller.current))) return false;
    setApplying(true); setError('');
    try {
      const current = () => (!operation || !operation.signal.aborted && operation === controller.current) && currentDocument.current === scope.target && !latest.current.blocked &&
        changes.every(item => !item.base || item.base.revision === latest.current.revision);
      if (!current()) throw new Error('WRITING_CONFLICT');
      const edits = await Promise.all(changes.map(async ({ base, id, title, full, format, word }) => {
        const content = { ...(base ? writingFields(base) : { folder: '', deleted: false, title }), markdown: full };
        if (base && format) {
          const { formatDocument } = await import('./wordFormatActions');
          return { id, expected: base.revision, content: { ...content, ...await formatDocument(base, format, word) } };
        }
        if (base?.docx) {
          const { stageWordText } = await import('./wordFormatActions');
          return { id, expected: base.revision, content: { ...content, ...await stageWordText(base, full) } };
        }
        return { id, expected: base?.revision, content };
      }));
      if (!current()) throw new Error('WRITING_CONFLICT');
      const saved = await saveWritingEdits(profileId, edits);
      if (currentDocument.current === scope.target || saved.some(item => item.id === currentDocument.current)) {
        setUndone(changes.map((proposal, index) => ({ proposal, saved: saved[index] })));
      }
      setProposals(prior => prior.filter(item => !changes.includes(item) && !(item.alternative && changes.some(change=>change.id===item.id))));
      if (saved.length) onApplied(saved);
      return saved.length === changes.length;
    } catch (error) {
      setError(error instanceof Error && (error.name === 'WordEditUnsupported' || error.message === 'WRITING_FORMAT') ? t.wordEditUnsupported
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
      return restored.length === undone.length;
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
    clearAttachments();
    sessions.current.clear();
    if (view === 'history') setView('chat');
    if (!previous && !chat && !running) return;
    resetConversation();
    setPrompt('');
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
      clearAttachments();
      sessions.current.clear();
      resetConversation();
    }
  }, [credential]);

  const priorRun = lastSkills.current?.run;
  const canRepeatTask = !priorRun || priorRun.repeatable && [...priorRun.skills.builtIn,...priorRun.skills.research].every(installed)
    && priorRun.skills.custom.every(item => extensionItems.some(ext=>ext.id===item.id && ext.enabled));
  const canRegenerate = selectedModel && !switching && !running && !applying && !!lastSkills.current && canRepeatTask && !proposals.length && lastPrompt;
  const sendDisabled = switching || applying || savingChat || !prompt.trim() && !run || blocked || readingFiles || missingContext;
  const send = () => {
    if (sendDisabled || running || fileQueue.current) return;
    if (!credential) { openModels(); return; }
    void generate(prompt);
  };

  function resetConversation() {
    lastSkills.current = undefined;
    lastDocument.current = undefined;
    setActive([]); setMcpResult('');
    setChat(undefined); setProposals([]); setUndone([]); setError(''); setUnsaved(false);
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
    setChat(next); setPrompt(session?.prompt ?? ''); clearAttachments();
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
      clearAttachments();
      resetConversation();
    } catch { setError(t.error); }
    finally { setSavingChat(false); }
  }

  const empty = !history.length && !requestText && !running && !error && !proposals.length;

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
        {item.role === 'assistant' && item.proposalCount !== undefined && showsChatExhibit(item.content) && <Suspense fallback={item.content}><AssistantReply text={item.content}/></Suspense>}
        {item.proposalCount !== undefined
          ? showsChatExhibit(item.content) ? null : index === history.length - 1 && proposals.length ? t.edit
            : <ProposalHistory title={t.edit} text={item.content}/>
          : item.role === 'assistant' ? <Suspense fallback={item.content}><AssistantReply text={item.content}/></Suspense> : item.content}
      </div>)}
      {requestText && <div className="writing-chat-message" data-role="user" dir="auto">{requestText}</div>}
      {running && <p role="status" className="writing-chat-status"><AssistantMark thinking/><span>{t.running}</span></p>}
      {error && <p className="error" role="alert">{error}</p>}
      {unsaved && chat && <p className="error" role="alert">{t.chatSaveFailed}{' '}
        <button className="button" disabled={savingChat} type="button" onClick={() => void persist(chat)}>{t.retry}</button></p>}
      {(proposals.length > 0 || undone.length > 0 || canRegenerate) && <div className="writing-proposals">
        <Suspense fallback={<AssistantMark thinking/>}>
          {proposals.map((proposal,index) => <article className="writing-proposal" key={proposal.id+'-'+index}>
            <h3 dir="auto">{proposal.alternative && (index+1)+' · '}{proposal.title}</h3>
            <WritingDiff before={proposal.before} after={proposal.after} format={!!proposal.format} t={t}/>
            <div className="writing-actions">
              <button className="primary" disabled={blocked || applying || running} onClick={() => void accept([proposal])}>{t.accept}</button>
              <button className="button" disabled={applying || running} onClick={() => {
                setProposals(items => items.filter(item => item !== proposal));
                if (proposal.base?.docx && error === t.wordEditUnsupported) setError('');
              }}>{t.reject}</button>
              {error === t.wordEditUnsupported && proposal.base?.docx && !proposal.format && proposal.full &&
                <button type="button" className="button" onClick={() =>
                  downloadTextFile(fileStem(proposal.title) + '.md',proposal.full,'text/markdown')}>{t.export} Markdown</button>}
            </div>
          </article>)}
          {(proposals.length > 1 && !proposals.some(item=>item.alternative) || undone.length > 0 || canRegenerate) && <div className="writing-actions writing-chat-replies">
            {proposals.length > 1 && !proposals.some(item=>item.alternative) && <button className="primary" disabled={blocked || applying || running} onClick={() => void accept(proposals)}>{t.acceptAll}</button>}
            {undone.length > 0 && <button className="button" disabled={blocked || applying || running} onClick={() => void undoAccepted()}>{t.undo}</button>}
            {canRegenerate && <button type="button" className="button" disabled={blocked || readingFiles} onClick={() => void generate(lastPrompt, true)}>{t.regenerate}</button>}
          </div>}
        </Suspense>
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
        allowEmpty={!!run} placeholder={run ? run.readOnly ? t.skillPrompt : messages('structure')[locale].fixPrompt : t.message}
        active={active} setActive={setActive} preview={previewSkills} running={running} send={send} addFiles={addFiles} readingFiles={readingFiles}
        modelPicker={<AssistantModelPicker api={api} t={t} disabled={running || !!proposals.length} trigger={modelTrigger} onOpen={() => openModels(true)}/>}
        submitButton={running ? <button key="stop" type="button" className="primary writing-icon-button" aria-label={t.stop} title={t.stop} onClick={event => { event.preventDefault(); controller.current?.abort(); }}><WritingIcon name="stop"/></button>
          : <button key="send" type="submit" className="primary writing-icon-button" aria-label={t.send} title={t.send} disabled={sendDisabled}><WritingIcon name="send"/></button>}/>
    </form>
  </div>;
}

export default memo(Assistant);
