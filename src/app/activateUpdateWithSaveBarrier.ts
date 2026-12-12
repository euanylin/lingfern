import { activateWaitingUpdate, type UpdateCandidate } from './serviceWorkerUpdate';

export async function activateUpdateWithSaveBarrier(container: ServiceWorkerContainer, candidate: UpdateCandidate, signal: AbortSignal,
  { prepare, isCurrent, whenIdle }: {
    prepare?: () => Promise<boolean>;
    isCurrent: () => boolean;
    whenIdle: (activate: () => boolean) => Promise<boolean>;
  },
): Promise<'activated' | 'blocked' | 'writing' | 'stale'> {
  const current = () => !signal.aborted && isCurrent();
  const redundant = () => candidate.worker.state === 'redundant';
  const prepared = async (save: () => Promise<boolean>) => {
    try { return await save(); }
    catch { return false; }
  };
  if (!current()) return 'stale';
  if (prepare && !await prepared(prepare)) return current() ? 'writing' : 'stale';
  if (!current()) return 'stale';
  // A replacement while writing was being saved must not inherit the confirmation.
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
  if (prepare && !await prepared(prepare)) return current() ? 'writing' : 'stale';
  if (!current()) return 'stale';
  if (container.controller !== candidate.worker || redundant()) throw new Error('UPDATE_REPLACED');
  return 'activated';
}
