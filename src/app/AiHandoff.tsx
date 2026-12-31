import { AnimatedDetails } from './AnimatedDetails';
import { contentText, messages } from '../locales';
import { answerExplanation, audioAttribution } from './teachingCopy';
import { GutenbergLicence } from './GutenbergLicence';
import { gutenbergTerms, isGutenbergSource } from '../shared/sourceLicence';
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { feedbackNotes, saveFeedbackNote, type Attempt, type FeedbackNote } from '../data/db';
import { prepareFeedback } from '../shared/ai-feedback';
import { practiceLocale, answerText, correctAnswerText, type Lesson, type Locale, type Question } from '../shared/content';
import { copy } from './i18n';
import { PracticeFeedback } from './api/PracticeFeedback';
import { SharingUpload } from './SharingUpload';
import { downloadTextFile } from './downloadTextFile';

const requests = messages('aiHandoff_requests');
const labels = messages('aiHandoff');

type Props = { locale: Locale; lesson: Lesson; material: Lesson['materials'][number]; question: Question; attempt: Attempt };

export const AiHandoff = memo(function AiHandoff(props: Props) {
  // Mount once on first expansion so collapsing a preview preserves edits and pending saves.
  const [open, setOpen] = useState<boolean>();
  return <AnimatedDetails className="ai-handoff" onExpandedChange={setOpen}>
    <summary>{labels[props.locale].title}</summary>
    {open !== undefined && <AiHandoffContent key={props.attempt.id} {...props} open={open}/>}
  </AnimatedDetails>;
});

