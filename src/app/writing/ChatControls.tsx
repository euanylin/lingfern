import { useEffect, useState, type ReactNode } from 'react';
import { messages } from '../../locales';
import type { Locale } from '../../shared/locale';
import { AssistantMark } from './AssistantMark';
import { WritingIcon } from './WritingIcon';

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

export function ReplyActions({ locale, text, children }: { locale: Locale; text: string; children?: ReactNode }) {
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
  const label = messages('writing')[locale].copyReply;
  return <div className="writing-reply-actions" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
    <button type="button" className="button writing-icon-button" aria-label={label} title={label} onClick={copy}>
      <WritingIcon name={feedback === 'copied' ? 'check' : 'copy'}/>
    </button>
    {children}
    <span aria-live="polite">{feedback === 'copied' ? messages('aiHandoff')[locale].copied
      : feedback === 'failed' ? messages('treeDiagram')[locale].copyFailed : ''}</span>
  </div>;
}

export function JumpToLatest({ label, jump }: { label: string; jump?: () => void }) {
  return jump && <div className="writing-jump">
    <button type="button" className="button" onClick={jump}>
      <WritingIcon name="down"/>{label}
    </button>
  </div>;
}
