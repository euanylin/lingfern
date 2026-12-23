import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { unzipSync, zipSync } from 'fflate';
import { expect } from 'vitest';
import type { Corpus } from '../../src/core/corpus';
import { spokenCorpusSchema, type SpokenCorpus } from '../../src/core/spokenCorpus';
import { admittedLongClip } from '../../src/core/spokenLongAdmission';
import { inspectCommunityPack } from '../../src/data/communityPack';
import { reviewedExcerpts, reviewedReading } from '../../src/data/corpus';

type ListeningInputs = readonly (readonly [path: string, hash: string])[];
type ReadingScope = {
  rootId: string; sourceHash: string; text: string; textSha256: string;
  nativeScope: { canonicalSha256: string; start: number; end: number };
};
type Review = { rootId: string; excludedSpans: { start: number; end: number; sha256: string }[] };

export const sha256 = (value: string | Uint8Array) => createHash('sha256').update(value).digest('hex');

async function checkedPack(path: string, hash: string) {
  const bytes = new Uint8Array(readFileSync(path));
  expect(sha256(bytes)).toBe(hash);
  const pack = await inspectCommunityPack(bytes);
  expect(pack.lessons).toEqual([]);
  return pack;
}

export async function readingFixture(path: string, hash: string, maxWords: number) {
  const { corpus } = await checkedPack(path, hash);
  if (!corpus) throw new Error(`Missing reading corpus in ${path}`);
  return { ...corpus, records: await reviewedReading(corpus.records, maxWords) };
}

export function listeningFixtures(inputs: ListeningInputs) {
  return Promise.all(inputs.map(async ([path, hash]) => {
    const { spoken } = await checkedPack(path, hash);
    if (!spoken) throw new Error(`Missing listening corpus in ${path}`);
    const records = await Promise.all(spoken.records.map(async source => ({
      ...source, clips: await reviewedExcerpts(source, source.clips),
    })));
    return { ...spoken, records };
  }));
}

