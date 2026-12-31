import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { installOfflineResources, type offlineGroups } from '../data/offline';
import { installSourcePack, type sourcePacks } from '../data/sourcePacks';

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

export type DownloadTarget = typeof offlineGroups[number] | typeof sourcePacks[number];

export function catalogueChanged(error: unknown) {
  return error instanceof Error && error.message === 'RESOURCE_CATALOGUE_CHANGED';
}

export function useResourceDownload() {
  const [preparing, setPreparing] = useState<number>();
  async function downloadResource(item: DownloadTarget, profileId: string, signal: AbortSignal, report: (bytes: number) => void, repair = false) {
    if ('sha256' in item) await installSourcePack(item, profileId, signal, report, setPreparing);
    else if (!await installOfflineResources(item, report, signal, repair, setPreparing)) throw new Error('INCOMPLETE_PACKAGE');
  }
  return { preparing, downloadResource };
}

// Worker progress counts cached files. Package progress counts downloaded bytes.
export function transferMeter(t: { installing: string; preparing: string }, preparing: number | undefined, current: number, total: number) {
  const percent = Math.floor(100 * (preparing ?? (total ? current / total : 0))) + '%';
  return preparing === undefined
    ? { label: t.installing, percent, amount: `${resourceSize(current)} / ${resourceSize(total)}`, value: current, max: total }
    : { label: t.preparing, percent, amount: percent, value: preparing, max: 1 };
}

export function downloadError(cause: unknown) {
  return cause instanceof DOMException && cause.name === 'QuotaExceededError' ? 'quota'
    : cause instanceof Error && cause.message === 'UNSUPPORTED' ? 'unsupported' : 'failed';
}
