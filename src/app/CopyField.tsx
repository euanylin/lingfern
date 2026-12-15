import { useEffect, useRef, useState } from 'react';

type Props = {
  text: string;
  labels: { copy: string; copied: string; failed: string };
  multiline?: boolean;
};

export function CopyField({ text, labels, multiline }: Props) {
  const value = useRef<HTMLElement>(null);
  const [message, setMessage] = useState<'copied' | 'failed'>();
  useEffect(() => { setMessage(undefined); }, [text]);
  useEffect(() => {
    if (message !== 'copied') return;
    const timer = setTimeout(() => setMessage(undefined), 1500);
    return () => clearTimeout(timer);
  }, [message]);
  async function copy() {
    const target = value.current;
    if (!target) return;
    const current = () => target.isConnected && !target.closest('[inert]') && target.textContent === text;
    try {
      await navigator.clipboard.writeText(text);
      if (current()) setMessage('copied');
    } catch {
      if (!current()) return;
      const range = document.createRange();
      range.selectNodeContents(target);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      setMessage('failed');
    }
  }
  const code = <code className="sharing-endpoint" ref={value} dir="ltr">{text}</code>;
  return <>
    <div className="mcp-endpoint-field">
      {multiline ? <pre dir="ltr" tabIndex={0}>{code}</pre> : code}
      <button className="mcp-copy-button" type="button" aria-label={labels.copy} title={labels.copy}
        data-copied={message === 'copied'} onClick={() => void copy()}>
        {message === 'copied'
          ? <><span aria-hidden="true">✓</span><span role="status" className={multiline ? 'sr-only' : undefined}>{labels.copied}</span></>
          : <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7">
              <rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>
            </svg>}
      </button>
    </div>
    {message === 'failed' && <p className="error" role="status">{labels.failed}</p>}
  </>;
}
