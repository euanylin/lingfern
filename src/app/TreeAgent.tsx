import { graphemePrefix } from '../shared/graphemes';
import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { liveQuery } from 'dexie';
import { finishTreeChat, treeDraftState, treeIdentity, type TreeChatLine, type TreeDraftCursor } from '../data/treeDraft';
import { isChatRemoved, sameConversation, type Conversation } from '../data/assistantChats';
import { ChatHistory, useClearChat } from './writing/ChatHistory';
import { messages } from '../locales';
import type { Locale } from '../shared/locale';
import { editorForm, type TreeDiagram } from '../shared/tree-diagram';
import { writtenTreeInputHint } from '../shared/tree';
import { resolveLanguage, selectedLanguage } from '../shared/tree-language';
import { assistantQuestion, writingReadOnly } from '../shared/writingAi';
import { containsCredential, PlanError } from '../shared/assistant';
import { modelConnection } from './api/agent';
import { assistantTurn } from './api/turn';
import { useChatScroll } from './api/useChatScroll';
import { useAssistantMcp } from './api/AssistantMcp';
import { useAssistantRequests, useRecipientHistory } from './api/request';
import type { TreeTheory } from '../shared/tree-theory';
import { convertible } from '../shared/theory-conversion';
import { expandedSyntax } from '../shared/tree-phrases';
import { boardAnalysis, parseTarget, requestTheories, treeContext, pendingIssues, type ParseTrigger } from './structure/context';
import type { TreeGuidance } from './structure/skills';
import { applySuggestions, inputTreePlan, treePlan, type TreeIssue, type TreeTask } from '../shared/tree-agent';
import { treeDiff } from '../shared/structure-edits';
import { AssistantModelPicker, AssistantModelSettings, useAssistantModels } from './api/AssistantModels';
import { describeReplyFailure, formatReplyFailure, needsProviderSettings, type ReplyFailure } from './api/provider';
import { SettingsPicker } from './SettingsPicker';
import { isImeKey, preventRepeatedEnter } from './ime';
import { treeSkillContext, treeSkillPack, treeSkillRun, treeSkillTask } from './structure/skills';
import { AssistantHeader } from './writing/AssistantHeader';
import { AssistantMark } from './writing/AssistantMark';
import { ChatReply } from './writing/ChatReply';
import { ChangeReceipt, ChatFeedback, ChatSubmit, ChatProgress, ReplyActions } from './writing/ChatControls';
import { SkillInput, useComposerHeight } from './writing/SkillInput';
import { WritingIcon } from './writing/WritingIcon';
import './writing/assistant.css';

type Props = {
  panel: RefObject<HTMLDialogElement | null>; present: boolean;
  profileId: string; locale: Locale; workId: string; snapshotId?: string; tree: TreeDiagram; selected: string; disabled: boolean;
  prompts: Map<string,string>; sessionTheories: Map<string,TreeTheory>;
  source: string; guidance:TreeGuidance; candidates:string[]; onCandidate:(choice:number)=>boolean;
  canUndo:boolean; canRedo:boolean; onTravel:(direction:'undo'|'redo')=>boolean; onTheory:()=>void;
  revision: RefObject<number>; draftSave: RefObject<Promise<void> | undefined>; draftCursor: RefObject<TreeDraftCursor>;
  chat?: TreeChatLine[]; chatId: string; chatUpdated?: number;
  onChat: (messages: TreeChatLine[], id: string, updated?: number) => void;
  onApply: (tree: TreeDiagram, alternative?: { reason: string; changes: string; others:{tree:TreeDiagram;reason:string}[]; chat?:TreeChatLine[] }, operation?:'generate'|'project', inputChat?:TreeChatLine[]) => void; onLocate: (id: string) => void;
  auto: boolean; onAuto: (auto: boolean) => void; trigger?: number;
  inputTarget?: TreeDiagram; parseTrigger?: ParseTrigger; onParseDone:(event:ParseTrigger)=>void;
  blank: boolean; open: boolean; opening: boolean; onReady: (ready: boolean) => void; onClose: () => void; mobile: boolean;
};
type Finding = TreeIssue & { applied?: boolean };
type Result = { version: number; issues: Finding[]; scope?: string; line: TreeChatLine; answer: string };
type Request = { task: TreeTask; instruction: string; scope?: string; selected: string; skills: string[]; version: number;
  run?:ReturnType<typeof treeSkillRun>; compactRetry?:boolean; automatic?:boolean; parse?:ParseTrigger; replaceReply?:TreeChatLine };
const empty: TreeChatLine[] = [];

// A landscape phone or tablet can have a rail and a soft keyboard at the same time.
function usePanelViewport(panel: RefObject<HTMLDialogElement | null>, open: boolean, mobile: boolean) {
  useLayoutEffect(() => {
    const dialog = panel.current, visual = window.visualViewport;
    if (!open || !dialog || !visual) return;
    const reset = () => {
      dialog.style.removeProperty('height');
      dialog.style.removeProperty('top');
      delete dialog.dataset.keyboard;
    };
    const align = () => {
      const focused = document.activeElement;
      const height = visual.height;
      const keyboard = visual.scale === 1 && innerHeight - height >= 64 &&
        (dialog.contains(focused) || dialog.hasAttribute('data-keyboard'));
      if (!keyboard) {
        if (dialog.hasAttribute('data-keyboard')) reset();
        return;
      }
      const offset = visual.offsetTop;
      const bottom = height + offset;
      const anchor = mobile ? document.querySelector('#root > header')?.getBoundingClientRect().bottom ?? offset : offset;
      const top = Math.max(offset, Math.min(anchor,bottom - 340));
      dialog.toggleAttribute('data-keyboard',keyboard);
      dialog.style.top = top + 'px';
      dialog.style.height = Math.max(0,bottom - top) + 'px';
      if (focused instanceof HTMLInputElement && dialog.contains(focused)) {
        focused.scrollIntoView({ block:'nearest' });
      }
    };
    align();
    visual.addEventListener('resize',align);
    visual.addEventListener('scroll',align);
    window.addEventListener('resize',align);
    dialog.addEventListener('focusin',align);
    return () => {
      visual.removeEventListener('resize',align);
      visual.removeEventListener('scroll',align);
      window.removeEventListener('resize',align);
      dialog.removeEventListener('focusin',align);
      reset();
    };
  }, [panel,open,mobile]);
}

