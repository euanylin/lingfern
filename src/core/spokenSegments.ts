import type { z } from 'zod';

type Recording = {
  text: string; audio: { duration: number };
  segments: { start: number; end: number; text: string; audioStart: number; audioEnd: number }[];
};

export function validateAudioTextSegments(source: Recording, ctx: z.RefinementCtx) {
  let end = 0, time = 0;
  for (const segment of source.segments) {
    if (segment.start < end || segment.end <= segment.start || segment.end > source.text.length || source.text.slice(segment.start, segment.end) !== segment.text
      || source.text.slice(end, segment.start).trim() || segment.audioStart < time || segment.audioEnd <= segment.audioStart || segment.audioEnd > source.audio.duration)
      ctx.addIssue({ code: 'custom', message: 'Invalid audio/text segment' });
    end = segment.end; time = segment.audioEnd;
  }
  if (source.text.slice(end).trim()) ctx.addIssue({ code: 'custom', message: 'Unmatched transcript' });
}
export function validateSentenceSegments(source: Recording, ctx: z.RefinementCtx) {
  if (source.text.split(/\s+/).length > 60) ctx.addIssue({ code: 'custom', message: 'Invalid beginner source' });
  validateAudioTextSegments(source, ctx);
}
