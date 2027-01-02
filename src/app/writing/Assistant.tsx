import { graphemePrefix } from '../../shared/graphemes';
import { liveQuery } from 'dexie';
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { saveWritingEdits } from '../../data/writing';
import { assertCurrentChat, removeChat, sameConversation, saveChat, type Conversation } from '../../data/assistantChats';
import { isWritingGuidance, writingFields, type WritingRevision } from '../../shared/writing';
import { modelConnection } from '../api/agent';
import { assistantTurn } from '../api/turn';
import { useAssistantMcp } from '../api/AssistantMcp';
import { sameRecipient, useAssistantRequests, type AssistantRequest } from '../api/request';
import { retainedGuidance, sameWritingSkills, writingSkillLabels, writingSkillRun, writingSkills } from './skillContext';
import { messages } from '../../locales';
import { assistantQuestion, assistantSource, suggestionsRequested, writingFormatIntent, writingMessageLimit, writingPlan, writingWindow, writingReadOnly, splitChatExhibits, showsChatExhibit, type ChatExhibit, type WritingFormat, type WritingMessage } from '../../shared/writingAi';
import { addAttachments, attachmentLabel, providerAttachments, type AttachmentFailure, type LocalAttachment } from './attachments';
import { AssistantHeader } from './AssistantHeader';
import { isImeKey, preventRepeatedEnter } from '../ime';
import { ChatHistory, useClearChat } from './ChatHistory';
import { ChatFeedback, ChatSubmit, ChatProgress, ReplyActions } from './ChatControls';
import { containsCredential } from '../../shared/assistant';
import { ChatReply } from './ChatReply';
import { AssistantModelPicker, AssistantModelSettings, useAssistantModels } from '../api/AssistantModels';
import { WritingIcon } from './WritingIcon';
import { AssistantMark } from './AssistantMark';
import { EmptyQuote } from './EmptyQuote';
import { AppliedChanges, PendingChanges, ProposalHistory, formatSummary, patchSummary, type Proposal } from './WritingChanges';
import { skillPacks } from './skillPacks';
import { useChatScroll } from '../api/useChatScroll';
import { SkillInput, useComposerHeight } from './SkillInput';
import { Extensions } from './Extensions';
import { readExtensions, type WritingExtension } from './extensionStore';
import { builtInSkills, selectBuiltInSkills } from './builtInSkills';
import { researchSkills, researchAllowsEdits, selectResearchSkills } from './researchSkills';
import type { Locale } from '../../shared/locale';
import { describeReplyFailure, formatReplyFailure, type ReplyFailure } from '../api/provider';
import type { WritingCopy } from './copy';
import type { WordTargets } from '../../shared/wordAssistant';
import type { DocumentCursor, DocumentSelection } from './offsets';
import './assistant.css';

type ConversationMessage = WritingMessage & { proposalCount?: number };

const attachmentErrors = {
  ATTACHMENT_COUNT: 'attachTooMany', ATTACHMENT_SIZE: 'attachTooLarge',
  ATTACHMENT_TYPE: 'attachUnsupported', ATTACHMENT_LOAD: 'attachLoadFailed',
} as const satisfies Record<AttachmentFailure, ReplyFailure['writing']>;

function chatConflict(error: unknown) {
  return error instanceof Error && (error.message === 'CHAT_REMOVED' || error.message === 'CHAT_CHANGED');
}

