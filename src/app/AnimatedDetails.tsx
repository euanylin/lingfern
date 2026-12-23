import { useEffect, useLayoutEffect, useImperativeHandle, useRef, type ComponentPropsWithRef } from 'react';

type Props = ComponentPropsWithRef<'details'> & {
  onExpandedChange?: (expanded: boolean) => void;
  resizeDialog?: boolean;
  /** Keep the summary visible while the first body is being prepared. */
  pendingContent?: boolean;
};

// Remeasure nested panels, moving siblings and dialog constraints together. Resume from the
// visible height.
function measureTargets(element: HTMLDetailsElement, fixed: number | undefined, timing: KeyframeAnimationOptions, dialog: HTMLDialogElement | null, from?: number) {
  const parents = [];
  const selector = '.animated-details[data-expanded="true"]';
  for (let node = element.parentElement?.closest<HTMLDetailsElement>(selector); node; node = node.parentElement?.closest<HTMLDetailsElement>(selector)) {
    const animation = node.getAnimations().find(a => a.id === 'details-height');
    if (animation) parents.push({ node, animation, start: node.getBoundingClientRect().height });
  }
  const scope = dialog ?? parents.at(-1)?.node ?? element;
  if (fixed !== undefined && scope === element) return { end: fixed };
  dialog?.getAnimations().find(a => a.id === 'details-shell')?.cancel();
  if (fixed !== undefined) element.style.height = fixed + 'px';
  // A reopening section may itself contain a child still shrinking. Expose
  // its inline target underneath the live animation for this measurement.
  const moving = scope.querySelectorAll<HTMLElement>('.animated-details[data-expanded]');
  for (const item of moving) item.style.setProperty('height', item.style.height, 'important');
  for (const { node } of parents) node.style.setProperty('height', 'auto', 'important');
  const end = fixed ?? element.getBoundingClientRect().height;
  const ends = parents.map(({ node }) => node.getBoundingClientRect().height);
  const to = dialog?.getBoundingClientRect().height;
  for (const item of moving) item.style.setProperty('height', item.style.height);
  parents.forEach(({ node, animation, start }, index) => {
    node.style.height = ends[index] + 'px';
    (animation.effect as KeyframeEffect).setKeyframes({ height: [start + 'px', node.style.height] });
    animation.currentTime = 0;
    animation.play();
  });
  const resize = dialog && from !== undefined && from !== to
    ? dialog.animate({ height: [from+'px', to+'px'] }, { ...timing, id: 'details-shell' }) : undefined;
  return { end, resize };
}

