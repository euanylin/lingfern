import { isImeKey } from './ime';
import { cardActivity, textEntry } from './cardInteraction';
import { pressableControlSelector } from './pressableControl';

export function touchFeedback() {
  let target: HTMLElement | undefined, pointer: { id: number; x: number; y: number } | undefined;
  const state = cardActivity(active => {
    if (active && target) target.dataset.touchActive = '';
    else { target?.removeAttribute('data-touch-active'); target = undefined; }
  });
  const cancel = () => { pointer = undefined; state.cancel(); };
  const scroll = (event: Event) => {
    // A newly opened menu can scroll to its selection without moving the trigger.
    if (target && event.target instanceof Node && event.target.contains(target)) cancel();
  };
  const visibility = () => { if (document.hidden) cancel(); };
  const keyboard = (event: KeyboardEvent) => {
    if (isImeKey(event) || ['Shift', 'Control', 'Alt', 'Meta'].includes(event.key)) return;
    if (textEntry(event.target) && !['Tab', 'Escape'].includes(event.key)) return;
    cancel();
    document.documentElement.toggleAttribute('data-keyboard-input', true);
    delete document.documentElement.dataset.touchInput;
    delete document.documentElement.dataset.pointerInput;
  };
  const start = (event: PointerEvent) => {
    cancel();
    if (event.isPrimary) {
      const root = document.documentElement;
      root.toggleAttribute('data-pointer-input', true);
      root.removeAttribute('data-keyboard-input');
      root.toggleAttribute('data-touch-input', ['touch', 'pen'].includes(event.pointerType));
    }
    if (!event.isPrimary || !['touch', 'pen'].includes(event.pointerType) || !(event.target instanceof Element)) return;
    const control = event.target.closest<HTMLElement>(pressableControlSelector);
    if (!control || control.matches(':disabled,[aria-disabled=true],.question-sheet-scrim') || control.closest('[inert],[aria-disabled=true]') || control.querySelector('input:disabled')) return;
    target = control; pointer = { id: event.pointerId, x: event.clientX, y: event.clientY }; state.start();
  };
  const move = (event: PointerEvent) => {
    if (!pointer && event.isPrimary && event.pointerType === 'mouse' && document.documentElement.hasAttribute('data-touch-input')) {
      cancel();
      delete document.documentElement.dataset.touchInput;
      document.documentElement.toggleAttribute('data-pointer-input', true);
    }
    if (pointer?.id === event.pointerId && !target?.matches('input[type=range]') && Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) > 10) cancel();
  };
  const end = (event: PointerEvent) => { if (pointer?.id === event.pointerId) { pointer = undefined; state.end(); } };
  document.addEventListener('pointerdown', start, { passive: true, capture: true });
  document.addEventListener('keydown', keyboard, true);
  document.addEventListener('pointermove', move, { passive: true });
  document.addEventListener('pointerup', end, { passive: true });
  document.addEventListener('pointercancel', cancel, { passive: true });
  document.addEventListener('scroll', scroll, true);
  window.addEventListener('blur', cancel);
  window.addEventListener('pagehide', cancel);
  document.addEventListener('visibilitychange', visibility);
  return () => {
    cancel(); state.dispose();
    delete document.documentElement.dataset.touchInput;
    delete document.documentElement.dataset.pointerInput;
    delete document.documentElement.dataset.keyboardInput;
    document.removeEventListener('pointerdown', start, true);
    document.removeEventListener('keydown', keyboard, true);
    document.removeEventListener('pointermove', move);
    document.removeEventListener('pointerup', end);
    document.removeEventListener('pointercancel', cancel);
    document.removeEventListener('scroll', scroll, true);
    window.removeEventListener('blur', cancel);
    window.removeEventListener('pagehide', cancel);
    document.removeEventListener('visibilitychange', visibility);
  };
}