export function expectOriginalPassages(corpus: Corpus, scopes: ReadingScope[]) {
  expect(corpus.records).toHaveLength(2);
  const policies = JSON.parse(readFileSync('content/corpus/gutenberg.json', 'utf8')).records;
  for (const scope of scopes) {
    const source = corpus.records.find(r => r.rootId === scope.rootId)!;
    expect(source.sourceHash).toBe(scope.sourceHash);
    const policy = policies.find((r: { rootId: string }) => r.rootId === source.rootId);
    expect(source.permissionReview).toBe(policy.permissionReview);
    expect(source.licence).toBe(policy.licence);
    expect(source.passages[0].text).toBe(scope.text);
    expect(source.passages[0].id).toBe(scope.textSha256);
    const raw = readFileSync(`content/corpus/raw/pg${source.id.slice(10)}.txt`, 'utf8');
    expect(sha256(raw)).toBe(scope.sourceHash);
    const body = raw.slice(raw.indexOf('\n', raw.indexOf('*** START OF')), raw.indexOf('*** END OF'))
      .replace(/\r/g, '').normalize('NFC').split(/\n\s*\n/).map(p => p.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n\n');
    const { start, end, canonicalSha256 } = scope.nativeScope;
    expect(sha256(body)).toBe(canonicalSha256);
    expect(body.slice(start, end)).toBe(scope.text);
    expect(body.slice(start - 2, start)).toBe('\n\n');
    expect(body.slice(end, end + 2)).toBe('\n\n');
  }
}

export async function expectTranscriptBindings(banks: SpokenCorpus[], reviews: Review[]) {
  expect(banks.every(bank => bank.records[0].clips.length === 1)).toBe(true);
  for (const bank of banks) {
    const source = bank.records[0], clip = source.clips[0], entry = admittedLongClip(clip)!;
    expect(entry.rootId).toBe(source.rootId);
    expect(admittedLongClip({ text: clip.text })).toBeUndefined();
    // A text match alone cannot qualify a recording.
    if (!source.originalText!.includes(clip.text)) expect(await reviewedExcerpts(source, [{ text: clip.text }])).toEqual([]);
    for (const edit of [{ rootId: 'wikipedia-article-1' }, { sourceHash: 'f'.repeat(64) }, { originalText: source.originalText + ' Changed.' }]) {
      expect(await reviewedExcerpts({ ...source, ...edit }, [clip])).toEqual([]);
    }
    const { excludedSpans } = reviews.find(r => r.rootId === source.rootId)!;
    expect(excludedSpans.length).toBeGreaterThan(0);
    const held = excludedSpans[0];
    expect(await reviewedExcerpts(source, [{ text: source.originalText!.slice(held.start, held.end) }])).toEqual([]);
    if (!('spokenTranscript' in entry) || !entry.spokenTranscript) throw Error('Missing source binding');
    const { start } = entry.spokenTranscript.sourceRanges[0];
    const prior = [...excludedSpans];
    excludedSpans.push({ start, end: start + 10, sha256: sha256(source.originalText!.slice(start, start + 10)) });
    try { expect(await reviewedExcerpts(source, [clip])).toEqual([]); }
    finally { excludedSpans.splice(0, excludedSpans.length, ...prior); }
    const edits: ((copy: typeof clip) => void)[] = [
      copy => { copy.text += ' Added.'; },
      copy => { copy.audio.sha256 = 'f'.repeat(64); },
      copy => { copy.segments[0].audioStart += .01; },
    ];
    for (const edit of edits) {
      const copy = structuredClone(clip);
      edit(copy);
      expect(admittedLongClip(copy)).toBeUndefined();
      expect(spokenCorpusSchema.safeParse({ ...bank, records: [{ ...source, clips: [copy] }] }).success).toBe(false);
      if (!source.originalText!.includes(copy.text)) expect(await reviewedExcerpts(source, [copy])).toEqual([]);
    }
  }
}

export async function expectSourceChangeRejected(inputs: ListeningInputs) {
  const suffix = ' Changed outside the selected context.';
  for (const bank of await listeningFixtures(inputs)) {
    const source = bank.records[0];
    expect(await reviewedExcerpts({ ...source, originalText: source.originalText + suffix }, source.clips)).toEqual([]);
  }
  for (const [path] of inputs) {
    const files = unzipSync(new Uint8Array(readFileSync(path)));
    const spoken = JSON.parse(new TextDecoder().decode(files['spoken.json']));
    spoken.records[0].originalText += suffix;
    files['spoken.json'] = new TextEncoder().encode(JSON.stringify(spoken));
    const manifest = JSON.parse(new TextDecoder().decode(files['manifest.json']));
    manifest.files['spoken.json'] = { bytes: files['spoken.json'].length, sha256: sha256(files['spoken.json']) };
    files['manifest.json'] = new TextEncoder().encode(JSON.stringify(manifest));
    await expect(inspectCommunityPack(zipSync(files))).rejects.toThrow('COMMUNITY_SOURCE');
  }
}

export async function expectTextHolds(banks: SpokenCorpus[]) {
  const rules = JSON.parse(readFileSync('content/corpus/text-review-rules.json', 'utf8')).records;
  for (const bank of banks) {
    const source = bank.records[0], clip = source.clips[0];
    const rule = rules.find((r: { rootId: string }) => r.rootId === source.rootId);
    expect(rule.decision).toBe('accepted-text');
    expect(rule.excludedSpans.length).toBeGreaterThan(0);
    for (const hold of rule.excludedSpans) {
      const text = source.originalText!.slice(hold.start, hold.end);
      expect(await reviewedExcerpts(source, [{ text }])).toEqual([]);
    }
    expect(await reviewedExcerpts({ ...source, originalText: undefined }, [clip])).toEqual([]);
    expect(await reviewedExcerpts({ ...source, sourceHash: '0'.repeat(64) }, [clip])).toEqual([]);
    expect(await reviewedExcerpts(source, [clip])).toEqual([clip]);
  }
}
