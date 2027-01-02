import { offlineReadingCaches, verifiedReadingJson } from './readingArchive';
import { corpusUnavailable } from './corpusDownload';
import { customCorpusLimit, maxInstalledCorpusBanks } from '../core/corpusLimits';
import { isCustomCorpus } from './communityInventory';
import disagreementSynthesisScopes from '../../content/corpus/c2-disagreement-synthesis-scopes.json';
import faithfulParaphraseScopes from '../../content/corpus/c2-faithful-paraphrase-scopes.json';
import complexPragmaticsScopes from '../../content/corpus/c2-complex-pragmatics-scopes.json';
import layeredPositionScopes from '../../content/corpus/c2-layered-position-scopes.json';
import rhetoricalFunctionScopes from '../../content/corpus/c2-rhetorical-function-scopes.json';
import nuancedMeaningScopes from '../../content/corpus/c2-nuanced-meaning-scopes.json';
import informationDensityScopes from '../../content/corpus/c1-information-density-scopes.json';
import indirectStanceScopes from '../../content/corpus/c1-indirect-stance-scopes.json';
import argumentBoundariesScopes from '../../content/corpus/c1-argument-boundaries-scopes.json';
import registerAudienceScopes from '../../content/corpus/c1-register-audience-scopes.json';
import discourseOrganizationScopes from '../../content/corpus/c1-discourse-organization-scopes.json';
import implicitIntentionScopes from '../../content/corpus/c1-implicit-intention-scopes.json';
import b2ViewAttributionScopes from '../../content/corpus/b2-view-attribution-scopes.json';
import b2InformationSynthesisScopes from '../../content/corpus/b2-information-synthesis-scopes.json';
import b2SpeakerAttitudeScopes from '../../content/corpus/b2-speaker-attitude-scopes.json';
import b2QualifiedConcessionScopes from '../../content/corpus/b2-qualified-concession-scopes.json';
import b2ComparisonScopes from '../../content/corpus/b2-comparison-scopes.json';
import b2ClaimExampleScopes from '../../content/corpus/b2-claim-example-scopes.json';
import b1ProcedureScopes from '../../content/corpus/b1-procedure-scopes.json';
import b1IntentionScopes from '../../content/corpus/b1-intention-scopes.json';
import b1MotiveScopes from '../../content/corpus/b1-motive-scopes.json';
import b1ReferenceScopes from '../../content/corpus/b1-reference-scopes.json';
import b1ConditionScopes from '../../content/corpus/b1-condition-scopes.json';
import b1MainPointScopes from '../../content/corpus/b1-main-point-scopes.json';
import personalGoalScopes from '../../content/corpus/a2-personal-goal-scopes.json';
import orderScopes from '../../content/corpus/a2-order-scopes.json';
import meaningScopes from '../../content/corpus/beginner-meaning-scopes.json';
import { corpusSchema, maxCorpusWords, storedCorpusSchema, type Corpus } from '../core/corpusSchema';
import { loadReviews, reviewedExcerpts, textDigest } from './corpusReview';
export { reviewedExcerpts } from './corpusReview';
// Keep listening schemas and their source lists out of a reading-only draw.
export async function loadSpokenCorpora(...args: Parameters<typeof import('./spokenCorpora').loadSpokenCorpora>) {
  return (await import('./spokenCorpora')).loadSpokenCorpora(...args);
}
import { sessions } from './db';
import { readyPracticePacks } from './practicePacks';
import shortReadingScopes from '../../content/corpus/short-reading-scopes.json';
import { loadCachedRuntimeResources, loadRuntimeResources, runtimeResources } from './runtimeResources';
import { readingFamilies, readingFiles } from '../shared/resourceCatalogue';

