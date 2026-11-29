/**
 * Intensidade (densidade) de impressão térmica da PD01.
 *
 * O comando 0xAF ("set energy", uint16 big-endian, 1..0xFFFF) define o tempo de aquecimento da
 * cabeça e 0xBE=01 o aplica. Sem ele a PD01 usa o padrão de fábrica (~0x3000, 1/5 do máximo),
 * por isso a impressão sai fraca. Fontes: rbaron/catprinter cmds.py (cmd_set_energy big-endian,
 * padrão 0xFFFF), rhnvrm/catprinter docs/pd01-protocol.md, NaitLee/Cat-Printer commander.py
 * ("default seems around 0x3000") e EtiquetaFácil pd01-printer.js (energyFrames).
 * Como complemento, níveis mais altos usam um limiar de binarização maior (raster mais escuro).
 */
export const PRINT_DENSITIES = ['low', 'medium', 'high', 'max'] as const;
export type PrintDensity = (typeof PRINT_DENSITIES)[number];
export const DEFAULT_PRINT_DENSITY: PrintDensity = 'high';

/** Energia enviada no comando 0xAF. Valores experimentais, não temperaturas calibradas. */
export const DENSITY_ENERGY: Record<PrintDensity, number> = {
  low: 0x3000,
  medium: 0x6000,
  high: 0xa000,
  max: 0xffff,
};

/** Luminância (0–255) abaixo da qual o pixel vira ponto preto. */
export const DENSITY_THRESHOLD: Record<PrintDensity, number> = {
  low: 128,
  medium: 160,
  high: 176,
  max: 192,
};

export function isPrintDensity(value: unknown): value is PrintDensity {
  return typeof value === 'string' && (PRINT_DENSITIES as readonly string[]).includes(value);
}
