import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react';
import { dismissOnScroll } from '../SettingsPicker';
import { useExitPresence } from '../DisclosurePanel';
import { JumpToLatest } from './ChatControls';
import type { WritingCopy } from './copy';
import { WritingIcon } from './WritingIcon';

export function AssistantHeader({ t, title, menuButton, viewSwitch, onBack, onClose, onNew, onHistory, jump, busy, children }: {
  t: WritingCopy; title: string; children: ReactNode;
  onNew: () => void; onHistory: () => void; busy: boolean;
  menuButton: RefObject<HTMLButtonElement | null>; viewSwitch: RefObject<HTMLButtonElement | null>;
  onBack?: () => void; onClose: () => void; jump?: (pointer:boolean) => void;
}) {
  const id = useId();
  const [menu, setMenu] = useState(false);
  const menuList = useRef<HTMLDivElement>(null);
  const present = useExitPresence(menu, menuList);
  const dismiss = () => {
    setMenu(false);
    menuButton.current?.focus({ preventScroll: true });
  };
  useEffect(() => {
    const list = menuList.current;
    if (!menu || !list) return;
    const frame = requestAnimationFrame(() => list.querySelector<HTMLButtonElement>('button:enabled')?.focus({ preventScroll: true }));
    const outside = (event: PointerEvent) => {
      if (!list.contains(event.target as Node) && !menuButton.current?.contains(event.target as Node)) setMenu(false);
    };
    const stop = dismissOnScroll(list, () => {
      if (list.contains(document.activeElement)) menuButton.current?.focus({ preventScroll: true });
      setMenu(false);
    });
    document.addEventListener('pointerdown', outside);
    return () => { cancelAnimationFrame(frame); stop(); document.removeEventListener('pointerdown', outside); };
  }, [menu, menuButton]);

  return <div className="writing-chat-header">
    <div className="writing-chat-title">
      {onBack && <button type="button" ref={viewSwitch} className="button writing-icon-button" aria-label={t.back} title={t.back} onClick={onBack}><WritingIcon name="back"/></button>}
      <h2>{title}</h2>
    </div>
    <div className="writing-chat-controls">
      {!onBack && <>
        <JumpToLatest label={t.jumpLatest} jump={jump}/>
        <button type="button" className="button writing-icon-button" aria-label={t.newChat} title={t.newChat}
          disabled={busy} onClick={onNew}><WritingIcon name="rename"/></button>
        <button type="button" className="button writing-icon-button" aria-label={t.chatHistory} title={t.chatHistory}
          disabled={busy} onClick={onHistory}><WritingIcon name="history"/></button>
      </>}
      {!onBack && <div className="writing-chat-menu" onMouseDown={event => event.preventDefault()} onBlur={event => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setMenu(false);
      }} onKeyDown={event => {
        if (event.key === 'Escape' && menu) { event.preventDefault(); dismiss(); }
      }}>
        <button type="button" ref={menuButton} className="button writing-icon-button" aria-label={t.assistantMenu} title={t.assistantMenu}
          aria-expanded={menu} aria-haspopup="menu" aria-controls={menu ? id : undefined}
          onClick={() => setMenu(value => !value)}><WritingIcon name="sliders"/></button>
        {present && <div className="writing-chat-menu-list" id={id} role="menu" aria-label={t.assistantMenu} ref={menuList} inert={!menu}
          onClick={event => { if ((event.target as Element).closest('button:enabled')) dismiss(); }}
          onKeyDown={event => {
            if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
            const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('button:enabled')];
            const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
            const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1
              : (index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
            event.preventDefault();
            buttons[next]?.focus();
          }}>{children}</div>}
      </div>}
      <button type="button" className="button writing-icon-button writing-dismiss" aria-label={t.close} title={t.close} onClick={onClose}><WritingIcon name="close"/></button>
    </div>
  </div>;
}
