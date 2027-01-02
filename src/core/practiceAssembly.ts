import { parsePracticeLesson, responsePartsSchema, type Lesson, type Question, type CorpusQuestionKind } from '../shared/content';
import { afterListeningQuestion, answerPointCount, englishWords, listeningSpacing, quantityBudget, quantityRevision, questionSlots, readingWordCount } from '../shared/practiceQuantity';
import { communityMaterialLimit, workspaceQuestionLimit } from '../shared/practiceWorkspace';
import { gapSegments, sentenceSegments, timedGap } from './corpusSegments';
import type { SpokenCorpus } from './spokenCorpus';

type Material = Lesson['materials'][number];
export type Alignment = { start: number; end: number; audioStart: number; audioEnd: number; text: string };
type Span = Question['evidence'] & { blockId: string };
const references = (question: Question): Span[] => [{ blockId: question.blockId, ...question.evidence }, ...(question.additionalEvidence ?? [])];
const globalQuestion = afterListeningQuestion;
const questionKind = (question: Question) => 'kind' in question ? question.kind === 'gap-fill' ? 'completion' : question.kind : 'choice';
const matchesKind = (question: Question, kinds: readonly CorpusQuestionKind[]) => !kinds.length || kinds.includes(questionKind(question) as CorpusQuestionKind);
const heavyQuestion = (question: Question) => 'rows' in question || 'pairs' in question || 'criteria' in question || question.prompt.length > 240 || 'options' in question && question.options.join(' ').length > 320 || 'kind' in question && question.kind === 'completion' && englishWords(question.answer).length > 2;

export function spread<T>(items: readonly T[], maximum: number): T[] { return items.length <= maximum ? [...items] : Array.from({ length: maximum }, (_, index) => items[Math.round(index * (items.length - 1) / (maximum - 1))]); }
function responseParts(question: Question): Question {
  if (!('criteria' in question) || question.parts) return question;
  const numbered = [...question.prompt.matchAll(/(?:^|\n)\s*\d+[.)]\s+([^]*?)(?=\n\s*\d+[.)]\s+|$)/g)].map(match => match[1]), questions = question.prompt.match(/[^?]+\?/g) ?? [];
  const parts = numbered.length > 1 ? numbered : questions.length > 1 ? [...questions.slice(0, -1), question.prompt.slice(questions.slice(0, -1).join('').length)] : [];
  if (parts.length < 2 || parts.length > 12) return question;
  const inferred = responsePartsSchema.safeParse(parts.map(part => part.trim()));
  return inferred.success ? { ...question, parts: inferred.data } : question;
}

type Sentences = Map<string, ReturnType<typeof sentenceSegments>>;
function overlapping(material: Material, span: Span, cache: Sentences) {
  if (!cache.has(span.blockId)) cache.set(span.blockId, gapSegments(sentenceSegments(material.blocks.find(block => block.id === span.blockId)!.text)));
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
  const prompt = 'kind' in question && question.kind === 'completion'
    ? timedGap(question.prompt.replace('Complete with one word from the passage.', 'Listen and complete with one word from the recording.'), evidence.audioStart)
    : 'steps' in question ? 'Listen and arrange these sentences in their recorded order.' : question.prompt;
  return { ...question, ...('spans' in question ? { spans: question.spans.map(span => ({ ...span, ...timedSpan(material, span, segments, cache) })) } : {}), prompt, evidence, ...(question.additionalEvidence ? { additionalEvidence: question.additionalEvidence.map(span => timedSpan(material, span, segments, cache)) } : {}) };
}
// Corpus year rows rotate by seed. Keep each answer paired with its evidence when following the audio.
export function orderedListeningRows(question: Question): Question {
  if (!('rows' in question) || !question.id.endsWith('-years')) return question;
  const spans = references(question);
  if (spans.length !== question.rows.length || spans.some(span => span.audioStart === undefined)) return question;
  const entries = question.rows.map((row, index) => ({ row, span: spans[index] }))
    .sort((a, b) => a.span.audioStart! - b.span.audioStart!);
  const { blockId, ...evidence } = entries[0].span;
  return { ...question, blockId, rows: entries.map(item => item.row), evidence, additionalEvidence: entries.slice(1).map(item => item.span) };
}

