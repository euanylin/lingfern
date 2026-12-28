import { lessonSchema, type Lesson, type Question, type CorpusQuestionKind } from '../shared/content';
import { afterListeningQuestion, answerPointCount, englishWords, listeningSpacing, quantityBudget, quantityRevision, questionSlots, readingWordCount } from '../shared/practiceQuantity';
import { sentenceSegments } from './corpusSegments';
import type { SpokenCorpus } from './spokenCorpus';

type Material = Lesson['materials'][number];
export type Alignment = { start: number; end: number; audioStart: number; audioEnd: number; text: string };
type Span = Question['evidence'] & { blockId: string };
const references = (question: Question): Span[] => [{ blockId: question.blockId, ...question.evidence }, ...(question.additionalEvidence ?? [])];
const globalQuestion = afterListeningQuestion;
const questionKind = (question: Question) => 'kind' in question ? question.kind === 'gap-fill' ? 'completion' : question.kind : 'choice';
const heavyQuestion = (question: Question) => 'rows' in question || 'pairs' in question || 'criteria' in question || question.prompt.length > 240 || 'options' in question && question.options.join(' ').length > 320 || 'kind' in question && question.kind === 'completion' && englishWords(question.answer).length > 2;

export function spread<T>(items: readonly T[], maximum: number): T[] { return items.length <= maximum ? [...items] : Array.from({ length: maximum }, (_, index) => items[Math.round(index * (items.length - 1) / (maximum - 1))]); }
function responseParts(question: Question): Question {
  if (!('criteria' in question) || question.parts) return question;
  const numbered = [...question.prompt.matchAll(/(?:^|\n)\s*\d+[.)]\s+([^]*?)(?=\n\s*\d+[.)]\s+|$)/g)].map(match => match[1]), questions = question.prompt.match(/[^?]+\?/g) ?? [];
  const parts = numbered.length > 1 ? numbered : questions.length > 1 ? [...questions.slice(0, -1), question.prompt.slice(questions.slice(0, -1).join('').length)] : [];
  return parts.length >= 2 && parts.length <= 12 ? { ...question, parts: parts.map(part => part.trim()) } : question;
}

type Sentences = Map<string, ReturnType<typeof sentenceSegments>>;
function overlapping(material: Material, span: Span, cache: Sentences) {
  if (!cache.has(span.blockId)) cache.set(span.blockId, sentenceSegments(material.blocks.find(block => block.id === span.blockId)!.text));
  return cache.get(span.blockId)!.filter(sentence => sentence.index < span.end && sentence.index + sentence.segment.length > span.start);
}