export function AnimatedDetails({ ref, onToggle, onClickCapture, onExpandedChange, resizeDialog, pendingContent, className = '', ...props }: Props) {
  const root = useRef<HTMLDetailsElement>(null);
  const motion = useRef<{ animation?: Animation; frame?: number; target?: boolean; reported?: boolean; settled: boolean; restore?: () => void }>({ settled: !!props.open });
  useImperativeHandle(ref, () => root.current!, []);
  function cancel() {
    const state = motion.current;
    cancelAnimationFrame(state.frame ?? 0);
    if (state.animation) { state.animation.onfinish = null; state.animation.cancel(); }
    state.restore?.();
    state.animation = undefined; state.restore = undefined;
  }
  function finish() {
    const element = root.current, expanded = motion.current.target;
    if (!element || expanded === undefined) return;
    cancel(); motion.current.target = undefined; motion.current.settled = expanded;
    element.open = expanded; delete element.dataset.expanded;
    const summary = element.querySelector('summary');
    if (summary?.hasAttribute('aria-expanded')) summary.setAttribute('aria-expanded', String(expanded));
  }
  function collapsedHeight(element: HTMLDetailsElement) {
    const summary = element.querySelector('summary')!, style = getComputedStyle(element), label = getComputedStyle(summary);
    return summary.getBoundingClientRect().height + ['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth'].reduce((sum, key) => sum + parseFloat(style[key as keyof CSSStyleDeclaration] as string || '0'), 0) + parseFloat(label.marginTop) + parseFloat(label.marginBottom);
  }
  function animate(expanded: boolean, start: number, nativeOpened = false, resuming = false) {
    const element = root.current!;
    const reduced = matchMedia('(prefers-reduced-motion:reduce)');
    const dialog = !reduced.matches && resizeDialog ? element.closest('dialog') : null;
    // When the body has just mounted, read the dialog at the former height
    // before measuring both destinations together.
    const initialHeight = element.style.height;
    if (dialog && resuming) element.style.height = start + 'px';
    const shellHeight = dialog?.getBoundingClientRect().height;
    if (dialog && resuming) element.style.height = initialHeight;
    const grid = element.parentElement;
    const columns = !reduced.matches && grid?.classList.contains('grammar-results') ? getComputedStyle(grid).gridTemplateColumns.split(' ') : [];
    const gridBox = (collapsed = false) => {
      if (collapsed) element.dataset.measureCollapsed = '';
      const box = element.getBoundingClientRect(), origin = grid!.getBoundingClientRect();
      // Spanning both columns can move the following cards by an entire row
      // before the height starts changing. Only sample cards near the fold.
      const following = new Map<HTMLElement, { left: number; top: number }>();
      for (let node = element.nextElementSibling; node instanceof HTMLElement; node = node.nextElementSibling) {
        const rect = node.getBoundingClientRect();
        if (rect.top > Math.max(0, box.bottom) + innerHeight) break;
        following.set(node, { left: rect.left - origin.left, top: rect.top - origin.top });
      }
      if (collapsed) delete element.dataset.measureCollapsed;
      return { left: box.left - origin.left, top: box.top - origin.top, width: box.width, height: box.height, following };
    };
    const offsetTo = (target: ReturnType<typeof gridBox>) => {
      const box = gridBox();
      const offsets = new Map<HTMLElement, string>();
      for (const [node, to] of target.following) {
        const from = box.following.get(node);
        if (from && (from.left !== to.left || from.top !== to.top))
          offsets.set(node, `translate(${to.left - from.left}px,${to.top - from.top}px)`);
      }
      return { card: `${target.left - box.left}px ${target.top - box.top}px`, offsets };
    };
    const startBox = columns.length === 2 ? gridBox(nativeOpened) : undefined;
    if (nativeOpened && startBox) start = startBox.height;
    cancel(); motion.current.target = expanded;
    const summary = element.querySelector('summary')!;
    if (!expanded && element.contains(document.activeElement) && !summary.contains(document.activeElement)) summary.focus({ preventScroll: true });
    if (!resuming) onExpandedChange?.(expanded);
    if (reduced.matches) { finish(); return; }
    // Long reference lists only need a listener on the currently moving items.
    const change = () => { if (reduced.matches) finish(); };
    reduced.addEventListener('change', change);
    const { height, overflow, width, translate } = element.style, aria = summary.getAttribute('aria-expanded');
    const contents = [...element.children].filter((child): child is HTMLElement => child instanceof HTMLElement && child !== summary);
    const states = contents.map(child => ({ child, inert: child.inert, hidden: child.getAttribute('aria-hidden') }));
    if (!expanded) {
      for (const child of contents) { child.inert = true; child.setAttribute('aria-hidden', 'true'); }
    }
    const additions = !expanded ? new MutationObserver(() => {
      for (const child of element.children) if (child instanceof HTMLElement && child.tagName !== 'SUMMARY' && !states.some(state => state.child === child)) {
        states.push({ child, inert: child.inert, hidden: child.getAttribute('aria-hidden') });
        child.inert = true; child.setAttribute('aria-hidden', 'true');
      }
    }) : undefined;
    additions?.observe(element, { childList: true });
    const shifts: Animation[] = [];
    const clearShifts = () => { for (const shift of shifts) shift.cancel(); shifts.length = 0; };
    motion.current.restore = () => {
      reduced.removeEventListener('change', change);
      clearShifts();
      additions?.disconnect();
      element.style.height = height; element.style.overflow = overflow;
      if (startBox) { element.style.width = width; element.style.translate = translate; }
      if (aria === null) summary.removeAttribute('aria-expanded'); else summary.setAttribute('aria-expanded', aria);
      for (const state of states) { state.child.inert = state.inert; if (state.hidden === null) state.child.removeAttribute('aria-hidden'); else state.child.setAttribute('aria-hidden', state.hidden); }
    };
    // Clip height transitions without trimming the summary's horizontal feedback.
    element.style.height = `${start}px`; element.style.overflow = startBox ? 'clip' : 'visible clip';
    element.dataset.expanded = String(expanded); summary.setAttribute('aria-expanded', String(expanded)); element.open = true;
    // Hold the current grid position while lazy content mounts in the full-width row.
    let startOffset: ReturnType<typeof offsetTo> | undefined;
    if (startBox) {
      element.style.width = `${startBox.width}px`;
      startOffset = offsetTo(startBox);
      element.style.translate = startOffset.card;
      for (const [node, transform] of startOffset.offsets)
        shifts.push(node.animate({ transform: [transform, transform] }, { fill: 'both', composite: 'add' }));
    }
    const run = () => {
      clearShifts();
      const timing = dialog ? { duration: 260, easing: 'cubic-bezier(.3,0,.2,1)' }
        : startBox ? { duration: 280, easing: 'ease-in-out' } : { duration: 220, easing: 'cubic-bezier(.2,0,0,1)' };
      element.style.height = height;
      let endBox;
      if (startBox) {
        element.style.width = width; element.style.translate = translate;
        endBox = gridBox(!expanded);
        element.style.width = `${endBox.width}px`;
      }
      const fixed = endBox?.height ?? (expanded ? undefined : collapsedHeight(element));
      const { end, resize } = measureTargets(element, fixed, timing, dialog, shellHeight);
      element.style.height = `${end}px`;
      if (resize) shifts.push(resize);
      const keyframes: PropertyIndexedKeyframes = { height: [`${start}px`, `${end}px`] };
      if (startBox && endBox && startOffset) {
        keyframes.width = [`${startBox.width}px`, `${endBox.width}px`];
        const endOffset = offsetTo(endBox);
        keyframes.translate = [startOffset.card, endOffset.card];
        element.style.translate = endOffset.card;
        for (const node of new Set([...startOffset.offsets.keys(), ...endOffset.offsets.keys()])) {
          const transform = [startOffset.offsets.get(node) ?? 'none', endOffset.offsets.get(node) ?? 'none'];
          shifts.push(node.animate({ transform }, { ...timing, id: 'grammar-shift', fill: 'both', composite: 'add' }));
        }
      }
      const animation = element.animate(keyframes, startBox ? timing : { ...timing, id: 'details-height' });
      motion.current.animation = animation; animation.onfinish = finish;
    };
    // Static dialog sections can start immediately, including mid-flight reversals.
    // Other details may mount lazy contents from native toggle handlers.
    if (dialog) run();
    else motion.current.frame = requestAnimationFrame(run);
  }
  useLayoutEffect(() => {
    const element = root.current!, state = motion.current;
    if (props.open === undefined || props.open === (state.target ?? state.settled)) return;
    if (!props.open) element.open = true;
    const nativeOpened = props.open && state.target === undefined;
    animate(props.open, nativeOpened ? collapsedHeight(element) : element.getBoundingClientRect().height, nativeOpened);
  }, [props.open]);
  const waiting = useRef(false);
  useLayoutEffect(() => {
    const element = root.current!, state = motion.current;
    const resume = waiting.current && !pendingContent;
    waiting.current = !!pendingContent;
    // Before the first measurement the scheduled frame will see the new
    // children. Later responses must expand from the still-visible summary.
    if (!resume || !element.open || state.target === false || (state.target && !state.animation)) return;
    animate(true, state.animation ? element.getBoundingClientRect().height : collapsedHeight(element), false, true);
  }, [pendingContent]);
  useEffect(() => cancel, []);
  return <details {...props} ref={root} className={`animated-details ${className}`.trim()} onClickCapture={event => {
    onClickCapture?.(event);
    const target = event.target instanceof Element ? event.target : null, summary = target?.closest('summary');
    if (event.defaultPrevented || summary?.parentElement !== root.current || target?.closest('a,button,input,select,textarea,label')) return;
    event.preventDefault(); animate(!(motion.current.target ?? root.current!.open), root.current!.getBoundingClientRect().height);
  }} onToggle={event => {
    if (event.target !== event.currentTarget) return;
    const element = event.currentTarget, state = motion.current;
    if (state.target !== undefined && !element.open) { const height = element.getBoundingClientRect().height; element.open = true; animate(false, height); return; }
    if (element.open !== state.reported && (element.open || state.target === undefined && !state.settled)) { state.reported = element.open; onToggle?.(event); }
    if (state.target !== undefined || element.open === state.settled) return;
    if (element.open) animate(true, collapsedHeight(element), true);
    else { element.open = true; animate(false, element.getBoundingClientRect().height); }
  }}/>;
}
