import { activateWaitingUpdate, withDeadline, type UpdateCandidate } from './serviceWorkerUpdate';

export async function activateUpdateWithSaveBarrier(container: ServiceWorkerContainer, candidate: UpdateCandidate, signal: AbortSignal,
  { prepare, isCurrent, whenIdle }: {
    prepare?: (signal: AbortSignal) => Promise<boolean>;
    isCurrent: () => boolean;
    whenIdle: (activate: () => boolean) => Promise<boolean>;
  },
): Promise<'activated' | 'blocked' | 'unsaved' | 'stale'> {
  const current = () => !signal.aborted && isCurrent();
  const redundant = () => candidate.worker.state === 'redundant';
  const prepared = async (save: (signal: AbortSignal) => Promise<boolean>) => {
    try { return await withDeadline(signal, 30_000, save); }
    catch { return false; }
  };
  if (!current()) return 'stale';
  if (prepare && !await prepared(prepare)) return current() ? 'unsaved' : 'stale';
  if (!current()) return 'stale';
  // A replacement while saving must not inherit the confirmation.
  if (redundant() || candidate.registration.waiting !== candidate.worker && candidate.registration.active !== candidate.worker) {
    throw new Error('UPDATE_REPLACED');
  }
  const activated = await activateWaitingUpdate(container, candidate, signal, activate => whenIdle(() => {
    if (!current()) return false;
    activate();
    return true;
  }));
  if (!current()) return 'stale';
  if (!activated) return 'blocked';
  // Work queued while the controller was changing must also be safe before reload.
  if (prepare && !await prepared(prepare)) return current() ? 'unsaved' : 'stale';
  if (!current()) return 'stale';
  if (container.controller !== candidate.worker || candidate.registration.active !== candidate.worker
    || candidate.worker.state !== 'activated') throw new Error('UPDATE_REPLACED');
  return 'activated';
}
