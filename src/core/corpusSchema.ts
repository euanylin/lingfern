import longListeningAdmission from '../../content/corpus/long-listening-admission.json';
import topicExpansionSources from '../../content/corpus/topic-expansion-sources.json';
import { openReadingEdition, openReadingBookUrl, openReadingDownloadUrl, openReadingLicenceUrl, validOpenReadingChapter, validOpenReadingBeginnerScope } from '../shared/openReading';
import { z } from 'zod';

export const corpusLanguageSchema = z.object({
  generator: z.literal('spacy-3.8.16/en_core_web_sm-3.8.0'), modelSha256: z.string().regex(/^[a-f0-9]{64}$/),
  reviewStatus: z.literal('pending'),
  tokens: z.array(z.object({ start: z.number().int().nonnegative(), end: z.number().int().positive(),
    lemma: z.string().regex(/^[a-z]{1,80}$/), pos: z.enum(['NOUN', 'VERB', 'ADJ', 'ADV']) }).strict()).max(2000),
}).strict();

export function validCorpusLanguage(text: string, language?: z.infer<typeof corpusLanguageSchema>) {
  let end = 0;
  for (const token of language?.tokens ?? []) {
    if (token.start < end || token.end <= token.start || token.end > text.length || !/^[a-z]{3,20}$/i.test(text.slice(token.start, token.end))
        || /[a-z]/i.test(text[token.start - 1] ?? '') || /[a-z]/i.test(text[token.end] ?? '')) return false;
    end = token.end;
  }
  return true;
}

