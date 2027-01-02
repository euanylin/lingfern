import { contentText, labelText, messages } from '../locales';
import { answerText, correctAnswerText, practiceLocale, type Lesson, type Locale, type Question } from '../shared/content';
import { questionSlots } from '../shared/practiceQuantity';
import { gutenbergTerms, isGutenbergSource } from '../shared/sourceLicence';
import type { Attempt } from '../data/db';
import { answerExplanation, audioAttribution } from './teachingCopy';
import { copy } from './i18n';

const labels = messages('aiHandoff');
const assessments = messages('selfAssessment');

export type HandoffProps = { locale: Locale; lesson: Lesson; material: Lesson['materials'][number]; question: Question; attempt: Attempt };
type Selection = Record<'goal' | 'material' | 'task' | 'response' | 'feedback', boolean>;

function firstSlot(lesson: Lesson, question: Question) {
  let start = 1;
  for (const material of lesson.materials) for (const item of material.questions) {
    if (item.id === question.id) return start;
    start += questionSlots(item);
  }
  return 1;
}

// An authored label may include a quotation, a printed line break or a source sentence with a blank.
const compact = (text: string) => text.normalize().trim().replace(/\s+/gu, ' ').toLowerCase();

function quotesMaterial(label: string, source: string) {
  if (/[«»“”"‘]|(?:^|\s)'|_{3,}/u.test(label)) return true;
  const value = compact(label);
  return source.includes(value) || value.includes(source)
    || value.split(/[:;]|(?<=[.!?]) /u).some(part => !!part.trim() && source.includes(part.trim()));
}

// Use the order shown before answering. Never derive options from the correct answer or the submission.
function taskText(lesson: Lesson, question: Question, material: string, full: boolean) {
  const lines = [question.prompt];
  if ('gaps' in question) {
    // Keep the identifiers used by the answer and feedback sections.
    lines.push(full ? question.passage : question.gaps.map(gap => '{{' + gap.id + '}}').join(' … '));
  } else {
    const source = full ? '' : compact(material);
    const add = (values: string[], start = 1, quotes = false) => {
      // If an option quotes the passage, mask the whole group. Masking just one can give away the answer.
      const hide = !full && (quotes || values.some(value => quotesMaterial(value, source)));
      values.forEach((value, index) => lines.push(`${start + index}. ${hide ? '…' : value}`));
    };
    if ('options' in question) add(question.options);
    if ('spans' in question) add(question.spans.map(span => span.text), 1, true);
    if ('steps' in question) add(question.steps, 1, true);
    if ('rows' in question) add(question.rows.map(row => row.label), firstSlot(lesson, question));
    if ('pairs' in question) {
      add(question.pairs.map(pair => pair.label), firstSlot(lesson, question));
      lines.push('');
      add(question.choices);
    }
    if ('criteria' in question && question.parts) add(question.parts, firstSlot(lesson, question));
  }
  return lines.join('\n');
}

export function handoffSections({ locale, lesson, material, question, attempt }: HandoffProps, included: Selection, materialExcerpt: string | null) {
  const t = labels[locale];
  const answer = answerText(question, attempt.answer);
  const correct = correctAnswerText(question);
  const evidence = [{ blockId: question.blockId, ...question.evidence }, ...(question.additionalEvidence ?? [])].map(span => {
    const block = material.blocks.find(item => item.id === span.blockId);
    return block ? block.text.slice(span.start, span.end) : '';
  }).filter(Boolean);
  const materialText = material.blocks.map(block => [block.title, block.text].filter(Boolean).join('\n')).join('\n\n');
  const contentLocale = practiceLocale(lesson, locale);
  const criteria = 'criteria' in question ? question.criteria.map((criterion, index) => {
    const rating = attempt.selfAssessment?.[index];
    return `${contentText(criterion, contentLocale)} · ${rating ? assessments[contentLocale][rating] : '—'}`;
  }) : [];
  const fields = {
    goal: `${lesson.skill} — ${contentText(lesson.goal, contentLocale)}`,
    material: `${materialExcerpt === null ? materialText : `${t.excerptOnly}\n${materialExcerpt}`}${!material.credit ? `\n\n${t.source}: ${material.audio ? `${material.audio.author}; ${material.audio.license}` : lesson.sourceId}` : ''}`,
    task: included.task ? taskText(lesson, question, materialText, included.material && materialExcerpt === null) : '',
    response: answer,
    feedback: [
      attempt.correct === null ? copy[locale].unscored : attempt.correct ? copy[locale].correct : copy[locale].incorrect,
      'criteria' in question && correct.trim() ? labelText(locale, copy[locale].possibleResponse) + correct : correct,
      evidence.join(' / '),
      answerExplanation(question, attempt.answer, contentLocale).text,
      ...criteria,
    ].filter(line => line.trim()).join('\n'),
  };
  const sections = (Object.keys(included) as (keyof typeof included)[]).filter(key => included[key]).map(key => ({ label: t[key], text: fields[key] }));
  const sourceCredit = material.credit ? [audioAttribution(material.credit.attribution), material.credit.license, material.credit.sourceUrl, material.audio?.author, material.audio?.license, material.audio?.sourceUrl].filter(Boolean).join('\n') : '';
  // A choice or ordering can quote the source. Some multi-part responses also carry the authored labels.
  const responseHasLabels = 'options' in question || 'spans' in question || 'steps' in question || 'rows' in question
    || 'pairs' in question || 'criteria' in question && !!question.parts;
  if (material.credit && (included.material || included.task || included.feedback || included.response && responseHasLabels)) sections.push({ label: t.source, text: sourceCredit + (isGutenbergSource(material.credit.sourceUrl) ? '\n\n' + gutenbergTerms : '') });
  return { materialText, sourceCredit, sections };
}
