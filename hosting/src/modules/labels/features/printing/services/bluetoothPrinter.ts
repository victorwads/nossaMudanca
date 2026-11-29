import type { QrMatrix } from '@design/print';
import type { LabelText } from '../models/label';
import { clampPrintEnergy } from '../models/printEnergy';
import { Pd01Error, Pd01Printer, PD01_MAX_LABELS } from './pd01';
import type { PrintOrientation } from '../models/printOrientation';
import { printSettingsStorage } from './printSettingsStorage';
import { renderLabelRaster } from './raster';

export type BluetoothFeedback =
  | { kind: 'done'; count: number }
  | { kind: 'tooMany'; max: number }
  | { kind: 'unsupported' }
  | { kind: 'error'; message: string };

export interface BluetoothPrinterState {
  supported: boolean;
  connected: boolean;
  deviceName: string;
  phase: 'idle' | 'connecting' | 'printing';
  progress: number;
  feedback: BluetoothFeedback | null;
  /** Energia enviada (0xAF) antes de cada trabalho; persistida em localStorage. */
  energy: number;
  /** Em pé (girada 90°) ou deitada; vale para Bluetooth e navegador. */
  orientation: PrintOrientation;
}

export interface PrintableLabel {
  text: LabelText;
  qr: QrMatrix;
}

/**
 * Porta de impressão Bluetooth compartilhada pela aba (uma conexão PD01 por vez).
 * Estado observável para `useSyncExternalStore`.
 */
function createBluetoothPrinter() {
  const listeners = new Set<() => void>();
  const printer = new Pd01Printer(undefined, () => {
    update({ connected: false, phase: 'idle' });
  });
  let state: BluetoothPrinterState = {
    supported: printer.supported,
    connected: false,
    deviceName: '',
    phase: 'idle',
    progress: 0,
    feedback: null,
    energy: printSettingsStorage.energy.get(),
    orientation: printSettingsStorage.orientation.get(),
  };

  function update(patch: Partial<BluetoothPrinterState>) {
    state = { ...state, ...patch };
    listeners.forEach((listener) => listener());
  }

  function fail(error: unknown) {
    if (error instanceof Pd01Error && error.reason === 'unsupported') {
      update({ feedback: { kind: 'unsupported' } });
    } else if (error instanceof DOMException && error.name === 'NotFoundError') {
      // Seleção de dispositivo cancelada pelo usuário.
      update({ feedback: null });
    } else {
      const message = error instanceof Error ? error.message : String(error);
      update({ feedback: { kind: 'error', message } });
    }
  }

  return {
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getState: () => state,
    connect: async () => {
      update({ phase: 'connecting', feedback: null });
      try {
        await printer.connect();
        update({ connected: true, deviceName: printer.deviceName });
      } catch (error) {
        fail(error);
      } finally {
        update({ phase: 'idle' });
      }
    },
    setEnergy: (value: number) => {
      const energy = clampPrintEnergy(value);
      printSettingsStorage.energy.set(energy);
      update({ energy });
    },
    setOrientation: (orientation: PrintOrientation) => {
      printSettingsStorage.orientation.set(orientation);
      update({ orientation });
    },
    disconnect: () => {
      printer.disconnect();
      update({ connected: false, deviceName: '', feedback: null });
    },
    print: async (labels: readonly PrintableLabel[]) => {
      if (labels.length > PD01_MAX_LABELS) {
        update({ feedback: { kind: 'tooMany', max: PD01_MAX_LABELS } });
        return;
      }
      update({ phase: 'printing', progress: 0, feedback: null });
      try {
        const { energy, orientation } = state;
        const rasters = await Promise.all(
          labels.map((label) => renderLabelRaster(label.text, label.qr, orientation)),
        );
        await printer.print(
          rasters,
          (progress) => {
            update({ progress });
          },
          energy,
        );
        update({ feedback: { kind: 'done', count: labels.length } });
      } catch (error) {
        fail(error);
      } finally {
        update({ phase: 'idle', connected: printer.connected });
      }
    },
  };
}

export const bluetoothPrinter = createBluetoothPrinter();
