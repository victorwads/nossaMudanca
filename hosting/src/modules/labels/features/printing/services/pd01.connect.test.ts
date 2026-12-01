import { describe, expect, it, vi } from 'vitest';
import { Pd01Error, Pd01Printer, type BleApi, type BleDevice } from './pd01';
import { keepScreenAwake } from './wakeLock';

function fakeDevice(id: string, writes: Uint8Array[] = []): BleDevice {
  const device = new EventTarget() as BleDevice;
  let connected = false;
  Object.assign(device, {
    id,
    name: `PD01-${id}`,
    gatt: {
      get connected() {
        return connected;
      },
      connect: () => {
        connected = true;
        return Promise.resolve({
          getPrimaryService: () =>
            Promise.resolve({
              getCharacteristic: () =>
                Promise.resolve({
                  properties: { writeWithoutResponse: true },
                  writeValueWithoutResponse: (value: Uint8Array) => {
                    writes.push(value);
                    return Promise.resolve();
                  },
                }),
            }),
        });
      },
      disconnect: () => {
        connected = false;
      },
    },
  });
  return device;
}

describe('conexão PD01', () => {
  it('reconecta à impressora lembrada via getDevices sem abrir o seletor', async () => {
    const remembered = fakeDevice('AB12');
    const requestDevice = vi.fn(() => Promise.resolve(fakeDevice('NEW')));
    const api: BleApi = { requestDevice, getDevices: () => Promise.resolve([remembered]) };
    const printer = new Pd01Printer(api);
    await printer.connect({ id: 'AB12', name: 'PD01-AB12' });
    expect(requestDevice).not.toHaveBeenCalled();
    expect(printer.deviceName).toBe('PD01-AB12');
    printer.disconnect();
    expect(printer.connected).toBe(false);
  });

  it('abre o seletor quando getDevices não existe ou não encontra a impressora', async () => {
    const requestDevice = vi.fn(() => Promise.resolve(fakeDevice('NEW')));
    const printer = new Pd01Printer({ requestDevice });
    await printer.connect({ id: 'AB12', name: null });
    expect(requestDevice).toHaveBeenCalledOnce();
    expect(printer.deviceId).toBe('NEW');
  });

  it('notifica só as etiquetas completas em um lote parcialmente cancelado', async () => {
    vi.useFakeTimers();
    try {
      const printer = new Pd01Printer({ requestDevice: () => Promise.resolve(fakeDevice('X')) });
      await printer.connect();
      const sent = vi.fn(() => printer.cancel());
      const row = new Uint8Array(48);
      const job = printer.print([[row], [row]], () => undefined, undefined, sent);
      const cancelled = expect(job).rejects.toEqual(new Pd01Error('cancelled'));
      await vi.runAllTimersAsync();
      await cancelled;
      expect(sent.mock.calls).toEqual([[0]]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('cancela o envio em andamento', async () => {
    const writes: Uint8Array[] = [];
    const printer = new Pd01Printer({
      requestDevice: () => Promise.resolve(fakeDevice('X', writes)),
    });
    await printer.connect();
    const row = new Uint8Array(48);
    const job = printer.print([[row, row, row]], () => undefined);
    printer.cancel();
    await expect(job).rejects.toEqual(new Pd01Error('cancelled'));
    expect(writes.length).toBeLessThan(5);
  });
});

describe('wake lock', () => {
  it('segue sem bloqueio quando a API não existe e libera quando existe', async () => {
    const release = await keepScreenAwake({});
    expect(() => release()).not.toThrow();
    const sentinel = { release: vi.fn(() => Promise.resolve()) };
    const nav = { wakeLock: { request: () => Promise.resolve(sentinel) } };
    (await keepScreenAwake(nav))();
    expect(sentinel.release).toHaveBeenCalledOnce();
  });
});
