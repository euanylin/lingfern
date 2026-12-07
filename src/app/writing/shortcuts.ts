import { isImeKey } from '../SingleLineField';

// Control + Command + F belongs to macOS, even in an editable document.
export function writingShortcut(event: KeyboardEvent, key: string) {
  return !event.defaultPrevented && !isImeKey(event) && event.ctrlKey !== event.metaKey
    && !event.altKey && !event.shiftKey && event.key.toLowerCase() === key;
}
