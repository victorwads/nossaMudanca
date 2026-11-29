import type { QrMatrix } from '@design/print';
import type { LabelText } from '../models/label';
import type { PrintDensity } from '../models/printDensity';
import { Pd01Error, Pd01Printer, PD01_MAX_LABELS } from './pd01';
import { printDensityStorage } from './printDensityStorage';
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
  /** Intensidade enviada (0xAF) antes de cada trabalho; persistida em localStorage. */
  density: PrintDensity;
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
    density: printDensityStorage.get(),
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
    setDensity: (density: PrintDensity) => {
      printDensityStorage.set(density);
      update({ density });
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
        const { density } = state;
        const rasters = await Promise.all(
          labels.map((label) => renderLabelRaster(label.text, label.qr, density)),
        );
        await printer.print(
          rasters,
          (progress) => {
            update({ progress });
          },
          density,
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