export function AiHandoffContent({ locale, lesson, material, question, attempt, open }: Props & { open: boolean }) {
  const t = labels[locale];
  const [request, setRequest] = useState(0);
  const [included, setIncluded] = useState({ goal: true, material: true, task: true, response: true, feedback: true });
  const materialInput = useRef<HTMLTextAreaElement>(null);
  const [materialExcerpt, setMaterialExcerpt] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [pasted, setPasted] = useState('');
  const feedbackInput = useRef<HTMLTextAreaElement>(null);
  const review = useRef<HTMLDivElement>(null);
  const focusReply = useRef(false);
  const focusAfterSave = useRef<'input' | HTMLButtonElement | undefined>(undefined);
  const [pending, setPending] = useState<{ kind: FeedbackNote['kind']; content: string; unknownReferences: boolean }>();
  const processing = useRef(false);
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState<FeedbackNote[]>([]);
  const [readFailed, setReadFailed] = useState(false), [retry, setRetry] = useState(0);
  useEffect(() => {
    let current = true;
    void feedbackNotes.where('attemptId').equals(attempt.id).toArray().then(rows => {
      if (!current) return;
      const stored = rows.filter(row => row.profileId === attempt.profileId);
      // A delayed read may finish after a new note was saved.
      setNotes(previous => [...new Map([...stored, ...previous].map(note => [note.id, note])).values()]);
    }).catch(() => { if (current) setReadFailed(true); });
    return () => { current = false; };
  }, [attempt.id, attempt.profileId, retry]);
  useLayoutEffect(() => {
    // The saved preview can unmount, and the controls cannot receive focus until the busy state commits.
    if (busy) return;
    if (focusReply.current && pending) {
      focusReply.current=false;
      review.current?.focus({preventScroll:true});
      review.current?.scrollIntoView({block:'nearest'});
    }
    const target = focusAfterSave.current;
    focusAfterSave.current = undefined;
    if (!target || document.activeElement !== document.body) return;
    (target === 'input' ? feedbackInput.current : target)?.focus();
  }, [busy, pending]);
  function previewPlainText() {
    if (processing.current) return;
    const content = pasted.trim();
    if (!content || new TextEncoder().encode(content).length > 64 * 1024) { setPending(undefined); setMessage(t.invalid); return; }
    setPending({ kind: 'text', content, unknownReferences: false }); setMessage('');
  }
  async function previewJson(file?: File) {
    if (!file || processing.current) return;
    processing.current = true; setBusy(true); setPending(undefined); setMessage('');
    try {
      if (file.size > 64 * 1024) throw new Error('FEEDBACK_SIZE');
      setPending({ kind: 'structured', ...prepareFeedback(await file.text(), lesson, material) }); setMessage('');
    } catch { setMessage(t.invalid); }
    finally { processing.current = false; setBusy(false); }
  }
  async function saveNote(button: HTMLButtonElement) {
    if (!pending || processing.current) return;
    processing.current = true; setBusy(true);
    const restoreFocus = button === document.activeElement;
    const note: FeedbackNote = { id: crypto.randomUUID(), profileId: attempt.profileId, attemptId: attempt.id, ...pending, createdAt: new Date().toISOString() };
    try {
      await saveFeedbackNote(note);
      setNotes(previous => previous.some(item => item.id === note.id) ? previous : [...previous, note]); setPending(undefined); setMessage(t.saved);
      if (note.kind === 'text') setPasted('');
      if (restoreFocus) focusAfterSave.current = 'input';
    } catch {
      setMessage(messages('readingMaterial_readingAnnotationCopy')[locale].error);
      if (restoreFocus) focusAfterSave.current = button;
    }
    finally { processing.current = false; setBusy(false); }
  }
  const answer = answerText(question, attempt.answer);
  const correct = correctAnswerText(question);
  const evidence = [{ blockId: question.blockId, ...question.evidence }, ...(question.additionalEvidence ?? [])].map(span => {
    const block = material.blocks.find(item => item.id === span.blockId);
    return block ? block.text.slice(span.start, span.end) : '';
  }).filter(Boolean);
  const materialText = material.blocks.map(block => [block.title, block.text].filter(Boolean).join('\n')).join('\n\n');
  function applyExcerpt() {
    const input = materialInput.current;
    if (!input) return;
    const selected = input.value.slice(input.selectionStart, input.selectionEnd).trim();
    if (selected) setMaterialExcerpt(selected);
  }
  const contentLocale = practiceLocale(lesson, locale);
  const lessonTitle = contentText(lesson.title, locale);
  const fields = {
    goal: `${lesson.skill} — ${contentText(lesson.goal, contentLocale)}`,
    material: `${materialExcerpt === null ? materialText : `${t.excerptOnly}\n${materialExcerpt}`}${!material.credit ? `\n\n${t.source}: ${material.audio ? `${material.audio.author}; ${material.audio.license}` : lesson.sourceId}` : ''}`,
    task: question.prompt,
    response: answer,
    feedback: `${attempt.correct === null ? copy[locale].unscored : attempt.correct ? copy[locale].correct : copy[locale].incorrect}. ${'criteria' in question ? `${copy[locale].possibleResponse}: ` : ''}${correct}. ${evidence.join(' / ')}. ${answerExplanation(question, attempt.answer, contentLocale).text}${'criteria' in question ? `\n${question.criteria.map((criterion, index) => `${contentText(criterion, contentLocale)}: ${attempt.selfAssessment?.[index] ?? 'not self-assessed'}`).join('\n')}` : ''}`,
  };
  const sections = (Object.keys(included) as (keyof typeof included)[]).filter(key => included[key]).map(key => ({ label: t[key], text: fields[key] }));
  const sourceCredit = material.credit ? [audioAttribution(material.credit.attribution), material.credit.license, material.credit.sourceUrl, material.audio?.author, material.audio?.license, material.audio?.sourceUrl].filter(Boolean).join('\n') : '';
  if (material.credit && (included.material || included.task || included.feedback)) sections.push({ label: t.source, text: sourceCredit + (isGutenbergSource(material.credit.sourceUrl) ? '\n\n' + gutenbergTerms : '') });
  const markdown = [`# Lingfern`, ...sections.map(({ label, text }) => `## ${label}\n${text}`), `## ${t.request}\n${requests[locale][request]}`].join('\n\n');
  const json = JSON.stringify({ product: 'Lingfern', sections, request: requests[locale][request] }, null, 2);
  const tooLarge = Math.max(new TextEncoder().encode(markdown).length, new TextEncoder().encode(json).length) > 64 * 1024;
  return <><p className="muted">{t.intro}</p>
    <fieldset><legend>{t.request}</legend>{requests[locale].map((label, index) => <label className="ai-request" key={label}><input type="radio" name={`ai-request-${attempt.id}`} checked={request === index} onChange={() => setRequest(index)}/>{label}</label>)}</fieldset>
    <fieldset><legend>{t.preview}</legend><div className="ai-select">{(Object.keys(included) as (keyof typeof included)[]).map(key => <label key={key}><input type="checkbox" checked={included[key]} onChange={event => setIncluded(previous => ({ ...previous, [key]: event.target.checked }))}/>{t[key]}</label>)}</div>
      {included.material && <AnimatedDetails className="ai-excerpt"><summary>{t.excerpt}</summary><label htmlFor={`ai-material-${attempt.id}`}>{t.material}</label><textarea autoComplete="off" ref={materialInput} id={`ai-material-${attempt.id}`} readOnly value={materialText} rows={5}/><div className="ai-actions"><button className="button" type="button" onClick={applyExcerpt}>{t.applyExcerpt}</button>{materialExcerpt !== null && <button className="button" type="button" onClick={() => setMaterialExcerpt(null)}>{t.fullMaterial}</button>}</div></AnimatedDetails>}
    </fieldset>
    <article className="ai-preview"><h3>{t.preview}</h3><p><strong>Lingfern</strong></p>{sections.map(({ label, text }) => <section key={label}><h4>{label}</h4>{label === t.source && isGutenbergSource(material.credit?.sourceUrl) ? <><p>{sourceCredit}</p><GutenbergLicence sourceUrl={material.credit?.sourceUrl} locale={locale}/></> : <p>{text}</p>}</section>)}<section><h4>{t.request}</h4><p>{requests[locale][request]}</p></section></article>
    {tooLarge && <p role="alert" className="error">{t.tooLarge}</p>}
    {open && !tooLarge && !busy && !pending && !pasted && <PracticeFeedback key={attempt.id+json} locale={locale} skill={lesson.skill}
      attempt={attempt} instruction={requests[locale][request]} sections={sections} onReply={content=>{
        setPending({kind:'text',content,unknownReferences:false});
        setMessage('');
        focusReply.current=true;
      }}/>}
    <div className="ai-actions"><button className="button" type="button" disabled={tooLarge} onClick={() => void (navigator.clipboard?.writeText(markdown) ?? Promise.reject()).then(() => setMessage(t.copied)).catch(() => setMessage(t.failed))}>{t.copy}</button><button className="button" type="button" disabled={tooLarge} onClick={() => downloadTextFile('lingfern-context.md', markdown, 'text/markdown;charset=utf-8')}>{t.markdown}</button><button className="button" type="button" disabled={tooLarge} onClick={() => downloadTextFile('lingfern-context.json', json, 'application/json')}>{t.json}</button>{typeof navigator.share === 'function' && <button className="button" type="button" disabled={tooLarge} onClick={() => void navigator.share({ text: markdown }).catch(() => setMessage(t.failed))}>{t.share}</button>}</div>
    <SharingUpload key={`${attempt.profileId}:${attempt.id}:${lessonTitle}:${markdown}`} locale={locale} profileId={attempt.profileId} attemptId={attempt.id} title={lessonTitle} text={markdown}/>
    <section className="ai-import"><h3>{t.importTitle}</h3><label htmlFor={`ai-paste-${attempt.id}`}>{t.paste}</label><textarea autoComplete="off" ref={feedbackInput} id={`ai-paste-${attempt.id}`} disabled={busy} value={pasted} onChange={event => { setPasted(event.target.value); setPending(undefined); setMessage(''); }} rows={5}/><div className="ai-actions"><button className="button" type="button" disabled={busy} onClick={previewPlainText}>{t.review}</button><label className="backup-file-label"><input className="sr-only" type="file" accept=".json,application/json" disabled={busy} aria-label={t.structured} onChange={event => { void previewJson(event.target.files?.[0]); event.target.value = ''; }}/><span className="button backup-file-button">{t.structured}</span></label></div>
      {pending && <div ref={review} tabIndex={-1} className="ai-preview">
        <h4>{t.review}</h4><p>{pending.content}</p>{pending.unknownReferences && <p className="muted">{t.unknown}</p>}
        <div className="ai-actions">
          <button className="button" type="button" disabled={busy} onClick={event => void saveNote(event.currentTarget)}>{t.save}</button>
          <button className="button" type="button" disabled={busy} onClick={()=>{
            focusAfterSave.current='input';
            setPending(undefined);
            setMessage('');
          }}>{messages('writing')[locale].cancel}</button>
        </div>
      </div>}
      {readFailed && <div role="alert" className="error">{copy[locale].readError} <button className="button" type="button" onClick={() => { setReadFailed(false); setRetry(value => value + 1); }}>{copy[locale].retry}</button></div>}
      {notes.length > 0 && <div><h4>{t.notes}</h4>{notes.map(note => <div className="ai-preview" key={note.id}><p>{note.content}</p>{note.unknownReferences && <p className="muted">{t.unknown}</p>}</div>)}</div>}
    </section><p role="status" aria-live="polite">{message}</p>
  </>;
}