export function listeningAnswerSpans(question: Question): Span[] {
  return answerSpans(question, false);
}

function answerSpans(question: Question, replay: boolean): Span[] {
  if (globalQuestion(question)) return [];
  if ('gaps' in question) return question.gaps.map(gap => ({ blockId: question.blockId, ...gap.evidence }));
  const spans = references(question);
  const slots = questionSlots(question);
  if (slots !== 1) return spans.length === slots ? spans : [];
  return [{ ...spans[0], audioStart: Math.min(...spans.map(span => span.audioStart ?? Infinity)),
    audioEnd: Math.max(...spans.map(span => span.audioEnd ?? 0)),
    // Saved groups used only the primary range to set the spacing margin.
    ...(!replay && spans.some(span => span.audioTiming) && { audioTiming: 'estimated' as const }) }];
}
function questionTiming(question: Question, replay = false) {
  const spans = answerSpans(question, replay);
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
export function listeningSpacingValid(selected: readonly Question[], level: Lesson['targetLevel'], replay = false) {
  return validTimings(selected.map(question => questionTiming(question, replay)), level);
}
const sentenceKey = (text: string) => text.toLowerCase().replace(/\s+/g, ' ').trim();
function information(material: Material, question: Question, sentences: Sentences) {
  if (globalQuestion(question)) return [`global:${/purpose/i.test(question.prompt) ? 'purpose' : /attitude/i.test(question.prompt) ? 'attitude' : 'main-point'}`];
  return references(question).flatMap(span => overlapping(material, span, sentences).map(sentence => sentenceKey(sentence.segment)));
}

function visibleOptions(question: Question) {
  if ('options' in question) return question.options;
  if ('spans' in question) return question.spans.map(span => span.text);
  if ('steps' in question) return question.steps;
  if ('pairs' in question) return [...question.choices, ...question.pairs.map(pair => pair.label)];
  if ('rows' in question) return question.rows.map(row => row.label);
  return 'criteria' in question ? question.parts ?? [] : [];
}

// Treat quoted gap sentences as shared evidence so both questions cannot appear together.
function markListeningClues(material: Material, keys: Map<Question, string[]>, sentences: Sentences) {
  const clue = (text: string) => sentenceKey(text).normalize().replace(/^["“‘'] ?| ?["”’']$/gu, '').replace(/[.!?]$/u, '');
  // Apostrophes inside contractions belong to the quoted sentence.
  const quotes = /"[^"]+"|“[^“”]+”|(?<![\p{L}\p{N}])['‘](?:[^'‘’]|(?<=\p{L})['’](?=\p{L}))+['’]/gu;
  const gaps = new Set<string>();
  for (const [question, sources] of keys) {
    if ('gaps' in question) {
      for (const span of listeningAnswerSpans(question)) {
        for (const sentence of overlapping(material, span, sentences)) gaps.add(clue(sentence.segment));
      }
    } else if ('kind' in question && question.kind === 'completion') {
      for (const source of sources) gaps.add(clue(source));
    }
  }
  if (!gaps.size) return;
  for (const [question, sources] of keys) {
    const shared = sources.map(key => key.normalize());
    const mark = (text: string) => {
      const key = clue(text);
      if (key && gaps.has(key)) shared.push('gap:' + key);
    };
    for (const source of sources) mark(source);
    for (const text of [question.prompt, ...visibleOptions(question)]) {
      mark(text);
      for (const [quote] of text.matchAll(quotes)) mark(quote);
      if (/[.!?]\s+\S|[\r\n]/u.test(text)) {
        for (const { segment } of sentenceSegments(text)) mark(segment);
      }
    }
    keys.set(question, shared);
  }
}

export function choose(material: Material, pool: readonly Question[], target: number, skill: Lesson['skill'], level: Lesson['targetLevel'], sentences: Sentences = new Map(), replay = false) {
  const offsets = new Map<string, number>();
  // Strategies revisit the same questions. Derive answer spans and their weights once per pool.
  const timings = new Map(skill === 'listening' ? pool.map(question => [question, questionTiming(question, replay)] as const) : []);
  const timing = (question: Question) => timings.get(question)!;
  let length = 0;
  for (const block of material.blocks) { offsets.set(block.id, length); length += block.text.length; }
  const locations = new Map(pool.map(question => [question, skill === 'listening' ? (question.evidence.audioEnd ?? 0) / material.audio!.duration
    : (offsets.get(question.blockId)! + question.evidence.start) / Math.max(1, length)]));
  const position = (question: Question) => locations.get(question)!;
  const keys = new Map(pool.map(question => [question, information(material, question, sentences)]));
  if (skill === 'listening' && !replay) markListeningClues(material, keys, sentences);
  const authoredIds = new Set(material.questions.map(question => question.id));
  const corpus = material.id.startsWith('corpus-');
  const requiredId = material.questions[0]?.id;
  const anchor = pool.find(question => question.id === requiredId);
  const fixed = anchor && (corpus || questionSlots(anchor) > 1) && questionSlots(anchor) <= target
    && (!globalQuestion(anchor) || questionSlots(anchor) <= 2)
    && (skill !== 'listening' || validTimings([timing(anchor)], level));
  let best: Question[] = [], bestValue = -Infinity;
  for (const strategy of [0, 1, 2, 3]) {
    const selected = fixed ? [anchor] : [];
    const used = new Set(selected.flatMap(question => keys.get(question)!));
    let slots = answerPointCount(selected);
    while (slots < target) {
      const globalSlots = answerPointCount(selected.filter(globalQuestion));
      const prior = skill === 'listening' ? selected.map(timing) : undefined;
      const first = corpus && anchor && selected[0] === anchor && !globalQuestion(anchor) ? anchor : undefined;
      const eligible = pool.filter(question => {
        const size = questionSlots(question);
        if (selected.includes(question) || slots + size > target || keys.get(question)!.some(key => used.has(key))) return false;
        if (globalQuestion(question) && globalSlots + size > 2) return false;
        if (!prior) return true;
        if (first && !globalQuestion(question) && position(question) < position(first)) return false;
        return validTimings([...prior, timing(question)], level);
      });
      if (!eligible.length) break;
      const rank = (question: Question) => {
        const at = position(question);
        let distance = selected.length ? Infinity : 1 - Math.abs(at - .5);
        let nearest = Infinity;
        for (const other of selected) {
          const gap = Math.abs(at - position(other));
          distance = Math.min(distance, gap);
          if (prior && !globalQuestion(other)) nearest = Math.min(nearest, gap);
        }
        const nearby = prior && !globalQuestion(question)
          ? Math.min(1, nearest * material.audio!.duration / listeningSpacing(level, timing(question).heavy).preferred) : 1;
        const original = authoredIds.has(question.id) ? .2 : 0;
        const weight = strategy === 1 ? -questionSlots(question) : strategy === 2 ? questionSlots(question) : 0;
        return distance + original + nearby * .15 + weight + (strategy === 3 ? -at : 0);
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
      selected.push(question);
      slots += questionSlots(question);
      keys.get(question)!.forEach(key => used.add(key));
    }
    const positions = selected.map(position);
    const coverage = positions.length > 1 ? Math.max(...positions) - Math.min(...positions) : 0;
    const value = slots * 10 + coverage + Number(selected.some(question => question.id === requiredId)) * .1
      + new Set(selected.map(questionKind)).size * .08;
    if (value > bestValue) { bestValue = value; best = selected; }
  }
  return best.sort((a, b) => {
    if (corpus && (a.id === requiredId || b.id === requiredId)) return Number(b.id === requiredId) - Number(a.id === requiredId);
    const global = skill === 'listening' ? Number(globalQuestion(a)) - Number(globalQuestion(b)) : 0;
    return global || position(a) - position(b);
  });
}

export type SavedPrompts = ReadonlyMap<string, string | undefined>;
type Candidates = (material: Material, level: Lesson['targetLevel'], seed: number, kinds: readonly CorpusQuestionKind[], prompts?: SavedPrompts) => Question[];
function practiceReady(lesson: Lesson, kinds: readonly CorpusQuestionKind[] = []) {
  return lesson.mode === 'check' || lesson.materials.every(material => material.quantity?.revision === quantityRevision
    && material.questions.every(question => matchesKind(question, kinds))
    && (lesson.skill === 'reading' || listeningSpacingValid(material.questions, lesson.targetLevel)));
}

function authoredPractice(lesson: Lesson): Lesson {
  const total = lesson.materials.reduce((sum, material) => sum + material.questions.length, 0);
  if (total <= workspaceQuestionLimit) return lesson;
  // Preserve each passage's first and last questions, then share the remaining slots proportionally.
  const ends = lesson.materials.reduce((sum, material) => sum + Math.min(2, material.questions.length), 0);
  let available = workspaceQuestionLimit - ends, remaining = total - ends;
  return { ...lesson, materials: lesson.materials.map(material => {
    const count = material.questions.length;
    if (count <= 2) return material;
    const extra = Math.round(available * (count - 2) / remaining);
    available -= extra;
    remaining -= count - 2;
    return { ...material, questions: spread(material.questions, extra + 2) };
  }) };
}

export function assemblePractice(candidates: Candidates, raw: Lesson, banks: readonly SpokenCorpus[] = [], kinds: readonly CorpusQuestionKind[] = [], prompts?: SavedPrompts): Lesson {
  const lesson = parsePracticeLesson(raw);
  if (practiceReady(lesson, kinds)) return lesson;
  const level = lesson.generation?.generator === 'corpus-v1' ? lesson.generation.startingPoint ?? lesson.targetLevel : lesson.targetLevel, seed = lesson.generation?.seed ?? 0;
  lesson.organization = 'material-v1';
  let remaining = lesson.skill === 'reading' ? 12 : 20;
  // A complete quantity report does not guarantee the recording fits automatic pacing.
  const authored = lesson.communityPackageId && !lesson.generation && lesson.materials.length <= communityMaterialLimit
    && lesson.materials.every(material => !!material.quantity === !!lesson.materials[0].quantity
      && material.questions.every(question => matchesKind(question, kinds)));
  if (lesson.materials.length > remaining) {
    if (authored) return authoredPractice(lesson);
    throw new Error('TOO_MANY_PRACTICE_MATERIALS');
  }
  const reserved = new Set(lesson.materials.flatMap(material => material.questions.map(question => question.id)));
  const assembled: Material[] = [];
  const clips = lesson.skill === 'listening' ? banks.flatMap(bank => bank.records.flatMap(record => record.clips)) : [];
  const lengths = lesson.materials.map(material => lesson.skill === 'reading' ? readingWordCount(material) : material.audio!.duration), baselines = lengths.map(length => quantityBudget(lesson.skill, length).baseline);
  if (authored && baselines.includes(0)) return authoredPractice(lesson);
  for (const [index, material] of lesson.materials.entries()) {
    const length = lengths[index], budget = quantityBudget(lesson.skill, length);
    if (!budget.baseline) throw new Error('NO_USABLE_CONTENT');
    const clip = material.blocks.length === 1 ? clips.find(clip => material.audio?.sha256 === clip.audio.sha256 && material.audio.duration === clip.audio.duration && material.blocks[0].text === clip.text) : undefined;
    const sentences: Sentences = new Map();
    if (prompts) for (const block of material.blocks) sentences.set(block.id, sentenceSegments(block.text));
    const questions = lesson.skill === 'listening' && lesson.generation?.generator === 'corpus-v1'
      ? material.questions.map(orderedListeningRows) : material.questions;
    const originals = questions.map(responseParts).filter(question => matchesKind(question, kinds));
    // The worked example is chosen before supplements. Keep its quoted sentences out of new questions.
    const example = lesson.generation?.generator === 'corpus-v1' ? lesson.workedExample?.en : undefined;
    const additions = candidates(material, level, seed, kinds, prompts)
      .filter(question => !example || !references(question).some(span => overlapping(material, span, sentences)
        .some(({ segment }) => example.includes(segment.trim()))))
      .map(question => lesson.skill === 'listening' ? withTiming(material, question, clip?.segments ?? [], sentences) : question);
    // Shortened material IDs can collide with authored questions or supplements in another material.
    const ids = new Set<string>();
    for (const question of additions) {
      const base = question.id;
      for (let serial = 1; reserved.has(question.id) || ids.has(question.id); serial++) {
        const suffix = `-${serial}`;
        question.id = base.slice(0, 80 - suffix.length) + suffix;
      }
      ids.add(question.id);
    }
    const availableQuestions = [...spread(originals, 160), ...additions];
    const pool = prompts ? availableQuestions.filter(q => prompts.has(q.id)) : availableQuestions;
    const available = remaining - (lesson.materials.length - index - 1), fair = Math.max(1, Math.floor(remaining * budget.baseline / baselines.slice(index).reduce((sum, value) => sum + value, 0)));
    const select = (count: number) => choose(material, pool, count, lesson.skill, level, sentences, !!prompts);
    let target = Math.min(budget.baseline, fair, available), chosen = select(target);
    const reasons: NonNullable<Material['quantity']>['reasons'] = [];
    if (target < budget.baseline) reasons.push('session-budget');
    // A shorter extra question must not displace the paired reading task.
    const anchor = originals.find(question => question.id === material.questions[0]?.id);
    const intactLimit = Math.min(available, budget.maximum, budget.baseline + (budget.baseline >= 10 ? 2 : 1));
    if (lesson.skill === 'reading' && material.id.startsWith('corpus-') && anchor && ('rows' in anchor || 'pairs' in anchor)
      && questionSlots(anchor) > target && questionSlots(anchor) <= intactLimit) {
      target = questionSlots(anchor);
      chosen = select(target);
      reasons.push('intact-groups');
    }
    if (chosen.some(question => 'criteria' in question) && target > 3) { target--; chosen = select(target); reasons.push('complexity'); }
    if (answerPointCount(chosen) < target) {
      const smallest = Math.min(...pool.map(questionSlots));
      if (smallest > target && smallest <= intactLimit) { target = smallest; chosen = select(target); reasons.push('intact-groups'); }
    }
    if (answerPointCount(chosen) < target) {
      if (lesson.skill === 'listening' && pool.some(question => !globalQuestion(question) && !listeningAnswerSpans(question).length)) reasons.push('incomplete-slot-timing');
      if (lesson.skill === 'listening' && answerPointCount(pool) >= target) reasons.push('timing-spacing');
      else reasons.push(kinds.length && additions.length === 0 ? 'unsupported-question-kind' : 'insufficient-independent-points');
    }
    if (!chosen.length) {
      // Automatic grouping and pacing can also exclude otherwise valid authored questions.
      if (authored) return authoredPractice(lesson);
      throw new Error('NO_USABLE_QUESTIONS');
    }
    if (lesson.skill === 'listening') {
      if (!listeningSpacingValid(chosen, level, !!prompts)) throw new Error('INVALID_LISTENING_SPACING');
    }
    for (const question of chosen) {
      if (lesson.mode && question.hints) delete question.hints;
      reserved.add(question.id);
    }
    const estimated = chosen.some(question => references(question).some(span => span.audioTiming) || 'gaps' in question && question.gaps.some(gap => gap.evidence.audioTiming));
    if (estimated) reasons.push('estimated-timing');
    remaining -= answerPointCount(chosen);
    const quantity: Material['quantity'] = { revision: quantityRevision, length, baseline: budget.baseline, target, actual: answerPointCount(chosen), preferSegments: budget.preferSegments, timing: lesson.skill === 'reading' ? 'not-applicable' : estimated ? 'estimated' : clip ? 'aligned' : 'provided', reasons: [...new Set(reasons)] };
    if (quantity.actual > budget.maximum || quantity.actual > target) throw new Error('QUESTION_BUDGET_EXCEEDED');
    assembled.push({ ...material, questions: chosen, quantity });
  }
  return parsePracticeLesson({ ...lesson, materials: assembled });
}

// A valid, mandatory first question already fills a one-point recording.
// Reuse the usual validation, timing and quantity rules without loading extra question generators.
export function singlePointListening(lesson: Lesson, kinds: readonly CorpusQuestionKind[]) {
  if (lesson.skill !== 'listening' || lesson.mode) return;
  const level = lesson.generation?.generator === 'corpus-v1' ? lesson.generation.startingPoint ?? lesson.targetLevel : lesson.targetLevel;
  const complete = lesson.materials.every(material => {
    const first = material.questions[0];
    return material.id.startsWith('corpus-') && quantityBudget('listening', material.audio?.duration).baseline === 1
      && first && questionSlots(first) === 1 && matchesKind(first, kinds)
      && listeningSpacingValid([first], level);
  });
  if (complete) return assemblePractice(() => [], lesson, [], kinds);
}