export function TreeAgent({ panel, present, profileId, locale, workId, snapshotId, tree:board, selected, disabled, prompts, revision, draftSave, draftCursor, chat: savedChat = empty, chatId: savedId, chatUpdated, onChat, onApply,
  onLocate, source, guidance, canUndo, canRedo, onTravel, sessionTheories, candidates, onCandidate, onTheory, auto, onAuto, trigger, inputTarget, parseTrigger, onParseDone, blank, open, opening, onReady, onClose, mobile }: Props) {
  const t = messages('structure')[locale], w = messages('writing')[locale], api = messages('api')[locale];
  // A triangle is a display choice. Check the underlying syntax and compare
  // the stored draft against the exact board that was saved.
  const tree=useMemo(()=>expandedSyntax(board),[board]);
  // Remote deletion must not autosave this board over another tab's newer draft.
  // Publish a fresh thread only when the user starts or selects one.
  const [detached, setDetached] = useState<{ from: string; to: string }>();
  const freshId = detached?.from === savedId ? detached.to : undefined;
  const chat = freshId ? empty : savedChat;
  const chatId = freshId ?? savedId;
  // An inactive board can still have an old copy of a deleted conversation.
  const [checkingHistory, setCheckingHistory] = useState(() => !!profileId && !!savedChat.length);
  const visibleChat = checkingHistory ? empty : chat;
  const [selection, setSelection] = useState(false);
  const [skills, setSkills] = useState<string[]>([]);
  const [prompt, setPrompt] = useState(() => prompts.get(savedId) ?? '');
  const [busy, setBusy] = useState<Request>();
  const [checking, setChecking] = useState(false);
  const [lastChange, setLastChange] = useState<{line:TreeChatLine;version:number}>();
  const [repeatable, setRepeatable] = useState<Request>();
  const errors = {
    stale: t.stale, noChange: t.noChange, analysisMismatch: t.analysisMismatch, invalid: t.invalid,
    scopeError: t.scopeError, orderError: t.orderError, conflict: t.conflict, modeError: t.modeError,
    replyFormat: t.replyFormat, skillUnavailable: t.skillUnavailable, connectionError: t.connectionError,
    noModel: api.noModel, error: w.error, chatSaveFailed: w.chatSaveFailed, chatChanged: w.chatChanged,
    draftConflict: messages('growth')[locale].errors.conflict, autoSaveFailed: messages('treeDiagram')[locale].autoSaveFailed,
  };
  const [issue, setError] = useState<'' | keyof typeof errors | ReplyFailure>('');
  const error = typeof issue === 'string' ? issue && errors[issue] : formatReplyFailure(issue, locale, t.evidence);
  const [retry, setRetry] = useState<{ request: Request; configure?: boolean }>();
  const [result, setResult] = useState<Result>();
  const [setup, setSetup] = useState<'menu' | 'picker' | 'history' | 'mcp'>();
  const [changing, setChanging] = useState(false);
  const conversations = { profileId, area: 'tree' as const, target: workId, snapshotId };
  const currentChat = useMemo(() => chat.length ? { id: chatId, messages: chat, updated: chatUpdated ?? 0 } : undefined, [chat,chatId,chatUpdated]);
  const openedChat = useRef<Conversation | undefined>(currentChat);
  const reviews = useRef(new Map<string, { chat: Conversation; result: Result; index: number }>());
  const settings = useAssistantModels(profileId, () => setError('error'), !!profileId && (opening || open || auto || !!busy));
  const { active, switching } = settings;
  const ready = settings.ready && !checkingHistory;
  useLayoutEffect(() => {
    if (opening && (ready || !profileId)) onReady(true);
  }, [opening, ready, profileId, onReady]);
  const requests = useAssistantRequests(profileId,active);
  const recipientHistory=useRecipientHistory('tree/'+workId+'/'+chatId,chat,settings.recipient);
  const mcp = useAssistantMcp(locale,profileId,settings,w,workId + '/' + chatId,() => requests.cancel());
  const local = useAssistantRequests(profileId);
  const composer = useRef<HTMLTextAreaElement>(null);
  const { thread, pinThread, jump } = useChatScroll(open && !setup, !!busy, visibleChat.at(-1));
  const menuButton = useRef<HTMLButtonElement>(null);
  const modelTrigger = useRef<HTMLButtonElement>(null);
  const viewSwitch = useRef<HTMLButtonElement>(null);
  const previousSetup = useRef(setup);
  const lastTrigger = useRef<number | undefined>(undefined);
  const mode = tree.analysis?.mode ?? 'syntax';
  const pack = treeSkillPack(mode,locale,guidance.disabled);
  const sourceOnly = !!source.trim() && !selection && (!!inputTarget || !tree.analysis?.original && tree.nodes.length===1 ||
    skills.includes('parse-syntax') && source.trim()!==tree.analysis?.original.trim() &&
    !source.trimStart().startsWith('{') && writtenTreeInputHint(source)===false);
  const run = prompt.trim() ? undefined : treeSkillRun(pack,skills,blank,sourceOnly);
  const task = run?.task ?? treeSkillTask(mode,skills,prompt);
  useEffect(() => {
    setSkills(current => current.some(id=>guidance.disabled.includes(id)) ? current.filter(id=>!guidance.disabled.includes(id)) : current);
  },[guidance.disabled]);
  const scope = selection && !blank ? selected : undefined;
  const targetNode = busy?.scope ?? selected;
  const name = (id: string) => [id, tree.nodes.find(n => n.id === id)?.label].filter(Boolean).join(' · ');
  const stale = !!result && (revision.current !== result.version || !chat.includes(result.line));
  const stop = () => requests.cancel();
  useLayoutEffect(() => { requests.cancel('scope'); local.cancel('scope'); },[requests,local,workId,chatId]);
  // Unsent questions stay in page memory only. Never carry an active write
  // command, pending request or review action across a work switch.
  useLayoutEffect(() => {
    if (detached && detached.from !== savedId) {
      prompts.delete(detached.from);
      setDetached(undefined);
    }
    const draft = prompt || (!busy?.replaceReply && busy?.instruction);
    if (draft) prompts.set(savedId,draft);
    else prompts.delete(savedId);
  }, [prompts,savedId,detached,prompt,busy]);
  useLayoutEffect(() => {
    if (disabled) { requests.cancel('scope'); local.cancel('scope'); }
  }, [disabled,requests,local]);
  useLayoutEffect(() => {
    if (busy?.parse && busy.version!==revision.current) requests.cancel('scope');
  });
  const placeholder = task === 'fix' ? t.fixPrompt : run ? w.skillPrompt : task === 'review' ? t.reviewPrompt : task === 'auto' ? t.autoPrompt : t.ask;
  useComposerHeight(composer, prompt || placeholder, open && !setup);
  useLayoutEffect(() => {
    const previous = previousSetup.current;
    previousSetup.current = setup;
    if (!open) { if (!present) setSetup(undefined); return; }
    // Preserve focus outside the desktop panel while settings load or the chat remounts.
    const active = document.activeElement;
    const inside = panel.current?.contains(active);
    if (!mobile && active && active !== document.body && !inside) return;
    if (previous === setup && inside) return;
    if (setup) viewSwitch.current?.focus({ preventScroll: true });
    else if (previous) (previous === 'picker' ? modelTrigger : menuButton).current?.focus({ preventScroll: true });
    else if (mobile || matchMedia('(pointer: coarse)').matches) menuButton.current?.focus({ preventScroll: true });
    else if (trigger !== revision.current && !parseTrigger) composer.current?.focus({ preventScroll: true });
  }, [open,present,mobile,setup,panel]);
  usePanelViewport(panel,open,mobile);
  useEffect(() => {
    if (!open && !opening) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || isImeKey(event) || document.querySelector('dialog:modal')) return;
      event.preventDefault();
      if (setup) setSetup(undefined);
      else onClose();
    };
    document.addEventListener('keydown',escape);
    return () => document.removeEventListener('keydown',escape);
  }, [open,opening,onClose,setup]);

  function forgetChat(id: string, preserveDraft = false) {
    const draft = preserveDraft ? prompts.get(id) : undefined;
    reviews.current.delete(id);
    sessionTheories.delete(id);
    prompts.delete(id);
    if (id !== chatId) return;
    if (preserveDraft) {
      requests.cancel('scope'); local.cancel('scope');
      setDetached({ from: savedId, to: crypto.randomUUID() });
    } else onChat([], crypto.randomUUID());
    setLastChange(undefined);
    setRepeatable(undefined);
    setPrompt(draft ?? ''); setResult(undefined); setSelection(false); setSkills([]); setRetry(undefined); setError('');
    pinThread.current = true;
  }

  // A fresh source creates its own board. It never uses the previous thread.
  const independent = (request?: Request) => !!request?.parse && source.trim() !== tree.analysis?.original?.trim();
  const watching = !!profileId && !!chat.length && !changing && !independent(busy);
  const removed = useEffectEvent((id: string) => {
    if (!local.pending() && !independent(busy) && id === chatId) forgetChat(id, true);
  });
  useLayoutEffect(() => {
    if (!watching) return;
    const subscription = liveQuery(() => isChatRemoved({ profileId, area:'tree', target:workId, snapshotId }, chatId)).subscribe({
      next: deleted => { if (deleted) removed(chatId); setCheckingHistory(false); },
      error: () => { setCheckingHistory(false); setError('chatSaveFailed'); },
    });
    return () => subscription.unsubscribe();
  }, [watching, profileId, workId, snapshotId, chatId]);

  async function switchChat(next?: Conversation, clear = false) {
    if (busy || changing || checkingHistory || disabled || requests.pending()) return;
    if (sameConversation(currentChat,next)) { setSetup(undefined); return; }
    const operation = local.begin(() => setChanging(false));
    if (!operation) return;
    const version = revision.current;
    setChanging(true);
    try {
      let archived = false;
      if (currentChat && next?.id !== chatId) {
        await draftSave.current;
        if (!operation.current() || version !== revision.current) return;
        if (clear) {
          await finishTreeChat(conversations, currentChat, draftCursor.current, 'clear', openedChat.current);
          if (operation.current()) forgetChat(chatId);
          return;
        }
        try { await finishTreeChat(conversations, currentChat, draftCursor.current, 'archive'); archived = true; }
        catch (error) {
          if (!(error instanceof Error && error.message === 'CHAT_REMOVED')) throw error;
          prompts.delete(chatId); sessionTheories.delete(chatId);
        }
      }
      if (next && await isChatRemoved(conversations, next.id)) {
        if (operation.current()) forgetChat(next.id, true);
        return;
      }
      if (!operation.current() || version !== revision.current) return;
      if (!currentChat || !archived || !result || stale) reviews.current.delete(chatId);
      else reviews.current.set(chatId, { chat:currentChat, result, index: chat.indexOf(result.line) });
      if (!currentChat) prompts.delete(chatId);
      const id = next?.id ?? crypto.randomUUID();
      const review = reviews.current.get(id);
      const messages = next?.messages ?? [];
      const line = review && messages[review.index];
      setResult(review && line && sameConversation(review.chat,next) ? { ...review.result, line } : undefined);
      reviews.current.delete(id);
      openedChat.current = next;
      onChat(messages, id, next?.updated);
      setLastChange(undefined);
      setRepeatable(undefined);
      setPrompt(prompts.get(id) ?? '');
      setSelection(false); setSkills([]); setRetry(undefined); setError('');
      pinThread.current = true;
      if (!setup) composer.current?.focus({ preventScroll: true });
    } catch (error) {
      if (operation.current()) setError(error instanceof Error && error.message === 'TREE_DRAFT_CHANGED' ? 'draftConflict'
        : error instanceof Error && error.message === 'CHAT_CHANGED' ? 'chatChanged' : 'chatSaveFailed');
    }
    finally { if (operation.finish()) { setChanging(false); setSetup(undefined); } }
  }

  function alternatives(variant:Finding, base:Result, changes:string) {
    const others = base.issues.filter(item => item !== variant && !item.applied && item.severity === 'variant' && item.edits.length)
      .slice(0,4).flatMap(item => {
        try { return [{tree:applySuggestions(tree,[item],base.scope),reason:item.reason}]; }
        catch { return []; }
      });
    return {reason:variant.reason,changes,others};
  }
  // A read opened during a local save can still see the previous board in WebKit.
  async function committedDraft(current: () => boolean, request?: Request) {
    try {
      await draftSave.current;
      const [saved, deleted] = await Promise.all([
        treeDraftState(profileId), independent(request) ? false : isChatRemoved(conversations, chatId),
      ]);
      if (deleted && current()) forgetChat(chatId, true);
      return saved;
    } catch { throw Error('TREE_STORAGE'); }
  }
  async function editFromChat(base: Pick<Result,'version'|'line'>, edit: () => void) {
    if (base.version !== revision.current || disabled || !chat.includes(base.line)) { setError('stale'); return; }
    if (requests.pending()) return;
    const operation = local.begin(() => setChanging(false));
    if (!operation) return;
    setChanging(true);
    try {
      const saved = await committedDraft(operation.current);
      if (!operation.current()) return;
      if (base.version !== revision.current || requests.pending() || saved?.id === workId && saved.identity !== treeIdentity(workId,board)) {
        setError('stale');return;
      }
      edit();
    } catch (error) {
      if (operation.current()) setError(error instanceof Error && error.message==='TREE_STORAGE'
        ? 'autoSaveFailed' : error instanceof PlanError ? 'analysisMismatch' : 'invalid');
    }
    finally { if (operation.finish()) setChanging(false); }
  }
  function apply(items: Finding[], base: Result) {
    return editFromChat(base, () => {
      const next = applySuggestions(tree,items,base.scope);
      const diff = treeDiff(tree,next);
      const alternative = items.find(item => item.severity === 'variant');
      onApply(next,alternative ? alternatives(alternative,base,diff.join('\n')) : undefined);
      if (!alternative) {
        if (base.version === revision.current) { setError('noChange'); return; }
        const issues = base.issues.flatMap(issue => {
          if (items.includes(issue)) return [{ ...issue, applied: true }];
          if (issue.applied) return [issue];
          if (!next.nodes.some(n => n.id === issue.node)) return [];
          if (!issue.edits.length) return [issue];
          try { applySuggestions(tree, [...items,issue], base.scope); return [issue]; } catch { return []; }
        });
        // A follow-up question can come after the review. Update only its originating reply.
        const line = { ...base.line, changes: [base.line.changes,...diff].filter(Boolean).join('\n') };
        onChat(chat.map(message => message === base.line ? line : message), chatId);
        setLastChange({line,version:revision.current});
        setResult({ ...base, line, version: revision.current, issues });
      }
      setError('');
    });
  }

  const question = (request:Request) => request.instruction || request.run?.label || t[request.task];
  async function send(request: Request) {
    const { task, instruction, scope: target, version, skills, selected } = request;
    if (!active || settings.error || switching || disabled || changing || local.pending() || requests.pending() || !instruction && !request.run && task !== 'review') return;
    if (skills.some(id=>guidance.disabled.includes(id))) { setError('stale'); return; }
    if (version !== revision.current || request.replaceReply && request.replaceReply !== chat.at(-1)) { setError('stale'); return; }
    // A regenerated answer replaces one exchange only after validation.
    // It never repeats a mutation or uses the rejected answer as context.
    const prior = request.replaceReply ? chat.slice(0,-2) : chat;
    const label = question(request);
    const operation = requests.begin(reason => {
      setBusy(undefined);
      if (reason !== 'scope') {
        setRetry({ request });
        setPrompt(value => value || instruction);
      }
    });
    if (!operation) return;
    const { signal, current } = operation;
    const { credential, item } = active;
    const secrets = settings.secrets.filter(key => key.length >= 4);
    pinThread.current = true;
    setError(''); setRetry(undefined); setChecking(false); setBusy(request);
    if (instruction) setPrompt(value => value.trim() === instruction ? '' : value);
    const questionOnly = task==='auto' && assistantQuestion(instruction);
    const editing = !questionOnly && task==='auto' && skills.length===1 && skills[0]==='fix-'+mode;
    const policy = writingReadOnly(instruction) ? 'ask' : editing ? 'fix' : task;
    try {
      // A fresh source submission has no relationship to the previous graph or conversation.
      const targetTree = request.parse ? parseTarget(inputTarget ?? tree,request.parse) : tree;
      // A chat request can generate a new tree or edit the visible one.
      // Only a whole-tree generation may consume the pending selection.
      const queued = !request.parse && policy==='auto' && !questionOnly && (!target || target===tree.root) ? inputTarget : undefined;
      const generationTree = queued ?? targetTree;
      const pendingAnalysis = queued && resolveLanguage(selectedLanguage(queued.analysis!),source);
      const configurable = convertible(generationTree);
      const contextSource = policy==='auto' && !questionOnly || !tree.analysis?.original ? source : '';
      const snapshot = request.parse ? {tree:{...targetTree,
        nodes:[{id:targetTree.root,label:'X',children:[]}],
        analysis:{...targetTree.analysis!,display:undefined,preference:undefined}},
        input:source.trim(),diagnostics:[],partial:undefined}
        : treeContext(tree,selected,contextSource);
      const visible = snapshot.partial ? new Set(snapshot.tree.nodes.map(node=>node.id)) : undefined;
      const excerpt = (node:string) => {
        const view = treeContext(tree,node,contextSource);
        view.tree.nodes.forEach(item=>visible?.add(item.id));
        return view;
      };
      const identity = treeIdentity(workId,board);
      const valid = () => current() && version === revision.current;
      const focus = target ?? tree.root;
      const session=sessionTheories.get(chatId);
      const currentTheories=requestTheories(targetTree,session,!!request.parse);
      const generation=queued ? requestTheories(queued,session,true).generation : currentTheories.generation;
      const currentBoard=request.parse ? undefined : boardAnalysis(tree,target,currentTheories.configured,snapshot.partial);
      const configured=queued ? generation : currentBoard?.configuration ?? currentTheories.configured;
      const form=!queued && currentBoard && currentBoard.form!=='morphology' ? currentBoard.form : editorForm(generationTree);
      const targetForm=mode==='syntax' ? form : mode;
      const notation={form,language:pendingAnalysis?.language ?? generationTree.analysis?.language,existing:!!currentBoard};
      const shared = recipientHistory(prior);
      const pending = !stale && result && shared.includes(result.line) && result.line!==request.replaceReply && (!target || target === result.scope || target === tree.root) ? result : undefined;
      const effort = settings.selectedEffort;
      const before = await committedDraft(current,request);
      if (!valid()) throw Error('TREE_STALE');
      if (before?.id === workId && before.identity !== identity) throw Error('TREE_STALE');
      const plan = await assistantTurn({
        path:'/api/ai/tree',keys:secrets,
        signal,current:valid,stale:'TREE_STALE',partial:snapshot.partial,
        connection:modelConnection(item,credential,effort,settings.fast),
        mcp:(request.automatic && !request.parse) || request.replaceReply ? undefined : mcp.take(),
        history:request.parse || request.compactRetry && request.run ? [] : shared.map(m => ({role:m.role,content:[m.content,m.changes && graphemePrefix(m.changes, 1200)].filter(Boolean).join('\n')})),
        context:turn => request.parse ? {
          module:'tree',task:policy,externalToolResult:turn.externalToolResult,skillOnly:true,sourceOnly:true,instruction:request.run!.instruction,
          locale,scope:null,selected:targetTree.root,...snapshot,targetForm,configuration:configurable ? generation : undefined,
          ...treeSkillContext(generation,policy,skills,guidance,turn.skills,notation),availableSkills:[],
        } : ({module:'tree',task:policy,externalToolResult:turn.externalToolResult,instruction:request.run?.instruction ?? instruction,
          ...(request.run && {skillOnly:true}), ...(questionOnly && {responseMode:'chat only'}),
          locale,workId,version,scope:target ?? null,selected,
          ...(policy==='review' && request.compactRetry && {compactRetry:true}),
          ...(turn.read?.node ? excerpt(turn.read.node) : snapshot), targetForm,pendingAnalysis,currentBoard,configuration:configurable ? configured : undefined, candidates:candidates.length > 1 ? candidates : undefined,
          ...(policy==='auto' && configurable && JSON.stringify(configured)!==JSON.stringify(generation) && {generationDefault:generation}),
          undo:canUndo,redo:canRedo,pending:pending && pendingIssues(pending.issues),
          ...treeSkillContext(configured,policy,skills,guidance,turn.skills,notation)}),
        parse:raw => {
          setChecking(true);
          if (request.parse) return inputTreePlan(raw,source,targetTree,generation);
          const plan=treePlan(raw,questionOnly?'ask':policy,tree,target,currentTheories.configured,generation,visible,queued);
          if (request.replaceReply && plan.kind!=='discussion') throw Error('TREE_SCOPE');
          if (request.run && plan.kind!=='discussion') {
            if (policy==='auto' && plan.kind==='generate' && plan.duration==='once') {
              if (plan.next.analysis?.original.normalize('NFC')!==source.trim().normalize('NFC')) throw Error('TREE_YIELD');
            } else if (policy!=='fix' || plan.kind!=='change' || plan.duration) throw Error('TREE_SCOPE');
          }
          return plan;
        },
      });
      if (!valid()) throw Error('TREE_STALE');
      const saved = await committedDraft(current,request);
      if (!valid() || saved?.identity !== before?.identity && saved?.identity !== identity) throw Error('TREE_STALE');
      signal.throwIfAborted();
      const user: TreeChatLine = {role:'user',content:label};
      const record = (content:string,diff?:string) => {
        const line: TreeChatLine = {role:'assistant',content,...(diff && {changes:diff})};
        onChat([...prior,user,line],chatId);
        if (diff) setLastChange({line,version:revision.current});
        return line;
      };
      if (plan.kind === 'discussion') {
        const issues = plan.items;
        const answer=plan.answer;
        const line = record([answer,...issues.map(issue =>
          name(issue.node)+' · '+t[issue.incompatible ? 'unknown' : issue.severity]+' · '+issue.reason+
            (issue.incompatible ? '\n'+t.analysisMismatch : ''))].join('\n'));
        setRepeatable(policy==='ask' || policy==='review' || questionOnly ? {...request,replaceReply:line} : undefined);
        if (issues.length) setResult({version,issues,scope:target,line,answer});
        else if (policy === 'review') setResult(undefined);
      } else if (plan.kind === 'change' || plan.kind === 'generate') {
        const diff = treeDiff(targetTree,plan.next);
        if (!diff.length && JSON.stringify(tree.analysis) === JSON.stringify(plan.next.analysis)) throw Error('TREE_EMPTY');
        const inputChat:TreeChatLine[] | undefined = request.parse ? [
          user,{role:'assistant',content:t.applied,changes:diff.join('\n')},
        ] : undefined;
        onApply(plan.next,undefined,plan.kind==='generate' ? 'generate' : plan.projection ? 'project' : undefined,inputChat);
        if (revision.current === version) throw Error('TREE_EMPTY');
        if (plan.duration === 'session' && plan.next.analysis?.theory) sessionTheories.set(chatId,plan.next.analysis.theory);
        if (plan.duration === 'tree') sessionTheories.delete(chatId);
        setResult(undefined);
        record(t.applied,diff.join('\n'));
      } else if (plan.kind === 'candidate') {
        if (plan.choice === 1) throw Error('TREE_EMPTY');
        if (!onCandidate(plan.choice)) throw Error('TREE_REFERENCE');
      } else if (plan.intent === 'undo' || plan.intent === 'redo') {
        if (!onTravel(plan.intent)) throw Error('TREE_EMPTY');
        setResult(undefined);
        record(t.applied+' · '+w[plan.intent]);
      } else {
        if (!pending) throw Error('TREE_STALE');
        const group = pending.issues.filter((issue,i) => !issue.applied && issue.edits.length && (!plan.choice || i+1 === plan.choice));
        if (!group.length || plan.intent === 'accept' && group.length > 1 && group.some(item => item.severity === 'variant')) throw Error('TREE_CONFLICT');
        if (plan.intent === 'reject') {
          setResult({...pending,issues:pending.issues.filter(item => !group.includes(item))});
          record(w.reject);
        } else {
          const next = applySuggestions(tree,group,pending.scope ?? focus);
          const diff = treeDiff(tree,next).join('\n');
          const variant = group.find(issue => issue.severity === 'variant');
          onApply(next,variant ? {...alternatives(variant,pending,diff),chat:[...shared,user]} : undefined);
          if (revision.current === version) throw Error('TREE_EMPTY');
          setResult(undefined);
          if (!variant) record(t.applied,diff);
        }
      }
      setSkills(value => value === skills ? [] : value);
    } catch (err) {
      if (!current()) return;
      setPrompt(value => value || instruction);
      const code = err instanceof Error ? err.message : '';
      const compact = policy==='review' && (signal.reason?.name==='TimeoutError' ||
        ['PROVIDER_INTERRUPTED','PROVIDER_EMPTY','PROVIDER_OUTPUT_LIMIT','PROVIDER_ERROR','PROVIDER_INVALID','PROVIDER_CAPACITY'].includes(code));
      setRetry({request:compact ? {...request,compactRetry:true} : request,configure:needsProviderSettings(err)});
      setError(code === 'TREE_STALE' ? 'stale' : code === 'TREE_STORAGE' ? 'autoSaveFailed'
        : err instanceof PlanError ? 'analysisMismatch'
        : code === 'TREE_SCOPE' || code==='SCOPE' ? 'scopeError' : code === 'TREE_YIELD' ? 'orderError'
        : code === 'TREE_RULE' || code === 'TREE_CONFLICT' ? 'conflict' : code === 'TREE_MODE' ? 'modeError'
        : code === 'TREE_EMPTY' || code === 'UNCONFIRMED_RESULT' ? 'noChange'
        : ['TREE_REPLY','INVALID_TOOL','INVALID_RESPONSE','PROVIDER_INVALID'].includes(code) ? 'replyFormat'
        : code.startsWith('TREE_') ? 'invalid'
        : describeReplyFailure(signal.reason ?? err));
    } finally {
      if (operation.finish()) setBusy(undefined);
    }
  }

  // Consume one explicit generation event. Selecting nodes and reopening the
  // panel never constitute permission for a fresh request.
  useEffect(() => {
    if (parseTrigger) {
      const event=parseTrigger;
      if (lastTrigger.current===event.version || event.version!==revision.current || !open || !ready || switching || disabled) return;
      lastTrigger.current=event.version;
      setSetup(undefined);
      const skills=['parse-'+mode];
      const run=treeSkillRun(pack,skills,false,true);
      if (!run || !navigator.onLine || !active || requests.pending() || changing || local.pending()) {
        setRetry(undefined);
        setError(!run ? 'skillUnavailable' : !navigator.onLine ? 'connectionError' : !active && settings.available.length ? 'noModel' : '');
        onParseDone(event);
        return;
      }
      void send({task:'auto',instruction:'',version:event.version,skills,selected,run,automatic:true,parse:event})
        .finally(()=>onParseDone(event));
      return;
    }
    if (!auto || guidance.disabled.includes('review-'+mode) || trigger === undefined || lastTrigger.current === trigger || trigger !== revision.current || !ready || switching || changing || disabled) return;
    lastTrigger.current = trigger;
    if (active && !requests.pending()) {
      setSetup(undefined);
      const skills=['review-'+mode];
      const run=treeSkillRun(pack,skills,blank);
      if (run) void send({ task:run.task, instruction:'', version:trigger, skills, selected, run, automatic:true });
    }
  });
  const canSend = ready && !settings.error && !disabled && !switching && !changing && (!!prompt.trim() || !!run);
  const previous = retry?.request;
  const sameScope = (request:Request) => request.version===revision.current && (!!request.parse || request.scope===scope && request.selected===selected);
  const retryStale = previous && !sameScope(previous);
  const sameRequest = previous && !retryStale && (previous.parse || previous.instruction === prompt.trim() &&
    (previous.automatic || previous.replaceReply ? !skills.length : previous.task === task &&
      previous.skills.length === skills.length && previous.skills.every((id,i) => id === skills[i])));
  const repeat = repeatable && sameScope(repeatable) && repeatable.replaceReply===chat.at(-1) && !prompt.trim() && !skills.length &&
    !busy && !retry && active && !repeatable.skills.some(id=>guidance.disabled.includes(id)) ? repeatable : undefined;
  const submit = () => {
    if (!canSend || busy) return;
    if (!active) { modelTrigger.current?.click(); return; }
    // Enter and Retry must preserve the same review policy and reply to replace.
    const version=revision.current;
    const parse=run?.task==='auto' ? {...resolveLanguage(selectedLanguage((inputTarget ?? tree).analysis!),source),version} : undefined;
    void send(sameRequest && !previous.parse ? previous : {task,instruction:prompt.trim(),scope,selected,version,skills,run,parse});
  };
  const batch = useMemo(()=>{
    if (!result || stale) return [];
    const items=result.issues.filter(issue => !issue.applied && issue.edits.length && (issue.severity==='error' || issue.severity==='suspect'));
    if (items.length<2) return [];
    // Two individually valid suggestions can break a shared head or chain
    // together. Recheck again when the user actually accepts the group.
    try { applySuggestions(tree,items,result.scope); return items; }
    catch { return []; }
  },[tree,result,stale]);
  const sent = busy ?? retry?.request;
  const sentLabel = sent && !sent.replaceReply && question(sent);
  const emptyChat = !chat.length && !busy && !retry && !error;
  const missing = ready && !settings.error && !settings.available.length && !switching;
  const picker = ready && !settings.error && <AssistantModelPicker api={settings} t={w} trigger={modelTrigger} disabled={!!busy} onOpen={() => setSetup('picker')}/>;
  const quick = !blank && !skills.length && !prompt.trim() && !!active && !busy;
  const shortcuts = (reviewOnly = false) => quick && pack.skills
    .filter(skill => skill.installed && (skill.task === 'review' || (!reviewOnly && skill.task === 'fix')))
    .map(skill => <button type="button" key={skill.id} className="button" aria-label={skill.task==='review' ? t.review : t.fix} disabled={disabled || switching} onClick={() => {
      setSkills([skill.id]);
      if (!matchMedia('(pointer: coarse)').matches) composer.current?.focus({ preventScroll:true });
    }}>
      <WritingIcon name={skill.task === 'review' ? 'search' : 'rename'}/>
      <span>{reviewOnly ? t.review : skill.task === 'review' ? t.reviewAction : t.fixAction}</span>
    </button>);
  const changed = <ChatFeedback t={w} status={t.stale}>{shortcuts(true)}</ChatFeedback>;
  const clearDisabled = !!busy || changing || checkingHistory || disabled;
  const clearChat = useClearChat(locale, currentChat, clearDisabled, () => switchChat(undefined, true));
  return <div className="writing-chat" onKeyDownCapture={preventRepeatedEnter}>
      {mcp.panel}
      {clearChat.dialog}
      {present && <AssistantHeader t={w} title={setup === 'history' ? w.chatHistory : setup === 'mcp' ? w.mcp : setup ? t.apiSettings : w.assistant} menuButton={menuButton} viewSwitch={viewSwitch}
        busy={!!busy || changing || checkingHistory || disabled} jump={jump} onNew={() => void switchChat()} onHistory={() => setSetup('history')}
        onBack={setup ? () => setSetup(undefined) : undefined} onClose={onClose}>
        <button type="button" role="menuitem" disabled={!!busy || switching || !ready || settings.error} onClick={() => setSetup('menu')}>
          <WritingIcon name="sliders"/>{t.apiSettings}
        </button>
        <button type="button" role="menuitem" disabled={disabled || !!busy || switching || changing} onClick={() => setSetup('mcp')}><WritingIcon name="plug"/>{w.mcp}</button>
        <button type="button" role="menuitem" disabled={disabled || !!busy} onClick={onTheory}><WritingIcon name="puzzle"/>{convertible(inputTarget ?? tree) ? t.theoryAndSkills : t.skills}</button>
        <button type="button" role="menuitemcheckbox" aria-checked={auto} aria-describedby="structure-privacy"
          disabled={!active && !auto} onClick={() => onAuto(!auto)}>
          <span className="structure-check" aria-hidden="true"/>{t.auto}
        </button>
        {currentChat && <button type="button" role="menuitem" disabled={clearDisabled}
          aria-haspopup="dialog" onClick={clearChat.request}><WritingIcon name="trash"/>{w.reset}</button>}
        <p className="writing-model-note" id="structure-privacy">{t.privacy}</p>
      </AssistantHeader>}
      {setup === 'history' ? <ChatHistory scope={conversations} current={currentChat} locale={locale} disabled={!!busy || changing || disabled}
        removeCurrent={async chat => {
          await draftSave.current;
          await finishTreeChat(conversations, chat, draftCursor.current, 'clear', openedChat.current);
        }}
        onChoose={item => void switchChat(item)} onRemoved={forgetChat}/>
        : setup === 'mcp' ? open && mcp.settings(() => setSetup(undefined))
        : setup && <AssistantModelSettings api={settings} t={w} locale={locale} visible={open} onDone={() => setSetup(undefined)}/>}
      <div className="writing-chat-thread" ref={thread} hidden={!!setup} role="log" tabIndex={0} aria-label={w.assistant} data-empty={emptyChat || undefined}>
        {emptyChat && <div className="writing-chat-empty">
          <AssistantMark animated/>
          {quick && <div className="structure-suggestions">{shortcuts()}</div>}
        </div>}
        {visibleChat.map((line,index) => {
          const review = result?.line === line ? result : undefined;
          const current = review && !stale;
          const applied = !!line.changes && line.content === t.applied;
          const undo = canUndo && lastChange?.line === line && lastChange.version === revision.current ? () => void editFromChat(lastChange, () => {
            if (onTravel('undo')) { setLastChange(undefined); setResult(undefined); }
          }) : undefined;
          return <div className="writing-chat-message" key={index} data-role={line.role}>
            {!applied && <div dir="auto">{line.role === 'assistant' ? <ChatReply text={current ? review.answer || (review.issues.length ? '' : t.noChange) : line.content}/> : line.content}</div>}
            {current && <>
              {review.issues.map((issue,i) => <div className="structure-issue" key={i}>
                {issue.applied ? <span className="structure-applied" role="status"><WritingIcon name="check"/>{t.applied} · <bdi>{name(issue.node)}</bdi></span>
                  : <button type="button" className="button structure-locate" onClick={() => { if (mobile) onClose(); onLocate(issue.node); }}>
                    <WritingIcon name="search"/><span>{t[issue.incompatible ? 'unknown' : issue.severity]} · <bdi>{name(issue.node)}</bdi></span>
                  </button>}
                <div dir="auto">{issue.reason}</div>
                {issue.incompatible && <small>{t.analysisMismatch}</small>}
                {!issue.applied && !!issue.edits.length && <div className="writing-actions">
                  <button type="button" className="primary structure-accept" disabled={disabled || changing || !!busy}
                    onClick={() => apply([issue],review)}><WritingIcon name="check"/>{issue.severity === 'variant' ? w.applyVersion : w.accept}</button>
                  <button type="button" className="button" disabled={disabled || changing || !!busy}
                    onClick={() => setResult({...review,issues:review.issues.filter(other=>other!==issue)})}>
                    <WritingIcon name="close"/>{w.reject}
                  </button>
                </div>}
              </div>)}
              {batch.length > 1 && <div className="writing-actions"><button type="button" className="primary" disabled={disabled || changing || !!busy}
                onClick={() => apply(batch,review)}><WritingIcon name="check"/>{w.acceptAll}</button></div>}
            </>}
            {!!line.changes && <ChangeReceipt t={w} label={applied ? t.applied : t.changed} title={t.changed}
              disabled={disabled || changing || !!busy} undo={undo} undoLabel={w.undo+' · '+w.assistant}>
              <pre className="structure-changes" dir="ltr">{line.changes}</pre>
            </ChangeReceipt>}
            {review && stale && review.issues.some(issue => !issue.applied) && !busy && !error && !retry && changed}
            {line.role === 'assistant' && <ReplyActions locale={locale} text={line.changes ? line.content+'\n\n'+line.changes : line.content}
              disabled={disabled || changing || switching || settings.error} regenerate={repeat?.replaceReply===line ? ()=>void send(repeat) : undefined}/>}
          </div>;
        })}
        {sentLabel && !containsCredential(sentLabel,settings.secrets) &&
          <div className="writing-chat-message" data-role="user" dir="auto">{sentLabel}</div>}
        {busy && <ChatProgress label={checking ? w.checkingReply : requests.label(w)??t.busy+'…'}/>}
        {settings.error ? <ChatFeedback t={w} error={w.error}/>
          : missing && <div className="structure-missing">
            <span role="status">{settings.modelId?.startsWith('mcp/') ? w.agentConnection : settings.models.length ? w.missingKey : !settings.credentials.length ? api.noProviders : api.noModel}</span>
          </div>}
        {retryStale ? changed
          : (error || retry) && <ChatFeedback t={w} error={error} status={t.stopped}
            retry={sameRequest && active ? ()=>void send(previous) : undefined} disabled={switching || changing || disabled}
            edit={sameRequest && prompt ? ()=>composer.current?.focus() : undefined}>
            {retry?.configure && <button className="button" type="button" disabled={switching} onClick={() => setSetup('menu')}>
              <WritingIcon name="sliders"/>{t.apiSettings}
            </button>}
          </ChatFeedback>}
      </div>
      <form className="writing-chat-compose" hidden={!!setup} autoComplete="off" onSubmit={event => { event.preventDefault(); submit(); }}>
        {open && !setup && !blank && (selected !== tree.root || selection) && <div className="structure-scope">
          <SettingsPicker variant="field" floating label={t.target} disabled={!!busy}
            fieldIcon={selection ? <bdi>{targetNode}</bdi> : t.whole}
            value={selection ? 'selection' : 'whole'} display={selection ? t.selection + ' · ' + targetNode : t.whole}
            options={[{ value:'whole', label:t.whole }, { value:'selection', label:t.selection + ' · ' + name(targetNode) }]}
            onChange={value => setSelection(value === 'selection')}/>
        </div>}
        {mcp.chip(!!busy || changing)}
        <SkillInput t={w} groups={[pack]} input={composer} prompt={prompt} setPrompt={setPrompt} items={[]} placeholder={placeholder}
          active={skills} setActive={setSkills} preview={[]}
          running={!!busy} readOnly={changing || disabled} send={submit} allowEmpty={!!run}
          modelPicker={picker}
          submitButton={<ChatSubmit t={w} stop={busy ? stop : undefined} disabled={!canSend}/>}/>
      </form>
  </div>;
}
