import { treeForms, type TreeForm } from '../shared/tree-diagram';
import { treeEngineModes, type TreeEnginePreference } from './treeEngines';

// Keep the original constituency key. Other forms and profiles are independent.
const changed = 'lingfern-tree-engine';
const key = (profileId: string, form: TreeForm) =>
  (form === 'constituency' ? 'lingfern:tree-engine:' : `lingfern:tree-engine-${form}:`) + profileId;

export function treeEngineMode(profileId: string, form: TreeForm = 'constituency'): TreeEnginePreference {
  try {
    const mode = localStorage.getItem(key(profileId, form));
    return treeEngineModes(form).find(value => value === mode) ?? 'auto';
  } catch { return 'auto'; }
}

export function saveTreeEngineMode(profileId: string, mode: TreeEnginePreference, form: TreeForm = 'constituency') {
  if (mode !== 'auto' && !treeEngineModes(form).includes(mode)) throw Error('TREE_MODE');
  const name = key(profileId, form);
  // Only an explicit reset enables automatic selection. Stanza is a choice too.
  if (mode === 'auto') localStorage.removeItem(name);
  else localStorage.setItem(name, mode);
  window.dispatchEvent(new CustomEvent(changed, { detail: name }));
}

export function clearTreeEngineModes(profileId: string) {
  for (const form of treeForms) saveTreeEngineMode(profileId, 'auto', form);
}

export function watchTreeEngine(change: (matches: (profileId: string, form: TreeForm) => boolean) => void) {
  function onChange(event: Event) {
    const name = event instanceof CustomEvent ? event.detail : (event as StorageEvent).key;
    if (name && !name.startsWith('lingfern:tree-engine')) return;
    change((profileId, form) => !name || name === key(profileId, form));
  }
  window.addEventListener(changed, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(changed, onChange);
    window.removeEventListener('storage', onChange);
  };
}
