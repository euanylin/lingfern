import { useEffect, useLayoutEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { useExitPresence } from './DisclosurePanel';

type Viewport = { left: number; top: number; width: number; height: number };

// A two-pane editor can dock its preview above the controls or beside them.
// Use the same visible rectangle for menus, custom pickers and the keyboard.
export function editorPickerViewport(trigger: HTMLElement, viewport: Viewport, minSpace = 120) {
  const region = trigger.closest<HTMLElement>('[data-picker-region]');
  if (!region) return;
  const head = region.querySelector<HTMLElement>('[data-picker-head]');
  const tools = region.querySelector('[data-picker-tools]')?.getBoundingClientRect();
  const bar = region.querySelector('[data-picker-foot]')?.getBoundingClientRect();
  const header = document.querySelector('#root > header')?.getBoundingClientRect();
  const nav = document.querySelector('#root > .mobile-nav')?.getBoundingClientRect();
  const preview = head?.getBoundingClientRect();
  const stacked = preview && preview.width >= region.clientWidth - 1;
  let { left, top, width, height } = viewport;
  const bottom = Math.min(top + height, nav?.height ? nav.top : Infinity, bar?.height ? bar.top : Infinity);
  top = Math.max(top, header?.bottom ?? top);
  if (stacked && bottom - preview.bottom >= minSpace) top = Math.max(top, preview.bottom);
  if (bottom - top >= 80) height = bottom - top;
  else top = viewport.top;
  if (!stacked && tools && !head?.contains(trigger)) {
    const start = Math.max(left, tools.left - 8), end = Math.min(left + width, tools.right + 8);
    if (end - start >= 160) { left = start; width = end - start; }
  }
  return { left, top, width, height };
}

export function pickerMenuPosition(anchor: { left: number; top: number; right: number; height: number }, popup: { width: number; height: number }, viewport: { left: number; top: number; width: number; height: number }, align: 'left' | 'right' = 'right') {
  const margin = 8;
  const left = Math.max(viewport.left + margin, Math.min(align === 'left' ? anchor.left : anchor.right - popup.width, viewport.left + viewport.width - popup.width - margin));
  const below = anchor.top + anchor.height + 4;
  const preferredTop = below + popup.height <= viewport.top + viewport.height - margin ? below : anchor.top - popup.height - 4;
  const top = Math.max(viewport.top + margin, Math.min(preferredTop, viewport.top + viewport.height - popup.height - margin));
  return { left, top };
}

export function fitPickerPopover(popup: HTMLElement, trigger: HTMLElement, maxHeight: number, preferBelow = false) {
  const visual = window.visualViewport;
  const viewport = { left: visual?.offsetLeft ?? 0, top: visual?.offsetTop ?? 0,
    width: visual?.width ?? innerWidth, height: visual?.height ?? innerHeight };
  const writing = trigger.closest('main.writing-workspace[data-writing-keyboard]');
  if (writing) viewport.height = Math.min(viewport.height, writing.getBoundingClientRect().height);
  const anchor = trigger.getBoundingClientRect();
  const below = viewport.top + viewport.height - anchor.bottom;
  // Keep choice lists below the trigger while there is still room to browse.
  const available = preferBelow && below >= 100 ? below : Math.max(anchor.top - viewport.top, below);
  popup.style.maxHeight = Math.max(0, Math.min(maxHeight, viewport.height - 16, available - 12)) + 'px';
  popup.style.maxWidth = Math.max(0, viewport.width - 16) + 'px';
  const pos = pickerMenuPosition(anchor, popup.getBoundingClientRect(), viewport, getComputedStyle(trigger).direction === 'rtl' ? 'right' : 'left');
  popup.style.left = pos.left + 'px';
  popup.style.top = pos.top + 'px';
}

export function dismissOnScroll(popup: HTMLElement, close: () => void, { update, onViewportScroll }: {
  update?: () => void; onViewportScroll?: () => void;
} = {}) {
  const visual = window.visualViewport;
  const openingScroll = new Map<EventTarget, { owner: Element; left: number; top: number }>();
  for (let owner: Element | null = popup; owner; owner = owner.parentElement) openingScroll.set(owner, { owner, left: owner.scrollLeft, top: owner.scrollTop });
  const page = document.scrollingElement;
  if (page) openingScroll.set(document, { owner: page, left: page.scrollLeft, top: page.scrollTop });
  const visualLeft = visual?.offsetLeft, visualTop = visual?.offsetTop;
  const dismiss = (event: Event) => {
    if (event.target instanceof Node && popup.contains(event.target)) return;
    close();
  };
  const scrolled = (event: Event) => {
    // Only ancestor scrolls move the trigger. A sibling editor may still be revealing its caret.
    const initial = event.target && openingScroll.get(event.target);
    if (!initial && event.target instanceof Element) return;
    if (initial && initial.owner.scrollLeft === initial.left && initial.owner.scrollTop === initial.top) return;
    // A narrow RTL settings panel can shift inline by a couple of pixels while
    // opening the menu. Keep its keyboard focus through that layout correction.
    // Gesture-driven scroll still dismisses via wheel/touch handlers below.
    if (initial?.owner.matches('.writing-chat-settings') && initial.owner.scrollTop === initial.top
        && Math.abs(initial.owner.scrollLeft - initial.left) <= 2) {
      update?.();
      return;
    }
    if (event.target === document && onViewportScroll && getComputedStyle(document.documentElement).overflowY === 'hidden') {
      // iOS pans even a locked document as its keyboard changes the visual viewport.
      onViewportScroll();
      return;
    }
    if (event.target === visual && visual?.offsetLeft === visualLeft && visual?.offsetTop === visualTop) return;
    dismiss(event);
  };
  let touch: Touch | undefined;
  const touchStart = (event: TouchEvent) => { touch = event.target instanceof Node && popup.contains(event.target) ? undefined : event.touches[0]; };
  const touchMove = (event: TouchEvent) => { const point = event.touches[0]; if (touch && point && Math.hypot(point.clientY - touch.clientY, point.clientX - touch.clientX) > 10) dismiss(event); };
  // Attach scroll handlers after focus settles.
  const frame = requestAnimationFrame(() => { update?.(); window.addEventListener('scroll', scrolled, true); });
  window.addEventListener('wheel', dismiss, { capture: true, passive: true });
  window.addEventListener('touchstart', touchStart, { capture: true, passive: true });
  window.addEventListener('touchmove', touchMove, { capture: true, passive: true });
  const viewportScrolled = onViewportScroll ?? scrolled;
  visual?.addEventListener('scroll', viewportScrolled);
  const writing = onViewportScroll && popup.closest('main.writing-workspace');
  const observer = writing && new ResizeObserver(onViewportScroll);
  if (writing && observer) observer.observe(writing);
  return () => {
    observer?.disconnect();
    cancelAnimationFrame(frame);
    window.removeEventListener('scroll', scrolled, true);
    window.removeEventListener('wheel', dismiss, true);
    window.removeEventListener('touchstart', touchStart, true);
    window.removeEventListener('touchmove', touchMove, true);
    visual?.removeEventListener('scroll', viewportScrolled);
  };
}

type Option = { value: string; label: string; detail?: string; preview?: ReactNode; lang?: string; palette?: string; keepOpen?: boolean };
type Props = { alignToRowStart?: boolean; onOpen?: () => void; floating?: boolean; display?: string; displayDetail?: string; triggerRef?: RefObject<HTMLButtonElement | null>; label: string; options: Option[]; disabled?: boolean; pending?: boolean; variant?: 'setting' | 'field' | 'heading'; fieldIcon?: ReactNode; description?: string; footer?: ReactNode;
  menuTitle?: string; overview?: { back: string; render: (showChoices: () => void) => ReactNode };
} & ({ multiple?: false; value: string; onChange: (value: string) => void } | { multiple: true; value: string[]; onChange: (value: string[]) => void });

export function SettingsPicker(props: Props) {
  const { label, value, options, disabled = false, pending, variant = 'setting', description, footer } = props;
  const dialog = footer !== undefined || !!props.overview || options.some(option => option.keepOpen);
  const [choosing, setChoosing] = useState(false);
  // While a new model is being saved, keep the list in place. Rendering
  // the old overview here would cancel its animation on the live update.
  const overview = !choosing && !pending ? props.overview : undefined;
  const onOverview = !!overview;
  const visualOptions = options.some(option => option.preview != null);
  const [open, setOpen] = useState(false);
  const [focusIndex, setFocusIndex] = useState(0);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const ownTrigger = useRef<HTMLButtonElement>(null);
  const trigger = props.triggerRef ?? ownTrigger;
  const menu = useRef<HTMLDivElement>(null);
  const present = useExitPresence(open, menu);
  const scroll = useRef<HTMLDivElement>(null);
  const wasList = useRef(false);
  const page = useRef<{ overview: boolean; top: string; height: number } | null>(null);
  const isSelected = (option: Option) => props.multiple ? option.value ? props.value.includes(option.value) : !props.value.length : option.value === props.value;
  const selected = Math.max(0, options.findIndex(isSelected));
  const selectedText = props.display ?? (props.multiple ? options.filter(isSelected).map(option => option.label).join(' / ') : options.find(isSelected)?.label ?? '—');
  const displayDetail = props.displayDetail ?? (props.multiple ? undefined : options[selected]?.detail);
  const descriptions = [description && `${id}-description`, displayDetail && `${id}-detail`].filter(Boolean).join(' ');
  const blocked = disabled || options.length === 0;

  useLayoutEffect(() => { if (blocked && open) setOpen(false); }, [blocked, open]);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);
  useLayoutEffect(() => {
    if (!present || !menu.current || !scroll.current || !trigger.current || !root.current) return;
    const popup = menu.current, scroller = scroll.current;
    if (props.floating && !popup.matches(':popover-open')) popup.showPopover();
    let motion: Animation | undefined;
    const update = (centerSelected = false) => {
      if (!trigger.current || !root.current || motion?.playState === 'running') return;
      const visual = window.visualViewport;
      let viewport = { left: visual?.offsetLeft ?? 0, top: visual?.offsetTop ?? 0, width: visual?.width ?? innerWidth, height: visual?.height ?? innerHeight };
      // Page menus sit between the fixed bars; dialogs have their own scrollport.
      const clip = popup.closest<HTMLElement>('.question-sheet-content,.task-detail-body,.writing-chat-settings,.writing-documents-manager');
      const editor = editorPickerViewport(trigger.current, viewport);
      if (editor) {
        viewport = editor;
        // Inline menus inside model forms must also fit their offset parent.
        if (!props.floating) {
          const row = root.current.getBoundingClientRect();
          const left = Math.max(viewport.left, row.left - 8);
          const right = Math.min(viewport.left + viewport.width, row.right + 8);
          viewport = { ...viewport, left, width: Math.max(0, right - left) };
        }
      }
      else if (clip) {
        const bounds = clip.getBoundingClientRect();
        const clipLeft = bounds.left + clip.clientLeft, clipTop = bounds.top + clip.clientTop;
        const left = Math.max(viewport.left, clipLeft), top = Math.max(viewport.top, clipTop);
        viewport = { left, top, width: Math.max(0, Math.min(viewport.left + viewport.width, clipLeft + clip.clientWidth) - left), height: Math.max(0, Math.min(viewport.top + viewport.height, clipTop + clip.clientHeight) - top) };
      } else if (!popup.closest('dialog')) {
        const header = document.querySelector('#root > header')?.getBoundingClientRect();
        const nav = document.querySelector('#root > .mobile-nav')?.getBoundingClientRect();
        const top = Math.max(viewport.top, header?.bottom ?? viewport.top);
        const bottom = Math.min(viewport.top + viewport.height, nav?.height ? nav.top : Infinity);
        viewport = { ...viewport, top, height: Math.max(0, bottom - top) };
      }
      const width = Math.max(0, viewport.width - 16), height = Math.max(0, viewport.height - 16);
      const anchor = (props.alignToRowStart ? root.current : trigger.current).getBoundingClientRect();
      const spaceBesideTrigger = Math.max(anchor.top - viewport.top, viewport.top + viewport.height - anchor.bottom) - 12;
      popup.style.minWidth = `${Math.min(160, width)}px`;
      popup.style.maxWidth = `${Math.min(visualOptions ? 456 : 320, width)}px`;
      // Floating editor menus can use the space beside the trigger without clipping the last choice.
      const limit = props.floating ? height : Math.min(340, height);
      const room = visualOptions || props.menuTitle || (editor && (dialog || variant === 'field')) ? Math.max(Math.min(294, height), spaceBesideTrigger)
        : Math.min(viewport.height * .7, Math.max(editor ? 148 : 56, spaceBesideTrigger));
      popup.style.maxHeight = Math.min(limit, room) + 'px';
      if (centerSelected) {
        const option = scroller.querySelectorAll<HTMLButtonElement>('[role=option]')[selected];
        if (option) scroller.scrollTop = Math.max(0, option.offsetTop + (option.offsetHeight - scroller.clientHeight) / 2);
      }
      const rtl = getComputedStyle(trigger.current).direction === 'rtl';
      // A variable-width selection can keep the menu anchored to the start of the row.
      const alignLeft = props.alignToRowStart || variant === 'field' ? !rtl : rtl;
      // Rounding a height that exactly fits below the trigger can flip the menu over it.
      const placement = pickerMenuPosition(anchor, popup.getBoundingClientRect(), viewport, alignLeft ? 'left' : 'right');
      if (props.floating) {
        popup.style.left = placement.left + 'px';
        popup.style.top = placement.top + 'px';
        return;
      }
      const parent = popup.offsetParent;
      // A closing dialog can hide its fading menu.
      if (!(parent instanceof HTMLElement)) return;
      const origin = parent.getBoundingClientRect();
      popup.style.right = 'auto';
      popup.style.left = `${placement.left - origin.left - parent.clientLeft + parent.scrollLeft}px`;
      popup.style.top = `${placement.top - origin.top - parent.clientTop + parent.scrollTop}px`;
    };
    // Save and layout updates can rerender an open menu while the user scrolls it.
    update(open && !onOverview && !wasList.current && !props.multiple);
    wasList.current = open && !onOverview;
    const previous = page.current;
    page.current = open && props.menuTitle ? { overview: onOverview, top: popup.style.top, height: popup.offsetHeight } : null;
    const transitions: Animation[] = [];
    if (page.current && previous && previous.overview !== onOverview && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // Keep the edge nearest the composer anchored as the two pages change
      // height. Animate the contents separately so text never stretches.
      const rtl = getComputedStyle(popup).direction === 'rtl';
      const timing = { duration: 190, easing: 'cubic-bezier(.23,1,.32,1)' };
      const box = (p: typeof previous) => ({ top: p.top, height: p.height + 'px' });
      motion = popup.animate([box(previous), box(page.current)], timing);
      transitions.push(motion);
      for (const child of Array.from(popup.children)) transitions.push(child.animate(
        [{ opacity: 0, transform: `translateX(${rtl === onOverview ? 12 : -12}px)` }, { opacity: 1, transform: 'none' }], timing));
    }
    const visual = window.visualViewport;
    const reposition = () => {
      motion?.cancel();
      update();
      if (page.current) { page.current.top = popup.style.top; page.current.height = popup.offsetHeight; }
    };
    window.addEventListener('resize', reposition);
    visual?.addEventListener('resize', reposition);
    const stopRepositioning = () => {
      for (const animation of transitions) animation.cancel();
      window.removeEventListener('resize', reposition);
      visual?.removeEventListener('resize', reposition);
    };
    // Keep fading menus within bounds.
    if (!open) return stopRepositioning;
    const stopDismiss = dismissOnScroll(popup, () => {
      if (popup.contains(document.activeElement)) trigger.current?.focus({ preventScroll: true });
      setOpen(false);
    }, { update });
    return () => { stopDismiss(); stopRepositioning(); };
  }, [open, present, selected, options, props.multiple, variant, props.floating, props.alignToRowStart, visualOptions, dialog, onOverview, props.menuTitle]);
  function focusOption(index: number) {
    if (!menu.current || !scroll.current) return;
    const scroller = scroll.current, option = menu.current.querySelectorAll<HTMLButtonElement>('[role=option]')[index];
    if (!option || document.activeElement === option) return;
    option.focus({ preventScroll: true });
    if (option.offsetTop < scroller.scrollTop) scroller.scrollTop = option.offsetTop;
    else if (option.offsetTop + option.offsetHeight > scroller.scrollTop + scroller.clientHeight) scroller.scrollTop = option.offsetTop + option.offsetHeight - scroller.clientHeight;
  }
  useLayoutEffect(() => {
    if (!open || blocked) return;
    if (onOverview) {
      if (!menu.current?.contains(document.activeElement))
        scroll.current?.querySelector<HTMLElement>('[data-initial-focus]')?.focus({ preventScroll: true });
      return;
    }
    if (dialog && menu.current?.contains(document.activeElement) && !scroll.current?.contains(document.activeElement)) return;
    const index = Math.min(focusIndex, options.length - 1);
    if (index !== focusIndex) setFocusIndex(index);
    focusOption(index);
  }, [open, blocked, focusIndex, options, dialog, onOverview]);

  function show(index?: number) {
    if (blocked || pending) return;
    props.onOpen?.();
    setChoosing(index !== undefined);
    setFocusIndex(index ?? selected);
    setOpen(true);
  }
  function toggle() {
    if (open) { setOpen(false); trigger.current?.focus({ preventScroll: true }); }
    else show();
  }
  function choose(option: Option, index: number) {
    if (blocked || pending) return;
    if (props.multiple) {
      setFocusIndex(index); focusOption(index);
      props.onChange(!option.value ? [] : props.value.includes(option.value) ? props.value.filter(value => value !== option.value) : [...props.value, option.value]);
    }
    else {
      props.onChange(option.value);
      if (option.keepOpen) { setFocusIndex(index); setChoosing(false); }
      else { setOpen(false); trigger.current?.focus({ preventScroll: true }); }
    }
  }
  function move(event: KeyboardEvent, index: number) {
    const grid = visualOptions && open && scroll.current;
    const columns = grid ? getComputedStyle(grid).gridTemplateColumns.split(' ').length : 1;
    const direction = grid && getComputedStyle(grid).direction === 'rtl' ? -1 : 1;
    const step = event.key === 'ArrowDown' ? columns : event.key === 'ArrowUp' ? -columns :
      grid && event.key === 'ArrowRight' ? direction : grid && event.key === 'ArrowLeft' ? -direction : 0;
    let next = step ? (index + step + options.length) % options.length :
      event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 : -1;
    // Vertical movement keeps its column even when the final row is incomplete.
    if (columns > 1 && Math.abs(step) === columns) {
      const column = index % columns;
      if (index + step < 0) next = column + Math.floor((options.length - 1 - column) / columns) * columns;
      if (index + step >= options.length) next = column;
    }
    if (next >= 0) {
      event.preventDefault();
      if (!open) show(next);
      else if (next === focusIndex) focusOption(next);
      else setFocusIndex(next);
    }
    else if (event.key === 'Escape' && open) {
      event.preventDefault();
      if (props.overview && choosing) setChoosing(false);
      else { setOpen(false); trigger.current?.focus({ preventScroll: true }); }
    }
  }
  // Focus before Safari dispatches blur and click.
  const triggerButton = <button ref={trigger} className="setting-trigger" type="button" data-value={props.multiple ? props.value.join(',') : value} disabled={blocked} aria-disabled={pending || undefined} aria-label={variant === 'heading' ? selectedText : `${label}: ${selectedText}`} aria-describedby={descriptions || undefined} aria-haspopup={dialog ? 'dialog' : 'listbox'} aria-expanded={open} aria-controls={`${id}-options`} onPointerDown={() => trigger.current?.focus({ preventScroll: true })} onMouseDown={event => event.preventDefault()} onClick={toggle} onKeyDown={event => move(event, selected)}>
      {variant === 'field' && <span className="setting-field-label" aria-hidden="true">{props.fieldIcon ?? label}</span>}
      <span>
        <bdi lang={options[selected]?.lang}>{selectedText}</bdi>
        {displayDetail && <small id={`${id}-detail`} className="setting-trigger-detail" dir="auto">{displayDetail}</small>}
      </span>
      {variant !== 'field' && <span className="setting-chevron" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" focusable="false"><path d="m6 9 6 6 6-6"/></svg></span>}
    </button>;
  return <div className={`setting${variant === 'field' ? ' setting-field' : ''}`} ref={root} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
    {variant !== 'heading' && <span className={variant !== 'setting' ? 'sr-only' : undefined}><span>{label}</span>{description && <small id={`${id}-description`} className="setting-description">{description}</small>}</span>}
    {variant === 'heading' ? <h1>{triggerButton}</h1> : triggerButton}
    {present && <div ref={menu} id={`${id}-options`} className="setting-menu" data-titled={!!props.menuTitle || undefined} data-visual={visualOptions || undefined} popover={props.floating ? 'manual' : undefined} data-open={open} inert={!open || blocked} aria-hidden={!open || blocked} role={dialog ? 'dialog' : 'listbox'} aria-label={label} aria-busy={pending || undefined} aria-multiselectable={!dialog && props.multiple || undefined}
      onKeyDown={event => { if (dialog && event.key === 'Escape' && !event.defaultPrevented) move(event, focusIndex); }}>
      {props.menuTitle && !overview && (props.overview ?
        <button type="button" className="setting-menu-title" aria-label={props.overview.back}
          onMouseDown={event => event.preventDefault()} onClick={() => setChoosing(false)}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m12 5-5 5 5 5"/></svg>{props.menuTitle}
        </button> : <div className="setting-menu-title">{props.menuTitle}</div>)}
      <div ref={scroll} className="setting-menu-scroll" role={dialog && !overview ? 'listbox' : undefined} aria-label={dialog && !overview ? label : undefined} aria-multiselectable={dialog && props.multiple || undefined} tabIndex={-1} onKeyDown={event => { if (event.target === event.currentTarget) move(event, focusIndex); }}>
        {/* Keep Safari focus in the menu until click. */}
        {overview ? overview.render(() => { setFocusIndex(selected); setChoosing(true); }) : options.map((option, index) => <button key={option.value} type="button" role="option" tabIndex={dialog && index === focusIndex ? 0 : -1} disabled={blocked} aria-disabled={pending || undefined} data-value={option.value} aria-selected={isSelected(option)} onMouseDown={event => event.preventDefault()} onClick={() => choose(option, index)} onKeyDown={event => move(event, index)}><span className="setting-check" aria-hidden="true">{isSelected(option) && <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m3 8 3 3 7-8"/></svg>}</span>{option.palette && <span aria-hidden="true" className="palette-swatches" data-palette={option.palette}/>}{option.preview}<bdi lang={option.lang}>{option.label}</bdi>{option.detail && <small className="setting-option-detail">{option.detail}</small>}</button>)}
      </div>
      {footer}
    </div>}
  </div>;
}


type PreferenceProps = Omit<Extract<Props, { multiple?: false }>, 'onChange' | 'triggerRef'> & {
  onSave: (value: string) => Promise<void>;
  saveError: string;
  retry: string;
};

export function PreferencePicker({ onSave, saveError, retry, ...props }: PreferenceProps) {
  const trigger = useRef<HTMLButtonElement>(null), revision = useRef(0);
  const [failure, setFailure] = useState<{ value: string; retrying: boolean }>();
  async function persist(value: string, retryButton?: HTMLButtonElement) {
    const request = ++revision.current;
    setFailure(retryButton ? { value, retrying: true } : undefined);
    try {
      await onSave(value);
      if (request !== revision.current) return;
      if (retryButton && document.activeElement === retryButton) trigger.current?.focus({ preventScroll: true });
      setFailure(undefined);
    } catch {
      if (request === revision.current) setFailure({ value, retrying: false });
    }
  }
  return <>
    <SettingsPicker {...props} triggerRef={trigger} onChange={value => void persist(value)}/>
    {failure && <p className="preference-save-error error" role="alert">
      <bdi>{props.options.find(option => option.value === failure.value)?.label}</bdi> · {saveError}{' '}
      <button className="button" type="button" aria-busy={failure.retrying} aria-disabled={failure.retrying} onClick={event => { if (!failure.retrying) void persist(failure.value, event.currentTarget); }}>{retry}</button>
    </p>}
  </>;
}
