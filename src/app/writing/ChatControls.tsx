import { Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { messages } from '../../locales';
import type { Locale } from '../../shared/locale';
import { changeMotion } from './changeMotion';
import { AssistantMark } from './AssistantMark';
import type { WritingCopy } from './copy';
import { WritingIcon } from './WritingIcon';

export function ChatSubmit({ t, disabled, stop, send }: {
  t:WritingCopy; disabled:boolean; stop?:()=>void; send?:()=>void;
}) {
  const action=stop ? 'stop' : 'send';
  return <button type={stop || send ? 'button' : 'submit'} className={'primary writing-icon-button'+(stop?' writing-stop':'')}
    aria-label={t[action]} title={t[action]} disabled={!stop && disabled}
    onClick={stop ? event=>{ event.preventDefault(); stop(); } : send}>
    <WritingIcon key={action} name={action}/>
  </button>;
}

export function ChatFeedback({ t, error, status, retry, disabled, edit, children }: {
  t:WritingCopy; error?:string; status?:string; retry?:()=>void; disabled?:boolean; edit?:()=>void; children?:ReactNode;
}) {
  return <div className="writing-feedback" data-error={!!error || undefined}>
    <div role={error ? 'alert' : 'status'}><WritingIcon name={error ? 'notice' : 'stop'}/>
      <span>{error || status}</span>
    </div>
    {(retry || edit || children) && <div className="writing-actions">
      {retry && <button className="button" type="button" disabled={disabled} onClick={retry}>
        <WritingIcon name="restore"/>{t.retry}
      </button>}
      {edit && <button className="button" type="button" onClick={edit}><WritingIcon name="rename"/>{t.editRequest}</button>}
      {children}
    </div>}
  </div>;
}

export function ChangeDetails({ label, title, children, fallback = typeof children==='function' ? null : children }: {
  label:ReactNode; title?:string; children:ReactNode | (()=>ReactNode); fallback?:ReactNode;
}) {
  const [mounted,setMounted]=useState(false);
  const motion=useRef<ReturnType<typeof changeMotion>>(undefined);
  const pointer=useRef(false);
  const toggle=useCallback((details:HTMLDetailsElement,open:boolean)=>{
    motion.current=changeMotion(details,open,pointer.current,()=>{
      motion.current=undefined;
      if (!details.open) setMounted(false);
    });
  },[]);
  // A lazy preview can be several screens taller than its fallback. Start the
  // reveal only when the real contents are in the DOM.
  const ready=useCallback((body:HTMLDivElement|null)=>{
    if (!body) return;
    const details=body.closest('details')!;
    if (!details.open) toggle(details,true);
    return ()=>{ motion.current?.cancel(); motion.current=undefined; };
  },[toggle]);
  return <details className="writing-change" onToggle={event=>{
    if (!motion.current && event.target===event.currentTarget) setMounted(event.currentTarget.open);
  }}>
    <summary aria-label={title} title={title} onClick={event=>{
      event.preventDefault();
      const details=event.currentTarget.closest('details')!;
      pointer.current=event.detail>0;
      if (motion.current) motion.current.reverse(!pointer.current);
      else if (details.open) toggle(details,false);
      else setMounted(!mounted);
    }}>{label}<WritingIcon name="chevron"/></summary>
    {mounted ? <Suspense fallback={fallback}>
      <div className="writing-change-body" ref={ready}>{typeof children==='function' ? children() : children}</div>
    </Suspense> : fallback}
  </details>;
}

// Only the host knows whether the current revision can still be undone.
export function ChangeReceipt({ label, title, t, children, disabled, undo, undoLabel }: {
  label:ReactNode; title?:string; t:WritingCopy; children:ReactNode | (()=>ReactNode);
  disabled?:boolean; undo?:()=>void; undoLabel?:string;
}) {
  return <div className="writing-receipt">
    <ChangeDetails title={title ?? t.viewChanges} label={<><WritingIcon name="check"/>{label}</>}>
      {children}
    </ChangeDetails>
    {undo && <button type="button" className="button" aria-label={undoLabel} disabled={disabled} onClick={undo}>
      <WritingIcon name="undo"/>{t.undo}
    </button>}
  </div>;
}

export function ChatProgress({ label }: { label: string }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const start = performance.now();
    const timer = setInterval(() => setSeconds(Math.floor((performance.now() - start) / 1000)), 1000);
    return () => clearInterval(timer);
  }, []);
  return <span role="status" className="writing-chat-status">
    <AssistantMark thinking/>{label}
    {seconds >= 3 && <bdi aria-hidden="true" dir="ltr">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2,'0')}</bdi>}
  </span>;
}

export function ReplyActions({ locale, text, regenerate, disabled }: {
  locale:Locale; text:string; regenerate?:()=>void; disabled?:boolean;
}) {
  const [feedback, setFeedback] = useState<'copied' | 'failed'>();
  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(undefined), feedback === 'copied' ? 1800 : 4000);
    return () => clearTimeout(timer);
  }, [feedback]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setFeedback('copied');
    } catch { setFeedback('failed'); }
  }
  const t = messages('writing')[locale];
  return <div className="writing-reply-actions" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
    <button type="button" className="button writing-icon-button" aria-label={t.copyReply} title={t.copyReply} onClick={copy}
      data-copied={feedback==='copied' || undefined}>
      <WritingIcon name={feedback === 'copied' ? 'check' : 'copy'}/>
    </button>
    {regenerate && <button type="button" className="button writing-icon-button" aria-label={t.regenerate} title={t.regenerate}
      disabled={disabled} onClick={regenerate}><WritingIcon name="restore"/></button>}
    <span aria-live="polite">{feedback === 'copied' ? messages('aiHandoff')[locale].copied
      : feedback === 'failed' ? messages('treeDiagram')[locale].copyFailed : ''}</span>
  </div>;
}

export function JumpToLatest({ label, jump }: { label: string; jump?: (pointer:boolean) => void }) {
  return <button type="button" className="button writing-icon-button writing-jump" hidden={!jump} inert={!jump}
    aria-label={label} title={label} onClick={event=>jump?.(event.detail>0)}><WritingIcon name="down"/></button>;
}
