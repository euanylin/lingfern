import { installOfflineResources } from '../data/offline';
import { installSourcePack, sourcePacks } from '../data/sourcePacks';

export const resourceSize = (bytes: number) => bytes < 1_048_576 ? `${Math.ceil(bytes / 1024)} KiB` : `${(bytes / 1_048_576).toFixed(1)} MiB`;

export async function downloadResource(id: string, profileId: string, signal: AbortSignal, report: (bytes: number) => void, repair = false) {
  const pack = sourcePacks.find(pack => pack.id === id);
  if (pack) await installSourcePack(pack.sha256, profileId, signal, report);
  else if (!await installOfflineResources(id, report, signal, repair)) throw new Error('INCOMPLETE_PACKAGE');
}

export function downloadError(cause: unknown) {
  return cause instanceof DOMException && cause.name === 'QuotaExceededError' ? 'quota'
    : cause instanceof Error && cause.message === 'UNSUPPORTED' ? 'unsupported' : 'failed';
}