function sentenceFor(material: Material, span: Span, cache: Sentences) {
  const sentences = overlapping(material, span, cache);
  return { start: sentences[0]?.index ?? span.start, end: sentences.at(-1) ? sentences.at(-1)!.index + sentences.at(-1)!.segment.length : span.end };
}
function timedSpan(material: Material, span: Span, segments: readonly Alignment[], cache: Sentences): Span {
  const text = material.blocks.find(block => block.id === span.blockId)!.text, sentence = sentenceFor(material, span, cache), parts = segments.filter(part => part.end > sentence.start && part.start < sentence.end);
  if (parts.length && !text.slice(sentence.start, parts[0].start).trim() && !text.slice(parts.at(-1)!.end, sentence.end).trim() && parts.every(part => part.start >= sentence.start && part.end <= sentence.end || part.text.trim() === text.slice(sentence.start, sentence.end).trim())) return { ...span, audioStart: parts[0].audioStart, audioEnd: parts.at(-1)!.audioEnd };
  const anchor = parts.length === 1 ? parts[0] : undefined, prefix = material.blocks.slice(0, material.blocks.findIndex(block => block.id === span.blockId)).map(block => block.text).join(' ');
  const words = Math.max(1, englishWords(anchor?.text ?? material.blocks.map(block => block.text).join(' ')).length), before = englishWords(anchor ? text.slice(anchor.start, sentence.start) : prefix + ' ' + text.slice(0, sentence.start)).length, length = englishWords(text.slice(sentence.start, sentence.end)).length;
  const start = anchor?.audioStart ?? 0, duration = (anchor?.audioEnd ?? material.audio!.duration) - start;
  return { ...span, audioStart: Math.max(start, start + duration * before / words - 2), audioEnd: Math.min(anchor?.audioEnd ?? material.audio!.duration, start + duration * (before + length) / words + 2), audioTiming: 'estimated' };
}
function withTiming(material: Material, question: Question, segments: readonly Alignment[], cache: Sentences): Question {
  const { blockId: _block, ...evidence } = timedSpan(material, { blockId: question.blockId, ...question.evidence }, segments, cache); void _block;
  if ('gaps' in question) return { ...question, evidence, gaps: question.gaps.map(gap => { const { blockId: _block, ...evidence } = timedSpan(material, { blockId: question.blockId, ...gap.evidence }, segments, cache); void _block; return { ...gap, evidence }; }) };
  const prompt = 'kind' in question && question.kind === 'completion' ? question.prompt.replace('Complete with one word from the passage.', 'Listen and complete with one word from the recording.') : 'steps' in question ? 'Listen and arrange these sentences in their recorded order.' : question.prompt;
  return { ...question, ...('spans' in question ? { spans: question.spans.map(span => ({ ...span, ...timedSpan(material, span, segments, cache) })) } : {}), prompt, evidence, ...(question.additionalEvidence ? { additionalEvidence: question.additionalEvidence.map(span => timedSpan(material, span, segments, cache)) } : {}) };
}
export function listeningAnswerSpans(question: Question): Span[] {
  if (globalQuestion(question)) return [];
  if ('gaps' in question) return question.gaps.map(gap => ({ blockId: question.blockId, ...gap.evidence }));
  const spans = references(question);
  return questionSlots(question) === 1 ? [{ ...spans[0], audioStart: Math.min(...spans.map(span => span.audioStart ?? Infinity)), audioEnd: Math.max(...spans.map(span => span.audioEnd ?? 0)) }] : spans.length === questionSlots(question) ? spans : [];
}
function questionTiming(question: Question) {
  const spans = listeningAnswerSpans(question);
  const valid = (globalQuestion(question) || spans.length === questionSlots(question))
    && spans.every((span, i) => i === 0 || (span.audioStart ?? 0) >= (spans[i - 1].audioStart ?? 0));
  const heavy = heavyQuestion(question);
  return { valid, heavy, start: spans[0]?.audioStart ?? 0, end: spans.at(-1)?.audioEnd ?? Infinity, points: spans.map(span => ({ ...span, heavy })) };
}
function validTimings(selected: ReturnType<typeof questionTiming>[], level: Lesson['targetLevel']) {
  if (selected.some(item => !item.valid)) return false;
  const groups = selected.filter(item => item.points.length).sort((a, b) => a.start - b.start);
  if (groups.some((group, index) => index > 0 && group.start < groups[index - 1].end)) return false;
  const points = selected.flatMap(item => item.points).sort((a, b) => (a.audioEnd ?? Infinity) - (b.audioEnd ?? Infinity));
  for (let index = 0; index < points.length; index++) {
    const point = points[index], previous = points[index - 1];
    if (point.audioStart === undefined || point.audioEnd === undefined || point.audioStart >= point.audioEnd) return false;
    if (!previous) continue;
    const spacing = listeningSpacing(level, point.heavy || previous.heavy), safety = point.audioTiming || previous.audioTiming ? 1.25 : 1;
    if (point.audioEnd - previous.audioEnd! < spacing.minimum * safety || point.audioStart - previous.audioEnd! < spacing.response * safety) return false;
  }
  return true;
}
export function listeningSpacingValid(selected: readonly Question[], level: Lesson['targetLevel']) {
  return validTimings(selected.map(questionTiming), level);
}
function information(material: Material, question: Question, sentences: Sentences) {
  if (globalQuestion(question)) return [`global:${/purpose/i.test(question.prompt) ? 'purpose' : /attitude/i.test(question.prompt) ? 'attitude' : 'main-point'}`];
  return references(question).flatMap(span => overlapping(material, span, sentences).map(sentence => sentence.segment.toLowerCase().replace(/\s+/g, ' ').trim()));
}
export function choose(material: Material, pool: readonly Question[], target: number, skill: Lesson['skill'], level: Lesson['targetLevel'], sentences: Sentences = new Map()) {
  const offsets = new Map<string, number>();
  // Strategies revisit the same questions. Derive answer spans and their weights once per pool.
  const timings = new Map(skill === 'listening' ? pool.map(question => [question, questionTiming(question)] as const) : []);
  const timing = (question: Question) => timings.get(question)!;
  let length = 0;
  for (const block of material.blocks) { offsets.set(block.id, length); length += block.text.length; }
  const locations = new Map(pool.map(question => [question, skill === 'listening' ? (question.evidence.audioEnd ?? 0) / material.audio!.duration
    : (offsets.get(question.blockId)! + question.evidence.start) / Math.max(1, length)]));
  const position = (question: Question) => locations.get(question)!;
  const keys = new Map(pool.map(question => [question, information(material, question, sentences)]));
  const required = material.questions[0], anchor = pool.find(question => question.id === required?.id);
  let best: Question[] = [], bestValue = -Infinity;
  for (const strategy of [0, 1, 2, 3]) {
    const selected: Question[] = (material.id.startsWith('corpus-') || anchor && questionSlots(anchor) > 1) && anchor && questionSlots(anchor) <= target && (!globalQuestion(anchor) || questionSlots(anchor) <= 2) && (skill !== 'listening' || validTimings([timing(anchor)], level)) ? [anchor] : [], used = new Set(selected.flatMap(question => keys.get(question)!)); let slots = answerPointCount(selected);
    while (slots < target) {
      const eligible = pool.filter(question => !selected.includes(question) && slots + questionSlots(question) <= target && !keys.get(question)!.some(key => used.has(key)) && (!globalQuestion(question) || selected.filter(globalQuestion).reduce((sum, question) => sum + questionSlots(question), 0) + questionSlots(question) <= 2) && (skill !== 'listening' || ((!selected.length || !anchor || !material.id.startsWith('corpus-') || selected[0] !== anchor || globalQuestion(anchor) || globalQuestion(question) || position(question) >= position(anchor)) && validTimings([...selected.map(timing), timing(question)], level))));
      if (!eligible.length) break;
      const rank = (question: Question) => {
        const distance = selected.length ? Math.min(...selected.map(other => Math.abs(position(question) - position(other)))) : 1 - Math.abs(position(question) - .5), original = material.questions.some(other => other.id === question.id) ? .2 : 0;
        const nearby = skill === 'listening' && !globalQuestion(question) ? Math.min(1, Math.min(...selected.filter(other => !globalQuestion(other)).map(other => Math.abs(position(question) - position(other)) * material.audio!.duration)) / listeningSpacing(level, timing(question).heavy).preferred) : 1;
        return distance + original + nearby * .15 + (strategy === 1 ? -questionSlots(question) : strategy === 2 ? questionSlots(question) : 0) + (strategy === 3 ? -position(question) : 0);
      };
      // Only the first maximum is used. Score once and keep the original order for ties.
      let question = eligible[0];
      if (strategy === 0 && !selected.length && anchor && eligible.includes(anchor)) question = anchor;
      else {
        let highest = rank(question);
        for (let i = 1; i < eligible.length; i++) {
          const score = rank(eligible[i]);
          if (score > highest) { highest = score; question = eligible[i]; }
        }
      }
      selected.push(question); slots += questionSlots(question); keys.get(question)!.forEach(key => used.add(key));
    }
    const positions = selected.map(position).sort((a, b) => a - b), coverage = positions.length > 1 ? positions.at(-1)! - positions[0] : 0, value = slots * 10 + coverage + Number(selected.some(question => question.id === material.questions[0]?.id)) * .1 + new Set(selected.map(questionKind)).size * .08;
    if (value > bestValue) { bestValue = value; best = selected; }
  }
  return best.sort((a, b) => material.id.startsWith('corpus-') && (a.id === material.questions[0]?.id || b.id === material.questions[0]?.id) ? Number(b.id === material.questions[0]?.id) - Number(a.id === material.questions[0]?.id) : skill === 'listening' ? Number(globalQuestion(a)) - Number(globalQuestion(b)) || position(a) - position(b) : position(a) - position(b));
}

