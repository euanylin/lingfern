import { liveQuery } from 'dexie';
import { lazy, memo, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { saveWritingEdits } from '../../data/writing';
import { removeChat, sameConversation, saveChat, type Conversation } from '../../data/assistantChats';
import { writingFields, writingLimit, type WritingRevision } from '../../shared/writing';
import { assistantTurn } from '../api/turn';
import { useAssistantRequests, type AssistantRequest } from '../api/request';
import { writingSkillLabels, writingSkillRun, writingSkills } from './skillContext';
import { messages } from '../../locales';
import { assistantQuestion, assistantSource, suggestionsRequested, formatOnlyRequest, writingMessageLimit, writingPlan, writingWindow, writingFormatRequest, writingReadOnly, splitChatExhibits, showsChatExhibit, type ChatExhibit, type WritingFormat, type WritingMessage, type WritingAttachment } from '../../shared/writingAi';
import { addAttachments, attachmentLabel, type AttachmentFailure } from './attachments';
import { AssistantHeader } from './AssistantHeader';
import { ChatHistory } from './ChatHistory';
import { ChatProgress, ReplyActions, JumpToLatest } from './ChatControls';
import { containsCredential } from '../../shared/assistant';
import { ChatReply } from './ChatReply';
import { AssistantModelPicker, AssistantModelSettings, useAssistantModels } from '../api/AssistantModels';
import { WritingIcon } from './WritingIcon';
import { AssistantMark } from './AssistantMark';
import { EmptyQuote } from './EmptyQuote';
import type { WritingDiffProps } from './WritingDiff';
import { downloadTextFile } from '../downloadTextFile';
import { fileStem } from './files';
import { skillPacks } from './skillPacks';
import { useChatScroll } from '../api/useChatScroll';
import { SkillInput, useComposerHeight } from './SkillInput';
import { Extensions } from './Extensions';
import { readExtensions, type WritingExtension } from './extensionStore';
import { builtInSkills, selectBuiltInSkills } from './builtInSkills';
import { researchSkills, researchAllowsEdits, selectResearchSkills } from './researchSkills';
import type { Locale } from '../../shared/locale';
import { replyFailureText } from '../api/provider';
import type { WritingCopy } from './copy';
import type { DocumentSelection } from './offsets';
import './assistant.css';

type ConversationMessage = WritingMessage & { proposalCount?: number };
type Proposal = {
  id: string; base?: WritingRevision; title: string; before: string; after: string; full: string;
  format?: WritingFormat; word?: DocumentSelection['word']; start?:number; end?:number; alternative?:boolean; summary?:string;
};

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
  blocked: boolean; t: WritingCopy; onApplied: (rows: WritingRevision[], open?: string) => Promise<boolean>;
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
  const opening = useRef<string | undefined>(undefined);
  const latest = useRef({ revision: document?.revision, blocked });
  useLayoutEffect(() => { latest.current = { revision: document?.revision, blocked }; }, [document?.revision, blocked]);
  const [savingChat, setSavingChat] = useState(false);
  const [unsaved, setUnsaved] = useState(false);
  const [view, setView] = useState<'chat' | 'settings' | 'extensions' | 'history'>('chat');
  const [requestText, setRequestText] = useState('');
  const [failed, setFailed] = useState<{ label:string; instruction:string; stopped:boolean; skills:string[] }>();
  const composer = useRef<HTMLTextAreaElement>(null);
  const viewSwitch = useRef<HTMLButtonElement>(null);
  const modelTrigger = useRef<HTMLButtonElement>(null);
  const returnToModel = useRef(false);
  const previousView = useRef(view);
  const [running, setRunning] = useState(false);
  const { thread, pinThread, jump } = useChatScroll(view === 'chat', running, history.at(-1));
  const [applying, setApplying] = useState(false);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [undone, setUndone] = useState<{ proposal: Proposal; saved: WritingRevision; previousId?: string }[]>([]);
  const [extensionItems, setExtensions] = useState<WritingExtension[]>([]);
  const [active, setActive] = useState<string[]>([]);
  const packs = useMemo(() => skillPacks(t, removedSkills), [t, removedSkills]);
  useLayoutEffect(() => {
    if (removedSkills?.length) setActive(ids => ids.some(id => removedSkills.includes(id)) ? ids.filter(id => !removedSkills.includes(id)) : ids);
  }, [removedSkills]);
  const [mcpResult, setMcpResult] = useState('');
  // Only offer to resend while the original inputs and destination are current.
  useLayoutEffect(() => setFailed(undefined),
    [document?.id,document?.revision,documentRange,selectedModel,selectedEffort,attachments,mcpResult]);
  const [auto, setAuto] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const requests = useAssistantRequests(profileId,api.active);
  const writes = useAssistantRequests(profileId,api.active);
  const lastPrompt = history.at(-2)?.content;
  const lastSkills = useRef<ReturnType<typeof skillsFor> & {run?:ReturnType<typeof writingSkillRun>; readOnly:boolean}>(undefined);
  const lastDocument = useRef<{ id: string; revision: string; range?: DocumentSelection }>(undefined);
  // Live actions keep their revision checks and never come from persisted text.
  const sessions = useRef(new Map<string, {
    chat: Conversation; prompt: string; proposals: Proposal[]; undone: typeof undone;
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
  useLayoutEffect(() => {
    if (previousView.current === view) return;
    previousView.current = view;
    const root = globalThis.document.documentElement;
    const mouse = root.hasAttribute('data-pointer-input') && !root.hasAttribute('data-touch-input');
    const chatTarget = returnToModel.current && modelTrigger.current ? modelTrigger : mouse ? composer : menuButton;
    (view === 'chat' ? chatTarget : viewSwitch).current?.focus({ preventScroll: true });
    if (view === 'chat') returnToModel.current = false;
  }, [view]);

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

  async function persist(item: Conversation, target = scope.target) {
    setSavingChat(true);
    try {
      const keys = api.credentials.map(row => row.key).filter(key => key.length >= 4);
      const messages = item.messages.map(line => ({
        role: line.role, proposalCount: line.proposalCount,
        content: keys.reduce((text, key) => text.replaceAll(key, '••••'), line.content),
      }));
      await saveChat({ ...scope, target }, { ...item, messages });
      if (currentDocument.current === target) setUnsaved(false);
    } catch { if (currentDocument.current === target) setUnsaved(true); }
    finally { setSavingChat(false); }
  }

  async function generate(instruction: string, redo = false) {
    const selectedRun = redo ? lastSkills.current?.run : run;
    if (redo && !canRepeatTask) return;
    if (!activeModel || !instruction.trim() && !selectedRun || running || applying || switching || savingChat || fileQueue.current || blocked || requests.pending() || writes.pending()) return;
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
    const readOnly = redo ? lastSkills.current!.readOnly
      : selectedRun ? selectedRun.readOnly : manualRead || writingReadOnly(instruction) || assistantQuestion(instruction);
    const suggest = !selectedRun && !readOnly && suggestionsRequested(instruction);
    const formatOnly = !selectedRun && !readOnly && formatOnlyRequest(instruction);
    const formatting = !selectedRun && writingFormatRequest.test(instruction);
    const loadSkills = writingSkills(skills,installed,selectedRun ? '' : instruction);
    const label = selectedRun?.label ?? instruction;
    const documentSize = JSON.stringify(docs).length;
    let excerpt: ReturnType<typeof writingWindow> | undefined;
    const validProposal = (item: Proposal) => item.base ? item.base.revision === document?.revision &&
      (!range || item.start === range.start && item.end === range.end) : !range;
    const pending = proposals.map((item,index) => validProposal(item)
      ? {choice:index+1,title:item.title,after:(item.summary ?? item.after).slice(0,1200)} : {choice:index+1,stale:true});
    const canUndo = !range && undone.length > 0 && undone.every(item => item.saved.revision === document?.revision);
    const lastEdit = canUndo && undone[0].proposal;
    const context = {
      ...(lastEdit && {lastEdit:lastEdit.summary?.slice(0,1200) ?? {before:lastEdit.before.slice(0,600),after:lastEdit.after.slice(0,600)}}),
      instruction:selectedRun?.instruction ?? instruction, ...(selectedRun && {skillOnly:true}), locale, module:'writing',
      canUndo, ...(pending.length && {pending}), ...(!redo && mcpResult && { externalToolResult: mcpResult }),
      ...(!redo && attachments.length && { attachedFiles: attachments.map(({ kind, name }) => ({ kind, name })) }),
      documentScope: range ? 'selection' : document ? 'current' : 'none',
      ...(formatting && { formatRequest: true }),
      ...(readOnly && { responseMode: 'chat only' }),
      ...(suggest && { suggestionsOnly: true }), ...(formatOnly && { formatOnly: true }),
    };
    // Omit previous document payloads from chat history.
    const previous = redo ? history.slice(0, -2) : history;
    const keys = api.credentials.map(row => row.key);
    const sendingDraft = !redo && instruction === prompt;
    const interrupted = (stopped:boolean) => {
      if (!sendingDraft || currentDocument.current !== scope.target) return;
      setPrompt(value => value || instruction);
      if (!containsCredential(label,keys) && latest.current.revision === document?.revision)
        setFailed({ label, instruction, stopped, skills:active });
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
    setError(''); setRunning(true);
    try {
      const wordFormat = document?.docx && (!range || range.word)
        ? await import('./wordFormatActions').then(({readWordFormat}) => readWordFormat(document,range?.word)).catch(() => undefined)
        : undefined;
      signal.throwIfAborted();
      if (latest.current.blocked || latest.current.revision !== document?.revision) throw Error('WRITING_CONFLICT');
      const prior = previous.map(item => item.proposalCount ? {role:item.role,content:t.edit} : item);
      const plan = await assistantTurn({
        path:'/api/writing/generate', signal, keys, history:prior, stale:'WRITING_CONFLICT',
        connection:{provider,model,key,anthropicMaxTokens:activeModel.anthropicMaxTokens,baseUrl:activeModel.baseUrl,attachments:redo ? [] : attachments,
          ...(selectedEffort && {effort:selectedEffort,adaptive:activeModel.effort?.adaptive})},
        current:() => operation.current() && currentDocument.current === scope.target
          && !latest.current.blocked && latest.current.revision === document?.revision,
        context:turn => {
          const payload = {...context,wordFormat,...loadSkills(turn.skills)};
          const available = writingMessageLimit - JSON.stringify({...payload,documents:[],repair:turn.repair && {code:turn.repair.code}}).length;
          if (!docs.length || !excerpt && documentSize <= Math.min(74_000,available)) return {...payload,documents:docs};
          const {markdown,...meta} = docs[0];
          excerpt = writingWindow(markdown,turn.read?.offset,available - JSON.stringify(meta).length);
          return {...payload,documents:[{...meta,...excerpt}]};
        },
        parse:raw => writingPlan(raw,range ? {...docs[0],selection:true} : docs[0],readOnly,excerpt),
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
            const result = await accept(chosen,operation);
            if (!result) return;
            reply = result;
          }
        }
      }
      if (plan.kind === 'changes') {
        if (selectedRun && plan.rows.some(item=>item.id!==document?.id || item.format)) throw Error('SCOPE');
        if (plan.legacy && (adviceSkill && !formatting || research && !researchAllowsEdits(skills.research))) throw Error('SCOPE');
        const candidates: Proposal[] = [];
        const selection = {start:range?.start,end:range?.end,alternative:plan.alternatives};
        for (const item of plan.rows) {
          if (item.format && item.replacement === undefined) {
            if (!document || document.id !== item.id || (range && !range.word)) throw new Error('SCOPE');
            if (wordFormat && Object.entries(item.format).every(([field,value]) => Reflect.get(wordFormat,field) === value)) continue;
            candidates.push({ ...selection, id: document.id, base: document, title: document.title, before: range ? source.markdown : t.document,
              after: formatSummary(item.format, t), full: document.markdown, format: item.format, word: range?.word });
            continue;
          }
          if (item.replacement === undefined || formatOnly || (item.format && range)) throw new Error('SCOPE');
          const beforeText = item.id === 'new' ? '' : source.markdown;
          const split = splitChatExhibits(item.replacement, beforeText);
          exhibits.push(...split.exhibits);
          const replacement = split.exhibits.length ? split.text : item.replacement;
          if (!replacement && split.exhibits.length) continue;
          if (item.id === 'new') {
            if (research || range || !replacement.trim()) throw new Error('SCOPE');
            candidates.push({ id: crypto.randomUUID(), title: item.title ?? t.untitled, before: '', after: replacement, full: replacement, format:item.format });
            continue;
          }
          if (!document || document.id !== item.id) throw new Error('SCOPE');
          if (replacement === beforeText) continue;
          if (!range && !replacement.trim()) throw new Error('SCOPE');
          const restored = source.restore(replacement);
          const full = range ? document.markdown.slice(0, range.start) + restored + document.markdown.slice(range.end) : restored;
          if (full.length > writingLimit) throw Error('CONTEXT');
          candidates.push({ ...selection, id: document.id, base: document, title: document.title, before: beforeText, after: replacement, full,
            format:item.format, summary:item.changeSummary });
        }
        const { visibleWritingChange } = await import('./markdown');
        signal.throwIfAborted();
        if (latest.current.blocked || latest.current.revision !== document?.revision) throw Error('WRITING_CONFLICT');
        const next = candidates.filter(item => item.full === item.base?.markdown ||
          visibleWritingChange(item.base?.markdown ?? '',item.full,item.start !== undefined));
        if (!next.length && !exhibits.length) reply = messages('structure')[locale].noChange;
        if (next.length) {
          const direct = !suggest && plan.intent !== 'suggest' && next.length === 1 && !exhibits.length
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
      lastDocument.current = target && revision && (!range || revision === document?.revision)
        ? { id: target, revision, range } : undefined;
      // History may display the proposed wording, but cannot replay an edit command.
      const drawn = exhibits.map(item => item.lang === 'html' || item.lang === 'md' ? item.body : '```' + item.lang + '\n' + item.body + '\n```').join('\n\n');
      reply = drawn || reply;
      const transcript: ConversationMessage[] = [...(created ? [] : previous), { role: 'user', content: label }, { role: 'assistant', content: reply, proposalCount }];
      const completed = { id: !created && chat ? chat.id : crypto.randomUUID(), updated: Date.now(), messages: transcript };
      setChat(completed);
      void persist(completed, currentDocument.current);
      if (!redo) setAttachments([]);
      if (!redo && mcpResult) setMcpResult(current => current === mcpResult ? '' : current);
    } catch (error) {
      if (!operation.current()) return;
      interrupted(false);
      const emptyDraft = !range && !readOnly && !pending.length && !document?.markdown.trim();
      setError(error instanceof Error && error.message === 'WRITING_CONFLICT' ? t.stale
        : error instanceof Error && error.message === 'UNCONFIRMED_RESULT' ? messages('structure')[locale].noChange
        : error instanceof Error && ['SCOPE','INVALID_RESPONSE','INVALID_TOOL','WRITING_PATCH'].includes(error.message)
          ? emptyDraft ? t.draftRejected : t.editRejected
        : replyFailureText(signal.reason ?? error, locale, t.error));
    }
    finally { if (operation.finish()) { setRequestText(''); setRunning(false); } }
  }

  function startWrite(operation?:AssistantRequest) {
    if (blocked || applying || (operation ? !operation.current() : requests.pending())) return;
    const finish = () => { opening.current = undefined; setApplying(false); };
    const write = writes.begin(finish);
    if (!write) return;
    setApplying(true); setError('');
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

  async function accept(changes: Proposal[], operation?: AssistantRequest) {
    const write = startWrite(operation);
    if (!write) return false;
    try {
      write.guard();
      if (changes.some(item=>item.base && item.base.revision !== latest.current.revision)) throw Error('WRITING_CONFLICT');
      const { formatDocument, stageWordText } = await import('./wordFormatActions');
      const edits = await Promise.all(changes.map(async ({ base, id, title, full, format, word }) => {
        const content = { ...(base ? writingFields(base) : { folder: '', deleted: false, title }), markdown: full };
        const staged = format ? await formatDocument(content, format, word)
          : await stageWordText(base ?? { ...content, markdown:'' }, full);
        return { id, expected: base?.revision, content: { ...content, ...staged } };
      }));
      write.guard();
      const created = changes.every(item => !item.base) ? changes[0].id : undefined;
      opening.current = created;
      const saved = await saveWritingEdits(profileId, edits, write.guard);
      if (!write.current() || currentDocument.current !== scope.target && currentDocument.current !== created) {
        // A local transaction can finish while the user switches documents.
        // Queue that revision without switching back or reviving this chat.
        void onApplied(saved);
        return false;
      }
      setUndone(changes.map((proposal, index) => ({ proposal, saved: saved[index], previousId: created ? scope.target : undefined })));
      setProposals(prior => prior.filter(item => !changes.includes(item) && !(item.alternative && changes.some(change=>change.id===item.id))));
      const shown = await onApplied(saved, created);
      if (!write.current()) return false;
      if (!shown && !operation && currentDocument.current === (created ?? scope.target)) setError(t.savedNotShown);
      return shown ? messages('structure')[locale].applied : t.savedNotShown;
    } catch (error) {
      if (!write.current()) return false;
      operation?.signal.throwIfAborted();
      setError(error instanceof Error && (error.name === 'WordEditUnsupported' || error.message === 'WRITING_FORMAT') ? t.wordEditUnsupported
        : error instanceof Error && error.message === 'WRITING_CONFLICT' ? t.stale : t.saveError);
    }
    finally { write.finish(); }
  }

  async function undoAccepted(operation?:AssistantRequest) {
    const write = startWrite(operation);
    if (!write) return;
    try {
      const restored = await saveWritingEdits(profileId, undone.map(({ proposal, saved }) => ({
        id: saved.id, expected: saved.revision, content: proposal.base ? writingFields(proposal.base) : { ...writingFields(saved), deleted: true },
      })),write.guard);
      if (!write.current()) { void onApplied(restored); return false; }
      setUndone([]);
      const shown = await onApplied(restored, undone[0]?.previousId);
      if (!shown && restored.some(item => !item.deleted && item.id === currentDocument.current)) setError(t.savedNotShown);
      return shown;
    } catch (error) {
      if (!write.current()) return false;
      operation?.signal.throwIfAborted();
      setError(error instanceof Error && error.message === 'WRITING_CONFLICT' ? t.stale : t.saveError);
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
    if (view === 'history') setView('chat');
    if (document && opening.current === document.id) {
      setChat(undefined);
      setProposals([]);
      setUnsaved(false);
      return;
    }
    requests.cancel('scope');
    writes.cancel('scope');
    if (!previous && !chat && !running) return;
    resetConversation();
    setPrompt('');
  }, [document?.id]);

  // A second tab or a key replacement can also change the recipient.
  const recipient = useRef(credential);
  useLayoutEffect(() => {
    const prior = recipient.current;
    recipient.current = credential;
    if (prior && (prior.id !== credential?.id || prior.provider !== credential.provider
      || prior.baseUrl !== credential.baseUrl || prior.key !== credential.key)) {
      clearAttachments();
      sessions.current.clear();
      resetConversation();
    }
  }, [credential]);

  // A typed instruction can run without a removed skill. A skill-only task
  // depends on the skill itself and cannot be reconstructed from its label.
  const priorRun = lastSkills.current?.run;
  const canRepeatTask = !priorRun || priorRun.repeatable &&
    [...priorRun.skills.builtIn,...priorRun.skills.research].every(installed) &&
    priorRun.skills.custom.every(item => extensionItems.some(ext=>ext.id===item.id && ext.enabled));
  const canRegenerate = selectedModel && !switching && !running && !applying && !!lastSkills.current && canRepeatTask && !proposals.length &&
    lastDocument.current?.id === document?.id && lastDocument.current?.revision === document?.revision && lastPrompt;
  const sendDisabled = switching || applying || savingChat || !prompt.trim() && !run || blocked || readingFiles || missingContext;
  const canRetry = failed && failed.instruction === prompt && failed.skills === active && (!!prompt || run?.label === failed.label);
  const send = () => {
    if (sendDisabled || running || fileQueue.current) return;
    if (!credential) { openModels(); return; }
    void generate(prompt);
  };

  function resetConversation() {
    lastSkills.current = undefined;
    lastDocument.current = undefined;
    setFailed(undefined);
    setActive([]); setMcpResult('');
    setChat(undefined); setProposals([]); setUndone([]); setError(''); setUnsaved(false);
    setEmptyLine(pickEmptyLine());
    pinThread.current = true;
  }

  const busy = running || applying || readingFiles || switching || savingChat;
  function switchChat(next?: Conversation) {
    if (busy || unsaved) return;
    if (sameConversation(chat,next)) { setView('chat'); return; }
    if (chat) sessions.current.set(chat.id, {
      chat, prompt, proposals, undone, skills: lastSkills.current, document: lastDocument.current,
    });
    resetConversation();
    const cached = next && sessions.current.get(next.id);
    const session = sameConversation(cached?.chat,next) ? cached : undefined;
    if (next) sessions.current.delete(next.id);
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

  const empty = !history.length && !requestText && !failed && !running && !error && !proposals.length;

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
    {view === 'history' && <ChatHistory scope={scope} current={chat} locale={locale} disabled={busy || unsaved} onChoose={switchChat}
      onRemoved={id => {
        sessions.current.delete(id);
        if (chat?.id === id && currentDocument.current === scope.target) resetConversation();
      }}/>}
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
    <div className="writing-chat-thread" ref={thread} hidden={view !== 'chat'} role="log" tabIndex={0} aria-label={t.assistant}
      data-empty={empty || undefined}>
      {empty && <div className="writing-chat-empty">
        <AssistantMark animated/>
        <EmptyQuote text={emptyLine} resizing={resizing}/>
      </div>}
      {history.map((item, index) => <div className="writing-chat-message" key={index} data-role={item.role} dir="auto">
        {item.role === 'assistant' && item.proposalCount !== undefined && showsChatExhibit(item.content) && <ChatReply text={item.content}/>}
        {item.proposalCount !== undefined
          ? showsChatExhibit(item.content) ? null : index === history.length - 1 && proposals.length ? t.edit
            : <ProposalHistory title={t.edit} text={item.content}/>
          : item.role === 'assistant' ? <ChatReply text={item.content}/> : item.content}
        {item.role === 'assistant' && (item.proposalCount === undefined || index !== history.length - 1 || !proposals.length || showsChatExhibit(item.content)) &&
          <ReplyActions locale={locale} text={item.content}>
            {canRegenerate && index === history.length - 1 && <button type="button" className="button writing-icon-button"
              aria-label={t.regenerate} title={t.regenerate} disabled={blocked || readingFiles || savingChat}
              onClick={() => void generate(lastPrompt, true)}><WritingIcon name="restore"/></button>}
          </ReplyActions>}
      </div>)}
      {requestText && <div className="writing-chat-message" data-role="user" dir="auto">{requestText}</div>}
      {running && <ChatProgress label={t.running}/>}
      {failed && <div className="writing-chat-message" data-role="user" dir="auto">{failed.label}</div>}
      {failed?.stopped && !error && <span className="muted" role="status">{messages('structure')[locale].stopped}</span>}
      {error && <p className="error" role="alert">{error}</p>}
      {canRetry && <div className="writing-actions"><button type="button" className="button" disabled={sendDisabled} onClick={send}>{t.retry}</button></div>}
      {unsaved && chat && <p className="error" role="alert">{t.chatSaveFailed}{' '}
        <button className="button" disabled={savingChat} type="button" onClick={() => void persist(chat)}>{t.retry}</button></p>}
      {(proposals.length > 0 || undone.length > 0) && <div className="writing-proposals">
        <Suspense fallback={<AssistantMark thinking/>}>
          {proposals.map((proposal,index) => <article className="writing-proposal" key={proposal.id+'-'+index}>
            <h3 dir="auto">{proposal.alternative && (index+1)+' · '}{proposal.title}</h3>
            {proposal.format && proposal.full !== proposal.base?.markdown && <p>{formatSummary(proposal.format,t)}</p>}
            <WritingDiff before={proposal.before} after={proposal.after} format={!!proposal.format && proposal.full === proposal.base?.markdown} t={t}/>
            <div className="writing-actions">
              <button className="primary" disabled={blocked || applying || running} onClick={() => void accept([proposal])}>{t.accept}</button>
              <button className="button" disabled={applying || running} onClick={() => {
                setProposals(items => items.filter(item => item !== proposal));
                if (error === t.wordEditUnsupported) setError('');
              }}>{t.reject}</button>
              {error === t.wordEditUnsupported && proposal.full && proposal.full !== proposal.base?.markdown &&
                <button type="button" className="button" onClick={() =>
                  downloadTextFile(fileStem(proposal.title) + '.md',proposal.full,'text/markdown')}>{t.export} Markdown</button>}
            </div>
          </article>)}
          {(proposals.length > 1 && !proposals.some(item=>item.alternative) || undone.length > 0) && <div className="writing-actions writing-chat-replies">
            {proposals.length > 1 && !proposals.some(item=>item.alternative) && <button className="primary" disabled={blocked || applying || running} onClick={() => void accept(proposals)}>{t.acceptAll}</button>}
            {undone.length > 0 && <button className="button" disabled={blocked || applying || running} onClick={() => void undoAccepted()}>{t.undo}</button>}
          </div>}
        </Suspense>
      </div>}
    </div>
    <JumpToLatest label={t.jumpLatest} jump={jump}/>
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
        submitButton={running ? <button key="stop" type="button" className="primary writing-icon-button" aria-label={t.stop} title={t.stop} onClick={event => { event.preventDefault(); requests.cancel(); }}><WritingIcon name="stop"/></button>
          : <button key="send" type="submit" className="primary writing-icon-button" aria-label={t.send} title={t.send} disabled={sendDisabled}><WritingIcon name="send"/></button>}/>
    </form>
  </div>;
}

export default memo(Assistant);
