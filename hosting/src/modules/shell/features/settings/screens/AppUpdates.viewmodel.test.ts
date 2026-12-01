import { describe, expect, it, vi } from 'vitest';
import { createAppUpdatesActions, type AppUpdateStatus } from './AppUpdates.viewmodel';

function setup({ supported = true, online = true } = {}) {
  const registration: {
    waiting: ServiceWorker | null;
    installing: ServiceWorker | null;
    update: ReturnType<typeof vi.fn<ServiceWorkerRegistration['update']>>;
  } = {
    waiting: null,
    installing: null,
    update: vi.fn<ServiceWorkerRegistration['update']>(),
  };
  const workerRegistration = registration as unknown as ServiceWorkerRegistration;
  registration.update.mockResolvedValue(workerRegistration);
  const apply = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
  const setStatus = vi.fn<(status: AppUpdateStatus) => void>();
  const actions = createAppUpdatesActions(setStatus, {
    getRegistration: () => Promise.resolve(supported ? workerRegistration : undefined),
    isOnline: () => online,
    apply,
  });
  return { ...actions, setStatus, registration, apply };
}

function fakeInstallingWorker() {
  return Object.assign(new EventTarget(), { state: 'installing' }) as unknown as ServiceWorker;
}

function transitionWorker(worker: ServiceWorker, state: ServiceWorkerState) {
  Object.assign(worker, { state });
  worker.dispatchEvent(new Event('statechange'));
}

describe('AppUpdates viewmodel', () => {
  it('shows progress and calls registration.update when checking for changes', async () => {
    const vm = setup();
    const result = vm.checkForUpdates();
    expect(vm.setStatus).toHaveBeenLastCalledWith('checking');
    await result;
    expect(vm.registration.update).toHaveBeenCalledOnce();
    expect(vm.setStatus).toHaveBeenLastCalledWith('upToDate');
  });

  it('waits for the new worker to finish installing before offering an update', async () => {
    const vm = setup();
    const worker = fakeInstallingWorker();
    vm.registration.update.mockImplementation(() => {
      vm.registration.installing = worker;
      return Promise.resolve(vm.registration as unknown as ServiceWorkerRegistration);
    });
    const result = vm.checkForUpdates();
    await vi.waitFor(() => expect(vm.registration.update).toHaveBeenCalledOnce());
    expect(vm.setStatus).toHaveBeenLastCalledWith('checking');
    vm.registration.waiting = worker;
    vm.registration.installing = null;
    transitionWorker(worker, 'installed');
    await result;
    expect(vm.setStatus).toHaveBeenLastCalledWith('available');
  });

  it('offers an already downloaded update even while offline', async () => {
    const vm = setup({ online: false });
    vm.registration.waiting = fakeInstallingWorker();
    await vm.checkForUpdates();
    expect(vm.registration.update).not.toHaveBeenCalled();
    expect(vm.setStatus).toHaveBeenLastCalledWith('available');
  });

  it('reports unavailable when there is no registration', async () => {
    const vm = setup({ supported: false });
    await vm.checkForUpdates();
    expect(vm.registration.update).not.toHaveBeenCalled();
    expect(vm.setStatus).toHaveBeenLastCalledWith('unavailable');
  });

  it('reports offline without starting a network check', async () => {
    const vm = setup({ online: false });
    await vm.checkForUpdates();
    expect(vm.registration.update).not.toHaveBeenCalled();
    expect(vm.setStatus).toHaveBeenLastCalledWith('offline');
  });

  it('reports a failed update check instead of saying the app is current', async () => {
    const vm = setup();
    vm.registration.update.mockRejectedValue(new Error('update failed'));
    await vm.checkForUpdates();
    expect(vm.setStatus).toHaveBeenLastCalledWith('error');
  });

  it('applies the update on request and allows retrying a failure', async () => {
    const vm = setup();
    vm.apply.mockRejectedValueOnce(new Error('activation failed'));
    await vm.updateNow();
    expect(vm.setStatus).toHaveBeenLastCalledWith('applyError');
    await vm.updateNow();
    expect(vm.apply).toHaveBeenCalledTimes(2);
    expect(vm.setStatus).toHaveBeenLastCalledWith('applying');
  });
});
