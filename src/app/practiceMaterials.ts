import type { Attempt, CommunityPackageRecord, Session } from '../data/db';
import { startingBounds, selectableReading } from '../core/corpusBounds';
import { communityCacheName, communityPackageReady } from '../data/communityInstall';
import { listeningSources, practiceInventory, readingSources, readyPracticePacks } from '../data/practicePacks';
import { offlineReadingFiles, readingIndex, withReadingDraw } from '../data/readingIndex';
import { loadRuntimeResources } from '../data/runtimeResources';
import type { ListeningChoice as Choice } from '../data/listeningPicker';
import type { Preferences } from '../shared/preferences';
import { materialPageSize } from '../shared/practiceSelection';

const pickerModules = () => Promise.all([import('virtual:spoken-picker'), import('../data/listeningPicker')]);

// A press can warm public code, never a profile snapshot or a recording.
export async function warmListeningPicker() {
  if (!import.meta.env.PROD || typeof caches === 'undefined') return;
  const prefix = communityCacheName('');
  const stored = (await caches.keys()).filter(name => name.startsWith(prefix));
  if (!stored.length) return;
  const { default: known } = await import('virtual:source-only-packs');
  if (stored.some(name => known[name.slice(prefix.length)] === 'listening')) await pickerModules();
}

async function lessonChoices(packs: CommunityPackageRecord[], skill: 'reading' | 'listening' = 'listening') {
  const choices = new Map<string, Choice>();
  const imported = packs.filter(pack => pack.lessons.some(lesson => lesson.skill === skill && !lesson.mode));
  if (imported.length) {
    const ready = await Promise.all(imported.map(communityPackageReady));
    for (const [index, pack] of imported.entries()) if (ready[index]) {
      for (const lesson of pack.lessons) if (lesson.skill === skill && !lesson.mode) {
        for (const { rootId: value, title } of lesson.materials) choices.set(value, { value, label: `${title} · ${lesson.title.en}`, group: 'community' });
      }
    }
  }
  return choices;
}

async function installedListeningChoices(packs: CommunityPackageRecord[], point: Preferences['listening'], maxSeconds: number) {
  const choices = await lessonChoices(packs);
  if (point !== 'A1' && packs.some(pack => pack.spoken)) {
    const [banks, { qualifiedLongSeconds }, { materialTopic }] = await Promise.all([
      Promise.all([import('../data/spokenCorpora'), loadRuntimeResources()]).then(([module]) => module.verifiedSpokenCorpora(packs)),
      import('../core/spokenLongAdmission'), import('../data/materialTopics'),
    ]);
    const seconds = qualifiedLongSeconds(banks, point, maxSeconds);
    for (const bank of banks) for (const { rootId: value, title: label, clips, sourceHash } of bank.records) {
      if (clips.some(clip => clip.audio.duration <= seconds)) choices.set(value, { value, label, group: materialTopic(value, sourceHash) });
    }
  }
  return choices;
}

// Resolve public labels and the installed key snapshot alongside the history
// rules. Only the final row selection needs the learner's duration limit.
async function prepareListeningIndex(profileId: string, point: Preferences['listening'], selected?: readonly string[]) {
  if (!import.meta.env.PROD || point === 'A1' || typeof caches === 'undefined') return;
  const { hashes } = await practiceInventory(profileId);
  if (!hashes.length) return async () => new Map<string, Choice>();
  if (hashes.length > 512) return;
  const { default: known } = await import('virtual:source-only-packs');
  const sources = await listeningSources(profileId, hashes, known);
  if (!sources) return;
  if (!sources.hashes.length) return (maxSeconds: number) => installedListeningChoices(sources.imports, point, maxSeconds);
  const [[{ default: labels }, module]] = await Promise.all([pickerModules(), loadRuntimeResources()]);
  if (!labels) return;
  return async (maxSeconds: number) => {
    const options = { selected, pageSize: materialPageSize, imports: sources.imports };
    const [bank, lessons] = await Promise.all([
      module.indexedChoices(labels, profileId, sources.hashes, point, maxSeconds, options),
      lessonChoices(sources.imports),
    ]);
    if (bank) return lessons.size ? new Map([...lessons, ...bank]) : bank;
  };
}

