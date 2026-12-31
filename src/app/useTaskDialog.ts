import { pushPageHistory, replacePageHistory } from './pageHistory';
import { isBackdropClick, showModal } from './modal';
import { useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { cardInteraction } from './cardInteraction';

const nativeEntrance = typeof CSSStartingStyleRule !== 'undefined';

export function useTaskDialog(id: string, onClose: () => void, historyKey = 'practicePreview', onRequestClose?: () => void) {
  const dialog = useRef<HTMLDialogElement>(null), closeTimer = useRef<number | undefined>(undefined), touchInput = useRef(false);
  const closing = useRef(false);
  const [open, setOpen] = useState(nativeEntrance);
  // Backdrop feedback must not render the material list or lesson again.
  const activity = useRef({ hover: false, contact: false });
  function setActivity(input: 'hover' | 'contact', active: boolean) {
    const state = activity.current;
    if (state[input] === active) return;
    state[input] = active;
    const panel = dialog.current;
    const blur = String(state.hover || state.contact);
    if (panel && panel.dataset.blur !== blur) panel.dataset.blur = blur;
  }
  const setHovered = (active: boolean) => setActivity('hover', active);
  const setContact = (active: boolean) => setActivity('contact', active);
  function finishClose() { clearTimeout(closeTimer.current); closeTimer.current = undefined; dialog.current?.close(); }
  function dismiss() {
    closing.current = true;
    if (closeTimer.current !== undefined || !dialog.current?.open) return;
    setOpen(false);
    const duration = parseFloat(getComputedStyle(dialog.current, '::backdrop').transitionDuration) * 1000;
    // Keep the native focus trap and backdrop through the exit transition.
    if (duration > 0) closeTimer.current = window.setTimeout(finishClose, duration + 50);
    else finishClose();
  }
  function close() {
    if (closing.current) return;
    // Browser Back is asynchronous; repeated input must not queue another navigation.
    closing.current = true;
    if (window.history.state?.[historyKey] === id) window.history.back(); else dismiss();
  }
  const back = useEffectEvent(() => {
    if (closing.current || !onRequestClose) return dismiss();
    onRequestClose();
    // A pending settings save can defer dismissal or fail. Keep Back scoped
    // to the dialog until the same close request succeeds.
    if (!closing.current) pushPageHistory({ ...window.history.state, [historyKey]: id }, location.href);
  });
  useLayoutEffect(() => {
    const previous = window.history.state, address = location.href;
    pushPageHistory({ ...previous, [historyKey]: id }, address);
    const popped = () => {
      if (location.href === address && window.history.state?.lingfernPosition === previous?.lingfernPosition) back();
      else dismiss();
    };
    window.addEventListener('popstate', popped);
    return () => { window.removeEventListener('popstate', popped); if (window.history.state?.[historyKey] === id) replacePageHistory(previous, location.href); };
  }, [id, historyKey]);
  useLayoutEffect(() => {
    // Inherit the opening gesture before a stationary mouse re-hits the panel.
    touchInput.current = document.documentElement.hasAttribute('data-touch-input');
    // A populated scroll container can itself be the first focusable element.
    const panel = dialog.current;
    if (!panel) return;
    panel.dataset.blur = 'false';
    panel.querySelector('header button')?.setAttribute('autofocus', '');
    showModal(panel);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    // Older engines need an explicit starting style after native autofocus.
    if (!nativeEntrance && !closing.current) {
      if (!reduced.matches) void getComputedStyle(panel).opacity;
      setOpen(true);
    }
    const settle = () => {
      if (reduced.matches && closeTimer.current !== undefined) finishClose();
    };
    reduced.addEventListener('change', settle);
    const query = matchMedia('(max-width:1199px)');
    let interaction: ReturnType<typeof cardInteraction> | undefined;
    const leave = () => setHovered(false);
    const visibility = () => { if (document.hidden) leave(); };
    const body = panel.querySelector<HTMLElement>('.task-detail-body');
    const update = () => {
      interaction?.dispose();
      setContact(false);
      if (body) interaction = cardInteraction(body, setContact, !query.matches);
    };
    update(); query.addEventListener('change', update);
    window.addEventListener('blur', leave);
    window.addEventListener('pagehide', leave);
    document.addEventListener('visibilitychange', visibility);
    return () => { reduced.removeEventListener('change', settle); clearTimeout(closeTimer.current); interaction?.dispose(); query.removeEventListener('change', update); window.removeEventListener('blur', leave); window.removeEventListener('pagehide', leave); document.removeEventListener('visibilitychange', visibility); };
  }, []);
  const requestClose = onRequestClose ?? close;
  return {
    open, close,
    dialogProps: { ref: dialog, 'data-open': open, onClose, onCancel: (event: React.SyntheticEvent) => { event.preventDefault(); requestClose(); }, onClick: (event: React.MouseEvent<HTMLDialogElement>) => { if (isBackdropClick(event)) requestClose(); }, onTransitionEnd: (event: React.TransitionEvent) => { if (closeTimer.current !== undefined && event.target === event.currentTarget && !event.nativeEvent.pseudoElement && event.propertyName === 'opacity') finishClose(); } },
    bodyProps: {
      onPointerDownCapture: (event: React.PointerEvent) => { if (event.pointerType === 'touch' || event.pointerType === 'pen') { touchInput.current = true; setHovered(false); } },
      onPointerEnter: (event: React.PointerEvent) => { if (event.pointerType === 'mouse' && !touchInput.current) setHovered(true); },
      onPointerMove: (event: React.PointerEvent) => { if (event.pointerType === 'mouse') { touchInput.current = false; setHovered(true); } },
      onPointerLeave: (event: React.PointerEvent) => { if (event.pointerType === 'mouse') setHovered(false); },
    },
  };
}
