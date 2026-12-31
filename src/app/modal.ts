import { preventRepeatedEnter } from './ime';

const closing = new WeakMap<HTMLDialogElement, () => void>();
const backdropPresses = new WeakMap<HTMLDialogElement, { id: number; released: boolean } | null>();

function outsideDialog(dialog: HTMLDialogElement, { clientX, clientY }: MouseEvent) {
  const { left, right, top, bottom } = dialog.getBoundingClientRect();
  return clientX < left || clientX >= right || clientY < top || clientY >= bottom;
}

export function isBackdropClick(event: React.MouseEvent<HTMLDialogElement>) {
  const dialog = event.currentTarget;
  const press = backdropPresses.get(dialog);
  if (!press) return false;
  backdropPresses.set(dialog, null);
  if (!press.released) return false;
  return event.target === dialog && outsideDialog(dialog, event.nativeEvent)
    && (!('pointerId' in event.nativeEvent) || event.nativeEvent.pointerId === press.id);
}

export function cycleModalFocus(event: Pick<KeyboardEvent, 'key' | 'shiftKey' | 'defaultPrevented' | 'preventDefault'>, dialog: HTMLElement) {
  if (event.key !== 'Tab' || event.defaultPrevented) return;
  const controls = [...dialog.querySelectorAll<HTMLElement>('a[href],button,input,select,textarea,details > summary:first-of-type,[tabindex],[contenteditable="true"]')].filter(element => element.tabIndex >= 0 && !element.matches(':disabled') && !element.closest('[inert]') && element.getClientRects().length && getComputedStyle(element).visibility !== 'hidden');
  const first = controls[0], last = controls.at(-1), active = document.activeElement;
  if (!first || !dialog.contains(active) || active === dialog || (event.shiftKey ? active === first : active === last)) {
    event.preventDefault();
    (event.shiftKey ? last : first)?.focus();
  }
}

export function showModal(dialog: HTMLDialogElement | null) {
  if (!dialog) return;
  closing.get(dialog)?.();
  if (!document.querySelector('dialog:modal')) {
    const root = document.documentElement, gutter = innerWidth - root.clientWidth;
    // Read geometry once. The CSS defaults already cover overlay scrollbars.
    const left = root.clientLeft;
    root.style.setProperty('--modal-gutter', gutter ? 'stable' : '');
    root.style.setProperty('--modal-left-gutter', left ? `${left}px` : '');
    root.style.setProperty('--modal-right-gutter', gutter !== left ? `${gutter - left}px` : '');
  }
  // A queued close event may arrive after this element has reopened.
  if (!dialog.open && !backdropPresses.has(dialog)) {
    dialog.addEventListener('keydown', preventRepeatedEnter, true);
    dialog.addEventListener('keydown', event => cycleModalFocus(event, dialog));
    dialog.addEventListener('pointerdown', event => {
      const outside = event.isPrimary && event.button === 0 && event.target === dialog && outsideDialog(dialog, event);
      backdropPresses.set(dialog, outside ? { id: event.pointerId, released: false } : null);
    }, true);
    dialog.addEventListener('pointerup', event => {
      const press = backdropPresses.get(dialog);
      if (press?.id === event.pointerId) press.released = event.target === dialog && outsideDialog(dialog, event);
    }, true);
    dialog.addEventListener('pointercancel', () => backdropPresses.set(dialog, null), true);
  }
  if (!dialog.open) backdropPresses.set(dialog, null);
  dialog.showModal();
}

export function closeModal(dialog: HTMLDialogElement | null, onClosed: () => void) {
  if (!dialog?.open) { onClosed(); return; }
  if (closing.has(dialog)) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (reduced.matches) { dialog.close(); onClosed(); return; }
  const block = (event: Event) => { event.preventDefault(); event.stopImmediatePropagation(); };
  const finish = () => {
    cleanup();
    // Check the dialog after navigation or profile switches.
    if (dialog.isConnected && dialog.open) { dialog.close(); onClosed(); }
  };
  const changed = () => { if (reduced.matches) finish(); };
  const ended = (event: AnimationEvent) => { if (event.target === dialog && !event.pseudoElement && event.animationName === 'modal-out') finish(); };
  const cleanup = () => {
    clearTimeout(timer); closing.delete(dialog); delete dialog.dataset.closing;
    for (const property of ['--modal-exit-opacity', '--modal-exit-translate', '--modal-backdrop-opacity']) dialog.style.removeProperty(property);
    dialog.removeEventListener('click', block, true); dialog.removeEventListener('keydown', block, true);
    dialog.removeEventListener('close', cleanup); dialog.removeEventListener('animationend', ended);
    reduced.removeEventListener('change', changed);
  };
  const current = getComputedStyle(dialog);
  const { opacity, translate } = current;
  const backdropOpacity = getComputedStyle(dialog, '::backdrop').opacity;
  dialog.style.setProperty('--modal-exit-opacity', opacity);
  dialog.style.setProperty('--modal-exit-translate', translate);
  dialog.style.setProperty('--modal-backdrop-opacity', backdropOpacity);
  dialog.dataset.closing = 'true';
  dialog.addEventListener('click', block, true); dialog.addEventListener('keydown', block, true);
  dialog.addEventListener('close', cleanup); dialog.addEventListener('animationend', ended);
  reduced.addEventListener('change', changed);
  const duration = parseFloat(getComputedStyle(dialog).animationDuration) * 1000 || 0;
  const timer = window.setTimeout(finish, duration + 50);
  closing.set(dialog, cleanup);
}
