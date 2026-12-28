import { cardInteraction, textEntry } from './cardInteraction';
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';

export function questionSheetSize(viewport: number, headerBottom: number, requested?: number) {
  const maximum = Math.max(0, viewport - headerBottom - 24), minimum = Math.min(220, maximum);
  return { minimum, maximum, height: Math.min(maximum, Math.max(minimum, requested ?? viewport * .7)) };
}

export function useQuestionSheetLayout(layoutKey: string, enabled: boolean, mobile: boolean, open: boolean) {
  const clearance = useRef(0), container = useRef<HTMLElement | null>(null);
  const requested = useRef<number | undefined>(undefined), fitCurrent = useRef<(() => void) | undefined>(undefined);
  const preferred = useRef<number | undefined>(undefined);
  const drag = useRef<{ id: number; y: number; height: number; handle: HTMLElement; panel: HTMLElement } | undefined>(undefined);
  const activity = useRef<ReturnType<typeof cardInteraction> | undefined>(undefined);
  const viewportMotion = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [blurBackground, setBlurBackground] = useState(false);
  const [size, setSize] = useState({ minimum: 0, maximum: 0, height: 0 });
  function endDrag() {
    const current = drag.current; drag.current = undefined;
    if (!current) return;
    delete current.panel.dataset.resizing;
    if (current.panel.isConnected) fitCurrent.current?.();
    if (current.handle.hasPointerCapture(current.id)) current.handle.releasePointerCapture(current.id);
  }
  // Preserve reserved space across pane changes to prevent scroll clamping.
  useLayoutEffect(() => () => {
    endDrag();
    clearTimeout(viewportMotion.current);
    const main = container.current;
    const panel = main?.querySelector<HTMLElement>('.question-panel');
    if (panel) {
      delete panel.dataset.viewportResizing;
      panel.style.removeProperty('--question-sheet-height');
    }
    if (main) for (const property of ['--learning-viewport', '--learning-header', '--learning-panels-height', '--learning-bottom', '--question-sheet-clearance']) main.style.removeProperty(property);
  }, [enabled]);
  useLayoutEffect(() => {
    if (!mobile || !open) endDrag();
    if (!enabled) return;
    const grid = document.querySelector<HTMLElement>('.learning-grid');
    const main = grid?.closest('main');
    const panel = grid?.querySelector<HTMLElement>('.question-panel');
    const header = document.querySelector<HTMLElement>('.session-header');
    if (!grid || !main || !panel || !header) return;
    container.current = main;
    if (!mobile) panel.style.removeProperty('--question-sheet-height');
    const viewport = window.visualViewport;
    const toggle = panel.querySelector<HTMLElement>('.question-sheet-toggle');
    let fittedGeometry = '';
    // Include the keyboard and zoom in collapsed bounds.
    const fit = (scrollOnly = false) => {
      if (!grid.isConnected) return;
      const height = viewport?.height ?? innerHeight;
      const constrained = textEntry(document.activeElement) || (viewport?.scale ?? 1) > 1;
      const bottom = constrained ? Math.max(0, innerHeight - height - (viewport?.offsetTop ?? 0)) : 0;
      const geometry = [innerWidth, innerHeight, viewport?.width, height, viewport?.scale].join(':');
      // Follow panning without resizing or moving focus.
      if (scrollOnly && mobile && geometry === fittedGeometry) {
        main.style.setProperty('--learning-bottom', bottom ? `${bottom}px` : '');
        return;
      }
      fittedGeometry = geometry;
      const headerHeight = ['sticky', 'fixed'].includes(getComputedStyle(header).position) ? header.getBoundingClientRect().height : 0;
      const viewportChanged = !!main.style.getPropertyValue('--learning-viewport') && (parseFloat(main.style.getPropertyValue('--learning-viewport')) !== height || (parseFloat(main.style.getPropertyValue('--learning-bottom')) || 0) !== bottom);
      if (mobile && viewportChanged && (constrained || bottom > 0 || parseFloat(main.style.getPropertyValue('--learning-bottom')) > 0)) {
        // Follow keyboard motion without restarting the animation.
        panel.dataset.viewportResizing = 'true'; clearTimeout(viewportMotion.current);
        viewportMotion.current = setTimeout(() => { delete panel.dataset.viewportResizing; viewportMotion.current = undefined; }, 160);
      }
      // Measure before updating inherited properties. Only side-by-side panes need the grid offset.
      const desktop = !mobile && !grid.classList.contains('listening-layout');
      const top = desktop ? grid.getBoundingClientRect().top + scrollY - (viewport?.offsetTop ?? 0) : 0;
      const bottomSpace = desktop ? parseFloat(getComputedStyle(main).getPropertyValue('--page-bottom-space')) : 0;
      if (mobile && toggle) {
        clearance.current = toggle.offsetHeight;
        const headerBottom = constrained ? Math.max(headerHeight, header.getBoundingClientRect().bottom - (viewport?.offsetTop ?? 0)) : headerHeight;
        // Recover the stable viewport from the current CSS bounds before applying new insets.
        const style = getComputedStyle(panel);
        const safeBottom = Math.max(0, (parseFloat(style.bottom) || 0) - (parseFloat(style.getPropertyValue('--learning-bottom')) || 0));
        const stableMaximum = parseFloat(style.maxHeight), previousHeader = parseFloat(style.getPropertyValue('--learning-header') || '64px');
        const available = !constrained && Number.isFinite(stableMaximum) ? stableMaximum + previousHeader + 24 + safeBottom : height;
        if (!constrained || preferred.current === undefined) preferred.current = available * .7 - safeBottom;
        const next = questionSheetSize(available, headerBottom + safeBottom, requested.current ?? preferred.current);
        setSize(previous => previous.minimum === next.minimum && previous.maximum === next.maximum && previous.height === next.height ? previous : next);
        panel.style.setProperty('--question-sheet-height', `${open ? next.height : clearance.current}px`);
      }
      main.style.setProperty('--learning-viewport', `${height}px`);
      main.style.setProperty('--learning-header', `${headerHeight}px`);
      main.style.setProperty('--learning-panels-height', desktop ? `${Math.max(0, height - Math.max(headerHeight + 16, top) - bottomSpace)}px` : '');
      main.style.setProperty('--learning-bottom', bottom ? `${bottom}px` : '');
      main.style.setProperty('--question-sheet-clearance', mobile ? `${clearance.current}px` : '');
      const field = document.activeElement;
      if (mobile && viewportChanged && field instanceof HTMLElement && textEntry(field) && panel.contains(field)) {
        const content = field.closest<HTMLElement>('.question-sheet-content');
        if (content) {
          const frame = content.getBoundingClientRect(), box = field.getBoundingClientRect();
          const top = frame.top + 8, bottom = frame.bottom - 8;
          if (box.top < top && box.bottom <= bottom) content.scrollTop += box.top - top;
          else if (box.bottom > bottom && box.top >= top) content.scrollTop += Math.min(box.bottom - bottom, box.top - top);
        }
      }
    };
    fitCurrent.current = fit;
    let resizeFrame = 0;
    const resize = () => { if (!resizeFrame) resizeFrame = requestAnimationFrame(() => { resizeFrame = 0; fit(); }); }, scroll = () => fit(true);
    const observer = new ResizeObserver(resize); observer.observe(header); if (mobile && toggle) observer.observe(toggle); fit();
    window.addEventListener('resize', scroll); window.addEventListener('scroll', scroll, { passive: true });
    viewport?.addEventListener('resize', scroll); viewport?.addEventListener('scroll', scroll);
    return () => {
      fitCurrent.current = undefined;
      cancelAnimationFrame(resizeFrame);
      observer.disconnect(); window.removeEventListener('resize', scroll); window.removeEventListener('scroll', scroll);
      viewport?.removeEventListener('resize', scroll); viewport?.removeEventListener('scroll', scroll);
    };
  }, [layoutKey, enabled, mobile, open]);
  useLayoutEffect(() => {
    if (!enabled || !mobile) return;
    const panel = document.querySelector<HTMLElement>('.learning-grid .question-panel');
    if (!panel) return;
    setBlurBackground(false);
    const state = cardInteraction(panel, setBlurBackground); activity.current = state;
    return () => { endDrag(); state.dispose(); activity.current = undefined; };
  }, [layoutKey, enabled, mobile]);
  const resize = {
    minimum: size.minimum, maximum: size.maximum, height: size.height,
    onPointerDown(event: ReactPointerEvent<HTMLElement>) {
      if (!event.isPrimary || event.button !== 0) return;
      const panel = event.currentTarget.closest<HTMLElement>('.question-panel');
      if (!panel) return;
      event.preventDefault(); event.currentTarget.focus({ preventScroll: true });
      // Take over at the visible edge even if the opening slide is still running.
      const transform = getComputedStyle(panel).transform;
      const offset = transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).m42;
      const height = Math.max(size.minimum, panel.getBoundingClientRect().height - offset);
      drag.current = { id: event.pointerId, y: event.clientY, height, handle: event.currentTarget, panel };
      panel.dataset.resizing = 'true'; requested.current = height; fitCurrent.current?.();
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerMove(event: ReactPointerEvent<HTMLElement>) {
      const current = drag.current;
      if (current?.id !== event.pointerId) return;
      // Viewport observers keep the bounds current. During a drag, write only
      // the panel and its accessible value. Reconcile React state on release.
      requested.current = current.height + current.y - event.clientY;
      const height = Math.max(size.minimum, Math.min(size.maximum, requested.current));
      current.panel.style.setProperty('--question-sheet-height', height + 'px');
      if (size.maximum > size.minimum) {
        const value = Math.round((height - size.minimum) / (size.maximum - size.minimum) * 100);
        current.handle.setAttribute('aria-valuenow', String(value));
      }
    },
    onPointerUp: endDrag, onPointerCancel: endDrag, onLostPointerCapture: endDrag,
    onKeyDown(event: KeyboardEvent<HTMLElement>) {
      const height = event.key === 'ArrowUp' ? size.height + 16 : event.key === 'ArrowDown' ? size.height - 16 : event.key === 'Home' ? size.minimum : event.key === 'End' ? size.maximum : undefined;
      if (height === undefined) return;
      event.preventDefault(); requested.current = height; fitCurrent.current?.(); activity.current?.pulse();
    },
  };
  return { blurBackground, resize };
}

