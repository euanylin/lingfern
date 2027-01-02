import { z } from 'zod';
import { recordingSchema, sourceCreditSchema } from '../shared/content';
import { corpusLanguageSchema, corpusSchema, matchingEdition, validCorpusLanguage, validStoredCorpusSource } from './corpusSchema';
import { admittedLongClip, maxQualifiedSpokenWords, maxQualifiedSpokenSeconds } from './spokenLongAdmission';
import topicExpansionShortListening from '../../content/corpus/topic-expansion-short-listening.json';

const segmentSchema = z.object({ start: z.number().int().nonnegative(), end: z.number().int().positive(), text: z.string().min(1).max(12000), audioStart: z.number().nonnegative(), audioEnd: z.number().positive() }).strict();
const clipSchema = z.object({
  id: z.string().regex(/^[a-f0-9]{64}$/), text: z.string().min(1).max(12000), wordCount: z.number().int().min(8).max(maxQualifiedSpokenWords),
  audio: recordingSchema.extend({ src: z.string().regex(/^(?:media\/[a-z0-9-]+\.mp3|\/audio\/community-[a-f0-9]{64}\/[a-z0-9-]+\.mp3)$/), duration: z.number().positive().max(maxQualifiedSpokenSeconds), synthetic: z.literal(false).optional() }),
  language: corpusLanguageSchema.optional(),
  audioSourceId: z.string().min(1).max(120), credit: sourceCreditSchema,
  qualityFlags: z.array(z.string().min(1).max(500)).max(20).default(['Quality audit missing; updated source metadata required.']),
  segments: z.array(segmentSchema).min(1).max(100), reviewStatus: z.literal('pending'), processing: z.string().min(1).max(2000),
}).strict().superRefine((clip, ctx) => {
  let end = 0, time = 0;
  if ((clip.wordCount > 180 || clip.audio.duration > 91) && !admittedLongClip(clip)) ctx.addIssue({ code: 'custom', message: 'Unqualified long listening source/audio' });
  if (!validCorpusLanguage(clip.text, clip.language)) ctx.addIssue({ code: 'custom', message: 'Invalid language token source range' });
  if (clip.text.trim().split(/\s+/).length !== clip.wordCount) ctx.addIssue({ code: 'custom', message: 'Clip word count mismatch' });
  for (const segment of clip.segments) {
    if (segment.start < end || segment.end <= segment.start || segment.end > clip.text.length || clip.text.slice(segment.start, segment.end) !== segment.text
        || /[\p{L}\p{N}]/u.test(clip.text.slice(end, segment.start)) || segment.audioStart < time || segment.audioEnd <= segment.audioStart || segment.audioEnd > clip.audio.duration
        || /[a-z][a-z]/i.test(clip.text.slice(Math.max(0, segment.start - 1), segment.start + 1))
        || /[a-z][a-z]/i.test(clip.text.slice(Math.max(0, segment.end - 1), segment.end + 1)))
      ctx.addIssue({ code: 'custom', message: 'Invalid source/audio segment' });
    end = segment.end; time = segment.audioEnd;
  }
  if (/[\p{L}\p{N}]/u.test(clip.text.slice(end))) ctx.addIssue({ code: 'custom', message: 'Unmatched transcript words' });
});

type ShortListeningAdmission = {
  id: string; rootId: string; sourceHash: string; sourceUrl: string; text: string;
  audio: Pick<z.infer<typeof clipSchema>['audio'], 'sha256' | 'duration' | 'author' | 'sourceUrl' | 'license'> & { previousSha256?: string };
  segments: z.infer<typeof segmentSchema>[];
};
const shortListeningAdmissions: readonly ShortListeningAdmission[] = topicExpansionShortListening.records;
const shortListeningById = new Map(shortListeningAdmissions.map(row => [row.id, row]));

