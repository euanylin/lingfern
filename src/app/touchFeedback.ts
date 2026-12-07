import { cardActivity, textEntry } from './cardInteraction';

export function touchFeedback() {
  let target: HTMLElement | undefined, pointer: { id: number; x: number; y: number } | undefined;
  const state = cardActivity(active => {
    if (active && target) target.dataset.touchActive = '';
    else { target?.removeAttribute('data-touch-active'); target = undefined; }
  });
  const cancel = () => { pointer = undefined; state.cancel(); };
  const visibility = () => { if (document.hidden) cancel(); };
  const keyboard = (event: KeyboardEvent) => {
    if (event.isComposing || ['Shift', 'Control', 'Alt', 'Meta'].includes(event.key)) return;
    // Keep touch mode while typing.
    if (textEntry(event.target) && !['Tab', 'Escape'].includes(event.key)) return;
    cancel();
    document.documentElement.dataset.keyboardInput = '';
    delete document.documentElement.dataset.touchInput;
    delete document.documentElement.dataset.pointerInput;
  };
  const start = (event: PointerEvent) => {
    cancel();
    if (event.isPrimary) {
      document.documentElement.dataset.pointerInput = '';
      delete document.documentElement.dataset.keyboardInput;
      if (['touch', 'pen'].includes(event.pointerType)) document.documentElement.dataset.touchInput = '';
      else delete document.documentElement.dataset.touchInput;
    }
    if (!event.isPrimary || !['touch', 'pen'].includes(event.pointerType) || !(event.target instanceof Element)) return;
    const control = event.target.closest<HTMLElement>('button,a[href],summary,select,[role=option],label.option,label.package-row,label.offline-group-check,label.backup-file-label,label.writing-attach,label.writing-file,label.writing-context-option,input[type=range]');
    if (!control || control.matches(':disabled,[aria-disabled=true],.question-sheet-scrim') || control.closest('[inert],[aria-disabled=true]') || control.querySelector('input:disabled')) return;
    target = control; pointer = { id: event.pointerId, x: event.clientX, y: event.clientY }; state.start();
  };
  const move = (event: PointerEvent) => {
    if (!pointer && event.isPrimary && event.pointerType === 'mouse' && document.documentElement.hasAttribute('data-touch-input')) {
      cancel();
      delete document.documentElement.dataset.touchInput;
      document.documentElement.dataset.pointerInput = '';
    }
    if (pointer?.id === event.pointerId && !target?.matches('input[type=range]') && Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) > 10) cancel();
  };
  const end = (event: PointerEvent) => { if (pointer?.id === event.pointerId) { pointer = undefined; state.end(); } };
  // Observe input without blocking native gestures.
  document.addEventListener('pointerdown', start, { passive: true, capture: true });
  document.addEventListener('keydown', keyboard, true);
  document.addEventListener('pointermove', move, { passive: true });
  document.addEventListener('pointerup', end, { passive: true });
  document.addEventListener('pointercancel', cancel, { passive: true });
  document.addEventListener('scroll', cancel, true);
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
    document.removeEventListener('scroll', cancel, true);
    window.removeEventListener('blur', cancel);
    window.removeEventListener('pagehide', cancel);
    document.removeEventListener('visibilitychange', visibility);
  };
}
