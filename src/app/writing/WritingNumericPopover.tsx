import { useLayoutEffect, useRef, useState } from 'react';
import { dismissOnScroll, pickerMenuPosition } from '../SettingsPicker';

type Field = { label: string; value: string; unit: string };

export function WritingNumericPopover({ anchor, title, fields, confirm, cancel, error, onApply, onClose }: {
  anchor: HTMLButtonElement | null; title: string; fields: Field[]; confirm: string; cancel: string; error: string;
  onApply: (values: number[]) => boolean; onClose: () => void;
}) {
  const popup = useRef<HTMLDivElement>(null);
  const [invalid, setInvalid] = useState(false);
  useLayoutEffect(() => {
    const panel = popup.current;
    if (!panel || !anchor) return;
    panel.showPopover({ source: anchor });
    const visual = window.visualViewport;
    const position = () => {
      const bounds = { left: visual?.offsetLeft ?? 0, top: visual?.offsetTop ?? 0,
        width: visual?.width ?? innerWidth, height: visual?.height ?? innerHeight };
      const trigger = anchor.getBoundingClientRect();
      const available = Math.max(trigger.top - bounds.top, bounds.top + bounds.height - trigger.bottom);
      panel.style.maxHeight = Math.max(48, available - 12) + 'px';
      panel.style.maxWidth = bounds.width - 16 + 'px';
      const alignment = getComputedStyle(anchor).direction === 'rtl' ? 'right' : 'left';
      const place = pickerMenuPosition(trigger, panel.getBoundingClientRect(), bounds, alignment);
      panel.style.left = place.left + 'px';
      panel.style.top = place.top + 'px';
    };
    position();
    panel.querySelector('input')?.focus({ preventScroll: true });
    const observer = new ResizeObserver(position);
    observer.observe(panel);
    const stop = dismissOnScroll(panel, () => panel.hidePopover());
    window.addEventListener('resize', position);
    visual?.addEventListener('resize', position);
    return () => {
      observer.disconnect();
      stop();
      window.removeEventListener('resize', position);
      visual?.removeEventListener('resize', position);
    };
  }, [anchor]);

  function close() {
    popup.current?.hidePopover();
    anchor?.focus({ preventScroll: true });
    onClose();
  }

  return <div ref={popup} popover="auto" role="dialog" className="setting-menu writing-numeric-popover" aria-label={title}
    dir={document.documentElement.dir || 'ltr'}
    onToggle={event => { if (event.newState === 'closed') onClose(); }}
    onKeyDown={event => {
      if (event.key === 'Escape' && !event.nativeEvent.isComposing) {
        event.preventDefault();
        event.stopPropagation();
        close();
      }
    }}>
    <form autoComplete="off" onInput={() => setInvalid(false)} onSubmit={event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const values = fields.map(({ unit }, index) => {
        const raw = String(data.get(String(index)) ?? '').normalize('NFKC').trim().toLowerCase()
          .replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) - (digit >= '۰' ? 0x06f0 : 0x0660)))
          .replace(/[,٫]/g, '.');
        const number = raw.endsWith(unit) ? raw.slice(0, -unit.length).trim() : raw;
        return /^\d+(?:\.\d+)?$/.test(number) ? Number(number) : NaN;
      });
      if (values.every(Number.isFinite) && onApply(values)) close();
      else setInvalid(true);
    }}>
      <div className="writing-numeric-fields">
        {fields.map(({ label, value, unit }, index) => <label key={label}>
          <span>{label} <small dir="ltr">({unit})</small></span>
          <input name={String(index)} defaultValue={value} autoComplete="off"
            inputMode="decimal" dir="ltr" required aria-invalid={invalid || undefined}/>
        </label>)}
      </div>
      {invalid && <p className="error" role="alert">{error}</p>}
      <div className="writing-actions">
        <button type="button" className="button" onClick={close}>{cancel}</button>
        <button type="submit" className="button writing-numeric-confirm">{confirm}</button>
      </div>
    </form>
  </div>;
}