// Preserve the first matching review when a passage has several teaching scopes.
const readingScopes = new Map([...personalGoalScopes.need, ...personalGoalScopes.preference, ...personalGoalScopes.update, ...personalGoalScopes.reason, ...personalGoalScopes.rule, ...personalGoalScopes.integration, ...b1MainPointScopes.records, ...b1ConditionScopes.records, ...b1ReferenceScopes.records, ...b1MotiveScopes.records, ...b1IntentionScopes.records, ...b1ProcedureScopes.records, ...rhetoricalFunctionScopes.reading, ...disagreementSynthesisScopes.reading, ...faithfulParaphraseScopes.reading, ...complexPragmaticsScopes.reading, ...layeredPositionScopes.reading, ...nuancedMeaningScopes.reading, ...informationDensityScopes.reading, ...indirectStanceScopes.reading, ...argumentBoundariesScopes.reading, ...registerAudienceScopes.reading, ...discourseOrganizationScopes.reading, ...implicitIntentionScopes.reading, ...b2ViewAttributionScopes.reading, ...b2InformationSynthesisScopes.reading, ...b2SpeakerAttitudeScopes.reading, ...b2QualifiedConcessionScopes.reading, ...b2ComparisonScopes.reading, ...b2ClaimExampleScopes.records, ...orderScopes.records, ...meaningScopes.people, ...meaningScopes.location, ...meaningScopes.instruction, ...meaningScopes.quantity, ...meaningScopes.verification, ...meaningScopes.time].toReversed().map(scope => [scope.passageId, scope]));
export async function reviewedReading(records: Corpus['records'], maxWords = 700) {
  if (!Number.isInteger(maxWords) || maxWords < 120 || maxWords > maxCorpusWords) throw new Error('INVALID_CORPUS_SELECTION');
  const { byRoot: reviews } = await loadReviews(records);
  return (await Promise.all(records.map(async record => {
    const reviewed = [...await reviewedExcerpts(record, record.passages)];
    for (const passage of reviewed) {
      const scope = readingScopes.get(passage.id);
      if (scope && (record.rootId !== scope.rootId || record.sourceHash !== scope.sourceHash || await textDigest(passage.text) !== scope.textSha256)) throw new Error('CORPUS_INTEGRITY');
      const projected = meaningScopes.quantity.find(entry => entry.passageId === passage.id);
      if (projected?.end !== undefined && (!Number.isSafeInteger(projected.end) || projected.end <= 0 || projected.end >= passage.text.length || passage.text[projected.end] !== '\n' || !/[.!]$/.test(passage.text.slice(0, projected.end)) || await textDigest(passage.text.slice(0, projected.end)) !== projected.materialSha256)) throw new Error('CORPUS_INTEGRITY');
    }
    for (const scope of [...personalGoalScopes.update, ...personalGoalScopes.reason, ...personalGoalScopes.rule, ...personalGoalScopes.integration].filter(scope => scope.rootId === record.rootId)) {
      const parent = reviewed.find(passage => passage.id === scope.parentId);
      if (!parent) continue;
      const text = parent.text.slice(scope.start, scope.end);
      if (record.sourceHash !== scope.sourceHash || await textDigest(parent.text) !== scope.parentSha256 || scope.start < 0 || scope.end <= scope.start || scope.end > parent.text.length
        || scope.start > 0 && ('lineBoundaries' in scope ? parent.text[scope.start - 1] !== '\n' : parent.text.slice(scope.start - 2, scope.start) !== '\n\n') || scope.end < parent.text.length && ('lineBoundaries' in scope ? parent.text[scope.end] !== '\n' : parent.text.slice(scope.end, scope.end + 2) !== '\n\n')
        || !/^[A-Z][a-z]{1,20}: /.test(text) || !/[.!]$/.test(text) || text.trim().split(/\s+/).length !== scope.words || scope.words > 120
        || await textDigest(text) !== scope.textSha256 || scope.passageId !== scope.textSha256) throw new Error('CORPUS_INTEGRITY');
      if (!reviewed.some(passage => passage.id === scope.passageId)) reviewed.push({ id: scope.passageId, text, wordCount: scope.words, startingPoints: ['A2'] });
    }
    for (const scope of meaningScopes.time.filter(scope => scope.rootId === record.rootId)) {
      const parent = reviewed.find(passage => passage.id === scope.parentId);
      if (!parent || record.sourceHash !== scope.sourceHash) continue;
      const text = parent.text.slice(scope.start, scope.end);
      if (await textDigest(parent.text) !== scope.parentSha256 || scope.start < 0 || scope.end <= scope.start || scope.end > parent.text.length
        || scope.start > 0 && parent.text[scope.start - 1] !== '\n' || scope.end < parent.text.length && parent.text[scope.end] !== '\n'
        || !/^[A-Z][a-z]{1,20}: /.test(text) || !/[.!]$/.test(text) || text.trim().split(/\s+/).length !== scope.words || scope.words > 120
        || await textDigest(text) !== scope.textSha256 || scope.passageId !== scope.textSha256) throw new Error('CORPUS_INTEGRITY');
      if (!reviewed.some(passage => passage.id === scope.passageId)) reviewed.push({ id: scope.passageId, text, wordCount: scope.words, startingPoints: ['A1'] });
    }
    const passages = record.id.startsWith('wikiquote-') || /^(?:openstax|bccampus)-/.test(record.id) ? await Promise.all(reviewed.map(async passage => {
      if (!(passage.quoteProvenance || passage.sourceProvenance) || await textDigest(passage.text) !== (passage.quoteProvenance?.textSha256 ?? passage.sourceProvenance?.textSha256)) throw new Error('CORPUS_INTEGRITY');
      return passage;
    })) : [...reviewed];
    // Use inspected complete paragraphs when the parent exceeds effort limits.
    for (const scope of shortReadingScopes.records.filter(scope => scope.rootId === record.rootId && scope.sourceHash === record.sourceHash && scope.words <= maxWords)) {
      const parent = reviewed.find(passage => passage.id === scope.parentId);
      if (!parent || parent.wordCount <= maxWords || parent.startingPoints || parent.task || parent.quoteProvenance || parent.sourceProvenance
        || await textDigest(parent.text) !== scope.parentSha256) continue;
      const text = parent.text.slice(scope.start, scope.end);
      if (scope.start < 0 || scope.end <= scope.start || scope.end > parent.text.length
        || scope.start > 0 && parent.text.slice(scope.start - 2, scope.start) !== '\n\n'
        || scope.end < parent.text.length && parent.text.slice(scope.end, scope.end + 2) !== '\n\n'
        || scope.words < 120 || text.trim().split(/\s+/).length !== scope.words || await textDigest(text) !== scope.sha256) throw new Error('CORPUS_INTEGRITY');
      if (passages.some(passage => passage.id === scope.sha256)) continue;
      const language = parent.language && { ...parent.language, tokens: parent.language.tokens
        .filter(token => token.start >= scope.start && token.end <= scope.end)
        .map(token => ({ ...token, start: token.start - scope.start, end: token.end - scope.start })) };
      passages.push({ id: scope.sha256, text, wordCount: scope.words, ...(language ? { language } : {}) });
    }
    const review = reviews.get(record.rootId), original = record.originalText;
    if (maxWords <= 700 || review?.decision !== 'accepted-text' || !original || !passages.length) return { ...record, passages };
    // Extend covered adjacent text only; stop at headings, exclusions, or gaps.
    const located = passages.filter(passage => !passage.startingPoints && !passage.task && passage.wordCount <= 700).flatMap(passage => {
      const start = original.indexOf(passage.text);
      return start >= 0 && start === original.lastIndexOf(passage.text) ? [{ passage, start, end: start + passage.text.length }] : [];
    }).sort((a, b) => a.start - b.start);
    const extended: typeof passages = [];
    const texts = new Set(passages.map(passage => passage.text));
    for (let index = 0; index < located.length && passages.length + extended.length < 20000; index++) {
      const first = located[index], parts = [first];
      let end = first.end, words = first.passage.wordCount;
      for (let next = index + 1; next < located.length; next++) {
        const candidate = located[next];
        if (candidate.start < end || !/^\s*$/.test(original.slice(end, candidate.start))
          || words + candidate.passage.wordCount > maxWords || candidate.end - first.start > 12000) break;
        parts.push(candidate); words += candidate.passage.wordCount; end = candidate.end;
      }
      if (words <= 700) continue;
      const text = original.slice(first.start, end);
      if (texts.has(text) || text.trim().split(/\s+/).length !== words
        || review.excludedSpans.some(span => first.start < span.end && end > span.start)) continue;
      const language = first.passage.language;
      const projected = language && parts.every(part => part.passage.language?.generator === language.generator && part.passage.language?.modelSha256 === language.modelSha256)
        ? { ...language, tokens: parts.flatMap(part => part.passage.language!.tokens.map(token => ({ ...token,
          start: token.start + part.start - first.start, end: token.end + part.start - first.start }))) } : undefined;
      extended.push({ id: await textDigest(text), text, wordCount: words, ...(projected ? { language: projected } : {}) });
      texts.add(text);
    }
    return { ...record, passages: [...passages, ...extended] };
  }))).filter(record => record.passages.length);
}
export function mergeReadingRecords(records: Corpus['records']): Corpus['records'] {
  const sources = new Map<string, Corpus['records'][number]>();
  for (const record of records) {
    const prior = sources.get(record.rootId);
    const compatible = prior && prior.sourceHash === record.sourceHash && prior.originalUrl === record.originalUrl && prior.originalText === record.originalText;
    sources.set(record.rootId, compatible ? { ...record, passages: [...new Map([...prior.passages, ...record.passages].map(passage => [passage.id, passage])).values()] } : record);
  }
  return [...sources.values()];
}

