import { graphemePrefix } from './graphemes.ts';

const encoder = new TextEncoder();
const limit = 32;

// Windows reserves device names even before an extension.
export function portableFileName(name: string) {
  return /^(?:con|prn|aux|nul|(?:com|lpt)[1-9¹²³]) *(?:\.|$)/i.test(name) ? '_' + name : name;
}

// Both byte limits and the editor's length limits must stop between graphemes.
export function fileNamePrefix(value: string, maxBytes: number, maxUnits = Infinity) {
  if (maxBytes <= 0 || maxUnits <= 0) return '';
  // A UTF-16 unit needs at most three UTF-8 bytes.
  const end = value.length * 3 <= maxBytes ? value.length : encoder.encodeInto(value, new Uint8Array(maxBytes)).read;
  return graphemePrefix(value, Math.min(end, maxUnits));
}

// Keep the same suggestion across formats and repeat downloads, even when
// two long titles differ only beyond the part shown in the filename.
function shortCode(bytes: Uint8Array) {
  let hash = 0x811c9dc5;
  for (const byte of bytes) hash = Math.imul(hash ^ byte, 0x01000193);
  return (hash >>> 0).toString(36).padStart(6, '0').slice(-6);
}

type NameOptions = { fallback: string; suffix?: string; separator?: string; minWords?: number };

// Callers supply filesystem-safe words and append the extension separately.
export function compactExportStem(words: readonly string[], { fallback, suffix = '', separator = ' ', minWords = 1 }: NameOptions) {
  const name = words.join(separator).normalize('NFC');
  const bytes = encoder.encode(name);
  if (bytes.length + suffix.length <= limit) return (name && words.length >= minWords ? name : fallback) + suffix;

  // Alternative analyses already have a stable ASCII suffix.
  const ending = suffix || '-' + shortCode(bytes);
  const budget = limit - ending.length;
  let prefix = '';
  for (const word of words.slice(0, 3)) {
    const next = (prefix ? prefix + separator : '') + word.normalize('NFC');
    if (encoder.encode(next).length > budget) break;
    prefix = next;
  }
  if (!prefix) prefix = fileNamePrefix(name, budget);
  return (prefix.replace(/[.\s-]+$/u, '') || fallback) + ending;
}
