import { isImeKey } from '../ime';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { Editor } from '@docx-editor.dev/core';
import { dismissOnScroll, fitPickerPopover } from '../SettingsPicker';
import { textEntry } from '../cardInteraction';
import { WritingIcon } from './WritingIcon';
import { detectCommonFonts } from './commonFonts';
import { chineseSizes, wordSizePoints } from '../../shared/wordSizes';

type Choice = { value: string; label: string; detail?: string; aliases?: string[] };
type LocalFace = { family: string; fullName: string; postscriptName: string };

async function localFonts(): Promise<Choice[]> {
  const host = window as Window & { queryLocalFonts?: () => Promise<LocalFace[]> };
  if (!host.queryLocalFonts) return [];
  const families = new Map<string, Choice>();
  for (const face of await host.queryLocalFonts()) {
    const family = face.family.trim();
    if (!family || family.startsWith('.')) continue;
    const key = family.toLowerCase();
    const item = families.get(key) ?? { label: family, value: family, aliases: [] as string[] };
    item.aliases?.push(face.fullName, face.postscriptName);
    families.set(key, item);
  }
  const order = new Intl.Collator(document.documentElement.lang || undefined, { numeric: true, sensitivity: 'base' });
  return [...families.values()].sort((a, b) => order.compare(a.label, b.label));
}

const normalize = (text: string) => text.normalize('NFKC').toLowerCase().replace('號', '号');
// Allow numeric equivalents of named sizes.
const points = [...new Set([...chineseSizes.map(([, pt]) => pt), 6, 7, 8, 8.5, 9.5, 10, 11, 11.5, 13, 20, 28, 48, 72])].sort((a, b) => a - b);
function sizeChoices(): Choice[] {
  const lang = document.documentElement.lang;
  const named = lang.startsWith('zh') ? chineseSizes.map(([name, pt]) => ({
    label: lang.startsWith('zh-Hant') ? name.replace('号', '號') : name, value: String(pt), detail: pt + ' pt',
  })) : [];
  return [...named, ...points.map(pt => ({ label: String(pt), value: String(pt) }))];
}