const loading = new Map<string, { signature: string; request: Promise<Corpus> }>();
export async function loadCorpus(source: typeof readingFamilies[number] | 'wikipedia' = 'gutenberg', profileId?: string, selected?: ReadonlySet<string>) {
  if (source === 'wikipedia') {
    if (!profileId) throw new Error('MISSING_PROFILE');
    const banks = await readyPracticePacks(profileId, pack => !!pack.corpus, 'reading');
    const records = await reviewedReading(banks.flatMap(pack => storedCorpusSchema.parse(pack.corpus).records).filter(record => record.id.startsWith('wikipedia-')));
    if (!records.length || records.length > 3000) throw new Error('MISSING_CORPUS');
    return { version: 1 as const, records: mergeReadingRecords(records), failures: [] };
  }
  return loadFamily(source, selected);
}

type ReadingCaches = Awaited<ReturnType<typeof offlineReadingCaches>>;
async function loadFamily(source: typeof readingFamilies[number], selected?: ReadonlySet<string>, local?: ReadingCaches) {
  if (!local) await loadRuntimeResources();
  const family = readingFiles(runtimeResources, source);
  if (!family.some(file => file.path === `/corpus/${source}.json`)) { loading.delete(source); throw new Error('MISSING_CORPUS'); }
  const files = family.filter(file => (!selected || selected.has(file.path)) && (!local || local.has(file.path)));
  if (!files.length) return { version: 1 as const, records: [], failures: [] };
  const signature = files.map(file => `${file.path}:${file.bytes}:${file.sha256}`).join('|');
  const existing = loading.get(source);
  if (!local && existing?.signature === signature) return existing.request;
  const controller = new AbortController();
  const request = (async () => {
    const banks: Corpus[] = [];
    // Small shards can share a 3 MiB batch. Keep large files in pairs.
    const batch = files.length >= 6 && files.every(file => file.bytes <= 512 * 1024) ? 6 : 2;
    for (let offset = 0; offset < files.length; offset += batch) {
      const results = await Promise.all(files.slice(offset, offset + batch).map(async file => {
        const asset = local ? { ...file, cacheNames: local.get(file.path)! } : file;
        const value = await verifiedReadingJson(asset, controller.signal).catch(error => {
          if (local && error instanceof Error && error.message === 'MISSING_CORPUS') return;
          throw error;
        });
        return value === undefined ? undefined : corpusSchema.parse(value);
      }));
      banks.push(...results.filter(bank => bank !== undefined));
    }
    const records = banks.flatMap(bank => bank.records);
    const maxRecords = source.startsWith('topic-expansion') ? 12000 : 3000;
    if (records.length > maxRecords || new Set(records.map(record => record.rootId)).size !== records.length) throw new Error('CORPUS_INTEGRITY');
    return { version: 1 as const, records, failures: banks.flatMap(bank => bank.failures) };
  })().catch(error => {
    controller.abort();
    if (loading.get(source)?.request === request) loading.delete(source);
    throw error;
  });
  // Cache at most one exact set of files per family, including partial selections.
  if (!local) loading.set(source, { signature, request });
  return request;
}

