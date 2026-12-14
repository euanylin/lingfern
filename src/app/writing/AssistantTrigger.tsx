import { WritingIcon } from './WritingIcon';

export const drawerViewport = '(width < 576px)';
export const assistantRailLimits = (width: number) => width < 1100
  ? { min: 240, max: 520, fallback: 260 }
  : { min: 260, max: 520, fallback: 360 };

export function AssistantTrigger({ keepVisible = false, className = '', open, controls, label, disabled, onToggle }: {
  keepVisible?: boolean; className?: string; open: boolean; controls: string; label: string; disabled: boolean; onToggle: (trigger: HTMLButtonElement) => void;
}) {
  if (open && !keepVisible) return null;
  return <button type="button" className={`writing-agent-trigger ${className}`.trim()}
    aria-label={label} title={label} aria-controls={controls} aria-haspopup="dialog" aria-expanded={open}
    disabled={disabled} onClick={event => onToggle(event.currentTarget)}><WritingIcon name="assistant"/></button>;
}
