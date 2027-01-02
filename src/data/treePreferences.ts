import { sha256Hex } from '../shared/digest';
import Dexie from 'dexie';
import { z } from 'zod';
import { canonicalJson } from '../shared/sync';
import { presetId, presetName, treeConfiguration, treePreset, type SavedPreset } from '../shared/treePreset';
import { syntaxForms, type Mode } from '../shared/tree-theory';
import { db, settings, syncClocks, syncEvents } from './tables';
import { appendSyncEvent, readSyncEvents } from './sync';

// Keep the retired default field readable in existing profiles without applying it to new trees.
const localSchema = z.strictObject({
  default:treeConfiguration.optional(),
  presets:z.array(treeConfiguration.extend({name:z.string().trim().min(1).max(48)})).max(36),
  disabled:z.array(z.string().min(1).max(80)).max(32),
  custom:z.string().max(3000).optional(),customEnabled:z.boolean().optional(),
});
export type TreePreferences = Omit<z.infer<typeof localSchema>,'presets'> & {presets:SavedPreset[]};
export const emptyPreferences: TreePreferences = {presets:[],disabled:[]};
type Configuration = z.infer<typeof treeConfiguration>;

// Match persisted settings regardless of key order or omitted optional fields.
function settingsKey(value:Configuration | SavedPreset | TreePreferences) {
  return canonicalJson(JSON.parse(JSON.stringify(value)));
}

export function presetConfigKey({theory,display,language}:Configuration) {
  return settingsKey({theory,display,language});
}
export function matchingPreset(presets:SavedPreset[],config:Configuration) {
  const key = presetConfigKey(config);
  return presets.findLast(preset=>presetConfigKey(preset)===key);
}

function presetScope({theory}:Configuration) {
  return theory.mode === 'syntax' ? syntaxForms[theory.framework] : 'morphology';
}
const key = (profileId:string,mode:Mode) => 'profile:'+profileId+':treeTheory:'+mode;

async function legacyPreset(preset:z.infer<typeof localSchema>['presets'][number]) {
  return { ...preset, id: await sha256Hex(canonicalJson(preset)) };
}

async function load(profileId:string,mode:Mode) {
  const row = await settings.get(key(profileId,mode));
  const local = localSchema.parse(row ? JSON.parse(row.value) : emptyPreferences);
  if (local.default && local.default.theory.mode !== mode || local.presets.some(p=>p.theory.mode !== mode)) throw Error('TREE_MODE');
  const legacy = local.presets.length ? await Dexie.waitFor(Promise.all(local.presets.map(legacyPreset))) : [];
  const active = new Map(legacy.map(p=>[p.id,p]));
  const removed = new Set<string>();
  const recorded = new Set<string>();
  // Logical clock order resolves concurrent renames. A deletion is final for this ID,
  // even when an offline device later uploads a rename.
  for (const event of await readSyncEvents(profileId,db,['tree_preset'])) {
    if (event.type !== 'tree_preset' || event.payload.mode !== mode) continue;
    const change = event.payload;
    recorded.add(change.id);
    if ('remove' in change) {
      active.delete(change.id);
      removed.add(change.id);
    } else if (!removed.has(change.id)) active.set(change.id,{...change.preset,id:change.id});
  }
  return {preferences:{...local,presets:[...active.values()]},recorded};
}

export async function readPreferences(profileId:string,mode:Mode): Promise<TreePreferences> {
  return db.transaction('r',settings,syncEvents,async()=> (await load(profileId,mode)).preferences);
}

async function store(profileId:string,mode:Mode,previous:Awaited<ReturnType<typeof load>>,next:TreePreferences) {
  const old = new Map(previous.preferences.presets.map(p=>[p.id,p]));
  const local = localSchema.parse({...next,presets:[]});
  if (local.default && local.default.theory.mode !== mode) throw Error('TREE_MODE');
  const ids = new Set<string>();
  for (const {id,...preset} of next.presets) {
    if (ids.has(id) || !old.has(id) && previous.recorded.has(id)) throw Error('TREE_DRAFT_CHANGED');
    ids.add(presetId.parse(id));
    const prior = old.get(id);
    const unchanged = prior && settingsKey(prior)===settingsKey({...preset,id});
    if (unchanged && previous.recorded.has(id)) continue;
    // Never migrate a credential-like legacy name. It remains editable on this device.
    if (unchanged && !presetName.safeParse(preset.name).success) {
      local.presets.push(preset);
      continue;
    }
    const safe = treePreset.parse(preset);
    if (safe.theory.mode !== mode) throw Error('TREE_MODE');
    if (prior?.name !== safe.name && next.presets.some(p=>p.id!==id && p.name.trim()===safe.name
      && presetScope(p)===presetScope(safe))) throw Error('TREE_PRESET_NAME');
    await appendSyncEvent(profileId,{type:'tree_preset',payload:{mode,id,preset:safe}});
  }
  for (const id of old.keys()) if (!ids.has(id)) {
    await appendSyncEvent(profileId,{type:'tree_preset',payload:{mode,id,remove:true}});
  }
  await settings.put({key:key(profileId,mode),value:JSON.stringify(local)});
}

export async function requireTreeProfile(profileId: string) {
  const active = await settings.get('activeProfile');
  if (active && active.value !== profileId || !await db.table('profiles').get(profileId)) throw Error('TREE_DRAFT_SCOPE_CHANGED');
}

export async function writePreferences(profileId:string,mode:Mode,before:TreePreferences,after:TreePreferences) {
  return db.transaction('rw',[settings,'profiles',syncEvents,syncClocks],async () => {
    await requireTreeProfile(profileId);
    const previous = await load(profileId,mode);
    if (settingsKey(previous.preferences) !== settingsKey(before)) throw Error('TREE_DRAFT_CHANGED');
    await store(profileId,mode,previous,JSON.parse(JSON.stringify(after)));
    return (await load(profileId,mode)).preferences;
  });
}

// Called before the normal sync bootstrap marker, including on already paired profiles.
export async function migrateTreePresets(profileId:string) {
  for (const mode of ['syntax','morphology'] as const) {
    const row = await settings.get(key(profileId,mode));
    if (!row) continue;
    let local;
    try { local=localSchema.safeParse(JSON.parse(row.value)); } catch { continue; }
    if (!local.success || local.data.default && local.data.default.theory.mode !== mode
      || local.data.presets.some(p=>p.theory.mode !== mode)
      || !local.data.presets.some(p=>presetName.safeParse(p.name).success)) continue;
    const previous = await load(profileId,mode);
    await store(profileId,mode,previous,previous.preferences);
  }
}