// Reuse only immutable, hash-verified bundles. Never cache installed packs or profile-specific ranges.
const reviewedBundles = new WeakMap<Corpus, { maxWords: number; request: Promise<Corpus['records']> }>();
async function bundledReading(source: typeof readingFamilies[number], maxWords: number, selected?: ReadonlySet<string>, local?: ReadingCaches) {
  const bank = await loadFamily(source, selected, local).catch(error => {
    if (corpusUnavailable(error)) return;
    throw error;
  });
  if (!bank?.records.length) return [];
  const previous = reviewedBundles.get(bank);
  if (previous?.maxWords === maxWords) return previous.request;
  const request = reviewedReading(bank.records, maxWords).catch(error => {
    if (reviewedBundles.get(bank)?.request === request) reviewedBundles.delete(bank);
    throw error;
  });
  reviewedBundles.set(bank, { maxWords, request });
  return request;
}

/** Combine verified installed text; bundled sources may be unavailable offline. */
export async function loadReadingCorpus(profileId: string, maxWords = 700, selected?: ReadonlySet<string>,
  online = typeof navigator === 'undefined' || navigator.onLine !== false): Promise<Corpus> {
  const packs = await readyPracticePacks(profileId, pack => !!pack.corpus, 'reading');
  if (packs.length > maxInstalledCorpusBanks) throw new Error('CORPUS_LIMIT');
  if (!online) await loadCachedRuntimeResources().catch(() => {});
  if (packs.length > customCorpusLimit) {
    if (online) await loadRuntimeResources().catch(error => { if (!(error instanceof TypeError)) throw error; });
    if (packs.filter(pack => isCustomCorpus(pack, 'reading')).length > customCorpusLimit) throw new Error('CORPUS_LIMIT');
  }
  const installed = packs.flatMap(pack => storedCorpusSchema.parse(pack.corpus).records);
  const cached = online || selected?.size === 0 ? undefined : await offlineReadingCaches();
  const sourcesToLoad = selected?.size === 0 ? [] : readingFamilies.map(source => bundledReading(source, maxWords, selected, cached));
  const [bundled, local] = await Promise.all([Promise.all(sourcesToLoad), reviewedReading(installed, maxWords)]);
  // A fresh wrapper keeps the session's seen-text offsets local to this call.
  const records = [...bundled.flat().map(record => ({ ...record })), ...local];
  if (!records.length) throw new Error('MISSING_CORPUS');
  return withReadingHistory(profileId, mergeReadingRecords(records));
}

