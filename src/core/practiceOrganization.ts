import { english } from './corpusText';
import type { Lesson, Question, CorpusQuestionKind } from '../shared/content';
import { englishWords, quantityBudget, readingBody, readingParagraphs } from '../shared/practiceQuantity';
import { corpusCondition, corpusConcession, corpusEvaluation, corpusQualification, corpusDates, conflictingYearPrompts, corpusOutcome, hasRestoration, restoreWord, corpusSequence, corpusSentenceOrder, restorationWords } from './corpusExercises';
import { yearTablePrompts } from './corpusPractice';
import { gapCue, gapSegments, questionLabel, sentenceSegments, sequenceSegments } from './corpusSegments';
import type { SpokenCorpus } from './spokenCorpus';
import { assemblePractice, choose, spread, type Alignment, type SavedPrompts } from './practiceAssembly';
export { listeningAnswerSpans, listeningSpacingValid } from './practiceAssembly';

type Material = Lesson['materials'][number];
const support = [english('Find the source sentence.'), english('Keep the words around the answer together.'), english('Check the exact source wording.')];

export function readingQuestionPlan(material: Material, level: Lesson['targetLevel'], themes: Lesson['themes'] = []) {
  const body = readingBody(material), text = body.map(part => part.text).join('\n\n'), tokens = englishWords(text);
  const complexity = tokens.filter(word => word.length >= 9).length / Math.max(tokens.length, 1);
  const relations = (text.match(/\b(?:because|however|although|therefore|whereas|unless|according)\b/gi) ?? []).length;
  const facts = (text.match(/\b\d+(?:\.\d+)?\b/g) ?? []).length;
  const genre = /dialogue|conversation|story|novel|tale/i.test(material.title) ? 'narrative' : /report|research|science|study/i.test(material.title) || themes.some(theme => ['science', 'technology', 'history', 'environment', 'nature'].includes(theme)) ? 'expository' : 'general';
  const useful = new Set(sentenceSegments(text).filter(sentence => sentence.segment.length <= 600 && hasRestoration(sentence.segment, undefined, level === 'A1' || level === 'A2', material.rootId)).map(sentence => sentence.segment.trim().toLowerCase())).size;
  const budget = quantityBudget('reading', tokens.length);
  return { words: tokens.length, paragraphs: body.length, complexity, relations, facts, genre, useful, minutes: level === 'A1' || level === 'A2' ? 12 : 30, ...budget, target: budget.baseline };
}

