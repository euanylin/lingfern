export const textEntry = (target: EventTarget | null) => target instanceof Element && !!target.closest('textarea,[contenteditable]:not([contenteditable=false]),input:not([type=checkbox],[type=radio],[type=range],[type=button],[type=submit],[type=reset],[type=file],[type=color])');

export function keyboardClick(event: MouseEvent) {
  // Firefox may report a click count of one for keyboard activation.
  return 'pointerType' in event ? event.pointerType === '' : event.detail === 0;
}

export function cardActivity(changed: (active: boolean) => void) {
  let held = false, active = false, timer: ReturnType<typeof setTimeout> | undefined;
  const cancel = () => { clearTimeout(timer); held = active = false; changed(false); };
  // Momentum scroll and pointer-up extend the pulse without repainting it.
  const activate = () => {
    clearTimeout(timer);
    if (!active) { active = true; changed(true); }
  };
  const pulse = () => {
    activate();
    if (!held) timer = setTimeout(cancel, 120);
  };
  return {
    start: () => { held = true; activate(); },
    end: () => { if (held) { held = false; pulse(); } },
    pulse, cancel,
    scrollEnd: () => { if (!held) cancel(); },
    dispose: () => clearTimeout(timer),
  };
}

export function cardInteraction(panel: HTMLElement, changed: (active: boolean) => void, touchOnly = false) {
  let scrolling = false;
  const state = cardActivity(active => { if (!active) scrolling = false; changed(active); });
  const editor = (event: Event) => textEntry(event.target);
  const start = (event: PointerEvent) => { if (touchOnly && event.pointerType === 'mouse') return; if (editor(event)) state.cancel(); else { scrolling = true; state.start(); } };
  const activate = (event: Event) => { if (touchOnly && (!(event instanceof PointerEvent) || !['touch', 'pen'].includes(event.pointerType))) return; if (editor(event)) state.cancel(); else { scrolling = true; state.pulse(); } };
  // Commit controlled values before feedback triggers another render.
  const click = (event: MouseEvent) => { if (event.target instanceof Node && panel.contains(event.target)) activate(event); };
  const scroll = (event: Event) => { if (scrolling && !editor(event)) state.pulse(); };
  const editing = (event: Event) => { if (event.target instanceof Node && panel.contains(event.target) && editor(event)) state.cancel(); };
  const leave = (event: PointerEvent) => { if (event.pointerType === 'mouse') state.cancel(); };
  const visibility = () => { if (document.hidden) state.cancel(); };
  panel.addEventListener('pointerdown', start);
  panel.addEventListener('pointerleave', leave);
  window.addEventListener('click', click);
  panel.addEventListener('wheel', activate, { passive: true });
  panel.addEventListener('scroll', scroll, true);
  panel.addEventListener('scrollend', state.scrollEnd, true);
  window.addEventListener('input', editing);
  window.addEventListener('focusin', editing);
  window.addEventListener('pointerup', state.end);
  window.addEventListener('pointercancel', state.end);
  window.addEventListener('blur', state.cancel);
  window.addEventListener('pagehide', state.cancel);
  document.addEventListener('visibilitychange', visibility);
  return { ...state, dispose() {
    state.dispose();
    panel.removeEventListener('pointerdown', start);
    panel.removeEventListener('pointerleave', leave);
    window.removeEventListener('click', click);
    panel.removeEventListener('wheel', activate);
    panel.removeEventListener('scroll', scroll, true);
    panel.removeEventListener('scrollend', state.scrollEnd, true);
    window.removeEventListener('input', editing);
    window.removeEventListener('focusin', editing);
    window.removeEventListener('pointerup', state.end);
    window.removeEventListener('pointercancel', state.end);
    window.removeEventListener('blur', state.cancel);
    window.removeEventListener('pagehide', state.cancel);
    document.removeEventListener('visibilitychange', visibility);
  } };
}