async function listeningChoices(profileId: string, point: Preferences['listening'], history: Session[], records: Attempt[], selected?: readonly string[]): Promise<Choice[]> {
  const short = point === 'A1' || point === 'A2' || point === 'B1';
  const completed = history.some(item => item.profileId === profileId && item.lesson.skill === 'listening' && item.status === 'completed'
    && !item.recordsDeleted && item.lesson.generation?.generator === 'corpus-v1' && item.lesson.mode !== 'check');
  const [bundled, practice, indexed] = await Promise.all([
    short ? import('virtual:listening-materials') : undefined,
    completed ? import('../core/corpusPractice') : undefined,
    prepareListeningIndex(profileId, point, selected).catch(() => undefined),
  ]);
  const maxSeconds = practice?.corpusPracticeLimits(history, records, profileId, 'listening', point).maxSeconds ?? startingBounds[point ?? 'B2'].seconds[1];
  const installed = async () => {
    const choices = await indexed?.(maxSeconds).catch(() => undefined);
    if (choices) return choices;
    const packs = await readyPracticePacks(profileId, pack => point !== 'A1' && !!pack.spoken || pack.lessons.some(lesson => lesson.skill === 'listening'), point === 'A1' ? 'lessons' : 'listening');
    return installedListeningChoices(packs, point, maxSeconds);
  };
  const sentences = point === 'A1' && practice?.beginnerSentenceReady(history, records, profileId);
  const rows = bundled?.default.rows.filter(([level, group, , , duration]) => level === point && duration <= maxSeconds && (group !== 'audio-beginner' || sentences)) ?? [];
  const groups = [...new Set(rows.map(row => row[1]))];
  const [choices, available] = await Promise.all([
    installed(),
    navigator.onLine || !groups.length ? undefined : Promise.all([import('../data/offline'), loadRuntimeResources().catch(() => undefined)]).then(async ([{ offlineGroupReady }]) =>
      new Map(await Promise.all(groups.map(async group => [group, await offlineGroupReady(group)] as const)))),
  ]);
  for (const [, group, value, label] of rows) if (!available || available.get(group)) choices.set(value, { value, label, group: 'general' });
  return [...choices.values()].sort((a, b) => a.label.localeCompare(b.label, 'en'));
}

// Only the bundled, complete public catalogue is safe to share between openings.
let publicReading: { index: Awaited<ReturnType<typeof readingIndex>>; point: string; maxWords: number; items: Choice[] } | undefined;

