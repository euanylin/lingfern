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
const sheet = '.writing-page-sheet, .docx-page';
const surfaceSelector = '.writing-page-scroll, .writing-word-surface';
type Position = { id: string; word: boolean; left: number; top: number; scale: number; fit: boolean };

function readPosition(key: string, id: string, word: boolean): Position | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null') as Position | null;
    if (saved?.id === id && saved.word === word && typeof saved.fit === 'boolean'
      && saved.scale > 0 && [saved.top, saved.left, saved.scale].every(Number.isFinite)) return saved;
  } catch { /* A missing or unavailable position starts at the top. */ }
}
const percent = (value: number) => Math.round(value * 100) + '%';

export function PageZoom({ zoom, setZoom, auto, isFit, levels = presets }: {
  zoom: number; setZoom: (scale: number) => void; auto: () => void; isFit: boolean; levels?: readonly number[];
}) {
  const context = useContext(ZoomHost);
  const host = context?.host;
  const [custom, setCustom] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const viewport = useRef<HTMLElement | null>(null);
  const anchor = useRef<{ index: number; x: number; y: number; dx: number; dy: number } | null>(null);
  const min = levels[0], max = levels[levels.length - 1];

  function change(next: number, x?: number, y?: number) {
    const area = viewport.current;
    if (!area) return;
    const scale = Math.max(min, Math.min(max, Math.round(next * 100) / 100));
    if (scale === zoom) { if (isFit) setZoom(scale); return; }
    const box = area.getBoundingClientRect();
    x ??= box.left + box.width / 2;
    y ??= box.top + box.height / 2;
    const pointY = y;
    const pages = [...area.querySelectorAll(sheet)];
    const page = document.elementFromPoint(x, y)?.closest(sheet) ?? pages.find(item => {
      const rect = item.getBoundingClientRect();
      return pointY >= rect.top && pointY < rect.bottom;
    }) ?? pages[0];
    if (page && area.contains(page)) {
      const rect = page.getBoundingClientRect();
      anchor.current = { index: pages.indexOf(page), x, y, dx: (x - rect.left) / zoom, dy: (y - rect.top) / zoom };
    }
    setZoom(scale);
  }

  // Keep the pointer anchored during zoom.
  useLayoutEffect(() => {
    const area = viewport.current, point = anchor.current;
    if (!area || !point) return;
    anchor.current = null;
    // DOCX replaces page nodes on zoom.
    const rect = area.querySelectorAll(sheet)[point.index]?.getBoundingClientRect();
    if (rect) area.scrollBy({ left: rect.left + point.dx * zoom - point.x, top: rect.top + point.dy * zoom - point.y, behavior: 'instant' });
  }, [zoom]);

  const profileId = context?.profileId;
  const documentId = context?.documentId;
  const scheduleSave = useRef<() => void>(undefined);
  const view = useEffectEvent(() => ({ zoom, isFit, setZoom }));
  useLayoutEffect(() => {
    const area = host?.closest('.writing-main')?.querySelector<HTMLElement>(surfaceSelector);
    if (!area || !profileId || !documentId) return;
    const key = writingPositionKey(profileId);
    const word = area.classList.contains('writing-word-surface');
    const saved = readPosition(key, documentId, word);
    let restoring = Boolean(saved);
    let restoreFrame = 0;
    if (saved) {
      if (!saved.fit) view().setZoom(Math.max(min, Math.min(max, saved.scale)));
      const restore = () => {
        const ratio = view().zoom / saved.scale;
        area.scrollTo({ top: saved.top * ratio, left: saved.left * ratio, behavior: 'instant' });
      };
      if (saved.fit) restore();
      // Wait for Word to redraw at the saved scale.
      restoreFrame = requestAnimationFrame(() => {
        restore();
        restoreFrame = requestAnimationFrame(() => { restore(); restoring = false; });
      });
    }

    const capture = (): Position => {
      const { zoom, isFit } = view();
      return { id: documentId, word, top: area.scrollTop, left: area.scrollLeft, scale: zoom, fit: isFit };
    };
    const persist = (position: Position) => {
      try { localStorage.setItem(key, JSON.stringify(position)); } catch { /* Viewing still works without storage. */ }
    };
    let saveFrame = 0;
    let pending: Position | undefined;
    const flush = () => {
      saveFrame = 0;
      if (pending) persist(pending);
      pending = undefined;
    };
    const schedule = () => {
      if (restoring) return;
      pending = capture();
      if (!saveFrame) saveFrame = requestAnimationFrame(flush);
    };
    const leaving = () => { if (!restoring) persist(capture()); };
    scheduleSave.current = schedule;
    area.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('pagehide', leaving);
    return () => {
      area.removeEventListener('scroll', schedule);
      window.removeEventListener('pagehide', leaving);
      cancelAnimationFrame(restoreFrame);
      cancelAnimationFrame(saveFrame);
      flush();
      scheduleSave.current = undefined;
    };
  }, [host, documentId, profileId, min, max]);
  useEffect(() => { scheduleSave.current?.(); }, [zoom, isFit]);

  const scaleBy = useEffectEvent((ratio: number, x: number, y: number) => change(zoom * ratio, x, y));
  useEffect(() => {
    const area = host?.closest('.writing-main')?.querySelector<HTMLElement>(surfaceSelector);
    if (!area) return;
    viewport.current = area;
    let distance = 0, safariScale = 0;
    const wheel = (event: WheelEvent) => {
      if ((!event.ctrlKey && !event.metaKey) || !event.deltaY || safariScale) return;
      event.preventDefault();
      const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? area.clientHeight : 1);
      scaleBy(Math.exp(-Math.max(-.25, Math.min(.25, delta * .01))), event.clientX, event.clientY);
    };
    const pinch = (event: TouchEvent) => {
      if (event.touches.length !== 2) { distance = 0; return; }
      event.preventDefault();
      const [a, b] = event.touches;
      const next = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (distance && next && event.type === 'touchmove') {
        scaleBy(next / distance, (a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
      }
      distance = next;
    };
    const gesture = (event: Event) => {
      event.preventDefault();
      const { scale, clientX, clientY } = event as MouseEvent & { scale: number };
      if (!distance && event.type === 'gesturechange' && safariScale) scaleBy(scale / safariScale, clientX, clientY);
      safariScale = event.type === 'gestureend' ? 0 : scale;
    };
    const controller = new AbortController();
    const options = { passive: false, signal: controller.signal };
    area.addEventListener('wheel', wheel, options);
    for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const) area.addEventListener(type, pinch, options);
    for (const type of ['gesturestart', 'gesturechange', 'gestureend']) area.addEventListener(type, gesture, options);
    return () => { controller.abort(); viewport.current = null; };
  }, [host]);

  if (!context || !host) return null;
  const { labels } = context;
  const choices = [...levels];
  if (!isFit && !choices.includes(zoom)) choices.push(zoom);
  return createPortal(<div className="writing-zoom" role="group" aria-label={labels.group} dir="ltr">
    <button type="button" aria-label={labels.out} title={labels.out} disabled={zoom <= min}
      onClick={() => change(levels.findLast(level => level < zoom) ?? min)}>−</button>
    <SettingsPicker variant="field" floating triggerRef={trigger} label={labels.group} value={isFit ? 'auto' : String(zoom)}
      display={percent(zoom)} options={[{ value: 'auto', label: labels.fit },
        ...choices.sort((a, b) => a - b).map(value => ({ value: String(value), label: percent(value) })),
        { value: 'custom', label: labels.custom }]}
      onChange={value => { if (value === 'custom') setCustom(true); else if (value === 'auto') auto(); else change(Number(value)); }}/>
    <button type="button" aria-label={labels.in} title={labels.in} disabled={zoom >= max}
      onClick={() => change(levels.find(level => level > zoom) ?? max)}>+</button>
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
