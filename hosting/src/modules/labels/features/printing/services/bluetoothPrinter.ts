import type { QrMatrix } from '@design/print';
import type { FragileLabelText, LabelText } from '../models/label';
import { chunk, clampFragileCopies, clampPrintCopies } from '../models/printCopies';
import { clampPrintEnergy } from '../models/printEnergy';
import { Pd01Error, Pd01Printer, PD01_MAX_LABELS } from './pd01';
import type { PrintOrientation } from '../models/printOrientation';
import { printSettingsStorage } from './printSettingsStorage';
import { renderFragileRaster, renderLabelRaster } from './raster';
import { keepScreenAwake } from './wakeLock';

export type BluetoothFeedback =
  | { kind: 'done'; count: number }
  | { kind: 'cancelled'; sent: number; total: number }
  | { kind: 'unsupported' }
  | { kind: 'error'; message: string };

export interface BluetoothPrinterState {
  supported: boolean;
  connected: boolean;
  /** Impressora conectada ou a última usada (lembrada em localStorage). */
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
  /** Etiquetas FRÁGIL por caixa frágil (0–20); persistidas em localStorage. */
  fragileCopies: number;
}

/** Etiqueta da caixa (QR) ou etiqueta FRÁGIL separada; mesmo papel e mesma rotação. */
export type PrintableLabel =
  { kind: 'box'; text: LabelText; qr: QrMatrix } | { kind: 'fragile'; text: FragileLabelText };

const renderPrintable = (label: PrintableLabel, orientation: PrintOrientation) =>
  label.kind === 'fragile'
    ? renderFragileRaster(label.text, orientation)
    : renderLabelRaster(label.text, label.qr, orientation);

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
    deviceName: printSettingsStorage.printer.get()?.name ?? '',
    phase: 'idle',
    progress: 0,
    current: 0,
    total: 0,
    feedback: null,
    energy: printSettingsStorage.energy.get(),
    orientation: printSettingsStorage.orientation.get(),
    copies: printSettingsStorage.copies.get(),
    fragileCopies: printSettingsStorage.fragileCopies.get(),
  };

  function update(patch: Partial<BluetoothPrinterState>) {
    state = { ...state, ...patch };
    listeners.forEach((listener) => listener());
  }

  /** Objeto mutável: o cancelamento chega de outro evento durante os awaits. */
  const control = { cancelled: false };
  const isCancelled = () => control.cancelled;

  /** Conecta (impressora lembrada sem seletor, se possível) e guarda id/nome. */
  async function connect(): Promise<void> {
    update({ phase: 'connecting', feedback: null });
    await printer.connect(printSettingsStorage.printer.get() ?? undefined);
    printSettingsStorage.printer.set({ id: printer.deviceId, name: printer.deviceName });
    update({ connected: true, deviceName: printer.deviceName });
  }

  function disconnect() {
    printer.disconnect();
    update({ connected: false });
  }

  function fail(error: unknown) {
    if (error instanceof Pd01Error && error.reason === 'cancelled') {
      update({
        feedback: { kind: 'cancelled', sent: Math.max(0, state.current - 1), total: state.total },
      });
    } else if (error instanceof Pd01Error && error.reason === 'unsupported') {
      update({ feedback: { kind: 'unsupported' } });
    } else if (error instanceof DOMException && error.name === 'NotFoundError') {
      // Seleção de dispositivo cancelada pelo usuário.
      update({ feedback: null });
    } else {
      const message = error instanceof Error ? error.message : String(error);
      update({ feedback: { kind: 'error', message } });
    }
  }

  /** Grava as duas quantidades juntas; as duas em 0 nunca são aceitas. */
  function setCounts(counts: { copies: number; fragileCopies: number }) {
    const copies = clampPrintCopies(counts.copies);
    const fragileCopies = clampFragileCopies(counts.fragileCopies);
    if (copies === 0 && fragileCopies === 0) return;
    printSettingsStorage.copies.set(copies);
    printSettingsStorage.fragileCopies.set(fragileCopies);
    update({ copies, fragileCopies });
  }

  return {
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getState: () => state,
    setEnergy: (value: number) => {
      const energy = clampPrintEnergy(value);
      printSettingsStorage.energy.set(energy);
      update({ energy });
    },
    /** Cópias por caixa; recusa zerar quando as etiquetas FRÁGIL também estão em 0. */
    setCopies: (value: number) => {
      setCounts({ copies: value, fragileCopies: state.fragileCopies });
    },
    /** Etiquetas FRÁGIL; recusa zerar quando as cópias também estão em 0. */
    setFragileCopies: (value: number) => {
      setCounts({ copies: state.copies, fragileCopies: value });
    },
    setCounts,
    setOrientation: (orientation: PrintOrientation) => {
      printSettingsStorage.orientation.set(orientation);
      update({ orientation });
    },
    disconnect: () => {
      printer.cancel();
      control.cancelled = true;
      disconnect();
    },
    /** Interrompe o envio em andamento; a conexão é encerrada em seguida. */
    cancel: () => {
      control.cancelled = true;
      printer.cancel();
    },
    /**
     * Conecta só agora, imprime a sequência já com as cópias (etiquetas da caixa e FRÁGIL, ver
     * printSequence) em trabalhos de até 20 etiquetas, mantém a tela acesa e desconecta ao
     * terminar, cancelar ou falhar: a impressora é compartilhada por mais de uma pessoa.
     */
    print: async (labels: readonly PrintableLabel[], onBoxPrinted?: (code: string) => void) => {
      if (state.phase !== 'idle') return;
      const { energy, orientation } = state;
      const total = labels.length;
      control.cancelled = false;
      update({ phase: 'connecting', progress: 0, current: 0, total, feedback: null });
      const release = await keepScreenAwake();
      try {
        if (!printer.connected) await connect();
        if (isCancelled()) throw new Pd01Error('cancelled');
        update({ phase: 'printing' });
        // Cópias repetem o mesmo objeto: cada etiqueta distinta é desenhada uma vez só.
        const unique = [...new Set(labels)];
        const rasters = new Map(
          await Promise.all(
            unique.map(
              async (label) => [label, await renderPrintable(label, orientation)] as const,
            ),
          ),
        );
        const rendered = labels.map((label) => rasters.get(label) ?? []);
        const jobs = chunk(rendered, PD01_MAX_LABELS);
        let done = 0;
        const marked = new Set<string>();
        for (const [index, job] of jobs.entries()) {
          if (index > 0) await wait(BETWEEN_JOBS_MS);
          if (isCancelled()) throw new Pd01Error('cancelled');
          await printer.print(
            job,
            (_percent, label) => {
              const current = done + label;
              update({ current, progress: Math.round(((current - 1) / total) * 100) });
            },
            energy,
            (labelIndex) => {
              const label = labels[done + labelIndex];
              if (label?.kind !== 'box' || marked.has(label.text.code)) return;
              marked.add(label.text.code);
              onBoxPrinted?.(label.text.code);
            },
          );
          done += job.length;
        }
        update({ progress: 100, feedback: { kind: 'done', count: total } });
      } catch (error) {
        fail(error);
      } finally {
        release();
        disconnect();
        update({ phase: 'idle' });
      }
    },
  };
}

export const bluetoothPrinter = createBluetoothPrinter();
