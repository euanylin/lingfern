import { isImeKey } from '../ime';
import type { RefObject } from 'react';
import type { WritingCopy } from './copy';
import { WritingIcon } from './WritingIcon';

export function FindBar({ t, findInput, term, setTerm, count, active, step, replacement, setReplacement, replaceOne, replaceEvery,
  matchCase, setMatchCase, wholeWord, setWholeWord, pending, truncated, close }: {
  t: WritingCopy; findInput: RefObject<HTMLInputElement | null>; term: string; setTerm: (value: string) => void;
  count: number; active: number; step: (direction: 1 | -1) => void; replacement: string;
  matchCase: boolean; setMatchCase: (value: boolean) => void; wholeWord: boolean; setWholeWord: (value: boolean) => void;
  pending?: boolean; truncated?: boolean;
  setReplacement: (value: string) => void; replaceOne: () => void; replaceEvery: () => void; close: () => void;
}) {
  return <form autoComplete="off" className="writing-find-bar" role="search" aria-label={t.find} onSubmit={event => event.preventDefault()}
    onClick={event => {
      if (!event.detail && event.target instanceof HTMLButtonElement) event.target.focus({ preventScroll: true });
    }}
    onKeyDown={event => {
      if (isImeKey(event.nativeEvent)) return;
      if (event.key === 'Escape') { event.preventDefault(); close(); }
      if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
        event.preventDefault();
        if (!count) return;
        if (event.target === findInput.current) step(event.shiftKey ? -1 : 1);
        else replaceOne();
        event.target.focus({ preventScroll: true });
      }
    }}>
    <div className="writing-find-row">
      <input autoComplete="off" ref={findInput} dir="auto" aria-label={t.findText} placeholder={t.findText} value={term} onChange={event => setTerm(event.target.value)}/>
      <button type="button" className="button" aria-label={t.matchCase} title={t.matchCase} aria-pressed={matchCase} onClick={() => setMatchCase(!matchCase)}>Aa</button>
      <button type="button" className="button" aria-label={t.wholeWord} title={t.wholeWord} aria-pressed={wholeWord} onClick={() => setWholeWord(!wholeWord)}><span className="writing-whole-word">ab</span></button>
      <span className="writing-find-count" role="status">{pending ? '…' : count ? `${active + 1}/${count}${truncated ? '+' : ''}` : term ? t.noMatches : ''}</span>
      <button type="button" className="button" aria-label={t.findPrevious} title={t.findPrevious} disabled={!count} onClick={() => step(-1)}><WritingIcon name="back"/></button>
      <button type="button" className="button" aria-label={t.findNext} title={t.findNext} disabled={!count} onClick={() => step(1)}><WritingIcon name="forward"/></button>
    </div>
    <div className="writing-find-row">
      <input autoComplete="off" dir="auto" aria-label={t.replacement} placeholder={t.replacement} value={replacement} onChange={event => setReplacement(event.target.value)}/>
      <button type="button" className="button" disabled={!count} onClick={replaceOne}>{t.replaceOne}</button>
      <button type="button" className="button" disabled={!count} onClick={replaceEvery}>{t.replaceAll}</button>
      <button type="button" className="button" aria-label={t.findClose} title={t.findClose} onClick={close}><WritingIcon name="close"/></button>
    </div>
  </form>;
}