export async function withReadingHistory(profileId: string, records: Corpus['records']): Promise<Corpus> {
  if (!records.some(record => record.originalText)) return { version: 1, failures: [], records };
  const sources = new Map(records.map(record => [record.rootId, record]));
  const history = await sessions.where('profileId').equals(profileId).filter(session => session.lesson.skill === 'reading'
    && session.lesson.mode !== 'check' && session.lesson.generation?.generator === 'corpus-v1'
    && session.lesson.materials.some(material => material.blocks.length === 1 && material.blocks[0].text.trim().split(/\s+/).length > 700)).toArray();
  if (history.length > 50000) throw new Error('CORPUS_LIMIT');
  // Reviewing an imported source for the picker does not require the lesson generator.
  if (!history.length) return { version: 1, failures: [], records: [...sources.values()] };
  const { registerCorpusSeenText } = await import('../core/corpus');
  for (const session of history) {
    if (await textDigest(JSON.stringify(session.lesson)) !== session.contentHash) continue;
    for (const material of session.lesson.materials) {
      const source = sources.get(material.rootId), id = /^corpus-([a-f0-9]{64})$/.exec(material.id)?.[1];
      if (!source || !id || material.sourceId !== source.id || material.blocks.length !== 1) continue;
      const text = material.blocks[0].text;
      if (text.length > 12000 || text.trim().split(/\s+/).length <= 700 && !shortReadingScopes.records.some(scope => scope.sha256 === id) || source.passages.some(passage => passage.id === id)) continue;
      if (id !== await textDigest(text) && id !== await textDigest(`${source.rootId}\0${text}`)) continue;
      registerCorpusSeenText(source, id, text);
    }
  }
  return { version: 1, failures: [], records: [...sources.values()] };
}