function candidates(material: Material, level: Lesson['targetLevel'], seed: number, kinds: readonly CorpusQuestionKind[], prompts?: SavedPrompts) {
  const result: Question[] = [], allowed = (kind: CorpusQuestionKind) => !kinds.length || kinds.includes(kind);
  const completion = allowed('completion'), paragraphs = readingParagraphs(material);
  const frequencies = new Map<string, number>();
  // Repeated paragraphs can change a gap's location or a sequence's order.
  const checkOrder = allowed('sequence') && paragraphs.length > 1;
  const collectLines = completion || checkOrder;
  const lines: string[] = [], savedLines: string[] = [], orderLines: string[] = [];
  const sentences = paragraphs.flatMap(part => {
    if (part.repeated && !collectLines) return [];
    const segments = sentenceSegments(part.text);
    if (checkOrder) for (const entry of sequenceSegments(segments)) orderLines.push(questionLabel(entry.segment));
    // Keep original offsets for question IDs and word selection, even when a gap needs more context.
    const contexts = completion ? gapSegments(segments) : segments;
    const first = lines.length;
    if (completion) for (const context of contexts) lines.push(questionLabel(context.segment));
    let cursor = 0;
    const rows = segments.map(({ index, segment }) => {
      if (contexts[cursor + 1]?.index <= index) cursor++;
      const context = contexts[cursor];
      return {
        blockId: part.blockId, start: part.start + index, text: segment,
        line: first + cursor, context: context.segment, offset: index - context.index,
        savedLine: prompts && completion ? savedLines.push(questionLabel(segment)) - 1 : -1,
      };
    });
    return part.repeated ? [] : rows;
  });
  const sampled = spread(sentences, 160);
  const words = new Map<typeof sentences[number], { index: number; word: string }[]>();
  if (completion) {
    for (const sentence of sampled) if (sentence.text.length <= 600) words.set(sentence, []);
    // Count the complete source, retaining tokens only for sentences we can actually ask about.
    for (const sentence of sentences) if (sentence.text.length <= 12000) {
      const keep = words.get(sentence);
      for (const word of restorationWords(sentence.text, undefined, level === 'A1' || level === 'A2', material.rootId)) {
        frequencies.set(word.word, (frequencies.get(word.word) ?? 0) + 1);
        keep?.push(word);
      }
    }
  }
  for (const sentence of sampled) {
    if (sentence.text.length > 600 || !englishWords(sentence.text).length) continue;
    const id = `${material.id.slice(0, 40)}-extra-${material.blocks.findIndex(block => block.id === sentence.blockId)}-${sentence.start}`;
    if (completion) {
      const eligible = words.get(sentence)!.filter(word => frequencies.get(word.word) === 1);
      const prompt = prompts?.get(id);
      // Listening adds its own instructions and timing after the gap is chosen.
      const show = (candidate: typeof eligible[number]) => restoreWord(sentence.context, {
        word: candidate.word, index: sentence.offset + candidate.index,
      }).text.trim();
      const saved = prompt && eligible.find(candidate => prompt.endsWith('\n' + show(candidate))
        || prompt.endsWith('\n' + restoreWord(sentence.text, candidate).text.trim()));
      const word = saved || eligible[(seed + sentence.start) % eligible.length];
      const gap = word && restoreWord(sentence.text, word);
      if (gap) {
        const legacy = prompt?.endsWith('\n' + gap.text.trim());
        const text = legacy || sentence.text === sentence.context ? gap.text.trim() : show(word);
        const cue = legacy ? gapCue(savedLines, sentence.savedLine, text) : gapCue(lines, sentence.line, text);
        result.push({ kind: 'completion', id, blockId: sentence.blockId, prompt: `${cue}Complete with one word from the passage.\n${text}`, answer: gap.answer, accepted: [gap.answer], evidence: { start: sentence.start + gap.evidence.start, end: sentence.start + gap.evidence.end }, hints: support, explanation: english('The answer is taken exactly from this source sentence. This checks wording in context, not an inferred comprehension score.') });
      }
    }
    if (allowed('choice')) {
      const choice = corpusOutcome(sentence.text, seed);
      if (choice) result.push({ id: `${id}-choice`, blockId: sentence.blockId, prompt: choice.prompt, options: choice.options, answer: choice.answer, evidence: { start: sentence.start + choice.evidence.start, end: sentence.start + choice.evidence.end }, hints: support, explanations: choice.explanations.map(english) });
    }
  }
  const order = checkOrder ? corpusSentenceOrder(orderLines) : undefined;
  const conflicts = allowed('table') && paragraphs.length > 1 ? conflictingYearPrompts(sentences) : undefined;
  for (const part of spread(paragraphs.filter(part => !part.repeated), 40)) {
    if (part.text.length > 12000) continue;
    const blockIndex = material.blocks.findIndex(block => block.id === part.blockId);
    if (allowed('evidence')) for (const [index, generate] of [corpusCondition, corpusConcession, corpusEvaluation, corpusQualification].entries()) {
      const task = generate(part.text, seed);
      if (task) result.push({ kind: 'evidence', id: `${material.id.slice(0, 40)}-meaning-${blockIndex}-${part.start}-${index}`, blockId: part.blockId, prompt: task.prompt, spans: task.spans.map(span => ({ ...span, blockId: part.blockId, start: part.start + span.start, end: part.start + span.end })), accepted: task.accepted, evidence: { start: part.start + task.evidence.start, end: part.start + task.evidence.end }, hints: support, explanation: english(task.explanation) });
    }
    if (allowed('table')) {
      const dates = corpusDates(part.text, seed, conflicts);
      if (dates) {
        const points = dates.rows.map((row, index) => ({ row, span: [dates.evidence, ...dates.otherEvidence][index] })).sort((a, b) => a.span.start - b.span.start);
        result.push({ kind: 'table', id: `${material.id.slice(0, 40)}-dates-${blockIndex}-${part.start}`, blockId: part.blockId, prompt: yearTablePrompts.supplement, rows: points.map(point => point.row), evidence: { start: part.start + points[0].span.start, end: part.start + points[0].span.end }, additionalEvidence: points.slice(1).map(point => ({ blockId: part.blockId, start: part.start + point.span.start, end: part.start + point.span.end })), hints: support, explanation: english('Each year belongs to its quoted event. Preserve words such as before, around and until.') });
      }
    }
    if (allowed('sequence')) {
      const sequence = corpusSequence(part.text, seed, order);
      if (sequence) result.push({ kind: 'sequence', id: `${material.id.slice(0, 40)}-order-${blockIndex}-${part.start}`, blockId: part.blockId, prompt: 'Arrange these sentences in their source order.', steps: sequence.steps, acceptedOrders: sequence.acceptedOrders, evidence: { start: part.start + sequence.evidence.start, end: part.start + sequence.evidence.end }, hints: support, explanation: english('The complete source presents these sentences in this order.') });
    }
  }
  return result;
}

