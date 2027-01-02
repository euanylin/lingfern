import { isImeKey } from './ime';
import type { ComponentPropsWithRef } from 'react';

type Props = ComponentPropsWithRef<'textarea'> & { submitOnEnter?: boolean; pastedLineBreak?: ' ' | '' };

export function SingleLineField({ onChange, onKeyDown, submitOnEnter, pastedLineBreak = '', ...props }: Props) {
  const flattenLineBreaks = (value: string) => value.replace(/[\r\n]+/g, pastedLineBreak);
  // Avoid Android Chrome autofill on text inputs.
  return <textarea {...props} rows={1} wrap="off" aria-multiline={false} data-single-line="" autoComplete="off"
    onChange={event => {
      const field = event.currentTarget;
      const value = flattenLineBreaks(field.value);
      if (value !== field.value) {
        const start = flattenLineBreaks(field.value.slice(0, field.selectionStart)).length;
        const end = flattenLineBreaks(field.value.slice(0, field.selectionEnd)).length;
        const direction = field.selectionDirection;
        field.value = value;
        field.setSelectionRange(start, end, direction);
      }
      onChange?.(event);
    }}
    onKeyDown={event => {
      if (isImeKey(event.nativeEvent)) return;
      if (event.key === 'Enter' && event.repeat) { event.preventDefault(); return; }
      onKeyDown?.(event);
      if (event.defaultPrevented || event.key !== 'Enter') return;
      event.preventDefault();
      const form = event.currentTarget.form;
      const submit = form?.querySelector<HTMLButtonElement>('button[type=submit]');
      if (submit) submit.click();
      else if (submitOnEnter) form?.requestSubmit();
    }}/>;
}
