import { SettingsPicker } from '../SettingsPicker';
import { McpControls } from './McpControls';
import { useLayoutEffect, useRef, useState } from 'react';
import { fromExtensionFile, importExtensions, removeExtension, saveExtensions, type ExtensionKind, type WritingExtension } from './extensionStore';
import { z } from 'zod';
import type { WritingCopy } from './copy';
import { builtInSkills } from './builtInSkills';
import { researchSkills, researchTitle } from './researchSkills';
import type { Locale } from '../../shared/locale';

function commands(item: WritingExtension) {
  if (item.kind !== 'plugin' || !item.enabled) return [];
  try { return z.object({ commands: z.array(z.object({ name: z.string().max(100), prompt: z.string().max(8000) })).max(30) }).parse(JSON.parse(item.content)).commands; }
  catch { return []; }
}

export function Extensions({ profileId, locale, items, t, onDone, active, setActive, onContext, onPrompt }: {
  profileId: string; locale: Locale; items: WritingExtension[]; t: WritingCopy; onDone: () => void; active: string[]; setActive: (ids: string[]) => void; onContext: (value: string) => void; onPrompt: (value: string) => boolean;
}) {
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
      setReveal(imported[0].id);
    } catch { setError(t.extensionImportError); }
    finally { setImporting(false); }
  }

  function skillToggle(id: string, label?: string) {
    return <label className="writing-check"><input type="checkbox" checked={active.includes(id)} aria-label={label && t.useInChat + ' · ' + label}
      onChange={event => setActive(event.target.checked ? [...active, id] : active.filter(item => item !== id))}/> {t.useInChat}</label>;
  }

  return <section className="writing-extensions" aria-label={t.extensions}>
    <p className="writing-model-note">{t.extensionGuide}</p>
    <details className="writing-builtin-skills">
      <summary>{t.builtInSkills.title}</summary>
      <ul className="writing-list">{builtInSkills.map(({ id, purpose }) => <li key={id} data-builtin-skill={purpose}>
        <strong>{t.builtInSkills[purpose]}</strong>
        {skillToggle(id, t.builtInSkills[purpose])}
      </li>)}</ul>
      {builtInSkills.some(item => active.includes(item.id)) && <button className="primary" onClick={onDone}>{t.backToChat}</button>}
    </details>
    <details className="writing-research-skills">
      <summary>{t.researchSkills}</summary>
      <p className="writing-model-note">{t.researchSkillsGuide}</p>
      <ul className="writing-list">{researchSkills.map(skill => {
        const title = researchTitle(skill, locale);
        return <li key={skill.id} data-research-skill={skill.name}>
          <strong dir="auto">{title}</strong>
          {skillToggle(skill.id, title)}
        </li>;
      })}</ul>
      {researchSkills.some(item => active.includes(item.id)) && <button className="primary" onClick={onDone}>{t.backToChat}</button>}
    </details>
    <div className="writing-actions">
      <button className="button" disabled={!!editing} onClick={() => setEditing({ id: crypto.randomUUID(), kind: 'skill', name: '', description: '', content: '', files: [], enabled: false })}>{t.add}</button>
      <label className="button writing-file">{t.import}<input type="file" disabled={importing} accept=".zip,.md,.mdc,.json,.cursorrules" onChange={event => {
        const file = event.currentTarget.files?.[0]; event.currentTarget.value = '';
        if (file) void runImport(() => importExtensions(file));
      }}/></label>
    </div>
    <p className="writing-model-note"><bdi>SKILL.md · ZIP · MD · MDC · JSON · .cursorrules</bdi><br/>{t.extensionLimit}</p>
    {importing && <p className="writing-model-note" role="status">{t.importing}</p>}
    {error && <p className="error" role="alert" tabIndex={-1} ref={alert}>{error}</p>}
    {editing && <form autoComplete="off" key={editing.id} className="writing-form writing-extension-editor" onSubmit={event => {
      event.preventDefault();
      void handle(async () => { await saveExtensions(profileId, editing); setEditing(undefined); setReveal(editing.id); });
    }}>
      <SettingsPicker variant="field" label={t.extensionType} value={editing.kind} onChange={kind => setEditing({ ...editing, kind: kind as ExtensionKind })}
        options={(['skill', 'rule', 'plugin', 'mcp'] as const).map(value => ({ value, label: t[value] }))}/>
      <label>{t.extensionName}<input autoFocus autoComplete="off" required value={editing.name} maxLength={150} onChange={event => setEditing({ ...editing, name: event.target.value })}/></label>
      <label>{t.extensionDescription}<input autoComplete="off" value={editing.description} maxLength={1024} onChange={event => setEditing({ ...editing, description: event.target.value })}/></label>
      <label>{t.extensionContent}<textarea autoComplete="off" required value={editing.content} maxLength={64_000} onChange={event => setEditing({ ...editing, content: event.target.value })}/></label>
      {editing.files.map(file => <details key={file.path}><summary>{file.path}</summary><pre>{file.text}</pre></details>)}
      <div className="writing-actions"><button className="primary">{t.save}</button><button className="button" type="button" onClick={() => setEditing(undefined)}>{t.cancel}</button></div>
    </form>}
    {items.length > 0 && <ul className="writing-list" ref={list}>{items.map(item => <li key={item.id} tabIndex={-1} data-reveal={reveal === item.id || undefined}>
      <div className="writing-extension-heading"><strong dir="auto">{item.name}</strong><span>{t[item.kind]}</span></div>
      {item.description && <p className="writing-model-note" dir="auto">{item.description}</p>}
      <div className="writing-actions">
        <button className="button" disabled={!!editing} onClick={() => setEditing(item)}>{t.editExtension}</button>
        <button className="button" disabled={editing?.id === item.id} onClick={() => void handle(async () => {
          await saveExtensions(profileId, { ...item, enabled: !item.enabled });
          if (item.enabled) setActive(active.filter(id => id !== item.id));
        })}>{item.enabled ? t.disable : t.enable}</button>
        <button className="button" disabled={editing?.id === item.id} onClick={() => void handle(async () => {
          await removeExtension(profileId, item.id);
          setActive(active.filter(id => id !== item.id));
        })}>{t.remove}</button>
      </div>
      {commands(item).map((command, index) => <button key={index} className="button" onClick={() => setError(onPrompt(command.prompt) ? '' : t.error)}>{command.name}</button>)}
      {item.enabled && item.kind === 'mcp' && <McpControls key={item.content} content={item.content} t={t} onContext={onContext}/>}
      {item.enabled && (item.kind === 'skill' || item.kind === 'rule') && <>{skillToggle(item.id)}
        {active.includes(item.id) && <button className="primary" onClick={onDone}>{t.backToChat}</button>}
      </>}
    </li>)}</ul>}
    <section className="writing-extension-import" aria-labelledby="writing-extension-import-heading">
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
        <input autoComplete="off" required placeholder="owner/repository" aria-label="owner/repository" value={repository} onChange={event => setRepository(event.target.value)}/>
        <input autoComplete="off" required placeholder="Commit SHA" aria-label="Commit SHA" pattern="[a-fA-F0-9]{40}" value={commit} onChange={event => setCommit(event.target.value.trim())}/>
        <input autoComplete="off" required placeholder="path/to/skill" aria-label={t.folder} value={path} onChange={event => setPath(event.target.value)}/>
        <button className="button" disabled={importing}>{importing ? t.importing : t.importFromGithub}</button>
      </form>
    </section>
  </section>;
}
