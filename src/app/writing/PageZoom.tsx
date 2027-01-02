import type { ZoomMode } from '@docx-editor.dev/core';
import { WritingNumericPopover } from './WritingNumericPopover';
import { createContext, useContext, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { SettingsPicker } from '../SettingsPicker';
import { writingPositionKey } from '../../data/writing';

type ZoomLabels = { group: string; in: string; out: string; fit: string; custom: string; confirm: string; cancel: string };
export const writingPageFit: ZoomMode = { type: 'fit', fit: 'pageWidth', minZoom: .5, maxZoom: 1.25 };
export const ZoomHost = createContext<{
  host: HTMLElement | null; labels: ZoomLabels; profileId: string; documentId: string;
} | null>(null);
const presets = [.25, .5, .75, 1, 1.25, 1.5, 2];
const sheet = '.docx-page';
const surfaceSelector = '.writing-word-surface';
type Position = { id: string; word: boolean; left: number; top: number; scale: number; fit: boolean };
type Anchor = { index: number; x: number; y: number; dx: number; dy: number };

function pageAnchor(area: HTMLElement, zoom: number, x: number, y: number): Anchor | undefined {
  const pages = [...area.querySelectorAll(sheet)];
  const page = document.elementFromPoint(x, y)?.closest(sheet) ?? pages.find(item => {
    const rect = item.getBoundingClientRect();
    return y >= rect.top && y < rect.bottom;
  }) ?? pages[0];
  if (!page || !area.contains(page)) return;
  const rect = page.getBoundingClientRect();
  return { index: pages.indexOf(page), x, y, dx: (x - rect.left) / zoom, dy: (y - rect.top) / zoom };
}

function alignPage(area: HTMLElement, point: Anchor, zoom: number) {
  // Word can replace page nodes when zoom changes.
  const rect = area.querySelectorAll(sheet)[point.index]?.getBoundingClientRect();
  if (rect) area.scrollBy({ left: rect.left + point.dx * zoom - point.x, top: rect.top + point.dy * zoom - point.y, behavior: 'instant' });
}

// Transform the common host so drawing handles and page content move together.
// A 2D transform lets the browser rasterize glyphs at the current scale.
function beginPreview(area: HTMLElement, zoom: number, x: number, y: number) {
  const stack = area.querySelector<HTMLElement>('.docx-paginated-surface');
  const point = pageAnchor(area, zoom, x, y);
  if (!stack || !point) return;
  const rect = stack.getBoundingClientRect(), box = area.getBoundingClientRect();
  const width = area.clientWidth, height = area.clientHeight;
  const inset = rect.top - box.top + area.scrollTop;
  let originX = x - rect.left, originY = y - rect.top;
  const host = stack.closest<HTMLElement>('.docx-content-mount') ?? stack;
  const origin = host.getBoundingClientRect();
  const { transform, transformOrigin } = host.style;
  // A shrinking transform can clamp scrollLeft/Top before the gesture ends.
  // Preserve the original scroll range until we align the committed pages.
  const spacer = document.createElement('div');
  spacer.setAttribute('aria-hidden', 'true');
  Object.assign(spacer.style, {
    position: 'absolute', left: '0', top: '0', pointerEvents: 'none',
    width: area.scrollWidth + 'px', height: area.scrollHeight + 'px',
  });
  area.appendChild(spacer);
  host.dataset.writingZoomPreview = '';
  host.style.transformOrigin = `${rect.left - origin.left}px ${rect.top - origin.top}px`;
  return {
    zoom, point,
    // Another pinch can start before the previous one settles. Reuse this
    // layout, but measure the new fingers against the visible, scaled pages.
    reanchor(scale: number, cx: number, cy: number) {
      const next = pageAnchor(area, scale, cx, cy);
      if (!next) return false;
      const current = stack.getBoundingClientRect();
      originX = (cx - current.left) * zoom / scale;
      originY = (cy - current.top) * zoom / scale;
      this.point = next;
      return true;
    },
    paint(scale: number, cx: number, cy: number) {
      const ratio = scale / zoom;
      const w = rect.width * ratio, h = rect.height * ratio;
      // Match the scroll limits and automatic centring of the committed layout.
      const scrollX = originX * ratio - (cx - box.left);
      const scrollY = originY * ratio - (cy - box.top) + inset;
      const left = w <= width ? (width - w) / 2 : -Math.max(0, Math.min(w - width, scrollX));
      const top = inset - Math.max(0, Math.min(h + 2 * inset - height, scrollY));
      host.style.transform = `translate(${box.left + left - rect.left}px,${box.top + top - rect.top}px) scale(${ratio})`;
    },
    clear() {
      spacer.remove();
      delete host.dataset.writingZoomPreview;
      Object.assign(host.style, { transform, transformOrigin });
    },
  };
}

function readPosition(key: string, id: string): Position | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null') as Position | null;
    if (saved?.id === id && saved.word === true && typeof saved.fit === 'boolean'
      && saved.scale > 0 && [saved.top, saved.left, saved.scale].every(Number.isFinite)) return saved;
  } catch { /* A missing or unavailable position starts at the top. */ }
}
const percent = (value: number) => Math.round(value * 100) + '%';