type Candidates = (material: Material, level: Lesson['targetLevel'], seed: number, kinds: readonly CorpusQuestionKind[]) => Question[];
export function practiceReady(lesson: Lesson, kinds: readonly CorpusQuestionKind[] = []) {
  return lesson.mode === 'check' || lesson.materials.every(material => material.quantity?.revision === quantityRevision
    && (!kinds.length || material.questions.every(question => kinds.includes(questionKind(question) as CorpusQuestionKind)))
    && (lesson.skill === 'reading' || listeningSpacingValid(material.questions, lesson.targetLevel)));
}

export function assemblePractice(candidates: Candidates, raw: Lesson, banks: readonly SpokenCorpus[] = [], kinds: readonly CorpusQuestionKind[] = []): Lesson {
  const lesson = lessonSchema.parse(raw);
  if (practiceReady(lesson, kinds)) return lesson;
  const level = lesson.generation?.generator === 'corpus-v1' ? lesson.generation.startingPoint ?? lesson.targetLevel : lesson.targetLevel, seed = lesson.generation?.seed ?? 0;
  lesson.organization = 'material-v1';
  let remaining = lesson.skill === 'reading' ? 12 : 20;
  if (lesson.materials.length > remaining) throw new Error('TOO_MANY_PRACTICE_MATERIALS');
  const clips = lesson.skill === 'listening' ? banks.flatMap(bank => bank.records.flatMap(record => record.clips)) : [];
  const lengths = lesson.materials.map(material => lesson.skill === 'reading' ? readingWordCount(material) : material.audio!.duration), baselines = lengths.map(length => quantityBudget(lesson.skill, length).baseline);
  for (const [index, material] of lesson.materials.entries()) {
    const length = lengths[index], budget = quantityBudget(lesson.skill, length);
    if (!budget.baseline) throw new Error('NO_USABLE_CONTENT');
    const clip = material.blocks.length === 1 ? clips.find(clip => material.audio?.sha256 === clip.audio.sha256 && material.audio.duration === clip.audio.duration && material.blocks[0].text === clip.text) : undefined;
    const sentences: Sentences = new Map();
    const originals = material.questions.map(responseParts).filter(question => !kinds.length || kinds.includes(questionKind(question) as CorpusQuestionKind)), additions = candidates(material, level, seed, kinds).map(question => lesson.skill === 'listening' ? withTiming(material, question, clip?.segments ?? [], sentences) : question);
    const ids = new Set<string>();
    const pool = [...spread(originals, 160), ...additions].filter(question => {
      if (ids.has(question.id)) return false;
      ids.add(question.id);
      return true;
    });
    const available = remaining - (lesson.materials.length - index - 1), fair = Math.max(1, Math.floor(remaining * budget.baseline / baselines.slice(index).reduce((sum, value) => sum + value, 0)));
    let target = Math.min(budget.baseline, fair, available), chosen = choose(material, pool, target, lesson.skill, level, sentences);
    const reasons: NonNullable<Material['quantity']>['reasons'] = [];
    if (target < budget.baseline) reasons.push('session-budget');
    // A shorter extra question must not displace the paired reading task.
    const anchor = originals.find(question => question.id === material.questions[0]?.id);
    const intactLimit = Math.min(available, budget.maximum, budget.baseline + (budget.baseline >= 10 ? 2 : 1));
    if (lesson.skill === 'reading' && material.id.startsWith('corpus-') && anchor && ('rows' in anchor || 'pairs' in anchor)
      && questionSlots(anchor) > target && questionSlots(anchor) <= intactLimit) {
      target = questionSlots(anchor);
      chosen = choose(material, pool, target, lesson.skill, level, sentences);
      reasons.push('intact-groups');
    }
    if (chosen.some(question => 'criteria' in question) && target > 3) { target--; chosen = choose(material, pool, target, lesson.skill, level, sentences); reasons.push('complexity'); }
    if (answerPointCount(chosen) < target) {
      const smallest = Math.min(...pool.map(questionSlots));
      if (smallest > target && smallest <= intactLimit) { target = smallest; chosen = choose(material, pool, target, lesson.skill, level, sentences); reasons.push('intact-groups'); }
    }
    if (answerPointCount(chosen) < target) {
      if (lesson.skill === 'listening' && pool.some(question => !globalQuestion(question) && !listeningAnswerSpans(question).length)) reasons.push('incomplete-slot-timing');
      if (lesson.skill === 'listening' && answerPointCount(pool) >= target) reasons.push('timing-spacing');
      else reasons.push(kinds.length && additions.length === 0 ? 'unsupported-question-kind' : 'insufficient-independent-points');
    }
    if (!chosen.length) throw new Error('NO_USABLE_QUESTIONS');
    if (lesson.skill === 'listening') {
      if (!listeningSpacingValid(chosen, level)) throw new Error('INVALID_LISTENING_SPACING');
    }
    if (lesson.mode) for (const question of chosen) delete question.hints;
    const estimated = chosen.some(question => references(question).some(span => span.audioTiming) || 'gaps' in question && question.gaps.some(gap => gap.evidence.audioTiming));
    if (estimated) reasons.push('estimated-timing');
    material.questions = chosen;
    remaining -= answerPointCount(chosen);
    material.quantity = { revision: quantityRevision, length, baseline: budget.baseline, target, actual: answerPointCount(chosen), preferSegments: budget.preferSegments, timing: lesson.skill === 'reading' ? 'not-applicable' : estimated ? 'estimated' : clip ? 'aligned' : 'provided', reasons: [...new Set(reasons)] };
    if (material.quantity.actual > budget.maximum || material.quantity.actual > target) throw new Error('QUESTION_BUDGET_EXCEEDED');
  }
  return lessonSchema.parse(lesson);
}

// A valid, mandatory first question already fills a one-point recording.
// Reuse the usual validation, timing and quantity rules without loading extra question generators.
export function singlePointListening(lesson: Lesson, kinds: readonly CorpusQuestionKind[]) {
  if (lesson.skill !== 'listening' || lesson.mode) return;
  const level = lesson.generation?.generator === 'corpus-v1' ? lesson.generation.startingPoint ?? lesson.targetLevel : lesson.targetLevel;
  const complete = lesson.materials.every(material => {
    const first = material.questions[0];
    return material.id.startsWith('corpus-') && quantityBudget('listening', material.audio?.duration).baseline === 1
      && first && questionSlots(first) === 1 && (!kinds.length || kinds.includes(questionKind(first) as CorpusQuestionKind))
      && listeningSpacingValid([first], level);
  });
  if (complete) return assemblePractice(() => [], lesson, [], kinds);
}
