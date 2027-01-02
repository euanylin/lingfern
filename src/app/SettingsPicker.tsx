import { isImeKey, preventRepeatedEnter } from './ime';
import { useEffect, useLayoutEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { followMotionPreference } from './motion';
import { useExitPresence } from './DisclosurePanel';
import { dismissOnScroll } from './dismissOnScroll';

export { dismissOnScroll };

type Viewport = { left: number; top: number; width: number; height: number };
const menuMargin = 8;

// Menus, pickers and the keyboard share the visible bounds for either preview position.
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
  // An undocked preview can move up to make room for a newly opened picker.
  const revealBy = stacked && bottom - top >= preview.height + menuMargin + minSpace
    ? Math.max(0, Math.ceil(preview.bottom + minSpace - bottom)) : 0;
  if (stacked && bottom - preview.bottom >= minSpace) top = Math.max(top, preview.bottom);
  if (bottom - top >= 80) height = bottom - top;
  else top = viewport.top;
  if (!stacked && tools && !head?.contains(trigger)) {
    const start = Math.max(left, tools.left - 8), end = Math.min(left + width, tools.right + 8);
    if (end - start >= 160) { left = start; width = end - start; }
  }
  return { left, top, width, height, revealBy };
}

export function pickerMenuPosition(anchor: { left: number; top: number; right: number; height: number }, popup: { width: number; height: number }, viewport: Viewport, align: 'left' | 'right' = 'right') {
  const left = Math.max(viewport.left + menuMargin, Math.min(align === 'left' ? anchor.left : anchor.right - popup.width, viewport.left + viewport.width - popup.width - menuMargin));
  const below = anchor.top + anchor.height + 4;
  const preferredTop = below + popup.height <= viewport.top + viewport.height - menuMargin ? below : anchor.top - popup.height - 4;
  const top = Math.max(viewport.top + menuMargin, Math.min(preferredTop, viewport.top + viewport.height - popup.height - menuMargin));
  return { left, top };
}

export function fitPickerPopover(popup: HTMLElement, trigger: HTMLElement, preferBelow = false) {
  const visual = window.visualViewport;
  const viewport = { left: visual?.offsetLeft ?? 0, top: visual?.offsetTop ?? 0,
    width: visual?.width ?? innerWidth, height: visual?.height ?? innerHeight };
  const writing = trigger.closest('main.writing-workspace[data-writing-keyboard]');
  if (writing) viewport.height = Math.min(viewport.height, writing.getBoundingClientRect().height);
  const anchor = trigger.getBoundingClientRect();
  const below = viewport.top + viewport.height - anchor.bottom;
  // Keep choice lists below the trigger while there is still room to browse.
  const available = preferBelow && below >= 100 ? below : Math.max(anchor.top - viewport.top, below);
  popup.style.maxHeight = Math.max(0, Math.min(viewport.height - 16, available - 12)) + 'px';
  popup.style.maxWidth = Math.max(0, viewport.width - 16) + 'px';
  const pos = pickerMenuPosition(anchor, popup.getBoundingClientRect(), viewport, getComputedStyle(trigger).direction === 'rtl' ? 'right' : 'left');
  popup.style.left = pos.left + 'px';
  popup.style.top = pos.top + 'px';
}

type Option = { value: string; label: string; group?: string; actions?: ReactNode; detail?: string; preview?: ReactNode; lang?: string; palette?: string; keepOpen?: boolean };

// Headers are outside the options so keyboard navigation still indexes only choices.
function optionGroups(options:Option[], render:(option:Option,index:number)=>ReactNode) {
  if (!options.some(item=>item.group)) return options.map(render);
  const result:ReactNode[] = [];
  for (let start=0; start<options.length;) {
    const group = options[start].group;
    let end = start+1;
    while (end<options.length && options[end].group===group) end++;
    const rows = options.slice(start,end).map((option,i)=>render(option,start+i));
    result.push(group ? <div role="group" key={options[start].value} aria-label={group}>
      <div className="setting-group-label" aria-hidden="true">{group}</div>{rows}
    </div> : rows);
    start=end;
  }
  return result;
}
type Props = { menuAlign?: 'start' | 'end' | 'row-start'; onOpen?: () => void; floating?: boolean; display?: string; displayDetail?: string; triggerRef?: RefObject<HTMLButtonElement | null>; label: string; options: Option[]; disabled?: boolean; pending?: boolean; variant?: 'setting' | 'field' | 'heading' | 'button'; fieldIcon?: ReactNode; description?: string; footer?: ReactNode;
  buttonChevron?: boolean;
  menuTitle?: string; overview?: { back: string; render: (showChoices: () => void) => ReactNode };
} & ({ multiple?: false; value: string; onChange: (value: string) => void } | { multiple: true; value: string[]; onChange: (value: string[]) => void });

