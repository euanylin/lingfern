import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { TreeChatLine } from '../data/treeDraft';
import { removeChat, saveChat, type Conversation } from '../data/assistantChats';
import { ChatHistory } from './writing/ChatHistory';
import { messages } from '../locales';
import type { Locale } from '../shared/locale';
import type { TreeDiagram } from '../shared/tree-diagram';
import { writingAiRequest, writingMessageLimit, type WritingMessage } from '../shared/writingAi';
import { applySuggestions, readTreeReply, treeStreamText, type TreeIssue, type TreeTask } from '../shared/tree-agent';
import { treeDiff } from '../shared/structure-edits';
import { AssistantModelPicker, AssistantModelSettings, useAssistantModels } from './api/AssistantModels';
import { needsProviderSettings, providerFailureText, streamProvider } from './api/provider';
import { cycleModalFocus } from './modal';
import { SettingsPicker } from './SettingsPicker';
import { AnimatedDetails } from './AnimatedDetails';
import { useExitPresence } from './DisclosurePanel';
import { isImeKey } from './SingleLineField';
import { treeSkillContext, treeSkillPack, treeSkillTask } from './structure/skills';
import { AssistantHeader } from './writing/AssistantHeader';
import { AssistantMark } from './writing/AssistantMark';
import { SkillInput, useComposerHeight } from './writing/SkillInput';
import { WritingIcon } from './writing/WritingIcon';
import './writing/assistant.css';

type Props = {
  profileId: string; locale: Locale; workId: string; snapshotId?: string; tree: TreeDiagram; selected: string; disabled: boolean;
  prompts: Map<string,string>;
  revision: RefObject<number>; chat?: TreeChatLine[]; chatId: string; chatUpdated?: number;
  onChat: (messages: TreeChatLine[], id: string, updated?: number) => void;
  onApply: (tree: TreeDiagram, alternative?: { reason: string; changes: string }) => void; onLocate: (id: string) => void;
  auto: boolean; onAuto: (auto: boolean) => void; trigger?: number;
  blank: boolean; open: boolean; onClose: () => void; mobile: boolean;
};
type Finding = TreeIssue & { applied?: boolean };
type Result = { version: number; issues: Finding[]; scope?: string; line: TreeChatLine; answer: string };
type Request = { task: TreeTask; instruction: string; scope?: string; selected: string; skills: string[]; version: number };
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

