import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(value)));

export function WritingResizer({ side, label, value, min, max, fallback, onChange, onCommit, onCollapse, onDragChange }: {
  side: 'left' | 'right'; label: string; value: number; min: number; max: number; fallback: number;
  onChange: (value: number) => void; onCommit: (value: number) => void; onCollapse: () => void; onDragChange?: (dragging: boolean) => void;
}) {
  const drag = useRef<{ id: number; start: number; from: number; scale: number; raw: number; frame?: number } | undefined>(undefined);
  const pressed = useRef(false);
  const [dragging, setDragging] = useState(false);
  const [closing, setClosing] = useState(false);
  const collapseAt = min - 40;
  useEffect(() => () => {
    if (drag.current?.frame !== undefined) cancelAnimationFrame(drag.current.frame);
    onDragChange?.(false);
  }, [onDragChange]);

  // Mirror the drag direction in RTL layouts.
  function scale(element: HTMLElement) {
    const rtl = getComputedStyle(element).direction === 'rtl';
    return (side === 'left' ? 1 : -1) * (rtl ? -1 : 1);
  }
  function down(event: ReactPointerEvent<HTMLElement>) {
    if (drag.current || !event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    const next = clamp(value, min, max);
    drag.current = { id: event.pointerId, start: event.clientX, from: next, scale: scale(event.currentTarget), raw: next };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
    onDragChange?.(true);
  }
  function move(event: ReactPointerEvent<HTMLElement>) {
    const current = drag.current;
    if (current?.id !== event.pointerId) return;
    current.raw = current.from + (event.clientX - current.start) * current.scale;
    // Multiple pointer samples can arrive before the editor can lay out one width.
    if (current.frame !== undefined) return;
    current.frame = requestAnimationFrame(() => {
      current.frame = undefined;
      setClosing(current.raw < collapseAt);
      const width = clamp(current.raw, min, max);
      if (width !== value) onChange(width);
    });
  }
  function up(event: ReactPointerEvent<HTMLElement>) {
    const current = drag.current;
    if (current?.id !== event.pointerId) return;
    if (current.frame !== undefined) cancelAnimationFrame(current.frame);
    drag.current = undefined;
    setDragging(false);
    onDragChange?.(false);
    setClosing(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    // Only a deliberate release can save a width or dismiss the panel.
    const raw = current.from + (event.clientX - current.start) * current.scale;
    const width = clamp(raw, min, max);
    if (event.type !== 'pointerup' || raw < collapseAt || width === current.from) {
      onChange(current.from);
      if (event.type === 'pointerup' && raw < collapseAt) onCollapse();
    } else onCommit(width);
  }
  function keys(event: React.KeyboardEvent<HTMLElement>) {
    const step = event.shiftKey ? 32 : 8;
    const key = event.key;
    const delta = key === 'ArrowLeft' ? -step : key === 'ArrowRight' ? step : 0;
    const target = key === 'Home' ? min : key === 'End' ? max : key === 'Enter' ? fallback : undefined;
    if (!delta && target === undefined) return;
    event.preventDefault();
    const raw = target ?? clamp(value, min, max) + delta * scale(event.currentTarget);
    if (raw < min) { onCollapse(); return; }
    pressed.current = true;
    onChange(clamp(raw, min, max));
  }
  function released() {
    if (!pressed.current) return;
    pressed.current = false;
    onCommit(clamp(value, min, max));
  }
  return <div className="writing-resizer" role="separator" aria-orientation="vertical" aria-label={label}
    aria-valuenow={clamp(value, min, max)} aria-valuemin={min} aria-valuemax={max} tabIndex={0} title={label}
    data-side={side} data-dragging={dragging || undefined} data-closing={closing || undefined}
    onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up}
    onKeyDown={keys} onKeyUp={released} onBlur={released}
    onDoubleClick={() => onCommit(clamp(fallback, min, max))}/>;
}
