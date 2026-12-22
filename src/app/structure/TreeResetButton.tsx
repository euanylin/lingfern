import { useRef } from 'react';
import { messages } from '../../locales';
import type { Locale } from '../../shared/locale';
import { useExitPresence } from '../DisclosurePanel';

export function TreeResetButton({locale,visible,disabled,onClick,className=''}:{
  locale:Locale; visible:boolean; disabled:boolean; onClick:()=>void; className?:string;
}) {
  const label = messages('structure')[locale].reset;
  const slot = useRef<HTMLDivElement>(null);
  const present = useExitPresence(visible,slot);
  return <div ref={slot} className="tree-reset-slot" inert={!visible} aria-hidden={!visible}>
    {present && <button className={`button tree-reset ${className}`} type="button" title={label} aria-label={label}
      disabled={disabled} onClick={onClick}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        <path d="M3 4v6h6"/><path d="M3.4 10a8.8 8.8 0 1 1 1.7 7.5"/>
      </svg>
    </button>}
  </div>;
}
