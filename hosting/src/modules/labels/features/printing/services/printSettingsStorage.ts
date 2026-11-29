import { DEFAULT_PRINT_DENSITY, isPrintDensity, type PrintDensity } from '../models/printDensity';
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

const DENSITY_KEY = 'nossaMudanca.labels.printDensity';
const ORIENTATION_KEY = 'nossaMudanca.labels.printOrientation';

/** Preferências de impressão de etiquetas persistidas no navegador. */
export const printSettingsStorage = {
  density: {
    get: (): PrintDensity => read(DENSITY_KEY, isPrintDensity, DEFAULT_PRINT_DENSITY),
    set: (density: PrintDensity) => {
      write(DENSITY_KEY, density);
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
