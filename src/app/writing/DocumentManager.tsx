import { compareTimestamps } from '../../shared/timestamps';
import { isImeKey } from '../ime';
import { textEntry } from '../cardInteraction';
import { useExitPresence } from '../DisclosurePanel';
import { createDocumentSearch } from './documentSearch';
import { writingShortcut } from './shortcuts';
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent } from 'react';
import type { Locale } from '../../shared/locale';
import { messages } from '../../locales';
import type { WritingRevision } from '../../shared/writing';
import { titleInputEvents } from './titleInput';
import type { WritingCopy } from './copy';
import { dismissOnScroll, SettingsPicker } from '../SettingsPicker';
import { WritingCombo } from './WritingCombo';
import { WritingIcon } from './WritingIcon';
import { intersect, modifierOf, withModifier } from './selection';

export type BatchAction = 'move' | 'trash' | 'purge' | 'export';
export type BatchResult = { done: number; failed: number };

// Reserve space for both row controls and the document title.
function folderIndent(path: string) {
  const depth = path.split('/').length - 1;
  return { paddingInlineStart: `clamp(0px, ${8 + depth * 12}px, 100% - 144px)` };
}

function FolderField({ folders, label, custom, initial = '', cancel }: {
  folders: string[]; label: string; custom: string; initial?: string; cancel: () => void;
}) {
  const [path, setPath] = useState(initial);
  return <WritingCombo kind="folder" label={label} value={path} options={folders} custom={custom}
    apply={next => { setPath(next); return true; }} onCancel={cancel}/>;
}

