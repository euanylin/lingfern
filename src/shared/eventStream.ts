const eventLimit = 512_000;

// A CR ends a line immediately, even if its paired LF arrives in the next chunk.
export function eventStreamLines() {
  let tail = '', afterCR = false;
  return function* lines(chunk: string) {
    if (!chunk) return;
    const text = tail + (afterCR && chunk.startsWith('\n') ? chunk.slice(1) : chunk);
    afterCR = chunk.endsWith('\r');
    let start = 0;
    const end = /\r\n?|\n/g;
    for (let match = end.exec(text); match; match = end.exec(text)) {
      if (match.index - start > eventLimit) throw new Error('PROVIDER_CAPACITY');
      yield text.slice(start, match.index);
      start = end.lastIndex;
    }
    if (text.length - start > eventLimit) throw new Error('PROVIDER_CAPACITY');
    tail = text.slice(start);
  };
}

export function providerEvents() {
  const lines = eventStreamLines();
  let pending = '';
  return function* events(chunk: string) {
    for (const row of lines(chunk)) {
      const line = row.trim();
      if (line && !line.startsWith('data:')) continue;
      const value = line ? line.slice(5).trim() : pending;
      if (!value) continue;
      if (line && pending) {
        if (pending.length + value.length + 1 > eventLimit) throw new Error('PROVIDER_CAPACITY');
        pending += '\n' + value;
        continue;
      }
      pending = '';
      if (value === '[DONE]') { yield value; continue; }
      // Some providers omit blank separators between complete JSON deltas.
      let message;
      try { message = JSON.parse(value); } catch {
        if (!line) throw new Error('PROVIDER_INVALID');
        pending = value;
        continue;
      }
      if (!message || typeof message !== 'object' || Array.isArray(message)) throw new Error('PROVIDER_INVALID');
      yield message;
    }
  };
}