function admittedShortListening(source: { id: string; rootId: string; sourceHash?: string; originalUrl: string; downloadUrl: string; licenceUrl: string }, clip: z.infer<typeof clipSchema>) {
  const expected = shortListeningById.get(clip.id);
  return !!expected && source.id === expected.rootId.replace('voa-article-', 'voa-') && source.rootId === expected.rootId
    && source.sourceHash === expected.sourceHash && source.originalUrl === expected.sourceUrl && source.downloadUrl === expected.sourceUrl
    && source.licenceUrl === 'https://learningenglish.voanews.com/p/6861.html' && clip.credit.sourceUrl === expected.sourceUrl
    && clip.text === expected.text && clip.audio.duration === expected.audio.duration
    && (clip.audio.sha256 === expected.audio.sha256 || clip.audio.sha256 === expected.audio.previousSha256)
    && clip.audio.author === expected.audio.author && clip.audio.sourceUrl === expected.audio.sourceUrl && clip.audio.license === expected.audio.license
    && clip.audio.synthetic === false && !clip.qualityFlags.length && clip.segments.length === expected.segments.length
    && clip.segments.every((segment, index) => {
      const pinned = expected.segments[index];
      return segment.start === pinned.start && segment.end === pinned.end && segment.text === pinned.text
        && segment.audioStart === pinned.audioStart && segment.audioEnd === pinned.audioEnd;
    });
}

export const storedSpokenCorpusSchema = z.object({ version: z.literal(1), communityPackageId: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  records: z.array(corpusSchema.shape.records.element.omit({ passages: true }).extend({ clips: z.array(clipSchema).min(1).max(100) })).min(1).max(40),
}).strict().superRefine((bank, ctx) => {
  if (bank.records.some(source => !validStoredCorpusSource(source))) ctx.addIssue({ code: 'custom', message: 'Mismatched official source provenance' });
  if (bank.records.some(source => source.clips.some(clip => {
    if (!source.id.startsWith('jfk-') && !source.id.startsWith('eisenhower-') && clip.wordCount <= 180 && clip.audio.duration <= 91) return false;
    const admitted = admittedLongClip(clip);
    return !admitted || admitted.rootId !== source.rootId || admitted.sourceHash !== source.sourceHash || admitted.sourceUrl !== source.originalUrl
      || admitted.textLicence !== source.licence || admitted.textLicenceUrl !== source.licenceUrl || !source.attribution.startsWith(admitted.textAttributionPrefix);
  }))) ctx.addIssue({ code: 'custom', message: 'Long listening source identity mismatch' });
  if (bank.records.some(source => !source.id.startsWith('fleurs-') && source.clips.some(clip => clip.wordCount < 30 && !admittedShortListening(source, clip)))) ctx.addIssue({ code: 'custom', message: 'Short listening requires a verified sentence source' });
  const ids = bank.records.flatMap(record => record.clips.map(clip => clip.id));
  if (new Set(bank.records.map(record => record.id)).size !== bank.records.length || new Set(ids).size !== ids.length || new Set(bank.records.map(record => record.rootId)).size !== bank.records.length) ctx.addIssue({ code: 'custom', message: 'Duplicate spoken sources/roots/clips' });
  if (bank.records.some(record => record.clips.some(clip => bank.communityPackageId
    ? !clip.audio.src.startsWith(`/audio/community-${bank.communityPackageId}/`) : !clip.audio.src.startsWith('media/')))) ctx.addIssue({ code: 'custom', message: 'Audio must belong to this package' });
});
export const spokenCorpusSchema = storedSpokenCorpusSchema.refine(({ records }) => records.every(matchingEdition),
  'Mismatched official source provenance');
export type SpokenCorpus = z.infer<typeof spokenCorpusSchema>;

// Only approved metadata changes may give the same recording two digests.
type RecordingSource = SpokenCorpus['records'][number];
export function matchingRecordingEdition(source: RecordingSource, clip: RecordingSource['clips'][number], previous: boolean, other: string) {
  const expected = shortListeningById.get(clip.id)?.audio;
  if (!expected) return clip.wordCount >= 30 && clip.audio.sha256 === other;
  const prior = expected.previousSha256 ?? expected.sha256;
  return admittedShortListening(source, clip) && clip.audio.sha256 === (previous ? prior : expected.sha256)
    && other === (previous ? expected.sha256 : prior);
}

// Bound combined catalogue, retained and custom banks during generation.
export { maxInstalledCorpusBanks as maxInstalledSpokenBanks } from './corpusLimits';
