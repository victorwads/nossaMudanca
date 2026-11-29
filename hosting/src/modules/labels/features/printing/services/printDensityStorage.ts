import { DEFAULT_PRINT_DENSITY, isPrintDensity, type PrintDensity } from '../models/printDensity';

const PRINT_DENSITY_KEY = 'nossaMudanca.labels.printDensity';

/** Persiste a intensidade escolhida para a impressora Bluetooth. */
export const printDensityStorage = {
  get: (): PrintDensity => {
    try {
      const value = window.localStorage.getItem(PRINT_DENSITY_KEY);
      return isPrintDensity(value) ? value : DEFAULT_PRINT_DENSITY;
    } catch {
      return DEFAULT_PRINT_DENSITY;
    }
  },
  set: (density: PrintDensity) => {
    try {
      window.localStorage.setItem(PRINT_DENSITY_KEY, density);
    } catch {
      // Armazenamento indisponível (ex.: modo privado): mantém só em memória.
    }
  },
};