export function alignedGapQuestion(material: Material, segments: readonly Alignment[], level: Lesson['targetLevel'], seed: number): Question | undefined {
  if (!material.audio || material.blocks.length !== 1 || !segments.length || segments.some(segment => material.blocks[0].text.slice(segment.start, segment.end) !== segment.text || segment.audioStart < 0 || segment.audioStart >= segment.audioEnd || segment.audioEnd > material.audio!.duration)) return;
  const pool = candidates(material, level, seed, ['completion']).flatMap(question => {
    const segment = segments.find(segment => segment.start <= question.evidence.start && segment.end >= question.evidence.end);
    return segment ? [{ ...question, evidence: { ...question.evidence, audioStart: segment.audioStart, audioEnd: segment.audioEnd } }] : [];
  }), selected = choose(material, pool, quantityBudget('listening', material.audio.duration).baseline, 'listening', level).sort((a, b) => a.evidence.start - b.evidence.start);
  if (selected.length < 2) return;
  const gaps = selected.map((question, index) => { if (!('kind' in question) || question.kind !== 'completion') throw new Error('INVALID_GAP_CANDIDATE'); return { id: `g${index + 1}`, answer: question.answer, accepted: question.accepted, maxWords: 1, evidence: question.evidence }; });
  const start = gaps[0].evidence.start, end = gaps.at(-1)!.evidence.end; let passage = material.blocks[0].text.slice(start, end);
  for (const gap of [...gaps].reverse()) passage = passage.slice(0, gap.evidence.start - start) + `{{${gap.id}}}` + passage.slice(gap.evidence.end - start);
  return { kind: 'gap-fill', id: `${material.id.slice(0, 60)}-gaps`, blockId: material.blocks[0].id, prompt: 'Complete the recording extract. Write ONE WORD in each gap.', passage, gaps, evidence: { start, end, audioStart: gaps[0].evidence.audioStart, audioEnd: gaps.at(-1)!.evidence.audioEnd }, hints: support, explanation: english('Each answer occurs in a different source sentence. Approximate time ranges are labelled as estimates.') };
}
export function organizePractice(raw: Lesson, banks: readonly SpokenCorpus[] = [], kinds: readonly CorpusQuestionKind[] = [], prompts?: SavedPrompts): Lesson {
  return assemblePractice(candidates, raw, banks, kinds, prompts);
}