export function TreeAgent({ profileId, locale, workId, snapshotId, tree, selected, disabled, prompts, revision, chat = empty, chatId, chatUpdated, onChat, onApply,
  onLocate, auto, onAuto, trigger, blank, open, onClose, mobile }: Props) {
  const t = messages('structure')[locale], w = messages('writing')[locale], api = messages('api')[locale];
  const [selection, setSelection] = useState(false);
  const [skills, setSkills] = useState<string[]>([]);
  const [prompt, setPrompt] = useState(() => prompts.get(chatId) ?? '');
  const [busy, setBusy] = useState<Request>();
  const [stream, setStream] = useState('');
  const [error, setError] = useState('');
  const [retry, setRetry] = useState<{ request: Request; configure?: boolean }>();
  const [result, setResult] = useState<Result>();
  const [setup, setSetup] = useState<'menu' | 'picker' | 'history'>();
  const [changing, setChanging] = useState(false);
  const conversations = { profileId, area: 'tree' as const, target: workId, snapshotId };
  const currentChat = chat.length ? { id: chatId, messages: chat, updated: chatUpdated ?? 0 } : undefined;
  const reviews = useRef(new Map<string, { result: Result; index: number }>());
  const settings = useAssistantModels(profileId, () => setError(w.error), !!profileId && (open || auto || !!busy));
  const { active, switching, ready } = settings;
  const controller = useRef<AbortController | null>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const panel = useRef<HTMLDialogElement>(null);
  const present = useExitPresence(open, panel);
  const thread = useRef<HTMLDivElement>(null);
  const pinThread = useRef(true);
  const menuButton = useRef<HTMLButtonElement>(null);
  const modelTrigger = useRef<HTMLButtonElement>(null);
  const viewSwitch = useRef<HTMLButtonElement>(null);
  const previousSetup = useRef(setup);
  const lastTrigger = useRef<number | undefined>(undefined);
  const mode = tree.analysis?.mode ?? 'syntax';
  const pack = treeSkillPack(mode,locale);
  const task = treeSkillTask(mode,skills,prompt);
  const scope = selection && !blank ? selected : undefined;
  const targetNode = busy?.scope ?? selected;
  const name = (id: string) => [id, tree.nodes.find(n => n.id === id)?.label].filter(Boolean).join(' · ');
  const stale = !!result && revision.current !== result.version;
  const stop = () => {
    controller.current?.abort();
    controller.current = null;
    setBusy(undefined); setStream('');
    if (busy) {
      setRetry({ request: busy });
      setPrompt(value => value || busy.instruction);
    }
  };

  useLayoutEffect(() => () => { controller.current?.abort(); controller.current = null; }, [workId,profileId]);
  // Unsent questions stay in page memory only. Never carry an active write
  // command, pending request or review action across a work switch.
  useLayoutEffect(() => {
    const draft = prompt || busy?.instruction;
    if (draft) prompts.set(chatId,draft);
    else prompts.delete(chatId);
  }, [prompts,chatId,prompt,busy]);
  useLayoutEffect(() => {
    if (disabled && controller.current) stop();
  }, [disabled]);
  // A different tab can change the model or replace the key during a request.
  useLayoutEffect(() => {
    if (controller.current) stop();
  }, [active?.id, active?.credential.id, active?.credential.baseUrl, active?.credential.key]);
  const placeholder = task === 'fix' ? t.fixPrompt : task === 'review' ? t.reviewPrompt : t.ask;
  useComposerHeight(composer, prompt || placeholder, open && !setup);
  useLayoutEffect(() => {
    const log = thread.current;
    if (!log || !open || setup) return;
    const follow = () => { if (pinThread.current) log.scrollTop = log.scrollHeight; };
    const observer = new ResizeObserver(follow);
    observer.observe(log);
    return () => observer.disconnect();
  }, [open,setup]);
  useLayoutEffect(() => {
    if (open && !setup && pinThread.current && thread.current) thread.current.scrollTop = thread.current.scrollHeight;
  }, [chat,stream,open,busy,result,error,retry,setup]);
  useLayoutEffect(() => {
    const previous = previousSetup.current;
    previousSetup.current = setup;
    if (!open) { if (!present) setSetup(undefined); return; }
    // Switching works remounts the chat. Keep keyboard focus on the picker.
    if (!mobile && document.activeElement?.closest('.structure-mode')) return;
    if (previous === setup && panel.current?.contains(document.activeElement)) return;
    if (setup) viewSwitch.current?.focus({ preventScroll: true });
    else if (previous) (previous === 'picker' ? modelTrigger : menuButton).current?.focus({ preventScroll: true });
    else if (mobile || matchMedia('(pointer: coarse)').matches) menuButton.current?.focus({ preventScroll: true });
    else if (trigger !== revision.current) composer.current?.focus({ preventScroll: true });
  }, [open,present,mobile,setup]);
  usePanelViewport(panel,open,mobile);
  useEffect(() => {
    if (!open) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || isImeKey(event) || document.querySelector('dialog:modal')) return;
      event.preventDefault();
      if (setup) setSetup(undefined);
      else onClose();
    };
    document.addEventListener('keydown',escape);
    return () => document.removeEventListener('keydown',escape);
  }, [open,onClose,setup]);

  async function switchChat(next?: Conversation, clear = false) {
    if (busy || changing || disabled) return;
    if (next?.id === chatId && next.updated === chatUpdated) { setSetup(undefined); return; }
    const version = revision.current;
    setChanging(true);
    try {
      // Active messages already live in the work draft, including pre-history drafts.
      // Archive them before replacing that slot. A failed write leaves the chat open.
      if (clear) await removeChat(conversations, chatId);
      else if (currentChat && next?.id !== chatId) await saveChat(conversations, currentChat);
      if (version !== revision.current) return;
      if (clear || !result) reviews.current.delete(chatId);
      else reviews.current.set(chatId, { result, index: chat.indexOf(result.line) });
      if (clear || !currentChat) prompts.delete(chatId);
      const id = next?.id ?? crypto.randomUUID();
      const review = reviews.current.get(id);
      const messages = next?.messages ?? [];
      const line = review && messages[review.index];
      setResult(review && line && line.content === review.result.line.content ? { ...review.result, line } : undefined);
      onChat(messages, id, next?.updated);
      setPrompt(prompts.get(id) ?? '');
      setSelection(false); setSkills([]); setRetry(undefined); setError(''); setStream('');
      pinThread.current = true;
      if (!setup) composer.current?.focus({ preventScroll: true });
    } catch { setError(w.chatSaveFailed); }
    finally { setChanging(false); setSetup(undefined); }
  }

  function apply(items: Finding[], base: Result, history = chat) {
    if (base.version !== revision.current || disabled) { setError(t.stale); return; }
    try {
      const next = applySuggestions(tree, items, base.scope);
      const diff = treeDiff(tree,next);
      const alternative = items.find(item => item.severity === 'variant')?.reason;
      onApply(next,alternative ? {reason:alternative,changes:diff.join('\n').slice(0,20000)} : undefined);
      if (!alternative) {
        const issues = base.issues.flatMap(issue => {
          if (items.includes(issue)) return [{ ...issue, applied: true }];
          if (issue.applied) return [issue];
          if (!next.nodes.some(n => n.id === issue.node)) return [];
          if (!issue.edits.length) return [issue];
          try { applySuggestions(tree, [...items,issue], base.scope); return [issue]; } catch { return []; }
        });
        // A follow-up question can come after the review. Update only its originating reply.
        const line = { ...base.line, changes: [base.line.changes,...diff].filter(Boolean).join('\n').slice(-20000) };
        onChat(history.map(message => message === base.line ? line : message), chatId);
        setResult({ ...base, line, version: revision.current, issues });
      }
      setError('');
    } catch { setError(t.invalid); }
  }

  const question = (request: Request) => [request.instruction || t[request.task], request.scope && name(request.scope)].filter(Boolean).join(' · ');
  async function send(request: Request) {
    const { task, instruction, scope: target, version, skills, selected } = request;
    if (!active || settings.error || switching || disabled || controller.current || (!instruction && task === 'ask')) return;
    if (version !== revision.current) { setError(t.stale); return; }
    const label = question(request);
    const operation = new AbortController();
    const signal = AbortSignal.any([operation.signal, AbortSignal.timeout(115_000)]);
    controller.current = operation;
    const current = () => controller.current === operation && !operation.signal.aborted;
    const { credential, item } = active;
    const secrets = settings.credentials.map(c => c.key).filter(key => key.length >= 4);
    const sensitive = (value: string) => secrets.some(key => value.includes(key));
    const masked = (value: string) => secrets.reduce((s,key) => s.replaceAll(key, '••••'),value);
    pinThread.current = true;
    setError(''); setRetry(undefined); setStream(''); setBusy(request);
    if (instruction) setPrompt(value => value.trim() === instruction ? '' : value);
    try {
      const content = JSON.stringify({ task, instruction, locale, workId, version, scope: target ?? null, selected, tree,
        ...treeSkillContext(mode,task,skills) });
      if (content.length > writingMessageLimit) throw Error('TREE_SIZE');
      const messages: WritingMessage[] = [...chat.slice(-8).map(m => ({ role:m.role, content:[m.content,m.changes].filter(Boolean).join('\n').slice(0,6000) })), { role: 'user', content }];
      if (messages.some(m => sensitive(m.content))) throw Error('TREE_SECRET');
      const effort = settings.selectedEffort;
      const body = writingAiRequest.parse({ provider: item.provider, model: item.model, baseUrl: item.baseUrl, key: credential.key, messages,
        ...(effort && { effort, adaptive: item.effort?.adaptive }) });
      const raw = await streamProvider('/api/ai/tree', body, signal, value => {
        if (current() && !signal.aborted && version === revision.current) setStream(masked(treeStreamText(value,task)));
      });
      if (!current()) return;
      signal.throwIfAborted();
      if (version !== revision.current) { setRetry({ request }); setPrompt(value => value || instruction); return; }
      if (sensitive(raw)) throw Error('TREE_SECRET');
      const reply = readTreeReply(raw,task,tree,target);
      if (sensitive(JSON.stringify(reply))) throw Error('TREE_SECRET');
      const issues = reply.items;
      const feedback = [reply.answer, ...issues.map(item => name(item.node) + ' · ' + t[item.severity] + ' · ' + item.reason)].join('\n');
      const line: TreeChatLine = { role: 'assistant', content: feedback.slice(0,20000) };
      const history: TreeChatLine[] = [...chat.slice(-18), { role: 'user', content: label }, line];
      onChat(history, chatId);
      setSkills(value => value === skills ? [] : value);
      const fixes = issues.filter(item => item.severity === 'error' && item.edits.length);
      const currentResult = { version, issues, scope: target, line, answer: reply.answer };
      if (task !== 'ask') setResult(issues.length ? currentResult : undefined);
      if (task === 'fix' && fixes.length) apply(fixes,currentResult,history);
    } catch (err) {
      if (!current()) return;
      setPrompt(value => value || instruction);
      setRetry({ request, configure: needsProviderSettings(err) });
      setError(err instanceof Error && err.message === 'TREE_SIZE' ? w.contextLimit : providerFailureText(err,w,t.evidence));
    } finally {
      if (current()) { controller.current = null; setBusy(undefined); setStream(''); }
    }
  }

  // Consume one explicit generation event. Selecting nodes and reopening the
  // panel never constitute permission for a fresh request.
  useEffect(() => {
    if (!auto || trigger === undefined || lastTrigger.current === trigger || trigger !== revision.current || !ready || switching || changing || disabled) return;
    lastTrigger.current = trigger;
    if (active && !controller.current) {
      setSetup(undefined);
      void send({ task:'review', instruction:'', version:trigger, skills:[], selected });
    }
  });
  const canSend = ready && !settings.error && !disabled && !switching && !changing && (!!prompt.trim() || task !== 'ask');
  const submit = () => {
    if (!canSend || busy) return;
    if (!active) { modelTrigger.current?.click(); return; }
    void send({ task, instruction:prompt.trim(), scope, selected, version:revision.current, skills });
  };
  const batch = result?.issues.filter(issue => !issue.applied && issue.edits.length && (issue.severity === 'error' || issue.severity === 'suspect')) ?? [];
  const retryStale = retry && retry.request.version !== revision.current;
  const emptyChat = !chat.length && !busy && !retry && !error;
  const missing = ready && !settings.error && !settings.available.length && !switching;
  const picker = ready && !settings.error && <AssistantModelPicker api={settings} t={w} trigger={modelTrigger} disabled={!!busy} onOpen={() => setSetup('picker')}/>;
  const quick = !blank && !skills.length && !prompt.trim() && !!active && !busy;
  const shortcuts = (reviewOnly = false) => quick && pack.skills
    .filter(skill => skill.task === 'review' || (!reviewOnly && skill.task === 'fix'))
    .map(skill => <button type="button" key={skill.id} className="button" aria-label={skill.label} disabled={disabled || switching} onClick={() => {
      setSkills([skill.id]);
      if (!matchMedia('(pointer: coarse)').matches) composer.current?.focus({ preventScroll:true });
    }}>
      <WritingIcon name={skill.task === 'review' ? 'search' : 'rename'}/>
      <span>{reviewOnly ? skill.label : skill.task === 'review' ? t.reviewAction : t.fixAction}</span>
    </button>);
  const changed = <div className="structure-retry"><span role="status">{t.stale}</span>{shortcuts(true)}</div>;
  return <dialog ref={panel} className="structure-agent writing-panel writing-assistant" id="structure-assistant"
    aria-label={w.assistant} open={present} inert={!open} onKeyDown={mobile ? event => cycleModalFocus(event, event.currentTarget) : undefined}>
    <div className="writing-chat">
      {present && <AssistantHeader t={w} title={setup === 'history' ? w.chatHistory : setup ? t.apiSettings : w.assistant} menuButton={menuButton} viewSwitch={viewSwitch}
        busy={!!busy || changing || disabled} onNew={() => void switchChat()} onHistory={() => setSetup('history')}
        onBack={setup ? () => setSetup(undefined) : undefined} onClose={onClose}>
        <button type="button" role="menuitem" disabled={!!busy || switching || !ready || settings.error} onClick={() => setSetup('menu')}>
          <WritingIcon name="sliders"/>{t.apiSettings}
        </button>
        <button type="button" role="menuitemcheckbox" aria-checked={auto} aria-describedby="structure-privacy"
          disabled={!active && !auto} onClick={() => onAuto(!auto)}>
          <span className="structure-check" aria-hidden="true"/>{t.auto}
        </button>
        {currentChat && <button type="button" role="menuitem" disabled={!!busy || changing || disabled}
          onClick={() => void switchChat(undefined, true)}><WritingIcon name="trash"/>{w.reset}</button>}
        <p className="writing-model-note" id="structure-privacy">{t.privacy}</p>
      </AssistantHeader>}
      {setup === 'history' ? <ChatHistory scope={conversations} current={currentChat} locale={locale} disabled={changing || disabled}
        onChoose={item => void switchChat(item)}/>
        : setup && <AssistantModelSettings api={settings} t={w} locale={locale} visible={open} onDone={() => setSetup(undefined)}/>}
      <div className="writing-chat-thread" ref={thread} hidden={!!setup} role="log" aria-label={w.assistant} data-empty={emptyChat || undefined}
        onScroll={event => { const log = event.currentTarget; pinThread.current = log.scrollHeight - log.scrollTop - log.clientHeight < 48; }}>
        {emptyChat && <div className="writing-chat-empty">
          <AssistantMark animated/>
          {quick && <div className="structure-suggestions">{shortcuts()}</div>}
        </div>}
        {chat.map((line,index) => {
          const review = result?.line === line ? result : undefined;
          const current = review && !stale;
          return <div className="writing-chat-message" key={index} data-role={line.role}>
            <div dir="auto">{current ? review.answer : line.content}</div>
            {current && <>
              {review.issues.map((issue,i) => <div className="structure-issue" key={i}>
                {issue.applied ? <span className="structure-applied" role="status"><WritingIcon name="check"/>{t.applied} · <bdi>{name(issue.node)}</bdi></span>
                  : <button type="button" className="button structure-locate" onClick={() => { if (mobile) onClose(); onLocate(issue.node); }}>
                    <WritingIcon name="search"/><span>{t[issue.severity]} · <bdi>{name(issue.node)}</bdi></span>
                  </button>}
                <div dir="auto">{issue.reason}</div>
                {!issue.applied && !!issue.edits.length && <button type="button" className="button structure-accept" disabled={disabled || !!busy}
                  onClick={() => apply([issue],review)}>{issue.severity === 'variant' ? w.applyVersion : w.accept}</button>}
              </div>)}
              {batch.length > 1 && <button type="button" className="primary" disabled={disabled || !!busy} onClick={() => apply(batch,review)}>{w.acceptAll}</button>}
            </>}
            {line.changes && <AnimatedDetails className="structure-changes">
              <summary>{t.changed}</summary>
              <pre dir="ltr">{line.changes}</pre>
            </AnimatedDetails>}
            {review && stale && review.issues.some(issue => !issue.applied) && !busy && !error && !retry && changed}
          </div>;
        })}
        {busy && <>
          <div className="writing-chat-message" data-role="user" dir="auto">{question(busy)}</div>
          {stream ? <div className="writing-chat-message" data-role="assistant" dir="auto">{stream}</div>
            : <p className="writing-chat-status" role="status"><AssistantMark thinking/>{t.busy}…</p>}
        </>}
        {settings.error ? <p role="alert" className="error">{w.error}</p>
          : missing && <div className="structure-missing">
            <span role="status">{settings.models.length ? w.missingKey : !settings.credentials.length ? api.noProviders : api.noModel}</span>
          </div>}
        {retryStale ? changed
          : (error || retry) && <div className="structure-retry">
            {error ? <span role="alert" className="error">{error}</span> : <span role="status">{t.stopped}</span>}
            {retry && active && <div className="writing-actions">
              {retry.configure && <button className="button" type="button" disabled={switching} onClick={() => setSetup('menu')}>{t.apiSettings}</button>}
              <button className="button" type="button" disabled={switching || disabled} onClick={() => void send(retry.request)}>{w.retry}</button>
            </div>}
          </div>}
      </div>
      <form className="writing-chat-compose" hidden={!!setup} autoComplete="off" onSubmit={event => { event.preventDefault(); submit(); }}>
        {open && !setup && !blank && (selected !== tree.root || selection) && <div className="structure-scope">
          <SettingsPicker variant="field" floating label={t.target} disabled={!!busy}
            fieldIcon={selection ? <bdi>{targetNode}</bdi> : t.whole}
            value={selection ? 'selection' : 'whole'} display={selection ? t.selection + ' · ' + targetNode : t.whole}
            options={[{ value:'whole', label:t.whole }, { value:'selection', label:t.selection + ' · ' + name(targetNode) }]}
            onChange={value => setSelection(value === 'selection')}/>
        </div>}
        <SkillInput t={w} groups={[pack]} input={composer} prompt={prompt} setPrompt={setPrompt} items={[]} placeholder={placeholder}
          active={skills} setActive={setSkills} preview={!skills.length && task !== 'ask' ? [t[task]] : []}
          running={!!busy} send={submit} allowEmpty={task !== 'ask'}
          modelPicker={picker}
          submitButton={busy ? <button key="stop" type="button" className="primary writing-icon-button" aria-label={w.stop} title={w.stop} onClick={stop}><WritingIcon name="stop"/></button>
            : <button key="send" type="submit" className="primary writing-icon-button" aria-label={w.send} title={w.send} disabled={!canSend}><WritingIcon name="send"/></button>}/>
      </form>
    </div>
  </dialog>;
}
