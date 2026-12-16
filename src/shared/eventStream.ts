import { replyBufferLimit as eventLimit } from './assistant';

// Scan each character once, even when one long line arrives a byte at a time.
// A CR ends a line immediately, even if its paired LF arrives in the next chunk.
export function eventStreamLines() {
  let tail = '', afterCR = false;
  return function* lines(chunk: string) {
    if (!chunk) return;
    let start = Number(afterCR && chunk.startsWith('\n'));
    afterCR = chunk.endsWith('\r');
    const end = /\r\n?|\n/g;
    end.lastIndex = start;
    for (let match = end.exec(chunk); match; match = end.exec(chunk)) {
      if (tail.length + match.index - start > eventLimit) throw new Error('PROVIDER_CAPACITY');
      yield tail + chunk.slice(start, match.index);
      tail = '';
      start = end.lastIndex;
    }
    if (tail.length + chunk.length - start > eventLimit) throw new Error('PROVIDER_CAPACITY');
    tail += chunk.slice(start);
  };
}

export function providerEvents() {
  const lines = eventStreamLines();
  let pending = '';
  return function* events(chunk: string): Generator<Record<string, unknown> | '[DONE]'> {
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
