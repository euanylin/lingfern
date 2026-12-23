import { expect, it, vi } from 'vitest';
import { activateUpdateWithSaveBarrier } from '../src/app/activateUpdateWithSaveBarrier';

function gate() {
  let release!: () => void;
  const wait = new Promise<void>(resolve => { release = resolve; });
  return { wait, release };
}
function fixture() {
  const old = Object.assign(new EventTarget(), { state: 'activated' });
  const sent: unknown[] = [], sentGate = gate();
  const worker = Object.assign(new EventTarget(), {
    state: 'installed',
    postMessage(message: unknown) { sent.push(message); sentGate.release(); },
  });
  const registration: { active: typeof old; waiting: typeof worker | null } = { active: old, waiting: worker };
  const client = Object.assign(new EventTarget(), { controller: old });
  const cancel = new AbortController();
  function controlChanged() {
    registration.waiting = null;
    registration.active = worker;
    worker.state = 'activated';
    client.controller = worker;
    client.dispatchEvent(new Event('controllerchange'));
  }
  return { sent, sentGate, worker, registration, cancel, controlChanged,
    container: client as unknown as ServiceWorkerContainer,
    candidate: { registration: registration as unknown as ServiceWorkerRegistration, worker: worker as unknown as ServiceWorker } };
}
const idle = async (activate: () => boolean) => activate();

it('unlocks a stalled editor save and ignores any late success', async () => {
  vi.useFakeTimers();
  try {
    const f = fixture(), saving = gate();
    const result = activateUpdateWithSaveBarrier(f.container, f.candidate, f.cancel.signal, {
      prepare: async () => { await saving.wait; return true; }, isCurrent: () => true, whenIdle: idle,
    });
    await vi.advanceTimersByTimeAsync(30_000);
    await expect(result).resolves.toBe('unsaved');
    saving.release(); await Promise.resolve();
    expect(f.sent).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  } finally { vi.useRealTimers(); }
});

it('waits for the current Writing save before activation and for newer work before reload', async () => {
  const f = fixture(), first = gate(), second = gate(), preparingAgain = gate();
  let calls = 0, ready = false;
  const operation = activateUpdateWithSaveBarrier(f.container, f.candidate, f.cancel.signal, {
    isCurrent: () => true, whenIdle: idle,
    prepare: async () => {
      if (++calls === 1) await first.wait;
      else { preparingAgain.release(); await second.wait; }
      return true;
    },
  }).then(result => { ready = true; return result; });
  expect(f.sent).toEqual([]);
  first.release();
  await f.sentGate.wait;
  expect(f.sent).toEqual([{ type: 'SKIP_WAITING', deferReload: true }]);
  f.controlChanged();
  await preparingAgain.wait;
  expect(ready).toBe(false);
  second.release();
  await expect(operation).resolves.toBe('activated');
});

it('preserves pending work on Word save failure, quota error, or revision conflict and supports retry', async () => {
  for (const failure of [false, new DOMException('test', 'QuotaExceededError'), Error('WRITING_CONFLICT')]) {
    const f = fixture();
    let shouldFail = true;
    const prepare = async () => {
      if (!shouldFail) return true;
      if (failure !== false) throw failure;
      return false;
    };
    const options = { prepare, isCurrent: () => true, whenIdle: idle };
    await expect(activateUpdateWithSaveBarrier(f.container, f.candidate, f.cancel.signal, options)).resolves.toBe('unsaved');
    expect(f.sent).toEqual([]);
    shouldFail = false;
    const retried = activateUpdateWithSaveBarrier(f.container, f.candidate, f.cancel.signal, options);
    await f.sentGate.wait;
    f.controlChanged();
    await expect(retried).resolves.toBe('activated');
  }
});

it('does not activate on a stale Writing profile or route, including changes during the idle wait', async () => {
  const f = fixture(), saving = gate(), idleStarted = gate(), releaseIdle = gate();
  let isCurrent = true;
  const operation = activateUpdateWithSaveBarrier(f.container, f.candidate, f.cancel.signal, {
    prepare: async () => { await saving.wait; return true; },
    isCurrent: () => isCurrent,
    whenIdle: async activate => { idleStarted.release(); await releaseIdle.wait; return activate(); },
  });
  saving.release();
  await idleStarted.wait;
  isCurrent = false;
  releaseIdle.release();
  await expect(operation).resolves.toBe('stale');
  expect(f.sent).toEqual([]);
});

it('does not activate when a pending save outlives cancellation or when the candidate is replaced', async () => {
  for (const cancel of [true, false]) {
    const f = fixture(), saving = gate();
    const operation = activateUpdateWithSaveBarrier(f.container, f.candidate, f.cancel.signal, {
      prepare: async () => { await saving.wait; return true; }, isCurrent: () => true, whenIdle: idle,
    });
    if (cancel) f.cancel.abort();
    else f.registration.waiting = null;
    saving.release();
    if (cancel) await expect(operation).resolves.toBe('stale');
    else await expect(operation).rejects.toThrow('UPDATE_REPLACED');
    expect(f.sent).toEqual([]);
  }
});

it('preserves the learning idle guard and permits this tab to accept a worker that another tab activated', async () => {
  const f = fixture(), options = { isCurrent: () => true, whenIdle: async () => false };
  await expect(activateUpdateWithSaveBarrier(f.container, f.candidate, f.cancel.signal, options)).resolves.toBe('blocked');
  expect(f.sent).toEqual([]);
  f.controlChanged();
  await expect(activateUpdateWithSaveBarrier(f.container, f.candidate, f.cancel.signal, { ...options, whenIdle: idle })).resolves.toBe('activated');
  expect(f.sent).toEqual([]);
});

it('does not reload into a different worker activated during the second save', async () => {
  const f = fixture(), second = gate(), preparingAgain = gate();
  let calls = 0;
  const operation = activateUpdateWithSaveBarrier(f.container, f.candidate, f.cancel.signal, {
    isCurrent: () => true, whenIdle: idle,
    prepare: async () => {
      if (++calls === 2) { preparingAgain.release(); await second.wait; }
      return true;
    },
  });
  await f.sentGate.wait;
  f.controlChanged();
  await preparingAgain.wait;
  Object.assign(f.worker, { state: 'redundant' });
  Object.assign(f.container, { controller: new EventTarget() });
  second.release();
  await expect(operation).rejects.toThrow('UPDATE_REPLACED');
});