// Keep the picker lightweight. Resolve and verify the actual texts again on Start.
export async function materialChoices(profileId: string, skill: 'reading' | 'listening', preferences: Preferences | undefined, history: Session[], records: Attempt[], selected?: readonly string[]) {
  const full = async () => (await import('./prepareCorpusPractice')).practiceMaterials(profileId, skill, preferences, history, records);
  const point = preferences?.[skill] ?? 'B2';
  if (skill === 'listening') return listeningChoices(profileId, preferences?.listening, history, records, selected);
  const completed = history.some(item => item.profileId === profileId && item.lesson.skill === 'reading' && item.status === 'completed');
  const [index, practice] = await Promise.all([readingIndex().catch(() => undefined), completed ? import('../core/corpusPractice') : undefined]);
  if (!index) return full();
  const maxWords = practice?.corpusPracticeLimits(history, records, profileId, skill, point).maxWords ?? startingBounds[point].words[1];
  const online = navigator.onLine;
  const [installed, available] = await Promise.all([
    readingSources(profileId, index.supplements, maxWords).catch(() => undefined),
    online ? undefined : offlineReadingFiles(index.files).catch(() => undefined),
  ]);
  if (!installed || !online && !available) return full();

  const partial = available && available.size !== index.files.length;
  const bundled = !partial && !installed.entries.length && !installed.imports.length;
  if (bundled && publicReading?.index === index && publicReading.point === point && publicReading.maxWords === maxWords) return publicReading.items;
  const choices = await lessonChoices(installed.imports, 'reading');
  type Row = typeof index.rows[number];
  const projected = ([value, label, group, , ordinary, a1, a2]: Row, subset?: number) => {
    const words = point === 'A1' ? a1 : point === 'A2' ? a2 : subset ?? ordinary;
    if (words && words <= maxWords) return { value, label, group };
  };
  const local = new Map<string, Choice>();
  if (installed.localRoots.size) {
    // A selectable final owner supplies both the label and at least one passage.
    // Only ambiguous overlaps need the earlier texts and the full merge.
    const copies = new Map<string, Choice>();
    for (const row of index.rows) if (installed.localRoots.has(row[0])) {
      const item = projected(row);
      if (item) copies.set(item.value, item);
    }
    const possible = new Set(copies.keys());
    const { materialTopic } = await import('../data/materialTopics');
    const setOwner = (record: import('../core/corpusSchema').Corpus['records'][number]) => {
      if (selectableReading(record, maxWords, point)) {
        possible.add(record.rootId);
        local.set(record.rootId, { value: record.rootId, label: record.title, group: materialTopic(record.rootId, record.sourceHash) });
      } else local.delete(record.rootId);
    };
    for (const bank of installed.entries) {
      if ('local' in bank) bank.local.forEach(setOwner);
      else for (const [root, file, subset] of bank.copies) {
        const complete = file >= 0 && !subset && copies.get(root);
        if (complete) local.set(root, complete);
        else local.delete(root);
      }
    }
    // Public additions cannot introduce beginner passages. Merging cannot
    // supply a missing A1/A2 review if none of the owners has one.
    const beginner = point === 'A1' || point === 'A2';
    const unresolved = [...installed.localRoots].filter(root => !local.has(root) && (!beginner || possible.has(root)));
    if (unresolved.length) {
      const selected = await withReadingDraw((manifest, draw) =>
        draw.selectedBooks(manifest, profileId, maxWords, unresolved, online, { point, picker: installed }));
      if (!selected) return full();
      selected.records.forEach(setOwner);
    }
  }
  function addLocal(value: string) {
    const item = local.get(value);
    if (item) choices.set(value, item);
  }
  const missing = new Map<string, Row>();
  const add = (row: Row, subset?: number) => {
    if (installed.localRoots.has(row[0])) return addLocal(row[0]);
    const item = projected(row, subset);
    if (item) choices.set(item.value, item);
  };
  for (const row of index.rows) {
    if (partial && !available.has(row[3])) missing.set(row[0], row);
    else add(row);
  }
  for (const bank of installed.entries) {
    if ('local' in bank) {
      for (const record of bank.local) addLocal(record.rootId);
      continue;
    }
    let extra = 0;
    for (const [root, file, , minimum] of bank.copies) {
      if (file >= 0) {
        const row = partial && missing.get(root);
        if (row) add(row, minimum);
        continue;
      }
      const record = bank.records[extra];
      if (!record || record[0] !== root) continue;
      extra++;
      if (installed.localRoots.has(root)) { addLocal(root); continue; }
      const [value, label, , group, rows] = record;
      if (point !== 'A1' && point !== 'A2' && rows.some(([, words, , , , limits]) => words <= maxWords && (!limits || limits.includes(maxWords))
        && (words >= 120 || point !== 'C1' && point !== 'C2'))) choices.set(value, { value, label, group });
    }
  }
  if (point === 'A1') {
    const { default: sentences } = await import('../../public/audio/a1-sentences/SENTENCES.json');
    for (const source of sentences) choices.set(source.rootId, { value: source.rootId, label: source.title, group: 'general' });
  }
  const items = [...choices.values()].sort((a, b) => a.label.localeCompare(b.label, 'en'));
  if (bundled) publicReading = { index, point, maxWords, items };
  return items;
}
