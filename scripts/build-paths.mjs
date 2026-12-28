import { createHash } from 'node:crypto';

// These two exact model vocabularies contain corpus tokens beginning with
// /home. Changing a token can change inference. Review any replacement anew.
const vocabularies = new Set([
  'f80c17fd63d5b0bbb8c8b8345221a71d634145b457e5e400112eac7c31d796ee',
  '92222a019ca1b030e9b7c3d98ab082ed064309a0ecb513b70c49e12679c590bb',
]);

export function hasBuildPath(bytes) {
  const text = bytes.toString('latin1');
  if (/\/(?:Users|Volumes)\/[^\s/\0"]{1,128}\/|\/var\/folders\/|\/private\/(?:tmp|var\/tmp)\/|\/mnt\/[\w.-]+\/_work\/|:\\+Users\\+/.test(text)) return true;
  if (/(?:%2[fF]|\\\/|\\u002[fF])(?:Users|home|Volumes|private)(?:%2[fF]|\\\/|\\u002[fF])(?=[\w.-])|\/\0U\0s\0e\0r\0s\0\/|U\0s\0e\0r\0s\0\\\0/.test(text)) return true;
  return /\/home\/[\w.-]+\//.test(text) && !vocabularies.has(createHash('sha256').update(bytes).digest('hex'));
}