function restorePosition(area: HTMLElement, saved: Position, scale: () => number, done: () => void) {
  const interaction = new AbortController();
  let frame = 0, timeout = 0;
  let observer: ResizeObserver | undefined;
  const stop = () => {
    cancelAnimationFrame(frame);
    clearTimeout(timeout);
    observer?.disconnect();
    interaction.abort();
    done();
  };
  for (const event of ['pointerdown', 'wheel', 'keydown', 'touchstart']) {
    window.addEventListener(event, stop, { capture: true, passive: true, signal: interaction.signal });
  }
  const restore = () => {
    const ratio = scale() / saved.scale;
    const top = saved.top * ratio, left = saved.left * ratio;
    area.scrollTo({ top, left, behavior: 'instant' });
    return Math.abs(area.scrollTop - top) < 1 && Math.abs(area.scrollLeft - left) < 1;
  };
  if (saved.fit) restore();
  frame = requestAnimationFrame(() => {
    restore();
    frame = requestAnimationFrame(() => {
      if (restore()) return stop();
      // A late panel or page layout can temporarily clamp either scroll axis.
      observer = new ResizeObserver(() => { if (restore()) stop(); });
      observer.observe(area);
      const stack = area.querySelector('.docx-paginated-surface');
      if (stack) observer.observe(stack);
      timeout = window.setTimeout(stop, 1000);
    });
  });
  return stop;
}

