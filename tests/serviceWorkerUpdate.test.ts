import { afterEach, expect, it, vi } from 'vitest';
import { activateWaitingUpdate, checkServiceWorkerUpdate, observeAppUpdate, prepareUpdateReload, reloadForUpdate, restoreUpdateReload } from '../src/app/serviceWorkerUpdate';

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => { resolve = done; });
  return { promise, resolve };
}

function fakeWorker(state: ServiceWorkerState = 'installed') {
  return Object.assign(new EventTarget(), { state, postMessage: vi.fn() });
}
type Worker = ReturnType<typeof fakeWorker>;
function asRegistration(value: unknown) { return value as ServiceWorkerRegistration; }

function setup() {
  const worker = fakeWorker(), active = fakeWorker('activated');
  const registration = { waiting: worker as Worker | null, active };
  const container = Object.assign(new EventTarget(), { controller: active });
  const controller = new AbortController();
  const activate = (guard = async (send: () => void) => { send(); return true; }) => activateWaitingUpdate(
    container as unknown as ServiceWorkerContainer, { registration: asRegistration(registration), worker: worker as unknown as ServiceWorker }, controller.signal, guard);
  return { worker, registration, container, controller, activate };
}
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

it('waits for the active worker to finish checking this tab and rejects an invalid entry', async () => {
  const { worker, controller } = setup();
  const reload = () => prepareUpdateReload(worker as unknown as ServiceWorker, controller.signal);
  const revision = 'a'.repeat(64);
  for (const reply of [revision, false, 'malformed']) {
    worker.postMessage.mockImplementationOnce((message, [port]) => {
      expect(message).toEqual({ type: 'UPDATE_RELOAD' });
      port.postMessage('checking');
      port.postMessage(reply);
      port.close();
    });
    if (reply === revision) await expect(reload()).resolves.toBe(revision);
    else await expect(reload()).rejects.toThrow('UPDATE_UNAVAILABLE');
  }
});

it('allows an older worker to reload without certifying the new page', async () => {
  vi.useFakeTimers();
  const { worker, controller } = setup();
  const result = prepareUpdateReload(worker as unknown as ServiceWorker, controller.signal);
  await vi.advanceTimersByTimeAsync(1500);
  await expect(result).resolves.toBeUndefined();
  expect(vi.getTimerCount()).toBe(0);
});

it.each([
  ['reload', true, 250, true], ['navigate', true, 250, false],
  ['reload', false, 250, false], ['reload', true, 31_000, false],
] as const)('consumes only a matching receipt once (%s, same entry %s, age %i)', (type, matches, age, applied) => {
  vi.useFakeTimers();
  const revision = 'a'.repeat(64);
  const dataset = { workerShell: matches ? revision : 'b'.repeat(64), updateReload: undefined as string | undefined };
  const storage = new Map<string, string>();
  const tab = Object.assign(new EventTarget(), { location: { reload: vi.fn() } });
  vi.stubGlobal('window', tab);
  vi.stubGlobal('sessionStorage', { getItem: storage.get.bind(storage), setItem: storage.set.bind(storage), removeItem: storage.delete.bind(storage) });
  vi.stubGlobal('document', { documentElement: { dataset } });
  vi.stubGlobal('performance', { getEntriesByType: () => [{ type }] });
  reloadForUpdate(revision, new AbortController().signal);
  expect(tab.location.reload).toHaveBeenCalledOnce();
  expect(storage.size).toBe(0);
  tab.dispatchEvent(new Event('pagehide'));
  vi.advanceTimersByTime(age);
  restoreUpdateReload();
  expect(dataset.updateReload).toBe(applied ? '' : undefined);
  expect(storage.size).toBe(0);
  dataset.updateReload = undefined;
  restoreUpdateReload();
  expect(dataset.updateReload).toBeUndefined();
});

