import type { ChangeEvent, CompositionEvent } from 'react';
import { graphemePrefix } from '../../shared/graphemes';
import { writingTitleLimit } from '../../shared/writing';

type Field = HTMLInputElement | HTMLTextAreaElement;

// Native maxlength can split a grapheme before the input event.
export function titleInputEvents(onValue?: (value: string) => void) {
  function update({ currentTarget: field, nativeEvent }: ChangeEvent<Field> | CompositionEvent<Field>) {
    const { data, isComposing } = nativeEvent as InputEvent;
    if (isComposing) return;
    const { value } = field;
    if (value.length > writingTitleLimit) {
      // Keep the suffix and trim only the inserted text when the browser provides it.
      const excess = value.length - writingTitleLimit;
      const end = field.selectionEnd !== null && field.selectionEnd >= excess ? field.selectionEnd : value.length;
      const start = data && data.length >= excess && value.slice(0, end).endsWith(data) ? end - data.length : 0;
      const kept = graphemePrefix(value.slice(start, end), end - start - excess);
      field.setRangeText(kept, start, end, 'end');
    }
    onValue?.(field.value);
  }
  return { onChange: update, onCompositionEnd: update };
}