export function WritingCombo({ editor = null, label, value, options = [], apply, icon, kind = 'font', disabled, unavailable, custom, onCancel }: {
  icon?: 'leftIndent' | 'rightIndent' | 'firstIndent' | 'lineSpacing';
  unavailable?: string; custom?: string; editor?: Editor | null; label: string; value: string; options?: readonly string[];
  apply: (value: string) => boolean; kind?: 'font' | 'size' | 'number' | 'folder'; disabled?: boolean; onCancel?: () => void;
}) {
  const folder = kind === 'folder';
  const typography = kind === 'font' || kind === 'size';
  const hasChoices = !folder || options.length > 0;
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const selection = useRef<ReturnType<Editor['retainSelection']>>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string>();
  const [active, setActive] = useState(-1);
  const [invalid, setInvalid] = useState(false);
  const [fonts, setFonts] = useState<Choice[]>();
  const fontLanguage = fonts?.length === 0 ? document.documentElement.lang : undefined;
  const [suggestions, setSuggestions] = useState<Choice[]>();
  useEffect(() => {
    if (fontLanguage === undefined) return;
    const controller = new AbortController();
    void detectCommonFonts(fontLanguage, controller.signal).then(found => {
      if (!controller.signal.aborted) setSuggestions(found);
    });
    return () => controller.abort();
  }, [fontLanguage]);
  const pending = useRef(false);
  function show() {
    setOpen(hasChoices);
    if (kind !== 'font' || open || pending.current) return;
    // Request font access only on user input.
    pending.current = true;
    void localFonts().then(setFonts, () => setFonts([])).finally(() => { pending.current = false; });
  }
  const fallback = kind === 'font' && open && !fonts?.length;
  const detecting = fallback && !suggestions;
  const families = new Map((fonts ?? []).map(font => [normalize(font.value), font]));
  if (kind === 'font' && open) {
    for (const family of [...editor?.getDocumentFonts() ?? [], value]) {
      if (family && !families.has(normalize(family))) families.set(normalize(family), { label: family, value: family });
    }
    for (const font of fallback ? suggestions ?? [] : []) {
      // Keep the document's spelling when it uses a localized family name.
      const names = [font.value, ...font.aliases ?? []];
      const existing = names.map(name => families.get(normalize(name))).find(Boolean);
      if (existing) {
        existing.aliases = names;
        if (font.detail) existing.detail = existing.value === font.detail ? font.value : font.detail;
      } else families.set(normalize(font.value), font);
    }
  }
  const all = kind === 'size' ? sizeChoices() : kind === 'font' ? [...families.values()]
    : options.map<Choice>(n => ({ label: n, value: n }));
  const current = all.find(item => item.value === value);
  const committed = (kind === 'size' ? current?.label : undefined) ?? value;
  const raw = kind === 'size' ? draft?.normalize('NFKC').trim().replace(/(pt|磅|點|点)$/i, '').trim() : draft?.trim();
  const query = normalize(raw ?? '');
  const items = query ? all.filter(item => [item.label, item.detail, item.value, ...item.aliases ?? []].some(
    text => text && normalize(text).includes(query))) : all;
  const typed = raw && (kind === 'font' ? !fonts?.length || !items.length : /^-?\d+(?:[.,]\d+)?$/.test(raw));
  if (kind !== 'font' && raw && typed && !items.length) items.push({ label: raw, value: raw });
  // Accept named sizes even when the menu displays only point values.
  if (kind === 'size' && raw && !items.length && /^\p{Script=Han}/u.test(raw)) {
    const size = wordSizePoints(raw);
    if (typeof size === 'number') items.push({ label: raw, value: String(size), detail: size + ' pt' });
  }
  const exact = items.find(item => normalize(item.value) === query || normalize(item.label) === query)
    ?? (query ? items.find(item => item.aliases?.some(alias => normalize(alias) === query)) : undefined);

  const visible = open && (!folder || items.length > 0);
  useEffect(() => () => {
    if (selection.current) editor?.releaseSelection(selection.current);
    selection.current = null;
  }, [editor]);

  useLayoutEffect(() => {
    const field = input.current, popup = list.current;
    if (!field || !popup || !visible) return;
    popup.showPopover();
    const visual = window.visualViewport;
    const position = () => fitPickerPopover(popup, field, !folder);
    const observer = new ResizeObserver(position);
    observer.observe(popup);
    observer.observe(field);
    position();
    const dismiss = () => {
      if (document.activeElement === field) field.blur();
      else setOpen(false);
    };
    const outside = (event: PointerEvent) => {
      if (!field.parentElement?.contains(event.target as Node)) dismiss();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isImeKey(event) && document.activeElement !== field) {
        event.preventDefault();
        event.stopPropagation();
        dismiss();
      }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape, true);
    const stop = dismissOnScroll(popup, dismiss, { onViewportScroll: position });
    window.addEventListener('resize', position);
    visual?.addEventListener('resize', position);
    return () => {
      observer.disconnect();
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape, true);
      stop();
      window.removeEventListener('resize', position);
      visual?.removeEventListener('resize', position);
      popup.hidePopover();
    };
  }, [visible, folder]);

  const selected = current ? items.indexOf(current) : -1;
  useLayoutEffect(() => {
    if (!open || !list.current) return;
    const index = active >= 0 ? active : draft ? 0 : selected;
    const scroller = list.current.querySelector<HTMLElement>('.setting-menu-scroll');
    if (!scroller) return;
    const option = scroller.querySelector<HTMLElement>('[data-index="' + index + '"]');
    if (!option) scroller.scrollTop = 0;
    else if (!draft && active < 0) scroller.scrollTop = option.offsetTop + (option.offsetHeight - scroller.clientHeight) / 2;
    else if (option.offsetTop < scroller.scrollTop) scroller.scrollTop = option.offsetTop;
    else if (option.offsetTop + option.offsetHeight > scroller.scrollTop + scroller.clientHeight)
      scroller.scrollTop = option.offsetTop + option.offsetHeight - scroller.clientHeight;
  }, [open, active, draft, selected]);

  function commit(next: string) {
    const typing = document.activeElement === input.current;
    const keepToolbarFocus = editor && document.documentElement.hasAttribute('data-touch-input');
    // Word can steal focus while repainting the selection.
    if (keepToolbarFocus && !typing) trigger.current?.focus({ preventScroll: true });
    if (!apply(next)) { setInvalid(true); return; }
    setDraft(undefined);
    setOpen(false);
    if (typing) {
      if (keepToolbarFocus) trigger.current?.focus({ preventScroll: true });
      else { input.current?.blur(); editor?.focus(); }
    }
  }

  return <div className={folder ? 'writing-folder-field' : 'writing-word-setting'} title={icon ? label : undefined}>
    <div className="writing-combo">
      {icon && <WritingIcon name={icon}/>}
      <input ref={input} autoComplete="off" autoCorrect="off"
        autoCapitalize="none" spellCheck={false} role="combobox" aria-label={label}
        aria-controls={visible ? id : undefined} aria-expanded={visible} aria-autocomplete="list"
        aria-activedescendant={visible && items[active] ? id + '-' + active : undefined}
        name={folder ? 'folder' : undefined} autoFocus={folder && !document.documentElement.hasAttribute('data-touch-input')}
        dir={folder ? 'auto' : undefined} maxLength={folder ? 200 : undefined}
        className={folder ? undefined : kind === 'font' ? 'writing-word-font' : 'writing-word-number'} data-kind={kind}
        value={draft ?? committed} data-committed={!folder && draft !== undefined ? committed : undefined}
        inputMode={kind === 'number' ? 'decimal' : 'text'} placeholder={editor || kind === 'number' ? '—' : label.replace(/\s*[(（].*$/, '')}
        disabled={disabled} aria-invalid={invalid || undefined}
        onFocus={event => {
          setInvalid(false);
          selection.current = editor?.retainSelection() ?? null;
          if (!typography || !document.documentElement.hasAttribute('data-touch-input')) event.currentTarget.select();
        }}
        onContextMenu={typography ? event => {
          event.preventDefault();
          const field = event.currentTarget, caret = field.selectionEnd;
          field.setSelectionRange(caret, caret);
        } : undefined}
        onClick={show}
        onChange={event => { if (folder) apply(event.currentTarget.value); setDraft(event.currentTarget.value); setInvalid(false); setActive(-1); show(); }}
        onBlur={() => {
          setOpen(false); setDraft(undefined); setActive(-1); setInvalid(false);
          if (selection.current) editor?.releaseSelection(selection.current);
          selection.current = null;
        }}
        onKeyDown={event => {
          if (isImeKey(event.nativeEvent)) return;
          const key = event.key;
          if (folder && key === 'Escape') { event.preventDefault(); onCancel?.(); return; }
          if (folder && (key === 'Tab' || (key === 'Enter' && !items[active]))) return;
          if (key === 'Tab') {
            if (raw && !invalid) {
              const match = items[active] ?? exact;
              if ((match || typed) && !apply(match?.value ?? raw)) { event.preventDefault(); setInvalid(true); }
            }
            return;
          }
          if (open && (key === 'Home' || key === 'End') && draft === undefined) {
            event.preventDefault(); setActive(key === 'Home' ? 0 : items.length - 1); return;
          }
          if (!['ArrowUp', 'ArrowDown', 'Enter', 'Escape'].includes(key)) return;
          event.preventDefault();
          event.stopPropagation();
          if (key === 'Escape') {
            if (typography && matchMedia('(pointer: coarse)').matches) trigger.current?.focus({ preventScroll: true });
            else if (open) { setOpen(false); setDraft(undefined); setActive(-1); setInvalid(false); }
            else { event.currentTarget.blur(); editor?.focus(); }
            return;
          }
          if (key === 'Enter') {
            if (!open && !draft) { show(); return; }
            const choice = items[active] ?? exact;
            const next = choice?.value ?? (!query ? value : typed ? raw : kind === 'font' && items.length === 1 ? items[0].value : undefined);
            if (next) commit(next);
            else setInvalid(true);
            return;
          }
          if (!open) { show(); return; }
          const from = active >= 0 ? active : draft ? -1 : selected;
          setActive(!items.length ? -1 : key === 'ArrowDown' ? (from + 1) % items.length : from <= 0 ? items.length - 1 : from - 1);
        }}/>
      {hasChoices && <button ref={trigger} type="button" tabIndex={-1} disabled={disabled} aria-label={label} aria-haspopup="listbox" aria-expanded={visible}
        className="writing-combo-trigger" aria-controls={visible ? id : undefined}
        onMouseDown={event => event.preventDefault()} onClick={event => {
          const coarse = matchMedia('(pointer: coarse)').matches;
          if (typography && coarse && textEntry(document.activeElement)) event.currentTarget.focus({ preventScroll: true });
          if (!typography && !coarse) {
            input.current?.focus({ preventScroll: true });
            input.current?.select();
          }
          setDraft(undefined); setInvalid(false); setActive(-1); if (open) setOpen(false); else show();
        }}><WritingIcon name="chevron"/></button>}
      {visible && <div className={'setting-menu writing-choices writing-choices-' + kind} popover="manual" ref={list}
        onMouseDown={event => event.preventDefault()}>
        {custom && <button type="button" className="writing-choices-custom"
          onClick={() => input.current?.focus({ preventScroll: true })}><WritingIcon name="rename"/><bdi>{custom}</bdi></button>}
        <div className="setting-menu-scroll" id={id} role="listbox" aria-label={label} aria-busy={detecting || undefined}>
        {fallback && <div className="writing-font-notice" role="status">{detecting ? '…' : unavailable}</div>}
        {kind === 'size' && invalid && <div className="writing-font-notice" role="alert">1–1638 pt · 0.5 pt</div>}
        {!items.length && !fallback && !invalid && <div role="option" aria-disabled="true">{kind === 'size' ? '1–1638 pt · 0.5 pt' : '—'}</div>}
        {items.map((item, index) => <div key={index} data-index={index} id={id + '-' + index} role="option"
          aria-selected={selected === index} data-active={active === index || undefined}
          onClick={() => commit(item.value)}>
          <span className="setting-check" aria-hidden="true">{index === selected && <WritingIcon name="check"/>}</span>
          <bdi dir="auto" style={kind === 'font' ? { fontFamily: JSON.stringify(item.value) } : undefined}>{item.label}</bdi>
          {item.detail && <small>{item.detail}</small>}
        </div>)}
        </div>
      </div>}
    </div>
  </div>;
}
