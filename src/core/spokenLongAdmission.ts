import admission from '../../content/corpus/long-listening-admission.json';
import { canExtendListening } from './corpusBounds';

export const qualifiedSourceReviews = admission.records.flatMap(entry => 'sourceReview' in entry && entry.sourceReview ? [entry.sourceReview] : []);

/** Resolve legacy IDs on read without rewriting lessons or records. */
export function qualifiedKnownRoots(roots: Iterable<string>, materials: readonly { rootId: string; sourceId?: string; credit?: { sourceUrl?: string } }[] = []) {
  const seen = new Set(roots);
  for (const entry of admission.records) if ('priorRootIds' in entry && entry.priorRootIds) {
    const ids = [entry.rootId, ...entry.priorRootIds];
    if (ids.some(id => seen.has(id)) || materials.some(material => material.sourceId && entry.priorRootIds.includes(material.sourceId) || material.credit?.sourceUrl === entry.sourceUrl)) for (const id of ids) seen.add(id);
  }
  return seen;
}

type Candidate = { id: string; text: string; wordCount: number; segments: unknown[]; audio: { sha256: string; duration: number; author: string; sourceUrl: string; license: string } };
export const maxQualifiedSpokenWords = Math.max(391, ...admission.records.map(entry => entry.clip.wordCount));
export const maxQualifiedSpokenSeconds = Math.max(196, ...admission.records.map(entry => Math.ceil(entry.clip.duration)));
const inspectedTexts = new Set(admission.records.map(entry => entry.clip.text));
const inspectedIds = new Set(admission.records.map(entry => entry.clip.id));
export const admittedLongText = (text: string) => inspectedTexts.has(text);

/** Admit longer input only for the exact inspected source/audio/segment bytes. */
export function admittedLongClip(clip: Partial<Candidate>) {
  if (!clip.id || !inspectedIds.has(clip.id)) return;
  return admission.records.find(({ clip: expected }) => clip.id === expected.id && clip.text === expected.text
    && clip.wordCount === expected.wordCount && clip.audio?.sha256 === expected.audioSha256
    && clip.audio?.duration === expected.duration && clip.audio?.author === expected.author
    && clip.audio?.sourceUrl === expected.sourceUrl && clip.audio?.license === expected.license
    && JSON.stringify(clip.segments) === JSON.stringify(expected.segments));
}

// A pair of distinct works supporting the same operation establishes the ceiling.
// The index can locate that pair, but only the reviewed records can confirm it.
export function longListeningSupport(locations: ReadonlyMap<string, string>, point: string | undefined, seconds: number) {
  const packages = new Set<string>();
  if (canExtendListening(point, seconds)) {
    const eligible = admission.records.filter(row => row.runtimeTargets.includes(point) && locations.has(row.clip.id));
    const longest = eligible.sort((a, b) => b.clip.duration - a.clip.duration)
      .find(row => eligible.some(other => other.operation === row.operation && other.rootId !== row.rootId));
    const pair = longest && eligible.find(other => other.operation === longest.operation && other.rootId !== longest.rootId);
    if (pair) {
      packages.add(locations.get(longest.clip.id)!);
      packages.add(locations.get(pair.clip.id)!);
      seconds = Math.max(seconds, 196, Math.ceil(longest.clip.duration));
    }
  }
  return { packages, seconds };
}

/** Extend effort only for installed qualified two-root pairs meeting the support condition. */
export function qualifiedLongSeconds(banks: readonly { records: { rootId: string; sourceHash: string; clips: (Candidate & { qualityFlags: string[] })[] }[] }[], point: string | undefined, seconds: number) {
  if (!canExtendListening(point, seconds)) return seconds;
  const verified = new Map<string, string>();
  for (const bank of banks) for (const source of bank.records) for (const clip of source.clips) {
    const admitted = admittedLongClip(clip);
    if (!clip.qualityFlags.length && admitted?.rootId === source.rootId && admitted.sourceHash === source.sourceHash) verified.set(clip.id, source.rootId);
  }
  return longListeningSupport(verified, point, seconds).seconds;
}

// These VOA editions share the same author's extended sprint/marathon teaching analogy.
const sprintEditions = ['voa-article-5596551', 'voa-article-7444324'] as const;
export function listeningWork({ source }: { source: { rootId: string } }) {
  return source.rootId === sprintEditions[1] ? sprintEditions[0] : source.rootId;
}

export function relatedListeningRoots(roots: ReadonlySet<string>): ReadonlySet<string> {
  return sprintEditions.some(root => roots.has(root)) ? new Set([...roots, ...sprintEditions]) : roots;
}
