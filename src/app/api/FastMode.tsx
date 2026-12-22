import type { WritingCopy } from '../writing/copy';
import { WritingIcon } from '../writing/WritingIcon';
import type { useApiSettings } from './useApiSettings';
import './fast-mode.css';

export function FastMode({api,t,disabled}:{
  api:ReturnType<typeof useApiSettings>; t:WritingCopy; disabled?:boolean;
}) {
  if (!api.active?.item.fast) return null;
  return <button type="button" className="model-fast" disabled={disabled || api.switching}
    aria-label={t.fastMode} aria-pressed={api.fast} aria-description={t.fastCost}
    title={t.fastMode+' · '+t.fastCost} onClick={()=>api.setFast(!api.fast)}>
    <WritingIcon name="bolt"/>
  </button>;
}
