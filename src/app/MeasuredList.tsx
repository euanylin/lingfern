import { useLayoutEffect, useRef, type ReactElement } from 'react';
import { settleListMotion } from './motion';

// Keep every heading available to find, focus and assistive technology. Skip
// rendering distant blocks without guessing line heights or watching scroll.
const blockSize = 20;
export function MeasuredList({ className, groupClassName, flatWhenShort, retainAdjacent, children }: {
  className: string; groupClassName: string; flatWhenShort?: boolean; retainAdjacent?: boolean;
  children: ReactElement[];
}) {
  const long = children.length > blockSize * 2;
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const container = list.current;
    if (!long || !container || typeof ResizeObserver === 'undefined' ||
        !CSS.supports('content-visibility','auto') || !CSS.supports('contain-intrinsic-block-size','1px')) return;
    return observeList(container, retainAdjacent);
  }, [long, retainAdjacent]);
  if (!long && flatWhenShort) return <div className={groupClassName}>{children}</div>;
  const groups = [];
  for (let i=0; i<children.length; i+=blockSize) {
    groups.push(<div className={groupClassName} key={i}>{children.slice(i,i+blockSize)}</div>);
  }
  return <div className={className} ref={list} data-grouped={long || undefined}>{groups}</div>;
}

function observeList(container: HTMLElement, retainAdjacent = false) {
  const moving = new Map<HTMLElement, Promise<unknown>>();
  const sizes = new Map<HTMLElement, number>();
  // Mobile WebKit can scroll into a skipped group before its first paint.
  // Keep about two phone screens ready in both directions.
  const ready = new Map<Element, boolean>();
  const nearby = typeof IntersectionObserver !== 'undefined' && matchMedia('(pointer:coarse)').matches
    ? new IntersectionObserver(entries => {
      if (!retainAdjacent) {
        for (const { target, isIntersecting } of entries) target.toggleAttribute('data-near', isIntersecting);
        return;
      }
      for (const { target, isIntersecting } of entries) {
        if (target.parentElement !== container) continue;
        if (isIntersecting) target.toggleAttribute('data-near', true);
        if (isIntersecting || target.hasAttribute('data-near')) ready.set(target, isIntersecting);
      }
      // Keep a recently visited neighbour for a quick change of direction.
      // Only an intersecting block can retain another, including after jumps.
      for (const [block, active] of ready) {
        if (active) continue;
        const { previousElementSibling: prev, nextElementSibling: next } = block;
        if ((prev && ready.get(prev)) || (next && ready.get(next))) continue;
        block.removeAttribute('data-near');
        ready.delete(block);
      }
    }, { rootMargin: '1500px 0px' }) : undefined;
  let width: number | undefined;
  let resized = false, frame = 0;
  const refresh = (block: HTMLElement) => {
    nearby?.observe(block);
    sizes.delete(block);
    delete block.dataset.measured;
    if (moving.has(block) || block.querySelector('details[data-expanded]')) measure.unobserve(block);
    else measure.observe(block);
  };
  const reset = () => { for (const block of container.children) refresh(block as HTMLElement); };
  // A tap or a width change can supersede a pending measurement.
  function commit() {
    frame = 0;
    if (resized) {
      resized = false;
      reset();
      return;
    }
    for (const [block, height] of sizes) {
      // WebKit can remember an intermediate height if an animation ends offscreen.
      block.style.containIntrinsicBlockSize = `${height}px`;
      block.dataset.measured = '';
    }
    sizes.clear();
  }
  const measure = new ResizeObserver(entries => {
    const initial = width === undefined;
    for (const { target, contentRect } of entries) {
      if (target === container) {
        if (width !== undefined && width !== contentRect.width) resized = true;
        width = contentRect.width;
      } else if (contentRect.height) {
        sizes.set(target as HTMLElement, contentRect.height);
        measure.unobserve(target);
      }
    }
    // Skip distant groups before the first paint. Later changes may resize
    // the list itself, so commit those outside ResizeObserver delivery.
    if (initial) commit();
    else if (!frame && (resized || sizes.size)) frame = requestAnimationFrame(commit);
  });

  const group = (element: Element) => element.closest<HTMLElement>('[data-grouped] > div');
  // Two rows in one block can reverse or finish in either order. Wait for
  // both before measuring, so expanded answers can also go off screen.
  function watchDisclosure({ target, propertyName }: TransitionEvent) {
    if (propertyName !== 'grid-template-rows' || !(target instanceof HTMLElement) || !target.classList.contains('disclosure-panel')) return;
    const block = group(target);
    if (!block || block.parentElement !== container) return;
    const effects = target.getAnimations().filter(effect => effect instanceof CSSTransition &&
      (effect.transitionProperty === 'grid-template-rows' || effect.transitionProperty === 'opacity'));
    const done = settleListMotion(target, effects);
    if (!done) return;
    const stable = Promise.all([moving.get(block), done]);
    moving.set(block, stable);
    refresh(block);
    void stable.then(() => {
      if (moving.get(block) !== stable) return;
      moving.delete(block);
      refresh(block);
    });
  }
  // Include non-animated changes such as a reduced-motion toggle or a
  // late download status. A star changes its glyph without changing size.
  const updates = new MutationObserver(changes => {
    const dirty = new Set<HTMLElement>();
    for (const { target, addedNodes, removedNodes, attributeName, oldValue } of changes) {
      // Reversing an active disclosure leaves measurement suspended. Only
      // entering or leaving the animation needs to revisit its group.
      if (attributeName === 'data-expanded' && oldValue !== null && target instanceof HTMLDetailsElement && target.hasAttribute('data-expanded')) continue;
      if (target === container) {
        for (const node of removedNodes) if (node instanceof HTMLElement) {
          nearby?.unobserve(node);
          ready.delete(node);
          measure.unobserve(node);
          sizes.delete(node);
          moving.delete(node);
        }
        for (const node of addedNodes) if (node instanceof HTMLElement) dirty.add(node);
        continue;
      }
      const element = target instanceof Element ? target : target.parentElement;
      if (!element || element.closest('.sense-star')) continue;
      const block = group(element);
      if (block?.parentElement === container) dirty.add(block);
    }
    dirty.forEach(refresh);
  });
  updates.observe(container, { subtree: true, childList: true, characterData: true, attributeOldValue: true, attributeFilter: ['hidden', 'open', 'data-expanded', 'data-open'] });
  measure.observe(container);
  container.addEventListener('transitionrun', watchDisclosure);
  reset();
  return () => {
    container.removeEventListener('transitionrun', watchDisclosure);
    cancelAnimationFrame(frame);
    moving.clear(); nearby?.disconnect(); measure.disconnect(); updates.disconnect();
  };
}
