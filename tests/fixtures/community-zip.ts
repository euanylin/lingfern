import { createHash } from 'node:crypto';
import { strToU8, zipSync } from 'fflate';

export const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

export function communityZip(files: Record<string, Uint8Array>, id: string, level: unknown, materialCount: number, tamper = false) {
  const manifest = {
    format: 'lingfern-community-content', version: 1, id, language: 'en', levels: [level], materialCount,
    files: Object.fromEntries(Object.entries(files).map(([name, bytes]) => [name, { bytes: bytes.length, sha256: sha256(bytes) }])),
  };
  const payload = tamper ? { ...files, 'sources.json': strToU8('[]') } : files;
  return zipSync({ ...payload, 'manifest.json': strToU8(JSON.stringify(manifest)) });
}
