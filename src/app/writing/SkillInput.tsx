import { useId, useLayoutEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import type { WritingCopy } from './copy';
import type { WritingExtension } from './extensionStore';
import { WritingIcon } from './WritingIcon';
import { useExitPresence } from '../DisclosurePanel';

type Searchable = { label:string; name:string; aliases?:readonly string[] };
type SkillGroup = Searchable & { skills: (Searchable & { id:string; installed:boolean })[] };
type Choice = Searchable & { ids:string[]; pack?:boolean; source?:string };

export function useComposerHeight(input: RefObject<HTMLTextAreaElement | null>, prompt: string, visible: boolean) {
  useLayoutEffect(() => {
    const box = input.current;
    const panel = box?.closest('.writing-chat');
    if (!box || !panel || !visible || CSS.supports('field-sizing','content')) return;
    const fit = () => {
      box.style.height = 'auto';
      box.style.height = Math.min(box.scrollHeight, Math.max(42, Math.min(panel.clientHeight * .32, 240))) + 'px';
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(panel);
    return () => observer.disconnect();
  }, [input, prompt, visible]);
}

export function SkillInput({ t, placeholder = t.message, groups, input, prompt, setPrompt, items, active, setActive, preview, running, send, addFiles, readingFiles, allowEmpty = false, modelPicker, submitButton, readOnly }: {
  t: WritingCopy; placeholder?: string; groups: SkillGroup[]; input: RefObject<HTMLTextAreaElement | null>; prompt: string; setPrompt: (value: string) => void;
  items: WritingExtension[]; active: string[]; setActive: (ids: string[]) => void; preview: string[];
  readingFiles?: boolean; allowEmpty?: boolean; modelPicker: ReactNode; submitButton: ReactNode;
  running: boolean; readOnly?: boolean; send: () => void; addFiles?: (files: File[]) => void;
}) {
  const id = useId();
  const [picking, setPicking] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const present = useExitPresence(picking, list);
  const previous = useRef<Choice[]>([]);
  const [cursor, setCursor] = useState<number>();
  const [highlight, setHighlight] = useState(0);
  const caret = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (caret.current === null) return;
    input.current?.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  }, [input, prompt]);
  const selected = useRef<HTMLButtonElement>(null);
  const [composing, setComposing] = useState(false);
  const custom = items.filter(item => item.enabled && (item.kind === 'skill' || item.kind === 'rule'));
  const singles: Choice[] = [];
  const packs: Choice[] = [];
  for (const group of groups) {
    const ids = [];
    for (const item of group.skills) {
      if (!item.installed) continue;
      singles.push({ label: item.label, aliases:item.aliases, source: group.label, name: item.name, ids: [item.id] });
      ids.push(item.id);
    }
    if (ids.length) packs.push({ label: group.label, aliases:group.aliases, name: group.name, ids, pack: true });
  }
  const imported = new Map<string, Choice>();
  for (const item of custom) {
    singles.push({ label: item.name, name: item.name, source: item.pack?.name, ids: [item.id] });
    if (!item.pack || item.kind !== 'skill') continue;
    const { id, name } = item.pack;
    if (!imported.has(id)) imported.set(id, { label: name, name, ids: [], pack: true });
    imported.get(id)!.ids.push(item.id);
  }
  packs.push(...[...imported.values()].filter(pack => pack.ids.length > 1));
  const chosen = packs.filter(pack => pack.ids.length > 1 && pack.ids.every(key => active.includes(key)));
  const grouped = new Set(chosen.flatMap(pack => pack.ids));
  chosen.push(...singles.filter(item => active.includes(item.ids[0]) && !grouped.has(item.ids[0])));

  // Recognise a command only at a word boundary, never inside a URL or email address.
  const token = !composing && cursor !== undefined && prompt.slice(0, cursor).match(/(?:^|\s)([/@])([^\s/@]*)$/u);
  const query = token ? token[2].toLowerCase() : '';
  const available = [...packs, ...singles].filter(item => item.ids.some(key => !active.includes(key)));
  const options = picking ? available : token ? available.filter(item =>
    !!item.pack === (token[1] === '@') && [item.label,item.name,...item.aliases ?? []].some(value=>value.toLowerCase().includes(query))) : [];
  const current = highlight < options.length ? highlight : 0;
  const show = options.length > 0;
  // Keep the outgoing pointer menu intact when choosing a skill removes
  // that row from the available choices. Typed completions stay immediate.
  useLayoutEffect(() => {
    if (picking || !present) previous.current = picking ? options : [];
  }, [options, picking, present]);
  useLayoutEffect(() => {
    const menu = selected.current?.parentElement;
    const composer = menu?.closest('.writing-chat-compose');
    const thread = composer?.closest('.writing-page .writing-chat')?.querySelector('.writing-chat-thread');
    if (!show || !menu || !composer || !thread) return;
    const fit = () => {
      const room = composer.getBoundingClientRect().top - thread.getBoundingClientRect().top;
      menu.style.maxHeight = getComputedStyle(menu).position === 'absolute' ? Math.max(56, room - 12) + 'px' : '';
    };
    const resize = new ResizeObserver(fit);
    resize.observe(thread);
    resize.observe(composer);
    fit();
    return () => resize.disconnect();
  }, [show]);
  useLayoutEffect(() => {
    const option = selected.current, menu = option?.parentElement;
    if (!show || !option || !menu) return;
    const end = option.offsetTop + option.offsetHeight;
    if (option.offsetTop < menu.scrollTop) menu.scrollTop = option.offsetTop;
    else if (end > menu.scrollTop + menu.clientHeight) menu.scrollTop = end - menu.clientHeight;
  }, [current, prompt, show]);

  function update(box: HTMLTextAreaElement) {
    setCursor(box.selectionStart === box.selectionEnd ? box.selectionStart : undefined);
    setHighlight(0);
  }

  function choose(option: Choice) {
    setActive([...new Set([...active, ...option.ids])]);
    setPicking(false);
    if (!picking || !document.documentElement.hasAttribute('data-touch-input')) input.current?.focus({ preventScroll: true });
    if (picking || !token || cursor === undefined) return;
    let start = cursor - token[2].length - 1;
    if (start && prompt[start - 1] === ' ' && (cursor === prompt.length || prompt[cursor] === ' ')) start--;
    setPrompt(prompt.slice(0, start) + prompt.slice(cursor));
    setCursor(undefined);
    caret.current = start;
  }

  function navigate(event: KeyboardEvent) {
    if (show && !event.shiftKey && ['ArrowDown', 'ArrowUp', 'Enter', 'Tab', 'Escape'].includes(event.key)) {
      event.preventDefault(); event.stopPropagation();
      if (event.key === 'Escape') { setCursor(undefined); setPicking(false); }
      else if (event.key === 'Enter' || event.key === 'Tab') choose(options[current]);
      else setHighlight((current + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length);
      return true;
    }
    return false;
  }
  function blur(event: FocusEvent) {
    if (!event.relatedTarget?.closest('.writing-skill-menu')) { setPicking(false); setCursor(undefined); }
  }

  return <>
    {chosen.length > 0 ? <div className="writing-selected-skills" aria-label={t.extensions} role="group">
      {chosen.map(item => <button key={item.ids[0]} className="button writing-chat-skills" type="button" title={[item.label, item.source].filter(Boolean).join(' · ')}
        aria-label={t.remove + ' · ' + item.label} onMouseDown={event => event.preventDefault()} onClick={() => {
          setActive(active.filter(key => !item.ids.includes(key)));
          if (!document.documentElement.hasAttribute('data-touch-input')) input.current?.focus({ preventScroll: true });
        }}>
        <bdi>{item.pack ? '@' : '/'}</bdi><span dir="auto">{item.label}</span><WritingIcon name="close"/>
      </button>)}
    </div> : preview.length > 0 && <div className="writing-chat-skills writing-matched" title={preview.join(' · ')} role="status">
      <WritingIcon name="puzzle"/><span>{preview.length === 1 ? preview[0] : t.extensions + ' (' + preview.length + ')'}</span>
    </div>}
    {(show || present) && <div className="writing-skill-menu" ref={list} id={id} role="listbox" aria-label={t.chooseSkills}
      data-command={show && !picking || undefined} inert={!show}>
      {(show ? options : previous.current).map((option, index) => <button key={(option.pack ? '@' : '/') + option.ids[0]} id={id + '-' + index} type="button" role="option"
        ref={current === index ? selected : null} aria-selected={current === index} tabIndex={-1}
        onMouseDown={event => event.preventDefault()} onClick={() => choose(option)}>
        <bdi>{option.pack ? '@' : '/'}</bdi><span dir="auto">{option.label}</span>
        {option.pack ? <small>{option.ids.length}</small> : option.source && <small dir="auto" title={option.source}>{option.source}</small>}
      </button>)}
    </div>}
    <textarea autoComplete="off" ref={input} rows={1} aria-label={t.instruction} placeholder={placeholder} readOnly={readOnly} required={!allowEmpty} maxLength={8000}
      aria-autocomplete="list" aria-controls={show ? id : undefined} aria-activedescendant={show ? id + '-' + current : undefined}
      value={prompt} onChange={event => { setPrompt(event.target.value); update(event.target); }}
      onSelect={event => {
        const box = event.currentTarget;
        if (cursor !== undefined && (box.selectionStart !== cursor || box.selectionEnd !== cursor)) update(box);
      }} onBlur={blur}
      onCompositionStart={() => setComposing(true)} onCompositionEnd={event => { setComposing(false); update(event.currentTarget); }}
      onPaste={event => {
        const files = [...(event.clipboardData?.files ?? [])];
        if (files.length && addFiles) { event.preventDefault(); addFiles(files); }
      }}
      onKeyDown={event => {
        if (event.nativeEvent.isComposing || composing || event.keyCode === 229) return;
        if (navigate(event)) return;
        if (event.key !== 'Enter' || event.shiftKey || (!allowEmpty && !prompt.trim()) || running) return;
        event.preventDefault(); send();
      }}/>
    <div className="writing-compose-actions">
      <div className="writing-compose-options">
        {addFiles && <label className="writing-icon-button writing-attach" title={t.attach} aria-label={t.attach} aria-disabled={running || readingFiles}>
          <WritingIcon name="attach"/>
          <input type="file" multiple aria-label={t.attach} aria-busy={readingFiles} disabled={running || readingFiles}
            onChange={event => { const files = [...(event.currentTarget.files ?? [])]; event.currentTarget.value = ''; addFiles(files); }}/>
        </label>}
        <button type="button" className="button writing-icon-button writing-skill-picker" aria-label={t.chooseSkills} title={t.chooseSkills}
          aria-haspopup="listbox" aria-expanded={picking} aria-controls={picking ? id : undefined} disabled={!available.length}
          onMouseDown={event => event.preventDefault()} onClick={event => {
            event.currentTarget.focus({ preventScroll: true });
            setHighlight(0); setCursor(undefined); setPicking(!picking);
          }} onKeyDown={event => { if (picking && event.key !== 'Tab') navigate(event); }} onBlur={blur}>
          <WritingIcon name="plus"/>
        </button>
        {modelPicker}
      </div>
      {submitButton}
    </div>
  </>;
}
