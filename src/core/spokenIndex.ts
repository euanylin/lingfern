import { topicSchema } from '../shared/content';
import { corpusEffort, interestHits } from './corpusPractice';
import { spokenCapabilities, type SpokenCorpus } from './spokenCorpus';
import { admittedLongClip } from './spokenLongAdmission';

type Clip = [id: string, duration: number, traits: number, hits: string, effort: number, longLevels?: string[]];
type SpokenRows = [root: string, clips: Clip[]][];
export type SpokenIndex = {
  banks: [hash: string, digest: string, long: boolean, rows: SpokenRows][];
  traits: ReturnType<ReturnType<typeof spokenCapabilities>>[];
};

// Reuse the same operation tests for the public build and locally imported banks.
export function spokenProjection(traits: SpokenIndex['traits']) {
  const describe = spokenCapabilities();
  const patterns = new Map(traits.map((row, i) => [JSON.stringify(row), i]));
  return (hash: string, digest: string, records: SpokenCorpus['records']): SpokenIndex['banks'][number] => {
    const rows: SpokenRows = [];
    let long = false;
    for (const source of records) {
      const items: SpokenRows[number][1] = [];
      for (const clip of source.clips) {
        if (clip.qualityFlags.length) continue;
        const pattern = describe({ source, clip, packageId: hash });
        const key = JSON.stringify(pattern);
        if (!patterns.has(key)) patterns.set(key, traits.push(pattern) - 1);
        const hits = topicSchema.options.map(topic => interestHits(source.title, clip.text, topic).toString(16)).join('');
        const admitted = admittedLongClip(clip);
        if (admitted) long = true;
        const row: Clip = [clip.id, clip.audio.duration, patterns.get(key)!, hits, corpusEffort(clip.text, clip.audio.duration)];
        if (clip.audio.duration > 91 || clip.wordCount > 180) row.push(admitted!.runtimeTargets);
        items.push(row);
      }
      rows.push([source.rootId, items]);
    }
    return [hash, digest, long, rows];
  };
}
