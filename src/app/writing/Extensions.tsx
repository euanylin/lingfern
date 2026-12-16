import { writeView } from '../../data/writing';
import { WritingIcon } from './WritingIcon';
import type { skillPacks } from './skillPacks';
import { SettingsPicker } from '../SettingsPicker';
import { McpControls } from './McpControls';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { DisclosurePanel } from '../DisclosurePanel';
import { fromExtensionFile, importExtensions, removeExtension, saveExtensions, type ExtensionKind, type WritingExtension } from './extensionStore';
import { z } from 'zod';
import type { WritingCopy } from './copy';

function commands(item: WritingExtension) {
  if (item.kind !== 'plugin' || !item.enabled) return [];
  try { return z.object({ commands: z.array(z.object({ name: z.string().max(100), prompt: z.string().max(8000) })).max(30) }).parse(JSON.parse(item.content)).commands; }
  catch { return []; }
}

export function Extensions({ profileId, packs, items, t, onDisable, onContext, onPrompt }: {
  profileId: string; packs: ReturnType<typeof skillPacks>; items: WritingExtension[]; t: WritingCopy; onDisable: (id: string) => void; onContext: (value: string) => void; onPrompt: (value: string) => boolean;
}) {
  const [github, setGithub] = useState(false);
  const [deleting, setDeleting] = useState<string>();
  const [expanded, setExpanded] = useState<string>();
  const packId = useId();
  const [repository, setRepository] = useState('');
  const [commit, setCommit] = useState('');
  const [path, setPath] = useState('');
  const [editing, setEditing] = useState<WritingExtension>();
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState('');
  const [reveal, setReveal] = useState<string>();
  const list = useRef<HTMLUListElement>(null);
  const alert = useRef<HTMLParagraphElement>(null);

  useLayoutEffect(() => {
    const target = error ? alert.current : list.current?.querySelector<HTMLElement>('[data-reveal]');
    if (!target) return;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'center' });
    if (reveal) setReveal(undefined);
  }, [items, reveal, error]);

  async function handle(action: () => Promise<unknown>) {
    setError('');
    try { await action(); } catch { setError(t.error); }
  }

  async function runImport(read: () => Promise<WritingExtension[]>) {
    if (importing) return;
    setError(''); setImporting(true);
    try {
      const imported = await read();
      await saveExtensions(profileId, ...imported);
      setGithub(false);
      setReveal(imported[0].id);
    } catch { setError(t.extensionImportError); }
    finally { setImporting(false); }
  }

  function manage(label: string, ids: string[], installed: boolean) {
    const action = installed ? t.remove : t.restore;
    return <button type="button" title={action} aria-label={action + ' · ' + label}
      className={installed ? 'button writing-icon-button' : 'button writing-restore-skill'}
      onClick={() => void handle(() => writeView(profileId, ({ removedSkills = [] }) => ({
        removedSkills: installed ? [...new Set([...removedSkills, ...ids])] : removedSkills.filter(id => !ids.includes(id)),
      })))}>
      <WritingIcon name={installed ? 'trash' : 'restore'}/>{!installed && action}
    </button>;
  }

  return <section className="writing-extensions" aria-label={t.extensions}>
    {importing && <p className="writing-model-note" role="status">{t.importing}</p>}
    {error && <p className="error" role="alert" tabIndex={-1} ref={alert}>{error}</p>}
    {editing && <form autoComplete="off" key={editing.id} className="writing-form writing-extension-editor" onSubmit={event => {
      event.preventDefault();
      void handle(async () => { await saveExtensions(profileId, editing); onDisable(editing.id); setEditing(undefined); setReveal(editing.id); });
    }}>
      <SettingsPicker variant="field" label={t.extensionType} value={editing.kind} onChange={kind => setEditing({ ...editing, kind: kind as ExtensionKind })}
        options={(['skill', 'rule', 'plugin', 'mcp'] as const).map(value => ({ value, label: t[value] }))}/>
      <label>{t.extensionName}<input autoFocus autoComplete="off" required value={editing.name} maxLength={150} onChange={event => setEditing({ ...editing, name: event.target.value })}/></label>
      <label>{t.extensionDescription}<input autoComplete="off" value={editing.description} maxLength={1024} onChange={event => setEditing({ ...editing, description: event.target.value })}/></label>
      <label>{t.extensionContent}<textarea autoComplete="off" required value={editing.content} maxLength={64_000} onChange={event => setEditing({ ...editing, content: event.target.value })}/></label>
      {editing.files.map(file => <details key={file.path}><summary>{file.path}</summary><pre>{file.text}</pre></details>)}
      <div className="writing-actions"><button className="primary">{t.save}</button><button className="button" type="button" onClick={() => setEditing(undefined)}>{t.cancel}</button></div>
    </form>}
    {!editing && !github && <>
      <div className="writing-extension-actions">
        <button className="button" aria-label={t.add} title={t.add} disabled={importing} onClick={() => {
          setError('');
          setEditing({ id: crypto.randomUUID(), kind: 'skill', name: '', description: '', content: '', files: [], enabled: false });
        }}><WritingIcon name="plus"/>{t.newShort}</button>
        <label className="button writing-file" title={t.import}><WritingIcon name="folder"/>{t.importShort}
          <input type="file" aria-label={t.import} disabled={importing} accept=".zip,.md,.mdc,.json,.cursorrules" onChange={event => {
            const file = event.currentTarget.files?.[0]; event.currentTarget.value = '';
            if (file) void runImport(() => importExtensions(file));
          }}/>
        </label>
        <button className="button" aria-label={t.githubImport} title={t.githubImport} disabled={importing}
          onClick={() => { setError(''); setGithub(true); }}>GitHub</button>
      </div>
      {items.length > 0 && <><h3>{t.installedExtensions} · {items.length}</h3><ul className="writing-list" ref={list}>{items.map(item => <li key={item.id} tabIndex={-1} data-reveal={reveal === item.id || undefined}>
          <div className="writing-extension-heading"><strong dir="auto">{item.name}</strong><span>{t[item.kind]}{item.pack && <> · <bdi>{item.pack.name}</bdi></>}</span></div>
          {item.description && <p className="writing-model-note" dir="auto">{item.description}</p>}
          <div className="writing-actions">
            <button className="button" onClick={() => { setError(''); setEditing(item); }}>{t.editExtension}</button>
            <button className="button" onClick={() => void handle(async () => {
              await saveExtensions(profileId, { ...item, enabled: !item.enabled });
              if (item.enabled) onDisable(item.id);
            })}>{item.enabled ? t.disable : t.enable}</button>
            {deleting === item.id ? <>
              <button className="button" onClick={() => void handle(async () => {
                await removeExtension(profileId, item.id);
                onDisable(item.id); setDeleting(undefined);
              })}>{t.confirm}</button>
              <button className="button" onClick={() => setDeleting(undefined)}>{t.cancel}</button>
            </> : <button className="button" onClick={() => setDeleting(item.id)}>{t.remove}</button>}
          </div>
          {commands(item).map((command, index) => <button key={index} className="button" onClick={() => setError(onPrompt(command.prompt) ? '' : t.error)}>{command.name}</button>)}
          {item.enabled && item.kind === 'mcp' && <McpControls key={item.content} content={item.content} t={t} onContext={onContext}/>}
        </li>)}</ul></>}
      <h3>{t.builtInPacks}</h3>
      <div className="writing-packs">{packs.map((pack,index) => {
        const count = pack.skills.filter(item => item.installed).length;
        const open = expanded === pack.name;
        return <div key={pack.name}>
          <div className="writing-pack-row">
            <button className="button writing-pack-name" aria-expanded={open} aria-controls={packId+'-'+index} onClick={() => setExpanded(open ? undefined : pack.name)}>
              <WritingIcon name="chevron"/>
              <span>{pack.label}<small dir="ltr">@{pack.name} · {count}/{pack.skills.length}</small></span>
            </button>
            {manage(pack.label, pack.skills.map(item => item.id), count > 0)}
          </div>
          <DisclosurePanel id={packId+'-'+index} open={open}>{()=>pack.skills.map(item => <div className="writing-pack-row writing-pack-member" key={item.id}>
            <span dir="auto">{item.label}</span>{manage(item.label, [item.id], item.installed)}
          </div>)}</DisclosurePanel>
        </div>;
      })}</div>
      <details className="writing-extension-help">
        <summary>{t.extensionHelp}</summary>
        <p className="writing-model-note">{t.extensionGuide}</p>
        <p className="writing-model-note">{t.extensionPrivacy}</p>
        <p className="writing-model-note">{t.extensionFormats}</p>
        <p className="writing-model-note">{t.extensionLimit}</p>
      </details>
    </>}
    {github && <section className="writing-extension-import" aria-labelledby="writing-extension-import-heading">
      <h3 id="writing-extension-import-heading">{t.githubImport}</h3>
      <p className="writing-model-note">{t.githubImportHint}</p>
      <form autoComplete="off" className="writing-form" onSubmit={event => {
        event.preventDefault();
        const target = path.trim().replace(/\/+$/, '');
        void runImport(async () => {
          const response = await fetch('/api/writing/extension', { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ repository: repository.trim(), commit: commit.trim().toLowerCase(), path: target }) });
          if (!response.ok) throw new Error('GITHUB_IMPORT');
          const files = z.array(z.object({ path: z.string(), text: z.string() })).max(12).parse(await response.json());
          const file = files.find(file => file.path === target || file.path === target + '/SKILL.md');
          if (!file) throw new Error('SKILL_NOT_FOUND');
          return [fromExtensionFile(file.path, file.text, files.filter(item => item !== file).map(item => ({ ...item, path: item.path.slice(target.length + 1) })))];
        });
      }}>
        <input autoFocus autoComplete="off" required placeholder="owner/repository" aria-label="owner/repository" value={repository} onChange={event => setRepository(event.target.value)}/>
        <input autoComplete="off" required placeholder="Commit SHA" aria-label="Commit SHA" pattern="[a-fA-F0-9]{40}" value={commit} onChange={event => setCommit(event.target.value.trim())}/>
        <input autoComplete="off" required placeholder="path/to/skill" aria-label={t.folder} value={path} onChange={event => setPath(event.target.value)}/>
        <div className="writing-actions">
          <button className="button" disabled={importing}>{importing ? t.importing : t.importFromGithub}</button>
          <button className="button" type="button" disabled={importing} onClick={() => { setError(''); setGithub(false); }}>{t.cancel}</button>
        </div>
      </form>
    </section>}
  </section>;
}