export function SettingsPicker(props: Props) {
  const { label, value, options, disabled = false, pending, variant = 'setting', menuAlign = variant === 'field' ? 'start' : 'end', description, footer } = props;
  // Rows with interactive siblings use a dialog of ordinary buttons. A listbox
  // cannot contain focusable controls inside its options.
  const managed = options.some(option=>option.actions != null);
  const dialog = managed || footer !== undefined || !!props.overview || options.some(option => option.keepOpen);
  const [choosing, setChoosing] = useState(false);
  // Keep the list mounted during model saves so live updates preserve its animation.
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
  const previousPage = useRef<'overview' | 'list' | null>(null);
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
    const update = (centerSelected = false) => {
      if (!trigger.current || !root.current) return;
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
        // Revealing an option must not scroll the page and dismiss its menu.
        const root = getComputedStyle(document.documentElement);
        const top = Math.max(viewport.top, header?.bottom ?? 0, (parseFloat(root.scrollPaddingTop) || 0) - menuMargin);
        const bottom = Math.min(viewport.top + viewport.height, nav?.height ? nav.top : Infinity,
          innerHeight - (parseFloat(root.scrollPaddingBottom) || 0) + menuMargin);
        viewport = { ...viewport, top, height: Math.max(0, bottom - top) };
      }
      const width = Math.max(0, viewport.width - 16), height = Math.max(0, viewport.height - 16);
      const anchor = (menuAlign === 'row-start' ? root.current : trigger.current).getBoundingClientRect();
      const spaceBesideTrigger = Math.max(anchor.top - viewport.top, viewport.top + viewport.height - anchor.bottom) - 12;
      popup.style.minWidth = `${Math.min(160, width)}px`;
      popup.style.maxWidth = `${Math.min(visualOptions ? 456 : 320, width)}px`;
      // Floating editor menus can use the space beside the trigger without clipping the last choice.
      const limit = props.floating ? height : Math.min(340, height);
      const room = visualOptions || props.menuTitle || (editor && (dialog || variant === 'field')) ? Math.max(Math.min(294, height), spaceBesideTrigger)
        : props.floating && popup.closest('.writing-page') ? Math.max(56, spaceBesideTrigger)
        : Math.min(viewport.height * .7, Math.max(editor || variant === 'button' ? 148 : 56, spaceBesideTrigger));
      popup.style.maxHeight = Math.min(limit, room) + 'px';
      if (centerSelected) {
        const option = scroller.querySelectorAll<HTMLButtonElement>('.setting-choice')[selected];
        if (option) scroller.scrollTop = Math.max(0, option.offsetTop + (option.offsetHeight - scroller.clientHeight) / 2);
      }
      const rtl = getComputedStyle(trigger.current).direction === 'rtl';
      // Anchor to the edge displaying the value, including in right-to-left layouts.
      const alignLeft = menuAlign === 'end' ? rtl : !rtl;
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
    const previous = previousPage.current;
    const page = open ? (onOverview ? 'overview' : 'list') : null;
    update(page === 'list' && previous !== 'list' && !props.multiple);
    previousPage.current = page;
    // Preserve the slide across option updates. Quick returns resume from the shared pane's
    // current position.
    if (props.menuTitle && page !== previous) {
      const slide = page && previous && document.documentElement.hasAttribute('data-pointer-input')
        && !matchMedia('(prefers-reduced-motion: reduce)').matches;
      const rtl = getComputedStyle(popup).direction === 'rtl';
      // Sample the whole page before cancelling any part of a reversed slide.
      const layers = Array.from(popup.children, child => {
        const running = child.getAnimations().find(animation => animation.id === 'picker-page');
        const style = running && getComputedStyle(child);
        return { child, running, opacity: style?.opacity ?? .55,
          transform: style?.transform ?? `translateX(${rtl === onOverview ? 10 : -10}px)` };
      });
      for (const { child, running, opacity, transform } of layers) {
        running?.cancel();
        if (slide) followMotionPreference(child.animate([{ opacity, transform }, { opacity: 1, transform: 'none' }],
          { id: 'picker-page', duration: 180, easing: 'cubic-bezier(.23,1,.32,1)' }));
      }
    }
    const visual = window.visualViewport;
    const reposition = () => update();
    // Inline actions can change the menu size without resizing the viewport.
    const observer = managed ? new ResizeObserver(reposition) : undefined;
    observer?.observe(popup);
    // A top-layer menu stays fixed while its trigger moves with an entering panel.
    const realign = (event: AnimationEvent) => {
      if (event.target instanceof Element && event.target.contains(trigger.current)) update();
    };
    if (props.floating) {
      document.addEventListener('animationend', realign);
      document.addEventListener('animationcancel', realign);
    }
    window.addEventListener('resize', reposition);
    visual?.addEventListener('resize', reposition);
    const stopRepositioning = () => {
      observer?.disconnect();
      document.removeEventListener('animationend', realign);
      document.removeEventListener('animationcancel', realign);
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
  }, [open, present, selected, options, props.multiple, variant, props.floating, menuAlign, visualOptions, dialog, managed, onOverview, props.menuTitle]);
  function focusOption(index: number) {
    if (!menu.current || !scroll.current) return;
    const scroller = scroll.current, option = menu.current.querySelectorAll<HTMLButtonElement>('.setting-choice')[index];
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
    if (dialog && menu.current?.contains(document.activeElement) && (managed || !scroll.current?.contains(document.activeElement))) return;
    const index = Math.min(focusIndex, options.length - 1);
    if (index !== focusIndex) setFocusIndex(index);
    focusOption(index);
  }, [open, blocked, focusIndex, options, dialog, onOverview, managed]);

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
    if (isImeKey(event.nativeEvent)) return;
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
      else if (managed || next === focusIndex) focusOption(next);
      else setFocusIndex(next);
    }
    else if (event.key === 'Escape' && open) {
      event.preventDefault();
      if (props.overview && choosing) setChoosing(false);
      else { setOpen(false); trigger.current?.focus({ preventScroll: true }); }
    }
  }
  // Focus before Safari dispatches blur and click.
  const triggerButton = <button ref={trigger} className={variant === 'button' ? 'button' : 'setting-trigger'} type="button" data-value={props.multiple ? props.value.join(',') : value} disabled={blocked} aria-disabled={pending || undefined} aria-label={variant === 'heading' || selectedText === label ? selectedText : `${label}: ${selectedText}`} aria-describedby={descriptions || undefined} aria-haspopup={dialog ? 'dialog' : 'listbox'} aria-expanded={open} aria-controls={present ? `${id}-options` : undefined} onPointerDown={() => trigger.current?.focus({ preventScroll: true })} onMouseDown={event => event.preventDefault()} onClick={toggle} onKeyDown={event => move(event, selected)}>
      {variant === 'button' && <span>{label}</span>}
      {variant === 'field' && <span className="setting-field-label" aria-hidden="true">{props.fieldIcon ?? label}</span>}
      <span>
        <bdi lang={options[selected]?.lang}>{selectedText}</bdi>
        {displayDetail && <small id={`${id}-detail`} className="setting-trigger-detail" dir="auto">{displayDetail}</small>}
      </span>
      {(variant === 'setting' || variant === 'heading' || props.buttonChevron) && <span className="setting-chevron" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" focusable="false"><path d="m6 9 6 6 6-6"/></svg></span>}
    </button>;
  return <div className={`setting${variant === 'field' ? ' setting-field' : ''}`} ref={root} onKeyDownCapture={preventRepeatedEnter} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
    {(variant === 'setting' || variant === 'field') && <span className={variant !== 'setting' ? 'sr-only' : undefined}><span>{label}</span>{description && <small id={`${id}-description`} className="setting-description">{description}</small>}</span>}
    {variant === 'heading' ? <h1>{triggerButton}</h1> : triggerButton}
    {present && <div ref={menu} id={`${id}-options`} className="setting-menu" data-titled={!!props.menuTitle || undefined} data-visual={visualOptions || undefined} popover={props.floating ? 'manual' : undefined} data-open={open} inert={!open || blocked} aria-hidden={!open || blocked} role={dialog ? 'dialog' : 'listbox'} aria-label={label} aria-busy={pending || undefined} aria-multiselectable={!dialog && props.multiple || undefined}
      onKeyDown={event => { if (dialog && event.key === 'Escape' && !event.defaultPrevented) move(event, focusIndex); }}>
      {props.menuTitle && !overview && (props.overview ?
        <button type="button" className="setting-menu-title" aria-label={props.overview.back}
          onMouseDown={event => event.preventDefault()} onClick={() => setChoosing(false)}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m12 5-5 5 5 5"/></svg>{props.menuTitle}
        </button> : <div className="setting-menu-title">{props.menuTitle}</div>)}
      <div ref={scroll} className="setting-menu-scroll" role={dialog && !overview && !managed ? 'listbox' : undefined} aria-label={dialog && !overview ? label : undefined} aria-multiselectable={dialog && props.multiple || undefined} tabIndex={-1} onKeyDown={event => { if (event.target === event.currentTarget) move(event, focusIndex); }}>
        {/* Keep Safari focus in the menu until click. */}
        {overview ? overview.render(() => { setFocusIndex(selected); setChoosing(true); }) : optionGroups(options,(option, index) => {
          const choice = <button key={option.value} type="button" className="setting-choice" data-value={option.value}
            role={managed ? undefined : 'option'} aria-pressed={managed ? isSelected(option) : undefined}
            aria-selected={managed ? undefined : isSelected(option)} tabIndex={managed || dialog && index === focusIndex ? 0 : -1}
            disabled={blocked} aria-disabled={pending || undefined} onMouseDown={event => event.preventDefault()}
            onClick={() => choose(option, index)} onKeyDown={event => move(event, index)}>
            <span className="setting-check" aria-hidden="true">{isSelected(option) && <svg className="setting-check-mark" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m3 8 3 3 7-8"/></svg>}</span>
            {option.palette && <span aria-hidden="true" className="palette-swatches" data-palette={option.palette}/>}
            {option.preview}<bdi lang={option.lang}>{option.label}</bdi>
            {option.detail && <small className="setting-option-detail">{option.detail}</small>}
          </button>;
          return option.actions ? <div className="setting-choice-row" key={option.value}>{choice}{option.actions}</div> : choice;
        })}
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
