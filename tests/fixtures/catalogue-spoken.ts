import { readFileSync } from 'node:fs';
import { strFromU8, unzipSync } from 'fflate';
import catalogue from '../../content/source-packs.json';
import { spokenCorpusSchema, type SpokenCorpus } from '../../src/core/spokenCorpus';

/** Gather installed-form recordings that can support the tested operation across archives. */
export function catalogueSpokenBanks(supports: (text: string) => boolean): SpokenCorpus[] {
  const banks: SpokenCorpus[] = [];
  for (const entry of catalogue.packs.filter(pack => pack.skill === 'listening')) {
    const member = unzipSync(readFileSync('public' + entry.path), { filter: file => file.name === 'spoken.json' })['spoken.json'];
    const raw: SpokenCorpus = JSON.parse(strFromU8(member));
    const bank = spokenCorpusSchema.parse({ ...raw, communityPackageId: entry.sha256, records: raw.records.map(source => ({
      ...source, clips: source.clips.map(clip => ({
        ...clip, audio: { ...clip.audio, src: clip.audio.src.replace(/^media\//, `/audio/community-${entry.sha256}/`) },
      })),
    })) });
    const records = bank.records.map(source => ({ ...source, clips: source.clips.filter(clip => !clip.qualityFlags.length && supports(clip.text)) }))
      .filter(source => source.clips.length);
    if (records.length) banks.push({ ...bank, records });
  }
  return banks;
}
