export function isImeKey(event: KeyboardEvent) {
  return event.isComposing || event.keyCode === 229;
}

// The next keydown may hit a new action after focus moves or a button changes to Confirm.
export function preventRepeatedEnter(event: React.KeyboardEvent | KeyboardEvent) {
  if (event.key !== 'Enter' || !event.repeat || isImeKey('nativeEvent' in event ? event.nativeEvent : event)) return;
  const target = event.target;
  if (target instanceof HTMLTextAreaElement) {
    if (event.shiftKey || !target.closest('.writing-chat-compose')) return;
  } else if (!(target instanceof Element && target.matches('button,input,summary,a[href]'))) return;
  event.preventDefault();
  event.stopPropagation();
}
