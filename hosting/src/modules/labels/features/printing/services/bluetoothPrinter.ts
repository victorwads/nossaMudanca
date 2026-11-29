import type { QrMatrix } from '@design/print';
import type { LabelText } from '../models/label';
import { chunk, clampPrintCopies, expandCopies } from '../models/printCopies';
import { clampPrintEnergy } from '../models/printEnergy';
import { Pd01Error, Pd01Printer, PD01_MAX_LABELS } from './pd01';
import type { PrintOrientation } from '../models/printOrientation';
import { printSettingsStorage } from './printSettingsStorage';
import { renderLabelRaster } from './raster';

export type BluetoothFeedback =
  { kind: 'done'; count: number } | { kind: 'unsupported' } | { kind: 'error'; message: string };

export interface BluetoothPrinterState {
  supported: boolean;
  connected: boolean;
  deviceName: string;
  phase: 'idle' | 'connecting' | 'printing';
  progress: number;
  /** Etiqueta sendo enviada e total do envio (cópias incluídas), ex.: 2 de 3. */
  current: number;
  total: number;
  feedback: BluetoothFeedback | null;
  /** Energia enviada (0xAF) antes de cada trabalho; persistida em localStorage. */
  energy: number;
  /** Em pé (girada 90°) ou deitada; vale para Bluetooth e navegador. */
  orientation: PrintOrientation;
  /** Cópias por caixa (1–20); persistidas em localStorage. */
  copies: number;
}

export interface PrintableLabel {
  text: LabelText;
  qr: QrMatrix;
}

/** Pausa entre trabalhos (entre etiquetas a pausa já ocorre dentro do trabalho PD01). */
const BETWEEN_JOBS_MS = 2000;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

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
    current: 0,
    total: 0,
    feedback: null,
    energy: printSettingsStorage.energy.get(),
    orientation: printSettingsStorage.orientation.get(),
    copies: printSettingsStorage.copies.get(),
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
    setCopies: (value: number) => {
      const copies = clampPrintCopies(value);
      printSettingsStorage.copies.set(copies);
      update({ copies });
    },
    setOrientation: (orientation: PrintOrientation) => {
      printSettingsStorage.orientation.set(orientation);
      update({ orientation });
    },
    disconnect: () => {
      printer.disconnect();
      update({ connected: false, deviceName: '', feedback: null });
    },
    /** Imprime cada caixa `copies` vezes, em trabalhos de até 20 etiquetas. */
    print: async (labels: readonly PrintableLabel[]) => {
      const { energy, orientation, copies } = state;
      const total = labels.length * copies;
      update({ phase: 'printing', progress: 0, current: 0, total, feedback: null });
      try {
        const rendered = await Promise.all(
          labels.map((label) => renderLabelRaster(label.text, label.qr, orientation)),
        );
        const jobs = chunk(expandCopies(rendered, copies), PD01_MAX_LABELS);
        let done = 0;
        for (const [index, job] of jobs.entries()) {
          if (index > 0) await wait(BETWEEN_JOBS_MS);
          await printer.print(
            job,
            (_percent, label) => {
              const current = done + label;
              update({ current, progress: Math.round(((current - 1) / total) * 100) });
            },
            energy,
          );
          done += job.length;
        }
        update({ progress: 100, feedback: { kind: 'done', count: total } });
      } catch (error) {
        fail(error);
      } finally {
        update({ phase: 'idle', connected: printer.connected });
      }
    },
  };
}

export const bluetoothPrinter = createBluetoothPrinter();