const corpusDigestSchema = z.string().regex(/^[a-f0-9]{64}$/);
const quoteProvenanceSchema = z.object({
  pageId: z.number().int().positive(), revisionId: z.number().int().positive(), pageTitle: z.string().min(1).max(300),
  revisionTimestamp: z.iso.datetime(), pageTextSha256: corpusDigestSchema,
  section: z.array(z.string().max(300)).max(20), locator: z.string().min(1).max(2000),
  url: z.string().max(2000).regex(/^https:\/\/en\.wikiquote\.org\/w\/index\.php\?oldid=\d+(?:#[^\s]+)?$/),
  rawBlockSha256: corpusDigestSchema, sourceStart: z.number().int().nonnegative(), sourceEnd: z.number().int().positive(), textSha256: corpusDigestSchema,
  rightsEvidence: z.union([z.object({ workId: z.string().regex(/^gutenberg-\d+$/), sourceHash: corpusDigestSchema,
    matchedStart: z.number().int().nonnegative(), matchedEnd: z.number().int().positive(), matchedTextSha256: corpusDigestSchema,
    metadataSha256: corpusDigestSchema, rightsBasis: z.string().min(1).max(2000),
    subwork: z.object({ alias: z.string().min(1).max(300), header: z.string().min(1).max(300), start: z.number().int().nonnegative(), end: z.number().int().positive(),
      part: z.number().int().positive().nullable() }).strict().optional(),
  }).strict(), z.object({
    kind: z.enum(['us-government', 'cc-by-4.0']), workId: z.string().regex(/^(?:us-government|cc-by)-work-[a-f0-9]{64}$/),
    sourceUrl: z.string().max(2000).regex(/^https:\/\/(?:www\.eisenhowerlibrary\.gov|www\.presidency\.ucsb\.edu|(?:obama|biden)whitehouse\.archives\.gov|doi\.org)\/[^\s]+$/),
    sourceHash: corpusDigestSchema, rawSourceHash: corpusDigestSchema,
    matchedStart: z.number().int().nonnegative(), matchedEnd: z.number().int().positive(), matchedTextSha256: corpusDigestSchema,
    rightsBasis: z.string().min(1).max(2000), rightsUrl: z.enum(['https://www.govinfo.gov/content/pkg/USCODE-2024-title17/html/USCODE-2024-title17-chap1-sec105.htm', 'https://creativecommons.org/licenses/by/4.0/']),
  }).strict().superRefine((work, ctx) => {
    const government = work.kind === 'us-government';
    if (government !== work.workId.startsWith('us-government-work-') || government !== (new URL(work.sourceUrl).hostname !== 'doi.org')
      || government !== (work.rightsUrl !== 'https://creativecommons.org/licenses/by/4.0/'))
      ctx.addIssue({ code: 'custom', message: 'Quotation rights family mismatch' });
  })]),
}).strict().superRefine((quote, ctx) => {
  const work = quote.rightsEvidence;
  if (quote.sourceEnd <= quote.sourceStart || work.matchedEnd <= work.matchedStart
    || !quote.url.startsWith(`https://en.wikiquote.org/w/index.php?oldid=${quote.revisionId}`)
    || new URL(quote.url).searchParams.get('oldid') !== String(quote.revisionId)
    || 'subwork' in work && work.subwork && (work.subwork.end <= work.subwork.start || work.matchedStart < work.subwork.start || work.matchedEnd > work.subwork.end))
    ctx.addIssue({ code: 'custom', message: 'Invalid quotation source boundaries' });
});

const sourceProvenanceSchema = z.object({
  workId: z.string().min(1).max(120), chapter: z.string().min(1).max(300), locator: z.string().min(1).max(2000),
  sourceUrl: z.string().max(2000), rawSha256: corpusDigestSchema, canonicalSha256: corpusDigestSchema,
  paragraphIndex: z.number().int().nonnegative(), codePointStart: z.number().int().nonnegative(), codePointEnd: z.number().int().positive(),
  sourceStart: z.number().int().nonnegative(), sourceEnd: z.number().int().positive(), textSha256: corpusDigestSchema,
}).strict().superRefine((source, ctx) => {
  if (!validOpenReadingChapter(source.workId, source.sourceUrl, source.locator) || source.sourceEnd <= source.sourceStart
    || source.codePointEnd <= source.codePointStart || source.sourceStart < source.codePointStart || source.sourceEnd < source.codePointEnd)
    ctx.addIssue({ code: 'custom', message: 'Invalid archived paragraph source boundaries' });
});

export const maxCorpusWords = 1800;
const passageSchema = z.object({ id: z.string().regex(/^[a-f0-9]{64}$/), text: z.string().min(1).max(12000), wordCount: z.number().int().min(1).max(maxCorpusWords), quoteProvenance: quoteProvenanceSchema.optional(), sourceProvenance: sourceProvenanceSchema.optional(), startingPoints: z.array(z.enum(['A1', 'A2'])).min(1).max(2).optional(), language: corpusLanguageSchema.optional(), task: z.object({ prompt: z.string().min(1).max(500), evidenceText: z.string().min(20).max(240), explanation: z.string().min(1).max(500) }).strict().optional() }).strict().superRefine((passage, ctx) => { if (passage.sourceProvenance && (passage.quoteProvenance || passage.task || (passage.sourceProvenance.workId === 'bccampus-abealfreader1' || passage.startingPoints ? !validOpenReadingBeginnerScope(passage) : !!passage.startingPoints || passage.wordCount < 120 || passage.wordCount > 700) || passage.sourceProvenance.sourceEnd - passage.sourceProvenance.sourceStart !== passage.text.length || passage.sourceProvenance.codePointEnd - passage.sourceProvenance.codePointStart !== Array.from(passage.text).length)) ctx.addIssue({ code: 'custom', message: 'Invalid complete source paragraph scope' }); if (passage.wordCount < 10 && !passage.quoteProvenance) ctx.addIssue({ code: 'custom', message: 'Ordinary passages require ten words' }); if (passage.quoteProvenance && (passage.startingPoints || passage.task || passage.quoteProvenance.textSha256 !== passage.id)) ctx.addIssue({ code: 'custom', message: 'Quotation text identity or support scope mismatch' }); if (passage.wordCount < 120 && !passage.startingPoints && !passage.quoteProvenance) ctx.addIssue({ code: 'custom', message: 'Short passages require explicit beginner support scope' }); if (passage.text.trim().split(/\s+/).length !== passage.wordCount) ctx.addIssue({ code: 'custom', message: 'Passage word count mismatch' }); if (!validCorpusLanguage(passage.text, passage.language)) ctx.addIssue({ code: 'custom', message: 'Invalid language token source range' }); if (passage.task && (!passage.text.includes(passage.task.evidenceText) || passage.text.indexOf(passage.task.evidenceText) !== passage.text.lastIndexOf(passage.task.evidenceText))) ctx.addIssue({ code: 'custom', message: 'Task evidence must occur exactly once in the source' }); });
const expansionSources: { id: string; rootId: string; originalUrl: string; sourceHash: string; passages: string[] }[] = topicExpansionSources.records;
const expansionSourceById = new Map(expansionSources.map(source => [source.id, source]));
const wikimediaTerms = 'https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use';
export type CorpusSource = { id: string; rootId: string; originalUrl: string; downloadUrl: string; licenceUrl: string; sourceHash?: string };

export function matchingEdition(source: CorpusSource) {
  const [family, number] = source.id.split('-');
  if (family !== 'gutenberg' && family !== 'wikipedia' && family !== 'voa') return true;
  if (!/^[1-9]\d*$/.test(number) || source.id !== `${family}-${number}`) return false;
  if (family === 'gutenberg') {
    // The recorded Poe volume shares its work root with the collection.
    const poeVolume = number === '2150' && source.rootId === 'gutenberg-book-2148'
      && source.sourceHash === 'd8feb92a8f12772930fe9bf4b1fef3a933e0c5d6bfef81d12f12800bf608f63a';
    return (source.rootId === `gutenberg-book-${number}` || poeVolume)
      && source.originalUrl === `https://www.gutenberg.org/ebooks/${number}`
      && source.downloadUrl === `https://www.gutenberg.org/cache/epub/${number}/pg${number}.txt`
      && source.licenceUrl === 'https://www.gutenberg.org/policy/license.html';
  }
  if (source.rootId !== `${family}-article-${number}` || source.downloadUrl !== source.originalUrl) return false;
  if (family === 'wikipedia') return /^https:\/\/en\.wikipedia\.org\/wiki\/[^?#\s]+\?oldid=[1-9]\d*$/.test(source.originalUrl)
    && source.licenceUrl === wikimediaTerms;
  return /^https:\/\/learningenglish\.voanews\.com\/a\/(?:[a-z0-9-]+\/)?(\d+)\.html$/.exec(source.originalUrl)?.[1] === number
    && source.licenceUrl === 'https://learningenglish.voanews.com/p/6861.html';
}

export function validCorpusSource(source: CorpusSource) {
  return matchingEdition(source) && validStoredCorpusSource(source);
}

// Keep installed banks readable. Exclude inconsistent editions per record at selection time.
export function validStoredCorpusSource(source: CorpusSource) {
  const family = source.id.split('-')[0];
  const bareVoaUrl = /^https:\/\/learningenglish\.voanews\.com\/a\/(\d+)\.html$/;
  const bareVoa = bareVoaUrl.exec(source.originalUrl);
  if (bareVoa || bareVoaUrl.test(source.downloadUrl)) {
    const article = bareVoa?.[1];
    return !!article && source.id === `voa-${article}` && source.rootId === `voa-article-${article}`
      && source.downloadUrl === source.originalUrl && source.licenceUrl === 'https://learningenglish.voanews.com/p/6861.html'
      && /^[a-f0-9]{64}$/.test(source.sourceHash ?? '');
  }
  if (family === 'jfk' || family === 'eisenhower' || source.rootId.startsWith('eisenhower-') || source.rootId.startsWith('jfk-') || source.originalUrl.startsWith('https://www.presidency.ucsb.edu/') || source.downloadUrl.startsWith('https://www.presidency.ucsb.edu/') || source.originalUrl.startsWith('https://www.rice.edu/') || source.downloadUrl.startsWith('https://www.rice.edu/') || source.licenceUrl.startsWith('https://www.jfklibrary.org/') || source.originalUrl.startsWith('https://www.eisenhowerlibrary.gov/') || source.downloadUrl.startsWith('https://www.eisenhowerlibrary.gov/') || source.licenceUrl === 'https://www.archives.gov/global-pages/privacy.html') return longListeningAdmission.records.some(entry => 'sourceId' in entry && entry.sourceId === source.id && (entry.rootId.startsWith('jfk-speech-') || entry.rootId === 'eisenhower-speech-19610117-farewell') && entry.rootId === source.rootId && entry.sourceHash === source.sourceHash && entry.sourceUrl === source.originalUrl && source.downloadUrl === source.originalUrl && 'textLicenceUrl' in entry && entry.textLicenceUrl === source.licenceUrl);
  if (family === 'fleurs') return /^fleurs-[a-f0-9]{64}$/.test(source.id) && /^fleurs-work-[a-f0-9]{64}$/.test(source.rootId)
    && /^https:\/\/en\.(?:wikibooks|wikivoyage|wikinews)\.org\/wiki\/[^?#]+$/.test(source.originalUrl) && source.downloadUrl === source.originalUrl
    && source.licenceUrl === 'https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use';
  if (family === 'wikivoyage') {
    const pinned = expansionSourceById.get(source.id);
    return !!pinned && source.rootId === pinned.rootId && source.originalUrl === pinned.originalUrl && source.sourceHash === pinned.sourceHash
      && source.downloadUrl === pinned.originalUrl && source.licenceUrl === wikimediaTerms;
  }
  if (/^https:\/\/en\.(?:wikibooks|wikivoyage|wikinews)\.org\//.test(source.originalUrl)
    || /^https:\/\/en\.(?:wikibooks|wikivoyage|wikinews)\.org\//.test(source.downloadUrl)) return false;
  if (source.id.startsWith('lingfern-dialogue-')) return source.rootId === source.id && source.originalUrl === `https://lingfern.com/corpus/${source.id}` && source.downloadUrl === source.originalUrl && source.licenceUrl === openReadingLicenceUrl;
  if (family === 'frontiers' || family === 'plos') {
    const validId = family === 'frontiers' ? /^frontiers-10\.3389-frym\.\d{4}\.\d+$/.test(source.id) : /^plos-10\.1371-journal\.pone\.\d+$/.test(source.id);
    const doi = source.id.slice(family.length + 1).replace('-', '/');
    const url = family === 'frontiers' ? `https://kids.frontiersin.org/articles/${doi}` : `https://journals.plos.org/plosone/article?id=${doi}`;
    return validId && source.rootId === `${family}-article-${source.id.slice(family.length + 1)}` && source.originalUrl === url && source.downloadUrl === url && source.licenceUrl === openReadingLicenceUrl;
  }
  const edition = openReadingEdition(source.id);
  if (edition || source.licenceUrl === openReadingLicenceUrl || /^(?:openstax|bccampus)-/.test(source.id) || /^(?:openstax|bccampus)-/.test(source.rootId) || source.originalUrl.startsWith('https://github.com/openstax/') || source.originalUrl.startsWith('https://opentextbc.ca/')) return !!edition && source.rootId === edition.rootId && source.sourceHash === edition.sourceHash && source.originalUrl === openReadingBookUrl(edition) && source.downloadUrl === openReadingDownloadUrl(edition) && source.licenceUrl === openReadingLicenceUrl;
  if (family === 'usgs' || source.rootId.startsWith('usgs-') || source.originalUrl.startsWith('https://www.usgs.gov/') || source.downloadUrl.startsWith('https://www.usgs.gov/')
    || source.licenceUrl === 'https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits') return source.id === 'usgs-68924980278435' && source.rootId === 'usgs-article-68924980278435'
    && source.originalUrl === 'https://www.usgs.gov/water-science-school/water-cycle' && source.downloadUrl === source.originalUrl
    && source.licenceUrl === 'https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits';
  if (family === 'wikiquote' || source.rootId.startsWith('wikiquote-') || source.originalUrl.startsWith('https://en.wikiquote.org/') || source.downloadUrl.startsWith('https://en.wikiquote.org/')) return /^wikiquote-\d+$/.test(source.id) && source.rootId === `wikiquote-page-${source.id.slice(10)}` && /^https:\/\/en\.wikiquote\.org\/w\/index\.php\?oldid=\d+$/.test(source.originalUrl) && source.downloadUrl === source.originalUrl && source.licenceUrl === 'https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use';
  if (family !== 'nasa' && family !== 'noaa') return family === 'gutenberg' || family === 'wikipedia' || family === 'voa';
  const host = family === 'nasa' ? 'www1.grc.nasa.gov' : 'oceanservice.noaa.gov';
  const licence = family === 'nasa' ? 'https://www.nasa.gov/nasa-brand-center/images-and-media/' : 'https://oceanservice.noaa.gov/about/faq.html';
  return source.originalUrl.startsWith(`https://${host}/`) && source.downloadUrl === source.originalUrl && source.licenceUrl === licence && source.rootId === `${family}-article-${source.id.slice(family.length + 1)}`;
}

export const storedCorpusSchema = z.object({
  version: z.literal(1),
  records: z.array(z.object({
    id: z.string().max(120).regex(/^(?:(?:gutenberg|voa|wikipedia|wikivoyage|nasa|noaa|usgs|wikiquote)-\d+|(?:openstax|bccampus)-[a-z0-9-]+|jfk-(?:united-nations-19630920|rice-19620912|american-university-19630610|inaugural-19610120)|eisenhower-farewell-19610117|fleurs-[a-f0-9]{64}|lingfern-dialogue-[a-z0-9-]+|frontiers-10\.3389-frym\.\d{4}\.\d+|plos-10\.1371-journal\.pone\.\d+)$/), rootId: z.string().max(160).regex(/^(?:(?:gutenberg-book|voa-article|wikipedia-article|wikivoyage-article|nasa-article|noaa-article|usgs-article|wikiquote-page)-\d+|(?:openstax|bccampus)-book-[a-z0-9-]+|jfk-speech-(?:19630920-united-nations|19620912-rice|19630610-american-university|19610120-inaugural)|eisenhower-speech-19610117-farewell|fleurs-work-[a-f0-9]{64}|lingfern-dialogue-[a-z0-9-]+|frontiers-article-10\.3389-frym\.\d{4}\.\d+|plos-article-10\.1371-journal\.pone\.\d+)$/), title: z.string().min(1).max(300), authors: z.array(z.string().min(1).max(300)).min(1).max(32),
    originalUrl: z.string().max(2000).regex(/^https:\/\/(?:www\.rice\.edu\/kennedy|www\.presidency\.ucsb\.edu\/documents\/(?:address-before-the-18th-general-assembly-the-united-nations|commencement-address-american-university-washington|farewell-radio-and-television-address-the-american-people)|voicesofdemocracy\.umd\.edu\/kennedy-inaugural-address-speech-text\/|github\.com\/openstax\/[a-z0-9-]+\/blob\/[a-f0-9]{40}\/collections\/[a-z0-9-]+\.collection\.xml|opentextbc\.ca\/(?:physicalgeology2ed|abealfreader[1-5]|introtourism)\/|en\.wikiquote\.org\/w\/index\.php\?oldid=\d+|en\.(?:wikipedia|wikivoyage)\.org\/wiki\/[^?#]+\?oldid=\d+|en\.(?:wikibooks|wikivoyage|wikinews)\.org\/wiki\/[^?#]+|www\.gutenberg\.org\/ebooks\/\d+|learningenglish\.voanews\.com\/a\/(?:[a-z0-9-]+\/)?\d+\.html|www1\.grc\.nasa\.gov\/beginners-guide-to-aeronautics\/[a-z0-9-]+\/|oceanservice\.noaa\.gov\/facts\/[a-z0-9_-]+\.html|www\.usgs\.gov\/water-science-school\/water-cycle|kids\.frontiersin\.org\/articles\/10\.3389\/frym\.\d{4}\.\d+|journals\.plos\.org\/plosone\/article\?id=10\.1371\/journal\.pone\.\d+|lingfern\.com\/corpus\/lingfern-dialogue-[a-z0-9-]+)$/), downloadUrl: z.string().max(2000).regex(/^https:\/\/(?:www\.rice\.edu\/kennedy|www\.presidency\.ucsb\.edu\/documents\/(?:address-before-the-18th-general-assembly-the-united-nations|commencement-address-american-university-washington|farewell-radio-and-television-address-the-american-people)|voicesofdemocracy\.umd\.edu\/kennedy-inaugural-address-speech-text\/|api\.github\.com\/repos\/openstax\/[a-z0-9-]+\/tarball\/[a-f0-9]{40}|github\.com\/openstax\/[a-z0-9-]+\/blob\/[a-f0-9]{40}\/collections\/[a-z0-9-]+\.collection\.xml|opentextbc\.ca\/(?:physicalgeology2ed|abealfreader[1-5]|introtourism)\/|en\.wikiquote\.org\/w\/index\.php\?oldid=\d+|en\.(?:wikipedia|wikivoyage)\.org\/wiki\/[^?#]+\?oldid=\d+|en\.(?:wikibooks|wikivoyage|wikinews)\.org\/wiki\/[^?#]+|www\.gutenberg\.org\/cache\/epub\/\d+\/pg\d+\.txt|learningenglish\.voanews\.com\/a\/(?:[a-z0-9-]+\/)?\d+\.html|www1\.grc\.nasa\.gov\/beginners-guide-to-aeronautics\/[a-z0-9-]+\/|oceanservice\.noaa\.gov\/facts\/[a-z0-9_-]+\.html|www\.usgs\.gov\/water-science-school\/water-cycle|kids\.frontiersin\.org\/articles\/10\.3389\/frym\.\d{4}\.\d+|journals\.plos\.org\/plosone\/article\?id=10\.1371\/journal\.pone\.\d+|lingfern\.com\/corpus\/lingfern-dialogue-[a-z0-9-]+)$/),
    acquiredAt: z.iso.datetime(), language: z.literal('en'), licence: z.string().min(1).max(300), licenceUrl: z.enum(['https://www.jfklibrary.org/asset-viewer/archives/jfkwha-127-002', 'https://www.jfklibrary.org/asset-viewer/archives/jfkwha-190-002', 'https://www.jfklibrary.org/asset-viewer/archives/jfkwha-218', 'https://www.jfklibrary.org/asset-viewer/archives/jfkwha-001', 'https://www.archives.gov/global-pages/privacy.html', 'https://creativecommons.org/licenses/by/4.0/', 'https://www.gutenberg.org/policy/license.html', 'https://learningenglish.voanews.com/p/6861.html', 'https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use', 'https://www.nasa.gov/nasa-brand-center/images-and-media/', 'https://oceanservice.noaa.gov/about/faq.html', 'https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits']), attribution: z.string().min(1).max(1000), sourceHash: z.string().regex(/^[a-f0-9]{64}$/),
    originalText: z.string().min(1).max(512000).optional(),
    reviewStatus: z.literal('draft'), permissionReview: z.string().min(1).max(2000), editorialReview: z.literal('pending'), processing: z.string().min(1).max(2000), passages: z.array(passageSchema).max(20000),
  }).strict()).max(100), failures: z.array(z.object({ id: z.number().int().positive(), error: z.string().min(1) }).strict()),
}).strict().superRefine((corpus, ctx) => {
  if (corpus.records.some(source => !validStoredCorpusSource(source))) ctx.addIssue({ code: 'custom', message: 'COMMUNITY_SOURCE: mismatched official source provenance' });
  for (const source of corpus.records) {
    if (source.id.startsWith('jfk-') || source.id.startsWith('eisenhower-')) ctx.addIssue({ code: 'custom', message: 'Only the exact qualified listening window is admitted for this speech' });
    const edition = openReadingEdition(source.id);
    if (source.id.startsWith('wikivoyage-') && source.passages.some(passage => !expansionSourceById.get(source.id)?.passages.includes(passage.id)))
      ctx.addIssue({ code: 'custom', message: 'COMMUNITY_SOURCE: source is outside the reviewed travel guide passages' });
    if (edition && source.originalText) ctx.addIssue({ code: 'custom', message: 'Archived paragraphs cannot join originalText' });
    if (source.id === 'bccampus-abealfreader1' && new Set(source.passages.map(passage => passage.id)).size !== source.passages.length)
      ctx.addIssue({ code: 'custom', message: 'Duplicate reviewed beginner source scope' });
    const wikiquote = source.id.startsWith('wikiquote-');
    if (wikiquote && source.originalText) ctx.addIssue({ code: 'custom', message: 'Quotation pages cannot join excerpts into originalText' });
    for (const passage of source.passages) {
      if (!!edition !== !!passage.sourceProvenance || passage.sourceProvenance && passage.sourceProvenance.workId !== source.id) ctx.addIssue({ code: 'custom', message: 'Archived paragraph ownership mismatch' });
      const quote = passage.quoteProvenance;
      if (wikiquote !== !!quote || quote && (source.id !== `wikiquote-${quote.pageId}` || source.title !== quote.pageTitle || source.rootId !== `wikiquote-page-${quote.pageId}`
        || source.sourceHash !== quote.pageTextSha256 || source.originalUrl !== `https://en.wikiquote.org/w/index.php?oldid=${quote.revisionId}`))
        ctx.addIssue({ code: 'custom', message: 'Quotation source provenance mismatch' });
    }
  }
  for (const field of ['id', 'rootId'] as const) if (new Set(corpus.records.map(record => record[field])).size !== corpus.records.length)
    ctx.addIssue({ code: 'custom', message: `COMMUNITY_SOURCE: duplicate corpus source ${field}` });
});
export const corpusSchema = storedCorpusSchema.refine(({ records }) => records.every(matchingEdition),
  'COMMUNITY_SOURCE: mismatched official source provenance');
export type Corpus = z.infer<typeof corpusSchema>;

/** Track exposure and transfer by original work, including Wikiquote copies. */
export function corpusMaterialRoot(source: { rootId: string }, passage: { quoteProvenance?: { rightsEvidence: { workId: string } } }) {
  return passage.quoteProvenance ? passage.quoteProvenance.rightsEvidence.workId.replace('gutenberg-', 'gutenberg-book-') : source.rootId;
}