function DocumentManagerView({ t, locale, inTrash, showTrash, documents, selected, drafts, commands, onSelect, onRename, onDuplicate, onMove, onTrash, onDownload, onBatch }: {
  inTrash: boolean; showTrash: (open: boolean) => void;
  t: WritingCopy; locale: Locale; documents: WritingRevision[]; selected?: string; drafts: readonly string[]; commands: readonly string[];
  onSelect: (id: string) => void;
  onRename: (row: WritingRevision, title: string) => void;
  onDuplicate: (row: WritingRevision) => void;
  onMove: (row: WritingRevision, folder: string) => void;
  onTrash: (row: WritingRevision) => void;
  onDownload: (row: WritingRevision) => void;
  onBatch: (action: BatchAction, rows: WritingRevision[], folder?: string) => Promise<BatchResult>;
}) {
  const [documentSearch, setDocumentSearch] = useState('');
  const [trashSearch, setTrashSearch] = useState('');
  const search = inTrash ? trashSearch : documentSearch;
  const searchField = useRef<HTMLTextAreaElement>(null);
  const [sort, setSort] = useState('recent');
  const [closedFolders, setClosedFolders] = useState(() => new Set<string>());
  const [closedMatches, setClosedMatches] = useState(() => new Set<string>());
  const [menu, setMenu] = useState<string>();
  const menuRoot = useRef<HTMLDivElement>(null);
  const visibleMenu = useExitPresence(menu, menuRoot);
  const [renaming, setRenaming] = useState<WritingRevision>();
  const [moving, setMoving] = useState<string>();
  const [picked, setPicked] = useState<string[]>([]);
  const [anchor, setAnchor] = useState<string>();
  const [batch, setBatch] = useState<'idle' | 'move' | 'confirm'>('idle');
  const [purging, setPurging] = useState<string>();
  const [result, setStatus] = useState<'batchFailed' | 'batchExported' | '' | { done: number; failed: number }>('');
  const status = typeof result === 'string' ? result && t[result]
    : t.batchPartial.replace('{done}', String(result.done)).replace('{failed}', String(result.failed));
  const [busy, setBusy] = useState(false);
  const rail = useRef<HTMLDivElement>(null);
  const selectAllButton = useRef<HTMLButtonElement>(null);
  const focusRowMenu = useCallback((id: string) => {
    rail.current?.querySelector<HTMLButtonElement>(`[data-row-menu="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
  }, []);

  useLayoutEffect(() => {
    if (!menu) return;
    const popup = menuRoot.current;
    const list = popup?.closest('.writing-documents-scroll');
    if (!popup || !list) return;
    const row = popup.parentElement!;
    const fit = () => {
      const bounds = list.getBoundingClientRect();
      const anchor = row.getBoundingClientRect();
      const below = bounds.bottom - anchor.bottom;
      const above = anchor.top - bounds.top;
      const up = popup.scrollHeight > below && above > below;
      popup.toggleAttribute('data-above', up);
      popup.style.maxHeight = Math.max(56, up ? above : below) + 'px';
    };
    const resize = new ResizeObserver(fit);
    resize.observe(list);
    resize.observe(row);
    fit();
    popup.querySelector<HTMLButtonElement>('[role=menuitem]')?.focus({ preventScroll: true });
    const close = (event: Event) => {
      if (popup.contains(event.target as Node) || (event.target as Element).closest('[data-row-menu]')) return;
      setMenu(undefined);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.defaultPrevented || isImeKey(event) || event.key !== 'Escape') return;
      event.preventDefault();
      setMenu(undefined);
      focusRowMenu(menu);
    };
    const stop = dismissOnScroll(popup, () => {
      if (popup.contains(document.activeElement)) focusRowMenu(menu);
      setMenu(undefined);
    });
    globalThis.document.addEventListener('pointerdown', close);
    globalThis.document.addEventListener('keydown', escape);
    return () => { resize.disconnect(); stop(); globalThis.document.removeEventListener('pointerdown', close); globalThis.document.removeEventListener('keydown', escape); };
  }, [menu, focusRowMenu]);

  useLayoutEffect(() => {
    setMenu(undefined); setPicked([]); setAnchor(undefined); setBatch('idle'); setStatus(''); setPurging(undefined);
    setMoving(undefined); setRenaming(undefined);
    if (!inTrash) setTrashSearch('');
  }, [inTrash]);

  function changeSearch(value: string) {
    setPurging(undefined); setBatch('idle'); setStatus('');
    if (inTrash) setTrashSearch(value);
    else {
      setDocumentSearch(value);
      if (closedMatches.size) setClosedMatches(new Set());
    }
  }

  // Keep the lightweight search available while the editor loads or is offline.
  const [tokenize, setTokenize] = useState<typeof import('./markdown').writingBlocks>();
  const searching = !!search.trim();
  useEffect(() => {
    if (!searching || tokenize || !documents.some(row => row.deleted === inTrash && /[*_~]/.test(row.markdown))) return;
    let active = true;
    void import('./markdown').then(({ writingBlocks }) => {
      if (active) setTokenize(() => writingBlocks);
    }).catch(() => {});
    return () => { active = false; };
  }, [searching, tokenize, documents, inTrash]);
  const index = useMemo(() => createDocumentSearch(locale, tokenize), [locale, tokenize]);
  const query = index.normalize(search.trim());
  const order = useMemo(() => (a: WritingRevision, b: WritingRevision) => sort === 'name'
    ? a.title.localeCompare(b.title, locale) : compareTimestamps(b.updatedAt, a.updatedAt), [sort, locale]);
  const matches = useCallback((row: WritingRevision) => index.matches(row, query), [index, query]);
  const grouped = useMemo(() => {
    if (inTrash) return [];
    const groups = new Map<string, WritingRevision[]>();
    for (const row of documents.filter(row => !row.deleted && matches(row))) {
      const path = row.folder.trim();
      const list = groups.get(path) ?? [];
      list.push(row);
      groups.set(path, list);
    }
    return [...groups.entries()].map(([path, rows]) => ({ path, rows: rows.sort(order) }))
      .sort((a, b) => (a.path ? 1 : 0) - (b.path ? 1 : 0) || a.path.localeCompare(b.path, locale));
  }, [documents, matches, order, locale, inTrash]);
  const trashed = useMemo(() => documents.filter(row => row.deleted), [documents]);
  const trashRevisions = useMemo(() => inTrash ? trashed.map(row => row.revision).join() : '', [inTrash, trashed]);
  useLayoutEffect(() => {
    setPurging(undefined);
    setBatch('idle');
  }, [trashRevisions]);
  const trashRows = useMemo(() => inTrash ? trashed.filter(matches).sort(order) : [], [trashed, inTrash, matches, order]);
  const live = documents.length - trashed.length;
  const folders = useMemo(() => [...new Set(documents.filter(row => !row.deleted && row.folder).map(row => row.folder))]
    .sort((a, b) => a.localeCompare(b, locale)), [documents, locale]);
  const date = useMemo(() => new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' }), [locale]);
  const closed = query ? closedMatches : closedFolders;
  const folderOpen = (path: string) => !closed.has(path);
  function toggleFolder(path: string) {
    const setClosed = query ? setClosedMatches : setClosedFolders;
    setClosed(current => {
      const next = new Set(current);
      if (!next.delete(path)) next.add(path);
      return next;
    });
  }

  const visible = useMemo(() => (inTrash ? trashRows : grouped.flatMap(group => folderOpen(group.path) ? group.rows : []))
    .map(row => row.id), [inTrash, trashRows, grouped, closed]);
  useEffect(() => {
    setPicked(current => current.length ? intersect(current, visible) : current);
  }, [visible]);
  const selectedIds = new Set(picked);
  const chosen = documents.filter(row => selectedIds.has(row.id));

  function pick(row: WritingRevision, modifier: ReturnType<typeof modifierOf>) {
    setPurging(undefined);
    setPicked(current => withModifier(current, visible, anchor, row.id, modifier));
    setAnchor(row.id);
    setBatch('idle'); setStatus('');
  }

  function rowClick(event: ReactMouseEvent, row: WritingRevision) {
    const modifier = modifierOf(event);
    if (!row.deleted && modifier === 'replace' && !picked.length) { setAnchor(row.id); setMenu(undefined); onSelect(row.id); return; }
    event.preventDefault();
    pick(row, modifier === 'replace' ? 'toggle' : modifier);
  }

  function rowKeys(event: ReactKeyboardEvent<HTMLElement>) {
    if (event.key === ' ' && (event.target as HTMLElement).matches('.writing-documents-open')) {
      const row = (event.target as HTMLElement).closest<HTMLElement>('[data-document-id]');
      const found = documents.find(item => item.id === row?.dataset.documentId);
      if (!found) return;
      event.preventDefault();
      if (!event.repeat) pick(found, event.shiftKey ? 'range' : 'toggle');
      return;
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('.writing-documents-list:not([hidden]) .writing-documents-open')];
    const index = buttons.indexOf(globalThis.document.activeElement as HTMLButtonElement);
    if (index < 0) return;
    const next = event.key === 'Home' ? buttons[0]
      : event.key === 'End' ? buttons.at(-1)
        : buttons[index + (event.key === 'ArrowDown' ? 1 : -1)];
    if (!next) return;
    event.preventDefault();
    next.focus();
  }

  async function runBatch(action: BatchAction, folder?: string, rows = chosen) {
    if (!rows.length || busy) return;
    const trigger = document.activeElement;
    setBusy(true); setStatus(''); setPurging(undefined);
    try {
      const { done, failed } = await onBatch(action, rows, folder);
      setStatus(failed ? { done, failed } : action === 'export' ? 'batchExported' : '');
      if (action !== 'export') setPicked([]);
    } catch { setStatus('batchFailed'); }
    finally {
      setBatch('idle'); setBusy(false);
      requestAnimationFrame(() => {
        if (document.activeElement !== document.body) return;
        const target = trigger instanceof HTMLElement && trigger.isConnected && !trigger.matches(':disabled')
          ? trigger : selectAllButton.current;
        target?.focus({ preventScroll: true });
      });
    }
  }

  function cancelBatch() {
    setBatch('idle');
    requestAnimationFrame(() => rail.current?.querySelector<HTMLButtonElement>(`[data-batch-action="${batch}"]`)?.focus({ preventScroll: true }));
  }

  function cancelPurge() {
    const id = purging;
    setPurging(undefined);
    if (id === 'all') requestAnimationFrame(() => rail.current?.querySelector<HTMLButtonElement>('.writing-documents-empty-trash')?.focus());
    else if (id) requestAnimationFrame(() => focusRowMenu(id));
  }

  const blockedRows = chosen.filter(row => drafts.includes(row.id));
  const draftsNote = () => blockedRows.length ? <p className="writing-batch-note">{t.batchDrafts}</p> : null;
  const purgeMessage = (count: number) => t.confirmPurge.replace('{count}', String(count)) + ' ' + t.purgeDetail;

  function batchBar() {
    if (!chosen.length) return status ? <p role="status" className="writing-batch-status writing-batch-result">{status}</p> : null;
    return <div className="writing-batch" role="region" aria-label={t.batchActions}>
      <p className="writing-batch-count" role="status">{t.selectedCount.replace('{count}', String(chosen.length))}</p>
      {draftsNote()}
      {batch === 'move'
        ? <form autoComplete="off" className="writing-batch-move" onSubmit={event => {
          event.preventDefault();
          const value = String(new FormData(event.currentTarget).get('folder') ?? '');
          void runBatch('move', value);
        }}>
          <FolderField folders={folders} label={t.moveTo} custom={t.wordCustom} cancel={cancelBatch}/>
          <button type="submit" className="button primary" disabled={busy || blockedRows.length > 0}>{t.batchMove}</button>
        </form>
        : batch === 'confirm'
          ? <div className="writing-batch-confirm">
            <p role="alert">{inTrash ? purgeMessage(chosen.length) : t.confirmTrash.replace('{count}', String(chosen.length))}</p>
            <div className="writing-actions">
              <button type="button" className={inTrash ? 'button writing-trash-danger' : 'button'} disabled={busy || blockedRows.length > 0}
                onClick={() => void runBatch(inTrash ? 'purge' : 'trash')}>{inTrash ? t.purge : t.confirm}</button>
              <button type="button" className="button" autoFocus onClick={cancelBatch}>{t.cancel}</button>
            </div>
          </div>
          : <div className="writing-actions">
              {!inTrash && <button type="button" className="button writing-batch-action" data-batch-action="move" disabled={busy || blockedRows.length > 0}
                onClick={() => setBatch('move')}><WritingIcon name="folder"/>{t.batchMove}</button>}
              <button type="button" className="button writing-batch-action" disabled={busy}
                onClick={() => void runBatch('export')}><WritingIcon name="download"/>{t.batchDownload}</button>
              <button type="button" className="button writing-batch-action" data-batch-action="confirm" disabled={busy || blockedRows.length > 0}
                onClick={() => setBatch('confirm')}><WritingIcon name="trash"/>{inTrash ? t.purge : t.batchTrash}</button>
            </div>}
      {status && <p role="status" className="writing-batch-status">{status}</p>}
    </div>;
  }

  function rowMenu(row: WritingRevision) {
    const items = (event: ReactKeyboardEvent<HTMLDivElement>) => {
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
      const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role=menuitem]:enabled')];
      const index = buttons.indexOf(globalThis.document.activeElement as HTMLButtonElement);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1
        : (index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
      event.preventDefault();
      buttons[next]?.focus();
    };
    return <div ref={menuRoot} className="writing-documents-menu" inert={!menu || commands.includes(row.id)} aria-hidden={!menu} role="menu" aria-label={t.fileEdit} onKeyDown={items}>
      {row.deleted
        ? <button type="button" role="menuitem" onClick={() => { setMenu(undefined); onTrash(row); }}><WritingIcon name="restore"/>{t.restore}</button>
        : <>
          <button type="button" role="menuitem" onClick={() => { setMenu(undefined); setRenaming(row); }}><WritingIcon name="rename"/>{t.rename}</button>
          <button type="button" role="menuitem" onClick={() => { setMenu(undefined); onDuplicate(row); }}><WritingIcon name="plus"/>{t.duplicate}</button>
          <button type="button" role="menuitem" onClick={() => { setMenu(undefined); setMoving(row.id); }}><WritingIcon name="folder"/>{t.moveTo}</button>
        </>}
      <button type="button" role="menuitem" onClick={() => { setMenu(undefined); focusRowMenu(row.id); onDownload(row); }}><WritingIcon name="download"/>{t.export}</button>
      <button type="button" role="menuitem" className="writing-documents-menu-danger" disabled={row.deleted && (busy || drafts.includes(row.id))}
        onClick={() => {
          setMenu(undefined);
          if (row.deleted) { setPicked([]); setBatch('idle'); setPurging(row.id); }
          else onTrash(row);
        }}>
        <WritingIcon name="trash"/>{row.deleted ? t.purge : t.delete}
      </button>
    </div>;
  }

  function checkbox(row: WritingRevision) {
    return <input type="checkbox" checked={selectedIds.has(row.id)}
      aria-label={t.selectRow + ': ' + row.title}
      onChange={event => pick(row, event.nativeEvent instanceof MouseEvent && event.nativeEvent.shiftKey ? 'range' : 'toggle')}/>;
  }

  function documentRow(row: WritingRevision) {
    const active = selectedIds.has(row.id);
    const current = !row.deleted && selected === row.id;
    const locked = commands.includes(row.id);
    return <li key={row.id} className={row.deleted ? 'writing-trash-row' : undefined}>
      <div className="writing-documents-row" data-current={current || undefined} data-menu={menu === row.id || undefined}
        data-document-id={row.id}>
        <label className="writing-row-select">{checkbox(row)}</label>
        {!row.deleted && renaming?.id === row.id
          ? <form autoComplete="off" className="writing-documents-rename" onSubmit={event => {
            event.preventDefault();
            event.currentTarget.querySelector('input')?.blur();
            requestAnimationFrame(() => focusRowMenu(row.id));
          }}>
            <input autoComplete="off" name="title" aria-label={t.rename} dir="auto" defaultValue={renaming.title} {...titleInputEvents()} autoFocus
              onBlur={event => {
                setRenaming(undefined);
                const value = event.currentTarget.value.trim();
                // Rebase unrelated changes only if the title is still the one we opened.
                if (value !== renaming.title && value !== row.title) onRename(row.title === renaming.title ? row : renaming, value);
              }}
              onKeyDown={event => {
                if (event.key !== 'Escape' || isImeKey(event.nativeEvent)) return;
                event.preventDefault();
                event.currentTarget.value = renaming.title;
                event.currentTarget.blur();
                requestAnimationFrame(() => focusRowMenu(row.id));
              }}/>
          </form>
          : <button type="button" className="button writing-documents-open" aria-current={current || undefined}
            aria-pressed={row.deleted || picked.length ? active : undefined}
            onClick={event => rowClick(event, row)}>
            <span className="writing-documents-text">
              <span className="writing-documents-title" data-title-id={row.id} dir="auto">{row.title}</span>
              <span className="writing-documents-meta">
                {row.deleted && row.folder && <bdi title={row.folder}>{row.folder}</bdi>}
                {date.format(new Date(row.updatedAt))}
              </span>
            </span>
          </button>}
        <button type="button" className="button writing-documents-more" data-row-menu={row.id} disabled={locked}
          aria-label={`${t.fileEdit}: ${row.title}`} aria-expanded={menu === row.id} aria-haspopup="menu"
          onClick={() => { setMoving(undefined); setPurging(undefined); setBatch('idle'); setMenu(value => value === row.id ? undefined : row.id); }}>
          <WritingIcon name="more"/>
        </button>
        {visibleMenu === row.id && rowMenu(row)}
      </div>
      {row.deleted && purging === row.id && purgeConfirmation([row])}
      {!row.deleted && moving === row.id && <form autoComplete="off" className="writing-documents-move" onSubmit={event => {
        event.preventDefault();
        const value = String(new FormData(event.currentTarget).get('folder') ?? '');
        setMoving(undefined);
        onMove(row, value);
        requestAnimationFrame(() => focusRowMenu(row.id));
      }}>
        <FolderField folders={folders} label={t.moveTo} custom={t.wordCustom} initial={row.folder} cancel={() => {
          setMoving(undefined);
          requestAnimationFrame(() => focusRowMenu(row.id));
        }}/>
        <button type="submit" className="button primary" disabled={locked}>{t.save}</button>
      </form>}
    </li>;
  }

  function purgeConfirmation(rows: WritingRevision[]) {
    return <div className="writing-trash-confirm" role="alert">
      <p>{purgeMessage(rows.length)}</p>
      <div className="writing-actions">
        <button type="button" className="button writing-trash-danger" disabled={busy || !rows.length || rows.some(row => drafts.includes(row.id))}
          onClick={() => void runBatch('purge', undefined, rows)}>{t.purge}</button>
        <button type="button" className="button" autoFocus onClick={cancelPurge}>{t.cancel}</button>
      </div>
    </div>;
  }

  function selectAll() {
    setPurging(undefined); setBatch('idle'); setStatus('');
    setPicked(visible);
    setAnchor(visible[0]);
  }

  function clearSelection() {
    setPicked([]); setBatch('idle'); setStatus('');
    selectAllButton.current?.focus({ preventScroll: true });
  }

  return <div className="writing-documents-manager" ref={rail} data-view={inTrash ? 'trash' : 'documents'}
    onKeyDown={event => {
      if (isImeKey(event.nativeEvent)) return;
      if (event.key === 'Escape' && !menu && !event.defaultPrevented && (purging || batch !== 'idle')) {
        event.preventDefault();
        if (purging) cancelPurge();
        else cancelBatch();
        return;
      }
      if (event.key === 'Escape' && picked.length && !menu && !event.defaultPrevented) { event.preventDefault(); setPicked([]); setBatch('idle'); setStatus(''); return; }
      if (writingShortcut(event.nativeEvent, 'a')) {
        if (textEntry(event.target)) return;
        event.preventDefault();
        selectAll();
      }
    }}>
    <div className="writing-documents-tools">
      <div className="writing-documents-search">
        <label htmlFor="writing-document-search"><WritingIcon name="search"/></label>
        <textarea id="writing-document-search" ref={searchField} autoComplete="off" role="searchbox" rows={search.includes('\n') ? 3 : 1} wrap="off"
          aria-label={t.search} placeholder={t.search} value={search} onChange={event => changeSearch(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Escape' && search && !isImeKey(event.nativeEvent)) {
              event.preventDefault();
              event.stopPropagation();
              changeSearch('');
            }
          }}/>
        {search && <button type="button" className="button writing-icon-button" aria-label={messages('offlineInstall_libraryLabels')[locale].clearSearch}
          onClick={() => { changeSearch(''); searchField.current?.focus(); }}><WritingIcon name="close"/></button>}
      </div>
      <div className="writing-documents-toolrow">
        <SettingsPicker variant="field" label={t.sortBy} value={sort}
          options={[{ value: 'recent', label: t.recent }, { value: 'name', label: t.sortName }]} onChange={setSort}/>
        <div className="writing-documents-selection">
          <button type="button" className="button writing-documents-selectall" ref={selectAllButton} onClick={selectAll}>{t.selectAll}</button>
          {chosen.length > 0 && <button type="button" className="button" disabled={busy} onClick={clearSelection}>{t.clearSelection}</button>}
        </div>
      </div>
    </div>
    {batchBar()}
    <div key={inTrash ? 'trash' : 'documents'} className="writing-documents-scroll" onKeyDown={rowKeys}>
      {inTrash
        ? <ul className="writing-documents-list" aria-label={t.trash}>{trashRows.map(documentRow)}</ul>
        : grouped.map(({ path, rows }) => <section className="writing-documents-group" key={path}>
          {path && <button type="button" className="writing-documents-folder" aria-expanded={folderOpen(path)}
            title={path} aria-label={`${path} (${rows.length})`} style={folderIndent(path)}
            onClick={() => toggleFolder(path)}>
            <WritingIcon name="chevron"/>
            <span dir="auto">{path.split('/').at(-1)}</span><small>{rows.length}</small>
          </button>}
          {!path && grouped.length > 1 && <p className="writing-documents-caption">{t.uncategorized}</p>}
          <ul className="writing-documents-list" hidden={!folderOpen(path)} aria-label={path || t.uncategorized}
            style={path ? folderIndent(path) : undefined}>
            {folderOpen(path) && rows.map(documentRow)}
          </ul>
        </section>)}
      {!(inTrash ? trashRows.length : grouped.length) && <div className="writing-documents-empty">
        <WritingIcon name={inTrash ? 'trash' : 'document'}/>
        <p>{query ? t.noResults : inTrash ? t.trashEmpty : t.empty}</p>
      </div>}
    </div>
    {inTrash && purging === 'all' && purgeConfirmation(trashed)}
    <div className="writing-documents-footer">
      {inTrash
        ? <button type="button" className="button writing-documents-footer-action writing-documents-empty-trash"
          title={t.emptyTrash} aria-label={t.emptyTrash} disabled={!trashed.length || busy || Boolean(query)}
          onClick={() => { setPicked([]); setBatch('idle'); setPurging('all'); }}>
          <WritingIcon name="trash"/><span>{t.emptyTrash}</span>
        </button>
        : <button type="button" className="button writing-documents-footer-action writing-documents-trash-link" title={t.trash} aria-label={`${t.trash}: ${trashed.length}`}
          onClick={() => showTrash(true)}>
          <WritingIcon name="trash"/><span>{t.trash}</span><small>{trashed.length}</small>
        </button>}
      <span className="writing-documents-total">{t.count.replace('{count}', String(inTrash ? trashed.length : live))}</span>
    </div>
  </div>;
}

// Ignore identical draft IDs during typing.
const sameList = (a: readonly unknown[], b: readonly unknown[]) => a === b || (a.length === b.length && a.every((item, index) => item === b[index]));
export const DocumentManager = memo(DocumentManagerView, (a, b) =>
  a.t === b.t && a.locale === b.locale && a.inTrash === b.inTrash && a.showTrash === b.showTrash && a.selected === b.selected
  && sameList(a.documents, b.documents) && sameList(a.drafts, b.drafts) && sameList(a.commands, b.commands)
  && a.onSelect === b.onSelect && a.onRename === b.onRename && a.onDuplicate === b.onDuplicate
  && a.onMove === b.onMove && a.onTrash === b.onTrash && a.onDownload === b.onDownload && a.onBatch === b.onBatch);
