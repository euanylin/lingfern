import { followMotionPreference } from './motion';
import { keyboardClick } from './cardInteraction';
import { SingleLineField } from './SingleLineField';
import './MaterialWorkspace.css';
import { useLayoutEffect, useRef } from 'react';
import { type Answer, type Question } from '../shared/content';
import { fitsGapWordLimit } from '../shared/answerMatching';
import { localeDirection, type Locale } from '../shared/locale';
import { messages } from '../locales';
import { copy } from './i18n';
import { SettingsPicker } from './SettingsPicker';

export default function QuestionInputs({ question, answer, onChange, disabled, locale, instructionLocale = locale, listening = false, start = 1, reviewCorrect }: { question: Question; answer?: Answer; onChange: (answer: Answer) => void; disabled: boolean; locale: Locale; instructionLocale?: Locale; listening?: boolean; start?: number; reviewCorrect?: boolean | null }) {
  const t = copy[locale], instructions = copy[instructionLocale];
  const sequence = useRef<HTMLOListElement>(null), positions = useRef(new Map<Element, number>());
  const choices = useRef<HTMLDivElement>(null);
  const sequenceFocus = useRef<(() => HTMLButtonElement | null | undefined) | undefined>(undefined);
  const captureSequence = () => {
    positions.current = new Map(Array.from(sequence.current?.children ?? [], element => {
      const row = element as HTMLElement;
      return [row, row.offsetTop + new DOMMatrixReadOnly(getComputedStyle(row).transform).m42];
    }));
  };
  useLayoutEffect(() => {
    const rows = Array.from(sequence.current?.children ?? []) as HTMLElement[];
    if (positions.current.size && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // Read every destination before cancelling or starting any transforms.
      const offsets = rows.map(row => {
        const previous = positions.current.get(row);
        return previous === undefined ? 0 : previous - row.offsetTop;
      });
      const running = rows.flatMap(row => row.getAnimations().filter(animation => animation.id === 'sequence-move'));
      running.forEach(animation => animation.cancel());
      rows.forEach((row, index) => {
        if (offsets[index]) followMotionPreference(row.animate({ transform: [`translateY(${offsets[index]}px)`, 'none'] },
          { id: 'sequence-move', duration: 220, easing: 'cubic-bezier(.2,0,0,1)' }));
      });
    }
    positions.current.clear();
    const nextControl = sequenceFocus.current?.();
    sequenceFocus.current = undefined;
    nextControl?.focus();
  }, [answer]);
  const setCell = (index: number, value: string, length: number) => {
    const next = Array.isArray(answer) ? [...answer] : Array.from({ length }, () => '');
    next[index] = value; onChange(next);
  };
  if ('gaps' in question) {
    const values = Array.isArray(answer) ? answer : [];
    const overLimit = question.gaps.map((gap, i) => !disabled && !fitsGapWordLimit(values[i] ?? '', gap.maxWords));
    return <fieldset disabled={disabled} className="gap-passage" lang="en" dir="ltr">
      <legend className="sr-only">{question.prompt}</legend>
      {question.passage.split(/(\{\{g\d+\}\})/).map((part, index) => {
        const i = question.gaps.findIndex(gap => `{{${gap.id}}}` === part);
        if (i < 0) return <span key={index}>{part}</span>;
        const number = start + i;
        return <label className="inline-gap" key={part}><span>{number}</span><SingleLineField
          pastedLineBreak=" " id={`answer-${question.id}-${i}`} aria-label={`${number}. ${question.prompt}`}
          aria-invalid={overLimit[i] || undefined} aria-describedby={overLimit[i] ? `gap-limit-${number}` : undefined}
          maxLength={80} autoCapitalize="off" value={values[i] ?? ''} onChange={event => setCell(i, event.target.value, question.gaps.length)}
        /></label>;
      })}
      {question.gaps.map((gap, i) => overLimit[i] && <p role="status" className="error" key={gap.id} id={`gap-limit-${start + i}`} lang={locale} dir={localeDirection(locale)}>
        {t.gapWordLimit.replace('{number}', String(start + i)).replace('{limit}', String(gap.maxWords))}
      </p>)}
    </fieldset>;
  }
  if ('criteria' in question) return <fieldset disabled={disabled}>{question.parts ? question.parts.map((prompt, index) => <label className="response-answer" key={index}><span lang="en" dir="ltr">{start + index}. {prompt}</span><textarea autoComplete="off" id={`answer-${question.id}-${index}`} lang="en" dir="ltr" rows={5} maxLength={4000} value={Array.isArray(answer) ? answer[index] ?? '' : ''} onChange={event => setCell(index, event.target.value, question.parts!.length)}/></label>) : <label className="response-answer"><span lang={instructionLocale} dir={localeDirection(instructionLocale)}>{instructions.responseInstruction}</span><textarea autoComplete="off" id={`answer-${question.id}-0`} lang="en" dir="ltr" rows={5} maxLength={4000} value={typeof answer === 'string' ? answer : ''} onChange={event => onChange(event.target.value)}/></label>}</fieldset>;
  if ('pairs' in question) return <fieldset disabled={disabled} className="matching-answers" lang="en" dir="ltr"><legend lang={instructionLocale} dir={localeDirection(instructionLocale)}>{instructions.matchingInstruction}</legend>{question.pairs.map((pair, index) => <SettingsPicker floating key={pair.label} label={`${start + index}. ${pair.label}`} value={Array.isArray(answer) ? answer[index] ?? '' : ''} options={[{ value: '', label: t.matchingChoose, lang: locale }, ...question.choices.map(value => ({ value, label: value, lang: 'en' }))]} disabled={disabled} onChange={value => setCell(index, value, question.pairs.length)}/>)}</fieldset>;
  if ('rows' in question) return <fieldset disabled={disabled}><legend lang={instructionLocale} dir={localeDirection(instructionLocale)}>{instructions.tableInstruction}</legend><div className="answer-table">{question.rows.map((row, index) => <label key={row.label}><span lang="en">{start + index}. {row.label}</span><SingleLineField pastedLineBreak=" " id={`answer-${question.id}-${index}`} lang="en" dir="ltr" inputMode={/^\d{4}$/.test(row.answer) ? 'numeric' : 'text'} maxLength={60} value={Array.isArray(answer) ? answer[index] ?? '' : ''} onChange={event => setCell(index, event.target.value, question.rows.length)}/></label>)}</div></fieldset>;
  if ('steps' in question) {
    const selected = Array.isArray(answer) ? answer : [];
    const remaining = question.steps.filter(step => !selected.includes(step));
    function move(index: number, offset: number, keyboard: boolean) {
      captureSequence();
      const next = [...selected], destination = index + offset;
      [next[index], next[destination]] = [next[destination], next[index]];
      if (keyboard) sequenceFocus.current = () => {
        const row = sequence.current?.children[destination];
        const sameAction = row?.querySelector<HTMLButtonElement>(offset < 0 ? '[data-move=up]' : '[data-move=down]');
        return sameAction && !sameAction.disabled ? sameAction : row?.querySelector<HTMLButtonElement>('button:enabled');
      };
      onChange(next);
    }
    function add(step: string, index: number, keyboard: boolean) {
      if (keyboard) sequenceFocus.current = () => {
        const buttons = choices.current?.querySelectorAll('button');
        return buttons?.[Math.min(index, buttons.length - 1)] ?? sequence.current?.lastElementChild?.querySelector<HTMLButtonElement>('button:enabled');
      };
      onChange([...selected, step]);
    }
    function remove(step: string, keyboard: boolean) {
      captureSequence();
      if (keyboard) sequenceFocus.current = () => choices.current?.querySelector<HTMLButtonElement>(`button[value="${CSS.escape(step)}"]`);
      onChange(selected.filter(item => item !== step));
    }
    return <fieldset disabled={disabled}>
      <legend lang={instructionLocale} dir={localeDirection(instructionLocale)}>{instructions.sequenceInstruction}</legend>
      <ol className="sequence-order" ref={sequence}>{selected.map((step, index) => <li key={step}><span lang="en">{step}</span>
        <div className="sequence-controls">
          <button type="button" data-move="up" aria-label={`${t.moveUp}: ${step}`} disabled={disabled || !index} onClick={event => move(index, -1, keyboardClick(event.nativeEvent))}>↑</button>
          <button type="button" data-move="down" aria-label={`${t.moveDown}: ${step}`} disabled={disabled || index === selected.length - 1} onClick={event => move(index, 1, keyboardClick(event.nativeEvent))}>↓</button>
          <button type="button" aria-label={`${t.removeStep}: ${step}`} onClick={event => remove(step, keyboardClick(event.nativeEvent))}>×</button>
        </div>
      </li>)}</ol>
      <div className="sequence-choices" ref={choices}>{remaining.map((step, index) => <button type="button" key={step} value={step} lang="en" onClick={event => add(step, index, keyboardClick(event.nativeEvent))}>{step} ＋</button>)}</div>
    </fieldset>;
  }
  if ('kind' in question && question.kind === 'completion') return <fieldset disabled={disabled}><label className="completion-answer"><span lang={instructionLocale} dir={localeDirection(instructionLocale)}>{listening ? instructions.completionInstruction : messages('app_type_the_missing_word_from')[instructionLocale]}</span><SingleLineField pastedLineBreak=" " id={`answer-${question.id}-0`} lang="en" dir="ltr" maxLength={80} autoCapitalize="off" value={typeof answer === 'string' ? answer : ''} onChange={event => onChange(event.target.value)}/></label></fieldset>;
  const options = 'spans' in question ? question.spans.map(span => span.text) : question.options;
  return <fieldset disabled={disabled}><legend className="sr-only">{question.prompt}</legend>{options.map((option, index) => {
    const selected = answer === index;
    const result = selected && typeof reviewCorrect === 'boolean' ? (reviewCorrect ? 'correct' : 'incorrect') : undefined;
    return <label className={selected ? 'option selected' : 'option'} key={index} data-result={result}>
      <input type="radio" name={`answer-${question.id}`} checked={selected} onChange={() => onChange(index)}/>
      <span className="option-text"><span lang="en" dir="ltr">{option}</span>{result && <small className="result-status" data-result={result}>{reviewCorrect ? `✓ ${t.correct}` : `× ${t.incorrect}`}</small>}</span>
    </label>;
  })}</fieldset>;
}
