import { writingShortcut } from './shortcuts';
import { memo, useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent } from 'react';
import type { Locale } from '../../shared/locale';
import type { WritingRevision } from '../../shared/writing';
import type { WritingCopy } from './copy';
import { dismissOnScroll, SettingsPicker } from '../SettingsPicker';
import { WritingCombo } from './WritingCombo';
import { WritingIcon } from './WritingIcon';
import { intersect, modifierOf, withModifier } from './selection';

export type BatchAction = 'move' | 'trash' | 'purge' | 'export';
export type BatchResult = { done: number; failed: number };

function FolderField({ folders, label, custom, initial = '', cancel }: {
  folders: string[]; label: string; custom: string; initial?: string; cancel: () => void;
}) {
  const [path, setPath] = useState(initial);
  return <WritingCombo kind="folder" label={label} value={path} options={folders} custom={custom}
    apply={next => { setPath(next); return true; }} onCancel={cancel}/>;
}

function DocumentManagerView({ t, locale, documents, selected, drafts, onSelect, onRename, onDuplicate, onMove, onTrash, onDownload, onBatch }: {
  t: WritingCopy; locale: Locale; documents: WritingRevision[]; selected?: string; drafts: readonly string[];
  onSelect: (id: string) => void;
  onRename: (row: WritingRevision, title: string) => void;
  onDuplicate: (row: WritingRevision) => void;
  onMove: (row: WritingRevision, folder: string) => void;
  onTrash: (row: WritingRevision) => void;
  onDownload: (row: WritingRevision) => void;
  onBatch: (action: BatchAction, rows: WritingRevision[], folder?: string) => Promise<BatchResult>;
}) {
  const [view, setView] = useState<'documents' | 'trash'>('documents');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('recent');
  const [closed, setClosed] = useState<string[]>([]);
  const [menu, setMenu] = useState<string>();
  const [renaming, setRenaming] = useState<string>();
  const [moving, setMoving] = useState<string>();
  const [picked, setPicked] = useState<string[]>([]);
  const [anchor, setAnchor] = useState<string>();
  const [batch, setBatch] = useState<'idle' | 'move' | 'confirm'>('idle');
  const [purging, setPurging] = useState<'all' | string>();
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const rail = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const trashLink = useRef<HTMLButtonElement>(null);
  const focusRowMenu = useCallback((id: string) => {
    rail.current?.querySelector<HTMLButtonElement>(`[data-row-menu="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (!menu) return;
    requestAnimationFrame(() => rail.current?.querySelector<HTMLButtonElement>('[role=menu] [role=menuitem]')?.focus());
    const close = (event: Event) => {
      if (popup?.contains(event.target as Node) || (event.target as Element).closest('[data-row-menu]')) return;
      setMenu(undefined);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.key !== 'Escape') return;
      event.preventDefault();
      setMenu(undefined);
      focusRowMenu(menu);
    };
    const popup = rail.current?.querySelector<HTMLElement>('[role=menu]');
    const stop = popup && dismissOnScroll(popup, () => {
      if (popup.contains(document.activeElement)) focusRowMenu(menu);
      setMenu(undefined);
    });
    globalThis.document.addEventListener('pointerdown', close);
    globalThis.document.addEventListener('keydown', escape);
    return () => { stop?.(); globalThis.document.removeEventListener('pointerdown', close); globalThis.document.removeEventListener('keydown', escape); };
  }, [menu, focusRowMenu]);

  useEffect(() => { if (view === 'trash') back.current?.focus(); }, [view]);

  const query = search.trim().toLocaleLowerCase(locale);
  const order = useMemo(() => (a: WritingRevision, b: WritingRevision) => sort === 'name'
    ? a.title.localeCompare(b.title, locale) : b.updatedAt.localeCompare(a.updatedAt), [sort, locale]);
  const matches = (row: WritingRevision) => !query ||
    [row.title, row.folder, row.markdown].some(value => value.toLocaleLowerCase(locale).includes(query));
  const grouped = useMemo(() => {
    const groups = new Map<string, WritingRevision[]>();
    for (const row of documents.filter(row => !row.deleted && matches(row))) {
      const path = row.folder.trim();
      const list = groups.get(path) ?? [];
      list.push(row);
      groups.set(path, list);
    }
    return [...groups.entries()].map(([path, rows]) => ({ path, rows: rows.sort(order) }))
      .sort((a, b) => (a.path ? 1 : 0) - (b.path ? 1 : 0) || a.path.localeCompare(b.path, locale));
  }, [documents, query, order, locale]);
  // Search applies only to live documents.
  const trashed = useMemo(() => documents.filter(row => row.deleted).sort(order), [documents, order]);
  const live = documents.length - trashed.length;
  const folders = useMemo(() => [...new Set(documents.filter(row => !row.deleted && row.folder).map(row => row.folder))]
    .sort((a, b) => a.localeCompare(b, locale)), [documents, locale]);
  const date = useMemo(() => new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' }), [locale]);
  const folderOpen = (path: string) => !path || !closed.includes(path) || Boolean(query);
  const depth = (path: string) => path ? path.split('/').length - 1 : 0;

  const visible = useMemo(() => (view === 'trash' ? trashed : grouped.flatMap(group => folderOpen(group.path) ? group.rows : []))
    .map(row => row.id), [view, trashed, grouped, query, closed]);
  useEffect(() => {
    setPicked(current => current.length ? intersect(current, visible) : current);
  }, [visible]);
  const selectedIds = new Set(picked);
  const chosen = documents.filter(row => selectedIds.has(row.id));

  function pick(row: WritingRevision, modifier: ReturnType<typeof modifierOf>) {
    setPicked(current => withModifier(current, visible, anchor, row.id, modifier));
    setAnchor(row.id);
    setBatch('idle'); setStatus('');
  }

  function rowClick(event: ReactMouseEvent, row: WritingRevision) {
    const modifier = modifierOf(event);
    if (modifier === 'replace' && !picked.length) { setAnchor(row.id); setMenu(undefined); onSelect(row.id); return; }
    event.preventDefault();
    pick(row, modifier === 'replace' ? 'toggle' : modifier);
  }

  function rowKeys(event: ReactKeyboardEvent<HTMLElement>) {
    if (event.key === ' ' && (event.target as HTMLElement).matches('.writing-documents-open')) {
      const row = (event.target as HTMLElement).closest<HTMLElement>('[data-document-id]');
      const found = documents.find(item => item.id === row?.dataset.documentId);
      if (!found) return;
      event.preventDefault();
      pick(found, event.shiftKey ? 'range' : 'toggle');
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
      setStatus(failed ? t.batchPartial.replace('{done}', String(done)).replace('{failed}', String(failed))
        : action === 'export' ? t.batchExported : '');
      if (action !== 'export') setPicked([]);
    } catch { setStatus(t.batchFailed); }
    finally {
      setBatch('idle'); setBusy(false);
      requestAnimationFrame(() => {
        if (document.activeElement !== document.body) return;
        const target = trigger instanceof HTMLElement && trigger.isConnected && !trigger.matches(':disabled')
          ? trigger : rail.current?.querySelector<HTMLButtonElement>('.writing-documents-selectall');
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
    if (id) requestAnimationFrame(() => rail.current?.querySelector<HTMLButtonElement>(`[data-purge-trigger="${CSS.escape(id)}"]`)?.focus({ preventScroll: true }));
  }

  const blockedRows = chosen.filter(row => drafts.includes(row.id));
  const draftsNote = () => blockedRows.length ? <p className="writing-batch-note">{t.batchDrafts}</p> : null;

  function batchBar() {
    if (!chosen.length) return status ? <p role="status" className="writing-batch-status writing-batch-result">{status}</p> : null;
    const perm = view === 'trash';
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
            <p role="alert">{perm ? t.confirmPurge.replace('{count}', String(chosen.length)) : t.confirmTrash.replace('{count}', String(chosen.length))}</p>
            <div className="writing-actions">
              <button type="button" className="button" disabled={busy} onClick={() => void runBatch(perm ? 'purge' : 'trash')}>{perm ? t.purge : t.confirm}</button>
              <button type="button" className="button" autoFocus onClick={cancelBatch}>{t.cancel}</button>
            </div>
          </div>
          : <>
            <div className="writing-actions">
              {!perm && <button type="button" className="button writing-batch-action" data-batch-action="move" disabled={busy || blockedRows.length > 0}
                onClick={() => setBatch('move')}><WritingIcon name="folder"/>{t.batchMove}</button>}
              <button type="button" className="button writing-batch-action" disabled={busy}
                onClick={() => void runBatch('export')}><WritingIcon name="download"/>{t.batchDownload}</button>
              <button type="button" className="button writing-batch-action" data-batch-action="confirm" disabled={busy || blockedRows.length > 0}
                onClick={() => setBatch('confirm')}><WritingIcon name="trash"/>{perm ? t.purge : t.batchTrash}</button>
              <button type="button" className="button" onClick={() => { setPicked([]); setBatch('idle'); setStatus(''); }}>{t.clearSelection}</button>
            </div>
          </>}
      {status && <p role="status" className="writing-batch-status">{status}</p>}
    </div>;
  }

  function rowMenu(row: WritingRevision) {
    const items = (event: ReactKeyboardEvent<HTMLDivElement>) => {
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
      const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role=menuitem]')];
      const index = buttons.indexOf(globalThis.document.activeElement as HTMLButtonElement);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1
        : (index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
      event.preventDefault();
      buttons[next]?.focus();
    };
    return <div className="writing-documents-menu" role="menu" aria-label={t.fileEdit} onKeyDown={items}>
      <button type="button" role="menuitem" onClick={() => { setMenu(undefined); setRenaming(row.id); }}><WritingIcon name="rename"/>{t.rename}</button>
      {!row.deleted && <>
        <button type="button" role="menuitem" onClick={() => { setMenu(undefined); onDuplicate(row); }}><WritingIcon name="plus"/>{t.duplicate}</button>
        <button type="button" role="menuitem" onClick={() => { setMenu(undefined); setMoving(row.id); }}><WritingIcon name="folder"/>{t.moveTo}</button>
      </>}
      <button type="button" role="menuitem" onClick={() => { setMenu(undefined); onDownload(row); }}><WritingIcon name="download"/>{t.export}</button>
      <button type="button" role="menuitem" className="writing-documents-menu-danger" onClick={() => { setMenu(undefined); onTrash(row); }}>
        <WritingIcon name={row.deleted ? 'restore' : 'trash'}/>{row.deleted ? t.restore : t.delete}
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
    return <li key={row.id}>
      <div className="writing-documents-row" data-current={selected === row.id || undefined} data-menu={menu === row.id || undefined}
        data-document-id={row.id}>
        <label className="writing-row-select">{checkbox(row)}</label>
        {renaming === row.id
          ? <form autoComplete="off" className="writing-documents-rename" onSubmit={event => {
            event.preventDefault();
            const value = new FormData(event.currentTarget).get('title');
            setRenaming(undefined);
            onRename(row, String(value ?? ''));
            requestAnimationFrame(() => focusRowMenu(row.id));
          }}>
            <input autoComplete="off" name="title" aria-label={t.rename} dir="auto" defaultValue={row.title} maxLength={160} autoFocus
              onBlur={event => { setRenaming(undefined); onRename(row, event.currentTarget.value); }}
              onKeyDown={event => {
                if (event.key !== 'Escape') return;
                event.preventDefault(); setRenaming(undefined);
                requestAnimationFrame(() => focusRowMenu(row.id));
              }}/>
          </form>
          : <button type="button" className="button writing-documents-open" aria-current={selected === row.id || undefined}
            aria-pressed={picked.length ? active : undefined}
            onClick={event => rowClick(event, row)}>
            <span className="writing-documents-text">
              <span className="writing-documents-title" data-title-id={row.id} dir="auto">{row.title}</span>
              <span className="writing-documents-meta">{date.format(new Date(row.updatedAt))}</span>
            </span>
          </button>}
        <button type="button" className="button writing-documents-more" data-row-menu={row.id}
          aria-label={`${t.fileEdit}: ${row.title}`} aria-expanded={menu === row.id} aria-haspopup="menu"
          onClick={() => setMenu(value => value === row.id ? undefined : row.id)}>
          <WritingIcon name="more"/>
        </button>
        {menu === row.id && rowMenu(row)}
      </div>
      {moving === row.id && <form autoComplete="off" className="writing-documents-move" onSubmit={event => {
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
        <button type="submit" className="button primary">{t.save}</button>
      </form>}
    </li>;
  }

  function selectAll() {
    setBatch('idle'); setStatus('');
    setPicked(visible);
    setAnchor(visible[0]);
  }

  return <div className="writing-documents-manager" ref={rail} data-view={view}
    onKeyDown={event => {
      if (event.key === 'Escape' && !menu && !event.defaultPrevented && (purging || batch !== 'idle')) {
        event.preventDefault();
        if (purging) cancelPurge();
        else cancelBatch();
        return;
      }
      if (event.key === 'Escape' && picked.length && !menu && !event.defaultPrevented) { event.preventDefault(); setPicked([]); setBatch('idle'); setStatus(''); return; }
      if (writingShortcut(event.nativeEvent, 'a')) {
        const target = event.target as HTMLElement;
        if (target.matches('input,textarea')) return;
        event.preventDefault();
        selectAll();
      }
    }}>
    {view === 'documents' ? <>
      <div className="writing-documents-tools">
        <label className="writing-documents-search">
          <WritingIcon name="search"/>
          <input autoComplete="off" type="search" aria-label={t.search} placeholder={t.search} value={search} onChange={event => setSearch(event.target.value)}/>
        </label>
        <div className="writing-documents-toolrow">
          <SettingsPicker variant="field" label={t.sortBy} value={sort}
            options={[{ value: 'recent', label: t.recent }, { value: 'name', label: t.sortName }]} onChange={setSort}/>
          <button type="button" className="button writing-documents-selectall" onClick={selectAll}>{t.selectAll}</button>
        </div>
      </div>
      {batchBar()}
      <div className="writing-documents-scroll" onKeyDown={rowKeys}>
        {grouped.map(({ path, rows }) => <section className="writing-documents-group" key={path}>
          {path && <button type="button" className="writing-documents-folder" aria-expanded={folderOpen(path)}
            style={{ paddingInlineStart: `${8 + depth(path) * 12}px` }}
            onClick={() => setClosed(value => value.includes(path) ? value.filter(item => item !== path) : [...value, path])}>
            <WritingIcon name="chevron"/>
            <span dir="auto">{path.split('/').at(-1)}</span><small>{rows.length}</small>
          </button>}
          {!path && grouped.length > 1 && <p className="writing-documents-caption">{t.uncategorized}</p>}
          <ul className="writing-documents-list" hidden={!folderOpen(path)} aria-label={path || t.uncategorized}
            style={path ? { paddingInlineStart: `${8 + depth(path) * 12}px` } : undefined}>
            {folderOpen(path) && rows.map(documentRow)}
          </ul>
        </section>)}
        {!grouped.length && <div className="writing-documents-empty">
          <WritingIcon name="document"/>
          <p>{query ? t.noResults : t.empty}</p>
        </div>}
      </div>
      <div className="writing-documents-footer">
        <button type="button" className="button writing-documents-trash-link" ref={trashLink} title={t.trash} aria-label={`${t.trash}: ${trashed.length}`}
          onClick={() => { setMenu(undefined); setPicked([]); setBatch('idle'); setStatus(''); setView('trash'); }}>
          <WritingIcon name="trash"/><span>{t.trash}</span><small>{trashed.length}</small>
        </button>
        <span className="writing-documents-total">{t.count.replace('{count}', String(live))}</span>
      </div>
    </> : <>
      <div className="writing-documents-subhead">
        <button type="button" ref={back} className="button writing-icon-button" aria-label={t.back} title={t.back}
          onClick={() => { setView('documents'); setPicked([]); setBatch('idle'); setStatus(''); setPurging(undefined); requestAnimationFrame(() => trashLink.current?.focus()); }}><WritingIcon name="back"/></button>
        <h3>{t.trash}</h3>
        <button type="button" className="button writing-documents-selectall" onClick={selectAll}>{t.selectAll}</button>
        <button type="button" className="button writing-documents-empty-trash" data-purge-trigger="all" disabled={!trashed.length || busy}
          onClick={() => { setPicked([]); setBatch('idle'); setPurging('all'); }}>{t.emptyTrash}</button>
      </div>
      {purging === 'all' && <div className="writing-trash-confirm" role="alert">
        <p>{t.confirmPurge.replace('{count}', String(trashed.length))}</p>
        <div className="writing-actions">
          <button type="button" className="button writing-trash-danger" disabled={busy} onClick={() => void runBatch('purge', undefined, trashed)}>{t.purge}</button>
          <button type="button" className="button" autoFocus onClick={cancelPurge}>{t.cancel}</button>
        </div>
      </div>}
      {batchBar()}
      <div className="writing-documents-scroll" onKeyDown={rowKeys}>
        {trashed.length ? <ul className="writing-documents-list writing-trash-list" aria-label={t.trash}>
          {trashed.map(row => <li key={row.id}>
            <div className="writing-trash-row">
              <label className="writing-trash-head">
                <span className="writing-row-select">{checkbox(row)}</span>
                <span className="writing-documents-text">
                  <span className="writing-documents-title" data-title-id={row.id} dir="auto">{row.title}</span>
                  <span className="writing-documents-meta">{[row.folder && row.folder, date.format(new Date(row.updatedAt))].filter(Boolean).join(' · ')}</span>
                </span>
              </label>
              {purging === row.id
                ? <div className="writing-trash-confirm" role="alert">
                  <p>{t.confirmPurge.replace('{count}', '1')}</p>
                  <div className="writing-actions">
                    <button type="button" className="button writing-trash-danger" disabled={busy} onClick={() => void runBatch('purge', undefined, [row])}>{t.purge}</button>
                    <button type="button" className="button" autoFocus onClick={cancelPurge}>{t.cancel}</button>
                  </div>
                </div>
                : <div className="writing-trash-actions">
                  <button type="button" className="button writing-trash-action" onClick={() => onTrash(row)}>
                    <WritingIcon name="restore"/>{t.restore}
                  </button>
                  <button type="button" className="button writing-trash-action" onClick={() => onDownload(row)}>
                    <WritingIcon name="download"/>{t.export}
                  </button>
                  <button type="button" className="button writing-trash-action" data-purge-trigger={row.id} disabled={busy || drafts.includes(row.id)}
                    onClick={() => { setPicked([]); setPurging(row.id); }}>
                    <WritingIcon name="trash"/>{t.purge}
                  </button>
                </div>}
            </div>
          </li>)}
        </ul> : <div className="writing-documents-empty">
          <WritingIcon name="trash"/>
          <p>{t.trashEmpty}</p>
        </div>}
      </div>
    </>}
  </div>;
}

// Ignore identical draft IDs during typing.
const sameList = (a: readonly unknown[], b: readonly unknown[]) => a === b || (a.length === b.length && a.every((item, index) => item === b[index]));
export const DocumentManager = memo(DocumentManagerView, (a, b) =>
  a.t === b.t && a.locale === b.locale && a.selected === b.selected
  && sameList(a.documents, b.documents) && sameList(a.drafts, b.drafts)
  && a.onSelect === b.onSelect && a.onRename === b.onRename && a.onDuplicate === b.onDuplicate
  && a.onMove === b.onMove && a.onTrash === b.onTrash && a.onDownload === b.onDownload && a.onBatch === b.onBatch);
