import { useLayoutEffect, useRef, type RefObject } from 'react';
import { installOfflineResources } from '../data/offline';
import { installSourcePack, sourcePacks } from '../data/sourcePacks';

export const resourceSize = (bytes: number) => bytes < 1_048_576 ? `${Math.ceil(bytes / 1024)} KiB` : `${(bytes / 1_048_576).toFixed(1)} MiB`;

// The download and cancel buttons replace one another. Follow that change
// only if focus would otherwise be lost, never after the user has moved on.
export function useDownloadFocus(root: RefObject<HTMLElement | null>, downloading: boolean) {
  const origin = useRef<{ button: HTMLButtonElement; pack: HTMLInputElement | null } | null>(null);
  useLayoutEffect(() => {
    const start = origin.current;
    if (!downloading) origin.current = null;
    const active = document.activeElement;
    if (!start || !root.current || (active !== document.body && active !== start.button)) return;
    const scope = root.current;
    const available = (el: HTMLElement | null) => el && scope.contains(el) && el.matches(':enabled') ? el : null;
    const target = downloading ? scope.querySelector<HTMLButtonElement>('.offline-download-progress button')
      : available(start.button) ?? scope.querySelector<HTMLElement>('.primary:enabled') ?? available(start.pack)
        ?? scope.querySelector<HTMLElement>('.offline-select-all:enabled, .tree-engine-choice .setting-trigger:enabled');
    target?.focus({ preventScroll: !document.documentElement.hasAttribute('data-keyboard-input') });
  }, [downloading, root]);
  return () => {
    const active = document.activeElement;
    origin.current = active instanceof HTMLButtonElement && root.current?.contains(active)
      ? { button: active, pack: root.current.querySelector<HTMLInputElement>('.package-row input:checked:enabled') } : null;
  };
}

export async function downloadResource(id: string, profileId: string, signal: AbortSignal, report: (bytes: number) => void, repair = false) {
  const pack = sourcePacks.find(pack => pack.id === id);
  if (pack) await installSourcePack(pack.sha256, profileId, signal, report);
  else if (!await installOfflineResources(id, report, signal, repair)) throw new Error('INCOMPLETE_PACKAGE');
}

export function downloadError(cause: unknown) {
  return cause instanceof DOMException && cause.name === 'QuotaExceededError' ? 'quota'
    : cause instanceof Error && cause.message === 'UNSUPPORTED' ? 'unsupported' : 'failed';
}
