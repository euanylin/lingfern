const closing = new WeakMap<HTMLDialogElement, () => void>();
const backdropPresses = new WeakSet<HTMLDialogElement>();

function outsideDialog(dialog: HTMLDialogElement, { clientX, clientY }: MouseEvent) {
  const { left, right, top, bottom } = dialog.getBoundingClientRect();
  return clientX < left || clientX >= right || clientY < top || clientY >= bottom;
}

export function isBackdropClick(event: React.MouseEvent<HTMLDialogElement>) {
  const dialog = event.currentTarget;
  return backdropPresses.delete(dialog) && event.target === dialog && outsideDialog(dialog, event.nativeEvent);
}

export function cycleModalFocus(event: Pick<KeyboardEvent, 'key' | 'shiftKey' | 'defaultPrevented' | 'preventDefault'>, dialog: HTMLElement) {
  if (event.key !== 'Tab' || event.defaultPrevented) return;
  const controls = [...dialog.querySelectorAll<HTMLElement>('a[href],button,input,select,textarea,[tabindex],[contenteditable="true"]')].filter(element => element.tabIndex >= 0 && !element.matches(':disabled') && !element.closest('[inert]') && element.getClientRects().length && getComputedStyle(element).visibility !== 'hidden');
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
    // Reserving a new gutter shifts pages with overlay scrollbars.
    root.style.setProperty('--modal-gutter', gutter ? 'stable' : 'auto');
    root.style.setProperty('--modal-left-gutter', `${root.clientLeft}px`);
    root.style.setProperty('--modal-right-gutter', `${gutter - root.clientLeft}px`);
  }
  if (!dialog.open) {
    // Keep boundary Tab presses inside the dialog.
    const cycle = (event: KeyboardEvent) => cycleModalFocus(event, dialog);
    // Selecting text can end outside the dialog and generate a click on its backdrop.
    const pointerDown = (event: PointerEvent) => {
      if (event.isPrimary && event.button === 0 && event.target === dialog && outsideDialog(dialog, event)) backdropPresses.add(dialog);
      else backdropPresses.delete(dialog);
    };
    dialog.addEventListener('pointerdown', pointerDown, true);
    dialog.addEventListener('keydown', cycle);
    dialog.addEventListener('close', () => {
      dialog.removeEventListener('pointerdown', pointerDown, true);
      dialog.removeEventListener('keydown', cycle);
      backdropPresses.delete(dialog);
    }, { once: true });
  }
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
  dialog.style.setProperty('--modal-exit-opacity', current.opacity);
  dialog.style.setProperty('--modal-exit-translate', current.translate);
  dialog.style.setProperty('--modal-backdrop-opacity', getComputedStyle(dialog, '::backdrop').opacity);
  dialog.dataset.closing = 'true';
  dialog.addEventListener('click', block, true); dialog.addEventListener('keydown', block, true);
  dialog.addEventListener('close', cleanup); dialog.addEventListener('animationend', ended);
  reduced.addEventListener('change', changed);
  const duration = parseFloat(getComputedStyle(dialog).animationDuration) * 1000 || 0;
  const timer = window.setTimeout(finish, duration + 50);
  closing.set(dialog, cleanup);
}