it('waits for both control of this tab and completed activation of the confirmed worker', async () => {
  vi.useFakeTimers();
  const { worker, registration, container, activate } = setup();
  let complete = false;
  const result = activate().then(() => { complete = true; });
  expect(worker.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING', deferReload: true });
  container.controller = fakeWorker(); container.dispatchEvent(new Event('controllerchange'));
  registration.waiting = null; worker.state = 'activating'; worker.dispatchEvent(new Event('statechange'));
  registration.active = worker;
  container.controller = worker; container.dispatchEvent(new Event('controllerchange'));
  await vi.advanceTimersByTimeAsync(500);
  expect(complete).toBe(false);
  worker.state = 'activated'; worker.dispatchEvent(new Event('statechange'));
  await result; expect(complete).toBe(true);
});
it('recovers a missed controller notification without sending another activation or leaving a timer', async () => {
  vi.useFakeTimers();
  const { worker, registration, container, activate } = setup();
  let complete = false;
  const result = activate().then(allowed => { complete = allowed; });
  registration.waiting = null; registration.active = worker;
  worker.state = 'activated'; worker.dispatchEvent(new Event('statechange'));
  await vi.advanceTimersByTimeAsync(500);
  expect(complete).toBe(false);
  container.controller = worker;
  await vi.advanceTimersByTimeAsync(250);
  await result;
  expect(complete).toBe(true);
  expect(worker.postMessage).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
});
it('recognizes the same worker after another tab activated it, without sending a second message', async () => {
  const { registration, worker, container, activate } = setup();
  registration.waiting = null; registration.active = container.controller = worker;
  worker.state = 'activated';
  await expect(activate()).resolves.toBe(true);
  expect(worker.postMessage).not.toHaveBeenCalled();
});
it('refuses to refresh for a candidate that was replaced before confirmation', async () => {
  const { registration, worker, activate } = setup();
  registration.waiting = fakeWorker();
  await expect(activate()).rejects.toThrow('UPDATE_REPLACED');
  expect(worker.postMessage).not.toHaveBeenCalled(); expect(registration.waiting.postMessage).not.toHaveBeenCalled();
});
it('reports failed activation rather than silently leaving an inert confirmation', async () => {
  vi.useFakeTimers();
  const { activate } = setup();
  const result = expect(activate()).rejects.toThrow('UPDATE_TIMEOUT');
  await vi.advanceTimersByTimeAsync(15_000); await result;
});
it('does not reload an already-active update while the task guard is still committing', async () => {
  const { registration, worker, container, activate } = setup();
  registration.waiting = null; registration.active = container.controller = worker;
  worker.state = 'activated';
  await expect(activate(async send => { send(); await Promise.resolve(); throw new Error('GUARD_FAILED'); }))
    .rejects.toThrow('GUARD_FAILED');
});
it('reports a missing replacement shell only for the confirmed worker', async () => {
  const { worker, container, activate } = setup();
  const result = activate();
  const unavailable = (source: Worker) => Object.assign(new Event('message'), { source, data: { type: 'UPDATE_UNAVAILABLE' } });
  container.dispatchEvent(unavailable(container.controller));
  worker.state = 'redundant';
  worker.dispatchEvent(new Event('statechange'));
  await expect(result).rejects.toThrow('UPDATE_REPLACED');
  const next = setup();
  const failed = next.activate();
  next.container.dispatchEvent(unavailable(next.worker));
  await expect(failed).rejects.toThrow('UPDATE_UNAVAILABLE');
});
it('honors a blocked task even if the candidate already controls this page', async () => {
  const { container, worker, activate } = setup();
  container.controller = worker;
  await expect(activate(async () => false)).resolves.toBe(false);
  expect(worker.postMessage).not.toHaveBeenCalled();
});
it.each(['timeout', 'abort'])('never sends a late activation after a stalled task guard (%s)', async reason => {
  vi.useFakeTimers();
  const { worker, activate, controller } = setup();
  const gate = deferred<void>();
  const result = expect(activate(async send => { await gate.promise; send(); return true; })).rejects.toThrow();
  if (reason === 'abort') controller.abort();
  else await vi.advanceTimersByTimeAsync(15_000);
  await result; gate.resolve(); await Promise.resolve();
  expect(worker.postMessage).not.toHaveBeenCalled(); expect(vi.getTimerCount()).toBe(0);
});
it('detects activation failure immediately if the worker becomes redundant', async () => {
  const { worker, activate } = setup();
  const result = expect(activate()).rejects.toThrow('UPDATE_REPLACED');
  worker.state = 'redundant'; worker.dispatchEvent(new Event('statechange')); await result;
});

function checking(installing = false) {
  const worker = fakeWorker('installing'), active = fakeWorker('activated');
  const registration = Object.assign(new EventTarget(), {
    active: active as Worker | null, waiting: null as Worker | null, installing: installing ? worker : null,
    update: vi.fn(async () => {}),
  });
  const container = Object.assign(new EventTarget(), { controller: active, getRegistration: vi.fn(async (): Promise<ServiceWorkerRegistration | undefined> => asRegistration(registration)) });
  const controller = new AbortController(), preparing = vi.fn(), progress = vi.fn((phase: string) => { if (phase === 'preparing') preparing(); });
  const options = { progress, online: vi.fn(() => true), register: vi.fn(async () => asRegistration(registration)) };
  const checkResult = () => checkServiceWorkerUpdate(container as unknown as ServiceWorkerContainer, controller.signal, options);
  const check = async () => {
    const result = await checkResult();
    if (result === 'current') return false;
    expect(result).toEqual({ registration, worker });
    return true;
  };
  return { worker, registration, container, controller, preparing, options, check, checkResult };
}

it('uses a ready update without a redundant network check', async () => {
  const { worker, registration, check, preparing } = checking();
  registration.waiting = worker;
  await expect(check()).resolves.toBe(true);
  expect(registration.update).not.toHaveBeenCalled(); expect(preparing).not.toHaveBeenCalled();
});
it('reports current only after a successful check with no candidate', async () => {
  const { registration, check, preparing } = checking();
  await expect(check()).resolves.toBe(false);
  expect(registration.update).toHaveBeenCalledOnce(); expect(preparing).not.toHaveBeenCalled();
});
it('reports preparation immediately while keeping an unfinished update unavailable', async () => {
  vi.useFakeTimers();
  const { registration, worker, check, preparing } = checking();
  registration.update.mockImplementation(async () => {
    registration.installing = worker; registration.dispatchEvent(new Event('updatefound'));
  });
  let finished = false; const result = check().then(ready => { finished = true; return ready; });
  await Promise.resolve(); expect(preparing).toHaveBeenCalledOnce();
  await vi.advanceTimersByTimeAsync(1800); expect(finished).toBe(false);
  registration.waiting = worker; registration.installing = null; worker.state = 'installed'; worker.dispatchEvent(new Event('statechange'));
  await expect(result).resolves.toBe(true); expect(vi.getTimerCount()).toBe(0);
});
it('reuses an existing installation without queueing another update', async () => {
  const { registration, worker, check, preparing } = checking(true);
  const result = check();
  await Promise.resolve(); expect(preparing).toHaveBeenCalledOnce(); expect(registration.update).not.toHaveBeenCalled();
  registration.waiting = worker; worker.state = 'installed'; worker.dispatchEvent(new Event('statechange'));
  await expect(result).resolves.toBe(true);
});
it('lets the initial offline installation finish without prompting for a reload', async () => {
  const { registration, worker, check, preparing } = checking(true);
  registration.active = null;
  const result = check();
  await Promise.resolve(); expect(preparing).toHaveBeenCalledOnce();
  expect(registration.update).not.toHaveBeenCalled();
  registration.installing = null;
  worker.state = 'activated';
  worker.dispatchEvent(new Event('statechange'));
  await expect(result).resolves.toBe(false);
});

it('does not offer a reload when the initial worker has already claimed the page during activation', async () => {
  const { container, registration, checkResult } = checking();
  const first = container.controller;
  first.state = 'activating';
  const result = checkResult(); await Promise.resolve();
  first.state = 'activated'; first.dispatchEvent(new Event('statechange'));
  await expect(result).resolves.toBe('current');
  expect(registration.update).not.toHaveBeenCalled();
});

it('can check for updates and save resources when the navigation worker still reports activating', async () => {
  vi.useFakeTimers();
  const { container, registration, controller, options, worker } = checking();
  const service = Object.assign(container, { ready: Promise.resolve(registration) });
  service.controller.state = 'activating';
  vi.stubGlobal('navigator', { serviceWorker: service });
  vi.stubGlobal('performance', { now: performance.now.bind(performance), getEntriesByType: () => [{ workerStart: 1 }] });
  vi.resetModules();
  try {
    const { waitForOfflineWorker } = await import('../src/data/workerReady');
    const { checkServiceWorkerUpdate: check } = await import('../src/app/serviceWorkerUpdate');
    const checkingNow = () => check(service as unknown as ServiceWorkerContainer, controller.signal, options);
    const saving = waitForOfflineWorker();
    const checked = checkingNow();
    await vi.advanceTimersByTimeAsync(0);
    expect(registration.update).toHaveBeenCalledOnce();
    await expect(checked).resolves.toBe('current');
    await saving;
    expect(vi.getTimerCount()).toBe(0);

    registration.active = service.controller = worker;
    worker.state = 'activating';
    const saved = vi.fn();
    const replacing = waitForOfflineWorker().then(saved);
    await vi.advanceTimersByTimeAsync(0);
    expect(saved).not.toHaveBeenCalled();
    worker.state = 'activated';
    worker.dispatchEvent(new Event('statechange'));
    await replacing;
    expect(saved).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  } finally { vi.resetModules(); }
});

it('does not report a failed installation as the latest version', async () => {
  vi.useFakeTimers();
  const { registration, worker, check } = checking(true);
  const result = expect(check()).rejects.toThrow('UPDATE_INSTALL_FAILED');
  await Promise.resolve(); registration.installing = null; worker.state = 'redundant'; worker.dispatchEvent(new Event('statechange'));
  await result; expect(vi.getTimerCount()).toBe(0);
});
it('accepts a successful mobile check after 18 seconds without starting a second request', async () => {
  vi.useFakeTimers();
  const { registration, check } = checking();
  registration.update.mockImplementation(() => new Promise<void>(resolve => setTimeout(resolve, 18_000)));
  const result = expect(check()).resolves.toBe(false);
  await vi.advanceTimersByTimeAsync(18_000);
  await result;
  expect(registration.update).toHaveBeenCalledOnce();
  expect(vi.getTimerCount()).toBe(0);
});

it('bounds a stalled network check and ignores its late result', async () => {
  vi.useFakeTimers();
  const { registration, worker, check, preparing } = checking();
  let release!: () => void;
  registration.update.mockImplementation(() => new Promise<void>(resolve => { release = resolve; }));
  const result = expect(check()).rejects.toMatchObject({ name: 'TimeoutError' });
  await vi.advanceTimersByTimeAsync(60_000); await result;
  registration.installing = worker; registration.dispatchEvent(new Event('updatefound')); release(); await Promise.resolve();
  expect(preparing).not.toHaveBeenCalled(); expect(vi.getTimerCount()).toBe(0);
});
it('keeps an update check alive while the matching installer is still caching files', async () => {
  vi.useFakeTimers();
  const { worker, container, registration, check } = checking(true);
  const result = check();
  await vi.advanceTimersByTimeAsync(100_000);
  container.dispatchEvent(Object.assign(new Event('message'), {
    source: worker, data: { type: 'PRECACHE_PROGRESS', done: 500, total: 1000 },
  }));
  await vi.advanceTimersByTimeAsync(100_000);
  registration.waiting = worker; registration.installing = null;
  worker.state = 'installed'; worker.dispatchEvent(new Event('statechange'));
  await expect(result).resolves.toBe(true);
  expect(vi.getTimerCount()).toBe(0);
});
it('bounds a stalled installation without making it available', async () => {
  vi.useFakeTimers();
  const { check } = checking(true);
  const result = expect(check()).rejects.toThrow('UPDATE_TIMEOUT');
  await vi.advanceTimersByTimeAsync(120000); await result; expect(vi.getTimerCount()).toBe(0);
});
it.each([false, true])('lets a real installation finish beyond the check deadline (already installing=%s)', async installing => {
  vi.useFakeTimers();
  const { registration, worker, check, preparing } = checking(installing);
  let release!: () => void;
  if (!installing) registration.update.mockImplementation(() => new Promise<void>(resolve => { release = resolve; }));
  let outcome = 'pending';
  const result = check().then(value => { outcome = value ? 'ready' : 'current'; }, () => { outcome = 'failed'; });
  if (!installing) {
    await vi.advanceTimersByTimeAsync(59_000);
    registration.installing = worker; registration.dispatchEvent(new Event('updatefound')); release();
  }
  await vi.advanceTimersByTimeAsync(65_000);
  await Promise.resolve(); expect(preparing).toHaveBeenCalledOnce(); expect(outcome).toBe('pending');
  registration.waiting = worker; registration.installing = null; worker.state = 'installed'; worker.dispatchEvent(new Event('statechange'));
  await result; expect(outcome).toBe('ready'); expect(vi.getTimerCount()).toBe(0);
});
it.each([false, true])('cancels listeners and timers during an update (installing=%s)', async installing => {
  vi.useFakeTimers();
  const { registration, worker, controller, preparing, check } = checking(installing);
  registration.update.mockImplementation(() => new Promise(() => {}));
  const remove = vi.spyOn(registration, 'removeEventListener'), removeWorker = vi.spyOn(worker, 'removeEventListener');
  const result = expect(check()).rejects.toThrow('Cancelled check');
  await Promise.resolve(); controller.abort(new Error('Cancelled check')); await result;
  expect(remove).toHaveBeenCalledWith('updatefound', expect.any(Function));
  if (installing) expect(removeWorker).toHaveBeenCalledWith('statechange', expect.any(Function));
  registration.dispatchEvent(new Event('updatefound')); expect(preparing).toHaveBeenCalledTimes(installing ? 1 : 0);
  expect(vi.getTimerCount()).toBe(0);
});
it('does not begin an aborted check', async () => {
  const { controller, registration, check } = checking();
  controller.abort(); await expect(check()).rejects.toMatchObject({ name: 'AbortError' });
  expect(registration.update).not.toHaveBeenCalled();
});
it('handles another tab activating the candidate without losing the refresh action', async () => {
  const { worker, check } = checking(true);
  const result = check(); await Promise.resolve(); worker.state = 'activated'; worker.dispatchEvent(new Event('statechange'));
  await expect(result).resolves.toBe(true);
});
it('cleans up after a synchronous update failure', async () => {
  vi.useFakeTimers();
  const { registration, check } = checking();
  registration.update.mockImplementation(() => { throw new Error('Network failure'); });
  await expect(check()).rejects.toThrow('Network failure'); expect(vi.getTimerCount()).toBe(0);
});

it.each([undefined, null])('keeps a rejected check as a failure even without an Error value (%s)', async reason => {
  const { registration, check } = checking();
  registration.update.mockRejectedValue(reason);
  await expect(check()).rejects.toBe(reason);
});

it.each(['lookup', 'registration'])('starts the discovery deadline before %s and ignores a late result', async phase => {
  vi.useFakeTimers();
  const { container, registration, options, checkResult } = checking();
  const late = deferred<ServiceWorkerRegistration>();
  if (phase === 'lookup') container.getRegistration.mockReturnValue(late.promise);
  else { container.getRegistration.mockResolvedValue(undefined); options.register.mockReturnValue(late.promise); }
  const result = expect(checkResult()).rejects.toMatchObject({ name: 'TimeoutError' });
  await vi.advanceTimersByTimeAsync(15_000);
  expect(options.progress).toHaveBeenCalledWith('delayed');
  await vi.advanceTimersByTimeAsync(45_000); await result;
  late.resolve(asRegistration(registration)); await Promise.resolve();
  expect(options.register).toHaveBeenCalledTimes(phase === 'lookup' ? 0 : 1);
  expect(registration.update).not.toHaveBeenCalled(); expect(vi.getTimerCount()).toBe(0);
});
it('does not start a fallback registration for a cancelled lookup', async () => {
  const { controller, container, options, checkResult } = checking();
  const late = deferred<undefined>();
  container.getRegistration.mockReturnValue(late.promise);
  const result = expect(checkResult()).rejects.toMatchObject({ name: 'AbortError' });
  controller.abort(); await result; late.resolve(undefined); await Promise.resolve();
  expect(options.register).not.toHaveBeenCalled();
});
it('can use a waiting update offline and avoids network calls without one', async () => {
  const { options, container, registration, worker, checkResult } = checking();
  options.online.mockReturnValue(false);
  registration.waiting = worker;
  await expect(checkResult()).resolves.toEqual({ registration, worker });
  registration.waiting = null; await expect(checkResult()).resolves.toBe('offline');
  container.getRegistration.mockResolvedValue(undefined); await expect(checkResult()).resolves.toBe('offline');
  expect(registration.update).not.toHaveBeenCalled(); expect(options.register).not.toHaveBeenCalled();
});
it('tracks a replacement installation without resetting the installation budget', async () => {
  vi.useFakeTimers();
  const { worker, registration, preparing, checkResult } = checking(true);
  const result = expect(checkResult()).rejects.toMatchObject({ name: 'TimeoutError' });
  await vi.advanceTimersByTimeAsync(110_000);
  registration.installing = fakeWorker('installing'); worker.state = 'redundant';
  worker.dispatchEvent(new Event('statechange')); registration.dispatchEvent(new Event('updatefound'));
  await vi.advanceTimersByTimeAsync(10_000); await result;
  expect(preparing).toHaveBeenCalledOnce();
});

it('observes first install, waiting, replacement and controller changes without requesting activation', () => {
  const { worker, registration, container } = checking(true);
  registration.active = null;
  const service = Object.assign(new EventTarget(), { controller: null as Worker | null });
  const publish = vi.fn();
  const stop = observeAppUpdate(service as unknown as ServiceWorkerContainer, asRegistration(registration), null, publish);
  expect(publish).toHaveBeenLastCalledWith(null);
  registration.installing = null; registration.active = service.controller = worker; worker.state = 'activated';
  service.dispatchEvent(new Event('controllerchange'));
  expect(publish).toHaveBeenLastCalledWith(null);
  const replacement = fakeWorker('installing');
  registration.installing = replacement; registration.dispatchEvent(new Event('updatefound'));
  expect(publish).toHaveBeenLastCalledWith(null);
  replacement.state = 'installed'; registration.installing = null; registration.waiting = replacement;
  replacement.dispatchEvent(new Event('statechange'));
  expect(publish).toHaveBeenLastCalledWith({ registration, worker: replacement });
  registration.waiting = null; replacement.state = 'redundant'; replacement.dispatchEvent(new Event('statechange'));
  expect(publish).toHaveBeenLastCalledWith(null);
  registration.active = service.controller = container.controller; service.dispatchEvent(new Event('controllerchange'));
  expect(publish).toHaveBeenLastCalledWith({ registration, worker: container.controller });
  expect(worker.postMessage).not.toHaveBeenCalled();
  stop(); publish.mockClear(); service.dispatchEvent(new Event('controllerchange'));
  registration.dispatchEvent(new Event('updatefound')); expect(publish).not.toHaveBeenCalled();
});
it('withdraws a redundant waiting worker even when a second install is underway', () => {
  const { registration, container } = checking(true);
  const waiting = fakeWorker(); registration.waiting = waiting;
  const publish = vi.fn();
  const stop = observeAppUpdate(container as unknown as ServiceWorkerContainer, asRegistration(registration),
    container.controller as unknown as ServiceWorker, publish);
  expect(publish).toHaveBeenLastCalledWith({ registration, worker: waiting });
  waiting.state = 'redundant'; waiting.dispatchEvent(new Event('statechange'));
  expect(publish).toHaveBeenLastCalledWith(null);
  stop();
});
