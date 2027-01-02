import { globSync } from 'node:fs';

// Input order is part of the generator digest.
const originalInputs = [
  'src/core/corpus.ts',
  'src/core/practiceOrganization.ts',
  'src/shared/practiceQuantity.ts',
  'src/core/spokenCorpus.ts',
  'src/core/spokenCondition.ts',
  'src/core/spokenAttribution.ts',
  'src/core/corpusPractice.ts',
  'src/core/corpusSegments.ts',
  'src/core/corpusRhetoricalFunction.ts', 'content/corpus/c2-rhetorical-function-scopes.json',
  'src/core/corpusDisagreementSynthesis.ts', 'content/corpus/c2-disagreement-synthesis-scopes.json',
  'src/core/corpusFaithfulParaphrase.ts', 'content/corpus/c2-faithful-paraphrase-scopes.json',
  'src/core/corpusComplexPragmatics.ts', 'content/corpus/c2-complex-pragmatics-scopes.json',
  'src/core/corpusLayeredPosition.ts', 'content/corpus/c2-layered-position-scopes.json',
  'src/core/corpusNuancedMeaning.ts', 'content/corpus/c2-nuanced-meaning-scopes.json',
  'src/core/corpusInformationDensity.ts', 'content/corpus/c1-information-density-scopes.json',
  'src/core/corpusIndirectStance.ts', 'content/corpus/c1-indirect-stance-scopes.json',
  'src/core/corpusArgumentBoundaries.ts', 'content/corpus/c1-argument-boundaries-scopes.json',
  'src/core/corpusRegisterAudience.ts', 'content/corpus/c1-register-audience-scopes.json',
  'src/core/corpusDiscourseOrganization.ts', 'content/corpus/c1-discourse-organization-scopes.json',
  'src/core/corpusReference.ts',
  'src/core/spokenLongAdmission.ts', 'content/corpus/long-listening-admission.json',
  'src/app/prepareCorpusPractice.ts',
  'src/shared/practiceSelection.ts',
  'src/core/wordListening.ts',
  'src/core/beginnerListening.ts',
];
const ruleFiles = globSync([
  'src/core/{a2Listening,b1Listening,beginnerListening,corpus*,heard*,pairedInterpretation,practiceAssembly,practiceOrganization,spoken*,wordListening}.ts',
  'content/corpus/{a2,b1,b2,c1,c2}-*-scopes.json',
  'public/audio/{a1-sentences,a2-speech,b1-speech}/*.json',
]).map(path => path.replaceAll('\\', '/')).sort();

export const generatorInputs = [...new Set([
  ...originalInputs,
  ...ruleFiles,
  'src/data/corpus.ts', 'src/data/corpusReview.ts', 'src/data/spokenCorpora.ts', 'src/data/practicePacks.ts', 'src/data/communityInventory.ts', 'src/data/materialTopics.ts', 'src/data/goalReview.ts', 'src/data/progress.ts',
  'src/data/historyPractice.ts', 'src/data/readingDraw.ts', 'src/data/readingIndex.ts', 'src/data/readingArchive.ts', 'src/shared/readingDraw.ts', 'scripts/reading-draw.ts', 'scripts/reading-supplements.ts', 'scripts/reading-materials.ts',
  'src/data/spokenDraw.ts', 'scripts/spoken-draw.ts', 'src/data/listeningStart.ts', 'src/data/listeningPlan.ts', 'src/data/listeningPicker.ts', 'src/shared/listeningRanges.ts',
  'src/shared/content.ts', 'src/shared/answerMatching.ts', 'src/shared/openReading.ts', 'src/shared/quoteLanguage.ts', 'src/shared/topicMatch.ts', 'src/shared/timestamps.ts',
  'content/corpus/beginner-meaning-scopes.json', 'content/corpus/short-reading-scopes.json',
  'content/corpus/short-listening-overlaps.json', 'content/corpus/retained-listening-packs.json',
  'content/corpus/text-review-rules.json', 'content/corpus/topic-expansion-short-listening.json',
  'content/corpus/topic-expansion-sources.json', 'content/corpus/runtime-audit.json', 'content/corpus/source-topics.json',
  'content/daily-quote-exclusions.json', 'public/ipa/SOURCES.json',
  'scripts/quote-index.ts', 'content/daily-quotes.json',
  'src/shared/practiceWorkspace.ts', 'src/shared/resourceCatalogue.ts', 'content/quote-language-rules.json',
  'content/corpus/open-reading-beginner-source-review.json', 'content/corpus/bccampus-beginner-source-review.json',
])];