function Assistant({ profileId, removedSkills, locale, document, selection, creating, blocked, t, onApplied, onClose, clearSelection, resizing, onReady, visible }: {
  profileId: string; removedSkills?: string[]; locale: Locale; document?: WritingRevision; selection?: DocumentSelection | DocumentCursor | null;
  creating: boolean; blocked: boolean; t: WritingCopy; onApplied: (rows: WritingRevision[], open?: string) => Promise<boolean>;
  clearSelection: () => void; resizing: boolean; onClose: () => void; onReady: (ready: boolean) => void; visible: boolean;
}) {
  const [failure, setError] = useState<ReplyFailure>();
  const error = failure ? formatReplyFailure(failure, locale, t.error) : '';
  const api = useAssistantModels(profileId, () => setError({ writing: 'error' }));
  const { switching, selectedModel, selectedEffort } = api;
  useLayoutEffect(() => { if (api.ready) onReady(true); }, [api.ready, onReady]);
  const activeModel = api.active?.item;
  const credential = api.active?.credential;
  const [prompt, setPrompt] = useState('');
  const [attachments, setAttachments] = useState<LocalAttachment[]>([]);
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
  const addFiles = (files: File[]) => {
    if (!files.length || running) return;
    if (!fileQueue.current) {
      setReadingFiles(true);
      setError(undefined);
    }
    const generation = fileGeneration.current;
    const pending = (fileQueue.current ?? Promise.resolve()).then(async () => {
      if (generation !== fileGeneration.current) return;
      const { items, failure } = await addAttachments(attachCurrent.current, files);
      if (generation !== fileGeneration.current) return;
      attachCurrent.current = items;
      setAttachments(items);
      if (failure) setError({ writing: attachmentErrors[failure] });
    }).finally(() => {
      if (fileQueue.current !== pending) return;
      fileQueue.current = undefined;
      setReadingFiles(false);
    });
    fileQueue.current = pending;
  };
  const caret=selection && 'cursor' in selection ? selection:undefined;
  // Word can report its initial caret after an empty draft has been sent.
  const retrySelection = document?.markdown === '' && caret?.source === '' && caret.cursor.paragraph === 1 &&
    caret.cursor.offset === 0 ? undefined : selection;
  const documentRange = selection && 'start' in selection && selection.source===document?.markdown ? selection:undefined;
  const missingContext = selection!==undefined && !caret && !documentRange;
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
  const opening = useRef<string | undefined>(undefined);
  const latest = useRef({ revision: document?.revision, blocked });
  useLayoutEffect(() => { latest.current = { revision: document?.revision, blocked }; }, [document?.revision, blocked]);
  const [savingChat, setSavingChat] = useState(false);
  const chatWrites = useRef(Promise.resolve());
  const chatRevision = useRef<{ saved?: Conversation; changed?: boolean }>({});
  const [chatIssue, setChatIssue] = useState<'failed' | 'changed'>();
  const unsaved = chatIssue === 'failed', chatChanged = chatIssue === 'changed';
  const [view, setView] = useState<'chat' | 'settings' | 'mcp' | 'extensions' | 'history'>('chat');
  const [requestText, setRequestText] = useState('');
  const [failed, setFailed] = useState<{
    label:string; instruction:string; stopped:boolean; active:string[]; skills:ReturnType<typeof skillsFor>; selection:typeof selection;
  }>();
  const composer = useRef<HTMLTextAreaElement>(null);
  const viewSwitch = useRef<HTMLButtonElement>(null);
  const modelTrigger = useRef<HTMLButtonElement>(null);
  const returnToModel = useRef(false);
  const previousView = useRef(view);
  const [running, setRunning] = useState(false);
  const [progress,setProgress] = useState<'readingDocument'|'running'|'checkingReply'>('running');
  const { thread, pinThread, jump } = useChatScroll(view === 'chat', running, history.at(-1));
  const [applying, setApplying] = useState(false);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [undone, setUndone] = useState<{ proposal: Proposal; saved: WritingRevision; previousId?: string; replyAt:number; applied:string; shown:boolean }[]>([]);
  const currentEdit = undone.find(item=>item.saved.id===document?.id && item.saved.revision===document?.revision);
  const [extensionItems, setExtensions] = useState<WritingExtension[]>([]);
  const [active, setActive] = useState<string[]>([]);
  const packs = useMemo(() => skillPacks(t, removedSkills), [t, removedSkills]);
  useLayoutEffect(() => {
    if (removedSkills?.length) setActive(ids => ids.some(id => removedSkills.includes(id)) ? ids.filter(id => !removedSkills.includes(id)) : ids);
  }, [removedSkills]);
  const requests = useAssistantRequests(profileId,api.active);
  const mcp = useAssistantMcp(locale,profileId,api,t,document?.id ?? '',() => requests.cancel());
  // Only offer to resend while the original inputs and destination are current.
  useLayoutEffect(() => setFailed(undefined),
    [document?.id,document?.revision,retrySelection,selectedModel,selectedEffort,attachments,mcp.input]);
  const [auto, setAuto] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const writes = useAssistantRequests(profileId,api.active);
  const lastPrompt = history.at(-2)?.content;
  const lastSkills = useRef<ReturnType<typeof skillsFor> & {run?:ReturnType<typeof writingSkillRun>; readOnly:boolean}>(undefined);
  const lastDocument = useRef<{ id?: string; revision?: string; range?: DocumentSelection; wordInstruction: string }>(undefined);
  // Live actions keep their revision checks and never come from persisted text.
  const sessions = useRef(new Map<string, {
    chat: Conversation; prompt: string; proposals: Proposal[]; undone: typeof undone;
    skills: typeof lastSkills.current; document: typeof lastDocument.current;
  }>());
  useComposerHeight(composer, prompt, view === 'chat');
  useEffect(() => {
    const sub = liveQuery(() => readExtensions(profileId)).subscribe({ next: items => {
      setExtensions(items);
      setActive(ids => {
        const retained = ids.filter(id => builtInSkills.some(item => item.id === id) || researchSkills.some(item => item.id === id) ||
          items.some(item => item.id === id && isWritingGuidance(item)));
        return retained.length === ids.length ? ids : retained;
      });
    }, error: () => setError({ writing: 'error' }) });
    return () => sub.unsubscribe();
  }, [profileId, t.error]);
  useLayoutEffect(() => {
    if (!visible && view === 'mcp') { setView('chat'); return; }
    if (previousView.current === view) return;
    previousView.current = view;
    if (!visible) return;
    const root = globalThis.document.documentElement;
    const mouse = root.hasAttribute('data-pointer-input') && !root.hasAttribute('data-touch-input');
    const chatTarget = returnToModel.current && modelTrigger.current ? modelTrigger : mouse ? composer : menuButton;
    (view === 'chat' ? chatTarget : viewSwitch).current?.focus({ preventScroll: true });
    if (view === 'chat') returnToModel.current = false;
  }, [view,visible]);

  const installed = (skill: { id: string }) => !removedSkills?.includes(skill.id);
  function skillsFor(instruction: string) {
    const tokens = instruction.toLowerCase().match(/[\p{L}\p{N}-]{4,}/gu) ?? [];
    const custom = extensionItems.filter(item => isWritingGuidance(item) &&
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
      !!attachments.length || !!mcp.input) : undefined;

  async function savedChat() {
    if (!chat) return;
    const revision = chatRevision.current;
    await chatWrites.current;
    if (revision.changed) throw Error('CHAT_CHANGED');
    if (revision.saved?.id === chat.id) return { target: scope.target, previous: revision.saved };
  }

  function persist(item: Conversation, target = scope.target) {
    setSavingChat(true);
    const keys = api.secrets.filter(key => key.length >= 4);
    const messages = item.messages.map(line => ({
      role: line.role, proposalCount: line.proposalCount,
      content: keys.reduce((text, key) => text.replaceAll(key, '••••'), line.content),
    }));
    // Each queued save compares the redacted revision actually written by its predecessor.
    const revision = chatRevision.current, safe = { ...item, messages };
    const next = chatWrites.current.then(async () => {
      let issue: typeof chatIssue;
      try {
        if (revision.changed) throw Error('CHAT_CHANGED');
        await saveChat({ ...scope, target }, safe, revision.saved?.id === item.id ? revision.saved : undefined);
        revision.saved = safe;
      } catch (error) {
        revision.changed = chatConflict(error);
        issue = revision.changed ? 'changed' : 'failed';
      }
      if (chatWrites.current !== next) return;
      if (chatRevision.current === revision && currentDocument.current === target) setChatIssue(issue);
      setSavingChat(false);
    });
    chatWrites.current = next;
    return next;
  }

  async function generate(instruction: string, redo = false) {
    const selectedRun = redo ? lastSkills.current?.run : run;
    if (redo && !canRepeatTask) return;
    if (!activeModel || !instruction.trim() && !selectedRun || running || applying || switching || fileQueue.current || blocked || requests.pending() || writes.pending()) return;
    if (!credential || chatChanged) return;
    const previousDocument = lastDocument.current;
    if (redo ? previousDocument?.id !== document?.id || previousDocument?.revision !== document?.revision : missingContext) {
      setError({ writing: 'stale' });
      return;
    }
    const range = redo ? previousDocument?.range : documentRange;
    const previousSkills = redo ? lastSkills.current : selectedRun?.skills;
    const skills = previousSkills ? {
      builtIn: previousSkills.builtIn.filter(installed),
      research: previousSkills.research.filter(installed),
      custom: retainedGuidance(previousSkills.custom, extensionItems),
    } : skillsFor(instruction);
    const research = skills.research.length > 0;
    const adviceSkill = !!skills.builtIn.length && skills.builtIn.every(item => item.purpose !== 'revision');
    const manualRead = active.length > 0 && (research ? !researchAllowsEdits(skills.research) : adviceSkill);
    let readOnly = redo ? lastSkills.current!.readOnly
      : selectedRun ? selectedRun.readOnly : manualRead || writingReadOnly(instruction) || assistantQuestion(instruction);
    const suggest = !selectedRun && !readOnly && suggestionsRequested(instruction);
    const formatIntent = selectedRun ? undefined : writingFormatIntent(instruction);
    const formatting = formatIntent !== undefined;
    const formatOnly = !readOnly && formatIntent === 'format';
    const loadSkills = writingSkills(skills,installed,selectedRun ? '' : instruction);
    const label = selectedRun?.label ?? instruction;
    let excerpt: ReturnType<typeof writingWindow> | undefined;
    const validProposal = (item: Proposal) => item.base ? item.base.revision === document?.revision &&
      (!range || item.start === range.start && item.end === range.end) : !range;
    // A previous request for a note or header does not grant later turns
    // permission to replay its text in a pending choice or undo summary.
    const bodyOnly = (item: Proposal) => !item.wordPatches?.some(row=>!/^p\d+$/.test(row.target));
    const pending = proposals.map((item,index) => validProposal(item)
      ? {choice:index+1,title:item.title,...(bodyOnly(item) && {after:graphemePrefix(item.summary ?? item.after, 1200)})} : {choice:index+1,stale:true});
    const canUndo = !range && !!currentEdit && undone.length===1;
    const lastEdit = canUndo && bodyOnly(undone[0].proposal) && undone[0].proposal;
    const context = {
      ...(lastEdit && {lastEdit:lastEdit.summary !== undefined ? graphemePrefix(lastEdit.summary, 1200) : {before:graphemePrefix(lastEdit.before, 600),after:graphemePrefix(lastEdit.after, 600)}}),
      instruction:selectedRun?.instruction ?? instruction, ...(selectedRun && {skillOnly:true}), locale, module:'writing',
      canUndo, ...(pending.length && {pending}),
      ...(!redo && attachments.length && { attachedFiles: attachments.map(({ kind, name }) => ({ kind, name })) }),
      ...(!redo && caret && caret.source===document?.markdown && {cursor:caret.cursor}),
      documentScope: range ? 'selection' : document ? 'current' : 'none',
      ...(formatting && { formatRequest: true }),
      ...(suggest && { suggestionsOnly: true }), ...(formatOnly && { formatOnly: true }),
    };
    // Omit previous document payloads from chat history.
    const previous = redo ? history.slice(0, -2) : history;
    const keys = api.secrets;
    const sendingDraft = !redo && instruction === prompt;
    const interrupted = (stopped:boolean) => {
      if (!sendingDraft || currentDocument.current !== scope.target) return;
      setPrompt(value => value || instruction);
      if (!containsCredential(label,keys) && latest.current.revision === document?.revision)
        setFailed({ label, instruction, stopped, active, skills: preview, selection: retrySelection });
    };
    const operation = requests.begin(reason => {
      writes.cancel(reason);
      setRequestText(''); setRunning(false);
      if (reason === 'stop') interrupted(true);
      else if (sendingDraft && reason !== 'scope') setPrompt(value => value || instruction);
    });
    if (!operation) return;
    const {signal} = operation;
    if (sendingDraft) setPrompt('');
    setFailed(undefined);
    setRequestText(containsCredential(label,keys) ? '' : label); pinThread.current = true;
    setError(undefined); setProgress(document?.markdown.trim() ? 'readingDocument' : 'running'); setRunning(true);
    try {
      const { attachmentConflict, writingDocumentScope, scopeWordInstruction, wordHistory } = await import('./wordScope');
      if (!operation.current()) return;
      if (!redo && attachmentConflict(instruction, attachments)) {
        if (sendingDraft) setPrompt(value => value || instruction);
        setError({ writing: 'attachConflict' });
        return;
      }
      const wordInstruction = selectedRun ? '' : redo ? previousDocument?.wordInstruction ?? instruction
        : scopeWordInstruction(instruction, attachments);
      const access = writingDocumentScope(wordInstruction, !!document?.docx && !range, selectedRun ? '' : instruction);
      const shared = access === 'none' ? undefined : document;
      const word = shared && (shared.docx || shared.markdown.trim() && (!range || range.word)
        && (shared.markdown.length<=writingMessageLimit || formatting))
        ? await import('./wordFormatActions') : undefined;
      const partRequest = range ? '' : wordInstruction;
      const {source,snapshot} = shared?.docx
        ? await word!.wordRequestContext(shared,range,partRequest)
        : {source:assistantSource(shared?.markdown ?? '', shared ? range : undefined),
          snapshot:word && shared ? await word.readWordContext(shared,range?.word,partRequest).catch(()=>undefined) : undefined};
      const docs = shared ? [{ id: shared.id, title: shared.title, markdown: access === 'body' ? source.markdown : '' }] : [];
      const documentSize = JSON.stringify(docs).length;
      if (access === 'none' || snapshot?.readOnly) readOnly = true;
      const wordFormat = snapshot?.wordFormat;
      const unchanged = (format:WritingFormat)=>!!word && !!wordFormat && word.sameWordFormat(wordFormat,format,snapshot.wordLayout);
      let layout:WordTargets|undefined;
      signal.throwIfAborted();
      if (latest.current.blocked || latest.current.revision !== document?.revision) throw Error('WRITING_CONFLICT');
      // A first reply may still be saving when the next question arrives.
      if (chatRevision.current.saved) {
        const saved = await savedChat();
        if (saved) await assertCurrentChat(scope, saved.previous);
        signal.throwIfAborted();
      }
      const scoped = access !== 'body' ? [] : shared?.docx ? wordHistory(previous,partRequest) : previous;
      const prior = scoped.map(item => item.proposalCount ? {role:item.role,content:t.edit} : item);
      const plan = await assistantTurn({
        path:'/api/writing/generate', signal, keys, history:prior, stale:'WRITING_CONFLICT',
        connection:{...modelConnection(activeModel,credential,selectedEffort,api.fast),attachments:redo ? [] : providerAttachments(attachments,formatting)},
        mcp:redo ? undefined : mcp.take(true),
        current:() => operation.current() && currentDocument.current === scope.target
          && !latest.current.blocked && latest.current.revision === document?.revision,
        context:turn => {
          setProgress(turn.repair ? 'checkingReply' : 'running');
          const payload = {...context,externalToolResult:turn.externalToolResult,...(readOnly && {responseMode:'chat only'}),wordFormat,...loadSkills(turn.skills)};
          if (access !== 'body') {
            const scope = {...payload,wordFormat:undefined,cursor:undefined,pending:undefined,lastEdit:undefined,canUndo:false,documents:docs};
            if (access === 'none') return {...scope,documentScope:'none'};
            const parts = snapshot?.wordLayout?.parts;
            layout = {count:0,partsOnly:true,parts};
            if (!parts?.length || formatOnly || JSON.stringify({...scope,wordLayout:layout}).length>writingMessageLimit-128) {
              readOnly = true;
              layout = undefined;
            }
            return {...scope,wordLayout:layout,...(readOnly && {responseMode:'chat only'})};
          }
          const available = writingMessageLimit - JSON.stringify({...payload,documents:[],repair:turn.repair && {code:turn.repair.code}}).length;
          const partial = !!excerpt || documentSize > Math.min(74_000,available);
          let documents:object[]=docs;
          if (partial && docs.length) {
            const {markdown,...meta} = docs[0];
            excerpt = writingWindow(markdown,turn.read?.offset,available-JSON.stringify(meta).length-8);
            documents=[{...meta,...excerpt}];
          }
          const budget=available-(excerpt ? JSON.stringify(documents).length : documentSize)-24;
          layout = word?.fittedLayout(snapshot?.wordLayout,budget,excerpt && {markdown:source.markdown,view:excerpt});
          return {...payload,wordLayout:layout,documents};
        },
        parse:(raw,turn) => {
          setProgress('checkingReply');
          const plan = writingPlan(raw,range && docs[0] ? {...docs[0],selection:true} : docs[0],readOnly,excerpt,layout);
          // A layout request can elicit an unchanged Markdown echo or a
          // repeat of the existing font. Ask for a scoped plan once.
          if (formatOnly && !readOnly && !turn.repair && source.markdown.trim()) {
            if (plan.kind==='changes' && (plan.intent==='edit' || plan.legacy)
              && plan.rows.every(item=>item.replacement===source.markdown || !!item.format && unchanged(item.format)))
              throw Error('WRITING_STYLE');
            if (plan.kind==='answer' && plan.text===messages('structure')[locale].noChange) throw Error('WRITING_STYLE');
          }
          return plan;
        },
      });
      signal.throwIfAborted();
      let proposalCount: number | undefined;
      const exhibits: ChatExhibit[] = [];
      const applied = messages('structure')[locale].applied;
      let reply = plan.kind === 'answer' ? plan.text : '';
      if (plan.kind === 'previous') {
        if (selectedRun || suggest || formatOnly) throw Error('SCOPE');
        const chosen = plan.choice ? proposals.slice(plan.choice-1,plan.choice) : proposals;
        if (plan.intent === 'undo') {
          if (!canUndo) throw Error('SCOPE');
          if (!await undoAccepted(operation)) return;
          reply = applied + ' · ' + t.undo;
        } else {
          if (!chosen.length || !chosen.every(validProposal) || plan.intent === 'accept' && chosen.length > 1 && chosen.some(item=>item.alternative)) throw Error('SCOPE');
          if (plan.intent === 'reject') {
            setProposals(items => items.filter(item => !chosen.includes(item)));
            reply = t.reject;
          } else {
            const result = await accept(chosen,operation,previous.length+1);
            if (!result) return;
            reply = result;
          }
        }
      }
      if (plan.kind === 'changes') {
        if (selectedRun && plan.rows.some(item=>item.id!==document?.id || item.format || item.wordPatches)) throw Error('SCOPE');
        if (plan.legacy && (adviceSkill && !formatting || research && !researchAllowsEdits(skills.research))) throw Error('SCOPE');
        const { replaceWritingSelection, visibleWritingChange } = await import('./markdown');
        const candidates: Proposal[] = [];
        const selection = {start:range?.start,end:range?.end,alternative:plan.alternatives,turn:previous.length+1};
        for (const item of plan.rows) {
          if (item.wordPatches) {
            if (!document || document.id!==item.id || range || formatOnly) throw Error('SCOPE');
            if (item.wordPatches.every(row=>row.before===row.after)) continue;
            const storyNumbers=snapshot?.storyNumbers;
            const summary=patchSummary(item.wordPatches,t,storyNumbers);
            candidates.push({ ...selection,id:document.id,base:document,title:document.title,full:document.markdown,
              before:'',after:summary,summary,wordPatches:item.wordPatches,storyNumbers });
            continue;
          }
          if (item.format && item.replacement === undefined) {
            if (!document || document.id !== item.id || (range && !range.word)) throw new Error('SCOPE');
            if (unchanged(item.format)) continue;
            candidates.push({ ...selection, id: document.id, base: document, title: document.title, before: range ? source.markdown : t.document,
              after: formatSummary(item.format, t), full: document.markdown, format: item.format, word: range?.word });
            continue;
          }
          if (formatOnly && item.replacement===source.markdown && item.id===document?.id) continue;
          if (item.replacement === undefined || formatOnly || (item.format && range)) throw new Error('SCOPE');
          const beforeText = item.id === 'new' ? '' : source.markdown;
          const split = splitChatExhibits(item.replacement, beforeText);
          exhibits.push(...split.exhibits);
          const replacement = split.exhibits.length ? split.text : item.replacement;
          if (!replacement && split.exhibits.length) continue;
          if (item.id === 'new') {
            if (research || range || !replacement.trim()) throw new Error('SCOPE');
            if ('linkPrefix' in source && typeof source.linkPrefix === 'string' && replacement.includes(source.linkPrefix)) throw new Error('SCOPE');
            candidates.push({ ...selection, id: crypto.randomUUID(), title: item.title ?? t.untitled, before: '', after: replacement, full: replacement, format:item.format });
            continue;
          }
          if (!document || document.id !== item.id) throw new Error('SCOPE');
          if (replacement === beforeText) continue;
          if (!range && !replacement.trim()) throw new Error('SCOPE');
          const restored = source.restore(replacement);
          const full = range ? replaceWritingSelection(document.markdown, range, restored) : restored;
          candidates.push({ ...selection, id: document.id, base: document, title: document.title, before: beforeText, after: replacement, full,
            format:item.format, summary:item.changeSummary });
        }
        signal.throwIfAborted();
        if (latest.current.blocked || latest.current.revision !== document?.revision) throw Error('WRITING_CONFLICT');
        const next = candidates.filter(item => item.full === item.base?.markdown ||
          visibleWritingChange(item.base?.markdown ?? '',item.full,item.start !== undefined));
        if (!next.length && !exhibits.length) reply = messages('structure')[locale].noChange;
        if (next.length) {
          const direct = !suggest && plan.intent !== 'suggest' && next.length === 1 && !exhibits.length
            && !next[0].wordPatches?.some(row=>!row.after.trim())
            && !!next[0].after.trim() && (!next[0].base || next[0].full.trim().length > 0);
          if (direct) {
            const result = await accept(next,operation);
            if (!result) { if (operation.current()) setProposals(next); return; }
            setProposals([]);
            reply = result;
          } else {
            setProposals(next);
            proposalCount = next.length;
            reply = next.map(item => item.summary ?? item.after).join('\n\n') || t.edit;
          }
        }
      }
      if (!operation.current()) return;
      const created = currentDocument.current !== scope.target;
      lastSkills.current = {...skills,run:selectedRun,readOnly};
      if (selectedRun && !redo) setActive(current=>current===active ? [] : current);
      const target = currentDocument.current, revision = latest.current.revision;
      lastDocument.current = target === document?.id && revision === document?.revision
        ? { id: target, revision, range, wordInstruction } : undefined;
      // History may display the proposed wording, but cannot replay an edit command.
      const drawn = exhibits.map(item => item.lang === 'html' || item.lang === 'md' ? item.body : '```' + item.lang + '\n' + item.body + '\n```').join('\n\n');
      reply = drawn || reply;
      const transcript: ConversationMessage[] = [...(created ? [] : previous), { role: 'user', content: label }, { role: 'assistant', content: reply, proposalCount }];
      const completed = { id: !created && chat ? chat.id : crypto.randomUUID(), updated: Date.now(), messages: transcript };
      setChat(completed);
      void persist(completed, currentDocument.current);
      if (!redo) { setAttachments([]); mcp.release(); }
    } catch (error) {
      if (!operation.current()) return;
      if (chatConflict(error)) {
        if (sendingDraft) setPrompt(value => value || instruction);
        setChatIssue('changed');
        return;
      }
      interrupted(false);
      const emptyDraft = !range && !readOnly && !pending.length && !document?.markdown.trim();
      setError(error instanceof Error && error.message === 'WRITING_CONFLICT' ? { writing: 'stale' }
        : error instanceof Error && (error.message==='WRITING_STYLE' || formatOnly && !emptyDraft &&
          ['WRITING_PATCH','INVALID_RESPONSE','INVALID_TOOL','UNCONFIRMED_RESULT'].includes(error.message)) ? { writing: 'wordFormatRejected' }
        : error instanceof Error && error.message === 'UNCONFIRMED_RESULT' ? { structure: 'noChange' }
        : error instanceof Error && ['SCOPE','INVALID_RESPONSE','INVALID_TOOL','WRITING_PATCH'].includes(error.message)
          ? { writing: emptyDraft ? 'draftRejected' : 'editRejected' }
        : describeReplyFailure(signal.reason ?? error));
    }
    finally { if (operation.finish()) { setRequestText(''); setRunning(false); } }
  }

  function startWrite(operation?:AssistantRequest) {
    if (blocked || chatChanged || applying || (operation ? !operation.current() : requests.pending())) return;
    const finish = () => { opening.current = undefined; setApplying(false); };
    const write = writes.begin(finish);
    if (!write) return;
    setApplying(true); setError(undefined);
    const current = () => write.current() && (!operation || operation.current());
    return {
      current,
      guard() {
        operation?.signal.throwIfAborted();
        if (!current() || currentDocument.current !== scope.target || latest.current.blocked ||
          latest.current.revision !== document?.revision) throw Error('WRITING_CONFLICT');
      },
      finish() { if (write.finish()) finish(); },
    };
  }

  async function accept(changes: Proposal[], operation?: AssistantRequest, replyAt=changes[0].turn) {
    const write = startWrite(operation);
    if (!write) return false;
    try {
      write.guard();
      if (changes.some(item=>item.base && item.base.revision !== latest.current.revision)) throw Error('WRITING_CONFLICT');
      const { formatDocument, stageWordText, editWordTargets } = await import('./wordFormatActions');
      const edits = await Promise.all(changes.map(async ({ base, id, title, full, format, word, wordPatches }) => {
        const content = { ...(base ? writingFields(base) : { folder: '', deleted: false, title }), markdown: full };
        const staged = wordPatches ? await editWordTargets(content,wordPatches) : format ? await formatDocument(content, format, word)
          : await stageWordText(base ?? { ...content, markdown:'' }, full);
        return { id, expected: base?.revision, content: { ...content, ...staged } };
      }));
      write.guard();
      if (changes.every(({base},i)=>base && edits[i].content.docx===base.docx && edits[i].content.markdown===base.markdown)) {
        setProposals(prior=>prior.filter(item=>!changes.includes(item)));
        return messages('structure')[locale].noChange;
      }
      const created = changes.every(item => !item.base) ? changes[0].id : undefined;
      opening.current = created;
      const saved = await saveWritingEdits(profileId, edits, write.guard, await savedChat());
      if (!write.current() || currentDocument.current !== scope.target && currentDocument.current !== created) {
        // A local transaction can finish while the user switches documents.
        // Queue that revision without switching back or reviving this chat.
        void onApplied(saved);
        return false;
      }
      const applied=messages('structure')[locale].applied;
      const recorded=changes.map((proposal,index)=>({proposal,saved:saved[index],previousId:created ? scope.target : undefined,
        replyAt:created ? 1 : replyAt, applied, shown:false}));
      setUndone(recorded);
      setProposals(prior => prior.filter(item => !changes.includes(item) && !(item.alternative && changes.some(change=>change.id===item.id))));
      const shown = await onApplied(saved, created);
      if (!write.current()) return false;
      if (shown) setUndone(recorded.map(item=>({...item,shown:true})));
      if (!shown && !operation && currentDocument.current === (created ?? scope.target)) setError({ writing: 'savedNotShown' });
      const status = shown ? applied : t.savedNotShown;
      // Manual acceptance opens a fresh chat after generate() has already returned.
      const request = history[replyAt - 1];
      if (!operation && created && currentDocument.current === created && request?.role === 'user'
        && history[replyAt]?.proposalCount !== undefined) {
        const completed: Conversation = { id: crypto.randomUUID(), updated: Date.now(),
          messages: [request, { role: 'assistant', content: status }] };
        setChat(completed);
        void persist(completed, created);
      }
      return status;
    } catch (error) {
      if (!write.current()) return false;
      operation?.signal.throwIfAborted();
      if (chatConflict(error)) { setChatIssue('changed'); return false; }
      setError(error instanceof Error && (error.name === 'WordEditUnsupported' || error.message === 'WRITING_FORMAT') ? { writing: 'wordEditUnsupported' }
        : error instanceof Error && error.message === 'WRITING_CONFLICT' ? { writing: 'stale' } : { writing: 'saveError' });
    }
    finally { write.finish(); }
  }

  async function undoAccepted(operation?:AssistantRequest) {
    const write = startWrite(operation);
    if (!write) return;
    try {
      const restored = await saveWritingEdits(profileId, undone.map(({ proposal, saved }) => ({
        id: saved.id, expected: saved.revision, content: proposal.base ? writingFields(proposal.base) : { ...writingFields(saved), deleted: true },
      })),write.guard, await savedChat());
      if (!write.current()) { void onApplied(restored); return false; }
      setUndone([]);
      const shown = await onApplied(restored, undone[0]?.previousId);
      if (!shown && restored.some(item => !item.deleted && item.id === currentDocument.current)) setError({ writing: 'savedNotShown' });
      return shown;
    } catch (error) {
      if (!write.current()) return false;
      operation?.signal.throwIfAborted();
      if (chatConflict(error)) { setChatIssue('changed'); return false; }
      setError(error instanceof Error && error.message === 'WRITING_CONFLICT' ? { writing: 'stale' } : { writing: 'saveError' });
    }
    finally { write.finish(); }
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
    clearAttachments();
    sessions.current.clear();
    if (view === 'history' || view === 'mcp') setView('chat');
    if (document && opening.current === document.id) {
      setChat(undefined);
      setProposals([]);
      chatRevision.current = {};
      setChatIssue(undefined);
      return;
    }
    requests.cancel('scope');
    writes.cancel('scope');
    if (!previous && !chat && !running) return;
    resetConversation();
    setPrompt('');
  }, [document?.id]);

  // A second tab or a key replacement can also change the recipient.
  const recipient = useRef(api.active);
  useLayoutEffect(() => {
    const prior = recipient.current;
    recipient.current = api.active;
    if (prior && !sameRecipient(prior,api.active)) {
      clearAttachments();
      sessions.current.clear();
      resetConversation();
    }
  }, [api.active]);

  // A typed instruction can run without a removed skill. A skill-only task
  // depends on the skill itself and cannot be reconstructed from its label.
  const priorRun = lastSkills.current?.run;
  const canRepeatTask = !priorRun || priorRun.repeatable &&
    [...priorRun.skills.builtIn,...priorRun.skills.research].every(installed) &&
    retainedGuidance(priorRun.skills.custom, extensionItems).length === priorRun.skills.custom.length;
  const canRegenerate = selectedModel && !chatChanged && !switching && !running && !applying && !!lastSkills.current && canRepeatTask && !proposals.length &&
    lastDocument.current?.id === document?.id && lastDocument.current?.revision === document?.revision && lastPrompt;
  const sendDisabled = chatChanged || switching || applying || !prompt.trim() && !run || blocked || readingFiles || missingContext;
  const canRetry = failed && failed.selection === retrySelection && failed.instruction === prompt && failed.active === active &&
    sameWritingSkills(failed.skills, preview) && (!!prompt || run?.label === failed.label);
  const send = () => {
    if (sendDisabled || running || fileQueue.current) return;
    if (!credential) { openModels(); return; }
    void generate(prompt);
  };

  function resetConversation() {
    lastSkills.current = undefined;
    lastDocument.current = undefined;
    setFailed(undefined);
    setActive([]); mcp.clear();
    chatRevision.current = {};
    setChat(undefined); setProposals([]); setUndone([]); setError(undefined); setChatIssue(undefined);
    setEmptyLine(pickEmptyLine());
    pinThread.current = true;
  }

  const busy = running || applying || readingFiles || switching || savingChat;
  function switchChat(next?: Conversation) {
    if (busy || unsaved) return;
    if (!chatChanged && sameConversation(chat,next)) { setView('chat'); return; }
    if (chat && !chatChanged) sessions.current.set(chat.id, {
      chat, prompt, proposals, undone, skills: lastSkills.current, document: lastDocument.current,
    });
    resetConversation();
    const cached = next && sessions.current.get(next.id);
    const session = sameConversation(cached?.chat,next) ? cached : undefined;
    if (next) sessions.current.delete(next.id);
    chatRevision.current.saved = next;
    setChat(next); setPrompt(session?.prompt ?? (chatChanged ? prompt : '')); clearAttachments();
    setProposals(session?.proposals ?? []); setUndone(session?.undone ?? []);
    lastSkills.current = session?.skills;
    lastDocument.current = session?.document;
    setView('chat');
    if (view === 'chat') composer.current?.focus({ preventScroll: true });
  }

  async function clearConversation() {
    if (busy) return;
    const revision = chatRevision.current;
    setSavingChat(true);
    try {
      if (chat && !chatChanged) {
        await removeChat(scope, chat.id, revision.saved);
        if (chatRevision.current !== revision) return;
        sessions.current.delete(chat.id);
      }
      clearAttachments();
      resetConversation();
    } catch (error) {
      if (chatRevision.current !== revision) return;
      if (chatConflict(error)) setChatIssue('changed');
      else setError({ writing: 'error' });
    }
    finally { setSavingChat(false); }
  }

  const clearChat = useClearChat(locale, chat, busy, clearConversation);
  const receipt = currentEdit?.shown && <AppliedChanges key={currentEdit.saved.revision} label={messages('structure')[locale].applied}
    items={undone.map(item=>item.proposal)} t={t} disabled={blocked || chatChanged || applying || running}
    undo={()=>void undoAccepted()}/>;
  const anchor=currentEdit?.replyAt;
  const showReceipt=receipt && anchor!==undefined && history[anchor]?.role==='assistant' &&
    (history[anchor].proposalCount!==undefined || history[anchor].content===currentEdit.applied);
  // Keep the preview inside its reply, including while the diff renderer loads.
  // A failed direct write can have a preview without a completed reply.
  const proposalTurn = proposals[0]?.turn;
  const pendingAt = proposalTurn !== undefined && history[proposalTurn]?.proposalCount !== undefined
    && !(showReceipt && anchor===proposalTurn) ? proposalTurn : undefined;
  const pendingChanges = proposals.length > 0 && <PendingChanges items={proposals} t={t} busy={applying || running} blocked={blocked || chatChanged}
    recover={failure?.writing === 'wordEditUnsupported'} accept={items=>void accept(items)} reject={item=>{
      setProposals(items=>items.filter(other=>other!==item));
      if (failure?.writing === 'stale' || failure?.writing === 'wordEditUnsupported') setError(undefined);
    }}/>;
  const empty = !currentEdit && !history.length && !requestText && !failed && !running && !error && !proposals.length;

  const title = {chat:t.assistant,history:t.chatHistory,settings:t.models,mcp:t.mcp,extensions:t.extensions}[view];
  const back = () => setView('chat');
  return <div className="writing-chat" onKeyDownCapture={preventRepeatedEnter} onKeyDown={event=>{
    if ((view === 'settings' || view === 'mcp') && event.key === 'Escape' && !event.defaultPrevented && !isImeKey(event.nativeEvent)) {
      event.preventDefault();
      back();
    }
  }}>
    {mcp.panel}
    {clearChat.dialog}
    <AssistantHeader t={t} title={title}
      busy={busy || unsaved} jump={jump} onNew={() => switchChat()} onHistory={() => setView('history')}
      menuButton={menuButton} viewSwitch={viewSwitch} onBack={view === 'chat' ? undefined : back} onClose={onClose}>
      <button type="button" role="menuitem" disabled={switching || running}
        onClick={() => openModels()}><WritingIcon name="sliders"/>{t.models}</button>
      <button type="button" role="menuitem" disabled={busy || switching} onClick={() => setView('mcp')}><WritingIcon name="plug"/>{t.mcp}</button>
      <button type="button" role="menuitem" onClick={() => setView('extensions')}><WritingIcon name="puzzle"/>{t.extensions}</button>
      {(history.length > 0 || proposals.length > 0 || error) && <button type="button" role="menuitem" disabled={busy}
        aria-haspopup={chat ? 'dialog' : undefined} onClick={clearChat.request}><WritingIcon name="trash"/>{t.reset}</button>}
    </AssistantHeader>
    {view === 'history' && <ChatHistory scope={scope} current={chatChanged ? undefined : chat} locale={locale} disabled={busy || unsaved} onChoose={switchChat}
      onRemoved={id => {
        sessions.current.delete(id);
        if (chat?.id === id && currentDocument.current === scope.target) resetConversation();
      }}/>}
    <AssistantModelSettings api={api} t={t} locale={locale} visible={visible && view === 'settings'} onDone={back}/>
    {view === 'mcp' && visible && mcp.settings(back)}
    <div className="writing-chat-settings" hidden={view !== 'extensions'}>
      <Extensions visible={view==='extensions'} profileId={profileId} packs={packs} t={t} items={extensionItems}
        onDisable={id => setActive(ids => ids.includes(id) ? ids.filter(key => key !== id) : ids)}
        keys={mcp.keys} {...mcp.callbacks(back)} onPrompt={value => {
          const next = prompt ? prompt + '\n' + value : value;
          if (next.length > 8000) return false;
          setPrompt(next); setView('chat'); return true;
        }}/>
      {extensionItems.some(item => item.enabled && item.kind === 'skill') &&
        <button type="button" className="button writing-extension-auto" aria-pressed={auto} onClick={() => setAuto(!auto)}>{t.auto}</button>}
    </div>
    <div className="writing-chat-thread" ref={thread} hidden={view !== 'chat'} role="log" tabIndex={0} aria-label={t.assistant}
      data-empty={empty || undefined}>
      {empty && <div className="writing-chat-empty">
        <AssistantMark animated/>
        <EmptyQuote text={emptyLine} resizing={resizing}/>
      </div>}
      {history.map((item,index)=>{
        if (showReceipt && index===anchor) return receipt;
        const proposal=item.proposalCount!==undefined && !showsChatExhibit(item.content);
        const pending=pendingAt===index;
        const assistant=item.role==='assistant';
        const status=assistant && [messages('structure')[locale].applied,messages('structure')[locale].noChange,t.savedNotShown].includes(item.content);
        return <div className="writing-chat-message" key={index} data-role={item.role} dir={pending ? undefined : 'auto'} data-status={status || undefined}>
          {proposal ? pending ? t.edit : <ProposalHistory title={t.viewChanges} text={item.content}/>
            : assistant && !status ? <ChatReply text={item.content}/> : item.content}
          {pending && pendingChanges}
          {assistant && !proposal && !status && <ReplyActions locale={locale} text={item.content} disabled={blocked || readingFiles || savingChat}
            regenerate={canRegenerate && index===history.length-1 ? ()=>void generate(lastPrompt,true) : undefined}/>}
        </div>;
      })}
      {!showReceipt && receipt}
      {currentEdit && !currentEdit.shown && !applying && <div className="writing-actions">
        <button className="button" disabled={blocked || chatChanged || running} onClick={()=>void undoAccepted()}><WritingIcon name="undo"/>{t.undo}</button>
      </div>}
      {requestText && <div className="writing-chat-message" data-role="user" dir="auto">{requestText}</div>}
      {(running || applying) && <ChatProgress label={applying ? t.saving : progress==='running' ? requests.label(t)??t.running : t[progress]}/>}
      {failed && <div className="writing-chat-message" data-role="user" dir="auto">{failed.label}</div>}
      {(error || failed?.stopped) && <ChatFeedback t={t} error={error} status={messages('structure')[locale].stopped}
        disabled={sendDisabled} retry={canRetry ? send : undefined}
        edit={canRetry && prompt ? ()=>composer.current?.focus() : undefined}/>}
      {unsaved && chat && <ChatFeedback t={t} error={t.chatSaveFailed} disabled={savingChat} retry={()=>void persist(chat)}/>}
      {chatChanged && <ChatFeedback t={t} error={t.chatChanged}/>}
      {pendingAt===undefined && pendingChanges}
    </div>
    <form autoComplete="off" className="writing-chat-compose" inert={creating} hidden={view !== 'chat'} onSubmit={event => { event.preventDefault(); send(); }}
      onDragOver={event => { if (!event.dataTransfer.types.includes('Files')) return; event.preventDefault(); event.stopPropagation(); event.dataTransfer.dropEffect = 'copy'; }}
      onDrop={event => {
        const files = [...(event.dataTransfer.files ?? [])];
        if (!files.length) return;
        event.preventDefault();
        event.stopPropagation();
        addFiles(files);
      }}>
      {selection !== undefined && !caret && <div className="writing-selection" role="status">
        <WritingIcon name="document"/>
        <span>{selectionLabel}</span>
        <button type="button" className="button writing-icon-button" aria-label={t.clearSelection} title={t.clearSelection}
          disabled={running || applying} onClick={()=>{clearSelection(); composer.current?.focus({preventScroll:true});}}>
          <WritingIcon name="close"/>
        </button>
      </div>}
      {mcp.chip(busy)}
      {attachments.length > 0 && <ul className="writing-attachments" aria-label={t.attachFiles}>
        {attachments.map((attachment, index) => <li key={attachment.name + index} className="writing-attachment-chip">
          <WritingIcon name={attachment.kind === 'image' ? 'image' : 'document'}/>
          <span dir="auto">{attachmentLabel(attachment)}</span>
          <button type="button" className="button writing-icon-button" aria-label={`${t.remove}: ${attachment.name}`} disabled={running || readingFiles}
            onClick={() => setAttachments(items => items.filter((_, position) => position !== index))}><WritingIcon name="close"/></button>
        </li>)}
      </ul>}
      <SkillInput t={t} groups={packs} input={composer} readOnly={creating} prompt={prompt} setPrompt={setPrompt} items={extensionItems}
        allowEmpty={!!run} placeholder={run ? run.readOnly ? t.skillPrompt : messages('structure')[locale].fixPrompt : t.message}
        active={active} setActive={setActive} preview={previewSkills} running={running} send={send} addFiles={addFiles} readingFiles={readingFiles}
        modelPicker={<AssistantModelPicker api={api} t={t} disabled={running || !!proposals.length} trigger={modelTrigger} onOpen={() => openModels(true)}/>}
        submitButton={<ChatSubmit t={t} disabled={sendDisabled} stop={running && !applying ? ()=>requests.cancel() : undefined}/>}/>
    </form>
  </div>;
}

export default memo(Assistant);
