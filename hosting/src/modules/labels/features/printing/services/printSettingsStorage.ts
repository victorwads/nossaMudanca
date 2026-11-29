import {
  clampFragileCopies,
  clampPrintCopies,
  DEFAULT_FRAGILE_COPIES,
  DEFAULT_PRINT_COPIES,
} from '../models/printCopies';
import { clampPrintEnergy, DEFAULT_PRINT_ENERGY } from '../models/printEnergy';
import {
  DEFAULT_PRINT_ORIENTATION,
  isPrintOrientation,
  type PrintOrientation,
} from '../models/printOrientation';

function read<T extends string>(
  key: string,
  isValid: (value: unknown) => value is T,
  fallback: T,
): T {
  try {
    const value = window.localStorage.getItem(key);
    return isValid(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Armazenamento indisponível (ex.: modo privado): mantém só em memória.
  }
}

/** Chave antiga (baixa/média/alta/máxima): descartada, o que migra todos para o máximo. */
const LEGACY_DENSITY_KEY = 'nossaMudanca.labels.printDensity';
const ENERGY_KEY = 'nossaMudanca.labels.printEnergy';
const COPIES_KEY = 'nossaMudanca.labels.printCopies';
const PRINTER_KEY = 'nossaMudanca.labels.printer';
const FRAGILE_COPIES_KEY = 'nossaMudanca.labels.fragileCopies';

export interface RememberedPrinter {
  id: string | null;
  name: string | null;
}
const ORIENTATION_KEY = 'nossaMudanca.labels.printOrientation';

/** Preferências de impressão de etiquetas persistidas no navegador. */
export const printSettingsStorage = {
  energy: {
    get: (): number => {
      try {
        window.localStorage.removeItem(LEGACY_DENSITY_KEY);
        const stored = window.localStorage.getItem(ENERGY_KEY);
        return stored === null ? DEFAULT_PRINT_ENERGY : clampPrintEnergy(Number(stored));
      } catch {
        return DEFAULT_PRINT_ENERGY;
      }
    },
    set: (energy: number) => {
      write(ENERGY_KEY, String(clampPrintEnergy(energy)));
    },
  },
  /** Última impressora usada (id do Web Bluetooth e nome), para reconectar sem seletor. */
  printer: {
    get: (): RememberedPrinter | null => {
      try {
        const raw = window.localStorage.getItem(PRINTER_KEY);
        if (!raw) return null;
        const value = JSON.parse(raw) as Partial<RememberedPrinter>;
        return {
          id: typeof value.id === 'string' ? value.id : null,
          name: typeof value.name === 'string' ? value.name : null,
        };
      } catch {
        return null;
      }
    },
    set: (printer: RememberedPrinter) => {
      write(PRINTER_KEY, JSON.stringify(printer));
    },
  },
  copies: {
    get: (): number => {
      try {
        const stored = window.localStorage.getItem(COPIES_KEY);
        return stored === null ? DEFAULT_PRINT_COPIES : clampPrintCopies(Number(stored));
      } catch {
        return DEFAULT_PRINT_COPIES;
      }
    },
    set: (copies: number) => {
      write(COPIES_KEY, String(clampPrintCopies(copies)));
    },
  },
  /** Etiquetas FRÁGIL por caixa frágil (0–20, padrão 2). */
  fragileCopies: {
    get: (): number => {
      try {
        const stored = window.localStorage.getItem(FRAGILE_COPIES_KEY);
        return stored === null ? DEFAULT_FRAGILE_COPIES : clampFragileCopies(Number(stored));
      } catch {
        return DEFAULT_FRAGILE_COPIES;
      }
    },
    set: (copies: number) => {
      write(FRAGILE_COPIES_KEY, String(clampFragileCopies(copies)));
    },
  },
  orientation: {
    get: (): PrintOrientation =>
      read(ORIENTATION_KEY, isPrintOrientation, DEFAULT_PRINT_ORIENTATION),
    set: (orientation: PrintOrientation) => {
      write(ORIENTATION_KEY, orientation);
    },
  },
};