export function PageZoom({ zoom, setZoom, auto, isFit, levels = presets }: {
  zoom: number; setZoom: (scale: number) => void; auto: () => void; isFit: boolean; levels?: readonly number[];
}) {
  const context = useContext(ZoomHost);
  const host = context?.host;
  const [liveZoom, setLiveZoom] = useState<number>();
  const [custom, setCustom] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const viewport = useRef<HTMLElement | null>(null);
  const min = levels[0], max = levels[levels.length - 1];

  function change(next: number, point?: Anchor) {
    const area = viewport.current;
    if (!area) return;
    // Keep the last gesture's geometry. Round only the percentage in the footer.
    const scale = Math.max(min, Math.min(max, next));
    if (scale === zoom) {
      if (point) alignPage(area, point, zoom);
      if (isFit) setZoom(scale);
      return;
    }
    const gesture = !!point;
    if (!point) {
      const box = area.getBoundingClientRect();
      point = pageAnchor(area, zoom, box.left + box.width / 2, box.top + box.height / 2);
    }
    // Word redraws synchronously and centres the viewport. Correct that scroll
    // before the next paint, without waiting for React's zoom subscription.
    if (gesture) area.dataset.writingGestureZoom = '';
    try { setZoom(scale); }
    finally { if (gesture) delete area.dataset.writingGestureZoom; }
    if (point) alignPage(area, point, scale);
  }

  const profileId = context?.profileId;
  const documentId = context?.documentId;
  const scheduleSave = useRef<() => void>(undefined);
  const view = useEffectEvent(() => ({ zoom, isFit, setZoom }));
  useLayoutEffect(() => {
    const area = host?.closest('.writing-main')?.querySelector<HTMLElement>(surfaceSelector);
    if (!area || !profileId || !documentId) return;
    const key = writingPositionKey(profileId);
    const saved = readPosition(key, documentId);
    let cancelRestore: (() => void) | undefined;
    if (saved) {
      if (!saved.fit) view().setZoom(Math.max(min, Math.min(max, saved.scale)));
      cancelRestore = restorePosition(area, saved, () => view().zoom, () => { cancelRestore = undefined; });
    }

    const capture = (): Position => {
      const { zoom, isFit } = view();
      return { id: documentId, word: true, top: area.scrollTop, left: area.scrollLeft, scale: zoom, fit: isFit };
    };
    const persist = (position: Position) => {
      try { localStorage.setItem(key, JSON.stringify(position)); } catch { /* Viewing still works without storage. */ }
    };
    let saveTimer: number | undefined;
    let pending: Position | undefined;
    const flush = () => {
      clearTimeout(saveTimer);
      saveTimer = undefined;
      if (pending) persist(pending);
      pending = undefined;
    };
    const schedule = () => {
      if (cancelRestore) return;
      pending = capture();
      // Coalesce scroll and pinch events instead of writing storage every frame.
      saveTimer ??= window.setTimeout(flush, 150);
    };
    const leaving = () => {
      if (!cancelRestore) pending = capture();
      flush();
    };
    scheduleSave.current = schedule;
    area.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('pagehide', leaving);
    return () => {
      area.removeEventListener('scroll', schedule);
      window.removeEventListener('pagehide', leaving);
      cancelRestore?.();
      flush();
      scheduleSave.current = undefined;
    };
  }, [host, documentId, profileId, min, max]);
  useEffect(() => { scheduleSave.current?.(); }, [zoom, isFit]);

  const commit = useEffectEvent(change);
  useEffect(() => {
    const area = host?.closest('.writing-main')?.querySelector<HTMLElement>(surfaceSelector);
    if (!area) return;
    viewport.current = area;
    let gestureScale = 0, frame = 0, settleTimer = 0, settleFrame = 0;
    let start: { distance: number; zoom: number; ids: [number, number] } | undefined;
    let preview: ReturnType<typeof beginPreview>;
    let latest: { scale: number; x: number; y: number } | undefined;
    let tracking: AbortController | undefined;
    const cancelSettle = () => {
      clearTimeout(settleTimer);
      cancelAnimationFrame(settleFrame);
      settleTimer = settleFrame = 0;
    };
    const clear = () => {
      cancelAnimationFrame(frame);
      cancelSettle();
      frame = gestureScale = 0;
      start = undefined;
      tracking?.abort();
      tracking = undefined;
      preview?.clear();
      preview = latest = undefined;
    };
    const finish = () => {
      const point = preview?.point, last = latest;
      clear();
      setLiveZoom(undefined);
      if (point && last) commit(last.scale, { ...point, x: last.x, y: last.y });
    };
    const paint = () => {
      frame = 0;
      if (!preview || !latest) return;
      const { scale, x, y } = latest;
      preview.paint(scale, x, y);
      setLiveZoom(Math.round(scale * 100) / 100);
    };
    const update = (scale: number, x: number, y: number) => {
      latest = { scale: Math.max(min, Math.min(max, scale)), x, y };
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const settle = () => {
      cancelSettle();
      // Give the final size and overlay updates a full paint interval.
      settleTimer = window.setTimeout(() => { settleFrame = requestAnimationFrame(finish); }, 180);
    };
    const finishPending = () => { if (settleTimer) finish(); };
    const wheel = (event: WheelEvent) => {
      if (gestureScale || start) return;
      if (!event.ctrlKey && !event.metaKey) {
        finishPending();
        return;
      }
      if (!event.deltaY) return;
      event.preventDefault();
      const { clientX: x, clientY: y } = event;
      preview ??= beginPreview(area, view().zoom, x, y);
      if (!preview) return;
      const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? area.clientHeight : 1);
      update((latest?.scale ?? preview.zoom) * Math.exp(-Math.max(-.25, Math.min(.25, delta * .01))), x, y);
      settle();
    };
    const pinch = (event: TouchEvent) => {
      if (event.type === 'touchcancel') {
        finish();
        return;
      }
      const initial = start;
      const ending = event.type === 'touchend' && initial;
      let a: Touch | undefined = event.touches[0], b: Touch | undefined = event.touches[1];
      if (ending) {
        const points = [...event.touches, ...event.changedTouches];
        [a, b] = ending.ids.map(id => points.find(point => point.identifier === id));
      } else if (event.touches.length !== 2) {
        if (initial) finish();
        return;
      }
      if (event.cancelable && (a && b || ending)) event.preventDefault();
      const distance = a && b && Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (!a || !b || !distance) {
        if (ending) finish();
        return;
      }
      const x = (a.clientX + b.clientX) / 2, y = (a.clientY + b.clientY) / 2;
      if (!initial) {
        if (settleTimer && latest && preview) {
          if (frame) { cancelAnimationFrame(frame); paint(); }
          if (!preview.reanchor(latest.scale, x, y)) return;
          cancelSettle();
          latest = { scale: latest.scale, x, y };
        } else {
          if (preview) finish();
          preview = beginPreview(area, view().zoom, x, y);
        }
        if (preview) start = { distance, zoom: latest?.scale ?? preview.zoom, ids: [a.identifier, b.identifier] };
        return;
      }
      if (!preview || (event.type !== 'touchmove' && !ending)) return;
      update(initial.zoom * distance / initial.distance, x, y);
      if (ending) {
        tracking?.abort();
        tracking = undefined;
        start = undefined;
        settle();
      }
    };
    const gesture = (event: Event) => {
      event.preventDefault();
      if (start) return; // Safari may also send touch events for the same pinch.
      const { scale, clientX, clientY } = event as MouseEvent & { scale: number };
      if (event.type === 'gesturestart') {
        if (preview) finish();
        preview = beginPreview(area, view().zoom, clientX, clientY);
        gestureScale = scale;
      } else if (event.type === 'gestureend') {
        if (gestureScale) finish();
      } else if (gestureScale && preview) {
        update(preview.zoom * scale / gestureScale, clientX, clientY);
      }
    };
    const controller = new AbortController();
    const options = { passive: false, signal: controller.signal };
    area.addEventListener('wheel', wheel, options);
    // Cancel the first finger's resize drag when a second finger starts a pinch.
    let firstTouch: PointerEvent | undefined;
    window.addEventListener('pointerdown', event => {
      if (event.pointerType !== 'touch' || !event.composedPath().includes(area)) {
        finishPending();
        return;
      }
      if (event.isPrimary) firstTouch = event;
      else if (firstTouch || start) {
        event.stopPropagation();
        const first = firstTouch;
        firstTouch = undefined;
        if (first?.target instanceof Element) {
          const target = first.target.isConnected ? first.target : area;
          target.dispatchEvent(new PointerEvent('pointercancel', {
            bubbles: true, pointerId: first.pointerId, pointerType: 'touch', isPrimary: true,
          }));
        }
      }
    }, { ...options, capture: true });
    const release = (event: PointerEvent) => {
      if (firstTouch?.pointerId === event.pointerId) firstTouch = undefined;
    };
    window.addEventListener('pointerup', release, { ...options, capture: true });
    window.addEventListener('pointercancel', release, { ...options, capture: true });
    area.addEventListener('pointermove', event => {
      if (start && event.pointerType === 'touch') event.stopPropagation();
    }, { ...options, capture: true });
    // The two fingers can lift separately. Only a new tap or a single-finger
    // pan needs the editable layout before the next gesture.
    let singleTouch = false;
    area.addEventListener('touchmove', finishPending, { capture: true, passive: true, signal: controller.signal });
    area.addEventListener('touchend', () => { if (singleTouch) finishPending(); }, { capture: true, passive: true, signal: controller.signal });
    window.addEventListener('keydown', finishPending, { ...options, capture: true });
    window.addEventListener('blur', finish, options);
    window.addEventListener('pagehide', finish, { ...options, capture: true });
    area.addEventListener('touchstart', event => {
      singleTouch = event.touches.length === 1;
      pinch(event);
      if (!start || tracking) return;
      tracking = new AbortController();
      // Touch events keep targeting the element where the gesture started.
      for (const target of new Set([...event.touches].map(touch => touch.target))) {
        for (const type of ['touchmove', 'touchend', 'touchcancel'] as const) {
          target.addEventListener(type, pinch as EventListener, { passive: false, signal: tracking.signal });
        }
      }
    }, { ...options, capture: true });
    for (const type of ['gesturestart', 'gesturechange', 'gestureend']) area.addEventListener(type, gesture, options);
    return () => { controller.abort(); clear(); viewport.current = null; };
  }, [host, documentId, min, max]);

  if (!context || !host) return null;
  const { labels } = context;
  const shown = liveZoom ?? Math.round(zoom * 100) / 100, fit = liveZoom === undefined && isFit;
  const choices = [...levels];
  if (!fit && !choices.includes(shown)) choices.push(shown);
  return createPortal(<div className="writing-zoom" role="group" aria-label={labels.group} dir="ltr">
    <button type="button" aria-label={labels.out} title={labels.out} disabled={shown <= min}
      onClick={() => change(levels.findLast(level => level < shown) ?? min)}>−</button>
    <SettingsPicker variant="field" floating triggerRef={trigger} label={labels.group} value={fit ? 'auto' : String(shown)}
      display={percent(shown)} options={[{ value: 'auto', label: labels.fit },
        ...choices.sort((a, b) => a - b).map(value => ({ value: String(value), label: percent(value) })),
        { value: 'custom', label: labels.custom }]}
      onChange={value => { if (value === 'custom') setCustom(true); else if (value === 'auto') auto(); else change(Number(value)); }}/>
    <button type="button" aria-label={labels.in} title={labels.in} disabled={shown >= max}
      onClick={() => change(levels.find(level => level > shown) ?? max)}>+</button>
    {custom && <WritingNumericPopover anchor={trigger.current} title={labels.group}
      fields={[{ label: labels.group, value: String(Math.round(zoom * 100)), unit: '%' }]}
      confirm={labels.confirm} cancel={labels.cancel} error={percent(min) + ' – ' + percent(max)}
      onApply={([value]) => {
        if (value < min * 100 || value > max * 100) return false;
        change(value / 100);
        return true;
      }} onClose={() => setCustom(false)}/>}
  </div>, host);
}
